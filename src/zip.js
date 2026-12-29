(() => {
  'use strict';

  const utf8 = new TextEncoder();
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let i = 0; i < 8; i++) {
      value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    }
    return value;
  });

  function crc32(data) {
    let crc = 0xffffffff;
    for (let i = 0; i < data.length; i++) {
      crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 255];
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  const invalidName = /[\\/:*?"<>|\x00-\x1f\x7f\ud800-\udfff]|[. ]$/u;
  const deviceName = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/iu;

  function pack(files) {
    if (!Array.isArray(files)) throw new TypeError('需要文件数组');
    if (files.length > 0xffff) throw new RangeError('文件数量超出 ZIP32 限制');

    // Check every size before allocating the output or computing checksums.
    const seen = new Set();
    const entries = [];
    let size = 22; // End of central directory
    for (const { name, data } of files) {
      if (typeof name !== 'string' || !name || invalidName.test(name) || deviceName.test(name)) {
        throw new Error('ZIP 文件名无效，请使用不含路径的文件名');
      }
      if (!(data instanceof Uint8Array)) throw new TypeError('文件内容必须是 Uint8Array');
      const encoded = utf8.encode(name);
      if (encoded.length > 0xffff) throw new RangeError('ZIP 文件名过长');
      const key = name.normalize('NFC').toLowerCase();
      if (seen.has(key)) throw new Error('ZIP 文件名重复：' + name);
      seen.add(key);
      size += 30 + 46 + encoded.length * 2 + data.length;
      if (size > 0xffffffff) throw new RangeError('压缩包大小超出 ZIP32 限制');
      entries.push({ encoded, data });
    }

    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    let pos = 0;
    function u16(n) { view.setUint16(pos, n, true); pos += 2; }
    function u32(n) { view.setUint32(pos, n, true); pos += 4; }
    function put(data) { bytes.set(data, pos); pos += data.length; }

    function header(entry) {
      u16(20);      // ZIP 2.0
      u16(0x0800);  // UTF-8
      u16(0);       // Stored
      u16(0); u16(0x21); // 1980-01-01 00:00
      u32(entry.crc);
      u32(entry.data.length);
      u32(entry.data.length);
      u16(entry.encoded.length);
      u16(0);       // No extra field
    }

    for (const entry of entries) {
      entry.offset = pos;
      entry.crc = crc32(entry.data);
      u32(0x04034b50);
      header(entry);
      put(entry.encoded);
      put(entry.data);
    }
    const directory = pos;
    for (const entry of entries) {
      u32(0x02014b50);
      u16(20);
      header(entry);
      u16(0); u16(0); u16(0); u32(0); // Comment, disk, attributes
      u32(entry.offset);
      put(entry.encoded);
    }
    const directorySize = pos - directory;
    u32(0x06054b50);
    u16(0); u16(0);
    u16(entries.length); u16(entries.length);
    u32(directorySize);
    u32(directory);
    u16(0);
    return bytes;
  }

  globalThis.GridZip = { pack };
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.GridZip;
})();

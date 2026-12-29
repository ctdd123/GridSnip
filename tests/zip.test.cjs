'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { crc32 } = require('node:zlib');
const { pack } = require('../src/zip.js');

// Read central directory records by their specified offsets, then check each local file.
function unpack(bytes) {
  const zip = Buffer.from(bytes);
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  const count = zip.readUInt16LE(end + 10);
  let cursor = zip.readUInt32LE(end + 16);
  assert.equal(cursor + zip.readUInt32LE(end + 12), end);
  const files = [];
  for (let i = 0; i < count; i++) {
    assert.equal(zip.readUInt32LE(cursor), 0x02014b50);
    assert.equal(zip.readUInt16LE(cursor + 8), 0x0800);
    assert.equal(zip.readUInt16LE(cursor + 10), 0);
    const size = zip.readUInt32LE(cursor + 24);
    assert.equal(zip.readUInt32LE(cursor + 20), size);
    const length = zip.readUInt16LE(cursor + 28);
    const name = zip.toString('utf8', cursor + 46, cursor + 46 + length);
    const local = zip.readUInt32LE(cursor + 42);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    assert.deepEqual(zip.subarray(local + 4, local + 30), zip.subarray(cursor + 6, cursor + 32));
    assert.equal(zip.toString('utf8', local + 30, local + 30 + length), name);
    const start = local + 30 + length + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + size);
    assert.equal(crc32(data), zip.readUInt32LE(cursor + 16));
    files.push({ name, data });
    cursor += 46 + length + zip.readUInt16LE(cursor + 30) + zip.readUInt16LE(cursor + 32);
  }
  assert.equal(cursor, end);
  return files;
}

test('ZIP round-trip preserves names, byte ranges and CRC-32 deterministically', () => {
  const files = [
    { name: '地形🌿_01.png', data: Buffer.from([8, 255, 0, 137, 9]).subarray(1, 4) },
    { name: 'empty.txt', data: Buffer.alloc(0) },
    { name: '校验.txt', data: Buffer.from('123456789') }
  ];
  const archive = pack(files);
  assert.ok(archive instanceof Uint8Array);
  assert.deepEqual(archive, pack(files));
  assert.deepEqual(unpack(archive), files);
  assert.deepEqual(unpack(pack([])), []);
});

test('ZIP rejects paths, unsafe filenames, duplicates and invalid payloads', () => {
  const file = name => ({ name, data: new Uint8Array() });
  for (const name of ['', '.', '..', '../x', 'a\\x', '/x', 'c:x', 'x\0', '\ud800', 'nul.png', 'x.']) {
    assert.throws(() => pack([file(name)]), /无效/);
  }
  for (const pair of [['x', 'x'], ['X.png', 'x.PNG'], ['é', 'e\u0301']]) {
    assert.throws(() => pack(pair.map(file)), /重复/);
  }
  assert.throws(() => pack([{ name: 'x', data: 'text' }]), TypeError);
});

test('ZIP32 limits include UTF-8 lengths and header overhead', () => {
  assert.throws(() => pack(Array(65536)), RangeError);
  assert.throws(() => pack([{ name: '图'.repeat(21846), data: new Uint8Array() }]), RangeError);
  const shared = new Uint8Array(1024 * 1024 - 1);
  const files = Array.from({ length: 4096 }, (_, i) => ({ name: String(i), data: shared }));
  assert.throws(() => pack(files), /ZIP32/);
});

(function () {
  'use strict';

  const MAX_CELLS = 4096;

  function checkInteger(value, label, allowZero = false) {
    if (!Number.isSafeInteger(value) || value < (allowZero ? 0 : 1)) {
      throw new Error(label + (allowZero ? '必须是大于或等于 0 的整数。' : '必须是正整数。'));
    }
  }

  function layout(options) {
    const {
      width, height, mode,
      marginX = 0, marginY = 0, gapX = 0, gapY = 0
    } = options || {};
    let { cols, rows, tileW, tileH } = options || {};

    checkInteger(width, '图片宽度');
    checkInteger(height, '图片高度');
    checkInteger(marginX, '左右边距', true);
    checkInteger(marginY, '上下边距', true);
    checkInteger(gapX, '水平间距', true);
    checkInteger(gapY, '垂直间距', true);
    const innerW = width - 2 * marginX;
    const innerH = height - 2 * marginY;
    if (innerW < 1 || innerH < 1) {
      throw new Error('扣除两侧边距后没有可切区域，请减小边距。');
    }

    if (mode === 'count') {
      checkInteger(cols, '列数');
      checkInteger(rows, '行数');
      tileW = Math.floor((innerW - (cols - 1) * gapX) / cols);
      tileH = Math.floor((innerH - (rows - 1) * gapY) / rows);
      if (tileW < 1 || tileH < 1) {
        throw new Error('每格宽高至少需要 1 像素，请减少行列数或缩小间距。');
      }
    } else if (mode === 'size') {
      checkInteger(tileW, '单格宽度');
      checkInteger(tileH, '单格高度');
      if (tileW > innerW || tileH > innerH) {
        throw new Error('可切区域放不下一格，请减小单格宽高或边距。');
      }
      // 第一格无需间距，每多放一格只需再留一个间距。
      cols = 1 + Math.floor((innerW - tileW) / (tileW + gapX));
      rows = 1 + Math.floor((innerH - tileH) / (tileH + gapY));
    } else {
      throw new Error('请选择按行列或按单格尺寸切图。');
    }

    if (cols * rows > MAX_CELLS) {
      throw new Error('一次最多切 4096 格，请减少行列数或增大单格尺寸。');
    }
    const extraX = innerW - cols * tileW - (cols - 1) * gapX;
    const extraY = innerH - rows * tileH - (rows - 1) * gapY;
    const cells = [];
    for (let row = 0; row < rows; row++) {
      const y = marginY + row * (tileH + gapY);
      for (let col = 0; col < cols; col++) {
        const x = marginX + col * (tileW + gapX);
        cells.push({ index: cells.length, row, col, x, y, w: tileW, h: tileH });
      }
    }
    return { cols, rows, tileW, tileH, extraX, extraY, cells };
  }

  function cleanPrefix(value) {
    let prefix = String(value ?? '')
      .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_')
      .replace(/^[\s.]+|[\s.]+$/g, '');
    if (/^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/i.test(prefix)) {
      prefix = '_' + prefix;
    }
    // 预留 “_4096.png” 的长度，截断时保留完整的 Unicode 字符。
    return prefix.slice(0, 246).replace(/[\ud800-\udbff]$/, '').replace(/[\s.]+$/, '') || 'sprite';
  }

  function filename(prefix, index, total) {
    checkInteger(total, '总格数');
    checkInteger(index, '格子序号', true);
    if (index >= total) throw new Error('格子序号超出了总格数。');
    const digits = Math.max(3, String(total).length);
    return cleanPrefix(prefix) + '_' + String(index + 1).padStart(digits, '0') + '.png';
  }

  const api = { layout, filename, cleanPrefix };
  globalThis.GridMath = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();

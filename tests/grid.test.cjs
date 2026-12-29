'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { layout, filename, cleanPrefix } = require('../src/grid.js');

const count = {
  mode: 'count', width: 26, height: 18, cols: 3, rows: 2,
  marginX: 2, marginY: 1, gapX: 1, gapY: 3
};

test('经典浏览器脚本在没有 CommonJS 时提供相同接口', () => {
  const context = {};
  runInNewContext(readFileSync(require.resolve('../src/grid.js'), 'utf8'), context);
  assert.equal(context.GridMath.layout(count).cells.length, 6);
  assert.equal(context.GridMath.filename('跑步', 0, 6), '跑步_001.png');
  assert.equal(context.GridMath.cleanPrefix(''), 'sprite');
});

test('按行列取整，行优先排列，右下余量不包含对称外边距', () => {
  assert.deepEqual(layout(count), {
    cols: 3, rows: 2, tileW: 6, tileH: 6, extraX: 2, extraY: 1,
    cells: [
      { index: 0, row: 0, col: 0, x: 2, y: 1, w: 6, h: 6 },
      { index: 1, row: 0, col: 1, x: 9, y: 1, w: 6, h: 6 },
      { index: 2, row: 0, col: 2, x: 16, y: 1, w: 6, h: 6 },
      { index: 3, row: 1, col: 0, x: 2, y: 10, w: 6, h: 6 },
      { index: 4, row: 1, col: 1, x: 9, y: 10, w: 6, h: 6 },
      { index: 5, row: 1, col: 2, x: 16, y: 10, w: 6, h: 6 }
    ]
  });
});

test('按尺寸只取完整格子，最后一格不需要额外间距', () => {
  const size = { ...count, mode: 'size', cols: 0, rows: 0, tileW: 6, tileH: 6 };
  assert.deepEqual(layout(size), layout(count));
  const exact = layout({ ...size, width: 24, height: 17 });
  assert.deepEqual([exact.cols, exact.rows, exact.extraX, exact.extraY], [3, 2, 0, 0]);
  const short = layout({ ...size, width: 23, height: 16 });
  assert.deepEqual([short.cols, short.rows, short.extraX, short.extraY], [2, 1, 6, 8]);
});

test('单格没有间距，未指定边距时从原点开始', () => {
  const one = { width: 7, height: 9, gapX: 999, gapY: 999 };
  const grid = layout({ ...one, mode: 'count', cols: 1, rows: 1 });
  assert.deepEqual(grid.cells, [{ index: 0, row: 0, col: 0, x: 0, y: 0, w: 7, h: 9 }]);
  assert.deepEqual(layout({ ...one, mode: 'size', tileW: 7, tileH: 9 }), grid);
});

test('拒绝非法数值、未知模式和无法放下的布局', () => {
  for (const [patch, error] of [
    [{ width: 0 }, /图片宽度/], [{ height: NaN }, /图片高度/],
    [{ cols: 2.5 }, /列数/], [{ rows: '2' }, /行数/],
    [{ marginX: -1 }, /左右边距/], [{ marginY: 1.5 }, /上下边距/],
    [{ gapX: Infinity }, /水平间距/], [{ gapY: -1 }, /垂直间距/],
    [{ marginX: 13 }, /边距/], [{ marginY: 10 }, /边距/],
    [{ gapX: 11 }, /间距/], [{ rows: 50 }, /行列数/],
    [{ mode: 'size', tileW: 0, tileH: 1 }, /单格宽度/],
    [{ mode: 'size', tileW: 1, tileH: 0.5 }, /单格高度/],
    [{ mode: 'size', tileW: 23, tileH: 1 }, /放不下/],
    [{ mode: 'size', tileW: 1, tileH: 17 }, /放不下/],
    [{ mode: 'unknown' }, /请选择/]
  ]) {
    assert.throws(() => layout({ ...count, ...patch }), error);
  }
});

test('两种模式均允许恰好 4096 格，超出上限则报错', () => {
  for (const params of [{ mode: 'size', tileW: 1, tileH: 1 }, { mode: 'count', rows: 1 }]) {
    const line = width => layout({ ...params, cols: width, width, height: 1 });
    assert.equal(line(4096).cells[4095].index, 4095);
    assert.throws(() => line(4097), /4096/);
  }
});

test('前缀保留中文，处理空白、路径、控制字符、Windows 保留名与超长字符', () => {
  assert.equal(cleanPrefix('  角色 跑步... '), '角色 跑步');
  for (const value of ['', null, undefined, '  ', '..']) assert.equal(cleanPrefix(value), 'sprite');
  assert.doesNotMatch(cleanPrefix('../关卡\\A:<>"|?*\u0001/跑'), /[<>:"/\\|?*\u0000-\u001f]/);
  for (const value of ['cOn', 'NUL.txt', 'COM1', 'LPT²', 'aux', 'PRN.图']) {
    assert.equal(cleanPrefix(value), '_' + value);
  }
  assert.equal(cleanPrefix('COM10'), 'COM10');
  const longName = filename('a'.repeat(245) + '💡', 4095, 4096);
  assert.equal(longName, 'a'.repeat(245) + '_4096.png');
});

test('文件从 001 开始，位数随总格数增加', () => {
  assert.equal(filename('跑/步', 0, 2), '跑_步_001.png');
  assert.equal(filename('', 998, 999), 'sprite_999.png');
  assert.equal(filename('跳', 9, 1000), '跳_0010.png');
  assert.throws(() => filename('', -1, 5), /序号/);
  assert.throws(() => filename('', 5, 5), /序号/);
});

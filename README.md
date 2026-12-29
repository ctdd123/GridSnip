# GridSnip · 离线精灵图切分

把规则排列的游戏素材、图块或图标切成透明 PNG，按原位置编号。只需一个 HTML 文件，浏览器离线运行。

**[在线试用，免安装](https://ctdd123.github.io/GridSnip/)**　·　[下载离线版](https://github.com/ctdd123/GridSnip/releases/latest/download/GridSnip.html)　·　[English](#english)　·　[使用示例](#使用示例)　·　[反馈问题](https://github.com/ctdd123/GridSnip/issues)

![GridSnip 切分 5 列、3 行的像素物品图集](docs/preview.png)

## 从这里开始

1. [在浏览器里试用](https://ctdd123.github.io/GridSnip/)，或下载上面的 HTML 文件，用新版 Edge 或 Chrome 打开。
2. 首次打开会载入 15 个示例图标，直接点 **下载 ZIP** 试试。换成自己的图片时，可以点「打开图片」、拖入文件或粘贴截图。
3. 调好列数、行数，或者切换到「按单格尺寸」。有留白时展开「边距与间隔」，让网格贴着图案边界。
4. 点击不需要的格子将其排除。选好后下载并解压 ZIP。原图不会被改动。

## 使用示例

| 手里的素材 | 填法 | 结果 |
| --- | --- | --- |
| 160 × 96 的示例图 | 5 列，3 行 | 15 张 32 × 32 的 PNG |
| 192 × 256 的图块 | 单格宽 48，高 48 | 4 列，5 行。底部 16 像素不会导出 |
| 101 × 67，四周各留 1 像素，横向格间空 1 像素 | 单格 24 × 32，左右和上下边距均为 1，水平和垂直间隔均为 1 | 4 列，2 行 |

**序号稳定。** 从左到右、从上到下计数。如果中间有空格，跳过它也会保留后续编号。例如导出第一格和第三格，文件名仍是 `sprite_001.png` 和 `sprite_003.png`。只有所有像素都完全透明的格子才会被自动跳过。

**坐标可复用。** 勾选「附带坐标文件」后，ZIP 里会有一份 JSON。顶层记录格式版本、原图宽高、列行数和单格宽高。`frames` 只包含实际导出的格子。每一项中的 `index`、`row` 和 `col` 都从 0 开始。`x`、`y` 是相对原图左上角的像素位置。`w`、`h` 是以像素为单位的宽和高。

```json
{"name":"sprite_003.png","index":2,"row":0,"col":2,"x":64,"y":0,"w":32,"h":32}
```

## 范围与限制

- 支持静态 PNG、JPEG 和 WebP。用于规则网格，外边距左右对称、上下对称。零散图案、不规则拼图和动画序列需要先整理。
- 修改网格会重新全选。按行列数时，单格尺寸向下取整。按尺寸时，仅保留完整格。剩余像素数会显示在预览下方。
- 单个源文件最多 48 MiB、3200 万像素、最长边 16384 像素。上限 4096 格，PNG 合计上限 128 MiB。大图受浏览器内存限制。
- 图片留在当前浏览器内存中。工具不加载外部资源，不收集统计数据。刷新页面将丢失当前选择。
- 预览区可用方向键移动、空格键切换当前格子。内置示例和源码均随项目按 [MIT 许可](LICENSE)提供。

## English

[Try GridSnip in your browser](https://ctdd123.github.io/GridSnip/). GridSnip is a sprite sheet slicer with a Simplified Chinese interface. Download [GridSnip.html](https://github.com/ctdd123/GridSnip/releases/latest/download/GridSnip.html) for offline use or open `index.html` from the extracted source. Images are processed locally. No installation or sign-in is required.

Open or drop a static PNG, JPEG or WebP image. Choose **按行列数** to enter columns and rows or **按单格尺寸** for tile width and height. Adjust symmetric margins and gaps under **边距与间隔**. Click a tile to exclude it. **下载 ZIP** exports PNGs and an optional JSON manifest. Skipping transparent cells never renumbers later files. Filenames are one-based, manifest indices are zero-based. Only complete tiles are exported.

## 开发和反馈

使用 Node.js 22.15 或更新版本即可运行核心测试和构建。日常使用无需安装 Node.js。

```sh
node --test tests/grid.test.cjs tests/zip.test.cjs
node build.cjs
node build.cjs --check
```

源码在 `src/`。改完后运行构建并一同保存生成的 `index.html`。如果本机已有 Playwright 和 Chromium，执行 `node tests/browser.cjs` 做浏览器验收，使用 Edge 可设置环境变量 `BROWSER_CHANNEL=msedge`。

遇到问题时请说明浏览器、图片尺寸、网格参数、预期和实际结果。能用示例图复现最好。请勿上传未获授权的素材或私人截图。安全问题请查看 [SECURITY.md](SECURITY.md)。

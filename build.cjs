// Build one self-contained file, including SVG symbols and the offline sample.
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'src',name),'utf8').replace(/\r\n/g,'\n');
const license = fs.readFileSync(path.join(__dirname, 'LICENSE'),'utf8').trim().replace(/\r\n/g,'\n');
const html = read('page.html').replace('<html lang="zh-CN">', '<!--\n'+license+'\n-->\n<html lang="zh-CN">')
  .replace('/*CSS*/', () => read('main.css'))
  .replace('/*JS*/', () => ['grid.js','zip.js','demo.js','app.js'].map(read).join('\n'));
const target = path.join(__dirname,'index.html');
if (process.argv.includes('--check')) {
  require('node:assert/strict').ok(fs.readFileSync(target,'utf8').replace(/\r\n/g,'\n') === html, 'Run node build.cjs and save the updated index.html');
} else fs.writeFileSync(target,html);

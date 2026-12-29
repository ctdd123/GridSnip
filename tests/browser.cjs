// Optional browser checks. Run with Playwright on the Node module path.
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { crc32 } = require('node:zlib');

function readStored(zip) {
  const files = new Map();
  let pos = 0;
  while (zip.readUInt32LE(pos) === 0x04034b50) {
    assert.equal(zip.readUInt16LE(pos+8), 0);
    const size = zip.readUInt32LE(pos+18);
    const nameEnd = pos + 30 + zip.readUInt16LE(pos+26);
    const name = zip.toString('utf8',pos+30,nameEnd);
    const start = nameEnd + zip.readUInt16LE(pos+28);
    const data = zip.subarray(start,start+size);
    assert.equal(crc32(data), zip.readUInt32LE(pos+14));
    files.set(name,data);
    pos = start + size;
  }
  assert.equal(zip.readUInt32LE(pos),0x02014b50);
  return files;
}

async function test() {
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:850}});
    const errors = [], external = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) external.push(req.url()); });
    page.setDefaultTimeout(6500);
    await page.goto(pathToFileURL(join(__dirname,'..','index.html')).href);
    async function extract() {
      const [download] = await Promise.all([page.waitForEvent('download'),page.click('#export')]);
      return readStored(await readFile(await download.path()));
    }
    assert.equal(await page.textContent('#selected'),'15 / 15');
    const demo = await extract();
    assert.equal(demo.size,16);
    assert.equal(JSON.parse(demo.get('sprite.json')).frames.at(-1).x,128);
    const pngs = [...demo].filter(([key])=>key.endsWith('.png')).map(([,data])=>data.toString('base64'));
    assert.equal(pngs.length,15);
    const same = await page.evaluate(async encoded=>{
      const original = makeGridDemo().getContext('2d');
      for (const [index,str] of encoded.entries()) {
        const pixels = original.getImageData(index%5*32, Math.floor(index/5)*32,32,32).data;
        const file = new Blob([Uint8Array.from(atob(str),v=>v.charCodeAt(0))],{type:'image/png'});
        const image = await createImageBitmap(file);
        if (image.width !== 32 || image.height !== 32) return false;
        const tile = document.createElement('canvas').getContext('2d');
        tile.drawImage(image,0,0);
        const result = tile.getImageData(0,0,32,32).data;
        if (!pixels.some(v=>v) || !pixels.every((v,i)=>v===result[i])) return false;
      }
      return true;
    },pngs);
    assert.equal(same,true);
    await page.click('#preview',{position:{x:8,y:8}});
    assert.equal(await page.textContent('#selected'),'14 / 15');
    await page.click('#invert');
    await page.uncheck('#json');
    assert.deepEqual([...(await extract()).keys()],['sprite_001.png']);
    await page.click('#all');
    await page.fill('#cols','0');
    assert.equal(await page.isDisabled('#export'),true);
    await page.click('#reset');
    await page.click('#fixed');
    assert.equal(await page.inputValue('#tileW'),'32');
    await page.fill('#tileW','31');
    assert.match(await page.textContent('#note'),/右侧剩余 5 px/);
    await page.click('#help');
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible('#guide'),false);

    // A 3x1 sheet with margins, two gaps and one completely empty center.
    const data = await page.evaluate(()=>{
      const b = document.createElement('canvas');
      b.width = 16; b.height = 6;
      const ctx=b.getContext('2d');
      ctx.fillStyle = '#128055'; ctx.fillRect(1,1,4,4);
      ctx.fillStyle = '#e40025'; ctx.fillRect(11,1,4,4);
      return b.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#picker',{name:'装备.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
    await page.waitForFunction(()=>document.querySelector('#name').textContent==='装备.png');
    await page.click('#fixed');
    await page.fill('#tileW','4');
    await page.fill('#tileH','4');
    await page.click('summary');
    for (const id of ['marginX','marginY','gapX']) await page.fill('#'+id,'1');
    const subset = await extract();
    assert.deepEqual([...subset.keys()],['装备_001.png','装备_003.png','装备.json']);
    assert.deepEqual(JSON.parse(subset.get('装备.json')).frames.map(v=>[v.index,v.x,v.y]),[[0,1,1],[2,11,1]]);
    await page.uncheck('#skip');
    assert.equal((await extract()).size,4);
    await page.setViewportSize({width:360,height:740});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('PASS: 15 pixel-exact tiles, selection, sizing, invalid input, help, transparent cells, JSON, ZIP, mobile width and offline use');
  } finally {
    await browser.close();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1;});

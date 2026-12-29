(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const text = (id, value) => { $(id).textContent = value; };
  const { layout, cleanPrefix, filename } = GridMath;
  const surface = $('preview'), stage = $('stage');
  const numbers = ['cols','rows','tileW','tileH','marginX','marginY','gapX','gapY'];
  const excluded = new Set();
  let source, grid, mode = 'count', busy = false, hover = -1, keyboard = -1, loadId = 0;
  let previewFrame;
  const number = id => $(id).valueAsNumber;
  const values = () => Object.fromEntries(numbers.map(id => [id,number(id)]));
  const prefix = () => cleanPrefix($('prefix').value);
  function tell(msg = '') {
    text('alert',msg);
    $('alert').hidden = !msg;
  }
  function showStats() {
    const total = grid?.cells.length || 0, count = total - excluded.size;
    text('tile', grid ? grid.tileW + ' × ' + grid.tileH + ' px' : '—');
    text('layout', grid ? grid.cols + ' 列 × ' + grid.rows + ' 行' : '—');
    text('selected', count + ' / ' + total);
    const first = grid?.cells.find(cell => !excluded.has(cell.index));
    text('sample', first ? '例如 ' + filename(prefix(), first.index, total) : '还没有选中格子');
    $('export').disabled = busy || !count;
    $('invert').disabled = busy || !grid;
    $('all').disabled = busy || !excluded.size;
    text('exportText', '下载 ZIP');
    text('status', count ? '已选 ' + count + ' 格 · PNG' + ($('json').checked ? ' + JSON' : '') : '请选择要导出的格子');
  }
  function update() {
    excluded.clear();
    hover = keyboard = -1;
    tell();
    const valuesNow = values();
    const offsets = numbers.slice(4).map(id => valuesNow[id]);
    text('summary', offsets.some(x => x) ? '已设置' : '0 px');
    try {
      grid = layout({...valuesNow,width:source.width,height:source.height,mode});
    } catch (error) {
      grid = null;
      tell(error.message);
    }
    $('note').hidden = !(grid && (grid.extraX || grid.extraY));
    if (!$('note').hidden) text('note', '仅导出完整格子。右侧剩余 ' + grid.extraX + ' px，底部剩余 ' + grid.extraY + ' px。');
    showStats();
    drawSoon();
  }
  function setMode(newMode, sync = true) {
    if (sync && newMode === mode) return;
    if (sync && grid) {
      for (const field of ['cols','rows','tileW','tileH']) $(field).value = grid[field];
    }
    mode = newMode;
    $('byCount').hidden = mode !== 'count';
    $('bySize').hidden = mode !== 'size';
    $('count').setAttribute('aria-pressed', mode === 'count');
    $('fixed').setAttribute('aria-pressed', mode === 'size');
    update();
  }
  function reset() {
    for (const id of numbers.slice(4)) $(id).value = 0;
    $('spacing').open = false;
    $('cols').value = Math.min(5,source.width);
    $('rows').value = Math.min(3,source.height);
    $('tileW').value = Math.min(32,source.width);
    $('tileH').value = Math.min(32,source.height);
    $('lines').checked = $('skip').checked = $('json').checked = true;
    $('prefix').value = $('tag').hidden ? cleanPrefix($('name').textContent.replace(/\.[^.]*$/,'')).slice(0,48) : 'sprite';
    setMode('count', false);
  }
  function showImage(image, name, example) {
    if (source?.close) source.close();
    source = image;
    text('name',name);
    $('name').title = name;
    $('tag').hidden = !example;
    text('size',image.width + ' × ' + image.height + ' px');
    reset();
  }
  function demo() {
    loadId++;
    showImage(makeGridDemo(),'pixel-kit.png',true);
  }
  async function openFile(file) {
    if (!file || busy) return;
    const ticket = ++loadId;
    tell();
    if (!['image/png','image/jpeg','image/webp'].includes(file.type)) return tell('请打开 PNG、JPG 或 WebP 静态图片。');
    if (file.size > 48 * 1024 * 1024) return tell('文件超过 48 MB，请先缩小图片。');
    try {
      const image = await createImageBitmap(file);
      if (ticket !== loadId || busy) { image.close(); return; }
      if (image.width > 16384 || image.height > 16384 || image.width * image.height > 32000000) {
        image.close();
        return tell('图片尺寸过大，最大边长 16384 像素，总像素不超过 3200 万。');
      }
      showImage(image, file.name || 'clipboard.png',false);
    } catch {
      if (ticket === loadId) tell('无法读取这张图片，请检查文件是否完整，或尝试另存为 PNG。');
    }
  }
  function drawSoon() {
    if (!previewFrame) previewFrame = requestAnimationFrame(draw);
  }
  function draw() {
    previewFrame = 0;
    if (!source) return;
    const scale = Math.min((stage.clientWidth - 32) / source.width,(stage.clientHeight - 32) / source.height);
    const fitW = Math.max(1, Math.round(source.width*scale)), fitH = Math.max(1, Math.round(source.height*scale));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    surface.style.width = fitW + 'px';
    surface.style.height = fitH + 'px';
    surface.width = Math.round(fitW * dpr);
    surface.height = Math.round(fitH * dpr);
    const ctx = surface.getContext('2d');
    ctx.imageSmoothingEnabled = scale < 1;
    ctx.drawImage(source,0,0,surface.width,surface.height);
    if (!grid) return;
    const sx = surface.width/source.width, sy = surface.height/source.height;
    const current = keyboard >= 0 ? keyboard : hover;
    for (const cell of grid.cells) {
      const {x,y,w,h,index} = cell, off = excluded.has(index);
      const left = Math.round(x*sx), top = Math.round(y*sy);
      const width = Math.round((x+w)*sx)-left, height = Math.round((y+h)*sy)-top;
      if (off) {
        ctx.fillStyle = 'rgba(9,19,26,.76)';
        ctx.fillRect(left,top,width,height);
        ctx.strokeStyle = '#99a8b4';
        ctx.lineWidth = dpr;
        ctx.beginPath();
        ctx.moveTo(left+width*.17,top+height*.83);
        ctx.lineTo(left+width*.83,top+height*.17);
        ctx.stroke();
      }
      if ($('lines').checked && width > 3 && height > 3) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(128,235,208,.55)';
        ctx.strokeRect(left+.5,top+.5,width-1,height-1);
      }
      if (index === current && !busy) {
        ctx.strokeStyle = '#d6fc78';
        ctx.lineWidth = 2*dpr;
        ctx.strokeRect(left+dpr,top+dpr,width-2*dpr,height-2*dpr);
      }
    }
  }
  function at(e) {
    if (!grid) return -1;
    const bounds = surface.getBoundingClientRect();
    const px = (e.clientX-bounds.left)*source.width/bounds.width;
    const py = (e.clientY-bounds.top)*source.height/bounds.height;
    return grid.cells.findIndex(c => px>=c.x && px<c.x+c.w && py>=c.y && py<c.y+c.h);
  }
  function toggle(index) {
    if (!grid || busy || index < 0) return;
    if (excluded.has(index)) excluded.delete(index); else excluded.add(index);
    showStats();
    drawSoon();
  }
  surface.onclick = e => toggle(at(e));
  surface.onpointermove = e => {
    const index = at(e);
    if (hover !== index || keyboard !== -1) {
      hover = index; keyboard = -1; drawSoon();
    }
  };
  surface.onpointerleave = () => { hover = -1; drawSoon(); };
  stage.onkeydown = e => {
    if (!grid || busy) return;
    const dir = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-grid.cols,ArrowDown:grid.cols};
    if (!Object.hasOwn(dir,e.key) && e.key !== ' ') return;
    e.preventDefault();
    if (keyboard < 0) keyboard = 0;
    else if (e.key !== ' ') keyboard = Math.max(0,Math.min(grid.cells.length-1,keyboard + dir[e.key]));
    if (e.key === ' ') toggle(keyboard);
    drawSoon();
  };
  stage.onblur = () => { keyboard = -1; drawSoon(); };
  $('all').onclick = () => { excluded.clear(); showStats(); drawSoon(); };
  $('invert').onclick = () => {
    for (const {index} of grid.cells) {
      if (excluded.has(index)) excluded.delete(index); else excluded.add(index);
    }
    showStats(); drawSoon();
  };
  $('lines').onchange = drawSoon;
  $('demo').onclick = demo;
  $('reset').onclick = reset;
  $('count').onclick = () => setMode('count');
  $('fixed').onclick = () => setMode('size');
  $('open').onclick = () => $('picker').click();
  $('picker').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
  $('help').onclick = () => $('guide').showModal();
  $('prefix').oninput = showStats;
  $('json').onchange = $('skip').onchange = showStats;
  for (const field of numbers) $(field).oninput = update;
  document.addEventListener('paste',e => { if (e.clipboardData.files.length) openFile(e.clipboardData.files[0]); });
  document.addEventListener('dragover',e => {
    e.preventDefault();
    if (!busy && e.dataTransfer.types.includes('Files')) $('drop').hidden = false;
  });
  document.addEventListener('dragleave',e => { if (!e.relatedTarget) $('drop').hidden = true; });
  document.addEventListener('drop',e => {
    e.preventDefault();
    $('drop').hidden = true;
    openFile(e.dataTransfer.files[0]);
  });
  new ResizeObserver(drawSoon).observe(stage);

  function isEmpty(ctx,w,h) {
    // Read small bands, so skipping an empty high-resolution tile uses little scratch memory.
    for (let y=0; y<h; y+=64) {
      const data = ctx.getImageData(0,y,w,Math.min(h-y,64)).data;
      for (let i=3; i<data.length; i+=4) if (data[i] !== 0) return false;
    }
    return true;
  }
  function lock(value) {
    busy = value;
    for (const id of ['open','demo','settings','export','all','invert']) $(id).disabled = value;
    drawSoon();
  }
  function download(blob,name) {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href),60000);
  }
  $('export').onclick = async () => {
    if (!grid || busy) return;
    const chosen = grid.cells.filter(c => !excluded.has(c.index));
    if (!chosen.length) return;
    const label = prefix();
    const {cols,rows,tileW,tileH,cells} = grid;
    const parts = [], frames = [];
    const out = document.createElement('canvas');
    out.width = tileW;
    out.height = tileH;
    const ctx = out.getContext('2d',{willReadFrequently:true});
    let bytes = 0, done = 0, summary = '';
    tell();
    loadId++;
    lock(true);
    try {
      for (const cell of chosen) {
        if (done % 16 === 0) {
          text('exportText','切分中 ' + done + ' / ' + chosen.length);
          await new Promise(resolve => setTimeout(resolve,0));
        }
        ctx.clearRect(0,0,tileW,tileH);
        ctx.drawImage(source,cell.x,cell.y,tileW,tileH,0,0,tileW,tileH);
        done++;
        if ($('skip').checked && isEmpty(ctx,tileW,tileH)) continue;
        const name = filename(label,cell.index,cells.length);
        const blob = await new Promise(resolve => out.toBlob(resolve,'image/png'));
        if (!blob) throw new Error('浏览器未能导出 PNG，请尝试缩小图片。');
        bytes += blob.size;
        if (bytes > 128*1024*1024) throw new Error('导出总量超过 128 MB，请分批选择格子。');
        parts.push({name,data:new Uint8Array(await blob.arrayBuffer())});
        frames.push({name,...cell});
      }
      if (!frames.length) throw new Error('所选格子全部透明。请更改选择，或关闭「跳过全透明格」。');
      if ($('json').checked) {
        const meta = {version:1,width:source.width,height:source.height,cols,rows,tileW,tileH,frames};
        parts.push({name:label + '.json',data:new TextEncoder().encode(JSON.stringify(meta,null,2)+'\n')});
      }
      const zip = GridZip.pack(parts);
      download(new Blob([zip],{type:'application/zip'}),label + '.zip');
      summary = '已打包 ' + frames.length + ' 张 PNG · 跳过 ' + (chosen.length - frames.length) + ' 张透明格';
    } catch (error) {
      tell(error.message || '导出失败，请缩小图片后重试。');
    } finally {
      out.width = out.height = 1;
      lock(false);
      showStats();
      if (summary) text('status',summary);
    }
  };
  demo();
})();

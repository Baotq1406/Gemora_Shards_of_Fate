import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'docs/previews/board');
await mkdir(out, { recursive: true });
const kinds = ['attack','heal','guard','mana','rage','prism'];
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'msedge',headless:true});
try {
  const page = await browser.newPage({viewport:{width:960,height:980},deviceScaleFactor:1});
  const rows = [], images = [];
  for (const kind of kinds) {
    const source = `assets/source/board/tile-${kind}-v1.png`;
    const runtime = `apps/game-client/public/art/board/tile-${kind}-v1.webp`;
    const master = await readFile(path.join(root,source));
    const webp = await readFile(path.join(root,runtime));
    const src = 'data:image/png;base64,'+master.toString('base64');
    const url = 'data:image/webp;base64,'+webp.toString('base64');
    const metrics = await page.evaluate(async({src,url})=>{
      const original = new Image(), exported = new Image();original.src=src;exported.src=url;
      await Promise.all([original.decode(),exported.decode()]);
      const canvas=document.createElement('canvas');canvas.width=exported.width;canvas.height=exported.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(original,0,0,canvas.width,canvas.height);
      const sameSizePngBytes=atob(canvas.toDataURL('image/png').split(',')[1]).length;
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(exported,0,0);
      const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
      let x0=canvas.width,y0=canvas.height,x1=0,y1=0,transparent=0,partial=0;
      for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
        const a=data[(y*canvas.width+x)*4+3];
        if(!a)transparent++; else {if(a<255)partial++; if(a>8){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}}
      }
      return {sourceSize:[original.width,original.height],runtimeSize:[exported.width,exported.height],sameSizePngBytes,alphaBounds:[x0,y0,x1+1,y1+1],transparentPixels:transparent,partialAlphaPixels:partial,decodedRgbaBytes:canvas.width*canvas.height*4};
    },{src,url});
    if(metrics.runtimeSize.some(n=>n!==160)||!metrics.transparentPixels)throw new Error(`Invalid board export ${kind}`);
    rows.push({kind,source,runtime,masterBytes:master.length,webpBytes:webp.length,...metrics});
    images.push({kind,url});
  }
  const report={version:1,encoding:'lossy WebP quality 0.88; alpha preserved',assets:rows,totals:{masterBytes:rows.reduce((n,r)=>n+r.masterBytes,0),sameSizePngBytes:rows.reduce((n,r)=>n+r.sameSizePngBytes,0),webpBytes:rows.reduce((n,r)=>n+r.webpBytes,0),decodedRgbaBytes:rows.reduce((n,r)=>n+r.decodedRgbaBytes,0)}};
  await writeFile(path.join(out,'asset-report.json'),JSON.stringify(report,null,2)+'\n');
  const modifiers = await Promise.all(['charge-h','charge-v','burst'].map(async name=>({name,url:'data:image/svg+xml;base64,'+(await readFile(path.join(root,`apps/game-client/public/art/board/${name}.svg`))).toString('base64')})));
  const strip=(size,filter='')=>`<div class="row" style="filter:${filter}"><b>${size}px</b>${images.map(i=>`<div class="cell"><img width="${size}" height="${size}" src="${i.url}"><small>${i.kind}</small></div>`).join('')}</div>`;
  await page.setContent(`<style>body{font:14px system-ui;margin:20px;background:#dcece5;color:#284a49}h1{font-size:22px}section{border-radius:14px;padding:10px;margin:10px 0}.light{background:#fff4dd}.dark{background:#244c52;color:#fff}.row{display:flex;align-items:center;justify-content:space-around;gap:10px;margin:8px 0}.row>b{width:60px}.cell{width:85px;display:grid;justify-items:center;position:relative}small{font-size:11px}.modifier{position:absolute;top:0;width:64px;height:64px}</style><h1>Gemora — asset size, alpha & silhouette review</h1><section class="light">${strip(32)}${strip(40)}</section><section class="dark">${strip(48)}${strip(64)}</section><section class="light"><b>Grayscale</b>${strip(48,'grayscale(1)')}</section><svg width="0" height="0" style="position:absolute"><filter id="deutan"><feColorMatrix type="matrix" values="0.367 0.861 -0.228 0 0 0.280 0.673 0.047 0 0 -0.012 0.043 0.969 0 0 0 0 0 1 0"/></filter></svg><section class="dark"><b>Approximate deuteranopia preview</b>${strip(48,'url(#deutan)')}</section><section class="dark"><b>Special modifiers (64px)</b>${modifiers.map(m=>`<div class="row"><b>${m.name}</b>${images.map(i=>`<div class="cell"><img width="64" height="64" src="${i.url}">${i.kind==='prism'?'':`<img class="modifier" src="${m.url}">`}</div>`).join('')}</div>`).join('')}</section>`);
  await page.evaluate(async()=>Promise.all([...document.images].map(i=>i.decode())));
  await page.screenshot({path:path.join(out,'asset-review.png'),fullPage:true});
  console.log(JSON.stringify(report.totals));
}finally{await browser.close();}

// Repack the woodland key poses before running npm run assets:build.
import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const sourceDir = "assets/source/enemies/nature/battle";
const atlasDir = "assets/source/runtime/art/enemies/nature/battle";
// Insets on the hand-painted attack sheets. Some wing and antler silhouettes
// cross the nominal grid, so the final crop follows the connected character.
const sheets = {
  grove: [
    ["mossback", [106, 120, 415, 412], 2, 6, 7],
    ["rootbridge-beetle", [615, 151, 615, 366], 5, 3, 2],
    ["groveheart-stag", [1, 721, 622, 416], 6, 3, 7],
    ["brookbell-frog", [608, 719, 636, 417], 1, 7, 31],
  ],
  hollow: [
    ["lanternwing-moth", [93, 45, 487, 541], 2, 7, 14],
    ["acorncap", [646, 81, 545, 506], 7, 6, 4],
    ["briartusk-boar", [13, 668, 622, 498], 2, 5, 6],
    ["hollow-owl", [603, 635, 641, 575], 8, 3, 20],
  ],
  guardian: [
    ["sprout-drake", [38, 300, 786, 477], 4, 5, 8],
    ["elderbloom-bound", [879, 57, 876, 728], 5, 3, 0],
  ],
};
const manifest = JSON.parse(await readFile("assets/webp-assets.json", "utf8"));
await mkdir(atlasDir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge" });
try {
  const page = await browser.newPage();
  for (const [sheet, enemies] of Object.entries(sheets)) {
    const action = (await readFile(`${sourceDir}/${sheet}-attack.png`)).toString("base64");
    for (const [id, rect, sway, breath, lift] of enemies) {
      const original = manifest.assets.find(a => a.output === `art/enemies/nature/${id}.webp`);
      const still = (await readFile(original.source)).toString("base64");
      const atlases = await page.evaluate(async ({ action, still, rect, id, sway, breath, lift }) => {
        const cell = 256, foot = 232;
        const canvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
        const decode = async (bytes) => {
          const img = new Image();
          img.src = "data:image/png;base64," + bytes;
          await img.decode();
          return img;
        };
        function crop(img, area) {
          const [x, y, w, h] = area;
          const c = canvas(w, h), ctx = c.getContext("2d");
          ctx.drawImage(img, -x, -y);
          const pixels = ctx.getImageData(0, 0, w, h);
          const labels = new Uint32Array(w * h), queue = new Uint32Array(w * h);
          let group = 0, largest = 0, size = 0;
          for (let i = 0; i < labels.length; i++) {
            if (labels[i] || pixels.data[4*i+3] < 3) continue;
            labels[i] = ++group;
            queue[0] = i;
            let count = 1;
            for (let k = 0; k < count; k++) {
              const p = queue[k];
              for (const q of [p-1, p+1, p-w, p+w]) {
                if (q < 0 || q >= labels.length || Math.abs(q%w - p%w) > 1 || labels[q] || pixels.data[4*q+3] < 3) continue;
                labels[q] = group;
                queue[count++] = q;
              }
            }
            if (count > size) { largest = group; size = count; }
          }
          let left=w, top=h, right=0, bottom=0;
          for (let i=0; i<labels.length; i++) {
            if (labels[i] !== largest) { pixels.data[4*i+3]=0; continue; }
            left=Math.min(left,i%w); right=Math.max(right,i%w);
            top=Math.min(top,Math.floor(i/w)); bottom=Math.max(bottom,Math.floor(i/w));
          }
          ctx.putImageData(pixels,0,0);
          const out=canvas(right-left+1,bottom-top+1);
          out.getContext("2d").drawImage(c,-left,-top);
          return out;
        }
        const [baseImage, attackImage] = await Promise.all([decode(still), decode(action)]);
        const base = crop(baseImage,[0,0,baseImage.width,baseImage.height]);
        const strike = crop(attackImage,rect);
        // Lock the baseline in sprite space. Match body area between the two
        // poses while leaving space for a frog jump or a forward lunge.
        const restScale = Math.min(206/base.width,202/base.height);
        const strikeScale = Math.min(214/strike.width,204/strike.height,
          restScale*Math.sqrt(base.width*base.height/(strike.width*strike.height)));
        function normalize(img,scale) {
          const c=canvas(cell,cell),ctx=c.getContext("2d");
          ctx.imageSmoothingQuality="high";
          const w=img.width*scale,h=img.height*scale;
          ctx.drawImage(img,(cell-w)/2,foot-h,w,h);
          return c;
        }
        const rest=normalize(base,restScale), hit=normalize(strike,strikeScale);
        const atlases={};
        for (const [clip,count] of [["idle",16],["attack",12]]) {
          const atlas=canvas(cell*4,cell*count/4), ctx=atlas.getContext("2d");
          for (let i=0;i<count;i++) {
            const phase=i*2*Math.PI/count;
            let pose=rest, lean=0, chest=0, stride=0, rise=0, width=1, angle=0;
            if (clip === "idle") {
              // The top of the body leads and the contact line stays fixed.
              lean=sway*Math.sin(phase); chest=breath*(1-Math.cos(phase))/2;
              if (id==="lanternwing-moth") {
                width=1-.18*(1-Math.cos(phase*2))/2;
                rise=4*(1-Math.cos(phase))/2;
              }
              if (id==="brookbell-frog" || id==="mossback") width=1+.035*Math.sin(phase);
            } else {
              const accent=[0,0,0,0,.55,1,1,.8,.45,0,0,0][i];
              const windup=[0,.45,.92,1,.25,0,0,0,0,-.45,-.18,0][i];
              pose=accent ? hit : rest;
              stride=(id==="elderbloom-bound" ? -4 : -14)*accent;
              lean=9*windup-5*accent;
              chest=-10*windup+3*accent;
              rise=lift*accent;
              if (id==="mossback") angle=-.9*accent;
            }
            const frame=canvas(cell,cell), draw=frame.getContext("2d");
            const pivot = angle ? foot - strike.height*strikeScale/2 : foot;
            draw.translate(128+stride,pivot-rise);
            draw.rotate(angle);
            draw.translate(-128,-pivot);
            // Inverse sampling a scanline at a time avoids seams between leaves,
            // legs and torso. The local deformation vanishes at planted feet.
            for(let y=0;y<cell;y++){
              const sy=foot+(y-foot)/(1+chest/200);
              const weight=Math.max(0,Math.min(1,(foot-sy)/155));
              const rowWidth=cell*(1+(width-1)*weight);
              draw.drawImage(pose,0,sy,cell,1,(cell-rowWidth)/2+lean*weight,y,rowWidth,1);
            }
            ctx.drawImage(frame,(i%4)*cell,Math.floor(i/4)*cell);
          }
          atlases[clip]=atlas.toDataURL().split(",")[1];
        }
        return atlases;
      },{action,still,rect,id,sway,breath,lift});
      for(const [clip,png] of Object.entries(atlases)) {
        await writeFile(`${atlasDir}/${id}-${clip}.png`,Buffer.from(png,"base64"));
      }
    }
  }
} finally {
  await browser.close();
}

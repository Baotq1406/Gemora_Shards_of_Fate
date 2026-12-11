// Repack the woodland key poses before running npm run assets:build.
import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const sourceDir = "assets/source/enemies/nature/battle";
const atlasDir = "assets/source/runtime/art/enemies/nature/battle";
// Insets on the hand-painted attack sheets. Some wing and antler silhouettes
// cross the nominal grid, so the final crop follows the connected character.
const sheets = {
  grove: [
    ["mossback", [106, 120, 415, 412], 7],
    ["rootbridge-beetle", [615, 151, 615, 366], 2],
    ["groveheart-stag", [1, 721, 622, 416], 7],
    ["brookbell-frog", [608, 719, 636, 417], 31],
  ],
  hollow: [
    ["lanternwing-moth", [93, 45, 487, 541], 14],
    ["acorncap", [646, 81, 545, 506], 4],
    ["briartusk-boar", [13, 668, 622, 498], 6],
    ["hollow-owl", [603, 635, 641, 575], 20],
  ],
  guardian: [
    ["sprout-drake", [38, 300, 786, 477], 8],
    ["elderbloom-bound", [879, 57, 876, 728], 0],
  ],
};
const manifest = JSON.parse(await readFile("assets/webp-assets.json", "utf8"));
await mkdir(atlasDir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "msedge" });
try {
  const page = await browser.newPage();
  for (const [sheet, enemies] of Object.entries(sheets)) {
    const action = (await readFile(`${sourceDir}/${sheet}-attack.png`)).toString("base64");
    for (const [id, rect, lift] of enemies) {
      const original = manifest.assets.find(a => a.output === `art/enemies/nature/${id}.webp`);
      const still = (await readFile(original.source)).toString("base64");
      const atlasPng = await page.evaluate(async ({ action, still, rect, id, lift }) => {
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
        // Rest uses the individual enemy sprite. Only its attack needs an atlas.
        const accents = [0, 0, 0, 0, .55, 1, 1, .8, .45, 0, 0, 0];
        const windups = [0, .45, .92, 1, .25, 0, 0, 0, 0, -.45, -.18, 0];
        const atlas = canvas(cell * 4, cell * accents.length / 4);
        const ctx = atlas.getContext("2d");
        for (const [i, accent] of accents.entries()) {
          const windup = windups[i];
          const pose = accent ? hit : rest;
          const stride = (id === "elderbloom-bound" ? -4 : -14) * accent;
          const lean = 9 * windup - 5 * accent;
          const chest = -10 * windup + 3 * accent;
          const rise = lift * accent;
          const angle = id === "mossback" ? -.9 * accent : 0;
          const frame = canvas(cell, cell);
          const draw = frame.getContext("2d");
          const pivot = angle ? foot - strike.height * strikeScale / 2 : foot;
          draw.translate(128 + stride, pivot - rise);
          draw.rotate(angle);
          draw.translate(-128, -pivot);
          // Inverse sampling a scanline at a time avoids seams between leaves,
          // legs and torso. The local deformation vanishes at planted feet.
          for (let y = 0; y < cell; y++) {
            const sy = foot + (y - foot) / (1 + chest / 200);
            const weight = Math.max(0, Math.min(1, (foot - sy) / 155));
            draw.drawImage(pose, 0, sy, cell, 1, lean * weight, y, cell, 1);
          }
          ctx.drawImage(frame, (i % 4) * cell, Math.floor(i / 4) * cell);
        }
        return atlas.toDataURL().split(",")[1];
      }, { action, still, rect, id, lift });
      await writeFile(`${atlasDir}/${id}-attack.png`, Buffer.from(atlasPng, "base64"));
    }
  }
} finally {
  await browser.close();
}

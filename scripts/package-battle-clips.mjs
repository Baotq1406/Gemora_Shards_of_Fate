// Run from the repository root after changing a master. Pass a pet name
// to rebuild only that pet's aligned clips.
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const directory = "assets/source/battle";
const pets = ["fire", "water", "leaf", "crystal"];
const selectedPet = process.argv[2];
if (selectedPet && !pets.includes(selectedPet))
  throw Error("Unknown pet: " + selectedPet);
// Coordinates on the retained 1448 × 1086 sheet: planted rear foot, eye line.
const landmarks = [
  [
    [165, 328, 180],
    [463, 326, 213],
    [801, 326, 214],
    [1223, 328, 155],
  ],
  [
    [170, 683, 510],
    [461, 680, 548],
    [812, 682, 514],
    [1221, 683, 480],
  ],
  [
    [169, 1055, 898],
    [463, 1054, 950],
    [808, 1054, 926],
    [1225, 1055, 869],
  ],
  // Gem has a separate 2x2 master. Its lower crouch and raised casting pose
  // share the same ground line after the individual cells are aligned.
  [
    [258, 526, 208],
    [795, 527, 360],
    [168, 1185, 924],
    [905, 1188, 819],
  ],
];
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
});
try {
  const page = await browser.newPage();
  const manifestPath = "assets/webp-assets.json";
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  for (const [row, pet] of pets.entries()) {
    if (selectedPet && selectedPet !== pet) continue;
    const crystal = pet === "crystal";
    const master = await readFile(
      directory + (crystal ? "/crystal-keyposes.png" : "/pet-keyposes.png"),
    );
    const clips = await page.evaluate(
      async ({ src, row, landmarks, crystal }) => {
        const image = new Image();
        image.src = "data:image/png;base64," + src;
        await image.decode();
        if (
          image.width !== (crystal ? 1254 : 1448) ||
          image.height !== (crystal ? 1254 : 1086)
        )
          throw Error("Recalibrate anchors for the new sheet.");
        const canvas = (w, h) =>
          Object.assign(document.createElement("canvas"), {
            width: w,
            height: h,
          });
        const poses = landmarks.map(([footX, footY, eyeY], col) => {
          const x = crystal
            ? [0, 627, 1254]
            : [0, [355, 350, 350][row], [718, 710, 710][row], 1095, 1448];
          const y = crystal ? [0, 627, 1254] : [0, 352, 716, 1086];
          const cellX = crystal ? col % 2 : col;
          const cellY = crystal ? Math.floor(col / 2) : row;
          const tile = canvas(256, 256),
            ctx = tile.getContext("2d");
          const scale = crystal ? 0.39 : 0.57;
          ctx.drawImage(
            image,
            x[cellX],
            y[cellY],
            x[cellX + 1] - x[cellX],
            y[cellY + 1] - y[cellY],
            (crystal ? 78 : 84) + (x[cellX] - footX) * scale,
            236 + (y[cellY] - footY) * scale,
            (x[cellX + 1] - x[cellX]) * scale,
            (y[cellY + 1] - y[cellY]) * scale,
          );
          // Isolate the connected character silhouette from stray sheet pixels.
          const pixels = ctx.getImageData(0, 0, 256, 256);
          const groups = new Int32Array(256 * 256),
            queue = new Int32Array(groups.length);
          let group = 0,
            largest = 0,
            size = 0;
          for (let i = 0; i < groups.length; i++) {
            if (groups[i] || pixels.data[i * 4 + 3] < 10) continue;
            groups[i] = ++group;
            queue[0] = i;
            let length = 1;
            for (let q = 0; q < length; q++) {
              const p = queue[q];
              for (const n of [p - 256, p + 256, p - 1, p + 1]) {
                if (
                  n < 0 ||
                  n >= groups.length ||
                  Math.abs((n % 256) - (p % 256)) > 1 ||
                  groups[n] ||
                  pixels.data[n * 4 + 3] < 10
                )
                  continue;
                groups[n] = group;
                queue[length++] = n;
              }
            }
            if (length > size) {
              size = length;
              largest = group;
            }
          }
          for (let i = 0; i < groups.length; i++)
            if (groups[i] !== largest) pixels.data[i * 4 + 3] = 0;
          ctx.putImageData(pixels, 0, 0);
          return { tile, eye: 236 + (eyeY - footY) * scale };
        });
        // Each knot specifies normalized clip time, drawing, forward lean and chest lift.
        // The lower body stays planted. Head and upper torso follow the eye-line
        // between adjacent keys while the attack silhouette changes on the accent.
        const idle = [
          [0, 0, 0, 0],
          [0.32, 0, 1, -3],
          [0.55, 0, 2, -4],
          [0.82, 0, -1, -1],
          [1, 0, 0, 0],
        ];
        const attack = [
          [0, 0, 0, 0],
          [0.28, 1, -6, 3],
          [0.46, 2, 8, -2],
          [0.6, 2, 11, 0],
          [0.77, 1, 1, -1],
          [1, 0, 0, 0],
        ];
        const skill = [
          [0, 0, 0, 0],
          [0.3, 1, -3, 2],
          [0.48, crystal ? 3 : 2, 4, -4],
          [0.68, crystal ? 3 : 2, 6, -6],
          [1, 0, 0, 0],
        ];
        const ultimate = [
          [0, 0, 0, 0],
          [0.24, 1, -5, 4],
          [0.42, 3, -3, -8],
          [0.56, 3, 2, -10],
          [0.65, 2, 10, -4],
          [0.8, 2, 8, -1],
          [1, 0, 0, 0],
        ];
        const clips = {};
        for (const [name, count, knots] of [
          ["idle", 16, idle],
          ["attack", 12, attack],
          ["skill", 12, skill],
          ["ultimate", 20, ultimate],
          ["still", 1, idle],
        ]) {
          // Gem uses the battle portrait while resting.
          if (crystal && (name === "idle" || name === "still")) continue;
          const columns = Math.min(4, count),
            sheet = canvas(columns * 256, Math.ceil(count / columns) * 256);
          const dest = sheet.getContext("2d");
          for (let f = 0; f < count; f++) {
            const t =
              count === 1 ? 0 : f / (name === "idle" ? count : count - 1);
            const next = knots.findIndex((k) => k[0] >= t && k !== knots[0]);
            const a = knots[next - 1],
              b = knots[next];
            const raw = (t - a[0]) / (b[0] - a[0]),
              blend = raw * raw * (3 - 2 * raw);
            const mix = (u, v) => u + (v - u) * blend;
            const pose = poses[blend < 0.5 ? a[1] : b[1]];
            const eye = mix(poses[a[1]].eye, poses[b[1]].eye);
            const eyeShift = eye - pose.eye + mix(a[3], b[3]);
            const x = (f % columns) * 256,
              y = Math.floor(f / columns) * 256;
            dest.save();
            dest.beginPath();
            dest.rect(x, y, 256, 256);
            dest.clip();
            // Inverse-map each destination scanline. Mapping around the eye and
            // grounded foot avoids cracks or ghost outlines in the in-betweens.
            for (let dy = 0; dy < 256; dy++) {
              const eyeLine = pose.eye + eyeShift;
              const sy =
                dy < eyeLine
                  ? dy - eyeShift
                  : 236 - ((236 - dy) * (236 - pose.eye)) / (236 - eyeLine);
              const weight = Math.max(
                0,
                Math.min(1, (236 - sy) / (236 - pose.eye)),
              );
              dest.drawImage(
                pose.tile,
                0,
                sy,
                256,
                1,
                x + mix(a[2], b[2]) * weight,
                y + dy,
                256,
                1,
              );
            }
            dest.restore();
          }
          clips[name] = sheet.toDataURL().split(",")[1];
        }
        return clips;
      },
      {
        src: master.toString("base64"),
        row,
        landmarks: landmarks[row],
        crystal,
      },
    );
    for (const [name, data] of Object.entries(clips)) {
      const source = directory + "/" + pet + "-" + name + ".png";
      const output = "art/companions/battle/" + pet + "-" + name + ".webp";
      await mkdir(directory, { recursive: true });
      await writeFile(source, Buffer.from(data, "base64"));
      if (!manifest.assets.some((a) => a.output === output))
        manifest.assets.push({ source, output, quality: 0.88 });
    }
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
} finally {
  await browser.close();
}

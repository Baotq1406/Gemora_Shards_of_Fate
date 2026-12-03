# Home assets — 15/11/2026

Generated with built-in image_gen using `cute-crystal-island.png` as reference. No CLI/API fallback. Transparent background enabled for portal, arena, pets, forge and bag; disabled for base. PNG masters and WebP delivery images are in `apps/game-client/public/art/home/`. Buildings have 768 px and 384 px delivery variants. Original alpha preserved; only resize/encoding performed after generation.

## Prism Shrine summon intro

- `dragon-ritual-sanctuary.webp` shows the dragon-wing arch and stone dais. The artwork keeps the area above the dais clear for the floating crest and animated light.
- `dragon-ritual-crest.webp` is a transparent bronze dragon emblem. Refer to the PNG masters in `assets/source/runtime/art/home/` for new exports.
- The intro takes the maximum star rating of the current batch, including equipment. One cyan ring indicates 3★, two amber rings indicate 4★, and three rings with prismatic motes indicate 5★. The same cue applies when replaying a stored batch.

The two PNG masters total 3,182,635 bytes. The WebP files total 183,350 bytes. At runtime the 1672 × 941 background and 512 × 512 emblem together occupy about 7 MiB when decoded to RGBA.

## Prompts

### base

Edit reference to a clean background plate. REMOVE blue portal upper left, giant central crystal shrine, right arena, and lower-left foreground house. Reconstruct grass and pale stone paths in their places. Keep floating island, trees along edges, small back cottage, waterfall, sky. Large open grassy courtyard. Landscape 16:9. No UI, text, characters, new buildings.

### portal

Extract and faithfully reconstruct the blue swirl portal from left of reference. Leaf covered stone arch, cyan crystal, lanterns, stairs and small stone base. One independent isolated asset, whole object centered with generous margin, isometric perspective like reference, thick warm outlines, saturated hand-painted cartoon colors. Genuine transparent background. NO landscape, sky, detached scenery, text, UI, frame, cast shadow outside base. Square canvas.

### arena

Extract and faithfully reconstruct right circular stone arena from reference. Golden crest, red flags, arch and circular stone platform with stairs. One independent isolated asset, whole object centered with generous margin, isometric perspective like reference, thick warm outlines, saturated hand-painted cartoon colors. Genuine transparent background. NO landscape, sky, detached scenery, text, UI, frame, cast shadow outside base. Square canvas.

### pets

Extract central purple crystal sanctuary from reference. Large lavender crystal within gold arch, round pale stone steps, small purple crystal pillars. Add a small dragon egg nestled at foot of crystal to suggest pet care. One independent isolated asset, whole object centered with generous margin, isometric perspective like reference, thick warm outlines, saturated hand-painted cartoon colors. Genuine transparent background. NO landscape, sky, detached scenery, text, UI, frame, cast shadow outside base. Square canvas.

### forge

Create one small cute fantasy forge matching reference houses exactly in art style. Orange tiled roof, cream stone walls, squat chimney, glowing warm forge opening, large anvil and hammer in front, compact stone foundation. One independent isolated asset, whole object centered with generous margin, isometric perspective like reference, thick warm outlines, saturated hand-painted cartoon colors. Genuine transparent background. NO landscape, sky, detached scenery, text, UI, frame, cast shadow outside base. Square canvas.

### bag

Create one chunky rounded leather adventurer backpack with honey gold buckles and large lavender crystal clasp. Friendly cartoon game inventory icon matching reference style, simple readable silhouette at 64px. One bag, no ground. One independent isolated asset, whole object centered with generous margin, isometric perspective like reference, thick warm outlines, saturated hand-painted cartoon colors. Genuine transparent background. NO landscape, sky, detached scenery, text, UI, frame, cast shadow outside base. Square canvas.


# WebP asset delivery

Runtime raster assets live in `apps/game-client/public/art/` as WebP. Keep originals in `assets/source/`; the migrated public PNG masters are retained byte-for-byte under `assets/source/runtime/art/`. SVG icons and QA screenshots are outside this conversion rule.

## Add or rebuild

```sh
npm run assets:add -- --input path/to/generated.png --output art/new-asset.webp --quality 0.88 --width 768
npm run assets:build
npm run assets:check
```

`assets:add` copies the source into the source tree, exports WebP and registers it in `assets/webp-assets.json`. Existing registered outputs are updated by editing the manifest and running `assets:build`. Choose width from actual display size and DPR; omit it to retain the original dimensions. The encoder never enlarges a source. Do not rerun lossy encoding on a previously lossy export when a master exists.

The exporter uses the existing Playwright dependency and headless Edge. Set `PLAYWRIGHT_CHANNEL` to another installed Chromium channel if needed. No additional image-processing package is required. Canvas WebP encoding is lossy, preserves transparency and strips image metadata; this pipeline does not promise lossless or byte-identical output across browser versions. Animated source files require explicit frame handling. The companion variants are assembled directly from retained, aligned PNG frames with an unchanged 4-by-4 grid.

The client build runs `assets:check` before lint, TypeScript and Vite. It rejects legacy raster files in public, PNG/JPEG/GIF art references in source/public text, invalid WebP headers and missing manifest outputs. Browser tests cover actual decoding, CSS image requests, animation variants and fallback behavior.

## Migration measured on 2026-11-16

| Metric | Before | After |
| --- | ---: | ---: |
| Runtime art bytes | 43,028,389 | 10,538,458 |
| Runtime PNG count | 19 | 0 |
| Runtime WebP count | 43 | 50 |
| Main dragon decoded RGBA bytes | 6,292,352 | 1,497,600 |
| Per companion atlas, full / small | 4,194,304 | 1,048,576 |

Runtime art file bytes fell 75.51%, including removal of 16 duplicate PNGs. This is not the same as first-screen transfer or total browser memory savings. The dragon is now 640x585. A small 512x512 atlas is used only when the displayed frame width times DPR is at most 128 pixels; larger displays retain the 1024x1024 atlas. Home releases background references and its scoped preload cache when unmounted or motion is disabled. Browser decoding/GPU caches are managed by the browser, so immediate process-memory reclamation is not guaranteed.

`AGENTS.md` makes this workflow the default for future asset work in this project. It is a project instruction, not an account-wide installed skill.

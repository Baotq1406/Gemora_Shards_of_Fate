# Gemora_Shards_of_Fate

## Architecture and collaboration

- Choose patterns that fit the gameplay and its expected extensions. Reuse existing types and behavior. Prefer composition and small, explicit interfaces at boundaries such as rules, rendering and storage.
- Document responsibilities, lifecycle, invariants and non-obvious decisions in code, including the reason for constraints that future maintainers must preserve. Keep comments accurate when behavior changes.
- Before creating a file, identify the feature or subsystem that owns it and place it in that feature's existing folder. Keep closely related code, types and styles together, use clear names, and follow `docs/PROJECT_STRUCTURE.md`. Create a new folder only when it represents a clear responsibility. Put shared code at the narrowest common boundary used by its callers, and update imports, links and the structure guide when ownership or paths change. Optimize the layout for finding, maintaining and extending features.
- Before making an important change with meaningful trade-offs, explain the options, strengths, weaknesses and recommendation, and ask the user to choose. Proceed with decisions the user has already approved.

## Visual consistency for game assets

- Use the approved, in-game art from the target screen as the primary reference before creating or revising assets. Check neighboring assets for silhouette, proportions, perspective, surface materials, palette, lighting and level of detail. Start with the matching asset notes in `docs/art/` when available.
- Match Gemora's chibi fantasy art direction. Use readable, rounded shapes, painterly shading and highlights that suit the scene's materials. Carry established visual conventions across related assets, including rarity colors and element cues.
- Art-direct VFX in context with the environment, sprites and HUD. Match their scale, depth, color and lighting to the scene, and make the focus of each animation clear. Keep raw debug shapes, flat neon beams and generic overlays out of final effects unless the reference calls for them.
- Review new art and VFX alongside the existing assets at actual desktop and mobile display sizes. For animated effects, inspect the anticipation, impact and fade as part of the complete sequence before considering the asset complete.

## Required asset delivery workflow

When creating, importing, replacing or optimizing a raster game asset:

1. Preserve the original under `assets/source/`. Never overwrite the only master with a lossy export.
2. Deliver runtime raster images as `.webp` under `apps/game-client/public/art/`. Keep SVG icons as vectors; screenshots and source frames outside public may remain PNG.
3. Use `npm run assets:add -- --input <source-file> --output art/<name>.webp --quality 0.88` to retain a master, encode WebP and register the output. Add `--width <pixels>` only after checking display size and DPR. For registered assets, edit `assets/webp-assets.json` then run `npm run assets:build`.
4. Keep alpha, aspect ratio, sprite grids and anchors intact. Never regenerate artwork merely to convert its format. Use original aligned frames when exporting smaller sprite atlases, not previously lossy WebP.
5. Update every TS/CSS/HTML/JSON reference, including dynamic paths and responsive variants. Remove obsolete public originals only after verifying the retained source and replacement.
6. Run `npm run assets:check`, the game-client build and relevant browser tests. Inspect transparent edges, small details and animation on desktop/mobile before completing the task.
7. Report file-byte savings separately from decoded pixel memory. WebP encoding alone does not reduce decoded RGBA/texture memory; resize or unload assets when appropriate.

The project exporter uses the installed Playwright Chromium browser (Edge by default; override with `PLAYWRIGHT_CHANNEL`). It produces lossy WebP with transparency; use a verified lossless encoder if pixel-exact losslessness is explicitly required. Do not claim this exporter is lossless.

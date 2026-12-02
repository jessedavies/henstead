# Henstead

A cosy 3D browser game about a small chicken farm: you play a farmer with a border collie, tend hens, collect eggs and build up the farm. Three.js and TypeScript, no game engine. A second, older game, Come By (an arcade herding game), shares the repo.

Play online: https://jessedavies.github.io/henstead/ (Come By at /come-by/). Every push to `main` redeploys via `.github/workflows/pages.yml`.

Game design (loops, rewards, every system and why): `docs/GAME_DESIGN.md`. History of the first build session: `docs/SESSION_NOTES.md`. Ideas not yet built: `BACKLOG.md`. Asset sources and licences: `CREDITS.md`.

## Commands
- `npm install`
- `npm run dev`: builds unminified with source maps, serves on http://localhost:5173/, rebuilds on save in `src/` or `assets/` and reloads the page.
- `npm run build`: production build into `dist/` (what Pages deploys).
- There is no test suite. Changes were checked with headless Playwright scripts driving the game through `window.__hs` (see Debugging).

## Layout
- `src/henstead.ts`: Henstead entry. Loads the KayKit models, then imports `farm.ts`.
- `src/farm.ts`: the whole Henstead game (scene, landscape, items, hens, dog, farmer, predators, day cycle, UI, save/load). Large single file by design so far.
- `src/content.ts`: all game content as data: breeds, egg kinds, traits, finds, visitors, neighbours, gifts, levels, unlocks, rosette values. Tune the game here.
- `src/pieces.ts`: models made for Henstead (rounded fox and snake, scarecrow, hay bale, eggs, nest box, pond, fairy ring, butterfly, noticeboard, parcel, mushrooms). Shared by the game and the library.
- `src/buildings.ts`: Henstead's own buildings in the KayKit manner (bevelled shapes, flat colours with a baked bottom-to-top gradient, static parts merged per colour). The modular coop (`makeCoopKit(w, h)`: 1-3 bays, 1-2 storeys), feeder, dust bath, hay stack, sunflowers, bird bath, beehive.
- `src/icons.ts`: renders UI icons from the 3D models (cached data URLs). Every picture in the HUD, cards and journal comes from here.
- `src/kit.ts`: loads packed KayKit models (`assets/models/*.json|bin|png`) and the farmer glTF; shared material per texture atlas; `fetchBinary` falls back to `*.b64.txt` copies.
- `src/kitmodels.ts`: farm pieces built from KayKit models (dog, chickens, farmer with animations, coop, fences, gate, feed patch, decorations, forest model lists).
- `src/models.ts`: models from primitives (all of Come By; Henstead's hawk). The old fox and snake stay for the library's before-and-after.
- `src/audio.ts`: synthesised sounds plus recorded samples and music from `assets/audio`.
- `src/page-farm.html`, `src/page.html`: page markup and CSS for Henstead and Come By. The build appends the bundled script.
- `src/game.ts`: Come By.
- `src/library.ts`, `src/page-library.html`: the design library at `/library/` (look-dev diorama, every model, proposed pieces, UI kit). Not part of the game. **When you add or change a piece, give it a spec in the library in the same change.** The `x_*` packs (finds, new buildings, props) are built from `tools/models-library.json` with the same packer; both the game and the library load them.
- `build.mjs` (exports `buildAll`), `dev.mjs`: build and dev server.
- `tools/pack_models.py`, `tools/models.json`, `tools/recolor.py`: pack chosen KayKit glTF models into `assets/models` (one file per atlas). `recolor.py` repaints KayKit's dog as a border collie.

## Things that are easy to break
- **Saved farms depend on the landscape's random-call order.** `farm.ts` generates trees and bushes from a seeded RNG (`wrand`) and saves cleared obstacles by index. Keep the number and order of `wrand()` calls in the vegetation code unchanged, and append new obstacle types after existing ones (rocks use their own RNG for this reason). Bump `SAVE_KEY` if a change must break old saves.
- **The `hay` item id is the log pile.** Kept for save compatibility; the display name is "Log pile".
- **Vertex colours in packed models are linear**, as three.js expects. `recolor.py` converts its sRGB constants.
- **Models load before the game runs.** `farm.ts` top-level code assumes `kit` is loaded; it is imported dynamically by `henstead.ts`.
- **Forest instancing is tiled** (22-unit tiles, one InstancedMesh per model per tile) so off-screen tiles are culled. A straight swap to KayKit trees was about 1.6M triangles per frame; now about 340k with shadows.
- **Saves are v2** (basket, bag, rosettes, journal, orders, weather, each hen's breed, trait and hearts). v1 saves still load: every old egg becomes cream, breeds come from the hen's colour, and a noticeboard is placed beside the first coop. Keep `loadFarm` accepting both.
- **Eggs are a basket by colour.** `G.eggs` is always the sum of `G.basket`; change eggs only through `addEggs` and `spendEggs`.
- **Finds are fixed per obstacle** by `hidesFind()` (its own hash of id and seed), not by `wrand`, so adding finds never changes a saved landscape.
- **Coops are rectangles, not circles.** A coop item has `w` bays and `h` storeys; placement, collision, navigation and nest boxes all use `coopRect()`. Extending a coop moves its centre (`it.x`) and rebuilds its mesh with `rebuildItem()`. `spent` records eggs put into extensions so removal refunds them.
- **Placement goes through `planAt()`**, which decides new item, coop extension, upstairs, hay stacking or refusal; `nearby()` lists proximity bonuses and `patchGrowth()` applies them. Keep the preview text and the simulation reading the same rules.
- **Walls and regions drive movement.** `navBuild()` collects every fence, closed gate and covered-run side into `walls`, marks them on the nav grid, then labels regions (`buildRegions`), places fence posts and draws pen floors. Collision, `wallBetween()` (line of sight), `regionAt()`, `penned()` and `inRun()` all read from it. Anything that adds a barrier must go into `walls`, or hens will try to walk through it.
- **A covered run belongs to its coop** (`it.run`; its gate is the coop's `open`). It's rebuilt with the coop when the coop widens.
- **Sheets pause the farm.** While a reveal, journal, orders or day-end card is open, `step()` doesn't run.
- **The claude.ai artifact host serves no .bin or .glb files**, hence the base64 `.b64.txt` copies the production build writes. Pages serves the binaries directly.

## Debugging
`window.__hs` exposes game state and helpers (`G`, `farmer`, `dog`, `hens`, `items`, `obstacles`, `standing` (trees, with fade `f`), `step(dt)`, `giveFind(id,x,z)`, `addXP`, `addEggs(kind,n)`, `dawn()`, `openJournal`, `openOrders`, `fillOrder(id)`, `pet(hen)`, `makeOrder`, `whistle`, `buyBird`, `placeAt`, `build`, `navStep`, `wallBetween`, `regionAt`, `ensureNav`, `getWalls()`, `selectBuild`, `toggleBuild`, `save`, `renderer`, `scene`, `screen(x,y,z)`). Example: `for (let i = 0; i < 300; i++) __hs.step(1/30)` advances ten seconds.

## Assets
- KayKit models by Kay Lousberg, CC0. All 27 free packs (original zips) are on the `kaykit-packs` branch of this repo. To use more models: unzip the packs into a folder, add names to `tools/models.json`, run `KAYKIT_DIR=that/folder python3 tools/pack_models.py tools/models.json assets/models`.
- Audio: CC0 and public domain, listed in `CREDITS.md`.

## Owner preferences
- Cosy, low-pressure game: no fail state, gentle predators (they spook hens and steal eggs, never kill).
- Must work well on iPad with touch, not only mouse and keyboard.
- Wants the KayKit look (https://kaylousberg.itch.io/kaykit-forest) and is open to buying paid KayKit packs if they fill real gaps.
- Research before big visual or design changes; keep a backlog of ideas rather than building everything at once.

# Peta Kabut

![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/adeputra403/peta-kabut/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/adeputra403/peta-kabut/reward.svg)

Entry for the [make.fun bounty "Make the best maze game"](https://make.fun/bounty/best-maze-game-20261212-1200).

A lantern keeper must chart **12 foggy mazes** and find the way out before the
lantern oil runs out.

## How it plays

- **12 levels in 3 size tiers** (15×11, 21×15, 27×19). Later mazes add loops,
  so route choice matters.
- **The map fills as you go**: the minimap starts covered in fog and is inked
  in cell by cell as you walk. The exit star is marked from the start — the
  route to it is not.
- **Timed and counted**: every run shows elapsed time, step count, and the
  optimal par route (computed by BFS, including the key detour).
- **Wrong turns cost**: stepping back onto charted ground burns double oil.
  Oil flasks (+25) sit on side branches — detour or push on?
- **Keys and doors** from level 4: the key hides on a far branch, the locked
  door blocks the solution route.
- **Tools**: chalk marks (C) tag junctions so you do not loop; the compass
  (H) points the next step toward key or exit for 8 oil.
- Finish a level for 1–3 stars based on steps vs par. Run out of oil and the
  lantern dies.

Controls: WASD / arrow keys / click an adjacent cell. C = chalk, H = compass,
R = restart level, Enter = next level.

## Run it

Static files, no build step, no network:

```
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` in a desktop browser.

## Structure

- `main.ts` — entry program (Node 22, stdlib): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` via the vendored
  make.fun library.
- `game/src/maze.js` — seeded maze generation (recursive backtracker + loop
  carving), BFS route solving, par and item placement.
- `game/src/main.js` — game state, movement/oil/key rules, input, level table.
- `game/src/render.js` — all drawing: board, minimap, HUD, overlays, menu.
- `game/src/shots.js` — deterministic screenshot states.
- `game/src/random.js` — seeded RNG so every maze is reproducible.
- `vendor/makefun-game.ts` — make.fun kit library, copied unchanged.

MIT licensed.

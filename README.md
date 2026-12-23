# Pasar Malam GP — Setir Bianglala

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/slowwilly20/pasar-malam-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/slowwilly20/pasar-malam-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A single-page, offline 3D kart racer set in an Indonesian night market (*pasar malam*).
The hook: **you steer the whole market** — the stalls, the string lights and the
ferris wheel (*bianglala*) lean and sway with your steering, and the ferris-wheel
steering wheel on your kart spins with every turn. Three laps around the fairground
go from dusk, to lamps-on, to a full neon finale with fireworks.

![Gate 1](https://img.shields.io/badge/gate-1%20passed-2de2e6)
![Gate 2](https://img.shields.io/badge/gate-2%20passed-ffb347)
![Gate 3](https://img.shields.io/badge/gate-3%20passed-ff3d8b)
![Bounty](https://img.shields.io/badge/slowwilly20/pasar-malam-gp-bounty-ffd23f)
![No build step](https://img.shields.io/badge/build-none%20(browser%20ES%20modules)-9b6bff)

## Features

- **Setir Bianglala hook** — market stalls, string lights and the 20 m ferris wheel
  sway with `steerVis`; the kart has a mini ferris-wheel steering wheel; a large
  `BIANGLALA` marquee sits over the fairground.
- **Drift boost in three stages** — hold drift to charge `BLUE → ORANGE → SAMBAL`;
  release at SAMBAL for `SAMBAL BOOST!`. Drift clamps speed at 108 km/h (never drops
  below 60 km/h), boost lifts top speed from 123 to 168 km/h.
- **Four local items**, position-weighted drops, one held at a time, icon + label:
  - `ES TEH` — sweet iced tea boost (top speed 168 km/h)
  - `KERUPUK` — cracker shield; blocks the next bump (`KERUPUK BLOCK!`)
  - `CABAI` — chilli slows the nearest rival ahead to 68 % pace for ~2.8 s
  - `KEMBANG API` — fireworks knock nearby rivals back and shift their lane
- **7 AI rivals** on a fixed 630-unit circuit grid; deterministic pace ramps, lane
  wobble, per-rival finish times; positions computed live.
- **3-lap race flow** — title hero frame → countdown → 3 laps (dusk / lights on /
  neon finale with fireworks) → results card (place, total, best lap) → Race again
  or Space restart.
- **HUD** — lap, position, timer, best lap, 190 px minimap with rival dots, drift
  charge card, item card with USE button, speedometer, wrong-way indicator, toasts.
- **Controls** — keyboard (`↑/W`, `↓/S`, `←→/A D`, `Shift` drift, `Space` item,
  `Enter` restart) and touch (`GAS`, `BRK`, `DRIFT`, `←`, `→`) at mobile widths.
- **Offline / no build** — one HTML file plus the vendored Three.js ES modules.

## Run

No build step. Serve the `game/` folder over HTTP (ES modules need HTTP):

```bash
npx serve game        # or: python -m http.server -d game 8000
# open http://localhost:8000/index.html
```

`game/index.html` imports `./three.module.min.js`, which re-exports from
`./three.core.min.js`; both files sit next to it and must be served alongside.

## Files

| Path | Role |
| --- | --- |
| `game/index.html` | The game: HTML/CSS HUD + inline ES module (simulation, Three.js scene, input, minimap, loop). |
| `game/three.module.min.js` | Vendored Three.js r-module build (unmodified upstream bytes). |
| `game/three.core.min.js` | Vendored Three.js core chunk imported by `three.module.min.js`. |
| `main.ts` | Typed headless reference simulation mirroring the same fixed-step rules (no DOM); `node main.ts` prints an AI-only race order and a scripted full race. |
| `gate3-evidence/` | Final screenshots (1280×800 JPEG), capture report and logs. |
| `gate1-evidence/`, `gate2-evidence/` | Earlier gate evidence (archived). |

## Simulation model

Fixed timestep `1/60 s`, decoupled from rendering (the browser loop accumulates
real time, clamps frame `dt` to 0.25 s and runs up to 16 steps per frame):

- Track: ellipse-like loop `x = 100·sin a·wob(a) + 7·sin(2a+0.4)`, `z = 64·cos a·(1+0.04·sin 3a)`,
  `a = 2π·distance/630`.
- Kart: `speed` in units/s, HUD `km/h = round(|speed|·8)`. Top speed 15.4 (123 km/h),
  boost 21 (168 km/h), drift 13.5 (108 km/h), off-road 8.2 (66 km/h), reverse −4.2.
- Steering: `lateral` moves at 6.6 units/s (scaled by speed/4 below 4 u/s), decays
  0.6 units/s when released, clamped to ±12; road half-width 8.4.
- Rivals: base speeds 13.8–15.0 u/s from grid `[-34,-18,-5,8,23,39,56]`; 1.8 s start
  ramp; `CABAI` ×0.68; hit-from-behind −0.35 or shield −0.9 knockback.
- Collision: `|gap| < 2.05` and `|Δlane| < 1.5` with 0.85 s cooldown → `BUMP!`:
  speed ×0.82, lateral push ±1.15. With `KERUPUK` shield: `KERUPUK BLOCK!`, no speed loss.
- Item boxes: 12 boxes, 6 s respawn, pickup needs `|Δdistance| < 1.8` and
  `|Δlateral| < 1.7`. Roll weights by position `c = clamp((pos−1)/7, 0, 1)`:
  `w = [3.4−c, 3−1.5c, 0.9+1.9c, 0.65+2.7c]` → es-teh / kerupuk / cabai / kembang-api.

`node main.ts` runs the same rules headless (Node ≥ 22.6, type stripping) and prints
the AI-only race order and a scripted player race.

## Verification evidence

- Gate 3 screenshots (1280×800, JPEG q88, ≤ 256 KiB each), captured from the frozen
  plain build and read visually by the operator seat:
  `gate3-evidence/01-hero-title.jpg`, `02-mid-drift-boost.jpg`,
  `03-lap3-neon-finish.jpg`, `04-results.jpg`, plus `capture-report.json`.
- Automated browser checks (`verify.cjs`, kept outside the repo): title → start →
  controls (throttle 1 s/3 s, off-road clamp 66 km/h, steer L/R, recovery, brake,
  reverse + WRONG WAY, W/A/S/D aliases), drift stages + boost peak, all four items
  on `/instr/` and `/plain/`, collision `BUMP!` and `KERUPUK BLOCK!`, Space /
  button restart, touch at 390×844, and a scripted 3-lap race to the results card.
- AI balance and spread: **UNVERIFIED** — see `main.ts` output for reference numbers only.

## Notes

- `gate3-evidence/` is the current set. It supersedes the screenshots of the older
  build `ce270df9…` (kept only in the operator audit folder).
- No public repo, no submit, no external API, no copyrighted assets; Three.js is
  vendored unmodified with its own MIT license header.
- `qoder-system-prompt.txt` records the authoring session metadata and public brief;
  the private internal system prompt is not reproduced verbatim.

Built for the makefun bounty brief — **Pasar Malam GP: Setir Bianglala** — with Qoder CLI.

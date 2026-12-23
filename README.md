# Pasar Malam GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/slowwilly20/pasar-malam-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/slowwilly20/pasar-malam-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A neon Indonesian night-market kart racer. The pasar malam wakes up as you
race: lap 1 at dusk with shuttered stalls, lap 2 the ferris wheel and string
lights switch on, lap 3 full neon with fireworks over the finish straight.
Drifting charges a three-stage sambal boost; local items (es teh, kerupuk
shield, cabai, kembang api) keep last place in the race.

## Start locally

From the repository root with Node.js 22, run `node serve.ts` and visit
http://localhost:8080/ in Chrome. Use the local server because the game
loads as a JavaScript module.

## How to play

Arrows/WASD to drive, hold Shift to drift, Space for item. Touch buttons
appear on mobile. Three laps against seven AI rivals; position, lap, timer
and minimap stay on the HUD. Restart is one click from the results screen.

The game is static files under `game/` (three.js vendored beside the page),
with no network requests.

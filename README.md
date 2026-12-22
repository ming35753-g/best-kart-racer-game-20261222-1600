# Pepper Cove Kart Clash 🌶🏎️

[![bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ming35753-g/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ming35753-g/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original top-down kart racer built for the make.fun
[best kart racer game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
Eight karts, three laps around a seaside cove, and a race that is never settled
until the line: item boxes hand out comeback weapons, drifting charges a
mini-turbo, and a signed dirt shortcut cuts the lighthouse hairpin — if you dare.

## The race

- **You are Pip** in the pepper-red kart, starting on a grid of eight distinct
  rivals (Marina, Basil, Sunny, Violet, Coco, Minty, Pepper), each with their
  own colour and driving temperament.
- **3 laps** with a giant lap counter, live standings, race clock, speedometer
  and a minimap showing every kart and the dashed shortcut.
- **Items from ? boxes**, weighted by position so the back of the pack fights
  back: 🌶 Pepper Boost, 🌰 homing Acorn Shell, 🍌 Banana Peel, 🫧 Bubble
  Shield, ⭐ Starfruit Surge (fast, untouchable, tag rivals to spin them).
  One hit = exactly one spin, then brief mercy invulnerability.
- **Drift with intent**: hold Shift through a bend, charge blue then orange
  sparks, release for a mini-turbo. Grass bogs you down; the dirt shortcut is
  narrower and slower but much shorter.
- **Feel**: velocity-vector physics with real grip, skid marks, boost flames,
  particles, synthesized WebAudio engine/music/effects — no assets, no network.

## Controls

| Input | Action |
|---|---|
| ↑ ↓ ← → / WASD | drive |
| Shift (hold in a bend) | drift, release for mini-turbo |
| Space / E / click | use item |
| Mouse hold | accelerate + steer toward pointer |
| Enter / click | start, race again |
| R | restart race |

## How to run

```sh
node serve.ts          # then open http://localhost:8080/
```

Or serve the `game/` folder with any static HTTP server and open `index.html`.
The game is plain ES modules on a canvas — no build step, no dependencies,
no network requests.

Deterministic modes for testing and screenshots: `?shot=grid|race|item|finish`
poses a scene, `?bot=1&seed=N` lets the AI drive your kart for a full race.

## Layout

- `game/src/track.js` — circuit spline, shortcut, grid, item rows
- `game/src/karts.js` — the eight racers and ranking
- `game/src/physics.js` — grip, drift, collisions, spins
- `game/src/items.js` — item boxes, roulette, shells and peels
- `game/src/ai.js` — rival drivers and item manners
- `game/src/render.js` — pre-rendered cove scenery, karts, particles
- `game/src/hud.js` — position, lap, item slot, standings, minimap
- `game/src/screens.js` — title, countdown, results
- `game/src/audio.js` — synthesized engine, music and effects
- `game/src/input.js` — keyboard and mouse
- `game/src/main.js` — race control, camera, shot/bot modes
- `main.ts` — make.fun hand-in: copies `game/` + `screenshots/`, writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).

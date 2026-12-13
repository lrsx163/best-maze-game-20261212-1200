# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/lrsx163/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/lrsx163/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**🏮 Lantern Labyrinth** — get the Sun Keys, dodge the wardens, escape!
Five procedurally generated mazes, each fully visible on one bright board:
dark walls, warm charted floor, cool fog tint where your map is still blank,
and a golden lantern glow that shrinks as the oil drains.

- 🔑 **Sun Keys + locked EXIT** — every key is a big labelled beacon; the exit
  stays sealed (`EXIT 1/3`) until all keys are held, then flips to
  `EXIT OPEN!`. Taking a key sounds the alarm and the wardens converge.
- 👹 **Wardens that hunt** — PATROL waypoints, HUNT along breadth-first
  shortest paths with a red halo, a `!` badge and a `WARDEN N STEPS!`
  warning, STUNNED by your lantern flare.
- 🗺 **A map that fills as you go** — `MAP FILLED 68%`, a live minimap with
  you / keys / exit / wardens, and charted floor that stays warm gold.
- ◆ **Shards** refill lantern oil, add time and build a combo multiplier.
- ⚡ **Dash stamina, three difficulties, touch pad, pause and mute.**
- ⏱ **Timed and counted** — clock, score, steps, shards, map %, best escape.
- 🔊 All sound is WebAudio synth; no assets, no network, static files only.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: arrows / WASD move, SHIFT dash, SPACE lantern flare (stuns wardens,
costs oil), P pause, M mute. Touch: on-screen pad, tap right side to flare.
`?seed=N` replays a maze; `?selftest=1` runs the solvability / key / gate /
map / victory assertions in the browser console.

## How it is built

One job per file under `game/src/`: `mazeGeneration.js` (backtracker
labyrinths braided with loops, solvable by construction), `pathfinding.js`
(BFS hunt paths), `fogOfWar.js` (lantern sight + filling map),
`wardenEnemies.js` (alert states + hunt distance), `renderMaze.js` (bright
board, labelled actors, minimap, HUD, screens), `audioSynth.js`,
`seededRandom.js`, and `main.js` (game loop, pickups, levels, screenshot
presets, self-test). `main.ts` hands the game in with `buildDossier` from
the kit's `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>

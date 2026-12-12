# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/lrsx163/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/lrsx163/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Labyrinth** — a fog-bound maze game. Carry your lantern through five procedurally
generated labyrinths, gather every Sun Key to unlock the Bell Gate, and escape before the
clock dies — while stone wardens patrol, sense you, and HUNT along true shortest paths,
their red pursuit line drawn on the board for you to break.

- 🏮 **Fog, charted map, lantern light** — three readable bands: black fog where you have
  never been, dim slate where your map is charted (`FILLING MAP 68%` + minimap + breadcrumb
  trail), warm gold inside the lantern's dashed sight ring, which shrinks as oil drains.
- 🗝 **Sun Key beacons + locked EXIT** — keys glow through fog with a labelled beacon; the
  EXIT stays sealed (`EXIT 🔒 1/3 KEYS`) until every key is held, and taking one sounds the
  alarm so wardens converge.
- 👹 **Wardens with named alert states** — PATROL waypoints, HUNT (breadth-first pathfinding,
  red dotted pursuit path, `DANGER — N steps!` meter), STUNNED by your lantern flare.
- ◆ **Shards that matter** — refill lantern oil, add time, and build a combo multiplier.
- ⚡ **Dash stamina, spike traps, compass aid, difficulty levels, touch pad + swipe.**
- ⏱ **Timed and counted** — clock, score, steps, shards, map %, best escape time saved.
- 🔊 All sound is WebAudio synth; no assets, no network, plain static files under `game/`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: arrows / WASD to move, SHIFT to dash, SPACE for a lantern flare (stuns wardens,
costs oil), P pause, M mute. Touch: on-screen pad or swipe. `?seed=N` replays a maze;
`?selftest=1` runs the solvability / pathfinding / gate / trail assertions (12 checks).

## How it is built

One job per file under `game/src/`: `mazeGeneration.js` (recursive-backtracker labyrinths,
braided with loops, solvable by construction), `pathfinding.js` (BFS hunt paths + compass),
`fogOfWar.js` (lantern sight radius + explored map), `wardenEnemies.js` (alert states +
hunt distance), `renderMaze.js` (fog bands, hunt paths, minimap, HUD, screens),
`audioSynth.js`, `seededRandom.js`, and `main.js` (game loop, pickups, levels, trail,
screenshot presets). `main.ts` hands the game in with `buildDossier` from the kit's
`vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>

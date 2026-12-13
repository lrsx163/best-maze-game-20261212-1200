# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/lrsx163/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/lrsx163/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Labyrinth — moon portals and decoy bells.** Carry a lantern
through five themed, procedurally generated mazes. Gather every Sun Key
to open the gate, slip through moon portals the wardens cannot follow,
and ring a decoy bell to draw the hunt away from you. Your lantern
charts the map as you go; the oil, the clock and three lives are always
running down.

- **Three kinds of warden** — the hooded Patroller walks long rounds and
  senses you from afar, the horned Hunter is fastest once it has your
  scent, and the crowned Gatekeeper holds its post by the exit and only
  leaves it for a short, furious charge. Taking a Sun Key sounds the
  alarm and they all converge.
- **Moon portals** — linked rings of pale light from level 2 on. Step in
  one, out the other; the hunt loses your scent.
- **Decoy bells** — pocket one, press E, and every warden converges on
  the ringing for six seconds while you slip the other way.
- **A map that fills** — charted floor stays warm gold, fog stays cool,
  and the side panel tracks the charted share with a live minimap.
- **Shards** refill lantern oil, add time and build a combo; dash
  stamina, a lantern flare that stuns, three difficulties, touch pad,
  pause and mute. Timed and counted: clock, score, steps, shards,
  map %, best escape. All sound is WebAudio synth; static files only,
  no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: arrows / WASD move, SHIFT dash, SPACE lantern flare (stuns
wardens, costs oil), E ring a decoy bell, P pause, M mute. Touch:
on-screen pad, tap right side to flare. `?seed=N` replays a maze;
`?selftest=1` runs the solvability / key / portal / decoy / gatekeeper /
map / victory assertions in the browser console.

## How it is built

One job per file under `game/src/`: `mazeGeneration.js` (themed
backtracker labyrinths braided with loops, portals and bells placed on
open floor, solvable by construction), `pathfinding.js` (BFS hunt
paths), `fogOfWar.js` (lantern sight + filling map), `wardenEnemies.js`
(patroller / hunter / gatekeeper tempers, decoy lure), `renderMaze.js`
(quiet themed board, figure-drawn actors, minimap, screens),
`audioSynth.js`, `seededRandom.js`, and `main.js` (game loop, portals,
bells, pickups, levels, screenshot presets, self-test). `main.ts` hands
the game in with `buildDossier` from the kit's `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>

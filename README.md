# makefun-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mytlyy2026/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mytlyy2026/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Pocket Pitch Soccer** — an original 2D top-down 5v5 soccer game in plain static files. You captain the red home side against the blue visitors on a marked pitch with two goals, a live scoreboard and a two-minute clock: pass your way up the pitch, press to win it back, and shoot before the whistle. Passes travel with a visible trail, shots rise off the turf, the crowd erupts when the ball crosses the line, and every player runs on stamina — sprint too much and your legs go. First to 3 goals or the full-time whistle ends the match, and the results sheet shows the score, shots and the time of the best goal. Fully synthesized WebAudio whistle, kicks and crowd (no audio files).

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080 — or just open game/index.html in desktop Chrome
# hand the entry in the way the grader does:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

**Controls:** WASD or arrow keys to move your captain · Space or J to pass (or click a teammate / a spot to pass there) · K to shoot · Hold Shift to sprint (drains stamina) · P pause · M mute · Enter to start and to restart instantly. Two minutes, first to 3 goals wins; win the ball high, keep your shape, and shoot when the keeper is off his line.

Source layout (one job per file): `game/src/config.js` pitch, teams and tuning, `random.js` seeded RNG, `input.js` keyboard and mouse, `ball.js` ball physics and shots that rise, `players.js` players and stamina, `ai.js` teammates, pressing and the goalkeeper, `world.js` match flow, goals and stats, `render.js` pitch, players, crowd and HUD, `audio.js` synthesized sound, `shots.js` deterministic screenshot scenes, `main.js` wiring and loop.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zesty-walrus-57-9152&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

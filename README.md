# eyewall-storm-probe-pilot

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/abbinaruto/eyewall-storm-probe-pilot/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/abbinaruto/eyewall-storm-probe-pilot/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**EYEWALL — Storm Probe Pilot.** Fly a twin-prop research plane out of
Kestrel Field, penetrate a hurricane's rainbands and eyewall, drop
instrument probes on the glowing rings at the right altitude, then land
home with the data. Three sorties — Cat 1 Lina, Cat 3 Maro, Cat 5 Vesk —
with rising wind, hail and turbulence, and shrinking fuel. The eyewall
holds the best data and the worst damage: every sortie is a decision
about how much hull to trade for science.

## Fly it

- **W/S** throttle · **A/D** or **←/→** bank · **↑/↓** pitch (↓ climbs, like a yoke)
- **SPACE** drop probe · **C** chase/cockpit camera · **P** pause · **H** help
- **1/2/3** choose sortie · **R** restart · hold the mouse to steer

Watch airspeed, altitude and heading on the lit instruments, the gold
ring on the storm radar, and your fuel, hull and probe racks. Stall,
hail, severe turbulence and low fuel all warn you — the storm does the
rest. Land back on the strip to bank the bonus and earn your grade.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

The game is static files under `game/` with no build step and no network
requests; any static HTTP server works. `main.ts` is the hand-in program
that copies `game/` and `screenshots/` to the output directory and
writes `dossier.json`.

Source layout: `game/src/config.js` (sorties), `world.js` (storm and
weather), `flight.js` (flight model), `render.js` (chase view),
`hud.js` (instruments and radar), `input.js`, `audio.js` (procedural
cockpit sound), `main.js` (objectives and scoring).

---
<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>

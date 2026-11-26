# Caldera Skies

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/sehabudien/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/sehabudien/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Caldera Skies** — one island, three legs, one bush plane. An original flight
game for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057).

Fly the "CALDERA AIR" bush plane around an island archipelago: a volcano
(Caldera Peak), a lighthouse, a town, palm groves and a single airstrip on
the south shore. One sortie, three legs — a five-ring run, an island tour of
three checkpoints, then a landing back on the strip. Fuel drains with
throttle, hard landings and terrain scrapes add damage, and clean rings build
a combo.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step.

- **↑ / ↓ or W / S** — pitch up and down
- **← / → or A / D** — bank and turn
- **SHIFT / CTRL** — throttle up / down
- **SPACE** — flaps (slower, steadier, for landing)
- **C** — cockpit view toggle, **P** — pause, **R** — restart sortie

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library.

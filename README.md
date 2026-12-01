# SEEDKEEPER — 12 Crops. 4 Seasons. 1 Frost.

[![Make.fun bounty](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/dewikagura/seedkeeper-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/dewikagura/seedkeeper-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

A complete gardening game for the [make.fun "Make the best gardening game" bounty](https://make.fun/bounty/best-gardening-game-20261201-2200). Plant seeds in beds, water them with the can, watch crops grow through four stages, and harvest before the season ends — because the Frost comes on Winter Day 6.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, no account.

- **Plant:** click a seed on the left shelf (or press 1–9), then click an empty bed.
- **Water:** with the watering can in hand, click a planted bed. The can holds 12 waterings and refills at dawn — plan your water.
- **Harvest:** click a ripe crop (marked RIPE). Harvesting the same crop in a row builds a combo worth up to double.
- **Seasons:** each crop has its season. In-season crops grow fast and pay full price; out-of-season ones grow slowly and pay half, and unripe crops wither when the season changes.
- **Threats:** weeds choke growth and pests nibble progress — clear them with the trowel (C).
- **End the day:** press Space or the END DAY button. After Winter Day 6 the Frost falls and the final score is tallied.

## The game

- 12 original crops across 4 seasons (Spring, Summer, Autumn, Winter), 6 days each — 24 days in a year.
- 24 beds (4 beds × 6 plots), growth stages seed → sprout → growing → mature, each crop drawn recognisably at every stage.
- Water economy, season-fit growth and pricing, row combos, weeds and pests, a season calendar, and a seed + harvest inventory on screen at all times.
- Synthesised WebAudio sounds (no audio files). Press M to mute.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own code, taken in a browser:

1. `1-title.jpg` — title screen
2. `2-spring.jpg` — Spring gameplay: planting and watering, full HUD
3. `3-autumn.jpg` — Autumn gameplay: full beds at several growth stages, harvests
4. `4-harvest.jpg` — the Frost end screen with the final score

To reproduce them, serve `game/` and open `?shot=start`, `?shot=spring`, `?shot=autumn`, `?shot=end` (see `shots.json`).

## Entry

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (the kit's copy, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).

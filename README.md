# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Efendiiii/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Efendiiii/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall — Last Hearth of the Ashen Vale.** A complete 2D survival game that runs in a desktop browser from static files, no network needed. You are Ash, a wanderer in a seeded vale: gather wood, stone, berries, fiber and mushrooms by day; raise a campfire, palisade walls, torch posts and a lean-to shelter before dusk; and survive the wolf packs that hunt by night. Health and hunger, a six-slot pack, a day/night clock with real darkness and firelight, axe combat, score for every day survived, and a game-over ledger when the hearth goes dark.

- Day/night cycle: 120-second days (day, dusk, night) with a darkness overlay and light radii around Ash, campfires and torches
- Health + hunger: hunger drains faster at night; starving drains health; campfire warmth slowly heals
- Inventory: wood, stone, berries, fiber, mushrooms, meat — eat with Q / Z / X
- Gather + build: hold E beside trees, boulders, bushes, grass and mushrooms; press 1–4 to pick a blueprint (campfire, wall, torch, shelter) and click to raise it
- Threat: wolf packs spawn each night, hunt Ash, chew through walls, and drop meat
- Sound: all effects synthesized with WebAudio — no audio files

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Play with keyboard and mouse: WASD / arrows to move, E to gather, click to swing the axe, 1–4 + click to build, Q / Z / X to eat, P to pause, M to mute, R to restart. Screenshots: `?shot=start|day|night|end&seed=1` stages a deterministic scene (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=4fxfm1jz&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

# Survey Vanguard

A single-canvas space exploration game built for make.fun's
*best space exploration game* bounty.

You pilot the **Survey Vanguard**, a small ship that drifts through a 12-sector
expanse of stars, nebulae, and seven worlds a sector. Each world holds a resource
worth surveying — survey it by easing up to it and holding **E** — and the scan
fills over a few seconds, banking survey credits. Burn fuel to thrust, spend 28
fuel at the jump gate to push into the next sector, and keep the hull intact:
impacts cost 14% hull. Reach 12 sectors surveyed to win.

**Controls:** ←/→ turn · ↑ thrust · ↓ retro · **E** survey · **Space** jump · **P** pause

![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/4rland/makefun-best-space-exploration-game/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/4rland/makefun-best-space-exploration-game/reward.svg)

[Play on make.fun](https://make.fun/c/best-space-exploration-game-20261204-1200)

## Build

No build step. `node main.ts` copies `game/` and `screenshots/` into `/output`
and writes `output/dossier.json`, the bundle the judge reads. Run it twice for a
determinism check (`node determinism.ts`) — the dossier is byte-identical every
run.

## Screenshots

| Scan in progress | Sector map | Survey log |
|---|---|---|
| ![](screenshots/1-scan.jpg) | ![](screenshots/2-sector.jpg) | ![](screenshots/3-log.jpg) |

## License

MIT — see [LICENSE](LICENSE).

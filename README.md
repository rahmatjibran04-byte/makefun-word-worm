# Word Worm

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rahmatjibran04-byte/makefun-word-worm/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rahmatjibran04-byte/makefun-word-worm/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete word game for the [make.fun "Build a Word Game People Want to Play" bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01): a snake that spells words letter by letter. Steer the worm around a garden grid and eat the letters of the target word **in spelling order** — a later letter eaten too early costs a life.

## How to play

- **Steer** with Arrow keys / WASD, or tap the on-screen arrows.
- **Eat the glowing next letter** to fill the word's slots: +100 points × your streak, and the worm grows.
- **Wrong letter, wall, or running out of time** costs 1 of 3 lives; the worm shrinks and the board resets with a short breather.
- **45 seconds per word, 5 words a game**, from 4 letters up to 8, with more decoy letters and a faster worm at each level. Finishing a word pays a bonus plus 10 points per second left.
- The side panel always shows the next letter to eat, words done, best streak, and best score. Sounds are synthesized with WebAudio — no audio files.

## Run it locally

Serve `game/` with any static server and open `index.html` in desktop Chrome. No build step, no network request:

```sh
node serve.ts
# then open http://localhost:8080
```

Screenshots are staged deterministically with `?shot=start|play|end&seed=N` (see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).

# Battle Plan

A phone-first hex tactics game. Drag from your yards to march troops, chain several yards in one stroke, and capture every yard on the map. It also plays with a mouse. Progress and gold are saved in the browser. There are no ads and no purchases. Gold comes only from winning maps, and it is spent only on the strike.

## Play locally

```bash
python3 -m http.server 8080
```

Open the URL the server prints. A module page needs a local server; opening the file directly will not load it.

```bash
npm test
```

That runs the rules checks and a bot that must clear all 30 maps.

## Gold

Guides for the hex game this is inspired by never publish a per-level gold table. A player note describes the lower-left battle button as costing 250, so the strike costs **250**.

A typical first clear that keeps a 250 strike expensive is about `50 + 2×(level−1)`. A typical repeat is about 20. Battle Plan pays double that:

- First clear of map N: `100 + 4×(N−1)` gold (map 1 is 100, map 30 is 216)
- Clearing a map again: 40 gold

Losing pays nothing and takes nothing.

## GitHub Pages

The playable site is the `gh-pages` branch, same as the other apps in this account. Asset URLs are relative (`./js/...`), so the game loads under `https://<user>.github.io/<repo>/`.

`docs/github-pages-workflow.yml` is the Actions workflow. It is kept out of `.github/workflows/` because a token without the `workflow` scope rejects that folder. To publish with Actions, copy it there and set Pages to GitHub Actions. Until then, push the static files to `gh-pages` and set Pages to that branch, folder `/`.

`404.html` sends an unknown path back to the project root (one leading path segment).

## Install on a phone

Open the hosted site in the phone browser, then use **Add to Home Screen** or **Install app**. The first visit needs a network connection. After that the installed copy opens offline.

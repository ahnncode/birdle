# Architecture

A guide to finding your way round the code. Read `README.md` first for what the game is.

## The shape

```
pipeline/ (Python)  ->  data/*.json  ->  core/ (TypeScript rules)  ->  cli/  (terminal game)
                                                                    ->  web/  (React app)
```

Data flows one way. The pipeline runs rarely and writes JSON files that are committed. Everything else reads those files and never touches the network to play. The rules live in `core/` and nowhere else, so the terminal game and the web app cannot disagree.

## pipeline/: building the dataset

`python -m birdle_pipeline build` downloads two open sources, joins them and writes `data/birds.json` (677 species) and `data/birds.meta.json` (sources, licences, counts). Stages, one module each: fetch (pinned by checksum), parse, join by scientific name, tier, validate, export. `pipeline/README.md` has the table.

- Species list, taxonomy and how widespread each bird is: USGS Breeding Bird Survey (CC0).
- Measurements, habitat and diet: AVONET (CC BY 4.0).
- `python -m birdle_pipeline photos` is separate. It asks iNaturalist for one openly licensed photo per species and writes addresses and credits to `data/photos.json`. No image files are stored.

The tests (`cd pipeline && python -m pytest`) use small fixtures and the committed dataset. They need no network. Rebuilding the dataset does.

Every source's licence is written up in `docs/data-sources.md` before it is used. That file also lists what is hand-written and not from a source.

## core/: the rules

Pure functions over plain data, no I/O. Start here.

| File | What it holds |
|---|---|
| `src/index.ts` | `Bird`, `compare(guess, answer)` which grades a guess into a `Feedback`, `tiles()`, `remaining()`, the entropy score `expectedBits()`, the greedy `Solver` and `par`, `dailyBird()`, `shareText()` |
| `src/dataset.ts` | Turns `data/birds.json` records into `Bird`s. Plain-language labels for habitat, diet, lifestyle and migration. `inTiers()` |
| `src/describe.ts` | The words shown for a guess and for the answer, shared by both front ends |
| `src/search.ts` | Finding a bird from what a player types |
| `src/lesson.ts` | Nearest relatives (`similarBirds`), what separates two birds (`differences`), the lesson, and the options for a review question (`choices`) |
| `src/families.ts` | English family names, hand-written |

Two ideas carry most of the weight:

1. **A guess is graded on five clues.** Family (same genus is green, same family yellow), size and bill (ratios, with an arrow), habitat and diet. `patternKey()` turns a `Feedback` into a short string; two answers a guess cannot tell apart share a key.
2. **A good guess splits the remaining birds evenly.** `expectedBits()` is the Shannon entropy of that split. The `Solver` always plays the highest-scoring guess; the number of guesses it needs is the puzzle's par. A test fails if any bird needs more than six, so every daily puzzle is solvable.

## cli/: the terminal game

`npm run play`. `game.ts` is plain functions over text, so tests play whole games from a script of typed lines.

## web/: the app

Vite, React 18, TypeScript. No router library, no state library, no backend.

| File | What it holds |
|---|---|
| `src/App.tsx` | The page frame, the four pages by URL hash (`#/`, `#/review`, `#/progress`, `#/credits`), loading and saving, and what happens when a game ends |
| `src/state.ts` | One game: answer and guesses, `status()`, `addGuess()` |
| `src/Game.tsx`, `SearchBox.tsx`, `GuessRow.tsx` | Playing: the search box and the rows of tiles |
| `src/Result.tsx`, `Photo.tsx`, `Lesson.tsx`, `Share.tsx`, `StatsPanel.tsx` | The end of a round |
| `src/progress.ts` | Each day's guesses and result, and streaks and stats worked out from them |
| `src/learning.ts` | Review cards in Leitner boxes and mixed-up pairs. Pure functions |
| `src/Review.tsx` | The review question, and drills for mixed-up pairs |
| `src/ProgressView.tsx` | Birds named, families met, the review list |

State is kept in the browser's `localStorage` under two keys: `birdle:progress:v1` and `birdle:learning:v1`. Both loaders drop anything malformed instead of throwing. There are no accounts and no server.

The page asks no other site for anything while a round is in play. When a round ends, photos load from iNaturalist's image store. With no internet the app simply shows no photo.

## Tests

| Command | What runs |
|---|---|
| `npm run typecheck` | TypeScript over everything |
| `npm test` | Vitest: rules, solvability of all 677 birds, the terminal game, and the web app's components in jsdom |
| `npm run e2e` | Playwright: a real browser against the production build, at desktop and phone sizes |
| `cd pipeline && python -m pytest` | The pipeline |

## Working with no internet

Everything above runs offline once dependencies are installed. Checked on 2026-12-27 with the network cut off: 141 unit tests, 12 browser tests, 74 pipeline tests and the production build.

- `npm ci` and `pip install -r pipeline/requirements.txt` need a package mirror, or bring `node_modules` (about 130 MB) with the code.
- Playwright normally downloads its own browser. Where it cannot, use the installed Chrome: `PW_CHANNEL=chrome npm run e2e`.
- Not possible offline: rebuilding the dataset or the photo list, photos in the running app, and GitHub's CI.

## Decisions worth knowing

- **Size is body mass, not length**, because no open dataset has body length. Thresholds are ratios because mass runs from 3 g to 11 kg.
- **Bill length is the fifth clue** while colour waits on a data source. Without it four birds need all six guesses.
- **The daily bird comes from 374 of the 677 birds** (the backyard and regional tiers). Any bird can be guessed.
- **Nothing from the Cornell Lab is used** (eBird, Merlin, Macaulay Library, Birds of the World). Their terms do not allow it. See `docs/data-sources.md`.
- **The lesson never claims two birds look alike.** There is no plumage data. It reports what the measurements say and says so when they say nothing.

# Birdle

A daily bird-guessing game that teaches you the birds as you play.

You get six guesses to name the bird of the day. Each guess is graded on five clues: family, size, bill length, habitat and diet. Birds you miss come back later until you know them.

**Status:** early. The game rules are a tested library, a data pipeline builds a 677-species dataset from open data, and the daily puzzle is playable in a terminal and in a web app that runs locally. The web app shows a credited photo when a round ends (for 460 of the birds), keeps your streak and stats on your device, and has a result to share. After each round it compares the bird with its nearest relatives; a bird you miss comes back in review until you know it, pairs you mix up get drills, and a progress page shows the birds and families you have named. It is not deployed yet and has no songs. See [ROADMAP.md](ROADMAP.md).

## What is here

| Path | What it is |
|---|---|
| `core/` | Game rules in TypeScript: grading a guess, filtering candidates, scoring guesses by expected information, a greedy solver, the daily pick. `core/src/lesson.ts` finds a bird's nearest relatives and what the data says separates them. `core/src/dataset.ts` turns the dataset into game birds and names the habitat and diet categories in plain words |
| `cli/` | The game in a terminal, built on `core/` |
| `web/` | The web app: Vite, React and TypeScript, built on `core/`. Pages: today's bird, review (`#/review`), progress (`#/progress`), credits (`#/credits`) |
| `data/birds.json` | 677 North American breeding birds with taxonomy, measured traits and a difficulty tier, built by the pipeline. `data/birds.meta.json` holds the sources and licences |
| `data/confusion-pairs.json` | Pairs of birds commonly mixed up by eye, hand-written and approved by Paul; the lesson compares these first. Empty for now: `confusion-pairs.draft.json` is the draft awaiting his check |
| `data/photos.json` | One openly licensed photo for each of 460 birds: address, licence, credit and source page. No image files are in the repo |
| `e2e/` | End-to-end tests: a real browser against the built app |
| `pipeline/` | Python data pipeline: fetch, parse, join, tier, validate, export, and the photo lookup. See [pipeline/README.md](pipeline/README.md) |
| `docs/architecture.md` | How the code is laid out, where to start reading, and how to run it with no internet |
| `docs/data-sources.md` | Licence review of every data, photo and audio source considered |

## Run it

```
npm install
npm test          # rules, solvability, terminal game and web app tests
npm run play      # play today's bird in the terminal (-- --help for options)
npm run dev       # the web app at http://localhost:5173
npm run build     # production build in web/dist
npm run e2e       # browser tests against the build (first: npx playwright install chromium)
npm run report    # best opening guesses and par distribution

pip install -r pipeline/requirements.txt
cd pipeline && python -m pytest && python -m birdle_pipeline build
```

## The clues

| Clue | Green | Yellow | Source |
|---|---|---|---|
| Family | same genus | same family | BBS species list |
| Size | body mass within a factor of 1.25 | within a factor of 2 | AVONET |
| Bill | bill length within a factor of 1.1 | within a factor of 1.5 | AVONET |
| Habitat | same main habitat | | AVONET |
| Diet | same main food | | AVONET |

Size and bill also show an arrow pointing towards the answer. Size is body mass because no open dataset has body length. Thresholds are ratios because mass runs from 3 g to 11 kg. A colour clue is planned; it waits on a data source (see [NEEDS-PAUL.md](NEEDS-PAUL.md)).

Each bird has a difficulty tier from how widely the Breeding Bird Survey records it: 109 backyard, 265 regional and 303 expert birds. The daily bird is drawn from the first two tiers. Any bird can be guessed.

## How clues are scored

A guess splits the remaining birds into groups that would produce the same feedback. The more even the split, the more a guess tells you. `expectedBits` measures that as Shannon entropy. The solver always plays the highest-scoring guess, and the number of guesses it needs is the puzzle's par. Across all 677 birds par is 3 for most, 4 for 123 and 5 for one. The test suite fails if any bird cannot be solved within six guesses, so every daily puzzle is solvable by construction.

## Learning

When a round ends, the lesson lists up to three birds of the answer's family that are nearest to it in size and bill, and what the data says sets the answer apart from each: measurements, habitat, food, habits, and how widely each is recorded. A relative that would have shown every tile green is flagged. The dataset has no plumage or voice, so the lesson does not claim two birds look alike, and it says so when the numbers cannot separate a pair.

A bird you fail to name gets a review card, due the next day; a bird you name only on the last guess gets one due in three days. Review shows its photo and facts and asks which of four related birds it is. A right answer makes the card wait longer (3, 7, 14, then 30 days) and a fifth right answer retires it; a wrong answer starts it again. Picking the wrong bird records the pair, and each recorded pair has a drill of short questions. Three right in a row settles a pair. All of this is kept on your device.

## Credits

Data: species list and taxonomy from the USGS North American Breeding Bird Survey Dataset, 2026 release (CC0 1.0, https://doi.org/10.5066/P144YU3S). Difficulty tiers are computed by us from the same release's route counts. Traits from AVONET, Tobias et al. 2022, Ecology Letters 25: 581-597 (CC BY 4.0, https://doi.org/10.1111/ele.13898); we selected species and renamed fields. Photos are by iNaturalist contributors under CC0, CC BY or CC BY-SA; each is credited under the photo and on the app's credits page, and listed in `data/photos.json`. Birdle is not affiliated with iNaturalist. Full terms are in [docs/data-sources.md](docs/data-sources.md).

Built by Paul with Claude (Anthropic) as a coding collaborator.

## Licence

The code is under the MIT licence, see [LICENSE](LICENSE). The data and photos keep their own terms, listed above and in [docs/data-sources.md](docs/data-sources.md).

# Birdle

A daily bird-guessing game that teaches you the birds as you play.

You get six guesses to name the bird of the day. Each guess is graded on five clues: taxonomy, size, colours, habitat and diet. Birds you miss come back later until you know them.

**Status:** early. The game rules exist as a tested library, and a data pipeline builds a 677-species dataset from open data. There is no web app yet. See [ROADMAP.md](ROADMAP.md).

## What is here

| Path | What it is |
|---|---|
| `core/` | Game rules in TypeScript: grading a guess, filtering candidates, scoring guesses by expected information, a greedy solver, the daily pick |
| `data/seed/birds.json` | 50 hand-entered North American birds used to develop the rules. Trait values are approximate and will be replaced by the pipeline's output |
| `data/birds.json` | 677 North American breeding birds with taxonomy and measured traits, built by the pipeline. `data/birds.meta.json` holds the sources and licences |
| `pipeline/` | Python data pipeline: fetch, parse, join, validate, export. See [pipeline/README.md](pipeline/README.md) |
| `docs/data-sources.md` | Licence review of every data, photo and audio source considered |

## Run it

```
npm install
npm test          # rules and solvability tests
npm run report    # best opening guesses and par distribution

pip install -r pipeline/requirements.txt
cd pipeline && python -m pytest && python -m birdle_pipeline build
```

## How clues are scored

A guess splits the remaining birds into groups that would produce the same feedback. The more even the split, the more a guess tells you. `expectedBits` measures that as Shannon entropy. The solver always plays the highest-scoring guess, and the number of guesses it needs is the puzzle's par. The test suite fails if any bird cannot be solved within six guesses, so every daily puzzle is solvable by construction.

## Credits

Data: species list and taxonomy from the USGS North American Breeding Bird Survey Dataset, 2026 release (CC0 1.0, https://doi.org/10.5066/P144YU3S). Traits from AVONET, Tobias et al. 2022, Ecology Letters 25: 581-597 (CC BY 4.0, https://doi.org/10.1111/ele.13898); we selected species and renamed fields. Full terms are in [docs/data-sources.md](docs/data-sources.md).

Built by Paul with Claude (Anthropic) as a coding collaborator.

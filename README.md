# Birdle

A daily bird-guessing game that teaches you the birds as you play.

You get six guesses to name the bird of the day. Each guess is graded on five clues: taxonomy, size, colours, habitat and diet. Birds you miss come back later until you know them.

**Status:** early. The game rules exist as a tested library. There is no web app yet. See [ROADMAP.md](ROADMAP.md).

## What is here

| Path | What it is |
|---|---|
| `core/` | Game rules in TypeScript: grading a guess, filtering candidates, scoring guesses by expected information, a greedy solver, the daily pick |
| `data/seed/birds.json` | 50 hand-entered North American birds used to develop the rules. Trait values are approximate and will be replaced by the pipeline's output |
| `pipeline/` | Reserved for the data pipeline (taxonomy, traits, ranges, photos, songs) |

## Run it

```
npm install
npm test          # rules and solvability tests
npm run report    # best opening guesses and par distribution
```

## How clues are scored

A guess splits the remaining birds into groups that would produce the same feedback. The more even the split, the more a guess tells you. `expectedBits` measures that as Shannon entropy. The solver always plays the highest-scoring guess, and the number of guesses it needs is the puzzle's par. The test suite fails if any bird cannot be solved within six guesses, so every daily puzzle is solvable by construction.

## Credits

Built by Paul with Claude (Anthropic) as a coding collaborator.

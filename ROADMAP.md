# Roadmap

Work top to bottom. Tick a box only when the work is merged and CI is green. Add dated notes to `DEVLOG.md`.
Anything that needs Paul (an account, an API key, a licence decision, making something public) goes in `NEEDS-PAUL.md` and is skipped until he answers.

**Direction, set by Paul on 2026-12-27.** Birdle becomes a learning platform about birds, not only a daily guessing game. The logic puzzle (Flock Logic) is the centrepiece: the part meant to stand on its own and spread. Paul also wants a connection to Merlin Bird ID; what that can be is an open question in NEEDS-PAUL, since Merlin's data cannot be used. From here Paul directs the work session by session, and the daily unattended build is paused. The sections from "Flock Logic" down are a starting list for him to reorder, cut and add to.

Decisions so far: North American birds first. Five clues: family, size (body mass), bill length, habitat, diet; colour joins when its data is cleared. The daily bird comes from the backyard and regional tiers; any bird can be guessed. Python for the pipeline, TypeScript and React for the app. Starting fresh (the repo was empty).

## Week 1: data and rules
- [x] Game rules library with tests (`core/`)
- [x] Seed list of 50 birds
- [x] Licence review of every candidate data source, written up in `docs/data-sources.md` (taxonomy, traits, ranges, photos, audio). No source is used before its terms are recorded. xeno-canto is still unreviewed, see NEEDS-PAUL
- [x] Pipeline skeleton in `pipeline/`: fetch, validate, join, export, with schema tests
- [x] Taxonomy and measured traits for all North American species (677 species that breed in the US and Canada; winter-only visitors and most seabirds are not on the source list, see NEEDS-PAUL)
- [x] Habitat and diet clues from sourced data (AVONET's categories, with plain-language labels), replacing the hand-entered seed. The size clue moved from length to body mass, since no open source has body length. A bill-length clue was added as the fifth tile while colour is blocked
- [ ] Colour clue from sourced data. Blocked: needs Paul's answer on the plumage colour data, see NEEDS-PAUL. The rules already grade colour as a sixth tile when a bird has colour data
- [x] Difficulty tiers (backyard, regional, expert) from observation frequency: the share of Breeding Bird Survey routes that recorded each species since 2015
- [x] Command-line game that plays against the real dataset (`npm run play`)

## Week 2: the web app
- [x] Vite, React and TypeScript app in `web/` using `core/`
- [x] Daily puzzle: search box, five-tile feedback rows, win and loss states
- [x] Photo reveal, with the credit shown under every photo. 460 of 677 birds have an openly licensed photo (iNaturalist, CC0, CC BY and CC BY-SA only); the rest show none, see NEEDS-PAUL
- [ ] Song clue. Blocked: needs Paul's answer on xeno-canto, see NEEDS-PAUL
- [x] Credits page built from `data/birds.meta.json` and `data/photos.json` (`#/credits`), linked from the footer of every page
- [x] Share grid, streaks and stats stored on the device. Today's guesses survive a reload
- [x] End-to-end tests in CI: a real browser against the production build, at desktop and phone sizes
- [ ] Deploy preview. Blocked: needs a hosting site and token from Paul, see NEEDS-PAUL. Until then CI attaches the built site to each run as a download

## Week 3: learning
- [x] Post-game lesson: the bird, its nearest relatives by size and bill, and what the data says sets it apart from each. These are relatives the clues find close, not look-alikes by eye: there is no plumage data yet. A hand-made list of classic confusion pairs is drafted and waits for Paul's check, see NEEDS-PAUL
- [x] Spaced-repetition review queue for missed birds (`#/review`): a lost bird is due the next day, then after 3, 7, 14 and 30 days. A bird named only on the last guess joins one step along
- [x] Confusion tracking: which pairs a player mixes up, and drills for them
- [x] Progress view: birds known, families covered (`#/progress`).

## Flock Logic: the logic puzzle (centrepiece)
- [ ] Puzzle model and solver: a logic grid built from real bird facts (who is at which feeder), with a constraint solver that proves each puzzle has exactly one solution
- [ ] Generator: clue types drawn from the dataset (family, size order, bill, habitat, diet), a daily puzzle from the date, and a difficulty grade from the deductions the solver needs, so that no puzzle needs a guess
- [ ] The puzzle in the web app: grid, notes, undo, a check, and hints that explain the next deduction
- [ ] After solving: what each bird in the puzzle taught, its streak and a result to share

## Learning platform
- [ ] A page for every bird: its facts, photo, relatives and how it differs from them, reachable from search
- [ ] Courses by family and by habitat, built on the review cards
- [ ] Difficulty that adapts to what a player keeps missing
- [ ] Connection to Merlin Bird ID. Blocked: needs Paul's answer on what kind, see NEEDS-PAUL

## Play with friends
- [ ] Field Marks: a two-player duel. Each picks a secret bird and they take turns asking yes/no trait questions
- [ ] Friend groups with a shared daily leaderboard
- [ ] Live race: same bird, same clock (needs a realtime backend, see NEEDS-PAUL)

## Depth
- [ ] Regions and seasons: birds near you this month
- [ ] Song-only and silhouette modes
- [ ] Accessibility pass (keyboard, screen reader, colour-blind safe tiles) and performance budget

## The write-up
- [ ] Explainer on the pipeline and the clue maths, with live figures
- [x] Architecture notes (`docs/architecture.md`)
- [ ] Decision records
- [ ] Final name (several games already use "Birdle")

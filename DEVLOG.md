# Dev log

## 2026-12-27
Done, at Paul's request, to get the repo ready for him to lead:
- Paul set the direction: a learning platform about birds, with the logic puzzle as the centrepiece and a connection to Merlin Bird ID. ROADMAP is reorganised around that. The lists under it are a starting point for him to change.
- The daily unattended build is paused.
- MIT licence added for the code. Data and photos keep their own terms.
- `docs/architecture.md`: where everything is, the two ideas the rules rest on, and how to run with no internet.
- Checked with the network cut off: 141 unit tests, 12 browser tests, 74 pipeline tests and the build all pass. The browser tests can use an installed Chrome (`PW_CHANNEL=chrome npm run e2e`) where Playwright cannot download its own.

Learned:
- One browser test (the won game, desktop) failed once in about 15 full runs and never again, online or offline. Not explained. It happened while a stray server from an interrupted run was still alive, so load is the likely cause.
- A search found no public Merlin interface for other apps. That is a search result, not a reading of Cornell's terms.

Next:
- Paul picks the first milestone. Flock Logic's model and solver is the natural start.

## 2026-12-26 (session 5)
Done: all four Week 3 items.
- Post-game lesson, in the web app and the terminal game. `core/src/lesson.ts` picks up to three birds of the answer's family nearest to it (mass and bill counted in the game's own "close" thresholds, with a little added for a different genus, habitat or diet, and for rarities) and lists what separates the answer from each: mass, bill, wing, tail and leg length where the gap is worth saying, habitat, food, AVONET's lifestyle and migration classes, and the share of survey routes. A relative that would show every tile green is flagged. Relatives with a photo show it, credited.
- Review (`#/review`). A lost daily bird gets a card due the next day. The question shows the bird's photo and facts and asks which of four birds it is: the bird and its nearest relatives. Right answers wait 3, 7, 14 and 30 days, and the fifth retires the card; a wrong answer starts it again. Games lost before today were given cards.
- Mixed-up pairs and drills. A wrong pick in review records the pair, and so does a daily guess that matched the answer on every tile. Each pair has a drill: a photo of each bird that has one, then one question per measured difference ("Which is the heavier bird?"). Three right in a row settles the pair; a new mix-up reopens it.
- Progress (`#/progress`): birds named of the 374 daily birds, families met of 59, the review list with due dates, pairs mixed up, and each family with the birds named in it.
- Each finished day now saves its answer, so the record no longer depends on how the daily bird is drawn.
- Tests: 134 unit and component tests (was 84), 12 browser runs (was 10), including a three-day run through losing, reviewing wrongly, drilling and reviewing rightly.

Learned:
- "Look-alike" is not something this dataset can say. Nearest by family, size and bill gives sensible company for most birds (Lesser Scaup: Ring-necked Duck, Greater Scaup, Redhead; Song Sparrow: Lincoln's, Swamp, White-throated) and misses pairs birders know by eye: Cooper's Hawk is not offered Sharp-shinned Hawk, which weighs a third as much, and Downy Woodpecker is offered Ladder-backed and Nuttall's before Hairy. The page says "nearest relatives", not look-alikes.
- Without a penalty for rarities the nearest relative of American Robin was Dusky Thrush, a vagrant recorded on no survey route. Expert-tier birds now count as further away, and birds on no route further still.
- Of 1,511 bird-and-relative comparisons, 88 have nothing to say: no measurement, habit or abundance separates the two. The lesson says so in those cases and names plumage, voice and range as what does.
- 24 birds are the only one of their family in the game (Osprey, Wrentit, Verdin), so they have no relative to compare. Their review questions draw options from the same order.
- AVONET's migration and lifestyle describe a species across its whole range: American Robin is "migrates long distances" and Bald Eagle's food is "mixed". The lesson carries a line saying so.
- The dataset has scientific family names only. The progress page shows "Anatidae" with its most widespread bird as an example. English family names need a source or hand-writing (NEEDS-PAUL).
- The app's JavaScript is now 463 kB (101 kB gzipped), up 26 kB.

Later the same day, after Paul answered the three new questions:
- A bird named only on the sixth guess goes to review, one step along (due in 3 days). Past sixth-guess wins were given cards.
- English names for all 81 families, written by hand and shown beside the scientific name on the result, in review and on the progress page. A test fails if a family has no name.
- A draft of 60 confusion pairs for Paul to check (`data/confusion-pairs.draft.json`). The lesson and review now put a bird's partners from the approved list first, ahead of its nearest relatives; the approved list is empty until Paul signs off. A test holds both lists to birds in the daily draw. Both hand-written sets are recorded in `docs/data-sources.md`.
- 141 unit and component tests.

Next:
- Move the confusion pairs Paul approves into `data/confusion-pairs.json`.
- Week 4 starts with Flock Logic, which needs no account: a logic-grid puzzle generated by a constraint solver. Friend groups and the live race wait on the backend question.
- Still waiting on Paul: colour, song, photo gaps, hosting.

## 2026-12-25 (session 4)
Done:
- Photo reveal. When a round ends the game shows the bird's photo with the photographer's credit under it and a link to the photo's page. `python -m birdle_pipeline photos` builds `data/photos.json` from the iNaturalist API: 460 of 677 birds have a photo (267 of the 374 possible daily birds). Licences: 308 CC BY, 105 CC BY-SA, 47 CC0; nothing NC or ND. Only addresses and credits are committed, no image files. Terms and the request count are in `docs/data-sources.md`. 14 pipeline tests, none using the network.
- Credits page at `#/credits`: both data sources with their licences, the changes we made, and a credit for every photo. Linked from the footer on every page.
- Saved progress. Each guess is saved on the device, so a reload brings today's game back. Finished days give games played, win rate, current and best streak, and wins by number of guesses, shown after each round. A blocked or full store loses the save, not the game.
- Share: "Birdle 2026-12-25 2/6" and the grid, with a copy button. It never names a bird.
- End-to-end tests (`npm run e2e`, new CI job): Playwright drives the production build at desktop and phone sizes through a loss, a reload, a win with photo and copy, keyboard-only play and the credits page. Image requests are stubbed, so CI asks iNaturalist for nothing. CI also attaches the built site to each run.
- Song clue and deploy preview are not done: both wait on Paul (NEEDS-PAUL).

Learned:
- A third of species pages on iNaturalist have no openly licensed photo, because most contributors keep the default non-commercial licence. Common birds are not spared: Bald Eagle has none.
- Falling back to a species' most-favourited observation fills every gap but picks spectacle over portrait. In a sample of 18: a gull as a speck beside a skip, an eagle fighting, a grebe behind a turtle. For a game that teaches what a bird looks like, no photo is better than a misleading one, so the fallback is off.
- The API gives a photo's licence family but not its version, so the credit links to the photo's page, where the licence is stated, and prints no version.
- Wikimedia's API answered "too many requests" to the very first request from the workspace. Not worked around. It remains the place to fill the 217 gaps.
- The page reader was not available this session, so iNaturalist's terms were not re-read; the work rests on the 2026-12-23 reading.
- The game page asks no other site for anything until the round is over; a test holds that. After that the photo comes from iNaturalist's image store, which is a choice Paul should make before going public.
- The photo list adds a 148 kB file (22 kB gzipped) to the build. It is loaded only when a round ends or the credits page opens.

Next:
- Week 3: the post-game lesson (the bird, its look-alikes, how to tell them apart). The 230 pairs that share every tile are the natural look-alike list.
- Fill the photo gaps once Paul says how. Song and colour, once Paul answers.

## 2026-12-24 (session 3)
Done:
- Difficulty tiers. The pipeline reads the Breeding Bird Survey's route counts (`States.zip`, CC0, same release as the species list) and gives each species the share of the 4,422 routes surveyed since 2015 that recorded it. Tiers: backyard at 25% of routes or more (109 species), regional at 2% or more (265), expert below (303). Counts for named forms (Myrtle Warbler, Oregon Junco) go to their species. 18 new pipeline tests.
- The rules now run on the pipeline dataset. Size is graded on body mass, habitat and diet on AVONET's categories, and a bill-length clue is the fifth tile. `core/src/dataset.ts` holds plain-language labels and one-line descriptions for the 11 habitats and 10 diets. The 50-bird seed list is deleted.
- Colour is not done: it is still waiting on Paul (NEEDS-PAUL). The rules grade colour as a sixth tile for birds that have colour data, so nothing needs rewriting when it arrives.
- A `Solver` class grades every pair of birds once and walks the decision tree. Par for all 677 birds takes about 0.25 s; the old per-bird loop would have taken minutes. A test checks it against the simple solver.
- `npm run play`: the game in a terminal, with partial-name matching, `hint`, `left`, an explanation of the bird at the end, and data credits printed from `birds.meta.json`. 19 tests play scripted games.

Learned:
- The game is solvable without colour. With five clues the greedy solver needs at most 5 guesses for any of the 677 birds (1 bird at 5, 123 at 4, 439 at 3). With only family, size, habitat and diet it needs 6 for four birds, which leaves a person no slack; that is why bill length was added.
- 230 pairs of birds share every tile (same genus, similar mass and bill, same habitat and diet), for example Greater and Lesser Scaup. Only the arrows separate them. Colour and range are what tell such birds apart in the field, so the colour clue matters more for teaching than for solvability.
- AVONET gives each species one habitat for its whole world range, and some will surprise North American players: Osprey is "Marine", Downy Woodpecker "Woodland" but Hairy "Forest". The end-of-game text explains each category, but a few may need a local override later.
- Route share measures roadside detectability in the breeding season, not familiarity. Barred Owl and Dickcissel are "backyard"; 58 species were recorded on no route. Good enough to keep rarities out of the daily draw, not good enough to call a bird common.
- Mass thresholds have to be ratios. Green is within a factor of 1.25, yellow within 2.

- The web app, `web/`: today's puzzle with a search box, five clue tiles per guess, and win and loss screens that name the bird and explain its habitat and diet. `npm run dev` runs it. The search box works by keyboard, tiles say their result in words and a mark as well as colour, and each guess is announced to screen readers. Checked in a real browser at desktop and phone widths, light and dark. 13 tests drive it through typing and clicking. CI builds it.
- Name search and the wording of each clue moved into `core/`, so the terminal game and the web app say the same thing. Search ranks whole words first ("crow" offers the two crows before the fourteen crowned birds) and accepts "amer rob".

Also learned:
- The app's JavaScript is 436 kB (92 kB gzipped), most of it `birds.json` with fields the game does not use yet. Trimming the dataset for the browser belongs to the Week 5 performance budget.
- The web app does not save today's guesses: a refresh starts the day again. That comes with streaks and stats.

Next:
- Photo reveal. Photos have to be cleared file by file (Wikimedia Commons, CC0, CC BY or CC BY-SA only), with the attribution stored next to each one. Song stays blocked on the xeno-canto question.
- Credits page, then share grid, streaks and stats saved on the device.
- Colour, once Paul answers.

## 2026-12-23 (session 2)
Done:
- Licence review of 19 candidate sources in `docs/data-sources.md`. Cleared for use: USGS Breeding Bird Survey (CC0) and AVONET (CC BY 4.0). Also open: AviList, IOC, GBIF Backbone, EltonTraits. Ruled out: everything from Cornell (eBird, Clements, Macaulay, Birds of the World), BirdLife range maps, and the AOS checklist, which has no licence at all.
- Pipeline in `pipeline/`: fetch with pinned checksums, parse, join, validate, export. 35 tests on small fixtures, no network. New CI job.
- `data/birds.json`: 677 species with taxonomy (BBS list) and measured traits (AVONET). All 677 matched; 9 needed a hand-made name map. Rebuilding from an empty cache gives a byte-identical file.

Learned:
- The BBS species list is a CC0 route to AOS-based taxonomy, which avoids the unlicensed AOS file. It lists survey categories as well as species (unidentified pairs, hybrids, forms), and five species appear only as forms, for example Dark-eyed Junco. The parser handles both.
- AVONET has no total body length. The seed's `lengthCm` cannot be sourced. Body mass is the sourced size measure, so the size clue has to change to mass, with thresholds on a ratio scale (mass runs from 2.6 g to 11 kg).
- Four species were split after AVONET (American Goshawk, American Barn Owl, Western Cattle-Egret, Chihuahuan Meadowlark) and carry pre-split traits, flagged `split`. Western Flycatcher and Redpoll were lumped, so their traits describe one former species.
- No open source of range maps exists among those reviewed. Regions will have to come from CC0 survey counts.
- Plumage colour is the hard clue. The one open file that needs no login covers passerines only (about 300 of 677 species, six head and breast patches). The all-species option needs a manual download and has a copyright caveat.
- Several sites block automated reading (xeno-canto, eBird, Dryad, the AviList download). Those were recorded as unread, not worked around.

Next:
- Derive habitat and diet from AVONET categories and switch `core` and the solver to the pipeline dataset, with size on body mass. Re-run the solvability test on 677 birds; par will rise from 3.
- Colour, once Paul answers the question in NEEDS-PAUL.
- Difficulty tiers from BBS route counts (same CC0 release).

## 2026-12-23
- Repo started. Rules library, 50-bird seed list, tests and CI.
- With the seed list the greedy solver needs at most 3 guesses for any bird. Expect par to rise with the full species list.

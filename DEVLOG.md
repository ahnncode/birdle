# Dev log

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

# Data sources and licences

No external data, photo or audio source is used before it is written up here. The pipeline enforces this: a test fails if a source in `pipeline/birdle_pipeline/sources.py` has no entry in this file.

Reviewed 2026-12-23. Each entry says where the terms were read. This is a careful reading, not legal advice. Where a page could not be read or says nothing, the entry says so, and the source is not used.

Birdle may be public and might one day earn money, so a source must allow **redistribution, derivatives and commercial use**. Non-commercial sources are marked "not usable" for that reason, even though a hobby project could use them today.

## Summary

| Source | Kind | Licence | Verdict |
|---|---|---|---|
| USGS Breeding Bird Survey, 2026 release | species list, taxonomy, abundance | CC0 1.0 | **In use** |
| AVONET | measurements, habitat, diet | CC BY 4.0 | **In use** |
| AviList v2026 | taxonomy | CC BY 4.0 | Approved, not used yet |
| IOC World Bird List v15.2 | taxonomy | CC BY 3.0 | Approved, not used (final version; AviList replaces it) |
| GBIF Backbone Taxonomy | taxonomy | CC BY 4.0 | Approved, not used yet |
| EltonTraits 1.0 | diet, foraging | CC BY 4.0 (archive-wide statement) | Approved with a caveat, not used yet |
| HBW illustration colours (Han et al.) | plumage colour | CC0 1.0 | Candidate, has a caveat, not used yet |
| Dale et al. 2015 plumage scores | plumage colour, passerines | CC0 1.0 | Candidate, not used yet |
| Senior et al. colour data (Zenodo) | plumage colour, passerines | CC BY 4.0 | Candidate, covers under half our species |
| Wikimedia Commons | photos, audio | per file | Usable file by file, terms only partly read |
| iNaturalist | photos, audio, counts | per item, default CC BY-NC | **In use for photos** (CC0, CC BY and CC BY-SA items only) |
| xeno-canto | audio | per recording | **Not reviewed**: terms pages blocked automated reading |
| AOS Check-list | taxonomy | none stated | Not usable without permission |
| eBird / Clements taxonomy | taxonomy | no open licence | Not usable |
| eBird API and Basic Dataset | observations | non-commercial | Not usable |
| eBird Status and Trends | ranges | not read | Not usable until read |
| Macaulay Library | photos, audio | on request, non-commercial | Not usable |
| BirdLife range maps | ranges | non-commercial, no redistribution | Not usable |
| Birds of the World | text, media | research and education only | Not usable |

## In use

### `bbs-species-list`: USGS North American Breeding Bird Survey Dataset, 2026 release

- **What we take:** `SpeciesList.csv` (73,748 bytes). English name, order, family, genus, species and the survey's AOU number for every taxon the survey records. It defines which species are in the game and their taxonomy.
- **Licence:** CC0 1.0 Universal. The USGS release page says "This work is marked with CC0 1.0 Universal", and the DOI registration (DataCite) records CC0-1.0.
- **Allows:** redistribution, derivatives and commercial use. No attribution is legally required. We credit it anyway.
- **Citation:** Ziolkowski Jr., D.J., Lutmerding, M., Skalos, S.M., English, W.B., and Hudson, M-A.R., 2026, North American Breeding Bird Survey Dataset 1966 - 2025: U.S. Geological Survey data release, https://doi.org/10.5066/P144YU3S.
- **Where read:** https://www.usgs.gov/data/2026-release-north-american-breeding-bird-survey-dataset-1966-2025 and the ScienceBase item the DOI resolves to, https://www.sciencebase.gov/catalog/item/6a0b0b0ab66b0188da36aedd
- **Access:** no account or key.
- **Limits to know:** the survey covers birds that breed in the United States and Canada and are detectable from roadside counts. Birds that only winter here, most seabirds and rare visitors are missing. The taxonomy follows the AOS checklist as USGS publishes it. The file is Latin-1 encoded.

### `bbs-route-counts`: the same release, `States.zip`

- **What we take:** `States.zip` (65.6 MB, MD5 `3b68e930953205b0be40ab5dc2fb2042`), added 2026-12-24. One CSV per state or province; one row per species, route and year, with counts by ten-stop section. We read which routes recorded which species under the standard protocol (run protocol ID 101) from 2015 on.
- **Licence, citation, access:** it is a file of the same data release as the species list, so the same CC0 1.0 mark, the same citation and the same landing page apply: https://doi.org/10.5066/P144YU3S. The file list and checksums were read from the ScienceBase item on 2026-12-24.
- **What we derive:** for each species, the number of routes that recorded it (`bbsRoutes`), that number as a share of all 4,422 routes surveyed in the window (`routeShare`), and a difficulty tier from the share. Only these derived numbers are committed; the raw file stays in the git-ignored cache.
- **Limits to know:** this measures how widely a bird is recorded on roadside counts in the breeding season. It is not abundance and not a range. Seabirds, night birds, marsh birds and far-northern breeders score lower than a birder would expect, and 58 of our 677 species were recorded on no route in the window. 2020 is nearly empty because the survey was cancelled. We did not filter runs by the acceptability flag (`RunType`) held in `Weather.csv`; for "was it recorded on this route at all" that matters little.

### `avonet`: AVONET, Supplementary dataset 1

- **What we take:** species averages from the `AVONET2_eBird` sheet, falling back to `AVONET1_BirdLife`: body mass, wing, tail, tarsus and beak length, habitat, trophic niche, primary lifestyle, migration.
- **Licence:** CC BY 4.0. The figshare DOI registration (DataCite) records "Creative Commons Attribution 4.0 International", and the paper is open access under CC BY 4.0 (Crossref). The figshare page itself did not load for automated reading and the figshare API returns an empty licence field, so the licence rests on those two registry records.
- **Allows:** redistribution, derivatives and commercial use, with attribution, a link to the licence and a note of changes.
- **Citation:** Tobias, J.A., Sheard, C., Pigot, A.L., et al. (2022). AVONET: morphological, ecological and geographical data for all birds. Ecology Letters, 25, 581-597. https://doi.org/10.1111/ele.13898. Data: https://doi.org/10.6084/m9.figshare.16586228.v7
- **Changes we make:** we select species, rename fields and join to the BBS list. Recorded in `data/birds.meta.json`.
- **Access:** no account or key. One 21.5 MB workbook.
- **Limits to know:** names date from 2021. Nine BBS species need a hand-made name map (`pipeline/birdle_pipeline/synonyms.csv`). Four of those were split after AVONET was published, so their traits describe the broader pre-split species; they are flagged `"match":"split"`. Western Flycatcher and Redpoll were lumped since 2021, so AVONET's numbers describe one of the former species. AVONET has no total body length and no plumage colour. Body mass comes mostly from Dunning's handbook via AVONET; five of our species have inferred values and are flagged.

### `inaturalist-photos`: one photo per species, found through the iNaturalist API

Added 2026-12-25. The general terms for iNaturalist are under "Photos and audio" below, as read on 2026-12-23. They could not be re-read on 2026-12-25 (the page reader was not available in that session), so nothing here goes beyond what was recorded then.

- **What we take:** metadata only, in `data/photos.json`: for each species the URL of one photo at iNaturalist's "medium" size (500 px on the long side), its pixel dimensions, its licence, the credit line iNaturalist gives for it, and the address of its page on iNaturalist. **No image file is downloaded, stored or committed.** The web app shows the image from iNaturalist's open-data bucket (`inaturalist-open-data.s3.amazonaws.com`), at the end of a game only.
- **Licence:** per photo. We accept **CC0, CC BY and CC BY-SA** and nothing else. The licence comes from the API's `license_code` for that photo. Photos marked NC or ND, photos with any flag on them, and photos held outside the open-data bucket are skipped. `pipeline/birdle_pipeline/photos.py` enforces this when choosing, and a test enforces it on the committed file.
- **Which photo:** the first acceptable photo among those iNaturalist's community chose to illustrate the species. 460 of the 677 species have one (267 of the 374 that can be the daily bird). The other 217 are listed under `missing` and the game shows no photo for them. A fallback exists (`photos --with-observations`: the first acceptable photo from the species' most-favourited verified observation) but is off: a sample of 18 looked at on 2026-12-25 included a gull that was a speck in a car park, an eagle mid-fight and a grebe behind a turtle. Those sample images were viewed and deleted, not kept.
- **Attribution shown:** the credit line is the API's own `attribution` text, in the format iNaturalist asks for ("© name, some rights reserved (CC BY)"), shown directly under the photo with a link to the photo's iNaturalist page, and again for every photo on the credits page. Photos are shown unaltered.
- **Licence link and version:** the API gives the licence family (CC BY) but not its version. Photos uploaded to iNaturalist are 4.0 as far as we know; photos it imported from Flickr may be 2.0. We therefore do not print a version. The link to the photo's page, where the licence is stated and linked, is how the credit points to the licence terms. If a version is ever printed, it must come from the photo's page, not from an assumption.
- **API use:** 934 requests on 2026-12-25: 694 name searches (one per species, a second by English name for 17), 23 requests for species records 30 at a time, and 217 observation searches for the fallback that was then switched off. Spaced more than a second apart, under the 60 a minute iNaturalist asks for, identified by the User-Agent `birdle-pipeline (+https://github.com/ahnncode/birdle)`. No account or key. Responses are cached so a re-run repeats nothing. This is a one-off lookup for an application, not a bulk copy of the data.
- **Limits to know:** the list is a snapshot. A photographer can change a licence or delete a photo later; a CC licence already granted is not revoked by that, but the image address may stop working, in which case the app shows no photo. Re-run `python -m birdle_pipeline photos` (after clearing `pipeline/.cache/inat`) to refresh. Species names are matched by scientific name, then by English name, so a bird iNaturalist names differently on both counts gets no photo (none did this time).
- **Not settled, see NEEDS-PAUL:** whether a deployed site should keep showing images straight from iNaturalist's bucket or serve its own copies. The licences allow copies. Linking sends each player's browser to Amazon's servers and leans on iNaturalist's hosting; copying puts about 20 MB of images in our hosting. No iNaturalist statement on hot-linking the bucket has been read.
- **Other terms that apply (read 2026-12-23):** iNaturalist's name and logo are not licensed, so the app names it only as the source and says it is not affiliated. iNaturalist data may not be used to train AI models for commercial purposes; we do not.

### Attribution shown to players

`data/birds.meta.json` carries both data citations and licences, and `data/photos.json` carries a credit for every photo. The web app shows a short credit in its footer on every page, the photo's credit under each photo, and a credits page (`#/credits`) built from both files.

## Approved, not used yet

### AviList v2026 (taxonomy)

- **Licence:** CC BY 4.0. The page says "AviList: The Global Avian Checklist © 2026 by AviList Core Team ... is licensed under CC BY 4.0".
- **Citation:** AviList Core Team. 2026. AviList: The Global Avian Checklist, v2026. https://doi.org/10.2173/avilist.v2026
- **Where read:** https://www.avilist.org/checklist/v2026/
- **Note:** the XLSX download returned 403 to the pipeline's automated request. We did not work around that. If AviList is needed, download it by hand and place it in the cache, or ask AviList about automated access.

### IOC World Bird List v15.2 (taxonomy)

- **Licence:** CC BY 3.0 Unported, stated on the site. Citation: Gill F, D Donsker & P Rasmussen (Eds). 2026. IOC World Bird List (v15.2).
- **Where read:** https://www.worldbirdnames.org/ioc-lists/ and https://www.worldbirdnames.org/new/ioc-lists/master-list-2/
- **Note:** the site says this is the last IOC update and points users to AviList.

### GBIF Backbone Taxonomy

- **Licence:** CC BY 4.0, from the GBIF registry record for the dataset. Citation: GBIF Secretariat (2023). GBIF Backbone Taxonomy. Checklist dataset https://doi.org/10.15468/39omei
- **GBIF occurrence data** is a different matter: each dataset is CC0, CC BY or CC BY-NC, the publisher's licence prevails, and publishers must be acknowledged (https://www.gbif.org/terms/data-user). Only CC0 and CC BY datasets would be usable.

### EltonTraits 1.0 (diet percentages, foraging stratum, body mass)

- **Licence:** the dataset page says "Copyright restrictions: None." and names no licence. The archive's copyright page says Ecological Archives are CC BY 4.0 "except where otherwise noted". We treat it as CC BY 4.0.
- **Citation:** Wilman, H., Belmaker, J., Simpson, J., de la Rosa, C., Rivadeneira, M.M., Jetz, W. (2014). EltonTraits 1.0. Ecology 95: 2027. https://doi.org/10.1890/13-1917.1. The authors ask that body mass also be credited to Dunning (2007).
- **Where read:** https://esapubs.org/archive/ecol/E095/178/metadata.php and https://esapubs.org/archive/copyright.htm
- **Note:** would give finer diet classes than AVONET's trophic niche. Names follow 2012 taxonomy, so more hand mapping.

## Plumage colour candidates (for the next roadmap item)

None is in use. Colour is the one clue with no ready-made open source, so these need a closer look.

- **HBW illustration colours**, Han, Huang and Liu, Dryad https://doi.org/10.5061/dryad.70rxwdc6s. Proportions of 24 colour clusters for 18,757 illustrations of 10,290 species, with sex and morph. Registered as CC0 1.0 (DataCite). Caveat: the numbers were measured from Birds of the World illustrations, whose copyright Cornell Lab and Lynx manage, and the page points users to Cornell's usage guidelines. The data hold no images, only colour proportions. The Dryad page says downloads need a login, and Dryad refused the pipeline's automated requests, so fetching it needs Paul. See NEEDS-PAUL.
- **Dale et al. 2015 plumage scores**, Dryad https://doi.org/10.5061/dryad.1rp0s. About 6,000 passerines, both sexes. Registered as CC0 1.0. Passerines only, and scores rather than named colours. Same login need.
- **Senior et al. 2023**, Zenodo https://doi.org/10.5281/zenodo.6577805. CC BY 4.0, no login. Inspected on 2026-12-23: `colour_raw.csv` holds red, green and blue values for six plumage patches (crown, forehead, nape, throat, upper and lower breast) for each sex. It is the Dale et al. passerine data in long form, so it covers perching birds only: about 300 of our 677 species. It has no back, wing, belly or tail patches.

**Where this leaves colour:** only the HBW dataset covers all our species. For passerines alone the Zenodo file would do, but one clue built from two different methods would be uneven. Decision deferred to the next session and to Paul's answer in NEEDS-PAUL.

## Photos and audio

iNaturalist photos are in use since 2026-12-25 (see `inaturalist-photos` above). No audio is used. The rules: store the licence, author and source URL with every asset; show the credit wherever the asset appears; accept only CC0, CC BY, CC BY-SA and public domain; never NC or ND.

### Wikimedia Commons

- Licence is per file. The reuse guide says "All media files on Wikimedia Commons can be used by anyone, including commercially" and "Crediting the author is required for reusing most Creative Commons images."
- **Where read:** https://commons.wikimedia.org/wiki/Commons:Simple_media_reuse_guide. The fuller page, Commons:Reusing content outside Wikimedia, did not load, so hot-linking rules and API etiquette are **not yet read**. Read them before the photo work starts.
- CC BY-SA files are fine to display with credit. Share-alike applies to adaptations of the image, so we will not edit such files beyond resizing without checking.

### iNaturalist

- Licence is per item. The default for contributed content is CC BY-NC, which we cannot use. The open data set on AWS includes the licence of each photo; filter to CC0, CC BY and CC BY-SA.
- **Attribution format** from the open-data README: "© [observer name, or observer login], some rights reserved ([license abbreviation])", or "[name], no rights reserved (CC0)".
- **API:** throttled at 100 requests a minute, 60 or fewer asked for. Media downloads over 5 GB an hour or 24 GB a day may be blocked. "The API is intended to support application development, not data scraping." Use the monthly open-data snapshot for bulk work.
- **Terms to note:** iNaturalist data may not be used to train AI models for commercial purposes. The iNaturalist name and logo are not licensed.
- **Not settled:** no official statement was found on storing copies of photos on our own server, or on using taxon observation counts. A forum thread on this had no staff answer.
- **Where read:** https://raw.githubusercontent.com/inaturalist/inaturalist-open-data/main/README.md, https://inaturalist.org/pages/developers (revised April 2, 2025), https://inaturalist.org/pages/terms (revised October 30, 2024)

### xeno-canto: not reviewed

The FAQ, API and credits pages all returned a bot-check page to automated reading, so nothing about its licences, API key or attribution is recorded here, and it is not used. It is the obvious source for songs. See NEEDS-PAUL.

## Not usable

| Source | Why | Where read |
|---|---|---|
| AOS Check-list of North American Birds | No licence. Only "© 2026 American Ornithological Society". Redistribution needs permission. We get AOS-based taxonomy from the CC0 BBS list instead. | https://americanornithology.org/publications/north-and-middle-american-checklist/ |
| eBird / Clements checklist | The download page states no licence. Cornell's general terms forbid reproducing, distributing or modifying content without written authorisation, and limit downloads to personal, non-commercial use. This also rules out eBird species codes as our IDs. | https://www.birds.cornell.edu/home/terms-of-use/ (edited Oct 23, 2024) |
| eBird API | Non-commercial only. Needs a key tied to an account. Commercial use needs written permission. | https://www.birds.cornell.edu/home/ebird-api-terms-of-use/ (edited Oct 19, 2021) |
| eBird Basic Dataset | Non-commercial research and education. Original data may not be published, including on a website. Derived data must carry the same terms. | https://www.birds.cornell.edu/home/ebird-data-access-terms-of-use (updated Nov 9, 2020) |
| eBird Status and Trends | The terms page was blocked to automated reading. Not read, so not used. | not read |
| Macaulay Library | No downloads except on request. Embedding is non-commercial only. Commercial use needs a licence agreement. | https://support.ebird.org/support/solutions/articles/48001064551 |
| BirdLife range maps | Commercial use prohibited. No redistribution in original format. Derived products need permission unless transformative. | https://datazone.birdlife.org/info/dataterms |
| Birds of the World | Research and education only. No derivative works, redistribution or commercial use. | https://birdsoftheworld.org/bow/support/bow-terms-of-use |

**What this means for ranges:** there is no open source of range maps among these. Region and season features (Week 5) will have to be built from CC0 survey counts (BBS) or from CC0 and CC BY occurrence datasets on GBIF.

## Written by hand, not from a source

Recorded here so that nobody takes these for sourced data.

- **English family names** (`core/src/families.ts`), added 2026-12-26 at Paul's request. The Breeding Bird Survey list and AVONET give scientific family names only. The 81 English names ("Ducks, geese and swans") are common usage, written by hand. No licence applies. They are shown beside the scientific name, never in place of it.
- **Confusion pairs** (`data/confusion-pairs.draft.json`, a draft of 60 pairs; `data/confusion-pairs.json`, the approved list, empty until Paul has checked the draft). Pairs of birds that birders mix up by eye, written from general birding knowledge and not copied from any guide or site. The game uses a pair only to choose which birds to compare; everything it then says about the two comes from the dataset. The draft's "why" notes are for the reviewer and are not shown to players.

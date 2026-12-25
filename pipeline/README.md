# Pipeline

Builds `data/birds.json` from open data. Python 3.11 or later.

```
pip install -r pipeline/requirements.txt
cd pipeline
python -m birdle_pipeline build            # downloads about 87 MB on first run
python -m birdle_pipeline build --offline  # cached downloads only
python -m pytest                           # no network needed
```

## Stages

| Stage | Module | What it does |
|---|---|---|
| Fetch | `fetch.py`, `sources.py` | Downloads each registered source into `pipeline/.cache/raw` (git-ignored). Every file is pinned by MD5; a changed upstream file stops the build |
| Parse | `bbs.py`, `bbs_counts.py`, `avonet.py` | Reads the BBS species list (which species, and their taxonomy), the BBS route counts (which routes recorded which species) and AVONET's species averages (measurements, habitat, diet) |
| Join | `join.py`, `synonyms.csv` | Matches the two by scientific name, with a hand-made map for names that changed. Unmatched species are reported |
| Tier | `bbs_counts.py` | Gives each species the share of survey routes that recorded it since 2015, and a difficulty tier from that share. Named forms such as Myrtle Warbler count towards their species |
| Validate | `validate.py` | Checks every record against the schema: field set, name formats, plausible ranges, known categories, no duplicates |
| Export | `export.py` | Writes `data/birds.json` and `data/birds.meta.json` (counts, source versions, licences, citations). Refuses to write invalid data |

## Photos

```
python -m birdle_pipeline photos           # writes data/photos.json
```

`photos.py` asks the iNaturalist API for each species' page photos and keeps the first one that is CC0, CC BY or CC BY-SA, unflagged and held in iNaturalist's open-data store. It writes the photo's address, size, licence, credit and source page, never the image. It is a separate command because it reads a live service: the result is a dated snapshot, not a reproducible build. Requests are a second apart and cached in `pipeline/.cache/inat`; delete that folder to refresh. Terms: `inaturalist-photos` in `docs/data-sources.md`.

## Adding a source

1. Read its terms and write them up in [`docs/data-sources.md`](../docs/data-sources.md). It must allow redistribution, derivatives and commercial use.
2. Add it to `sources.py` with its licence, citation and MD5.
3. Add a small fixture extract under `tests/fixtures` and tests for its parser.

A test fails if step 2 happens without step 1.

## Output

One JSON object per line, in checklist order. `massG` is grams; `wingMm`, `tailMm`, `tarsusMm` and `beakMm` are millimetres. `habitat`, `trophicNiche`, `lifestyle` and `migration` are AVONET's categories, unchanged. `traitSource` says which AVONET row the traits came from and how it was matched: `exact`, `synonym` (renamed species) or `split` (AVONET measured the broader species before a split).

`bbsRoutes` is the number of Breeding Bird Survey routes that recorded the species at least once since 2015, and `routeShare` is that number divided by the routes surveyed (in `birds.meta.json`). `tier` follows from the share: `backyard` at 0.25 or more, `regional` at 0.02 or more, `expert` below. The share measures how widely a bird is met on roadside counts in the breeding season; it is not abundance, and seabirds, owls and far-northern breeders score low.

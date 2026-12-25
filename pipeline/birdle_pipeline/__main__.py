"""Command line: python -m birdle_pipeline build [--offline] | photos"""
from __future__ import annotations

import argparse
import datetime
import json
import sys
from pathlib import Path

from . import avonet, bbs, bbs_counts, export, fetch, join, photos, sources

ROOT = Path(__file__).resolve().parents[2]


def build(cache: Path, out: Path, offline: bool) -> int:
    raw = cache / "raw"
    bbs_csv = fetch.fetch(sources.BBS_SPECIES_LIST, raw, offline=offline)
    states_zip = fetch.fetch(sources.BBS_STATES, raw, offline=offline)
    avonet_xlsx = fetch.fetch(sources.AVONET, raw, offline=offline)
    sheets = avonet.extract_sheets(avonet_xlsx, cache)
    tables = {sheet: avonet.load_traits(path, avonet.SHEETS[sheet][1]) for sheet, path in sheets.items()}
    taxa = bbs.parse_species_list(bbs_csv)
    records, unmatched = join.join(taxa, tables["AVONET2_eBird"], tables["AVONET1_BirdLife"], join.load_synonyms())
    counts = bbs_counts.read_route_counts(states_zip)
    bbs_counts.add_tiers(records, counts, bbs.aous_by_species(bbs_csv))
    birds, meta = export.export(records, sources.ALL, out, [f"{t.common} ({t.scientific})" for t in unmatched], counts.total_routes)
    print(f"{len(taxa)} species on the BBS list, {len(records)} exported to {birds.relative_to(ROOT)}, {len(unmatched)} unmatched")
    for t in unmatched:
        print(f"  unmatched: {t.common} ({t.scientific})")
    return 0


def find_photos(cache: Path, out: Path, observations: bool) -> int:
    birds = json.loads((out / "birds.json").read_text(encoding="utf-8"))
    entries, missing = photos.find_photos(birds, photos.cached_get(cache / "inat"), log=lambda _: None, observations=observations)
    manifest = photos.write_manifest(entries, missing, out, datetime.date.today().isoformat())
    errors = photos.validate_manifest(json.loads(manifest.read_text(encoding="utf-8")), {b["id"] for b in birds})
    for e in errors:
        print(f"  invalid: {e}")
    print(f"{len(entries)} photos written to {manifest.relative_to(ROOT)}, {len(missing)} birds without one")
    return 1 if errors else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="birdle_pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    b = sub.add_parser("build", help="fetch sources, join them and write data/birds.json")
    b.add_argument("--offline", action="store_true", help="use cached downloads only")
    p = sub.add_parser("photos", help="find one openly licensed photo per species and write data/photos.json")
    p.add_argument("--with-observations", action="store_true", help="fall back to observation photos (often poor portraits)")
    for cmd in (b, p):
        cmd.add_argument("--cache", type=Path, default=ROOT / "pipeline" / ".cache")
        cmd.add_argument("--out", type=Path, default=ROOT / "data")
    args = parser.parse_args(argv)
    if args.command == "photos":
        return find_photos(args.cache, args.out, args.with_observations)
    return build(args.cache, args.out, args.offline)


if __name__ == "__main__":
    sys.exit(main())

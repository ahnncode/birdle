"""Command line: python -m birdle_pipeline build [--offline]"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from . import avonet, bbs, bbs_counts, export, fetch, join, sources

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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="birdle_pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    b = sub.add_parser("build", help="fetch sources, join them and write data/birds.json")
    b.add_argument("--cache", type=Path, default=ROOT / "pipeline" / ".cache")
    b.add_argument("--out", type=Path, default=ROOT / "data")
    b.add_argument("--offline", action="store_true", help="use cached downloads only")
    args = parser.parse_args(argv)
    return build(args.cache, args.out, args.offline)


if __name__ == "__main__":
    sys.exit(main())

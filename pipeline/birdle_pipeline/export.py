"""Stage 5, export: write the dataset and a metadata file that carries the attribution the licences require."""
from __future__ import annotations

import json
from pathlib import Path

from .bbs_counts import SINCE_YEAR, TIERS
from .sources import Source
from .validate import validate_dataset


class ValidationError(RuntimeError):
    pass


def export(records: list[dict], sources: tuple[Source, ...], out_dir: Path, unmatched: list[str], total_routes: int) -> tuple[Path, Path]:
    errors = validate_dataset(records)
    if errors:
        raise ValidationError(f"{len(errors)} validation errors, nothing written:\n" + "\n".join(errors[:50]))
    out_dir.mkdir(parents=True, exist_ok=True)
    birds, meta = out_dir / "birds.json", out_dir / "birds.meta.json"
    # One record per line, in checklist order, so diffs between builds are readable.
    lines = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in records)
    birds.write_text(f"[\n{lines}\n]\n", encoding="utf-8")
    by_match: dict[str, int] = {}
    for r in records:
        by_match[r["traitSource"]["match"]] = by_match.get(r["traitSource"]["match"], 0) + 1
    by_tier = {name: sum(1 for r in records if r["tier"] == name) for name, _ in TIERS}
    meta.write_text(
        json.dumps(
            {
                "generatedBy": "pipeline/birdle_pipeline (python -m birdle_pipeline build). Do not edit by hand.",
                "species": len(records),
                "traitMatches": by_match,
                "inferredTraits": sum(1 for r in records if r["traitSource"]["inferred"]),
                "unmatched": unmatched,
                "tiers": {
                    "measure": "routeShare: share of Breeding Bird Survey routes run since the given year that recorded the species at least once",
                    "sinceYear": SINCE_YEAR,
                    "routesSurveyed": total_routes,
                    "atLeast": {name: at_least for name, at_least in TIERS},
                    "species": by_tier,
                },
                "sources": [
                    {"id": s.id, "title": s.title, "version": s.version, "licence": s.licence, "licenceUrl": s.licence_url, "citation": s.citation, "url": s.landing_page, "md5": s.md5}
                    for s in sources
                ],
                "changesMade": "Species filtered to full species on the BBS list; AVONET species averages joined by scientific name; fields renamed. Route share and difficulty tier computed by us from BBS route counts.",
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    return birds, meta

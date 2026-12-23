"""Stage 3, join: attach AVONET traits to each BBS species by scientific name.

AVONET's names date from 2021 and the BBS list follows the current AOS checklist, so a few names differ.
`synonyms.csv` maps those by hand. A species with no match is reported, never silently dropped or guessed.
"""
from __future__ import annotations

import csv
import re
from dataclasses import dataclass
from pathlib import Path

from .avonet import Traits
from .bbs import Taxon

SYNONYMS_FILE = Path(__file__).with_name("synonyms.csv")
MATCH_KINDS = ("exact", "synonym", "split")


@dataclass(frozen=True)
class Synonym:
    avonet_name: str
    kind: str  # "synonym": same species, renamed. "split": AVONET measured the broader species before it was split.
    note: str


def load_synonyms(path: Path = SYNONYMS_FILE) -> dict[str, Synonym]:
    out: dict[str, Synonym] = {}
    with path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            if row["kind"] not in ("synonym", "split"):
                raise ValueError(f"synonyms.csv: bad kind {row['kind']!r} for {row['bbs_name']}")
            out[row["bbs_name"]] = Synonym(row["avonet_name"], row["kind"], row["note"])
    return out


def slug(common: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", common.lower().replace("'", "")).strip("-")


def join(
    taxa: list[Taxon],
    ebird: dict[str, Traits],
    birdlife: dict[str, Traits],
    synonyms: dict[str, Synonym],
) -> tuple[list[dict], list[Taxon]]:
    """Return (records, unmatched). The eBird-keyed sheet is tried first because its names are closest to AOS."""
    records: list[dict] = []
    unmatched: list[Taxon] = []
    for t in taxa:
        name, kind = t.scientific, "exact"
        if name not in ebird and name not in birdlife and name in synonyms:
            name, kind = synonyms[t.scientific].avonet_name, synonyms[t.scientific].kind
        if name in ebird:
            traits, sheet = ebird[name], "avonet-ebird"
        elif name in birdlife:
            traits, sheet = birdlife[name], "avonet-birdlife"
        else:
            unmatched.append(t)
            continue
        records.append(
            {
                "id": slug(t.common),
                "aou": t.aou,
                "common": t.common,
                "scientific": t.scientific,
                "order": t.order,
                "family": t.family,
                "massG": traits.mass_g,
                "wingMm": traits.wing_mm,
                "tailMm": traits.tail_mm,
                "tarsusMm": traits.tarsus_mm,
                "beakMm": traits.beak_mm,
                "habitat": traits.habitat,
                "trophicNiche": traits.trophic_niche,
                "lifestyle": traits.lifestyle,
                "migration": traits.migration,
                "traitSource": {"sheet": sheet, "name": traits.name, "match": kind, "inferred": traits.inferred},
            }
        )
    return records, unmatched

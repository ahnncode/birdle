"""Stage 4, validate: the schema of the exported dataset. The export refuses to write anything that fails here."""
from __future__ import annotations

import re

from .bbs_counts import tier_for
from .join import MATCH_KINDS

ID = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
AOU = re.compile(r"^\d{5}$")
SCIENTIFIC = re.compile(r"^[A-Z][a-z]+ [a-z]+$")
LATIN = re.compile(r"^[A-Z][a-z]+$")

# field -> (lowest, highest) plausible value for any bird on the list. Bounds are loose; they catch unit errors.
RANGES = {
    "massG": (1.5, 20000),
    "wingMm": (30, 900),
    "tailMm": (10, 700),
    "tarsusMm": (2, 400),
    "beakMm": (3, 500),
}
HABITATS = {"Forest", "Woodland", "Shrubland", "Grassland", "Wetland", "Marine", "Coastal", "Riverine", "Rock", "Desert", "Human Modified"}
NICHES = {"Invertivore", "Omnivore", "Frugivore", "Aquatic predator", "Granivore", "Nectarivore", "Vertivore", "Herbivore terrestrial", "Herbivore aquatic", "Scavenger"}
LIFESTYLES = {"Insessorial", "Terrestrial", "Generalist", "Aerial", "Aquatic"}
SHEETS = {"avonet-ebird", "avonet-birdlife"}
FIELDS = {"id", "aou", "common", "scientific", "order", "family", *RANGES, "habitat", "trophicNiche", "lifestyle", "migration", "bbsRoutes", "routeShare", "tier", "traitSource"}


def validate_record(r: dict) -> list[str]:
    errors: list[str] = []
    if set(r) != FIELDS:
        return [f"fields differ from schema: missing {sorted(FIELDS - set(r))}, extra {sorted(set(r) - FIELDS)}"]
    for field, pattern in (("id", ID), ("aou", AOU), ("scientific", SCIENTIFIC), ("order", LATIN), ("family", LATIN)):
        if not isinstance(r[field], str) or not pattern.match(r[field]):
            errors.append(f"{field}: bad value {r[field]!r}")
    if not isinstance(r["common"], str) or not r["common"].strip() or r["common"] != r["common"].strip():
        errors.append(f"common: bad value {r['common']!r}")
    if isinstance(r["order"], str) and not r["order"].endswith("iformes"):
        errors.append(f"order: {r['order']!r} does not end in -iformes")
    if isinstance(r["family"], str) and not r["family"].endswith("idae"):
        errors.append(f"family: {r['family']!r} does not end in -idae")
    for field, (lo, hi) in RANGES.items():
        v = r[field]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not lo <= v <= hi:
            errors.append(f"{field}: {v!r} outside {lo}..{hi}")
    for field, allowed in (("habitat", HABITATS), ("trophicNiche", NICHES), ("lifestyle", LIFESTYLES), ("migration", {1, 2, 3})):
        if r[field] is not None and r[field] not in allowed:
            errors.append(f"{field}: unknown value {r[field]!r}")
    routes, share = r["bbsRoutes"], r["routeShare"]
    if isinstance(routes, bool) or not isinstance(routes, int) or routes < 0:
        errors.append(f"bbsRoutes: {routes!r} is not a count")
    if isinstance(share, bool) or not isinstance(share, (int, float)) or not 0 <= share <= 1:
        errors.append(f"routeShare: {share!r} outside 0..1")
    elif (routes == 0) != (share == 0):
        errors.append(f"routeShare: {share!r} does not agree with bbsRoutes {routes!r}")
    elif r["tier"] != tier_for(share):
        errors.append(f"tier: {r['tier']!r} does not match routeShare {share}")
    src = r["traitSource"]
    if not isinstance(src, dict) or set(src) != {"sheet", "name", "match", "inferred"}:
        errors.append("traitSource: wrong shape")
    else:
        if src["sheet"] not in SHEETS:
            errors.append(f"traitSource.sheet: {src['sheet']!r}")
        if src["match"] not in MATCH_KINDS:
            errors.append(f"traitSource.match: {src['match']!r}")
        if not isinstance(src["inferred"], bool):
            errors.append("traitSource.inferred: not a boolean")
        if src["match"] == "exact" and src["name"] != r["scientific"]:
            errors.append("traitSource: exact match but names differ")
    return errors


def validate_dataset(records: list[dict]) -> list[str]:
    errors: list[str] = []
    for r in records:
        errors += [f"{r.get('common', '?')}: {e}" for e in validate_record(r)]
    for field in ("id", "aou", "scientific", "common"):
        seen: dict[str, int] = {}
        for r in records:
            if field in r:
                seen[r[field]] = seen.get(r[field], 0) + 1
        errors += [f"duplicate {field}: {v!r}" for v, n in seen.items() if n > 1]
    return errors

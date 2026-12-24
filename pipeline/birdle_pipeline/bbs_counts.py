"""Stage 2, parse: how widely each species is recorded on Breeding Bird Survey routes.

The survey's state files hold one row per species per route per year. From them we take, for each species,
the share of recently surveyed routes that recorded it at least once. That share drives the difficulty tiers:
a bird found on a quarter of all routes is one most players have met; one found on a handful is for experts.

What the number is not: it is not abundance and not a range map. The survey runs along roads in the breeding
season, in daylight, so seabirds, owls, marsh birds and far-northern breeders score lower than a birder would
expect. Winter visitors are not counted at all.
"""
from __future__ import annotations

import csv
import io
import zipfile
from dataclasses import dataclass
from pathlib import Path

# Routes surveyed from this year on. Eleven seasons to 2025; 2020 is nearly empty (the survey was cancelled).
SINCE_YEAR = 2015
# Run protocol ID 101 is the standard survey. Other IDs are replicate and experimental runs of the same routes.
STANDARD_PROTOCOL = "101"

# Lower bound of each tier's share of routes, highest first. Chosen so that "backyard" is roughly the hundred
# most widely recorded birds on the continent and "expert" is birds found on fewer than one route in fifty.
TIERS: tuple[tuple[str, float], ...] = (("backyard", 0.25), ("regional", 0.02), ("expert", 0.0))


@dataclass(frozen=True)
class RouteCounts:
    """routes: AOU number -> set of route keys that recorded it. total_routes: routes surveyed in the window."""

    routes_by_aou: dict[str, set[tuple[str, str, str]]]
    total_routes: int

    def routes_for(self, aous: set[str]) -> int:
        """Routes that recorded any of these AOU numbers (a species and its named forms)."""
        seen: set[tuple[str, str, str]] = set()
        for aou in aous:
            seen |= self.routes_by_aou.get(aou, set())
        return len(seen)


def read_route_counts(states_zip: Path, since_year: int = SINCE_YEAR) -> RouteCounts:
    routes_by_aou: dict[str, set[tuple[str, str, str]]] = {}
    all_routes: set[tuple[str, str, str]] = set()
    with zipfile.ZipFile(states_zip) as z:
        for member in sorted(z.namelist()):
            if not member.lower().endswith(".csv"):
                continue
            with z.open(member) as raw:
                for row in csv.DictReader(io.TextIOWrapper(raw, encoding="latin-1", newline="")):
                    if row["RPID"].strip() != STANDARD_PROTOCOL or int(row["Year"]) < since_year:
                        continue
                    route = (row["CountryNum"].strip(), row["StateNum"].strip(), row["Route"].strip())
                    all_routes.add(route)
                    routes_by_aou.setdefault(row["AOU"].strip().zfill(5), set()).add(route)
    if not all_routes:
        raise ValueError(f"{states_zip.name}: no standard survey runs since {since_year}")
    return RouteCounts(routes_by_aou, len(all_routes))


def tier_for(share: float) -> str:
    for name, at_least in TIERS:
        if share >= at_least:
            return name
    raise ValueError(f"share {share!r} is below every tier")


def add_tiers(records: list[dict], counts: RouteCounts, aous_by_species: dict[str, set[str]]) -> None:
    """Add bbsRoutes, routeShare and tier to each record in place."""
    for r in records:
        n = counts.routes_for(aous_by_species.get(r["scientific"], {r["aou"]}))
        r["bbsRoutes"] = n
        # The tier is taken from the rounded share so that the exported pair always agrees.
        r["routeShare"] = round(n / counts.total_routes, 4)
        r["tier"] = tier_for(r["routeShare"])

import copy
import json
import zipfile

import pytest

from birdle_pipeline import bbs, bbs_counts, validate

from conftest import FIXTURES, ROOT, STATES_HEADER


def by_common(records):
    return {r["common"]: r for r in records}


def test_counts_routes_in_the_window_under_the_standard_protocol(route_counts):
    assert route_counts.total_routes == 4
    assert route_counts.routes_for({"05930"}) == 3
    assert route_counts.routes_for({"01810"}) == 0  # only seen before the window
    assert route_counts.routes_for({"04330"}) == 0  # only seen on a non-standard run


def test_a_route_run_in_several_years_counts_once(tmp_path):
    path = tmp_path / "s.zip"
    rows = [f"{i},840,02,001,101,{2015 + i},05930,1,0,0,0,0,1,1" for i in range(5)]
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("States/Alaska.csv", "\n".join([STATES_HEADER, *rows]))
    counts = bbs_counts.read_route_counts(path)
    assert (counts.total_routes, counts.routes_for({"05930"})) == (1, 1)


def test_an_archive_with_no_recent_runs_is_an_error(tmp_path):
    path = tmp_path / "s.zip"
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("States/Alaska.csv", STATES_HEADER + "\n1,840,02,001,101,1999,05930,1,0,0,0,0,1,1\n")
    with pytest.raises(ValueError):
        bbs_counts.read_route_counts(path)


def test_forms_are_filed_under_their_species_and_hybrids_under_none():
    aous = bbs.aous_by_species(FIXTURES / "bbs-specieslist.csv")
    assert aous["Junco hyemalis"] == {"05670", "05671", "05677"}
    assert aous["Anser caerulescens"] == {"01690", "01691"}
    assert aous["Anas platyrhynchos"] == {"01320"}
    assert aous["Cardinalis cardinalis"] == {"05930"}
    assert all(" " in name and "/" not in name and " x " not in name for name in aous)


def test_tiers_from_route_share(joined):
    r = by_common(joined[0])
    assert (r["Northern Cardinal"]["bbsRoutes"], r["Northern Cardinal"]["routeShare"], r["Northern Cardinal"]["tier"]) == (3, 0.75, "backyard")
    # Three junco forms on three different routes add up to one species on three routes.
    assert (r["Dark-eyed Junco"]["bbsRoutes"], r["Dark-eyed Junco"]["tier"]) == (3, "backyard")
    # The hybrid Mallard row does not count towards Mallard.
    assert r["Mallard"]["bbsRoutes"] == 1
    assert r["Snow Goose"]["bbsRoutes"] == 1
    assert (r["Trumpeter Swan"]["routeShare"], r["Trumpeter Swan"]["tier"]) == (0, "expert")


@pytest.mark.parametrize("share,tier", [(1, "backyard"), (0.25, "backyard"), (0.2499, "regional"), (0.02, "regional"), (0.0199, "expert"), (0, "expert")])
def test_tier_boundaries(share, tier):
    assert bbs_counts.tier_for(share) == tier


@pytest.mark.parametrize("field,value", [("tier", "easy"), ("tier", "expert"), ("routeShare", 1.5), ("routeShare", 0), ("bbsRoutes", -1), ("bbsRoutes", 2.5)])
def test_validation_catches_bad_tier_fields(joined, field, value):
    r = copy.deepcopy(by_common(joined[0])["Northern Cardinal"])
    r[field] = value
    assert validate.validate_record(r) != []


def test_committed_dataset_has_sensible_tiers():
    birds = by_common(json.loads((ROOT / "data" / "birds.json").read_text(encoding="utf-8")))
    meta = json.loads((ROOT / "data" / "birds.meta.json").read_text(encoding="utf-8"))
    for name in ("American Robin", "Mourning Dove", "Northern Cardinal", "Dark-eyed Junco", "Yellow-rumped Warbler"):
        assert birds[name]["tier"] == "backyard", name
    for name in ("California Condor", "Snowy Owl", "Whooping Crane"):
        assert birds[name]["tier"] == "expert", name
    assert meta["tiers"]["species"] == {t: sum(1 for b in birds.values() if b["tier"] == t) for t in ("backyard", "regional", "expert")}
    assert all(n >= 50 for n in meta["tiers"]["species"].values())
    assert meta["tiers"]["routesSurveyed"] > 3000

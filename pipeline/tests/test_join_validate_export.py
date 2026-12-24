import copy
import json

import pytest

from birdle_pipeline import avonet, export, join, sources, validate

from conftest import FIXTURES, ROOT


def by_common(records):
    return {r["common"]: r for r in records}


def test_every_fixture_species_is_matched(joined, taxa):
    records, unmatched = joined
    assert unmatched == []
    assert len(records) == len(taxa)


def test_match_kinds(joined):
    r = by_common(joined[0])
    assert r["Northern Cardinal"]["traitSource"] == {"sheet": "avonet-ebird", "name": "Cardinalis cardinalis", "match": "exact", "inferred": False}
    assert r["Least Bittern"]["traitSource"]["match"] == "synonym"
    assert r["Least Bittern"]["traitSource"]["name"] == "Ixobrychus exilis"
    assert r["American Barn Owl"]["traitSource"]["match"] == "split"
    assert r["Chihuahuan Meadowlark"]["scientific"] == "Sturnella lilianae"


def test_falls_back_to_the_birdlife_sheet(joined):
    assert by_common(joined[0])["Harlequin Duck"]["traitSource"]["sheet"] == "avonet-birdlife"


def test_unmatched_species_are_reported_not_dropped_silently(taxa):
    ebird = avonet.load_traits(FIXTURES / "avonet-ebird.csv", "2")
    records, unmatched = join.join(taxa, ebird, {}, {})
    assert sorted(t.common for t in unmatched) == ["American Barn Owl", "Chihuahuan Meadowlark", "Harlequin Duck", "Least Bittern"]
    assert len(records) + len(unmatched) == len(taxa)


def test_slug():
    assert join.slug("Black-bellied Whistling-Duck") == "black-bellied-whistling-duck"
    assert join.slug("Wilson's Plover") == "wilsons-plover"


def test_synonym_file_is_well_formed():
    syn = join.load_synonyms()
    assert len(syn) >= 9
    assert all(s.kind in ("synonym", "split") and s.note for s in syn.values())
    assert all(k != s.avonet_name for k, s in syn.items())


def test_fixture_records_pass_validation(joined):
    assert validate.validate_dataset(joined[0]) == []


@pytest.mark.parametrize(
    "field,value,expect",
    [
        ("massG", 0, "massG"),
        ("massG", "42", "massG"),
        ("wingMm", 9350, "wingMm"),
        ("scientific", "cardinalis cardinalis", "scientific"),
        ("order", "Passeres", "order"),
        ("family", "Cardinals", "family"),
        ("habitat", "Backyard", "habitat"),
        ("migration", 4, "migration"),
        ("aou", "593", "aou"),
        ("id", "Northern Cardinal", "id"),
    ],
)
def test_validation_catches_bad_values(joined, field, value, expect):
    r = copy.deepcopy(by_common(joined[0])["Northern Cardinal"])
    r[field] = value
    errors = validate.validate_record(r)
    assert any(e.startswith(expect) for e in errors)


def test_validation_catches_missing_and_extra_fields(joined):
    r = copy.deepcopy(joined[0][0])
    del r["massG"]
    r["colour"] = "red"
    assert "missing ['massG'], extra ['colour']" in validate.validate_record(r)[0]


def test_validation_catches_duplicates(joined):
    records = joined[0] + [copy.deepcopy(joined[0][0])]
    assert any(e.startswith("duplicate id") for e in validate.validate_dataset(records))


def test_export_writes_dataset_and_attribution(joined, tmp_path):
    birds, meta = export.export(joined[0], sources.ALL, tmp_path, [], 4)
    data = json.loads(birds.read_text(encoding="utf-8"))
    assert data == joined[0]
    assert birds.read_text(encoding="utf-8").count("\n") == len(data) + 2  # one record per line
    m = json.loads(meta.read_text(encoding="utf-8"))
    assert m["species"] == len(data)
    assert m["traitMatches"] == {"exact": 8, "synonym": 1, "split": 2}
    assert {s["licence"] for s in m["sources"]} == {"CC0-1.0", "CC-BY-4.0"}
    assert all(s["citation"] and s["url"] for s in m["sources"])


def test_export_refuses_invalid_data(joined, tmp_path):
    bad = copy.deepcopy(joined[0])
    bad[0]["massG"] = -1
    with pytest.raises(export.ValidationError):
        export.export(bad, sources.ALL, tmp_path, [], 4)
    assert list(tmp_path.iterdir()) == []


def test_every_source_is_recorded_in_the_licence_review():
    doc = (ROOT / "docs" / "data-sources.md").read_text(encoding="utf-8")
    for s in sources.ALL:
        assert f"`{s.id}`" in doc, f"{s.id} is used by the pipeline but not written up in docs/data-sources.md"
        assert s.landing_page in doc
        assert len(s.md5) == 32 and s.url.startswith("https://")


def test_committed_dataset_is_valid_and_matches_its_metadata():
    data = json.loads((ROOT / "data" / "birds.json").read_text(encoding="utf-8"))
    meta = json.loads((ROOT / "data" / "birds.meta.json").read_text(encoding="utf-8"))
    assert validate.validate_dataset(data) == []
    assert meta["species"] == len(data) > 600
    assert meta["unmatched"] == []
    assert {s["id"]: s["md5"] for s in meta["sources"]} == {s.id: s.md5 for s in sources.ALL}

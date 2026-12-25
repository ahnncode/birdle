"""Photo manifest: choosing a photo, the licences we accept, and the committed manifest. No test touches the network."""
import json

import pytest

from birdle_pipeline import photos

from conftest import ROOT

BUCKET = photos.IMAGE_PREFIX


def photo(pid=1, licence="cc-by", **over):
    p = {
        "id": pid,
        "license_code": licence,
        "attribution": f"(c) Ada Finch, some rights reserved ({photos.LICENCES.get(licence, 'CC BY-NC')})",
        "medium_url": f"{BUCKET}{pid}/medium.jpg",
        "original_dimensions": {"width": 2048, "height": 1365},
        "flags": [],
    }
    p.update(over)
    return p


def taxon(tid, name, common, **over):
    return {"id": tid, "name": name, "preferred_common_name": common, "rank": "species", "iconic_taxon_name": "Aves", "is_active": True, **over}


ROBIN = {"id": "american-robin", "scientific": "Turdus migratorius", "common": "American Robin"}
WREN = {"id": "pacific-wren", "scientific": "Troglodytes pacificus", "common": "Pacific Wren"}
GHOST = {"id": "ghost-bird", "scientific": "Avis nulla", "common": "Ghost Bird"}


class FakeApi:
    """Answers the three kinds of request the module makes, and records every URL asked for."""

    def __init__(self, search, taxa, observations=None):
        self.search, self.taxa, self.observations, self.urls = search, taxa, observations or {}, []

    def __call__(self, url):
        self.urls.append(url)
        if "/observations?" in url:
            tid = int(url.split("taxon_id=")[1].split("&")[0])
            return {"results": self.observations.get(tid, [])}
        if "/taxa?" in url:
            q = url.split("q=")[1].split("&")[0].replace("+", " ")
            return {"results": self.search.get(q, [])}
        ids = [int(i) for i in url.rsplit("/", 1)[1].split(",")]
        return {"results": [{"id": i, "taxon_photos": [{"photo": p} for p in self.taxa.get(i, [])]} for i in ids]}


@pytest.mark.parametrize("licence, ok", [("cc0", True), ("cc-by", True), ("cc-by-sa", True), ("cc-by-nc", False), ("cc-by-nd", False), ("cc-by-nc-sa", False), (None, False)])
def test_only_open_licences_are_usable(licence, ok):
    assert photos.usable(photo(licence=licence)) is ok


@pytest.mark.parametrize(
    "change",
    [
        {"flags": [{"flag": "copyright infringement"}]},
        {"medium_url": "https://live.staticflickr.com/1/medium.jpg"},
        {"attribution": ""},
        {"medium_url": f"{BUCKET}1/medium.gif"},
        {"original_dimensions": None},
    ],
)
def test_flagged_offsite_uncredited_and_unsized_photos_are_skipped(change):
    assert not photos.usable(photo(**change))


def test_picks_the_first_usable_photo_in_the_community_order():
    chosen = photos.pick_photo([photo(1, "cc-by-nc"), photo(2, "cc-by-sa"), photo(3, "cc0")])
    assert chosen["id"] == 2
    assert photos.pick_photo([photo(1, "cc-by-nc")]) is None


def test_a_public_domain_credit_always_names_cc0():
    assert photos.credit(photo(licence="cc0", attribution="no rights reserved")) == "no rights reserved (CC0)"
    assert photos.credit(photo(licence="cc0", attribution="Sam Teal, no rights reserved (CC0)")) == "Sam Teal, no rights reserved (CC0)"


def test_matches_by_scientific_name_then_english_name_and_only_bird_species():
    results = [
        taxon(1, "Turdus migratorius", "American Robin", iconic_taxon_name="Plantae"),
        taxon(2, "Turdus migratorius", "American Robin", rank="subspecies"),
        taxon(3, "Turdus migratorius", "American Robin"),
    ]
    assert photos.match_taxon(results, "Turdus migratorius", "American Robin")["id"] == 3
    renamed = [taxon(4, "Nannus pacificus", "Pacific Wren")]
    assert photos.match_taxon(renamed, "Troglodytes pacificus", "pacific wren")["id"] == 4
    assert photos.match_taxon(renamed, "Avis nulla", "Ghost Bird") is None


def test_finds_a_photo_per_bird_and_reports_the_ones_without():
    api = FakeApi(
        search={"Turdus migratorius": [taxon(10, "Turdus migratorius", "American Robin")], "Pacific Wren": [taxon(20, "Nannus pacificus", "Pacific Wren")]},
        taxa={10: [photo(1, "cc-by-nc"), photo(2, "cc-by")], 20: [photo(3, "cc-by-nc")]},
        observations={20: [{"photos": [photo(4, "cc-by-nc"), photo(5, "cc0", medium_url=None, url=f"{BUCKET}5/square.jpeg")]}]},
    )
    entries, missing = photos.find_photos([ROBIN, WREN, GHOST], api, log=lambda _: None)
    # By default a species page with no open photo means no photo, and no observation search is made.
    assert ([e["id"] for e in entries], missing) == (["american-robin"], ["pacific-wren", "ghost-bird"])
    assert not any("/observations?" in u for u in api.urls)

    entries, missing = photos.find_photos([ROBIN, WREN, GHOST], api, log=lambda _: None, observations=True)
    assert missing == ["ghost-bird"]
    robin, wren = entries
    assert robin == {
        "id": "american-robin",
        "taxonId": 10,
        "photoId": 2,
        "url": f"{BUCKET}2/medium.jpg",
        "width": 2048,
        "height": 1365,
        "licence": "CC BY",
        "credit": "© Ada Finch, some rights reserved (CC BY)",
        "page": "https://www.inaturalist.org/photos/2",
        "from": "taxon",
    }
    # With the fallback on: a verified observation, asking only for open licences.
    assert (wren["photoId"], wren["from"], wren["url"]) == (5, "observation", f"{BUCKET}5/medium.jpeg")
    obs_url = next(u for u in api.urls if "/observations?" in u)
    assert "photo_license=cc0%2Ccc-by%2Ccc-by-sa" in obs_url and "quality_grade=research" in obs_url


def test_taxon_records_are_requested_in_batches():
    birds = [{"id": f"b{i}", "scientific": f"Genus sp{i}", "common": f"Bird {i}"} for i in range(65)]
    api = FakeApi(search={b["scientific"]: [taxon(i + 1, b["scientific"], b["common"])] for i, b in enumerate(birds)}, taxa={i + 1: [photo(i + 1)] for i in range(65)})
    entries, missing = photos.find_photos(birds, api, log=lambda _: None)
    assert (len(entries), missing) == (65, [])
    assert len(api.urls) == 65 + 3


def test_each_url_is_requested_once_and_then_read_from_the_cache(tmp_path):
    calls = []

    def get(url):
        calls.append(url)
        return {"results": [len(calls)]}

    fetch = photos.cached_get(tmp_path / "inat", get, pause=0)
    url = f"{photos.API}/taxa?q=Turdus+migratorius"
    assert fetch(url) == fetch(url) == {"results": [1]}
    assert photos.cached_get(tmp_path / "inat", get, pause=0)(url) == {"results": [1]}
    assert calls == [url]
    # A batch address is far too long for a file name; it is still cached.
    batch = f"{photos.API}/taxa/{','.join(str(100000 + i) for i in range(photos.BATCH))}"
    assert fetch(batch) == fetch(batch)
    assert calls == [url, batch]


def test_manifest_round_trip_and_validation(tmp_path):
    entries, missing = photos.find_photos([ROBIN, GHOST], FakeApi({"Turdus migratorius": [taxon(10, "Turdus migratorius", "American Robin")]}, {10: [photo(2)]}), log=lambda _: None)
    path = photos.write_manifest(entries, missing, tmp_path, "2026-12-25")
    manifest = json.loads(path.read_text(encoding="utf-8"))
    ids = {"american-robin", "ghost-bird"}
    assert (manifest["retrieved"], manifest["source"], manifest["missing"]) == ("2026-12-25", "inaturalist-photos", ["ghost-bird"])
    assert photos.validate_manifest(manifest, ids) == []

    def errors(**change):
        bad = json.loads(json.dumps(manifest))
        bad["photos"][0].update(change)
        return " ".join(photos.validate_manifest(bad, ids))

    assert "not one we accept" in errors(licence="CC BY-NC")
    assert "open-data bucket" in errors(url="https://example.org/robin.jpg")
    assert "no credit" in errors(credit=" (CC BY)")
    assert "does not name the licence" in errors(credit="© Ada Finch")
    assert "source page" in errors(page="https://www.inaturalist.org/photos/999")
    assert "not a bird" in errors(id="dodo")
    assert "missing list" in " ".join(photos.validate_manifest({**manifest, "missing": []}, ids))


def test_the_source_is_recorded_in_the_licence_review():
    doc = (ROOT / "docs" / "data-sources.md").read_text(encoding="utf-8")
    assert f"`{photos.SOURCE_ID}`" in doc


def test_committed_manifest_is_valid():
    birds = json.loads((ROOT / "data" / "birds.json").read_text(encoding="utf-8"))
    manifest = json.loads((ROOT / "data" / "photos.json").read_text(encoding="utf-8"))
    assert photos.validate_manifest(manifest, {b["id"] for b in birds}) == []
    assert all(p["from"] == "taxon" for p in manifest["photos"])
    # Most birds that can be the daily answer have a photo. The rest are listed, not silently absent.
    with_photo = {p["id"] for p in manifest["photos"]}
    daily = [b["id"] for b in birds if b["tier"] != "expert"]
    assert sum(1 for b in daily if b in with_photo) / len(daily) > 0.7
    assert len(with_photo) + len(manifest["missing"]) == len(birds)

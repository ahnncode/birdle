"""Photo manifest: one openly licensed photo per species, found through the iNaturalist API.

Only metadata is written (image URL, licence, credit, source page). No image file is downloaded or committed.
Run with `python -m birdle_pipeline photos`. Unlike `build`, this reads a live service, so its result is a dated
snapshot, not a reproducible build. Responses are cached under pipeline/.cache/inat so a re-run asks for nothing twice.

Terms are recorded in docs/data-sources.md under `inaturalist-photos`.
"""
from __future__ import annotations

import hashlib
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Callable

from .fetch import USER_AGENT

SOURCE_ID = "inaturalist-photos"
API = "https://api.inaturalist.org/v1"
# The only licences we accept. Non-commercial and no-derivatives licences are never used.
LICENCES = {"cc0": "CC0", "cc-by": "CC BY", "cc-by-sa": "CC BY-SA"}
# Photos must sit in iNaturalist's open-data bucket; photos held elsewhere are skipped.
IMAGE_PREFIX = "https://inaturalist-open-data.s3.amazonaws.com/photos/"
PHOTO_PAGE = "https://www.inaturalist.org/photos/{}"
# iNaturalist asks for 60 requests a minute or fewer.
SECONDS_BETWEEN_REQUESTS = 1.1
BATCH = 30

Get = Callable[[str], dict]


def _http_get(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.load(resp)


def cached_get(cache_dir: Path, get: Get = _http_get, pause: float = SECONDS_BETWEEN_REQUESTS) -> Get:
    """Wrap `get` so each URL is requested once, ever, and requests are spaced out."""
    cache_dir.mkdir(parents=True, exist_ok=True)

    def fetch(url: str) -> dict:
        name = urllib.parse.quote(url.removeprefix(API), safe="")
        # A batch request's address is too long for a file name, so it is filed under its hash.
        path = cache_dir / ((name if len(name) <= 150 else hashlib.sha256(url.encode()).hexdigest()) + ".json")
        if path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
        data = get(url)
        path.write_text(json.dumps(data), encoding="utf-8")
        time.sleep(pause)
        return data

    return fetch


def match_taxon(results: list[dict], scientific: str, common: str) -> dict | None:
    """The bird species among search results with our scientific name, or failing that our English name."""
    birds = [r for r in results if r.get("rank") == "species" and r.get("iconic_taxon_name") == "Aves" and r.get("is_active", True)]
    for r in birds:
        if r.get("name", "").lower() == scientific.lower():
            return r
    for r in birds:
        if (r.get("preferred_common_name") or "").lower() == common.lower():
            return r
    return None


def usable(photo: dict) -> bool:
    return (
        photo.get("license_code") in LICENCES
        and not photo.get("flags")
        and str(photo.get("medium_url") or "").startswith(IMAGE_PREFIX)
        and str(photo.get("medium_url")).lower().endswith((".jpg", ".jpeg", ".png"))
        and bool(photo.get("attribution"))
        and bool((photo.get("original_dimensions") or {}).get("width"))
    )


def pick_photo(photos: list[dict]) -> dict | None:
    """The first usable photo. iNaturalist lists a taxon's photos in the order its community chose."""
    return next((p for p in photos if usable(p)), None)


def credit(photo: dict) -> str:
    """iNaturalist's own credit line. Its CC0 lines do not always name the licence, so we add it."""
    text = photo["attribution"].replace("(c)", "©")
    licence = LICENCES[photo["license_code"]]
    return text if f"({licence})" in text else f"{text} ({licence})"


def entry(bird_id: str, taxon_id: int, photo: dict, chosen_from: str) -> dict:
    dims = photo["original_dimensions"]
    return {
        "id": bird_id,
        "taxonId": taxon_id,
        "photoId": photo["id"],
        "url": photo["medium_url"],
        "width": dims["width"],
        "height": dims["height"],
        "licence": LICENCES[photo["license_code"]],
        "credit": credit(photo),
        "page": PHOTO_PAGE.format(photo["id"]),
        # "taxon": a photo iNaturalist's community chose to illustrate the species.
        # "observation": from the species' most-favourited verified observation (only with --with-observations).
        "from": chosen_from,
    }


def find_photos(birds: list[dict], get: Get, log: Callable[[str], None] = print, observations: bool = False) -> tuple[list[dict], list[str]]:
    """Return (manifest entries, ids of birds with no photo). `birds` are records from data/birds.json.

    With `observations`, a species whose page has no open photo gets one from its most-favourited verified
    observation. That is off by default: a look at a sample on 2026-12-25 found too many of those show the bird
    small, half hidden or in a fight, which is no use for learning what it looks like.
    """
    taxon_ids: dict[str, int] = {}
    for b in birds:
        q = urllib.parse.urlencode({"q": b["scientific"], "rank": "species", "is_active": "true", "per_page": 10})
        taxon = match_taxon(get(f"{API}/taxa?{q}").get("results", []), b["scientific"], b["common"])
        if taxon is None:
            q = urllib.parse.urlencode({"q": b["common"], "rank": "species", "is_active": "true", "per_page": 10})
            taxon = match_taxon(get(f"{API}/taxa?{q}").get("results", []), b["scientific"], b["common"])
        if taxon is None:
            log(f"  no iNaturalist taxon for {b['common']} ({b['scientific']})")
        else:
            taxon_ids[b["id"]] = taxon["id"]

    # Full taxon records, 30 to a request, carry the photos chosen for each species.
    taxon_photos: dict[int, list[dict]] = {}
    ids = sorted(set(taxon_ids.values()))
    for i in range(0, len(ids), BATCH):
        chunk = ids[i : i + BATCH]
        for t in get(f"{API}/taxa/{','.join(map(str, chunk))}").get("results", []):
            taxon_photos[t["id"]] = [tp["photo"] for tp in t.get("taxon_photos", [])]

    entries, missing = [], []
    for b in birds:
        taxon_id = taxon_ids.get(b["id"])
        if taxon_id is None:
            missing.append(b["id"])
            continue
        photo, chosen_from = pick_photo(taxon_photos.get(taxon_id, [])), "taxon"
        if photo is None and observations:
            q = urllib.parse.urlencode(
                {"taxon_id": taxon_id, "photo_license": ",".join(LICENCES), "quality_grade": "research", "order_by": "votes", "per_page": 5}
            )
            observed = [p for o in get(f"{API}/observations?{q}").get("results", []) for p in o.get("photos", [])]
            # Observation photos give a square thumbnail URL only; the medium size is the same file name.
            for p in observed:
                if not p.get("medium_url"):
                    p["medium_url"] = str(p.get("url") or "").replace("/square.", "/medium.")
            photo, chosen_from = pick_photo(observed), "observation"
        if photo is None:
            log(f"  no open photo for {b['common']}")
            missing.append(b["id"])
        else:
            entries.append(entry(b["id"], taxon_id, photo, chosen_from))
    return entries, missing


def validate_manifest(manifest: dict, bird_ids: set[str]) -> list[str]:
    """Every problem with a photo manifest. An empty list means it is safe to ship."""
    errors: list[str] = []
    seen: set[str] = set()
    for p in manifest.get("photos", []):
        where = p.get("id", "?")
        if where not in bird_ids:
            errors.append(f"{where}: not a bird in the dataset")
        if where in seen:
            errors.append(f"{where}: listed twice")
        seen.add(where)
        if p.get("licence") not in LICENCES.values():
            errors.append(f"{where}: licence {p.get('licence')!r} is not one we accept")
        if not str(p.get("url", "")).startswith(IMAGE_PREFIX):
            errors.append(f"{where}: image is not in the open-data bucket")
        if p.get("page") != PHOTO_PAGE.format(p.get("photoId")):
            errors.append(f"{where}: source page does not match the photo")
        credit = str(p.get("credit", ""))
        if not credit.replace(f"({p.get('licence')})", "").strip():
            errors.append(f"{where}: no credit")
        elif f"({p.get('licence')})" not in credit:
            errors.append(f"{where}: credit does not name the licence")
        if not (isinstance(p.get("width"), int) and isinstance(p.get("height"), int) and p["width"] > 0 and p["height"] > 0):
            errors.append(f"{where}: bad dimensions")
        if p.get("from") not in ("taxon", "observation"):
            errors.append(f"{where}: unknown origin")
    if sorted(manifest.get("missing", [])) != sorted(bird_ids - seen):
        errors.append("the missing list does not match the birds without a photo")
    return errors


def write_manifest(entries: list[dict], missing: list[str], out: Path, retrieved: str) -> Path:
    path = out / "photos.json"
    head = {
        "generatedBy": "pipeline/birdle_pipeline (python -m birdle_pipeline photos). Do not edit by hand.",
        "source": SOURCE_ID,
        "sourceName": "iNaturalist",
        "sourceUrl": "https://www.inaturalist.org",
        "retrieved": retrieved,
        "note": "Each photo is the work of the person credited and is used under the licence named in its credit. "
        "The licence text is linked from the photo's page. Photos are shown unaltered, at the size iNaturalist serves.",
        "missing": missing,
    }
    lines = ",\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) for e in entries)
    body = json.dumps(head, indent=2, ensure_ascii=False)[:-2] + ',\n  "photos": [\n' + lines + "\n  ]\n}\n"
    path.write_text(body, encoding="utf-8")
    return path

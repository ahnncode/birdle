"""Stage 2, parse: the USGS Breeding Bird Survey species list. It defines which species are in the game and their taxonomy."""
from __future__ import annotations

import csv
import re
from dataclasses import dataclass
from pathlib import Path

EPITHET = re.compile(r"^[a-z]+$")
AKA = re.compile(r"\s*\(a\.k\.a\.[^)]*\)")


@dataclass(frozen=True)
class Taxon:
    aou: str
    common: str
    order: str
    family: str
    genus: str
    species: str

    @property
    def scientific(self) -> str:
        return f"{self.genus} {self.species}"


def is_full_species(common: str, epithet: str) -> bool:
    """The list also holds survey categories that are not species: unidentified pairs, hybrids, and named forms or subspecies."""
    name = common.strip().lower()
    if name.startswith(("unid", "hybrid", "(")) or " x " in name:
        return False
    return bool(EPITHET.match(epithet.strip()))


FORM = re.compile(r"^\((?P<form>[^)]*)\)\s*(?P<species>.+)$")


def parse_species_list(path: Path) -> list[Taxon]:
    """Full species in checklist order.

    Some species appear only as forms, for example "(Slate-colored Junco) Dark-eyed Junco" with no plain
    Dark-eyed Junco row. Those are added once, at the position of their first form. The AOU number is taken
    from the "(unid. ...)" row when there is one, since that row stands for the species as a whole.
    """
    # The file is Latin-1 (French names carry accents). We do not use the French names, but must decode them.
    with path.open(encoding="latin-1", newline="") as f:
        rows = list(csv.DictReader(f))
    listed = {
        f"{r['Genus'].strip()} {r['Species'].strip()}"
        for r in rows
        if is_full_species(r["English_Common_Name"], r["Species"])
    }
    by_name: dict[str, Taxon] = {}
    for row in rows:
        common, epithet = row["English_Common_Name"].strip(), row["Species"].strip()
        form = FORM.match(common)
        if is_full_species(common, epithet):
            name = AKA.sub("", common).strip()
        elif form and " " not in row["Genus"].strip() and EPITHET.match(epithet.split()[0]):
            name, epithet = form["species"].strip(), epithet.split()[0]
            if f"{row['Genus'].strip()} {epithet}" in listed:
                continue
        else:
            continue
        taxon = Taxon(row["AOU"].strip(), name, row["Order"].strip(), row["Family"].strip(), row["Genus"].strip(), epithet)
        whole_species_row = form is not None and form["form"].lower().startswith("unid")
        if taxon.scientific not in by_name:
            by_name[taxon.scientific] = taxon
        elif whole_species_row:
            by_name[taxon.scientific] = taxon  # dicts keep the first insertion position
    return list(by_name.values())


def aous_by_species(path: Path) -> dict[str, set[str]]:
    """Scientific name -> every AOU number the survey files that species under: its own row, its named forms
    and its "(unid. race)" row. Counts for "(Myrtle Warbler)" and "(Audubon's Warbler)" both belong to
    Yellow-rumped Warbler. Hybrids and "unid. A / B" rows span two species and belong to neither."""
    out: dict[str, set[str]] = {}
    with path.open(encoding="latin-1", newline="") as f:
        for row in csv.DictReader(f):
            common, genus, epithet = row["English_Common_Name"].strip(), row["Genus"].strip(), row["Species"].strip()
            if not is_full_species(common, epithet):
                if not FORM.match(common) or " " in genus or " x " in epithet or not epithet or not EPITHET.match(epithet.split()[0]):
                    continue
            out.setdefault(f"{genus} {epithet.split()[0]}", set()).add(row["AOU"].strip().zfill(5))
    return out

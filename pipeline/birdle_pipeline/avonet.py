"""Stage 2, parse: AVONET species-level trait averages.

The workbook is 21 MB and slow to open, so the two sheets we use are converted to CSV once and cached.
"""
from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

# sheet name -> (cache file, suffix AVONET puts on the species column)
SHEETS = {
    "AVONET2_eBird": ("avonet-ebird.csv", "2"),
    "AVONET1_BirdLife": ("avonet-birdlife.csv", "1"),
}


@dataclass(frozen=True)
class Traits:
    name: str
    mass_g: float
    wing_mm: float
    tail_mm: float
    tarsus_mm: float
    beak_mm: float
    habitat: str | None
    trophic_niche: str | None
    lifestyle: str | None
    migration: int | None
    inferred: bool


def extract_sheets(xlsx: Path, out_dir: Path) -> dict[str, Path]:
    """Write each needed sheet to CSV in `out_dir`. Skips sheets already extracted from this workbook."""
    out = {sheet: out_dir / fname for sheet, (fname, _) in SHEETS.items()}
    if all(p.exists() and p.stat().st_mtime >= xlsx.stat().st_mtime for p in out.values()):
        return out
    import openpyxl  # imported here so the rest of the pipeline works without it

    wb = openpyxl.load_workbook(xlsx, read_only=True)
    try:
        for sheet, path in out.items():
            with path.open("w", newline="", encoding="utf-8") as f:
                writer = csv.writer(f)
                for row in wb[sheet].iter_rows(values_only=True):
                    writer.writerow(["" if v is None else v for v in row])
    finally:
        wb.close()
    return out


def _text(v: str) -> str | None:
    v = v.strip()
    return None if v in ("", "NA") else v


def _num(row: dict[str, str], col: str) -> float:
    v = row[col].strip()
    if v in ("", "NA"):
        raise ValueError(f"missing {col}")
    return float(v)


def load_traits(csv_path: Path, suffix: str) -> dict[str, Traits]:
    """Species name -> traits. Rows missing a measurement are skipped, so a join miss is reported instead of a blank trait."""
    traits: dict[str, Traits] = {}
    with csv_path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            name = row[f"Species{suffix}"].strip()
            try:
                migration = _text(row["Migration"])
                traits[name] = Traits(
                    name=name,
                    mass_g=_num(row, "Mass"),
                    wing_mm=_num(row, "Wing.Length"),
                    tail_mm=_num(row, "Tail.Length"),
                    tarsus_mm=_num(row, "Tarsus.Length"),
                    beak_mm=_num(row, "Beak.Length_Culmen"),
                    habitat=_text(row["Habitat"]),
                    trophic_niche=_text(row["Trophic.Niche"]),
                    lifestyle=_text(row["Primary.Lifestyle"]),
                    migration=int(migration) if migration else None,
                    inferred=row["Inference"].strip().upper() == "YES",
                )
            except ValueError:
                continue
    return traits

import openpyxl

from birdle_pipeline import avonet, bbs

from conftest import FIXTURES


def test_keeps_species_and_drops_survey_categories(taxa):
    names = [t.common for t in taxa]
    assert "Northern Cardinal" in names and "Mallard" in names
    for dropped in ("unid. hummingbird", "unid. Meadowlark", "hybrid Mallard x Black / Mexican / Mottled Duck", "Brewster's Warbler (Golden-winged x Blue-winged)"):
        assert dropped not in names
    assert not any(n.startswith(("(", "unid", "hybrid")) for n in names)
    assert len(names) == len(set(names)) == 11


def test_a_form_of_a_listed_species_is_not_a_second_species(taxa):
    assert [t.aou for t in taxa if t.scientific == "Anser caerulescens"] == ["01690"]


def test_species_listed_only_as_forms_is_recovered_once(taxa):
    juncos = [t for t in taxa if t.common == "Dark-eyed Junco"]
    assert len(juncos) == 1
    assert juncos[0].scientific == "Junco hyemalis"
    assert juncos[0].aou == "05677"  # the "(unid. race)" row, which stands for the whole species


def test_aka_suffix_is_stripped(taxa):
    assert "African Collared-Dove" in [t.common for t in taxa]


def test_checklist_order_is_kept(taxa):
    names = [t.common for t in taxa]
    assert names.index("Snow Goose") < names.index("Mallard") < names.index("Northern Cardinal")


def test_load_traits_reads_numbers_and_categories():
    t = avonet.load_traits(FIXTURES / "avonet-ebird.csv", "2")["Cardinalis cardinalis"]
    assert (t.mass_g, t.wing_mm, t.tail_mm, t.tarsus_mm, t.beak_mm) == (42.6, 93.5, 101.8, 24.5, 17.6)
    assert (t.habitat, t.trophic_niche, t.lifestyle, t.migration, t.inferred) == ("Shrubland", "Omnivore", "Insessorial", 1, False)


def test_rows_missing_a_measurement_are_skipped(tmp_path):
    lines = (FIXTURES / "avonet-ebird.csv").read_text(encoding="utf-8").splitlines()
    header = lines[0].split(",")
    row = lines[1].split(",")
    row[header.index("Mass")] = "NA"
    p = tmp_path / "a.csv"
    p.write_text("\n".join([lines[0], ",".join(row)]), encoding="utf-8")
    assert avonet.load_traits(p, "2") == {}


def test_extract_sheets_writes_csv_from_the_workbook(tmp_path):
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    for sheet, (fname, _) in avonet.SHEETS.items():
        ws = wb.create_sheet(sheet)
        for line in (FIXTURES / fname).read_text(encoding="utf-8").splitlines():
            ws.append(line.split(","))
    wb.create_sheet("AVONET_Raw_Data").append(["ignored"])
    xlsx = tmp_path / "avonet.xlsx"
    wb.save(xlsx)
    out = avonet.extract_sheets(xlsx, tmp_path)
    assert sorted(p.name for p in out.values()) == ["avonet-birdlife.csv", "avonet-ebird.csv"]
    traits = avonet.load_traits(out["AVONET2_eBird"], "2")
    assert traits["Cygnus buccinator"].mass_g > 10000

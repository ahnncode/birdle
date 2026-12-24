from pathlib import Path

import pytest

import zipfile

from birdle_pipeline import avonet, bbs, bbs_counts, join

FIXTURES = Path(__file__).parent / "fixtures"
ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
def taxa():
    return bbs.parse_species_list(FIXTURES / "bbs-specieslist.csv")


STATES_HEADER = "RouteDataID,CountryNum,StateNum,Route,RPID,Year,AOU,Count10,Count20,Count30,Count40,Count50,StopTotal,SpeciesTotal"

# Made-up survey rows in the layout of the real state files (padded counts included). Four routes are run under
# the standard protocol since 2015: 840/02/001, 840/02/002, 840/06/010 and 124/04/001.
STATES_FILES = {
    "States/Alaska.csv": [
        "1,840,02,001,101,2019,05930,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # Northern Cardinal
        "1,840,02,001,101,2019,05670,0   ,2   ,0   ,0   ,0   ,1 ,2   ",  # Slate-colored Junco
        "1,840,02,001,101,2019,01320,0   ,0   ,3   ,0   ,0   ,1 ,3   ",  # Mallard
        "2,840,02,002,101,2022,05930,1   ,0   ,0   ,0   ,0   ,1 ,1   ",
        "2,840,02,002,101,2022,05671,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # Oregon Junco
        "2,840,02,002,101,2022,01326,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # hybrid Mallard: belongs to no species
        "3,840,02,001,101,2010,01810,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # Trumpeter Swan, before the window
        "4,840,02,002,501,2018,04330,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # Rufous Hummingbird, non-standard run
    ],
    "States/Arizona.csv": [
        "5,840,06,010,101,2023,5930,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # AOU without its leading zero
        "5,840,06,010,101,2023,05935,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # unid. Cardinal / Pyrrhuloxia
    ],
    "States/Alberta.csv": [
        "6,124,04,001,101,2016,05677,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # unid. race Dark-eyed Junco
        "6,124,04,001,101,2016,01691,1   ,0   ,0   ,0   ,0   ,1 ,1   ",  # Blue Goose, a form of Snow Goose
    ],
}


@pytest.fixture
def states_zip(tmp_path_factory):
    path = tmp_path_factory.mktemp("bbs") / "bbs-states.zip"
    with zipfile.ZipFile(path, "w") as z:
        for name, rows in STATES_FILES.items():
            z.writestr(name, "\n".join([STATES_HEADER, *rows]) + "\n")
    return path


@pytest.fixture
def route_counts(states_zip):
    return bbs_counts.read_route_counts(states_zip)


@pytest.fixture
def joined(taxa, route_counts):
    ebird = avonet.load_traits(FIXTURES / "avonet-ebird.csv", "2")
    birdlife = avonet.load_traits(FIXTURES / "avonet-birdlife.csv", "1")
    records, unmatched = join.join(taxa, ebird, birdlife, join.load_synonyms())
    bbs_counts.add_tiers(records, route_counts, bbs.aous_by_species(FIXTURES / "bbs-specieslist.csv"))
    return records, unmatched

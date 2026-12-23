from pathlib import Path

import pytest

from birdle_pipeline import avonet, bbs, join

FIXTURES = Path(__file__).parent / "fixtures"
ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
def taxa():
    return bbs.parse_species_list(FIXTURES / "bbs-specieslist.csv")


@pytest.fixture
def joined(taxa):
    ebird = avonet.load_traits(FIXTURES / "avonet-ebird.csv", "2")
    birdlife = avonet.load_traits(FIXTURES / "avonet-birdlife.csv", "1")
    return join.join(taxa, ebird, birdlife, join.load_synonyms())

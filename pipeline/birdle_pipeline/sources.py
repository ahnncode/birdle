"""Registry of external data sources. One entry per downloaded file.

Rules:
- A source is added here only after its licence and terms are written up in docs/data-sources.md.
- Each file is pinned by MD5 so a build is reproducible and a silent upstream change fails loudly.
- Raw files are cached under pipeline/.cache (git-ignored) and are never committed.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Source:
    id: str
    title: str
    version: str
    url: str
    filename: str
    md5: str
    licence: str
    licence_url: str
    citation: str
    landing_page: str


BBS_SPECIES_LIST = Source(
    id="bbs-species-list",
    title="North American Breeding Bird Survey Dataset (1966-2025), SpeciesList.csv",
    version="2026 release",
    url="https://www.sciencebase.gov/catalog/file/get/6a0b0b0ab66b0188da36aedd?f=__disk__67%2F26%2F5b%2F67265bbc0d9312830188fb7e683ed344f19f5452",
    filename="bbs-specieslist.csv",
    md5="ae778053cf2db6013f9a24d4e91cae98",
    licence="CC0-1.0",
    licence_url="https://creativecommons.org/publicdomain/zero/1.0/",
    citation=(
        "Ziolkowski Jr., D.J., Lutmerding, M., Skalos, S.M., English, W.B., and Hudson, M-A.R., 2026, "
        "North American Breeding Bird Survey Dataset 1966 - 2025: U.S. Geological Survey data release, "
        "https://doi.org/10.5066/P144YU3S."
    ),
    landing_page="https://doi.org/10.5066/P144YU3S",
)

BBS_STATES = Source(
    id="bbs-route-counts",
    title="North American Breeding Bird Survey Dataset (1966-2025), States.zip (counts per species, route and year)",
    version="2026 release",
    url="https://www.sciencebase.gov/catalog/file/get/6a0b0b0ab66b0188da36aedd?f=__disk__fb%2Ff3%2Fb6%2Ffbf3b68cd779b281a77c7b10b8289c8bf6b77497",
    filename="bbs-states.zip",
    md5="3b68e930953205b0be40ab5dc2fb2042",
    licence=BBS_SPECIES_LIST.licence,
    licence_url=BBS_SPECIES_LIST.licence_url,
    citation=BBS_SPECIES_LIST.citation,
    landing_page=BBS_SPECIES_LIST.landing_page,
)

AVONET = Source(
    id="avonet",
    title="AVONET: morphological, ecological and geographical data for all birds, Supplementary dataset 1",
    version="figshare v7 (2022-12-05)",
    url="https://ndownloader.figshare.com/files/34480856",
    filename="avonet-supplementary-dataset-1.xlsx",
    md5="1445afdcfb6df784010c2ca034544bc8",
    licence="CC-BY-4.0",
    licence_url="https://creativecommons.org/licenses/by/4.0/",
    citation=(
        "Tobias, J.A., Sheard, C., Pigot, A.L., et al. (2022). AVONET: morphological, ecological and "
        "geographical data for all birds. Ecology Letters, 25, 581-597. https://doi.org/10.1111/ele.13898. "
        "Data: https://doi.org/10.6084/m9.figshare.16586228.v7"
    ),
    landing_page="https://doi.org/10.6084/m9.figshare.16586228.v7",
)

ALL: tuple[Source, ...] = (BBS_SPECIES_LIST, BBS_STATES, AVONET)

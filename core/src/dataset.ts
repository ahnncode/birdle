/** The pipeline's dataset as game birds, with plain-language names for AVONET's habitat and diet categories. */
import records from "../../data/birds.json";
import type { Bird, Tier } from "./index";

/** One line of `data/birds.json`. The pipeline's validator owns this schema; see pipeline/README.md. */
export interface BirdRecord {
  id: string;
  common: string;
  scientific: string;
  order: string;
  family: string;
  massG: number;
  beakMm: number;
  habitat: string | null;
  trophicNiche: string | null;
  routeShare: number;
  tier: string;
  wingMm?: number;
  tailMm?: number;
  tarsusMm?: number;
  lifestyle?: string | null;
  migration?: number | null;
}

export interface Category {
  /** Short name shown on a tile. */
  label: string;
  /** One sentence for the lesson and the help screen. */
  about: string;
}

/**
 * AVONET's habitat categories (Tobias et al. 2022), described in our own words. Each species has one: the
 * habitat it uses most. A Mallard on a city pond is still a "Wetland" bird.
 */
export const HABITATS: Record<string, Category> = {
  Forest: { label: "Forest", about: "Tall trees with a closed canopy." },
  Woodland: { label: "Woodland", about: "Medium-height or scattered trees with an open canopy, forest edges and streamside trees." },
  Shrubland: { label: "Shrubland", about: "Low, bushy growth: thickets, chaparral, sagebrush and scrub." },
  Grassland: { label: "Grassland", about: "Open country of grasses and low plants: prairie, meadow and tundra." },
  Desert: { label: "Desert", about: "Dry open ground with sparse plants." },
  Rock: { label: "Rock", about: "Cliffs, boulder fields and bare mountainsides." },
  Wetland: { label: "Wetland", about: "Fresh water and its edges: lakes, ponds, marshes and swamps." },
  Riverine: { label: "Rivers", about: "Rivers and streams." },
  Coastal: { label: "Coast", about: "The shoreline: beaches, mudflats, salt marsh, estuaries and rocky shores." },
  Marine: { label: "Sea", about: "Open salt water, away from the shore." },
  "Human Modified": { label: "Towns and farms", about: "Places shaped by people: cities, gardens and farmland." },
};

/**
 * AVONET's trophic niches, described in our own words. A species gets a niche when at least 60% of its diet
 * comes from it, and "Omnivore" when no single niche reaches that.
 */
export const DIETS: Record<string, Category> = {
  Invertivore: { label: "Insects", about: "Mostly insects, spiders, worms and other small land invertebrates." },
  "Aquatic predator": { label: "Aquatic animals", about: "Mostly animals caught in or at the water: fish, crustaceans, molluscs and aquatic insects." },
  Vertivore: { label: "Land vertebrates", about: "Mostly mammals, birds, reptiles and other land vertebrates." },
  Scavenger: { label: "Carrion", about: "Mostly dead animals and refuse." },
  Granivore: { label: "Seeds", about: "Mostly seeds and nuts." },
  Frugivore: { label: "Fruit", about: "Mostly fruit." },
  Nectarivore: { label: "Nectar", about: "Mostly nectar." },
  "Herbivore terrestrial": { label: "Land plants", about: "Mostly leaves, buds, shoots and flowers of land plants." },
  "Herbivore aquatic": { label: "Water plants", about: "Mostly water plants and algae." },
  Omnivore: { label: "Mixed", about: "A mix, with no one kind of food making up most of the diet." },
};

/** AVONET's primary lifestyles, as a phrase that completes "It ...". In our own words. */
export const LIFESTYLES: Record<string, string> = {
  Aerial: "spends much of its time in the air and feeds on the wing",
  Terrestrial: "spends most of its time on the ground",
  Insessorial: "spends most of its time perched, in trees, bushes or on posts and wires",
  Aquatic: "spends much of its time on the water and feeds while swimming or diving",
  Generalist: "divides its time between the ground, perches, water and the air",
};

/** AVONET's migration classes, as a phrase that completes "It ...". They describe the species across its whole range. */
export const MIGRATION: Record<number, string> = {
  1: "stays put all year",
  2: "partly migrates: some birds move, or move only a short way",
  3: "migrates long distances",
};

const TIERS: readonly string[] = ["backyard", "regional", "expert"];

/** Turn one dataset record into a game bird. Throws on a record the game cannot grade, instead of guessing. */
export function toBird(r: BirdRecord): Bird {
  if (!r.habitat || !(r.habitat in HABITATS)) throw new Error(`${r.common}: habitat ${JSON.stringify(r.habitat)} has no label`);
  if (!r.trophicNiche || !(r.trophicNiche in DIETS)) throw new Error(`${r.common}: diet ${JSON.stringify(r.trophicNiche)} has no label`);
  if (!TIERS.includes(r.tier)) throw new Error(`${r.common}: unknown tier ${JSON.stringify(r.tier)}`);
  return {
    id: r.id,
    common: r.common,
    scientific: r.scientific,
    order: r.order,
    family: r.family,
    massG: r.massG,
    beakMm: r.beakMm,
    habitat: r.habitat,
    diet: r.trophicNiche,
    tier: r.tier as Tier,
    wingMm: r.wingMm,
    tailMm: r.tailMm,
    tarsusMm: r.tarsusMm,
    lifestyle: r.lifestyle ?? undefined,
    migration: r.migration ?? undefined,
    routeShare: r.routeShare,
  };
}

/** Every bird in the game, in checklist order. */
export const birds: Bird[] = (records as BirdRecord[]).map(toBird);

/** Birds in the given tiers, in checklist order. */
export function inTiers(list: Bird[], tiers: readonly Tier[]): Bird[] {
  return list.filter((b) => b.tier !== undefined && tiers.includes(b.tier));
}

/** "11 g", "340 g", "1.2 kg", "11 kg". */
export function formatMass(grams: number): string {
  if (grams < 1000) return `${grams < 10 ? Math.round(grams * 10) / 10 : Math.round(grams)} g`;
  const kg = grams / 1000;
  return `${kg < 10 ? Math.round(kg * 10) / 10 : Math.round(kg)} kg`;
}

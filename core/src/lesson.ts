/**
 * The lesson shown after a game: the answer's nearest relatives and what the data says separates each from it.
 * Everything here is worked out from the dataset. It has no plumage or voice data, so it never claims two birds
 * look alike; it says which birds are close in family, size and bill, and it says so when the numbers cannot
 * separate a pair.
 */
import type { Bird } from "./index";
import { BILL_CLOSE, BILL_EXACT, SIZE_CLOSE, SIZE_EXACT, compare, tiles } from "./index";
import approved from "../../data/confusion-pairs.json";
import { DIETS, HABITATS, LIFESTYLES, MIGRATION, formatMass } from "./dataset";

const genus = (b: Bird) => b.scientific.split(" ")[0];
const ratio = (a: number, b: number) => Math.max(a, b) / Math.min(a, b);
const scaled = (a: number, b: number, unit: number) => Math.log(ratio(a, b)) / Math.log(unit);

/** A relative further than this is not offered as similar, unless it is the only one there is. */
export const SIMILAR_WITHIN = 1.5;
export const MAX_SIMILAR = 3;

/**
 * How far apart two birds of one family are, for the lesson. Mass and bill count in units of the game's "close"
 * thresholds, so 1 means "a yellow tile's worth". A different genus, habitat or diet adds a little, and so does
 * being an expert-tier bird, and more again a bird
 * recorded on no survey route, because a comparison teaches more when it is with a bird the player may meet.
 */
export function distance(a: Bird, b: Bird): number {
  return (
    scaled(a.massG, b.massG, SIZE_CLOSE) +
    scaled(a.beakMm, b.beakMm, BILL_CLOSE) +
    (genus(a) === genus(b) ? 0 : 0.5) +
    (a.habitat === b.habitat ? 0 : 0.25) +
    (a.diet === b.diet ? 0 : 0.25) +
    (b.tier === "expert" ? 0.4 : 0) +
    (b.routeShare === 0 ? 1 : 0)
  );
}

/** A pair birders mix up by eye, by common name. The approved list is `data/confusion-pairs.json`. */
export interface ConfusionPair {
  a: string;
  b: string;
}

export const CONFUSION_PAIRS: ConfusionPair[] = (approved as { pairs: ConfusionPair[] }).pairs;

/** The birds paired with this one in the list, in list order. They may be of another family. */
export function partners(bird: Bird, all: Bird[], pairs: ConfusionPair[] = CONFUSION_PAIRS): Bird[] {
  const names = pairs.flatMap((p) => (p.a === bird.common ? [p.b] : p.b === bird.common ? [p.a] : []));
  return names.flatMap((n) => all.find((b) => b.common === n) ?? []);
}

/**
 * Up to three birds to compare this one with. First its partners in the approved confusion pairs, then the
 * birds of its family nearest to it, nearest first. If no relative is near, the single nearest is given, so
 * that every bird with a relative on the list is compared with something. A bird with no partner that is the
 * only one of its family gets an empty list.
 */
export function similarBirds(bird: Bird, all: Bird[], pairs: ConfusionPair[] = CONFUSION_PAIRS): Bird[] {
  const known = partners(bird, all, pairs);
  const ranked = all
    .filter((b) => b.id !== bird.id && b.family === bird.family && !known.includes(b))
    .map((b) => ({ b, d: distance(bird, b) }))
    .sort((x, y) => x.d - y.d);
  const near = ranked.filter((x) => x.d <= SIMILAR_WITHIN);
  return [...known, ...(near.length || known.length ? near : ranked.slice(0, 1)).map((x) => x.b)].slice(0, MAX_SIMILAR);
}

export type Trait = "size" | "bill" | "wing" | "tail" | "legs" | "habitat" | "diet" | "lifestyle" | "migration" | "abundance";

export interface Difference {
  trait: Trait;
  /** A sentence about the first bird against the second: "Heavier: 66 g against 27 g." */
  text: string;
  /**
   * For measured traits, a question whose answer is one of the two birds, and which of them it is.
   * Used by the drills.
   */
  question?: string;
  /** Id of the bird that answers `question`. */
  answerId?: string;
}

const mm = (v: number) => `${Math.round(v)} mm`;
const pct = (share: number) => (share > 0 && share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`);

/** A measured difference is worth saying when the larger is at least this many times the smaller. */
const WORTH_SAYING = { size: SIZE_EXACT, bill: BILL_EXACT, wing: 1.1, tail: 1.15, legs: 1.15 } as const;
/** One bird is "much more widespread" when it is on at least this many times as many survey routes. */
const ABUNDANCE_RATIO = 3;

/**
 * What separates `a` from `b`, strongest measured differences first, then habits. Worded about `a`.
 * An empty list means the data cannot tell them apart.
 */
export function differences(a: Bird, b: Bird): Difference[] {
  const out: Difference[] = [];
  const measured: { trait: keyof typeof WORTH_SAYING; x?: number; y?: number; more: string; less: string; fmt: (v: number) => string; ask: string }[] = [
    { trait: "size", x: a.massG, y: b.massG, more: "Heavier", less: "Lighter", fmt: formatMass, ask: "Which is the heavier bird?" },
    { trait: "bill", x: a.beakMm, y: b.beakMm, more: "Longer bill", less: "Shorter bill", fmt: mm, ask: "Which has the longer bill?" },
    { trait: "wing", x: a.wingMm, y: b.wingMm, more: "Longer wings", less: "Shorter wings", fmt: mm, ask: "Which has the longer wings?" },
    { trait: "tail", x: a.tailMm, y: b.tailMm, more: "Longer tail", less: "Shorter tail", fmt: mm, ask: "Which has the longer tail?" },
    { trait: "legs", x: a.tarsusMm, y: b.tarsusMm, more: "Longer legs", less: "Shorter legs", fmt: mm, ask: "Which has the longer legs?" },
  ];
  const sized = measured
    .flatMap((m) => (m.x && m.y && ratio(m.x, m.y) >= WORTH_SAYING[m.trait] ? [{ ...m, x: m.x, y: m.y, by: Math.log(ratio(m.x, m.y)) / Math.log(WORTH_SAYING[m.trait]) }] : []))
    .sort((p, q) => q.by - p.by);
  for (const m of sized) {
    out.push({ trait: m.trait, text: `${m.x > m.y ? m.more : m.less}: ${m.fmt(m.x)} against ${m.fmt(m.y)}.`, question: m.ask, answerId: m.x > m.y ? a.id : b.id });
  }
  if (a.habitat !== b.habitat) out.push({ trait: "habitat", text: `Habitat: ${HABITATS[a.habitat].label.toLowerCase()}, against ${HABITATS[b.habitat].label.toLowerCase()}.` });
  if (a.diet !== b.diet) out.push({ trait: "diet", text: `Food: ${DIETS[a.diet].label.toLowerCase()}, against ${DIETS[b.diet].label.toLowerCase()}.` });
  if (a.lifestyle && b.lifestyle && a.lifestyle !== b.lifestyle && LIFESTYLES[a.lifestyle] && LIFESTYLES[b.lifestyle]) {
    out.push({ trait: "lifestyle", text: `It ${LIFESTYLES[a.lifestyle]}; the ${b.common} ${LIFESTYLES[b.lifestyle]}.` });
  }
  if (a.migration && b.migration && a.migration !== b.migration && MIGRATION[a.migration] && MIGRATION[b.migration]) {
    out.push({ trait: "migration", text: `It ${MIGRATION[a.migration]}; the ${b.common} ${MIGRATION[b.migration]}.` });
  }
  if (a.routeShare !== undefined && b.routeShare !== undefined) {
    const [hi, lo] = [Math.max(a.routeShare, b.routeShare), Math.min(a.routeShare, b.routeShare)];
    if (hi >= 0.01 && hi >= ABUNDANCE_RATIO * lo) {
      const share = (s: number) => (s === 0 ? "none" : pct(s));
      out.push({
        trait: "abundance",
        text: `${a.routeShare > b.routeShare ? "Much more widespread" : "Much less widespread"}: recorded on ${share(a.routeShare)} of breeding-season survey routes, against ${share(b.routeShare)}.`,
        question: "Which is recorded on more breeding-season survey routes?",
        answerId: a.routeShare > b.routeShare ? a.id : b.id,
      });
    }
  }
  return out;
}

export interface Comparison {
  bird: Bird;
  /** True when a guess of this bird would have shown every tile green without being the answer. */
  sameTiles: boolean;
  differences: Difference[];
}

export interface Lesson {
  bird: Bird;
  /** How many birds of its family are in the game, itself included. */
  familySize: number;
  similar: Comparison[];
}

/** Would a guess of `guess` show every tile green when the answer is `answer`? */
export function sameTiles(guess: Bird, answer: Bird): boolean {
  return guess.id !== answer.id && tiles(compare(guess, answer)).every((t) => t.match === "exact");
}

export function lesson(bird: Bird, all: Bird[]): Lesson {
  return {
    bird,
    familySize: all.filter((b) => b.family === bird.family).length,
    similar: similarBirds(bird, all).map((b) => ({ bird: b, sameTiles: sameTiles(b, bird), differences: differences(bird, b) })),
  };
}

/** Said when the data has nothing that separates a pair. */
export const NO_DIFFERENCE = "Birdle's measurements do not separate these two. In the field it takes plumage, voice or range, which Birdle has no data for yet.";

/** A small, stable hash, so a question's options are in the same order every time it is shown on a given day. */
function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export const CHOICES = 4;

/**
 * The options for "which bird is this?": the bird and its nearest relatives, topped up from the rest of its
 * family, then its order, then any bird, nearest in mass first. Shuffled by `seed`, the same way each time.
 */
export function choices(bird: Bird, all: Bird[], seed: string): Bird[] {
  const picked = [bird, ...similarBirds(bird, all)];
  const byMass = (list: Bird[]) => [...list].sort((x, y) => ratio(x.massG, bird.massG) - ratio(y.massG, bird.massG));
  for (const group of [all.filter((b) => b.family === bird.family), all.filter((b) => b.order === bird.order), all]) {
    for (const b of byMass(group)) {
      if (picked.length >= CHOICES) break;
      if (!picked.includes(b)) picked.push(b);
    }
  }
  return picked
    .slice(0, CHOICES)
    .map((b) => ({ b, k: hash(`${seed}:${b.id}`) }))
    .sort((x, y) => x.k - y.k || x.b.id.localeCompare(y.b.id))
    .map((x) => x.b);
}

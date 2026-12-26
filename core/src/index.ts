/** Game rules for Birdle. Pure functions, no I/O, so the web app, the command-line game, the solver and the tests share one source of truth. */

export type Tier = "backyard" | "regional" | "expert";

export interface Bird {
  id: string;
  common: string;
  scientific: string;
  order: string;
  family: string;
  /** Body mass in grams. The size clue; no open source has body length. */
  massG: number;
  /** Bill (culmen) length in millimetres. */
  beakMm: number;
  habitat: string;
  diet: string;
  /** Main plumage colours. Absent until a colour source is cleared, see NEEDS-PAUL. */
  colors?: string[];
  tier?: Tier;
  /** Other measurements and habits, used by the lesson to tell similar birds apart. Not graded. */
  wingMm?: number;
  tailMm?: number;
  /** Tarsus: the lower leg. */
  tarsusMm?: number;
  /** AVONET's primary lifestyle, a key of LIFESTYLES. */
  lifestyle?: string;
  /** AVONET's migration class: 1 sedentary, 2 partly migratory, 3 migratory. */
  migration?: number;
  /** Share of Breeding Bird Survey routes that recorded the species since 2015, from 0 to 1. */
  routeShare?: number;
}

export type Match = "exact" | "close" | "miss";
export type Direction = "higher" | "lower" | "same";

export interface Feedback {
  /** exact = same genus, close = same family, miss otherwise. `sameOrder` refines a miss. */
  taxonomy: Match;
  sameOrder: boolean;
  /** Body mass. exact = the heavier of the two is at most 1.25 times the lighter, close = at most twice. */
  size: Match;
  /** Which way the answer lies from the guess: "higher" means the answer is heavier. */
  sizeDirection: Direction;
  /** Bill length. exact = the longer is at most 1.1 times the shorter, close = at most 1.5 times. */
  bill: Match;
  /** "higher" means the answer's bill is longer. */
  billDirection: Direction;
  habitat: Match;
  diet: Match;
  /** exact = identical colour sets, close = at least one shared colour. null when either bird has no colour data. */
  colors: Match | null;
  solved: boolean;
}

export const MAX_GUESSES = 6;

/** Thresholds are ratios, not differences: mass runs from 3 g to 11 kg, so "within 5 g" means nothing at one end. */
export const SIZE_EXACT = 1.25;
export const SIZE_CLOSE = 2;
export const BILL_EXACT = 1.1;
export const BILL_CLOSE = 1.5;

const genus = (b: Bird) => b.scientific.split(" ")[0];

function ratioMatch(guess: number, answer: number, exact: number, close: number): Match {
  const ratio = Math.max(guess, answer) / Math.min(guess, answer);
  return ratio <= exact ? "exact" : ratio <= close ? "close" : "miss";
}

const direction = (guess: number, answer: number): Direction => (guess === answer ? "same" : guess < answer ? "higher" : "lower");

function colorMatch(guess: Bird, answer: Bird): Match | null {
  if (!guess.colors?.length || !answer.colors?.length) return null;
  const shared = guess.colors.filter((c) => answer.colors!.includes(c)).length;
  return shared === guess.colors.length && shared === answer.colors.length ? "exact" : shared > 0 ? "close" : "miss";
}

export function compare(guess: Bird, answer: Bird): Feedback {
  return {
    taxonomy: genus(guess) === genus(answer) ? "exact" : guess.family === answer.family ? "close" : "miss",
    sameOrder: guess.order === answer.order,
    size: ratioMatch(guess.massG, answer.massG, SIZE_EXACT, SIZE_CLOSE),
    sizeDirection: direction(guess.massG, answer.massG),
    bill: ratioMatch(guess.beakMm, answer.beakMm, BILL_EXACT, BILL_CLOSE),
    billDirection: direction(guess.beakMm, answer.beakMm),
    habitat: guess.habitat === answer.habitat ? "exact" : "miss",
    diet: guess.diet === answer.diet ? "exact" : "miss",
    colors: colorMatch(guess, answer),
    solved: guess.id === answer.id,
  };
}

/** The clue tiles of one guess, in display order. The colour tile appears only when there is colour data. */
export function tiles(f: Feedback): { clue: "taxonomy" | "size" | "bill" | "habitat" | "diet" | "colors"; match: Match; direction?: Direction }[] {
  return [
    { clue: "taxonomy", match: f.taxonomy },
    { clue: "size", match: f.size, direction: f.sizeDirection },
    { clue: "bill", match: f.bill, direction: f.billDirection },
    { clue: "habitat", match: f.habitat },
    { clue: "diet", match: f.diet },
    ...(f.colors ? [{ clue: "colors" as const, match: f.colors }] : []),
  ];
}

/** A compact, comparable key for a feedback pattern. Two answers a guess cannot tell apart share a key. */
export function patternKey(f: Feedback): string {
  const m = { exact: "G", close: "Y", miss: "." } as const;
  const d = { higher: "^", lower: "v", same: "=" } as const;
  return [
    f.solved ? "!" : "",
    m[f.taxonomy],
    f.sameOrder ? "o" : "-",
    m[f.size],
    d[f.sizeDirection],
    m[f.bill],
    d[f.billDirection],
    m[f.habitat],
    m[f.diet],
    f.colors ? m[f.colors] : "?",
  ].join("");
}

/** Birds still consistent with everything learned so far. */
export function remaining(candidates: Bird[], history: { guess: Bird; feedback: Feedback }[]): Bird[] {
  return candidates.filter((c) => history.every((h) => patternKey(compare(h.guess, c)) === patternKey(h.feedback)));
}

/**
 * Shannon entropy, in bits, of a split into groups of the given sizes.
 * Written as log2(N) - sum(n log2 n) / N and summed in the order given, so that two callers who list the
 * groups in the same order get the same floating-point number and break ties the same way.
 */
export function splitBits(groupSizes: Iterable<number>, total: number): number {
  let sum = 0;
  for (const n of groupSizes) sum += n * Math.log2(n);
  return Math.log2(total) - sum / total;
}

/** Expected information, in bits, from making `guess` when the answer is equally likely to be any candidate. */
export function expectedBits(guess: Bird, candidates: Bird[]): number {
  const counts = new Map<string, number>();
  for (const c of candidates) {
    const k = patternKey(compare(guess, c));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return splitBits(counts.values(), candidates.length);
}

/** A guess that could itself be the answer wins a tie in bits. */
const CANDIDATE_BONUS = 1e-9;

/** The guess that narrows the field most. Ties go to a guess that could itself be the answer, then to list order. */
export function bestGuess(allBirds: Bird[], candidates: Bird[]): Bird {
  if (candidates.length === 1) return candidates[0];
  let best = allBirds[0];
  let bestScore = -1;
  for (const b of allBirds) {
    const score = expectedBits(b, candidates) + (candidates.includes(b) ? CANDIDATE_BONUS : 0);
    if (score > bestScore) {
      best = b;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Number of guesses the greedy information-maximising solver needs for this answer. This is the puzzle's par.
 * Simple and slow: fine for a few dozen birds. For the full list use `Solver`, which gives the same numbers.
 */
export function par(allBirds: Bird[], answer: Bird, limit = 20): number {
  let candidates = allBirds;
  const history: { guess: Bird; feedback: Feedback }[] = [];
  for (let n = 1; n <= limit; n++) {
    const guess = bestGuess(allBirds, candidates);
    const feedback = compare(guess, answer);
    if (feedback.solved) return n;
    history.push({ guess, feedback });
    candidates = remaining(allBirds, history);
  }
  return Infinity;
}

/**
 * The same greedy solver, fast enough for the whole list. It grades every pair of birds once, then works on
 * the table. `pars()` walks the solver's decision tree once instead of replaying a game per bird.
 */
export class Solver {
  private readonly n: number;
  /** pattern[g * n + a] is a small integer naming the feedback for guess g when the answer is a. */
  private readonly pattern: Int32Array;
  private readonly patternCount: number;
  private readonly index = new Map<string, number>();

  constructor(readonly birds: Bird[]) {
    const n = (this.n = birds.length);
    this.pattern = new Int32Array(n * n);
    const ids = new Map<string, number>();
    for (let g = 0; g < n; g++) {
      for (let a = 0; a < n; a++) {
        const key = patternKey(compare(birds[g], birds[a]));
        let id = ids.get(key);
        if (id === undefined) ids.set(key, (id = ids.size));
        this.pattern[g * n + a] = id;
      }
    }
    this.patternCount = ids.size;
    birds.forEach((b, i) => this.index.set(b.id, i));
  }

  private indexOf(b: Bird): number {
    const i = this.index.get(b.id);
    if (i === undefined) throw new Error(`${b.common} is not in this solver's list`);
    return i;
  }

  /** Index of the best guess for these candidate indices, and its bits. Same rule and tie-breaks as `bestGuess`. */
  private best(candidates: number[]): { guess: number; bits: number } {
    if (candidates.length === 1) return { guess: candidates[0], bits: 0 };
    const { n, pattern } = this;
    const isCandidate = new Uint8Array(n);
    for (const c of candidates) isCandidate[c] = 1;
    const counts = new Int32Array(this.patternCount);
    const seen: number[] = [];
    let guess = 0;
    let bestScore = -1;
    let bestBits = 0;
    for (let g = 0; g < n; g++) {
      seen.length = 0;
      for (const c of candidates) {
        const p = pattern[g * n + c];
        if (counts[p]++ === 0) seen.push(p);
      }
      let sum = 0;
      for (const p of seen) {
        sum += counts[p] * Math.log2(counts[p]);
        counts[p] = 0;
      }
      const bits = Math.log2(candidates.length) - sum / candidates.length;
      const score = bits + (isCandidate[g] ? CANDIDATE_BONUS : 0);
      if (score > bestScore) {
        guess = g;
        bestScore = score;
        bestBits = bits;
      }
    }
    return { guess, bits: bestBits };
  }

  /** The best next guess when these birds are still possible, with the bits it is expected to give. */
  bestGuess(candidates: Bird[]): { bird: Bird; bits: number } {
    const { guess, bits } = this.best(candidates.map((c) => this.indexOf(c)));
    return { bird: this.birds[guess], bits };
  }

  /** Expected bits from `guess` when these birds are still possible. */
  expectedBits(guess: Bird, candidates: Bird[]): number {
    const g = this.indexOf(guess);
    const counts = new Map<number, number>();
    for (const c of candidates) {
      const p = this.pattern[g * this.n + this.indexOf(c)];
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    return splitBits(counts.values(), candidates.length);
  }

  /**
   * Par for every bird in `pool` (default: the whole list), keyed by id. The answer is one of the pool;
   * the solver may still guess any bird on the list.
   */
  pars(pool: Bird[] = this.birds): Map<string, number> {
    const { n, pattern, birds } = this;
    const out = new Map<string, number>();
    const walk = (candidates: number[], depth: number) => {
      const { guess } = this.best(candidates);
      const groups = new Map<number, number[]>();
      for (const c of candidates) {
        if (c === guess) {
          out.set(birds[c].id, depth);
          continue;
        }
        const p = pattern[guess * n + c];
        const group = groups.get(p);
        if (group) group.push(c);
        else groups.set(p, [c]);
      }
      for (const group of groups.values()) walk(group, depth + 1);
    };
    walk(
      pool.map((b) => this.indexOf(b)),
      1,
    );
    return out;
  }
}

/** The daily bird: the same for everyone on a given UTC date, and stable when birds are appended to the list. */
export function dailyBird(birds: Bird[], isoDate: string): Bird {
  let h = 2166136261;
  for (const ch of isoDate) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return birds[(h >>> 0) % birds.length];
}

/** Spoiler-free result grid for sharing. */
export function shareGrid(feedbacks: Feedback[]): string {
  const sq = { exact: "🟩", close: "🟨", miss: "⬛" } as const;
  return feedbacks.map((f) => tiles(f).map((t) => sq[t.match]).join("")).join("\n");
}

/** The text a player shares: the day, the score and the grid. It never names a bird. */
export function shareText(isoDate: string, feedbacks: Feedback[]): string {
  const score = feedbacks.some((f) => f.solved) ? feedbacks.length : "X";
  return `Birdle ${isoDate} ${score}/${MAX_GUESSES}\n${shareGrid(feedbacks)}`;
}

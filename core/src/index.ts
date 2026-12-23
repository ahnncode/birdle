/** Game rules for Birdle. Pure functions, no I/O, so the web app, the solver and the tests share one source of truth. */

export interface Bird {
  id: string;
  common: string;
  scientific: string;
  order: string;
  family: string;
  lengthCm: number;
  colors: string[];
  habitat: string;
  diet: string;
}

export type Match = "exact" | "close" | "miss";
export type Direction = "higher" | "lower" | "same";

export interface Feedback {
  /** exact = same genus, close = same family, miss otherwise. `sameOrder` refines a miss. */
  taxonomy: Match;
  sameOrder: boolean;
  /** exact = within 10% of the answer's length, close = within 25%. */
  size: Match;
  /** Which way the answer lies from the guess. */
  sizeDirection: Direction;
  /** exact = identical colour sets, close = at least one shared colour. */
  colors: Match;
  habitat: Match;
  diet: Match;
  solved: boolean;
}

export const MAX_GUESSES = 6;

const genus = (b: Bird) => b.scientific.split(" ")[0];

export function compare(guess: Bird, answer: Bird): Feedback {
  const ratio = guess.lengthCm / answer.lengthCm;
  const off = Math.abs(ratio - 1);
  const shared = guess.colors.filter((c) => answer.colors.includes(c)).length;
  const sameSet = shared === guess.colors.length && shared === answer.colors.length;
  return {
    taxonomy: genus(guess) === genus(answer) ? "exact" : guess.family === answer.family ? "close" : "miss",
    sameOrder: guess.order === answer.order,
    size: off <= 0.1 ? "exact" : off <= 0.25 ? "close" : "miss",
    sizeDirection: guess.lengthCm === answer.lengthCm ? "same" : guess.lengthCm < answer.lengthCm ? "higher" : "lower",
    colors: sameSet ? "exact" : shared > 0 ? "close" : "miss",
    habitat: guess.habitat === answer.habitat ? "exact" : "miss",
    diet: guess.diet === answer.diet ? "exact" : "miss",
    solved: guess.id === answer.id,
  };
}

/** A compact, comparable key for a feedback pattern. Two answers a guess cannot tell apart share a key. */
export function patternKey(f: Feedback): string {
  const m = { exact: "G", close: "Y", miss: "." } as const;
  const d = { higher: "^", lower: "v", same: "=" } as const;
  return [f.solved ? "!" : "", m[f.taxonomy], f.sameOrder ? "o" : "-", m[f.size], d[f.sizeDirection], m[f.colors], m[f.habitat], m[f.diet]].join("");
}

/** Birds still consistent with everything learned so far. */
export function remaining(candidates: Bird[], history: { guess: Bird; feedback: Feedback }[]): Bird[] {
  return candidates.filter((c) => history.every((h) => patternKey(compare(h.guess, c)) === patternKey(h.feedback)));
}

/** Expected information, in bits, from making `guess` when the answer is equally likely to be any candidate. */
export function expectedBits(guess: Bird, candidates: Bird[]): number {
  const counts = new Map<string, number>();
  for (const c of candidates) {
    const k = patternKey(compare(guess, c));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let bits = 0;
  for (const n of counts.values()) {
    const p = n / candidates.length;
    bits -= p * Math.log2(p);
  }
  return bits;
}

/** The guess that narrows the field most. Ties go to a guess that could itself be the answer, then to list order. */
export function bestGuess(allBirds: Bird[], candidates: Bird[]): Bird {
  if (candidates.length === 1) return candidates[0];
  let best = allBirds[0];
  let bestScore = -1;
  for (const b of allBirds) {
    const score = expectedBits(b, candidates) + (candidates.includes(b) ? 1e-9 : 0);
    if (score > bestScore) {
      best = b;
      bestScore = score;
    }
  }
  return best;
}

/** Number of guesses the greedy information-maximising solver needs for this answer. This is the puzzle's par. */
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

/** The daily bird: the same for everyone on a given UTC date, and stable when birds are appended to the list. */
export function dailyBird(birds: Bird[], isoDate: string): Bird {
  let h = 2166136261;
  for (const ch of isoDate) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return birds[(h >>> 0) % birds.length];
}

/** Spoiler-free result grid for sharing. */
export function shareGrid(feedbacks: Feedback[]): string {
  const sq = { exact: "🟩", close: "🟨", miss: "⬛" } as const;
  return feedbacks.map((f) => [f.taxonomy, f.size, f.colors, f.habitat, f.diet].map((m) => sq[m]).join("")).join("\n");
}

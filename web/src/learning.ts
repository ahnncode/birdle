/**
 * What a player is learning, kept on their own device: a review card for each bird they missed, and the pairs
 * of birds they have mixed up. Plain data and pure functions; nothing here touches the browser.
 *
 * Cards move through boxes (the Leitner system). A right answer moves a card up a box and the wait before it
 * is asked again grows; a wrong answer sends it back to the start. A card that passes the last box is learned.
 */
import type { Store } from "./progress";

export interface Card {
  /** 0 to LEARNED. A card in box LEARNED is not asked again. */
  box: number;
  /** ISO date from which the card is due. */
  due: string;
  right: number;
  wrong: number;
}

export interface Pair {
  /** Times one of the two was picked when the other was the answer. */
  mixups: number;
  /** Drill questions answered right in a row since the last mistake. */
  streak: number;
  /** ISO date of the last mix-up. */
  last: string;
}

export interface Learning {
  /** Review cards by bird id. */
  cards: Record<string, Card>;
  /** Mixed-up pairs by `pairKey`. */
  pairs: Record<string, Pair>;
}

export const LEARNING_KEY = "birdle:learning:v1";

/** Days to wait after a right answer, by the box the card moves into. */
export const INTERVALS = [1, 3, 7, 14, 30];
export const LEARNED = INTERVALS.length;
/** A pair is settled after this many drill answers right in a row. */
export const DRILLED = 3;

export const empty = (): Learning => ({ cards: {}, pairs: {} });

export const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Put a missed bird at the start of the queue, due the day after it was missed. A bird already there starts again. */
export function miss(l: Learning, birdId: string, day: string): Learning {
  const old = l.cards[birdId];
  return { ...l, cards: { ...l.cards, [birdId]: { box: 0, due: addDays(day, INTERVALS[0]), right: old?.right ?? 0, wrong: (old?.wrong ?? 0) + 1 } } };
}

/**
 * A bird named only on the last guess was probably reached by elimination. It joins the queue one box along,
 * since it was named. A bird already being reviewed is left as it is.
 */
export function closeCall(l: Learning, birdId: string, day: string): Learning {
  const old = l.cards[birdId];
  if (old && old.box < LEARNED) return l;
  return { ...l, cards: { ...l.cards, [birdId]: { box: 1, due: addDays(day, INTERVALS[1]), right: old?.right ?? 0, wrong: old?.wrong ?? 0 } } };
}

/** Record the answer to a review question. Does nothing for a bird with no card. */
export function review(l: Learning, birdId: string, correct: boolean, today: string): Learning {
  const card = l.cards[birdId];
  if (!card) return l;
  if (!correct) return { ...l, cards: { ...l.cards, [birdId]: { ...card, box: 0, due: addDays(today, INTERVALS[0]), wrong: card.wrong + 1 } } };
  const box = Math.min(card.box + 1, LEARNED);
  // A learned card keeps the date it was learned on; it is never due again.
  return { ...l, cards: { ...l.cards, [birdId]: { ...card, box, due: box < LEARNED ? addDays(today, INTERVALS[box]) : today, right: card.right + 1 } } };
}

/** Bird ids to review today: longest overdue first, then by id so the order is stable. */
export function due(l: Learning, today: string): string[] {
  return Object.entries(l.cards)
    .filter(([, c]) => c.box < LEARNED && c.due <= today)
    .sort(([a, x], [b, y]) => x.due.localeCompare(y.due) || a.localeCompare(b))
    .map(([id]) => id);
}

/** The next date on which something is due, if anything is still being learned. */
export function nextDue(l: Learning): string | undefined {
  return Object.values(l.cards)
    .filter((c) => c.box < LEARNED)
    .map((c) => c.due)
    .sort()[0];
}

export const learned = (l: Learning): string[] => Object.keys(l.cards).filter((id) => l.cards[id].box >= LEARNED);

/** One key for a pair, whichever way round it is given. Bird ids never contain "|". */
export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const pairIds = (key: string) => key.split("|") as [string, string];

/** Record that one bird was taken for the other. */
export function mixUp(l: Learning, a: string, b: string, day: string): Learning {
  if (a === b) return l;
  const key = pairKey(a, b);
  return { ...l, pairs: { ...l.pairs, [key]: { mixups: (l.pairs[key]?.mixups ?? 0) + 1, streak: 0, last: day } } };
}

/** Record the answer to a drill question about a pair. Does nothing for a pair that was never mixed up. */
export function drill(l: Learning, a: string, b: string, correct: boolean): Learning {
  const key = pairKey(a, b);
  const pair = l.pairs[key];
  if (!pair) return l;
  return { ...l, pairs: { ...l.pairs, [key]: { ...pair, streak: correct ? pair.streak + 1 : 0 } } };
}

/** Pairs still to drill, most mixed up first. */
export function openPairs(l: Learning): string[] {
  return Object.entries(l.pairs)
    .filter(([, p]) => p.streak < DRILLED)
    .sort(([a, x], [b, y]) => y.mixups - x.mixups || y.last.localeCompare(x.last) || a.localeCompare(b))
    .map(([key]) => key);
}

const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
const isCard = (c: unknown): c is Card => {
  const card = c as Card;
  return typeof c === "object" && c !== null && isCount(card.box) && card.box <= LEARNED && isDate(card.due) && isCount(card.right) && isCount(card.wrong);
};
const isPair = (p: unknown): p is Pair => {
  const pair = p as Pair;
  return typeof p === "object" && p !== null && isCount(pair.mixups) && isCount(pair.streak) && isDate(pair.last);
};
const entries = (v: unknown) => (typeof v === "object" && v !== null ? Object.entries(v) : []);

/** Read what was saved. Anything missing, unreadable or malformed is dropped, never thrown. */
export function loadLearning(store: Store | undefined): Learning {
  try {
    const parsed = JSON.parse(store?.getItem(LEARNING_KEY) ?? "{}") as Partial<Learning> | null;
    return {
      cards: Object.fromEntries(entries(parsed?.cards).filter(([, c]) => isCard(c))),
      pairs: Object.fromEntries(entries(parsed?.pairs).filter(([key, p]) => key.split("|").length === 2 && isPair(p))),
    };
  } catch {
    return empty();
  }
}

/** Save. A full or blocked store loses the save, not the session. */
export function saveLearning(store: Store | undefined, l: Learning): void {
  try {
    store?.setItem(LEARNING_KEY, JSON.stringify(l));
  } catch {
    // Nothing to do: learning goes on in memory.
  }
}

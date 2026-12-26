/** What a player has done, kept on their own device: each day's guesses and how it ended. Streaks and stats are worked out from it. */
import { MAX_GUESSES } from "../../core/src/index";

export interface Day {
  /** Bird ids, in the order guessed. */
  guesses: string[];
  /** Set once the day's game is over. */
  result?: "won" | "lost";
  /** The day's bird, saved when the game is over so that the record does not depend on how the daily bird is drawn. */
  answer?: string;
}

/** Days by ISO date. */
export type Progress = Record<string, Day>;

export interface Stats {
  played: number;
  won: number;
  /** Whole per cent of finished games that were won. */
  winRate: number;
  /** Days won in a row, up to today, or up to yesterday if today is not finished. */
  streak: number;
  bestStreak: number;
  /** Wins by number of guesses: index 0 is a win in one. */
  distribution: number[];
}

/** The slice of the Web Storage API we use, so tests and private-mode browsers can stand in for it. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const KEY = "birdle:progress:v1";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isDay = (d: unknown): d is Day => {
  const day = d as Day;
  return (
    typeof d === "object" && d !== null && Array.isArray(day.guesses) && day.guesses.every((g) => typeof g === "string") && (day.result === undefined || day.result === "won" || day.result === "lost") &&
    (day.answer === undefined || typeof day.answer === "string")
  );
};

/** Read saved progress. Anything missing, unreadable or malformed is dropped, never thrown. */
export function load(store: Store | undefined): Progress {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([date, day]) => isDate(date) && isDay(day)));
  } catch {
    return {};
  }
}

/** Save progress. A full or blocked store loses the save, not the game. */
export function save(store: Store | undefined, progress: Progress): void {
  try {
    store?.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Nothing to do: the game goes on in memory.
  }
}

/** The browser's store, or none where it is blocked. */
export function browserStore(): Store | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const dayBefore = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export function stats(progress: Progress, today: string): Stats {
  const finished = Object.entries(progress).filter(([, d]) => d.result);
  const wins = finished.filter(([, d]) => d.result === "won");
  const distribution = Array.from({ length: MAX_GUESSES }, () => 0);
  for (const [, d] of wins) if (d.guesses.length >= 1 && d.guesses.length <= MAX_GUESSES) distribution[d.guesses.length - 1]++;

  const wonOn = (date: string) => progress[date]?.result === "won";
  const run = (from: string) => {
    let n = 0;
    for (let d = from; wonOn(d); d = dayBefore(d)) n++;
    return n;
  };
  // An unfinished today does not break a streak; a lost today does.
  const streak = progress[today]?.result ? run(today) : run(dayBefore(today));
  const bestStreak = Math.max(0, ...wins.map(([date]) => run(date)));
  return { played: finished.length, won: wins.length, winRate: finished.length ? Math.round((100 * wins.length) / finished.length) : 0, streak, bestStreak, distribution };
}

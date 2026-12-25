import { describe, expect, it } from "vitest";
import { KEY, Progress, Store, load, save, stats } from "../src/progress";

const memory = (initial: Record<string, string> = {}): Store & { data: Record<string, string> } => {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

const won = (n: number) => ({ guesses: Array.from({ length: n }, (_, i) => `bird-${i}`), result: "won" as const });
const lost = { guesses: ["a", "b", "c", "d", "e", "f"], result: "lost" as const };

describe("saved progress", () => {
  it("round-trips through the store", () => {
    const store = memory();
    const progress: Progress = { "2026-12-24": won(3), "2026-12-25": { guesses: ["mallard"] } };
    save(store, progress);
    expect(load(store)).toEqual(progress);
  });

  it("starts empty when nothing is saved or there is no store", () => {
    expect(load(memory())).toEqual({});
    expect(load(undefined)).toEqual({});
    expect(() => save(undefined, {})).not.toThrow();
  });

  it("drops unreadable and malformed entries without throwing", () => {
    expect(load(memory({ [KEY]: "{not json" }))).toEqual({});
    expect(load(memory({ [KEY]: "[1,2]" }))).toEqual({});
    expect(load(memory({ [KEY]: "null" }))).toEqual({});
    const mixed = { "2026-12-24": won(2), yesterday: won(1), "2026-12-23": { guesses: "mallard" }, "2026-12-22": { guesses: [], result: "drawn" } };
    expect(load(memory({ [KEY]: JSON.stringify(mixed) }))).toEqual({ "2026-12-24": won(2) });
  });

  it("survives a store that refuses to read or write", () => {
    const broken: Store = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(load(broken)).toEqual({});
    expect(() => save(broken, { "2026-12-25": won(1) })).not.toThrow();
  });
});

describe("stats", () => {
  it("is all zero for a new player", () => {
    expect(stats({}, "2026-12-25")).toEqual({ played: 0, won: 0, winRate: 0, streak: 0, bestStreak: 0, distribution: [0, 0, 0, 0, 0, 0] });
  });

  it("counts finished games only", () => {
    const s = stats({ "2026-12-23": won(3), "2026-12-24": lost, "2026-12-25": { guesses: ["a"] } }, "2026-12-25");
    expect([s.played, s.won, s.winRate]).toEqual([2, 1, 50]);
    expect(s.distribution).toEqual([0, 0, 1, 0, 0, 0]);
  });

  it("counts a streak of wins on consecutive days, across a month end", () => {
    const p: Progress = { "2026-11-29": won(2), "2026-11-30": won(4), "2026-12-01": won(3) };
    expect(stats(p, "2026-12-01").streak).toBe(3);
  });

  it("keeps the streak while today is unfinished, and ends it on a loss or a missed day", () => {
    const p: Progress = { "2026-12-23": won(2), "2026-12-24": won(4) };
    expect(stats(p, "2026-12-25").streak).toBe(2);
    expect(stats({ ...p, "2026-12-25": { guesses: ["a"] } }, "2026-12-25").streak).toBe(2);
    expect(stats({ ...p, "2026-12-25": lost }, "2026-12-25").streak).toBe(0);
    expect(stats(p, "2026-12-26").streak).toBe(0);
  });

  it("remembers the best streak after it ends", () => {
    const p: Progress = { "2026-12-01": won(1), "2026-12-02": won(2), "2026-12-03": won(6), "2026-12-04": lost, "2026-12-05": won(3) };
    const s = stats(p, "2026-12-05");
    expect([s.streak, s.bestStreak]).toEqual([1, 3]);
    expect(s.distribution).toEqual([1, 1, 1, 0, 0, 1]);
  });
});

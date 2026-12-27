import { describe, expect, it } from "vitest";
import { DRILLED, INTERVALS, LEARNED, LEARNING_KEY, addDays, closeCall, drill, due, empty, learned, loadLearning, miss, mixUp, nextDue, openPairs, pairIds, pairKey, review, saveLearning } from "../src/learning";

const DAY = "2026-12-26";

describe("review cards", () => {
  it("a missed bird is due the next day, not the same day", () => {
    const l = miss(empty(), "osprey", DAY);
    expect(l.cards.osprey).toEqual({ box: 0, due: "2026-12-27", right: 0, wrong: 1 });
    expect(due(l, DAY)).toEqual([]);
    expect(due(l, "2026-12-27")).toEqual(["osprey"]);
    expect(due(l, "2027-03-01")).toEqual(["osprey"]);
  });

  it("each right answer waits longer: 3, 7, 14, then 30 days, and then the bird is learned", () => {
    let l = miss(empty(), "osprey", DAY);
    let today = l.cards.osprey.due;
    const waits: number[] = [];
    while (l.cards.osprey.box < LEARNED) {
      expect(due(l, today)).toEqual(["osprey"]);
      expect(due(l, addDays(today, -1))).toEqual([]);
      l = review(l, "osprey", true, today);
      if (l.cards.osprey.box < LEARNED) {
        waits.push((Date.parse(l.cards.osprey.due) - Date.parse(today)) / 86_400_000);
        today = l.cards.osprey.due;
      }
    }
    expect(waits).toEqual(INTERVALS.slice(1));
    expect(l.cards.osprey.right).toBe(LEARNED);
    expect(learned(l)).toEqual(["osprey"]);
    expect(due(l, "2099-01-01")).toEqual([]);
    expect(nextDue(l)).toBeUndefined();
  });

  it("a wrong answer sends the card back to the start, due tomorrow", () => {
    let l = miss(empty(), "osprey", DAY);
    l = review(l, "osprey", true, "2026-12-27");
    l = review(l, "osprey", true, "2026-12-30");
    expect(l.cards.osprey.box).toBe(2);
    l = review(l, "osprey", false, "2027-01-06");
    expect(l.cards.osprey).toEqual({ box: 0, due: "2027-01-07", right: 2, wrong: 2 });
  });

  it("missing a learned bird again starts it over and keeps its history", () => {
    let l = miss(empty(), "osprey", DAY);
    for (let i = 0; i < LEARNED; i++) l = review(l, "osprey", true, "2027-06-01");
    l = miss(l, "osprey", "2027-07-01");
    expect(l.cards.osprey).toEqual({ box: 0, due: "2027-07-02", right: LEARNED, wrong: 2 });
  });

  it("a bird named on the last guess starts one box along, and a card already in review is left alone", () => {
    const l = closeCall(empty(), "osprey", DAY);
    expect(l.cards.osprey).toEqual({ box: 1, due: "2026-12-29", right: 0, wrong: 0 });
    expect(closeCall(l, "osprey", "2027-01-01")).toBe(l);
    const missed = miss(empty(), "osprey", DAY);
    expect(closeCall(missed, "osprey", DAY)).toBe(missed);
    let known = missed;
    for (let i = 0; i < LEARNED; i++) known = review(known, "osprey", true, "2027-06-01");
    expect(closeCall(known, "osprey", "2027-07-01").cards.osprey).toEqual({ box: 1, due: "2027-07-04", right: LEARNED, wrong: 1 });
  });

  it("lists due birds longest overdue first, and says when the next is due", () => {
    let l = miss(empty(), "mallard", "2026-12-25");
    l = miss(l, "osprey", "2026-12-20");
    l = miss(l, "killdeer", "2026-12-25");
    expect(due(l, DAY)).toEqual(["osprey", "killdeer", "mallard"]);
    expect(nextDue(l)).toBe("2026-12-21");
    expect(review(l, "blue-jay", true, DAY)).toBe(l);
  });

  it("does not change the state it is given", () => {
    const l = miss(empty(), "osprey", DAY);
    const copy = JSON.stringify(l);
    review(l, "osprey", true, DAY);
    mixUp(l, "a", "b", DAY);
    expect(JSON.stringify(l)).toBe(copy);
  });
});

describe("mixed-up pairs", () => {
  it("are one pair whichever way round", () => {
    expect(pairKey("mallard", "mottled-duck")).toBe(pairKey("mottled-duck", "mallard"));
    expect(pairIds(pairKey("mottled-duck", "mallard"))).toEqual(["mallard", "mottled-duck"]);
    let l = mixUp(empty(), "mallard", "mottled-duck", DAY);
    l = mixUp(l, "mottled-duck", "mallard", "2026-12-27");
    expect(l.pairs).toEqual({ "mallard|mottled-duck": { mixups: 2, streak: 0, last: "2026-12-27" } });
    expect(mixUp(l, "mallard", "mallard", DAY)).toBe(l);
  });

  it("are settled by three drill answers right in a row, and reopened by a new mix-up", () => {
    let l = mixUp(empty(), "a", "b", DAY);
    l = drill(l, "a", "b", true);
    l = drill(l, "b", "a", true);
    l = drill(l, "a", "b", false);
    expect(l.pairs["a|b"].streak).toBe(0);
    for (let i = 0; i < DRILLED; i++) {
      expect(openPairs(l)).toEqual(["a|b"]);
      l = drill(l, "a", "b", true);
    }
    expect(openPairs(l)).toEqual([]);
    expect(l.pairs["a|b"].mixups).toBe(1);
    l = mixUp(l, "a", "b", "2027-01-01");
    expect(openPairs(l)).toEqual(["a|b"]);
    expect(drill(l, "a", "z", true)).toBe(l);
  });

  it("list the most mixed-up pair first", () => {
    let l = mixUp(empty(), "a", "b", DAY);
    l = mixUp(l, "c", "d", DAY);
    l = mixUp(l, "c", "d", DAY);
    l = mixUp(l, "e", "f", "2026-12-28");
    expect(openPairs(l)).toEqual(["c|d", "e|f", "a|b"]);
  });
});

describe("saving", () => {
  const memory = (initial: Record<string, string> = {}) => {
    const data = { ...initial };
    return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
  };

  it("comes back as it was saved", () => {
    const store = memory();
    const l = mixUp(miss(empty(), "osprey", DAY), "a", "b", DAY);
    saveLearning(store, l);
    expect(loadLearning(store)).toEqual(l);
  });

  it("starts empty with no store, no save or a broken one", () => {
    expect(loadLearning(undefined)).toEqual(empty());
    expect(loadLearning(memory())).toEqual(empty());
    expect(loadLearning(memory({ [LEARNING_KEY]: "{not json" }))).toEqual(empty());
    expect(loadLearning(memory({ [LEARNING_KEY]: "null" }))).toEqual(empty());
    expect(loadLearning(memory({ [LEARNING_KEY]: '{"cards":[1,2],"pairs":"x"}' }))).toEqual(empty());
  });

  it("drops malformed cards and pairs and keeps the good ones", () => {
    const saved = {
      cards: { osprey: { box: 1, due: "2026-12-30", right: 1, wrong: 1 }, mallard: { box: 9, due: "2026-12-30", right: 0, wrong: 0 }, killdeer: { box: 0, due: "soon", right: 0, wrong: 0 }, robin: { box: -1, due: DAY, right: 0, wrong: 0 } },
      pairs: { "a|b": { mixups: 1, streak: 0, last: DAY }, ab: { mixups: 1, streak: 0, last: DAY }, "c|d": { mixups: "many", streak: 0, last: DAY } },
    };
    expect(loadLearning(memory({ [LEARNING_KEY]: JSON.stringify(saved) }))).toEqual({ cards: { osprey: saved.cards.osprey }, pairs: { "a|b": saved.pairs["a|b"] } });
  });

  it("carries on when the store refuses to save", () => {
    const full = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    expect(() => saveLearning(full, empty())).not.toThrow();
  });
});

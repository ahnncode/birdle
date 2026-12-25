import { describe, expect, it } from "vitest";
import { Bird, MAX_GUESSES, Solver, bestGuess, compare, dailyBird, expectedBits, par, patternKey, remaining, shareGrid, shareText, splitBits, tiles } from "../src/index";
import { birds, inTiers } from "../src/dataset";

const get = (common: string) => {
  const b = birds.find((x) => x.common === common);
  if (!b) throw new Error(`no bird called ${common}`);
  return b;
};

/** A made-up bird for threshold tests, so the numbers in the test are the numbers being graded. */
const bird = (over: Partial<Bird>): Bird => ({ id: "x", common: "X", scientific: "Genus species", order: "Passeriformes", family: "Xidae", massG: 100, beakMm: 20, habitat: "Forest", diet: "Invertivore", ...over });

describe("compare", () => {
  it("marks a correct guess solved with every tile exact", () => {
    const f = compare(get("Blue Jay"), get("Blue Jay"));
    expect(f).toMatchObject({ solved: true, taxonomy: "exact", size: "exact", bill: "exact", habitat: "exact", diet: "exact", sizeDirection: "same", billDirection: "same" });
    expect(tiles(f).every((t) => t.match === "exact")).toBe(true);
  });

  it("tells Downy from Hairy Woodpecker by size and bill", () => {
    const f = compare(get("Downy Woodpecker"), get("Hairy Woodpecker"));
    expect(f).toMatchObject({ solved: false, taxonomy: "exact", diet: "exact", size: "miss", sizeDirection: "higher", bill: "miss", billDirection: "higher" });
  });

  it("grades taxonomy by genus, family, then order", () => {
    expect(compare(get("American Crow"), get("Common Raven")).taxonomy).toBe("exact");
    expect(compare(get("Blue Jay"), get("Common Raven")).taxonomy).toBe("close");
    const f = compare(get("Northern Cardinal"), get("Common Raven"));
    expect([f.taxonomy, f.sameOrder]).toEqual(["miss", true]);
    expect(compare(get("Mallard"), get("Common Raven")).sameOrder).toBe(false);
  });

  it("grades size on the ratio of body masses", () => {
    const answer = bird({ massG: 100 });
    const grade = (massG: number) => compare(bird({ id: "g", massG }), answer);
    expect(grade(100)).toMatchObject({ size: "exact", sizeDirection: "same" });
    expect(grade(80)).toMatchObject({ size: "exact", sizeDirection: "higher" });
    expect(grade(125)).toMatchObject({ size: "exact", sizeDirection: "lower" });
    expect(grade(79)).toMatchObject({ size: "close", sizeDirection: "higher" });
    expect(grade(50)).toMatchObject({ size: "close", sizeDirection: "higher" });
    expect(grade(200)).toMatchObject({ size: "close", sizeDirection: "lower" });
    expect(grade(49)).toMatchObject({ size: "miss", sizeDirection: "higher" });
    expect(grade(201)).toMatchObject({ size: "miss", sizeDirection: "lower" });
  });

  it("grades size the same way whichever bird is the guess, with the arrow reversed", () => {
    for (const [a, b] of [["Mallard", "Trumpeter Swan"], ["Ruby-throated Hummingbird", "Rufous Hummingbird"], ["American Crow", "Common Raven"]] as const) {
      const ab = compare(get(a), get(b));
      const ba = compare(get(b), get(a));
      expect(ab.size).toBe(ba.size);
      expect(ab.bill).toBe(ba.bill);
      expect([ab.sizeDirection, ba.sizeDirection].sort()).toEqual(["higher", "lower"]);
    }
  });

  it("grades bill length on a tighter ratio than mass", () => {
    const answer = bird({ beakMm: 20 });
    const grade = (beakMm: number) => compare(bird({ id: "g", beakMm }), answer);
    expect(grade(22)).toMatchObject({ bill: "exact", billDirection: "lower" });
    expect(grade(23)).toMatchObject({ bill: "close", billDirection: "lower" });
    expect(grade(30)).toMatchObject({ bill: "close", billDirection: "lower" });
    expect(grade(13)).toMatchObject({ bill: "miss", billDirection: "higher" });
  });

  it("grades habitat and diet as match or miss", () => {
    expect(compare(get("Mallard"), get("Great Blue Heron"))).toMatchObject({ habitat: "exact", diet: "miss" });
    expect(compare(get("Osprey"), get("Belted Kingfisher")).diet).toBe("exact");
  });

  it("has no colour tile until both birds have colour data", () => {
    const plain = compare(get("Blue Jay"), get("Northern Cardinal"));
    expect(plain.colors).toBeNull();
    expect(tiles(plain).map((t) => t.clue)).toEqual(["taxonomy", "size", "bill", "habitat", "diet"]);
    const red = bird({ id: "r", colors: ["red", "black"] });
    expect(compare(red, bird({ colors: ["black", "red"] })).colors).toBe("exact");
    expect(compare(red, bird({ colors: ["black"] })).colors).toBe("close");
    expect(compare(red, bird({ colors: ["yellow"] })).colors).toBe("miss");
    expect(compare(red, bird({})).colors).toBeNull();
    expect(tiles(compare(red, bird({ colors: ["black"] }))).map((t) => t.clue)).toContain("colors");
  });
});

describe("information", () => {
  const small = inTiers(birds, ["backyard"]).slice(0, 40);

  it("is zero when a guess cannot split the candidates and one bit when it halves them", () => {
    expect(expectedBits(get("Mallard"), [get("Downy Woodpecker")])).toBe(0);
    expect(expectedBits(get("Downy Woodpecker"), [get("Downy Woodpecker"), get("Hairy Woodpecker")])).toBe(1);
    expect(splitBits([4, 4], 8)).toBe(1);
    expect(splitBits([1, 1, 1, 1], 4)).toBe(2);
    expect(splitBits([8], 8)).toBe(0);
  });

  it("never exceeds log2 of the candidate count", () => {
    for (const b of small) expect(expectedBits(b, small)).toBeLessThanOrEqual(Math.log2(small.length) + 1e-9);
  });

  it("keeps the true answer among the remaining candidates", () => {
    const answer = get("Osprey");
    const guess = get("American Robin");
    const left = remaining(birds, [{ guess, feedback: compare(guess, answer) }]);
    expect(left).toContain(answer);
    expect(left.length).toBeLessThan(birds.length / 4);
  });

  it("picks the only candidate when one is left", () => {
    expect(bestGuess(birds, [get("Killdeer")])).toBe(get("Killdeer"));
  });
});

describe("solver", () => {
  const solver = new Solver(birds);
  const pars = solver.pars();

  it("gives the same par as the simple solver", () => {
    const small = inTiers(birds, ["backyard"]).slice(0, 40);
    const fast = new Solver(small).pars();
    for (const b of small) expect(fast.get(b.id), b.common).toBe(par(small, b));
  });

  it("agrees with the simple functions on the best guess and its bits", () => {
    const candidates = birds.filter((b) => b.family === "Picidae");
    const best = solver.bestGuess(candidates);
    expect(best.bird).toBe(bestGuess(birds, candidates));
    expect(best.bits).toBe(expectedBits(best.bird, candidates));
    expect(solver.expectedBits(get("Mallard"), candidates)).toBe(expectedBits(get("Mallard"), candidates));
  });

  it("solves every bird in the dataset within the guess limit", () => {
    expect(pars.size).toBe(birds.length);
    const over = birds.filter((b) => pars.get(b.id)! > MAX_GUESSES).map((b) => b.common);
    expect(over).toEqual([]);
  });

  it("leaves a human some slack: nine birds in ten are solvable in four guesses or fewer", () => {
    const within4 = birds.filter((b) => pars.get(b.id)! <= 4).length;
    expect(within4 / birds.length).toBeGreaterThan(0.9);
  });

  it("solves a tier's birds while guessing from the whole list", () => {
    const backyard = inTiers(birds, ["backyard"]);
    const p = solver.pars(backyard);
    expect([...p.keys()].sort()).toEqual(backyard.map((b) => b.id).sort());
    expect(Math.max(...p.values())).toBeLessThanOrEqual(4);
  });

  it("refuses a bird it does not know", () => {
    expect(() => solver.bestGuess([bird({ id: "nope" })])).toThrow(/not in this solver/);
  });
});

describe("daily bird and sharing", () => {
  it("is deterministic per date and varies across dates", () => {
    expect(dailyBird(birds, "2026-12-25")).toBe(dailyBird(birds, "2026-12-25"));
    const month = new Set(Array.from({ length: 30 }, (_, i) => dailyBird(birds, `2026-11-${String(i + 1).padStart(2, "0")}`).id));
    expect(month.size).toBeGreaterThan(25);
  });

  it("renders one row of squares per guess, one square per tile", () => {
    const grid = shareGrid([compare(get("Mallard"), get("Blue Jay")), compare(get("Blue Jay"), get("Blue Jay"))]);
    expect(grid.split("\n")).toHaveLength(2);
    expect(grid.split("\n")[1]).toBe("🟩🟩🟩🟩🟩");
  });

  it("shares the date, the score and the grid, and never a bird's name", () => {
    const miss = compare(get("Mallard"), get("Blue Jay"));
    const hit = compare(get("Blue Jay"), get("Blue Jay"));
    expect(shareText("2026-12-25", [miss, hit])).toBe(`Birdle 2026-12-25 2/6\n${shareGrid([miss, hit])}`);
    const lost = shareText("2026-12-25", Array.from({ length: MAX_GUESSES }, () => miss));
    expect(lost.split("\n")[0]).toBe("Birdle 2026-12-25 X/6");
    expect(lost).not.toMatch(/Mallard|Jay/);
  });

  it("gives different pattern keys to different feedback", () => {
    const answer = get("Blue Jay");
    expect(patternKey(compare(get("Mallard"), answer))).not.toBe(patternKey(compare(get("Steller's Jay"), answer)));
    expect(patternKey(compare(answer, answer)).startsWith("!")).toBe(true);
  });
});

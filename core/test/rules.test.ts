import { describe, expect, it } from "vitest";
import birdsJson from "../../data/seed/birds.json";
import { Bird, MAX_GUESSES, bestGuess, compare, dailyBird, expectedBits, par, patternKey, remaining, shareGrid } from "../src/index";

const birds = birdsJson as Bird[];
const get = (id: string) => birds.find((b) => b.id === id)!;

describe("seed data", () => {
  it("has unique ids and names", () => {
    expect(new Set(birds.map((b) => b.id)).size).toBe(birds.length);
    expect(new Set(birds.map((b) => b.common)).size).toBe(birds.length);
  });
  it("has plausible fields", () => {
    for (const b of birds) {
      expect(b.scientific).toMatch(/^[A-Z][a-z]+ [a-z]+$/);
      expect(b.order).toMatch(/formes$/);
      expect(b.family).toMatch(/idae$/);
      expect(b.lengthCm).toBeGreaterThan(5);
      expect(b.colors.length).toBeGreaterThan(0);
    }
  });
});

describe("compare", () => {
  it("marks a correct guess solved with every tile exact", () => {
    const f = compare(get("blujay"), get("blujay"));
    expect(f).toMatchObject({ solved: true, taxonomy: "exact", size: "exact", colors: "exact", habitat: "exact", diet: "exact", sizeDirection: "same" });
  });
  it("tells Downy from Hairy Woodpecker by size alone", () => {
    const f = compare(get("dowwoo"), get("haiwoo"));
    expect(f).toMatchObject({ solved: false, taxonomy: "exact", colors: "exact", habitat: "exact", diet: "exact", size: "miss", sizeDirection: "higher" });
  });
  it("grades taxonomy by genus, family, then order", () => {
    expect(compare(get("amecro"), get("comrav")).taxonomy).toBe("exact");
    expect(compare(get("blujay"), get("comrav")).taxonomy).toBe("close");
    const f = compare(get("norcar"), get("comrav"));
    expect([f.taxonomy, f.sameOrder]).toEqual(["miss", true]);
    expect(compare(get("mallar"), get("comrav")).sameOrder).toBe(false);
  });
  it("grades partial colour overlap as close", () => {
    expect(compare(get("norcar"), get("rewbla")).colors).toBe("exact");
    expect(compare(get("norcar"), get("amecro")).colors).toBe("close");
    expect(compare(get("yelwar"), get("amecro")).colors).toBe("miss");
  });
});

describe("information", () => {
  it("is zero when a guess cannot split the candidates and positive when it can", () => {
    expect(expectedBits(get("mallar"), [get("dowwoo")])).toBe(0);
    expect(expectedBits(get("dowwoo"), [get("dowwoo"), get("haiwoo")])).toBe(1);
  });
  it("never exceeds log2 of the candidate count", () => {
    for (const b of birds) expect(expectedBits(b, birds)).toBeLessThanOrEqual(Math.log2(birds.length) + 1e-9);
  });
  it("keeps the true answer among the remaining candidates", () => {
    const answer = get("osprey");
    const guess = get("amerob");
    const left = remaining(birds, [{ guess, feedback: compare(guess, answer) }]);
    expect(left).toContain(answer);
    expect(left.length).toBeLessThan(birds.length);
  });
  it("picks the only candidate when one is left", () => {
    expect(bestGuess(birds, [get("killde")])).toBe(get("killde"));
  });
});

describe("solvability", () => {
  it("every bird can be solved within the guess limit by the greedy solver", () => {
    for (const b of birds) expect(par(birds, b), b.common).toBeLessThanOrEqual(MAX_GUESSES);
  });
  it("no two birds are indistinguishable", () => {
    for (const a of birds) for (const b of birds) if (a !== b) expect(birds.some((g) => patternKey(compare(g, a)) !== patternKey(compare(g, b)))).toBe(true);
  });
});

describe("daily bird and sharing", () => {
  it("is deterministic per date and varies across dates", () => {
    expect(dailyBird(birds, "2026-12-25")).toBe(dailyBird(birds, "2026-12-25"));
    const month = new Set(Array.from({ length: 30 }, (_, i) => dailyBird(birds, `2026-11-${String(i + 1).padStart(2, "0")}`).id));
    expect(month.size).toBeGreaterThan(15);
  });
  it("renders one row of five squares per guess", () => {
    const grid = shareGrid([compare(get("mallar"), get("blujay")), compare(get("blujay"), get("blujay"))]);
    expect(grid.split("\n")).toHaveLength(2);
    expect(grid.split("\n")[1]).toBe("🟩🟩🟩🟩🟩");
  });
});

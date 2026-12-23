import { describe, expect, it } from "vitest";
import birds from "../../data/birds.json";
import meta from "../../data/birds.meta.json";
import seed from "../../data/seed/birds.json";

/** The pipeline's own tests check the schema in depth. These check what the app relies on. */
describe("pipeline dataset", () => {
  it("has one entry per species with unique ids and names", () => {
    expect(birds.length).toBe(meta.species);
    expect(birds.length).toBeGreaterThan(600);
    for (const key of ["id", "aou", "common", "scientific"] as const) {
      expect(new Set(birds.map((b) => b[key])).size).toBe(birds.length);
    }
  });

  it("has a positive mass and a family for every bird", () => {
    for (const b of birds) {
      expect(b.massG, b.common).toBeGreaterThan(0);
      expect(b.family, b.common).toMatch(/idae$/);
    }
  });

  it("covers every bird in the hand-entered seed list", () => {
    const names = new Set(birds.map((b) => b.scientific));
    expect(seed.filter((s) => !names.has(s.scientific)).map((s) => s.common)).toEqual([]);
  });

  it("carries a licence and citation for every source, for the credits page", () => {
    expect(meta.sources.length).toBeGreaterThan(0);
    for (const s of meta.sources) {
      expect(s.licence).toBeTruthy();
      expect(s.citation).toBeTruthy();
      expect(s.url).toMatch(/^https:\/\//);
    }
  });
});

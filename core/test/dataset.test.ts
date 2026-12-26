import { describe, expect, it } from "vitest";
import records from "../../data/birds.json";
import meta from "../../data/birds.meta.json";
import { BirdRecord, DIETS, HABITATS, LIFESTYLES, MIGRATION, birds, formatMass, inTiers, toBird } from "../src/dataset";

/** The pipeline's own tests check the schema in depth. These check what the game relies on. */
describe("pipeline dataset", () => {
  it("has one entry per species with unique ids and names", () => {
    expect(records.length).toBe(meta.species);
    expect(records.length).toBeGreaterThan(600);
    for (const key of ["id", "aou", "common", "scientific"] as const) {
      expect(new Set(records.map((b) => b[key])).size).toBe(records.length);
    }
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

describe("game birds", () => {
  it("turns every record into a bird the rules can grade", () => {
    expect(birds.length).toBe(records.length);
    for (const b of birds) {
      expect(b.massG, b.common).toBeGreaterThan(0);
      expect(b.beakMm, b.common).toBeGreaterThan(0);
      expect(b.family, b.common).toMatch(/idae$/);
      expect(HABITATS[b.habitat], b.common).toBeDefined();
      expect(DIETS[b.diet], b.common).toBeDefined();
    }
  });

  it("maps the dataset's fields, with diet taken from the trophic niche", () => {
    const record = (records as BirdRecord[]).find((r) => r.common === "Osprey")!;
    expect(toBird(record)).toEqual({ id: "osprey", common: "Osprey", scientific: "Pandion haliaetus", order: "Accipitriformes", family: "Pandionidae", massG: record.massG, beakMm: record.beakMm, habitat: record.habitat, diet: "Aquatic predator", tier: record.tier, wingMm: record.wingMm, tailMm: record.tailMm, tarsusMm: record.tarsusMm, lifestyle: "Aerial", migration: 3, routeShare: record.routeShare });
  });

  it("has words for every lifestyle and migration class in the dataset", () => {
    for (const r of records as BirdRecord[]) {
      expect(LIFESTYLES[r.lifestyle!], r.common).toBeTruthy();
      expect(MIGRATION[r.migration!], r.common).toBeTruthy();
    }
  });

  it("refuses a record with a missing or unknown category instead of guessing", () => {
    const ok = (records as BirdRecord[])[0];
    expect(() => toBird({ ...ok, habitat: null })).toThrow(/habitat/);
    expect(() => toBird({ ...ok, trophicNiche: "Fungivore" })).toThrow(/diet/);
    expect(() => toBird({ ...ok, tier: "easy" })).toThrow(/tier/);
  });

  it("has a short label and a description for every category, with no two labels alike", () => {
    for (const table of [HABITATS, DIETS]) {
      const labels = Object.values(table).map((c) => c.label);
      expect(new Set(labels).size).toBe(labels.length);
      for (const c of Object.values(table)) {
        expect(c.label.length).toBeLessThanOrEqual(16);
        expect(c.about).toMatch(/\.$/);
      }
    }
  });

  it("splits the birds into three tiers that match the metadata", () => {
    for (const tier of ["backyard", "regional", "expert"] as const) {
      expect(inTiers(birds, [tier]).length).toBe(meta.tiers.species[tier]);
    }
    expect(inTiers(birds, ["backyard", "regional", "expert"]).length).toBe(birds.length);
    expect(inTiers(birds, ["backyard"]).map((b) => b.common)).toContain("American Robin");
  });

  it("formats mass for people", () => {
    expect([3.2, 11.04, 340.4, 999.6, 1180, 10900].map(formatMass)).toEqual(["3.2 g", "11 g", "340 g", "1000 g", "1.2 kg", "11 kg"]);
  });
});

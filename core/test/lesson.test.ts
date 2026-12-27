import { describe, expect, it } from "vitest";
import approved from "../../data/confusion-pairs.json";
import draft from "../../data/confusion-pairs.draft.json";
import { birds, inTiers } from "../src/dataset";
import { FAMILY_NAMES, familyName } from "../src/families";
import { CHOICES, CONFUSION_PAIRS, MAX_SIMILAR, partners, NO_DIFFERENCE, choices, differences, distance, lesson, sameTiles, similarBirds } from "../src/lesson";

const get = (common: string) => birds.find((b) => b.common === common)!;
const names = (list: { common: string }[]) => list.map((b) => b.common);

describe("similar birds", () => {
  it("are the nearest birds of the same family, nearest first", () => {
    const scaup = get("Lesser Scaup");
    const similar = similarBirds(scaup, birds);
    expect(names(similar)).toContain("Greater Scaup");
    expect(similar.every((b) => b.family === scaup.family && b.id !== scaup.id)).toBe(true);
    const d = similar.map((b) => distance(scaup, b));
    expect(d).toEqual([...d].sort((x, y) => x - y));
  });

  it("are at most three, for every bird", () => {
    for (const b of birds) expect(similarBirds(b, birds).length).toBeLessThanOrEqual(MAX_SIMILAR);
  });

  it("give the one nearest relative when nothing is near", () => {
    expect(names(similarBirds(get("Bald Eagle"), birds))).toEqual(["Golden Eagle"]);
  });

  it("are empty only for a bird alone in its family", () => {
    expect(similarBirds(get("Osprey"), birds)).toEqual([]);
    for (const b of birds) {
      const relatives = birds.filter((o) => o.family === b.family).length - 1;
      expect(similarBirds(b, birds).length > 0).toBe(relatives > 0);
    }
  });

  it("prefer birds a player may meet to rarities", () => {
    // Dusky Thrush matches American Robin on every tile but is recorded on no survey route.
    expect(sameTiles(get("Dusky Thrush"), get("American Robin"))).toBe(true);
    expect(names(similarBirds(get("American Robin"), birds))).not.toContain("Dusky Thrush");
  });
});

describe("differences", () => {
  it("state measured differences about the first bird, with both figures", () => {
    const texts = differences(get("Downy Woodpecker"), get("Hairy Woodpecker")).map((d) => d.text);
    expect(texts).toContain("Lighter: 26 g against 63 g.");
    expect(texts.some((t) => /^Shorter bill: \d+ mm against \d+ mm\.$/.test(t))).toBe(true);
  });

  it("turn round when the birds are swapped", () => {
    const [down, hairy] = [get("Downy Woodpecker"), get("Hairy Woodpecker")];
    const ab = differences(down, hairy);
    const ba = differences(hairy, down);
    expect(ba.map((d) => d.trait)).toEqual(ab.map((d) => d.trait));
    expect(ba.find((d) => d.trait === "size")!.text).toBe("Heavier: 63 g against 26 g.");
    // The question and its answer do not depend on which bird is named first.
    for (const d of ab.filter((x) => x.question)) expect(ba.find((x) => x.trait === d.trait)).toMatchObject({ question: d.question, answerId: d.answerId });
  });

  it("put the strongest measured difference first, counted in each clue's own threshold", () => {
    // The Hairy's bill is nearly twice the Downy's: further past "a tenth" than its mass is past "a quarter".
    const d = differences(get("Downy Woodpecker"), get("Hairy Woodpecker"));
    expect(d.slice(0, 2).map((x) => x.trait)).toEqual(["bill", "size"]);
  });

  it("leave out measurements that are too close to call", () => {
    const [a, b] = [get("Mallard"), get("Mottled Duck")];
    expect(differences(a, b).filter((d) => ["size", "bill"].includes(d.trait))).toEqual([]);
  });

  it("name habitat and diet in the game's own words", () => {
    const texts = differences(get("Lesser Scaup"), get("Ring-necked Duck")).map((d) => d.text);
    expect(texts).toContain("Food: aquatic animals, against water plants.");
  });

  it("say which bird is on more survey routes, and never give a share as 0%", () => {
    const d = differences(get("Mallard"), get("Mexican Duck")).find((x) => x.trait === "abundance")!;
    expect(d.text).toMatch(/^Much more widespread: recorded on \d+% of breeding-season survey routes, against (under 1%|none|\d+%)\.$/);
    expect(d.answerId).toBe("mallard");
    for (const a of birds.slice(0, 80)) for (const b of similarBirds(a, birds)) for (const x of differences(a, b)) expect(x.text).not.toMatch(/\b0%/);
  });

  it("every question is answered by one of the two birds", () => {
    for (const a of birds) {
      for (const b of similarBirds(a, birds)) {
        for (const d of differences(a, b)) {
          expect(d.text.endsWith(".")).toBe(true);
          if (d.question) expect([a.id, b.id]).toContain(d.answerId);
        }
      }
    }
  });
});

describe("lesson", () => {
  it("flags a relative that would have shown every tile green", () => {
    const l = lesson(get("Lesser Scaup"), birds);
    expect(l.familySize).toBe(birds.filter((b) => b.family === "Anatidae").length);
    expect(l.similar.find((s) => s.bird.common === "Greater Scaup")!.sameTiles).toBe(true);
    expect(l.similar.find((s) => s.bird.common === "Redhead")!.sameTiles).toBe(false);
  });

  it("has a sentence ready for pairs the data cannot separate", () => {
    const blank = birds.flatMap((b) => lesson(b, birds).similar.filter((s) => s.differences.length === 0));
    expect(blank.length).toBeGreaterThan(0);
    const same = blank.filter((s) => s.sameTiles);
    expect(same.length).toBeGreaterThan(0);
    expect(NO_DIFFERENCE).toContain("plumage, voice or range");
  });
});

describe("choices", () => {
  it("are four different birds including the bird itself, for every bird", () => {
    for (const b of birds) {
      const options = choices(b, birds, "2026-12-26");
      expect(new Set(options.map((o) => o.id)).size).toBe(CHOICES);
      expect(options).toContain(b);
    }
  });

  it("start with the nearest relatives, and reach outside the family only when it is too small", () => {
    const scaup = choices(get("Lesser Scaup"), birds, "x");
    expect(names(scaup)).toContain("Greater Scaup");
    expect(scaup.every((b) => b.family === "Anatidae")).toBe(true);
    const osprey = choices(get("Osprey"), birds, "x");
    expect(osprey.every((b) => b.order === "Accipitriformes")).toBe(true);
  });

  it("come in the same order for the same seed, and do not always put the bird first", () => {
    const b = get("Song Sparrow");
    expect(choices(b, birds, "a")).toEqual(choices(b, birds, "a"));
    const places = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((seed) => choices(b, birds, seed).indexOf(b)));
    expect(places.size).toBeGreaterThan(1);
  });
});

describe("confusion pairs", () => {
  const pool = inTiers(birds, ["backyard", "regional"]);

  it("put a bird's partners first, ahead of its nearest relatives, even from another family", () => {
    const pairs = [
      { a: "Downy Woodpecker", b: "Hairy Woodpecker" },
      { a: "Hutton's Vireo", b: "Ruby-crowned Kinglet" },
    ];
    expect(names(similarBirds(get("Downy Woodpecker"), birds, []))).not.toContain("Hairy Woodpecker");
    const downy = similarBirds(get("Downy Woodpecker"), birds, pairs);
    expect(downy[0].common).toBe("Hairy Woodpecker");
    expect(downy).toHaveLength(MAX_SIMILAR);
    expect(new Set(downy).size).toBe(MAX_SIMILAR);
    expect(names(similarBirds(get("Hairy Woodpecker"), birds, pairs))[0]).toBe("Downy Woodpecker");
    expect(names(partners(get("Ruby-crowned Kinglet"), birds, pairs))).toEqual(["Hutton's Vireo"]);
    expect(names(partners(get("Mallard"), birds, pairs))).toEqual([]);
  });

  it("the approved list and the draft name only daily birds, each pair once", () => {
    expect(CONFUSION_PAIRS).toBe(approved.pairs);
    for (const list of [approved.pairs, draft.pairs]) {
      const keys = list.map((p: { a: string; b: string }) => [p.a, p.b].sort().join("|"));
      expect(new Set(keys).size).toBe(keys.length);
      for (const p of list as { a: string; b: string }[]) {
        expect(p.a).not.toBe(p.b);
        for (const name of [p.a, p.b]) expect(pool.some((b) => b.common === name), name).toBe(true);
      }
    }
    expect(draft.status).toBe("draft");
  });
});

describe("family names", () => {
  it("every family in the game has an English name, and no two share one", () => {
    const families = [...new Set(birds.map((b) => b.family))];
    for (const f of families) expect(FAMILY_NAMES[f], f).toBeTruthy();
    expect(Object.keys(FAMILY_NAMES).sort()).toEqual([...families].sort());
    expect(new Set(Object.values(FAMILY_NAMES)).size).toBe(families.length);
    expect(familyName("Anatidae")).toBe("Ducks, geese and swans");
    expect(familyName("Unknownidae")).toBe("Unknownidae");
  });
});

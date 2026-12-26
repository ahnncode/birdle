import { describe, expect, it } from "vitest";
import meta from "../../data/birds.meta.json";
import { MAX_GUESSES, Solver, compare } from "../../core/src/index";
import { birds, inTiers } from "../../core/src/dataset";
import { findBird, normalise, searchBirds } from "../../core/src/search";
import { answerLines, creditText, guessLines, lessonLines, playGame } from "../game";
import { parseArgs } from "../args";

const get = (common: string) => birds.find((b) => b.common === common)!;
const solver = new Solver(birds);
const pool = inTiers(birds, ["backyard", "regional"]);

/** Play a game from a script of typed lines and collect everything written. */
async function play(answer: string, lines: string[]) {
  const out: string[] = [];
  const input = [...lines];
  const result = await playGame({
    birds,
    pool,
    answer: get(answer),
    solver,
    par: 3,
    credits: creditText(meta),
    ask: async () => input.shift() ?? null,
    write: (line) => out.push(line),
  });
  return { result, out, text: out.join("\n") };
}

describe("finding a bird by name", () => {
  it("ignores case, apostrophes and hyphens", () => {
    expect(normalise("Wilson's Snipe")).toBe("wilsons snipe");
    for (const typed of ["blue jay", "BLUE JAY", " Blue  Jay ", "blue-jay"]) expect(findBird(typed, birds)).toEqual({ kind: "found", bird: get("Blue Jay") });
    expect(findBird("coopers hawk", birds)).toEqual({ kind: "found", bird: get("Cooper's Hawk") });
    expect(findBird("black capped chickadee", birds)).toEqual({ kind: "found", bird: get("Black-capped Chickadee") });
  });

  it("accepts a scientific name", () => {
    expect(findBird("cyanocitta cristata", birds)).toEqual({ kind: "found", bird: get("Blue Jay") });
  });

  it("accepts part of a name when only one bird fits", () => {
    expect(findBird("killd", birds)).toEqual({ kind: "found", bird: get("Killdeer") });
    expect(findBird("roadrunner", birds)).toEqual({ kind: "found", bird: get("Greater Roadrunner") });
  });

  it("prefers an exact name over longer names that contain it", () => {
    expect(findBird("mallard", birds)).toEqual({ kind: "found", bird: get("Mallard") });
    expect(findBird("osprey", birds)).toEqual({ kind: "found", bird: get("Osprey") });
  });

  it("lists the options when several birds fit, and says so when none does", () => {
    const jays = findBird("jay", birds);
    expect(jays.kind).toBe("ambiguous");
    if (jays.kind === "ambiguous") {
      expect(jays.options.map((b) => b.common)).toContain("Blue Jay");
      expect(jays.options.every((b) => /Jay$/.test(b.common))).toBe(true);
    }
    expect(findBird("penguin", birds)).toEqual({ kind: "none" });
    expect(findBird("  ", birds)).toEqual({ kind: "none" });
  });
});

describe("search suggestions", () => {
  it("puts the exact name first, then names where the query starts a word", () => {
    expect(searchBirds("mallard", birds)[0]).toBe(get("Mallard"));
    const crows = searchBirds("crow", birds).map((b) => b.common);
    expect(crows.slice(0, 2)).toEqual(["American Crow", "Fish Crow"]);
    expect(crows).toContain("White-crowned Sparrow");
    const crow = findBird("crow", birds);
    expect(crow.kind === "ambiguous" && crow.options.map((b) => b.common)).toEqual(["American Crow", "Fish Crow"]);
  });
  it("respects the limit and returns nothing for an empty query", () => {
    expect(searchBirds("warbler", birds, 8)).toHaveLength(8);
    expect(searchBirds("", birds)).toEqual([]);
  });
});

describe("describing a guess", () => {
  it("names what matched and points towards the answer", () => {
    const lines = guessLines(2, get("American Crow"), compare(get("American Crow"), get("Common Raven")));
    expect(lines[0]).toBe("2. American Crow");
    expect(lines[1]).toMatch(/🟩 Family +same genus \(Corvus\)/);
    expect(lines[2]).toMatch(/Size +\d+ g +▲ the answer is heavier/);
    expect(lines[3]).toMatch(/Bill +\d+ mm +▲ the answer is longer/);
    expect(lines).toHaveLength(6);
  });

  it("separates family, order and no relation", () => {
    const family = (guess: string, answer: string) => guessLines(1, get(guess), compare(get(guess), get(answer)))[1];
    expect(family("Blue Jay", "Common Raven")).toMatch(/🟨 Family +same family \(Corvidae\)/);
    expect(family("Northern Cardinal", "Common Raven")).toMatch(/⬛ Family +same order \(Passeriformes\), different family/);
    expect(family("Mallard", "Common Raven")).toMatch(/⬛ Family +different order/);
  });

  it("never gives the answer's own values away in a wrong guess", () => {
    const answer = get("Common Raven");
    const text = guessLines(1, get("Mallard"), compare(get("Mallard"), answer)).join("\n");
    expect(text).not.toContain("Raven");
    expect(text).not.toContain("Corv");
  });

  it("explains the answer's habitat and diet at the end", () => {
    const text = answerLines(get("Osprey")).join("\n");
    expect(text).toContain("Osprey (Pandion haliaetus)");
    expect(text).toContain("Pandionidae, Accipitriformes");
    expect(text).toMatch(/Diet +Aquatic animals\. Mostly animals caught in or at the water/);
  });
});

describe("the lesson at the end", () => {
  it("lists the nearest relatives with what sets the answer apart", () => {
    const lines = lessonLines(get("Lesser Scaup"), birds);
    expect(lines[0]).toBe("Birds to tell it from, and how it differs from each:");
    expect(lines).toContain("   Greater Scaup (Aythya marila). The five clues cannot tell these two apart");
    expect(lines).toContain("      Food: aquatic animals, against water plants.");
  });

  it("says so when the bird is alone in its family", () => {
    expect(lessonLines(get("Osprey"), birds)).toEqual(["The Osprey is the only bird of its family (Pandionidae) in Birdle."]);
  });

  it("is shown when a game ends", async () => {
    const { text } = await play("Lesser Scaup", ["lesser scaup"]);
    expect(text).toContain("Birds to tell it from");
    expect(text).toContain("Greater Scaup (Aythya marila)");
  });
});

describe("playing a game", () => {
  it("is won by naming the bird, and shows the answer, the grid and the credits", async () => {
    const { result, text } = await play("Blue Jay", ["mallard", "blue jay"]);
    expect(result.outcome).toBe("won");
    expect(result.guesses.map((b) => b.common)).toEqual(["Mallard", "Blue Jay"]);
    expect(text).toContain("Solved in 2 of 6. Par was 3.");
    expect(text).toContain("Blue Jay (Cyanocitta cristata)");
    expect(text).toContain("🟩🟩🟩🟩🟩");
    expect(text).toContain("AVONET");
    expect(text).toContain("CC-BY-4.0");
  });

  it("is lost after six wrong guesses, and then reveals the bird", async () => {
    const wrong = ["mallard", "osprey", "killdeer", "american robin", "house sparrow", "barn swallow", "blue jay"];
    const { result, text } = await play("Blue Jay", wrong);
    expect(result.outcome).toBe("lost");
    expect(result.guesses).toHaveLength(MAX_GUESSES);
    expect(text).toContain("Out of guesses.");
    expect(text).toContain("Blue Jay (Cyanocitta cristata)");
  });

  it("does not spend a guess on a typo, a vague name, a repeat or a command", async () => {
    const { result, text } = await play("Blue Jay", ["zzz", "warbler", "mallard", "mallard", "help", "credits", "", "blue jay"]);
    expect(result.guesses.map((b) => b.common)).toEqual(["Mallard", "Blue Jay"]);
    expect(text).toContain('No bird matches "zzz"');
    expect(text).toMatch(/\d+ birds match: .*Warbler.*Type more of the name/);
    expect(text).toContain("You already guessed Mallard.");
  });

  it("counts the birds still possible and hints with the solver's best guess", async () => {
    const { text } = await play("Blue Jay", ["left", "mallard", "left", "hint", "steller's jay", "left", "hint", "quit"]);
    expect(text).toContain(`${pool.length} birds are still possible.`);
    const afterMallard = text.split("1. Mallard")[1];
    const left = Number(/(\d+) birds are still possible/.exec(afterMallard)![1]);
    expect(left).toBeGreaterThan(1);
    expect(left).toBeLessThan(pool.length);
    expect(afterMallard).toMatch(/The most informative guess is .+ \(\d\.\d bits\)\./);
    const afterJay = text.split("2. Steller's Jay")[1];
    expect(afterJay).toContain("1 bird is still possible.");
    expect(afterJay).toContain("Only one bird fits: Blue Jay.");
  });

  it("does not reveal the bird when the player quits or input ends", async () => {
    for (const lines of [["mallard", "quit"], ["mallard"]]) {
      const { result, text } = await play("Blue Jay", lines);
      expect(result.outcome).toBe("quit");
      expect(text).not.toContain("Blue Jay");
    }
  });

  it("can be won by following the hints, within par plus nothing", async () => {
    for (const name of ["Blue Jay", "Osprey", "Killdeer"]) {
      const answer = get(name);
      const out: string[] = [];
      let last = "";
      const result = await playGame({
        birds,
        pool,
        answer,
        solver,
        par: solver.pars(pool).get(answer.id)!,
        credits: [],
        // Ask for a hint, then type the bird the hint named.
        ask: async () => {
          const hinted = /(?:guess is|bird fits:) (.+?)(?: \(|\.$)/.exec(last);
          last = "";
          return hinted ? hinted[1] : "hint";
        },
        write: (line) => {
          out.push(line);
          if (/most informative guess|Only one bird fits/.test(line)) last = line;
        },
      });
      expect(result.outcome, name).toBe("won");
      expect(result.guesses.length, name).toBe(solver.pars(pool).get(answer.id));
    }
  });
});

describe("options", () => {
  it("defaults to today's bird from the backyard and regional tiers", () => {
    expect(parseArgs([], "2026-12-24")).toEqual({ date: "2026-12-24", tiers: ["backyard", "regional"], random: false, help: false });
  });
  it("reads a date, a tier and the random flag", () => {
    expect(parseArgs(["--date", "2027-01-02", "--tier", "expert", "--random"], "2026-12-24")).toEqual({ date: "2027-01-02", tiers: ["expert"], random: true, help: false });
    expect(parseArgs(["--tier", "all"], "2026-12-24").tiers).toHaveLength(3);
  });
  it("rejects a bad date, tier or option", () => {
    expect(() => parseArgs(["--date", "tomorrow"], "2026-12-24")).toThrow(/--date/);
    expect(() => parseArgs(["--date"], "2026-12-24")).toThrow(/--date/);
    expect(() => parseArgs(["--tier", "easy"], "2026-12-24")).toThrow(/--tier/);
    expect(() => parseArgs(["--speed"], "2026-12-24")).toThrow(/Unknown option/);
  });
});

describe("credits", () => {
  it("names every source once with its licence, and the changes made", () => {
    const lines = creditText(meta);
    expect(lines.filter((l) => l.includes("Breeding Bird Survey"))).toHaveLength(1);
    expect(lines.join("\n")).toMatch(/Tobias.*CC-BY-4\.0/);
    expect(lines.at(-1)).toMatch(/^ +Changes made: /);
    expect(lines[0]).toBe("Data credits:");
  });
});

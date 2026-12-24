import { describe, expect, it } from "vitest";
import { MAX_GUESSES } from "../../core/src/index";
import { birds } from "../../core/src/dataset";
import { addGuess, feedbacks, newGame, status } from "../src/state";

const get = (common: string) => birds.find((b) => b.common === common)!;

describe("game state", () => {
  it("starts in play with no guesses", () => {
    const g = newGame(get("Blue Jay"));
    expect([status(g), g.guesses.length]).toEqual(["playing", 0]);
  });

  it("is won by guessing the answer, and takes no more guesses after that", () => {
    let g = addGuess(addGuess(newGame(get("Blue Jay")), get("Mallard")), get("Blue Jay"));
    expect(status(g)).toBe("won");
    g = addGuess(g, get("Osprey"));
    expect(g.guesses.map((b) => b.common)).toEqual(["Mallard", "Blue Jay"]);
    expect(feedbacks(g).map((f) => f.solved)).toEqual([false, true]);
  });

  it("is lost after the last wrong guess, and won if the last guess is right", () => {
    const wrong = birds.filter((b) => b.common !== "Blue Jay").slice(0, MAX_GUESSES);
    const lost = wrong.reduce(addGuess, newGame(get("Blue Jay")));
    expect(status(lost)).toBe("lost");
    expect(addGuess(lost, get("Blue Jay"))).toBe(lost);
    const lastChance = [...wrong.slice(0, MAX_GUESSES - 1), get("Blue Jay")].reduce(addGuess, newGame(get("Blue Jay")));
    expect(status(lastChance)).toBe("won");
  });

  it("ignores a repeated guess", () => {
    const once = addGuess(newGame(get("Blue Jay")), get("Mallard"));
    expect(addGuess(once, get("Mallard"))).toBe(once);
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { dailyBird } from "../../core/src/index";
import { birds, inTiers } from "../../core/src/dataset";
import { App } from "../src/App";
import { Game } from "../src/Game";

afterEach(cleanup);

const get = (common: string) => birds.find((b) => b.common === common)!;
const pool = inTiers(birds, ["backyard", "regional"]);

function setup(answer = "Blue Jay") {
  render(<Game birds={birds} pool={pool} answer={get(answer)} />);
  const user = userEvent.setup();
  const guess = async (typed: string) => {
    await user.type(screen.getByRole("combobox"), `${typed}{Enter}`);
  };
  return { user, guess };
}

const rows = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);

describe("daily puzzle", () => {
  it("offers matching birds as you type and takes a guess on Enter", async () => {
    const { user } = setup();
    const box = screen.getByRole("combobox", { name: "Guess a bird" });
    await user.type(box, "crow");
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options.slice(0, 2)).toEqual(["American Crow Corvus brachyrhynchos", "Fish Crow Corvus ossifragus"]);
    expect(options.length).toBeLessThanOrEqual(8);
    expect(box.getAttribute("aria-expanded")).toBe("true");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(rows()).toEqual(["1 Fish Crow"]);
    expect((box as HTMLInputElement).value).toBe("");
    expect(screen.getByText("5 of 6 guesses left")).toBeTruthy();
  });

  it("takes a guess by clicking an option", async () => {
    const { user } = setup();
    await user.type(screen.getByRole("combobox"), "amer rob");
    await user.click(screen.getByRole("option", { name: /American Robin/ }));
    expect(rows()).toEqual(["1 American Robin"]);
  });

  it("shows five tiles per guess, each saying its result in words", async () => {
    const { guess } = setup("Common Raven");
    await guess("american crow");
    const row = screen.getByRole("heading", { level: 3 }).closest("li")!;
    const tiles = within(row).getAllByRole("listitem").map((t) => t.textContent);
    expect(tiles).toHaveLength(5);
    expect(tiles[0]).toBe("Family✓: matchsame genus (Corvus)");
    expect(tiles[1]).toMatch(/^Size.: (match|close|no match)\d+ g▲ the answer is heavier$/);
    expect(tiles[2]).toMatch(/^Bill.*mm▲ the answer is longer$/);
    expect(screen.getByRole("status").textContent).toMatch(/^American Crow\. Family match, same genus \(Corvus\)\. Size /);
  });

  it("does not offer a bird that was already guessed, or anything for nonsense", async () => {
    const { user, guess } = setup();
    await guess("mallard");
    await user.type(screen.getByRole("combobox"), "mallard");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["No bird matches. Try part of a name."]);
    await user.keyboard("{Enter}");
    expect(rows()).toEqual(["1 Mallard"]);
  });

  it("is won by naming the bird: the search box goes and the bird is explained", async () => {
    const { guess } = setup("Osprey");
    await guess("mallard");
    await guess("osprey");
    expect(screen.getByRole("heading", { level: 2, name: "Solved in 2 of 6" })).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    const result = screen.getByRole("region", { name: "Solved in 2 of 6" });
    expect(result.textContent).toContain("Osprey (Pandion haliaetus)");
    expect(result.textContent).toContain("Pandionidae, Accipitriformes");
    expect(result.textContent).toContain("Mostly animals caught in or at the water");
    expect(result.textContent).toMatch(/Par for this bird is \d\./);
    expect(within(result).getByLabelText("Your result as a grid of squares").textContent).toMatch(/\n🟩🟩🟩🟩🟩$/);
  });

  it("is lost after six wrong guesses, and then names the bird", async () => {
    const { guess } = setup();
    for (const name of ["mallard", "osprey", "killdeer", "american robin", "house sparrow", "barn swallow"]) await guess(name);
    expect(screen.getByRole("heading", { level: 2, name: "Out of guesses" })).toBeTruthy();
    expect(screen.getByText("Blue Jay")).toBeTruthy();
    expect(rows()).toHaveLength(6);
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("never shows the answer while the game is in play", async () => {
    const { guess } = setup("Common Raven");
    await guess("american crow");
    await guess("mallard");
    expect(document.body.textContent).not.toContain("Raven");
  });
});

describe("app", () => {
  it("shows the date, the day's puzzle and the data credits", () => {
    render(<App date="2026-12-25" />);
    expect(screen.getByRole("heading", { level: 1, name: "Birdle" })).toBeTruthy();
    expect(screen.getByText("December 25, 2026")).toBeTruthy();
    expect(screen.getByRole("combobox")).toBeTruthy();
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).toContain("AVONET, Tobias et al. 2022");
    expect(within(footer).getByRole("link", { name: "CC BY 4.0" }).getAttribute("href")).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect(footer.textContent).toContain("https://doi.org/10.1111/ele.13898");
  });

  it("gives everyone the same bird on the same day", async () => {
    const answer = dailyBird(pool, "2026-12-25");
    render(<App date="2026-12-25" />);
    await userEvent.setup().type(screen.getByRole("combobox"), `${answer.scientific}{Enter}`);
    expect(screen.getByRole("heading", { level: 2, name: "Solved in 1 of 6" })).toBeTruthy();
  });
});

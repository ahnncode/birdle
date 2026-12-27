// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dailyBird, shareText } from "../../core/src/index";
import { birds, inTiers } from "../../core/src/dataset";
import { App } from "../src/App";
import { Game } from "../src/Game";
import type { PhotoManifest } from "../src/Photo";
import { KEY, Store, stats } from "../src/progress";
import { Share } from "../src/Share";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const DAY = "2026-12-25";

/** A two-photo stand-in for data/photos.json, so these tests do not depend on which photos the real list holds. */
const manifest: PhotoManifest = {
  sourceName: "iNaturalist",
  sourceUrl: "https://www.inaturalist.org",
  retrieved: "2026-12-25",
  note: "Each photo is used under the licence named in its credit.",
  missing: [],
  photos: [
    { id: "osprey", photoId: 7, url: "https://inaturalist-open-data.s3.amazonaws.com/photos/7/medium.jpg", width: 2048, height: 1365, licence: "CC BY", credit: "© Ada Finch, some rights reserved (CC BY)", page: "https://www.inaturalist.org/photos/7" },
    { id: "mallard", photoId: 8, url: "https://inaturalist-open-data.s3.amazonaws.com/photos/8/medium.jpg", width: 1000, height: 800, licence: "CC0", credit: "Sam Teal, no rights reserved (CC0)", page: "https://www.inaturalist.org/photos/8" },
  ],
};
const loadPhotos = () => Promise.resolve(manifest);

const memory = (initial: Record<string, string> = {}): Store & { data: Record<string, string> } => {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

const get = (common: string) => birds.find((b) => b.common === common)!;
const pool = inTiers(birds, ["backyard", "regional"]);

function setup(answer = "Blue Jay") {
  render(<Game birds={birds} pool={pool} answer={get(answer)} date={DAY} loadPhotos={loadPhotos} />);
  const user = userEvent.setup();
  const guess = async (typed: string) => {
    await user.type(screen.getByRole("combobox"), `${typed}{Enter}`);
  };
  return { user, guess };
}

const rows = () => [...document.querySelectorAll(".guess h3")].map((h) => h.textContent);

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
    const row = document.querySelector(".guess")! as HTMLElement;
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
    expect(result.textContent).toContain("Pandionidae, Accipitriformes Osprey");
    expect(result.textContent).toContain("Mostly animals caught in or at the water");
    expect(result.textContent).toMatch(/Par for this bird is \d\./);
    expect(within(result).getByLabelText("Your result, without spoilers").textContent).toMatch(/^Birdle 2026-12-25 2\/6\n.*\n🟩🟩🟩🟩🟩$/);
  });

  it("names the bird's family in English beside its scientific name", async () => {
    const { guess } = setup("Mallard");
    await guess("mallard");
    expect(screen.getByRole("region", { name: "Solved in 1 of 6" }).textContent).toContain("Anatidae, Anseriformes Ducks, geese and swans");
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

describe("when the game is over", () => {
  it("shows the bird's photo with its credit and a link to the photo's page", async () => {
    const { guess } = setup("Osprey");
    await guess("osprey");
    const img = (await screen.findByRole("img", { name: "Osprey" })) as HTMLImageElement;
    expect(img.src).toBe("https://inaturalist-open-data.s3.amazonaws.com/photos/7/medium.jpg");
    const figure = img.closest("figure")!;
    expect(figure.textContent).toContain("Photo: © Ada Finch, some rights reserved (CC BY), via iNaturalist");
    expect(within(figure).getByRole("link", { name: "iNaturalist" }).getAttribute("href")).toBe("https://www.inaturalist.org/photos/7");
  });

  it("shows no photo, and no broken image, for a bird without one or when the image fails", async () => {
    const { guess } = setup("Blue Jay");
    await guess("blue jay");
    await screen.findByText(/Par for this bird/);
    expect(screen.queryByRole("img")).toBeNull();
    cleanup();
    const second = setup("Mallard");
    await second.guess("mallard");
    const img = await screen.findByRole("img", { name: "Mallard" });
    img.dispatchEvent(new Event("error"));
    await waitFor(() => expect(screen.queryByRole("img")).toBeNull());
    expect(document.body.textContent).not.toContain("Sam Teal");
  });

  it("never loads the photo while the game is in play", async () => {
    const load = vi.fn(loadPhotos);
    render(<Game birds={birds} pool={pool} answer={get("Osprey")} date={DAY} loadPhotos={load} />);
    await userEvent.setup().type(screen.getByRole("combobox"), "mallard{Enter}");
    expect(load).not.toHaveBeenCalled();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("copies a result that names no bird", async () => {
    const copy = vi.fn(() => Promise.resolve());
    const text = shareText(DAY, []);
    render(<Share text={`${text}🟩`} copy={copy} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Copy result" }));
    expect(copy).toHaveBeenCalledWith("Birdle 2026-12-25 X/6\n🟩");
    expect(screen.getByRole("status").textContent).toBe("Copied. Paste it anywhere.");
  });

  it("says so when the clipboard is not available", async () => {
    render(<Share text="Birdle" copy={() => Promise.reject(new Error("denied"))} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Copy result" }));
    expect(screen.getByRole("status").textContent).toBe("Could not copy. Select the text above instead.");
  });

  it("teaches the bird's nearest relatives and what the data says sets it apart", async () => {
    const { guess } = setup("Lesser Scaup");
    await guess("lesser scaup");
    const lesson = screen.getByRole("region", { name: "Birds to tell it from" });
    expect(lesson.textContent).toContain("among the 49 birds of its family (Anatidae) in Birdle");
    const greater = within(lesson).getByRole("heading", { level: 4, name: "Greater Scaup (Aythya marila)" }).closest("li")!;
    expect(greater.textContent).toContain("A guess of Greater Scaup shows every tile green");
    expect(greater.textContent).toMatch(/Much more widespread: recorded on \d+% of breeding-season survey routes/);
    const redhead = within(lesson).getByRole("heading", { level: 4, name: /^Redhead/ }).closest("li")!;
    expect(redhead.textContent).toContain("The Lesser Scaup against the Redhead:");
    expect(within(redhead).getAllByRole("listitem").map((li) => li.textContent)).toContain("Food: aquatic animals, against water plants.");
    expect(redhead.textContent).not.toContain("every tile green");
    expect(lesson.textContent).toContain("Birdle has no plumage or voice data yet");
  });

  it("shows a relative's photo with its credit, and says so when a bird has no relative to compare", async () => {
    const { guess } = setup("Mottled Duck");
    await guess("mottled duck");
    const lesson = screen.getByRole("region", { name: "Birds to tell it from" });
    const img = await within(lesson).findByRole("img", { name: "Mallard" });
    expect(img.closest("figure")!.textContent).toContain("Photo: Sam Teal, no rights reserved (CC0), via iNaturalist");
    cleanup();
    const second = setup("Osprey");
    await second.guess("osprey");
    expect(screen.getByRole("region", { name: "Birds to tell it from" }).textContent).toBe("Birds to tell it fromThe Osprey is the only bird of its family (Pandionidae) in Birdle, so there is no close relative to compare it with.");
  });

  it("shows the player's record, with numbers in text", async () => {
    const record = stats({ "2026-12-23": { guesses: ["a", "b"], result: "won" }, "2026-12-24": { guesses: ["a", "b"], result: "won" }, "2026-12-25": { guesses: ["a"], result: "won" } }, DAY);
    render(<Game birds={birds} pool={pool} answer={get("Osprey")} date={DAY} initial={[get("Osprey")]} stats={record} loadPhotos={loadPhotos} />);
    const panel = screen.getByRole("region", { name: "Your record on this device" });
    expect(panel.textContent).toContain("Played3");
    expect(panel.textContent).toContain("Won100%");
    expect(panel.textContent).toContain("Streak3");
    expect(within(panel).getByRole("listitem", { name: "2 guesses: 2 wins" })).toBeTruthy();
    expect(within(panel).getByRole("listitem", { name: "1 guess: 1 win" }).className).toBe("today");
  });
});

describe("app", () => {
  it("shows the date, the day's puzzle and the data credits", () => {
    render(<App date="2026-12-25" store={memory()} loadPhotos={loadPhotos} />);
    expect(screen.getByRole("heading", { level: 1, name: "Birdle" })).toBeTruthy();
    expect(screen.getByText("December 25, 2026")).toBeTruthy();
    expect(screen.getByRole("combobox")).toBeTruthy();
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).toContain("AVONET, Tobias et al. 2022");
    expect(within(footer).getByRole("link", { name: "CC BY 4.0" }).getAttribute("href")).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect(within(footer).getByRole("link", { name: "Full credits" }).getAttribute("href")).toBe("#/credits");
  });

  it("gives everyone the same bird on the same day", async () => {
    const answer = dailyBird(pool, "2026-12-25");
    render(<App date="2026-12-25" store={memory()} loadPhotos={loadPhotos} />);
    await userEvent.setup().type(screen.getByRole("combobox"), `${answer.scientific}{Enter}`);
    expect(screen.getByRole("heading", { level: 2, name: "Solved in 1 of 6" })).toBeTruthy();
  });

  it("saves each guess, and brings the game back after a reload", async () => {
    const store = memory();
    const first = render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("combobox"), "mallard{Enter}");
    expect(JSON.parse(store.data[KEY])).toEqual({ [DAY]: { guesses: ["mallard"] } });
    first.unmount();

    render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    expect(rows()).toEqual(["1 Mallard"]);
    expect(screen.getByText("5 of 6 guesses left")).toBeTruthy();
    await user.type(screen.getByRole("combobox"), `${dailyBird(pool, DAY).scientific}{Enter}`);
    expect(JSON.parse(store.data[KEY])[DAY].result).toBe("won");
    expect(within(screen.getByRole("region", { name: "Your record on this device" })).getByRole("listitem", { name: "2 guesses: 1 win" })).toBeTruthy();
  });

  it("shows a finished game as finished on return, and counts the streak from earlier days", () => {
    const answer = dailyBird(pool, DAY);
    const store = memory({ [KEY]: JSON.stringify({ "2026-12-24": { guesses: ["mallard"], result: "won" }, [DAY]: { guesses: ["mallard", answer.id], result: "won" } }) });
    render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    expect(screen.getByRole("heading", { level: 2, name: "Solved in 2 of 6" })).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("region", { name: "Your record on this device" }).textContent).toContain("Streak2");
  });

  it("starts a new game on a new day and ignores saved birds it no longer knows", () => {
    const store = memory({ [KEY]: JSON.stringify({ "2026-12-24": { guesses: ["mallard"] }, [DAY]: { guesses: ["dodo", "mallard"] } }) });
    render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    expect(rows()).toEqual(["1 Mallard"]);
  });

  it("has a credits page with every data source, its licence, and every photo's credit", async () => {
    window.location.hash = "#/credits";
    render(<App date={DAY} store={memory()} loadPhotos={loadPhotos} />);
    const page = screen.getByRole("article");
    expect(within(page).getByRole("heading", { level: 2, name: "Credits" })).toBeTruthy();
    expect(page.textContent).toContain("https://doi.org/10.1111/ele.13898");
    expect(page.textContent).toContain("https://doi.org/10.5066/P144YU3S");
    expect(page.textContent).toContain("Changes we made: Species filtered");
    expect(within(page).getByRole("link", { name: "CC BY 4.0, Creative Commons Attribution" }).getAttribute("href")).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect(within(page).getByRole("link", { name: "CC0 1.0, public domain dedication" })).toBeTruthy();
    const osprey = await within(page).findByRole("link", { name: "Osprey" });
    expect(osprey.getAttribute("href")).toBe("https://www.inaturalist.org/photos/7");
    expect(osprey.closest("li")!.textContent).toBe("Osprey: © Ada Finch, some rights reserved (CC BY)");
    expect(page.textContent).toContain("Sam Teal, no rights reserved (CC0)");
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("link", { name: /Back to today's bird/ }).getAttribute("href")).toBe("#/");
  });

  it("moves between the game and the credits when the address changes", async () => {
    render(<App date={DAY} store={memory()} loadPhotos={loadPhotos} />);
    expect(screen.getByRole("combobox")).toBeTruthy();
    window.location.hash = "#/credits";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(await screen.findByRole("heading", { level: 2, name: "Credits" })).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { dailyBird } from "../../core/src/index";
import { birds, inTiers } from "../../core/src/dataset";
import { choices, sameTiles } from "../../core/src/lesson";
import { App, backfill, finishedDays } from "../src/App";
import { LEARNING_KEY, Learning, empty, miss, mixUp } from "../src/learning";
import type { PhotoManifest } from "../src/Photo";
import { KEY, Store } from "../src/progress";
import { ProgressView, families, summarise } from "../src/ProgressView";
import { Review, drillQuestions } from "../src/Review";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const DAY = "2026-12-26";
const get = (common: string) => birds.find((b) => b.common === common)!;
const pool = inTiers(birds, ["backyard", "regional"]);

const manifest: PhotoManifest = {
  sourceName: "iNaturalist",
  sourceUrl: "https://www.inaturalist.org",
  retrieved: "2026-12-25",
  note: "",
  missing: [],
  photos: [{ id: "mallard", photoId: 8, url: "https://inaturalist-open-data.s3.amazonaws.com/photos/8/medium.jpg", width: 1000, height: 800, licence: "CC0", credit: "Sam Teal, no rights reserved (CC0)", page: "https://www.inaturalist.org/photos/8" }],
};
const loadPhotos = () => Promise.resolve(manifest);

const memory = (initial: Record<string, unknown> = {}): Store & { data: Record<string, string> } => {
  const data = Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

/** Render the review page and keep the latest state it reports, as the app would. */
function setup(initial: Learning) {
  let latest = initial;
  const view = (l: Learning) => <Review birds={birds} learning={l} today={DAY} onLearning={(next) => ((latest = next), result.rerender(view(next)))} loadPhotos={loadPhotos} />;
  const result = render(view(initial));
  return { user: userEvent.setup(), state: () => latest };
}

describe("review", () => {
  it("says so when there is nothing to review, and when the next bird is due", () => {
    setup(empty());
    expect(screen.getByText("Nothing to review today.")).toBeTruthy();
    expect(document.body.textContent).toContain("A bird you miss in the daily game comes here the next day");
    cleanup();
    setup(miss(empty(), "osprey", DAY));
    expect(document.body.textContent).toContain("Nothing to review today. The next bird is due on December 27.");
  });

  it("asks which bird it is without naming it, and moves a right answer up a box", async () => {
    const { user, state } = setup(miss(empty(), "mallard", "2026-12-25"));
    expect(screen.getByText("Bird 1 of 1")).toBeTruthy();
    const question = screen.getByRole("group", { name: "Which bird is this?" });
    const options = within(question).getAllByRole("button").map((b) => b.textContent);
    expect(options).toEqual(choices(get("Mallard"), birds, DAY).map((b) => b.common));
    // The photo is credited, and its words do not give the bird away.
    const img = await screen.findByRole("img", { name: "The bird to name" });
    expect(img.closest("figure")!.textContent).toContain("Sam Teal, no rights reserved (CC0)");
    expect(screen.queryByRole("img", { name: /Mallard/ })).toBeNull();
    expect(document.querySelector(".facts")!.textContent).toContain("Anatidae, Anseriformes");
    expect(document.querySelector(".facts")!.textContent).not.toContain("Mallard");

    await user.click(within(question).getByRole("button", { name: "Mallard" }));
    expect(screen.getByRole("status").textContent).toBe("Right. It is the Mallard. It comes back in 3 days.");
    expect(state().cards.mallard).toEqual({ box: 1, due: "2026-12-29", right: 1, wrong: 1 });
    expect(state().pairs).toEqual({});
    for (const b of within(question).getAllByRole("button")) expect((b as HTMLButtonElement).disabled).toBe(true);

    await user.click(screen.getByRole("button", { name: "Finish" }));
    expect(document.body.textContent).toContain("All caught up. The next bird is due on December 29.");
  });

  it("on a wrong answer names both birds, says how they differ, and records the pair", async () => {
    const { user, state } = setup(miss(miss(empty(), "mallard", "2026-12-25"), "osprey", "2026-12-24"));
    // Longest overdue first: the Osprey.
    expect(document.querySelector(".facts")!.textContent).toContain("Pandionidae");
    await user.click(screen.getByRole("button", { name: "Osprey" }));
    await user.click(screen.getByRole("button", { name: "Next bird" }));
    expect(screen.getByText("Bird 2 of 2")).toBeTruthy();

    const wrong = choices(get("Mallard"), birds, DAY).find((b) => b.id !== "mallard")!;
    await user.click(screen.getByRole("button", { name: wrong.common }));
    expect(screen.getByRole("status").textContent).toContain(`Not quite. This is the Mallard, not the ${wrong.common}.`);
    expect(document.querySelector(".apart")!.textContent).toContain(`The Mallard against the ${wrong.common}:`);
    expect(screen.getByRole("button", { name: /Mallard \(the answer\)/ }).className).toBe("right");
    expect(screen.getByRole("button", { name: new RegExp(`${wrong.common} \\(your pick\\)`) }).className).toBe("wrong");
    expect(state().cards.mallard).toMatchObject({ box: 0, due: "2026-12-27", wrong: 2 });
    expect(Object.values(state().pairs)).toEqual([{ mixups: 1, streak: 0, last: DAY }]);
    // The new pair is offered for a drill once the cards are done.
    await user.click(screen.getByRole("button", { name: "Finish" }));
    expect(within(screen.getByRole("region", { name: "Pairs you mix up" })).getByRole("button", { name: /^Drill / })).toBeTruthy();
  });
});

describe("drills", () => {
  it("ask about a photo of each bird that has one, then each measured difference", () => {
    const [a, b] = [get("Downy Woodpecker"), get("Hairy Woodpecker")];
    const qs = drillQuestions(a, b, (id) => id === a.id);
    expect(qs[0]).toMatchObject({ text: "Which bird is this?", answer: a, photoOf: a });
    expect(qs.slice(1).map((q) => q.text)).toContain("Which is the heavier bird?");
    const heavier = qs.find((q) => q.text === "Which is the heavier bird?")!;
    expect(heavier.answer).toBe(b);
    expect(heavier.fact).toBe("The Hairy Woodpecker. Heavier: 63 g against 26 g.");
    expect(qs.length).toBeLessThanOrEqual(5);
    expect(drillQuestions(a, b, () => false).every((q) => !q.photoOf)).toBe(true);
  });

  it("settle a pair after three right answers in a row", async () => {
    const { user, state } = setup(mixUp(empty(), "downy-woodpecker", "hairy-woodpecker", DAY));
    const pairs = screen.getByRole("region", { name: "Pairs you mix up" });
    expect(pairs.textContent).toContain("Downy Woodpecker and Hairy Woodpecker mixed up once");
    await user.click(within(pairs).getByRole("button", { name: "Drill Downy Woodpecker and Hairy Woodpecker" }));
    expect(screen.getByRole("heading", { level: 3, name: "Downy Woodpecker or Hairy Woodpecker?" })).toBeTruthy();

    const questions = drillQuestions(get("Downy Woodpecker"), get("Hairy Woodpecker"), () => false);
    expect(questions.length).toBeGreaterThanOrEqual(3);
    for (const [i, q] of questions.entries()) {
      expect(screen.getByText(`Question ${i + 1} of ${questions.length}`)).toBeTruthy();
      await user.click(within(screen.getByRole("group", { name: q.text })).getByRole("button", { name: q.answer.common }));
      expect(screen.getByRole("status").textContent).toBe(`Right. ${q.fact}`);
      await user.click(screen.getByRole("button", { name: i + 1 < questions.length ? "Next question" : "See how you did" }));
    }
    expect(screen.getByRole("status").textContent).toContain(`${questions.length} of ${questions.length} right. That settles this pair`);
    expect(state().pairs["downy-woodpecker|hairy-woodpecker"].streak).toBe(questions.length);
    await user.click(screen.getByRole("button", { name: "Back to review" }));
    expect(screen.queryByRole("region", { name: "Pairs you mix up" })).toBeNull();
  });

  it("a wrong drill answer breaks the run and says what the answer was", async () => {
    const { user, state } = setup({ cards: {}, pairs: { "downy-woodpecker|hairy-woodpecker": { mixups: 1, streak: 2, last: DAY } } });
    await user.click(screen.getByRole("button", { name: /^Drill / }));
    const q = drillQuestions(get("Downy Woodpecker"), get("Hairy Woodpecker"), () => false)[0];
    const other = q.answer.common === "Downy Woodpecker" ? "Hairy Woodpecker" : "Downy Woodpecker";
    await user.click(screen.getByRole("button", { name: other }));
    expect(screen.getByRole("status").textContent).toBe(`No. ${q.fact}`);
    expect(state().pairs["downy-woodpecker|hairy-woodpecker"]).toEqual({ mixups: 1, streak: 0, last: DAY });
  });
});

describe("progress", () => {
  const days = [
    { date: "2026-12-23", answer: "mallard", result: "won" as const, guesses: 3 },
    { date: "2026-12-24", answer: "osprey", result: "lost" as const, guesses: 6 },
    { date: "2026-12-25", answer: "lesser-scaup", result: "won" as const, guesses: 2 },
  ];

  it("counts a bird as named after a daily win or a right answer in review", () => {
    let l = miss(empty(), "osprey", "2026-12-24");
    expect([...summarise(days, l).named].sort()).toEqual(["lesser-scaup", "mallard"]);
    expect([...summarise(days, l).missed]).toEqual(["osprey"]);
    l = { ...l, cards: { osprey: { box: 1, due: "2026-12-28", right: 1, wrong: 1 } } };
    expect(summarise(days, l).named.has("osprey")).toBe(true);
    expect(summarise(days, l).missed.size).toBe(0);
  });

  it("groups the daily birds by family, with the most widespread bird as the example", () => {
    const rows = families(pool, new Set(["mallard"]));
    expect(rows.reduce((n, r) => n + r.total, 0)).toBe(pool.length);
    const ducks = rows.find((r) => r.family === "Anatidae")!;
    expect(ducks.named.map((b) => b.common)).toEqual(["Mallard"]);
    expect(ducks.example.family).toBe("Anatidae");
    expect(pool.filter((b) => b.family === "Anatidae").every((b) => (b.routeShare ?? 0) <= (ducks.example.routeShare ?? 0))).toBe(true);
  });

  it("shows birds named, families met, the review list and the pairs mixed up", () => {
    const learning: Learning = {
      cards: { osprey: { box: 0, due: "2026-12-25", right: 0, wrong: 1 }, killdeer: { box: 2, due: "2027-01-04", right: 2, wrong: 1 }, "american-crow": { box: 5, due: "2026-12-01", right: 5, wrong: 1 } },
      pairs: { "mallard|mottled-duck": { mixups: 2, streak: 0, last: DAY }, "downy-woodpecker|hairy-woodpecker": { mixups: 1, streak: 3, last: DAY } },
    };
    render(<ProgressView birds={birds} pool={pool} days={days} learning={learning} today={DAY} />);
    const page = screen.getByRole("article");
    const families = new Set(pool.map((b) => b.family)).size;
    expect(page.textContent).toContain(`Birds named4 of ${pool.length}`);
    expect(page.textContent).toContain(`Families met3 of ${families}`);
    expect(page.textContent).toContain("In review2");
    expect(page.textContent).toContain("Learned in review1");
    const queue = within(screen.getByRole("region", { name: "Review list" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(queue).toEqual(["Osprey due today, step 1 of 5", "Killdeer due January 4, step 3 of 5", "American Crow learned"]);
    expect(within(page).getByRole("link", { name: "Review the birds due today" }).getAttribute("href")).toBe("#/review");
    const mixed = within(screen.getByRole("region", { name: "Pairs you have mixed up" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(mixed).toEqual(["Mallard and Mottled Duck 2 times, still to drill", "Downy Woodpecker and Hairy Woodpecker once, settled by drilling"]);
    const fams = screen.getByRole("region", { name: "Families" });
    expect(fams.textContent).toMatch(/Ducks, geese and swans \(Anatidae\) \d of \d+ namedMallard, Lesser Scaup/);
    expect(fams.textContent).toContain(`${families - 3} families still to meet`);
  });

  it("is plain about an empty record", () => {
    render(<ProgressView birds={birds} pool={pool} days={[]} learning={empty()} today={DAY} />);
    expect(screen.getByRole("article").textContent).toContain(`Birds named0 of ${pool.length}`);
    expect(screen.getByRole("region", { name: "Review list" }).textContent).toContain("Empty. A bird you miss in the daily game is added here.");
    expect(screen.getByRole("region", { name: "Families" }).textContent).toContain("None yet.");
    expect(screen.queryByRole("region", { name: "Pairs you have mixed up" })).toBeNull();
  });
});

describe("the app keeps what you are learning", () => {
  const answer = dailyBird(pool, DAY);
  const wrongSix = pool.filter((b) => b.family !== answer.family && b.id !== answer.id).slice(0, 6);

  it("puts a lost bird on the review list, due tomorrow, and saves the day's answer", async () => {
    const store = memory();
    render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    const user = userEvent.setup();
    for (const b of wrongSix) await user.type(screen.getByRole("combobox"), `${b.scientific}{Enter}`);
    expect(screen.getByRole("heading", { level: 2, name: "Out of guesses" })).toBeTruthy();
    expect(JSON.parse(store.data[KEY])[DAY]).toMatchObject({ result: "lost", answer: answer.id });
    expect(JSON.parse(store.data[LEARNING_KEY]).cards).toEqual({ [answer.id]: { box: 0, due: "2026-12-27", right: 0, wrong: 1 } });
    expect(screen.getByText(/comes back tomorrow/).textContent).toBe(`The ${answer.common} is on your review list and comes back tomorrow.`);
    // Not due today, so the link carries no count.
    expect(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("link", { name: "Review" })).toBeTruthy();
  });

  it("shows how many birds are due, and opens the review and progress pages", async () => {
    const store = memory({ [KEY]: { "2026-12-25": { guesses: ["mallard"], result: "lost", answer: "osprey" } }, [LEARNING_KEY]: miss(empty(), "osprey", "2026-12-25") });
    render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    const nav = screen.getByRole("navigation", { name: "Pages" });
    expect(within(nav).getByRole("link", { name: "Today" }).getAttribute("aria-current")).toBe("page");
    const link = within(nav).getByRole("link", { name: "Review 1 due" });
    expect(link.getAttribute("href")).toBe("#/review");

    window.location.hash = "#/review";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(await screen.findByRole("heading", { level: 2, name: "Review" })).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("button", { name: "Osprey" }));
    expect(JSON.parse(store.data[LEARNING_KEY]).cards.osprey.box).toBe(1);
    expect(within(nav).getByRole("link", { name: "Review" }).getAttribute("aria-current")).toBe("page");

    window.location.hash = "#/progress";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(await screen.findByRole("heading", { level: 2, name: "Your progress" })).toBeTruthy();
    expect(screen.getByRole("article").textContent).toContain(`Birds named1 of ${pool.length}`);
  });

  it("records a pair when a guess matched the answer on every tile", async () => {
    // Play a day whose bird has a relative the five clues cannot separate from it.
    const day = Array.from({ length: 30 }, (_, i) => `2027-01-${String(i + 1).padStart(2, "0")}`)
      .map((date) => ({ date, bird: dailyBird(pool, date) }))
      .map((d) => ({ ...d, twin: birds.find((b) => sameTiles(b, d.bird)) }))
      .find((d) => d.twin);
    if (!day?.twin) throw new Error("no day in January 2027 has a bird with a twin; widen the window");
    const store = memory();
    render(<App date={day.date} store={store} loadPhotos={loadPhotos} />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("combobox"), `${day.twin.scientific}{Enter}`);
    await user.type(screen.getByRole("combobox"), `${day.bird.scientific}{Enter}`);
    const saved = JSON.parse(store.data[LEARNING_KEY]) as Learning;
    expect(Object.values(saved.pairs)).toEqual([{ mixups: 1, streak: 0, last: day.date }]);
    expect(saved.cards).toEqual({});
  });

  it("puts a bird named only on the last guess on the review list, due in 3 days", async () => {
    const store = memory();
    render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    const user = userEvent.setup();
    for (const b of wrongSix.slice(0, 5)) await user.type(screen.getByRole("combobox"), `${b.scientific}{Enter}`);
    expect(store.data[LEARNING_KEY]).toBeUndefined();
    await user.type(screen.getByRole("combobox"), `${answer.scientific}{Enter}`);
    expect(screen.getByRole("heading", { level: 2, name: "Solved in 6 of 6" })).toBeTruthy();
    expect(JSON.parse(store.data[LEARNING_KEY]).cards).toEqual({ [answer.id]: { box: 1, due: "2026-12-29", right: 0, wrong: 0 } });
    expect(screen.getByText(/on your last guess/).textContent).toBe(`You named the ${answer.common} on your last guess, so it is on your review list and comes back in 3 days.`);
  });

  it("leaves a bird named in five guesses off the review list", async () => {
    const store = memory();
    render(<App date={DAY} store={store} loadPhotos={loadPhotos} />);
    const user = userEvent.setup();
    for (const b of wrongSix.slice(0, 4)) await user.type(screen.getByRole("combobox"), `${b.scientific}{Enter}`);
    await user.type(screen.getByRole("combobox"), `${answer.scientific}{Enter}`);
    expect(screen.getByRole("heading", { level: 2, name: "Solved in 5 of 6" })).toBeTruthy();
    expect(store.data[LEARNING_KEY]).toBeUndefined();
    expect(document.querySelector(".note")).toBeNull();
  });

  it("gives games lost before review existed a card, once", () => {
    const progress = { "2026-12-20": { guesses: ["mallard"], result: "lost" as const, answer: "osprey" }, "2026-12-21": { guesses: ["mallard", "killdeer"], result: "won" as const }, "2026-12-22": { guesses: ["mallard"] } };
    const days = finishedDays(progress);
    expect(days).toEqual([
      { date: "2026-12-20", answer: "osprey", result: "lost", guesses: 1 },
      { date: "2026-12-21", answer: "killdeer", result: "won", guesses: 2 },
    ]);
    const filled = backfill(empty(), days);
    expect(filled.cards).toEqual({ osprey: { box: 0, due: "2026-12-21", right: 0, wrong: 1 } });
    expect(backfill(filled, days)).toBe(filled);
    // A past win on the last guess gets a card too, one box along.
    const six = finishedDays({ "2026-12-19": { guesses: ["a", "b", "c", "d", "e", "mallard"], result: "won" as const } });
    expect(backfill(empty(), six).cards).toEqual({ mallard: { box: 1, due: "2026-12-22", right: 0, wrong: 0 } });
    // A lost day saved without its answer falls back to that day's draw.
    expect(finishedDays({ "2026-12-24": { guesses: ["mallard"], result: "lost" } })[0].answer).toBe(dailyBird(pool, "2026-12-24").id);
  });
});

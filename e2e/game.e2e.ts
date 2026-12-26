import { Page, expect, test } from "@playwright/test";

// A fixed day whose bird has a photo, so the photo test is the same on every run.
const DAY = "2026-12-25";
const WRONG = ["Mallard", "Osprey", "Killdeer", "American Robin", "House Sparrow", "Barn Swallow", "Blue Jay"];
// A one-pixel PNG. Tests never ask iNaturalist for a real image.
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function open(page: Page, path = "./") {
  const outside: string[] = [];
  await page.route(/^https?:\/\/(?!localhost)/, (route) => {
    const url = route.request().url();
    outside.push(url);
    return url.startsWith("https://inaturalist-open-data.s3.amazonaws.com/photos/") ? route.fulfill({ contentType: "image/png", body: PIXEL }) : route.abort();
  });
  await page.clock.setFixedTime(new Date(`${DAY}T12:00:00Z`));
  await page.goto(path);
  return outside;
}

async function guess(page: Page, name: string) {
  const box = page.getByRole("combobox", { name: "Guess a bird" });
  await box.fill(name);
  await page.getByRole("option", { name: new RegExp(`^${name} `) }).click();
}

/** Lose on purpose to learn today's bird, the way a player would. */
async function loseAndLearn(page: Page): Promise<string> {
  for (let i = 0; i < WRONG.length && (await page.getByRole("combobox").count()); i++) await guess(page, WRONG[i]);
  await expect(page.locator("#result-title")).toHaveText(/Out of guesses|Solved in/);
  return (await page.locator(".answer strong").textContent())!;
}

test("a lost game names the bird, and is still there after a reload", async ({ page }) => {
  const outside = await open(page);
  await expect(page.getByRole("heading", { level: 1, name: "Birdle" })).toBeVisible();
  await expect(page.getByText("December 25, 2026")).toBeVisible();
  await guess(page, "Canada Goose");
  await expect(page.getByText("5 of 6 guesses left")).toBeVisible();
  await expect(page.locator(".guess")).toHaveCount(1);
  await expect(page.locator(".guess").first().locator(".tile")).toHaveCount(5);

  await page.reload();
  await expect(page.locator(".guess")).toHaveCount(1);
  await expect(page.getByText("5 of 6 guesses left")).toBeVisible();
  expect(outside).toEqual([]); // while the game is in play, the page asks nothing of any other site

  const answer = await loseAndLearn(page);
  expect(answer.length).toBeGreaterThan(3);
  await page.reload();
  await expect(page.locator(".answer strong")).toHaveText(answer);
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Your record on this device" })).toContainText("Played1");
});

test("a won game shows the photo with its credit, a result to copy and the record", async ({ page, context, browserName }) => {
  const outside = await open(page);
  const answer = await loseAndLearn(page);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await guess(page, answer);
  await expect(page.getByRole("heading", { level: 2, name: "Solved in 1 of 6" })).toBeVisible();
  await expect(page.getByText(/Par for this bird is \d/)).toBeVisible();

  const photo = page.getByRole("figure").first();
  await expect(photo.getByRole("img", { name: answer })).toBeVisible();
  await expect(photo).toContainText(/Photo: .*(CC BY|CC BY-SA|CC0)\), via iNaturalist/);
  await expect(photo.getByRole("link", { name: "iNaturalist" })).toHaveAttribute("href", /^https:\/\/www\.inaturalist\.org\/photos\/\d+$/);
  // The only requests to other sites are photos: the bird's, and its relatives' in the lesson.
  expect(outside.length).toBeGreaterThanOrEqual(1);
  expect(new Set(outside).size).toBeLessThanOrEqual(4);
  for (const url of outside) expect(url).toMatch(/^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/medium\.(jpe?g|png)$/i);

  const lesson = page.getByRole("region", { name: "Birds to tell it from" });
  await expect(lesson.locator(".similar > li").first()).toContainText(`The ${answer} against the `);

  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy result" }).click();
  await expect(page.getByText("Copied. Paste it anywhere.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Birdle ${DAY} 1/6\n🟩🟩🟩🟩🟩`);

  const record = page.getByRole("region", { name: "Your record on this device" });
  await expect(record).toContainText("Won100%");
  await expect(record.getByRole("listitem", { name: "1 guess: 1 win" })).toBeVisible();
});

test("the game can be played from the keyboard alone", async ({ page }) => {
  await open(page);
  await page.getByRole("combobox").focus();
  await page.keyboard.type("crow");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator(".guess h3")).toHaveText(/Fish Crow/);
  await expect(page.getByRole("combobox")).toBeFocused();
});

test("the credits page lists the data sources and a credit for every photo", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: "Full credits" }).click();
  await expect(page).toHaveURL(/#\/credits$/);
  const credits = page.getByRole("article");
  await expect(credits).toContainText("https://doi.org/10.1111/ele.13898");
  await expect(credits).toContainText("https://doi.org/10.5066/P144YU3S");
  await expect(credits.getByRole("link", { name: /^CC BY 4\.0/ })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  await expect(credits.locator(".photo-credits li").first()).toBeVisible();
  expect(await credits.locator(".photo-credits li").count()).toBeGreaterThan(400);
  await page.getByRole("link", { name: /Back to today's bird/ }).click();
  await expect(page.getByRole("combobox")).toBeVisible();
});

test("a missed bird comes back the next day in review, and a wrong pick becomes a pair to drill", async ({ page }) => {
  await open(page);
  const answer = await loseAndLearn(page);
  await expect(page.getByText(`The ${answer} is on your review list and comes back tomorrow.`)).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Pages" });
  await expect(nav.getByRole("link", { name: "Review", exact: true })).toBeVisible();

  // The next day.
  await page.clock.setFixedTime(new Date("2026-12-26T12:00:00Z"));
  await page.reload();
  await nav.getByRole("link", { name: "Review 1 due" }).click();
  await expect(page).toHaveURL(/#\/review$/);
  await expect(page.getByText("Bird 1 of 1")).toBeVisible();
  const question = page.getByRole("group", { name: "Which bird is this?" });
  await expect(question.getByRole("button")).toHaveCount(4);
  // The question does not name the bird outside its options.
  await expect(page.locator(".facts")).not.toContainText(answer);

  const wrong = (await question.getByRole("button").allTextContents()).find((name) => name !== answer)!;
  await question.getByRole("button", { name: wrong, exact: true }).click();
  await expect(page.getByRole("status")).toContainText(`Not quite. This is the ${answer}, not the ${wrong}.`);
  await expect(page.locator(".apart")).toContainText(`The ${answer} against the ${wrong}:`);
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("All caught up.")).toBeVisible();

  // The pair is offered for a drill, and survives a reload.
  await page.reload();
  const pairs = page.getByRole("region", { name: "Pairs you mix up" });
  await expect(pairs).toContainText("mixed up once");
  await pairs.getByRole("button", { name: /^Drill / }).click();
  await expect(page.getByText(/^Question 1 of \d$/)).toBeVisible();
  await page.locator(".options button").first().click();
  await expect(page.getByRole("status")).toContainText(/^(Right|No)\. /);

  // A day later the bird is due again; this time it is named.
  await page.clock.setFixedTime(new Date("2026-12-27T12:00:00Z"));
  await page.goto("./#/review");
  await page.reload();
  await page.getByRole("group", { name: "Which bird is this?" }).getByRole("button", { name: answer, exact: true }).click();
  await expect(page.getByRole("status")).toContainText(`Right. It is the ${answer}. It comes back in 3 days.`);

  await nav.getByRole("link", { name: "Progress" }).click();
  const progress = page.getByRole("article");
  await expect(progress).toContainText(/Birds named1 of \d+/);
  await expect(progress.getByRole("region", { name: "Review list" })).toContainText(`${answer} due December 30, step 2 of 5`);
  await expect(progress.getByRole("region", { name: "Pairs you have mixed up" })).toContainText(wrong);
});

test("nothing is wider than the screen", async ({ page }) => {
  await open(page);
  await loseAndLearn(page);
  await page.clock.setFixedTime(new Date("2026-12-26T12:00:00Z"));
  for (const path of ["./", "./#/credits", "./#/review", "./#/progress"]) {
    await page.goto(path);
    await page.reload();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

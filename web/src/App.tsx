import { useEffect, useMemo, useState } from "react";
import { MAX_GUESSES, dailyBird } from "../../core/src/index";
import { birds, inTiers } from "../../core/src/dataset";
import { Credits } from "./Credits";
import { Game } from "./Game";
import { Learning, closeCall, due, loadLearning, miss, mixUp, saveLearning } from "./learning";
import { sameTiles } from "../../core/src/lesson";
import { FinishedDay, ProgressView } from "./ProgressView";
import { Review } from "./Review";
import type { PhotoManifest } from "./Photo";
import { Day, Progress, Store, browserStore, load, save, stats } from "./progress";
import { Game as GameState, status } from "./state";

/** The daily bird is drawn from the birds most players can have met. Any bird can be guessed. */
const pool = inTiers(birds, ["backyard", "regional"]);
const byId = new Map(birds.map((b) => [b.id, b]));

const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

const CREDITS = "#/credits";
const REVIEW = "#/review";
const PROGRESS = "#/progress";

/** The bird of a saved day. Days saved before the answer was kept fall back to the winning guess, or to the draw. */
const answerOf = (date: string, day: Day) => day.answer ?? (day.result === "won" ? day.guesses.at(-1)! : dailyBird(pool, date).id);

export const finishedDays = (progress: Progress): FinishedDay[] =>
  Object.entries(progress)
    .flatMap(([date, day]) => (day.result ? [{ date, answer: answerOf(date, day), result: day.result, guesses: day.guesses.length }] : []))
    .sort((a, b) => a.date.localeCompare(b.date));

/** A day that sends its bird to review: lost, or won only on the last guess. */
const toReview = (l: Learning, d: { answer: string; result: "won" | "lost"; guesses: number; date: string }): Learning =>
  d.result === "lost" ? miss(l, d.answer, d.date) : d.guesses >= MAX_GUESSES ? closeCall(l, d.answer, d.date) : l;

/** Adds the review cards that are missing, for games finished before review existed. A bird with a card is left alone. */
export function backfill(l: Learning, days: FinishedDay[]): Learning {
  return days.reduce((acc, d) => (!acc.cards[d.answer] && byId.has(d.answer) ? toReview(acc, d) : acc), l);
}

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash;
}

interface Props {
  date?: string;
  /** Where progress is kept. Defaults to this browser's storage. */
  store?: Store;
  loadPhotos?: () => Promise<PhotoManifest>;
}

export function App({ date = new Date().toISOString().slice(0, 10), store, loadPhotos }: Props) {
  const kept = useMemo(() => store ?? browserStore(), [store]);
  const [progress, setProgress] = useState(() => load(kept));
  const [learning, setLearning] = useState(() => {
    const saved = loadLearning(kept);
    const filled = backfill(saved, finishedDays(progress));
    if (filled !== saved) saveLearning(kept, filled);
    return filled;
  });
  const hash = useHash();
  const answer = dailyBird(pool, date);

  const onLearning = (next: Learning) => {
    setLearning(next);
    saveLearning(kept, next);
  };
  const onChange = (game: GameState) => {
    const state = status(game);
    const next = { ...progress, [date]: { guesses: game.guesses.map((g) => g.id), ...(state === "playing" ? {} : { result: state, answer: game.answer.id }) } };
    setProgress(next);
    save(kept, next);
    if (state === "playing") return;
    // A bird lost, or named only on the last guess, goes to review. A guess that matched the answer on every tile is a pair the player could not tell apart.
    let l = toReview(learning, { answer: game.answer.id, result: state, guesses: game.guesses.length, date });
    for (const g of game.guesses) if (sameTiles(g, game.answer)) l = mixUp(l, g.id, game.answer.id, date);
    if (l !== learning) onLearning(l);
  };
  const dueCount = due(learning, date).length;
  const today = progress[date];
  const lost = today?.result === "lost";
  const lastGuess = today?.result === "won" && today.guesses.length >= MAX_GUESSES;
  // Saved guesses that are no longer in the dataset are dropped.
  const initial = (progress[date]?.guesses ?? []).flatMap((id) => byId.get(id) ?? []);

  return (
    <div className="page">
      <header>
        <h1>Birdle</h1>
        <p>
          The bird of <time dateTime={date}>{longDate(date)}</time>
        </p>
        <nav aria-label="Pages">
          <a href="#/" aria-current={[CREDITS, REVIEW, PROGRESS].includes(hash) ? undefined : "page"}>
            Today
          </a>
          <a href={REVIEW} aria-current={hash === REVIEW ? "page" : undefined}>
            Review{dueCount > 0 && <span className="badge"> {dueCount} due</span>}
          </a>
          <a href={PROGRESS} aria-current={hash === PROGRESS ? "page" : undefined}>
            Progress
          </a>
        </nav>
      </header>
      <main>
        {hash === CREDITS ? (
          <>
            <p className="back">
              <a href="#/">← Back to today's bird</a>
            </p>
            <Credits load={loadPhotos} />
          </>
        ) : hash === REVIEW ? (
          <Review key={date} birds={birds} learning={learning} today={date} onLearning={onLearning} loadPhotos={loadPhotos} />
        ) : hash === PROGRESS ? (
          <ProgressView birds={birds} pool={pool} days={finishedDays(progress)} learning={learning} today={date} />
        ) : (
          <>
            {/* A new date is a new game. */}
            <Game key={date} birds={birds} pool={pool} answer={answer} date={date} initial={initial} onChange={onChange} stats={stats(progress, date)} loadPhotos={loadPhotos} />
            {lost && (
              <p className="note">
                The {answer.common} is on your <a href={REVIEW}>review list</a> and comes back tomorrow.
              </p>
            )}
            {lastGuess && (
              <p className="note">
                You named the {answer.common} on your last guess, so it is on your <a href={REVIEW}>review list</a> and comes back in 3 days.
              </p>
            )}
          </>
        )}
      </main>
      <footer>
        <p>
          Data: USGS North American Breeding Bird Survey (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>) and AVONET, Tobias et al. 2022 (
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Photos: iNaturalist contributors, credited beside each photo.{" "}
          <a href={CREDITS}>Full credits</a>
        </p>
        <p>Your guesses, record and review list are kept on this device only.</p>
      </footer>
    </div>
  );
}

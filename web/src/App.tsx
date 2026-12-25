import { useEffect, useMemo, useState } from "react";
import { dailyBird } from "../../core/src/index";
import { birds, inTiers } from "../../core/src/dataset";
import { Credits } from "./Credits";
import { Game } from "./Game";
import type { PhotoManifest } from "./Photo";
import { Store, browserStore, load, save, stats } from "./progress";
import { Game as GameState, status } from "./state";

/** The daily bird is drawn from the birds most players can have met. Any bird can be guessed. */
const pool = inTiers(birds, ["backyard", "regional"]);
const byId = new Map(birds.map((b) => [b.id, b]));

const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

const CREDITS = "#/credits";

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
  const hash = useHash();
  const answer = dailyBird(pool, date);

  const onChange = (game: GameState) => {
    const state = status(game);
    const next = { ...progress, [date]: { guesses: game.guesses.map((g) => g.id), ...(state === "playing" ? {} : { result: state }) } };
    setProgress(next);
    save(kept, next);
  };
  // Saved guesses that are no longer in the dataset are dropped.
  const initial = (progress[date]?.guesses ?? []).flatMap((id) => byId.get(id) ?? []);

  return (
    <div className="page">
      <header>
        <h1>Birdle</h1>
        <p>
          The bird of <time dateTime={date}>{longDate(date)}</time>
        </p>
      </header>
      <main>
        {hash === CREDITS ? (
          <>
            <p className="back">
              <a href="#/">← Back to today's bird</a>
            </p>
            <Credits load={loadPhotos} />
          </>
        ) : (
          /* A new date is a new game. */
          <Game key={date} birds={birds} pool={pool} answer={answer} date={date} initial={initial} onChange={onChange} stats={stats(progress, date)} loadPhotos={loadPhotos} />
        )}
      </main>
      <footer>
        <p>
          Data: USGS North American Breeding Bird Survey (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>) and AVONET, Tobias et al. 2022 (
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Photos: iNaturalist contributors, credited beside each photo.{" "}
          <a href={CREDITS}>Full credits</a>
        </p>
        <p>Your guesses and record are kept on this device only.</p>
      </footer>
    </div>
  );
}

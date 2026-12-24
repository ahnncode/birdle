import meta from "../../data/birds.meta.json";
import { dailyBird } from "../../core/src/index";
import { birds, inTiers } from "../../core/src/dataset";
import { creditLines } from "../../core/src/describe";
import { Game } from "./Game";

/** The daily bird is drawn from the birds most players can have met. Any bird can be guessed. */
const pool = inTiers(birds, ["backyard", "regional"]);

const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

export function App({ date = new Date().toISOString().slice(0, 10) }: { date?: string }) {
  return (
    <div className="page">
      <header>
        <h1>Birdle</h1>
        <p>
          The bird of <time dateTime={date}>{longDate(date)}</time>
        </p>
      </header>
      <main>
        {/* A new date is a new game. */}
        <Game key={date} birds={birds} pool={pool} answer={dailyBird(pool, date)} />
      </main>
      <footer>
        <p>
          Data: USGS North American Breeding Bird Survey (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>) and AVONET, Tobias et al. 2022 (
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
        </p>
        <details>
          <summary>Full credits</summary>
          <ul>
            {creditLines(meta).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      </footer>
    </div>
  );
}

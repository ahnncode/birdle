import type { Bird } from "../../core/src/index";
import { familyName } from "../../core/src/families";
import { DRILLED, INTERVALS, LEARNED, Learning, pairIds } from "./learning";
import { longDay } from "./Review";

export interface FinishedDay {
  date: string;
  /** Id of that day's bird. */
  answer: string;
  result: "won" | "lost";
  /** How many guesses the day took. */
  guesses: number;
}

interface Props {
  /** Every bird in the game. */
  birds: Bird[];
  /** The birds the daily bird is drawn from. */
  pool: Bird[];
  days: FinishedDay[];
  learning: Learning;
  today: string;
}

export interface Summary {
  /** Ids of birds the player has named: a daily win, or a right answer in review. */
  named: Set<string>;
  /** Ids of birds met and not yet named: lost in the daily game. */
  missed: Set<string>;
  reviewing: string[];
  learned: string[];
}

export function summarise(days: FinishedDay[], learning: Learning): Summary {
  const named = new Set(days.filter((d) => d.result === "won").map((d) => d.answer));
  for (const [id, card] of Object.entries(learning.cards)) if (card.right > 0) named.add(id);
  const missed = new Set([...days.filter((d) => d.result === "lost").map((d) => d.answer), ...Object.keys(learning.cards)].filter((id) => !named.has(id)));
  const ids = Object.keys(learning.cards).sort();
  return { named, missed, reviewing: ids.filter((id) => learning.cards[id].box < LEARNED), learned: ids.filter((id) => learning.cards[id].box >= LEARNED) };
}

export interface FamilyRow {
  family: string;
  /** The family's most widely recorded bird, to show what kind of bird it is. */
  example: Bird;
  total: number;
  named: Bird[];
}

/** One row per family among `pool`, in checklist order. */
export function families(pool: Bird[], named: Set<string>): FamilyRow[] {
  const rows = new Map<string, FamilyRow>();
  for (const b of pool) {
    const row = rows.get(b.family) ?? { family: b.family, example: b, total: 0, named: [] };
    row.total++;
    if ((b.routeShare ?? 0) > (row.example.routeShare ?? 0)) row.example = b;
    if (named.has(b.id)) row.named.push(b);
    rows.set(b.family, row);
  }
  return [...rows.values()];
}

/** What the player knows so far: birds named, families met, the review list and the pairs they mix up. */
export function ProgressView({ birds, pool, days, learning, today }: Props) {
  const byId = new Map(birds.map((b) => [b.id, b]));
  const name = (id: string) => byId.get(id)?.common ?? id;
  const s = summarise(days, learning);
  const inPool = new Set(pool.map((b) => b.id));
  const namedInPool = [...s.named].filter((id) => inPool.has(id)).length;
  const rows = families(pool, s.named);
  const met = rows.filter((r) => r.named.length > 0);
  const unmet = rows.filter((r) => r.named.length === 0);
  const figures: [string, string][] = [
    ["Birds named", `${namedInPool} of ${pool.length}`],
    ["Families met", `${met.length} of ${rows.length}`],
    ["In review", String(s.reviewing.length)],
    ["Learned in review", String(s.learned.length)],
  ];
  const cards = [...s.reviewing].sort((a, b) => learning.cards[a].due.localeCompare(learning.cards[b].due) || a.localeCompare(b));
  const pairs = Object.entries(learning.pairs).sort(([a, x], [b, y]) => y.mixups - x.mixups || a.localeCompare(b));

  return (
    <article className="progress">
      <h2>Your progress</h2>
      <p className="intro">
        A bird counts as named when you solve it in the daily game or get it right in review. The daily bird is drawn from {pool.length} birds in {rows.length} families.
      </p>
      <dl className="figures">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="queue-title">
        <h3 id="queue-title">Review list</h3>
        {cards.length === 0 && s.learned.length === 0 ? (
          <p>Empty. A bird you miss in the daily game is added here.</p>
        ) : (
          <ul className="queue">
            {cards.map((id) => {
              const c = learning.cards[id];
              return (
                <li key={id}>
                  <strong>{name(id)}</strong>{" "}
                  <span>
                    {c.due <= today ? "due today" : `due ${longDay(c.due)}`}, step {c.box + 1} of {INTERVALS.length}
                  </span>
                </li>
              );
            })}
            {s.learned.map((id) => (
              <li key={id}>
                <strong>{name(id)}</strong> <span>learned</span>
              </li>
            ))}
          </ul>
        )}
        {cards.some((id) => learning.cards[id].due <= today) && (
          <p>
            <a href="#/review">Review the birds due today</a>
          </p>
        )}
      </section>

      {pairs.length > 0 && (
        <section aria-labelledby="mixed-title">
          <h3 id="mixed-title">Pairs you have mixed up</h3>
          <ul className="queue">
            {pairs.map(([key, p]) => {
              const [a, b] = pairIds(key);
              return (
                <li key={key}>
                  <strong>
                    {name(a)} and {name(b)}
                  </strong>{" "}
                  <span>
                    {p.mixups === 1 ? "once" : `${p.mixups} times`}, {p.streak >= DRILLED ? "settled by drilling" : "still to drill"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="families-title">
        <h3 id="families-title">Families</h3>
        {met.length === 0 ? (
          <p>None yet. Name a bird and its family appears here.</p>
        ) : (
          <ul className="families">
            {met.map((r) => (
              <li key={r.family}>
                <strong>{familyName(r.family)}</strong> <i>({r.family})</i>{" "}
                <span>
                  {r.named.length} of {r.total} named
                </span>
                <span className="names">{r.named.map((b) => b.common).join(", ")}</span>
              </li>
            ))}
          </ul>
        )}
        {unmet.length > 0 && (
          <details>
            <summary>
              {unmet.length} {unmet.length === 1 ? "family" : "families"} still to meet
            </summary>
            <ul className="families">
              {unmet.map((r) => (
                <li key={r.family}>
                  <strong>{familyName(r.family)}</strong> <i>({r.family})</i>{" "}
                  <span>
                    {r.total} {r.total === 1 ? "bird" : "birds"}
                    {r.total === 1 ? `: ${r.example.common}` : `, such as ${r.example.common}`}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </article>
  );
}

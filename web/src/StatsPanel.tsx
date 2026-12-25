import type { Stats } from "./progress";

/** Games played, win rate, streaks and how many guesses wins took. Numbers are text, bars are decoration. */
export function StatsPanel({ stats, highlight }: { stats: Stats; highlight?: number }) {
  const most = Math.max(1, ...stats.distribution);
  const figures: [string, string][] = [
    ["Played", String(stats.played)],
    ["Won", `${stats.winRate}%`],
    ["Streak", String(stats.streak)],
    ["Best streak", String(stats.bestStreak)],
  ];
  return (
    <section className="stats" aria-labelledby="stats-title">
      <h3 id="stats-title">Your record on this device</h3>
      <dl className="figures">
        {figures.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h4 id="dist-title">Wins by number of guesses</h4>
      <ol className="dist" aria-labelledby="dist-title">
        {stats.distribution.map((count, i) => (
          <li key={i} className={highlight === i + 1 ? "today" : undefined} aria-label={`${i + 1} ${i ? "guesses" : "guess"}: ${count} ${count === 1 ? "win" : "wins"}`}>
            <span className="n" aria-hidden="true">
              {i + 1}
            </span>
            <span className="bar" aria-hidden="true" style={{ width: `${Math.max(8, (100 * count) / most)}%` }}>
              {count}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

import type { Bird, Feedback } from "../../core/src/index";
import { MATCH_WORDS, describeTiles } from "../../core/src/describe";

const MARK = { exact: "✓", close: "≈", miss: "✕" } as const;
const ARROW = { higher: "▲", lower: "▼", same: "" } as const;

/** One guess: the bird's name and a tile per clue. Each tile says its result in words and a mark, not by colour alone. */
export function GuessRow({ n, guess, feedback }: { n: number; guess: Bird; feedback: Feedback }) {
  return (
    <li className="guess">
      <h3>
        <span className="n">{n}</span> {guess.common}
      </h3>
      <ul className="tiles">
        {describeTiles(guess, feedback).map((t) => (
          <li key={t.clue} className={`tile ${t.match}`}>
            <span className="clue">
              {t.name}
              <span className="mark" aria-hidden="true">
                {MARK[t.match]}
              </span>
              <span className="sr-only">: {MATCH_WORDS[t.match]}</span>
            </span>
            <span className="value">{t.value}</span>
            {t.hint && (
              <span className="hint">
                <span aria-hidden="true">{ARROW[t.direction ?? "same"]} </span>
                {t.hint}
              </span>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

/** The same guess as one sentence, for the screen-reader announcement. */
export function announce(guess: Bird, feedback: Feedback): string {
  const parts = describeTiles(guess, feedback).map((t) => `${t.name} ${MATCH_WORDS[t.match]}, ${t.value}${t.hint ? `, ${t.hint}` : ""}`);
  return `${guess.common}. ${parts.join(". ")}.`;
}

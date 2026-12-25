import { useState } from "react";
import { Bird, MAX_GUESSES, compare } from "../../core/src/index";
import { CLUE_HELP } from "../../core/src/describe";
import { GuessRow, announce } from "./GuessRow";
import { Result } from "./Result";
import { SearchBox } from "./SearchBox";
import type { PhotoManifest } from "./Photo";
import type { Stats } from "./progress";
import { Game as GameState, addGuess, newGame, status } from "./state";

interface Props {
  /** Every bird that may be guessed. */
  birds: Bird[];
  /** The birds the answer was drawn from. */
  pool: Bird[];
  answer: Bird;
  /** The puzzle's date. */
  date: string;
  /** Guesses already made today, when the player comes back to a saved game. */
  initial?: Bird[];
  /** Called after every guess, so the game can be saved. */
  onChange?: (game: GameState) => void;
  stats?: Stats;
  loadPhotos?: () => Promise<PhotoManifest>;
}

export function Game({ birds, pool, answer, date, initial = [], onChange, stats, loadPhotos }: Props) {
  const [game, setGame] = useState(() => initial.reduce(addGuess, newGame(answer)));
  const guess = (bird: Bird) => {
    const next = addGuess(game, bird);
    if (next === game) return;
    setGame(next);
    onChange?.(next);
  };
  const state = status(game);
  const last = game.guesses.at(-1);
  const left = MAX_GUESSES - game.guesses.length;

  return (
    <>
      <details className="help">
        <summary>How to play</summary>
        <p>
          Name the bird in {MAX_GUESSES} guesses. Each guess is graded on five clues: <span className="chip exact">✓ match</span> <span className="chip close">≈ close</span>{" "}
          <span className="chip miss">✕ no match</span>
        </p>
        <dl>
          {CLUE_HELP.map((c) => (
            <div key={c.name}>
              <dt>{c.name}</dt>
              <dd>{c.text}</dd>
            </div>
          ))}
        </dl>
      </details>

      {state === "playing" && (
        <>
          <SearchBox birds={birds} exclude={game.guesses} disabled={false} onGuess={guess} />
          <p className="count">
            {left} of {MAX_GUESSES} guesses left
          </p>
        </>
      )}

      {/* Screen readers hear each guess's result as it is made. */}
      <p className="sr-only" role="status">
        {last ? announce(last, compare(last, answer)) : ""}
      </p>

      {state !== "playing" && <Result game={game} birds={birds} pool={pool} date={date} stats={stats} loadPhotos={loadPhotos} />}

      {game.guesses.length > 0 && (
        <section aria-labelledby="guesses-title">
          <h2 id="guesses-title" className="sr-only">
            Your guesses
          </h2>
          <ol className="guesses">
            {game.guesses.map((g, i) => (
              <GuessRow key={g.id} n={i + 1} guess={g} feedback={compare(g, answer)} />
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

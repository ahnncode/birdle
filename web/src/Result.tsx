import { useMemo } from "react";
import { Bird, MAX_GUESSES, Solver, shareGrid } from "../../core/src/index";
import { describeAnswer } from "../../core/src/describe";
import { Game, feedbacks, status } from "./state";

/** Shown when the game is over: the result, the bird, what its clues mean, and the spoiler-free grid. */
export function Result({ game, birds, pool }: { game: Game; birds: Bird[]; pool: Bird[] }) {
  // Par needs every pair of birds graded, about a quarter of a second, so it waits until the game is over.
  const par = useMemo(() => new Solver(birds).pars(pool).get(game.answer.id), [birds, pool, game.answer]);
  const won = status(game) === "won";
  const answer = describeAnswer(game.answer);
  return (
    <section className="result" aria-labelledby="result-title">
      <h2 id="result-title">{won ? `Solved in ${game.guesses.length} of ${MAX_GUESSES}` : "Out of guesses"}</h2>
      {par !== undefined && <p className="par">Par for this bird is {par}.</p>}
      <p className="answer">
        {won ? "It was the " : "The bird was the "}
        <strong>{game.answer.common}</strong> <i>({game.answer.scientific})</i>
      </p>
      <dl>
        <dt>Family</dt>
        <dd>{answer.taxonomy}</dd>
        {answer.facts.map((f) => (
          <div key={f.name}>
            <dt>{f.name}</dt>
            <dd>
              {f.value}
              {f.about && <span className="about"> {f.about}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <pre className="grid" aria-label="Your result as a grid of squares">
        {shareGrid(feedbacks(game))}
      </pre>
    </section>
  );
}

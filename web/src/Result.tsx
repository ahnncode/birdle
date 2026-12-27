import { useMemo } from "react";
import { Bird, MAX_GUESSES, Solver, shareText } from "../../core/src/index";
import { describeAnswer } from "../../core/src/describe";
import { familyName } from "../../core/src/families";
import { Lesson } from "./Lesson";
import { Photo, PhotoManifest } from "./Photo";
import type { Stats } from "./progress";
import { Share } from "./Share";
import { StatsPanel } from "./StatsPanel";
import { Game, feedbacks, status } from "./state";

interface Props {
  game: Game;
  birds: Bird[];
  pool: Bird[];
  /** The puzzle's date, for the shared result. */
  date: string;
  /** The player's record, when it is being kept. */
  stats?: Stats;
  loadPhotos?: () => Promise<PhotoManifest>;
}

/** Shown when the game is over: the result, the bird and its photo, what its clues mean, the lesson, the result to share and the player's record. */
export function Result({ game, birds, pool, date, stats, loadPhotos }: Props) {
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
      <Photo bird={game.answer} load={loadPhotos} />
      <dl>
        <dt>Family</dt>
        <dd>
          {answer.taxonomy}
          <span className="about"> {familyName(game.answer.family)}</span>
        </dd>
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
      <Lesson bird={game.answer} birds={birds} loadPhotos={loadPhotos} />
      <Share text={shareText(date, feedbacks(game))} />
      {stats && <StatsPanel stats={stats} highlight={won ? game.guesses.length : undefined} />}
    </section>
  );
}

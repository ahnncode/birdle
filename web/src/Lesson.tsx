import { useMemo } from "react";
import type { Bird } from "../../core/src/index";
import { NO_DIFFERENCE, lesson } from "../../core/src/lesson";
import { Photo, PhotoManifest } from "./Photo";

/**
 * The lesson after a game: the bird's nearest relatives in the game and what the data says sets it apart from
 * each. It claims only what the dataset holds, and says so when the dataset cannot separate a pair.
 */
export function Lesson({ bird, birds, loadPhotos }: { bird: Bird; birds: Bird[]; loadPhotos?: () => Promise<PhotoManifest> }) {
  const { similar, familySize } = useMemo(() => lesson(bird, birds), [bird, birds]);
  return (
    <section className="lesson" aria-labelledby="lesson-title">
      <h3 id="lesson-title">Birds to tell it from</h3>
      {similar.length === 0 ? (
        <p>
          The {bird.common} is the only bird of its family ({bird.family}) in Birdle, so there is no close relative to compare it with.
        </p>
      ) : (
        <>
          <p className="intro">
            {similar.length === 1 ? "Its nearest relative" : "Its nearest relatives"} among the {familySize} birds of its family ({bird.family}) in Birdle, by size and bill, and how the {bird.common} differs from{" "}
            {similar.length === 1 ? "it" : "each"}.
          </p>
          <ul className="similar">
            {similar.map((s) => (
              <li key={s.bird.id}>
                <h4>
                  {s.bird.common} <i>({s.bird.scientific})</i>
                </h4>
                <Photo bird={s.bird} load={loadPhotos} small />
                {s.sameTiles && <p className="same">A guess of {s.bird.common} shows every tile green: the five clues cannot tell these two apart.</p>}
                {s.differences.length ? (
                  <>
                    <p className="lead">The {bird.common} against the {s.bird.common}:</p>
                    <ul>
                      {s.differences.map((d) => (
                        <li key={d.trait}>{d.text}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>{NO_DIFFERENCE}</p>
                )}
              </li>
            ))}
          </ul>
          <p className="caveat">Figures are species averages, and habits describe each species across its whole range. Birdle has no plumage or voice data yet, so these are not the only ways to tell them apart.</p>
        </>
      )}
    </section>
  );
}

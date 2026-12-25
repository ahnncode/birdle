import { useEffect, useState } from "react";
import meta from "../../data/birds.meta.json";
import { birds } from "../../core/src/dataset";
import { PhotoManifest, loadPhotos } from "./Photo";

const sources = meta.sources.filter((s, i, all) => all.findIndex((o) => o.citation === s.citation) === i);
const LICENCE_NAMES: Record<string, string> = { "CC0-1.0": "CC0 1.0, public domain dedication", "CC-BY-4.0": "CC BY 4.0, Creative Commons Attribution" };
const commonName = new Map(birds.map((b) => [b.id, b.common]));

/** Everything the game is built from, with the credit each licence asks for. Built from the dataset's own metadata. */
export function Credits({ load = loadPhotos }: { load?: () => Promise<PhotoManifest> }) {
  const [photos, setPhotos] = useState<PhotoManifest>();
  useEffect(() => {
    let live = true;
    load().then(
      (m) => live && setPhotos(m),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [load]);

  return (
    <article className="credits">
      <h2>Credits</h2>
      <p>Birdle is built on open data and openly licensed photos. Thank you to the people who made them.</p>

      <h3>Bird data</h3>
      <ul>
        {sources.map((s) => (
          <li key={s.id}>
            {s.citation} Licence: <a href={s.licenceUrl}>{LICENCE_NAMES[s.licence] ?? s.licence}</a>.
          </li>
        ))}
      </ul>
      <p>
        <strong>Changes we made:</strong> {meta.changesMade} The plain-language names for habitats and diets are ours.
      </p>

      <h3>Photos</h3>
      {photos ? (
        <>
          <p>
            Photos come from <a href={photos.sourceUrl}>{photos.sourceName}</a> (list made {photos.retrieved}). {photos.note} Birdle is not affiliated with or endorsed by{" "}
            {photos.sourceName}.
          </p>
          <ul className="photo-credits">
            {photos.photos.map((p) => (
              <li key={p.id}>
                <a href={p.page}>{commonName.get(p.id) ?? p.id}</a>: {p.credit}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Loading photo credits…</p>
      )}

      <h3>The game</h3>
      <p>
        Built by Paul with Claude (Anthropic) as a coding collaborator. Source code: <a href="https://github.com/ahnncode/birdle">github.com/ahnncode/birdle</a>.
      </p>
    </article>
  );
}

import { useEffect, useState } from "react";
import type { Bird } from "../../core/src/index";

export interface PhotoEntry {
  id: string;
  photoId: number;
  url: string;
  width: number;
  height: number;
  licence: string;
  credit: string;
  page: string;
}

export interface PhotoManifest {
  sourceName: string;
  sourceUrl: string;
  retrieved: string;
  note: string;
  missing: string[];
  photos: PhotoEntry[];
}

/** The photo list is big and only needed once a game is over, so it loads on demand, in its own file. */
export const loadPhotos = (): Promise<PhotoManifest> => import("../../data/photos.json").then((m) => m.default as PhotoManifest);

/**
 * The bird's photo with its credit. The credit is part of the figure, so the photo is never shown without it.
 * Shows nothing if the bird has no photo or the image does not load. `alt` replaces the bird's name where naming it would give a quiz away.
 */
export function Photo({ bird, load = loadPhotos, alt = bird.common, small = false }: { bird: Bird; load?: () => Promise<PhotoManifest>; /** Words for the image. A quiz passes words that do not name the bird. */ alt?: string; small?: boolean }) {
  const [photo, setPhoto] = useState<PhotoEntry>();
  const [manifest, setManifest] = useState<PhotoManifest>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    load().then(
      (m) => {
        if (!live) return;
        setManifest(m);
        setPhoto(m.photos.find((p) => p.id === bird.id));
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [bird.id, load]);

  if (!photo || !manifest || failed) return null;
  return (
    <figure className={small ? "photo small" : "photo"}>
      <img src={photo.url} alt={alt} width={photo.width} height={photo.height} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      <figcaption>
        Photo: {photo.credit}, via <a href={photo.page}>{manifest.sourceName}</a>. The licence is linked from the photo's page.
      </figcaption>
    </figure>
  );
}

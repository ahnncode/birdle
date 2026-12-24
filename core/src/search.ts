/** Finding a bird from what a player types. Shared by the terminal game and the web app's search box. */
import type { Bird } from "./index";

/** Lower case, no apostrophes, anything else that is not a letter or digit becomes a space. "Wilson's Snipe" -> "wilsons snipe". */
export function normalise(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** 0 = the exact name, 1 = the query is whole words of the name, 2 = its words start words of the name, 3 = it is inside a word, -1 = no fit. */
function rank(q: string, query: string, b: Bird): number {
  const name = normalise(b.common);
  if (name === q || b.scientific.toLowerCase() === query.trim().toLowerCase()) return 0;
  if (` ${name} `.includes(` ${q} `)) return 1;
  if (` ${name}`.includes(` ${q}`)) return 2;
  // "amer rob" for American Robin: every typed word starts a different word of the name.
  const words = name.split(" ");
  if (q.split(" ").every((part) => { const i = words.findIndex((w) => w.startsWith(part)); if (i >= 0) words.splice(i, 1); return i >= 0; })) return 2;
  return name.includes(q) ? 3 : -1;
}

/**
 * Birds whose name fits the query, best first: the exact name, then names with the query as whole words
 * ("crow" finds American Crow before White-crowned Sparrow), then names where it starts a word, then names
 * that merely contain it. Within each group the checklist order is kept.
 */
export function searchBirds(query: string, birds: Bird[], limit = Infinity): Bird[] {
  const q = normalise(query);
  if (!q) return [];
  const groups: Bird[][] = [[], [], [], []];
  for (const b of birds) {
    const r = rank(q, query, b);
    if (r >= 0) groups[r].push(b);
  }
  return groups.flat().slice(0, limit);
}

export type Lookup = { kind: "found"; bird: Bird } | { kind: "ambiguous"; options: Bird[] } | { kind: "none" };

/** Settle on one bird: its full name, or a part of a name that fits one bird better than any other. */
export function findBird(query: string, birds: Bird[]): Lookup {
  const q = normalise(query);
  const matches = searchBirds(query, birds);
  if (!matches.length) return { kind: "none" };
  const best = rank(q, query, matches[0]);
  const options = matches.filter((b) => rank(q, query, b) === best);
  return options.length === 1 ? { kind: "found", bird: options[0] } : { kind: "ambiguous", options };
}

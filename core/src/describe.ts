/** The words shown for a guess and for the answer. Shared by the terminal game and the web app, so both teach the same thing. */
import { Bird, Direction, Feedback, Match, tiles } from "./index";
import { DIETS, HABITATS, formatMass } from "./dataset";

export interface TileText {
  clue: "taxonomy" | "size" | "bill" | "habitat" | "diet" | "colors";
  /** The clue's name: "Family", "Size". */
  name: string;
  match: Match;
  /** The guess's own value: "843 g", "same family (Corvidae)", "Wetland". Never the answer's. */
  value: string;
  /** For size and bill: which way the answer lies. */
  direction?: Direction;
  /** "the answer is heavier", or "" when there is no direction to give. */
  hint: string;
}

export const CLUE_NAMES = { taxonomy: "Family", size: "Size", bill: "Bill", habitat: "Habitat", diet: "Diet", colors: "Colours" } as const;
export const MATCH_WORDS = { exact: "match", close: "close", miss: "no match" } as const;

const genus = (b: Bird) => b.scientific.split(" ")[0];

const towards = (d: Direction | undefined, up: string, down: string) => (d === "higher" ? `the answer is ${up}` : d === "lower" ? `the answer is ${down}` : "");

/** One entry per tile of a guess, in display order. */
export function describeTiles(guess: Bird, f: Feedback): TileText[] {
  const taxonomy =
    f.taxonomy === "exact" ? `same genus (${genus(guess)})` : f.taxonomy === "close" ? `same family (${guess.family})` : f.sameOrder ? `same order (${guess.order}), different family` : "different order";
  const value = {
    taxonomy,
    size: formatMass(guess.massG),
    bill: `${Math.round(guess.beakMm)} mm`,
    habitat: HABITATS[guess.habitat].label,
    diet: DIETS[guess.diet].label,
    colors: (guess.colors ?? []).join(", "),
  };
  return tiles(f).map((t) => ({
    clue: t.clue,
    name: CLUE_NAMES[t.clue],
    match: t.match,
    value: value[t.clue],
    direction: t.direction,
    hint: t.clue === "size" ? towards(t.direction, "heavier", "lighter") : t.clue === "bill" ? towards(t.direction, "longer", "shorter") : "",
  }));
}

export interface AnswerText {
  title: string;
  taxonomy: string;
  facts: { name: string; value: string; about: string }[];
}

/** What the player reads when the game ends: the bird and what its clues mean. */
export function describeAnswer(answer: Bird): AnswerText {
  return {
    title: `${answer.common} (${answer.scientific})`,
    taxonomy: `${answer.family}, ${answer.order}`,
    facts: [
      { name: "Size", value: `${formatMass(answer.massG)}, bill ${Math.round(answer.beakMm)} mm`, about: "" },
      { name: "Habitat", value: HABITATS[answer.habitat].label, about: HABITATS[answer.habitat].about },
      { name: "Diet", value: DIETS[answer.diet].label, about: DIETS[answer.diet].about },
    ],
  };
}

/** How to read the clues. */
export const CLUE_HELP: { name: string; text: string }[] = [
  { name: "Family", text: "Green for the same genus, yellow for the same family." },
  { name: "Size", text: "Body mass. Green within a quarter, yellow within double. The arrow points to the answer." },
  { name: "Bill", text: "Bill length. Green within a tenth, yellow within half. The arrow points to the answer." },
  { name: "Habitat", text: "The habitat the bird uses most." },
  { name: "Diet", text: "What most of its food is." },
];

/** Credit lines built from the dataset's metadata, so every place the data appears can show the attribution its sources require. */
export function creditLines(meta: { sources: { licence: string; citation: string }[]; changesMade: string }): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const s of meta.sources) {
    if (seen.has(s.citation)) continue;
    seen.add(s.citation);
    lines.push(`${s.citation} Licence: ${s.licence}.`);
  }
  lines.push(`Changes made: ${meta.changesMade}`);
  return lines;
}

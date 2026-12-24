/** The command-line game. Everything here is plain functions over text, so the tests can play whole games without a terminal. */
import { Bird, Feedback, MAX_GUESSES, Solver, compare, remaining, shareGrid, tiles } from "../core/src/index";
import { DIETS, HABITATS, formatMass } from "../core/src/dataset";

const SQUARE = { exact: "🟩", close: "🟨", miss: "⬛" } as const;

/** Lower case, no apostrophes, anything else that is not a letter or digit becomes a space. "Wilson's Snipe" -> "wilsons snipe". */
export function normalise(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export type Lookup = { kind: "found"; bird: Bird } | { kind: "ambiguous"; options: Bird[] } | { kind: "none" };

/** Find a bird by what the player typed: its full name, or any part of the name that fits only one bird. */
export function findBird(query: string, birds: Bird[]): Lookup {
  const q = normalise(query);
  if (!q) return { kind: "none" };
  const exact = birds.find((b) => normalise(b.common) === q || b.scientific.toLowerCase() === query.trim().toLowerCase());
  if (exact) return { kind: "found", bird: exact };
  const options = birds.filter((b) => ` ${normalise(b.common)}`.includes(` ${q}`));
  const loose = options.length ? options : birds.filter((b) => normalise(b.common).includes(q));
  if (loose.length === 1) return { kind: "found", bird: loose[0] };
  return loose.length ? { kind: "ambiguous", options: loose } : { kind: "none" };
}

const genus = (b: Bird) => b.scientific.split(" ")[0];

/** The lines shown for one guess: the bird, then one line per clue saying what matched and which way to go. */
export function describeGuess(n: number, guess: Bird, f: Feedback): string[] {
  const taxonomy =
    f.taxonomy === "exact" ? `same genus (${genus(guess)})` : f.taxonomy === "close" ? `same family (${guess.family})` : f.sameOrder ? `same order (${guess.order}), different family` : "different order";
  const arrow = (d: Feedback["sizeDirection"], up: string, down: string) => (d === "same" ? "" : d === "higher" ? `  ▲ the answer is ${up}` : `  ▼ the answer is ${down}`);
  const text: Record<string, string> = {
    taxonomy,
    size: `${formatMass(guess.massG)}${arrow(f.sizeDirection, "heavier", "lighter")}`,
    bill: `${Math.round(guess.beakMm)} mm${arrow(f.billDirection, "longer", "shorter")}`,
    habitat: HABITATS[guess.habitat].label,
    diet: DIETS[guess.diet].label,
    colors: (guess.colors ?? []).join(", "),
  };
  const name = { taxonomy: "Family", size: "Size", bill: "Bill", habitat: "Habitat", diet: "Diet", colors: "Colours" } as const;
  return [`${n}. ${guess.common}`, ...tiles(f).map((t) => `   ${SQUARE[t.match]} ${name[t.clue].padEnd(8)}${text[t.clue]}`)];
}

/** What the player sees when the game ends: the bird and what its clues mean. */
export function describeAnswer(answer: Bird): string[] {
  return [
    `${answer.common} (${answer.scientific})`,
    `   ${answer.family}, ${answer.order}`,
    `   Size     ${formatMass(answer.massG)}, bill ${Math.round(answer.beakMm)} mm`,
    `   Habitat  ${HABITATS[answer.habitat].label}. ${HABITATS[answer.habitat].about}`,
    `   Diet     ${DIETS[answer.diet].label}. ${DIETS[answer.diet].about}`,
  ];
}

export const HELP = [
  `Name the bird in ${MAX_GUESSES} guesses. Type a bird's name, or part of it.`,
  "Each guess is graded on five clues: 🟩 match, 🟨 close, ⬛ no match.",
  "   Family   🟩 same genus, 🟨 same family",
  "   Size     body mass. 🟩 within a quarter, 🟨 within double. The arrow points to the answer",
  "   Bill     bill length. 🟩 within a tenth, 🟨 within half. The arrow points to the answer",
  "   Habitat  the habitat the bird uses most",
  "   Diet     what most of its food is",
  "Commands: hint (the most informative guess), left (birds still possible), credits, help, quit.",
];

export interface GameOptions {
  /** Every bird that may be guessed. */
  birds: Bird[];
  /** The birds the answer was drawn from. Hints and the count of birds left stay within it. */
  pool: Bird[];
  answer: Bird;
  solver: Solver;
  /** Par for the answer, shown at the end. */
  par: number;
  /** Lines for the `credits` command and the end of the game. */
  credits: string[];
  /** Resolves with the player's next line, or null when input ends. */
  ask: (prompt: string) => Promise<string | null>;
  write: (line: string) => void;
}

export interface GameResult {
  outcome: "won" | "lost" | "quit";
  guesses: Bird[];
}

/** Play one game to the end. */
export async function playGame({ birds, pool, answer, solver, par, credits, ask, write }: GameOptions): Promise<GameResult> {
  const history: { guess: Bird; feedback: Feedback }[] = [];
  const finish = (outcome: GameResult["outcome"]): GameResult => {
    if (outcome !== "quit") {
      write("");
      write(outcome === "won" ? `Solved in ${history.length} of ${MAX_GUESSES}. Par was ${par}.` : `Out of guesses. Par was ${par}.`);
      write("");
      describeAnswer(answer).forEach(write);
      write("");
      write(shareGrid(history.map((h) => h.feedback)));
      write("");
      credits.forEach(write);
    }
    return { outcome, guesses: history.map((h) => h.guess) };
  };

  HELP.slice(0, 2).forEach(write);
  write('Type "help" for the clues and commands.');
  while (history.length < MAX_GUESSES) {
    const line = await ask(`\nGuess ${history.length + 1} of ${MAX_GUESSES}> `);
    if (line === null) return finish("quit");
    const command = line.trim().toLowerCase();
    if (!command) continue;
    if (command === "quit" || command === "exit") return finish("quit");
    if (command === "help") {
      HELP.forEach(write);
      continue;
    }
    if (command === "credits") {
      credits.forEach(write);
      continue;
    }
    const left = remaining(pool, history);
    if (command === "left") {
      write(left.length === 1 ? "1 bird is still possible." : `${left.length} birds are still possible.`);
      if (left.length <= 25) write(left.map((b) => b.common).join(", "));
      continue;
    }
    if (command === "hint") {
      const best = solver.bestGuess(left);
      write(left.length === 1 ? `Only one bird fits: ${best.bird.common}.` : `${left.length} birds are still possible. The most informative guess is ${best.bird.common} (${best.bits.toFixed(1)} bits).`);
      continue;
    }
    const found = findBird(line, birds);
    if (found.kind === "none") {
      write(`No bird matches "${line.trim()}". Try part of a name, such as "warbler".`);
      continue;
    }
    if (found.kind === "ambiguous") {
      const shown = found.options.slice(0, 12).map((b) => b.common);
      write(`${found.options.length} birds match: ${shown.join(", ")}${found.options.length > shown.length ? ", ..." : ""}. Type more of the name.`);
      continue;
    }
    if (history.some((h) => h.guess.id === found.bird.id)) {
      write(`You already guessed ${found.bird.common}.`);
      continue;
    }
    const feedback = compare(found.bird, answer);
    history.push({ guess: found.bird, feedback });
    describeGuess(history.length, found.bird, feedback).forEach(write);
    if (feedback.solved) return finish("won");
  }
  return finish("lost");
}

/** Credit lines built from the dataset's metadata, so the game shows the attribution its sources require. */
export function creditLines(meta: { sources: { title: string; licence: string; citation: string }[]; changesMade: string }): string[] {
  const seen = new Set<string>();
  const lines = ["Data credits:"];
  for (const s of meta.sources) {
    if (seen.has(s.citation)) continue;
    seen.add(s.citation);
    lines.push(`   ${s.citation} Licence: ${s.licence}.`);
  }
  lines.push(`   Changes made: ${meta.changesMade}`);
  return lines;
}

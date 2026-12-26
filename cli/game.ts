/** The command-line game. Everything here is plain functions over text, so the tests can play whole games without a terminal. */
import { Bird, Feedback, MAX_GUESSES, Solver, compare, remaining, shareGrid } from "../core/src/index";
import { CLUE_HELP, creditLines, describeAnswer, describeTiles } from "../core/src/describe";
import { NO_DIFFERENCE, lesson } from "../core/src/lesson";
import { findBird } from "../core/src/search";

const SQUARE = { exact: "🟩", close: "🟨", miss: "⬛" } as const;

/** The lines shown for one guess: the bird, then one line per clue saying what matched and which way to go. */
export function guessLines(n: number, guess: Bird, f: Feedback): string[] {
  const arrow = { higher: "▲", lower: "▼", same: "" } as const;
  return [
    `${n}. ${guess.common}`,
    ...describeTiles(guess, f).map((t) => `   ${SQUARE[t.match]} ${t.name.padEnd(8)}${t.value}${t.hint ? `  ${arrow[t.direction ?? "same"]} ${t.hint}` : ""}`),
  ];
}

/** What the player sees when the game ends. */
export function answerLines(answer: Bird): string[] {
  const a = describeAnswer(answer);
  return [a.title, `   ${a.taxonomy}`, ...a.facts.map((f) => `   ${f.name.padEnd(9)}${f.value}${f.about ? `. ${f.about}` : ""}`)];
}

/** The lesson: the answer's nearest relatives and what the data says sets it apart from each. */
export function lessonLines(answer: Bird, birds: Bird[]): string[] {
  const { similar } = lesson(answer, birds);
  if (!similar.length) return [`The ${answer.common} is the only bird of its family (${answer.family}) in Birdle.`];
  return [
    "Birds to tell it from, and how it differs from each:",
    ...similar.flatMap((s) => [
      `   ${s.bird.common} (${s.bird.scientific})${s.sameTiles ? ". The five clues cannot tell these two apart" : ""}`,
      ...(s.differences.length ? s.differences.map((d) => `      ${d.text}`) : [`      ${NO_DIFFERENCE}`]),
    ]),
  ];
}

export const HELP = [
  `Name the bird in ${MAX_GUESSES} guesses. Type a bird's name, or part of it.`,
  "Each guess is graded on five clues: 🟩 match, 🟨 close, ⬛ no match.",
  ...CLUE_HELP.map((c) => `   ${c.name.padEnd(9)}${c.text}`),
  "Commands: hint (the most informative guess), left (birds still possible), credits, help, quit.",
];

/** Credits as the terminal shows them. */
export const creditText = (meta: Parameters<typeof creditLines>[0]) => ["Data credits:", ...creditLines(meta).map((l) => `   ${l}`)];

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
      answerLines(answer).forEach(write);
      write("");
      lessonLines(answer, birds).forEach(write);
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
    guessLines(history.length, found.bird, feedback).forEach(write);
    if (feedback.solved) return finish("won");
  }
  return finish("lost");
}

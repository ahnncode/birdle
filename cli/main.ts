// Birdle in a terminal: npm run play -- [--date 2026-12-25] [--tier backyard|regional|expert|all] [--random]
import { createInterface } from "node:readline";
import meta from "../data/birds.meta.json";
import { Solver, dailyBird } from "../core/src/index";
import { birds, inTiers } from "../core/src/dataset";
import { Args, USAGE, parseArgs } from "./args";
import { creditLines, playGame } from "./game";

async function main(): Promise<number> {
  let args: Args;
  try {
    args = parseArgs(process.argv.slice(2), new Date().toISOString().slice(0, 10));
  } catch (e) {
    console.error(`${(e as Error).message}\n\n${USAGE}`);
    return 2;
  }
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  const pool = inTiers(birds, args.tiers);
  const answer = args.random ? pool[Math.floor(Math.random() * pool.length)] : dailyBird(pool, args.date);
  const solver = new Solver(birds);
  const par = solver.pars().get(answer.id)!;

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  // Lines are queued so that piped input is not lost while the game is busy between questions.
  const queue: string[] = [];
  let waiting: ((line: string | null) => void) | null = null;
  let closed = false;
  rl.on("line", (line) => (waiting ? (waiting(line), (waiting = null)) : queue.push(line)));
  rl.on("close", () => {
    closed = true;
    waiting?.(null);
  });
  const ask = (prompt: string) =>
    new Promise<string | null>((resolve) => {
      process.stdout.write(prompt);
      if (queue.length) resolve(queue.shift()!);
      else if (closed) resolve(null);
      else waiting = resolve;
    });

  console.log(`Birdle, ${args.random ? "a random bird" : args.date}. ${pool.length} birds could be the answer.`);
  await playGame({ birds, pool, answer, solver, par, credits: creditLines(meta), ask, write: (line) => console.log(line) });
  rl.close();
  return 0;
}

main().then((code) => (process.exitCode = code));

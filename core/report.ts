// Prints how hard the current bird list is: best opening guesses and the spread of pars, for the whole list and per tier.
import { Solver } from "./src/index";
import { birds, inTiers } from "./src/dataset";

const solver = new Solver(birds);
console.log(`${birds.length} birds, ${Math.log2(birds.length).toFixed(2)} bits to identify one\n`);
console.log("Best opening guesses:");
const openers = birds.map((b) => ({ name: b.common, bits: solver.expectedBits(b, birds) })).sort((a, b) => b.bits - a.bits);
for (const o of openers.slice(0, 5)) console.log(`  ${o.bits.toFixed(2)} bits  ${o.name}`);

const pools = [
  ["all birds", birds],
  ["backyard", inTiers(birds, ["backyard"])],
  ["backyard and regional", inTiers(birds, ["backyard", "regional"])],
] as const;
for (const [name, pool] of pools) {
  const spread = new Map<number, number>();
  for (const p of solver.pars([...pool]).values()) spread.set(p, (spread.get(p) ?? 0) + 1);
  console.log(`\nPar when the answer is among ${name} (${pool.length} birds, greedy solver):`);
  for (const [p, n] of [...spread].sort((a, b) => a[0] - b[0])) console.log(`  ${p} guesses: ${n} birds`);
}

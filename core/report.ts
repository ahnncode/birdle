// Prints how hard the current bird list is: best opening guesses and the spread of pars.
import birdsJson from "../data/seed/birds.json";
import { Bird, expectedBits, par } from "./src/index";

const birds = birdsJson as Bird[];
const openers = birds.map((b) => ({ name: b.common, bits: expectedBits(b, birds) })).sort((a, b) => b.bits - a.bits);
console.log(`${birds.length} birds, ${Math.log2(birds.length).toFixed(2)} bits to identify one\n`);
console.log("Best opening guesses:");
for (const o of openers.slice(0, 5)) console.log(`  ${o.bits.toFixed(2)} bits  ${o.name}`);
const pars = new Map<number, number>();
for (const b of birds) pars.set(par(birds, b), (pars.get(par(birds, b)) ?? 0) + 1);
console.log("\nPar distribution (greedy solver):");
for (const [p, n] of [...pars].sort((a, b) => a[0] - b[0])) console.log(`  ${p} guesses: ${n} birds`);

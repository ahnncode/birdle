/** Command-line options for the terminal game. */
import type { Tier } from "../core/src/index";

export const USAGE = `Usage: npm run play -- [options]
  --date YYYY-MM-DD   play that day's bird (default: today, UTC)
  --tier NAME         which birds can be the answer: backyard, regional, expert or all
                      (default: backyard and regional). Any bird can be guessed
  --random            a random bird instead of the daily one
  --help              show this`;

export interface Args {
  date: string;
  tiers: Tier[];
  random: boolean;
  help: boolean;
}

export function parseArgs(argv: string[], today: string): Args {
  const args: Args = { date: today, tiers: ["backyard", "regional"], random: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--random") args.random = true;
    else if (a === "--date") {
      const v = argv[++i] ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new Error(`--date needs a date like 2026-12-25, got "${v}"`);
      args.date = v;
    } else if (a === "--tier") {
      const v = argv[++i] ?? "";
      if (v === "all") args.tiers = ["backyard", "regional", "expert"];
      else if (v === "backyard" || v === "regional" || v === "expert") args.tiers = [v];
      else throw new Error(`--tier needs backyard, regional, expert or all, got "${v}"`);
    } else throw new Error(`Unknown option "${a}"`);
  }
  return args;
}

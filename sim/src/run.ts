// Caedes Row simulator command. Created by Kymarli Fisher.
// Usage: npm run sim -- [rituals=10000] [seed=1]
// Prints the report and writes every ritual to sim/out/ for the Python analysis (D-16).
import { mkdirSync, writeFileSync } from "node:fs";
import { runAiLadder, runTournament, summarize, toMarkdown } from "./report";

const rituals = Number(process.argv[2] ?? 10000);
const seed = Number(process.argv[3] ?? 1);
const started = Date.now();
const records = runTournament(rituals, seed);
const summary = summarize(records);
// D-48, D-73: 2,000 rituals for each AI level against the one below.
const ladder = runAiLadder(2000, seed);
const seconds = ((Date.now() - started) / 1000).toFixed(1);

const outDir = new URL("../out/", import.meta.url);
mkdirSync(outDir, { recursive: true });
const name = `run-${rituals}-seed${seed}`;
writeFileSync(
  new URL(`${name}.jsonl`, outDir),
  records.map((r) => JSON.stringify(r)).join("\n") + "\n",
);
writeFileSync(
  new URL(`${name}.summary.json`, outDir),
  JSON.stringify({ ...summary, ladder }, null, 2),
);

console.log(toMarkdown(summary, ladder));
console.log(
  `\n${rituals} rituals in ${seconds} s. Records: sim/out/${name}.jsonl`,
);

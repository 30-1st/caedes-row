// Caedes Row, created by Kymarli Fisher.
// Push a simulator run's numbers to the dev eval_notes table (D-13, D-14).
// Usage: npm run eval:push -- sim/out/run-10000-seed7.summary.json run-04-seed7
// Reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment (.env, never committed).
// Refuses the live project: eval data stays in dev (D-92).
import { readFileSync } from "node:fs";
import { passLines, type Ladder, type Summary } from "../sim/src/report";

const LIVE_PROJECT = "wuoubqfursqwbeyzwboh";

const [file, run] = process.argv.slice(2);
if (!file || !run) {
  console.error("Usage: npm run eval:push -- <summary.json> <run name>");
  process.exit(1);
}
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for the dev project in .env.",
  );
  process.exit(1);
}
if (url.includes(LIVE_PROJECT)) {
  console.error("Refusing: eval notes go to the dev project only (D-92).");
  process.exit(1);
}

const data = JSON.parse(readFileSync(file, "utf8")) as Summary & {
  ladder?: Ladder;
};
const rows = [
  ...passLines(data, data.ladder ?? []).map((p) => ({
    run,
    measure: `pass line: ${p.line}`,
    value: null,
    pass: p.pass,
    details: { result: p.value },
  })),
  {
    run,
    measure: "hunter ritual win %",
    value: data.hunterRitualWinPct,
    pass: null,
    details: {},
  },
  {
    run,
    measure: "round-1 loser comeback %",
    value: data.round1LoserComebackPct,
    pass: null,
    details: {},
  },
  {
    run,
    measure: "windows per round",
    value: data.avgWindowsPerRound,
    pass: null,
    details: {},
  },
  {
    run,
    measure: "lineage win %",
    value: null,
    pass: null,
    details: data.lineageWinPct,
  },
  {
    run,
    measure: "class win %",
    value: null,
    pass: null,
    details: data.classWinPct,
  },
  {
    run,
    measure: "bot style win %",
    value: null,
    pass: null,
    details: data.styleWinPct,
  },
];

const projectUrl: string = url;
const serviceKey: string = key;

async function main(): Promise<void> {
  const res = await fetch(
    `${projectUrl}/rest/v1/eval_notes?on_conflict=run,measure`,
    {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(rows),
    },
  );
  if (!res.ok) {
    console.error(`Push failed: HTTP ${res.status} ${await res.text()}`);
    process.exit(1);
  }
  console.log(`Pushed ${rows.length} rows for ${run} to eval_notes (dev).`);
}

void main();

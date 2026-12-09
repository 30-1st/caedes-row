// Caedes Row simulator: tournament and report against the D-73 pass lines. Created by Kymarli Fisher.
import {
  DEFAULT_CONFIG,
  LINEAGES,
  seededRandom,
  type ClassId,
  type Lineage,
  type RulesConfig,
} from "../../packages/rules/src/index";
import { AI_LEVELS, BOT_STYLES, type AiLevel, type BotStyle } from "./bots";
import { drawPair, playRitual, type RitualRecord } from "./ritual";

/**
 * Every style meets every style, the same number of times, with player a and b alternating so the
 * role locks spread evenly (D-70: about 10,000 rituals per tuning round).
 */
export function runTournament(
  rituals: number,
  seed: number,
  styles: readonly BotStyle[] = BOT_STYLES,
  cfg: RulesConfig = DEFAULT_CONFIG,
): RitualRecord[] {
  const rand = seededRandom(seed);
  const pairs: [BotStyle, BotStyle][] = [];
  for (const x of styles) for (const y of styles) pairs.push([x, y]);
  const out: RitualRecord[] = [];
  for (let i = 0; i < rituals; i++) {
    const [x, y] = pairs[i % pairs.length] as [BotStyle, BotStyle];
    out.push(playRitual(x, y, rand, i, drawPair(rand), cfg));
  }
  return out;
}

/**
 * D-48, D-73: each AI level against the one below, `rituals` times per pair, players alternating.
 * Returns the upper level's ritual win rate for each pair.
 */
export function runAiLadder(
  rituals: number,
  seed: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): { pair: string; upperWinPct: number }[] {
  const rand = seededRandom(seed);
  const out: { pair: string; upperWinPct: number }[] = [];
  for (let k = 1; k < AI_LEVELS.length; k++) {
    const upper = AI_LEVELS[k] as AiLevel;
    const lower = AI_LEVELS[k - 1] as AiLevel;
    let won = 0;
    for (let i = 0; i < rituals; i++) {
      const upperIsA = i % 2 === 0;
      const r = playRitual(
        upperIsA ? upper : lower,
        upperIsA ? lower : upper,
        rand,
        i,
        drawPair(rand),
        cfg,
      );
      const winnerStyle = r.winner === "hunter" ? r.hunterBot : r.huntedBot;
      if (winnerStyle === upper) won++;
    }
    out.push({
      pair: `${upper} vs ${lower}`,
      upperWinPct: (100 * won) / rituals,
    });
  }
  return out;
}

const pct = (n: number, d: number) => (d === 0 ? NaN : (100 * n) / d);
const fmt = (v: number) => (Number.isNaN(v) ? "n/a" : `${v.toFixed(1)}%`);
const avg = (xs: number[]) =>
  xs.length === 0 ? NaN : xs.reduce((a, b) => a + b, 0) / xs.length;

export interface Summary {
  readonly rituals: number;
  readonly hunterRitualWinPct: number;
  readonly hunterRitualWinPctRandomMirror: number;
  readonly hunterRoundWinPct: number;
  /** D-59, D-73: hunter round wins on each designed obstacle configuration. */
  readonly configHunterRoundPct: Record<string, number>;
  readonly lineageWinPct: Record<Lineage, number>;
  readonly classWinPct: Record<string, number>;
  readonly styleWinPct: Record<BotStyle, number>;
  readonly headToHead: Record<string, number>;
  readonly round1LoserComebackPct: number;
  readonly avgRounds: number;
  readonly avgWindowsPerRound: number;
  readonly hitPct: number;
  readonly whiffPct: number;
  readonly hunterRoundWinByLength: Record<string, number>;
  readonly avgSecondsToFirstHunterKill: number;
  readonly hunterTraceFailsPerRound: number;
  readonly huntedTraceFailsPerRound: number;
  /** Share of chase time with someone tracing, when no window can open. */
  readonly tracingSharePct: number;
  /** Late switches that ran out the window, per round (D-38). */
  readonly timeoutsPerRound: number;
}

export type Ladder = readonly { pair: string; upperWinPct: number }[];

/** Turn ritual records into the numbers the eval journal tracks (D-13, D-73, R-3). */
export function summarize(records: readonly RitualRecord[]): Summary {
  const rounds = records.flatMap((r) => r.rounds);
  const hunterWins = records.filter((r) => r.winner === "hunter").length;
  const mirror = records.filter(
    (r) => r.hunterBot === "random" && r.huntedBot === "random",
  );

  const lineageWinPct = {} as Record<Lineage, number>;
  for (const l of LINEAGES) {
    let played = 0;
    let won = 0;
    for (const r of records) {
      if (r.hunter.lineage === l) {
        played++;
        if (r.winner === "hunter") won++;
      }
      if (r.hunted.lineage === l) {
        played++;
        if (r.winner === "hunted") won++;
      }
    }
    lineageWinPct[l] = pct(won, played);
  }

  const classWinPct: Record<string, number> = {};
  const classes = new Set<ClassId>(
    records.flatMap((r) => [r.hunter.classId, r.hunted.classId]),
  );
  for (const c of classes) {
    let played = 0;
    let won = 0;
    for (const r of records) {
      if (r.hunter.classId === c) {
        played++;
        if (r.winner === "hunter") won++;
      }
      if (r.hunted.classId === c) {
        played++;
        if (r.winner === "hunted") won++;
      }
    }
    classWinPct[c] = pct(won, played);
  }

  const styleWinPct = {} as Record<BotStyle, number>;
  const headToHead: Record<string, number> = {};
  for (const x of BOT_STYLES) {
    let played = 0;
    let won = 0;
    for (const y of BOT_STYLES) {
      if (x === y) continue;
      let p = 0;
      let w = 0;
      for (const r of records) {
        if (r.hunterBot === x && r.huntedBot === y) {
          p++;
          if (r.winner === "hunter") w++;
        }
        if (r.huntedBot === x && r.hunterBot === y) {
          p++;
          if (r.winner === "hunted") w++;
        }
      }
      headToHead[`${x} vs ${y}`] = pct(w, p);
      played += p;
      won += w;
    }
    styleWinPct[x] = pct(won, played);
  }

  let r1Losers = 0;
  let comebacks = 0;
  for (const r of records) {
    const first = r.rounds[0];
    if (!first) continue;
    r1Losers++;
    if (first.winner !== r.winner) comebacks++;
  }

  const buckets: Record<string, [number, number]> = {};
  for (const rd of rounds) {
    const lo = Math.floor(rd.lengthS / 15) * 15;
    const key = `${lo}-${lo + 14} s`;
    const b = (buckets[key] ??= [0, 0]);
    b[1]++;
    if (rd.winner === "hunter") b[0]++;
  }
  const hunterRoundWinByLength: Record<string, number> = {};
  for (const [k, [w, n]] of Object.entries(buckets).sort())
    hunterRoundWinByLength[`${k} (${n} rounds)`] = pct(w, n);

  const windows = rounds.reduce((a, r) => a + r.stats.windows, 0);
  const hits = rounds.reduce((a, r) => a + r.stats.hits, 0);
  const whiffs = rounds.reduce((a, r) => a + r.stats.whiffs, 0);

  return {
    rituals: records.length,
    hunterRitualWinPct: pct(hunterWins, records.length),
    hunterRitualWinPctRandomMirror: pct(
      mirror.filter((r) => r.winner === "hunter").length,
      mirror.length,
    ),
    configHunterRoundPct: Object.fromEntries(
      [...new Set(rounds.map((r) => r.configuration))].sort().map((id) => {
        const on = rounds.filter((r) => r.configuration === id);
        return [
          id,
          pct(on.filter((r) => r.winner === "hunter").length, on.length),
        ];
      }),
    ),
    hunterRoundWinPct: pct(
      rounds.filter((r) => r.winner === "hunter").length,
      rounds.length,
    ),
    lineageWinPct,
    classWinPct,
    styleWinPct,
    headToHead,
    round1LoserComebackPct: pct(comebacks, r1Losers),
    avgRounds: avg(records.map((r) => r.rounds.length)),
    avgWindowsPerRound: windows / rounds.length,
    hitPct: pct(hits, windows),
    whiffPct: pct(whiffs, windows),
    hunterRoundWinByLength,
    avgSecondsToFirstHunterKill: avg(
      rounds.filter((r) => r.winner === "hunter").map((r) => r.endedAtS),
    ),
    hunterTraceFailsPerRound:
      rounds.reduce((a, r) => a + r.stats.hunterTraceFails, 0) / rounds.length,
    huntedTraceFailsPerRound:
      rounds.reduce((a, r) => a + r.stats.huntedTraceFails, 0) / rounds.length,
    timeoutsPerRound:
      rounds.reduce((a, r) => a + r.timeouts, 0) / rounds.length,
    tracingSharePct: pct(
      rounds.reduce((a, r) => a + r.tracingS, 0),
      rounds.reduce((a, r) => a + r.endedAtS, 0),
    ),
  };
}

/** D-73 pass lines that the simulator can check today. */
export function passLines(
  s: Summary,
  ladder: Ladder = [],
): { line: string; value: string; pass: boolean | null }[] {
  const drift = Math.max(
    ...Object.values(s.lineageWinPct).map((v) => Math.abs(v - 50)),
  );
  /** D-73: how far the hunter's round wins on any one configuration stray from the hunter's round wins overall. */
  const configEdge = Math.max(
    0,
    ...Object.values(s.configHunterRoundPct).map((v) =>
      Math.abs(v - s.hunterRoundWinPct),
    ),
  );
  return [
    {
      line: "Each role wins 45 to 55% of rituals",
      value: `hunter ${fmt(s.hunterRitualWinPct)}`,
      pass: s.hunterRitualWinPct >= 45 && s.hunterRitualWinPct <= 55,
    },
    {
      line: "No lineage drifts more than 5 points from 50%",
      value: `worst drift ${drift.toFixed(1)} points`,
      pass: drift <= 5,
    },
    {
      line: "No obstacle configuration gives either role more than a 5% edge",
      value: `worst edge ${configEdge.toFixed(1)} points (hunter round wins on one configuration against all)`,
      pass: configEdge <= 5,
    },
    {
      line: "The round-1 loser still wins at least 25% of rituals",
      value: fmt(s.round1LoserComebackPct),
      pass: s.round1LoserComebackPct >= 25,
    },
    {
      line: "Each AI level beats the one below at least 60% of the time",
      value:
        ladder.length === 0
          ? "not run"
          : ladder.map((l) => `${l.pair} ${fmt(l.upperWinPct)}`).join(", "),
      pass:
        ladder.length === 0 ? null : ladder.every((l) => l.upperWinPct >= 60),
    },
    {
      line: "The conditioning bot beats the random bot",
      value: `${fmt(s.styleWinPct.conditioning)} against ${fmt(s.styleWinPct.random)} across the field`,
      pass: s.styleWinPct.conditioning > s.styleWinPct.random,
    },
  ];
}

/** A plain-language report for the eval journal. */
export function toMarkdown(s: Summary, ladder: Ladder = []): string {
  const L: string[] = [];
  L.push(`Rituals: ${s.rituals}`, "");
  L.push("| D-73 pass line | Result | Pass |", "|---|---|---|");
  for (const p of passLines(s, ladder))
    L.push(
      `| ${p.line} | ${p.value} | ${p.pass === null ? "not yet" : p.pass ? "yes" : "no"} |`,
    );
  L.push("", "| Measure | Value |", "|---|---|");
  L.push(
    `| Hunter wins rituals (random against random) | ${fmt(s.hunterRitualWinPctRandomMirror)} |`,
  );
  L.push(`| Hunter wins rounds | ${fmt(s.hunterRoundWinPct)} |`);
  L.push(`| Rounds per ritual | ${s.avgRounds.toFixed(2)} |`);
  L.push(`| Attack windows per round | ${s.avgWindowsPerRound.toFixed(2)} |`);
  L.push(`| Picks that hit | ${fmt(s.hitPct)} |`);
  L.push(
    `| Chase time with someone tracing (no window possible) | ${fmt(s.tracingSharePct)} |`,
  );
  L.push(
    `| Seconds into a round when the hunter kills | ${s.avgSecondsToFirstHunterKill.toFixed(1)} |`,
  );
  L.push(
    `| Failed traces per round, hunter / hunted | ${s.hunterTraceFailsPerRound.toFixed(2)} / ${s.huntedTraceFailsPerRound.toFixed(2)} |`,
  );
  L.push("", "| Lineage | Win rate |", "|---|---|");
  for (const [k, v] of Object.entries(s.lineageWinPct))
    L.push(`| ${k} | ${fmt(v)} |`);
  L.push("", "| Obstacle configuration | Hunter wins the round |", "|---|---|");
  for (const [k, v] of Object.entries(s.configHunterRoundPct))
    L.push(`| ${k} | ${fmt(v)} |`);
  L.push("", "| Class | Win rate |", "|---|---|");
  for (const [k, v] of Object.entries(s.classWinPct).sort())
    L.push(`| ${k} | ${fmt(v)} |`);
  L.push("", "| Bot style | Win rate across the field |", "|---|---|");
  for (const [k, v] of Object.entries(s.styleWinPct))
    L.push(`| ${k} | ${fmt(v)} |`);
  L.push("", "| Matchup | Win rate of the first |", "|---|---|");
  for (const [k, v] of Object.entries(s.headToHead))
    L.push(`| ${k} | ${fmt(v)} |`);
  L.push("", "| Round length | Hunter wins the round |", "|---|---|");
  for (const [k, v] of Object.entries(s.hunterRoundWinByLength))
    L.push(`| ${k} | ${fmt(v)} |`);
  return L.join("\n");
}

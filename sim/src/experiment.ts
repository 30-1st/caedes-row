// Caedes Row simulator: compare rule variants on the same seed. Created by Kymarli Fisher.
// Usage: npm run experiment -- [rituals=10000] [seed=4]
// Every variant is a patch on the shared config; nothing here changes the game's own values.
import {
  DEFAULT_CONFIG,
  type RulesConfig,
} from "../../packages/rules/src/index";
import { runAiLadder, runTournament, summarize } from "./report";

type Patch = { [k: string]: unknown };

/** Deep-merge a patch into a config (objects merge, everything else replaces). */
export function patchConfig(base: RulesConfig, patch: Patch): RulesConfig {
  const merge = (a: unknown, b: unknown): unknown => {
    if (
      typeof a === "object" &&
      a !== null &&
      typeof b === "object" &&
      b !== null &&
      !Array.isArray(b)
    ) {
      const out: Record<string, unknown> = {
        ...(a as Record<string, unknown>),
      };
      for (const [k, v] of Object.entries(b)) out[k] = merge(out[k], v);
      return out;
    }
    return b;
  };
  return merge(base, patch) as RulesConfig;
}

export interface Variant {
  readonly name: string;
  readonly patch: Patch;
}

const halfArmor: Patch = {
  armor: {
    light: { baseSpeedPenalty: 0.005 },
    medium: { baseSpeedPenalty: 0.01 },
    heavy: { baseSpeedPenalty: 0.015 },
  },
};
const closeDwell: Patch = { combat: { weapons: { close: { dwellS: 0.3 } } } };
const startGap12: Patch = { round: { startGapM: 12 } };
const wheel2: Patch = { angleWheel: { leanDodgeBonusM: 2, leanHitPullM: 2 } };

export const VARIANTS: readonly Variant[] = [
  { name: "baseline", patch: {} },
  { name: "armor cost halved", patch: halfArmor },
  { name: "close dwell 0.3 s", patch: closeDwell },
  { name: "start gap 12 m", patch: startGap12 },
  {
    name: "timer +8 s / -4 s",
    patch: { timer: { hunterWinAddS: 8, huntedWinCutS: 4 } },
  },
  {
    name: "timer flat 60 s",
    patch: { timer: { hunterWinAddS: 0, huntedWinCutS: 0 } },
  },
  { name: "Angle Wheel 2 m", patch: wheel2 },
  {
    name: "Angle Wheel 3 m",
    patch: { angleWheel: { leanDodgeBonusM: 3, leanHitPullM: 3 } },
  },
];

/** One line of numbers per variant, for the journal. */
export function compare(
  variants: readonly Variant[],
  rituals: number,
  seed: number,
  ladderRituals = 0,
): string {
  const rows = [
    "| Variant | Hunter wins | Worst lineage | Comeback | Close classes | Windows / round | Conditioning vs random | Exploiting | Ladder |",
    "|---|---|---|---|---|---|---|---|---|",
  ];
  for (const v of variants) {
    const cfg = patchConfig(DEFAULT_CONFIG, v.patch);
    const s = summarize(runTournament(rituals, seed, undefined, cfg));
    const worst = Object.entries(s.lineageWinPct).sort(
      (a, b) => Math.abs(b[1] - 50) - Math.abs(a[1] - 50),
    )[0] as [string, number];
    const close =
      ((s.classWinPct.headsman ?? NaN) + (s.classWinPct.enforcer ?? NaN)) / 2;
    const ladder =
      ladderRituals > 0
        ? runAiLadder(ladderRituals, seed, cfg)
            .map((l) => l.upperWinPct.toFixed(1))
            .join(" / ")
        : "";
    rows.push(
      `| ${v.name} | ${s.hunterRitualWinPct.toFixed(1)}% | ${worst[0]} ${worst[1].toFixed(1)}% | ` +
        `${s.round1LoserComebackPct.toFixed(1)}% | ${close.toFixed(1)}% | ${s.avgWindowsPerRound.toFixed(2)} | ` +
        `${s.styleWinPct.conditioning.toFixed(1)}% vs ${s.styleWinPct.random.toFixed(1)}% | ` +
        `${s.styleWinPct.exploiting.toFixed(1)}% | ${ladder} |`,
    );
  }
  return rows.join("\n");
}

const isMain = process.argv[1]?.endsWith("experiment.ts");
if (isMain) {
  const rituals = Number(process.argv[2] ?? 10000);
  const seed = Number(process.argv[3] ?? 4);
  console.log(compare(VARIANTS, rituals, seed, 1000));
}

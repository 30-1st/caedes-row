// Caedes Row simulator: compare rule variants on the same seed. Created by Kymarli Fisher.
// Usage: npm run experiment -- [rituals=10000] [seed=4]
// Every variant is a patch on the shared config; nothing here changes the game's own values.
import {
  DEFAULT_CONFIG,
  SKILLS,
  type RulesConfig,
} from "../../packages/rules/src/index";
import { runAiLadder, runTournament, summarize } from "./report";
import { SIM } from "./ritual";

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
  /** Whether characters bring skills and traits (default on). */
  readonly skills?: boolean;
  /** Skill effect numbers to try, by skill id. Restored after the variant runs. */
  readonly skillPatch?: Record<string, Record<string, number>>;
  /** Skills left out of every kit. */
  readonly exclude?: readonly string[];
}

/** Apply skill effect overrides for one variant; returns a function that undoes them. */
function patchSkills(
  patch: Record<string, Record<string, number>> = {},
): () => void {
  const saved: [Record<string, number>, Record<string, number>][] = [];
  for (const [id, values] of Object.entries(patch)) {
    const skill = SKILLS.find((x) => x.id === id);
    if (!skill) throw new Error(`Unknown skill ${id}`);
    const effect = skill.effect as Record<string, number>;
    saved.push([effect, { ...effect }]);
    Object.assign(effect, values);
  }
  return () => {
    for (const [effect, before] of saved) {
      for (const k of Object.keys(effect)) delete effect[k];
      Object.assign(effect, before);
    }
  };
}

export const VARIANTS: readonly Variant[] = [
  { name: "live lean, no skills", patch: {}, skills: false },
  { name: "live lean, skills on", patch: {} },
  {
    name: "Khma's mix: commit bonus 1 m",
    patch: { angleWheel: { leanDodgeBonusM: 1, leanHitPullM: 1 } },
  },
  {
    name: "skills on, start gap 12.5 m",
    patch: { round: { startGapM: 12.5 } },
  },
  {
    name: "skills on, start gap 13.5 m",
    patch: { round: { startGapM: 13.5 } },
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
    "| Variant | Hunter wins | Worst lineage | Comeback | Class spread | Conditioning vs random | Exploiting | Timeouts / round | Ladder |",
    "|---|---|---|---|---|---|---|---|---|",
  ];
  for (const v of variants) {
    const cfg = patchConfig(DEFAULT_CONFIG, v.patch);
    SIM.skills = v.skills ?? true;
    const restore = patchSkills(v.skillPatch);
    SIM.excludeSkills = [...(v.exclude ?? [])];
    const s = summarize(runTournament(rituals, seed, undefined, cfg));
    const worst = Object.entries(s.lineageWinPct).sort(
      (a, b) => Math.abs(b[1] - 50) - Math.abs(a[1] - 50),
    )[0] as [string, number];
    const classes = Object.entries(s.classWinPct).sort((x, y) => x[1] - y[1]);
    const low = classes[0] as [string, number];
    const high = classes.at(-1) as [string, number];
    const ladder =
      ladderRituals > 0
        ? runAiLadder(ladderRituals, seed, cfg)
            .map((l) => l.upperWinPct.toFixed(1))
            .join(" / ")
        : "";
    rows.push(
      `| ${v.name} | ${s.hunterRitualWinPct.toFixed(1)}% | ${worst[0]} ${worst[1].toFixed(1)}% | ` +
        `${s.round1LoserComebackPct.toFixed(1)}% | ${low[0]} ${low[1].toFixed(1)}% to ${high[0]} ${high[1].toFixed(1)}% | ` +
        `${s.styleWinPct.conditioning.toFixed(1)}% vs ${s.styleWinPct.random.toFixed(1)}% | ` +
        `${s.styleWinPct.exploiting.toFixed(1)}% | ${s.timeoutsPerRound.toFixed(2)} | ${ladder} |`,
    );
    restore();
  }
  SIM.skills = true;
  SIM.excludeSkills = [];
  return rows.join("\n");
}

const isMain = process.argv[1]?.endsWith("experiment.ts");
if (isMain) {
  const rituals = Number(process.argv[2] ?? 10000);
  const seed = Number(process.argv[3] ?? 4);
  console.log(compare(VARIANTS, rituals, seed, 1000));
}

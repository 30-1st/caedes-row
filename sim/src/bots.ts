// Caedes Row simulator bots. Created by Kymarli Fisher.
// Four pick styles for the D-08 reading-beats-luck check. Bots only choose panels and roll trace
// accuracy; every rule comes from @caedes/rules.
import {
  PANELS,
  type ObstacleTier,
  type Panel,
  type Role,
} from "../../packages/rules/src/index";

export type BotStyle = "random" | "patterned" | "exploiting" | "conditioning";
export const BOT_STYLES: readonly BotStyle[] = [
  "random",
  "patterned",
  "exploiting",
  "conditioning",
];

/** What a bot sees when the attack window opens: only this ritual's picks (D-48: learning is within a ritual). */
export interface PickContext {
  readonly role: Role;
  readonly round: number;
  /** Earlier picks this ritual, in order; theirs[i] was made against mine[i]. */
  readonly mine: readonly Panel[];
  readonly theirs: readonly Panel[];
}

export interface Bot {
  readonly style: BotStyle;
  pick(ctx: PickContext): Panel;
  /** Chance to pass a trace of this tier; wounded hunted traces are a little harder (D-36). */
  traceChance(tier: ObstacleTier, wounded: boolean): number;
}

/**
 * Trace accuracy is a simulator assumption, the same for every style, so pick reading alone separates
 * them. Tuned later against playtest data (D-18).
 */
export const TRACE_CHANCE: Record<ObstacleTier, number> = {
  simple: 0.95,
  medium: 0.9,
  complex: 0.82,
};
const WOUNDED_TRACE_PENALTY = 0.05;

const uniform = (rand: () => number): Panel =>
  PANELS[Math.floor(rand() * PANELS.length)] as Panel;

const pickFrom = (options: readonly Panel[], rand: () => number): Panel =>
  options[Math.floor(rand() * options.length)] as Panel;

const others = (p: Panel): Panel[] => PANELS.filter((x) => x !== p);

/** Panels the opponent picks most (hunter wants these) or least (hunted wants these). */
function extremes(theirs: readonly Panel[], want: "most" | "least"): Panel[] {
  const counts = PANELS.map((p) => theirs.filter((x) => x === p).length);
  const target = want === "most" ? Math.max(...counts) : Math.min(...counts);
  return PANELS.filter((_, i) => counts[i] === target);
}

/** A fresh bot for one ritual. Its habits are drawn per ritual from the seeded random source. */
export function createBot(style: BotStyle, rand: () => number): Bot {
  const traceChance = (tier: ObstacleTier, wounded: boolean) =>
    TRACE_CHANCE[tier] - (wounded ? WOUNDED_TRACE_PENALTY : 0);

  switch (style) {
    case "random":
      return { style, traceChance, pick: () => uniform(rand) };

    case "patterned": {
      // Leans on one favorite panel, 60% of the time.
      const favorite = uniform(rand);
      return {
        style,
        traceChance,
        pick: () =>
          rand() < 0.6 ? favorite : pickFrom(others(favorite), rand),
      };
    }

    case "exploiting":
      // Counts the opponent's picks this ritual. Hunter: picks where they go most.
      // Hunted: goes where the hunter goes least.
      return {
        style,
        traceChance,
        pick: (ctx) =>
          pickFrom(
            extremes(ctx.theirs, ctx.role === "hunter" ? "most" : "least"),
            rand,
          ),
      };

    case "conditioning": {
      // D-08: rounds 1 and 2 build a habit (80% on one panel), then break it. After the break it
      // expects the opponent to play against the habit, and picks the panels that beat that.
      const habit = uniform(rand);
      return {
        style,
        traceChance,
        pick: (ctx) => {
          if (ctx.round <= 2)
            return rand() < 0.8 ? habit : pickFrom(others(habit), rand);
          return pickFrom(others(habit), rand);
        },
      };
    }
  }
}

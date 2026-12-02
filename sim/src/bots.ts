// Caedes Row simulator bots and AI levels. Created by Kymarli Fisher.
// Bots only lean, pick and roll trace accuracy; every rule comes from @caedes/rules.
//
// Angle Wheel model (Khma, run 05): both tells are always visible. As the window opens each player
// shows a lean (the hunter's shadow stain, the hunted's facing). The opponent reads it, more clearly
// the closer the hunter is (D-51). A player may switch away from their lean before the picks lock:
// that is a feint, and it risks running out the 2 s window (D-38: no pick loses).
import {
  PANELS,
  type ObstacleTier,
  type Panel,
  type Role,
} from "../../packages/rules/src/index";

/** The D-08 study styles. */
export type StudyStyle = "random" | "patterned" | "exploiting" | "conditioning";
/** The three AI levels players can face (D-48). */
export type AiLevel = "easy" | "medium" | "hard";
export type BotStyle = StudyStyle | AiLevel;

export const BOT_STYLES: readonly StudyStyle[] = [
  "random",
  "patterned",
  "exploiting",
  "conditioning",
];
export const AI_LEVELS: readonly AiLevel[] = ["easy", "medium", "hard"];

/** What a bot knows at an attack window: only this ritual (D-48: learning happens within a ritual). */
export interface PickContext {
  readonly role: Role;
  readonly round: number;
  /** Earlier final picks this ritual, in order; theirs[i] was made against mine[i]. */
  readonly mine: readonly Panel[];
  readonly theirs: readonly Panel[];
  /** Earlier leans: my own, and theirs as I read them. */
  readonly myLeans: readonly Panel[];
  readonly theirLeans: readonly Panel[];
  /** True when the hunted is down to the last heart: this pick can end the round. */
  readonly huntedWounded: boolean;
  readonly myWins: number;
  readonly theirWins: number;
}

export interface Bot {
  readonly style: BotStyle;
  /** The lean shown as the window opens. */
  lean(ctx: PickContext): Panel;
  /**
   * The final pick, after reading the opponent's lean (`seen`). `safe` is a panel Foresight revealed.
   * Picking anything but your own lean is a late switch.
   */
  pick(ctx: PickContext, myLean: Panel, seen: Panel, safe: Panel | null): Panel;
  /** Chance to pass a trace of this tier; wounded hunted traces are a little harder (D-36). */
  traceChance(
    tier: ObstacleTier,
    wounded: boolean,
    toleranceBonus: number,
  ): number;
}

/**
 * Trace accuracy is a simulator assumption. The study styles share it, so pick reading alone separates
 * them; AI levels shift it (D-48). Road Sense's 25% tolerance bonus is worth about 3 points.
 */
export const TRACE_CHANCE: Record<ObstacleTier, number> = {
  simple: 0.95,
  medium: 0.9,
  complex: 0.82,
};
const WOUNDED_TRACE_PENALTY = 0.05;
const TOLERANCE_TO_CHANCE = 0.12;
const AI_TRACE_SHIFT: Record<AiLevel, number> = {
  easy: -0.08,
  medium: 0,
  hard: 0.05,
};

const uniform = (rand: () => number): Panel =>
  PANELS[Math.floor(rand() * PANELS.length)] as Panel;
const pickFrom = (options: readonly Panel[], rand: () => number): Panel =>
  options[Math.floor(rand() * options.length)] as Panel;
const others = (p: Panel): Panel[] => PANELS.filter((x) => x !== p);

/** Panels that appear most often in a history (ties kept). */
function mostOften(history: readonly Panel[]): Panel[] {
  const counts = PANELS.map((p) => history.filter((x) => x === p).length);
  const target = Math.max(...counts);
  return PANELS.filter((_, i) => counts[i] === target);
}

/** Given a predicted opponent panel: the hunter goes there, the hunted goes anywhere else. */
const answer = (role: Role, predicted: Panel, rand: () => number): Panel =>
  role === "hunter" ? predicted : pickFrom(others(predicted), rand);

/** A key pick: it can end the round, or the ritual is at match point (D-08: break the pattern later). */
const isKeyPick = (ctx: PickContext) =>
  ctx.huntedWounded || ctx.myWins === 2 || ctx.theirWins === 2;

/** Share of the last `n` picks in which `test(i)` held; null with fewer than `min` picks. */
function recentShare(
  ctx: PickContext,
  test: (i: number) => boolean,
  n = 6,
  min = 3,
): number | null {
  const from = Math.max(0, ctx.theirs.length - n);
  const count = ctx.theirs.length - from;
  if (count < min) return null;
  let yes = 0;
  for (let i = from; i < ctx.theirs.length; i++) if (test(i)) yes++;
  return yes / count;
}

/** Their lean is worth trusting when their final pick has matched the lean I read over half the time. */
const trustLean = (ctx: PickContext) =>
  (recentShare(ctx, (i) => ctx.theirs[i] === ctx.theirLeans[i]) ?? 0) > 0.5;

/**
 * Whether they answer my lean: a hunter going where I lean (over half, against 1 in 3 by chance), or
 * a hunted avoiding it (over 85%, against 2 in 3).
 */
function bitesOnMyLean(ctx: PickContext): boolean {
  const share = recentShare(ctx, (i) =>
    ctx.role === "hunted"
      ? ctx.theirs[i] === ctx.myLeans[i]
      : ctx.theirs[i] !== ctx.myLeans[i],
  );
  return share !== null && share > (ctx.role === "hunted" ? 0.5 : 0.85);
}

/** Their habit is worth answering when one panel has taken over 45% of their picks (after 3). */
function habitRead(ctx: PickContext, rand: () => number): Panel | null {
  if (ctx.theirs.length < 3) return null;
  const top = mostOften(ctx.theirs);
  const count = ctx.theirs.filter((p) => p === top[0]).length;
  return count / ctx.theirs.length > 0.45 ? pickFrom(top, rand) : null;
}

/** A reader's final pick: answer the lean it sees, when that opponent has been following their leans. */
function readerPick(
  ctx: PickContext,
  myLean: Panel,
  seen: Panel,
  rand: () => number,
): Panel {
  if (!trustLean(ctx)) return myLean;
  if (ctx.role === "hunter") return seen;
  return myLean !== seen ? myLean : pickFrom(others(seen), rand);
}

/** A fresh bot for one ritual. Its habits are drawn per ritual from the seeded random source. */
export function createBot(style: BotStyle, rand: () => number): Bot {
  const shift = style in AI_TRACE_SHIFT ? AI_TRACE_SHIFT[style as AiLevel] : 0;
  const traceChance = (
    tier: ObstacleTier,
    wounded: boolean,
    tolerance: number,
  ) =>
    Math.min(
      0.99,
      TRACE_CHANCE[tier] +
        shift +
        tolerance * TOLERANCE_TO_CHANCE -
        (wounded ? WOUNDED_TRACE_PENALTY : 0),
    );
  // Honest players go where they lean; Foresight's safe panel is taken when offered.
  const honest = (
    _c: PickContext,
    myLean: Panel,
    _s: Panel,
    safe: Panel | null,
  ) => safe ?? myLean;
  const readLean = (ctx: PickContext) => {
    const h = habitRead(ctx, rand);
    return h === null ? uniform(rand) : answer(ctx.role, h, rand);
  };

  switch (style) {
    case "random":
      // Luck: picks a panel at random and goes straight there. Its lean is honest but carries no plan.
      return { style, traceChance, lean: () => uniform(rand), pick: honest };

    case "patterned": {
      // Leans on one favorite panel 60% of the time and never feints.
      const favorite = uniform(rand);
      return {
        style,
        traceChance,
        lean: () =>
          rand() < 0.6 ? favorite : pickFrom(others(favorite), rand),
        pick: honest,
      };
    }

    case "exploiting":
      // Reads the opponent: leans to answer their habit, then switches to answer the lean it sees when
      // that opponent has been following their leans. It never feints on purpose.
      return {
        style,
        traceChance,
        lean: readLean,
        pick: (ctx, myLean, seen, safe) =>
          safe ?? readerPick(ctx, myLean, seen, rand),
      };

    case "conditioning":
      // D-08: condition, watch, then break, while reading the opponent as any thinking player does.
      // It follows its lean on ordinary picks, so the opponent learns to trust it, and watches whether
      // they start answering it. Once they bite, or on a key pick against an opponent it cannot read,
      // it shows one lean and switches away at the last moment. Same thinking as Hard, base tracing.
      return {
        style,
        traceChance,
        lean: readLean,
        pick: (ctx, myLean, seen, safe) => {
          if (safe !== null) return safe;
          if (bitesOnMyLean(ctx) || (isKeyPick(ctx) && !trustLean(ctx)))
            return pickFrom(others(myLean), rand);
          return readerPick(ctx, myLean, seen, rand);
        },
      };

    case "easy":
      // D-48 Easy: picks close to random and gives away tells: it always goes where it leans.
      return { style, traceChance, lean: () => uniform(rand), pick: honest };

    case "medium":
      // D-48 Medium: learns the player's habits and leans within a ritual; it never feints itself.
      return {
        style,
        traceChance,
        lean: readLean,
        pick: (ctx, myLean, seen, safe) =>
          safe ?? readerPick(ctx, myLean, seen, rand),
      };

    case "hard":
      // D-48 Hard: reads like Medium, and also sets up a pattern on purpose and breaks it: it follows its
      // own lean on ordinary picks, then feints once the opponent bites, or on key picks against a player
      // whose lean it cannot trust.
      return {
        style,
        traceChance,
        lean: readLean,
        pick: (ctx, myLean, seen, safe) => {
          if (safe !== null) return safe;
          if (bitesOnMyLean(ctx) || (isKeyPick(ctx) && !trustLean(ctx)))
            return pickFrom(others(myLean), rand);
          return readerPick(ctx, myLean, seen, rand);
        },
      };
  }
}

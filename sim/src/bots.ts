// Caedes Row simulator bots and AI levels. Created by Kymarli Fisher.
// Bots only choose panels, show a tell, and roll trace accuracy; every rule comes from @caedes/rules.
//
// Tells: the Angle Wheel's head angle and shadow cone are visible all the time (D-51). The Decision Tree
// does not yet say how a tell relates to a pick, so the simulator models a tell as one panel shown before
// the window opens. An honest tell matches the pick; most bots show noise.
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

/** What a bot sees at an attack window: only this ritual (D-48: learning happens within a ritual). */
export interface PickContext {
  readonly role: Role;
  readonly round: number;
  /** Earlier picks and tells this ritual, in order; theirs[i] was made against mine[i]. */
  readonly mine: readonly Panel[];
  readonly theirs: readonly Panel[];
  readonly myTells: readonly Panel[];
  readonly theirTells: readonly Panel[];
  /** True when the hunted is down to the last heart: this pick can end the round. */
  readonly huntedWounded: boolean;
  readonly myWins: number;
  readonly theirWins: number;
}

export interface Bot {
  readonly style: BotStyle;
  /** The tell shown as the window opens, before either pick. */
  tell(ctx: PickContext): Panel;
  /** The locked pick, made after seeing the opponent's tell. */
  pick(ctx: PickContext, theirTell: Panel): Panel;
  /** Chance to pass a trace of this tier; wounded hunted traces are a little harder (D-36). */
  traceChance(tier: ObstacleTier, wounded: boolean): number;
}

/**
 * Trace accuracy is a simulator assumption. The study styles share it, so pick reading alone separates
 * them; AI levels shift it (D-48: higher levels play obstacles more cleanly). Tuned later against
 * playtest data (D-18).
 */
export const TRACE_CHANCE: Record<ObstacleTier, number> = {
  simple: 0.95,
  medium: 0.9,
  complex: 0.82,
};
const WOUNDED_TRACE_PENALTY = 0.05;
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

/** Panels that appear most or least often in a history (ties kept). */
function extremes(history: readonly Panel[], want: "most" | "least"): Panel[] {
  const counts = PANELS.map((p) => history.filter((x) => x === p).length);
  const target = want === "most" ? Math.max(...counts) : Math.min(...counts);
  return PANELS.filter((_, i) => counts[i] === target);
}

/** Given a predicted opponent panel: the hunter goes there, the hunted goes anywhere else. */
const answer = (role: Role, predicted: Panel, rand: () => number): Panel =>
  role === "hunter" ? predicted : pickFrom(others(predicted), rand);

/** A key pick: it can end the round, or the ritual is at match point (D-08: break the pattern later). */
const isKeyPick = (ctx: PickContext) =>
  ctx.huntedWounded || ctx.myWins === 2 || ctx.theirWins === 2;

// ---- Reading models: each predicts the opponent's next panel from this ritual's history. ----

type Model = (ctx: PickContext, theirTell: Panel, rand: () => number) => Panel;

/** Habit: they go where they have gone most. */
const habitModel: Model = (ctx, _t, rand) =>
  pickFrom(extremes(ctx.theirs, "most"), rand);

/** Tell: they go where their tell points. */
const tellModel: Model = (_ctx, theirTell) => theirTell;

/**
 * Counter: they are reading my habit. A hunter goes where I have gone most; a hunted avoids it,
 * going where I have gone least.
 */
const counterModel: Model = (ctx, _t, rand) =>
  pickFrom(extremes(ctx.mine, ctx.role === "hunter" ? "least" : "most"), rand);

/** How many earlier picks a model would have called correctly, replaying the ritual so far. */
function modelScore(
  model: Model,
  ctx: PickContext,
  rand: () => number,
  from = 1,
): number {
  let right = 0;
  for (let i = Math.max(1, from); i < ctx.theirs.length; i++) {
    const past: PickContext = {
      ...ctx,
      mine: ctx.mine.slice(0, i),
      theirs: ctx.theirs.slice(0, i),
      myTells: ctx.myTells.slice(0, i),
      theirTells: ctx.theirTells.slice(0, i),
    };
    if (model(past, ctx.theirTells[i] as Panel, rand) === ctx.theirs[i])
      right++;
  }
  return right;
}

/**
 * Use whichever model has called the opponent best so far, if it beats chance clearly
 * (better than 45%, against 33% for a guess, after at least 3 picks). Otherwise null.
 */
function bestRead(
  models: readonly Model[],
  ctx: PickContext,
  theirTell: Panel,
  rand: () => number,
  bar = 0.45,
  recent = Infinity,
  minPicks = 3,
): Panel | null {
  const from = Math.max(1, ctx.theirs.length - recent);
  const n = ctx.theirs.length - from;
  if (n < minPicks) return null;
  let best: Model | null = null;
  let bestScore = -1;
  for (const m of models) {
    const s = modelScore(m, ctx, rand, from);
    if (s > bestScore) {
      best = m;
      bestScore = s;
    }
  }
  return best !== null && bestScore / n > bar
    ? best(ctx, theirTell, rand)
    : null;
}

/**
 * Whether the opponent has been answering my Angle Wheel lean over the last 6 picks: as hunter they go
 * where I lean (more than half the time, against 1 in 3 by chance); as hunted they avoid it (more than
 * 85%, against 2 in 3 by chance). Needs at least 3 picks.
 */
function bitesOnMyLean(ctx: PickContext): boolean {
  const from = Math.max(0, ctx.theirs.length - 6);
  const n = ctx.theirs.length - from;
  if (n < 3) return false;
  let answered = 0;
  for (let i = from; i < ctx.theirs.length; i++) {
    const same = ctx.theirs[i] === ctx.myTells[i];
    if (ctx.role === "hunted" ? same : !same) answered++;
  }
  return answered / n > (ctx.role === "hunted" ? 0.5 : 0.85);
}

/** A fresh bot for one ritual. Its habits are drawn per ritual from the seeded random source. */
export function createBot(style: BotStyle, rand: () => number): Bot {
  const shift = style in AI_TRACE_SHIFT ? AI_TRACE_SHIFT[style as AiLevel] : 0;
  const traceChance = (tier: ObstacleTier, wounded: boolean) =>
    Math.min(
      0.99,
      TRACE_CHANCE[tier] + shift - (wounded ? WOUNDED_TRACE_PENALTY : 0),
    );
  const noiseTell = () => uniform(rand);

  switch (style) {
    case "random":
      return { style, traceChance, tell: noiseTell, pick: () => uniform(rand) };

    case "patterned": {
      // Leans on one favorite panel, 60% of the time, and its wheel always shows that favorite.
      const favorite = uniform(rand);
      return {
        style,
        traceChance,
        tell: () => favorite,
        pick: () =>
          rand() < 0.6 ? favorite : pickFrom(others(favorite), rand),
      };
    }

    case "exploiting":
      // Counts the opponent's picks and tells this ritual and answers whichever has called them
      // better; with no clear read it answers their habit.
      return {
        style,
        traceChance,
        tell: noiseTell,
        pick: (ctx, theirTell) =>
          answer(
            ctx.role,
            bestRead([habitModel, tellModel], ctx, theirTell, rand) ??
              habitModel(ctx, theirTell, rand),
            rand,
          ),
      };

    case "conditioning": {
      // D-08: condition, watch, then break. It shows an honest-looking wheel (following its own lean
      // 60% of the time, which also earns the lean bonus) and watches whether the opponent has started
      // answering its lean: a hunter going where it leans, or a hunted avoiding where it leans. Once they
      // bite, it leans one way and picks another. It also breaks on key picks.
      let lean: Panel = uniform(rand);
      return {
        style,
        traceChance,
        tell: () => (lean = uniform(rand)),
        pick: (ctx) => {
          if (bitesOnMyLean(ctx) || isKeyPick(ctx))
            return pickFrom(others(lean), rand);
          return rand() < 0.6 ? lean : pickFrom(others(lean), rand);
        },
      };
    }

    case "easy": {
      // D-48 Easy: picks close to random and gives away tells (its tell is honest 60% of the time).
      let intended: Panel = uniform(rand);
      return {
        style,
        traceChance,
        tell: () => {
          intended = uniform(rand);
          return rand() < 0.6 ? intended : uniform(rand);
        },
        pick: () => intended,
      };
    }

    case "medium": {
      // D-48 Medium: learns the player's habits and tells within a ritual, acting on the last 6 picks
      // once 2 have shown a lean. It still leaks a little: its tell is honest 25% of the time
      // (Easy 60%, Hard never), which is what makes the levels a ladder.
      let intended: Panel = uniform(rand);
      let lastCtx: PickContext | null = null;
      const decide = (ctx: PickContext, theirTell: Panel): Panel => {
        const read = bestRead(
          [habitModel, tellModel],
          ctx,
          theirTell,
          rand,
          0.4,
          6,
          2,
        );
        return read === null ? uniform(rand) : answer(ctx.role, read, rand);
      };
      return {
        style,
        traceChance,
        tell: (ctx) => {
          lastCtx = ctx;
          // It leans before it sees the opponent's tell; its lean is what may leak.
          intended = decide(ctx, uniform(rand));
          return rand() < 0.25 ? intended : uniform(rand);
        },
        // It keeps its lean unless the opponent's tell has been its best read, then follows the tell.
        pick: (ctx, theirTell) => {
          if (lastCtx !== ctx) return decide(ctx, theirTell);
          const viaTell = bestRead(
            [tellModel],
            ctx,
            theirTell,
            rand,
            0.4,
            6,
            2,
          );
          return viaTell === null ? intended : answer(ctx.role, viaTell, rand);
        },
      };
    }

    case "hard": {
      // D-48 Hard: sets up a pattern on purpose, then breaks it. Round 1 plays a clear habit as bait
      // (65% on one panel, shown honestly on its wheel) so a reader bites and becomes predictable.
      // After that it answers whichever read of the opponent has worked best (their habit, their tell,
      // or their read of Hard). With no confident read it follows its own lean half the time on ordinary
      // picks, and on key picks it leans one way and picks another.
      const habit = uniform(rand);
      let lean: Panel = habit;
      return {
        style,
        traceChance,
        tell: (ctx) => {
          if (ctx.round === 1 && !ctx.huntedWounded)
            lean = rand() < 0.65 ? habit : pickFrom(others(habit), rand);
          else lean = uniform(rand);
          return lean;
        },
        pick: (ctx, theirTell) => {
          if (ctx.round === 1 && !ctx.huntedWounded) return lean;
          const read = bestRead(
            [habitModel, tellModel, counterModel],
            ctx,
            theirTell,
            rand,
            0.4,
            6,
            2,
          );
          if (read !== null) return answer(ctx.role, read, rand);
          if (isKeyPick(ctx)) return pickFrom(others(lean), rand);
          return rand() < 0.5 ? lean : pickFrom(others(lean), rand);
        },
      };
    }
  }
}

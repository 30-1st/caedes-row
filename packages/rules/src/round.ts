// Caedes Row shared rules. Created by Kymarli Fisher.
// The round engine: one chase on a straight path (D-09), advanced in small time steps.
// The game server and the simulator both drive it, so no rule is ever copied (BRIEF rule 8).
// It is pure: the same state, inputs and trace results always give the same next state.
import {
  attackWindowOpen,
  hunterSpeed,
  huntedStumbleMultiplier,
} from "./combat";
import {
  DEFAULT_CONFIG,
  type ArmorTier,
  type ObstacleTier,
  type RulesConfig,
  type WeaponType,
} from "./config";
import {
  huntedFailsObstacle,
  huntedSpeed,
  startHuntedRound,
  takeHit,
  type HuntedRoundState,
} from "./hunted";
import {
  traceTimeLimitS,
  tracingSpeedMultiplier,
  type Obstacle,
} from "./obstacles";
import {
  NO_LEAN,
  afterAttack,
  resolvePick,
  type Panel,
  type PickOutcome,
} from "./pick";
import type { Role } from "./timer";

export interface RoundSetup {
  /** Round number in the ritual, 1 to 5. */
  readonly round: number;
  readonly lengthS: number;
  readonly hunterWeapon: WeaponType;
  /** D-65: armor matters only for the hunted. */
  readonly huntedArmor: ArmorTier;
  readonly obstacles: readonly Obstacle[];
}

interface Trace {
  readonly leftS: number;
  readonly success: boolean;
}

export interface RoundStats {
  readonly windows: number;
  readonly hits: number;
  readonly dodges: number;
  readonly whiffs: number;
  readonly hunterTraceFails: number;
  readonly huntedTraceFails: number;
  readonly huntedFailsForgiven: number;
}

export interface RoundState {
  readonly setup: RoundSetup;
  /** Seconds elapsed in the round. */
  readonly t: number;
  /** Positions on the path in metres from the hunter's start. The hunter never passes the hunted. */
  readonly hunterX: number;
  readonly huntedX: number;
  readonly hunted: HuntedRoundState;
  readonly hunterStaggerLeftS: number;
  readonly hunterMissSlowLeftS: number;
  readonly hunterStumbleLeftS: number;
  readonly hunterAimingS: number;
  readonly hunterTimeInRangeS: number;
  readonly huntedStumbleLeftS: number;
  readonly hunterTrace: Trace | null;
  readonly huntedTrace: Trace | null;
  /** Index of the next obstacle each player has not reached yet. */
  readonly hunterNext: number;
  readonly huntedNext: number;
  /** "pick": the attack window is open and both picks are awaited (D-76, D-93). */
  readonly phase: "chase" | "pick" | "over";
  readonly winner: Role | null;
  readonly stats: RoundStats;
}

/**
 * Decides whether a trace succeeds. The game server reads the player's drawn line (traceSucceeded);
 * the simulator rolls the bot's accuracy with a seeded random number.
 */
export type TraceJudge = (
  who: Role,
  tier: ObstacleTier,
  timeLimitS: number,
) => boolean;

/** D-37: a new round starts with full hearts; the hunted starts ahead by the starting gap. */
export function startRound(
  setup: RoundSetup,
  cfg: RulesConfig = DEFAULT_CONFIG,
): RoundState {
  return {
    setup,
    t: 0,
    hunterX: 0,
    huntedX: cfg.round.startGapM,
    hunted: startHuntedRound(cfg),
    hunterStaggerLeftS: 0,
    hunterMissSlowLeftS: 0,
    hunterStumbleLeftS: 0,
    hunterAimingS: 0,
    hunterTimeInRangeS: 0,
    huntedStumbleLeftS: 0,
    hunterTrace: null,
    huntedTrace: null,
    hunterNext: 0,
    huntedNext: 0,
    phase: "chase",
    winner: null,
    stats: {
      windows: 0,
      hits: 0,
      dodges: 0,
      whiffs: 0,
      hunterTraceFails: 0,
      huntedTraceFails: 0,
      huntedFailsForgiven: 0,
    },
  };
}

const down = (v: number, dt: number) => Math.max(0, v - dt);

/**
 * Advance the chase by `dt` seconds (D-36, D-40, D-42, D-44, D-89).
 * Both players run; reaching an obstacle starts a timed trace that slows them (D-42); a failed trace
 * stumbles the hunter, or stumbles the hunted once resilience is spent (D-35). When the hunter's
 * weapon conditions are met the phase becomes "pick". The trace pop-up and the pick window never
 * overlap: the window waits until neither player is tracing. When time runs out the hunted wins (D-90).
 */
export function tickChase(
  s: RoundState,
  dt: number,
  judge: TraceJudge,
  cfg: RulesConfig = DEFAULT_CONFIG,
): RoundState {
  if (s.phase !== "chase") return s;
  const { setup } = s;
  const weapon = cfg.combat.weapons[setup.hunterWeapon];
  let stats = s.stats;

  // Move. Speeds use the state at the start of the step.
  const vHunter =
    hunterSpeed(
      {
        missSlowLeftS: s.hunterMissSlowLeftS,
        aiming: s.hunterAimingS > 0,
        stumbleLeftS: s.hunterStumbleLeftS,
        roundElapsedS: s.t,
        roundLengthS: setup.lengthS,
      },
      cfg,
    ) * tracingSpeedMultiplier(s.hunterTrace !== null, cfg);
  const vHunted =
    huntedSpeed(s.hunted, setup.huntedArmor, cfg) *
    huntedStumbleMultiplier(s.huntedStumbleLeftS, cfg) *
    tracingSpeedMultiplier(s.huntedTrace !== null, cfg);
  const huntedX = s.huntedX + vHunted * dt;
  const hunterX = Math.min(s.hunterX + vHunter * dt, huntedX);

  // Timers.
  let hunterStumble = down(s.hunterStumbleLeftS, dt);
  let huntedStumble = down(s.huntedStumbleLeftS, dt);
  let hunted = s.hunted;

  // Traces in progress tick down; a failed trace lands its penalty when it ends (D-36).
  let hunterTrace = s.hunterTrace;
  if (hunterTrace !== null) {
    const leftS = hunterTrace.leftS - dt;
    if (leftS > 0) hunterTrace = { ...hunterTrace, leftS };
    else {
      if (!hunterTrace.success) {
        hunterStumble = cfg.combat.hunterStumbleS;
        stats = { ...stats, hunterTraceFails: stats.hunterTraceFails + 1 };
      }
      hunterTrace = null;
    }
  }
  let huntedTrace = s.huntedTrace;
  if (huntedTrace !== null) {
    const leftS = huntedTrace.leftS - dt;
    if (leftS > 0) huntedTrace = { ...huntedTrace, leftS };
    else {
      if (!huntedTrace.success) {
        const r = huntedFailsObstacle(hunted);
        hunted = r.state;
        stats = { ...stats, huntedTraceFails: stats.huntedTraceFails + 1 };
        if (r.forgiven)
          stats = {
            ...stats,
            huntedFailsForgiven: stats.huntedFailsForgiven + 1,
          };
        else huntedStumble = cfg.combat.huntedStumbleS;
      }
      huntedTrace = null;
    }
  }

  // Reaching an obstacle starts its trace (D-03, D-10, D-40). One trace at a time per player.
  let hunterNext = s.hunterNext;
  const nextForHunter = setup.obstacles[hunterNext];
  if (
    hunterTrace === null &&
    nextForHunter !== undefined &&
    nextForHunter.x <= hunterX
  ) {
    const limit = traceTimeLimitS(nextForHunter.tier, false, cfg);
    hunterTrace = {
      leftS: limit,
      success: judge("hunter", nextForHunter.tier, limit),
    };
    hunterNext++;
  }
  let huntedNext = s.huntedNext;
  const nextForHunted = setup.obstacles[huntedNext];
  if (
    huntedTrace === null &&
    nextForHunted !== undefined &&
    nextForHunted.x <= huntedX
  ) {
    const limit = traceTimeLimitS(nextForHunted.tier, hunted.wounded, cfg);
    huntedTrace = {
      leftS: limit,
      success: judge("hunted", nextForHunted.tier, limit),
    };
    huntedNext++;
  }

  // Attack window (D-41, D-89). An obstacle the hunted has passed and the hunter has not lies between them.
  const gap = huntedX - hunterX;
  const inRange = gap <= weapon.rangeM;
  const clearLine = hunterNext >= huntedNext;
  const tracing = hunterTrace !== null || huntedTrace !== null;
  const staggerLeft = down(s.hunterStaggerLeftS, dt);
  const timeInRange = inRange ? s.hunterTimeInRangeS + dt : 0;
  // D-89: lock on within range, then hold the aim while the line stays clear.
  const canAim =
    weapon.aimS > 0 &&
    (inRange || s.hunterAimingS > 0) &&
    clearLine &&
    staggerLeft <= 0 &&
    !tracing;
  const aiming = canAim ? s.hunterAimingS + dt : 0;
  const t = s.t + dt;

  const next: RoundState = {
    ...s,
    t,
    hunterX,
    huntedX,
    hunted,
    hunterStaggerLeftS: staggerLeft,
    hunterMissSlowLeftS: down(s.hunterMissSlowLeftS, dt),
    hunterStumbleLeftS: hunterStumble,
    hunterAimingS: aiming,
    hunterTimeInRangeS: timeInRange,
    huntedStumbleLeftS: huntedStumble,
    hunterTrace,
    huntedTrace,
    hunterNext,
    huntedNext,
    stats,
  };

  if (t >= setup.lengthS) {
    return { ...next, phase: "over", winner: "hunted" };
  }
  const open =
    !tracing &&
    attackWindowOpen(
      setup.hunterWeapon,
      {
        distanceM: gap,
        timeInRangeS: timeInRange,
        clearLine,
        aimingS: aiming,
        staggered: staggerLeft > 0,
      },
      cfg,
    );
  return open
    ? {
        ...next,
        phase: "pick",
        stats: { ...stats, windows: stats.windows + 1 },
      }
    : next;
}

/**
 * Resolve the open attack window with both locked picks (D-38, D-39, D-76, D-100, D-101).
 * A hit costs a heart; the last heart ends the round for the hunter (D-90). A hit or a dodge leaves the
 * players the weapon's gap apart and staggers the hunter; a whiff only starts the 2 s cooldown.
 * The dodge leap carries the hunted past any obstacle in that gap, which then lies between them.
 * `pickTimeS` is how long the window stayed open; it counts against the round clock.
 * `leans` are the panels each Angle Wheel showed as the window opened (proposed rule, off by default).
 */
export function resolveAttack(
  s: RoundState,
  hunterPick: Panel | null,
  huntedPick: Panel | null,
  pickTimeS: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
  leans: { hunter: Panel | null; hunted: Panel | null } = {
    hunter: null,
    hunted: null,
  },
): { state: RoundState; outcome: PickOutcome } {
  if (s.phase !== "pick") {
    throw new Error("No attack window is open.");
  }
  const outcome = resolvePick(hunterPick, huntedPick);
  const after = afterAttack(
    outcome,
    s.setup.hunterWeapon,
    cfg,
    leans.hunter === null && leans.hunted === null
      ? NO_LEAN
      : {
          hunter: hunterPick !== null && hunterPick === leans.hunter,
          hunted: huntedPick !== null && huntedPick === leans.hunted,
        },
  );
  const stats = {
    ...s.stats,
    hits: s.stats.hits + (outcome === "hit" ? 1 : 0),
    dodges: s.stats.dodges + (outcome === "dodge" ? 1 : 0),
    whiffs: s.stats.whiffs + (outcome === "whiff" ? 1 : 0),
  };
  const hunted = after.heartLost ? takeHit(s.hunted) : s.hunted;
  const t = s.t + pickTimeS;
  const base: RoundState = {
    ...s,
    t,
    hunted,
    stats,
    hunterStaggerLeftS: after.cooldownS,
    hunterMissSlowLeftS: after.hunterMissSlow
      ? cfg.combat.missSlowS
      : s.hunterMissSlowLeftS,
    hunterAimingS: 0,
    hunterTimeInRangeS: 0,
    phase: "chase",
  };
  if (hunted.dead) {
    return { state: { ...base, phase: "over", winner: "hunter" }, outcome };
  }
  let next = base;
  if (after.gapM !== null) {
    const huntedX = s.hunterX + after.gapM;
    let huntedNext = s.huntedNext;
    while (
      huntedNext < s.setup.obstacles.length &&
      (s.setup.obstacles[huntedNext]?.x ?? Infinity) <= huntedX
    )
      huntedNext++;
    next = {
      ...next,
      huntedX: Math.max(huntedX, s.huntedX),
      huntedNext: Math.max(huntedNext, s.huntedNext),
      huntedTrace: null,
    };
  }
  if (t >= s.setup.lengthS) {
    return { state: { ...next, phase: "over", winner: "hunted" }, outcome };
  }
  return { state: next, outcome };
}

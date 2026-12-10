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
import {
  activeEffect,
  kitEffects,
  usesPerRitual,
  type Kit,
  type KitEffects,
} from "./skills";
import type { Role } from "./timer";

export interface RoundSetup {
  /** Round number in the ritual, 1 to 5. */
  readonly round: number;
  readonly lengthS: number;
  readonly hunterWeapon: WeaponType;
  /** D-65: armor matters only for the hunted. */
  readonly huntedArmor: ArmorTier;
  readonly obstacles: readonly Obstacle[];
  /** D-84, D-86: each side's lineage trait and skills. Omitted: no traits or skills. */
  readonly hunterKit?: Kit;
  readonly huntedKit?: Kit;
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
  /** Passives and traits for this round, worked out once from both kits. */
  readonly fx: KitEffects;
  /** Obstacles on the path, sorted by position. Snare can add one during the round. */
  readonly obstacles: readonly Obstacle[];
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
  /** Active skills: armed until their trigger, usable once per round (starting value). */
  readonly armed: {
    readonly hunter: string | null;
    readonly hunted: string | null;
  };
  readonly activeUsed: { readonly hunter: boolean; readonly hunted: boolean };
  /** Timed skill and trait effects. */
  readonly bleedLeftS: number;
  readonly huntedBurstLeftS: number;
  readonly hunterPlagueSlowLeftS: number;
  readonly crackdownLeftS: number;
  /** Pursuit (D-113): seconds left of the hunter's boost after the hunted fails a trace. */
  readonly hunterPursuitLeftS: number;
  /** How the last attack window ended this round (Patient Blade reads it, D-113). */
  readonly lastOutcome: PickOutcome | null;
  /** "pick": the attack window is open and both picks are awaited (D-76, D-93). */
  readonly phase: "chase" | "pick" | "over";
  readonly winner: Role | null;
  readonly stats: RoundStats;
}

/**
 * Decides whether a trace succeeds. The game server reads the player's drawn line (traceSucceeded);
 * the simulator rolls the bot's accuracy with a seeded random number. `toleranceBonus` is Road Sense.
 */
export type TraceJudge = (
  who: Role,
  tier: ObstacleTier,
  timeLimitS: number,
  toleranceBonus: number,
  /** Dread (D-113): points added to this trace. */
  extraPoints: number,
) => boolean | TraceVerdict;

/**
 * A trace result known up front, with how long the tracer took. A trace slows you only while you are
 * tracing (D-42): finishing early ends the slowdown; running out the clock costs the full time.
 */
export interface TraceVerdict {
  readonly success: boolean;
  readonly finishS: number;
}

const beginTrace = (limitS: number, verdict: boolean | TraceVerdict): Trace =>
  typeof verdict === "boolean"
    ? { leftS: limitS, success: verdict }
    : {
        leftS: Math.min(limitS, Math.max(0.05, verdict.finishS)),
        success: verdict.success,
      };

/** D-37: a new round starts with full hearts; the hunted starts ahead by the starting gap. */
export function startRound(
  setup: RoundSetup,
  cfg: RulesConfig = DEFAULT_CONFIG,
): RoundState {
  return {
    setup,
    fx: kitEffects(setup.hunterKit, setup.huntedKit),
    obstacles: setup.obstacles,
    t: 0,
    hunterX: 0,
    huntedX: cfg.round.startGapM,
    hunted: (() => {
      const h = startHuntedRound(cfg);
      const fx = kitEffects(setup.hunterKit, setup.huntedKit);
      // Slick (D-113): one more forgiven trace fail each round.
      return {
        ...h,
        freeStumblesLeft: h.freeStumblesLeft + fx.extraFreeStumbles,
      };
    })(),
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
    armed: { hunter: null, hunted: null },
    activeUsed: { hunter: false, hunted: false },
    bleedLeftS: 0,
    huntedBurstLeftS: 0,
    hunterPlagueSlowLeftS: 0,
    crackdownLeftS: 0,
    hunterPursuitLeftS: 0,
    lastOutcome: null,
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

/**
 * D-52: press the skill button. Arms that side's active skill, once per round (starting value). Most
 * actives wait for their trigger (the next window, hit, dodge or trace); Crackdown starts its 5 s at once.
 * Returns the state unchanged if there is no active, it was already used this round, or it has reached
 * its per-ritual cap (`usedThisRitual`, tracked by whoever runs the ritual).
 */
export function useActive(
  s: RoundState,
  who: Role,
  usedThisRitual = 0,
  cfg: RulesConfig = DEFAULT_CONFIG,
): RoundState {
  const id = who === "hunter" ? s.fx.hunterActive : s.fx.huntedActive;
  if (id === null || s.activeUsed[who] || s.phase === "over") return s;
  if (usedThisRitual >= usesPerRitual(id)) return s;
  if (id === "reel-in") {
    // Reel In (D-113): fires at once, and only out of attack range.
    const range =
      cfg.combat.weapons[s.setup.hunterWeapon].rangeM +
      (s.setup.hunterWeapon === "mid" ? s.fx.midRangeBonusM : 0);
    if (s.phase !== "chase" || s.huntedX - s.hunterX <= range) return s;
    return {
      ...s,
      huntedX: Math.max(
        s.hunterX + 0.5,
        s.huntedX - activeEffect("reel-in", "pullM"),
      ),
      activeUsed: { ...s.activeUsed, [who]: true },
    };
  }
  return {
    ...s,
    armed: { ...s.armed, [who]: id },
    activeUsed: { ...s.activeUsed, [who]: true },
    crackdownLeftS:
      id === "crackdown"
        ? activeEffect("crackdown", "tellBoostS")
        : s.crackdownLeftS,
  };
}

/**
 * D-51: how clearly `viewer` reads the other player's lean at this window, from 0 to 1.
 * Crackdown makes the hunted's tell fully clear to the hunter while it lasts; Doubt makes it flicker.
 * `prophecy`: Heretic's once-per-ritual full-brightness read of the hunter's tell (D-86).
 */
export function tellClarity(
  s: RoundState,
  viewer: Role,
  prophecy = false,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const base = cfg.tells.clarityAtWindow;
  if (viewer === "hunter") {
    if (s.crackdownLeftS > 0) return 1;
    // Throw Off (D-113): the hunter sees a random lean this window; Crackdown beats it.
    if (s.armed.hunted === "throw-off") return 0;
    // Patient Blade (D-113): clearer on the window right after a dodge.
    const patient = s.lastOutcome === "dodge" ? s.fx.clarityAfterDodge : 0;
    return Math.min(1, base * (1 - s.fx.huntedTellFlicker) + patient);
  }
  // Prophecy (D-86) or Omen (D-113): the hunter's tell at full clarity.
  return prophecy || s.armed.hunted === "omen" ? 1 : base;
}

/**
 * A player's trace ended: the game checked the drawn line (traceSucceeded) and reports the result.
 * The trace ends on the next step and its penalty, if any, lands then (D-36). A trace the player never
 * finishes runs out its time and fails, because the game starts every player trace as failed.
 */
export function finishTrace(
  s: RoundState,
  who: Role,
  success: boolean,
): RoundState {
  const key = who === "hunter" ? "hunterTrace" : "huntedTrace";
  if (s[key] === null) return s;
  return { ...s, [key]: { leftS: 0, success } };
}

const down = (v: number, dt: number) => Math.max(0, v - dt);
const consume = (s: RoundState, who: Role, id: string) =>
  s.armed[who] === id ? { ...s.armed, [who]: null } : s.armed;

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
  const { setup, fx } = s;
  const markArmed = s.armed.hunter === "execution-mark";
  const rangeBonus =
    (markArmed ? activeEffect("execution-mark", "rangeBonusM") : 0) +
    (setup.hunterWeapon === "mid" ? fx.midRangeBonusM : 0);
  const weaponBase = cfg.combat.weapons[setup.hunterWeapon];
  const weapon = { ...weaponBase, rangeM: weaponBase.rangeM + rangeBonus };
  const wcfg: RulesConfig =
    rangeBonus > 0
      ? {
          ...cfg,
          combat: {
            ...cfg.combat,
            weapons: { ...cfg.combat.weapons, [setup.hunterWeapon]: weapon },
          },
        }
      : cfg;
  let stats = s.stats;
  let armed = s.armed;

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
    ) *
    tracingSpeedMultiplier(s.hunterTrace !== null, cfg) *
    (s.hunterPlagueSlowLeftS > 0 ? fx.plagueSlowMultiplier : 1) *
    (s.hunterPursuitLeftS > 0 ? fx.pursuitMultiplier : 1);
  const vHunted =
    huntedSpeed(s.hunted, setup.huntedArmor, cfg, fx.braceReduction) *
    huntedStumbleMultiplier(s.huntedStumbleLeftS, cfg) *
    tracingSpeedMultiplier(s.huntedTrace !== null, cfg) *
    (s.bleedLeftS > 0 ? fx.bleedSlowMultiplier : 1) *
    (s.huntedBurstLeftS > 0
      ? activeEffect("blood-price", "burstMultiplier", 1)
      : 1);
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
        hunterStumble = cfg.combat.hunterStumbleS * fx.hunterStumbleMultiplier;
        stats = { ...stats, hunterTraceFails: stats.hunterTraceFails + 1 };
      }
      hunterTrace = null;
    }
  }
  let pursuitLeft = down(s.hunterPursuitLeftS, dt);
  let huntedTrace = s.huntedTrace;
  if (huntedTrace !== null) {
    const leftS = huntedTrace.leftS - dt;
    if (leftS > 0) huntedTrace = { ...huntedTrace, leftS };
    else {
      if (!huntedTrace.success) {
        const r = huntedFailsObstacle(hunted);
        hunted = r.state;
        stats = { ...stats, huntedTraceFails: stats.huntedTraceFails + 1 };
        // Pursuit (D-113): the hunter speeds up whenever the hunted fails a trace.
        if (fx.pursuitS > 0) pursuitLeft = fx.pursuitS;
        if (r.forgiven)
          stats = {
            ...stats,
            huntedFailsForgiven: stats.huntedFailsForgiven + 1,
          };
        else
          huntedStumble =
            cfg.combat.huntedStumbleS * fx.huntedStumbleMultiplier + fx.tangleS;
      }
      huntedTrace = null;
    }
  }

  // Reaching an obstacle starts its trace (D-03, D-10, D-40). One trace at a time per player.
  let hunterNext = s.hunterNext;
  const nextForHunter = s.obstacles[hunterNext];
  if (
    hunterTrace === null &&
    nextForHunter !== undefined &&
    nextForHunter.x <= hunterX
  ) {
    // Plague Cloud (D-113): the hunter's next trace gets less time.
    const cloud =
      armed.hunted === "plague-cloud"
        ? activeEffect("plague-cloud", "nextTraceTimeMultiplier", 1)
        : 1;
    if (cloud !== 1) armed = { ...armed, hunted: null };
    const limit = traceTimeLimitS(nextForHunter.tier, false, cfg) * cloud;
    hunterTrace = beginTrace(
      limit,
      judge("hunter", nextForHunter.tier, limit, fx.hunterToleranceBonus, 0),
    );
    hunterNext++;
  }
  let huntedNext = s.huntedNext;
  const nextForHunted = s.obstacles[huntedNext];
  if (
    huntedTrace === null &&
    nextForHunted !== undefined &&
    nextForHunted.x <= huntedX
  ) {
    // Miasma: the hunted's next trace gets less time.
    const miasma =
      armed.hunter === "miasma"
        ? activeEffect("miasma", "nextTraceTimeMultiplier", 1)
        : 1;
    if (miasma !== 1) armed = { ...armed, hunter: null };
    // Dread (D-113): the hunted's next trace gains points.
    const extra =
      armed.hunter === "dread" ? activeEffect("dread", "extraTracePoints") : 0;
    if (extra > 0) armed = { ...armed, hunter: null };
    // Martyr's Calm keeps full time while wounded; Faithful adds time to the first trace (D-113).
    const wounded = hunted.wounded && !fx.woundedTraceFullTime;
    const first = huntedNext === 0 ? fx.firstTraceTimeMultiplier : 1;
    const limit =
      traceTimeLimitS(nextForHunted.tier, wounded, cfg) * miasma * first;
    huntedTrace = beginTrace(
      limit,
      judge(
        "hunted",
        nextForHunted.tier,
        limit,
        fx.huntedToleranceBonus,
        extra,
      ),
    );
    huntedNext++;
  }

  // Attack window (D-41, D-89). Obstacles the hunted has passed and the hunter has not lie between
  // them; Iron Grip lets the attack pass one.
  const gap = huntedX - hunterX;
  const inRange = gap <= weapon.rangeM;
  const clearLine = huntedNext - hunterNext <= fx.obstaclesIgnored;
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
    armed,
    bleedLeftS: down(s.bleedLeftS, dt),
    huntedBurstLeftS: down(s.huntedBurstLeftS, dt),
    hunterPlagueSlowLeftS: down(s.hunterPlagueSlowLeftS, dt),
    crackdownLeftS: down(s.crackdownLeftS, dt),
    hunterPursuitLeftS: pursuitLeft,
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
      wcfg,
    );
  return open
    ? {
        ...next,
        // Execution Mark is spent on the window it opened.
        armed: markArmed ? { ...next.armed, hunter: null } : next.armed,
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
 * Armed skills fire here: Drag on a hit; Snag, Slip the Hook and Snare on a dodge; Blood Price when a
 * heart is lost; Foresight is spent on this window. Relentless shortens the miss stagger; a Villain's hit
 * starts the bleed trail (D-103); a hit on a Villain slows the hunter (A-02).
 * `pickTimeS` is how long the window stayed open; it counts against the round clock.
 * `leans` are the panels each Angle Wheel showed as the window opened (commit bonus, off by default).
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
  const { fx } = s;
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
  // Window skills are spent on this window: Foresight, Throw Off, Omen.
  let armed = s.armed;
  for (const id of ["foresight", "throw-off", "omen"])
    armed = consume({ ...s, armed }, "hunted", id);
  const cooldownS =
    (outcome === "dodge"
      ? after.cooldownS * fx.missStaggerMultiplier
      : after.cooldownS) + (outcome === "whiff" ? 0 : fx.carrierStaggerS);

  const base: RoundState = {
    ...s,
    t,
    hunted,
    stats,
    hunterStaggerLeftS: cooldownS,
    hunterMissSlowLeftS: after.hunterMissSlow
      ? cfg.combat.missSlowS
      : s.hunterMissSlowLeftS,
    hunterAimingS: 0,
    hunterTimeInRangeS: 0,
    lastOutcome: outcome,
    phase: "chase",
  };
  if (hunted.dead) {
    return {
      state: { ...base, armed, phase: "over", winner: "hunter" },
      outcome,
    };
  }

  let next: RoundState = base;
  if (after.heartLost) {
    // The hunted survives the hit: bleed trail, Plague Blood slow, Blood Price burst.
    next = {
      ...next,
      bleedLeftS: fx.bleedS > 0 ? fx.bleedS : next.bleedLeftS,
      hunterPlagueSlowLeftS:
        fx.plagueSlowS > 0 ? fx.plagueSlowS : next.hunterPlagueSlowLeftS,
      huntedBurstLeftS:
        armed.hunted === "blood-price"
          ? activeEffect("blood-price", "burstS")
          : next.huntedBurstLeftS,
    };
    armed = consume({ ...s, armed }, "hunted", "blood-price");
  }

  let obstacles = s.obstacles;
  if (after.gapM !== null) {
    const w = cfg.combat.weapons[s.setup.hunterWeapon];
    let gapM = after.gapM;
    if (outcome === "hit" && armed.hunter === "drag") {
      gapM = Math.max(w.rangeM, gapM - activeEffect("drag", "pullM"));
      armed = { ...armed, hunter: null };
    }
    if (outcome === "hit") {
      // Barbed Hook closes the gap; Penance opens it (D-113).
      if (fx.hitGapReductionM > 0)
        gapM = Math.max(w.rangeM, gapM - fx.hitGapReductionM);
      if (armed.hunted === "penance") {
        gapM += activeEffect("penance", "hitGapBonusM");
        armed = { ...armed, hunted: null };
      }
    }
    if (outcome === "dodge") {
      if (armed.hunter === "snag") {
        gapM =
          w.rangeM +
          (gapM - w.rangeM) * activeEffect("snag", "nextDodgeGapMultiplier", 1);
        armed = { ...armed, hunter: null };
      }
      if (armed.hunted === "slip-the-hook") {
        gapM += activeEffect("slip-the-hook", "repositionM");
        armed = { ...armed, hunted: null };
      }
      if (armed.hunted === "sidestep") {
        gapM += activeEffect("sidestep", "dodgeGapBonusM");
        armed = { ...armed, hunted: null };
      }
    }
    const huntedX = Math.max(s.hunterX + gapM, s.huntedX);
    if (outcome === "dodge" && armed.hunter === "snare") {
      // Snare: a net obstacle lands just ahead of where the hunted comes down.
      const net: Obstacle = { x: huntedX + 4, tier: "simple" };
      obstacles = [...obstacles, net].sort((a, b) => a.x - b.x);
      armed = { ...armed, hunter: null };
    }
    let huntedNext = s.huntedNext;
    while (
      huntedNext < obstacles.length &&
      (obstacles[huntedNext]?.x ?? Infinity) <= huntedX
    )
      huntedNext++;
    next = {
      ...next,
      obstacles,
      huntedX,
      huntedNext: Math.max(huntedNext, s.huntedNext),
      huntedTrace: null,
    };
  }
  next = { ...next, armed };
  if (t >= s.setup.lengthS) {
    return { state: { ...next, phase: "over", winner: "hunted" }, outcome };
  }
  return { state: next, outcome };
}

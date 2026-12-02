// Caedes Row shared rules. Created by Kymarli Fisher.
import { DEFAULT_CONFIG, type ArmorTier, type RulesConfig } from "./config";

/** The hunted's state within one round. Never mutated; every step returns a new one. */
export interface HuntedRoundState {
  /** D-34: hearts left this round (2, 1 or 0). */
  readonly hearts: number;
  /** D-36: true once the hunted has lost a heart this round. */
  readonly wounded: boolean;
  /** D-34: true once both hearts are gone; the hunter wins the round (D-90). */
  readonly dead: boolean;
  /** D-35: obstacle fails still forgiven by resilience this round. */
  readonly freeStumblesLeft: number;
}

/** D-37: hearts and resilience reset at the start of every round. */
export function startHuntedRound(
  cfg: RulesConfig = DEFAULT_CONFIG,
): HuntedRoundState {
  return {
    hearts: cfg.hunted.heartsPerRound,
    wounded: false,
    dead: false,
    freeStumblesLeft: cfg.hunted.freeStumblesPerRound,
  };
}

/** D-34: a hit costs one heart. The first lost heart wounds; the last one kills. */
export function takeHit(state: HuntedRoundState): HuntedRoundState {
  if (state.dead) {
    throw new Error("The hunted is already dead this round.");
  }
  const hearts = state.hearts - 1;
  return { ...state, hearts, wounded: true, dead: hearts <= 0 };
}

export interface ObstacleFailResult {
  readonly state: HuntedRoundState;
  /** D-35: true when resilience forgave this fail, so no stumble penalty applies. */
  readonly forgiven: boolean;
}

/** D-35, D-36: the first obstacle fail each round is forgiven; later fails cause a stumble. */
export function huntedFailsObstacle(
  state: HuntedRoundState,
): ObstacleFailResult {
  if (state.freeStumblesLeft > 0) {
    return {
      state: { ...state, freeStumblesLeft: state.freeStumblesLeft - 1 },
      forgiven: true,
    };
  }
  return { state, forgiven: false };
}

/**
 * The hunted's current speed in m/s (D-36, D-44, D-65).
 * Armor lowers base speed slightly but absorbs part of the wounded slowdown.
 */
export function huntedSpeed(
  state: HuntedRoundState,
  armor: ArmorTier = "none",
  cfg: RulesConfig = DEFAULT_CONFIG,
  extraWoundedReduction = 0,
): number {
  const a = cfg.armor[armor];
  const base = cfg.speeds.huntedMps * (1 - a.baseSpeedPenalty);
  if (!state.wounded) return base;
  // Brace adds to the armor's share of the wounded slowdown absorbed, never past all of it.
  const absorbed = Math.min(
    1,
    a.woundedSlowdownReduction + extraWoundedReduction,
  );
  const slowdown = (1 - cfg.hunted.woundedSpeedMultiplier) * (1 - absorbed);
  return base * (1 - slowdown);
}

/** D-36, D-55: the wounded hunted gets less time on obstacle line traces. */
export function huntedTraceTime(
  baseTimeS: number,
  state: HuntedRoundState,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  return state.wounded
    ? baseTimeS * cfg.hunted.woundedTraceTimeMultiplier
    : baseTimeS;
}

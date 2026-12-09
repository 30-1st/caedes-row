// Caedes Row shared rules. Created by Kymarli Fisher.
import { DEFAULT_CONFIG, type ObstacleTier, type RulesConfig } from "./config";

/** A point on the trace pop-up, in screen fractions from 0 to 1. */
export interface TracePoint {
  readonly x: number;
  readonly y: number;
}

/** D-55: tier odds for a round. Rounds between the first and the last blend, so later rounds lean harder. */
export function tierWeights(
  round: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): Record<ObstacleTier, number> {
  const o = cfg.obstacles;
  const t = Math.min(Math.max((round - 1) / (cfg.ritual.maxRounds - 1), 0), 1);
  const mix = (tier: ObstacleTier) =>
    o.tierWeightsFirstRound[tier] * (1 - t) + o.tierWeightsLastRound[tier] * t;
  return {
    simple: mix("simple"),
    medium: mix("medium"),
    complex: mix("complex"),
  };
}

/** D-55: draw an obstacle tier for this round. */
export function pickTier(
  round: number,
  rand: () => number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): ObstacleTier {
  const w = tierWeights(round, cfg);
  const total = w.simple + w.medium + w.complex;
  const roll = rand() * total;
  if (roll < w.simple) return "simple";
  if (roll < w.simple + w.medium) return "medium";
  return "complex";
}

/** D-55: how many points this obstacle's trace has (complex: 5 or 6). */
export function pointsForTier(
  tier: ObstacleTier,
  rand: () => number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const t = cfg.obstacles.tiers[tier];
  return t.minPoints + Math.floor(rand() * (t.maxPoints - t.minPoints + 1));
}

/** D-55, D-36: seconds allowed for a trace. A wounded hunted gets less time (hunted rules). */
export function traceTimeLimitS(
  tier: ObstacleTier,
  woundedHunted: boolean,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const base = cfg.obstacles.tiers[tier].timeS;
  return woundedHunted ? base * cfg.hunted.woundedTraceTimeMultiplier : base;
}

const dist = (a: TracePoint, b: TracePoint) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * D-03, D-10: whether a drawn line passes the trace.
 * The line must pass near every target point, in order, before time runs out.
 * `toleranceBonus` widens the tolerance, for example Vigilante's Road Sense (D-86).
 */
export function traceSucceeded(
  target: readonly TracePoint[],
  drawn: readonly TracePoint[],
  elapsedS: number,
  timeLimitS: number,
  toleranceBonus = 0,
  cfg: RulesConfig = DEFAULT_CONFIG,
): boolean {
  if (elapsedS > timeLimitS) return false;
  const tolerance = cfg.obstacles.traceToleranceNorm * (1 + toleranceBonus);
  let i = 0;
  for (const point of target) {
    while (
      i < drawn.length &&
      dist(drawn.at(i) as TracePoint, point) > tolerance
    )
      i++;
    if (i >= drawn.length) return false;
    i++;
  }
  return true;
}

/** D-59: mirror a trace left to right, so every obstacle configuration counts twice. */
export function mirrorTrace(points: readonly TracePoint[]): TracePoint[] {
  return points.map((p) => ({ x: 1 - p.x, y: p.y }));
}

/** D-42: speed multiplier while a player is tracing an obstacle line. */
export function tracingSpeedMultiplier(
  tracing: boolean,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  return tracing ? cfg.obstacles.tracingSpeedMultiplier : 1;
}

/** One obstacle on the straight path (D-09, D-10), at `x` metres from the hunter's start. */
export interface Obstacle {
  readonly x: number;
  readonly tier: ObstacleTier;
  /** D-59: what it looks like on this map (a spill, a market stall). */
  readonly kind?: string;
  /** D-59: the configuration is mirrored left to right; the trace route flips with it. */
  readonly mirrored?: boolean;
  /** D-59: the designed configuration it came from, so testing can check each one's balance. */
  readonly configuration?: string;
}

/**
 * D-55, D-59: lay this round's obstacles along the path: a calm first half, then a dense second half,
 * each tier drawn from the round's odds. Starting pacing until the designed configurations arrive in
 * Phase 5. Covers enough path for the hunted to run the whole round with room to spare.
 */
export function layObstacles(
  round: number,
  roundLengthS: number,
  rand: () => number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): Obstacle[] {
  const p = cfg.obstacles.pacing;
  const start = cfg.round.startGapM;
  const end = start + cfg.speeds.huntedMps * roundLengthS * 1.2;
  const middle = (start + end) / 2;
  const out: Obstacle[] = [];
  let x = start;
  for (;;) {
    const spacing = x < middle ? p.calmSpacingM : p.denseSpacingM;
    x += spacing * (1 + p.jitter * (rand() * 2 - 1));
    if (x > end) break;
    out.push({ x, tier: pickTier(round, rand, cfg) });
  }
  return out;
}

// Caedes Row shared rules. Created by Kymarli Fisher.
import {
  DEFAULT_CONFIG,
  type ArmorTier,
  type RulesConfig,
  type WeaponType,
} from "./config";
import type { Lineage } from "./roles";

/** D-46: weapon types each lineage may use. Heretics never wield a weapon. */
export function lineageWeaponTypes(lineage: Lineage): readonly WeaponType[] {
  switch (lineage) {
    case "executioner":
      return ["close", "mid"];
    case "villain":
      return ["mid", "long"];
    case "vigilante":
      return ["close", "mid"];
    case "heretic":
      return [];
  }
}

/**
 * D-46: armor weight by lineage. Heretics wear ritual garb only, which counts as none.
 * Executioners are never hunted, so their heavy armor only matters for looks (A-18).
 */
export function lineageArmor(lineage: Lineage): ArmorTier {
  switch (lineage) {
    case "executioner":
      return "heavy";
    case "villain":
      return "light";
    case "vigilante":
      return "medium";
    case "heretic":
      return "none";
  }
}

/** What the attack-window check needs to know right now. */
export interface WindowCheck {
  /** Distance between hunter and hunted in metres. */
  readonly distanceM: number;
  /** How long the hunted has been continuously within range, in seconds. */
  readonly timeInRangeS: number;
  /** True when no obstacle stands between the two players. */
  readonly clearLine: boolean;
  /**
   * Seconds a long-weapon hunter has been aiming. Aiming starts by locking on while the hunted is within
   * range; the aim then holds while the line stays clear, even as the hunted pulls away (D-89).
   */
  readonly aimingS: number;
  /** True while the hunter is staggered after a miss and cannot attack (D-36). */
  readonly staggered: boolean;
}

/**
 * D-41, D-89: whether the hunter's weapon conditions are met and the attack window may open.
 * Close and mid weapons need the hunted within range now. A long weapon checks range at lock-on
 * instead, so its window opens after 1 s of aim even if the slowed hunter lost a little ground.
 */
export function attackWindowOpen(
  weapon: WeaponType,
  c: WindowCheck,
  cfg: RulesConfig = DEFAULT_CONFIG,
): boolean {
  const w = cfg.combat.weapons[weapon];
  if (c.staggered) return false;
  if (w.aimS > 0 ? c.aimingS < w.aimS : c.distanceM > w.rangeM) return false;
  if (c.timeInRangeS < w.dwellS) return false;
  if (w.needsClearLine && !c.clearLine) return false;
  return true;
}

/** Temporary effects on the hunter's speed. */
export interface HunterSpeedState {
  /** Seconds left of the post-miss slowdown (D-36). */
  readonly missSlowLeftS: number;
  /** True while aiming a long weapon (D-89). */
  readonly aiming: boolean;
  /** Seconds left of an obstacle stumble (D-36). */
  readonly stumbleLeftS: number;
  /** Seconds elapsed in the round. */
  readonly roundElapsedS: number;
  /** Length of the current round in seconds. */
  readonly roundLengthS: number;
}

/**
 * The hunter's current speed in m/s (D-36, D-44, D-89).
 * Base 7 m/s, climbing slightly as the round heats up; slowed by a miss, by aiming and by stumbles.
 * Slowdowns multiply. Skill modifiers apply on top in the skills rules.
 */
export function hunterSpeed(
  s: HunterSpeedState,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const c = cfg.combat;
  const progress =
    s.roundLengthS > 0
      ? Math.min(Math.max(s.roundElapsedS / s.roundLengthS, 0), 1)
      : 0;
  let speed = cfg.speeds.hunterMps * (1 + c.hunterHeatMaxBonus * progress);
  if (s.missSlowLeftS > 0) speed *= c.missSlowMultiplier;
  if (s.aiming) speed *= c.aimSlowMultiplier;
  if (s.stumbleLeftS > 0) speed *= c.hunterStumbleMultiplier;
  return speed;
}

/** D-36: the hunted's speed multiplier while stumbling after a failed (unforgiven) obstacle. */
export function huntedStumbleMultiplier(
  stumbleLeftS: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  return stumbleLeftS > 0 ? cfg.combat.huntedStumbleMultiplier : 1;
}

/** D-39, A-03: where the hunted ends up after a dodge: this many metres from the hunter. */
export function gapAfterDodgeM(
  weapon: WeaponType,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const w = cfg.combat.weapons[weapon];
  return w.rangeM + w.dodgeGapBeyondRangeM;
}

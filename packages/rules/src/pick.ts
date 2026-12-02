// Caedes Row shared rules. Created by Kymarli Fisher.
import { DEFAULT_CONFIG, type RulesConfig, type WeaponType } from "./config";

/** The three panels of the probability window (design doc, D-08). */
export type Panel = "left" | "center" | "right";

export const PANELS: readonly Panel[] = ["left", "center", "right"];

/**
 * What a resolved pick means (D-38, D-39, D-100).
 * - hit: the hunted loses a heart.
 * - dodge: the hunter missed; the hunted gains distance and the hunter staggers.
 * - whiff: neither player picked. Neutral (D-100): no heart lost, no distance gained, the window
 *   closes and the hunter waits the 2 s whiff cooldown (config pick.whiffCooldownS).
 */
export type PickOutcome = "hit" | "dodge" | "whiff";

/** D-93: a pick counts only if made within the 2 s window. */
export function isPickInTime(
  secondsAfterOpen: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): boolean {
  return secondsAfterOpen >= 0 && secondsAfterOpen <= cfg.pick.windowS;
}

/**
 * Resolve the probability window. Picks are locked on the server before either is shown (D-76);
 * this function only sees them after both are locked. `null` means no pick in time.
 *
 * - Same panel: hit. Different panels: dodge (D-39).
 * - Hunted did not pick: counts as a hit. Hunter did not pick: counts as a miss, so a dodge (D-38).
 * - Neither picked: neutral whiff (D-100).
 */
export function resolvePick(
  hunterPick: Panel | null,
  huntedPick: Panel | null,
): PickOutcome {
  if (hunterPick === null && huntedPick === null) return "whiff";
  if (huntedPick === null) return "hit";
  if (hunterPick === null) return "dodge";
  return hunterPick === huntedPick ? "hit" : "dodge";
}

/**
 * Seconds until a hunter at `gapBeyondRangeM` metres outside attack range is back in range,
 * given both speeds in m/s. Infinity when the hunter is not faster.
 */
export function secondsUntilInRange(
  gapBeyondRangeM: number,
  hunterMps: number,
  huntedMps: number,
): number {
  const closing = hunterMps - huntedMps;
  if (gapBeyondRangeM <= 0) return 0;
  if (closing <= 0) return Infinity;
  return gapBeyondRangeM / closing;
}

/**
 * D-39: the gap beyond attack range a dodge must open so the hunted is safe for the target time.
 * Example with base speeds 7 and 6.5 m/s and the 10 s target: 5 m.
 * The miss stagger also blocks attacks (D-36); safety is whichever lasts longer, so weapons with a
 * long stagger (long range, A-03) need a smaller gap. Each weapon's gap and stagger live in the config.
 */
export function dodgeGapForSafety(
  hunterMps: number,
  huntedMps: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  return Math.max(0, (hunterMps - huntedMps) * cfg.dodge.safetyTargetS);
}

/** D-39: seconds of safety after a dodge: the longer of the miss stagger and the time to close the gap. */
export function dodgeSafetySeconds(
  gapBeyondRangeM: number,
  missStaggerS: number,
  hunterMps: number,
  huntedMps: number,
): number {
  return Math.max(
    missStaggerS,
    secondsUntilInRange(gapBeyondRangeM, hunterMps, huntedMps),
  );
}

/** What an attack leaves behind (D-38, D-100, D-101). */
export interface AttackAftermath {
  /** D-101: a hit costs the hunted a heart. */
  readonly heartLost: boolean;
  /**
   * D-101: distance from hunter to hunted once the attack resolves: the weapon's range plus its dodge
   * gap, for a hit or a dodge alike. `null` for a whiff, which moves nobody (D-100).
   */
  readonly gapM: number | null;
  /** Seconds before the hunter's next attack window: the weapon stagger, or the whiff cooldown. */
  readonly cooldownS: number;
  /** D-36: only a miss slows the hunter (20% for 1 s); a hit does not, and there is no speed boost (D-101). */
  readonly hunterMissSlow: boolean;
}

/** Whether each player's locked pick matched the lean their Angle Wheel showed (proposed rule). */
export interface LeanFollowed {
  readonly hunter: boolean;
  readonly hunted: boolean;
}
export const NO_LEAN: LeanFollowed = { hunter: false, hunted: false };

/**
 * D-38, D-39, D-100, D-101: the aftermath of a resolved pick for a hunter using this weapon.
 * With the proposed Angle Wheel rule on, following your own lean moves the gap (config angleWheel).
 */
export function afterAttack(
  outcome: PickOutcome,
  weapon: WeaponType,
  cfg: RulesConfig = DEFAULT_CONFIG,
  lean: LeanFollowed = NO_LEAN,
): AttackAftermath {
  if (outcome === "whiff") {
    return {
      heartLost: false,
      gapM: null,
      cooldownS: cfg.pick.whiffCooldownS,
      hunterMissSlow: false,
    };
  }
  const w = cfg.combat.weapons[weapon];
  const aw = cfg.angleWheel;
  let gapM = w.rangeM + w.dodgeGapBeyondRangeM;
  if (outcome === "dodge" && lean.hunted) gapM += aw.leanDodgeBonusM;
  if (outcome === "hit" && lean.hunter)
    gapM = Math.max(w.rangeM, gapM - aw.leanHitPullM);
  return {
    heartLost: outcome === "hit",
    gapM,
    cooldownS: w.missStaggerS,
    hunterMissSlow: outcome === "dodge",
  };
}

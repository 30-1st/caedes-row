// Caedes Row shared rules. Created by Kymarli Fisher.
import { DEFAULT_CONFIG, type RulesConfig } from "./config";

export type Role = "hunter" | "hunted";

/** Round lengths are kept to 0.1 s so repeated cuts never drift (52 then 39.2). */
const roundTenth = (s: number): number => Math.round(s * 10) / 10;

/**
 * Length of the next round in seconds (D-31, D-33).
 *
 * @param currentS length of the round that just ended
 * @param winner which role won the round that just ended
 * @param huntedStreak consecutive hunted round wins INCLUDING the one that just ended (0 if the hunter won)
 * @param streakBonus back-to-back bonus; defaults to the config value. Martyr's Third Wind passes 1.25 (A-01).
 */
export function nextRoundLength(
  currentS: number,
  winner: Role,
  huntedStreak: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
  streakBonus: number = cfg.timer.huntedStreakBonus,
): number {
  const t = cfg.timer;
  if (winner === "hunter") {
    // D-33: +15 s, capped at 90 s. A hunter win also resets the hunted streak (A-16).
    return roundTenth(Math.min(currentS + t.hunterWinAddS, t.maxRoundS));
  }
  // D-31: -8 s, or -8 s plus the bonus when this is a back-to-back hunted win. Floor at 30 s.
  const cut =
    huntedStreak >= 2 ? t.huntedWinCutS * (1 + streakBonus) : t.huntedWinCutS;
  return roundTenth(Math.max(currentS - cut, t.minRoundS));
}

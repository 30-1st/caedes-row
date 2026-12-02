// Caedes Row shared rules. Created by Kymarli Fisher.
// Diamond earnings, prices and roster limits (D-12, D-24, D-29, D-30, D-87, D-88, D-99).
// Only the server ever applies these to a real wallet (D-92); the client may only display them.
import { DEFAULT_CONFIG, type RulesConfig } from "./config";
import type { Lineage } from "./roles";

/** D-87, D-88, D-99: diamonds earned for one ritual. */
export function ritualPayout(
  opts: { ranked: boolean; won: boolean; firstWinOfDay: boolean },
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const e = cfg.economy.earnings;
  if (!opts.ranked) return e.practice;
  if (!opts.won) return e.rankedLoss;
  return e.rankedWin + (opts.firstWinOfDay ? e.firstWinOfDay : 0);
}

/** D-88: price of a character's next skill, given how many it has unlocked (0 to 3). */
export function skillUnlockCost(
  alreadyUnlocked: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const price =
    alreadyUnlocked < 0
      ? undefined
      : cfg.economy.prices.skills.at(alreadyUnlocked);
  if (price === undefined) {
    throw new Error("A class has only 4 skills.");
  }
  return price;
}

export interface RosterCharacter {
  readonly lineage: Lineage;
  readonly skillsUnlocked: number;
}

/**
 * D-24, D-29, D-30: whether a player may create a new character in a lineage.
 * The lineage must be unlocked. The first character there is always allowed; the second needs
 * 3 skills on the first; there is never a third.
 */
export function canCreateCharacter(
  lineage: Lineage,
  unlockedLineages: readonly Lineage[],
  roster: readonly RosterCharacter[],
  cfg: RulesConfig = DEFAULT_CONFIG,
): boolean {
  if (!unlockedLineages.includes(lineage)) return false;
  const here = roster.filter((c) => c.lineage === lineage);
  if (here.length === 0) return true;
  if (here.length >= cfg.economy.roster.charactersPerLineage) return false;
  return (
    (here.at(0)?.skillsUnlocked ?? 0) >=
    cfg.economy.roster.skillsForSecondCharacter
  );
}

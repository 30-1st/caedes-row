// Caedes Row shared rules. Created by Kymarli Fisher.
// Diamond earnings, prices and roster limits (D-12, D-24, D-29, D-30, D-87, D-88, D-99).
// Only the server ever applies these to a real wallet (D-92); the client may only display them.
import { DEFAULT_CONFIG, type RulesConfig } from "./config";
import { CLASSES, type ClassId } from "./content";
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
  readonly classId: ClassId;
  readonly skillsUnlocked: number;
}

/**
 * D-24, D-29, D-30, D-83: whether a player may create a new character of this class.
 * The class's lineage must be unlocked. The first character in a lineage is always allowed. The
 * second needs 3 skills on the first and must take the lineage's other class (a class is permanent,
 * so this is the only way to get it). There is never a third.
 */
export function canCreateCharacter(
  classId: ClassId,
  unlockedLineages: readonly Lineage[],
  roster: readonly RosterCharacter[],
  cfg: RulesConfig = DEFAULT_CONFIG,
): boolean {
  const lineage = CLASSES[classId].lineage;
  if (!unlockedLineages.includes(lineage)) return false;
  const here = roster.filter((c) => CLASSES[c.classId].lineage === lineage);
  const first = here.at(0);
  if (first === undefined) return true;
  if (here.length >= cfg.economy.roster.charactersPerLineage) return false;
  if (first.classId === classId) return false;
  return first.skillsUnlocked >= cfg.economy.roster.skillsForSecondCharacter;
}

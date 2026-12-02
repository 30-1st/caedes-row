// Caedes Row shared rules. Created by Kymarli Fisher.
// A player's kit in a round: lineage trait plus the 1 active and 1 passive brought in (D-52, D-84, D-86).
// Effects read their numbers from the skill and trait data in content.ts, never from here.
import { SKILLS, TRAITS } from "./content";
import type { Lineage } from "./roles";

export interface Kit {
  readonly lineage: Lineage;
  /** Skill id of the active brought in, or null for an empty slot. */
  readonly active: string | null;
  /** Skill id of the passive brought in, or null for an empty slot. */
  readonly passive: string | null;
}

/** A number from a skill's effect data, if this kit carries that skill (active or passive). */
export function skillValue(
  kit: Kit | undefined,
  skillId: string,
  key: string,
): number | undefined {
  if (!kit || (kit.active !== skillId && kit.passive !== skillId))
    return undefined;
  return SKILLS.find((s) => s.id === skillId)?.effect[key];
}

/** A number from the kit's lineage trait (D-86). */
export function traitValue(
  kit: Kit | undefined,
  key: string,
): number | undefined {
  return kit ? TRAITS[kit.lineage].effect[key] : undefined;
}

/** True when this kit carries the skill as its passive. */
export const hasPassive = (kit: Kit | undefined, skillId: string): boolean =>
  kit?.passive === skillId;

/**
 * Starting value, in no decision yet: each active skill can be used once per round, unless its data sets
 * a ritual limit (Foresight: once per ritual, D-103).
 */
export const ACTIVE_USES_PER_ROUND = 1;

/**
 * How many times this kit's active can be used in the coming round, given how many times it has been
 * used earlier in the ritual. The server and the simulator track the count; the rule lives here.
 */
export function activeUsesForRound(
  kit: Kit | undefined,
  usedThisRitual: number,
): number {
  if (!kit?.active) return 0;
  const perRitual = SKILLS.find((s) => s.id === kit.active)?.effect
    .usesPerRitual;
  if (perRitual === undefined) return ACTIVE_USES_PER_ROUND;
  return Math.max(
    0,
    Math.min(ACTIVE_USES_PER_ROUND, perRitual - usedThisRitual),
  );
}

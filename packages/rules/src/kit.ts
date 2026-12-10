// Caedes Row rules: what a character brings into a ritual, and what it can use once per ritual.
// Created by Kymarli Fisher. Moved here from the simulator and the client so the server shares it (BRIEF rule 8).
import { CLASSES, SKILLS, type ClassId } from "./content";
import type { Lineage } from "./roles";
import type { Role } from "./timer";
import { useActive, type RoundState } from "./round";
import type { Kit } from "./skills";
import type { RulesConfig } from "./config";

export interface Character {
  readonly lineage: Lineage;
  readonly classId: ClassId;
}

export interface KitOptions {
  /** Whether skills come along (the simulator compares with and without; D-109's tutorial plays without). */
  readonly skills?: boolean;
  /** Skill ids left out, to measure what each is worth. */
  readonly exclude?: readonly string[];
  /** Lineage traits come along unless false (D-109's tutorial plays without them). */
  readonly traits?: boolean;
  /** D-84: the skill ids the player chose to bring; any slot left empty takes the starting skill. */
  readonly loadout?: readonly string[];
}

/** D-84: the skills a class offers for one role, split into actives and passives. */
export function skillOptions(classId: ClassId, role: Role) {
  const all = SKILLS.filter((s) => s.classId === classId && s.role === role);
  return {
    actives: all.filter((s) => s.kind === "active").map((s) => s.id),
    passives: all.filter((s) => s.kind === "passive").map((s) => s.id),
  };
}

/**
 * D-84, D-113: the kit a character brings for the role it plays: one active and one passive of its class
 * for that role (the player's loadout, or the starting set when none is given), plus its lineage trait
 * (D-86). Every skill counts as unlocked here; the server limits it to the ones owned (D-92).
 */
export function kitFor(c: Character, role: Role, opts: KitOptions = {}): Kit {
  const exclude = opts.exclude ?? [];
  const { actives, passives } = skillOptions(c.classId, role);
  const choose = (ids: string[]) => {
    const allowed = ids.filter((id) => !exclude.includes(id));
    return allowed.find((id) => opts.loadout?.includes(id)) ?? allowed[0];
  };
  const picked = [choose(actives), choose(passives)].filter(
    (id): id is string => id !== undefined,
  );
  return {
    lineage: c.lineage,
    ...(opts.traits === false ? { traits: false } : {}),
    skills: opts.skills === false ? [] : picked,
  };
}

/** The class's weapon, for the hunter (D-46, D-83). Heretic classes have none and never hunt. */
export function weaponOf(c: Character) {
  const w = CLASSES[c.classId].weapon;
  if (w === null)
    throw new Error(`${c.classId} has no weapon and cannot hunt.`);
  return w;
}

/** What each side has used so far this ritual: actives with a per-ritual limit, and Prophecy (D-86). */
export interface RitualUses {
  readonly activesUsed: Readonly<Record<Role, number>>;
  readonly prophecyLeft: number;
}

/** A fresh ritual: no actives used; a Heretic hunted holds one Prophecy when traits are on (D-86). */
export function newRitualUses(huntedKit: Kit, traitsOn = true): RitualUses {
  const on = traitsOn && huntedKit.traits !== false;
  return {
    activesUsed: { hunter: 0, hunted: 0 },
    prophecyLeft: on && huntedKit.lineage === "heretic" ? 1 : 0,
  };
}

/** D-52: press the skill button. The round marks it used; the ritual counts it toward its limit. */
export function pressSkill(
  s: RoundState,
  who: Role,
  uses: RitualUses,
  cfg?: RulesConfig,
): { state: RoundState; uses: RitualUses } {
  const before = s.activeUsed[who];
  const state = useActive(s, who, uses.activesUsed[who], cfg);
  if (!state.activeUsed[who] || before) return { state, uses };
  return {
    state,
    uses: {
      ...uses,
      activesUsed: { ...uses.activesUsed, [who]: uses.activesUsed[who] + 1 },
    },
  };
}

/**
 * Prophecy (Heretic, D-86, D-104): once per ritual, on a pick that can end the round (the hunted is
 * wounded), the hunted reads the hunter's tell at full brightness. Spent when it fires.
 */
export function takeProphecy(
  s: RoundState,
  uses: RitualUses,
): { prophecy: boolean; uses: RitualUses } {
  if (uses.prophecyLeft <= 0 || !s.hunted.wounded)
    return { prophecy: false, uses };
  return {
    prophecy: true,
    uses: { ...uses, prophecyLeft: uses.prophecyLeft - 1 },
  };
}

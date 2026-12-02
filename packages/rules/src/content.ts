// Caedes Row shared rules. Created by Kymarli Fisher.
// Classes, skills and traits as data (D-83 to D-86). Effect numbers are starting values for testing,
// except where a decision fixed them (Third Wind 125%, A-01; Plague Blood 1 s slow, A-02).
import type { WeaponType } from "./config";
import { allowedRoles, type Lineage } from "./roles";
import type { Role } from "./timer";

export type ClassId =
  | "headsman"
  | "chainbearer"
  | "plaguebringer"
  | "hookhand"
  | "enforcer"
  | "netcaster"
  | "prophet"
  | "martyr";

export interface ClassDef {
  readonly id: ClassId;
  readonly name: string;
  readonly lineage: Lineage;
  /** D-83: the weapon the class receives at the baptism (D-91). Heretic classes have none (D-46). */
  readonly weapon: WeaponType | null;
}

/** D-83: two classes per lineage. */
export const CLASSES: Readonly<Record<ClassId, ClassDef>> = {
  headsman: {
    id: "headsman",
    name: "Headsman",
    lineage: "executioner",
    weapon: "close",
  },
  chainbearer: {
    id: "chainbearer",
    name: "Chainbearer",
    lineage: "executioner",
    weapon: "mid",
  },
  plaguebringer: {
    id: "plaguebringer",
    name: "Plaguebringer",
    lineage: "villain",
    weapon: "long",
  },
  hookhand: {
    id: "hookhand",
    name: "Hookhand",
    lineage: "villain",
    weapon: "mid",
  },
  enforcer: {
    id: "enforcer",
    name: "Enforcer",
    lineage: "vigilante",
    weapon: "close",
  },
  netcaster: {
    id: "netcaster",
    name: "Netcaster",
    lineage: "vigilante",
    weapon: "mid",
  },
  prophet: { id: "prophet", name: "Prophet", lineage: "heretic", weapon: null },
  martyr: { id: "martyr", name: "Martyr", lineage: "heretic", weapon: null },
};

export type SkillKind = "active" | "passive";

export interface SkillDef {
  readonly id: string;
  readonly name: string;
  readonly classId: ClassId;
  readonly kind: SkillKind;
  /** The role the skill is used in. */
  readonly role: Role;
  readonly summary: string;
  /** Tunable effect values, read by the systems that apply them. */
  readonly effect: Readonly<Record<string, number>>;
}

/** D-85: the 16 starting skills. The other 16 are drafted in production for Khma's approval. */
export const SKILLS: readonly SkillDef[] = [
  {
    id: "relentless",
    name: "Relentless",
    classId: "headsman",
    kind: "passive",
    role: "hunter",
    summary: "Shorter miss stagger",
    effect: { missStaggerMultiplier: 0.7 },
  },
  {
    id: "execution-mark",
    name: "Execution Mark",
    classId: "headsman",
    kind: "active",
    role: "hunter",
    summary: "The next attack window opens from a little farther away",
    effect: { rangeBonusM: 0.5 },
  },
  {
    id: "drag",
    name: "Drag",
    classId: "chainbearer",
    kind: "active",
    role: "hunter",
    summary: "A hit also pulls the hunted closer",
    effect: { pullM: 0.75 }, // D-105 (was 1.5 m)
  },
  {
    id: "iron-grip",
    name: "Iron Grip",
    classId: "chainbearer",
    kind: "passive",
    role: "hunter",
    summary: "Mid attacks pass one obstacle",
    effect: { obstaclesIgnored: 1 },
  },
  {
    id: "miasma",
    name: "Miasma",
    classId: "plaguebringer",
    kind: "active",
    role: "hunter",
    summary: "The hunted's next obstacle trace gets less time",
    effect: { nextTraceTimeMultiplier: 0.8 },
  },
  {
    id: "fever-sight",
    name: "Fever Sight",
    classId: "plaguebringer",
    kind: "passive",
    role: "hunter",
    summary: "The bleed trail lasts longer",
    effect: { bleedTrailBonusS: 2 },
  },
  {
    id: "snag",
    name: "Snag",
    classId: "hookhand",
    kind: "active",
    role: "hunter",
    summary: "The hunted's next dodge gains less distance",
    effect: { nextDodgeGapMultiplier: 0.7 },
  },
  {
    id: "slip-the-hook",
    name: "Slip the Hook",
    classId: "hookhand",
    kind: "active",
    role: "hunted",
    summary: "One free reposition after a dodge",
    effect: { repositionM: 1 },
  },
  {
    id: "crackdown",
    name: "Crackdown",
    classId: "enforcer",
    kind: "active",
    role: "hunter",
    summary: "The hunted's head-angle tell shows brighter for 5 s",
    effect: { tellBoostS: 5 },
  },
  {
    id: "brace",
    name: "Brace",
    classId: "enforcer",
    kind: "passive",
    role: "hunted",
    summary: "Softer wounded state",
    effect: { woundedSlowdownReduction: 0.3 },
  },
  {
    id: "snare",
    name: "Snare",
    classId: "netcaster",
    kind: "active",
    role: "hunter",
    summary: "Drops a net obstacle ahead of the hunted",
    effect: { obstaclesSpawned: 1 },
  },
  {
    id: "cut-loose",
    name: "Cut Loose",
    classId: "netcaster",
    kind: "passive",
    role: "hunted",
    summary: "Faster recovery from stumbles",
    effect: { stumbleDurationMultiplier: 0.6 },
  },
  {
    id: "foresight",
    name: "Foresight",
    classId: "prophet",
    kind: "active",
    role: "hunted",
    summary: "Rules out one panel, once per ritual",
    // D-105: once per ritual (was once per round, worth about 16 points to Prophet in run 06).
    effect: { panelsRuledOut: 1, usesPerRitual: 1 },
  },
  {
    id: "doubt",
    name: "Doubt",
    classId: "prophet",
    kind: "passive",
    role: "hunted",
    summary:
      "The head-angle tell flickers now and then, so the hunter reads it less reliably",
    effect: { tellFlickerChance: 0.25 },
  },
  {
    id: "third-wind",
    name: "Third Wind",
    classId: "martyr",
    kind: "passive",
    role: "hunted",
    summary: "Back-to-back streak bonus rises from 60% to 125% (A-01)",
    effect: { streakBonus: 1.25 },
  },
  {
    id: "blood-price",
    name: "Blood Price",
    classId: "martyr",
    kind: "active",
    role: "hunted",
    summary: "Losing a heart triggers a short speed burst",
    effect: { burstMultiplier: 1.3, burstS: 3 }, // D-105 (was 1.2x for 2 s)
  },
];

export interface TraitDef {
  readonly lineage: Lineage;
  readonly name: string;
  readonly summary: string;
  readonly effect: Readonly<Record<string, number>>;
}

/** D-86: one always-on trait per lineage. */
export const TRAITS: Readonly<Record<Lineage, TraitDef>> = {
  villain: {
    lineage: "villain",
    name: "Plague Blood",
    summary:
      "As hunter, hits leave a bleed trail; as hunted, a hit taken slows the hunter for 1 s",
    // D-103: the bleed trail slows the bleeding hunted slightly (5% for 3 s) and shows on screen.
    // A-02: as hunted, a hit taken slows the hunter for 1 s (20%, like a miss).
    effect: {
      bleedTrailS: 3,
      bleedSlowMultiplier: 0.95,
      hitSlowsHunterS: 1,
      hitSlowsHunterMultiplier: 0.8,
    },
  },
  executioner: {
    lineage: "executioner",
    name: "Preservation",
    summary: "Stumbles wear off faster",
    effect: { stumbleDurationMultiplier: 0.7 },
  },
  vigilante: {
    lineage: "vigilante",
    name: "Road Sense",
    summary: "Line traces are more forgiving",
    effect: { traceToleranceBonus: 0.25 },
  },
  heretic: {
    lineage: "heretic",
    name: "Prophecy",
    summary:
      "Once per ritual, the hunter's tell at full brightness for one pick",
    effect: { fullBrightPicksPerRitual: 1 },
  },
};

export function skillsForClass(classId: ClassId): SkillDef[] {
  return SKILLS.filter((s) => s.classId === classId);
}

/**
 * D-84: the skill slots a class has: 2 actives and 2 passives.
 * Either-role lineages get one active and one passive per role; locked lineages get all four in their role.
 */
export function skillSlots(
  classId: ClassId,
): { role: Role; kind: SkillKind }[] {
  const roles = allowedRoles(CLASSES[classId].lineage);
  if (roles.length === 2) {
    return [
      { role: "hunter", kind: "active" },
      { role: "hunter", kind: "passive" },
      { role: "hunted", kind: "active" },
      { role: "hunted", kind: "passive" },
    ];
  }
  const role = roles[0] as Role;
  return [
    { role, kind: "active" },
    { role, kind: "active" },
    { role, kind: "passive" },
    { role, kind: "passive" },
  ];
}

/**
 * D-84, D-52: a player brings 1 active and 1 passive into a ritual, both unlocked, both from the
 * character's class, and both for the role the character plays this ritual. Returns problems found.
 * A slot may be empty (null): a new character owns only its free first skill (D-88), and the coin
 * toss can give an either-role character the role it has no skills for yet (D-98).
 */
export function validateLoadout(
  classId: ClassId,
  role: Role,
  activeId: string | null,
  passiveId: string | null,
  unlockedSkillIds: readonly string[],
): string[] {
  const problems: string[] = [];
  const check = (id: string, kind: SkillKind) => {
    const s = SKILLS.find((x) => x.id === id);
    if (!s) return problems.push(`Unknown skill: ${id}`);
    if (s.classId !== classId)
      problems.push(`${s.name} belongs to another class`);
    if (s.kind !== kind)
      problems.push(
        `${s.name} is not ${kind === "active" ? "an active" : "a passive"} skill`,
      );
    if (s.role !== role)
      problems.push(`${s.name} is for the ${s.role}, not the ${role}`);
    if (!unlockedSkillIds.includes(id))
      problems.push(`${s.name} is not unlocked`);
    return problems.length;
  };
  if (activeId !== null) check(activeId, "active");
  if (passiveId !== null) check(passiveId, "passive");
  return problems;
}

// Caedes Row shared rules. Created by Kymarli Fisher.
// What a character brings into a round: lineage trait and loadout skills (D-52, D-84, D-86), turned
// into the numbers the round engine applies. Effect values come from the skill and trait data in
// content.ts, so tuning a skill never touches engine code.
import { SKILLS, TRAITS } from "./content";
import type { Panel } from "./pick";
import { PANELS } from "./pick";
import type { Lineage } from "./roles";

/** A player's kit for one ritual: lineage (for the trait) and the skill ids brought in (D-84). */
export interface Kit {
  readonly lineage: Lineage;
  readonly skills: readonly string[];
  /** D-86 traits are on unless this is false (D-109: the tutorial ritual plays without them). */
  readonly traits?: boolean;
}

const effectOf = (id: string): Readonly<Record<string, number>> =>
  SKILLS.find((s) => s.id === id)?.effect ?? {};

const has = (kit: Kit | undefined, id: string) =>
  kit !== undefined && kit.skills.includes(id);

/** The always-on numbers for one round, from both kits (passives and traits). */
export interface KitEffects {
  /** Relentless: shorter miss stagger. */
  readonly missStaggerMultiplier: number;
  /** Preservation (Executioner trait): the hunter's stumbles wear off faster. */
  readonly hunterStumbleMultiplier: number;
  /** Cut Loose: the hunted's stumbles wear off faster. */
  readonly huntedStumbleMultiplier: number;
  /** Iron Grip: obstacles a mid attack can pass through. */
  readonly obstaclesIgnored: number;
  /** Brace: extra share of the wounded slowdown absorbed. */
  readonly braceReduction: number;
  /** Road Sense (Vigilante trait): trace tolerance bonus for each side. */
  readonly hunterToleranceBonus: number;
  readonly huntedToleranceBonus: number;
  /** D-103 bleed trail: seconds and speed multiplier after a Villain hunter's hit (Fever Sight lengthens it). */
  readonly bleedS: number;
  readonly bleedSlowMultiplier: number;
  /** A-02 Plague Blood as hunted: a hit taken slows the hunter. */
  readonly plagueSlowS: number;
  readonly plagueSlowMultiplier: number;
  /** Doubt: chance the hunted's tell flickers and misleads. */
  readonly huntedTellFlicker: number;
  /** Third Wind: back-to-back streak bonus (A-01), applied by the ritual. */
  readonly streakBonus: number | null;
  /** D-113 passives. Patient Blade: lean clarity added on the window after a dodge. */
  readonly clarityAfterDodge: number;
  /** Long Links: extra mid range, in metres. */
  readonly midRangeBonusM: number;
  /** Carrier: seconds added to the hunter's stagger after a hit or dodge. */
  readonly carrierStaggerS: number;
  /** Barbed Hook: metres taken off the gap after a hit. */
  readonly hitGapReductionM: number;
  /** Slick: extra forgiven trace fails each round. */
  readonly extraFreeStumbles: number;
  /** Pursuit: the hunter's speed boost after the hunted fails a trace. */
  readonly pursuitMultiplier: number;
  readonly pursuitS: number;
  /** Tangle: seconds added to the hunted's stumble. */
  readonly tangleS: number;
  /** Faithful: the hunted's first trace each round gets this much more time. */
  readonly firstTraceTimeMultiplier: number;
  /** Martyr's Calm: a wounded hunted keeps full trace time. */
  readonly woundedTraceFullTime: boolean;
  /** The active skill each side brought, if any. */
  readonly hunterActive: string | null;
  readonly huntedActive: string | null;
}

/** D-84, D-86: combine both kits into the numbers the engine applies. */
export function kitEffects(hunter?: Kit, hunted?: Kit): KitEffects {
  const villainTrait = TRAITS.villain.effect;
  const executionerTrait = TRAITS.executioner.effect;
  const vigilanteTrait = TRAITS.vigilante.effect;
  /** The lineage whose trait applies, or null when traits are off (D-109). */
  const trait = (kit?: Kit) =>
    kit && kit.traits !== false ? kit.lineage : null;
  const activeOf = (kit?: Kit) =>
    kit?.skills.find(
      (id) => SKILLS.find((s) => s.id === id)?.kind === "active",
    ) ?? null;
  const bleedBase =
    trait(hunter) === "villain" ? (villainTrait.bleedTrailS ?? 0) : 0;
  return {
    missStaggerMultiplier: has(hunter, "relentless")
      ? (effectOf("relentless").missStaggerMultiplier ?? 1)
      : 1,
    hunterStumbleMultiplier:
      trait(hunter) === "executioner"
        ? (executionerTrait.stumbleDurationMultiplier ?? 1)
        : 1,
    huntedStumbleMultiplier: has(hunted, "cut-loose")
      ? (effectOf("cut-loose").stumbleDurationMultiplier ?? 1)
      : 1,
    obstaclesIgnored: has(hunter, "iron-grip")
      ? (effectOf("iron-grip").obstaclesIgnored ?? 0)
      : 0,
    braceReduction: has(hunted, "brace")
      ? (effectOf("brace").woundedSlowdownReduction ?? 0)
      : 0,
    hunterToleranceBonus:
      trait(hunter) === "vigilante"
        ? (vigilanteTrait.traceToleranceBonus ?? 0)
        : 0,
    huntedToleranceBonus:
      trait(hunted) === "vigilante"
        ? (vigilanteTrait.traceToleranceBonus ?? 0)
        : 0,
    bleedS:
      bleedBase > 0
        ? bleedBase +
          (has(hunter, "fever-sight")
            ? (effectOf("fever-sight").bleedTrailBonusS ?? 0)
            : 0)
        : 0,
    bleedSlowMultiplier: villainTrait.bleedSlowMultiplier ?? 1,
    plagueSlowS:
      trait(hunted) === "villain" ? (villainTrait.hitSlowsHunterS ?? 0) : 0,
    plagueSlowMultiplier: villainTrait.hitSlowsHunterMultiplier ?? 1,
    huntedTellFlicker: has(hunted, "doubt")
      ? (effectOf("doubt").tellFlickerChance ?? 0)
      : 0,
    streakBonus: has(hunted, "third-wind")
      ? (effectOf("third-wind").streakBonus ?? null)
      : null,
    clarityAfterDodge: has(hunter, "patient-blade")
      ? (effectOf("patient-blade").clarityAfterDodge ?? 0)
      : 0,
    midRangeBonusM: has(hunter, "long-links")
      ? (effectOf("long-links").midRangeBonusM ?? 0)
      : 0,
    carrierStaggerS: has(hunted, "carrier")
      ? (effectOf("carrier").staggerBonusS ?? 0)
      : 0,
    hitGapReductionM: has(hunter, "barbed-hook")
      ? (effectOf("barbed-hook").hitGapReductionM ?? 0)
      : 0,
    extraFreeStumbles: has(hunted, "slick")
      ? (effectOf("slick").extraFreeStumbles ?? 0)
      : 0,
    pursuitMultiplier: has(hunter, "pursuit")
      ? (effectOf("pursuit").speedMultiplier ?? 1)
      : 1,
    pursuitS: has(hunter, "pursuit") ? (effectOf("pursuit").durationS ?? 0) : 0,
    tangleS: has(hunter, "tangle")
      ? (effectOf("tangle").stumbleBonusS ?? 0)
      : 0,
    firstTraceTimeMultiplier: has(hunted, "faithful")
      ? (effectOf("faithful").firstTraceTimeMultiplier ?? 1)
      : 1,
    woundedTraceFullTime: has(hunted, "martyrs-calm"),
    hunterActive: activeOf(hunter),
    huntedActive: activeOf(hunted),
  };
}

/**
 * How many times an active may be used in one ritual. Every active is once per round (starting value);
 * a skill whose data sets `usesPerRitual` is also capped across the ritual.
 */
export const usesPerRitual = (id: string): number =>
  effectOf(id).usesPerRitual ?? Infinity;

/** A number from an active skill's effect data. */
export const activeEffect = (id: string, key: string, fallback = 0): number =>
  effectOf(id)[key] ?? fallback;

/**
 * Foresight (Prophet): rules out one panel for the hunted. As the window opens, the hunted is shown one
 * panel the hunter is not leaning toward, chosen at random between the two. A hunter who switches late
 * can still land there (interpretation pending Khma; run 05 showed a reveal of the final pick was a
 * guaranteed dodge every round).
 */
export function foresightReveal(hunterLean: Panel, rand: () => number): Panel {
  const options = PANELS.filter((p) => p !== hunterLean);
  return options[Math.floor(rand() * options.length)] as Panel;
}

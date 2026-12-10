// Caedes Row shared rules. Created by Kymarli Fisher.
// Every number the testing phase may tune lives here, never scattered in code (D-36, D-70).
// Each value cites the Decision Tree entry that locked it.

export interface RulesConfig {
  ritual: {
    /** D-04, D-90: first to 3 round wins. */
    roundsToWin: number;
    /** D-04: best of 5. */
    maxRounds: number;
  };
  timer: {
    /** D-33: round 1 lasts 60 s. */
    firstRoundS: number;
    /** D-33, D-102: a hunter win adds time to the next round (8 s after tuning round 1). */
    hunterWinAddS: number;
    /** D-33: no round is longer than 90 s. */
    maxRoundS: number;
    /** D-31, D-102: a hunted win cuts time from the next round (4 s after tuning round 1). */
    huntedWinCutS: number;
    /** D-31: back-to-back hunted wins add a 60% bonus to the cut. Martyr's Third Wind raises it to 125% (A-01). */
    huntedStreakBonus: number;
    /** D-31, D-33: no round is shorter than 30 s. */
    minRoundS: number;
  };
  pick: {
    /** D-93, D-107: both players have 4 s to pick a panel once the attack window opens. */
    windowS: number;
    /** D-100: after a neutral whiff the hunter waits this long before the next attack window. */
    whiffCooldownS: number;
  };
  dodge: {
    /** D-39: a successful dodge should keep the hunted out of attack range for about 10 s. */
    safetyTargetS: number;
  };
  round: {
    /** How far ahead of the hunter the hunted starts each round, in metres. Starting value, in no decision yet. */
    startGapM: number;
  };
  speeds: {
    /** D-44: hunter base speed in m/s. */
    hunterMps: number;
    /** D-44: hunted base speed in m/s. */
    huntedMps: number;
  };
  hunted: {
    /** D-34, D-37: hearts per round, reset every round. */
    heartsPerRound: number;
    /** D-35: resilience forgives this many obstacle fails per round. */
    freeStumblesPerRound: number;
    /** D-36: the wounded hunted moves about 10% slower (speed x 0.9). */
    woundedSpeedMultiplier: number;
    /** D-36: the wounded hunted gets less time on line traces. Starting value, tuned in testing. */
    woundedTraceTimeMultiplier: number;
  };
  /**
   * Proposed, not locked: the Angle Wheel lean (D-51, D-52). Each player's wheel shows a lean as the window
   * opens. Following your own lean pays: a hunted who dodges the way they lean lands farther away; a hunter
   * who hits the way they lean keeps the hunted closer. Both 0 (off) until Khma approves the rule.
   */
  angleWheel: { leanDodgeBonusM: number; leanHitPullM: number };
  tells: {
    /**
     * D-51: tells are always visible and brightest during the pick window. This is how clearly a
     * player reads the other's lean at the window: the chance the lean shown is read correctly.
     * Crackdown and Prophecy make it 1; Doubt makes the hunted's flicker. Starting value.
     */
    clarityAtWindow: number;
  };
  combat: CombatConfig;
  obstacles: ObstacleConfig;
  economy: EconomyConfig;
  /**
   * D-65: for the hunted, heavier armor softens the wounded slowdown but lowers base speed slightly.
   * Starting values, tuned in testing. Only Villain (light) and Vigilante (medium) are ever hunted in armor.
   */
  armor: Record<
    ArmorTier,
    {
      /** Fraction of base speed lost to the armor's weight. */
      baseSpeedPenalty: number;
      /** Fraction of the wounded slowdown the armor absorbs. */
      woundedSlowdownReduction: number;
    }
  >;
}

/** D-41: the three weapon types. */
export type WeaponType = "close" | "mid" | "long";

export interface WeaponStats {
  /** D-89: attack range in metres. */
  rangeM: number;
  /** D-89: close weapons need the hunted in range this long before the window opens. */
  dwellS: number;
  /** D-89: mid and long weapons need a clear line, no obstacle between. */
  needsClearLine: boolean;
  /** D-89: long weapons need the hunter to slow and aim this long. */
  aimS: number;
  /** D-36, A-03, D-101: after an attack, hit or miss, the hunter cannot attack for this long (long range: a reload). */
  missStaggerS: number;
  /**
   * D-39, A-03: on a dodge, the hunted ends up this far beyond attack range.
   * Paired with missStaggerS so each weapon reaches about 10 s of safety. Starting values.
   */
  dodgeGapBeyondRangeM: number;
}

export interface CombatConfig {
  weapons: Record<WeaponType, WeaponStats>;
  /** D-36: after a miss the hunter is 20% slower for 1 s. */
  missSlowMultiplier: number;
  missSlowS: number;
  /** D-89: the hunter slows while aiming a long weapon. Starting value. */
  aimSlowMultiplier: number;
  /** D-36: a hunter who fails an obstacle runs at half speed for about 1.5 s. */
  hunterStumbleMultiplier: number;
  hunterStumbleS: number;
  /** D-36: a hunted who fails an obstacle loses distance. Modelled as a short slowdown. Starting values. */
  huntedStumbleMultiplier: number;
  huntedStumbleS: number;
  /** D-36: the hunter's speed climbs slightly as the round goes on, up to this fraction at the end. Starting value. */
  hunterHeatMaxBonus: number;
}

/** D-55: obstacle difficulty tiers. */
export type ObstacleTier = "simple" | "medium" | "complex";

export interface ObstacleConfig {
  /** D-55, D-107: points to trace and seconds allowed per tier (D-107 doubled the times). Complex picks 5 or 6 points. */
  tiers: Record<
    ObstacleTier,
    { minPoints: number; maxPoints: number; timeS: number }
  >;
  /** D-03: how close (in screen fractions, 0 to 1) a drawn line must pass each point. Starting value. */
  traceToleranceNorm: number;
  /** D-42: both players slow down but keep moving while tracing. Starting value. */
  tracingSpeedMultiplier: number;
  /**
   * D-59: obstacle spacing on the path, in metres: a calm first half, then a dense second half.
   * Starting values. Phase 5 replaces this with 4 designed configurations per map (D-58, D-59).
   */
  pacing: { calmSpacingM: number; denseSpacingM: number; jitter: number };
  /** D-55: tier odds in round 1 and in round 5; rounds between blend, so later rounds lean harder. Starting values. */
  tierWeightsFirstRound: Record<ObstacleTier, number>;
  tierWeightsLastRound: Record<ObstacleTier, number>;
  /** D-55 with D-59's fixed spots: in the last round each spot steps up one tier this often. Starting value. */
  laterRoundTierUpChance: number;
}

export interface EconomyConfig {
  /** D-88, D-99: ranked earnings. D-87: practice pays nothing. */
  earnings: {
    rankedWin: number;
    rankedLoss: number;
    firstWinOfDay: number;
    practice: number;
  };
  /** D-30, D-88, A-06: prices in diamonds. Skills: first free, then 200, 300, 400. */
  prices: {
    lineage: number;
    skills: readonly number[];
    class: number;
    eyeColor: number;
    hairColor: number;
    tattoo: number;
    hairStyle: number;
    accessory: number;
    outfit: number;
    armorSet: number;
  };
  /** D-24, D-84: up to 2 characters per lineage; the second needs 3 skills on the first. */
  roster: { charactersPerLineage: number; skillsForSecondCharacter: number };
}

/** D-46, D-65: armor weight classes. Heretics wear ritual garb, which counts as none. */
export type ArmorTier = "none" | "light" | "medium" | "heavy";

export const DEFAULT_CONFIG: RulesConfig = {
  ritual: {
    roundsToWin: 3,
    maxRounds: 5,
  },
  timer: {
    firstRoundS: 60,
    // D-102 tuning round 1 (was +15 s and -8 s): the gentler swing lifts the round-1 comeback over 25%.
    hunterWinAddS: 8,
    maxRoundS: 90,
    huntedWinCutS: 4,
    huntedStreakBonus: 0.6,
    minRoundS: 30,
  },
  pick: {
    // D-107 (Khma, greybox playtest: more intentional): was 2 s.
    windowS: 4,
    whiffCooldownS: 2,
  },
  dodge: {
    safetyTargetS: 10,
  },
  round: {
    // D-102 (15 to 13 m), D-105 (to 12.5 m), D-106 (to 17 m with fewer obstacles), D-107 (to 13.5 m once
    // picks and traces took twice as long), D-111 (to 14 m with the designed configurations), D-113 (to 14.5 m with all 32 skills): balances
    // the roles and gives each round a build-up.
    startGapM: 14.5,
  },
  angleWheel: { leanDodgeBonusM: 0, leanHitPullM: 0 },
  // Run 05: 0.55 lets reading clearly beat luck (73% to 31%) without crushing new players (88% to 18% at 0.85).
  tells: { clarityAtWindow: 0.55 },
  speeds: {
    hunterMps: 7,
    huntedMps: 6.5,
  },
  hunted: {
    heartsPerRound: 2,
    freeStumblesPerRound: 1,
    woundedSpeedMultiplier: 0.9,
    woundedTraceTimeMultiplier: 0.85,
  },
  combat: {
    weapons: {
      close: {
        rangeM: 2,
        // D-102 tuning round 1 (was 0.5 s): helps the close-weapon classes.
        dwellS: 0.3,
        needsClearLine: false,
        aimS: 0,
        // Weapons table: close has the shortest miss stagger.
        missStaggerS: 1.5,
        dodgeGapBeyondRangeM: 5,
      },
      mid: {
        rangeM: 5,
        dwellS: 0,
        needsClearLine: true,
        aimS: 0,
        missStaggerS: 2,
        // D-105 tuning round 2 (was 5 m, 11 s of safety): the mid weapon led every class table.
        dodgeGapBeyondRangeM: 5.5,
      },
      long: {
        rangeM: 10,
        dwellS: 0,
        needsClearLine: true,
        aimS: 1,
        missStaggerS: 10,
        dodgeGapBeyondRangeM: 2,
      },
    },
    missSlowMultiplier: 0.8,
    missSlowS: 1,
    aimSlowMultiplier: 0.5,
    hunterStumbleMultiplier: 0.5,
    hunterStumbleS: 1.5,
    huntedStumbleMultiplier: 0.5,
    huntedStumbleS: 1,
    hunterHeatMaxBonus: 0.05,
  },
  obstacles: {
    tiers: {
      // D-107: trace times doubled (were 1.5 s, 1.75 s and 2 s).
      simple: { minPoints: 3, maxPoints: 3, timeS: 3 },
      medium: { minPoints: 4, maxPoints: 4, timeS: 3.5 },
      complex: { minPoints: 5, maxPoints: 6, timeS: 4 },
    },
    traceToleranceNorm: 0.12,
    tracingSpeedMultiplier: 0.6,
    // D-106 (Khma, greybox playtest: too many obstacles): was 45 m and 25 m.
    pacing: { calmSpacingM: 70, denseSpacingM: 45, jitter: 0.3 },
    tierWeightsFirstRound: { simple: 0.6, medium: 0.3, complex: 0.1 },
    tierWeightsLastRound: { simple: 0.2, medium: 0.4, complex: 0.4 },
    laterRoundTierUpChance: 0.4,
  },
  economy: {
    earnings: { rankedWin: 15, rankedLoss: 5, firstWinOfDay: 10, practice: 0 },
    prices: {
      lineage: 1500,
      skills: [0, 200, 300, 400],
      class: 0,
      eyeColor: 0,
      hairColor: 0,
      tattoo: 50,
      hairStyle: 100,
      accessory: 150,
      outfit: 300,
      armorSet: 400,
    },
    roster: { charactersPerLineage: 2, skillsForSecondCharacter: 3 },
  },
  armor: {
    none: { baseSpeedPenalty: 0, woundedSlowdownReduction: 0 },
    // D-102 tuning round 1 (speed costs halved): armor's cost was large in closing terms (run 01).
    light: { baseSpeedPenalty: 0.005, woundedSlowdownReduction: 0.25 },
    medium: { baseSpeedPenalty: 0.01, woundedSlowdownReduction: 0.5 },
    heavy: { baseSpeedPenalty: 0.015, woundedSlowdownReduction: 0.75 },
  },
};

/** A partial config: any nested values to change, everything else kept. */
export type ConfigPatch = { [key: string]: unknown };

/**
 * A config with a patch merged in (objects merge, everything else replaces). Used by the simulator's
 * experiments and the client's dev panel (D-21); neither changes DEFAULT_CONFIG itself.
 */
export function withPatch(base: RulesConfig, patch: ConfigPatch): RulesConfig {
  const merge = (a: unknown, b: unknown): unknown => {
    if (
      typeof a === "object" &&
      a !== null &&
      !Array.isArray(a) &&
      typeof b === "object" &&
      b !== null &&
      !Array.isArray(b)
    ) {
      const out: Record<string, unknown> = {
        ...(a as Record<string, unknown>),
      };
      for (const [k, v] of Object.entries(b)) out[k] = merge(out[k], v);
      return out;
    }
    return b;
  };
  return merge(base, patch) as RulesConfig;
}

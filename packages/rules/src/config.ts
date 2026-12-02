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
    /** D-33: a hunter win adds 15 s to the next round. */
    hunterWinAddS: number;
    /** D-33: no round is longer than 90 s. */
    maxRoundS: number;
    /** D-31: a hunted win cuts 8 s from the next round. */
    huntedWinCutS: number;
    /** D-31: back-to-back hunted wins add a 60% bonus to the cut. Martyr's Third Wind raises it to 125% (A-01). */
    huntedStreakBonus: number;
    /** D-31, D-33: no round is shorter than 30 s. */
    minRoundS: number;
  };
  pick: {
    /** D-93: both players have 2 s to pick a panel once the attack window opens. */
    windowS: number;
  };
  dodge: {
    /** D-39: a successful dodge should keep the hunted out of attack range for about 10 s. */
    safetyTargetS: number;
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

/** D-46, D-65: armor weight classes. Heretics wear ritual garb, which counts as none. */
export type ArmorTier = "none" | "light" | "medium" | "heavy";

export const DEFAULT_CONFIG: RulesConfig = {
  ritual: {
    roundsToWin: 3,
    maxRounds: 5,
  },
  timer: {
    firstRoundS: 60,
    hunterWinAddS: 15,
    maxRoundS: 90,
    huntedWinCutS: 8,
    huntedStreakBonus: 0.6,
    minRoundS: 30,
  },
  pick: {
    windowS: 2,
  },
  dodge: {
    safetyTargetS: 10,
  },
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
  armor: {
    none: { baseSpeedPenalty: 0, woundedSlowdownReduction: 0 },
    light: { baseSpeedPenalty: 0.01, woundedSlowdownReduction: 0.25 },
    medium: { baseSpeedPenalty: 0.02, woundedSlowdownReduction: 0.5 },
    heavy: { baseSpeedPenalty: 0.03, woundedSlowdownReduction: 0.75 },
  },
};

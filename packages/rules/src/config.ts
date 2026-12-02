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
}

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
};

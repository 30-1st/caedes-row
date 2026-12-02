// Caedes Row shared rules. Created by Kymarli Fisher.
import { DEFAULT_CONFIG, type RulesConfig } from "./config";
import { nextRoundLength, type Role } from "./timer";

/**
 * The state of one ritual. Roles are fixed for the whole ritual (D-05),
 * so scores are kept per role. State is never mutated; every step returns a new one.
 */
export interface RitualState {
  /** 1-based number of the round being played, or of the last round once finished. */
  readonly round: number;
  /** Length in seconds of every round started so far, in order. */
  readonly roundLengths: readonly number[];
  readonly wins: { readonly hunter: number; readonly hunted: number };
  /** Consecutive hunted round wins up to now (D-31, A-16). */
  readonly huntedStreak: number;
  readonly winner: Role | null;
  /** Optional per-ritual override of the back-to-back bonus, for Martyr's Third Wind (A-01). */
  readonly streakBonus: number;
}

export function createRitual(
  cfg: RulesConfig = DEFAULT_CONFIG,
  streakBonus: number = cfg.timer.huntedStreakBonus,
): RitualState {
  return {
    round: 1,
    roundLengths: [cfg.timer.firstRoundS],
    wins: { hunter: 0, hunted: 0 },
    huntedStreak: 0,
    winner: null,
    streakBonus,
  };
}

/** Record who won the current round (D-90) and move the ritual forward. */
export function recordRoundWin(
  state: RitualState,
  roundWinner: Role,
  cfg: RulesConfig = DEFAULT_CONFIG,
): RitualState {
  if (state.winner !== null) {
    throw new Error("This ritual is already over.");
  }
  const wins = {
    hunter: state.wins.hunter + (roundWinner === "hunter" ? 1 : 0),
    hunted: state.wins.hunted + (roundWinner === "hunted" ? 1 : 0),
  };
  const huntedStreak = roundWinner === "hunted" ? state.huntedStreak + 1 : 0;

  // D-90: first to 3 round wins takes the ritual.
  const winner: Role | null =
    wins.hunter >= cfg.ritual.roundsToWin
      ? "hunter"
      : wins.hunted >= cfg.ritual.roundsToWin
        ? "hunted"
        : null;

  if (winner !== null) {
    return { ...state, wins, huntedStreak, winner };
  }

  const current = state.roundLengths.at(-1) ?? cfg.timer.firstRoundS;
  const next = nextRoundLength(
    current,
    roundWinner,
    huntedStreak,
    cfg,
    state.streakBonus,
  );
  return {
    ...state,
    round: state.round + 1,
    roundLengths: [...state.roundLengths, next],
    wins,
    huntedStreak,
    winner: null,
  };
}

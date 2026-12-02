// Caedes Row shared rules. Created by Kymarli Fisher.
// Every rule cites its Decision Tree number.

export const RULES_VERSION = "0.1.0";

export { DEFAULT_CONFIG, type ArmorTier, type RulesConfig } from "./config";
export {
  huntedFailsObstacle,
  huntedSpeed,
  huntedTraceTime,
  startHuntedRound,
  takeHit,
  type HuntedRoundState,
  type ObstacleFailResult,
} from "./hunted";
export { nextRoundLength, type Role } from "./timer";
export { createRitual, recordRoundWin, type RitualState } from "./ritual";
export { seededRandom } from "./rng";
export {
  PANELS,
  dodgeGapForSafety,
  dodgeSafetySeconds,
  isPickInTime,
  resolvePick,
  secondsUntilInRange,
  type Panel,
  type PickOutcome,
} from "./pick";
export {
  LINEAGES,
  allowedRoles,
  assignRoles,
  canMatch,
  lockedRole,
  type Lineage,
  type PoolEntry,
  type RoleAssignment,
} from "./roles";

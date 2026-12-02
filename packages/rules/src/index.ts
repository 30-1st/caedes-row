// Caedes Row shared rules. Created by Kymarli Fisher.
// Every rule cites its Decision Tree number.

export const RULES_VERSION = "0.1.0";

export {
  DEFAULT_CONFIG,
  type ArmorTier,
  type CombatConfig,
  type ObstacleConfig,
  type ObstacleTier,
  type RulesConfig,
  type WeaponStats,
  type WeaponType,
} from "./config";
export {
  attackWindowOpen,
  gapAfterDodgeM,
  hunterSpeed,
  huntedStumbleMultiplier,
  lineageWeaponTypes,
  type HunterSpeedState,
  type WindowCheck,
} from "./combat";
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
  mirrorTrace,
  pickTier,
  pointsForTier,
  tierWeights,
  traceSucceeded,
  traceTimeLimitS,
  tracingSpeedMultiplier,
  type TracePoint,
} from "./obstacles";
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

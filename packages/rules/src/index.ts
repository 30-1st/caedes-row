// Caedes Row shared rules. Created by Kymarli Fisher.
// Every rule cites its Decision Tree number.

export const RULES_VERSION = "0.1.0";

export {
  DEFAULT_CONFIG,
  withPatch,
  type ConfigPatch,
  type ArmorTier,
  type CombatConfig,
  type EconomyConfig,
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
  lineageArmor,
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
export {
  createRitual,
  openingSequence,
  recordRoundWin,
  type OpeningStep,
  type RitualState,
} from "./ritual";
export { seededRandom } from "./rng";
export {
  CLASSES,
  SKILLS,
  TRAITS,
  skillSlots,
  skillsForClass,
  validateLoadout,
  type ClassDef,
  type ClassId,
  type SkillDef,
  type SkillKind,
  type TraitDef,
} from "./content";
export {
  canCreateCharacter,
  ritualPayout,
  skillUnlockCost,
  type RosterCharacter,
  purchase,
  startingInventory,
  type CosmeticKind,
  type Inventory,
  type Purchase,
  type PurchaseResult,
} from "./economy";
export {
  layObstacles,
  mirrorTrace,
  type Obstacle,
  pickTier,
  pointsForTier,
  tierWeights,
  traceSucceeded,
  traceTimeLimitS,
  tracingSpeedMultiplier,
  type TracePoint,
} from "./obstacles";
export {
  NO_LEAN,
  PANELS,
  afterAttack,
  type AttackAftermath,
  type LeanFollowed,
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
export {
  finishTrace,
  resolveAttack,
  startRound,
  tellClarity,
  tickChase,
  useActive,
  type RoundSetup,
  type RoundState,
  type RoundStats,
  type TraceJudge,
  type TraceVerdict,
} from "./round";
export {
  activeEffect,
  foresightReveal,
  kitEffects,
  usesPerRitual,
  type Kit,
  type KitEffects,
} from "./skills";
export {
  kitFor,
  skillOptions,
  newRitualUses,
  pressSkill,
  takeProphecy,
  weaponOf,
  type Character,
  type KitOptions,
  type RitualUses,
} from "./kit";
export {
  MAPS,
  layConfiguration,
  mapById,
  pickConfiguration,
  pickMap,
  tierForRound,
  type ConfigurationDraw,
  type MapDef,
  type MapId,
  type ObstacleConfiguration,
} from "./maps";
export {
  COSMETICS,
  COSMETIC_KINDS,
  cosmeticById,
  cosmeticPrice,
  cosmeticsFor,
  starterLook,
  type CosmeticDef,
  type Look,
} from "./cosmetics";

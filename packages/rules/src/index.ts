// Caedes Row shared rules. Created by Kymarli Fisher.
// Every rule cites its Decision Tree number.

export const RULES_VERSION = "0.1.0";

export { DEFAULT_CONFIG, type RulesConfig } from "./config";
export { nextRoundLength, type Role } from "./timer";
export { createRitual, recordRoundWin, type RitualState } from "./ritual";
export { seededRandom } from "./rng";
export {
  LINEAGES,
  allowedRoles,
  assignRoles,
  canMatch,
  isValidQueueEntry,
  lockedRole,
  type Lineage,
  type QueueEntry,
  type RoleAssignment,
} from "./roles";

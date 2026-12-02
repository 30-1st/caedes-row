// Caedes Row shared rules. Created by Kymarli Fisher.
import type { Role } from "./timer";

/** The four lineages (D-45, D-60). */
export type Lineage = "villain" | "executioner" | "vigilante" | "heretic";

export const LINEAGES: readonly Lineage[] = [
  "villain",
  "executioner",
  "vigilante",
  "heretic",
];

/** A player waiting in the ranked queue. */
export interface QueueEntry {
  readonly playerId: string;
  readonly lineage: Lineage;
  /** D-05, D-07: the role the player queued for. A preference, not a guarantee. */
  readonly preferredRole: Role;
}

/** D-32: Executioners always hunt, Heretics are always hunted, the rest can play either. */
export function lockedRole(lineage: Lineage): Role | null {
  if (lineage === "executioner") return "hunter";
  if (lineage === "heretic") return "hunted";
  return null;
}

/** Roles a lineage may play (D-32, D-63 role warning). */
export function allowedRoles(lineage: Lineage): readonly Role[] {
  const locked = lockedRole(lineage);
  return locked === null ? ["hunter", "hunted"] : [locked];
}

/** A queue entry is valid only if its lineage may play the preferred role (D-32). */
export function isValidQueueEntry(entry: QueueEntry): boolean {
  return allowedRoles(entry.lineage).includes(entry.preferredRole);
}

const opposite = (r: Role): Role => (r === "hunter" ? "hunted" : "hunter");

/**
 * Whether two queued players may face each other (D-02, D-32).
 * Same lineage is never paired. The pair must also leave one hunter and one hunted possible.
 */
export function canMatch(a: QueueEntry, b: QueueEntry): boolean {
  if (a.playerId === b.playerId) return false;
  if (a.lineage === b.lineage) return false; // D-02
  if (!isValidQueueEntry(a) || !isValidQueueEntry(b)) return false;
  return allowedRoles(a.lineage).some((r) =>
    allowedRoles(b.lineage).includes(opposite(r)),
  );
}

export interface RoleAssignment {
  readonly hunter: string;
  readonly hunted: string;
  /** D-32, D-91: true when the probability wheel decided the roles. */
  readonly wheelSpun: boolean;
}

/**
 * Decide who hunts (D-05, D-07, D-32).
 *
 * 1. A role-locked lineage always takes its fixed role; the other player takes the opposite.
 * 2. Both flexible and queued for different roles: each gets the role they queued for.
 * 3. Both flexible and queued for the same role: the probability wheel decides (heads hunts).
 *
 * Step 2 is a reading of D-05 and D-07 awaiting Khma's confirmation (see the pull request).
 *
 * @param rand seeded random number in [0, 1) for the wheel (BRIEF rule 8)
 */
export function assignRoles(
  a: QueueEntry,
  b: QueueEntry,
  rand: () => number,
): RoleAssignment {
  if (!canMatch(a, b)) {
    throw new Error("These two players cannot be matched.");
  }
  const lockA = lockedRole(a.lineage);
  const lockB = lockedRole(b.lineage);

  if (lockA !== null) {
    return lockA === "hunter"
      ? { hunter: a.playerId, hunted: b.playerId, wheelSpun: false }
      : { hunter: b.playerId, hunted: a.playerId, wheelSpun: false };
  }
  if (lockB !== null) {
    return lockB === "hunter"
      ? { hunter: b.playerId, hunted: a.playerId, wheelSpun: false }
      : { hunter: a.playerId, hunted: b.playerId, wheelSpun: false };
  }
  if (a.preferredRole !== b.preferredRole) {
    return a.preferredRole === "hunter"
      ? { hunter: a.playerId, hunted: b.playerId, wheelSpun: false }
      : { hunter: b.playerId, hunted: a.playerId, wheelSpun: false };
  }
  // D-32: heads (a) hunts, tails (b) hunts.
  return rand() < 0.5
    ? { hunter: a.playerId, hunted: b.playerId, wheelSpun: true }
    : { hunter: b.playerId, hunted: a.playerId, wheelSpun: true };
}

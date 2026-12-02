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

/**
 * A player waiting for a ranked match (D-98).
 * There is one pool for everyone; players do not choose a role.
 */
export interface PoolEntry {
  readonly playerId: string;
  readonly lineage: Lineage;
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

const opposite = (r: Role): Role => (r === "hunter" ? "hunted" : "hunter");

/**
 * Whether two players in the pool may face each other (D-02, D-32).
 * Same lineage is never paired. The pair must also leave one hunter and one hunted possible.
 */
export function canMatch(a: PoolEntry, b: PoolEntry): boolean {
  if (a.playerId === b.playerId) return false;
  if (a.lineage === b.lineage) return false; // D-02
  return allowedRoles(a.lineage).some((r) =>
    allowedRoles(b.lineage).includes(opposite(r)),
  );
}

export interface RoleAssignment {
  readonly hunter: string;
  readonly hunted: string;
  /** D-32, D-91: true when the coin toss decided the roles. */
  readonly coinTossed: boolean;
}

/**
 * Decide who hunts once two players are matched (D-32, D-98).
 *
 * 1. A role-locked lineage always takes its fixed role; the other player takes the opposite.
 * 2. When both players can play either role, a coin toss decides (heads: player a hunts).
 *
 * @param rand seeded random number in [0, 1) for the toss (BRIEF rule 8)
 */
export function assignRoles(
  a: PoolEntry,
  b: PoolEntry,
  rand: () => number,
): RoleAssignment {
  if (!canMatch(a, b)) {
    throw new Error("These two players cannot be matched.");
  }
  const lockA = lockedRole(a.lineage);
  const lockB = lockedRole(b.lineage);

  if (lockA !== null) {
    return lockA === "hunter"
      ? { hunter: a.playerId, hunted: b.playerId, coinTossed: false }
      : { hunter: b.playerId, hunted: a.playerId, coinTossed: false };
  }
  if (lockB !== null) {
    return lockB === "hunter"
      ? { hunter: b.playerId, hunted: a.playerId, coinTossed: false }
      : { hunter: a.playerId, hunted: b.playerId, coinTossed: false };
  }
  return rand() < 0.5
    ? { hunter: a.playerId, hunted: b.playerId, coinTossed: true }
    : { hunter: b.playerId, hunted: a.playerId, coinTossed: true };
}

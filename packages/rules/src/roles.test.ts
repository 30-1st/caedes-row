import { describe, expect, it } from "vitest";
import { seededRandom } from "./rng";
import {
  LINEAGES,
  allowedRoles,
  assignRoles,
  canMatch,
  isValidQueueEntry,
  lockedRole,
  type Lineage,
  type QueueEntry,
} from "./roles";
import type { Role } from "./timer";

const p = (
  playerId: string,
  lineage: Lineage,
  preferredRole: Role,
): QueueEntry => ({
  playerId,
  lineage,
  preferredRole,
});
const heads = () => 0.1;
const tails = () => 0.9;

describe("role locks (D-32)", () => {
  it("Executioners only hunt, Heretics are only hunted, the rest play either", () => {
    expect(lockedRole("executioner")).toBe("hunter");
    expect(lockedRole("heretic")).toBe("hunted");
    expect(allowedRoles("villain")).toEqual(["hunter", "hunted"]);
    expect(allowedRoles("vigilante")).toEqual(["hunter", "hunted"]);
  });

  it("an Executioner cannot queue as hunted, a Heretic cannot queue as hunter", () => {
    expect(isValidQueueEntry(p("a", "executioner", "hunted"))).toBe(false);
    expect(isValidQueueEntry(p("a", "heretic", "hunter"))).toBe(false);
    expect(isValidQueueEntry(p("a", "villain", "hunted"))).toBe(true);
  });
});

describe("who can be matched (D-02)", () => {
  it("never pairs the same lineage", () => {
    for (const l of LINEAGES) {
      const role = allowedRoles(l)[0] as Role;
      expect(canMatch(p("a", l, role), p("b", l, role))).toBe(false);
    }
  });

  it("never pairs a player with themselves", () => {
    expect(
      canMatch(p("a", "villain", "hunter"), p("a", "vigilante", "hunted")),
    ).toBe(false);
  });

  it("pairs every two different lineages", () => {
    for (const x of LINEAGES) {
      for (const y of LINEAGES) {
        if (x === y) continue;
        const a = p("a", x, allowedRoles(x)[0] as Role);
        const b = p("b", y, allowedRoles(y)[0] as Role);
        expect(canMatch(a, b)).toBe(true);
      }
    }
  });
});

describe("who hunts (D-05, D-07, D-32)", () => {
  it("a locked lineage takes its role even when the other queued for it too (D-07)", () => {
    const r = assignRoles(
      p("a", "villain", "hunter"),
      p("b", "executioner", "hunter"),
      heads,
    );
    expect(r).toEqual({ hunter: "b", hunted: "a", wheelSpun: false });
  });

  it("Heretic against Executioner: fixed roles, no wheel", () => {
    const r = assignRoles(
      p("a", "heretic", "hunted"),
      p("b", "executioner", "hunter"),
      heads,
    );
    expect(r).toEqual({ hunter: "b", hunted: "a", wheelSpun: false });
  });

  it("flexible players who queued for different roles each get their pick", () => {
    const r = assignRoles(
      p("a", "villain", "hunted"),
      p("b", "vigilante", "hunter"),
      heads,
    );
    expect(r).toEqual({ hunter: "b", hunted: "a", wheelSpun: false });
  });

  it("flexible players who queued for the same role go to the wheel: heads hunts", () => {
    expect(
      assignRoles(
        p("a", "villain", "hunter"),
        p("b", "vigilante", "hunter"),
        heads,
      ),
    ).toEqual({
      hunter: "a",
      hunted: "b",
      wheelSpun: true,
    });
    expect(
      assignRoles(
        p("a", "villain", "hunter"),
        p("b", "vigilante", "hunter"),
        tails,
      ),
    ).toEqual({
      hunter: "b",
      hunted: "a",
      wheelSpun: true,
    });
  });

  it("the wheel is fair over 100,000 spins (within 1%)", () => {
    const rand = seededRandom(32);
    let aHunts = 0;
    for (let i = 0; i < 100000; i++) {
      if (
        assignRoles(
          p("a", "villain", "hunted"),
          p("b", "vigilante", "hunted"),
          rand,
        ).hunter === "a"
      )
        aHunts++;
    }
    expect(Math.abs(aHunts / 100000 - 0.5)).toBeLessThan(0.01);
  });

  it("every valid pairing always ends with one hunter and one hunted, and locks never break", () => {
    const roles: Role[] = ["hunter", "hunted"];
    const rand = seededRandom(5);
    for (const x of LINEAGES)
      for (const y of LINEAGES)
        for (const rx of roles)
          for (const ry of roles) {
            const a = p("a", x, rx);
            const b = p("b", y, ry);
            if (!canMatch(a, b)) continue;
            const r = assignRoles(a, b, rand);
            expect(new Set([r.hunter, r.hunted])).toEqual(new Set(["a", "b"]));
            const lineageOf = (id: string) => (id === "a" ? x : y);
            expect(allowedRoles(lineageOf(r.hunter))).toContain("hunter");
            expect(allowedRoles(lineageOf(r.hunted))).toContain("hunted");
          }
  });

  it("refuses an invalid pairing", () => {
    expect(() =>
      assignRoles(
        p("a", "villain", "hunter"),
        p("b", "villain", "hunted"),
        heads,
      ),
    ).toThrow();
  });
});

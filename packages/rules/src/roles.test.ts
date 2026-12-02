import { describe, expect, it } from "vitest";
import { seededRandom } from "./rng";
import {
  LINEAGES,
  allowedRoles,
  assignRoles,
  canMatch,
  lockedRole,
  type Lineage,
  type PoolEntry,
} from "./roles";

const p = (playerId: string, lineage: Lineage): PoolEntry => ({
  playerId,
  lineage,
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
});

describe("who can be matched from the one pool (D-02, D-98)", () => {
  it("never pairs the same lineage", () => {
    for (const l of LINEAGES)
      expect(canMatch(p("a", l), p("b", l))).toBe(false);
  });

  it("never pairs a player with themselves", () => {
    expect(canMatch(p("a", "villain"), p("a", "vigilante"))).toBe(false);
  });

  it("pairs every two different lineages", () => {
    for (const x of LINEAGES)
      for (const y of LINEAGES)
        if (x !== y) expect(canMatch(p("a", x), p("b", y))).toBe(true);
  });
});

describe("who hunts (D-32, D-98)", () => {
  it("an Executioner always hunts, with no coin toss", () => {
    expect(
      assignRoles(p("a", "villain"), p("b", "executioner"), heads),
    ).toEqual({
      hunter: "b",
      hunted: "a",
      coinTossed: false,
    });
  });

  it("a Heretic is always hunted, with no coin toss", () => {
    expect(assignRoles(p("a", "heretic"), p("b", "vigilante"), heads)).toEqual({
      hunter: "b",
      hunted: "a",
      coinTossed: false,
    });
  });

  it("Heretic against Executioner: fixed roles, no coin toss", () => {
    expect(
      assignRoles(p("a", "heretic"), p("b", "executioner"), heads),
    ).toEqual({
      hunter: "b",
      hunted: "a",
      coinTossed: false,
    });
  });

  it("Villain against Vigilante: a coin toss decides, heads means player a hunts", () => {
    expect(assignRoles(p("a", "villain"), p("b", "vigilante"), heads)).toEqual({
      hunter: "a",
      hunted: "b",
      coinTossed: true,
    });
    expect(assignRoles(p("a", "villain"), p("b", "vigilante"), tails)).toEqual({
      hunter: "b",
      hunted: "a",
      coinTossed: true,
    });
  });

  it("the coin toss is fair over 100,000 tosses (within 1%)", () => {
    const rand = seededRandom(32);
    let aHunts = 0;
    for (let i = 0; i < 100000; i++) {
      if (
        assignRoles(p("a", "villain"), p("b", "vigilante"), rand).hunter === "a"
      )
        aHunts++;
    }
    expect(Math.abs(aHunts / 100000 - 0.5)).toBeLessThan(0.01);
  });

  it("every valid pairing ends with one hunter and one hunted, and locks never break", () => {
    const rand = seededRandom(5);
    for (const x of LINEAGES)
      for (const y of LINEAGES) {
        const a = p("a", x);
        const b = p("b", y);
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
      assignRoles(p("a", "villain"), p("b", "villain"), heads),
    ).toThrow();
  });
});

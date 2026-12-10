import { describe, expect, it } from "vitest";
import {
  canCreateCharacter,
  purchase,
  ritualPayout,
  skillUnlockCost,
  startingInventory,
  type CosmeticKind,
  type Inventory,
  type Purchase,
} from "./economy";

describe("earnings (D-87, D-88, D-99)", () => {
  it("ranked pays 15 for a win, 5 for a loss, plus 10 for the first win of the day", () => {
    expect(
      ritualPayout({ ranked: true, won: true, firstWinOfDay: false }),
    ).toBe(15);
    expect(ritualPayout({ ranked: true, won: true, firstWinOfDay: true })).toBe(
      25,
    );
    expect(
      ritualPayout({ ranked: true, won: false, firstWinOfDay: true }),
    ).toBe(5);
  });

  it("practice against the AI pays nothing, even a win (D-87)", () => {
    expect(
      ritualPayout({ ranked: false, won: true, firstWinOfDay: true }),
    ).toBe(0);
  });

  it("a steady player (10 ranked rituals a day, half won) earns about 110 a day (R-1)", () => {
    let total = 0;
    for (let i = 0; i < 10; i++)
      total += ritualPayout({
        ranked: true,
        won: i % 2 === 0,
        firstWinOfDay: i === 0,
      });
    expect(total).toBe(110);
  });
});

describe("prices (D-88)", () => {
  it("skills cost 0, 200, 300, 400; there is no fifth", () => {
    expect([0, 1, 2, 3].map((n) => skillUnlockCost(n))).toEqual([
      0, 200, 300, 400,
    ]);
    expect(() => skillUnlockCost(4)).toThrow();
    expect(() => skillUnlockCost(-1)).toThrow();
  });
});

describe("roster (D-24, D-29, D-30)", () => {
  it("needs the lineage unlocked first", () => {
    expect(canCreateCharacter("hookhand", ["executioner"], [])).toBe(false);
    expect(canCreateCharacter("hookhand", ["villain"], [])).toBe(true);
  });

  it("the second character needs 3 skills on the first and takes the other class; never a third", () => {
    const first = (skillsUnlocked: number) => [
      { classId: "hookhand" as const, skillsUnlocked },
    ];
    expect(canCreateCharacter("plaguebringer", ["villain"], first(2))).toBe(
      false,
    );
    expect(canCreateCharacter("plaguebringer", ["villain"], first(3))).toBe(
      true,
    );
    expect(canCreateCharacter("hookhand", ["villain"], first(4))).toBe(false);
    expect(
      canCreateCharacter(
        "plaguebringer",
        ["villain"],
        [
          { classId: "hookhand", skillsUnlocked: 4 },
          { classId: "plaguebringer", skillsUnlocked: 4 },
        ],
      ),
    ).toBe(false);
  });

  it("characters in other lineages do not count", () => {
    expect(
      canCreateCharacter(
        "hookhand",
        ["villain", "executioner"],
        [{ classId: "headsman", skillsUnlocked: 0 }],
      ),
    ).toBe(true);
  });
});

describe("purchases (D-24, D-29, D-30, D-64, D-84, D-88)", () => {
  const rich = (inv: Inventory, diamonds: number): Inventory => ({
    ...inv,
    diamonds,
  });

  it("a new player starts with one lineage and no diamonds; the first character and class are free", () => {
    const inv = startingInventory("villain");
    expect(inv).toEqual({
      diamonds: 0,
      lineages: ["villain"],
      characters: [],
      cosmetics: [],
    });
    const r = purchase(inv, {
      kind: "character",
      id: "c1",
      classId: "hookhand",
    });
    expect(r.ok && r.cost).toBe(0);
  });

  it("skills cost 0, 200, 300, 400 in order, then the second character unlocks for free", () => {
    let inv = rich(startingInventory("villain"), 900);
    const step = (p: Purchase) => {
      const r = purchase(inv, p);
      if (!r.ok) throw new Error(r.reason);
      inv = r.inventory;
      return r.cost;
    };
    step({ kind: "character", id: "c1", classId: "hookhand" });
    expect(
      purchase(inv, { kind: "character", id: "c2", classId: "plaguebringer" })
        .ok,
    ).toBe(false);
    expect(
      [1, 2, 3].map(() => step({ kind: "skill", characterId: "c1" })),
    ).toEqual([0, 200, 300]);
    expect(
      step({ kind: "character", id: "c2", classId: "plaguebringer" }),
    ).toBe(0);
    expect(inv.diamonds).toBe(400);
    expect(step({ kind: "skill", characterId: "c1" })).toBe(400);
    expect(purchase(inv, { kind: "skill", characterId: "c1" }).ok).toBe(false);
  });

  it("a lineage costs 1,500 and can be bought once; diamonds never go below zero", () => {
    const inv = rich(startingInventory("heretic"), 1499);
    const short = purchase(inv, { kind: "lineage", lineage: "villain" });
    expect(short.ok).toBe(false);
    const r = purchase(rich(inv, 1500), {
      kind: "lineage",
      lineage: "villain",
    });
    expect(r.ok && r.inventory.diamonds).toBe(0);
    expect(
      purchase(rich(inv, 5000), { kind: "lineage", lineage: "heretic" }).ok,
    ).toBe(false);
  });

  it("cosmetics follow the price list and are owned once", () => {
    const inv = rich(startingInventory("vigilante"), 1000);
    const cost = (cosmetic: CosmeticKind) => {
      const r = purchase(inv, { kind: "cosmetic", cosmetic, id: "a" });
      return r.ok ? r.cost : -1;
    };
    expect(
      [
        "eyeColor",
        "hairColor",
        "tattoo",
        "hairStyle",
        "accessory",
        "outfit",
        "armorSet",
      ].map((k) => cost(k as CosmeticKind)),
    ).toEqual([0, 0, 50, 100, 150, 300, 400]);
    const owned = purchase(inv, {
      kind: "cosmetic",
      cosmetic: "tattoo",
      id: "a",
    });
    if (!owned.ok) throw new Error(owned.reason);
    expect(
      purchase(owned.inventory, {
        kind: "cosmetic",
        cosmetic: "tattoo",
        id: "a",
      }).ok,
    ).toBe(false);
  });
});

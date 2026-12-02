import { describe, expect, it } from "vitest";
import { canCreateCharacter, ritualPayout, skillUnlockCost } from "./economy";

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
    expect(canCreateCharacter("villain", ["executioner"], [])).toBe(false);
    expect(canCreateCharacter("villain", ["villain"], [])).toBe(true);
  });

  it("the second character in a lineage needs 3 skills on the first, and there is never a third", () => {
    expect(
      canCreateCharacter(
        "villain",
        ["villain"],
        [{ lineage: "villain", skillsUnlocked: 2 }],
      ),
    ).toBe(false);
    expect(
      canCreateCharacter(
        "villain",
        ["villain"],
        [{ lineage: "villain", skillsUnlocked: 3 }],
      ),
    ).toBe(true);
    expect(
      canCreateCharacter(
        "villain",
        ["villain"],
        [
          { lineage: "villain", skillsUnlocked: 4 },
          { lineage: "villain", skillsUnlocked: 4 },
        ],
      ),
    ).toBe(false);
  });
});

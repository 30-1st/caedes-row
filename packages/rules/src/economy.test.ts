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

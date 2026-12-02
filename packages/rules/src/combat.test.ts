import { describe, expect, it } from "vitest";
import {
  attackWindowOpen,
  gapAfterDodgeM,
  hunterSpeed,
  huntedStumbleMultiplier,
  lineageArmor,
  lineageWeaponTypes,
  type WindowCheck,
} from "./combat";
import { DEFAULT_CONFIG, type WeaponType } from "./config";
import { dodgeSafetySeconds } from "./pick";

const ready: WindowCheck = {
  distanceM: 1,
  timeInRangeS: 1,
  clearLine: true,
  aimingS: 2,
  staggered: false,
};
const base = {
  missSlowLeftS: 0,
  aiming: false,
  stumbleLeftS: 0,
  roundElapsedS: 0,
  roundLengthS: 60,
};

describe("weapons by lineage (D-46)", () => {
  it("Executioner close and mid, Villain mid and long, Vigilante close and mid, Heretic none", () => {
    expect(lineageWeaponTypes("executioner")).toEqual(["close", "mid"]);
    expect(lineageWeaponTypes("villain")).toEqual(["mid", "long"]);
    expect(lineageWeaponTypes("vigilante")).toEqual(["close", "mid"]);
    expect(lineageWeaponTypes("heretic")).toEqual([]);
  });
});

describe("miss staggers (Decision Tree weapons table)", () => {
  it("close has the shortest miss stagger and long the longest", () => {
    const w = DEFAULT_CONFIG.combat.weapons;
    expect(w.close.missStaggerS).toBeLessThan(w.mid.missStaggerS);
    expect(w.long.missStaggerS).toBeGreaterThan(w.mid.missStaggerS);
  });
});

describe("armor by lineage (D-46)", () => {
  it("Executioner heavy, Villain light, Vigilante medium, Heretic garb only", () => {
    expect(lineageArmor("executioner")).toBe("heavy");
    expect(lineageArmor("villain")).toBe("light");
    expect(lineageArmor("vigilante")).toBe("medium");
    expect(lineageArmor("heretic")).toBe("none");
  });
});

describe("attack window conditions (D-41, D-89)", () => {
  it("close: within 2 m and in range for 0.3 s; no clear line needed", () => {
    expect(
      attackWindowOpen("close", { ...ready, distanceM: 2, clearLine: false }),
    ).toBe(true);
    expect(attackWindowOpen("close", { ...ready, distanceM: 2.1 })).toBe(false);
    expect(attackWindowOpen("close", { ...ready, timeInRangeS: 0.2 })).toBe(
      false,
    );
  });

  it("mid: within 5 m with a clear line", () => {
    expect(
      attackWindowOpen("mid", { ...ready, distanceM: 5, timeInRangeS: 0 }),
    ).toBe(true);
    expect(
      attackWindowOpen("mid", { ...ready, distanceM: 5, clearLine: false }),
    ).toBe(false);
    expect(attackWindowOpen("mid", { ...ready, distanceM: 5.5 })).toBe(false);
  });

  it("long: within 10 m, clear line, after 1 s of aiming", () => {
    expect(
      attackWindowOpen("long", { ...ready, distanceM: 10, aimingS: 1 }),
    ).toBe(true);
    expect(
      attackWindowOpen("long", { ...ready, distanceM: 10, aimingS: 0.9 }),
    ).toBe(false);
    expect(
      attackWindowOpen("long", { ...ready, distanceM: 10, clearLine: false }),
    ).toBe(false);
  });

  it("long: an aim locked on within range still fires after the hunted pulls a little away (D-89)", () => {
    expect(
      attackWindowOpen("long", { ...ready, distanceM: 12.5, aimingS: 1 }),
    ).toBe(true);
  });

  it("no weapon can attack while staggered after a miss (D-36)", () => {
    for (const w of ["close", "mid", "long"] as WeaponType[])
      expect(attackWindowOpen(w, { ...ready, staggered: true })).toBe(false);
  });
});

describe("hunter speed and penalties (D-36, D-44, D-89)", () => {
  it("base 7 m/s at the start of a round", () => {
    expect(hunterSpeed(base)).toBe(7);
  });

  it("climbs slightly as the round goes on, 5% by the end (starting value)", () => {
    expect(hunterSpeed({ ...base, roundElapsedS: 30 })).toBeCloseTo(7.175, 6);
    expect(hunterSpeed({ ...base, roundElapsedS: 60 })).toBeCloseTo(7.35, 6);
    expect(hunterSpeed({ ...base, roundElapsedS: 999 })).toBeCloseTo(7.35, 6);
  });

  it("a miss slows the hunter 20% for its duration", () => {
    expect(hunterSpeed({ ...base, missSlowLeftS: 0.5 })).toBeCloseTo(5.6, 6);
  });

  it("an obstacle stumble halves the hunter's speed", () => {
    expect(hunterSpeed({ ...base, stumbleLeftS: 1 })).toBeCloseTo(3.5, 6);
  });

  it("aiming a long weapon slows the hunter, so the hunted can pull away (D-89)", () => {
    expect(hunterSpeed({ ...base, aiming: true })).toBeLessThan(
      DEFAULT_CONFIG.speeds.huntedMps,
    );
  });

  it("a hunted stumble is a short slowdown, and only while it lasts", () => {
    expect(huntedStumbleMultiplier(0.5)).toBe(0.5);
    expect(huntedStumbleMultiplier(0)).toBe(1);
  });
});

describe("every weapon gives a dodge about 10 s of safety at base speeds (D-39, A-03)", () => {
  const { hunterMps, huntedMps } = DEFAULT_CONFIG.speeds;
  for (const w of ["close", "mid", "long"] as WeaponType[]) {
    it(`${w}: safety lands within 10 s plus or minus 1 s ("about 10 s", D-39)`, () => {
      const stats = DEFAULT_CONFIG.combat.weapons[w];
      const safety = dodgeSafetySeconds(
        stats.dodgeGapBeyondRangeM,
        stats.missStaggerS,
        hunterMps,
        huntedMps,
      );
      expect(
        Math.abs(safety - DEFAULT_CONFIG.dodge.safetyTargetS),
      ).toBeLessThanOrEqual(1);
    });
  }

  it("a long-weapon dodge needs only a small gap: 12 m from the hunter, not 15 m (A-03)", () => {
    expect(gapAfterDodgeM("long")).toBe(12);
    expect(gapAfterDodgeM("close")).toBe(7);
  });
});

import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "./config";
import {
  PANELS,
  dodgeGapForSafety,
  dodgeSafetySeconds,
  isPickInTime,
  resolvePick,
  secondsUntilInRange,
  type Panel,
} from "./pick";
import { seededRandom } from "./rng";

describe("the probability window (D-38, D-39, D-93)", () => {
  it("same panel is a hit, a different panel is a dodge", () => {
    for (const h of PANELS)
      for (const d of PANELS)
        expect(resolvePick(h, d)).toBe(h === d ? "hit" : "dodge");
  });

  it("a hunted player who does not pick is hit (D-38)", () => {
    for (const h of PANELS) expect(resolvePick(h, null)).toBe("hit");
  });

  it("a hunter who does not pick misses, so the hunted dodges (D-38)", () => {
    for (const d of PANELS) expect(resolvePick(null, d)).toBe("dodge");
  });

  it("neither picking is a neutral whiff (D-100)", () => {
    expect(resolvePick(null, null)).toBe("whiff");
    expect(DEFAULT_CONFIG.pick.whiffCooldownS).toBe(2);
  });

  it("a pick counts only within the 4 s window (D-93, D-107)", () => {
    expect(isPickInTime(0)).toBe(true);
    expect(isPickInTime(3.99)).toBe(true);
    expect(isPickInTime(4)).toBe(true);
    expect(isPickInTime(4.01)).toBe(false);
    expect(isPickInTime(-0.1)).toBe(false);
  });

  it("random picks hit about 1 time in 3 over 300,000 picks (the D-08 luck baseline)", () => {
    const rand = seededRandom(8);
    const pick = (): Panel => PANELS.at(Math.floor(rand() * 3)) as Panel;
    let hits = 0;
    for (let i = 0; i < 300000; i++)
      if (resolvePick(pick(), pick()) === "hit") hits++;
    expect(Math.abs(hits / 300000 - 1 / 3)).toBeLessThan(0.005);
  });
});

describe("dodge safety (D-39)", () => {
  const { hunterMps, huntedMps } = DEFAULT_CONFIG.speeds;

  it("at base speeds, a 10 s safety target needs 5 m beyond attack range", () => {
    expect(dodgeGapForSafety(hunterMps, huntedMps)).toBeCloseTo(5, 6);
  });

  it("5 m of gap buys 10 s at base speeds", () => {
    expect(secondsUntilInRange(5, hunterMps, huntedMps)).toBeCloseTo(10, 6);
  });

  it("a wounded hunted (5.85 m/s) loses safety from the same gap, as intended", () => {
    expect(secondsUntilInRange(5, hunterMps, 5.85)).toBeLessThan(10);
  });

  it("safety is the longer of the miss stagger and the time to close the gap (A-03)", () => {
    expect(dodgeSafetySeconds(1, 2, hunterMps, huntedMps)).toBe(2);
    expect(dodgeSafetySeconds(5, 2, hunterMps, huntedMps)).toBeCloseTo(10, 6);
    expect(dodgeSafetySeconds(0, 10, hunterMps, huntedMps)).toBe(10);
  });

  it("a hunter who is not faster never closes the gap", () => {
    expect(secondsUntilInRange(3, 6, 6.5)).toBe(Infinity);
    expect(secondsUntilInRange(0, 6, 6.5)).toBe(0);
  });
});

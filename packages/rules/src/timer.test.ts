import { describe, expect, it } from "vitest";
import { nextRoundLength } from "./timer";

describe("round timer (D-31, D-33, D-102 tuning round 1)", () => {
  it("a hunter win adds 8 s", () => {
    expect(nextRoundLength(60, "hunter", 0)).toBe(68);
  });

  it("a hunter win never goes past 90 s", () => {
    expect(nextRoundLength(85, "hunter", 0)).toBe(90);
    expect(nextRoundLength(90, "hunter", 0)).toBe(90);
  });

  it("a single hunted win cuts 4 s", () => {
    expect(nextRoundLength(60, "hunted", 1)).toBe(56);
  });

  it("back-to-back hunted wins cut 4 s plus 60% (6.4 s): 60, 56, 49.6", () => {
    const r2 = nextRoundLength(60, "hunted", 1);
    const r3 = nextRoundLength(r2, "hunted", 2);
    expect(r3).toBe(49.6);
    expect(60 - r3).toBeCloseTo(10.4, 5);
  });

  it("Martyr's Third Wind raises the back-to-back bonus to 125%, a 9 s cut (A-01)", () => {
    expect(nextRoundLength(56, "hunted", 2, undefined, 1.25)).toBe(47);
  });

  it("no round goes below 30 s", () => {
    expect(nextRoundLength(35, "hunted", 2)).toBe(30);
    expect(nextRoundLength(30, "hunted", 1)).toBe(30);
  });
});

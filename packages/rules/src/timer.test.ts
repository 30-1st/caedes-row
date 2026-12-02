import { describe, expect, it } from "vitest";
import { nextRoundLength } from "./timer";

describe("round timer (D-31, D-33)", () => {
  it("a hunter win adds 15 s", () => {
    expect(nextRoundLength(60, "hunter", 0)).toBe(75);
  });

  it("a hunter win never goes past 90 s", () => {
    expect(nextRoundLength(80, "hunter", 0)).toBe(90);
    expect(nextRoundLength(90, "hunter", 0)).toBe(90);
  });

  it("a single hunted win cuts 8 s", () => {
    expect(nextRoundLength(60, "hunted", 1)).toBe(52);
  });

  it("back-to-back hunted wins cut 8 s plus 60% (12.8 s): 60, 52, 39.2", () => {
    const r2 = nextRoundLength(60, "hunted", 1);
    const r3 = nextRoundLength(r2, "hunted", 2);
    expect(r3).toBe(39.2);
    expect(60 - r3).toBeCloseTo(20.8, 5);
  });

  it("Martyr's Third Wind raises the back-to-back bonus to 125%, an 18 s cut (A-01)", () => {
    expect(nextRoundLength(52, "hunted", 2, undefined, 1.25)).toBe(34);
  });

  it("no round goes below 30 s", () => {
    expect(nextRoundLength(35, "hunted", 2)).toBe(30);
    expect(nextRoundLength(30, "hunted", 1)).toBe(30);
  });
});

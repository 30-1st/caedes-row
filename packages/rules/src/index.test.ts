import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, RULES_VERSION } from "./index";

describe("rules package", () => {
  it("exports a version", () => {
    expect(RULES_VERSION).toBe("0.1.0");
  });

  it("a ritual is first to 3 round wins, best of 5 (D-04, D-90)", () => {
    expect(DEFAULT_CONFIG.ritual.roundsToWin).toBe(3);
    expect(DEFAULT_CONFIG.ritual.maxRounds).toBe(5);
  });
});

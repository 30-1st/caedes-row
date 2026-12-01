import { describe, expect, it } from "vitest";
import { ROUNDS_TO_WIN, RULES_VERSION } from "./index";

describe("rules package smoke test", () => {
  it("exports a version", () => {
    expect(RULES_VERSION).toBe("0.0.0");
  });

  it("a ritual is first to 3 round wins (D-90)", () => {
    expect(ROUNDS_TO_WIN).toBe(3);
  });
});

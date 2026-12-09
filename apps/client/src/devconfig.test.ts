// Caedes Row client: tests for the dev panel's values (D-21). Created by Kymarli Fisher.
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../../../packages/rules/src/index";
import {
  SLIDERS,
  currentValue,
  defaultValue,
  parseDevConfig,
  rulesFor,
  setValue,
  type DevConfig,
} from "./devconfig";
import { LOOK } from "./look";

const slider = (path: string) =>
  SLIDERS.find((s) => s.path.join(".") === path)!;
const empty = (): DevConfig => ({ rules: {}, look: {} });

describe("dev panel values (D-21)", () => {
  it("every slider points at a real number and its default sits inside its range", () => {
    for (const s of SLIDERS) {
      const d = defaultValue(s);
      expect(typeof d, s.label).toBe("number");
      expect(d, s.label).toBeGreaterThanOrEqual(s.min);
      expect(d, s.label).toBeLessThanOrEqual(s.max);
    }
  });

  it("a changed slider patches only its own value and leaves DEFAULT_CONFIG alone", () => {
    const dc = setValue(empty(), slider("pick.windowS"), 5);
    const cfg = rulesFor(dc);
    expect(cfg.pick.windowS).toBe(5);
    expect(cfg.pick.whiffCooldownS).toBe(DEFAULT_CONFIG.pick.whiffCooldownS);
    expect(cfg.round.startGapM).toBe(DEFAULT_CONFIG.round.startGapM);
    expect(DEFAULT_CONFIG.pick.windowS).toBe(4);
  });

  it("nested values merge, and moving back to the default removes the change", () => {
    let dc = setValue(empty(), slider("obstacles.tiers.medium.timeS"), 4.5);
    expect(rulesFor(dc).obstacles.tiers.medium.timeS).toBe(4.5);
    expect(rulesFor(dc).obstacles.tiers.medium.minPoints).toBe(4);
    expect(rulesFor(dc).obstacles.tiers.simple.timeS).toBe(3);
    dc = setValue(dc, slider("obstacles.tiers.medium.timeS"), 3.5);
    expect(dc.rules).toEqual({});
  });

  it("a loaded file keeps only known sliders with in-range numbers", () => {
    const dc = parseDevConfig(
      JSON.stringify({
        rules: {
          round: { startGapM: 15 },
          pick: { windowS: 99 },
          economy: { earnings: { rankedWin: 1e9 } },
        },
        look: { slowMotion: { strike: "fast" }, overlays: { maxOpacity: 0.5 } },
      }),
    );
    expect(currentValue(dc, slider("round.startGapM"))).toBe(15);
    expect(currentValue(dc, slider("pick.windowS"))).toBe(4);
    expect(rulesFor(dc).economy).toEqual(DEFAULT_CONFIG.economy);
    expect(currentValue(dc, slider("overlays.maxOpacity"))).toBe(0.5);
    expect(currentValue(dc, slider("slowMotion.strike"))).toBe(
      LOOK.slowMotion.strike,
    );
    expect(parseDevConfig("not json")).toEqual(empty());
  });
});

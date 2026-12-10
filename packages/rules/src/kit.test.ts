// Caedes Row rules: tests for kits and once-per-ritual uses. Created by Kymarli Fisher.
import { describe, expect, it } from "vitest";
import {
  kitFor,
  newRitualUses,
  pressSkill,
  startRound,
  takeProphecy,
  weaponOf,
  type RoundState,
} from "./index";

const round = (huntedSkills: string[], wounded = false): RoundState => {
  const s = startRound({
    round: 1,
    lengthS: 60,
    hunterWeapon: "mid",
    huntedArmor: "none",
    obstacles: [],
    hunterKit: { lineage: "villain", skills: ["snag"] },
    huntedKit: { lineage: "heretic", skills: huntedSkills },
  });
  return wounded ? { ...s, hunted: { ...s.hunted, wounded: true } } : s;
};

describe("kits (D-84, D-86)", () => {
  it("a kit holds one active and one passive for the role played: the starting set unless a loadout picks", () => {
    const prophet = { lineage: "heretic", classId: "prophet" } as const;
    expect(kitFor(prophet, "hunted").skills).toEqual(["foresight", "doubt"]);
    expect(
      kitFor(prophet, "hunted", { loadout: ["omen", "faithful"] }).skills,
    ).toEqual(["omen", "faithful"]);
    expect(kitFor(prophet, "hunted", { loadout: ["omen"] }).skills).toEqual([
      "omen",
      "doubt",
    ]);
    expect(kitFor(prophet, "hunted", { loadout: ["drag"] }).skills).toEqual([
      "foresight",
      "doubt",
    ]);
    expect(
      kitFor({ lineage: "villain", classId: "hookhand" }, "hunter").skills,
    ).toEqual(["snag", "barbed-hook"]);
    expect(
      kitFor({ lineage: "villain", classId: "plaguebringer" }, "hunted").skills,
    ).toEqual(["plague-cloud", "carrier"]);
    expect(kitFor(prophet, "hunted", { skills: false }).skills).toEqual([]);
    expect(kitFor(prophet, "hunted", { exclude: ["doubt"] }).skills).toEqual([
      "foresight",
      "faithful",
    ]);
  });

  it("only hunting classes have a weapon", () => {
    expect(weaponOf({ lineage: "executioner", classId: "headsman" })).toBe(
      "close",
    );
    expect(() => weaponOf({ lineage: "heretic", classId: "martyr" })).toThrow();
  });
});

describe("once per ritual (D-104, D-105, D-86)", () => {
  it("Foresight can be pressed once in the whole ritual, not once per round", () => {
    let uses = newRitualUses({ lineage: "heretic", skills: ["foresight"] });
    let r1 = round(["foresight"]);
    ({ state: r1, uses } = pressSkill(r1, "hunted", uses));
    expect(r1.activeUsed.hunted).toBe(true);
    expect(uses.activesUsed.hunted).toBe(1);
    let r2 = round(["foresight"]);
    ({ state: r2, uses } = pressSkill(r2, "hunted", uses));
    expect(r2.activeUsed.hunted).toBe(false);
    expect(uses.activesUsed.hunted).toBe(1);
  });

  it("Prophecy fires once, only on a pick that can end the round, and only for a Heretic", () => {
    let uses = newRitualUses({ lineage: "heretic", skills: [] });
    let prophecy: boolean;
    ({ prophecy, uses } = takeProphecy(round([]), uses));
    expect(prophecy).toBe(false);
    ({ prophecy, uses } = takeProphecy(round([], true), uses));
    expect(prophecy).toBe(true);
    ({ prophecy, uses } = takeProphecy(round([], true), uses));
    expect(prophecy).toBe(false);
    expect(newRitualUses({ lineage: "villain", skills: [] }).prophecyLeft).toBe(
      0,
    );
    expect(
      newRitualUses({ lineage: "heretic", skills: [] }, false).prophecyLeft,
    ).toBe(0);
  });
});

describe("traits off (D-109)", () => {
  it("a kit with traits off brings no lineage trait and no Prophecy", async () => {
    const { kitEffects } = await import("./index");
    const villain = kitFor(
      { lineage: "villain", classId: "plaguebringer" },
      "hunter",
    );
    const bare = kitFor(
      { lineage: "villain", classId: "plaguebringer" },
      "hunter",
      {
        skills: false,
        traits: false,
      },
    );
    expect(kitEffects(villain, undefined).bleedS).toBeGreaterThan(0);
    expect(kitEffects(bare, undefined).bleedS).toBe(0);
    expect(bare.skills).toEqual([]);
    const heretic = kitFor(
      { lineage: "heretic", classId: "martyr" },
      "hunted",
      { traits: false },
    );
    expect(newRitualUses(heretic).prophecyLeft).toBe(0);
  });
});

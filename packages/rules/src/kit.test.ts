import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, type WeaponType } from "./config";
import { huntedSpeed, startHuntedRound, takeHit } from "./hunted";
import { activeUsesForRound, type Kit } from "./kit";
import type { Obstacle } from "./obstacles";
import { seededRandom } from "./rng";
import {
  foresightPanel,
  resolveAttack,
  startRound,
  tickChase,
  useActive,
  type RoundState,
} from "./round";
import type { Lineage } from "./roles";

const DT = 0.05;
const pass = () => true;
const kit = (
  lineage: Lineage,
  active: string | null,
  passive: string | null = null,
): Kit => ({ lineage, active, passive });
const round = (
  weapon: WeaponType,
  hunterKit?: Kit,
  huntedKit?: Kit,
  obstacles: Obstacle[] = [],
): RoundState =>
  startRound({
    round: 1,
    lengthS: 60,
    hunterWeapon: weapon,
    huntedArmor: "none",
    obstacles,
    ...(hunterKit ? { hunterKit } : {}),
    ...(huntedKit ? { huntedKit } : {}),
  });
const toWindow = (s: RoundState, judge = pass) => {
  while (s.phase === "chase") s = tickChase(s, DT, judge);
  return s;
};
const gapOf = (s: RoundState) => s.huntedX - s.hunterX;

describe("active skills: once per round (starting value)", () => {
  it("Foresight is once per ritual (D-103): no use left after one", () => {
    expect(activeUsesForRound(kit("heretic", "foresight"), 0)).toBe(1);
    expect(activeUsesForRound(kit("heretic", "foresight"), 1)).toBe(0);
    expect(activeUsesForRound(kit("executioner", "drag"), 3)).toBe(1);
    expect(activeUsesForRound(kit("executioner", null), 0)).toBe(0);
  });

  it("a second use in the same round does nothing", () => {
    const s1 = useActive(
      round("close", kit("executioner", "execution-mark")),
      "hunter",
    );
    expect(s1.skills.hunterActiveLeft).toBe(0);
    expect(useActive(s1, "hunter")).toBe(s1);
  });

  it("an empty active slot does nothing", () => {
    const s = round("close", kit("executioner", null, "relentless"));
    expect(useActive(s, "hunter")).toBe(s);
  });
});

describe("hunter skills (D-85)", () => {
  it("Execution Mark: the next window opens from 1.5 m farther", () => {
    const plain = toWindow(round("mid"));
    const marked = toWindow(
      useActive(round("mid", kit("executioner", "execution-mark")), "hunter"),
    );
    expect(gapOf(marked)).toBeGreaterThan(5);
    expect(marked.t).toBeLessThan(plain.t);
    expect(marked.skills.rangeBonusM).toBe(0);
  });

  it("Relentless: a shorter stagger after a miss, not after a hit", () => {
    const s = toWindow(round("close", kit("executioner", null, "relentless")));
    expect(
      resolveAttack(s, "left", "right", 1).state.hunterStaggerLeftS,
    ).toBeCloseTo(1.05);
    expect(
      resolveAttack(s, "left", "left", 1).state.hunterStaggerLeftS,
    ).toBeCloseTo(1.5);
  });

  it("Drag: an armed hit pulls the hunted 0.75 m closer", () => {
    const s = toWindow(
      useActive(round("mid", kit("executioner", "drag")), "hunter"),
    );
    const after = resolveAttack(s, "left", "left", 1).state;
    expect(gapOf(after)).toBeCloseTo(9.75);
    expect(after.skills.dragArmed).toBe(false);
  });

  it("Iron Grip: a mid attack sees through one obstacle between the players", () => {
    // The hunted has passed an obstacle at 3 m that the hunter has not reached; 4 m apart, no traces.
    const at = (k?: Kit): RoundState => ({
      ...round("mid", k, undefined, [{ x: 3, tier: "simple" }]),
      hunterX: 0,
      huntedX: 4,
      huntedNext: 1,
    });
    expect(tickChase(at(), DT, pass).phase).toBe("chase");
    expect(
      tickChase(at(kit("executioner", null, "iron-grip")), DT, pass).phase,
    ).toBe("pick");
  });

  it("Miasma: the hunted's next trace gets half the time", () => {
    let s = useActive(
      round("long", kit("villain", "miasma"), undefined, [
        { x: 14, tier: "simple" },
      ]),
      "hunter",
    );
    while (s.huntedTrace === null) s = tickChase(s, DT, pass);
    expect(s.huntedTrace.leftS).toBeCloseTo(1.5 * 0.5, 1);
    expect(s.skills.miasmaArmed).toBe(false);
  });

  it("Snag: the next dodge gains 70% of the usual distance past range", () => {
    const s = toWindow(
      useActive(round("mid", kit("villain", "snag")), "hunter"),
    );
    expect(gapOf(resolveAttack(s, "left", "right", 1).state)).toBeCloseTo(
      5 + 5.5 * 0.7,
    );
  });

  it("Snare: drops a net obstacle 6 m ahead of the hunted", () => {
    const s0 = round("mid", kit("vigilante", "snare"));
    const s = useActive(s0, "hunter");
    expect(s.obstacles).toHaveLength(1);
    expect(s.obstacles[0]?.x).toBeCloseTo(s0.huntedX + 6);
  });
});

describe("hunted skills (D-85)", () => {
  it("Slip the Hook: one free 1 m reposition after a dodge", () => {
    const s = toWindow(
      useActive(
        round("mid", undefined, kit("villain", "slip-the-hook")),
        "hunted",
      ),
    );
    expect(gapOf(resolveAttack(s, "left", "right", 1).state)).toBeCloseTo(11.5);
  });

  it("Brace: a softer wounded slowdown", () => {
    const w = takeHit(startHuntedRound());
    expect(huntedSpeed(w, "none", DEFAULT_CONFIG, 0.3)).toBeGreaterThan(
      huntedSpeed(w),
    );
  });

  it("Blood Price: losing a heart triggers a 2 s burst", () => {
    const s = toWindow(
      useActive(
        round("mid", undefined, kit("heretic", "blood-price")),
        "hunted",
      ),
    );
    const after = resolveAttack(s, "left", "left", 1).state;
    expect(after.skills.burstLeftS).toBe(2);
  });

  it("Foresight: shows a panel the hunter did not pick", () => {
    const rand = seededRandom(1);
    for (let i = 0; i < 50; i++)
      expect(foresightPanel("center", rand)).not.toBe("center");
  });
});

describe("traits (D-86)", () => {
  it("Plague Blood: a Villain hunted who is hit slows the hunter for 1 s", () => {
    const s = toWindow(round("mid", undefined, kit("villain", null)));
    expect(resolveAttack(s, "left", "left", 1).state.hunterMissSlowLeftS).toBe(
      1,
    );
  });

  it("Preservation: an Executioner hunter's stumbles are 30% shorter", () => {
    let s = round("close", kit("executioner", null), undefined, [
      { x: 1, tier: "simple" },
    ]);
    const fail = () => false;
    while (s.hunterTrace === null) s = tickChase(s, DT, fail);
    while (s.hunterTrace !== null) s = tickChase(s, DT, fail);
    expect(s.hunterStumbleLeftS).toBeCloseTo(1.5 * 0.7, 1);
  });
});

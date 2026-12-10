// Caedes Row rules: the 16 skills Khma approved on 2026-12-09 (D-113). Created by Kymarli Fisher.
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, type WeaponType } from "./config";
import type { Obstacle } from "./obstacles";
import {
  resolveAttack,
  startRound,
  tellClarity,
  tickChase,
  useActive,
  type RoundState,
  type TraceJudge,
} from "./round";
import { activeEffect as E, type Kit } from "./skills";

const DT = 0.05;
const pass = () => true;
const fail = () => false;
const kit = (lineage: Kit["lineage"], ...skills: string[]): Kit => ({
  lineage,
  skills,
});
const round = (
  weapon: WeaponType,
  hunterKit?: Kit,
  huntedKit?: Kit,
  obstacles: Obstacle[] = [],
): RoundState =>
  startRound({
    round: 1,
    lengthS: 90,
    hunterWeapon: weapon,
    huntedArmor: "none",
    obstacles,
    ...(hunterKit ? { hunterKit } : {}),
    ...(huntedKit ? { huntedKit } : {}),
  });
const toWindow = (s: RoundState, judge: TraceJudge = pass): RoundState => {
  while (s.phase === "chase") s = tickChase(s, DT, judge);
  return s;
};
const gapOf = (s: RoundState) => s.huntedX - s.hunterX;
const W = DEFAULT_CONFIG.combat.weapons;
const T = DEFAULT_CONFIG.obstacles.tiers;
const hitGap = W.mid.rangeM + W.mid.dodgeGapBeyondRangeM;

describe("hunter skills (D-113)", () => {
  it("Dread: the hunted's next trace gains 1 point, then it is spent", () => {
    const seen: number[] = [];
    const judge: TraceJudge = (who, _t, _l, _tol, extra) => {
      if (who === "hunted") seen.push(extra);
      return true;
    };
    let s = useActive(
      round("mid", kit("executioner", "dread"), undefined, [
        { x: 20, tier: "simple" },
        { x: 40, tier: "simple" },
      ]),
      "hunter",
    );
    for (let i = 0; i < 200 && seen.length < 2; i++)
      s = tickChase(s, DT, judge);
    expect(seen).toEqual([1, 0]);
  });

  it("Patient Blade: the hunted's lean is clearer on the window after a dodge", () => {
    const w = toWindow(round("mid", kit("executioner", "patient-blade")));
    const base = DEFAULT_CONFIG.tells.clarityAtWindow;
    expect(tellClarity(w, "hunter")).toBeCloseTo(base);
    const next = toWindow(resolveAttack(w, "left", "right", 1).state);
    expect(tellClarity(next, "hunter")).toBeCloseTo(
      base + E("patient-blade", "clarityAfterDodge"),
    );
  });

  it("Reel In: pulls the hunted 1.5 m closer at once, only out of range", () => {
    const s = round("mid", kit("executioner", "reel-in"));
    const pulled = useActive(s, "hunter");
    expect(gapOf(pulled)).toBeCloseTo(gapOf(s) - 1.5);
    const w = toWindow(round("mid", kit("executioner", "reel-in")));
    const inRange = useActive({ ...w, phase: "chase" }, "hunter");
    expect(inRange.activeUsed.hunter).toBe(false);
  });

  it("Long Links: the mid window opens farther out", () => {
    const plain = toWindow(round("mid"));
    const long = toWindow(round("mid", kit("executioner", "long-links")));
    expect(gapOf(long)).toBeGreaterThan(
      gapOf(plain) + E("long-links", "midRangeBonusM") * 0.8,
    );
  });

  it("Barbed Hook: a hit opens less gap", () => {
    const w = toWindow(round("mid", kit("villain", "barbed-hook")));
    expect(gapOf(resolveAttack(w, "left", "left", 1).state)).toBeCloseTo(
      hitGap - E("barbed-hook", "hitGapReductionM"),
    );
  });

  it("Pursuit: after the hunted fails a trace, the hunter runs 5% faster for 3 s", () => {
    const obstacles: Obstacle[] = [{ x: 15, tier: "simple" }];
    const run = (k?: Kit) => {
      let s = round("mid", k, undefined, obstacles);
      for (let i = 0; i < 100; i++)
        s = tickChase(s, DT, (who) => who === "hunter");
      return s;
    };
    const plain = run();
    const fast = run(kit("vigilante", "pursuit"));
    expect(fast.hunterX).toBeGreaterThan(plain.hunterX);
  });

  it("Tangle: a hunted who fails a trace stays slowed 0.5 s longer", () => {
    const obstacles: Obstacle[] = [{ x: 15, tier: "simple" }];
    const run = (k?: Kit) => {
      // Two fails: the first is forgiven by resilience, so use a hunted with none left.
      let s = round("mid", k, undefined, obstacles);
      s = { ...s, hunted: { ...s.hunted, freeStumblesLeft: 0 } };
      while (s.huntedStumbleLeftS === 0) s = tickChase(s, DT, fail);
      return s.huntedStumbleLeftS;
    };
    expect(run(kit("vigilante", "tangle")) - run()).toBeCloseTo(0.5, 1);
  });
});

describe("hunted skills (D-113)", () => {
  it("Plague Cloud: the hunter's next trace gets less time", () => {
    let s = useActive(
      round("mid", undefined, kit("villain", "plague-cloud"), [
        { x: 3, tier: "simple" },
      ]),
      "hunted",
    );
    while (s.hunterTrace === null) s = tickChase(s, DT, pass);
    expect(s.hunterTrace.leftS).toBeCloseTo(
      T.simple.timeS * E("plague-cloud", "nextTraceTimeMultiplier"),
      1,
    );
  });

  it("Carrier: the hunter's stagger lasts longer after a hit or a dodge", () => {
    const w = toWindow(round("mid", undefined, kit("villain", "carrier")));
    const plain = toWindow(round("mid"));
    const a = resolveAttack(w, "left", "right", 1).state.hunterStaggerLeftS;
    const b = resolveAttack(plain, "left", "right", 1).state.hunterStaggerLeftS;
    expect(a - b).toBeCloseTo(E("carrier", "staggerBonusS"));
  });

  it("Slick: two trace fails are forgiven each round", () => {
    expect(
      round("mid", undefined, kit("villain", "slick")).hunted.freeStumblesLeft,
    ).toBe(DEFAULT_CONFIG.hunted.freeStumblesPerRound + 1);
  });

  it("Sidestep: the next dodge opens 1.5 m more gap", () => {
    const w = toWindow(
      useActive(
        round("mid", undefined, kit("vigilante", "sidestep")),
        "hunted",
      ),
    );
    const plain = toWindow(round("mid"));
    expect(
      gapOf(resolveAttack(w, "left", "right", 1).state) -
        gapOf(resolveAttack(plain, "left", "right", 1).state),
    ).toBeCloseTo(1.5);
  });

  it("Throw Off: the hunter reads a random lean this window; Crackdown still wins", () => {
    const w = toWindow(
      useActive(
        round("mid", undefined, kit("vigilante", "throw-off")),
        "hunted",
      ),
    );
    expect(tellClarity(w, "hunter")).toBe(0);
    expect(tellClarity({ ...w, crackdownLeftS: 2 }, "hunter")).toBe(1);
    const after = toWindow(resolveAttack(w, "left", "right", 1).state);
    expect(tellClarity(after, "hunter")).toBeGreaterThan(0);
  });

  it("Omen: the hunter's tell at full clarity for one window", () => {
    const w = toWindow(
      useActive(round("mid", undefined, kit("heretic", "omen")), "hunted"),
    );
    expect(tellClarity(w, "hunted")).toBe(1);
    const after = toWindow(resolveAttack(w, "left", "right", 1).state);
    expect(tellClarity(after, "hunted")).toBe(
      DEFAULT_CONFIG.tells.clarityAtWindow,
    );
  });

  it("Faithful: the first trace each round gets more time, the second does not", () => {
    const limits: number[] = [];
    const judge: TraceJudge = (who, _t, limit) => {
      if (who === "hunted") limits.push(limit);
      return { success: true, finishS: 0.1 };
    };
    let s = round("mid", undefined, kit("heretic", "faithful"), [
      { x: 15, tier: "simple" },
      { x: 18, tier: "simple" },
    ]);
    for (let i = 0; i < 4000 && limits.length < 2; i++)
      s =
        s.phase === "pick"
          ? resolveAttack(s, "left", "right", 1).state
          : tickChase(s, DT, judge);
    expect(limits[0]).toBeCloseTo(
      T.simple.timeS * E("faithful", "firstTraceTimeMultiplier"),
    );
    expect(limits[1]).toBeCloseTo(T.simple.timeS);
  });

  it("Penance: the next hit costs a heart but opens more gap", () => {
    const w = toWindow(
      useActive(round("mid", undefined, kit("heretic", "penance")), "hunted"),
    );
    const r = resolveAttack(w, "left", "left", 1).state;
    expect(r.hunted.wounded).toBe(true);
    expect(gapOf(r)).toBeCloseTo(hitGap + E("penance", "hitGapBonusM"));
  });

  it("Martyr's Calm: a wounded hunted keeps full trace time", () => {
    let s = round("mid", undefined, kit("heretic", "martyrs-calm"), [
      { x: 15, tier: "simple" },
    ]);
    s = { ...s, hunted: { ...s.hunted, wounded: true, hearts: 1 } };
    while (s.huntedTrace === null) s = tickChase(s, DT, pass);
    expect(s.huntedTrace.leftS).toBeCloseTo(T.simple.timeS, 1);
  });
});

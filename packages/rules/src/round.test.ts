import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, type WeaponType } from "./config";
import { layObstacles, type Obstacle } from "./obstacles";
import { PANELS, afterAttack } from "./pick";
import { seededRandom } from "./rng";
import {
  finishTrace,
  resolveAttack,
  startRound,
  tickChase,
  type RoundSetup,
  type RoundState,
} from "./round";

const DT = 0.05;
const always = () => true;
const setup = (
  weapon: WeaponType,
  obstacles: Obstacle[] = [],
  lengthS = 60,
): RoundSetup => ({
  round: 1,
  lengthS,
  hunterWeapon: weapon,
  huntedArmor: "none",
  obstacles,
});
const runToWindow = (s: RoundState, judge = always): RoundState => {
  while (s.phase === "chase") s = tickChase(s, DT, judge);
  return s;
};

describe("after an attack (D-100, D-101)", () => {
  it("a hit and a dodge both leave the weapon's gap and stagger; only a hit costs a heart", () => {
    const hit = afterAttack("hit", "close");
    const dodge = afterAttack("dodge", "close");
    expect(hit).toEqual({
      heartLost: true,
      gapM: 7,
      cooldownS: 1.5,
      hunterMissSlow: false,
    });
    expect(dodge).toEqual({
      heartLost: false,
      gapM: 7,
      cooldownS: 1.5,
      hunterMissSlow: true,
    });
  });

  it("a long weapon still reloads after a hit", () => {
    expect(afterAttack("hit", "long").cooldownS).toBe(10);
  });

  it("a whiff moves nobody and starts the 2 s cooldown, for every weapon", () => {
    for (const w of ["close", "mid", "long"] as const)
      expect(afterAttack("whiff", w)).toEqual({
        heartLost: false,
        gapM: null,
        cooldownS: 2,
        hunterMissSlow: false,
      });
  });
});

describe("the chase (D-09, D-41, D-44, D-89)", () => {
  it("the hunted starts the starting gap ahead (starting value)", () => {
    const s = startRound(setup("mid"));
    expect(s.huntedX - s.hunterX).toBe(DEFAULT_CONFIG.round.startGapM);
  });

  it("with no obstacles, a mid weapon's window opens once 5 m away, about 2 s per metre of start gap beyond range", () => {
    const s = runToWindow(startRound(setup("mid")));
    expect(s.phase).toBe("pick");
    const closeS = (DEFAULT_CONFIG.round.startGapM - 5) / 0.5;
    expect(s.t).toBeGreaterThan(closeS * 0.85);
    expect(s.t).toBeLessThan(closeS * 1.15);
    expect(s.huntedX - s.hunterX).toBeLessThanOrEqual(5);
  });

  it("a long weapon locks on within 10 m and fires after 1 s of slowed aim, as the hunted pulls away", () => {
    const s = runToWindow(startRound(setup("long")));
    expect(s.phase).toBe("pick");
    expect(s.hunterAimingS).toBeGreaterThanOrEqual(1);
    expect(s.huntedX - s.hunterX).toBeGreaterThan(10);
    expect(s.huntedX - s.hunterX).toBeLessThan(14);
  });

  it("a close weapon needs the hunted in range for 0.3 s", () => {
    const s = runToWindow(startRound(setup("close")));
    expect(s.hunterTimeInRangeS).toBeGreaterThanOrEqual(0.3);
    expect(s.huntedX - s.hunterX).toBeLessThanOrEqual(2);
  });

  it("the hunted wins when time runs out (D-90)", () => {
    let s = startRound(setup("close", [], 5));
    s = runToWindow(s);
    expect(s.phase).toBe("over");
    expect(s.winner).toBe("hunted");
  });

  it("an obstacle between the players blocks a mid weapon's line", () => {
    // The hunted passes an obstacle at 18 m; until the hunter reaches it, no mid window.
    let s = startRound(setup("mid", [{ x: 18, tier: "simple" }]));
    s = runToWindow(s);
    expect(s.hunterX).toBeGreaterThan(18);
  });
});

describe("resolving the window (D-38, D-90, D-101)", () => {
  it("a hit costs a heart, sets the gap and the stagger, with no miss slow", () => {
    const s = runToWindow(startRound(setup("mid")));
    const { state, outcome } = resolveAttack(s, "left", "left", 1);
    expect(outcome).toBe("hit");
    expect(state.hunted.hearts).toBe(1);
    expect(state.huntedX - state.hunterX).toBeCloseTo(10.5);
    expect(state.hunterStaggerLeftS).toBe(2);
    expect(state.hunterMissSlowLeftS).toBe(0);
  });

  it("a dodge keeps both hearts and adds the miss slow", () => {
    const s = runToWindow(startRound(setup("mid")));
    const { state } = resolveAttack(s, "left", "right", 1);
    expect(state.hunted.hearts).toBe(2);
    expect(state.hunterMissSlowLeftS).toBe(1);
  });

  it("two hits end the round for the hunter", () => {
    let s = runToWindow(startRound(setup("close")));
    s = resolveAttack(s, "center", "center", 1).state;
    s = runToWindow(s);
    const { state } = resolveAttack(s, "center", "center", 1);
    expect(state.phase).toBe("over");
    expect(state.winner).toBe("hunter");
  });

  it("after a hit the next window comes sooner than after a dodge, as the wounded hunted is slower", () => {
    const first = runToWindow(startRound(setup("mid")));
    const afterHit = runToWindow(resolveAttack(first, "left", "left", 1).state);
    const afterDodge = runToWindow(
      resolveAttack(first, "left", "right", 1).state,
    );
    expect(afterHit.t).toBeLessThan(afterDodge.t);
  });

  it("refuses to resolve when no window is open", () => {
    expect(() =>
      resolveAttack(startRound(setup("mid")), "left", "left", 1),
    ).toThrow();
  });
});

describe("obstacle traces in the chase (D-35, D-36, D-42)", () => {
  it("a failed trace stumbles the hunter; the hunted's first fail is forgiven", () => {
    const obstacles: Obstacle[] = [
      { x: 20, tier: "simple" },
      { x: 40, tier: "simple" },
    ];
    let s = startRound(setup("close", obstacles, 12));
    const fail = () => false;
    while (s.phase === "chase") s = tickChase(s, DT, fail);
    expect(s.stats.huntedTraceFails).toBeGreaterThanOrEqual(1);
    expect(s.stats.huntedFailsForgiven).toBe(1);
  });

  it("lays a calm stretch, then a dense one, across the whole run", () => {
    const obs = layObstacles(1, 60, seededRandom(3));
    expect(obs.length).toBeGreaterThan(5);
    for (let i = 1; i < obs.length; i++)
      expect((obs[i]?.x ?? 0) > (obs[i - 1]?.x ?? 0)).toBe(true);
  });
});

describe("rules that must always hold, across 3,000 random rounds", () => {
  it("the hunter never passes the hunted, hearts stay 0 to 2, and every round ends", () => {
    const rand = seededRandom(101);
    const weapons: WeaponType[] = ["close", "mid", "long"];
    let broken = 0;
    for (let i = 0; i < 3000; i++) {
      const weapon = weapons[i % 3] as WeaponType;
      const lengthS = 30 + Math.floor(rand() * 61);
      let s = startRound({
        round: 1 + (i % 5),
        lengthS,
        hunterWeapon: weapon,
        huntedArmor: i % 2 ? "light" : "medium",
        obstacles: layObstacles(1 + (i % 5), lengthS, rand),
      });
      const judge = () => rand() < 0.85;
      let steps = 0;
      while (s.phase !== "over") {
        if (s.phase === "chase") s = tickChase(s, DT, judge);
        else {
          const pick = () =>
            rand() < 0.05 ? null : (PANELS[Math.floor(rand() * 3)] ?? null);
          s = resolveAttack(s, pick(), pick(), 1).state;
        }
        if (s.hunterX > s.huntedX + 1e-9) broken++;
        if (s.hunted.hearts < 0 || s.hunted.hearts > 2) broken++;
        if (++steps > 10000) throw new Error("A round never ended.");
      }
      if ((s.winner === "hunter") !== s.hunted.dead) broken++;
    }
    expect(broken).toBe(0);
  });
});

describe("Angle Wheel lean (proposed, off by default)", () => {
  const on = {
    ...DEFAULT_CONFIG,
    angleWheel: { leanDodgeBonusM: 2, leanHitPullM: 2 },
  };

  it("is off by default: leans change nothing", () => {
    expect(
      afterAttack("dodge", "mid", DEFAULT_CONFIG, {
        hunter: false,
        hunted: true,
      }).gapM,
    ).toBe(10.5);
  });

  it("a hunted who dodges the way they lean lands farther away", () => {
    expect(
      afterAttack("dodge", "mid", on, { hunter: false, hunted: true }).gapM,
    ).toBe(12.5);
    expect(
      afterAttack("dodge", "mid", on, { hunter: false, hunted: false }).gapM,
    ).toBe(10.5);
  });

  it("a hunter who hits the way they lean keeps the hunted closer, never inside range", () => {
    expect(
      afterAttack("hit", "mid", on, { hunter: true, hunted: false }).gapM,
    ).toBe(8.5);
    expect(
      afterAttack(
        "hit",
        "close",
        { ...on, angleWheel: { leanDodgeBonusM: 0, leanHitPullM: 99 } },
        { hunter: true, hunted: false },
      ).gapM,
    ).toBe(2);
  });

  it("resolveAttack reads the leans against the locked picks", () => {
    let s = startRound(setup("mid"), on);
    while (s.phase === "chase") s = tickChase(s, DT, always, on);
    const { state } = resolveAttack(s, "left", "right", 1, on, {
      hunter: "center",
      hunted: "right",
    });
    expect(state.huntedX - state.hunterX).toBeCloseTo(12.5);
  });
});

describe("player traces (finishTrace)", () => {
  it("a trace finished early ends on the next step with the reported result", () => {
    let s = startRound(setup("mid", [{ x: 14, tier: "simple" }]));
    while (s.huntedTrace === null) s = tickChase(s, DT, () => false);
    s = finishTrace(s, "hunted", true);
    s = tickChase(s, DT, () => false);
    expect(s.huntedTrace).toBeNull();
    expect(s.stats.huntedTraceFails).toBe(0);
  });

  it("an unfinished player trace fails when its time runs out", () => {
    let s = startRound(setup("mid", [{ x: 14, tier: "simple" }]));
    while (s.huntedTrace === null) s = tickChase(s, DT, () => false);
    for (let i = 0; i < 80; i++) s = tickChase(s, DT, () => false);
    expect(s.stats.huntedTraceFails).toBe(1);
  });
});

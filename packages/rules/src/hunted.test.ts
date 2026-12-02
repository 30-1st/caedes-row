import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "./config";
import {
  huntedFailsObstacle,
  huntedSpeed,
  huntedTraceTime,
  startHuntedRound,
  takeHit,
} from "./hunted";
import { seededRandom } from "./rng";

describe("hearts and the wounded state (D-34, D-36, D-37)", () => {
  it("each round starts with 2 hearts, unwounded, with 1 free stumble", () => {
    expect(startHuntedRound()).toEqual({
      hearts: 2,
      wounded: false,
      dead: false,
      freeStumblesLeft: 1,
    });
  });

  it("the first hit wounds, the second kills", () => {
    const one = takeHit(startHuntedRound());
    expect(one).toMatchObject({ hearts: 1, wounded: true, dead: false });
    const two = takeHit(one);
    expect(two).toMatchObject({ hearts: 0, wounded: true, dead: true });
  });

  it("a dead hunted cannot be hit again", () => {
    const dead = takeHit(takeHit(startHuntedRound()));
    expect(() => takeHit(dead)).toThrow();
  });

  it("a new round resets hearts and resilience (D-37)", () => {
    const worn = huntedFailsObstacle(takeHit(startHuntedRound())).state;
    expect(worn.hearts).toBe(1);
    expect(worn.freeStumblesLeft).toBe(0);
    expect(startHuntedRound()).toMatchObject({
      hearts: 2,
      freeStumblesLeft: 1,
      wounded: false,
    });
  });
});

describe("resilience (D-35)", () => {
  it("forgives the first obstacle fail each round, then stumbles count", () => {
    const first = huntedFailsObstacle(startHuntedRound());
    expect(first.forgiven).toBe(true);
    const second = huntedFailsObstacle(first.state);
    expect(second.forgiven).toBe(false);
    expect(huntedFailsObstacle(second.state).forgiven).toBe(false);
  });
});

describe("hunted speed (D-36, D-44, D-65)", () => {
  it("base speed is 6.5 m/s with no armor", () => {
    expect(huntedSpeed(startHuntedRound())).toBe(6.5);
  });

  it("wounded with no armor is about 10% slower: 5.85 m/s", () => {
    expect(huntedSpeed(takeHit(startHuntedRound()))).toBeCloseTo(5.85, 6);
  });

  it("armor costs a little base speed but softens the wounded slowdown", () => {
    const healthy = startHuntedRound();
    const wounded = takeHit(healthy);
    const none = huntedSpeed(wounded, "none");
    const light = huntedSpeed(wounded, "light");
    const medium = huntedSpeed(wounded, "medium");
    // Healthy: heavier armor is slightly slower.
    expect(huntedSpeed(healthy, "light")).toBeLessThan(
      huntedSpeed(healthy, "none"),
    );
    expect(huntedSpeed(healthy, "medium")).toBeLessThan(
      huntedSpeed(healthy, "light"),
    );
    // Wounded: heavier armor loses less of its own speed to the wound.
    const lossShare = (tier: "none" | "light" | "medium") =>
      1 - huntedSpeed(wounded, tier) / huntedSpeed(healthy, tier);
    expect(lossShare("light")).toBeLessThan(lossShare("none"));
    expect(lossShare("medium")).toBeLessThan(lossShare("light"));
    expect(none).toBeGreaterThan(0);
    expect(light).toBeGreaterThan(0);
    expect(medium).toBeGreaterThan(0);
  });

  it("the hunted never outruns the 7 m/s hunter base speed, in any state or armor", () => {
    for (const tier of ["none", "light", "medium", "heavy"] as const) {
      expect(huntedSpeed(startHuntedRound(), tier)).toBeLessThan(
        DEFAULT_CONFIG.speeds.hunterMps,
      );
      expect(huntedSpeed(takeHit(startHuntedRound()), tier)).toBeLessThan(
        DEFAULT_CONFIG.speeds.hunterMps,
      );
    }
  });
});

describe("wounded trace time (D-36)", () => {
  it("the wounded hunted gets less time on a line trace", () => {
    expect(huntedTraceTime(2, startHuntedRound())).toBe(2);
    expect(huntedTraceTime(2, takeHit(startHuntedRound()))).toBeCloseTo(1.7, 6);
  });
});

describe("rules that must always hold, across 20,000 random rounds", () => {
  it("hearts stay between 0 and 2, death only at 0, and forgiven fails never exceed 1", () => {
    const rand = seededRandom(34);
    for (let i = 0; i < 20000; i++) {
      let s = startHuntedRound();
      let forgiven = 0;
      for (let step = 0; step < 12 && !s.dead; step++) {
        if (rand() < 0.4) {
          s = takeHit(s);
        } else {
          const r = huntedFailsObstacle(s);
          s = r.state;
          if (r.forgiven) forgiven++;
        }
        expect(s.hearts).toBeGreaterThanOrEqual(0);
        expect(s.hearts).toBeLessThanOrEqual(2);
        expect(s.dead).toBe(s.hearts === 0);
        expect(s.wounded).toBe(s.hearts < 2);
      }
      expect(forgiven).toBeLessThanOrEqual(1);
    }
  });
});

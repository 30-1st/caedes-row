import { describe, expect, it } from "vitest";
import {
  mirrorTrace,
  pickTier,
  pointsForTier,
  tierWeights,
  traceSucceeded,
  traceTimeLimitS,
  tracingSpeedMultiplier,
  type TracePoint,
} from "./obstacles";
import { seededRandom } from "./rng";

const zigzag: TracePoint[] = [
  { x: 0.1, y: 0.5 },
  { x: 0.4, y: 0.2 },
  { x: 0.7, y: 0.8 },
];

describe("obstacle tiers (D-55)", () => {
  it("simple is 3 points in 3 s, medium 4 in 3.5 s, complex 5 or 6 in 4 s (D-55, D-107)", () => {
    const rand = seededRandom(55);
    const complex = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      expect(pointsForTier("simple", rand)).toBe(3);
      expect(pointsForTier("medium", rand)).toBe(4);
      complex.add(pointsForTier("complex", rand));
    }
    expect([...complex].sort()).toEqual([5, 6]);
    expect(traceTimeLimitS("simple", false)).toBe(3);
    expect(traceTimeLimitS("medium", false)).toBe(3.5);
    expect(traceTimeLimitS("complex", false)).toBe(4);
  });

  it("a wounded hunted gets less time (D-36)", () => {
    expect(traceTimeLimitS("complex", true)).toBeCloseTo(3.4, 6);
  });

  it("later rounds lean toward harder tiers", () => {
    const r1 = tierWeights(1);
    const r5 = tierWeights(5);
    expect(r5.complex).toBeGreaterThan(r1.complex);
    expect(r5.simple).toBeLessThan(r1.simple);
    for (const r of [1, 2, 3, 4, 5]) {
      const w = tierWeights(r);
      expect(w.simple + w.medium + w.complex).toBeCloseTo(1, 9);
    }
  });

  it("drawn tiers follow the odds over 100,000 draws (within 1%)", () => {
    const rand = seededRandom(9);
    let complex = 0;
    for (let i = 0; i < 100000; i++)
      if (pickTier(1, rand) === "complex") complex++;
    expect(Math.abs(complex / 100000 - tierWeights(1).complex)).toBeLessThan(
      0.01,
    );
  });
});

describe("tracing the route (D-03, D-10)", () => {
  it("passes when the line goes near every point in order, in time", () => {
    const drawn = [
      { x: 0.11, y: 0.52 },
      { x: 0.25, y: 0.35 },
      { x: 0.42, y: 0.21 },
      { x: 0.69, y: 0.78 },
    ];
    expect(traceSucceeded(zigzag, drawn, 1.2, 1.5)).toBe(true);
  });

  it("fails when time runs out", () => {
    expect(traceSucceeded(zigzag, zigzag, 1.6, 1.5)).toBe(false);
  });

  it("fails when a point is missed or taken out of order", () => {
    expect(
      traceSucceeded(
        zigzag,
        [zigzag[0] as TracePoint, zigzag[2] as TracePoint],
        1,
        1.5,
      ),
    ).toBe(false);
    expect(traceSucceeded(zigzag, [...zigzag].reverse(), 1, 1.5)).toBe(false);
  });

  it("fails when the line is too far off, and a tolerance bonus can forgive it (Road Sense, D-86)", () => {
    const sloppy = zigzag.map((p) => ({ x: p.x + 0.13, y: p.y }));
    expect(traceSucceeded(zigzag, sloppy, 1, 1.5)).toBe(false);
    expect(traceSucceeded(zigzag, sloppy, 1, 1.5, 0.25)).toBe(true);
  });

  it("mirroring flips left and right and keeps height (D-59)", () => {
    const mirrored = mirrorTrace(zigzag);
    const expected = [
      { x: 0.9, y: 0.5 },
      { x: 0.6, y: 0.2 },
      { x: 0.3, y: 0.8 },
    ];
    mirrored.forEach((p, i) => {
      expect(p.x).toBeCloseTo((expected.at(i) as TracePoint).x, 9);
      expect(p.y).toBe((expected.at(i) as TracePoint).y);
    });
    expect(
      traceSucceeded(mirrorTrace(zigzag), mirrorTrace(zigzag), 1, 1.5),
    ).toBe(true);
  });

  it("players slow down but keep moving while tracing (D-42)", () => {
    expect(tracingSpeedMultiplier(true)).toBeGreaterThan(0);
    expect(tracingSpeedMultiplier(true)).toBeLessThan(1);
    expect(tracingSpeedMultiplier(false)).toBe(1);
  });
});

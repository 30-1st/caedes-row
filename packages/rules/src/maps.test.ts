// Caedes Row rules: tests for maps and obstacle configurations (D-55, D-56, D-58, D-59). Created by Kymarli Fisher.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONFIG,
  MAPS,
  layConfiguration,
  pickConfiguration,
  pickMap,
  seededRandom,
  tierForRound,
} from "./index";

describe("maps and designed configurations (D-58, D-59)", () => {
  it("the MVP has Mareth and the Ossaru coast, with 4 configurations each", () => {
    expect(MAPS.map((m) => m.id)).toEqual(["mareth", "ossaru-coast"]);
    for (const m of MAPS) {
      expect(m.configurations).toHaveLength(4);
      expect(new Set(m.configurations.map((c) => c.id)).size).toBe(4);
    }
  });

  it("every configuration keeps the calm-then-dense pacing near 70 m and 45 m (D-106)", () => {
    const mean = (xs: readonly number[]) =>
      xs.reduce((a, b) => a + b, 0) / xs.length;
    for (const m of MAPS)
      for (const c of m.configurations) {
        expect(mean(c.calmGapsM), c.id).toBeGreaterThan(mean(c.denseGapsM));
        expect(Math.abs(mean(c.calmGapsM) - 70), c.id).toBeLessThanOrEqual(5);
        expect(Math.abs(mean(c.denseGapsM) - 45), c.id).toBeLessThanOrEqual(5);
      }
  });

  it("a configuration is fixed: same spots and tiers in round 1, whatever the dice", () => {
    const map = MAPS[0]!;
    const draw = { configuration: map.configurations[1]!, mirrored: false };
    const a = layConfiguration(map, draw, 1, 60, seededRandom(1));
    const b = layConfiguration(map, draw, 1, 60, seededRandom(2));
    expect(a.map((o) => [o.x, o.tier])).toEqual(b.map((o) => [o.x, o.tier]));
    expect(a.every((o) => o.configuration === draw.configuration.id)).toBe(
      true,
    );
    expect(a.every((o) => map.kinds[o.tier].includes(o.kind!))).toBe(true);
    // Dense half: gaps shrink after the middle of the run.
    const gaps = a.slice(1).map((o, i) => o.x - a[i]!.x);
    expect(gaps.at(-1)!).toBeLessThan(gaps[0]!);
  });

  it("a new configuration every round, mirrored about half the time (D-59)", () => {
    const rand = seededRandom(3);
    const map = MAPS[1]!;
    let last: string | null = null;
    let mirrored = 0;
    for (let i = 0; i < 2000; i++) {
      const d = pickConfiguration(map, last, rand);
      expect(d.configuration.id).not.toBe(last);
      last = d.configuration.id;
      if (d.mirrored) mirrored++;
    }
    expect(mirrored / 2000).toBeGreaterThan(0.45);
    expect(mirrored / 2000).toBeLessThan(0.55);
  });

  it("the map is random per ritual (D-56)", () => {
    const rand = seededRandom(4);
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) seen.add(pickMap(rand).id);
    expect(seen.size).toBe(2);
  });

  it("later rounds lean harder: round 1 never steps up, round 5 steps up about the set share (D-55)", () => {
    const rand = seededRandom(5);
    let up = 0;
    for (let i = 0; i < 10000; i++) {
      expect(tierForRound("simple", 1, rand)).toBe("simple");
      if (tierForRound("simple", 5, rand) === "medium") up++;
    }
    expect(up / 10000).toBeCloseTo(
      DEFAULT_CONFIG.obstacles.laterRoundTierUpChance,
      1,
    );
    expect(tierForRound("complex", 5, () => 0)).toBe("complex");
  });
});

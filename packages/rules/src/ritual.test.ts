import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "./config";
import {
  createRitual,
  openingSequence,
  recordRoundWin,
  type RitualState,
} from "./ritual";
import { seededRandom } from "./rng";
import type { Role } from "./timer";

const play = (winners: Role[]): RitualState =>
  winners.reduce<RitualState>((s, w) => recordRoundWin(s, w), createRitual());

describe("ritual flow (D-04, D-90, D-98)", () => {
  it("starts at round 1 with a 60 s round", () => {
    const s = createRitual();
    expect(s.round).toBe(1);
    expect(s.roundLengths).toEqual([60]);
    expect(s.winner).toBeNull();
  });

  it("the hunter takes the ritual 3-0", () => {
    const s = play(["hunter", "hunter", "hunter"]);
    expect(s.winner).toBe("hunter");
    expect(s.roundLengths).toEqual([60, 68, 76]);
  });

  it("the hunted takes the ritual 3-0 with the back-to-back cut", () => {
    const s = play(["hunted", "hunted", "hunted"]);
    expect(s.winner).toBe("hunted");
    expect(s.roundLengths).toEqual([60, 56, 49.6]);
  });

  it("a hunter win resets the hunted streak (A-16)", () => {
    const s = play(["hunted", "hunter", "hunted"]);
    expect(s.huntedStreak).toBe(1);
    // 60 -> 56 (hunted) -> 64 (hunter) -> 60 (single hunted cut, not the bonus)
    expect(s.roundLengths).toEqual([60, 56, 64, 60]);
  });

  it("a full 5-round ritual ends 3-2", () => {
    const s = play(["hunter", "hunted", "hunter", "hunted", "hunted"]);
    expect(s.winner).toBe("hunted");
    expect(s.round).toBe(5);
    expect(s.wins).toEqual({ hunter: 2, hunted: 3 });
  });

  it("refuses a round after the ritual is over", () => {
    const s = play(["hunter", "hunter", "hunter"]);
    expect(() => recordRoundWin(s, "hunted")).toThrow();
  });
});

describe("rules that must always hold, across 20,000 random rituals", () => {
  it("every round is 30 to 90 s, a ritual ends by round 5, and the winner has exactly 3 wins", () => {
    const rand = seededRandom(20261201);
    for (let i = 0; i < 20000; i++) {
      // Random bias per ritual so long streaks for both sides get covered.
      const bias = rand();
      let s = createRitual();
      while (s.winner === null) {
        s = recordRoundWin(s, rand() < bias ? "hunter" : "hunted");
      }
      for (const len of s.roundLengths) {
        expect(len).toBeGreaterThanOrEqual(DEFAULT_CONFIG.timer.minRoundS);
        expect(len).toBeLessThanOrEqual(DEFAULT_CONFIG.timer.maxRoundS);
      }
      expect(s.round).toBeLessThanOrEqual(DEFAULT_CONFIG.ritual.maxRounds);
      expect(s.roundLengths.length).toBe(s.round);
      expect(s.wins[s.winner]).toBe(3);
      expect(s.wins.hunter + s.wins.hunted).toBe(s.round);
    }
  });

  it("the same seed always plays the same rituals", () => {
    const run = (seed: number) => {
      const rand = seededRandom(seed);
      let s = createRitual();
      while (s.winner === null)
        s = recordRoundWin(s, rand() < 0.5 ? "hunter" : "hunted");
      return s;
    };
    expect(run(7)).toEqual(run(7));
  });
});

describe("ritual opening (D-91)", () => {
  it("wheel, baptism, round 1 when a coin toss decided the roles", () => {
    expect(
      openingSequence(
        { hunter: "a", hunted: "b", coinTossed: true },
        "plaguebringer",
      ),
    ).toEqual([
      { kind: "wheel" },
      { kind: "baptism", hunterId: "a", weapon: "long" },
      { kind: "round", round: 1 },
    ]);
  });

  it("no wheel when a role lock decided the roles", () => {
    const steps = openingSequence(
      { hunter: "x", hunted: "y", coinTossed: false },
      "headsman",
    );
    expect(steps.map((s) => s.kind)).toEqual(["baptism", "round"]);
    expect(steps[0]).toEqual({
      kind: "baptism",
      hunterId: "x",
      weapon: "close",
    });
  });

  it("refuses a weaponless hunter class", () => {
    expect(() =>
      openingSequence(
        { hunter: "a", hunted: "b", coinTossed: false },
        "prophet",
      ),
    ).toThrow();
  });
});

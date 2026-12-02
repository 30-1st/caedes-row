import { describe, expect, it } from "vitest";
import {
  lockedRole,
  seededRandom,
  type Panel,
} from "../../packages/rules/src/index";
import { BOT_STYLES, createBot, type Bot } from "./bots";
import { passLines, runAiLadder, runTournament, summarize } from "./report";
import { playRitual } from "./ritual";

/** A hunter bot against a hunted bot for n picks; counts hits and dodges after the first 10. */
function duel(
  hunter: Bot,
  hunted: Bot,
  n: number,
  rand: () => number,
): [number, number] {
  const hp: Panel[] = [];
  const dp: Panel[] = [];
  const ht: Panel[] = [];
  const dt: Panel[] = [];
  let hits = 0;
  let dodges = 0;
  for (let i = 0; i < n; i++) {
    const base = { round: 2, huntedWounded: false, myWins: 0, theirWins: 0 };
    const hc = {
      ...base,
      role: "hunter" as const,
      mine: hp,
      theirs: dp,
      myTells: ht,
      theirTells: dt,
    };
    const dc = {
      ...base,
      role: "hunted" as const,
      mine: dp,
      theirs: hp,
      myTells: dt,
      theirTells: ht,
    };
    const a = hunter.tell(hc);
    const b = hunted.tell(dc);
    const x = hunter.pick(hc, b);
    const y = hunted.pick(dc, a);
    hp.push(x);
    dp.push(y);
    ht.push(a);
    dt.push(b);
    if (i >= 10) {
      if (x === y) hits++;
      else dodges++;
    }
  }
  void rand;
  return [hits, dodges];
}

describe("simulator (D-13, D-16, D-70)", () => {
  it("the same seed replays the same rituals exactly", () => {
    expect(runTournament(64, 7)).toEqual(runTournament(64, 7));
  });

  it("every ritual ends with a winner holding exactly 3 round wins, by round 5 (D-90)", () => {
    for (const r of runTournament(400, 3)) {
      expect(r.rounds.length).toBeGreaterThanOrEqual(3);
      expect(r.rounds.length).toBeLessThanOrEqual(5);
      expect(r.rounds.filter((x) => x.winner === r.winner)).toHaveLength(3);
      for (const x of r.rounds) {
        expect(x.lengthS).toBeGreaterThanOrEqual(30);
        expect(x.lengthS).toBeLessThanOrEqual(90);
      }
    }
  });

  it("matchmaking never pairs a lineage with itself, and role locks hold (D-02, D-32)", () => {
    for (const r of runTournament(400, 5)) {
      expect(r.hunter.lineage).not.toBe(r.hunted.lineage);
      expect(lockedRole(r.hunter.lineage) ?? "hunter").toBe("hunter");
      expect(lockedRole(r.hunted.lineage) ?? "hunted").toBe("hunted");
    }
  });

  it("random against random hits about 1 pick in 3 (the D-08 luck baseline)", () => {
    const rand = seededRandom(11);
    let windows = 0;
    let hits = 0;
    for (let i = 0; i < 600; i++) {
      for (const rd of playRitual("random", "random", rand, i).rounds) {
        windows += rd.stats.windows;
        hits += rd.stats.hits;
      }
    }
    expect(hits / windows).toBeGreaterThan(0.3);
    expect(hits / windows).toBeLessThan(0.37);
  });

  it("an exploiting hunter reads a patterned hunted's favorite panel", () => {
    const rand = seededRandom(2);
    const patterned = createBot("patterned", rand);
    const exploiting = createBot("exploiting", rand);
    const [hits] = duel(exploiting, patterned, 40, rand);
    expect(hits / 30).toBeGreaterThan(0.4);
  });

  it("Medium reads Easy's honest tells (D-48)", () => {
    const rand = seededRandom(4);
    const [hits] = duel(
      createBot("medium", rand),
      createBot("easy", rand),
      60,
      rand,
    );
    expect(hits / 50).toBeGreaterThan(0.45);
  });

  it("Hard turns the tables on a reader of its habit (D-48)", () => {
    const rand = seededRandom(6);
    const [, dodges] = duel(
      createBot("exploiting", rand),
      createBot("hard", rand),
      60,
      rand,
    );
    expect(dodges / 50).toBeGreaterThan(0.75);
  });

  it("each AI level beats the one below (D-48, D-73 ladder, on a short run)", () => {
    for (const l of runAiLadder(600, 21))
      expect(l.upperWinPct).toBeGreaterThan(55);
  });

  it("the report covers every bot style and every D-73 line", () => {
    const s = summarize(runTournament(160, 9));
    expect(Object.keys(s.styleWinPct).sort()).toEqual([...BOT_STYLES].sort());
    expect(passLines(s)).toHaveLength(6);
    expect(s.tracingSharePct).toBeGreaterThan(0);
  });
});

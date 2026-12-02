import { describe, expect, it } from "vitest";
import { lockedRole, seededRandom } from "../../packages/rules/src/index";
import { BOT_STYLES, createBot } from "./bots";
import { runTournament, summarize, passLines } from "./report";
import { playRitual } from "./ritual";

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
    const mine: ("left" | "center" | "right")[] = [];
    const theirs: ("left" | "center" | "right")[] = [];
    for (let i = 0; i < 40; i++) {
      mine.push(exploiting.pick({ role: "hunter", round: 1, mine, theirs }));
      theirs.push(
        patterned.pick({
          role: "hunted",
          round: 1,
          mine: theirs,
          theirs: mine,
        }),
      );
    }
    const hits = mine.slice(10).filter((p, i) => p === theirs[i + 10]).length;
    expect(hits / 30).toBeGreaterThan(0.4);
  });

  it("the report covers every bot style and every D-73 line", () => {
    const s = summarize(runTournament(160, 9));
    expect(Object.keys(s.styleWinPct).sort()).toEqual([...BOT_STYLES].sort());
    expect(passLines(s)).toHaveLength(6);
  });
});

import { describe, expect, it } from "vitest";
import {
  LINEAGES,
  PANELS,
  seededRandom,
  CLASSES,
  type ClassId,
} from "../../../packages/rules/src/index";
import type { AiLevel } from "../../../sim/src/bots";
import { Game } from "./game";

/** Play a whole practice ritual as a scripted player: lean, pick, trace (sometimes badly), skill. */
function playThrough(classId: ClassId, level: AiLevel, seed: number): Game {
  const rand = seededRandom(seed);
  const lineage = CLASSES[classId].lineage;
  const g = new Game({ lineage, classId, level }, seededRandom(seed + 1));
  let frames = 0;
  while (g.phase !== "over") {
    if (frames++ > 60 * 60 * 12)
      throw new Error(`Ritual stuck in phase ${g.phase}`);
    if (g.phase === "chase") {
      if (rand() < 0.01) g.setWheel(PANELS[Math.floor(rand() * 3)]!);
      if (rand() < 0.002) g.pressSkill();
      const t = g.trace;
      if (t && !t.done && t.elapsedS > 0.4 && rand() < 0.2) {
        // Draw through each point in order, with a small wobble; sometimes skip one to fail.
        for (const p of t.points)
          if (rand() > 0.05)
            g.drawTo({ x: p.x + (rand() - 0.5) * 0.05, y: p.y });
      }
    }
    if (
      g.phase === "pick" &&
      g.pick &&
      g.pick.myPick === null &&
      g.pick.elapsedS > 0.5 &&
      rand() < 0.1
    )
      g.choosePanel(PANELS[Math.floor(rand() * 3)]!);
    g.update(1 / 60);
  }
  return g;
}

describe("greybox practice ritual (Phase 3)", () => {
  const classes = Object.keys(CLASSES) as ClassId[];
  const levels: AiLevel[] = ["easy", "medium", "hard"];

  it("every class can play a full ritual against every AI level, ending 3 wins to fewer", () => {
    let seed = 1;
    for (const c of classes)
      for (const level of levels) {
        const g = playThrough(c, level, seed++);
        const w = g.ritual.wins;
        expect(Math.max(w.hunter, w.hunted)).toBe(3);
        expect(g.ritual.roundLengths.every((s) => s >= 30 && s <= 90)).toBe(
          true,
        );
        expect(g.iWon).not.toBeNull();
      }
  });

  it("role locks and the same-lineage ban hold in practice matchmaking (D-02, D-32)", () => {
    for (let i = 0; i < 200; i++) {
      const lineage = LINEAGES[i % 4]!;
      const classId = (Object.keys(CLASSES) as ClassId[]).find(
        (c) => CLASSES[c].lineage === lineage,
      )!;
      const g = new Game({ lineage, classId, level: "easy" }, seededRandom(i));
      expect(g.them.lineage).not.toBe(g.me.lineage);
      if (lineage === "executioner") expect(g.myRole).toBe("hunter");
      if (lineage === "heretic") expect(g.myRole).toBe("hunted");
    }
  });

  it("a pick not made within 4 s counts as no pick (D-38, D-93, D-107)", () => {
    const g = new Game(
      { lineage: "villain", classId: "hookhand", level: "easy" },
      seededRandom(9),
    );
    while (g.phase !== "pick") g.update(1 / 60);
    for (let i = 0; i < 250; i++) g.update(1 / 60);
    const after: string = g.phase;
    expect(["result", "chase", "roundEnd"]).toContain(after);
    expect(g.lastOutcome).not.toBeNull();
  });

  it("a cleanly drawn trace passes and ends early", () => {
    const g = new Game(
      { lineage: "villain", classId: "hookhand", level: "easy" },
      seededRandom(12),
    );
    let guard = 0;
    while (!(g.trace && !g.trace.done) && guard++ < 60 * 120) g.update(1 / 60);
    const t = g.trace!;
    for (const p of t.points) g.drawTo(p);
    expect(t.done).toBe(true);
  });
});

describe("slow motion as a strike comes (presentation only)", () => {
  it("eases toward slow motion by the pick, and the pick window still lasts 4 real seconds", () => {
    // The test player never traces, so some seeds never reach a window; take the first that does.
    let g: Game | null = null;
    for (let seed = 20; seed < 60 && g === null; seed++) {
      const t = new Game(
        { lineage: "executioner", classId: "chainbearer", level: "easy" },
        seededRandom(seed),
      );
      while (t.phase !== "pick" && t.phase !== "over") t.update(1 / 60);
      if (t.phase === "pick") g = t;
    }
    if (g === null) throw new Error("No seed reached a pick window.");
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    expect(g.timeScale).toBeLessThan(0.6);
    // With no pick made, the window closes after about 4 s of real time (240 frames), not 4 s of slow time.
    let frames = 30;
    while (g.phase === "pick") {
      g.update(1 / 60);
      frames++;
    }
    expect(frames).toBeGreaterThan(235);
    expect(frames).toBeLessThan(250);
  });
});

describe("tutorial ritual (D-63, D-109, D-112)", () => {
  it("is one 45 s round against the Easy AI with no skills or traits on either side", () => {
    const g = new Game(
      { lineage: "heretic", classId: "prophet", level: "hard", tutorial: true },
      seededRandom(31),
    );
    expect(g.tutorial).toBe(true);
    expect(g.level).toBe("easy");
    expect(g.ritual.roundLengths[0]).toBe(45);
    expect(g.mySkill).toBeNull();
    expect(g.round.fx.huntedTellFlicker).toBe(0);
    let frames = 0;
    while (g.phase !== "over" && frames++ < 60 * 400) g.update(1 / 60);
    expect(g.phase).toBe("over");
    expect(g.ritual.round).toBe(1);
  });
});

describe("loadout (D-84, D-113)", () => {
  it("the player's chosen active and passive come into the ritual", () => {
    const g = new Game(
      {
        lineage: "heretic",
        classId: "prophet",
        level: "easy",
        loadout: ["omen", "faithful"],
      },
      seededRandom(41),
    );
    expect(g.mySkill).toBe("omen");
    expect(g.round.fx.firstTraceTimeMultiplier).toBeGreaterThan(1);
    expect(g.round.fx.huntedTellFlicker).toBe(0);
  });
});

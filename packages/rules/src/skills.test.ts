import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, type WeaponType } from "./config";
import type { Obstacle } from "./obstacles";
import { PANELS } from "./pick";
import { seededRandom } from "./rng";
import {
  resolveAttack,
  startRound,
  tellClarity,
  tickChase,
  useActive,
  type RoundState,
} from "./round";
import { SKILLS } from "./content";
import { foresightReveal, kitEffects, type Kit } from "./skills";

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
const toWindow = (s: RoundState, judge = pass): RoundState => {
  while (s.phase === "chase") s = tickChase(s, DT, judge);
  return s;
};
const gapOf = (s: RoundState) => s.huntedX - s.hunterX;

describe("active skills (D-52, D-84; once per round is a starting value)", () => {
  it("can be armed once per round only", () => {
    const s = useActive(round("mid", kit("executioner", "drag")), "hunter");
    expect(s.armed.hunter).toBe("drag");
    const again = useActive(
      { ...s, armed: { hunter: null, hunted: null } },
      "hunter",
    );
    expect(again.armed.hunter).toBeNull();
  });

  it("Drag: a hit pulls the hunted 0.75 m closer", () => {
    const w = toWindow(
      useActive(round("mid", kit("executioner", "drag")), "hunter"),
    );
    expect(gapOf(resolveAttack(w, "left", "left", 1).state)).toBeCloseTo(9.75);
  });

  it("Snag: the next dodge gains less distance", () => {
    const w = toWindow(
      useActive(round("mid", kit("villain", "snag")), "hunter"),
    );
    expect(gapOf(resolveAttack(w, "left", "right", 1).state)).toBeCloseTo(
      5 + 5.5 * 0.7,
    );
  });

  it("Slip the Hook: the next dodge lands 1 m farther", () => {
    const w = toWindow(
      useActive(
        round("mid", undefined, kit("villain", "slip-the-hook")),
        "hunted",
      ),
    );
    expect(gapOf(resolveAttack(w, "left", "right", 1).state)).toBeCloseTo(11.5);
  });

  it("Snare: a net obstacle lands ahead of the hunted after a dodge", () => {
    const w = toWindow(
      useActive(round("mid", kit("vigilante", "snare")), "hunter"),
    );
    const after = resolveAttack(w, "left", "right", 1).state;
    expect(after.obstacles.length).toBe(1);
    expect(after.obstacles[0]?.x).toBeCloseTo(after.huntedX + 4);
  });

  it("Execution Mark: the next window opens from 0.5 m farther", () => {
    const plain = toWindow(round("mid"));
    const marked = toWindow(
      useActive(round("mid", kit("executioner", "execution-mark")), "hunter"),
    );
    expect(gapOf(marked)).toBeGreaterThan(5);
    expect(gapOf(marked)).toBeLessThanOrEqual(5.5);
    expect(marked.t).toBeLessThan(plain.t);
    expect(marked.armed.hunter).toBeNull();
  });

  it("Miasma: the hunted's next trace gets 20% less time", () => {
    const obstacles: Obstacle[] = [{ x: 14, tier: "simple" }];
    let s = useActive(
      round("mid", kit("villain", "miasma"), undefined, obstacles),
      "hunter",
    );
    while (s.huntedTrace === null) s = tickChase(s, DT, pass);
    expect(s.huntedTrace.leftS).toBeCloseTo(1.5 * 0.8, 1);
    expect(s.armed.hunter).toBeNull();
  });

  it("Blood Price: losing a heart triggers a short speed burst", () => {
    const w = toWindow(
      useActive(
        round("mid", undefined, kit("heretic", "blood-price")),
        "hunted",
      ),
    );
    const after = resolveAttack(w, "left", "left", 1).state;
    expect(after.huntedBurstLeftS).toBe(3);
  });

  it("Crackdown: the hunted's tell is fully clear to the hunter for 5 s", () => {
    const s = useActive(
      round("close", kit("vigilante", "crackdown")),
      "hunter",
    );
    expect(tellClarity(s, "hunter")).toBe(1);
    let later = s;
    for (let i = 0; i < 120; i++) later = tickChase(later, DT, pass);
    expect(tellClarity(later, "hunter")).toBeLessThan(1);
  });

  it("Foresight: reveals a panel the hunter did not pick", () => {
    const rand = seededRandom(3);
    for (const p of PANELS)
      for (let i = 0; i < 20; i++) expect(foresightReveal(p, rand)).not.toBe(p);
  });
});

describe("passives and traits (D-84, D-86, D-103, A-02)", () => {
  it("Relentless: a shorter stagger after a miss only", () => {
    const w = toWindow(round("mid", kit("executioner", "relentless")));
    expect(
      resolveAttack(w, "left", "right", 1).state.hunterStaggerLeftS,
    ).toBeCloseTo(2 * 0.7);
    expect(resolveAttack(w, "left", "left", 1).state.hunterStaggerLeftS).toBe(
      2,
    );
  });

  it("Iron Grip: a mid attack passes one obstacle between the players", () => {
    // The hunted has passed the obstacle at 12 m; the hunter at 10 m has not. 4 m apart, in mid range.
    const between = (k?: Kit): RoundState => ({
      ...round("mid", k, undefined, [{ x: 12, tier: "simple" }]),
      hunterX: 10,
      huntedX: 14,
      huntedNext: 1,
    });
    expect(tickChase(between(), DT, pass).phase).toBe("chase");
    expect(
      tickChase(between(kit("executioner", "iron-grip")), DT, pass).phase,
    ).toBe("pick");
  });

  it("Preservation (Executioner) and Cut Loose shorten stumbles", () => {
    const obstacles: Obstacle[] = [
      { x: 14, tier: "simple" },
      { x: 30, tier: "simple" },
    ];
    let ex = round(
      "mid",
      kit("executioner"),
      kit("vigilante", "cut-loose"),
      obstacles,
    );
    let peakHunter = 0;
    let peakHunted = 0;
    for (let i = 0; i < 600; i++) {
      ex = tickChase(ex, DT, fail);
      peakHunter = Math.max(peakHunter, ex.hunterStumbleLeftS);
      peakHunted = Math.max(peakHunted, ex.huntedStumbleLeftS);
      if (ex.phase !== "chase") break;
    }
    expect(peakHunter).toBeCloseTo(
      DEFAULT_CONFIG.combat.hunterStumbleS * 0.7,
      1,
    );
    expect(peakHunted).toBeCloseTo(
      DEFAULT_CONFIG.combat.huntedStumbleS * 0.6,
      1,
    );
  });

  it("Brace: a softer wounded slowdown", () => {
    const w = toWindow(round("mid", undefined, kit("vigilante", "brace")));
    const hit = resolveAttack(w, "left", "left", 1).state;
    const plainHit = resolveAttack(
      toWindow(round("mid")),
      "left",
      "left",
      1,
    ).state;
    const a = tickChase(hit, DT, pass);
    const b = tickChase(plainHit, DT, pass);
    expect(a.huntedX - hit.huntedX).toBeGreaterThan(
      b.huntedX - plainHit.huntedX,
    );
  });

  it("D-103 bleed trail: a Villain's hit slows the hunted 5% for 3 s, longer with Fever Sight", () => {
    const hit = (k: Kit) =>
      resolveAttack(toWindow(round("long", k)), "left", "left", 1).state;
    expect(hit(kit("villain")).bleedLeftS).toBe(3);
    expect(hit(kit("villain", "fever-sight")).bleedLeftS).toBe(5);
    expect(hit(kit("executioner")).bleedLeftS).toBe(0);
  });

  it("A-02 Plague Blood as hunted: a hit taken slows the hunter for 1 s", () => {
    const s = resolveAttack(
      toWindow(round("mid", undefined, kit("villain"))),
      "left",
      "left",
      1,
    ).state;
    expect(s.hunterPlagueSlowLeftS).toBe(1);
  });

  it("Road Sense: Vigilante traces get a tolerance bonus, passed to the judge", () => {
    const seen: number[] = [];
    let s = round("mid", kit("vigilante"), kit("villain"), [
      { x: 14, tier: "simple" },
    ]);
    for (let i = 0; i < 400 && s.phase === "chase"; i++)
      s = tickChase(s, DT, (_w, _t, _l, bonus) => {
        seen.push(bonus);
        return true;
      });
    expect(seen).toContain(0.25);
    expect(seen).toContain(0);
  });

  it("Doubt makes the hunted's tell flicker; Third Wind carries the 125% streak bonus", () => {
    const s = round("mid", undefined, kit("heretic", "doubt"));
    expect(tellClarity(s, "hunter")).toBeCloseTo(
      DEFAULT_CONFIG.tells.clarityAtWindow * 0.75,
    );
    expect(
      kitEffects(undefined, kit("heretic", "third-wind")).streakBonus,
    ).toBe(1.25);
  });

  it("Prophecy gives the hunted a fully clear read of the hunter once", () => {
    const s = round("mid");
    expect(tellClarity(s, "hunted", true)).toBe(1);
    expect(tellClarity(s, "hunted")).toBe(DEFAULT_CONFIG.tells.clarityAtWindow);
  });
});

describe("per-ritual caps", () => {
  it("an active with usesPerRitual stops arming once the ritual's uses are spent", () => {
    const s = round("mid", undefined, kit("heretic", "foresight"));
    const effect = SKILLS.find((x) => x.id === "foresight")?.effect as Record<
      string,
      number
    >;
    const before = { ...effect };
    effect.usesPerRitual = 1;
    try {
      expect(useActive(s, "hunted", 0).armed.hunted).toBe("foresight");
      expect(useActive(s, "hunted", 1).armed.hunted).toBeNull();
    } finally {
      delete effect.usesPerRitual;
      Object.assign(effect, before);
    }
  });
});

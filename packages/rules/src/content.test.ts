import { describe, expect, it } from "vitest";
import { lineageWeaponTypes } from "./combat";
import {
  CLASSES,
  SKILLS,
  TRAITS,
  skillSlots,
  skillsForClass,
  validateLoadout,
  type ClassId,
} from "./content";
import { LINEAGES, allowedRoles } from "./roles";

const classIds = Object.keys(CLASSES) as ClassId[];

describe("classes (D-83)", () => {
  it("two classes per lineage, eight in total", () => {
    expect(classIds).toHaveLength(8);
    for (const l of LINEAGES)
      expect(classIds.filter((c) => CLASSES[c].lineage === l)).toHaveLength(2);
  });

  it("every class weapon is one its lineage may use; Heretic classes have none (D-46)", () => {
    for (const c of classIds) {
      const def = CLASSES[c];
      if (def.weapon === null)
        expect(lineageWeaponTypes(def.lineage)).toEqual([]);
      else expect(lineageWeaponTypes(def.lineage)).toContain(def.weapon);
    }
  });
});

describe("skills (D-84, D-85)", () => {
  it("32 skills, 4 per class (2 actives, 2 passives), with unique ids (D-84, D-113)", () => {
    expect(SKILLS).toHaveLength(32);
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(32);
    for (const c of classIds) {
      const mine = skillsForClass(c);
      expect(mine).toHaveLength(4);
      expect(mine.filter((s) => s.kind === "active")).toHaveLength(2);
    }
  });

  it("each slot the class chart reserves is filled by exactly one skill (D-84)", () => {
    for (const c of classIds) {
      const filled = skillsForClass(c)
        .map((s) => `${s.kind}:${s.role}`)
        .sort();
      const slots = skillSlots(c)
        .map((s) => `${s.kind}:${s.role}`)
        .sort();
      expect(filled).toEqual(slots);
    }
  });

  it("each class has 4 slots: 2 actives and 2 passives", () => {
    for (const c of classIds) {
      const slots = skillSlots(c);
      expect(slots).toHaveLength(4);
      expect(slots.filter((s) => s.kind === "active")).toHaveLength(2);
    }
  });

  it("either-role classes get one active and one passive per role; locked classes stay in their role", () => {
    expect(skillSlots("hookhand")).toEqual([
      { role: "hunter", kind: "active" },
      { role: "hunter", kind: "passive" },
      { role: "hunted", kind: "active" },
      { role: "hunted", kind: "passive" },
    ]);
    expect(skillSlots("headsman").every((s) => s.role === "hunter")).toBe(true);
    expect(skillSlots("prophet").every((s) => s.role === "hunted")).toBe(true);
  });

  it("every starting skill fits an open slot in its class, so no class is over-filled", () => {
    for (const c of classIds) {
      const open = skillSlots(c);
      for (const s of skillsForClass(c)) {
        const i = open.findIndex(
          (slot) => slot.role === s.role && slot.kind === s.kind,
        );
        expect(i).toBeGreaterThanOrEqual(0);
        open.splice(i, 1);
      }
    }
  });

  it("every skill's role is one its lineage can play", () => {
    for (const s of SKILLS)
      expect(allowedRoles(CLASSES[s.classId].lineage)).toContain(s.role);
  });

  it("Third Wind carries the locked 125% streak bonus (A-01)", () => {
    expect(SKILLS.find((s) => s.id === "third-wind")?.effect.streakBonus).toBe(
      1.25,
    );
  });
});

describe("loadouts (D-52, D-84)", () => {
  it("accepts 1 unlocked active and 1 unlocked passive from the class, for the role played", () => {
    expect(
      validateLoadout("headsman", "hunter", "execution-mark", "relentless", [
        "execution-mark",
        "relentless",
      ]),
    ).toEqual([]);
  });

  it("allows empty slots, so a new character with one free skill can still play (D-88, D-98)", () => {
    expect(
      validateLoadout("headsman", "hunter", null, "relentless", ["relentless"]),
    ).toEqual([]);
    expect(validateLoadout("hookhand", "hunted", null, null, ["snag"])).toEqual(
      [],
    );
  });

  it("rejects locked, wrong-kind, wrong-class and wrong-role skills", () => {
    expect(
      validateLoadout("headsman", "hunter", "execution-mark", "relentless", [
        "relentless",
      ]),
    ).toEqual(["Execution Mark is not unlocked"]);
    expect(
      validateLoadout("headsman", "hunter", "relentless", "relentless", [
        "relentless",
      ]),
    ).toContain("Relentless is not an active skill");
    expect(
      validateLoadout("headsman", "hunter", "drag", "relentless", [
        "drag",
        "relentless",
      ]),
    ).toContain("Drag belongs to another class");
    expect(
      validateLoadout("hookhand", "hunter", "slip-the-hook", "x", [
        "slip-the-hook",
      ]),
    ).toContain("Slip the Hook is for the hunted, not the hunter");
  });
});

describe("traits (D-86)", () => {
  it("one trait per lineage", () => {
    for (const l of LINEAGES) expect(TRAITS[l].lineage).toBe(l);
  });

  it("Plague Blood works in both roles, with the locked 1 s hunter slow (A-02)", () => {
    expect(TRAITS.villain.effect.bleedTrailS).toBeGreaterThan(0);
    expect(TRAITS.villain.effect.hitSlowsHunterS).toBe(1);
  });
});

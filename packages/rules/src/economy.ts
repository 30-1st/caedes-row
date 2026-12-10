// Caedes Row shared rules. Created by Kymarli Fisher.
// Diamond earnings, prices and roster limits (D-12, D-24, D-29, D-30, D-87, D-88, D-99).
// Only the server ever applies these to a real wallet (D-92); the client may only display them.
import { DEFAULT_CONFIG, type RulesConfig } from "./config";
import { CLASSES, type ClassId } from "./content";
import type { Lineage } from "./roles";

/** D-87, D-88, D-99: diamonds earned for one ritual. */
export function ritualPayout(
  opts: { ranked: boolean; won: boolean; firstWinOfDay: boolean },
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const e = cfg.economy.earnings;
  if (!opts.ranked) return e.practice;
  if (!opts.won) return e.rankedLoss;
  return e.rankedWin + (opts.firstWinOfDay ? e.firstWinOfDay : 0);
}

/** D-88: price of a character's next skill, given how many it has unlocked (0 to 3). */
export function skillUnlockCost(
  alreadyUnlocked: number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  const price =
    alreadyUnlocked < 0
      ? undefined
      : cfg.economy.prices.skills.at(alreadyUnlocked);
  if (price === undefined) {
    throw new Error("A class has only 4 skills.");
  }
  return price;
}

export interface RosterCharacter {
  readonly classId: ClassId;
  readonly skillsUnlocked: number;
}

/**
 * D-24, D-29, D-30, D-83: whether a player may create a new character of this class.
 * The class's lineage must be unlocked. The first character in a lineage is always allowed. The
 * second needs 3 skills on the first and must take the lineage's other class (a class is permanent,
 * so this is the only way to get it). There is never a third.
 */
export function canCreateCharacter(
  classId: ClassId,
  unlockedLineages: readonly Lineage[],
  roster: readonly RosterCharacter[],
  cfg: RulesConfig = DEFAULT_CONFIG,
): boolean {
  const lineage = CLASSES[classId].lineage;
  if (!unlockedLineages.includes(lineage)) return false;
  const here = roster.filter((c) => CLASSES[c.classId].lineage === lineage);
  const first = here.at(0);
  if (first === undefined) return true;
  if (here.length >= cfg.economy.roster.charactersPerLineage) return false;
  if (first.classId === classId) return false;
  return first.skillsUnlocked >= cfg.economy.roster.skillsForSecondCharacter;
}

/** What a player owns. The server keeps the real one (D-92); this shape only checks a request. */
export interface Inventory {
  readonly diamonds: number;
  readonly lineages: readonly Lineage[];
  readonly characters: readonly (RosterCharacter & { readonly id: string })[];
  /** Cosmetic ids owned, for example "tattoo:serpent" (D-64). */
  readonly cosmetics: readonly string[];
}

export type CosmeticKind =
  | "eyeColor"
  | "hairColor"
  | "tattoo"
  | "hairStyle"
  | "accessory"
  | "outfit"
  | "armorSet";

/** Everything a player can ask to buy or unlock (D-24, D-29, D-30, D-64, D-84, D-88). */
export type Purchase =
  | { readonly kind: "lineage"; readonly lineage: Lineage }
  | {
      readonly kind: "character";
      readonly id: string;
      readonly classId: ClassId;
    }
  | { readonly kind: "skill"; readonly characterId: string }
  | {
      readonly kind: "cosmetic";
      readonly cosmetic: CosmeticKind;
      readonly id: string;
    };

export type PurchaseResult =
  | { readonly ok: true; readonly cost: number; readonly inventory: Inventory }
  | { readonly ok: false; readonly reason: string };

/** A new player: one starting lineage, no characters yet, no diamonds (D-30). */
export function startingInventory(lineage: Lineage): Inventory {
  return { diamonds: 0, lineages: [lineage], characters: [], cosmetics: [] };
}

/**
 * D-24, D-29, D-30, D-64, D-84, D-88, D-99: check and apply one purchase. Lineages cost 1,500; a class is
 * free (the character is created with it, permanently); skills cost 0, 200, 300, 400 in order; eye and hair
 * color are free; tattoos 50, hair styles 100, accessories 150, outfits 300, armor sets 400. Diamonds can
 * never go below zero and are never bought with money (D-12). Only the server applies this to a real
 * wallet (D-92); the client may call it to show what a purchase would cost.
 */
export function purchase(
  inv: Inventory,
  p: Purchase,
  cfg: RulesConfig = DEFAULT_CONFIG,
): PurchaseResult {
  const prices = cfg.economy.prices;
  const pay = (
    cost: number,
    next: Omit<Inventory, "diamonds">,
  ): PurchaseResult =>
    cost > inv.diamonds
      ? { ok: false, reason: `needs ${cost} diamonds, has ${inv.diamonds}` }
      : {
          ok: true,
          cost,
          inventory: { ...next, diamonds: inv.diamonds - cost },
        };
  switch (p.kind) {
    case "lineage":
      if (inv.lineages.includes(p.lineage))
        return { ok: false, reason: "lineage already unlocked" };
      return pay(prices.lineage, {
        ...inv,
        lineages: [...inv.lineages, p.lineage],
      });
    case "character": {
      if (inv.characters.some((c) => c.id === p.id))
        return { ok: false, reason: "character id already used" };
      if (!canCreateCharacter(p.classId, inv.lineages, inv.characters, cfg))
        return {
          ok: false,
          reason: "not allowed by the roster rules (D-24, D-29)",
        };
      return pay(prices.class, {
        ...inv,
        characters: [
          ...inv.characters,
          { id: p.id, classId: p.classId, skillsUnlocked: 0 },
        ],
      });
    }
    case "skill": {
      const c = inv.characters.find((x) => x.id === p.characterId);
      if (!c) return { ok: false, reason: "no such character" };
      if (c.skillsUnlocked >= cfg.economy.prices.skills.length)
        return { ok: false, reason: "all 4 skills already unlocked" };
      return pay(skillUnlockCost(c.skillsUnlocked, cfg), {
        ...inv,
        characters: inv.characters.map((x) =>
          x.id === c.id ? { ...x, skillsUnlocked: x.skillsUnlocked + 1 } : x,
        ),
      });
    }
    case "cosmetic": {
      const key = `${p.cosmetic}:${p.id}`;
      if (inv.cosmetics.includes(key))
        return { ok: false, reason: "already owned" };
      return pay(prices[p.cosmetic], {
        ...inv,
        cosmetics: [...inv.cosmetics, key],
      });
    }
  }
}

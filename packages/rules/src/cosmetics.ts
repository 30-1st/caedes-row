// Caedes Row rules: the first Customization Corner set (D-11, D-26, D-64). Created by Kymarli Fisher.
// Looks are cosmetic only and can change any time (D-26). Prices come from the config (D-88); eye and hair
// color are free. Names and colors follow the Caedes Row Style Guide (night-city bases, one neon per lineage).
import { DEFAULT_CONFIG, type RulesConfig } from "./config";
import type { CosmeticKind } from "./economy";
import type { Lineage } from "./roles";

export interface CosmeticDef {
  readonly id: string;
  readonly kind: CosmeticKind;
  readonly name: string;
  /** A swatch or glow color for the placeholder runner until the art exists. */
  readonly color: number;
  /** Outfits and armor belong to one lineage; everything else fits anyone. */
  readonly lineage?: Lineage;
  /** The free starting choice of its kind (and lineage). */
  readonly starter?: boolean;
}

const c = (
  kind: CosmeticKind,
  id: string,
  name: string,
  color: number,
  extra: Partial<CosmeticDef> = {},
): CosmeticDef => ({ kind, id, name, color, ...extra });

/** D-64: about 6 eye colors, hair colors and tattoos; hair styles; accessories; 2 outfits per lineage; 1 armor set per armored lineage. */
export const COSMETICS: readonly CosmeticDef[] = [
  c("eyeColor", "umber", "Umber", 0x6b4a2b, { starter: true }),
  c("eyeColor", "ice", "Ice", 0xbfe9ff),
  c("eyeColor", "toxin", "Toxin", 0x7cff4f),
  c("eyeColor", "ember", "Ember", 0xff7a1a),
  c("eyeColor", "circuit", "Circuit", 0x22e3ff),
  c("eyeColor", "halo", "Halo", 0xf2d27a),

  c("hairColor", "black", "Black", 0x15151a, { starter: true }),
  c("hairColor", "ash", "Ash", 0x8a8682),
  c("hairColor", "bleach", "Bleach", 0xe9e2c8),
  c("hairColor", "blood", "Blood", 0x8a1020),
  c("hairColor", "neon-pink", "Neon pink", 0xff3ea5),
  c("hairColor", "chrome", "Chrome", 0xc8d0d8),

  c("tattoo", "none", "None", 0x000000, { starter: true }),
  c("tattoo", "serpent", "Serpent", 0x7cff4f),
  c("tattoo", "circuit", "Circuit", 0x22e3ff),
  c("tattoo", "brand", "Brand", 0xff7a1a),
  c("tattoo", "scripture", "Scripture", 0xf2d27a),
  c("tattoo", "barcode", "Barcode", 0xff3ea5),

  c("hairStyle", "buzz", "Buzz", 0, { starter: true }),
  c("hairStyle", "undercut", "Undercut", 0),
  c("hairStyle", "braids", "Braids", 0),
  c("hairStyle", "mohawk", "Mohawk", 0),

  c("accessory", "none", "None", 0, { starter: true }),
  c("accessory", "respirator", "Respirator", 0x7cff4f),
  c("accessory", "visor", "Visor", 0x22e3ff),
  c("accessory", "earrings", "Chrome earrings", 0xc8d0d8),

  c("outfit", "mareth-wrap", "Quarantine wrap", 0x5a1218, {
    lineage: "villain",
    starter: true,
  }),
  c("outfit", "mareth-coat", "Wet trench coat", 0x2b1a1c, {
    lineage: "villain",
  }),
  c("outfit", "ossaru-robe", "Black-sand robe", 0x6b3a22, {
    lineage: "executioner",
    starter: true,
  }),
  c("outfit", "ossaru-rig", "Crossing rig", 0x3b2a20, {
    lineage: "executioner",
  }),
  c("outfit", "dovren-denim", "Road denim", 0x34506e, {
    lineage: "vigilante",
    starter: true,
  }),
  c("outfit", "dovren-riot", "Riot jacket", 0x26303c, { lineage: "vigilante" }),
  c("outfit", "ilm-garb", "Ritual garb", 0xd8d2c4, {
    lineage: "heretic",
    starter: true,
  }),
  c("outfit", "ilm-shroud", "Ash shroud", 0x4a4644, { lineage: "heretic" }),

  c("armorSet", "ossaru-plate", "Welded plate", 0x55504a, {
    lineage: "executioner",
  }),
  c("armorSet", "mareth-mesh", "Plague mesh", 0x3a4a3a, { lineage: "villain" }),
  c("armorSet", "dovren-guard", "Riot guard", 0x3a4656, {
    lineage: "vigilante",
  }),
];

/** What a character wears: one id per kind; armor is optional (D-64, D-65). */
export type Look = Readonly<
  Record<Exclude<CosmeticKind, "armorSet">, string>
> & {
  readonly armorSet: string | null;
};

export const COSMETIC_KINDS: readonly CosmeticKind[] = [
  "eyeColor",
  "hairColor",
  "tattoo",
  "hairStyle",
  "accessory",
  "outfit",
  "armorSet",
];

/** The cosmetics a character of this lineage can wear, by kind. Heretics wear no armor (D-46). */
export function cosmeticsFor(
  lineage: Lineage,
  kind: CosmeticKind,
): CosmeticDef[] {
  return COSMETICS.filter(
    (x) =>
      x.kind === kind && (x.lineage === undefined || x.lineage === lineage),
  );
}

/** A new character's free look: the starter of every kind, no armor. */
export function starterLook(lineage: Lineage): Look {
  const first = (kind: CosmeticKind) =>
    (
      cosmeticsFor(lineage, kind).find((x) => x.starter) ??
      cosmeticsFor(lineage, kind)[0]
    )?.id ?? "";
  return {
    eyeColor: first("eyeColor"),
    hairColor: first("hairColor"),
    tattoo: first("tattoo"),
    hairStyle: first("hairStyle"),
    accessory: first("accessory"),
    outfit: first("outfit"),
    armorSet: null,
  };
}

/** D-88: what a cosmetic costs. Starter items are free; eye and hair color are always free. */
export function cosmeticPrice(
  def: CosmeticDef,
  cfg: RulesConfig = DEFAULT_CONFIG,
): number {
  return def.starter ? 0 : cfg.economy.prices[def.kind];
}

export const cosmeticById = (
  kind: CosmeticKind,
  id: string,
): CosmeticDef | undefined =>
  COSMETICS.find((x) => x.kind === kind && x.id === id);

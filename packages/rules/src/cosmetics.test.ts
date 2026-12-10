// Caedes Row rules: tests for the first Customization Corner set (D-64). Created by Kymarli Fisher.
import { describe, expect, it } from "vitest";
import {
  COSMETICS,
  COSMETIC_KINDS,
  LINEAGES,
  cosmeticPrice,
  cosmeticsFor,
  starterLook,
} from "./index";

describe("Customization Corner set (D-11, D-26, D-64, D-88)", () => {
  it("about 6 eye colors, hair colors and tattoos; 2 outfits per lineage; armor only for armored lineages", () => {
    for (const k of ["eyeColor", "hairColor", "tattoo"] as const)
      expect(COSMETICS.filter((x) => x.kind === k)).toHaveLength(6);
    for (const l of LINEAGES) expect(cosmeticsFor(l, "outfit")).toHaveLength(2);
    expect(cosmeticsFor("heretic", "armorSet")).toHaveLength(0);
    for (const l of ["villain", "executioner", "vigilante"] as const)
      expect(cosmeticsFor(l, "armorSet")).toHaveLength(1);
    expect(new Set(COSMETICS.map((x) => `${x.kind}:${x.id}`)).size).toBe(
      COSMETICS.length,
    );
  });

  it("every lineage starts with a free look of its own outfit and no armor", () => {
    for (const l of LINEAGES) {
      const look = starterLook(l);
      expect(look.armorSet).toBeNull();
      expect(cosmeticsFor(l, "outfit").map((x) => x.id)).toContain(look.outfit);
      for (const k of COSMETIC_KINDS.filter((k) => k !== "armorSet"))
        expect(look[k as "outfit"]).not.toBe("");
    }
  });

  it("prices follow D-88: eye and hair color free, starters free, the rest at list price", () => {
    const price = (kind: string, id: string) =>
      cosmeticPrice(COSMETICS.find((x) => x.kind === kind && x.id === id)!);
    expect(price("eyeColor", "toxin")).toBe(0);
    expect(price("hairColor", "chrome")).toBe(0);
    expect(price("tattoo", "none")).toBe(0);
    expect(price("tattoo", "serpent")).toBe(50);
    expect(price("hairStyle", "mohawk")).toBe(100);
    expect(price("accessory", "visor")).toBe(150);
    expect(price("outfit", "mareth-coat")).toBe(300);
    expect(price("armorSet", "ossaru-plate")).toBe(400);
  });
});

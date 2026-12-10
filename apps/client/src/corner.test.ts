// Caedes Row client: tests for the Customization Corner's look colors (D-64). Created by Kymarli Fisher.
import { describe, expect, it } from "vitest";
import { starterLook } from "../../../packages/rules/src/index";
import { lookColors } from "./corner";
import { LOOK } from "./look";

describe("Customization Corner looks (D-26, D-64)", () => {
  it("a starter look wears the lineage outfit and the lineage neon", () => {
    const c = lookColors("vigilante", starterLook("vigilante"));
    expect(c.body).toBe(0x34506e);
    expect(c.neon).toBe(LOOK.style.lineages.vigilante.accent);
    expect(c.armor).toBeNull();
  });

  it("a tattoo replaces the neon, an outfit the body, and armor shows when worn", () => {
    const look = {
      ...starterLook("villain"),
      tattoo: "circuit",
      outfit: "mareth-coat",
      armorSet: "mareth-mesh",
    };
    const c = lookColors("villain", look);
    expect(c.neon).toBe(0x22e3ff);
    expect(c.body).toBe(0x2b1a1c);
    expect(c.armor).not.toBeNull();
  });
});

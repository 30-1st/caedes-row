// Caedes Row: tests for the asset checker (D-22). Created by Kymarli Fisher.
import { Document } from "@gltf-transform/core";
import { describe, expect, it } from "vitest";
import { checkDocument } from "./asset-check";

/** A test model: `tris` triangles in `parts` primitives, `heightM` tall, optionally skinned. */
function model(
  tris: number,
  parts: number,
  heightM: number,
  skinned: boolean,
): Document {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const mesh = doc.createMesh("body");
  const per = Math.ceil(tris / parts);
  for (let p = 0; p < parts; p++) {
    const n = Math.min(per, tris - p * per);
    const positions = new Float32Array(n * 9);
    for (let i = 0; i < n * 3; i++) positions[i * 3 + 1] = (i % 2) * heightM;
    const pos = doc
      .createAccessor()
      .setType("VEC3")
      .setArray(positions)
      .setBuffer(buffer);
    mesh.addPrimitive(doc.createPrimitive().setAttribute("POSITION", pos));
  }
  const node = doc.createNode("root").setMesh(mesh);
  if (skinned)
    node.setSkin(doc.createSkin("rig").addJoint(doc.createNode("hips")));
  doc.createScene().addChild(node);
  return doc;
}

const LOG = "| body_a.glb | Base body | Rodin Creator | ... |";

describe("asset checker (D-22, D-66)", () => {
  it("passes a logged, skinned character inside the budget", () => {
    const r = checkDocument(
      model(4000, 2, 1.8, true),
      "assets/characters/body_a.glb",
      "character",
      LOG,
    );
    expect(r.triangles).toBe(4000);
    expect(r.primitives).toBe(2);
    expect(r.heightM).toBeCloseTo(1.8, 5);
    expect(r.problems).toEqual([]);
  });

  it("fails a character over the triangle budget, with too many draw calls, no rig, the wrong scale and no log", () => {
    const r = checkDocument(
      model(9000, 9, 180, false),
      "assets/characters/body_b.glb",
      "character",
      LOG,
    );
    expect(r.problems.join(" | ")).toMatch(/over the 5000 limit/);
    expect(r.problems.join(" | ")).toMatch(/draw calls/);
    expect(r.problems.join(" | ")).toMatch(/skin/);
    expect(r.problems.join(" | ")).toMatch(/m tall/);
    expect(r.problems.join(" | ")).toMatch(/no entry in assets\/LOG.md/);
  });

  it("props have their own lighter budget and need no rig", () => {
    const r = checkDocument(
      model(1200, 1, 1, false),
      "assets/props/body_a.glb",
      "prop",
      LOG,
    );
    expect(r.problems).toEqual([]);
  });
});

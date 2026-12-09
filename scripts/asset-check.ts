// Caedes Row asset checker. Created by Kymarli Fisher.
// Checks an exported .glb against the D-22 budget before it can go to Khma's review queue (D-21).
// It never approves anything: only Khma approves, in the review queue. Usage:
//   npm run asset-check -- <file.glb | folder> [--kind character|prop|weapon]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { NodeIO, type Document } from "@gltf-transform/core";

export type AssetKind = "character" | "prop" | "weapon";

/** D-22, A-05, D-62, D-66: the limits each kind of asset must meet. */
export const BUDGET = {
  character: {
    maxTriangles: 5000,
    minTriangles: 3000,
    maxPrimitives: 6,
    needsSkin: true,
  },
  weapon: {
    maxTriangles: 1500,
    minTriangles: 0,
    maxPrimitives: 2,
    needsSkin: false,
  },
  prop: {
    maxTriangles: 2500,
    minTriangles: 0,
    maxPrimitives: 3,
    needsSkin: false,
  },
  /** Phone texture limit, in pixels per side. */
  maxTextureSide: 1024,
  /** A character stands between these heights, in metres (D-62: metric, Y up). */
  characterHeightM: [1.4, 2.2] as const,
} as const;

export interface AssetReport {
  readonly file: string;
  readonly kind: AssetKind;
  readonly triangles: number;
  /** Each mesh primitive is one draw call. */
  readonly primitives: number;
  readonly materials: number;
  readonly textures: { name: string; width: number; height: number }[];
  readonly skins: number;
  readonly heightM: number;
  readonly problems: string[];
  readonly logged: boolean;
}

/** Measure a glTF document and list every way it breaks the budget for its kind. */
export function checkDocument(
  doc: Document,
  file: string,
  kind: AssetKind,
  logText = "",
): AssetReport {
  const root = doc.getRoot();
  let triangles = 0;
  let primitives = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const mesh of root.listMeshes())
    for (const prim of mesh.listPrimitives()) {
      primitives++;
      const mode = prim.getMode();
      const indices = prim.getIndices();
      const pos = prim.getAttribute("POSITION");
      const count = indices ? indices.getCount() : (pos?.getCount() ?? 0);
      if (mode === 4) triangles += Math.floor(count / 3);
      else if (mode === 5 || mode === 6) triangles += Math.max(0, count - 2);
      if (pos) {
        const lo = pos.getMin([]);
        const hi = pos.getMax([]);
        minY = Math.min(minY, lo[1] ?? 0);
        maxY = Math.max(maxY, hi[1] ?? 0);
      }
    }
  // getSize reads the PNG or JPEG header without decoding the image.
  const textures = root.listTextures().map((t) => {
    const size = t.getSize();
    return {
      name: t.getName() || t.getURI() || "texture",
      width: size?.[0] ?? 0,
      height: size?.[1] ?? 0,
    };
  });
  const skins = root.listSkins().length;
  const heightM = Number.isFinite(maxY - minY) ? maxY - minY : 0;
  const b = BUDGET[kind];
  const problems: string[] = [];
  if (triangles > b.maxTriangles)
    problems.push(
      `${triangles} triangles is over the ${b.maxTriangles} limit (D-22)`,
    );
  if (triangles < b.minTriangles)
    problems.push(
      `${triangles} triangles is under ${b.minTriangles}; a character this light may look broken (D-22)`,
    );
  if (primitives > b.maxPrimitives)
    problems.push(
      `${primitives} draw calls is over ${b.maxPrimitives} for one ${kind}; merge materials into the atlas (D-22, A-05)`,
    );
  for (const t of textures)
    if (Math.max(t.width, t.height) > BUDGET.maxTextureSide)
      problems.push(
        `texture ${t.name} is ${t.width}x${t.height}; the phone limit is ${BUDGET.maxTextureSide} px (D-22)`,
      );
  if (b.needsSkin && skins !== 1)
    problems.push(
      `needs exactly 1 skin on the shared skeleton, found ${skins} (D-66)`,
    );
  if (kind === "character") {
    const [lo, hi] = BUDGET.characterHeightM;
    if (heightM < lo || heightM > hi)
      problems.push(
        `${heightM.toFixed(2)} m tall; a character stands ${lo} to ${hi} m, in metres with Y up (D-62)`,
      );
  }
  const logged = logText.includes(basename(file));
  if (!logged)
    problems.push(
      `no entry in assets/LOG.md for ${basename(file)} (D-28, D-66)`,
    );
  return {
    file,
    kind,
    triangles,
    primitives,
    materials: root.listMaterials().length,
    textures,
    skins,
    heightM,
    problems,
    logged,
  };
}

const kindFromArgs = (args: string[]): AssetKind | null => {
  const i = args.indexOf("--kind");
  const v = i >= 0 ? args[i + 1] : null;
  return v === "character" || v === "prop" || v === "weapon" ? v : null;
};

/** Guess the kind from the folder: assets/characters, assets/weapons, anything else is a prop. */
const kindFromPath = (p: string): AssetKind =>
  /character|bod(y|ies)|outfit|armor|hair/i.test(p)
    ? "character"
    : /weapon/i.test(p)
      ? "weapon"
      : "prop";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const target = args.find(
    (a) => !a.startsWith("--") && a !== kindFromArgs(args),
  );
  if (!target) {
    console.log(
      "Usage: npm run asset-check -- <file.glb | folder> [--kind character|prop|weapon]",
    );
    process.exit(2);
  }
  const files = statSync(target).isDirectory()
    ? readdirSync(target, { recursive: true })
        .map((f) => join(target, String(f)))
        .filter((f) => extname(f).toLowerCase() === ".glb")
    : [target];
  let log = "";
  try {
    log = readFileSync("assets/LOG.md", "utf8");
  } catch {
    // No log yet: every asset fails the log check.
  }
  const io = new NodeIO();
  let failed = 0;
  for (const f of files) {
    const kind = kindFromArgs(args) ?? kindFromPath(f);
    const r = checkDocument(await io.read(f), f, kind, log);
    const ok = r.problems.length === 0;
    if (!ok) failed++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${f}  (${kind})`);
    console.log(
      `      ${r.triangles} triangles · ${r.primitives} draw calls · ${r.materials} materials · ${r.skins} skins · ${r.heightM.toFixed(2)} m`,
    );
    for (const p of r.problems) console.log(`      - ${p}`);
  }
  console.log(
    `${files.length - failed} of ${files.length} pass. Passing assets go to assets/review/ for Khma; none is approved by this check.`,
  );
  process.exit(failed > 0 ? 1 : 0);
}

if (process.argv[1]?.endsWith("asset-check.ts")) void main();

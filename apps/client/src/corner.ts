// Caedes Row client: the Customization Corner (D-11, D-26, D-64). Created by Kymarli Fisher.
// The character turns on a lit plinth while the player tries each look; looks can change any time (D-26).
// Diamonds are earned only in ranked, which opens in Phase 6 (D-87, D-92), so paid items can be tried on
// here and saved for practice, and the price shows what they will cost.
import * as THREE from "three";
import {
  CLASSES,
  COSMETIC_KINDS,
  cosmeticById,
  cosmeticPrice,
  cosmeticsFor,
  starterLook,
  type ClassId,
  type CosmeticKind,
  type Lineage,
  type Look,
} from "../../../packages/rules/src/index";
import { LOOK } from "./look";

const KIND_LABEL: Record<CosmeticKind, string> = {
  eyeColor: "Eyes",
  hairColor: "Hair color",
  tattoo: "Tattoos",
  hairStyle: "Hair style",
  accessory: "Accessories",
  outfit: "Outfits",
  armorSet: "Armor",
};

/** Saved looks, one per class (each class is one character in practice). */
export function loadLook(classId: ClassId): Look {
  const lineage = CLASSES[classId].lineage;
  try {
    const raw = window.localStorage.getItem(`caedes.look.${classId}`);
    if (raw)
      return { ...starterLook(lineage), ...(JSON.parse(raw) as Partial<Look>) };
  } catch {
    // Storage blocked: the starter look.
  }
  return starterLook(lineage);
}

function saveLook(classId: ClassId, look: Look): void {
  try {
    window.localStorage.setItem(`caedes.look.${classId}`, JSON.stringify(look));
  } catch {
    // Storage blocked: the look lasts for this visit.
  }
}

/** The colors a look gives the placeholder runner: body, hair, the neon band and the visor. */
export function lookColors(lineage: Lineage, look: Look) {
  const accent = LOOK.style.lineages[lineage].accent;
  const tattoo = cosmeticById("tattoo", look.tattoo);
  return {
    body:
      cosmeticById("outfit", look.outfit)?.color ??
      LOOK.style.lineages[lineage].base,
    hair: cosmeticById("hairColor", look.hairColor)?.color ?? 0x15151a,
    neon: tattoo && tattoo.id !== "none" ? tattoo.color : accent,
    eyes: cosmeticById("eyeColor", look.eyeColor)?.color ?? accent,
    armor: look.armorSet
      ? (cosmeticById("armorSet", look.armorSet)?.color ?? null)
      : null,
  };
}

/** A placeholder figure dressed in a look: body, hair by style, neon band, visor, accessory, armor. */
function figure(lineage: Lineage, look: Look): THREE.Group {
  const col = lookColors(lineage, look);
  const g = new THREE.Group();
  const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
  const glow = (color: number) => new THREE.MeshBasicMaterial({ color });
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 1.1, 4, 12),
    mat(col.body),
  );
  body.position.y = 0.85;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 14, 12),
    mat(0x8a6a55),
  );
  head.position.y = 1.65;
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.29, 0.035, 6, 24),
    glow(col.neon),
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.15;
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.05, 0.08),
    glow(col.eyes),
  );
  visor.position.set(0, 1.68, 0.17);
  g.add(body, head, band, visor);
  // Hair by style (low poly shapes).
  const hair = mat(col.hair);
  if (look.hairStyle === "buzz" || look.hairStyle === "undercut") {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2),
      hair,
    );
    cap.position.y = 1.67;
    g.add(cap);
    if (look.hairStyle === "undercut") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.34), hair);
      top.position.set(0, 1.86, 0.02);
      g.add(top);
    }
  } else if (look.hairStyle === "mohawk") {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.36), hair);
    fin.position.set(0, 1.88, 0);
    g.add(fin);
  } else if (look.hairStyle === "braids") {
    for (const x of [-0.12, 0.12]) {
      const braid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.03, 0.5, 6),
        hair,
      );
      braid.position.set(x, 1.45, -0.12);
      g.add(braid);
    }
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2),
      hair,
    );
    cap.position.y = 1.67;
    g.add(cap);
  }
  const acc = cosmeticById("accessory", look.accessory);
  if (acc && acc.id === "respirator") {
    const mask = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.12),
      glow(acc.color),
    );
    mask.position.set(0, 1.56, 0.18);
    g.add(mask);
  } else if (acc && acc.id === "visor") {
    const v = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.09, 0.06),
      glow(acc.color),
    );
    v.position.set(0, 1.7, 0.19);
    g.add(v);
  } else if (acc && acc.id === "earrings") {
    for (const x of [-0.2, 0.2]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.03, 0.01, 6, 12),
        glow(acc.color),
      );
      ring.position.set(x, 1.6, 0);
      g.add(ring);
    }
  }
  if (col.armor !== null) {
    for (const x of [-0.3, 0.3]) {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.12, 0.3),
        mat(col.armor),
      );
      pad.position.set(x, 1.38, 0);
      g.add(pad);
    }
  }
  return g;
}

/** Open the Corner over `root` for one class. `onDone` returns to the menu. */
export function openCorner(
  root: HTMLElement,
  classId: ClassId,
  onDone: () => void,
): void {
  const lineage = CLASSES[classId].lineage;
  let look = loadLook(classId);
  let kind: CosmeticKind = "outfit";
  root.innerHTML = `
    <div class="corner">
      <div class="corner-head">
        <button class="link" id="corner-back">Back</button>
        <h2>Customization Corner</h2>
        <span class="corner-who">${CLASSES[classId].name}</span>
      </div>
      <canvas class="corner-view"></canvas>
      <div class="corner-tabs"></div>
      <div class="corner-items"></div>
      <p class="corner-note">Practice preview: diamonds are earned in ranked once it opens, and paid looks are bought there. Anything you pick here is saved for practice.</p>
    </div>`;
  const canvas = root.querySelector(".corner-view") as HTMLCanvasElement;
  const tabs = root.querySelector(".corner-tabs") as HTMLElement;
  const items = root.querySelector(".corner-items") as HTMLElement;

  // A turntable under one neon light (Style Guide).
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101014);
  scene.add(new THREE.HemisphereLight(0xb8b4ac, 0x202024, 1.4));
  const key = new THREE.PointLight(LOOK.style.lineages[lineage].accent, 6, 8);
  key.position.set(1.2, 2.4, 1.6);
  scene.add(key);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.75, 0.12, 24),
    new THREE.MeshLambertMaterial({ color: 0x1c1c22 }),
  );
  plinth.position.y = -0.06;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.015, 6, 48),
    new THREE.MeshBasicMaterial({ color: LOOK.style.lineages[lineage].accent }),
  );
  rim.rotation.x = Math.PI / 2;
  scene.add(plinth, rim);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 1.25, 4.2);
  camera.lookAt(0, 1, 0);
  let fig = figure(lineage, look);
  scene.add(fig);

  const resize = () => {
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  let running = true;
  let angle = 0;
  const spin = () => {
    if (!running) return;
    angle += LOOK.reduceMotion ? 0.003 : 0.01;
    fig.rotation.y = angle;
    renderer.render(scene, camera);
    requestAnimationFrame(spin);
  };

  const redraw = () => {
    scene.remove(fig);
    fig = figure(lineage, look);
    fig.rotation.y = angle;
    scene.add(fig);
  };

  const renderTabs = () => {
    tabs.innerHTML = "";
    for (const k of COSMETIC_KINDS) {
      if (cosmeticsFor(lineage, k).length === 0) continue;
      const b = document.createElement("button");
      b.textContent = KIND_LABEL[k];
      b.className = k === kind ? "on" : "";
      b.onclick = () => {
        kind = k;
        renderTabs();
        renderItems();
      };
      tabs.appendChild(b);
    }
  };

  const renderItems = () => {
    items.innerHTML = "";
    const list = cosmeticsFor(lineage, kind);
    const options = kind === "armorSet" ? [null, ...list] : list;
    for (const def of options) {
      const b = document.createElement("button");
      b.className = "corner-item";
      const id = def?.id ?? null;
      const worn =
        kind === "armorSet"
          ? look.armorSet === id
          : look[kind as "outfit"] === id;
      if (worn) b.classList.add("on");
      const price = def ? cosmeticPrice(def) : 0;
      const swatch =
        def && def.color
          ? `<i style="background:#${def.color.toString(16).padStart(6, "0")}"></i>`
          : "<i></i>";
      b.innerHTML = `${swatch}<span>${def?.name ?? "No armor"}</span><em>${price === 0 ? "Free" : `${price} ◆`}</em>`;
      b.onclick = () => {
        look =
          kind === "armorSet"
            ? { ...look, armorSet: id }
            : { ...look, [kind]: id as string };
        saveLook(classId, look);
        redraw();
        renderItems();
      };
      items.appendChild(b);
    }
  };

  (root.querySelector("#corner-back") as HTMLButtonElement).onclick = () => {
    running = false;
    renderer.dispose();
    onDone();
  };
  renderTabs();
  renderItems();
  requestAnimationFrame(() => {
    resize();
    spin();
  });
}

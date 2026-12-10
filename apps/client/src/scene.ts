// Caedes Row client: the greybox scene. Created by Kymarli Fisher.
// Placeholder shapes only (Phase 3), built light: a handful of meshes, one directional light, no
// real-time shadows (D-19, D-22). Rules positions are metres along the path; the path runs along +z.
import * as THREE from "three";
import type { Panel } from "../../../packages/rules/src/index";
import type { Game } from "./game";
import { lookColors } from "./corner";
import { LOOK } from "./look";

const PANEL_X: Record<Panel, number> = { left: -1, center: 0, right: 1 };
const RUNNER_X = 0.45;
const TIER_COLOR = { simple: 0x6b7a5c, medium: 0x8a7a4c, complex: 0x8a4c4c };

export class Scene {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
  private readonly hunter: THREE.Group;
  private readonly hunted: THREE.Group;
  /** D-51: the hunter's shadow stain (a ground decal) and the hunted's head angle. */
  private readonly stain: THREE.Mesh;
  private readonly headArrow: THREE.Mesh;
  private readonly pathMat: THREE.MeshLambertMaterial;
  private readonly lineMat: THREE.MeshBasicMaterial;
  private styleKey = "";
  /** D-91: the baptism ring and the life blessing (the hunter's weapon), placeholders in code. */
  private readonly baptismRing: THREE.Mesh;
  private readonly blessing: THREE.Mesh;
  private readonly obstacles = new THREE.Group();
  private obstacleKey = "";
  private camT = 0.5;
  private readonly camPos = new THREE.Vector3(0, 8, -10);
  private readonly camLook = new THREE.Vector3();
  private readonly camUp = new THREE.Vector3(0, 1, 0);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene.background = new THREE.Color(0x101014);
    this.scene.fog = new THREE.Fog(0x101014, 25, 120);

    this.scene.add(new THREE.HemisphereLight(0xb8b4ac, 0x202024, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(-6, 12, -4);
    this.scene.add(sun);

    // A long straight path (D-09) with edge lines and distance marks every 10 m.
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 1200),
      new THREE.MeshLambertMaterial({ color: 0x2a2a30 }),
    );
    path.rotation.x = -Math.PI / 2;
    path.position.z = 580;
    this.scene.add(path);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x55555e });
    this.pathMat = path.material as THREE.MeshLambertMaterial;
    this.lineMat = lineMat;
    for (const x of [-3, 3]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 1200), lineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.01, 580);
      this.scene.add(line);
    }
    const marks = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(6, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x3a3a42 }),
      120,
    );
    const m = new THREE.Matrix4();
    for (let i = 0; i < 120; i++) {
      m.makeRotationX(-Math.PI / 2).setPosition(0, 0.005, i * 10);
      marks.setMatrixAt(i, m);
    }
    this.scene.add(marks);
    this.scene.add(this.obstacles);

    this.hunter = this.runner(0x7a1f24);
    this.hunted = this.runner(0xd8d2c4);
    this.scene.add(this.hunter, this.hunted);

    this.stain = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 24),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    this.stain.rotation.x = -Math.PI / 2;
    // Dead by Daylight's red stain: a red edge around the hunter's shadow (Style Guide).
    const edge = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.36, 28),
      new THREE.MeshBasicMaterial({
        color: LOOK.style.stainEdge,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    edge.position.z = 0.001;
    this.stain.add(edge);
    this.scene.add(this.stain);

    this.headArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.45, 12),
      new THREE.MeshBasicMaterial({ color: 0xf2d27a, transparent: true }),
    );
    this.scene.add(this.headArrow);

    const gold = (opacity: number) =>
      new THREE.MeshBasicMaterial({
        color: 0xf2d27a,
        transparent: true,
        opacity,
        depthWrite: false,
      });
    this.baptismRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.05, 8, 40),
      gold(0),
    );
    this.baptismRing.rotation.x = Math.PI / 2;
    this.blessing = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.7, 0.12),
      gold(0),
    );
    this.scene.add(this.baptismRing, this.blessing);
  }

  /**
   * D-91: the hunter's baptism. A ring of light comes down over the hunter, then the life blessing (the
   * class weapon) shines in their hand. Placeholders until Khma approves the real effect (D-21).
   */
  private baptism(game: Game): void {
    const step = game.phase === "opening" ? game.opening[0] : undefined;
    const ring = this.baptismRing.material as THREE.MeshBasicMaterial;
    const bless = this.blessing.material as THREE.MeshBasicMaterial;
    if (step?.kind !== "baptism") {
      ring.opacity = 0;
      bless.opacity = 0;
      return;
    }
    const p = game.openingProgress;
    const h = this.hunter.position;
    const descend = Math.min(1, p / 0.6);
    this.baptismRing.position.set(
      h.x,
      3.4 - 3.1 * (1 - (1 - descend) ** 2),
      h.z,
    );
    this.baptismRing.scale.setScalar(1 + 0.4 * Math.max(0, (p - 0.6) / 0.4));
    ring.opacity = p < 0.85 ? 0.9 : 0.9 * (1 - (p - 0.85) / 0.15);
    const shine = Math.max(0, (p - 0.5) / 0.5);
    this.blessing.position.set(h.x + 0.38, 0.95, h.z + 0.15);
    this.blessing.rotation.z = -0.5;
    bless.opacity = shine * (0.6 + 0.4 * Math.sin(game.visualTime * 12) ** 2);
  }

  private runner(color: number): THREE.Group {
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color });
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 1.1, 4, 10),
      skin,
    );
    body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skin);
    head.position.y = 1.65;
    // Style Guide: the lineage's neon as a chest band and a visor line (emissive, no lighting cost).
    const neon = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.29, 0.035, 6, 20),
      neon,
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.15;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.08), neon);
    visor.position.set(0, 1.68, 0.17);
    g.add(body, head, band, visor);
    g.userData = { skin, neon };
    return g;
  }

  /** Paint the runners and the map from the Style Guide, once per ritual. */
  private applyStyle(game: Game): void {
    const key = `${game.hunter.lineage}:${game.hunted.lineage}:${game.map.id}`;
    if (key === this.styleKey) return;
    this.styleKey = key;
    const S = LOOK.style;
    for (const [group, lineage] of [
      [this.hunter, game.hunter.lineage],
      [this.hunted, game.hunted.lineage],
    ] as const) {
      const c = S.lineages[lineage];
      (group.userData.skin as THREE.MeshLambertMaterial).color.setHex(c.base);
      (group.userData.neon as THREE.MeshBasicMaterial).color.setHex(c.accent);
    }
    // D-26, D-64: the player's own look from the Customization Corner.
    if (game.myLook) {
      const mine = game.myRole === "hunter" ? this.hunter : this.hunted;
      const col = lookColors(game.me.lineage, game.myLook);
      (mine.userData.skin as THREE.MeshLambertMaterial).color.setHex(col.body);
      (mine.userData.neon as THREE.MeshBasicMaterial).color.setHex(col.neon);
    }
    const m = S.maps[game.map.id];
    (this.scene.background as THREE.Color).setHex(m.sky);
    (this.scene.fog as THREE.Fog).color.setHex(m.sky);
    this.pathMat.color.setHex(m.path);
    this.lineMat.color.setHex(m.line);
  }

  resize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private syncObstacles(game: Game): void {
    const list = game.round.obstacles;
    const key = `${game.ritual.round}:${list.length}`;
    if (key === this.obstacleKey) return;
    this.obstacleKey = key;
    this.obstacles.clear();
    const geo = new THREE.BoxGeometry(5.6, 0.5, 0.6);
    for (const o of list) {
      const box = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({ color: TIER_COLOR[o.tier] }),
      );
      box.position.set(0, 0.25, o.x);
      this.obstacles.add(box);
    }
  }

  render(game: Game, frameS: number): void {
    this.syncObstacles(game);
    this.applyStyle(game);
    this.baptism(game);
    const r = game.round;
    const vt = game.visualTime;
    const bob = (phase: number) => Math.abs(Math.sin(vt * 9 + phase)) * 0.08;
    // Runners keep a little to either side of the centre line so neither hides the other.
    this.hunter.position.set(
      -RUNNER_X,
      r.hunterTrace !== null ? 0 : bob(0),
      r.hunterX,
    );
    this.hunted.position.set(
      RUNNER_X,
      r.huntedTrace !== null ? 0 : bob(1.3),
      r.huntedX,
    );

    // Tells (D-51): visible all the time, brighter as the hunter closes, strongest in the window.
    const gap = game.gapM;
    const closeness = THREE.MathUtils.clamp(
      1 - (gap - game.rangeM) / 12,
      0.15,
      1,
    );
    const pickBoost = game.phase === "pick" ? 1 : 0.75;
    const hunterLean =
      game.myRole === "hunter" ? game.wheel : (game.pick?.theirLean ?? null);
    const huntedLean =
      game.myRole === "hunted" ? game.wheel : (game.pick?.theirLean ?? null);
    const stainLean = hunterLean ?? "center";
    this.stain.position.set(
      -RUNNER_X + PANEL_X[stainLean] * 0.6,
      0.02,
      r.hunterX + 0.7,
    );
    (this.stain.material as THREE.MeshBasicMaterial).opacity =
      0.25 + 0.55 * closeness * pickBoost;
    const lean = huntedLean ?? "center";
    let shown: Panel = lean;
    if (
      game.pick &&
      game.myRole === "hunter" &&
      game.pick.flicker > 0 &&
      Math.sin(vt * 23) > 1 - game.pick.flicker * 2
    )
      shown = lean === "left" ? "right" : "left";
    this.headArrow.position.set(RUNNER_X, 1.95, r.huntedX - 0.05);
    this.headArrow.rotation.set(Math.PI / 2, 0, -PANEL_X[shown] * 0.9);
    (this.headArrow.material as THREE.MeshBasicMaterial).opacity =
      0.3 + 0.7 * closeness * pickBoost;

    // D-106: one camera per player on its role's anchor track, always centred on the path, never cutting.
    // Close anchor: right behind the hunter looking ahead, or right in front of the hunted looking back.
    // Ceiling anchor: above the heads looking down the straight path, oriented the same way.
    // The gap drives the glide; the strike pulls it to the close anchor; obstacles never move it.
    const c = LOOK.camera;
    const ahead = game.myRole === "hunter" ? 1 : -1;
    const me = game.myRole === "hunter" ? r.hunterX : r.huntedX;
    const span = Math.min(gap, c.maxFramedGapM);
    let target = THREE.MathUtils.clamp(
      (gap - game.rangeM - 1) / c.wideAtGapBeyondRangeM,
      0,
      1,
    );
    if (game.phase === "pick" || game.phase === "result") target = 0;
    if (LOOK.reduceMotion) target = 0.25 + target * 0.5;
    const smoothing = LOOK.reduceMotion ? c.smoothing * 0.5 : c.smoothing;
    this.camT += (target - this.camT) * (1 - Math.exp(-smoothing * frameS));
    const t = this.camT;

    const closePos = new THREE.Vector3(
      0,
      c.closeHeight,
      me - ahead * c.closeBack,
    );
    const closeLook = new THREE.Vector3(
      0,
      c.closeLookHeight,
      me + ahead * (span * c.closeLookShare + c.closeLookAhead),
    );
    // Ceiling: centred between the runners, high enough to hold both and the path around them, pitched
    // steeply down from the player's side so both full bodies read and the facing never flips.
    const mid = (r.hunterX + r.huntedX) / 2;
    const ceilingHeight = Math.max(
      c.ceilingMinHeight,
      gap * c.ceilingPerGapM + c.ceilingBaseM,
    );
    const ceilingPos = new THREE.Vector3(
      0,
      ceilingHeight,
      mid - ahead * ceilingHeight * c.ceilingSetBack,
    );
    const ceilingLook = new THREE.Vector3(0, 0.6, mid + ahead * c.ceilingLead);
    const wantPos = closePos.lerp(ceilingPos, t);
    const wantLook = closeLook.lerp(ceilingLook, t);
    const up = new THREE.Vector3(0, 1, 0);
    const follow = 1 - Math.exp(-smoothing * 2 * frameS);
    this.camPos.lerp(wantPos, follow);
    this.camLook.lerp(wantLook, follow);
    this.camUp.lerp(up, follow).normalize();
    this.camera.position.copy(this.camPos);
    this.camera.up.copy(this.camUp);
    this.camera.lookAt(this.camLook);
    this.renderer.render(this.scene, this.camera);
  }

  /** The gap value the overlays share with the camera (D-53): 1 close, 0 far. */
  pressure(game: Game): number {
    return (
      1 -
      THREE.MathUtils.clamp(
        (game.gapM - game.rangeM) / LOOK.camera.wideAtGapBeyondRangeM,
        0,
        1,
      )
    );
  }
}

// Caedes Row client: the heads-up display, overlays and controls. Created by Kymarli Fisher.
// D-52: the only controls are the Angle Wheel and one skill button, plus the pick and line traces when
// they pop up. Phone: large touch targets at the bottom. Desktop: arrow keys (or A, W, D) and Space.
import { CLASSES, SKILLS, type Panel } from "../../../packages/rules/src/index";
import type { Game } from "./game";
import { LOOK } from "./look";

const PANELS: Panel[] = ["left", "center", "right"];
const LABEL: Record<Panel, string> = {
  left: "Left",
  center: "Center",
  right: "Right",
};
const ARROW: Record<Panel, string> = { left: "◀", center: "▲", right: "▶" };

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  parent: HTMLElement,
  text = "",
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  parent.appendChild(e);
  return e;
};

const skillName = (id: string | null) =>
  id === null ? "No skill" : (SKILLS.find((s) => s.id === id)?.name ?? id);

export class Hud {
  private readonly root: HTMLElement;
  private readonly top: HTMLElement;
  private readonly role: HTMLElement;
  private readonly panic: HTMLElement;
  private readonly bloodrush: HTMLElement;
  private readonly wheelButtons: HTMLButtonElement[] = [];
  private readonly skill: HTMLButtonElement;
  private readonly pick: HTMLElement;
  private readonly pickButtons: HTMLButtonElement[] = [];
  private readonly pickTells: HTMLElement[] = [];
  private readonly pickBar: HTMLElement;
  private readonly trace: HTMLCanvasElement;
  private readonly flash: HTMLElement;
  private readonly flashText: HTMLElement;
  private readonly flashSub: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly wheelFx: HTMLElement;
  /** D-63: tutorial hints, each shown the first time its moment comes. */
  private readonly hint: HTMLElement;
  private readonly hintsShown = new Set<string>();
  private readonly hintsDone = new Set<string>();
  private readonly wheelDisc: SVGGElement;
  private readonly wheelResult: HTMLElement;
  private drawing = false;

  constructor(
    root: HTMLElement,
    private readonly game: Game,
    onExit: () => void,
  ) {
    this.root = root;
    root.innerHTML = "";
    this.panic = el("div", "overlay panic", root);
    this.bloodrush = el("div", "overlay bloodrush", root);
    this.top = el("div", "hud-top", root);
    this.role = el("div", "hud-role", root);
    this.banner = el("div", "banner", root);
    // D-32, D-91: the probability wheel. Heads hunts, tails is hunted; it lands on the toss already made.
    this.wheelFx = el("div", "wheel-fx hidden", root);
    this.wheelFx.innerHTML = `
      <svg viewBox="-110 -125 220 240" width="220" height="240" aria-hidden="true">
        <g class="wheel-disc">
          <path d="M0,-100 A100,100 0 0,0 0,100 Z" fill="#7a1f24"/>
          <path d="M0,-100 A100,100 0 0,1 0,100 Z" fill="#d8d2c4"/>
          <circle r="100" fill="none" stroke="#c9a227" stroke-width="4"/>
          <text x="-52" y="-6" text-anchor="middle" fill="#f4ead8" font-size="15" font-weight="700">HEADS</text>
          <text x="-52" y="14" text-anchor="middle" fill="#f4ead8" font-size="12">Shikari</text>
          <text x="52" y="-6" text-anchor="middle" fill="#2a1a12" font-size="15" font-weight="700">TAILS</text>
          <text x="52" y="14" text-anchor="middle" fill="#2a1a12" font-size="12">Shikar</text>
          <circle r="10" fill="#c9a227"/>
        </g>
        <path d="M-11,-122 L11,-122 L0,-100 Z" fill="#c9a227"/>
      </svg>`;
    this.wheelDisc = this.wheelFx.querySelector(".wheel-disc") as SVGGElement;
    this.wheelResult = el("div", "wheel-result", this.wheelFx);
    this.hint = el("div", "hint hidden", root);
    this.flash = el("div", "flash", root);
    this.flashText = el("div", "flash-text", this.flash);
    this.flashSub = el("div", "flash-sub", this.flash);

    const bottom = el("div", "hud-bottom", root);
    const wheel = el("div", "wheel", bottom);
    el("div", "wheel-label", wheel, "Angle Wheel");
    const row = el("div", "wheel-row", wheel);
    for (const p of PANELS) {
      const b = el("button", "wheel-btn", row, ARROW[p]);
      b.setAttribute("aria-label", `Lean ${LABEL[p]}`);
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        game.setWheel(p);
      });
      this.wheelButtons.push(b);
    }
    this.skill = el("button", "skill-btn", bottom);
    this.skill.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      game.pressSkill();
    });

    this.pick = el("div", "pick hidden", root);
    el("div", "pick-title", this.pick, "Pick");
    this.pickBar = el("div", "pick-bar", el("div", "pick-track", this.pick));
    const panels = el("div", "pick-panels", this.pick);
    for (const p of PANELS) {
      const wrap = el("div", "pick-col", panels);
      this.pickTells.push(el("div", "pick-tell", wrap, "●"));
      const b = el("button", "pick-btn", wrap, LABEL[p]);
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        game.choosePanel(p);
      });
      this.pickButtons.push(b);
    }

    this.trace = el("canvas", "trace hidden", root);
    const point = (e: PointerEvent) => {
      const r = this.trace.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width,
        y: (e.clientY - r.top) / r.height,
      };
    };
    this.trace.addEventListener("pointerdown", (e) => {
      this.drawing = true;
      this.trace.setPointerCapture(e.pointerId);
      game.drawTo(point(e));
    });
    this.trace.addEventListener("pointermove", (e) => {
      if (this.drawing) game.drawTo(point(e));
    });
    const stop = () => {
      this.drawing = false;
      game.liftPen();
    };
    this.trace.addEventListener("pointerup", stop);
    this.trace.addEventListener("pointercancel", stop);

    const exit = el("button", "exit-btn", root, "✕");
    exit.setAttribute("aria-label", "Leave the ritual");
    exit.addEventListener("click", onExit);
  }

  /** Desktop keys: arrows or A, W, D for the wheel and the pick; Space for the skill. */
  /** D-63: the tutorial teaches the Angle Wheel, the pick and line tracing as each first comes up. */
  private renderHint(g: Game): void {
    let text = "";
    if (g.tutorial) {
      // Each hint shows while its moment lasts, the first time only.
      const once = (id: string, active: boolean, words: string) => {
        if (active && !this.hintsDone.has(id)) {
          text = words;
          this.hintsShown.add(id);
        } else if (!active && this.hintsShown.has(id)) this.hintsDone.add(id);
      };
      once(
        "wheel",
        g.phase === "chase" && g.trace === null && g.round.t < 8,
        "Tap the Angle Wheel to lean. Your lean is your tell: the other player sees it.",
      );
      once(
        "trace",
        g.trace !== null && !g.trace.done,
        "Obstacle! Draw one line through the points, in order, before the time runs out.",
      );
      once(
        "pick",
        g.phase === "pick",
        g.myRole === "hunter"
          ? "Pick the panel you think they will pick. Their lean is a hint, and it can be a bluff."
          : "Pick a different panel from the hunter. Their lean is a hint, and it can be a bluff.",
      );
    }
    this.hint.textContent = text;
    this.hint.classList.toggle("hidden", text === "");
  }

  key(code: string): void {
    const map: Record<string, Panel> = {
      ArrowLeft: "left",
      KeyA: "left",
      ArrowUp: "center",
      KeyW: "center",
      ArrowRight: "right",
      KeyD: "right",
    };
    const p = map[code];
    if (p) {
      if (this.game.phase === "pick") this.game.choosePanel(p);
      else this.game.setWheel(p);
    }
    if (code === "Space") this.game.pressSkill();
  }

  render(pressure: number): void {
    const g = this.game;
    const r = g.round;
    const left = Math.max(0, r.setup.lengthS - r.t);
    const hearts =
      "♥".repeat(r.hunted.hearts) +
      "♡".repeat(Math.max(0, 2 - r.hunted.hearts));
    this.top.textContent =
      `Round ${g.ritual.round} · ${left.toFixed(1)} s · ` +
      `You ${g.ritual.wins[g.myRole]} - ${g.ritual.wins[g.theirRole]} AI · ${hearts}`;
    this.role.textContent =
      g.myRole === "hunter"
        ? `Shikari · ${CLASSES[g.me.classId].name} vs ${g.level} AI · ${g.map.name}`
        : `Shikar · ${CLASSES[g.me.classId].name} vs ${g.level} AI · ${g.map.name}`;

    // D-53: each role gets its own overlay, both driven by the camera's gap value.
    // Panic beats like a heart that quickens as the hunter closes; Bloodrush builds steadily.
    const now = performance.now() / 1000;
    const bpm = 70 + 90 * pressure;
    const beat = Math.pow(Math.max(0, Math.sin(now * Math.PI * (bpm / 60))), 6);
    const o = pressure * LOOK.overlays.maxOpacity;
    this.panic.style.opacity =
      g.myRole === "hunted" ? String(Math.min(1, o * (0.7 + 0.5 * beat))) : "0";
    this.bloodrush.style.opacity = g.myRole === "hunter" ? String(o) : "0";

    PANELS.forEach((p, i) => {
      this.wheelButtons[i]?.classList.toggle("on", g.wheel === p);
    });
    this.skill.textContent = skillName(g.mySkill);
    this.skill.disabled = !g.skillReady;
    // D-109: the skill button arrives after the tutorial.
    this.skill.classList.toggle("hidden", g.tutorial);

    this.renderHint(g);

    // Opening effects (D-91): the wheel spins and lands on the toss; the baptism plays in the scene.
    const step = g.phase === "opening" ? g.opening[0] : undefined;
    this.wheelFx.classList.toggle("hidden", step?.kind !== "wheel");
    if (step?.kind === "wheel") {
      const p = Math.min(1, g.openingProgress / 0.75);
      const eased = 1 - (1 - p) ** 3;
      const land =
        (LOOK.reduceMotion ? 1 : 4) * 360 + (g.myRole === "hunter" ? 90 : -90);
      this.wheelDisc.setAttribute("transform", `rotate(${eased * land})`);
      this.wheelResult.textContent =
        p >= 1
          ? g.myRole === "hunter"
            ? "Heads: you hunt (Shikari)"
            : "Tails: you are hunted (Shikar)"
          : "";
    }
    this.banner.textContent =
      step?.kind === "wheel"
        ? ""
        : step?.kind === "baptism"
          ? `Baptism: the life blessing gives the hunter the ${step.weapon} weapon`
          : g.phase === "over" && !g.tutorial
            ? g.iWon
              ? "Ritual won"
              : "Ritual lost"
            : "";
    this.banner.classList.toggle("hidden", this.banner.textContent === "");

    this.flashText.textContent = g.flash?.text ?? "";
    this.flashSub.textContent = g.flash?.sub ?? "";
    this.flash.classList.toggle("hidden", g.flash === null);

    const pk = g.pick;
    this.pick.classList.toggle("hidden", !(g.phase === "pick" && pk));
    if (pk) {
      const frac = Math.min(1, pk.elapsedS / g.cfg.pick.windowS);
      this.pickBar.style.width = `${(1 - frac) * 100}%`;
      PANELS.forEach((p, i) => {
        const b = this.pickButtons[i];
        b?.classList.toggle("chosen", pk.myPick === p);
        b?.classList.toggle("safe", pk.safe === p);
        b?.classList.toggle("mylean", pk.myLean === p);
        const tell = this.pickTells[i];
        if (tell)
          tell.style.opacity =
            pk.theirLean === p ? String(0.15 + 0.85 * pk.brightness) : "0";
      });
    }

    const tr = g.phase === "chase" ? g.trace : null;
    this.trace.classList.toggle("hidden", tr === null || tr.done);
    if (tr && !tr.done) this.drawTrace();
  }

  private drawTrace(): void {
    const t = this.game.trace;
    if (!t) return;
    const c = this.trace;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(10,10,14,0.55)";
    ctx.fillRect(0, 0, w, h);
    // Time left for this trace.
    const frac = Math.max(0, 1 - t.elapsedS / t.limitS);
    ctx.fillStyle = "#c9a227";
    ctx.fillRect(0, 0, w * frac, 6);
    // The route: straight segments meeting at sharp vertices, traced start to finish (Khma: linear,
    // with vertices; not curves, and not numbered dots to connect). The trace passes when the line
    // goes through every vertex in order (traceSucceeded).
    const pts = t.points.map((p) => ({ x: p.x * w, y: p.y * h }));
    const route = new Path2D();
    pts.forEach((p, i) =>
      i === 0 ? route.moveTo(p.x, p.y) : route.lineTo(p.x, p.y),
    );
    const band = Math.max(18, Math.min(w, h) * 0.09);
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
    ctx.miterLimit = 10;
    ctx.strokeStyle = "rgba(232,230,227,0.12)";
    ctx.lineWidth = band;
    ctx.stroke(route);
    ctx.strokeStyle = "rgba(232,230,227,0.55)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.stroke(route);
    ctx.setLineDash([]);
    // Each inner vertex is a small corner mark, so the turns read clearly.
    ctx.fillStyle = "rgba(232,230,227,0.8)";
    pts.slice(1, -1).forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    // Start and finish marks.
    const first = pts[0];
    const last = pts.at(-1);
    if (first) {
      ctx.fillStyle = "#e8e6e3";
      ctx.beginPath();
      ctx.arc(first.x, first.y, band * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    if (last) {
      ctx.strokeStyle = "#e8e6e3";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(last.x, last.y, band * 0.32, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The player's line.
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 6;
    ctx.beginPath();
    t.drawn.forEach((p, i) =>
      i === 0 ? ctx.moveTo(p.x * w, p.y * h) : ctx.lineTo(p.x * w, p.y * h),
    );
    ctx.stroke();
  }

  destroy(): void {
    this.root.innerHTML = "";
  }
}

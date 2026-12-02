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
  private readonly banner: HTMLElement;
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
    this.flash = el("div", "flash", root);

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
        ? `Shikari · ${CLASSES[g.me.classId].name} vs ${g.level} AI`
        : `Shikar · ${CLASSES[g.me.classId].name} vs ${g.level} AI`;

    // D-53: each role gets its own overlay, both driven by the camera's gap value.
    const o = pressure * LOOK.overlays.maxOpacity;
    this.panic.style.opacity = g.myRole === "hunted" ? String(o) : "0";
    this.bloodrush.style.opacity = g.myRole === "hunter" ? String(o) : "0";

    PANELS.forEach((p, i) => {
      this.wheelButtons[i]?.classList.toggle("on", g.wheel === p);
    });
    this.skill.textContent = skillName(g.mySkill);
    this.skill.disabled = !g.skillReady;

    // Opening placeholders (D-91).
    const step = g.phase === "opening" ? g.opening[0] : undefined;
    this.banner.textContent =
      step?.kind === "wheel"
        ? "The probability wheel turns…"
        : step?.kind === "baptism"
          ? `Baptism: the hunter receives the ${step.weapon} weapon`
          : g.phase === "over"
            ? g.iWon
              ? "Ritual won"
              : "Ritual lost"
            : "";
    this.banner.classList.toggle("hidden", this.banner.textContent === "");

    this.flash.textContent = g.flash?.text ?? "";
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
    // The route: numbered points to pass in order.
    const r = Math.max(14, Math.min(w, h) * 0.045);
    t.points.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? "#e8e6e3" : "rgba(232,230,227,0.55)";
      ctx.fill();
      ctx.fillStyle = "#101014";
      ctx.font = `${Math.round(r)}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), p.x * w, p.y * h);
    });
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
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

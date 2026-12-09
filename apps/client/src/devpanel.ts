// Caedes Row client: the in-game dev panel. Created by Kymarli Fisher.
// D-21: live sliders saved to a config file. It opens from a small Dev button (or the ` key) that appears only
// on a device where ?dev=1 was used once. Changes apply to practice right away, in the slot each slider notes.
import type { Game } from "./game";
import {
  SLIDERS,
  applyLook,
  currentValue,
  defaultValue,
  devConfigFile,
  parseDevConfig,
  rulesFor,
  saveDevConfig,
  setValue,
  type DevConfig,
} from "./devconfig";

/** Whole numbers for whole steps, otherwise up to 2 decimals without trailing zeros. */
const fmt = (v: number, step: number): string =>
  String(Number(v.toFixed(step >= 1 ? 0 : 2)));

export class DevPanel {
  private readonly button: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly inputs: {
    input: HTMLInputElement;
    value: HTMLElement;
    row: HTMLElement;
  }[] = [];

  constructor(
    host: HTMLElement,
    private dc: DevConfig,
    private readonly currentGame: () => Game | null,
  ) {
    this.button = document.createElement("button");
    this.button.className = "dev-toggle";
    this.button.textContent = "Dev";
    this.button.setAttribute("aria-label", "Open the dev panel");
    this.button.addEventListener("click", () => this.toggle());
    host.appendChild(this.button);

    this.panel = document.createElement("div");
    this.panel.className = "dev-panel hidden";
    host.appendChild(this.panel);

    const head = document.createElement("div");
    head.className = "dev-head";
    head.innerHTML = `<strong>Dev panel</strong><span>Practice on this device only (D-21)</span>`;
    this.panel.appendChild(head);

    let group = "";
    for (const s of SLIDERS) {
      if (s.group !== group) {
        group = s.group;
        const h = document.createElement("div");
        h.className = "dev-group";
        h.textContent = group === "rules" ? "Rules" : "Look";
        this.panel.appendChild(h);
      }
      const row = document.createElement("label");
      row.className = "dev-row";
      const top = document.createElement("div");
      top.className = "dev-row-top";
      const name = document.createElement("span");
      name.textContent = s.label;
      const value = document.createElement("span");
      value.className = "dev-value";
      top.append(name, value);
      const input = document.createElement("input");
      input.type = "range";
      input.min = String(s.min);
      input.max = String(s.max);
      input.step = String(s.step);
      const note = document.createElement("div");
      note.className = "dev-note";
      note.textContent = `${s.note} · default ${fmt(defaultValue(s), s.step)}${s.unit}`;
      row.append(top, input, note);
      this.panel.appendChild(row);
      input.addEventListener("input", () => {
        this.dc = setValue(this.dc, s, Number(input.value));
        this.apply();
      });
      this.inputs.push({ input, value, row });
    }

    this.stats = document.createElement("div");
    this.stats.className = "dev-stats";
    this.panel.appendChild(this.stats);

    const actions = document.createElement("div");
    actions.className = "dev-actions";
    const save = this.action(actions, "Save config file", () =>
      this.download(),
    );
    save.classList.add("primary");
    this.action(actions, "Load file", () => this.load());
    this.action(actions, "Reset all", () => {
      this.dc = { rules: {}, look: {} };
      this.apply();
    });
    this.panel.appendChild(actions);

    window.addEventListener("keydown", (e) => {
      if (e.code === "Backquote") this.toggle();
    });
    this.apply();
  }

  /** Refresh the playtest numbers while the panel is open. */
  render(): void {
    if (this.panel.classList.contains("hidden")) return;
    const g = this.currentGame();
    const times = g?.pickTimesS ?? [];
    const avg = times.length
      ? times.reduce((a, b) => a + b, 0) / times.length
      : null;
    const r = g?.reads;
    this.stats.innerHTML =
      `<div class="dev-group">This ritual</div>` +
      `<div>Picks ${times.length} · average ${avg === null ? "none yet" : `${avg.toFixed(2)} s`}</div>` +
      (r
        ? `<div>Reads ${r.read} · saw through ${r.sawThrough} · baited ${r.baited} · guesses ${r.guess}</div>`
        : "");
  }

  private action(
    parent: HTMLElement,
    text: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const b = document.createElement("button");
    b.textContent = text;
    b.addEventListener("click", onClick);
    parent.appendChild(b);
    return b;
  }

  private toggle(): void {
    this.panel.classList.toggle("hidden");
    this.render();
  }

  /** Save, then push the values into the running game and the look. */
  private apply(): void {
    saveDevConfig(this.dc);
    applyLook(this.dc);
    const g = this.currentGame();
    if (g) g.cfg = rulesFor(this.dc);
    SLIDERS.forEach((s, i) => {
      const item = this.inputs[i];
      if (!item) return;
      const v = currentValue(this.dc, s);
      item.input.value = String(v);
      item.value.textContent = `${fmt(v, s.step)}${s.unit}`;
      item.row.classList.toggle(
        "changed",
        Math.abs(v - defaultValue(s)) > 1e-9,
      );
    });
    this.render();
  }

  /** The rules the next practice ritual should start with. */
  get dev(): DevConfig {
    return this.dc;
  }

  private download(): void {
    const g = this.currentGame();
    const times = g?.pickTimesS ?? [];
    const avg = times.length
      ? times.reduce((a, b) => a + b, 0) / times.length
      : null;
    const blob = new Blob([devConfigFile(this.dc, avg, times.length)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `caedes-dev-config-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private load(): void {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return;
      void file.text().then((text) => {
        this.dc = parseDevConfig(text);
        this.apply();
      });
    });
    input.click();
  }
}

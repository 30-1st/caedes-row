// Caedes Row client entry. Created by Kymarli Fisher.
// Greybox practice (Phase 3): pick a lineage, class and AI level, then play a full ritual (D-48, D-87).
import {
  CLASSES,
  DEFAULT_CONFIG,
  LINEAGES,
  seededRandom,
  type ClassId,
  type Lineage,
} from "../../../packages/rules/src/index";
import type { AiLevel } from "../../../sim/src/bots";
import { devEnabled, loadDevConfig, rulesFor } from "./devconfig";
import { DevPanel } from "./devpanel";
import { Game } from "./game";
import { Hud } from "./hud";
import { LOOK } from "./look";
import { Scene } from "./scene";
import "./style.css";

const canvas = document.getElementById("view") as HTMLCanvasElement;
const ui = document.getElementById("ui") as HTMLElement;
const scene = new Scene(canvas);

const LINEAGE_NOTE: Record<Lineage, string> = {
  villain: "Hunter or hunted",
  executioner: "Always the hunter",
  vigilante: "Hunter or hunted",
  heretic: "Always the hunted",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

let game: Game | null = null;
let hud: Hud | null = null;

// D-21: the dev panel, only on a device where ?dev=1 was opened once.
const devPanel = devEnabled(window.location.search)
  ? new DevPanel(document.body, loadDevConfig(), () => game)
  : null;
let devRefreshS = 0;

function resize(): void {
  scene.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", resize);
resize();

window.addEventListener("keydown", (e) => {
  if (!hud) return;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(e.code))
    e.preventDefault();
  hud.key(e.code);
});

function showMenu(): void {
  game = null;
  hud?.destroy();
  hud = null;
  ui.innerHTML = `
    <div class="menu">
      <h1>CAEDES ROW</h1>
      <p class="sub">Practice ritual · greybox</p>
      <label>Lineage<select id="lineage"></select></label>
      <p class="note" id="lineage-note"></p>
      <label>Class<select id="class"></select></label>
      <label>AI level<select id="level">
        <option value="easy">Easy</option>
        <option value="medium" selected>Medium</option>
        <option value="hard">Hard</option>
      </select></label>
      <label class="check"><input type="checkbox" id="reduce" /> Reduce motion</label>
      <button id="start">Begin the ritual</button>
      <p class="help">Phone: tap the Angle Wheel to lean, tap a panel when the pick opens, drag through the points when an obstacle pops up.<br/>Desktop: arrow keys or A, W, D to lean and to pick, Space for your skill, mouse to trace.</p>
    </div>`;
  const lineage = document.getElementById("lineage") as HTMLSelectElement;
  const klass = document.getElementById("class") as HTMLSelectElement;
  const note = document.getElementById("lineage-note") as HTMLElement;
  const reduce = document.getElementById("reduce") as HTMLInputElement;
  reduce.checked = LOOK.reduceMotion;
  for (const l of LINEAGES) lineage.add(new Option(cap(l), l));
  const fillClasses = () => {
    klass.innerHTML = "";
    for (const c of Object.values(CLASSES))
      if (c.lineage === lineage.value)
        klass.add(
          new Option(`${c.name}${c.weapon ? ` (${c.weapon})` : ""}`, c.id),
        );
    // D-63: a one-line role warning on the lineage pick.
    note.textContent = LINEAGE_NOTE[lineage.value as Lineage];
  };
  lineage.addEventListener("change", fillClasses);
  fillClasses();
  (document.getElementById("start") as HTMLButtonElement).addEventListener(
    "click",
    () => {
      LOOK.reduceMotion = reduce.checked;
      start(
        lineage.value as Lineage,
        klass.value as ClassId,
        (document.getElementById("level") as HTMLSelectElement)
          .value as AiLevel,
      );
    },
  );
}

function start(lineage: Lineage, classId: ClassId, level: AiLevel): void {
  const seed = (Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0;
  game = new Game(
    { lineage, classId, level },
    seededRandom(seed),
    devPanel ? rulesFor(devPanel.dev) : DEFAULT_CONFIG,
  );
  hud = new Hud(ui, game, showMenu);
}

function showOver(g: Game): void {
  const box = document.createElement("div");
  box.className = "over";
  box.innerHTML = `<h2>${g.iWon ? "Ritual won" : "Ritual lost"}</h2>
    <p>You ${g.ritual.wins[g.myRole]} - ${g.ritual.wins[g.theirRole]} AI · practice pays no diamonds</p>
    <p class="reads">Reads ${g.reads.read} · Saw through ${g.reads.sawThrough} · Baited ${g.reads.baited}</p>
    <button id="again">Play again</button>`;
  ui.appendChild(box);
  (box.querySelector("#again") as HTMLButtonElement).addEventListener(
    "click",
    showMenu,
  );
}

let last = performance.now();
let overShown = false;
function frame(now: number): void {
  const frameS = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game && hud) {
    game.update(frameS);
    scene.render(game, frameS);
    hud.render(scene.pressure(game));
    if (game.phase === "over" && !overShown) {
      overShown = true;
      showOver(game);
    }
    if (game.phase !== "over") overShown = false;
  }
  devRefreshS -= frameS;
  if (devPanel && devRefreshS <= 0) {
    devRefreshS = 0.5;
    devPanel.render();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
showMenu();

// Installable web app (D-74): register the offline shell.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

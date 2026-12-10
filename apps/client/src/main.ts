// Caedes Row client entry. Created by Kymarli Fisher.
// Greybox practice (Phase 3): pick a lineage, class and AI level, then play a full ritual (D-48, D-87).
import {
  CLASSES,
  DEFAULT_CONFIG,
  LINEAGES,
  SKILLS,
  allowedRoles,
  skillOptions,
  seededRandom,
  type ClassId,
  type Lineage,
} from "../../../packages/rules/src/index";
import type { AiLevel } from "../../../sim/src/bots";
import { loadLook, openCorner } from "./corner";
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

// D-25, D-63: first-time flow: intro, splash screens, lineage and class pick, then the tutorial ritual.
const ONBOARDED_KEY = "caedes.onboarded";
const isOnboarded = (): boolean => {
  try {
    return window.localStorage.getItem(ONBOARDED_KEY) === "1";
  } catch {
    return false;
  }
};
const setOnboarded = (done: boolean): void => {
  try {
    if (done) window.localStorage.setItem(ONBOARDED_KEY, "1");
    else window.localStorage.removeItem(ONBOARDED_KEY);
  } catch {
    // Storage blocked: the flow simply shows again next visit.
  }
};

const skillLabel = (id: string): string => {
  const s = SKILLS.find((x) => x.id === id);
  return s ? `${s.name} (${s.kind})` : id;
};
const loadLoadout = (classId: ClassId): string[] => {
  try {
    return JSON.parse(
      window.localStorage.getItem(`caedes.loadout.${classId}`) ?? "[]",
    ) as string[];
  } catch {
    return [];
  }
};
const saveLoadout = (classId: ClassId, ids: string[]): void => {
  try {
    window.localStorage.setItem(
      `caedes.loadout.${classId}`,
      JSON.stringify(ids),
    );
  } catch {
    // Storage blocked: the choice lasts for this visit.
  }
};

const SPLASHES = [
  {
    title: "One hunts. One is hunted.",
    body: "The Shikari chases and the Shikar runs, down one straight path. A ritual is best of 5 rounds.",
  },
  {
    title: "Read them, then pick.",
    body: "When the hunter closes in, both pick a panel at once. Same panel: a hit. Different: a dodge. Leans give hints, and bluffs.",
  },
  {
    title: "Keep your pace.",
    body: "Obstacles pop up as lines to trace. A clean line keeps you running; a miss costs ground.",
  },
];

function screen(html: string): void {
  game = null;
  hud?.destroy();
  hud = null;
  ui.innerHTML = `<div class="menu">${html}</div>`;
}

function showIntro(): void {
  screen(`
    <h1>CAEDES ROW</h1>
    <p class="sub">A ritual between the hunter and the hunted.</p>
    <button id="next">Continue</button>
    <button class="link" id="skip">Skip the intro</button>`);
  (document.getElementById("next") as HTMLButtonElement).onclick = () =>
    showSplash(0);
  (document.getElementById("skip") as HTMLButtonElement).onclick = () =>
    showMenu(true);
}

function showSplash(i: number): void {
  const s = SPLASHES[i];
  if (!s) return showMenu(true);
  screen(`
    <p class="sub">${i + 1} of ${SPLASHES.length}</p>
    <h2>${s.title}</h2>
    <p class="splash">${s.body}</p>
    <button id="next">${i + 1 < SPLASHES.length ? "Next" : "Choose your character"}</button>
    <button class="link" id="skip">Skip</button>`);
  (document.getElementById("next") as HTMLButtonElement).onclick = () =>
    showSplash(i + 1);
  (document.getElementById("skip") as HTMLButtonElement).onclick = () =>
    showMenu(true);
}

function showMenu(firstTime = false): void {
  game = null;
  hud?.destroy();
  hud = null;
  ui.innerHTML = `
    <div class="menu">
      <h1>CAEDES ROW</h1>
      <p class="sub">${firstTime ? "Choose your lineage and class" : "Practice ritual · greybox"}</p>
      <label>Lineage<select id="lineage"></select></label>
      <p class="note" id="lineage-note"></p>
      <label>Class<select id="class"></select></label>
      <div class="loadout ${firstTime ? "hidden" : ""}" id="loadout"></div>
      <button class="link" id="random">Randomize</button>
      <label class="${firstTime ? "hidden" : ""}">AI level<select id="level">
        <option value="easy">Easy</option>
        <option value="medium" selected>Medium</option>
        <option value="hard">Hard</option>
      </select></label>
      <label class="check"><input type="checkbox" id="reduce" /> Reduce motion</label>
      <button id="start">${firstTime ? "Begin the tutorial" : "Begin the ritual"}</button>
      ${firstTime ? "" : '<button class="secondary" id="corner">Customization Corner</button>'}
      ${firstTime ? "" : '<button class="link" id="tutorial">Replay the tutorial</button>'}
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
    fillLoadout();
  };
  // D-84: the loadout, one active and one passive. Only hunter-only and hunted-only classes choose;
  // the others bring their one active and one passive for whichever role they play.
  const loadoutBox = document.getElementById("loadout") as HTMLElement;
  const fillLoadout = () => {
    const classId = klass.value as ClassId;
    const saved = loadLoadout(classId);
    loadoutBox.innerHTML = "";
    for (const role of allowedRoles(lineage.value as Lineage)) {
      const { actives, passives } = skillOptions(classId, role);
      const row = document.createElement("div");
      row.className = "loadout-row";
      const title = role === "hunter" ? "As Shikari" : "As Shikar";
      if (actives.length > 1 || passives.length > 1) {
        row.innerHTML = `<span>${title}</span>`;
        for (const ids of [actives, passives]) {
          const sel = document.createElement("select");
          sel.className = "loadout-pick";
          for (const id of ids) sel.add(new Option(skillLabel(id), id));
          const keep = ids.find((id) => saved.includes(id));
          if (keep) sel.value = keep;
          sel.onchange = () => saveLoadout(classId, currentLoadout());
          row.appendChild(sel);
        }
      } else {
        row.innerHTML = `<span>${title}</span> ${[...actives, ...passives].map(skillLabel).join(" + ")}`;
      }
      loadoutBox.appendChild(row);
    }
  };
  const currentLoadout = (): string[] =>
    [...loadoutBox.querySelectorAll<HTMLSelectElement>(".loadout-pick")].map(
      (s) => s.value,
    );
  klass.addEventListener("change", fillLoadout);
  lineage.addEventListener("change", fillClasses);
  fillClasses();
  // D-63: a Randomize button in customization.
  (document.getElementById("random") as HTMLButtonElement).onclick = () => {
    lineage.value = LINEAGES[
      Math.floor(Math.random() * LINEAGES.length)
    ] as string;
    fillClasses();
    klass.selectedIndex = Math.floor(Math.random() * klass.options.length);
  };
  const cornerBtn = document.getElementById("corner");
  if (cornerBtn)
    cornerBtn.onclick = () =>
      openCorner(ui, klass.value as ClassId, () => showMenu());
  const replay = document.getElementById("tutorial");
  if (replay)
    replay.onclick = () => {
      setOnboarded(false);
      showIntro();
    };
  (document.getElementById("start") as HTMLButtonElement).addEventListener(
    "click",
    () => {
      LOOK.reduceMotion = reduce.checked;
      start(
        lineage.value as Lineage,
        klass.value as ClassId,
        (document.getElementById("level") as HTMLSelectElement)
          .value as AiLevel,
        firstTime,
        currentLoadout(),
      );
    },
  );
}

function start(
  lineage: Lineage,
  classId: ClassId,
  level: AiLevel,
  tutorial = false,
  loadout: string[] = [],
): void {
  const seed = (Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0;
  game = new Game(
    { lineage, classId, level, tutorial, loadout, look: loadLook(classId) },
    seededRandom(seed),
    devPanel ? rulesFor(devPanel.dev) : DEFAULT_CONFIG,
  );
  hud = new Hud(ui, game, () => showMenu());
}

function showOver(g: Game): void {
  const box = document.createElement("div");
  box.className = "over";
  if (g.tutorial) {
    // D-63: the tutorial ends straight into the first real ritual.
    box.innerHTML = `<h2>Tutorial complete</h2>
      <p>${g.iWon ? "You won the round." : "You lost the round."} Real rituals are best of 5, with your skills and your lineage's trait.</p>
      <button id="again">Play your first ritual</button>`;
    ui.appendChild(box);
    (box.querySelector("#again") as HTMLButtonElement).addEventListener(
      "click",
      () => {
        setOnboarded(true);
        showMenu();
      },
    );
    return;
  }
  box.innerHTML = `<h2>${g.iWon ? "Ritual won" : "Ritual lost"}</h2>
    <p>You ${g.ritual.wins[g.myRole]} - ${g.ritual.wins[g.theirRole]} AI · practice pays no diamonds</p>
    <p class="reads">Reads ${g.reads.read} · Saw through ${g.reads.sawThrough} · Baited ${g.reads.baited}</p>
    <button id="again">Play again</button>`;
  ui.appendChild(box);
  (box.querySelector("#again") as HTMLButtonElement).addEventListener(
    "click",
    () => showMenu(),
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
if (isOnboarded()) showMenu();
else showIntro();

// Installable web app (D-74): register the offline shell.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

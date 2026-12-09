// Caedes Row client: the dev panel's values, kept apart from the DOM so they can be tested. Created by Kymarli Fisher.
// D-21: an in-game dev panel with live sliders saved to a config file. The panel only patches a copy of the
// rules for practice on this device; DEFAULT_CONFIG is unchanged, and online play will use the server's rules
// (D-92), never these. A value Khma likes is locked by putting it in config.ts with a decision number.
import {
  DEFAULT_CONFIG,
  withPatch,
  type ConfigPatch,
  type RulesConfig,
} from "../../../packages/rules/src/index";
import { LOOK } from "./look";

export interface Slider {
  readonly group: "rules" | "look";
  readonly path: readonly string[];
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly unit: string;
  /** The decision the value belongs to, and when a change takes effect. */
  readonly note: string;
}

export const SLIDERS: readonly Slider[] = [
  {
    group: "rules",
    path: ["pick", "windowS"],
    label: "Pick window",
    min: 2,
    max: 6,
    step: 0.25,
    unit: "s",
    note: "D-93, D-107 · next pick",
  },
  {
    group: "rules",
    path: ["obstacles", "tiers", "simple", "timeS"],
    label: "Trace time, simple",
    min: 1.5,
    max: 5,
    step: 0.25,
    unit: "s",
    note: "D-55 · next obstacle",
  },
  {
    group: "rules",
    path: ["obstacles", "tiers", "medium", "timeS"],
    label: "Trace time, medium",
    min: 1.5,
    max: 5,
    step: 0.25,
    unit: "s",
    note: "D-55 · next obstacle",
  },
  {
    group: "rules",
    path: ["obstacles", "tiers", "complex", "timeS"],
    label: "Trace time, complex",
    min: 1.5,
    max: 6,
    step: 0.25,
    unit: "s",
    note: "D-55 · next obstacle",
  },
  {
    group: "rules",
    path: ["round", "startGapM"],
    label: "Start gap",
    min: 8,
    max: 22,
    step: 0.5,
    unit: "m",
    note: "D-107 · next round",
  },
  {
    group: "rules",
    path: ["obstacles", "pacing", "calmSpacingM"],
    label: "Obstacle spacing, calm half",
    min: 30,
    max: 110,
    step: 5,
    unit: "m",
    note: "D-59, D-106 · next round",
  },
  {
    group: "rules",
    path: ["obstacles", "pacing", "denseSpacingM"],
    label: "Obstacle spacing, dense half",
    min: 20,
    max: 90,
    step: 5,
    unit: "m",
    note: "D-59, D-106 · next round",
  },
  {
    group: "rules",
    path: ["tells", "clarityAtWindow"],
    label: "Tell clarity",
    min: 0.3,
    max: 1,
    step: 0.05,
    unit: "",
    note: "D-51, D-104 · next pick",
  },
  {
    group: "rules",
    path: ["timer", "firstRoundS"],
    label: "First round length",
    min: 30,
    max: 90,
    step: 5,
    unit: "s",
    note: "D-33 · next ritual",
  },
  {
    group: "look",
    path: ["slowMotion", "approach"],
    label: "Slow motion while closing",
    min: 0.2,
    max: 1,
    step: 0.05,
    unit: "x",
    note: "Look · live",
  },
  {
    group: "look",
    path: ["slowMotion", "strike"],
    label: "Slow motion at the strike",
    min: 0.15,
    max: 1,
    step: 0.05,
    unit: "x",
    note: "Look · live",
  },
  {
    group: "look",
    path: ["overlays", "maxOpacity"],
    label: "Overlay strength",
    min: 0,
    max: 1,
    step: 0.05,
    unit: "",
    note: "D-53 · live",
  },
  {
    group: "look",
    path: ["camera", "closeBack"],
    label: "Close camera distance",
    min: 2,
    max: 9,
    step: 0.25,
    unit: "m",
    note: "D-106 · live",
  },
  {
    group: "look",
    path: ["camera", "ceilingSetBack"],
    label: "Ceiling camera tilt",
    min: 0.25,
    max: 1,
    step: 0.05,
    unit: "",
    note: "D-106 · live",
  },
  {
    group: "look",
    path: ["camera", "smoothing"],
    label: "Camera smoothing",
    min: 0.5,
    max: 6,
    step: 0.1,
    unit: "",
    note: "D-50 · live",
  },
];

export interface DevConfig {
  rules: ConfigPatch;
  look: ConfigPatch;
}

const STORE_KEY = "caedes.devConfig";
const FLAG_KEY = "caedes.dev";
/** The look as shipped, so a reset can put it back. */
const LOOK_DEFAULT: unknown = JSON.parse(JSON.stringify(LOOK));

const getAt = (obj: unknown, path: readonly string[]): unknown =>
  path.reduce<unknown>(
    (o, k) =>
      typeof o === "object" && o !== null
        ? (o as Record<string, unknown>)[k]
        : undefined,
    obj,
  );

/** The shipped value of a slider. */
export function defaultValue(s: Slider): number {
  return getAt(
    s.group === "rules" ? DEFAULT_CONFIG : LOOK_DEFAULT,
    s.path,
  ) as number;
}

/** The value a slider shows with this dev config. */
export function currentValue(dc: DevConfig, s: Slider): number {
  const v = getAt(dc[s.group], s.path);
  return typeof v === "number" ? v : defaultValue(s);
}

/**
 * Set one slider's value in a dev config. A value equal to the default is removed, so the saved file lists
 * only real changes. Returns a new config; the old one is untouched.
 */
export function setValue(dc: DevConfig, s: Slider, value: number): DevConfig {
  const next: DevConfig = JSON.parse(JSON.stringify(dc)) as DevConfig;
  const atDefault = Math.abs(value - defaultValue(s)) < 1e-9;
  let node = next[s.group] as Record<string, unknown>;
  const parents: Record<string, unknown>[] = [];
  for (const k of s.path.slice(0, -1)) {
    parents.push(node);
    if (typeof node[k] !== "object" || node[k] === null) node[k] = {};
    node = node[k] as Record<string, unknown>;
  }
  const leaf = s.path.at(-1) as string;
  if (atDefault) delete node[leaf];
  else node[leaf] = value;
  // Drop objects left empty, so the file stays short.
  for (let i = s.path.length - 2; i >= 0; i--) {
    const parent = parents[i] as Record<string, unknown>;
    const key = s.path[i] as string;
    const child = parent[key] as Record<string, unknown>;
    if (Object.keys(child).length === 0) delete parent[key];
  }
  return next;
}

/** The rules a practice ritual plays with under this dev config. */
export function rulesFor(dc: DevConfig): RulesConfig {
  return withPatch(DEFAULT_CONFIG, dc.rules);
}

/** Put the look back to its shipped values, then apply the dev config's look on top. */
export function applyLook(dc: DevConfig): void {
  const reduce = LOOK.reduceMotion;
  const merged = withPatch(
    LOOK_DEFAULT as RulesConfig,
    dc.look,
  ) as unknown as typeof LOOK;
  Object.assign(LOOK.camera, merged.camera);
  Object.assign(LOOK.slowMotion, merged.slowMotion);
  Object.assign(LOOK.overlays, merged.overlays);
  LOOK.reduceMotion = reduce;
}

/** Read the saved dev config. Storage can be missing or blocked, so any failure means no changes. */
export function loadDevConfig(): DevConfig {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) return parseDevConfig(raw);
  } catch {
    // Storage unavailable: play with the defaults.
  }
  return { rules: {}, look: {} };
}

export function saveDevConfig(dc: DevConfig): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(dc));
  } catch {
    // Storage unavailable: the values still apply for this visit.
  }
}

/**
 * Read a dev config from saved text or a loaded file. Only numbers at known slider paths are kept, so a
 * hand-edited or foreign file can never set anything the panel does not offer.
 */
export function parseDevConfig(text: string): DevConfig {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { rules: {}, look: {} };
  }
  let dc: DevConfig = { rules: {}, look: {} };
  if (typeof data !== "object" || data === null) return dc;
  for (const s of SLIDERS) {
    const v = getAt((data as Record<string, unknown>)[s.group], s.path);
    if (typeof v === "number" && Number.isFinite(v) && v >= s.min && v <= s.max)
      dc = setValue(dc, s, v);
  }
  return dc;
}

/** The text of the config file the panel saves (D-21). */
export function devConfigFile(
  dc: DevConfig,
  avgPickS: number | null,
  picks: number,
): string {
  return JSON.stringify(
    {
      caedesRowDevConfig: 1,
      savedAt: new Date().toISOString(),
      rules: dc.rules,
      look: dc.look,
      playtest: {
        picks,
        averagePickS: avgPickS === null ? null : Number(avgPickS.toFixed(2)),
      },
    },
    null,
    2,
  );
}

/** The panel shows only when asked for: ?dev=1 turns it on for this device, ?dev=0 turns it off. */
export function devEnabled(search: string): boolean {
  const q = new URLSearchParams(search).get("dev");
  try {
    if (q === "1") window.localStorage.setItem(FLAG_KEY, "1");
    if (q === "0") window.localStorage.removeItem(FLAG_KEY);
    return window.localStorage.getItem(FLAG_KEY) === "1";
  } catch {
    return q === "1";
  }
}

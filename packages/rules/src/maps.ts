// Caedes Row rules: the two MVP maps and their designed obstacle configurations. Created by Kymarli Fisher.
// D-54, D-56, D-58, D-59: a random map per ritual; 4 designed configurations per map; each fixes where
// obstacles go and each spot's tier, follows a calm-then-dense pacing curve, can be mirrored left to right,
// and a new one is drawn every round. Spacing and tiers are starting values the testing phase tunes.
import { DEFAULT_CONFIG, type ObstacleTier, type RulesConfig } from "./config";
import type { Obstacle } from "./obstacles";

export type MapId = "mareth" | "ossaru-coast";

export interface ObstacleConfiguration {
  readonly id: string;
  readonly name: string;
  /** Metres from one obstacle to the next in the calm first half, repeated as the path needs. */
  readonly calmGapsM: readonly number[];
  /** The calm half's spot tiers, in order, repeated alongside the gaps. */
  readonly calmTiers: readonly ObstacleTier[];
  /** The same for the dense second half. */
  readonly denseGapsM: readonly number[];
  readonly denseTiers: readonly ObstacleTier[];
}

export interface MapDef {
  readonly id: MapId;
  readonly name: string;
  readonly setting: string;
  /** What each tier looks like on this map; the obstacle in a spot is drawn from its tier (D-59). */
  readonly kinds: Readonly<Record<ObstacleTier, readonly string[]>>;
  readonly configurations: readonly ObstacleConfiguration[];
}

const S: ObstacleTier = "simple";
const M: ObstacleTier = "medium";
const C: ObstacleTier = "complex";

/**
 * D-58. Every configuration averages about 70 m between obstacles in the calm half and 45 m in the dense
 * half (D-106), so the roles stay balanced; they differ in rhythm and in where the hard spots fall.
 */
export const MAPS: readonly MapDef[] = [
  {
    id: "mareth",
    name: "Mareth",
    setting: "A sealed, flooded quarantine city in the present day",
    kinds: {
      simple: ["spill", "loose debris"],
      medium: ["flood water", "fallen sign"],
      complex: ["quarantine barrier", "collapsed scaffold"],
    },
    configurations: [
      {
        id: "mareth-flood-gate",
        name: "Flood Gate",
        calmGapsM: [70],
        calmTiers: [S, S, M],
        denseGapsM: [45],
        denseTiers: [M, S, C],
      },
      {
        id: "mareth-sunken-market",
        name: "Sunken Market",
        calmGapsM: [60, 80],
        calmTiers: [S, M],
        denseGapsM: [40, 50],
        denseTiers: [S, M, M, C],
      },
      {
        id: "mareth-quarantine-line",
        name: "Quarantine Line",
        calmGapsM: [80, 60],
        calmTiers: [S, S, S, M],
        denseGapsM: [50, 40],
        denseTiers: [M, C, S],
      },
      {
        id: "mareth-drowned-steps",
        name: "Drowned Steps",
        calmGapsM: [75, 65],
        calmTiers: [M, S, S],
        denseGapsM: [45, 40, 50],
        denseTiers: [S, M, C, M],
      },
    ],
  },
  {
    id: "ossaru-coast",
    name: "Ossaru coast",
    setting: "A black-sand market town where desert meets the deadly sea",
    kinds: {
      simple: ["dropped crate", "sand drift"],
      medium: ["fish cart", "market stall"],
      complex: ["crowd", "overturned wagon"],
    },
    configurations: [
      {
        id: "ossaru-tide-road",
        name: "Tide Road",
        calmGapsM: [70],
        calmTiers: [S, M, S],
        denseGapsM: [45],
        denseTiers: [S, M, C],
      },
      {
        id: "ossaru-stall-row",
        name: "Stall Row",
        calmGapsM: [65, 75],
        calmTiers: [S, S, M],
        denseGapsM: [50, 40],
        denseTiers: [M, M, C, S],
      },
      {
        id: "ossaru-black-sand",
        name: "Black Sand",
        calmGapsM: [80, 60],
        calmTiers: [S, M],
        denseGapsM: [40, 50],
        denseTiers: [C, S, M],
      },
      {
        id: "ossaru-crowd-surge",
        name: "Crowd Surge",
        calmGapsM: [60, 80],
        calmTiers: [S, S, M, S],
        denseGapsM: [45, 50, 40],
        denseTiers: [M, S, C, M],
      },
    ],
  },
];

export const mapById = (id: MapId): MapDef =>
  MAPS.find((m) => m.id === id) as MapDef;

/** D-56: the map for a ritual, drawn at random. */
export function pickMap(rand: () => number): MapDef {
  return MAPS[Math.floor(rand() * MAPS.length)] as MapDef;
}

export interface ConfigurationDraw {
  readonly configuration: ObstacleConfiguration;
  /** D-59: mirrored left to right; the obstacles' trace routes flip with it. */
  readonly mirrored: boolean;
}

/** D-59: a new configuration every round: never the one just played, mirrored half the time. */
export function pickConfiguration(
  map: MapDef,
  previousId: string | null,
  rand: () => number,
): ConfigurationDraw {
  const options = map.configurations.filter((c) => c.id !== previousId);
  const configuration = options[
    Math.floor(rand() * options.length)
  ] as ObstacleConfiguration;
  return { configuration, mirrored: rand() < 0.5 };
}

const HARDER: Record<ObstacleTier, ObstacleTier> = {
  simple: "medium",
  medium: "complex",
  complex: "complex",
};

/**
 * D-55: later rounds lean toward harder tiers. Each spot may step up one tier, with a chance that grows
 * from 0 in round 1 to `laterRoundTierUpChance` in the last round. Starting value.
 */
export function tierForRound(
  base: ObstacleTier,
  round: number,
  rand: () => number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): ObstacleTier {
  const t = Math.min(Math.max((round - 1) / (cfg.ritual.maxRounds - 1), 0), 1);
  return rand() < t * cfg.obstacles.laterRoundTierUpChance
    ? HARDER[base]
    : base;
}

/**
 * D-59: lay a configuration on this round's path: calm gaps until the middle of the run, dense gaps after,
 * each spot's tier from the configuration (raised in later rounds, D-55) and its look from the map.
 */
export function layConfiguration(
  map: MapDef,
  draw: ConfigurationDraw,
  round: number,
  roundLengthS: number,
  rand: () => number,
  cfg: RulesConfig = DEFAULT_CONFIG,
): Obstacle[] {
  const c = draw.configuration;
  const start = cfg.round.startGapM;
  const end = start + cfg.speeds.huntedMps * roundLengthS * 1.2;
  const middle = (start + end) / 2;
  const out: Obstacle[] = [];
  let x = start;
  let calm = 0;
  let dense = 0;
  for (;;) {
    const inCalm = x < middle;
    const gaps = inCalm ? c.calmGapsM : c.denseGapsM;
    const tiers = inCalm ? c.calmTiers : c.denseTiers;
    const i = inCalm ? calm++ : dense++;
    x += gaps[i % gaps.length] as number;
    if (x > end) break;
    const tier = tierForRound(
      tiers[i % tiers.length] as ObstacleTier,
      round,
      rand,
      cfg,
    );
    const kinds = map.kinds[tier];
    out.push({
      x,
      tier,
      kind: kinds[Math.floor(rand() * kinds.length)] as string,
      mirrored: draw.mirrored,
      configuration: c.id,
    });
  }
  return out;
}

// Caedes Row simulator: one full ritual between two bots. Created by Kymarli Fisher.
// Matchmaking, roles, the timer, every round and every pick come from @caedes/rules.
import {
  CLASSES,
  LINEAGES,
  assignRoles,
  canMatch,
  createRitual,
  layObstacles,
  lineageArmor,
  recordRoundWin,
  resolveAttack,
  startRound,
  tickChase,
  type ClassId,
  type Lineage,
  type Panel,
  type PickOutcome,
  type Role,
  type RoundStats,
} from "../../packages/rules/src/index";
import { createBot, type BotStyle } from "./bots";

/** Simulator settings, not game rules. */
export const SIM = {
  /** Seconds per chase step. */
  dt: 0.05,
  /** How long a bot's pick takes inside the 2 s window (D-93). Real players take longer. */
  pickTimeS: 1,
};

export interface Character {
  readonly lineage: Lineage;
  readonly classId: ClassId;
}

export interface RoundRecord {
  readonly round: number;
  readonly lengthS: number;
  readonly winner: Role;
  /** Seconds into the round when it ended. */
  readonly endedAtS: number;
  readonly stats: RoundStats;
}

export interface RitualRecord {
  readonly seed: number;
  readonly winner: Role;
  readonly hunterBot: BotStyle;
  readonly huntedBot: BotStyle;
  readonly hunter: Character;
  readonly hunted: Character;
  readonly coinTossed: boolean;
  readonly rounds: readonly RoundRecord[];
}

const classesOf = (lineage: Lineage): ClassId[] =>
  (Object.keys(CLASSES) as ClassId[]).filter(
    (c) => CLASSES[c].lineage === lineage,
  );

/** Draw two characters that matchmaking would pair from the one pool (D-02, D-98). */
export function drawPair(rand: () => number): [Character, Character] {
  for (;;) {
    const la = LINEAGES[Math.floor(rand() * LINEAGES.length)] as Lineage;
    const lb = LINEAGES[Math.floor(rand() * LINEAGES.length)] as Lineage;
    if (
      !canMatch({ playerId: "a", lineage: la }, { playerId: "b", lineage: lb })
    )
      continue;
    const ca = classesOf(la);
    const cb = classesOf(lb);
    return [
      { lineage: la, classId: ca[Math.floor(rand() * ca.length)] as ClassId },
      { lineage: lb, classId: cb[Math.floor(rand() * cb.length)] as ClassId },
    ];
  }
}

/**
 * Play one ritual. Player a uses `styleA`, player b uses `styleB`; roles come from the role locks or
 * the coin toss (D-32, D-98). Deterministic for a given seed.
 */
export function playRitual(
  styleA: BotStyle,
  styleB: BotStyle,
  rand: () => number,
  seed: number,
  pair: [Character, Character] = drawPair(rand),
): RitualRecord {
  const [a, b] = pair;
  const roles = assignRoles(
    { playerId: "a", lineage: a.lineage },
    { playerId: "b", lineage: b.lineage },
    rand,
  );
  const hunterIsA = roles.hunter === "a";
  const hunter = hunterIsA ? a : b;
  const hunted = hunterIsA ? b : a;
  const hunterStyle = hunterIsA ? styleA : styleB;
  const huntedStyle = hunterIsA ? styleB : styleA;
  const hunterBot = createBot(hunterStyle, rand);
  const huntedBot = createBot(huntedStyle, rand);
  const weapon = CLASSES[hunter.classId].weapon;
  if (weapon === null) throw new Error("The hunter has no weapon.");

  const hunterPicks: Panel[] = [];
  const huntedPicks: Panel[] = [];
  const rounds: RoundRecord[] = [];
  let ritual = createRitual();

  while (ritual.winner === null) {
    const lengthS = ritual.roundLengths.at(-1) as number;
    let s = startRound({
      round: ritual.round,
      lengthS,
      hunterWeapon: weapon,
      huntedArmor: lineageArmor(hunted.lineage),
      obstacles: layObstacles(ritual.round, lengthS, rand),
    });
    const judge = (
      who: Role,
      tier: Parameters<typeof hunterBot.traceChance>[0],
    ) =>
      rand() <
      (who === "hunter"
        ? hunterBot.traceChance(tier, false)
        : huntedBot.traceChance(tier, s.hunted.wounded));
    while (s.phase !== "over") {
      if (s.phase === "chase") {
        s = tickChase(s, SIM.dt, judge);
        continue;
      }
      const hp = hunterBot.pick({
        role: "hunter",
        round: ritual.round,
        mine: hunterPicks,
        theirs: huntedPicks,
      });
      const dp = huntedBot.pick({
        role: "hunted",
        round: ritual.round,
        mine: huntedPicks,
        theirs: hunterPicks,
      });
      hunterPicks.push(hp);
      huntedPicks.push(dp);
      const r: { state: typeof s; outcome: PickOutcome } = resolveAttack(
        s,
        hp,
        dp,
        SIM.pickTimeS,
      );
      s = r.state;
    }
    const winner = s.winner as Role;
    rounds.push({
      round: ritual.round,
      lengthS,
      winner,
      endedAtS: Math.min(s.t, lengthS),
      stats: s.stats,
    });
    ritual = recordRoundWin(ritual, winner);
  }

  return {
    seed,
    winner: ritual.winner,
    hunterBot: hunterStyle,
    huntedBot: huntedStyle,
    hunter,
    hunted,
    coinTossed: roles.coinTossed,
    rounds,
  };
}

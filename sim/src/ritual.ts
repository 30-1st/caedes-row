// Caedes Row simulator: one full ritual between two bots. Created by Kymarli Fisher.
// Matchmaking, roles, the timer, every round, every pick, every skill and trait come from @caedes/rules.
import {
  CLASSES,
  DEFAULT_CONFIG,
  LINEAGES,
  PANELS,
  assignRoles,
  canMatch,
  createRitual,
  foresightReveal,
  kitEffects,
  kitFor as rulesKitFor,
  layConfiguration,
  pickConfiguration,
  pickMap,
  newRitualUses,
  pressSkill,
  takeProphecy,
  lineageArmor,
  recordRoundWin,
  resolveAttack,
  startRound,
  tellClarity,
  tickChase,
  type Character,
  type ClassId,
  type Kit,
  type Lineage,
  type ObstacleTier,
  type Panel,
  type Role,
  type RoundStats,
  type RulesConfig,
} from "../../packages/rules/src/index";
import { createBot, type BotStyle } from "./bots";

/** Simulator settings, not game rules. */
export const SIM = {
  /** Seconds per chase step. */
  dt: 0.05,
  /** How long a bot's pick takes inside the 4 s window (D-93, D-107). */
  pickTimeS: 2,
  /**
   * A bot that passes a trace finishes in this share of the time allowed (D-107 doubled the time; bots
   * still trace at about the old pace). A failed trace runs out the clock.
   */
  traceFinishShare: [0.4, 0.6] as const,
  /** Chance a late switch away from your lean misses the 2 s window, which loses the pick (D-38). */
  switchFailChance: 0.1,
  /** Whether characters bring their skills and traits (run 05 compares both). */
  skills: true,
  /** Skill ids left out of every kit, to measure what each skill is worth. */
  excludeSkills: [] as string[],
};

export type { Character };

export interface RoundRecord {
  readonly round: number;
  /** D-59: the designed obstacle configuration played this round. */
  readonly configuration: string;
  readonly lengthS: number;
  readonly winner: Role;
  /** Seconds into the round when it ended. */
  readonly endedAtS: number;
  /** Seconds of chase with at least one player tracing, when no window can open. */
  readonly tracingS: number;
  /** Late switches made, and how many ran out the window. */
  readonly switches: number;
  readonly timeouts: number;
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
 * D-84: the kit a character brings for the role it plays: its class's starting skills for that role
 * (at most one active and one passive in the starting set), all unlocked, plus its lineage trait.
 */
export function kitFor(c: Character, role: Role): Kit {
  return rulesKitFor(c, role, {
    skills: SIM.skills,
    exclude: SIM.excludeSkills,
  });
}

/** Read a lean: right with chance `clarity`, otherwise any panel (D-51). */
const readLean = (lean: Panel, clarity: number, rand: () => number): Panel =>
  rand() < clarity ? lean : (PANELS[Math.floor(rand() * 3)] as Panel);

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
  cfg: RulesConfig = DEFAULT_CONFIG,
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
  const hunterKit = kitFor(hunter, "hunter");
  const huntedKit = kitFor(hunted, "hunted");
  const streakBonus = kitEffects(hunterKit, huntedKit).streakBonus;

  const hunterPicks: Panel[] = [];
  const huntedPicks: Panel[] = [];
  const hunterLeans: Panel[] = [];
  const huntedLeans: Panel[] = [];
  /** Each side's leans as the other read them. */
  const hunterLeansSeen: Panel[] = [];
  const huntedLeansSeen: Panel[] = [];
  const rounds: RoundRecord[] = [];
  let uses = newRitualUses(huntedKit, SIM.skills);
  let ritual = createRitual(cfg, streakBonus ?? cfg.timer.huntedStreakBonus);
  // D-56: one map per ritual; D-59: a new configuration every round.
  const map = pickMap(rand);
  let lastConfig: string | null = null;

  while (ritual.winner === null) {
    const lengthS = ritual.roundLengths.at(-1) as number;
    const draw = pickConfiguration(map, lastConfig, rand);
    lastConfig = draw.configuration.id;
    let s = startRound(
      {
        round: ritual.round,
        lengthS,
        hunterWeapon: weapon,
        huntedArmor: lineageArmor(hunted.lineage),
        obstacles: layConfiguration(
          map,
          draw,
          ritual.round,
          lengthS,
          rand,
          cfg,
        ),
        hunterKit,
        huntedKit,
      },
      cfg,
    );
    const judge = (
      who: Role,
      tier: ObstacleTier,
      limit: number,
      tolerance: number,
    ) => {
      const success =
        rand() <
        (who === "hunter"
          ? hunterBot.traceChance(tier, false, tolerance)
          : huntedBot.traceChance(tier, s.hunted.wounded, tolerance));
      const [lo, hi] = SIM.traceFinishShare;
      return {
        success,
        finishS: success ? limit * (lo + rand() * (hi - lo)) : limit,
      };
    };
    let tracingS = 0;
    let switches = 0;
    let timeouts = 0;
    while (s.phase !== "over") {
      if (s.phase === "chase") {
        if (s.hunterTrace !== null || s.huntedTrace !== null)
          tracingS += SIM.dt;
        s = tickChase(s, SIM.dt, judge, cfg);
        continue;
      }
      // D-52: each side presses its skill button at its first window of the round (sim policy).
      for (const who of ["hunter", "hunted"] as const)
        ({ state: s, uses } = pressSkill(s, who, uses));

      const hunterCtx = {
        role: "hunter" as const,
        round: ritual.round,
        mine: hunterPicks,
        theirs: huntedPicks,
        myLeans: hunterLeans,
        theirLeans: huntedLeansSeen,
        huntedWounded: s.hunted.wounded,
        myWins: ritual.wins.hunter,
        theirWins: ritual.wins.hunted,
      };
      const huntedCtx = {
        role: "hunted" as const,
        round: ritual.round,
        mine: huntedPicks,
        theirs: hunterPicks,
        myLeans: huntedLeans,
        theirLeans: hunterLeansSeen,
        huntedWounded: s.hunted.wounded,
        myWins: ritual.wins.hunted,
        theirWins: ritual.wins.hunter,
      };
      // Both leans show as the window opens (D-51); each reads the other's.
      const hl = hunterBot.lean(hunterCtx);
      const dl = huntedBot.lean(huntedCtx);
      // Prophecy (Heretic, D-86): once per ritual, on a pick that can end the round, a fully clear read.
      let prophecy: boolean;
      ({ prophecy, uses } = takeProphecy(s, uses));
      const hlSeen = readLean(
        hl,
        tellClarity(s, "hunted", prophecy, cfg),
        rand,
      );
      const dlSeen = readLean(dl, tellClarity(s, "hunter", false, cfg), rand);

      // Foresight shows the hunted a panel the hunter is not leaning toward.
      const safe =
        s.armed.hunted === "foresight" ? foresightReveal(hl, rand) : null;
      let hp: Panel | null = hunterBot.pick(hunterCtx, hl, dlSeen, null);
      let dp: Panel | null = huntedBot.pick(huntedCtx, dl, hlSeen, safe);

      // A late switch away from your lean can run out the window (D-38).
      if (hp !== hl) {
        switches++;
        if (rand() < SIM.switchFailChance) {
          timeouts++;
          hp = null;
        }
      }
      if (dp !== dl) {
        switches++;
        if (rand() < SIM.switchFailChance) {
          timeouts++;
          dp = null;
        }
      }

      // Histories hold what each side could see: final picks (shown after locking) and leans as read.
      hunterPicks.push(hp ?? hl);
      huntedPicks.push(dp ?? dl);
      hunterLeans.push(hl);
      huntedLeans.push(dl);
      hunterLeansSeen.push(hlSeen);
      huntedLeansSeen.push(dlSeen);
      s = resolveAttack(s, hp, dp, SIM.pickTimeS, cfg, {
        hunter: hl,
        hunted: dl,
      }).state;
    }
    const winner = s.winner as Role;
    rounds.push({
      round: ritual.round,
      configuration: draw.configuration.id,
      lengthS,
      winner,
      endedAtS: Math.min(s.t, lengthS),
      tracingS,
      switches,
      timeouts,
      stats: s.stats,
    });
    ritual = recordRoundWin(ritual, winner, cfg);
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

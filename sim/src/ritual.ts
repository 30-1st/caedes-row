// Caedes Row simulator: one full ritual between two bots. Created by Kymarli Fisher.
// Matchmaking, roles, the timer, every round and every pick come from @caedes/rules.
import {
  CLASSES,
  LINEAGES,
  assignRoles,
  canMatch,
  createRitual,
  DEFAULT_CONFIG,
  SKILLS,
  activeUsesForRound,
  foresightPanel,
  layObstacles,
  skillValue,
  traceTimeLimitS,
  traitValue,
  useActive,
  lineageArmor,
  recordRoundWin,
  resolveAttack,
  startRound,
  tickChase,
  type ClassId,
  type Kit,
  type Lineage,
  type Panel,
  type PickOutcome,
  type Role,
  type RoundStats,
  type RulesConfig,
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
  /** Seconds of chase with at least one player tracing, when no window can open. */
  readonly tracingS: number;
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

/** D-84: the 1 active and 1 passive a character brings for the role it plays (an empty slot is null). */
export function kitFor(c: Character, role: Role): Kit {
  const find = (kind: "active" | "passive") =>
    SKILLS.find(
      (s) => s.classId === c.classId && s.role === role && s.kind === kind,
    )?.id ?? null;
  return {
    lineage: c.lineage,
    active: find("active"),
    passive: find("passive"),
  };
}

/** Actives a bot uses as the round starts; the rest wait for their moment. */
const USE_AT_START = new Set([
  "execution-mark",
  "drag",
  "miasma",
  "snag",
  "slip-the-hook",
  "blood-price",
  "crackdown",
]);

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

  const hunterPicks: Panel[] = [];
  const huntedPicks: Panel[] = [];
  const hunterTells: Panel[] = [];
  const huntedTells: Panel[] = [];
  const rounds: RoundRecord[] = [];
  let hunterUses = 0;
  let huntedUses = 0;
  // D-85 Third Wind (A-01): the back-to-back streak bonus rises for a Martyr hunted.
  let ritual = createRitual(
    cfg,
    skillValue(huntedKit, "third-wind", "streakBonus") ??
      cfg.timer.huntedStreakBonus,
  );

  while (ritual.winner === null) {
    const lengthS = ritual.roundLengths.at(-1) as number;
    let s = startRound(
      {
        round: ritual.round,
        lengthS,
        hunterWeapon: weapon,
        huntedArmor: lineageArmor(hunted.lineage),
        obstacles: layObstacles(ritual.round, lengthS, rand, cfg),
        hunterKit,
        huntedKit,
        hunterActiveUses: activeUsesForRound(hunterKit, hunterUses),
        huntedActiveUses: activeUsesForRound(huntedKit, huntedUses),
      },
      cfg,
    );
    const startHunterLeft = s.skills.hunterActiveLeft;
    const startHuntedLeft = s.skills.huntedActiveLeft;
    if (hunterKit.active && USE_AT_START.has(hunterKit.active))
      s = useActive(s, "hunter", cfg);
    if (huntedKit.active && USE_AT_START.has(huntedKit.active))
      s = useActive(s, "hunted", cfg);
    // Simulator model of a trace: the bot's chance, with Road Sense (D-86) forgiving a quarter of
    // the misses, and less time than usual (Miasma) raising the miss chance in proportion.
    const judge = (
      who: Role,
      tier: Parameters<typeof hunterBot.traceChance>[0],
      timeLimitS: number,
    ) => {
      const wounded = who === "hunted" && s.hunted.wounded;
      const k = who === "hunter" ? hunterKit : huntedKit;
      const bot = who === "hunter" ? hunterBot : huntedBot;
      let miss = 1 - bot.traceChance(tier, wounded);
      miss *= 1 - (traitValue(k, "traceToleranceBonus") ?? 0);
      const usual = traceTimeLimitS(tier, wounded, cfg);
      if (timeLimitS < usual) miss = Math.min(1, (miss * usual) / timeLimitS);
      return rand() >= miss;
    };
    let tracingS = 0;
    while (s.phase !== "over") {
      if (s.phase === "chase") {
        if (s.hunterTrace !== null || s.huntedTrace !== null)
          tracingS += SIM.dt;
        // Snare once the hunted is close; Foresight once a hit would end the round.
        if (
          hunterKit.active === "snare" &&
          s.skills.hunterActiveLeft > 0 &&
          s.huntedX - s.hunterX <= 10
        )
          s = useActive(s, "hunter", cfg);
        if (
          huntedKit.active === "foresight" &&
          s.skills.huntedActiveLeft > 0 &&
          s.hunted.wounded
        )
          s = useActive(s, "hunted", cfg);
        s = tickChase(s, SIM.dt, judge, cfg);
        continue;
      }
      const hunterCtx = {
        role: "hunter" as const,
        round: ritual.round,
        mine: hunterPicks,
        theirs: huntedPicks,
        myTells: hunterTells,
        theirTells: huntedTells,
        huntedWounded: s.hunted.wounded,
        myWins: ritual.wins.hunter,
        theirWins: ritual.wins.hunted,
      };
      const huntedCtx = {
        role: "hunted" as const,
        round: ritual.round,
        mine: huntedPicks,
        theirs: hunterPicks,
        myTells: huntedTells,
        theirTells: hunterTells,
        huntedWounded: s.hunted.wounded,
        myWins: ritual.wins.hunted,
        theirWins: ritual.wins.hunter,
      };
      // Tells show as the window opens; then both picks lock (D-51, D-76).
      const ht = hunterBot.tell(hunterCtx);
      const dt = huntedBot.tell(huntedCtx);
      const hp = hunterBot.pick(hunterCtx, dt);
      // D-85 Foresight: shown a panel the hunter did not pick, the hunted takes it.
      const dp = s.skills.foresightArmed
        ? foresightPanel(hp, rand)
        : huntedBot.pick(huntedCtx, ht);
      hunterPicks.push(hp);
      huntedPicks.push(dp);
      hunterTells.push(ht);
      huntedTells.push(dt);
      const r: { state: typeof s; outcome: PickOutcome } = resolveAttack(
        s,
        hp,
        dp,
        SIM.pickTimeS,
        cfg,
        // Each tell is that player's Angle Wheel lean (proposed rule; off unless cfg turns it on).
        { hunter: ht, hunted: dt },
      );
      s = r.state;
    }
    hunterUses += startHunterLeft - s.skills.hunterActiveLeft;
    huntedUses += startHuntedLeft - s.skills.huntedActiveLeft;
    const winner = s.winner as Role;
    rounds.push({
      round: ritual.round,
      lengthS,
      winner,
      endedAtS: Math.min(s.t, lengthS),
      tracingS,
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

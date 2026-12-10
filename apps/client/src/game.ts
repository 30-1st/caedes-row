// Caedes Row client: one practice ritual against the AI. Created by Kymarli Fisher.
// Every rule comes from @caedes/rules (BRIEF rule 8); the AI is the simulator's level bot (D-48).
// The client decides nothing that counts: practice pays no diamonds (D-87), and online play will be
// server-authoritative (D-75, D-92).
import {
  CLASSES,
  DEFAULT_CONFIG,
  PANELS,
  assignRoles,
  createRitual,
  finishTrace,
  foresightReveal,
  kitEffects,
  layConfiguration,
  mirrorTrace,
  pickConfiguration,
  pickMap,
  type MapDef,
  lineageArmor,
  openingSequence,
  pointsForTier,
  traceTimeLimitS,
  recordRoundWin,
  resolveAttack,
  startRound,
  tellClarity,
  tickChase,
  traceSucceeded,
  kitFor,
  newRitualUses,
  pressSkill,
  takeProphecy,
  type Character,
  type Look,
  type RitualUses,
  withPatch,
  type ClassId,
  type Lineage,
  type ObstacleTier,
  type TraceVerdict,
  type OpeningStep,
  type Panel,
  type PickOutcome,
  type RitualState,
  type Role,
  type RulesConfig,
  type RoundState,
  type TracePoint,
  type WeaponType,
} from "../../../packages/rules/src/index";
import { createBot, type AiLevel, type Bot } from "../../../sim/src/bots";
import { SIM } from "../../../sim/src/ritual";
import { LOOK } from "./look";
import { readCue, type CueKind } from "./readcue";

const LOOK_SLOWMO = LOOK.slowMotion;

export interface PlayerChoice {
  readonly lineage: Lineage;
  readonly classId: ClassId;
  readonly level: AiLevel;
  /** D-63, D-109, D-112: the first-time tutorial ritual, bare and short. */
  readonly tutorial?: boolean;
  /** D-84: the active and passive the player brings; empty slots take the starting skill. */
  readonly loadout?: readonly string[];
  /** D-26, D-64: the player's look from the Customization Corner (cosmetic only). */
  readonly look?: Look;
}

/**
 * D-112: the tutorial is one round of 45 s against the Easy AI, with skills and traits off for both sides
 * (D-109), so a new player reaches a real ritual within 2 minutes (D-63).
 */
export const TUTORIAL_PATCH = {
  ritual: { roundsToWin: 1 },
  timer: { firstRoundS: 45 },
} as const;

/** A player trace in progress: the points to pass, in order, and the line drawn so far (D-03, D-10). */
export interface TraceTask {
  readonly tier: ObstacleTier;
  readonly points: readonly TracePoint[];
  readonly limitS: number;
  readonly toleranceBonus: number;
  elapsedS: number;
  drawn: TracePoint[];
  done: boolean;
}

/** The open attack window as the player sees it (D-76, D-93). */
export interface PickTask {
  readonly myLean: Panel;
  /** The AI's lean, as its tell shows it (D-51); `brightness` 0 to 1. */
  readonly theirLean: Panel;
  readonly brightness: number;
  readonly flicker: number;
  readonly safe: Panel | null;
  elapsedS: number;
  myPick: Panel | null;
}

export interface Flash {
  readonly text: string;
  /** A second, smaller line: the read cue after a strike (D-108). */
  readonly sub?: string;
  leftS: number;
}

export type Phase =
  "opening" | "chase" | "pick" | "result" | "roundEnd" | "over";

const DT = 1 / 60;
// D-108: long enough to read the cue line. The result pause stops the round clock, so this is presentation only.
const RESULT_S = 1.3;
const ROUND_END_S = 2.2;
/** D-91 opening effects: how long each step shows, in seconds. Presentation only. */
const OPENING_S: Record<OpeningStep["kind"], number> = {
  wheel: 2.6,
  baptism: 2.2,
  round: 0,
};

const otherLineages = (l: Lineage): Lineage[] =>
  (["villain", "executioner", "vigilante", "heretic"] as Lineage[]).filter(
    (x) => x !== l,
  );
const classesOf = (l: Lineage): ClassId[] =>
  (Object.keys(CLASSES) as ClassId[]).filter((c) => CLASSES[c].lineage === l);

/** Spread trace points over the pop-up so a line through them reads like a route (D-03). */
function tracePoints(
  tier: ObstacleTier,
  rand: () => number,
  mirrored: boolean,
  extraPoints = 0,
): TracePoint[] {
  // Dread (D-113) adds points to the hunted's next trace.
  const n = pointsForTier(tier, rand) + extraPoints;
  const pts: TracePoint[] = [];
  for (let i = 0; i < n; i++) {
    const x = 0.15 + (0.7 * i) / Math.max(1, n - 1);
    pts.push({ x, y: 0.2 + rand() * 0.6 });
  }
  return mirrored ? mirrorTrace(pts).reverse() : pts;
}

export class Game {
  /** The rules in play: the defaults, or the dev panel's values (D-21). */
  cfg: RulesConfig;
  readonly rand: () => number;
  readonly me: Character;
  readonly them: Character;
  readonly myRole: Role;
  readonly weapon: WeaponType;
  readonly bot: Bot;
  readonly level: AiLevel;
  ritual: RitualState;
  round!: RoundState;
  phase: Phase = "opening";
  opening: OpeningStep[];
  openingLeftS = 0;
  /** The player's Angle Wheel, set during the chase (D-52); it is the lean shown at the window. */
  wheel: Panel = "center";
  trace: TraceTask | null = null;
  pick: PickTask | null = null;
  flash: Flash | null = null;
  lastOutcome: PickOutcome | null = null;
  /** D-108: reads, seen-through baits and baits fallen for, tallied for the end screen. */
  readonly reads: Record<CueKind, number> = {
    read: 0,
    sawThrough: 0,
    baited: 0,
    trusted: 0,
    guess: 0,
    fumble: 0,
    slow: 0,
  };
  /** D-21 (dev panel): how long each of the player's picks took, in real seconds. */
  readonly pickTimesS: number[] = [];
  phaseLeftS = 0;
  /**
   * Slow motion as a strike comes (Khma, greybox playtest): the chase eases to a fraction of real speed
   * as the hunter closes into range, stays slow through the pick and its result, then eases back.
   * Presentation only: the rules clock just runs slower, and the 4 s pick stays 4 real seconds (D-93, D-107).
   */
  timeScale = 1;
  /** Seconds of scaled time, for animation. */
  visualTime = 0;
  private aiLean: Panel = "center";
  private aiPick: Panel | null = null;
  private readonly mine: Panel[] = [];
  private readonly theirs: Panel[] = [];
  private readonly myLeansSeen: Panel[] = [];
  private readonly theirLeansSeen: Panel[] = [];
  private readonly aiLeans: Panel[] = [];
  /** D-56: this ritual's map; D-59: the configuration on the path this round. */
  readonly map: MapDef;
  private lastConfig: string | null = null;
  /** D-59: the round's configuration is mirrored, so trace routes run the other way. */
  private mirrored = false;
  /** Actives used and Prophecy left this ritual, kept by the shared rules (D-84, D-86). */
  private uses!: RitualUses;
  private acc = 0;
  /** D-109: the tutorial plays bare, with no skills or traits on either side. */
  readonly tutorial: boolean;
  private loadout: readonly string[] = [];
  /** The player's look, or null for the lineage's colors. */
  readonly myLook: Look | null;
  private kit(c: Character, role: Role) {
    if (this.tutorial) return kitFor(c, role, { skills: false, traits: false });
    return kitFor(c, role, c === this.me ? { loadout: this.loadout } : {});
  }

  constructor(
    choice: PlayerChoice,
    rand: () => number,
    cfg: RulesConfig = DEFAULT_CONFIG,
  ) {
    this.tutorial = choice.tutorial === true;
    this.loadout = choice.loadout ?? [];
    this.myLook = choice.look ?? null;
    this.cfg = this.tutorial ? withPatch(cfg, TUTORIAL_PATCH) : cfg;
    this.rand = rand;
    this.level = this.tutorial ? "easy" : choice.level;
    this.me = { lineage: choice.lineage, classId: choice.classId };
    // Practice matchmaking: a random opponent the one pool could pair with you (D-02, D-98).
    const options = otherLineages(choice.lineage);
    const theirLineage = options[
      Math.floor(rand() * options.length)
    ] as Lineage;
    const theirClasses = classesOf(theirLineage);
    this.them = {
      lineage: theirLineage,
      classId: theirClasses[
        Math.floor(rand() * theirClasses.length)
      ] as ClassId,
    };
    const roles = assignRoles(
      { playerId: "me", lineage: this.me.lineage },
      { playerId: "ai", lineage: this.them.lineage },
      rand,
    );
    this.myRole = roles.hunter === "me" ? "hunter" : "hunted";
    const hunter = this.myRole === "hunter" ? this.me : this.them;
    const weapon = CLASSES[hunter.classId].weapon;
    if (weapon === null) throw new Error("The hunter has no weapon.");
    this.weapon = weapon;
    this.bot = createBot(choice.level, rand);
    this.opening = openingSequence(roles, hunter.classId);
    this.openingLeftS = OPENING_S[this.opening[0]?.kind ?? "round"];
    const hunted = this.myRole === "hunted" ? this.me : this.them;
    const fx = kitEffects(
      this.kit(hunter, "hunter"),
      this.kit(hunted, "hunted"),
    );
    this.ritual = createRitual(
      this.cfg,
      fx.streakBonus ?? this.cfg.timer.huntedStreakBonus,
    );
    this.uses = newRitualUses(this.kit(hunted, "hunted"));
    this.map = pickMap(rand);
    this.startRound();
  }

  get theirRole(): Role {
    return this.myRole === "hunter" ? "hunted" : "hunter";
  }

  get hunter(): Character {
    return this.myRole === "hunter" ? this.me : this.them;
  }

  get hunted(): Character {
    return this.myRole === "hunted" ? this.me : this.them;
  }

  /** The player's active skill this ritual, or null (D-52, D-84). */
  get mySkill(): string | null {
    const fx = this.round.fx;
    return this.myRole === "hunter" ? fx.hunterActive : fx.huntedActive;
  }

  /** How far the current opening step has run, 0 to 1 (D-91 effects). */
  get openingProgress(): number {
    const kind = this.opening[0]?.kind ?? "round";
    const total = OPENING_S[kind];
    return total > 0 ? 1 - Math.max(0, this.openingLeftS) / total : 1;
  }

  get skillReady(): boolean {
    return (
      this.mySkill !== null &&
      !this.round.activeUsed[this.myRole] &&
      this.phase !== "over"
    );
  }

  /** The gap between hunter and hunted, which drives the camera and overlays together (D-50, D-53). */
  get gapM(): number {
    return this.round.huntedX - this.round.hunterX;
  }

  get rangeM(): number {
    return (
      this.cfg.combat.weapons[this.weapon].rangeM +
      (this.weapon === "mid" ? this.round.fx.midRangeBonusM : 0)
    );
  }

  private startRound(): void {
    const lengthS = this.ritual.roundLengths.at(-1) as number;
    const draw = pickConfiguration(this.map, this.lastConfig, this.rand);
    this.lastConfig = draw.configuration.id;
    this.mirrored = draw.mirrored;
    this.round = startRound(
      {
        round: this.ritual.round,
        lengthS,
        hunterWeapon: this.weapon,
        huntedArmor: lineageArmor(this.hunted.lineage),
        obstacles: layConfiguration(
          this.map,
          draw,
          this.ritual.round,
          lengthS,
          this.rand,
          this.cfg,
        ),
        hunterKit: this.kit(this.hunter, "hunter"),
        huntedKit: this.kit(this.hunted, "hunted"),
      },
      this.cfg,
    );
    this.trace = null;
    this.pick = null;
  }

  /** D-52: the skill button. */
  pressSkill(): void {
    if (!this.skillReady) return;
    const before = this.round.activeUsed[this.myRole];
    ({ state: this.round, uses: this.uses } = pressSkill(
      this.round,
      this.myRole,
      this.uses,
      this.cfg,
    ));
    if (this.round.activeUsed[this.myRole] && !before) {
      this.flash = { text: `Skill: ${this.mySkill ?? ""}`, leftS: 0.9 };
    }
  }

  /** D-52: set the Angle Wheel during the chase. */
  setWheel(p: Panel): void {
    if (this.phase === "chase") this.wheel = p;
  }

  /** D-93: lock a panel inside the 4 s window (D-107). A pick is final once made. */
  choosePanel(p: Panel): void {
    if (
      this.phase !== "pick" ||
      this.pick === null ||
      this.pick.myPick !== null
    )
      return;
    this.pick.myPick = p;
  }

  /** Add a point to the line being drawn; the trace ends when every point is passed in order. */
  drawTo(point: TracePoint): void {
    const t = this.trace;
    if (t === null || t.done) return;
    t.drawn.push(point);
    if (
      traceSucceeded(
        t.points,
        t.drawn,
        t.elapsedS,
        t.limitS,
        t.toleranceBonus,
        this.cfg,
      )
    ) {
      t.done = true;
      this.round = finishTrace(this.round, this.myRole, true);
      this.flash = { text: "Clean", leftS: 0.5 };
    }
  }

  /** Lift the finger: an unfinished line keeps its points, so the player can carry on. */
  liftPen(): void {}

  update(frameS: number): void {
    const target = this.slowMoTarget();
    const rate = target < this.timeScale ? 6 : 2.5;
    this.timeScale +=
      (target - this.timeScale) * (1 - Math.exp(-rate * frameS));
    this.visualTime += frameS * this.timeScale;
    this.acc = Math.min(this.acc + frameS, 0.25);
    while (this.acc >= DT) {
      this.step(DT);
      this.acc -= DT;
    }
  }

  private slowMoTarget(): number {
    const s = LOOK_SLOWMO;
    if (this.phase === "pick" || this.phase === "result") return s.strike;
    if (this.phase !== "chase") return 1;
    const closing =
      this.round.hunterStaggerLeftS <= 0 &&
      this.round.hunterTrace === null &&
      this.round.huntedTrace === null &&
      this.gapM - this.rangeM < s.approachM;
    return closing ? s.approach : 1;
  }

  private step(dt: number): void {
    if (this.flash) {
      this.flash.leftS -= dt;
      if (this.flash.leftS <= 0) this.flash = null;
    }
    switch (this.phase) {
      case "opening":
        this.openingLeftS -= dt;
        if (this.openingLeftS <= 0) {
          this.opening = this.opening.slice(1);
          this.openingLeftS = OPENING_S[this.opening[0]?.kind ?? "round"];
          if ((this.opening[0]?.kind ?? "round") === "round")
            this.phase = "chase";
        }
        return;
      case "chase":
        return this.stepChase(dt);
      case "pick":
        return this.stepPick(dt);
      case "result":
        this.phaseLeftS -= dt;
        if (this.phaseLeftS <= 0) this.afterResult();
        return;
      case "roundEnd":
        this.phaseLeftS -= dt;
        if (this.phaseLeftS <= 0) {
          if (this.ritual.winner !== null) this.phase = "over";
          else {
            this.startRound();
            this.phase = "chase";
          }
        }
        return;
      case "over":
        return;
    }
  }

  private judge = (
    who: Role,
    tier: ObstacleTier,
    limitS: number,
    tolerance: number,
    extraPoints = 0,
  ): boolean | TraceVerdict => {
    if (who === this.myRole) {
      // The player draws the line; it fails unless finished in time (finishTrace).
      this.trace = {
        tier,
        points: tracePoints(tier, this.rand, this.mirrored, extraPoints),
        limitS,
        toleranceBonus: tolerance,
        elapsedS: 0,
        drawn: [],
        done: false,
      };
      return false;
    }
    const wounded = who === "hunted" && this.round.hunted.wounded;
    // As in the simulator: less time or extra points (D-113) cost the AI accuracy.
    const usual = traceTimeLimitS(tier, wounded, this.cfg);
    const chance =
      this.bot.traceChance(tier, wounded, tolerance) +
      SIM.traceTimeSensitivity * (limitS / usual - 1) -
      extraPoints * SIM.extraPointPenalty;
    const success = this.rand() < Math.min(0.99, chance);
    // The AI traces at a natural pace and finishes early when it passes, as in the simulator.
    const [lo, hi] = SIM.traceFinishShare;
    return {
      success,
      finishS: success ? limitS * (lo + this.rand() * (hi - lo)) : limitS,
    };
  };

  private stepChase(dt: number): void {
    if (this.trace !== null) {
      this.trace.elapsedS += dt * this.timeScale;
      const mine =
        this.myRole === "hunter"
          ? this.round.hunterTrace
          : this.round.huntedTrace;
      if (mine === null) this.trace = null;
    }
    this.round = tickChase(
      this.round,
      dt * this.timeScale,
      this.judge,
      this.cfg,
    );
    // Reel In (D-113): the AI hunter pulls when a short pull would bring the player into range.
    if (
      this.round.phase === "chase" &&
      this.theirRole === "hunter" &&
      this.round.fx.hunterActive === "reel-in" &&
      !this.round.activeUsed.hunter
    ) {
      const beyond = this.gapM - this.rangeM;
      if (beyond > 0 && beyond <= 1.5)
        ({ state: this.round, uses: this.uses } = pressSkill(
          this.round,
          "hunter",
          this.uses,
          this.cfg,
        ));
    }
    if (this.round.phase === "pick") this.openWindow();
    else if (this.round.phase === "over") this.endRound();
  }

  private context(role: Role) {
    const forAi = role === this.theirRole;
    return {
      role,
      round: this.ritual.round,
      mine: forAi ? this.theirs : this.mine,
      theirs: forAi ? this.mine : this.theirs,
      myLeans: forAi ? this.aiLeans : this.myLeansSeen,
      theirLeans: forAi ? this.myLeansSeen : this.theirLeansSeen,
      huntedWounded: this.round.hunted.wounded,
      myWins: this.ritual.wins[role],
      theirWins: this.ritual.wins[role === "hunter" ? "hunted" : "hunter"],
    };
  }

  private openWindow(): void {
    this.trace = null;
    // The AI presses its skill button at its first window of the round, as in the simulator.
    ({ state: this.round, uses: this.uses } = pressSkill(
      this.round,
      this.theirRole,
      this.uses,
      this.cfg,
    ));
    // Prophecy (D-86) belongs to the Heretic hunted, whether that is the player or the AI.
    let prophecy: boolean;
    ({ prophecy, uses: this.uses } = takeProphecy(this.round, this.uses));

    const aiCtx = this.context(this.theirRole);
    this.aiLean = this.bot.lean(aiCtx);
    // The AI reads the player's wheel as clearly as the tells allow (D-51).
    const aiClarity = tellClarity(
      this.round,
      this.theirRole,
      this.theirRole === "hunted" && prophecy,
      this.cfg,
    );
    const seenByAi =
      this.rand() < aiClarity
        ? this.wheel
        : (PANELS[Math.floor(this.rand() * 3)] as Panel);
    const myClarity = tellClarity(
      this.round,
      this.myRole,
      this.myRole === "hunted" && prophecy,
      this.cfg,
    );
    const safe =
      this.myRole === "hunted" && this.round.armed.hunted === "foresight"
        ? foresightReveal(this.aiLean, this.rand)
        : null;
    const aiSafe =
      this.theirRole === "hunted" && this.round.armed.hunted === "foresight"
        ? foresightReveal(this.wheel, this.rand)
        : null;
    let aiPick: Panel | null = this.bot.pick(
      aiCtx,
      this.aiLean,
      seenByAi,
      aiSafe,
    );
    // A late switch can fumble the window, for the AI as in the simulator (D-38).
    if (aiPick !== this.aiLean && this.rand() < 0.1) aiPick = null;
    this.aiPick = aiPick;
    this.myLeansSeen.push(seenByAi);
    this.aiLeans.push(this.aiLean);
    // Throw Off (D-113): an AI hunted shows the player a random lean this window.
    const shownLean =
      this.myRole === "hunter" && this.round.armed.hunted === "throw-off"
        ? (PANELS[Math.floor(this.rand() * 3)] as Panel)
        : this.aiLean;
    this.pick = {
      myLean: this.wheel,
      theirLean: shownLean,
      brightness: myClarity,
      flicker: this.myRole === "hunter" ? this.round.fx.huntedTellFlicker : 0,
      safe,
      elapsedS: 0,
      myPick: null,
    };
    this.phase = "pick";
  }

  private stepPick(dt: number): void {
    const p = this.pick;
    if (p === null) return;
    p.elapsedS += dt;
    const windowS = this.cfg.pick.windowS;
    if (p.myPick === null && p.elapsedS < windowS) return;
    const myPick = p.elapsedS > windowS ? null : p.myPick;
    const hp = this.myRole === "hunter" ? myPick : this.aiPick;
    const dp = this.myRole === "hunted" ? myPick : this.aiPick;
    const r = resolveAttack(
      this.round,
      hp,
      dp,
      Math.min(p.elapsedS, windowS),
      this.cfg,
      {
        hunter: this.myRole === "hunter" ? p.myLean : this.aiLean,
        hunted: this.myRole === "hunted" ? p.myLean : this.aiLean,
      },
    );
    this.mine.push(myPick ?? p.myLean);
    this.theirs.push(this.aiPick ?? this.aiLean);
    this.theirLeansSeen.push(p.theirLean);
    this.round = r.state;
    this.lastOutcome = r.outcome;
    if (myPick !== null) this.pickTimesS.push(p.elapsedS);
    const cue = readCue(
      this.myRole,
      p.theirLean,
      this.aiPick,
      myPick,
      r.outcome,
    );
    this.reads[cue.kind]++;
    this.flash = {
      sub: cue.text,
      text:
        r.outcome === "hit"
          ? this.myRole === "hunter"
            ? "Hit!"
            : "You're hit"
          : r.outcome === "dodge"
            ? this.myRole === "hunted"
              ? "Dodged!"
              : "Missed"
            : "Whiff",
      leftS: RESULT_S,
    };
    this.phase = "result";
    this.phaseLeftS = RESULT_S;
  }

  private afterResult(): void {
    this.pick = null;
    if (this.round.phase === "over") this.endRound();
    else this.phase = "chase";
  }

  private endRound(): void {
    const winner = this.round.winner as Role;
    this.ritual = recordRoundWin(this.ritual, winner, this.cfg);
    this.flash = {
      text: winner === this.myRole ? "Round won" : "Round lost",
      leftS: ROUND_END_S,
    };
    this.trace = null;
    this.phase = "roundEnd";
    this.phaseLeftS = ROUND_END_S;
  }

  /** Who won the ritual, from the player's side. */
  get iWon(): boolean | null {
    return this.ritual.winner === null
      ? null
      : this.ritual.winner === this.myRole;
  }
}

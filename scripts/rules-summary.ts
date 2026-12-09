// Caedes Row, created by Kymarli Fisher.
// Writes docs/RULES.md, a plain-language rulebook generated from packages/rules.
// Every number below is read from the code, so the summary cannot drift from what the game does.
// Run: npm run rules:summary   (CI fails if docs/RULES.md is out of date)
import { writeFileSync } from "node:fs";
import {
  MAPS,
  CLASSES,
  DEFAULT_CONFIG as C,
  LINEAGES,
  SKILLS,
  TRAITS,
  allowedRoles,
  dodgeGapForSafety,
  dodgeSafetySeconds,
  secondsUntilInRange,
  huntedSpeed,
  lineageArmor,
  lineageWeaponTypes,
  startHuntedRound,
  takeHit,
  tierWeights,
  type ClassId,
  type WeaponType,
} from "../packages/rules/src/index";

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const round2 = (x: number) => Math.round(x * 100) / 100;
const lines: string[] = [];
const out = (s = "") => lines.push(s);

out("# Caedes Row Rulebook");
out();
out('Caedes Row is the original work of Kymarli "Khma" Fisher.');
out();
out(
  "This rulebook is generated from the shared rules code (`packages/rules`) by `npm run rules:summary`. " +
    "Do not edit it by hand. D-numbers refer to the Caedes Row Decision Tree. " +
    "Every number here is a starting value the testing phase tunes against the D-73 pass lines. " +
    "Unmarked numbers are written in a locked decision; numbers marked *starting value* were picked for testing and are in no decision yet.",
);

out();
out("## 1. The ritual");
out();
out(
  `- One against one, best of ${C.ritual.maxRounds}: the first to ${C.ritual.roundsToWin} round wins takes the ritual (D-04, D-90).`,
);
out(
  "- The hunter wins a round by taking both of the hunted's hearts. The hunted wins a round by surviving until the timer runs out (D-90).",
);
out("- Roles stay fixed for the whole ritual (D-98).");
out(
  "- Opening: the probability wheel spins only when a coin toss decides the roles, then the hunter's baptism gives the life blessing (the weapon for their class), then round 1 starts (D-91).",
);
out(`- Round 1 lasts ${C.timer.firstRoundS} s (D-33).`);
out(
  `- After a hunter win, the next round is ${C.timer.hunterWinAddS} s longer, up to ${C.timer.maxRoundS} s (D-33, D-102).`,
);
out(
  `- After a hunted win, the next round is ${C.timer.huntedWinCutS} s shorter. Back-to-back hunted wins add a ${pct(C.timer.huntedStreakBonus)} bonus ` +
    `(${round2(C.timer.huntedWinCutS * (1 + C.timer.huntedStreakBonus))} s). No round is shorter than ${C.timer.minRoundS} s. A hunter win resets the streak (D-31, A-16, D-102).`,
);

out();
out("## 2. Matchmaking and roles");
out();
out("- Everyone enters one pool; players do not choose a role (D-98).");
out("- Two players of the same lineage are never matched (D-02).");
for (const l of LINEAGES) {
  const roles = allowedRoles(l);
  out(
    `- ${cap(l)}: ${roles.length === 2 ? "can be hunter or hunted" : `always the ${roles[0]}`} (D-32).`,
  );
}
out("- When both players can play either role, a coin toss decides (D-98).");

out();
out("## 3. The hunted");
out();
out(
  `- ${C.hunted.heartsPerRound} hearts per round, reset every round (D-34, D-37). The first hit wounds; the last one kills.`,
);
out(
  `- Base speed ${C.speeds.huntedMps} m/s (D-44). Wounded: ${pct(1 - C.hunted.woundedSpeedMultiplier)} slower ` +
    `(${round2(huntedSpeed(takeHit(startHuntedRound())))} m/s with no armor) and ${pct(1 - C.hunted.woundedTraceTimeMultiplier)} less time on line traces (D-36; trace time is a *starting value*).`,
);
out(
  `- Resilience forgives ${C.hunted.freeStumblesPerRound} obstacle fail per round (D-35).`,
);
out(
  "- Armor (D-65, *starting values*): heavier armor lowers base speed slightly but absorbs part of the wounded slowdown. Only Villain (light) and Vigilante (medium) are ever hunted in armor; Executioners are never hunted and Heretics wear ritual garb (A-18).",
);
out();
out("| Armor | Base speed lost | Wounded slowdown absorbed |");
out("|---|---|---|");
for (const tier of ["none", "light", "medium", "heavy"] as const) {
  const a = C.armor[tier];
  out(
    `| ${cap(tier)} | ${pct(a.baseSpeedPenalty)} | ${pct(a.woundedSlowdownReduction)} |`,
  );
}

out();
out("## 4. The pick window and dodging");
out();
out(
  `- When the attack window opens, both players pick left, center or right within ${C.pick.windowS} s. Picks are locked before either is shown (D-76, D-93).`,
);
out(
  "- Same panel: hit, the hunted loses a heart. Different panel: dodge (D-39).",
);
out(
  "- Hunted does not pick: counts as a hit. Hunter does not pick: counts as a miss (D-38).",
);
out(
  `- Neither picks: neutral whiff. No heart lost, no distance gained, the window closes, and the hunter waits ${C.pick.whiffCooldownS} s before the next attack window (D-100).`,
);
out(
  `- Tells are always visible: the hunted sees the hunter's shadow stain, the hunter sees which way the hunted faces. As the window opens each player shows a lean, read correctly ${pct(C.tells.clarityAtWindow)} of the time (D-51, *starting value*). ` +
    "A player may switch away from their lean before the picks lock, which is a feint; a switch that misses the window loses the pick (D-38). " +
    (C.angleWheel.leanDodgeBonusM === 0 && C.angleWheel.leanHitPullM === 0
      ? "There is no bonus for following your lean (D-104, proposed)."
      : `Following your lean: a dodge lands ${C.angleWheel.leanDodgeBonusM} m farther, a hit keeps the hunted ${C.angleWheel.leanHitPullM} m closer (D-104, proposed).`),
);
out(
  `- A dodge should keep the hunted safe for about ${C.dodge.safetyTargetS} s (D-39). Safety is whichever lasts longer: the hunter's miss stagger, ` +
    `or the time to close the gap the dodge opened (at base speeds, ${round2(dodgeGapForSafety(C.speeds.hunterMps, C.speeds.huntedMps))} m past range buys ${C.dodge.safetyTargetS} s). ` +
    "Close and mid weapons get their safety from distance; long weapons get it from the reload (A-03). Safety by weapon: " +
    (["close", "mid", "long"] as const)
      .map((w) => {
        const x = C.combat.weapons[w];
        return `${w} ${round2(dodgeSafetySeconds(x.dodgeGapBeyondRangeM, x.missStaggerS, C.speeds.hunterMps, C.speeds.huntedMps))} s`;
      })
      .join(", ") +
    ".",
);
out(
  `- After any attack, hit or dodge, the hunter's weapon stagger applies and the players separate by the weapon's gap. A hit also costs a heart. ` +
    `A wounded hunted is slower, so the same gap buys less time: about ${round2(secondsUntilInRange(C.combat.weapons.mid.dodgeGapBeyondRangeM, C.speeds.hunterMps, huntedSpeed(takeHit(startHuntedRound()))))} s after a mid-weapon hit. ` +
    "There is no speed boost for the hunter after a hit (D-101).",
);

out();
out("## 5. Weapons and the hunter");
out();
out(
  "Weapons are used only when hunting (D-46). Ranges, window conditions, miss staggers and dodge gaps are all starting values (D-89, A-03).",
);
out();
out(
  "| Weapon | Range | Window opens when | Miss stagger | Dodge lands this far past range |",
);
out("|---|---|---|---|---|");
for (const w of ["close", "mid", "long"] as WeaponType[]) {
  const s = C.combat.weapons[w];
  const cond = [
    s.dwellS > 0 ? `hunted in range ${s.dwellS} s` : null,
    s.needsClearLine ? "clear line" : null,
    s.aimS > 0 ? `lock on in range, then ${s.aimS} s of aim` : null,
  ]
    .filter(Boolean)
    .join(", ");
  out(
    `| ${cap(w)} | ${s.rangeM} m | ${cond || "in range"} | ${s.missStaggerS} s | ${s.dodgeGapBeyondRangeM} m |`,
  );
}
out();
for (const l of LINEAGES) {
  const types = lineageWeaponTypes(l);
  out(
    `- ${cap(l)}: weapons ${types.length ? types.join(" and ") : "none"}; armor ${lineageArmor(l) === "none" ? "ritual garb only" : lineageArmor(l)} (D-46).`,
  );
}
out(
  `- Hunter base speed ${C.speeds.hunterMps} m/s (D-44), climbing up to ${pct(C.combat.hunterHeatMaxBonus)} by the end of a round (D-36, *starting value*).`,
);
out(
  `- After a miss: ${pct(1 - C.combat.missSlowMultiplier)} slower for ${C.combat.missSlowS} s (D-36).`,
);
out(
  `- While aiming a long weapon: speed x${C.combat.aimSlowMultiplier} (D-89, *starting value*). The aim locks on within range and holds while the line stays clear, so the shot still fires as the hunted pulls a little away (D-89).`,
);
out(
  `- Failed obstacle: hunter at x${C.combat.hunterStumbleMultiplier} speed for ${C.combat.hunterStumbleS} s (D-36); ` +
    `hunted at x${C.combat.huntedStumbleMultiplier} for ${C.combat.huntedStumbleS} s (D-36, *starting value*).`,
);

out();
out("## 6. Obstacles");
out();
out(
  "Both roles face obstacles (D-40). Each is a timed pop-up: trace a line through its points, in order, before time runs out (D-03, D-10).",
);
out(
  `- Each round the hunted starts ${C.round.startGapM} m ahead (*starting value*). Each ritual is on a random map (D-56): ${MAPS.map((m) => m.name).join(" or ")}. Each map has ${MAPS[0]?.configurations.length} designed obstacle configurations; a new one is drawn every round and mirrored half the time. Each fixes where obstacles go and each spot's tier, about 70 m apart in the calm first half and 45 m in the dense second half; in later rounds a spot steps up one tier up to ${C.obstacles.laterRoundTierUpChance * 100}% of the time (D-55, D-59, *starting values*).`,
);
out(
  "- An obstacle the hunted has passed and the hunter has not blocks the line for mid and long weapons (D-89). The pick window never opens during a trace.",
);
out();
out("| Tier | Points | Time |");
out("|---|---|---|");
for (const t of ["simple", "medium", "complex"] as const) {
  const x = C.obstacles.tiers[t];
  out(
    `| ${cap(t)} | ${x.minPoints === x.maxPoints ? x.minPoints : `${x.minPoints} or ${x.maxPoints}`} | ${x.timeS} s |`,
  );
}
out();
const w1 = tierWeights(1);
const w5 = tierWeights(C.ritual.maxRounds);
out(
  `- Tier odds shift toward harder obstacles: round 1 is ${pct(w1.simple)} simple, ${pct(w1.medium)} medium, ${pct(w1.complex)} complex; ` +
    `round ${C.ritual.maxRounds} is ${pct(w5.simple)}, ${pct(w5.medium)}, ${pct(w5.complex)} (D-55, *starting values*).`,
);
out(
  `- A trace must pass within ${pct(C.obstacles.traceToleranceNorm)} of the screen of each point (*starting value*).`,
);
out(
  `- Both players slow to x${C.obstacles.tracingSpeedMultiplier} speed while tracing but keep moving (D-42, *starting value*).`,
);
out("- Each obstacle configuration can be mirrored left to right (D-59).");

out();
out("## 7. Classes, skills and traits");
out();
out(
  "Each player brings 1 unlocked active and 1 unlocked passive skill from their class, for the role they play (D-52, D-84). A slot may stay empty, since a new character owns only its free first skill. Skill numbers are starting values.",
);
out();
out("| Class | Lineage | Weapon | Skill | Type | Role | Effect |");
out("|---|---|---|---|---|---|---|");
for (const s of SKILLS) {
  const c = CLASSES[s.classId as ClassId];
  out(
    `| ${c.name} | ${cap(c.lineage)} | ${c.weapon ? cap(c.weapon) : "None"} | ${s.name} | ${cap(s.kind)} | ${cap(s.role)} | ${s.summary} |`,
  );
}
out();
out(
  "The other 16 skills (2 per class) are drafted in production for Khma's approval (D-85).",
);
out();
out(
  "- Each active skill can be used once per round with the skill button (D-52, *starting value*). Interpretations pending Khma: Foresight shows one panel the hunter is not leaning toward; Prophecy is one fully clear read of the hunter's lean, once per ritual, on a pick that can end the round; Snare drops a net just ahead of where the hunted lands after a dodge.",
);
for (const l of LINEAGES)
  out(`- ${cap(l)} trait, ${TRAITS[l].name}: ${TRAITS[l].summary} (D-86).`);
out(
  `- Villain's bleed trail: after a Villain's hit the hunted runs ${pct(1 - (TRAITS.villain.effect.bleedSlowMultiplier ?? 1))} slower for ${TRAITS.villain.effect.bleedTrailS} s, and the trail shows on screen; Fever Sight makes it last longer (D-103). ` +
    `As hunted, a hit taken slows the hunter ${pct(1 - (TRAITS.villain.effect.hitSlowsHunterMultiplier ?? 1))} for ${TRAITS.villain.effect.hitSlowsHunterS} s (A-02, *starting value*).`,
);

out();
out("## 8. Diamonds");
out();
const e = C.economy;
out(
  `- Ranked: +${e.earnings.rankedWin} per win, +${e.earnings.rankedLoss} per loss, +${e.earnings.firstWinOfDay} for the first win of the day. ` +
    `Practice against the AI pays ${e.earnings.practice} (D-87, D-88, D-99). Diamonds are never sold (D-12).`,
);
out(
  `- New lineage: ${e.prices.lineage}. Skills: first one free, then ${e.prices.skills.slice(1).join(", ")}. Classes: free (D-30, D-88, A-06).`,
);
out(
  `- Cosmetics: eye and hair color free, tattoos ${e.prices.tattoo} each, hair styles ${e.prices.hairStyle} each, accessories ${e.prices.accessory} each, ` +
    `outfits ${e.prices.outfit} each, armor sets ${e.prices.armorSet} each (D-88).`,
);
out(
  `- Up to ${e.roster.charactersPerLineage} characters per lineage; the second needs ${e.roster.skillsForSecondCharacter} skills unlocked on the first. The second character is free and takes the lineage's other class; a class is permanent once picked (D-24, D-29, D-84).`,
);

writeFileSync(
  new URL("../docs/RULES.md", import.meta.url),
  lines.join("\n") + "\n",
);
console.log("Wrote docs/RULES.md");

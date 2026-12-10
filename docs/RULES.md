# Caedes Row Rulebook

Caedes Row is the original work of Kymarli "Khma" Fisher.

This rulebook is generated from the shared rules code (`packages/rules`) by `npm run rules:summary`. Do not edit it by hand. D-numbers refer to the Caedes Row Decision Tree. Every number here is a starting value the testing phase tunes against the D-73 pass lines. Unmarked numbers are written in a locked decision; numbers marked *starting value* were picked for testing and are in no decision yet.

## 1. The ritual

- One against one, best of 5: the first to 3 round wins takes the ritual (D-04, D-90).
- The hunter wins a round by taking both of the hunted's hearts. The hunted wins a round by surviving until the timer runs out (D-90).
- Roles stay fixed for the whole ritual (D-98).
- Opening: the probability wheel spins only when a coin toss decides the roles, then the hunter's baptism gives the life blessing (the weapon for their class), then round 1 starts (D-91).
- Round 1 lasts 60 s (D-33).
- After a hunter win, the next round is 8 s longer, up to 90 s (D-33, D-102).
- After a hunted win, the next round is 4 s shorter. Back-to-back hunted wins add a 60% bonus (6.4 s). No round is shorter than 30 s. A hunter win resets the streak (D-31, A-16, D-102).

## 2. Matchmaking and roles

- Everyone enters one pool; players do not choose a role (D-98).
- Two players of the same lineage are never matched (D-02).
- Villain: can be hunter or hunted (D-32).
- Executioner: always the hunter (D-32).
- Vigilante: can be hunter or hunted (D-32).
- Heretic: always the hunted (D-32).
- When both players can play either role, a coin toss decides (D-98).

## 3. The hunted

- 2 hearts per round, reset every round (D-34, D-37). The first hit wounds; the last one kills.
- Base speed 6.5 m/s (D-44). Wounded: 10% slower (5.85 m/s with no armor) and 15% less time on line traces (D-36; trace time is a *starting value*).
- Resilience forgives 1 obstacle fail per round (D-35).
- Armor (D-65, *starting values*): heavier armor lowers base speed slightly but absorbs part of the wounded slowdown. Only Villain (light) and Vigilante (medium) are ever hunted in armor; Executioners are never hunted and Heretics wear ritual garb (A-18).

| Armor | Base speed lost | Wounded slowdown absorbed |
|---|---|---|
| None | 0% | 0% |
| Light | 0.5% | 25% |
| Medium | 1% | 50% |
| Heavy | 1.5% | 75% |

## 4. The pick window and dodging

- When the attack window opens, both players pick left, center or right within 4 s. Picks are locked before either is shown (D-76, D-93).
- Same panel: hit, the hunted loses a heart. Different panel: dodge (D-39).
- Hunted does not pick: counts as a hit. Hunter does not pick: counts as a miss (D-38).
- Neither picks: neutral whiff. No heart lost, no distance gained, the window closes, and the hunter waits 2 s before the next attack window (D-100).
- Tells are always visible: the hunted sees the hunter's shadow stain, the hunter sees which way the hunted faces. As the window opens each player shows a lean, read correctly 55% of the time (D-51, *starting value*). A player may switch away from their lean before the picks lock, which is a feint; a switch that misses the window loses the pick (D-38). There is no bonus for following your lean (D-104, proposed).
- A dodge should keep the hunted safe for about 10 s (D-39). Safety is whichever lasts longer: the hunter's miss stagger, or the time to close the gap the dodge opened (at base speeds, 5 m past range buys 10 s). Close and mid weapons get their safety from distance; long weapons get it from the reload (A-03). Safety by weapon: close 10 s, mid 11 s, long 10 s.
- After any attack, hit or dodge, the hunter's weapon stagger applies and the players separate by the weapon's gap. A hit also costs a heart. A wounded hunted is slower, so the same gap buys less time: about 4.78 s after a mid-weapon hit. There is no speed boost for the hunter after a hit (D-101).

## 5. Weapons and the hunter

Weapons are used only when hunting (D-46). Ranges, window conditions, miss staggers and dodge gaps are all starting values (D-89, A-03).

| Weapon | Range | Window opens when | Miss stagger | Dodge lands this far past range |
|---|---|---|---|---|
| Close | 2 m | hunted in range 0.3 s | 1.5 s | 5 m |
| Mid | 5 m | clear line | 2 s | 5.5 m |
| Long | 10 m | clear line, lock on in range, then 1 s of aim | 10 s | 2 m |

- Villain: weapons mid and long; armor light (D-46).
- Executioner: weapons close and mid; armor heavy (D-46).
- Vigilante: weapons close and mid; armor medium (D-46).
- Heretic: weapons none; armor ritual garb only (D-46).
- Hunter base speed 7 m/s (D-44), climbing up to 5% by the end of a round (D-36, *starting value*).
- After a miss: 20% slower for 1 s (D-36).
- While aiming a long weapon: speed x0.5 (D-89, *starting value*). The aim locks on within range and holds while the line stays clear, so the shot still fires as the hunted pulls a little away (D-89).
- Failed obstacle: hunter at x0.5 speed for 1.5 s (D-36); hunted at x0.5 for 1 s (D-36, *starting value*).

## 6. Obstacles

Both roles face obstacles (D-40). Each is a timed pop-up: trace a line through its points, in order, before time runs out (D-03, D-10).
- Each round the hunted starts 14.5 m ahead (*starting value*). Each ritual is on a random map (D-56): Mareth or Ossaru coast. Each map has 4 designed obstacle configurations; a new one is drawn every round and mirrored half the time. Each fixes where obstacles go and each spot's tier, about 70 m apart in the calm first half and 45 m in the dense second half; in later rounds a spot steps up one tier up to 40% of the time (D-55, D-59, *starting values*).
- An obstacle the hunted has passed and the hunter has not blocks the line for mid and long weapons (D-89). The pick window never opens during a trace.

| Tier | Points | Time |
|---|---|---|
| Simple | 3 | 3 s |
| Medium | 4 | 3.5 s |
| Complex | 5 or 6 | 4 s |

- Tier odds shift toward harder obstacles: round 1 is 60% simple, 30% medium, 10% complex; round 5 is 20%, 40%, 40% (D-55, *starting values*).
- A trace must pass within 12% of the screen of each point (*starting value*).
- Both players slow to x0.6 speed while tracing but keep moving (D-42, *starting value*).
- Each obstacle configuration can be mirrored left to right (D-59).

## 7. Classes, skills and traits

Each player brings 1 unlocked active and 1 unlocked passive skill from their class, for the role they play (D-52, D-84). A slot may stay empty, since a new character owns only its free first skill. Skill numbers are starting values.

| Class | Lineage | Weapon | Skill | Type | Role | Effect |
|---|---|---|---|---|---|---|
| Headsman | Executioner | Close | Relentless | Passive | Hunter | Shorter miss stagger |
| Headsman | Executioner | Close | Execution Mark | Active | Hunter | The next attack window opens from a little farther away |
| Chainbearer | Executioner | Mid | Drag | Active | Hunter | A hit also pulls the hunted closer |
| Chainbearer | Executioner | Mid | Iron Grip | Passive | Hunter | Mid attacks pass one obstacle |
| Plaguebringer | Villain | Long | Miasma | Active | Hunter | The hunted's next obstacle trace gets less time |
| Plaguebringer | Villain | Long | Fever Sight | Passive | Hunter | The bleed trail lasts longer |
| Hookhand | Villain | Mid | Snag | Active | Hunter | The hunted's next dodge gains less distance |
| Hookhand | Villain | Mid | Slip the Hook | Active | Hunted | One free reposition after a dodge |
| Enforcer | Vigilante | Close | Crackdown | Active | Hunter | The hunted's head-angle tell shows brighter for 5 s |
| Enforcer | Vigilante | Close | Brace | Passive | Hunted | Softer wounded state |
| Netcaster | Vigilante | Mid | Snare | Active | Hunter | Drops a net obstacle ahead of the hunted |
| Netcaster | Vigilante | Mid | Cut Loose | Passive | Hunted | Faster recovery from stumbles |
| Prophet | Heretic | None | Foresight | Active | Hunted | Rules out one panel, once per ritual |
| Prophet | Heretic | None | Doubt | Passive | Hunted | The head-angle tell flickers now and then, so the hunter reads it less reliably |
| Martyr | Heretic | None | Third Wind | Passive | Hunted | Back-to-back streak bonus rises from 60% to 125% (A-01) |
| Martyr | Heretic | None | Blood Price | Active | Hunted | Losing a heart triggers a short speed burst |
| Headsman | Executioner | Close | Dread | Active | Hunter | The hunted's next trace gains 1 extra point |
| Headsman | Executioner | Close | Patient Blade | Passive | Hunter | On the window right after a dodge, the hunted's lean shows 15% clearer |
| Chainbearer | Executioner | Mid | Reel In | Active | Hunter | Pulls the hunted 1.5 m closer at once; only usable out of attack range |
| Chainbearer | Executioner | Mid | Long Links | Passive | Hunter | Mid range reaches 0.5 m farther |
| Plaguebringer | Villain | Long | Plague Cloud | Active | Hunted | The hunter's next trace gets 20% less time |
| Plaguebringer | Villain | Long | Carrier | Passive | Hunted | After any strike, the hunter's stagger lasts 0.5 s longer |
| Hookhand | Villain | Mid | Barbed Hook | Passive | Hunter | A hit opens 1 m less gap, so the next strike comes sooner |
| Hookhand | Villain | Mid | Slick | Passive | Hunted | The second failed trace each round is forgiven too |
| Enforcer | Vigilante | Close | Pursuit | Passive | Hunter | When the hunted fails a trace, the hunter runs 5% faster for 3 s |
| Enforcer | Vigilante | Close | Sidestep | Active | Hunted | The next dodge opens 1.5 m more gap |
| Netcaster | Vigilante | Mid | Tangle | Passive | Hunter | A hunted who fails a trace stays slowed 0.5 s longer |
| Netcaster | Vigilante | Mid | Throw Off | Active | Hunted | For the next window, the hunter sees a random lean instead of the real one |
| Prophet | Heretic | None | Omen | Active | Hunted | For the next window, the hunter's tell shows at full clarity; once per ritual |
| Prophet | Heretic | None | Faithful | Passive | Hunted | The first trace each round gets 15% more time |
| Martyr | Heretic | None | Penance | Active | Hunted | The next hit still costs a heart, but opens 2 m more gap |
| Martyr | Heretic | None | Martyr's Calm | Passive | Hunted | While wounded, traces keep their full time |

The other 16 skills (2 per class) are drafted in production for Khma's approval (D-85).

- Each active skill can be used once per round with the skill button (D-52, *starting value*). Interpretations pending Khma: Foresight shows one panel the hunter is not leaning toward; Prophecy is one fully clear read of the hunter's lean, once per ritual, on a pick that can end the round; Snare drops a net just ahead of where the hunted lands after a dodge.
- Villain trait, Plague Blood: As hunter, hits leave a bleed trail; as hunted, a hit taken slows the hunter for 1 s (D-86).
- Executioner trait, Preservation: Stumbles wear off faster (D-86).
- Vigilante trait, Road Sense: Line traces are more forgiving (D-86).
- Heretic trait, Prophecy: Once per ritual, the hunter's tell at full brightness for one pick (D-86).
- Villain's bleed trail: after a Villain's hit the hunted runs 5% slower for 3 s, and the trail shows on screen; Fever Sight makes it last longer (D-103). As hunted, a hit taken slows the hunter 20% for 1 s (A-02, *starting value*).

## 8. Diamonds

- Ranked: +15 per win, +5 per loss, +10 for the first win of the day. Practice against the AI pays 0 (D-87, D-88, D-99). Diamonds are never sold (D-12).
- New lineage: 1500. Skills: first one free, then 200, 300, 400. Classes: free (D-30, D-88, A-06).
- Cosmetics: eye and hair color free, tattoos 50 each, hair styles 100 each, accessories 150 each, outfits 300 each, armor sets 400 each (D-88).
- Up to 2 characters per lineage; the second needs 3 skills unlocked on the first. The second character is free and takes the lineage's other class; a class is permanent once picked (D-24, D-29, D-84).

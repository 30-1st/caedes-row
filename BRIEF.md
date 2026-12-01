# Caedes Row Agent Brief

Caedes Row is the original work of Kymarli "Khma" Fisher. Khma is the author of the game, its design doc, every decision and this brief. Claude Code and its agents are tools Khma uses to build it.

## Sources of truth

1. **Caedes Row Decision Tree**: https://claude.ai/artifact/SZ5D1FM1tsASfXQyXp1Y74
   Every locked decision (D-01 to D-93), the audit, the ritual rules, weapons, classes, skills, traits, penalties, pricing, maps, lore and budget.
2. **Caedes Row Production Roadmap**: https://claude.ai/artifact/T3sYDFQQkRDEZRbxDDRS3j
   The 9 phases, their tasks, owners and gates.

If this brief, the code and those two docs disagree, the Decision Tree wins. If the Decision Tree is silent, stop and ask Khma.

## Design pillars

- **Simple actions, heavy thinking (D-08).** Skill-based gambling. Players condition each other early and break the pattern later. Keeping your wits under pressure should beat luck.
- **Simple and addictive over industry-grade (D-72).** When a choice is between polish and simplicity, pick simplicity unless it hurts how the game feels.

## Glossary (D-60, D-61, D-62)

| Term | Meaning |
|---|---|
| Ritual | The whole best-of-5 match |
| Round | One timed chase |
| Lineage | Player-facing word for ancestry; genetics is the system behind it |
| Class | A path inside a lineage's skill chart |
| Shikari / Shikar | Stylized titles for the hunter / the hunted |
| Units | Metric everywhere |

## Rules every agent follows

1. **Never change a locked decision.** Cite the D-number for every rule you implement. If something is missing or conflicts, stop and ask Khma.
2. **Branch and pull request.** Work on your own branch named `<agent>/<short-task>`. Open a pull request using the template. Nothing merges until checks pass and Khma approves.
3. **Khma is the author.** Every commit is authored as Khma. Never add Co-Authored-By, Claude-Session or "Generated with" lines. The commit-msg hook strips them as a safety net.
4. **Assets wait for sign-off.** No asset enters the game until Khma approves it in the review queue, and every asset has an entry in `assets/LOG.md`.
5. **Run on demand.** Agents run only when Khma starts a task. Nothing runs on a schedule except the infrastructure keep-alive.
6. **Security first.** No secrets in the repo; use `.env` (never committed) and `.env.example`. Only the game server writes diamonds, ratings and ritual results (D-92). The client is never trusted.
7. **Performance budget (D-22).** 60 fps on Khma's phone, 3,000 to 5,000 triangles per character, under 100 draw calls, baked lighting.
8. **Shared rules.** All game rules live in `packages/rules`. The client, server, simulator and AI import it. Never copy rule logic anywhere else.

## Repo map

| Path | Owner | Phase |
|---|---|---|
| `packages/rules` | Rules Engineer | 1 |
| `sim` | Balance Analyst | 2 |
| `analysis` (Python) | Balance Analyst | 2 |
| `apps/client` | Client Engineer | 3 |
| `assets` | Asset Pipeline | 4 |
| `apps/server` | Netcode Engineer | 6 |
| `docs/eval-journal` | Balance Analyst | 2, 7 |

## Done means

A task is done when its tests pass, its pull request names the decisions it implements, the roadmap task it belongs to is referenced, and Khma has approved it.

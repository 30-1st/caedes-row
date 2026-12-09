// Caedes Row client: the read cue after each strike. Created by Kymarli Fisher.
// D-108 (Khma, after the greybox playtests): a short line under the hit or dodge says whether the player
// won or lost the exchange on a read, so outplaying someone feels like outplaying them and not like luck.
// Presentation only: it reads the leans and picks the rules already used (D-51, D-104) and changes nothing.
import type {
  Panel,
  PickOutcome,
  Role,
} from "../../../packages/rules/src/index";

export type CueKind =
  | "read" // the tell was honest, the player trusted it and won
  | "sawThrough" // the opponent switched late, the player saw it coming and won
  | "baited" // the opponent switched late and the player fell for it
  | "trusted" // the tell was honest, the player doubted it and lost
  | "guess" // won or lost on something the tell could not have told them
  | "fumble" // the opponent's late switch missed the window
  | "slow"; // the player made no pick in time

export interface ReadCue {
  readonly kind: CueKind;
  readonly text: string;
}

const TEXT: Record<CueKind, string> = {
  read: "You read the lean",
  sawThrough: "You saw through the bait",
  baited: "Baited: they switched late",
  trusted: "The lean was honest",
  guess: "A guess",
  fumble: "They fumbled the switch",
  slow: "Too slow to pick",
};

/**
 * Classify one strike from the player's side. `theirLean` is the lean the player saw (the shadow stain or
 * the head angle); `theirPick` is the panel the opponent locked (null when a late switch missed the window).
 * A hunter wins by matching the hunted's panel; a hunted wins by not matching the hunter's.
 */
export function readCue(
  myRole: Role,
  theirLean: Panel,
  theirPick: Panel | null,
  myPick: Panel | null,
  outcome: PickOutcome,
): ReadCue {
  const cue = (kind: CueKind): ReadCue => ({ kind, text: TEXT[kind] });
  if (myPick === null) return cue("slow");
  if (theirPick === null) return cue("fumble");
  const won = myRole === "hunter" ? outcome === "hit" : outcome === "dodge";
  // What the tell told the player to do, and whether they did it.
  const wouldBeatLean =
    myRole === "hunter" ? myPick === theirLean : myPick !== theirLean;
  const honest = theirPick === theirLean;
  if (honest) return cue(won ? "read" : "trusted");
  // A late switch: the player either read it (won by going against the lean) or followed the lean into it.
  if (won) return cue(wouldBeatLean ? "guess" : "sawThrough");
  return cue(wouldBeatLean ? "baited" : "guess");
}

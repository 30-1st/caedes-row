// Caedes Row client: tests for the read cue (D-108). Created by Kymarli Fisher.
import { describe, expect, it } from "vitest";
import { readCue } from "./readcue";

describe("read cue after a strike (D-108)", () => {
  it("an honest lean that the player trusts and wins on is a read", () => {
    expect(readCue("hunter", "left", "left", "left", "hit").kind).toBe("read");
    expect(readCue("hunted", "left", "left", "right", "dodge").kind).toBe(
      "read",
    );
  });

  it("an honest lean the player doubts and loses on says the lean was honest", () => {
    expect(readCue("hunter", "left", "left", "right", "dodge").kind).toBe(
      "trusted",
    );
    expect(readCue("hunted", "left", "left", "left", "hit").kind).toBe(
      "trusted",
    );
  });

  it("a late switch the player sees coming is seeing through the bait", () => {
    // The hunted leaned left and switched right; the hunter struck right.
    expect(readCue("hunter", "left", "right", "right", "hit").kind).toBe(
      "sawThrough",
    );
    // The hunter leaned left and switched right; the hunted stayed on the lean.
    expect(readCue("hunted", "left", "right", "left", "dodge").kind).toBe(
      "sawThrough",
    );
  });

  it("following the lean into a late switch is being baited", () => {
    expect(readCue("hunter", "left", "right", "left", "dodge").kind).toBe(
      "baited",
    );
    expect(readCue("hunted", "left", "right", "right", "hit").kind).toBe(
      "baited",
    );
  });

  it("a third-panel outcome against a switch is a guess", () => {
    expect(readCue("hunted", "left", "right", "center", "dodge").kind).toBe(
      "guess",
    );
    expect(readCue("hunter", "left", "right", "center", "dodge").kind).toBe(
      "guess",
    );
  });

  it("no pick, or a fumbled switch, says so", () => {
    expect(readCue("hunter", "left", "left", null, "whiff").kind).toBe("slow");
    expect(readCue("hunted", "left", null, "right", "whiff").kind).toBe(
      "fumble",
    );
  });
});

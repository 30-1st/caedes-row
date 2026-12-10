// Caedes Row client: look settings. Created by Kymarli Fisher.
// Every visual setting lives here, never hard-coded, so Khma can tune it (D-21). The in-game dev panel
// (devpanel.ts, opened with ?dev=1) edits these values live.
export const LOOK = {
  /** D-50: reduce-motion setting softens the camera's movement. */
  reduceMotion: false,
  camera: {
    /** D-106 close anchor: how far behind the hunter (or in front of the hunted) and how high. */
    closeBack: 5,
    closeHeight: 1.9,
    closeLookHeight: 1,
    /** Where the close view aims: this share of the gap toward the other runner, plus a little. */
    closeLookShare: 0.45,
    closeLookAhead: 0.5,
    /** The close view frames the other runner up to this gap. */
    maxFramedGapM: 16,
    /** D-106 ceiling anchor: height grows with the gap so both runners and the path stay in view. */
    ceilingMinHeight: 12,
    ceilingBaseM: 9,
    ceilingPerGapM: 0.85,
    /** How far behind the player's side the ceiling camera sits, per metre of height (0.55: about 60 degrees down). */
    ceilingSetBack: 0.55,
    /** Shifts the ceiling view toward the player's own runner (negative) so it never leaves the frame. */
    ceilingLead: -2,
    /** How far past attack range the gap must grow before the camera is fully at the ceiling. */
    wideAtGapBeyondRangeM: 8,
    /** Higher is snappier; it never cuts. */
    smoothing: 2.2,
  },

  /** Slow motion as a strike comes (presentation only). */
  slowMotion: {
    /** Starts when the hunter is this close to attack range and free to attack. */
    approachM: 2.5,
    /** Speed while closing in, and during the pick and its result. */
    approach: 0.45,
    strike: 0.3,
  },
  overlays: {
    /** D-53: strongest overlay opacity when the hunter is at attack range. */
    maxOpacity: 0.85,
  },
  /**
   * The Caedes Row Style Guide (D-21): night-city bases with one neon per lineage, a night look per map,
   * and Dead by Daylight's red stain for the hunter's tell. Placeholder runners use these until the art.
   */
  style: {
    lineages: {
      villain: { base: 0x5a1218, accent: 0x7cff4f },
      executioner: { base: 0x6b3a22, accent: 0xff7a1a },
      vigilante: { base: 0x34506e, accent: 0x22e3ff },
      heretic: { base: 0xd8d2c4, accent: 0xf2d27a },
    },
    maps: {
      mareth: { sky: 0x0e1a22, path: 0x2b3238, line: 0xffd400 },
      "ossaru-coast": { sky: 0x191712, path: 0x2a2620, line: 0xff3ea5 },
    },
    stainEdge: 0xff2a3d,
  },
};

// Caedes Row client: look settings. Created by Kymarli Fisher.
// Every visual setting lives here, never hard-coded, so Khma can tune it (D-21). The in-game dev panel
// with live sliders comes next in Phase 3 and edits these values.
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
};

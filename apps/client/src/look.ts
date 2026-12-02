// Caedes Row client: look settings. Created by Kymarli Fisher.
// Every visual setting lives here, never hard-coded, so Khma can tune it (D-21). The in-game dev panel
// with live sliders comes next in Phase 3 and edits these values.
export const LOOK = {
  /** D-50: reduce-motion setting softens the camera's movement. */
  reduceMotion: false,
  camera: {
    /** Close Frontal: low, ahead of the hunted, facing the runners. */
    closeHeight: 1.4,
    closeAhead: 5.5,
    /** Sky Wide: high, behind and above, angled down. */
    wideHeight: 13,
    wideBehind: 9,
    /** How far past attack range the gap must grow before the camera is fully wide. */
    wideAtGapBeyondRangeM: 9,
    /** Higher is snappier; it never cuts. */
    smoothing: 3,
  },
  overlays: {
    /** D-53: strongest overlay opacity when the hunter is at attack range. */
    maxOpacity: 0.55,
  },
};

// Sunset Ridge Grand Prix — every tuning number and colour in one place.
// The world is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const WORLD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A race is this many laps of the Sunset Ridge circuit. */
export const LAPS = 3;

/** Track half-width in world units; the asphalt is twice this wide. */
export const TRACK_HALF = 52;

/**
 * The circuit's control points (Catmull-Rom spline). The shape is the point:
 * a long start/finish straight along the bottom, a tight hairpin at the
 * left, a climbing S through the top-right, and a fast kink back down.
 * x grows right, y grows down; the loop is driven counter-clockwise.
 */
export const CONTROL_POINTS = [
  { x: 300, y: 618 },
  { x: 560, y: 622 },
  { x: 830, y: 620 },
  { x: 1010, y: 600 },
  { x: 1108, y: 520 },
  { x: 1128, y: 418 },
  { x: 1062, y: 330 },
  { x: 952, y: 282 },
  { x: 858, y: 316 },
  { x: 786, y: 372 },
  { x: 712, y: 296 },
  { x: 596, y: 258 },
  { x: 470, y: 272 },
  { x: 372, y: 330 },
  { x: 308, y: 428 },
  { x: 236, y: 470 },
  { x: 158, y: 500 },
  { x: 118, y: 566 },
  { x: 158, y: 628 },
  { x: 220, y: 636 },
];

/** How many samples the spline is baked into (the racing line's resolution). */
export const TRACK_SAMPLES = 1400;

/** Car tuning: lengths in world units, speeds in units per second. */
export const CAR = {
  length: 30,
  width: 16,
  maxSpeed: 330,
  reverseSpeed: 90,
  accel: 260,
  brake: 480,
  offTrackAccel: 110,
  offTrackMax: 150,
  drag: 0.55,
  grip: 3.4,
  steerRate: 2.9,
  wallBounce: 0.45,
};

/** The four cars: the player (amber) and three rivals, each a colour and a pace. */
export const RACERS = [
  { name: 'YOU', colour: '#f5a623', dark: '#b97a0e', pace: 1.0, shape: 'f1' },
  { name: 'MARA', colour: '#e5484d', dark: '#a32e32', pace: 0.965, shape: 'gt' },
  { name: 'JUNO', colour: '#3e9bff', dark: '#2260b0', pace: 0.94, shape: 'f1' },
  { name: 'KITO', colour: '#43c465', dark: '#227a3a', pace: 0.915, shape: 'gt' },
];

/** Rubber-banding: how much an AI's target speed bends toward the player's pace. */
export const RUBBER_BAND = 0.16;

/** Skid marks live this long, in seconds, before fading out. */
export const SKID_LIFE = 6;

export const PALETTE = {
  grassLight: '#5d9b4a',
  grassDark: '#548c43',
  asphalt: '#3c3f46',
  asphaltEdge: '#e8e8e8',
  curbRed: '#d43d2f',
  curbWhite: '#f2f0e6',
  startWhite: '#f5f5f5',
  startBlack: '#1a1a1a',
  sand: '#c9b078',
  water: '#4a90c2',
  tree: '#2f6b2a',
  treeDark: '#265623',
  standRoof: '#c94f43',
  standWall: '#e8ddc8',
  hudPanel: 'rgba(12, 16, 24, 0.72)',
  hudText: '#f4f6f8',
  hudMuted: '#9aa5b1',
  hudAmber: '#f5a623',
  titleShade: 'rgba(8, 12, 20, 0.66)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total race time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-ridge.best-ms';

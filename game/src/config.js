// Sunset Ridge Grand Prix — every tuning number and colour in one place.
// The world is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const WORLD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A race is this many laps of the Sunset Ridge circuit. */
export const LAPS = 3;
export const SESSION_SECONDS = { race: 125, qualifying: 55, grandPrix: 235 };
export const STEERING = { turn: 3, release: 6, counter: 1.85, wallRetention: .85 };

/** Track half-width in world units; the asphalt is twice this wide. */
export const TRACK_HALF = 39;
export const CIRCUIT_SCALE = 2.5;
export const GRID_SPACING = 33;
export const GRAND_PRIX_LAPS = 6;
export const DRIFT_TIERS = [
  {hold:.32, seconds:.72, power:1.13, color:'#75ccff',name:'BLUE'},
  {hold:.88, seconds:1.18, power:1.24, color:'#ffa54f',name:'ORANGE'},
  {hold:1.52, seconds:1.84, power:1.36, color:'#db9aff',name:'VIOLET'}
];
export const MEDAL_LAPS={ridge:[24.8,26.6,29.2],desert:[25.7,27.6,30.1],neon:[26.4,28.4,31.0]};
// Compensate chassis and racing-line differences on each circuit.
export const PACE_TRIM={ridge:[.01,-.39,-.04,-.31,.05,-.28,-.08],desert:[.10,-.23,-.03,-.23,.04,-.19,-.03],neon:[-.21,-.22,-.12,-.52,-.19,-.16,-.17]};
export const COMPOUNDS={Soft:{fresh:1.038,life:4.65},Hard:{fresh:1,life:10.0}};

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
  maxSpeed: 265,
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
  { name: 'YOU', colour: '#ff7942', dark: '#a83d28', pace: 1.0, shape: 'gt' },
  { name: 'MARA', colour: '#e5484d', dark: '#a32e32', pace: 0.965, shape: 'gt' },
  { name: 'JUNO', colour: '#3e9bff', dark: '#2260b0', pace: 0.94, shape: 'f1' },
  { name: 'KITO', colour: '#43c465', dark: '#227a3a', pace: 0.915, shape: 'gt' },
  { name: 'INES', colour: '#dec2fc', dark: '#765da4', pace: .96, shape: 'gt' },
  { name: 'OTTO', colour: '#ffc749', dark: '#b58031', pace: .97, shape: 'f1' },
  { name: 'VALE', colour: '#f4e5b5', dark: '#877e76', pace: .94, shape: 'gt' },
  { name: 'NIKO', colour: '#46e1ce', dark: '#247b82', pace: .955, shape: 'f1' },
];

/** Rubber-banding: how much an AI's target speed bends toward the player's pace. */
export const RUBBER_BAND = 0.16;

// Top speed, engine response, resistance to displacement and contact impulse.
// Values are multipliers of the same mechanical model used by the player.
export const CHASSIS = {
  YOU:  { top: .956, launch: 1.05, defence: 1.05, impact: 1.00 },
  MARA: { top: 1.07, launch: .92, defence: 1.22, impact: 1.17 },
  JUNO: { top: 1.04, launch: 1.19, defence: .87, impact: .91 },
  KITO: { top: .96, launch: 1.02, defence: 1.38, impact: 1.31 },
  INES: { top: 1.02, launch: 1.12, defence: .98, impact: 1.03 },
  OTTO: { top: 1.12, launch: .89, defence: 1.13, impact: 1.23 },
  VALE: { top: .98, launch: 1.16, defence: 1.09, impact: .95 },
  NIKO: { top: 1.05, launch: 1.23, defence: .81, impact: .86 },
};

/** Skid marks live this long, in seconds, before fading out. */
export const SKID_LIFE = 6;

export const FONT = '"Bahnschrift", "Segoe UI", sans-serif';
export const DISPLAY = '"Arial Black", "Segoe UI", sans-serif';
export const MONO = 'Consolas, monospace';
export const BEST_KEY = 'sunset-ridge.best-ms';

export const ART = {
  sky: ['#cc777c', '#ffa675', '#ffdf9c'],
  sun: '#fff1ae', halo: '#ffdf954d', clear: '#fff1ae00',
  far: '#ce857a', mesa: '#a85e59', cliff: '#884d52', ledge: '#e49569',
  ridge: '#744e55', foothill: '#76745b', fields: ['#b7ac72', '#979d70', '#607961'],
  sage: '#a7aa74', soil: '#a58162', straw: '#dec58e', glint: '#fff1bd',
  wood: '#79634c', pine: ['#304c48','#446657','#66815b','#93a16a'],
  water: '#508086', ripple: '#a2bb9a', shadow: '#24363247',
  track: ['#505259','#373f4b','#454951'], rubber: '#232c3738',
  red: '#d95d48', ivory: '#ffedcf', night: '#17292f', steel: '#536465',
  lamp: '#ff694e', green: '#a4e0a4', gold: '#ffc35e', paper: '#ffefd0',
  ink: '#20333a', muted: '#b9c9bd', dust: '#e6cc98', smoke: '#c6d0c9',
  white: '#fff9e8', glass: '#273d4d', glassLight: '#78abb1',
  crowd: ['#e0b576','#f6dbb2','#5c898a','#d77355','#885b5c'],
  grainCount: 5500, gritCount: 3600, motionSpeed: 155,
  speedDisplayScale: 1.05, dustChance: .45, smokeChance: .23, maxParticles: 120,
  seed: 20261203, plateNumbers: ['07','12','24','38','55','81','63','19'],
};

export const COURSES = {
  ridge: { name: 'Sunset Ridge', area: 'Alpine reservoir', code: 'SR', color: '#ef8d65', road: '#424752', kerb: '#df684e', land: '#91a37b', line: '#ffefd6', sectors: ['Reservoir straight', 'Summit esses', 'Timber hairpin'], pads: [.09,.42,.79] },
  desert: { name: 'Desert Dunes', area: 'Red rock canyon', code: 'DD', color: '#ffad54', road: '#45404a', kerb: '#cd5e45', land: '#dfad78', line: '#fff0cb', sectors: ['Mesa straight', 'Copper switchback', 'Arroyo sweep'], pads: [.13,.46,.81] },
  neon: { name: 'Neon Night', area: 'Midnight docklands', code: 'NN', color: '#74e8e1', road: '#292c43', kerb: '#ec709d', land: '#24394c', line: '#a5eeeb', sectors: ['Harbour straight', 'Crane alley', 'Lantern quay'], pads: [.11,.4,.77] },
};
export const MODES = ['Quick Race','Grand Prix','Championship','Time Trial','Last to First'];
export const DIFFICULTY = { Easy: .84, Normal: 1, Hard: 1.13 };
export const CUP_POINTS = [15,12,10,8,6,4,2,1];
export const LIVERIES = ['#ff7942','#66dfcc','#f5db82','#ea9abe'];
export const BOOST = { max: 1.32, driftRate: .88, minCharge: .18, draftRange: 122, draftWidth: 20, padTime: .8 };
export const TYRES = { wetGrip: .78, wearPerLap: .32, wornGripLoss: .31, serviceSeconds: 1.6,
  aiBoxWear: [.46,.55,.49,.59,.44,.51,.57], pitEntry: 24, pitExit: 263, laneOffset: 64, limit: 92 };
export const QUALIFYING_SPEED = 165;

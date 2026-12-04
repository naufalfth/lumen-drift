// Every tuning number, colour and site definition in one place. The playfield is a fixed
// 1280x720 logical star chart; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission clock: seconds until the solar flare front swallows the system. */
export const MISSION_SECONDS = 360;

export const SHIP = {
  radius: 13,
  /** Acceleration while the main thruster burns, px/s^2. */
  thrust: 100,
  /** How fast the ship turns, radians per second. */
  turn: 3.1,
  /** Gentle drag so a drift eventually settles; keeps the ship steerable. */
  drag: 0.18,
  maxSpeed: 150,
  /** Fuel burned per second of full thrust. */
  fuelPerSecond: 7,
  /** Fuel burned per second while the brake fires. */
  brakeFuelPerSecond: 1.5,
  /** Hull lost per second inside the flare front. */
  flareDamagePerSecond: 6,
};

export const SCAN = {
  /** How close the ship must be to a site to start a scan, in pixels. */
  range: 110,
  /** Seconds a scan takes to resolve once started. */
  duration: 2.2,
  /** How far the scan pulse travels, in pixels. */
  pulseRadius: 220,
};

export const HAZARD = {
  /** Hull lost on one asteroid impact. */
  asteroidHit: 8,
  /** Hull lost per second in Varkas' turbulence. */
  stormPerSecond: 2.5,
  /** Hull lost per second too close to Halcyon Prime. */
  starPerSecond: 4,
  /** Distance from the star where radiation starts to bite. */
  starRadius: 150,
  /** Distance from Varkas' centre where turbulence starts. */
  stormRadius: 130,
};

/** The six survey sites of the Halcyon system. Values add to 100: surveying every
 *  site completes the map. Positions are fixed so the chart reads the same every run;
 *  the seeded scatter only decorates the background. */
export const SITES = [
  {
    id: 'thessa',
    name: 'Thessa-3',
    kind: 'ice',
    x: 210, y: 520, radius: 46,
    color: '#9fd8ef',
    value: 15,
    title: 'Cryovolcano vents',
    detail: 'Water ice under the crust. Melted and refined: +45 fuel.',
    effect: { fuel: 45 },
  },
  {
    id: 'varkas',
    name: 'Varkas',
    kind: 'storm',
    x: 1030, y: 170, radius: 64,
    color: '#e8a34c',
    value: 20,
    title: 'Storm bands mapped',
    detail: 'A gas giant in permanent turmoil. Rich data — mind the turbulence.',
    effect: {},
  },
  {
    id: 'meridian',
    name: 'SS Meridian',
    kind: 'derelict',
    x: 620, y: 150, radius: 26,
    color: '#c9b8a3',
    value: 15,
    title: 'Derelict freighter',
    detail: 'Salvaged plating and a dead crew’s charts: +30 hull.',
    effect: { hull: 30 },
  },
  {
    id: 'anomaly',
    name: 'Suara Halcyon',
    kind: 'anomaly',
    x: 880, y: 520, radius: 30,
    color: '#c58cff',
    value: 15,
    title: 'The Halcyon Signal',
    detail: 'A signal that answers back. The chart folds: jump to a far site.',
    effect: { jump: true },
  },
  {
    id: 'koral',
    name: 'Koral Reef',
    kind: 'reef',
    x: 420, y: 300, radius: 40,
    color: '#7fe0a8',
    value: 20,
    title: 'Crystal field',
    detail: 'Crystals grown in vacuum. Dense data — and drifting rock.',
    effect: {},
  },
  {
    id: 'depot',
    name: 'Depot K-7',
    kind: 'depot',
    x: 1120, y: 480, radius: 24,
    color: '#f2d06b',
    value: 15,
    title: 'Supply depot',
    detail: 'An old automated depot, still stocked: +25 fuel, +10 hull.',
    effect: { fuel: 25, hull: 10 },
  },
];

/** Halcyon Prime, the system's star. It is not a survey site: get too close and its
 *  radiation eats the hull. */
export const STAR = { name: 'Halcyon Prime', x: 150, y: 130, radius: 58, color: '#ffd27a' };

export const ASTEROIDS = { count: 14, minRadius: 7, maxRadius: 16, maxSpeed: 26 };

export const PALETTE = {
  backdrop: '#05070f',
  deep: '#0a1024',
  nebulaA: '#1b2a5e',
  nebulaB: '#3d1f5e',
  nebulaC: '#0e3a44',
  grid: '#1c2742',
  ring: '#2c3a5e',
  text: '#e8eefc',
  muted: '#93a1c4',
  dim: '#5d6b8c',
  fuel: '#5ec8e8',
  data: '#7fe0a8',
  hull: '#f2b04c',
  clock: '#e86a6a',
  panel: '#0d1526',
  panelEdge: '#2c3a5e',
  toast: '#ffd27a',
  ship: '#eef3ff',
  flame: '#ffb347',
  pulse: '#7fe0ff',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-drift.best';

// Every tuning number and colour in one place. The sector is a fixed 1280x720 logical area the
// renderer scales to the window; no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 12,
  turn: 3.6,
  thrust: 195,
  retro: 120,
  drag: 0.42,
  maxSpeed: 250,
  fuelPerSecond: 1.5,
  scanSpeed: 70,
};

export const FUEL = { max: 100, jumpCost: 28 };

export const SCAN = {
  range: 96,
  seconds: 2.4,
  decay: 0.55,
  credits: [40, 120],
};

export const BODIES_PER_SECTOR = 7;

export const SECTOR_GOAL = 12;

export const PALETTE = {
  space: '#05070f',
  deep: '#0a1020',
  star: '#cfd8ee',
  nebula: ['#152044', '#241a3d', '#0e2a33'],
  ship: '#dff1ff',
  shipAccent: '#5fd0e8',
  flame: '#ffb35c',
  text: '#e8eefb',
  muted: '#8593ad',
  panel: 'rgba(9,14,26,0.82)',
  panelEdge: '#243049',
  fuel: '#57c9a0',
  fuelLow: '#e0674f',
  hull: '#7aa6ff',
  scan: '#74e0ff',
  scanRing: 'rgba(116,224,255,0.30)',
  station: '#b8c4dc',
  log: '#8fe3b8',
};

/** Per body kind: the colours and the yield its survey reports. */
export const KINDS = {
  rock: { label: 'Rocky world', fill: '#6b6156', rim: '#9a8b78', bare: '#3b352d' },
  ice: { label: 'Ice world', fill: '#9fd4e8', rim: '#dcf4ff', bare: '#4d7183' },
  desert: { label: 'Desert world', fill: '#c98c4f', rim: '#f2c48b', bare: '#6f4a26' },
  ocean: { label: 'Ocean world', fill: '#3d7fc4', rim: '#8fc6f0', bare: '#1d3f63' },
  gas: { label: 'Gas giant', fill: '#c9a86a', rim: '#f0dcb0', bare: '#7a6236' },
  moon: { label: 'Moon', fill: '#8c93a1', rim: '#c3cad8', bare: '#4a505c' },
};

/** The resources a survey can report, one per body, drawn from the sector seed. */
export const RESOURCES = [
  'helium-3',
  'water ice',
  'rare earths',
  'deuterium',
  'metallic hydrogen',
  'clathrate gas',
  'platinum group',
  'silicate ore',
  'organic compounds',
  'thorium veins',
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO = 'ui-monospace, "SFMono-Regular", Menlo, monospace';

export const BEST_KEY = 'survey-vanguard.best';

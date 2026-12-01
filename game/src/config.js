// Lanternwood — tuning constants for the whole game.
// One file holds every number a designer would tweak: world size, clock,
// hunger, gathering yields, crafting costs and the night threat.
export const WORLD = {
  width: 2600,
  height: 1800,
  trees: 70,
  rocks: 34,
  bushes: 26,
  fiberTufts: 30,
  pondX: 1950,
  pondY: 420,
  pondRadius: 170,
};

export const CLOCK = {
  dayLengthSeconds: 75, // one full day + night
  dawnAt: 0.0, // fraction of the day cycle
  duskAt: 0.55, // night begins here
  nightEndsAt: 0.92,
  startDay: 1,
  daysToWin: 5,
};

export const PLAYER = {
  speed: 235, // pixels per second
  radius: 16,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 0.55,
  starveDamagePerSecond: 2.2,
  gatherRange: 78,
  swingSeconds: 0.34,
  axeDamage: 1,
  spearDamage: 3,
  berryHeal: 6,
  berryHunger: 26,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 3,
  rockHits: 3,
  rockStone: 2,
  bushHits: 1,
  bushBerries: 3,
  fiberHits: 1,
  fiberYield: 2,
  regrowSeconds: 45,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1', lightRadius: 260, desc: 'Wolves will not cross it.' },
  torch: { wood: 2, fiber: 1, label: 'Torch', key: '2', lightRadius: 120, desc: 'Carry light with you.' },
  spear: { wood: 3, stone: 2, label: 'Spear', key: '3', lightRadius: 0, desc: 'Three times the bite of the axe.' },
};

export const WOLF = {
  speed: 150,
  nightSpeed: 168,
  radius: 15,
  health: 3,
  damage: 9,
  attackSeconds: 0.9,
  spawnPerNight: 4,
  spawnExtraPerDay: 1,
  fireKeepOut: 150, // wolves will not enter this radius of a lit campfire
  howlSeconds: 6,
};

export const COLORS = {
  daySky: '#9fc8e8',
  duskSky: '#e8a06a',
  nightSky: '#0d1526',
  grassDay: '#6da34f',
  grassNight: '#1d3320',
  dirt: '#8a6b46',
  water: '#4f8fb5',
};

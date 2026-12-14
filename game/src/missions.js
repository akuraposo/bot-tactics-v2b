// Tidewarden Squad — campaign data: three harbour missions, the last a boss fight.
// Terrain legend (one character per tile, 10 wide x 7 tall):
//   .  dry stone / sand        ,  low sand (floods at HIGH tide)
//   ~  shallow channel (floods when tide is RISING or HIGH)
//   #  crate / rock (blocked, gives cover to neighbours)
//   D  dock planks (always dry, +1 defence)   L  lighthouse steps (always dry, +10 hit)
export const TERRAIN = {
  '.': { name: 'Stone', elev: 2, cost: 1, def: 0 },
  ',': { name: 'Low sand', elev: 1, cost: 1, def: 0 },
  '~': { name: 'Channel', elev: 0, cost: 2, def: 0 },
  '#': { name: 'Crates', elev: 9, cost: 99, def: 0 },
  'D': { name: 'Dock', elev: 3, cost: 1, def: 1 },
  'L': { name: 'Light steps', elev: 3, cost: 1, def: 0, hit: 10 },
};

// Design note: maps put dry docks west, channels east, so HIGH TIDE
// visibly amputates the right half of the board and forces a re-plan.
// The tide turns once per round. waterLevel is the elevation the sea covers:
// a tile whose elev <= waterLevel is flooded (impassable, except Wren may wade).
export const TIDES = [
  { id: 'low', label: 'LOW TIDE', arrow: '▼', water: -1, note: 'Channels dry. Cross anywhere.' },
  { id: 'rising', label: 'TIDE RISING', arrow: '▲▲', water: 0, note: 'Channels flood. Wet heroes +2 DMG.' },
  { id: 'high', label: 'HIGH TIDE', arrow: '▲', water: 1, note: 'Low sand drowned. Plan around the sea!' },
  { id: 'falling', label: 'TIDE FALLING', arrow: '▼▼', water: 0, note: 'Water retreats. Wet heroes heal 3.' },
];

export const HEROES = [
  { kind: 'mara', name: 'MARA', role: 'Tideblade', hp: 32, atk: 12, def: 3, move: 4, range: 1, speed: 9, hit: 92, color: '#ffd166', glyph: 'M', skill: 'Riptide Slash: +4 DMG on wet tiles' },
  { kind: 'finn', name: 'FINN', role: 'Harpooner', hp: 26, atk: 11, def: 2, move: 4, range: 3, speed: 8, hit: 88, color: '#7bf1a8', glyph: 'F', skill: 'Long Harpoon: range 3, pins target' },
  { kind: 'wren', name: 'WREN', role: 'Tidecaller', hp: 25, atk: 10, def: 2, move: 4, range: 2, speed: 10, hit: 90, color: '#8ecbff', glyph: 'W', skill: 'Mend Tide: heal ally 12, wades flooded tiles', healer: true, wade: true },
  { kind: 'bram', name: 'BRAM', role: 'Bulwark', hp: 42, atk: 10, def: 5, move: 3, range: 1, speed: 5, hit: 90, color: '#ffb59e', glyph: 'B', skill: 'Breakwater: adjacent allies take -2 DMG' },
];

export const FOES = {
  crab: { kind: 'crab', name: 'CRAB', role: 'Reef Brute', hp: 26, atk: 10, def: 4, move: 3, range: 1, speed: 4, hit: 85, color: '#ff7b72', glyph: 'C' },
  eel: { kind: 'eel', name: 'EEL', role: 'Channel Skitter', hp: 18, atk: 9, def: 1, move: 5, range: 1, speed: 11, hit: 90, color: '#d2a8ff', glyph: 'E' },
  gull: { kind: 'gull', name: 'GULL', role: 'Dive Sniper', hp: 18, atk: 9, def: 1, move: 4, range: 3, speed: 7, hit: 86, color: '#f2f2f2', glyph: 'G' },
  maw: { kind: 'maw', name: 'MAW', role: 'BOSS · Maw of the Deep', hp: 50, atk: 12, def: 4, move: 3, range: 2, speed: 6, hit: 88, color: '#ff4d6d', glyph: '★', boss: true },
};

export const MISSIONS = [
  {
    id: 'harbour-steps', title: 'MISSION 1 · HARBOUR STEPS',
    objective: 'Drive the reef beasts off the steps!',
    rows: [
      'DD....,,~~',
      'D..##.,,~~',
      'LL...,,#~~',
      'LL.DD.,,~~',
      '...DD.,,~~',
      '..##..,~~~',
      'DD....,~~~',
    ],
    heroes: [[1, 2], [0, 3], [1, 4], [2, 3]],
    foes: [['crab', 7, 1], ['eel', 8, 3], ['crab', 7, 5], ['gull', 9, 2]],
  },
  {
    id: 'flooded-market', title: 'MISSION 2 · FLOODED MARKET',
    objective: 'Hold the market as the tide comes in!',
    rows: [
      'DD.,,~~,..',
      'D.##,,~~#.',
      '...,~~~...',
      'DD.,,~~.##',
      '...,~~~...',
      '.##,,~~#D.',
      'DD.,,~~.DD',
    ],
    heroes: [[1, 1], [0, 3], [1, 5], [2, 3]],
    foes: [['eel', 7, 1], ['crab', 8, 3], ['gull', 9, 0], ['eel', 7, 5], ['crab', 9, 5]],
  },
  {
    id: 'maw-of-the-deep', title: 'FINAL MISSION · MAW OF THE DEEP',
    objective: 'Slay the Maw before HIGH TIDE drowns the pier!',
    rows: [
      'DD..,,~~~~',
      'D.##,,~~#~',
      'LL..,~~~~~',
      'LL.DD,,~~~',
      '....,,~~~~',
      '.##.,,~~#~',
      'DD..,,~~~~',
    ],
    heroes: [[1, 2], [0, 3], [1, 4], [2, 3]],
    foes: [['maw', 8, 3], ['eel', 7, 1], ['gull', 9, 1], ['crab', 7, 5]],
  },
];

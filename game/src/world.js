// Seeded generation of the nine-region mountain pass.
// Every run is fully determined by its seed: quest, clue, gear placement,
// terrain and beasts. The return journey re-rolls each region's hazards
// (rockfall, flood, fresh beasts) from seed+region, so the pass you walk
// back through is never the pass you climbed.

export const W = 19, H = 13;
export const REGION_NAMES = [
  'Gate Meadow', 'Pine Steps', 'Scree Shelf',
  'Lantern Hollow', 'The Saddle', 'Icefall Traverse',
  'Chasm Bridge', 'Storm Teeth', 'The Summit Shrine',
];
export const QUESTS = {
  relic: { title: 'Recover the Sun Relic', target: 'the Sun Relic (☀)', verb: 'take the Sun Relic' },
  curse: { title: 'Break the Pass Curse', target: 'the curse stone (◆)', verb: 'shatter the curse stone' },
  beast: { title: 'Drive Out the Beast', target: 'the Hollow Beast (B)', verb: 'slay the Hollow Beast' },
};
export const GEAR = {
  rope: { glyph: 'R', name: 'Climbing rope', use: 'cross chasms ~' },
  lantern: { glyph: 'L', name: 'Storm lantern', use: 'walk dark hollows :' },
  crampons: { glyph: 'C', name: 'Iron crampons', use: 'cross ice =' },
  sword: { glyph: '/', name: 'Pass-keeper sword', use: '+1 bump damage' },
  shield: { glyph: 'O', name: 'Oak shield', use: 'blocks the first hit in each region' },
  herb: { glyph: 'h', name: 'Mountain herb', use: 'Q: heal 7' },
  stones: { glyph: 'o', name: 'Throwing stones ×3', use: 'F: ranged hit, shove at range' },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (seed, n) => (seed ^ Math.imul(n + 1, 2654435761)) >>> 0;

export function makeRun(seed) {
  const r = rng(seed);
  const questKind = ['relic', 'curse', 'beast'][Math.floor(r() * 3)];
  const targetRegion = [8, 7, 5][Math.floor(r() * 3)]; // far side of the pass
  // Gear is placed on the way, each piece gating a later danger.
  const gearAt = { rope: 2, lantern: 3, crampons: 1, sword: 4, shield: 6, herb: 0, stones: 0 };
  const dirs = ['north-east', 'east', 'north', 'far north-east'];
  const clue = `“${QUESTS[questKind].target} waits in ${REGION_NAMES[targetRegion]}, ` +
    `${dirs[targetRegion % 4]} of the gate. The gear of the pass opens the way — ` +
    `rope for chasms, lantern for dark, crampons for ice. Trust the carved stones.”`;
  return { seed, questKind, targetRegion, gearAt, clue };
}

// Terrain flavour per region: [char, count] scatter tables.
const FLAVOUR = [
  [['T', 8], ['^', 3], ['%', 2]],
  [['T', 10], ['^', 4], ['#', 4]],
  [['%', 12], ['^', 5], ['#', 5]],
  [[':', 16], ['T', 5], ['#', 5]],
  [['^', 8], ['%', 6], ['#', 6]],
  [['=', 18], ['^', 4], ['#', 4]],
  [['~', 14], ['^', 4], ['%', 4]],
  [['#', 9], ['^', 7], ['%', 7]],
  [['^', 6], ['*', 1], ['#', 5]],
];
export const BLOCKERS = new Set(['#', 'T']);
export const GATED = { '~': 'rope', '=': 'crampons', ':': 'lantern' };

function reachable(grid, sx, sy) {
  const seen = new Set([sx + ',' + sy]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(k)) continue;
      if (BLOCKERS.has(grid[ny][nx])) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}

export function makeRegion(run, idx, returning) {
  const r = rng(hash(run.seed, idx * 2 + (returning ? 101 : 0)));
  const grid = Array.from({ length: H }, () => Array(W).fill('.'));
  for (let x = 0; x < W; x++) { grid[0][x] = '#'; grid[H - 1][x] = '#'; }
  for (let y = 0; y < H; y++) { grid[y][0] = '#'; grid[y][W - 1] = '#'; }
  // Openings to neighbouring regions (3x3 layout).
  const col = idx % 3, row = Math.floor(idx / 3);
  const exits = {};
  if (col < 2) { grid[6][W - 1] = '+'; exits.east = [W - 1, 6]; }
  if (col > 0) { grid[6][0] = '+'; exits.west = [0, 6]; }
  if (row < 2) { grid[0][9] = '+'; exits.north = [9, 0]; } // north = up the pass
  if (row > 0) { grid[H - 1][9] = '+'; exits.south = [9, H - 1]; }

  const scatter = (ch, n) => {
    for (let i = 0; i < n; i++) {
      const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 2));
      if (grid[y][x] === '.' && Math.abs(x - 9) + Math.abs(y - 6) > 2) grid[y][x] = ch;
    }
  };
  for (const [ch, n] of FLAVOUR[idx]) scatter(ch, n);
  if (returning) { // the pass has changed behind you
    scatter('#', 5);            // rockfall
    scatter(idx % 2 ? '~' : '=', 6); // floodwater / fresh ice
    scatter('%', 4);
  }
  if (idx === 0) grid[6][2] = 'G';                    // the gate home
  if (idx === run.targetRegion && !returning) grid[3][15] = run.questKind === 'beast' ? '.' : 'X';
  if (idx === 4 || idx === 8) grid[9][4] = '*';       // shrines

  // Guarantee every exit and special tile is reachable: clear blockers
  // (never gated terrain — that is what gear is for) until it is.
  const must = [...Object.values(exits), [9, 6]];
  if (idx === 0) must.push([2, 6]);
  if (idx === run.targetRegion) must.push([15, 3]);
  for (let guard = 0; guard < 60; guard++) {
    const seen = reachable(grid, 9, 6);
    const missing = must.filter(([x, y]) => !seen.has(x + ',' + y));
    if (!missing.length) break;
    const [mx, my] = missing[0];
    // carve a rough corridor from the centre toward the missing tile
    let x = 9, y = 6;
    while (x !== mx) { x += Math.sign(mx - x); if (BLOCKERS.has(grid[y][x])) grid[y][x] = '.'; }
    while (y !== my) { y += Math.sign(my - y); if (BLOCKERS.has(grid[y][x])) grid[y][x] = '.'; }
  }

  // Gear and beasts on open floor.
  const items = [];
  for (const [gear, region] of Object.entries(run.gearAt)) {
    if (region !== idx || returning) continue;
    for (let tries = 0; tries < 80; tries++) {
      const x = 2 + Math.floor(r() * (W - 4)), y = 2 + Math.floor(r() * (H - 4));
      if (grid[y][x] === '.' && !items.some(i => i.x === x && i.y === y)) {
        items.push({ gear, x, y }); break;
      }
    }
  }
  const kinds = idx === 0 ? [] : idx < 3 ? ['wolf'] : idx < 6 ? ['wolf', 'sprite'] : ['golem', 'wolf', 'sprite'];
  const foes = [];
  const nFoes = idx === 0 ? 0 : 1 + Math.floor(r() * 2) + (returning ? 1 : 0);
  for (let i = 0; i < nFoes; i++) {
    for (let tries = 0; tries < 80; tries++) {
      const x = 2 + Math.floor(r() * (W - 4)), y = 2 + Math.floor(r() * (H - 4));
      if (grid[y][x] === '.' && Math.abs(x - 9) + Math.abs(y - 6) > 4 &&
          !foes.some(f => f.x === x && f.y === y)) {
        foes.push(makeFoe(kinds[Math.floor(r() * kinds.length)], x, y)); break;
      }
    }
  }
  if (idx === run.targetRegion && run.questKind === 'beast' && !returning)
    foes.push(makeFoe('beast', 15, 3));
  return { grid, exits, items, foes };
}

export const FOE_STATS = {
  wolf: { glyph: 'w', name: 'pass wolf', hp: 6, dmg: 2 },
  sprite: { glyph: 's', name: 'storm sprite', hp: 5, dmg: 2 },
  golem: { glyph: 'g', name: 'scree golem', hp: 13, dmg: 4 },
  beast: { glyph: 'B', name: 'Hollow Beast', hp: 18, dmg: 4 },
};
export function makeFoe(kind, x, y) {
  return { kind, x, y, hp: FOE_STATS[kind].hp, windup: null, stunned: 0, cracked: false };
}

// When the Mountain Calls — turn engine, tactical combat and rendering.
// The tactical heart: every beast telegraphs its next move (windup), and
// the ordinary encounter is a choice — step aside, shove it onto bad
// ground, spend a stone, bait it with a wait, or trade blows from ^.
import { W, H, REGION_NAMES, QUESTS, GEAR, FOE_STATS, makeRun, makeRegion, BLOCKERS, GATED } from './world.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const COLORS = {
  '@': '#ffd94d', '#': '#5d6a8a', 'T': '#4aa35e', '.': '#39415c', '+': '#ffd98a',
  '^': '#c9a86a', '%': '#9a8a7a', '~': '#4db8e8', '=': '#bfe9f7', ':': '#6a5a9e',
  '*': '#7ee8c7', 'G': '#ffd98a', 'X': '#ffe97a', 'w': '#e88a6a', 's': '#c79aff',
  'g': '#b8b0a0', 'B': '#ff5a4d', '!': '#ff5a4d',
};
let S = null;

function newGame(seed) {
  const run = makeRun(seed);
  S = {
    run, region: 0, x: 3, y: 6, hp: 20, maxHp: 20, turn: 0, kills: 0,
    gear: new Set(), herbs: 0, stones: 0, questDone: false, returning: false,
    over: false, shieldReady: true, lastDir: [1, 0], log: [], visited: new Set([0]),
    cache: new Map(),
  };
  loadRegion(0, false);
  log(`Seed ${seed}. ${QUESTS[run.questKind].title}. The gate (G) is home — come back through it.`);
  log('The carved clue-stone is true. Read it, then climb north-east.');
  render();
}
function regionState(idx) {
  const key = idx + (S.returning ? 'r' : '');
  if (!S.cache.has(key)) S.cache.set(key, makeRegion(S.run, idx, S.returning));
  return S.cache.get(key);
}
function loadRegion(idx, announce = true) {
  S.region = idx; S.visited.add(idx); S.shieldReady = true;
  if (announce) log(`— Region ${idx + 1}/9: ${REGION_NAMES[idx]}${S.returning ? ' (changed!)' : ''} —`);
}
function log(t) { S.log.unshift(t); S.log = S.log.slice(0, 6); }
const cur = () => regionState(S.region);
const foeAt = (x, y) => cur().foes.find(f => f.x === x && f.y === y);
const tileAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? '#' : cur().grid[y][x];

function hurt(n, why) {
  if (S.shieldReady && S.gear.has('shield') && n > 0) {
    S.shieldReady = false; log(`Your oak shield takes the hit (${why}).`); return;
  }
  S.hp -= n; log(`${why} — you take ${n}. HP ${Math.max(0, S.hp)}/${S.maxHp}.`);
  if (S.hp <= 0) endRun(false, why);
}
function endRun(won, why = '') {
  if (S.over) return;
  S.over = true;
  const q = QUESTS[S.run.questKind];
  $('card').innerHTML = won
    ? `<h2>🏔️ The Pass Lets You Go</h2><p>${q.title} — done, and home through the gate.<br>` +
      `Seed ${S.run.seed} · ${S.turn} turns · ${S.kills} beasts settled · HP ${S.hp}/${S.maxHp}<br>` +
      `Gear carried home: ${[...S.gear].map(g => GEAR[g].name).join(', ') || 'none'}.</p>` +
      `<button id="newSeed">Climb a new seed →</button> <button id="again">Same seed again</button>`
    : `<h2>🪦 The Mountain Keeps You</h2><p>${why}. Death ends the run.<br>` +
      `Seed ${S.run.seed} · region ${S.region + 1}/9 (${REGION_NAMES[S.region]}) · ${S.turn} turns · ` +
      `${S.kills} beasts settled · quest ${S.questDone ? 'done, but the way home was not' : 'unfinished'}.</p>` +
      `<button id="again">Try this seed again</button>`;
  $('overlay').classList.add('show');
  const again = $('again'); if (again) again.onclick = () => location.reload();
  const ns = $('newSeed'); if (ns) ns.onclick = () => { location.search = '?seed=' + (S.run.seed + 1); };
  render();
}

// ---------- player actions ----------
function tryMove(dx, dy) {
  if (S.over) return;
  S.lastDir = [dx, dy];
  const nx = S.x + dx, ny = S.y + dy;
  const foe = foeAt(nx, ny);
  if (foe) return bumpAttack(foe);
  const t = tileAt(nx, ny);
  if (BLOCKERS.has(t)) { log(t === 'T' ? 'Pines bar the way.' : 'Solid rock.'); return render(); }
  if (GATED[t] && !S.gear.has(GATED[t])) {
    log(`The ${{ '~': 'chasm', '=': 'ice', ':': 'dark' }[t]} stops you — you need the ${GEAR[GATED[t]].name.toLowerCase()} (${GEAR[GATED[t]].glyph}).`);
    return render();
  }
  S.x = nx; S.y = ny; S.turn++;
  if (t === '+') return crossRegion(nx, ny);
  pickUp();
  if (t === 'G' && S.questDone) return endRun(true);
  if (t === 'G') log('The gate home. Not yet — the quest first.');
  foesAct();
  render();
}
function crossRegion(x, y) {
  const idx = S.region;
  let next = idx, ex = x, ey = y;
  if (x === W - 1) { next = idx + 1; ex = 1; }
  else if (x === 0) { next = idx - 1; ex = W - 2; }
  else if (y === 0) { next = idx + 3; ey = H - 2; }
  else if (y === H - 1) { next = idx - 3; ey = 1; }
  S.x = ex; S.y = ey;
  loadRegion(next);
  foesAct();
  render();
}
function pickUp() {
  const st = cur();
  const i = st.items.findIndex(it => it.x === S.x && it.y === S.y);
  if (i < 0) return;
  const { gear } = st.items.splice(i, 1)[0];
  if (gear === 'herb') { S.herbs += 2; log('Picked up mountain herbs ×2 (Q to eat, heal 7).'); }
  else if (gear === 'stones') { S.stones += 3; log('Picked up throwing stones ×3 (F).'); }
  else { S.gear.add(gear); log(`Gear: ${GEAR[gear].name} — ${GEAR[gear].use}.`); }
}
function damageFoe(foe, n, how) {
  if (foe.kind === 'golem' && !foe.cracked && how === 'bump') {
    n = Math.max(1, n - 1); log('Stone hide shrugs off 1 — shove it into a wall to crack it.');
  }
  foe.hp -= n;
  log(`${how === 'stone' ? 'Stone cracks' : 'You hit'} the ${FOE_STATS[foe.kind].name} for ${n} (HP ${Math.max(0, foe.hp)}).`);
  if (foe.hp <= 0) {
    cur().foes = cur().foes.filter(f => f !== foe);
    S.kills++;
    log(`The ${FOE_STATS[foe.kind].name} is settled.`);
    if (foe.kind === 'beast') questComplete();
  }
}
function bumpAttack(foe) {
  S.turn++;
  const high = tileAt(S.x, S.y) === '^';
  const n = 3 + (S.gear.has('sword') ? 1 : 0) + (high ? 1 : 0);
  if (high) log('High ground ^ — your blow falls harder.');
  damageFoe(foe, n, 'bump');
  foesAct(); render();
}
function shove() {
  if (S.over) return;
  const [dx, dy] = S.lastDir;
  const foe = foeAt(S.x + dx, S.y + dy) ??
    cur().foes.find(f => Math.abs(f.x - S.x) + Math.abs(f.y - S.y) === 1);
  if (!foe) { log('Nothing beside you to shove. Face a beast first.'); return render(); }
  S.turn++;
  const sx = Math.sign(foe.x - S.x), sy = Math.sign(foe.y - S.y);
  const tx = foe.x + sx, ty = foe.y + sy, t = tileAt(tx, ty);
  foe.windup = null;
  if (BLOCKERS.has(t) || foeAt(tx, ty)) {
    foe.stunned = 1;
    if (foe.kind === 'golem') { foe.cracked = true; log('CRACK! The golem slams the rock — its hide splits, no more armour.'); }
    else log(`You shove the ${FOE_STATS[foe.kind].name} into the ${t === 'T' ? 'pines' : 'rock'} — stunned!`);
    damageFoe(foe, 2, 'shove');
  } else {
    foe.x = tx; foe.y = ty;
    if (t === '~') { log(`You shove the ${FOE_STATS[foe.kind].name} into the chasm!`); damageFoe(foe, 8, 'shove'); }
    else if (t === '%') { foe.stunned = 1; log(`Scree % slips under the ${FOE_STATS[foe.kind].name} — it sprawls, stunned.`); damageFoe(foe, 1, 'shove'); }
    else if (t === '=') { foe.stunned = 1; log(`The ${FOE_STATS[foe.kind].name} skids across the ice — stunned.`); }
    else log(`You shove the ${FOE_STATS[foe.kind].name} back a step. Its windup is spoiled.`);
  }
  foesAct(); render();
}
function throwStone() {
  if (S.over) return;
  if (S.stones <= 0) { log('No stones left. The pass provides, somewhere.'); return render(); }
  const [dx, dy] = S.lastDir;
  for (let d = 1; d <= 5; d++) {
    const x = S.x + dx * d, y = S.y + dy * d;
    if (BLOCKERS.has(tileAt(x, y))) break;
    const foe = foeAt(x, y);
    if (foe) {
      S.stones--; S.turn++; foe.windup = null;
      log(`Stone thrown (${S.stones} left) — its windup is spoiled.`);
      damageFoe(foe, 3, 'stone');
      foesAct(); return render();
    }
  }
  log('No beast in that line. Face one (move toward it) then throw.');
  render();
}
function interact() {
  if (S.over) return;
  const t = tileAt(S.x, S.y);
  if (t === '*') {
    cur().grid[S.y][S.x] = '.';
    S.hp = Math.min(S.maxHp, S.hp + 8); S.turn++;
    log(`The shrine mends you (+8, HP ${S.hp}/${S.maxHp}). It goes quiet.`);
    foesAct(); return render();
  }
  const nearQuest = S.region === S.run.targetRegion && !S.questDone &&
    Math.abs(S.x - 15) + Math.abs(S.y - 3) <= 1 && S.run.questKind !== 'beast';
  if (nearQuest) { S.turn++; questComplete(); foesAct(); return render(); }
  log('Nothing to do here. Quest things glow X; shrines are *.');
  render();
}
function questComplete() {
  S.questDone = true; S.returning = true;
  S.cache = new Map(); // the pass changes behind you
  const st = cur(); // never let the changed pass bury the player
  st.grid[S.y][S.x] = '.';
  st.foes = st.foes.filter(f => Math.abs(f.x - S.x) + Math.abs(f.y - S.y) > 2);
  const q = QUESTS[S.run.questKind];
  log(`★ ${q.title} — DONE. Now get home to the gate (G) in region 1.`);
  log('Behind you the pass shifts: rockfall, floodwater, fresh beasts. The way back is not the way up.');
}
function eatHerb() {
  if (S.over) return;
  if (S.herbs <= 0) { log('No herbs.'); return render(); }
  S.herbs--; S.turn++;
  S.hp = Math.min(S.maxHp, S.hp + 7);
  log(`Bitter herb, warm belly (+7, HP ${S.hp}/${S.maxHp}).`);
  foesAct(); render();
}

// ---------- beasts: telegraphed turns ----------
function foesAct() {
  if (S.over) return;
  for (const foe of [...cur().foes]) {
    if (S.over) return;
    if (!cur().foes.includes(foe)) continue;
    const st = FOE_STATS[foe.kind];
    const dist = Math.abs(foe.x - S.x) + Math.abs(foe.y - S.y);
    if (foe.stunned > 0) { foe.stunned--; log(`The ${st.name} is stunned and loses its turn.`); continue; }
    // Resolve a telegraphed windup first: it strikes where you stood.
    if (foe.windup) {
      const [wx, wy] = foe.windup; foe.windup = null;
      if (S.x === wx && S.y === wy) {
        const scree = tileAt(foe.x, foe.y) === '%';
        hurt(Math.max(1, st.dmg - (scree ? 1 : 0)),
          `The ${st.name}'s telegraphed ${foe.kind === 'wolf' ? 'lunge' : 'strike'} lands${scree ? ' weakly from the scree' : ''}`);
      } else log(`The ${st.name} strikes empty air where you stood — baited!`);
      continue;
    }
    if (dist > 7) continue; // asleep / unaware
    if (foe.kind === 'sprite') {
      if (dist <= 4 && (foe.x === S.x || foe.y === S.y)) {
        foe.windup = [S.x, S.y];
        log(`⚠ The storm sprite crackles — it will zap your square next turn. Move, or spoil it.`);
      } else stepToward(foe, dist < 3); // keeps its distance
      continue;
    }
    if (dist === 1) {
      foe.windup = [S.x, S.y];
      log(`⚠ The ${st.name} winds up to strike your square. Step aside, shove it (X), stone it (F), or trade.`);
    } else {
      stepToward(foe, false);
      if (foe.kind === 'wolf' && Math.abs(foe.x - S.x) + Math.abs(foe.y - S.y) === 2 &&
          (foe.x === S.x || foe.y === S.y)) {
        foe.windup = [S.x, S.y];
        log('⚠ The pass wolf crouches to LUNGE down the line. Sidestep it!');
      }
    }
  }
}
function stepToward(foe, away) {
  const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => [foe.x + dx, foe.y + dy])
    .filter(([x, y]) => !BLOCKERS.has(tileAt(x, y)) && !foeAt(x, y) && !(x === S.x && y === S.y)
      && tileAt(x, y) !== '~')
    .sort((a, b) => {
      const da = Math.abs(a[0] - S.x) + Math.abs(a[1] - S.y);
      const db = Math.abs(b[0] - S.x) + Math.abs(b[1] - S.y);
      return away ? db - da : da - db;
    });
  if (opts.length) { [foe.x, foe.y] = opts[0]; }
  if (tileAt(foe.x, foe.y) === '%') log(`Scree shifts under the ${FOE_STATS[foe.kind].name}.`);
}

// ---------- rendering ----------
function render() {
  const st = cur();
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      let ch = st.grid[y][x];
      const item = st.items.find(i => i.x === x && i.y === y);
      if (item) ch = GEAR[item.gear].glyph;
      const foe = foeAt(x, y);
      if (foe) ch = FOE_STATS[foe.kind].glyph;
      if (x === S.x && y === S.y) ch = '@';
      const wind = st.foes.some(f => f.windup && f.windup[0] === x && f.windup[1] === y);
      const col = wind ? COLORS['!'] : (COLORS[ch] ?? '#e8e2d0');
      const bg = wind ? 'background:#5a1f1a;border-radius:4px;' : '';
      row += `<span style="color:${col};${bg}">${wind && ch !== '@' ? '!' : ch}</span>`;
    }
    rows.push(row);
  }
  $('map').innerHTML = rows.join('\n');
  $('status').innerHTML =
    `Seed <b>${S.run.seed}</b> · Region <b>${S.region + 1}/9 ${REGION_NAMES[S.region]}</b> · ` +
    `HP <b>${Math.max(0, S.hp)}/${S.maxHp}</b> · Turn <b>${S.turn}</b> · ` +
    `${S.returning ? '<b>RETURNING — pass changed</b>' : 'climbing'}`;
  const q = QUESTS[S.run.questKind];
  $('quest').innerHTML = S.questDone
    ? `<b>${q.title} ✓</b> — now reach the gate <b>G</b> in region 1, through the changed pass.`
    : `<b>${q.title}</b> in region ${S.run.targetRegion + 1} (${REGION_NAMES[S.run.targetRegion]}). ` +
      (S.run.questKind === 'beast' ? 'Slay the B.' : 'Stand by the X and press E.') + ' Then come home.';
  $('clue').innerHTML = `True clue: <b>${S.run.clue}</b>`;
  const winding = st.foes.filter(f => f.windup);
  const near = st.foes.filter(f => Math.abs(f.x - S.x) + Math.abs(f.y - S.y) <= 4);
  $('intentText').innerHTML = winding.length
    ? winding.map(f => `⚠ <b>${FOE_STATS[f.kind].name}</b> will strike the red <b>!</b> square next turn. ` +
        `Choices: sidestep (it whiffs), <b>X</b> shove it onto %/~/rock, <b>F</b> stone to spoil, ` +
        `or bump it from <b>^</b> and trade.`).join('<br>')
    : near.length
      ? near.map(f => `<b>${FOE_STATS[f.kind].name}</b> (HP ${f.hp}) is close. ` +
          (f.kind === 'golem' ? 'Armoured: shove it into rock to crack the hide first.'
           : f.kind === 'sprite' ? 'It zaps in a straight line — break the line or close in.'
           : 'It lunges in a straight line — bait it past scree %.')).join('<br>')
      : 'No beast is awake here. Gear opens the way: R rope ~, L lantern :, C crampons =. ' +
        'Shove beasts onto scree %, ice = or into chasms ~ — the mountain fights for you.';
  const gearLines = [...S.gear].map(g => `<li>${GEAR[g].glyph} <b>${GEAR[g].name}</b> — ${GEAR[g].use}</li>`);
  gearLines.push(`<li>h Herbs ×${S.herbs} · o Stones ×${S.stones}${S.gear.has('shield') ? ` · shield ${S.shieldReady ? 'ready' : 'spent this region'}` : ''}</li>`);
  $('gear').innerHTML = gearLines.join('');
  // minimap: rows north (top) to south
  const mini = [];
  for (let row = 2; row >= 0; row--) {
    let line = '';
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      const mark = idx === S.region ? '@' : idx === S.run.targetRegion && !S.questDone ? 'X'
        : idx === 0 ? 'G' : S.visited.has(idx) ? '·' : '?';
      line += `[${idx + 1}${mark}] `;
    }
    mini.push(line);
  }
  $('mini').textContent = mini.join('\n');
  $('logLines').innerHTML = S.log.map(l => `<p>${l}</p>`).join('');
}

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  const moves = {
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  };
  if (moves[k]) { e.preventDefault(); tryMove(...moves[k]); }
  else if (k === 'x') shove();
  else if (k === 'f') throwStone();
  else if (k === 'e') interact();
  else if (k === 'q') eatHerb();
  else if (k === ' ') { e.preventDefault(); if (!S.over) { S.turn++; log('You wait, baiting whatever is winding up…'); foesAct(); render(); } }
  else if (k === 'r') location.reload();
});

// ---- boot + screenshot poses (real states, arranged) ----
const seed = Number(params.get('seed')) || 20261215;
newGame(seed);
if (shot === 'encounter' || shot === 'return' || shot === 'end') {
  // Arrange a genuine mid-run state through the same state the game uses.
  S.gear = new Set(['rope', 'lantern', 'crampons', 'sword']);
  S.herbs = 1; S.stones = 2; S.hp = 16; S.turn = 87; S.kills = 3;
  S.visited = new Set([0, 1, 3, 4]);
  if (shot === 'encounter') {
    loadRegion(4, false); S.x = 9; S.y = 6;
    const st = cur(); st.foes = st.foes.slice(0, 1);
    if (!st.foes.length) st.foes.push({ kind: 'wolf', x: 11, y: 6, hp: 6, windup: null, stunned: 0, cracked: false });
    const wolf = st.foes[0]; wolf.kind = 'wolf'; wolf.x = 10; wolf.y = 6; wolf.hp = 6;
    st.grid[6][9] = '^'; st.grid[6][11] = '%'; st.grid[7][11] = '%'; st.grid[5][11] = '%';
    wolf.windup = [S.x, S.y];
    S.log = ['⚠ The pass wolf crouches to LUNGE down the line. Sidestep it!',
      'High ground ^ under your boots: +1 if you trade blows.',
      'Scree % waits beside the wolf — a shove (X) would sprawl it.',
      '— Region 5/9: The Saddle —'];
  } else if (shot === 'return') {
    S.questDone = true; S.returning = true; S.cache = new Map();
    S.visited = new Set([0, 1, 2, 3, 4, 5, 7, 8]);
    loadRegion(6, false); S.x = 9; S.y = 6; S.turn = 164; S.hp = 12;
    S.log = ['Rockfall # blocks the old path; floodwater ~ cuts the shelf.',
      'Your rope R earns its keep on the way home.',
      '★ Quest done — reach the gate G in region 1.',
      '— Region 7/9: Chasm Bridge (changed!) —'];
  } else {
    S.questDone = true; S.returning = true; S.cache = new Map();
    S.visited = new Set([0, 1, 3, 4, 6, 7, 8]);
    loadRegion(0, false); S.x = 2; S.y = 6; S.turn = 203; S.kills = 7; S.hp = 11;
    S.log = ['The gate G. Home.'];
    endRun(true);
  }
  render();
}

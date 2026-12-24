'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).xmas = '671acfbf';
// GM Office: Christmas: the reindeer, the present elf, the holidays (desk elves, mice, Santa's cleanup, the potluck) and the
// tree. Remove after the holidays (Phase 4), or keep for next December.

// ---------------------------------------------------------------- the Christmas reindeer (December only, Eastern time)
// A reindeer with a glowing red nose (bigger than a person: 24 x 23 with the antlers) wanders in from the hallway once
// an hour, at a random time in the first 40 minutes, walks around the office for a few minutes and leaves. Any hour.
// Its nose twinkles, and glows red in the dark. Click it and it answers. ?reindeer=1 sends one in right away (any
// month), ?reindeer=0 turns it off.
const REINDEER_ON = params.has('reindeer') ? params.get('reindeer') !== '0' : xmasSeason_(zoneDay_().key);   // December, and through the holiday closure (to Jan 3)
let reindeerPending = params.get('reindeer') === '1';
const reindeer = newCritter_();
let DEER_FRAMES = null;
function reindeerFrames_() {
  if (DEER_FRAMES) return DEER_FRAMES;
  const p = DEER_PAL, F = {};
  F.rightA = bakeRows(DEER_R_A, p); F.rightB = bakeRows(DEER_R_B, p); F.leftA = bakeRows(DEER_R_A, p, true); F.leftB = bakeRows(DEER_R_B, p, true);
  F.downA = bakeRows(DEER_D_A, p); F.downB = bakeRows(DEER_D_B, p); F.upA = bakeRows(DEER_U_A, p); F.upB = bakeRows(DEER_U_B, p);
  return (DEER_FRAMES = F);
}
// It's wide: it only stops on floor with room either side and above (not squeezed between desks)
const FLOOR_SET_ = new Set(FLOOR.map(([x, y]) => idx(x, y)));
const ROOMY = FLOOR.filter(([x, y]) => FLOOR_SET_.has(idx(x - 1, y)) && FLOOR_SET_.has(idx(x + 1, y)) && FLOOR_SET_.has(idx(x, y - 1)));
function* reindeerLife() {
  if (!REINDEER_ON) return;
  let block = Math.floor(world.hour), at = block + rnd(0, 40) / 60;   // a random moment in the first 40 min of each hour
  if (at < world.hour) at = 99;   // opened after this hour's moment: wait for the next hour
  for (;;) {
    yield () => reindeerPending || world.hour >= at || Math.floor(world.hour) !== block;
    if (reindeerPending || world.hour >= at) {
      reindeerPending = false;
      if (!townhallNow_()) yield* reindeerVisit();
      at = 99;   // done for this hour
    } else { block = Math.floor(world.hour); at = block + rnd(0, 40) / 60; }
  }
}
function* reindeerVisit() {
  reindeerFrames_();
  const row = chance(0.5) ? 25 : 26, SPD = 22, spots = ROOMY.length ? ROOMY : FLOOR;
  Object.assign(reindeer, { present: true, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk' });
  yield* walkStraight(reindeer, 0, row * C8, SPD);
  reindeer.tx = 0; reindeer.ty = row;
  if (chance(0.7)) say_(reindeer, pick(REINDEER_LINES), 3, true);
  const end = TIME + rnd(180, 300);
  while (TIME < end) {
    const [x, y] = pick(spots);
    yield* walkTo(reindeer, x, y, SPD);
    reindeer.pose = 'stand';
    yield rnd(3, 10);
    if (chance(0.3)) say_(reindeer, pick(REINDEER_LINES), 3, true);
  }
  yield* walkTo(reindeer, 0, row, SPD);
  yield* walkStraight(reindeer, hallX(), row * C8, SPD);
  reindeer.present = false; reindeer.tx = -1; reindeer.ty = -1;
}
// where the red nose is, in art px (null from behind)
const reindeerNose_ = t => t.dir === 'up' ? null : [t.px + 4 + (t.dir === 'right' ? 10.5 : t.dir === 'left' ? -11.5 : -0.5), t.py - 6.5];
function drawReindeer(t) {
  const F = reindeerFrames_(), X = snap(t.px), Y = snap(t.py), f = t.pose === 'walk' && Math.floor(t.walkT * 5) % 2 ? 'B' : 'A';
  const side = t.dir === 'left' || t.dir === 'right', w = side ? 24 : 16;
  if (!CLASSIC) groundShadow_(X + 4, Y + 8, side ? 10 : 7);
  const sx = X + 4 - w / 2, sy = Y + 8 - 23;   // feet on the cell's bottom edge like everyone else
  blit(F[t.dir + f], sx, sy);
  if (t.dir !== 'up' && TIME % 1.6 < 0.25) {   // the nose twinkles
    const nx = t.dir === 'right' ? sx + 23 : t.dir === 'left' ? sx : sx + 7, ny = t.dir === 'down' ? sy + 9 : sy + 8;
    P(nx, ny, '#fff2e8');
  }
  t.headX = t.dir === 'right' ? sx + 19 : t.dir === 'left' ? sx + 4 : sx + 8; t.headTop = sy + 1;
  t.box = [sx, sy, w, 23];
}

// ---------------------------------------------------------------- the Christmas elves (with the tree, office hours)
// Whenever the Christmas tree is up (December, or ?xmas=1), weekdays 9-5, every 5-15 min: an elf prances in from the
// hallway with a big present over its head, sets it down by the tree and prances out. A few minutes later
// the present wiggles (three times, harder each time), bursts open (paper flies, the lid pops off, no box left) and
// another elf hops out, says hi and prances out too. Click an elf and it answers. ?elf=1 sends one in right away (any
// day, any hour), ?elf=0 = never. (2026-11-29)
// G hat, g hat shade, W fur trim / pompom, S skin, s skin shade, e eye, m mouth, R collar, T tunic, t tunic shade,
// K belt, Y buckle, L stripy legs (red), l (white), H curly shoes
const ELF_DROP_LINES = ['Special delivery!', 'Do not open until Christmas!', 'Ho ho ho!', "Santa says hi!"];
const ELF_POP_LINES = ['Surprise!', 'Ta-da!', 'Merry Christmas!', "Phew, it was stuffy in there!", 'Ho ho ho!'];
const ELF_LINES = ELF_DROP_LINES.concat(ELF_POP_LINES, ['Back to the workshop!', 'Have you been good this year?']);
let elfPending = params.get('elf') === '1';
const elf = newCritter_();
elf.carry = false; elf.hop = -9;
const bigGift = { on: false, shake: 0, burstAt: -9 };   // the present by the tree: shake 0 / 0.5 / 0.7 / 1, burstAt = TIME it burst (paper flies ~1.3 s)
// beside the presents right of the tree (its cells are 27-28, the presents 29), above the island; the elf on the cell to its right
const BIG_GIFT_CELL = [30, 20], ELF_DROP = [31, 20], ELF_DROP_FACE = 'left', BIG_GIFT_X = 241, BIG_GIFT_YB = 168;
let ELF_FRAMES = null;
function elfFrames_() {
  if (ELF_FRAMES) return ELF_FRAMES;
  const p = ELF_PAL, F = {};
  F.rightA = bakeRows(ELF_R_A, p); F.rightB = bakeRows(ELF_R_B, p); F.leftA = bakeRows(ELF_R_A, p, true); F.leftB = bakeRows(ELF_R_B, p, true);
  F.downA = bakeRows(ELF_D_A, p); F.downB = bakeRows(ELF_D_B, p); F.upA = bakeRows(ELF_U_A, p); F.upB = bakeRows(ELF_U_B, p);
  return (ELF_FRAMES = F);
}
const elfOn_ = () => params.has('elf') ? params.get('elf') !== '0' : CHRISTMAS;
const elfHours_ = () => { const z = zoneDay(); return z.wd !== 'sat' && z.wd !== 'sun' && !closedDay_(z.key) && world.hour >= 9 && world.hour < 17; };
function* elfLife() {
  if (!elfOn_()) return;
  let next = TIME + rnd(60, 420);   // the first one a few minutes after the page opens
  for (;;) {
    yield () => elfPending || (TIME >= next && elfHours_());
    elfPending = false;
    if (!townhallNow_()) yield* elfVisit();
    next = TIME + rnd(300, 900);   // 5-15 min until the next
  }
}
function* elfVisit() {
  elfFrames_();
  const SPD = 42, [gx, gy] = BIG_GIFT_CELL, row = chance(0.5) ? 25 : 26;
  Object.assign(elf, { present: true, carry: true, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk', hop: -9 });
  yield* walkStraight(elf, 0, row * C8, SPD);
  elf.tx = 0; elf.ty = row;
  if (yield* walkTo(elf, ELF_DROP[0], ELF_DROP[1], SPD)) {
    elf.dir = ELF_DROP_FACE; elf.pose = 'stand';
    yield 0.6;
    elf.carry = false;
    Object.assign(bigGift, { on: true, shake: 0, burstAt: -9 }); blocked[idx(gx, gy)] = 1;   // nobody walks through it
    if (chance(0.8)) say_(elf, pick(ELF_DROP_LINES), 3, true);
    yield 1.5;
  }
  elf.carry = false;
  yield* elfLeave_(row, SPD);
  if (!bigGift.on) return;
  yield rnd(120, 240);   // a few minutes later it starts to wiggle
  for (const [amp, len, rest] of [[0.5, 0.7, 1.4], [0.7, 0.9, 1.1], [1, 1.6, 0]]) {
    bigGift.shake = amp; yield len; bigGift.shake = 0; if (rest) yield rest;
  }
  // and bursts open: no box left, an elf hops out where it stood
  Object.assign(bigGift, { on: false, shake: 0, burstAt: TIME }); blocked[idx(gx, gy)] = 0;
  Object.assign(elf, { present: true, carry: false, px: gx * C8, py: gy * C8, tx: gx, ty: gy, dir: 'down', pose: 'stand', hop: TIME });
  say_(elf, pick(ELF_POP_LINES), 3, true);
  yield 2.4;
  yield* elfLeave_(chance(0.5) ? 25 : 26, SPD);
}
function* elfLeave_(row, spd) {
  yield* walkTo(elf, 0, row, spd);
  yield* walkStraight(elf, hallX(), row * C8, spd);
  Object.assign(elf, { present: false, tx: -1, ty: -1 });
}
function drawBigGift_(x, yb, dx, dy, w = 11, h = 9) {   // red box (11 x 9 by the tree, 9 x 7 in the elf's arms), gold ribbon and a big bow; x = left edge, yb = bottom
  const X = x + dx, top = yb - h + dy, c = '#d9302a', rb = '#f2c43c', cx = X + (w >> 1);
  box(X, top, w, h, c); R(X, top, w, 1, mixC(c, '#ffffff', 0.3)); R(X, top + 2, w, 1, shade(c, 0.82)); R(X, top + h - 1, w, 1, shade(c, 0.78));
  R(cx, top, 1, h, rb); R(X, top + (h >> 1) + 1, w, 1, rb);
  if (w < 11) { P(cx - 1, top - 1, rb); P(cx + 1, top - 1, rb); return; }   // carried: a small bow, so the elf's face shows over it
  R(cx - 3, top - 3, 2, 2, rb); R(cx + 2, top - 3, 2, 2, rb); P(cx - 1, top - 1, rb); P(cx + 1, top - 1, rb); P(cx, top - 1, shade(rb, 0.8));
}
function drawBigGiftSpot_() {   // the present by the tree, or the paper flying off it as it bursts
  if (bigGift.on) {
    const s = bigGift.shake, f = TIME * (s >= 1 ? 26 : 16) | 0;
    const dx = !s ? 0 : s < 0.7 ? (f % 4 < 2 ? 1 : 0) : (f % 2 ? 1 : -1), dy = s >= 1 && (TIME * 7 | 0) % 2 ? -1 : 0;
    if (!CLASSIC) groundShadow_(BIG_GIFT_X + 5, BIG_GIFT_YB, 6);
    drawBigGift_(BIG_GIFT_X, BIG_GIFT_YB, dx, dy);
    return;
  }
  const age = TIME - bigGift.burstAt;
  if (age < 0 || age > 1.3) return;
  const cx = BIG_GIFT_X + 5, cy = BIG_GIFT_YB - 5, cols = ['#d9302a', '#f2c43c', '#f2ebe0', '#d9302a', '#2f8a46'];
  for (let k = 0; k < 18; k++) {   // shreds of paper and ribbon, flung up and out, falling back
    const a = -Math.PI * (0.08 + 0.84 * hash(k, 7)), v = 28 + 44 * hash(k, 11);
    const x = cx + Math.cos(a) * v * age, y = cy + Math.sin(a) * v * age + 70 * age * age;
    if (y < BIG_GIFT_YB + 2) R(Math.round(x), Math.round(y), k % 3 ? 1 : 2, 1, cols[k % cols.length]);
  }
  const ly = BIG_GIFT_YB - 10 - 46 * age + 60 * age * age, lx = BIG_GIFT_X - 1 - 9 * age;   // the lid pops off to the left
  if (ly < BIG_GIFT_YB) { box(Math.round(lx), Math.round(ly), 13, 2, '#d9302a'); R(Math.round(lx) + 6, Math.round(ly), 1, 2, '#f2c43c'); }
}
function drawElf(t) {
  const F = elfFrames_(), walking = t.pose === 'walk', X = snap(t.px), Y = snap(t.py), f = walking && Math.floor(t.walkT * 6) % 2 ? 'B' : 'A';
  const pop = TIME - t.hop;   // just hopped out of the present: one big jump
  const lift = walking ? Math.round(Math.abs(Math.sin(t.walkT * 9)) * 2.5) : pop >= 0 && pop < 0.7 ? Math.round(Math.sin(pop / 0.7 * Math.PI) * 7) : 0;   // prancing: a little bounce each step
  if (!CLASSIC) groundShadow_(X + 4, Y + 8, lift > 2 ? 3 : 4);
  const sx = X, sy = Y + 8 - 15 - lift;   // feet on the cell's bottom edge like everyone else
  // carrying the present in its arms, in front of it (2026-11-29): over the body from the chin down, the face
  // peeking over the bow; from behind, the box sticks out either side of it
  const gx = t.dir === 'right' ? sx + 5 : t.dir === 'left' ? sx - 5 : sx;   // sideways: held out in front, the body still showing behind it
  if (t.carry && t.dir === 'up') drawBigGift_(gx, sy + 14, 0, 0, 9, 7);
  blit(F[t.dir + f], sx, sy);
  if (t.carry && t.dir !== 'up') {
    drawBigGift_(gx, sy + 16, 0, 0, 9, 7);
    if (t.dir === 'down') { P(sx - 1, sy + 12, ELF_PAL.S); P(sx + 9, sy + 12, ELF_PAL.S); }   // hands round the sides
  }
  t.headX = sx + 4; t.headTop = sy;
  t.box = t.carry ? [sx - 5, sy, 19, 16] : [sx - 1, sy, 11, 15];
}

// ---------------------------------------------------------------- the holidays: desk elves, mice, Santa's cleanup (2026-12-19)
// Dates in HOLS (next to the tree). ?date=2026-12-25 previews a day.
// Desk elves (HOLS.deskElves, Dec 21-24): 3-4 elves come in at 8, sit at empty island desks and type away, wander to
// the kitchen now and then, and head home at 6. If a desk's owner turns up, its elf moves to another desk.
// Mice (Dec 24 from 5 pm and all Christmas Day): with the office empty, 4 mice come out. ("Not a creature was stirring,
// not even a mouse"... well.) They scurry along the walls, sniff about and nibble crumbs in the kitchen.
// The cleanup (HOLS.cleanup, Dec 26-Jan 3, 8-6 every day): Santa, sack on his back, and 3 elves with brooms. They sweep
// up the wrapping paper, cart boxes out to the hallway, and take down the tinsel and then the tree's trimmings (see
// xmasStage_). Santa empties his sack out in the hallway now and then. Click any of them and they answer.
const DANCE_ELF_LINES = ['Jingle bell rock!', 'No desk? No problem!', "Let's dance!"];
const WORKSHOP_LINES = ['Tap tap tap!', 'One more for the sleigh!', "That's a wrap!", 'Where did I put the bows?'];
const POTLUCK_ELF_LINES = ['Yum!', 'Is that a Skor bar trifle?', 'Save me a donut!', 'Best potluck ever!', 'Who made the Causa?'];
const elfLines_ = e => e.pose === 'dance' ? DANCE_ELF_LINES : e.seat && e.seat.kind === 'lunch' ? (potluckNow_() ? POTLUCK_ELF_LINES : WORKSHOP_LINES) : DESK_ELF_LINES;
const DESK_ELF_LINES = ['Checking it twice!', 'Naughty or nice... nice!', 'So many emails!', 'Is it lunch yet?', 'A quote for 200 candy canes!', 'Toy orders are way up!', 'Back to work, elves!'];
const CREW_LINES = ['Sweep sweep sweep!', 'So much wrapping paper!', 'Careful with the tinsel!', 'One more box!', "This one's empty too!", 'Almost done, Santa!', 'Who opened all of these?'];
const SANTA_LINES = ['Ho ho ho!', 'What a wonderful mess!', 'Who left these cookie crumbs?', 'Easy with those baubles!', 'Now, Dasher! Now, Dancer! Now, cleanup!', 'Merry Christmas to all!', 'Same time next year, elves!'];
const MOUSE_LINES = ['Squeak!', "'Twas the night before Christmas...", 'Not a creature was stirring... except us!', 'Not even a mouse? Oops.', 'The stockings were hung by the chimney with care.', 'Happy Christmas to all, and to all a good night!', 'Any cookies left?'];
const CREW_POSES = ['stand', 'walk', 'sit', 'sweep', 'reach', 'dance'];
// who works today and when: from the date, so every screen agrees
let crewPlanKey = '', crewPlanMemo = null;
function crewPlan_() {
  const key = zoneDay().key;
  if (key === crewPlanKey) return crewPlanMemo;
  let s = 7; for (const ch of key) s = (Math.imul(s, 31) + ch.charCodeAt(0)) | 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const desk = onDay_(key, HOLS.deskElves) ? 3 + (r() < 0.5 ? 1 : 0) : 0, clean = desk ? 0 : inRange_(key, HOLS.cleanup) ? 3 : 0;
  const ins = [0, 1, 2, 3].map(() => 8 + r() * 0.2);   // desk and cleanup elves: 8 am to 6 pm (2026-12-21), a few minutes apart
  const outs = [0, 1, 2, 3].map(() => 18 + r() * 0.2);
  // the workshop elf: the first one in works at the kitchen table, building presents, so there's always one there (2026-12-21)
  let shop = -1; for (let k = 0; k < desk; k++) if (shop < 0 || ins[k] < ins[shop]) shop = k;
  crewPlanKey = key;
  return (crewPlanMemo = { desk, clean, ins, outs, shop });
}
function crewMode_(e) {
  const p = crewPlan_(), h = world.hour;
  if (h < p.ins[e.k] || h >= p.outs[e.k]) return null;
  return e.k < p.desk ? 'desk' : e.k < p.clean ? 'clean' : null;
}
const santaOn_ = () => params.get('santa') === '1' || (inRange_(zoneDay().key, HOLS.cleanup) && world.hour >= 8.1 && world.hour < 17.95);   // 8-6, like his elves
function miceOn_(k) {
  if (params.has('mice')) return params.get('mice') !== '0';
  const key = zoneDay().key;
  return dn_(key) === dn_(HOLS.miceDay) || (dn_(key) === dn_(HOLS.miceFrom[0]) && world.hour >= HOLS.miceFrom[1]);
}
const crew = [0, 1, 2, 3].map(k => Object.assign(newCritter_(), { k, carry: false, broom: false, seat: null }));
const mice = [0, 1, 2, 3].map(k => Object.assign(newCritter_(), { k, act: '', hd: k % 2 ? 'left' : 'right' }));
const SANTA_LOOK = CHARS['8100500'].look;
const santa = { role: 'santa', talk: 1, present: false, hidden: false, seated: false, headset: false, bag: false,
  px: 0, py: 0, tx: -1, ty: -1, dir: 'right', walkT: 0, pose: 'stand', bubble: null, headX: 0, headTop: 0, v: {}, frames: null, look: SANTA_LOOK };
// where they go
const HOL_FLOOR = FLOOR.filter(([x]) => x >= 7);
const KITCHEN_CELLS = HOL_FLOOR.filter(([x, y]) => x >= 26 && x <= 34 && y >= 22);
const WALL_CELLS = HOL_FLOOR.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !FLOOR_SET_.has(idx(x + dx, y + dy)) && !isSeat[idx(x + dx, y + dy)]));
const faceTo_ = (x, y, tx, ty) => Math.abs(tx - x) > Math.abs(ty - y) ? (tx > x ? 'right' : 'left') : ty > y ? 'down' : 'up';
const TREE_MID = [(TREE_CORNER.x0 + TREE_CORNER.x1) / 2, (TREE_CORNER.y0 + TREE_CORNER.y1) / 2];
const TREE_JOBS = HOL_FLOOR.filter(([x, y]) => Math.abs(x - TREE_MID[0]) + Math.abs(y - TREE_MID[1]) <= 3.5).map(([x, y]) => [x, y, faceTo_(x, y, TREE_MID[0], TREE_MID[1])]);
const TINSEL_JOBS = [];
for (const t of TABLES) if (t.tinsel != null) {
  const add = (x, y, face) => { if (FLOOR_SET_.has(idx(x, y))) TINSEL_JOBS.push([x, y, face]); };
  for (let x = t.x0; x <= t.x1; x++) { add(x, t.y0 - 1, 'down'); add(x, t.y1 + 1, 'up'); }
  for (let y = t.y0; y <= t.y1; y++) { add(t.x0 - 1, y, 'right'); add(t.x1 + 1, y, 'left'); }
}
const ELF_DESKS = deskSeats.filter(s => [14, 18, 24, 28, 34, 38].includes(s.x));   // the island desks
// someone's in it, or it's someone's desk today: its owner, or a floater (or anyone) who has it for the day (2026-12-21: elves never share a chair)
const bumped_ = s => !!(s.occ && !crew.includes(s.occ)) || !!s.claimed || !!(s.owner && (s.owner.today || s.owner.present)) || workers.some(o => o.home === s && (o.today || o.present));
// An island desk if there's one free, else a side seat at the kitchen table, else none (they dance by the tree) (2026-12-21)
const ELF_LUNCH = LUNCH_SEATS.filter(s => (s.face === 'left' || s.face === 'right') && s.y !== 23);   // not the middle ones: their work would sit on the tray (a point-and-pick marker)
const shopElf_ = e => crewPlan_().shop === e.k;
function elfSeat_(e) {
  for (const list of shopElf_(e) ? [ELF_LUNCH, ELF_DESKS] : [ELF_DESKS, ELF_LUNCH]) { const ok = list.filter(s => (!s.elf || s.elf === e) && !bumped_(s)); if (ok.length) return pick(ok); }
  return null;
}
function* elfDance_(e, spd) {   // no seat anywhere: dance by the tree for a bit, then look again
  const taken = new Set(crew.filter(o => o !== e && o.present && o.tx >= 0).map(o => idx(o.tx, o.ty)));
  const spots = TREE_JOBS.filter(([x, y]) => !taken.has(idx(x, y))), [x, y] = pick(spots.length ? spots : TREE_JOBS);
  if (!(e.tx === x && e.ty === y) && !(yield* walkTo(e, x, y, spd))) { yield 3; return; }
  e.pose = 'dance'; e.dir = 'down';
  if (chance(0.4)) say_(e, pick(DANCE_ELF_LINES), 3, true);
  const end = TIME + rnd(20, 45);
  while (TIME < end && crewMode_(e) === 'desk' && !elfSeat_(e)) yield 3;
  e.pose = 'stand';
}
function elfSit_(e, s) { s.elf = e; Object.assign(e, { present: true, seat: s, px: s.x * C8, py: s.y * C8, tx: s.x, ty: s.y, dir: s.face, pose: 'sit' }); }
function elfStand_(e) { if (e.seat) { if (e.seat.elf === e) e.seat.elf = null; e.seat = null; } if (e.pose === 'sit') e.pose = 'stand'; }
// ---- the wrapping paper on the floor: [x, y, kind, colours, cell x, cell y]; the first ones stay longest. Lots round the
// tree, the rest all over the office. From a fixed hash, so every screen has the same mess.
const SCRAP_COLS = [['#d9302a', '#f2c43c'], ['#2f8a46', '#f2ebe0'], ['#3b6fd6', '#f2ebe0'], ['#f2c43c', '#d9302a'], ['#8b5cf6', '#f2c43c'], ['#f2ebe0', '#d9302a']];
const SCRAPS = (() => {
  const near = HOL_FLOOR.filter(([x, y]) => Math.abs(x - TREE_MID[0]) + Math.abs(y - TREE_MID[1]) <= 7), out = [];
  for (let k = 0; k < 170; k++) {
    const list = k % 5 < 2 && near.length ? near : HOL_FLOOR, [cx, cy] = list[Math.floor(hash(k, 101) * list.length)];
    out.push([cx * C8 + 1 + Math.floor(hash(k, 102) * 4), cy * C8 + 2 + Math.floor(hash(k, 103) * 4), Math.floor(hash(k, 104) * 6), SCRAP_COLS[Math.floor(hash(k, 105) * SCRAP_COLS.length)], cx, cy]);
  }
  return out;
})();
function drawScrap_([x, y, kind, [c, rb]]) {
  if (kind === 0) { R(x, y, 3, 2, c); P(x + 1, y - 1, c); P(x, y, mixC(c, '#ffffff', 0.35)); P(x + 2, y + 1, shade(c, 0.7)); P(x + 1, y, rb); }   // a crumpled ball of paper
  else if (kind === 1) { R(x, y, 4, 2, c); P(x + 4, y + 1, c); P(x - 1, y, c); P(x + 1, y, rb); P(x + 3, y + 1, rb); }   // a torn sheet
  else if (kind === 2) { P(x, y, rb); P(x + 1, y + 1, rb); P(x + 2, y, rb); P(x + 3, y + 1, rb); P(x + 4, y, shade(rb, 0.8)); }   // a curl of ribbon
  else if (kind === 3) { R(x, y, 3, 2, '#f7f2ea'); P(x + 3, y, '#e8e2f0'); P(x + 1, y + 1, '#e8e2f0'); }   // tissue paper
  else if (kind === 4) { R(x - 1, y, 6, 3, '#c8965a'); R(x - 1, y, 6, 1, '#e0b47a'); P(x + 2, y + 1, '#e8d8a8'); }   // a flattened box
  else { P(x, y, rb); P(x + 2, y, rb); P(x + 1, y + 1, shade(rb, 0.8)); P(x, y + 2, rb); P(x + 2, y + 2, rb); }   // a bow
}
let messCap = null, messN = -1;
function drawMess_() {   // on the floor, under everyone; captured once per amount (it shrinks every few minutes during the cleanup)
  const n = Math.round(SCRAPS.length * messLevel_()), x0 = 6 * C8, w = (GX - 6) * C8, h = GY * C8;
  if (n !== messN) { messN = n; messCap = n ? capture_(x0, 0, w, h, () => { for (let k = 0; k < n; k++) drawScrap_(SCRAPS[k]); }) : null; }
  if (messCap) blitCap_(messCap, x0, 0, w, h);
}
// ---- the potluck (HOLS.potluck): the team's menu on the kitchen table, along its top and bottom edges (the middle is
// the tray, a point-and-pick marker: nothing on it), and the donuts in their box on the kitchen island
const potluckNow_ = () => params.get('potluck') === '1' || (dn_(zoneDay().key) === dn_(HOLS.potluck[0]) && world.hour >= HOLS.potluck[1] && world.hour < HOLS.potluck[2]);
SPOTS.potluck = { dur: [6, 14], icon: 'food', spots: [[38, 19, 'down'], [40, 19, 'down'], [41, 19, 'down'], [38, 26, 'up'], [39, 26, 'up'], [41, 26, 'up']]
  .filter(([x, y]) => FLOOR_SET_.has(idx(x, y))).map(([x, y, face]) => ({ x, y, face })) };
const DISH_PAL = { W: '#ffffff', w: '#c4baa8', e: '#b8483a', u: '#5a8ac8', h: '#d8805a', b: '#8a5a33', t: '#e0b06a', r: '#d9302a', g: '#3f9a4a', G: '#2a7034', y: '#f2c43c', Y: '#e89a2a', k: '#5a3a2a',
  c: '#f2e6c8', n: '#c8945a', s: '#a8442a', o: '#b07a40', m: '#fbf8f0', q: '#c8dce8', d: '#6a3a20' };
// Two bands, the table's full width: [x, top y, rows]. 8 px dishes edge to edge, so it looks full.
const DISHES_TOP = [   // y 160-169: over the table's top rows, under whoever sits at row 21
  [305, 161, ['bbbbbbbb', 'brtgbrtb', 'bttrbtgb', 'bbbbbbbb', 'brtgbtrb', 'btrtbgtb', 'bbbbbbbb']],   // Bruschetta Bites on a board
  [313, 160, ['..wwww..', '.wWWWWw.', 'wWyyyyWw', 'wWggggWw', 'wWyyyyWw', 'wWyrryWw', '.wWWWWw.', '..wwww..']],   // Causa Peruana: potato, avocado
  [321, 161, ['.eeeeee.', 'eccnccce', 'ecnccgce', 'ecccncce', 'ecgcccne', 'eccnccce', '.eeeeee.']],   // Chicken Alfredo in a baking dish
  [329, 160, ['.ooooo.', 'oGgGgGo', 'ogrgGgo', 'oGgGrgo', 'ogGgGgo', 'oGgrgGo', '.ooooo.']],   // green salad in a wooden bowl
];
const DISHES_BOTTOM = [   // y 198-206: over the table's bottom rows, under whoever sits at row 25
  [305, 199, ['..wwww..', '.wWWWWw.', 'wWrmrmWw', 'wWmgmrWw', 'wWrmgmWw', '.wWWWWw.', '..wwww..']],   // Caprese salad
  [313, 199, ['.uuuuuu.', 'uyYyyYyu', 'uYygYyYu', 'uyYyYygu', 'uYyyYyYu', '.uuuuuu.']],   // macaroni salad in a blue bowl
  [321, 199, ['wwwwwwww', 'wsssshWw', 'wWsssssw', 'wsssshWw', 'wWsssshw', 'wwwwwwww']],   // Taiwanese sausages on a platter
  [329, 198, ['.qqqqq.', 'qcYcdcq', 'qdcYcYq', 'qcdcYcq', 'qYcdcdq', 'qcYdcYq', '.qqqqq.']],   // Skor bar chocolate trifle, in a glass bowl
];
const POTLUCK_CAPS = [null, null];
function drawPotluckBand_(k) {
  if (!potluckNow_()) return;
  const y0 = k ? 196 : 158, list = k ? DISHES_BOTTOM : DISHES_TOP;
  if (!POTLUCK_CAPS[k]) POTLUCK_CAPS[k] = capture_(303, y0, 35, 13, () => list.forEach(([x, y, rows]) => drawMap_(rows, x, y, DISH_PAL)));
  blitCap_(POTLUCK_CAPS[k], 303, y0, 35, 13);
}
function drawDonutBox_(x, y) {   // the donuts, a dozen-box with six left, open on the kitchen island
  if (!potluckNow_()) return;
  box(x, y, 14, 9, '#f4c8d4'); R(x, y, 14, 1, '#fbe2ea');
  const icing = ['#f08ab0', '#6a3a20', '#f2ebe0', '#f2c43c', '#f08ab0', '#6a3a20'];
  for (let k = 0; k < 6; k++) {
    const dx = x + 1 + (k % 3) * 4, dy = y + 1 + Math.floor(k / 3) * 4;
    R(dx, dy, 4, 4, icing[k]); P(dx, dy, '#f4c8d4'); P(dx + 3, dy + 3, '#d8a060'); R(dx + 1, dy + 1, 2, 2, '#f4c8d4');   // a ring, hole in the middle
  }
}
// ---- the elves (desk and cleanup): the delivery elf's sprites in three outfits, plus sitting at a desk, typing
const ELF_SIT_A = ELF_R_A.slice(0, 12).concat(['...LlLlL.', '.......l.', '.......HH']);
const ELF_SIT_B = ELF_SIT_A.map((r, j) => j === 10 ? '..KKKYKKS' : j === 11 ? '..tTTTT..' : r);
const CREW_FRAMES = [];
function crewFrames_(k) {
  const i = k % CREW_PALS.length;
  if (CREW_FRAMES[i]) return CREW_FRAMES[i];
  const p = CREW_PALS[i], F = {};
  F.rightA = bakeRows(ELF_R_A, p); F.rightB = bakeRows(ELF_R_B, p); F.leftA = bakeRows(ELF_R_A, p, true); F.leftB = bakeRows(ELF_R_B, p, true);
  F.downA = bakeRows(ELF_D_A, p); F.downB = bakeRows(ELF_D_B, p); F.upA = bakeRows(ELF_U_A, p); F.upB = bakeRows(ELF_U_B, p);
  F.sitRightA = bakeRows(ELF_SIT_A, p); F.sitRightB = bakeRows(ELF_SIT_B, p); F.sitLeftA = bakeRows(ELF_SIT_A, p, true); F.sitLeftB = bakeRows(ELF_SIT_B, p, true);
  return (CREW_FRAMES[i] = F);
}
function* crewLife(e) {
  for (;;) {
    const mode = crewMode_(e);
    if (!mode) { yield 5; continue; }
    crewFrames_(e.k);
    const SPD = 34;
    if (TIME < 5 || e.resume) {   // the page opened mid-shift (or took over from another screen): already at it
      e.resume = false;
      if (mode === 'desk') { const s = elfSeat_(e); if (s) elfSit_(e, s); else { const [x, y] = pick(TREE_JOBS); Object.assign(e, { present: true, px: x * C8, py: y * C8, tx: x, ty: y, pose: 'stand', dir: 'down' }); } }
      else { const [x, y] = pick(HOL_FLOOR); Object.assign(e, { present: true, px: x * C8, py: y * C8, tx: x, ty: y, pose: 'stand', dir: 'down', broom: true }); }
    } else yield* crewIn_(e, SPD);
    if (mode === 'desk') yield* deskShift_(e, SPD); else yield* cleanShift_(e, SPD);
    yield* crewOut_(e, SPD);
  }
}
const crewRow_ = e => e.k % 2 ? 25 : 26;
function* crewIn_(e, spd) {
  const row = crewRow_(e);
  Object.assign(e, { present: true, carry: false, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk', dir: 'right' });
  yield* walkStraight(e, 0, row * C8, spd);
  e.tx = 0; e.ty = row;
}
function* crewOut_(e, spd) {
  elfStand_(e);
  if (e.present && e.tx >= 0) {
    const row = crewRow_(e);
    yield* walkTo(e, 0, row, spd);
    yield* walkStraight(e, hallX(), row * C8, spd);
  }
  Object.assign(e, { present: false, tx: -1, ty: -1, carry: false, broom: false });
}
function* deskShift_(e, spd) {
  let nextBreak = TIME + rnd(600, 2400), nextSwap = TIME + rnd(900, 2100);
  while (crewMode_(e) === 'desk') {
    // the others take turns: every 15-35 min, a desk elf goes to build presents at the kitchen table and a table elf
    // goes back to a desk, if there's a free seat on the other side (2026-12-21)
    if (!shopElf_(e) && e.seat && TIME >= nextSwap) {
      nextSwap = TIME + rnd(900, 2100);
      const other = (e.seat.kind === 'lunch' ? ELF_DESKS : potluckNow_() ? [] : ELF_LUNCH).filter(x => !x.elf && !bumped_(x));   // the potluck: the table's for the people
      if (other.length) {
        const s = pick(other);
        elfStand_(e); s.elf = e;
        if (yield* walkTo(e, s.x, s.y, spd)) { elfSit_(e, s); if (chance(0.3)) say_(e, pick(elfLines_(e)), 3, true); }
        else s.elf = null;
        continue;
      }
    }
    // the workshop elf at a desk (the kitchen table was full): back to the table as soon as a seat there frees up
    const toShop = shopElf_(e) && e.seat && e.seat.kind !== 'lunch' && ELF_LUNCH.some(x => (!x.elf || x.elf === e) && !bumped_(x));
    if (!e.seat || bumped_(e.seat) || toShop) {   // find a desk (again, if its owner just came in)
      elfStand_(e);
      const s = elfSeat_(e);
      if (!s) { yield* elfDance_(e, spd); continue; }
      s.elf = e;   // spoken for
      if (!(yield* walkTo(e, s.x, s.y, spd))) { s.elf = null; yield 5; continue; }
      elfSit_(e, s);
      if (chance(0.3)) say_(e, pick(elfLines_(e)), 3, true);
    }
    if (TIME >= nextBreak && !shopElf_(e)) {   // a trip to the kitchen, then back to the same desk if it's still free (the workshop elf's already there)
      const s = e.seat, sp = pick([...SPOTS.coffee.spots, ...SPOTS.water.spots, ...SPOTS.fridge.spots]);
      elfStand_(e);
      if (s) s.elf = e;
      if (yield* walkTo(e, sp.x, sp.y, spd)) { e.dir = sp.face; e.pose = 'stand'; if (chance(0.5)) say_(e, pick(DESK_ELF_LINES), 3, true); yield rnd(8, 20); }
      nextBreak = TIME + rnd(1200, 2700);
      if (s && s.elf === e && !bumped_(s) && (yield* walkTo(e, s.x, s.y, spd))) elfSit_(e, s);
      else if (s && s.elf === e) s.elf = null;
      continue;
    }
    if (chance(0.004)) say_(e, pick(elfLines_(e)), 3, true);
    yield 1;   // checks every second whether someone needs the desk
  }
}
// what needs doing at this point of the cleanup: [x, y, face, pose]
function cleanJob_(st) {
  const n = Math.round(SCRAPS.length * messLevel_());
  if (n && chance(0.8)) { const s = SCRAPS[Math.floor(rand() * n)]; return [s[4], s[5], pick(['left', 'right', 'down']), 'sweep']; }
  if (st >= 3 && st < 4.5 && TINSEL_JOBS.length && chance(0.7)) { const j = pick(TINSEL_JOBS); return [j[0], j[1], j[2], 'reach']; }
  if (st >= 4.5 && st < 8.3 && TREE_JOBS.length && chance(0.7)) { const j = pick(TREE_JOBS); return [j[0], j[1], j[2], 'reach']; }
  const [x, y] = pick(st >= 8.3 && TREE_JOBS.length && chance(0.5) ? TREE_JOBS : HOL_FLOOR);   // the last of the pine needles
  return [x, y, pick(['left', 'right', 'down']), 'sweep'];
}
function* cleanShift_(e, spd) {
  e.broom = true;
  while (crewMode_(e) === 'clean') {
    const st = xmasStage_(), j = cleanJob_(st);
    if (!(yield* walkTo(e, j[0], j[1], spd))) { yield 2; continue; }
    e.dir = j[2]; e.pose = j[3];
    if (chance(0.12)) say_(e, pick(CREW_LINES), 3, true);
    yield rnd(6, 16);
    e.pose = 'stand';
    if ((messLevel_() > 0 || (st >= 4.5 && st < 8.3)) && chance(0.25)) yield* cartOut_(e, spd);
  }
}
function* cartOut_(e, spd) {   // a box of paper (or of baubles) out to the hallway, and back
  const row = crewRow_(e);
  e.carry = true;
  yield* walkTo(e, 0, row, spd);
  yield* walkStraight(e, hallX(), row * C8, spd);
  Object.assign(e, { present: false, carry: false, tx: -1, ty: -1 });
  yield rnd(20, 50);
  if (crewMode_(e) !== 'clean') return;
  yield* crewIn_(e, spd);
}
function* santaLife() {
  const row = 25, SPD = 24;
  for (;;) {
    while (!santaOn_()) yield 5;
    santa.frames = santa.frames || framesFor_(SANTA_LOOK);
    if (TIME < 5 || santa.resume) {
      santa.resume = false;
      const [x, y] = pick(TREE_JOBS.length ? TREE_JOBS : HOL_FLOOR);
      Object.assign(santa, { present: true, px: x * C8, py: y * C8, tx: x, ty: y, pose: 'stand', dir: 'down' });
    } else {
      Object.assign(santa, { present: true, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk' });
      yield* walkStraight(santa, 0, row * C8, SPD);
      santa.tx = 0; santa.ty = row;
      say_(santa, 'Ho ho ho!', 3, true);
    }
    let stops = 0, trip = irnd(5, 9);
    while (santaOn_()) {
      const j = cleanJob_(xmasStage_());
      if (yield* walkTo(santa, j[0], j[1], SPD)) {
        santa.dir = j[2]; santa.pose = 'stand';
        if (chance(0.3)) say_(santa, pick(SANTA_LINES), 3.5, true);
        yield rnd(8, 20);
      } else yield 2;
      if (++stops >= trip && santaOn_()) {   // the sack's full: out to the sleigh with it, and back
        yield* walkTo(santa, 0, row, SPD);
        yield* walkStraight(santa, hallX(), row * C8, SPD);
        Object.assign(santa, { present: false, tx: -1, ty: -1 });
        yield rnd(60, 150);
        if (!santaOn_()) break;
        Object.assign(santa, { present: true, px: hallX(), py: row * C8, pose: 'walk' });
        yield* walkStraight(santa, 0, row * C8, SPD);
        santa.tx = 0; santa.ty = row;
        stops = 0; trip = irnd(5, 9);
      }
    }
    if (santa.present && santa.tx >= 0) {
      say_(santa, 'Merry Christmas to all!', 3.5, true);
      yield* walkTo(santa, 0, row, SPD);
      yield* walkStraight(santa, hallX(), row * C8, SPD);
    }
    Object.assign(santa, { present: false, tx: -1, ty: -1 });
  }
}
function* mouseLife(m) {
  for (;;) {
    while (!miceOn_(m.k)) { if (m.present) Object.assign(m, { present: false, tx: -1, ty: -1 }); yield 5; }
    const [x, y] = pick(WALL_CELLS);   // out of a hole in the wall
    Object.assign(m, { present: true, px: x * C8, py: y * C8, tx: x, ty: y, pose: 'stand', dir: pick(['left', 'right']), act: 'sniff' });
    m.resume = false;
    yield rnd(0, 4);
    while (miceOn_(m.k)) {
      const r = rand();
      let dest;
      if (r < 0.3) dest = pick(KITCHEN_CELLS);
      else if (r < 0.75) dest = pick(WALL_CELLS);
      else { const near = HOL_FLOOR.filter(([a, b]) => Math.abs(a - m.tx) + Math.abs(b - m.ty) <= 4); dest = pick(near.length ? near : WALL_CELLS); }
      m.act = '';
      if (yield* walkTo(m, dest[0], dest[1], rnd(14, 20))) {   // a scamper, not a dash (was 45-65: too fast)
        m.pose = 'stand'; m.act = r < 0.3 ? 'nibble' : 'sniff';
        if (chance(0.07)) say_(m, pick(MOUSE_LINES), 3.5, true);
        yield r < 0.3 ? rnd(6, 16) : rnd(1.5, 7);
      } else yield 1;
    }
  }
}
// ---- drawing
function drawCarton_(x, yb, w, h) {   // a cardboard box, taped
  box(x, yb - h, w, h, '#c8965a'); R(x, yb - h, w, 1, '#e0b47a'); R(x + (w >> 1), yb - h, 1, h, '#efe2b8'); R(x, yb - 1, w, 1, '#a07444');
}
function lineP_(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) P(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); }
function drawBroom_(sx, sy, dir, sweeping) {   // sy: where the elf's sprite top would be standing (the bristles stay on the floor)
  const o = sweeping ? Math.round(Math.sin(TIME * 8) * 2) : 0;
  const hx = dir === 'left' ? sx + 1 : sx + 7, bx = (dir === 'left' ? sx - 3 : dir === 'right' ? sx + 10 : sx + 8) + o;
  lineP_(hx, sy + 6, bx, sy + 12, '#8a5a33');
  R(bx - 1, sy + 13, 4, 2, '#d8b060'); P(bx - 1, sy + 14, '#b08a40'); P(bx + 2, sy + 14, '#b08a40');
}
function drawCrewElf(e) {
  const F = crewFrames_(e.k), X = snap(e.px), Y = snap(e.py);
  if (e.pose === 'sit' && e.seat && e.seat.kind === 'lunch') { drawElfWorkshop_(e, F, X, Y); return; }   // the kitchen table: building a present
  e.sitSeat = null;
  if (e.pose === 'sit' && e.seat) {   // at a desk: typing in bursts
    const s = e.seat, typing = (TIME * 0.5 + e.k * 0.37) % 1 < 0.7, f = typing && ((TIME * 8 + e.k) | 0) % 2 ? 'B' : 'A';
    const sx = X + (s.back || 0) + (s.face === 'left' ? -1 : 2), sy = Y + 8 - 15 - 1 + (s.dy || 0);   // on the chair, up to the desk
    blit(F[(s.face === 'left' ? 'sitLeft' : 'sitRight') + f], sx, sy);
    e.headX = sx + 4; e.headTop = sy; e.box = [sx - 1, sy, 11, 15];
    return;
  }
  const dancing = e.pose === 'dance', beat = TIME * 3.2 + e.k * 0.7;
  const walking = e.pose === 'walk', f = (walking && Math.floor(e.walkT * 6) % 2) || (dancing && Math.floor(beat) % 2) ? 'B' : 'A';
  const lift = walking ? Math.round(Math.abs(Math.sin(e.walkT * 9)) * 2.5) : e.pose === 'reach' && (TIME * 2.5 + e.k * 0.3) % 1 < 0.35 ? 3
    : dancing && beat % 1 < 0.4 ? 2 : 0;   // reaching: little hops; dancing: a hop on every beat
  const dir = dancing ? ['down', 'left', 'down', 'right'][Math.floor(beat / 2) % 4] : e.dir;   // ...turning side to side
  if (!CLASSIC) groundShadow_(X + 4, Y + 8, lift > 2 ? 3 : 4);
  const sx = X, sy = Y + 8 - 15 - lift, broom = e.broom && !e.carry, gx = e.dir === 'right' ? sx + 5 : e.dir === 'left' ? sx - 5 : sx;
  if (broom && e.dir === 'up') drawBroom_(sx, sy + lift, e.dir, e.pose === 'sweep');
  if (e.carry && e.dir === 'up') drawCarton_(gx, sy + 14, 9, 7);
  blit(F[dir + f], sx, sy);
  if (e.carry && e.dir !== 'up') drawCarton_(gx, sy + 16, 9, 7);
  if (broom && e.dir !== 'up') drawBroom_(sx, sy + lift, e.dir, e.pose === 'sweep');
  e.headX = sx + 4; e.headTop = sy; e.box = e.carry ? [sx - 5, sy, 19, 16] : [sx - 1, sy, 11, 15];
}
// At the kitchen table (no computer there): a toolbox appears out of thin air (a poof of sparkles) and the elf builds
// a present, hammering: planks, then a box, then it's wrapped, and on to the next, about 40 s each (2026-12-21)
const BUILD_COLS = [['#d9302a', '#f2c43c'], ['#2f8a46', '#f2ebe0'], ['#3b6fd6', '#f2ebe0'], ['#8b5cf6', '#f2c43c']];
function drawElfWorkshop_(e, F, X, Y) {
  const s = e.seat, right = s.face !== 'left';
  if (e.sitSeat !== s) { e.sitSeat = s; e.sitT = TIME; }   // just sat down
  const age = TIME - e.sitT, sx = X + (s.back || 0) + (right ? 2 : -1), sy = Y + 8 - 15 - 1 + (s.dy || 0);
  if (potluckNow_()) {   // the potluck's on: no room on the table, so it tucks into a donut instead (a bite now and then)
    const bite = (TIME * 0.7 + e.k * 0.37) % 1 < 0.25, hx = right ? sx + 8 : sx - 2, hy = sy + (bite ? 7 : 9);
    blit(F[(right ? 'sitRight' : 'sitLeft') + (bite ? 'B' : 'A')], sx, sy);
    R(hx, hy, 3, 3, ['#f08ab0', '#6a3a20', '#f2ebe0'][e.k % 3]); P(hx + 1, hy + 1, '#c8965a');   // a donut, iced
    e.headX = sx + 4; e.headTop = sy; e.box = [sx - 1, sy, 11, 15];
    return;
  }
  const top0 = s.y < 23, yb = top0 ? Math.min(sy + 12, 168) : sy + 12;   // in front of it; a top seat's work stays on the table's top edge, off its tray (a point-and-pick marker)
  const ix = right ? sx + 12 : sx - 8, bx = right ? ix + 8 : ix - 8;   // the present in front, the toolbox beyond it
  const cyc = (age - 0.8) % 40, n = Math.floor(Math.max(0, age - 0.8) / 40), hammering = age > 0.8 && cyc < 28;
  const hit = hammering && (TIME * 3 + e.k * 0.3) % 1 < 0.5;
  blit(F[(right ? 'sitRight' : 'sitLeft') + (hit ? 'B' : 'A')], sx, sy);
  if (age < 0.8) {   // poof!
    const r = 2 + age * 9;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; P(Math.round(bx + 3 + Math.cos(a) * r), Math.round(yb - 3 + Math.sin(a) * r * 0.7), k % 2 ? '#fff6c0' : '#f2c43c'); }
    if (age > 0.4) { box(bx, yb - 3, 6, 3, '#d9302a'); }
    e.headX = sx + 4; e.headTop = sy; e.box = [sx - 1, sy, 11, 15];
    return;
  }
  box(bx, yb - 3, 6, 3, '#d9302a'); R(bx, yb - 1, 6, 1, '#a8221e'); R(bx + 1, yb - 5, 4, 1, '#6a6a72'); P(bx + 1, yb - 4, '#6a6a72'); P(bx + 4, yb - 4, '#6a6a72');   // the toolbox and its handle
  const [c, rb] = BUILD_COLS[(n + e.k) % BUILD_COLS.length];
  let top;
  if (cyc < 14) { R(ix, yb - 1, 6, 1, '#c8965a'); R(ix + 1, yb - 2, 4, 1, '#a07444'); top = yb - 2; if (cyc > 7) { R(ix, yb - 3, 6, 1, '#c8965a'); top = yb - 3; } }   // planks
  else if (cyc < 28) { box(ix, yb - 4, 6, 4, '#c8965a'); R(ix, yb - 4, 6, 1, '#e0b47a'); top = yb - 4; }   // nailed into a box
  else {   // wrapped, with a bow (and a twinkle)
    box(ix, yb - 4, 6, 4, c); R(ix + 3, yb - 4, 1, 4, rb); R(ix, yb - 2, 6, 1, rb); P(ix + 2, yb - 5, rb); P(ix + 4, yb - 5, rb);
    if ((TIME * 2 + e.k) % 1 < 0.2) P(ix + 5, yb - 6, '#ffffff');
  }
  if (hammering) {   // the hammer, from its hand down onto the work
    const hx = right ? sx + 8 : sx, hy = sy + 10, cx = ix + 3, cy = hit ? top - 2 : top - (top0 ? 6 : 4);   // (the bottom seats: a shorter swing, clear of the tray)
    lineP_(hx, hy, cx, cy + 1, '#8a5a33'); R(cx - 1, cy - 1, 3, 2, '#7a7a82');
    if (hit && (TIME * 3 + e.k * 0.3) % 1 < 0.12) { P(cx - 2, top - 1, '#fff6c0'); P(cx + 2, top - 1, '#fff6c0'); }   // a little spark on each tap
  }
  e.headX = sx + 4; e.headTop = sy; e.box = [sx - 1, sy, 11, 15];
}
// a little grey mouse (11 x 5, side view only: going up or down it keeps its last side). E ear, e eye, N nose, T tail, f feet
const MOUSE_A = ['.......EE..', '....BBBBBe.', 'TT.BBBBBBBN', '..TbBBBBb..', '....f..f...'];
const MOUSE_B = MOUSE_A.slice(0, 4).concat(['...f....f..']);
const MOUSE_PAL = { B: '#8e8a94', b: '#6a6670', E: '#d8a0a8', e: '#1a1214', N: '#f08a9a', T: '#c8a0a0', f: '#d8a0a8' };
let MOUSE_FRAMES = null;
function drawMouse(m) {
  const F = MOUSE_FRAMES || (MOUSE_FRAMES = { rightA: bakeRows(MOUSE_A, MOUSE_PAL), rightB: bakeRows(MOUSE_B, MOUSE_PAL), leftA: bakeRows(MOUSE_A, MOUSE_PAL, true), leftB: bakeRows(MOUSE_B, MOUSE_PAL, true) });
  if (m.dir === 'left' || m.dir === 'right') m.hd = m.dir;
  const X = snap(m.px), Y = snap(m.py), right = m.hd !== 'left', still = m.pose !== 'walk';
  const f = !still && Math.floor(m.walkT * 14) % 2 ? 'B' : 'A', bob = still && m.act === 'nibble' && (TIME * 5 + m.k * 0.3) % 1 < 0.5 ? 1 : 0;
  const sx = X - 1, sy = Y + 3 + bob;
  if (!CLASSIC) groundShadow_(X + 4, Y + 8, 3);
  blit(F[(right ? 'right' : 'left') + f], sx, sy);
  const nx = right ? sx + 10 : sx;
  if (still && m.act === 'sniff' && (TIME * 7 + m.k * 0.3) % 1 < 0.5) P(nx, sy + 1, '#ffb0c0');   // the nose twitches
  if (still && m.act === 'nibble') P(right ? sx + 11 : sx - 1, sy + 4 - bob, '#e8c890');   // a crumb
  m.headX = right ? sx + 8 : sx + 2; m.headTop = sy; m.box = [sx - 2, sy - 2, 15, 9];
}
// Santa: a person (big, white beard, Santa hat, red suit) with a sack on his back
const SACK_ROWS = ['..kk..', '.SSSS.', 'SSSSSS', 'SSsSSS', 'SSSSSs', '.SSSs.'];
const SACK_PAL = { S: '#b07a40', s: '#8a5a2a', k: '#d9302a' };
let SACK_SPR = null;
function drawSanta(s) {
  if (!SACK_SPR) SACK_SPR = bakeRows(SACK_ROWS, SACK_PAL);
  const X = snap(s.px), Y = snap(s.py), up = s.dir === 'up';
  const at = s.dir === 'right' ? [X - 5, Y - 6] : s.dir === 'left' ? [X + 7, Y - 6] : up ? [X + 1, Y - 5] : [X + 7, Y - 9];
  if (!up) blit(SACK_SPR, at[0], at[1]);   // behind him
  drawPerson(s);
  if (up) blit(SACK_SPR, at[0], at[1]);    // on his back
}

// ---------------------------------------------------------------- Christmas tree (December, Eastern time)
// A decorated tree with a gold star, baubles, twinkling coloured lights and presents, right of the office TV at the
// top of the kitchen (TREE_CORNER). The lights glow after dark. ?xmas=1 previews it any day, ?xmas=0 turns it off.
const CHRISTMAS = XMAS_UP;
// The cleanup (HOLS.cleanup, 2026-12-19): how far along it is, 0 until Dec 26 8 am, then +1 for each day's work (8-6),
// 9 once Jan 3's done. The wrapping paper goes first (gone by the end of Dec 28), then the tinsel (Dec 29), the post
// decorations (Dec 30), the tree's lights (Dec 31), its baubles (Jan 1), the star (Jan 2) and the tree (Jan 3 morning).
let stageAt = -1, stageMemo = 0;
function xmasStage_() {
  if (stageAt === TIME) return stageMemo;
  stageAt = TIME;
  const k = dn_(zoneDay().key) - dn_(HOLS.cleanup[0]);
  return (stageMemo = k < 0 ? 0 : k >= 9 ? 9 : k + clamp((world.hour - 8) / 10, 0, 1));   // the crew works 8-6
}
// Wrapping paper and packaging all over the floor: everything opened on Christmas Day (1), swept up Dec 26-28.
function messLevel_() {
  if (params.has('mess')) return clamp(parseFloat(params.get('mess')) || 0, 0, 1);
  const k = zoneDay().key;
  if (!CHRISTMAS || dn_(k) < dn_(HOLS.miceDay) || dn_(k) > dn_(HOLS.closed[1])) return 0;
  return clamp(1 - xmasStage_() / 3, 0, 1);
}
const giftsOpen_ = () => params.has('mess') || (dn_(zoneDay().key) >= dn_(HOLS.miceDay) && dn_(zoneDay().key) <= dn_(HOLS.closed[1]));
const tinselOn_ = () => CHRISTMAS && xmasStage_() < 3.5;
const postDecorOn_ = () => CHRISTMAS && xmasStage_() < 4.5;
const TREE_PAL = { Y: '#f2c43c', y: '#fff0a0', G: '#2f8a46', g: '#1e6534', D: '#174d28', W: '#6b4226', P: '#c22a2a', p: '#8e1c1c',
  R: '#d9302a', B: '#3b6fd6', S: '#e8e2f0', K: '#3b6fd6', k: '#2a4fa0', Q: '#d9453b', q: '#a8302a', T: '#f2ebe0' };
const TREE_ROWS = (() => {   // 16 x 31, drawn from tiers: star, three layers of branches, trunk, pot
  const rows = [];
  const tiers = [[3, 9, 1, 4], [8, 16, 2, 6], [14, 24, 3, 8]];   // [first row, last row, half-width at top, at bottom]
  for (let j = 0; j < 31; j++) {
    const a = Array(16).fill('.');
    if (j === 0 || j === 2) { a[7] = a[8] = 'Y'; }
    if (j === 1) { a[6] = a[9] = 'Y'; a[7] = 'y'; a[8] = 'Y'; }
    let hw = 0, edge = false;
    for (const [t0, t1, w0, w1] of tiers) if (j >= t0 && j <= t1) { const w = Math.round(w0 + (w1 - w0) * (j - t0) / (t1 - t0)); if (w >= hw) { hw = w; edge = j === t1; } }
    for (let i = 8 - hw; i < 8 + hw; i++) a[i] = edge ? 'g' : i >= 8 + hw - 2 ? 'g' : i === 8 - hw ? 'g' : 'G';
    if (hw > 1 && !edge) a[8 + hw - 1] = 'D';
    if (j === 25 || j === 26) { a[7] = a[8] = 'W'; }
    if (j === 27) for (let i = 5; i <= 10; i++) a[i] = 'P';
    if (j >= 28 && j <= 30) for (let i = 6; i <= 9; i++) a[i] = j === 30 ? 'p' : 'P';
    rows.push(a.join(''));
  }
  for (const [i, j, c] of [[7, 6, 'R'], [6, 11, 'B'], [9, 13, 'R'], [5, 17, 'S'], [10, 18, 'B'], [8, 21, 'R'], [3, 22, 'B'], [12, 22, 'S']])   // baubles
    rows[j] = rows[j].slice(0, i) + c + rows[j].slice(i + 1);
  return rows;
})();
const TREE_LIGHTS = [[8, 5], [6, 8], [9, 9], [5, 12], [8, 14], [11, 15], [4, 16], [7, 18], [12, 19], [3, 20], [6, 22], [10, 23], [13, 23], [9, 17]];
const TREE_LIGHT_COLS = ['#ff4a4a', '#ffd84a', '#5ab8ff', '#6aff8a', '#ff8af0'];
// Presents under the tree pile up through Advent: 1 on Dec 1, all 16 by Dec 25 (and through the rest of December).
// From the date, so every screen agrees. ?gifts=N shows N (0-16).
// [x, bottom y, w, h] in office px, in the order they arrive: either side of the pot first, then round the tree (in
// front, its right side, behind it on the left by the TV), then stacked. A ring round the base, not a line: the TV
// ends at x 208, the washroom wall is y 168 left of x 216, the counter starts at y 182.
const GIFT_SLOTS = [[216, 177, 5, 4], [227, 177, 5, 4], [221, 180, 5, 3], [232, 175, 6, 5], [209, 168, 6, 5], [230, 181, 5, 4],
  [216, 182, 5, 3], [233, 170, 4, 3], [217, 173, 3, 2], [210, 163, 4, 3], [236, 180, 4, 3], [228, 173, 3, 2], [237, 175, 3, 3],
  [232, 177, 3, 2], [217, 179, 3, 2], [211, 160, 3, 2]];
const GIFT_COLS = [['#d9302a', '#f2c43c'], ['#2f8a46', '#f2ebe0'], ['#3b6fd6', '#f2ebe0'], ['#f2c43c', '#d9302a'], ['#8b5cf6', '#f2c43c'], ['#f2ebe0', '#d9302a']];
const GIFT_N = (() => {
  if (params.has('gifts')) return Math.max(0, Math.min(GIFT_SLOTS.length, parseInt(params.get('gifts')) || 0));
  const [, mo, d] = zoneDay_().key.split('-').map(Number);
  return mo === 12 ? Math.ceil(Math.min(d, 25) * GIFT_SLOTS.length / 25) : GIFT_SLOTS.length;
})();
const GIFTS = GIFT_SLOTS.slice(0, GIFT_N).map((sl, k) => [...sl, GIFT_COLS[(k * 5 + 2) % GIFT_COLS.length]]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
function drawGift_([x, yb, w, h, [c, rb]]) {
  const top = yb - h, cx = x + (w >> 1);
  box(x, top, w, h, c); R(x, top, w, 1, mixC(c, '#ffffff', 0.3)); if (h > 2) R(x, yb - 1, w, 1, shade(c, 0.78));
  R(cx, top, 1, h, rb); if (h > 2) R(x, top + (h >> 1), w, 1, rb);   // ribbon
  P(cx - 1, top - 1, rb); P(cx + 1, top - 1, rb);   // bow
}
// From Christmas Day the presents are open: empty boxes, tissue spilling out, lids off (carted away with the paper).
function drawOpenGift_([x, yb, w, h, [c, rb]], k) {
  const top = yb - h + 1;
  box(x, top, w, h - 1, c); R(x + 1, top, w - 2, 1, shade(c, 0.45)); if (h > 3) R(x, yb - 1, w, 1, shade(c, 0.78));
  R(x + (w >> 1), top + 1, 1, h - 2, rb);   // the ribbon, cut
  P(x + 1 + (k % Math.max(1, w - 2)), top - 1, '#f7f2ea'); if (w > 4) P(x + 2 + (k % 2), top - 1, '#e8e2f0');   // tissue paper poking out
}
// the tree as it comes down: baubles and star off in turn (cached per state)
const TREE_SPRS = {};
function treeSpr_(baubles, star) {
  const key = (baubles ? 'b' : '') + (star ? 's' : '');
  if (!TREE_SPRS[key]) TREE_SPRS[key] = bakeRows(TREE_ROWS.map((row, j) => {
    if (!star && j <= 2) row = row.replace(/[Yy]/g, '.');
    if (!baubles && j >= 3 && j <= 24) row = row.replace(/[RBS]/g, 'G');
    return row;
  }), TREE_PAL);
  return TREE_SPRS[key];
}
let GIFT_CAP = null, giftCapKey = '';
function drawXmasTree_() {
  const st = xmasStage_();
  const x = TREE_CORNER.x0 * C8, y = (TREE_CORNER.y1 + 1) * C8 - 31;   // 16 wide over the two cells, standing on the corner's bottom edge
  if (st < 8.3) {   // Jan 3: carried out mid-morning
    if (!CLASSIC) groundShadow_(x + 8, y + 30, 9);
    blit(treeSpr_(st < 6.5, st < 7.5), x, y);
    if (st < 5.5) {   // the lights come off on Dec 31
      const t = TIME * 1.3 | 0;
      TREE_LIGHTS.forEach(([i, j], k) => { if ((t + k * 3) % 5 !== 0) P(x + i, y + j, TREE_LIGHT_COLS[(k + (t >> 2)) % TREE_LIGHT_COLS.length]); });
      lights.push({ x: x + 8, y: y + 14, r: 22, a: 0.5, c: '#ffd890' });   // a warm glow after dark
    }
    if (st < 7.5 && (TIME * 0.8 | 0) % 2) P(x + 7, y, '#ffffff');   // the star glints
  }
  // the presents don't change for hours: drawn once, then reused (they were ~130 fills a frame)
  const open = giftsOpen_(), n = open ? Math.round(GIFTS.length * messLevel_()) : GIFTS.length, key = (open ? 'o' : 'w') + n;
  if (n) {
    if (!GIFT_CAP || key !== giftCapKey) { giftCapKey = key; GIFT_CAP = capture_(207, 155, 36, 29, () => GIFTS.slice(0, n).forEach(open ? drawOpenGift_ : drawGift_)); }
    blitCap_(GIFT_CAP, 207, 155, 36, 29);
  }
}

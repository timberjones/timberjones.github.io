'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).visitors = '717b5d7a';
// GM Office: Who drops by: the extras registry (EXTRAS / extra_), the poodles, the Redash robots, food and water
// delivery, the night janitor.

// ---------------------------------------------------------------- the extras: who drops by (registry)
// Everyone who isn't staff and comes and goes on their own (the poodles, the courier, the water guy, the janitor,
// the Redash robots) registers here once, at the end of their own section, and the shared plumbing (drawing, the
// art's front layer, clicks, point-and-pick, driving from the phone, the leader / follower sync, taking charge)
// loops over EXTRAS instead of naming each of them. A new visitor = a section + one extra_({...}). The fields:
//   key    name of the coroutines (key + index) and their slot in the sync snapshot
//   ents   the entities (an array, even for one)
//   life   (e, k) => the routine (a generator)
//   draw   (e) => draw it;  z: sort tie-break (people 0.5, critters 0.45)
//   person true: walks like a person (others wait / route around), clickable by the head box
//   box    (e) => [x, y, w, h] click box (default: the head box for a person, else e.box)
//   aim    [dy, r] for the phone's point-and-pick (none: can't be picked)
//   drive  { kind, lines, prep(e) }: drivable from gm-user.html as the CHARS entry of that kind (index = k)
//   lines  everything it can say, so a follower accepts it from the leader
//   light  (e) => a light for the room, or null;  poke (e) => it was clicked (none: the usual hello)
//   pack   (e) => the snapshot array (0: not sent);  unpack (e, a) => apply one (sets present)
//   reset  (e) => taking charge from another screen (default: it's gone; its routine starts over)
const EXTRAS = [];
function extra_(spec) { EXTRAS.push(spec); return spec; }
const extraOf_ = e => EXTRAS.find(x => x.ents.includes(e)) || null;
const extraPeople_ = () => EXTRAS.flatMap(x => x.person ? x.ents : []);
const xy_ = o => [Math.round(o.px * 2) / 2, Math.round(o.py * 2) / 2];   // a snapshot position, to half a pixel
function critterIn_(o, a, dir) {   // apply a [x, y, dir, pose] snapshot to a critter
  glideTo_(o, num_(a[0], -4000, GX * C8), num_(a[1], -64, GY * C8));
  o.present = true; o.dir = FACES.includes(a[2]) ? a[2] : dir; o.pose = a[3] === 'walk' ? 'walk' : 'stand';
}

// ---------------------------------------------------------------- the toy poodles (one white, one brown) drop by now and then
// W coat, S coat shade, e eye, n nose. They wander around the office for a while, leave, and come back later.
const dogs = [dogFrames('#f6f4ee', '#d4d0c6'), dogFrames('#8a5a32', '#6b4126')].map(frames =>
  ({ frames, present: false, px: 0, py: 0, tx: -1, ty: -1, dir: 'right', walkT: 0, pose: 'stand', bubble: null, headX: 0, headTop: 0, follow: false }));
const dogTime = () => world.hour >= 9 && world.hour < 16.5 && workers.filter(w => w.present).length >= 2;
function* waitOrFollow(d, secs) { const until = TIME + secs; yield () => d.follow || TIME >= until; }
function* dogLife(d, other) {
  yield* waitOrFollow(d, rnd(30, 400));
  for (;;) {
    if (d.follow) { d.follow = false; yield rnd(1.5, 4); yield* dogVisit(d); yield* waitOrFollow(d, rnd(600, 2400)); continue; }   // then a long while before the next drop-in (not right back after being sent home)
    if (dogTime() && chance(0.35)) {
      if (!other.present && chance(0.6)) other.follow = true;   // usually they come as a pair
      yield* dogVisit(d);
      yield* waitOrFollow(d, rnd(600, 2400));
    } else yield* waitOrFollow(d, rnd(60, 300));
  }
}
function* dogVisit(d) {
  const row = chance(0.5) ? 25 : 26, SPD = 38;
  Object.assign(d, { present: true, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk' });
  yield* walkStraight(d, 0, row * C8, SPD);
  d.tx = 0; d.ty = row;
  const summoned = d.summoned, end = TIME + (summoned ? 1800 : rnd(180, 600));   // called in by their owner: stay while she's in
  d.summoned = false; d.dismiss = false;
  const ownerIn = () => workers.some(w => w.v.dogOwner && w.present);
  while (!d.dismiss && TIME < end && (summoned ? ownerIn() : dogTime())) {     // trot around, stop and sniff, trot on; mostly stay close to their owner (2350)
    const owner = workers.find(w => w.v.dogOwner && w.present && !w.hidden && w.px >= 0);
    const near = owner ? FLOOR.filter(([fx, fy]) => Math.abs(fx - owner.tx) + Math.abs(fy - owner.ty) <= 3) : [];
    const toOwner = near.length && chance(0.8), [x, y] = toOwner ? pick(near) : pick(FLOOR);
    yield* walkTo(d, x, y, SPD);
    d.pose = 'stand';
    const until = TIME + (toOwner ? rnd(4, 12) : rnd(0.5, 4));   // hang around her desk a while
    yield () => d.dismiss || TIME >= until;
  }
  yield* walkTo(d, 0, row, SPD);
  yield* walkStraight(d, hallX(), row * C8, SPD);
  d.present = false; d.bubble = null; d.tx = -1; d.ty = -1; d.dismiss = false;
}
function drawDog(d) {
  const X = snap(d.px), Y = snap(d.py), F = d.frames, f = d.pose === 'walk' && Math.floor(d.walkT * 10) % 2 ? 'B' : 'A';
  let sx = X - 1, sy = Y + 1;
  if (d.dir !== 'left' && d.dir !== 'right') { sx = X; sy = Y; }
  if (!CLASSIC) groundShadow_(X + 4, Y + 7, d.mini ? 2 : 4);
  if (d.mini) { blitMini_(F[d.dir + f], sx, sy); d.headX = sx + 5; d.headTop = sy + 5; return; }   // a clone of the 101 dog
  blit(F[d.dir + f], sx, sy);
  d.headX = sx + 5; d.headTop = sy + 2;
}

extra_({
  key: 'dog', ents: dogs, life: (d, k) => dogLife(d, dogs[1 - k]), draw: drawDog, z: 0.45,
  box: d => [d.headX - 6, d.headTop - 3, 11, 9], aim: [3, 11], get lines() { return [WOOF]; },   // (WOOF is defined further down)
  drive: { kind: 'dog', get lines() { return [WOOF]; } }, poke: d => say_(d, WOOF, 2, true),
  pack: d => [...xy_(d), d.dir, d.pose], unpack: (d, a) => critterIn_(d, a, 'right'),
});

// a bare critter (an animal, an elf, a robot): where it is, which way it faces, its speech anchor
const newCritter_ = () => ({ present: false, hidden: false, px: 0, py: 0, tx: -1, ty: -1, dir: 'right', walkT: 0, pose: 'stand', bubble: null, headX: 0, headTop: 0 });

// ---------------------------------------------------------------- Redash is down: the robots (2026-12-23)
// The Redash Health Monitor (Apps Script, 24/7) judges three scorecards every 10 min: is Redash running queries, is the
// replica in sync (weekdays 9-5 ET only, off on its Quiet Days), is the scheduler running. When any of them is red, a
// small army of robots (grey metal, square-ish, heads on fire) storms in from the hallway and runs around the office
// in a panic, arms flailing, shouting "REDASH IS DOWN!". They stay until every card is back: then their flames go out
// (a puff of smoke), their arms drop, and they calmly walk out saying "Redash is back."
// The status comes from the Redash Health API's public action=tv: just down yes/no (no hostnames, errors or numbers),
// polled every 2 min; a status we haven't heard for 30 min counts as up. Only the leading screen runs them (they
// travel in the snapshot). Click one and it panics at you. ?robots=1 sends them in now, ?robots=0 = never.
const REDASH_TV_URL = 'https://script.google.com/macros/s/AKfycbzCiTwoaCgaVtCIGgr8uUEvKsB1fEIdvNJ4hcwD3yveZJftE5B2FMItKirCM4v0yrRNMQ/exec?action=tv';
const ROBOT_LINES = ['REDASH IS DOWN!', 'REDASH IS DOWN!', 'REDASH IS DOWN!', 'REDASH IS DOWN!!!', 'EVERYBODY PANIC!', 'THE DASHBOARDS! THE DASHBOARDS!', 'BEEP BOOP! REDASH IS DOWN!', 'HAS ANYONE TRIED TURNING IT OFF AND ON?!'];
const ROBOT_BACK = ['Redash is back.'];
const N_ROBOTS = 6;
const robots = Array.from({ length: N_ROBOTS }, (_, k) => Object.assign(newCritter_(), { k, dir: 'down' }));
const redash = { down: false, heard: 0 };   // heard: Date.now() of the last good answer
function fetchRedash_() {
  if (params.has('robots')) return Promise.resolve(true);   // forced either way: no need to ask
  return getJson_(REDASH_TV_URL, 15000).then(j => {
    if (!j || typeof j.down !== 'boolean') return false;
    redash.down = j.down; redash.heard = Date.now();
    return true;
  });
}
const robotsOn_ = () => params.has('robots') ? params.get('robots') === '1' : redash.down && Date.now() - redash.heard < 30 * 60 * 1000;
const robotRow_ = r => r.k % 2 ? 25 : 26;
function robotShout_(r, lines) { if (CHAT) say_(r, pick(lines), 2.6, true); }
function* robotLife(r) {
  const SPD = 46;   // a panicked trot, faster than anyone else in the office
  for (;;) {
    while (!robotsOn_()) { if (r.present) Object.assign(r, { present: false, tx: -1, ty: -1 }); yield 3; }
    if (TIME < 5 || r.resume) {   // the page opened mid-outage (or took over from another screen): already panicking
      r.resume = false;
      const [x, y] = pick(HOL_FLOOR);
      Object.assign(r, { present: true, calm: false, px: x * C8, py: y * C8, tx: x, ty: y, pose: 'stand', dir: 'down' });
    } else {
      yield r.k * rnd(0.7, 1.6);   // they pile in one after another
      if (!robotsOn_()) continue;
      const row = robotRow_(r);
      Object.assign(r, { present: true, calm: false, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk', dir: 'right' });
      yield* walkStraight(r, 0, row * C8, SPD);
      r.tx = 0; r.ty = row;
      robotShout_(r, ROBOT_LINES);
    }
    let nextShout = TIME + rnd(2, 8);
    while (robotsOn_()) {   // run somewhere, flail on the spot, run somewhere else
      const near = HOL_FLOOR.filter(([x, y]) => Math.abs(x - r.tx) + Math.abs(y - r.ty) <= 10 && (x !== r.tx || y !== r.ty));
      const [x, y] = near.length && chance(0.75) ? pick(near) : pick(HOL_FLOOR);
      if (!(yield* walkTo(r, x, y, SPD * rnd(0.85, 1.15)))) { yield 0.5; continue; }
      r.pose = 'stand'; r.dir = pick(['down', 'down', 'left', 'right']);
      const until = TIME + rnd(0.8, 3);
      while (TIME < until && robotsOn_()) {
        if (TIME >= nextShout) { robotShout_(r, ROBOT_LINES); nextShout = TIME + rnd(5, 12); }
        yield 0.2;
      }
    }
    // Redash is back: the flames go out (all at once), arms down, and they calmly walk out one by one
    if (r.present && r.tx >= 0) {
      Object.assign(r, { calm: true, calmT: TIME, pose: 'stand', dir: 'down' });   // (one mid-dash finishes the dash first)
      yield rnd(1.5, 5.5);   // staggered, so each "Redash is back." gets its own bubble
      if (CHAT) say_(r, ROBOT_BACK[0], 3, true);
      const row = robotRow_(r);
      yield* walkTo(r, 0, row, WALK);
      yield* walkStraight(r, hallX(), row * C8, WALK);
    }
    Object.assign(r, { present: false, calm: false, tx: -1, ty: -1 });
  }
}
// The robot: 11 x 14, a boxy head (H metal, h face plate, D shade, E eyes, O mouth wide open), neck n, body B with a
// panel of alarm lights (L red, l amber), legs K, feet F, arms a. A frames: arms flung up; B frames: arms out.
const ROBOT_D_A = [
  'a.........a',
  'a.HHHHHHH.a',
  'a.HhhhhhD.a',
  'a.HEhhhED.a',
  'a.HhhOhhD.a',
  'a.HhOOOhD.a',
  'a.DDDDDDD.a',
  'aa..nnn..aa',
  '.aBBBBBBBa.',
  '..BbLlLbB..',
  '..BBBBBBB..',
  '..BBbbbBB..',
  '...KK.KK...',
  '...FF.FF...'];
const ROBOT_D_B = ROBOT_D_A.map((r, j) => j < 7 ? '.' + r.slice(1, 10) + '.' : j === 7 ? '....nnn....' : j === 8 ? 'aaBBBBBBBaa' : j === 9 ? 'a.BbLlLbB.a' : j === 10 ? 'a.BBBBBBB.a' : j === 12 ? '..KK...KK..' : j === 13 ? '..FF...FF..' : r);
const ROBOT_U_A = ROBOT_D_A.map(r => r.replace(/[EO]/g, 'h').replace(/[Ll]/g, 'B'));   // from behind: no face, no panel
const ROBOT_U_B = ROBOT_D_B.map(r => r.replace(/[EO]/g, 'h').replace(/[Ll]/g, 'B'));
const ROBOT_R_A = [
  '.........a.',
  '..HHHHHHHa.',
  '..HhhhhhDa.',
  '..HhhhhEDa.',
  '..HhhhhhDa.',
  '..HhhhhOOa.',
  '..DDDDDDDa.',
  '.....nn..a.',
  '...BBBBBBa.',
  '...BbbLBB..',
  '...BBBBBB..',
  '...BbbbBB..',
  '....KK.KK..',
  '....FF.FFF.'];
const ROBOT_R_B = ROBOT_R_A.map((r, j) => j < 8 ? r.slice(0, 9) + '..' : j === 8 ? '..aBBBBBB..' : j === 9 ? '.a.BbbLBB..' : j === 10 ? 'a..BBBBBB..' : j === 12 ? '...KK...KK.' : j === 13 ? '...FF...FFF' : r);
const ROBOT_PAL = { H: '#a4aab2', h: '#c4cad2', D: '#70767f', E: '#ffffff', O: '#24242a', n: '#5c6068', B: '#8e949c', b: '#747a83',
  L: '#ff3a24', l: '#ffc23a', K: '#5c6068', F: '#3e4249', a: '#7c828a' };
// Calm (Redash is back): arms hanging at its sides, mouth closed to a flat line, legs taking ordinary steps (C and D)
const robotCalm_ = (rows, side, legs) => rows.map((r, j) => j < 8 ? r.replace(/a/g, '.').replace(j === 4 ? /O/g : /^$/, 'h') : j === 12 || j === 13 ? legs[j] : j > 10 ? r
  : side ? r.replace(/a/g, '.').slice(0, 5) + 'a' + r.replace(/a/g, '.').slice(6) : '.a' + r.replace(/a/g, '.').slice(2, 9) + 'a.');
const ROBOT_D_C = robotCalm_(ROBOT_D_A, false, ROBOT_D_A), ROBOT_D_D = robotCalm_(ROBOT_D_A, false, ROBOT_D_B);
const ROBOT_U_C = robotCalm_(ROBOT_U_A, false, ROBOT_U_A), ROBOT_U_D = robotCalm_(ROBOT_U_A, false, ROBOT_U_B);
const ROBOT_R_C = robotCalm_(ROBOT_R_A, true, ROBOT_R_A), ROBOT_R_D = robotCalm_(ROBOT_R_A, true, ROBOT_R_B);
let ROBOT_FRAMES = null;
function robotFrames_() {
  if (ROBOT_FRAMES) return ROBOT_FRAMES;
  const p = ROBOT_PAL;
  return (ROBOT_FRAMES = { downA: bakeRows(ROBOT_D_A, p), downB: bakeRows(ROBOT_D_B, p), upA: bakeRows(ROBOT_U_A, p), upB: bakeRows(ROBOT_U_B, p),
    rightA: bakeRows(ROBOT_R_A, p), rightB: bakeRows(ROBOT_R_B, p), leftA: bakeRows(ROBOT_R_A, p, true), leftB: bakeRows(ROBOT_R_B, p, true),
    downC: bakeRows(ROBOT_D_C, p), downD: bakeRows(ROBOT_D_D, p), upC: bakeRows(ROBOT_U_C, p), upD: bakeRows(ROBOT_U_D, p),
    rightC: bakeRows(ROBOT_R_C, p), rightD: bakeRows(ROBOT_R_D, p), leftC: bakeRows(ROBOT_R_C, p, true), leftD: bakeRows(ROBOT_R_D, p, true) });
}
const FIRE_COLS = ['#fff4b0', '#ffe14a', '#ff9a1a', '#ff5a1a', '#d8281a'];   // the flames, hottest at the head
function drawRobot(r) {
  const F = robotFrames_(), X = snap(r.px), Y = snap(r.py), walking = r.pose === 'walk';
  if (r.calm) {   // Redash is back: no fire, arms down, an ordinary walk; a wisp of smoke for a few seconds
    if (!CLASSIC) groundShadow_(X + 4, Y + 8, 4);
    const sx = X - 1, sy = Y + 8 - 14 - (walking ? Math.round(Math.abs(Math.sin(r.walkT * 9))) : 0);
    blit(F[r.dir + (walking && Math.floor(r.walkT * 6) % 2 ? 'D' : 'C')], sx, sy);
    const age = TIME - (r.calmT || -99);
    if (age < 4) for (let k = 0; k < 4; k++) {
      const t = (age * 1.2 + k * 0.25) % 1, a = 1 - age / 4;
      P(sx + 3 + k * 1.5 + Math.round(Math.sin(TIME * 3 + k) * 1.5), sy - 1 - t * 10, `rgba(${150 + k * 15},${150 + k * 15},${158 + k * 15},${(a * (1 - t)).toFixed(2)})`);
    }
    r.headX = sx + 5; r.headTop = sy; r.box = [sx, sy, 11, 14];
    return;
  }
  const f = walking ? (Math.floor(r.walkT * 9) % 2 ? 'B' : 'A') : (Math.floor(TIME * 7 + r.k * 0.5) % 2 ? 'B' : 'A');   // standing: still flailing
  const lift = walking ? Math.round(Math.abs(Math.sin(r.walkT * 11)) * 2) : 0;
  const jit = walking ? 0 : Math.floor(TIME * 14 + r.k) % 2;   // standing: shaking with fear
  if (!CLASSIC) groundShadow_(X + 4, Y + 8, 4);
  const sx = X - 1 + jit, sy = Y + 8 - 14 - lift;
  blit(F[r.dir + f], sx, sy);
  // the head's on fire: a row of flickering flames along its top, plus an ember drifting up now and then
  for (let i = 0; i < 7; i++) {
    const h = 2 + Math.round(4 * Math.abs(Math.sin(TIME * 9 + i * 2.3 + r.k * 2.3))) + (i > 1 && i < 5 ? 2 : 0);   // ragged, tallest in the middle
    for (let y = 0; y < h; y++) P(sx + 2 + i, sy + 1 - 1 - y, FIRE_COLS[Math.min(4, Math.floor(y * 5 / h))]);
  }
  const ey = (TIME * 14 + r.k * 5) % 14;
  if (ey > 6) P(sx + 5 + Math.round(Math.sin(TIME * 5 + r.k) * 2), sy - ey, ey > 11 ? '#d8281a' : '#ff9a1a');
  if (r.dir !== 'up' && Math.floor(TIME * 4 + r.k) % 2) P(sx + (r.dir === 'down' ? 5 : 6), sy + 9, '#ffffff');   // the alarm light blinks
  r.headX = sx + 5; r.headTop = sy - 4; r.box = [sx, sy - 5, 11, 19];
}

extra_({
  key: 'robot', ents: robots, life: robotLife, draw: drawRobot, z: 0.46, lines: ROBOT_LINES.concat(ROBOT_BACK),
  light: r => r.calm ? null : { x: r.px + 4, y: r.py - 8, r: 18, a: 0.5, c: '#ff7a2a' },   // the burning head lights up the room
  poke: r => say_(r, r.calm ? ROBOT_BACK[0] : pick(ROBOT_LINES), 2.6, true),
  pack: r => [...xy_(r), r.dir, r.pose, r.calm ? 1 : 0],
  unpack: (r, a) => {
    critterIn_(r, a, 'down');
    if (a[4] && !r.calm) r.calmT = TIME;   // the flames just went out on the leader: smoke here too
    r.calm = !!a[4];
  },
  reset: r => { r.resume = r.present && !r.calm; r.present = false; r.calm = false; },   // still panicking: back in at once
});

// ---------------------------------------------------------------- food delivery (11:00-14:00, now and then)
// A courier comes in from the hallway with a bag, hovers around the entrance / closet calling out the drop-off,
// and someone nearby walks over to take it. ?delivery=1 sends one right away.
const COURIER_LINES = ['Food delivery for drop-off!', 'Delivery! Anyone order lunch?', 'Got a food drop-off here!', 'Lunch delivery! Where should I leave this?', 'Food delivery, anyone?'];
const courier = { role: 'courier', talk: 1, present: false, hidden: false, seated: false, headset: false, bag: false, handed: false,
  px: 0, py: 0, tx: -1, ty: -1, dir: 'right', walkT: 0, pose: 'stand', bubble: null, headX: 0, headTop: 0, v: {}, frames: null };
const LANDING = FLOOR.filter(([x, y]) => x >= 7 && x <= 15 && y >= 20 && y <= 26);   // inside the door, by the closet
let courierPending = params.get('delivery') === '1';
function* courierLife() {
  yield rnd(5, 30);
  for (;;) {
    const h = world.hour, anyone = workers.some(w => w.present && w.px >= 0);
    if (!townhallNow_() && (courierPending || (h >= 11 && h < 14 && anyone && chance(0.5)))) {
      courierPending = false;
      yield* courierVisit();
      const until = TIME + rnd(1200, 3000);   // 20-50 min until the next one could come (sooner if 2210 calls one)
      yield () => courierPending || TIME >= until;
    } else { const until = TIME + rnd(300, 900); yield () => courierPending || TIME >= until; }
  }
}
let courierLooks = null, waterLooks = null;
function* courierVisit() {
  // a few regular couriers rather than a brand-new person every visit (their sprites are built once and reused)
  courierLooks = courierLooks || [0, 1, 2, 3, 4, 5].map(() => ({ hair: pick(HAIRS), skin: irnd(0, 4), shirt: pick(['#ec8f2b', '#d9453b', '#22b573', '#2a2238']), pants: pick(PANTS), style: 'short', hat: pick(['#d9453b', '#22b573', '#2a2238', '#ec8f2b']) }));
  const look = pick(courierLooks);
  const row = chance(0.5) ? 25 : 26;
  Object.assign(courier, { frames: framesFor_(look), look, present: true, hidden: false, bag: true, handed: false, leaving: false, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk' });
  yield* walkStraight(courier, 0, row * C8);
  courier.tx = 0; courier.ty = row;
  const arrived = TIME, end = TIME + rnd(70, 120);
  let asked = false, first = true;
  while (!courier.handed && TIME < end) {
    const [x, y] = pick(LANDING);
    yield* walkTo(courier, x, y);
    courier.dir = 'up';
    let line; do line = pick(COURIER_LINES); while (line === courier.lastLine); courier.lastLine = line;   // don't repeat the same call twice
    sayLine_(courier, line, first); first = false;
    if (!asked && TIME - arrived > 6) asked = sendForDelivery_();
    const t0 = TIME + rnd(6, 11);
    yield () => courier.handed || TIME >= t0;
  }
  courier.leaving = true;   // nobody can grab the bag after this
  sayLine_(courier, courier.handed ? pick(['Enjoy!', 'Have a good one!', 'Enjoy your lunch!']) : "I'll leave it right here!", true);
  courier.bag = false;
  yield 1.8;
  workers.forEach(w => { if (w.fetch === courier) w.fetch = null; });
  const out = chance(0.5) ? 25 : 26;
  yield* walkTo(courier, 0, out);
  yield* walkStraight(courier, hallX(), out * C8);
  courier.present = false;
}
// Someone at their desk (not execs, HR or interns) gets up to collect it; closest to the door first.
function sendForDelivery_() {
  const ok = workers.filter(w => w.present && atDesk(w) && w.talk > 0 && w.acts !== DESKBOUND && w.role !== 'hr' && !w.held && !w.summon && !w.fetch && !w.ctl);
  if (!ok.length) return false;
  ok.sort((a, b) => (Math.abs(a.tx - courier.tx) + Math.abs(a.ty - courier.ty)) - (Math.abs(b.tx - courier.tx) + Math.abs(b.ty - courier.ty)));
  pick(ok.slice(0, 3)).fetch = courier;
  return true;
}
function* fetchDelivery(w) {
  const c = w.fetch;
  standUp(w); yield 0.3;
  const free = ([x, y]) => !workers.some(q => q !== w && q.present && q.tx === x && q.ty === y);
  const cells = FLOOR.filter(([x, y]) => Math.abs(x - c.tx) + Math.abs(y - c.ty) === 1 && free([x, y]));
  if (c.present && !c.handed && !c.leaving && cells.length && (yield* walkTo(w, cells[0][0], cells[0][1]))) {
    w.dir = c.tx > w.tx ? 'right' : c.tx < w.tx ? 'left' : c.ty < w.ty ? 'up' : 'down';
    if (c.present && !c.handed && !c.leaving) {
      sayLine_(w, pick(['Thanks!', 'Oh nice, lunch is here!', 'That smells amazing.', "That's ours, thank you!"]), true);
      c.handed = true; c.bag = false; w.bag = true;
      yield 2.2;
    }
  }
  w.fetch = null;
  yield* goHome(w);
  w.bag = false;
}
// a visitor whose look is picked fresh each visit: it's sent along in the snapshot (index 9)
function guestIn_(o, a) {
  if (!(a[9] && typeof a[9] === 'object')) { o.present = false; return; }
  const key = JSON.stringify(a[9]);
  if (key !== o.lookKey) { try { o.frames = framesFor_(a[9]); o.look = a[9]; o.lookKey = key; } catch (er) { o.frames = null; } }
  if (o.frames) applyEnt_(o, a); else o.present = false;
}
extra_({
  key: 'courier', ents: [courier], life: courierLife, draw: e => drawPerson(e), z: 0.5, person: true, lines: COURIER_LINES,
  pack: o => o.look ? ent_(o).concat([o.look]) : 0, unpack: guestIn_,
});
// ---------------------------------------------------------------- water delivery (now and then, 8:30-16:30)
// Someone from the water company walks in with a big jug on their shoulder, goes to the water cooler, swaps the
// jug (it disappears into the cooler), says so, and walks back out. ?water=1 sends one right away.
const WATER_LINES = ['Water delivery!', 'Fresh water for the cooler!', 'Fresh jug, all set!', 'Stay hydrated, folks!'];
const waterGuy = { role: 'water', talk: 1, present: false, hidden: false, seated: false, headset: false, bag: false, jug: false,
  px: 0, py: 0, tx: -1, ty: -1, dir: 'right', walkT: 0, pose: 'stand', bubble: null, headX: 0, headTop: 0, v: {}, frames: null };
let waterPending = params.get('water') === '1';
function* waterLife() {
  yield rnd(5, 30);
  for (;;) {
    const h = world.hour, anyone = workers.some(w => w.present && w.px >= 0);
    if (!townhallNow_() && (waterPending || (h >= 8.5 && h < 16.5 && anyone && chance(0.15)))) {
      waterPending = false;
      yield* waterVisit();
      yield rnd(7200, 14400);   // 2-4 hours before the next one could come
    } else yield rnd(600, 1800);
  }
}
function* waterVisit() {
  waterLooks = waterLooks || [0, 1, 2].map(() => ({ hair: pick(HAIRS), skin: irnd(0, 4), shirt: pick(['#3b6fd6', '#6aa0c8', '#2f3a5c']), pants: pick(PANTS), style: 'short', hat: pick(['#3b6fd6', '#f3ecdf', null]) }));
  const look = pick(waterLooks);   // the same few delivery people
  const row = chance(0.5) ? 25 : 26, spot = SPOTS.water.spots[0];
  Object.assign(waterGuy, { frames: framesFor_(look), look, present: true, hidden: false, jug: true, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk' });
  yield* walkStraight(waterGuy, 0, row * C8);
  waterGuy.tx = 0; waterGuy.ty = row;
  yield* walkTo(waterGuy, spot.x, spot.y);
  waterGuy.dir = spot.face; waterGuy.pose = 'stand';
  spot.busy = waterGuy;   // nobody else uses the cooler while the jug goes in
  yield 1.2;
  waterGuy.jug = false;   // swapped into the cooler
  sayLine_(waterGuy, pick(WATER_LINES), true);
  yield 2.5;
  if (spot.busy === waterGuy) spot.busy = null;
  const out = chance(0.5) ? 25 : 26;
  yield* walkTo(waterGuy, 0, out);
  yield* walkStraight(waterGuy, hallX(), out * C8);
  waterGuy.present = false;
}
extra_({
  key: 'water', ents: [waterGuy], life: waterLife, draw: e => drawPerson(e), z: 0.5, person: true, lines: WATER_LINES,
  pack: o => o.look ? ent_(o).concat([o.look, o.jug ? 1 : 0]) : 0,
  unpack: (o, a) => { guestIn_(o, a); o.jug = !!a[10]; },
  reset: o => { o.present = false; o.jug = false; SPOTS.water.spots[0].busy = null; },
});
// a one-off line (courier, deliveries); force = replace what this person is saying right now
function sayLine_(w, text, force) {
  if (!CHAT || w.hidden) return;
  const cur = speakingNow_(w);
  if (!force && cur && cur.t < 2.5) return;
  if (loud_(w)) text = text.toUpperCase();
  say_(w, text, 3 + text.length * 0.06, true);
}
// ---------------------------------------------------------------- the night janitor (after dark, once everyone's gone)
// Walks in from the hallway and mops his way around the office with the lights dimmed, headphones on, singing a bit
// of a 90s / early 2000s pop song now and then. When someone checks in (another screen opens the office, this page
// is opened or comes back into view, someone walks in from gm-user.html, or he's clicked) he stops, slides the
// headphones down, asks who's there, looks around, and gets back to it. Leaves at 5 am, or when the first person arrives.
const NOTE = '♪';
const JANITOR_SONGS = ['Oops!... I did it again', 'Bye bye bye', "It's gonna be me", 'Tell me why... I want it that way',
  '...baby one more time', "Livin' la vida loca", 'Spice up your life!', 'Genie in a bottle', 'Say my name, say my name',
  'No scrubs', 'MMMBop', "Hey now, you're an all star", 'Who let the dogs out?', 'Hey ya!', 'Crazy in love',
  'Larger than life', "Isn't it ironic?", "Don't speak", 'I get knocked down...', 'Toxic', "Everybody... Backstreet's back!",
  'Barbie girl', 'Mr. Brightside', 'Since U been gone', 'Complicated', 'Wonderwall', 'Hmm hmm hmmm...'].map(s => NOTE + ' ' + s + ' ' + NOTE);
const JANITOR_WHO = ["Hello? Who's there?", "Who's there?", "...Who's there?", "Hm? Who's there?"];
const JANITOR_SHRUG = ['Huh. Must be the wind.', "Guess it's just me.", 'Just me and the mop, then.', 'Hello...? Okay then.', 'Spooky. Back to work.'];
const JANITOR_LOOK = CHARS['8100300'].look;
const janitor = { role: 'janitor', talk: 1, present: false, hidden: false, seated: false, headset: false, bag: false,
  phones: true, mop: true, mopping: false, asking: false, leaving: false,
  px: 0, py: 0, tx: -1, ty: -1, dir: 'right', walkT: 0, pose: 'stand', bubble: null, headX: 0, headTop: 0, v: {}, frames: null };
const janitorTime_ = () => {   // after dark (an hour past sunset) until 5 am, while nobody from the team is in (people walking in from gm-user.html don't count)
  const h = world.hour, [, ss] = sunTimes();
  return (h >= ss + 1 || h < 5) && !workers.some(w => w.present && !w.ctl && !w.visitor) && !inRange_(zoneDay().key, HOLS.noJanitor);   // off over the holidays
};
const OFFICE_FLOOR = FLOOR.filter(([x]) => x >= 7);
function placeJanitor_() {   // already at work when the page opens at night
  const [x, y] = pick(OFFICE_FLOOR);
  Object.assign(janitor, { frames: janitor.frames || framesFor_(JANITOR_LOOK), present: true, phones: true, mopping: true, px: x * C8, py: y * C8, tx: x, ty: y, pose: 'stand' });
}
function* janitorLife() {
  for (;;) {
    if (janitorTime_() || janitor.present) yield* janitorShift();
    yield rnd(10, 30);
  }
}
function* janitorShift() {
  const J = janitor;
  J.frames = J.frames || framesFor_(JANITOR_LOOK);
  J.asking = false; J.leaving = false;
  if (!J.present || J.px < 0) {
    if (!janitorTime_()) { J.present = false; return; }
    const row = chance(0.5) ? 25 : 26;
    Object.assign(J, { present: true, phones: true, mopping: false, px: hallX(), py: row * C8, tx: -1, ty: -1, pose: 'walk' });
    yield* walkStraight(J, 0, row * C8);
    J.tx = 0; J.ty = row;
  } else { J.tx = clamp(Math.round(J.px / C8), 0, GX - 1); J.ty = clamp(Math.round(J.py / C8), 0, GY - 1); }   // carry on from here (e.g. after asking who's there)
  if (!(J.singT > 0)) J.singT = rnd(8, 20);
  while (janitorTime_()) {
    // mostly the next patch over, sometimes across the room
    const near = OFFICE_FLOOR.filter(([x, y]) => Math.abs(x - J.tx) + Math.abs(y - J.ty) <= 7 && (x !== J.tx || y !== J.ty));
    const [x, y] = near.length && !chance(0.15) ? pick(near) : pick(OFFICE_FLOOR);
    J.mopping = false;
    yield* walkTo(J, x, y, 14);
    J.mopping = true;
    yield rnd(2.5, 6);
  }
  J.mopping = false; J.leaving = true; J.phones = true;
  const out = chance(0.5) ? 25 : 26;
  yield* walkTo(J, 0, out);
  yield* walkStraight(J, hallX(), out * C8);
  J.present = false; J.leaving = false;
}
// "Who's there?" (gap: seconds since the last time he asked, so a burst of check-ins doesn't keep him at it)
function janitorAsk_(gap) {
  const J = janitor;
  if (syncMode === 'follow' || !J.present || J.px < 0 || J.leaving || J.asking || J.ctl || TIME - (J.askT || -1e9) < gap) return;   // (not while someone drives him)
  J.askT = TIME; J.asking = true;
  extraCos.janitor0.restart(() => (function* () { yield* whoThere_(); yield* janitorShift(); })());
}
function* whoThere_() {
  const J = janitor, line = (list, life) => { if (CHAT) say_(J, pick(list), life, true); };
  J.mopping = false; J.pose = 'stand';
  yield 0.4;
  J.phones = false; J.dir = 'down';   // headphones down around the neck, turns to face you
  yield 0.5;
  line(JANITOR_WHO, 3.5);
  yield 2.6;
  J.dir = 'left'; yield 1; J.dir = 'right'; yield 1; J.dir = 'down'; yield 0.6;
  line(JANITOR_SHRUG, 3.2);
  yield 2.4;
  J.phones = true; J.asking = false; J.singT = rnd(4, 10);
}
let janitorWhoAt = 0, janitorGuests = 0;
function janitorStep_(dt) {   // the leading (or only) screen: songs, and anyone new walking in
  const J = janitor, inside = J.present && J.px >= 0 && !J.leaving;
  if (janitorWhoAt && TIME >= janitorWhoAt) { janitorWhoAt = 0; janitorAsk_(0); }
  const guests = workers.filter(w => w.present && (w.ctl || w.visitor) && w.px >= 0).length;
  if (guests > janitorGuests) janitorAsk_(15);
  janitorGuests = guests;
  if (inside && !J.asking && J.phones && CHAT && (J.singT -= dt) <= 0) {
    J.singT = rnd(25, 55);
    let text; do text = pick(JANITOR_SONGS); while (text === J.lastSong); J.lastSong = text;
    say_(J, text, 5);
  }
}
// wet floor where he's mopped: a faint sheen that dries over half a minute (worked out on every screen from where he is)
const WET_SECS = 30, wet = [];
function updateWet_() {
  const J = janitor;
  if (!(J.present && J.mopping && J.px >= 6 * C8)) return;
  const x = Math.round(J.px / C8), y = Math.round(J.py / C8), cell = wet.find(c => c.x === x && c.y === y);
  if (cell) cell.t = TIME; else { wet.push({ x, y, t: TIME }); if (wet.length > 60) wet.shift(); }
}
function drawWet_() {
  for (let i = wet.length - 1; i >= 0; i--) {
    const c = wet[i], k = 1 - (TIME - c.t) / WET_SECS;
    if (k <= 0) { wet.splice(i, 1); continue; }
    g.fillStyle = `rgba(170,210,245,${(0.22 * k).toFixed(3)})`; g.fillRect(c.x * C8 - 1, c.y * C8 + 2, C8 + 2, C8);
    g.fillStyle = `rgba(255,255,255,${(0.3 * k).toFixed(3)})`; g.fillRect(c.x * C8 + 2, c.y * C8 + 4, 2, 1);
  }
}

extra_({
  key: 'janitor', ents: [janitor], life: janitorLife, draw: e => drawPerson(e), z: 0.5, person: true, aim: [-2, 13],
  lines: JANITOR_SONGS.concat(JANITOR_WHO, JANITOR_SHRUG),
  drive: { kind: 'janitor', lines: JANITOR_SONGS, prep: J => Object.assign(J, { frames: J.frames || framesFor_(JANITOR_LOOK), mopping: false, asking: false, leaving: false, phones: true }) },
  light: J => J.px >= 0 ? { x: J.px + 4, y: J.py, r: 40, a: 0.55 } : null,   // a dimmed ceiling light left on where he's working
  poke: () => janitorAsk_(6),
  pack: J => ent_(J).concat([J.phones ? 1 : 0, J.mopping ? 1 : 0]),
  unpack: (J, a) => { J.frames = J.frames || framesFor_(JANITOR_LOOK); applyEnt_(J, a); J.phones = !!a[9]; J.mopping = !!a[10]; },
  reset: J => { J.asking = false; if (J.px < 0) J.present = false; },   // in the doorway: he's gone (otherwise he mops on)
});

// little character maps: O = outline, other letters from the palette. Each map + palette is painted once into a
// tiny canvas and drawn from there (one drawImage instead of dozens of single-pixel fills every frame).
const MAP_CACHE = new WeakMap();   // rows array -> palette key -> canvas
function drawMap_(rows, x, y, pal, flip) {
  let byPal = MAP_CACHE.get(rows);
  if (!byPal) MAP_CACHE.set(rows, byPal = new Map());
  let key = flip ? 'f' : '';
  for (const k in pal) key += k + pal[k];
  let c = byPal.get(key);
  if (!c) {
    const w = Math.max(...rows.map(r => r.length)), x2 = (c = canvas(w, rows.length)).getContext('2d');
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
      const col = pal[rows[j][flip ? rows[j].length - 1 - i : i]];
      if (col) { x2.fillStyle = col; x2.fillRect(flip ? i + w - rows[j].length : i, j, 1, 1); }
    }
    byPal.set(key, c);
  }
  g.drawImage(c, snap(x), snap(y));
}
function addDecor_() {   // into the sorted scene (buildDrawables)
  if (CHRISTMAS) STATIC.push({ key: (TREE_CORNER.y1 + 1) * C8 - 0.25, draw: drawXmasTree_ });
  STATIC.push({ key: 22 * C8, draw: () => drawPotluckBand_(0) });   // the potluck food (it checks the day itself): over the kitchen table's
  STATIC.push({ key: 26 * C8, draw: () => drawPotluckBand_(1) });   // rows, under the people sitting beside it
}

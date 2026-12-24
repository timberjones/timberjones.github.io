'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).sync = 'c17b2396';
// GM Office: People driving their own character from gm-user.html, and one office on every screen (the relay: leader /
// follower snapshots).

// ---------------------------------------------------------------- people driving their own character (gm-user.html)
// Anyone can open gm-user.html, pick a user id (or start as someone new), walk their character with the arrow keys
// or an on-screen d-pad, and dress it up. Their page sends steps and looks through the GM Office relay (a Cloudflare
// Worker, relay/ in this repo), and every gm-office.html, the office TV included, moves that character and wears
// the look. Not in today (a Monday, say), or new? They walk in from the hallway. Their page closed (or in the
// background for a minute)? The character goes back to its routine, or says bye and walks out if it's not their
// day / hours (new people always leave). Looks are kept by the relay, so they stick after the page closes.
const RELAY_URL = params.get('relay') === '0' ? null : (params.get('relay') || 'wss://gm-office-relay.tj-c25.workers.dev/ws');
const MANUAL_WALK = 48;   // px per second when driven: a bit brisker than the idle stroll (gm-user.html walks at the same speed)
const MAX_VISITORS = 12;  // new people (ids we don't know) in the office at once
const looks = {};         // uid -> look someone picked on gm-user.html
function workerOf_(uid) {   // [worker, variant] for a user id (or a character id: someone with no user id), or null
  for (const w of workers) { const v = w.variants.find(v => v.uid && String(v.uid) === String(uid)); if (v) return [w, v]; }
  const ch = charOf_(uid);
  if (ch && ch.kind === 'person') { const w = workers.find(o => o.sid === ch.code && !o.visitor && !o.variants.some(v => v.uid)); if (w) return [w, w.v]; }
  return null;
}
// the character id of someone with no user id (or an animal), for point-and-pick
let charIdsBy_ = null;
function charIdOf_(e) {
  if (!charIdsBy_) { charIdsBy_ = {}; for (const [id, c] of Object.entries(CHARS)) charIdsBy_[c.kind === 'person' ? 'p:' + c.code : c.kind + ':' + (c.k || 0)] = id; }
  if (e === reindeer) return charIdsBy_['reindeer:0'];
  const x = extraOf_(e);
  if (x) return x.drive && charIdsBy_[x.drive.kind + ':' + x.ents.indexOf(e)] || null;
  if (crew.includes(e)) return charIdsBy_['elf:' + e.k] || null;
  if (e === santa) return charIdsBy_['santa:0'];
  if (workers.includes(e) && !e.visitor && !e.variants.some(v => v.uid)) return charIdsBy_['p:' + e.sid] || null;
  return null;
}
// An animal someone's driving: { e, co (its coroutine in extraCos), life, lines } for a character id, or null
function beastOf_(uid) {
  const ch = charOf_(uid);
  if (!ch) return null;
  if (ch.kind === 'reindeer') return { e: reindeer, co: 'reindeer', life: reindeerLife, lines: REINDEER_LINES };
  const x = EXTRAS.find(x => x.drive && x.drive.kind === ch.kind), k = ch.k || 0;
  if (x && x.ents[k]) { const e = x.ents[k]; return { e, co: x.key + k, life: () => x.life(e, k), lines: x.drive.lines, prep: x.drive.prep }; }
  if (ch.kind === 'santa') return { e: santa, co: 'santa', life: santaLife, lines: SANTA_LINES };
  if (ch.kind === 'elf' && crew[ch.k]) { const e = crew[ch.k]; return { e, co: 'crew' + ch.k, life: () => crewLife(e), lines: DESK_ELF_LINES.concat(CREW_LINES) }; }
  return null;
}
const BEASTS_ = () => [reindeer, ...EXTRAS.flatMap(x => x.drive ? x.ents : []), ...crew, santa];   // driven without a desk or a chair (the janitor too)
function beastRelay_(b, m) {   // hello / step / hb / bye / bark for an animal (like the worker code below, minus chairs)
  const e = b.e, co = extraCos[b.co];
  if (m.t === 'bye') { beastRelease_(b); return; }
  if (m.t === 'bark') { if (e.present && e.px >= 0) say_(e, pick(b.lines), 2.5, true); return; }
  if (m.t !== 'hello' && m.t !== 'step' && m.t !== 'hb') return;
  if (!e.ctl) {
    if (e === reindeer) reindeerFrames_();
    if (e === santa) santa.frames = santa.frames || framesFor_(SANTA_LOOK);
    if (crew.includes(e)) { crewFrames_(e.k); elfStand_(e); Object.assign(e, { carry: false, broom: false }); }   // an elf leaves its chair (and its broom / carton)
    if (b.prep) b.prep(e);
    const enter = !e.present || e.tx < 0;   // not in the office (or still in the hallway): it comes in through the door
    if (enter) Object.assign(e, { present: true, px: e.present && e.px < 0 ? e.px : hallX(), py: 25 * C8, tx: 0, ty: 25, dir: 'right' });
    Object.assign(e, { pose: 'stand', glide: null, dismiss: false, follow: false });
    e.ctl = { q: [], dir: e.dir, seen: Date.now(), enter, walkIn: 0 };
    if (co) co.w = e;   // its own routine pauses while someone drives it
  }
  const c = e.ctl;
  c.seen = Date.now();
  if (m.t === 'hb') return;
  c.dir = m.dir || c.dir;
  const [ax, ay] = c.q.length ? c.q[c.q.length - 1] : [e.tx, e.ty];
  if (ax === m.x && ay === m.y) { if (!c.q.length) e.dir = c.dir; return; }
  const path = bfs(ax, ay, m.x, m.y);
  if (!path || (path.length > 30 && !c.enter)) { c.q = []; c.enter = false; c.walkIn = 0; Object.assign(e, { px: m.x * C8, py: m.y * C8, tx: m.x, ty: m.y, dir: c.dir, pose: 'stand' }); return; }
  for (const [x, y] of path) c.q.push([x, y]);
  if (c.enter) c.walkIn = c.q.length;
}
function beastRelease_(b) {   // let go: it walks out, then carries on with its own routine (comes back on its own schedule)
  const e = b.e, co = extraCos[b.co];
  if (!e.ctl) return;
  e.ctl = null;
  if (!co) return;
  co.w = null;
  co.restart(() => (function* () {
    if (e.present) {
      const row = chance(0.5) ? 25 : 26;
      if (e.tx >= 0) yield* walkTo(e, 0, row, 30);
      yield* walkStraight(e, hallX(), row * C8, 30);
    }
    e.present = false; e.tx = -1; e.ty = -1;
    yield* b.life();
  })());
}
const seatAt_ = (x, y) => SEATS.find(s => s.x === x && s.y === y);
function applyLook_(uid, look) {
  if (charOf_(baseUid_(uid))) return;   // characters keep their own look
  if (!look || !!look.dog !== (baseUid_(uid) === DOG_ID)) return;   // only 101 (and its clones) is a dog, and 101 is always one
  look = looks[uid] = santaFor_(uid, look);
  const hit = workerOf_(uid);
  if (!hit) return;
  const [w, v] = hit;
  v.look = look; v.frames = framesFor_(look);
  if (w.v === v) { w.look = look; w.frames = v.frames; }
}
// Someone new (an id we don't know): a visitor with no desk. They walk in, go where they're driven, and leave
// when their page closes. Slots are reused once a visitor has gone.
// A clone ('2372c1': the same id opened on a second device) looks like the real one.
const baseUid_ = uid => String(uid).replace(/c\d+$/, '');
function lookFor_(uid, fallback) {
  const b = baseUid_(uid), hit = workerOf_(b);
  return looks[uid] || looks[b] || (hit && hit[1].look) || (b === DOG_ID ? DOG_LOOK : santaFor_(uid, fallback()));
}
function visitorFor_(uid) {
  const look = lookFor_(uid, randomLook), v = { uid: String(uid), dogOwner: false, look, frames: framesFor_(look) };
  let w = workers.find(o => o.visitor && !o.present && !o.ctl);
  if (!w) {
    if (workers.filter(o => o.visitor).length >= MAX_VISITORS) return null;
    w = makeWorker_({ x: 0, y: 25, face: 'right', kind: 'door' }, workers.length, 'staff');   // home = the door: no desk of their own
    w.visitor = true; w.today = false;
    workers.push(w);
    cos.push(w.co = new Co(() => life(w), w));
  }
  Object.assign(w, { variants: [v], v, look, frames: v.frames, isDog: !!look.dog, talk: look.dog ? 0 : ROLES.staff.talk, mini: isClone_(uid) });   // dogs only woof; clones are Mini-Me
  return w;
}
// Stop whatever they were doing and hand them to the relay.
function takeOver_(w, v, row) {
  if (w.ctl) return w.ctl;
  if (v && w.v !== v) { w.v = v; w.look = v.look; w.frames = v.frames; }   // shared seat: it's their turn now
  for (const k in SPOTS) for (const s of SPOTS[k].spots) { if (s.busy === w) s.busy = null; if (s.using === w) s.using = null; }
  LUNCH_SEATS.forEach(s => { if (s.claimed === w) s.claimed = false; });
  if (w.chatWith) { const o = w.chatWith; o.held = false; if (atDesk(o)) o.pose = 'type'; w.chatWith = null; }
  if (meeting && meeting.members.includes(w)) { meeting.members = meeting.members.filter(m => m !== w); if (!meeting.members.some(m => m.summon)) meeting = null; }
  Object.assign(w, { summon: null, meetSeat: null, held: false, fetch: null, bag: false, hidden: false, headset: false, bubble: null });
  // not in today (or out in the hallway): they come down the hallway and in through the door, like any arrival
  const enter = !w.present || w.tx < 0;
  if (enter) {
    row = row === 25 || row === 26 ? row : 25;
    const px = w.present && w.px < 0 ? w.px : hallX();   // already in the hallway: carry on from there
    Object.assign(w, { present: true, hidden: false, seated: false, sitAt: null, px, py: row * C8, tx: 0, ty: row, dir: 'right' });
  }
  w.pose = w.seated ? (w.sitAt.kind === 'desk' ? 'type' : 'idle') : 'stand';
  w.ctl = { q: [], dir: w.dir, seen: Date.now(), enter, walkIn: 0 };   // walkIn = queued cells of the walk in (no rushing, no skipping)
  return w.ctl;
}
// Back to the routine: walk home and carry on (or head out, if it's not their day / hours).
function release_(w) {
  if (!w.ctl) return;
  w.ctl = null; w.hidden = false;   // their page closed mid-trivia: back out of the washroom
  if (w.seated && w.sitAt !== w.home) standUp(w);
  w.co.restart(() => (function* () {
    if (!wantPresent(w)) yield* leave(w);   // not their day / hours (e.g. a Monday), or new: say bye and walk out now
    else if (!atDesk(w)) { standUp(w); yield* goHome(w); }
    yield* life(w);
  })());
}
// One frame of a driven character: walk the queued cells in order (faster when behind), then stand, or sit on a seat.
function drive_(w, dt) {
  const c = w.ctl;
  if (c.enter) {   // walking in from the hallway to the door; steps that arrive meanwhile wait in the queue
    w.pose = 'walk'; w.walkT += dt; w.dir = 'right';
    w.px = Math.min(0, w.px + MANUAL_WALK * dt);
    if (w.px < 0) return;
    c.enter = false;
  }
  if (!c.q.length) {   // nothing queued: if the next step is just a little late (network), keep the legs going a moment
    if (!w.seated) { c.idle = (c.idle || 0) + dt; if (c.idle > 0.15 || w.pose !== 'walk') { w.pose = 'stand'; w.dir = c.dir; } else w.walkT += dt; }
    return;
  }
  c.idle = 0;
  if (w.seated) standUp(w);
  // behind the phone: catch up gently, faster only when well behind. One cell waiting is normal (a held direction
  // sends the next step a little early, so walking never stops between cells): that doesn't count as behind.
  const lag = c.q.length - c.walkIn;
  let st = MANUAL_WALK * (lag > 4 ? 2 : lag > 2 ? 1.3 : 1) * dt;   // this frame's distance, in art px
  w.pose = 'walk'; w.walkT += dt;
  // spend it across as many queued cells as it reaches: on a slow TV one frame can cover more than a cell, and
  // stopping at each one would drop the rest of the distance, so it could never catch up with the phone
  while (st > 0 && c.q.length) {
    const [nx, ny, seat] = c.q[0], gx = nx * C8, gy = ny * C8, dx = gx - w.px, dy = gy - w.py;
    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) w.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    const d = Math.abs(dx) + Math.abs(dy);
    if (d <= st) {
      st -= d;
      w.px = gx; w.py = gy; w.tx = nx; w.ty = ny; c.q.shift();
      if (c.walkIn > 0) c.walkIn--;
      if (seat && !c.q.length) {
        if (!seat.occ) sit(w, seat);
        else { w.pose = 'stand'; c.dir = seat.face; }
      }
    } else {
      w.px += Math.sign(dx) * Math.min(st, Math.abs(dx));
      w.py += Math.sign(dy) * Math.min(st, Math.abs(dy));
      st = 0;
    }
  }
}

// ---- the relay: one WebSocket per page; this page only listens
const relay = { ws: null, ok: false, wait: 1000 };
function relayConnect_() {
  if (!RELAY_URL || typeof WebSocket === 'undefined' || relay.ws) return;
  let ws;
  // sync=1: we can lead or follow; v=2: we understand trivia messages; tv=1: the office TV (it takes the lead);
  // scr: this screen's size, for the tray app's list of screens
  const scr = Math.round(innerWidth) + 'x' + Math.round(innerHeight) + '@' + Math.round((window.devicePixelRatio || 1) * 100) / 100;
  try { ws = new WebSocket(RELAY_URL + (RELAY_URL.includes('?') ? '&' : '?') + 'sync=1&v=2' + (TV_SCREEN ? '&tv=1' : '') + '&scr=' + scr); } catch (e) { return; }
  relay.ws = ws;
  ws.onopen = () => { relay.ok = true; relay.wait = 1000; };
  ws.onmessage = e => {
    if (e.data === 'pong') return;
    let m; try { m = JSON.parse(e.data); } catch (er) { return; }
    if (!m || typeof m.t !== 'string') return;
    // steps from gm-user.html need a real cell; anything else malformed (or a message from a newer version) is ignored
    if ((m.t === 'hello' || m.t === 'step') && !(Number.isInteger(m.x) && Number.isInteger(m.y))) return;
    try { onRelay_(m); } catch (er) { if (window.console) console.warn('relay message skipped', m.t, er); }
  };
  ws.onclose = () => {
    relay.ok = false; relay.ws = null;
    if (syncMode !== 'solo') { if (syncMode === 'follow') takeCharge_(); syncMode = 'solo'; }   // on our own until it's back
    setTimeout(relayConnect_, relay.wait); relay.wait = Math.min(relay.wait * 2, 60000);   // 1, 2, 4 ... 60 s
  };
}
function onRelay_(m) {
  if (m.t === 'role') { setRole_(m.lead, m.peers); return; }
  if (m.t === 'peers') { if ((m.n | 0) > syncPeers) janitorAsk_(15); syncPeers = m.n | 0; if (syncMode === 'lead' && syncPeers) sendSnap_(); return; }
  if (m.t === 'snap') { if (syncMode === 'follow') applySnap_(m); return; }
  if (m.t === 'talk') { if (syncMode !== 'follow') talkFor_(m.uid); return; }   // the Talk button on gm-user.html
  if (m.t === 'act') { if (syncMode !== 'follow') doAction_(m.uid, m.a); return; }   // an ACTIONS button on gm-user.html
  if (m.t === 'whereq') {   // someone opened their id on gm-user.html: where is their character right now?
    if (syncMode === 'lead') {
      const b = beastOf_(m.uid);
      if (b) { const e = b.e, here = !!(e.present && e.tx >= 0 && e.px >= 0); relaySend_({ t: 'where', uid: String(m.uid), x: here ? e.tx : 0, y: here ? e.ty : 0, dir: e.dir, sit: false, present: here }); return; }
      const hit = workerOf_(m.uid), w = hit && hit[0];
      const here = !!(w && w.present && w.tx >= 0 && (String(w.v.uid) === String(m.uid) || charIdOf_(w) === String(m.uid)));   // shared seat: only if it's their turn
      relaySend_({ t: 'where', uid: String(m.uid), x: here ? w.tx : 0, y: here ? w.ty : 0, dir: here ? w.dir : 'down', sit: here && w.seated, present: here });
    }
    return;
  }
  if (m.t === 'poke') { if (syncMode !== 'follow') { const w = whoAt_(m.i); if (w && w.present && !w.hidden) poke_(w); } return; }
  if (m.t === 'trivia') { triviaBest = m; return; }
  if (m.t === 'pick') {   // point-and-pick: who's under that phone's crosshair (and, for someone with no user id, their look for the phone)
    if (syncMode === 'follow' || typeof m.r !== 'string') return;
    const uid = pickAt_(+m.x, +m.y, !!m.tight), ch = uid && charOf_(uid), hit = uid && (!ch || ch.kind === 'person') ? workerOf_(uid) : null;   // people's looks too (an office folk at a spare desk starts as the TV shows them)
    relaySend_({ t: 'picked', r: m.r, uid, look: hit ? hit[0].look : undefined });
    return;
  }
  if (m.t === 'state') {   // (re)connected: everyone's looks, and exactly these people are driving right now
    if (m.trivia) triviaBest = m.trivia;
    for (const [uid, look] of Object.entries(m.looks || {})) applyLook_(uid, look);
    if (m.count) { liveCount = m.count; rosterNow_(); }
    if (m.snap && syncMode === 'follow') applySnap_(m.snap);
    if (syncMode === 'follow') return;   // the leader handles who's driving
    const on = new Set((m.online || []).map(o => String(o.uid)));
    for (const w of workers) if (w.ctl && !w.variants.some(v => on.has(String(v.uid)))) release_(w);
    for (const o of m.online || []) onRelay_(Object.assign({ t: 'hello' }, o));
    return;
  }
  if (m.t === 'count') { liveCount = m; rosterNow_(); return; }
  if (m.t === 'look') { applyLook_(m.uid, m.look); return; }
  if (syncMode === 'follow') return;   // steps from gm-user.html: the leader moves them, and we get its snapshots
  if (!['hello', 'step', 'hb', 'bye', 'bark', 'hide'].includes(m.t)) return;   // anything else (a newer message type) isn't a step
  const beast = beastOf_(m.uid);
  if (beast) { beastRelay_(beast, m); return; }
  let hit = workerOf_(m.uid);
  if (!hit && charOf_(baseUid_(m.uid))) return;   // a character id we can't find, or a second phone on one: nobody to drive
  if (m.t === 'bark') { if (hit && hit[0].isDog && hit[0].present) say_(hit[0], WOOF, 2, true); return; }   // the Woof button on 101's page
  if (m.t === 'hide') { if (hit && hit[0].ctl) { hit[0].hidden = !!m.on; if (!m.on) hit[0].dir = 'up'; } return; }   // in the washroom (trivia) / back out at its door
  if (m.t === 'bye') { if (hit) release_(hit[0]); return; }
  if (!hit) { const vw = visitorFor_(m.uid); if (!vw) return; hit = [vw, vw.v]; }
  const [w, v] = hit;
  const c = takeOver_(w, v, m.x === 0 ? m.y : null);
  c.seen = Date.now();
  if (m.hidden != null) w.hidden = !!m.hidden;   // (re)connected while they're in the washroom
  if (m.t === 'hb') return;
  c.dir = m.dir || c.dir;
  const [ax, ay] = c.q.length ? c.q[c.q.length - 1] : [w.tx, w.ty];
  const seat = m.sit && !w.isDog ? seatAt_(m.x, m.y) : null;   // dogs don't sit in chairs
  if (ax === m.x && ay === m.y) {   // same cell: turned, stood up, or (hello) already sitting there
    if (!c.q.length) { if (!m.sit && w.seated) standUp(w); else if (seat && !w.seated && !seat.occ) sit(w, seat); w.dir = c.dir; }
    return;
  }
  const path = bfs(ax, ay, m.x, m.y);
  if (!path || (path.length > 30 && !c.enter)) {   // lost track (or too far): jump there
    if (w.seated) standUp(w);
    c.q = []; c.enter = false; c.walkIn = 0; Object.assign(w, { px: m.x * C8, py: m.y * C8, tx: m.x, ty: m.y, dir: c.dir, pose: 'stand' });
    if (seat && !seat.occ) sit(w, seat);
    return;
  }
  for (const [x, y] of path) c.q.push([x, y]);
  if (c.enter) c.walkIn = c.q.length;   // the walk in from the door (e.g. to their desk) plays at walking pace
  if (seat) c.q[c.q.length - 1].push(seat);
  if (c.q.length - c.walkIn > 10) {   // way behind (e.g. this tab was in the background): skip ahead
    const [jx, jy] = c.q[c.q.length - 4];
    if (w.seated) standUp(w);
    c.q = c.q.slice(-3); c.enter = false; c.walkIn = 0; Object.assign(w, { px: jx * C8, py: jy * C8, tx: jx, ty: jy });
  }
}
// keep-alive ping (answered by the relay without waking it); drop a driver we haven't heard from in 75 s
setInterval(() => {
  if (relay.ok) try { relay.ws.send('ping'); } catch (e) {}
  const now = Date.now();
  for (const w of workers) if (w.ctl && now - w.ctl.seen > 75000) release_(w);
  for (const [id, ch] of Object.entries(CHARS)) { if (ch.kind === 'person') continue; const b = beastOf_(id); if (b && b.e.ctl && now - b.e.ctl.seen > 75000) beastRelease_(b); }
}, 20000);

// ---------------------------------------------------------------- one office on every screen
// The relay picks one screen (whichever connected first, normally the office TV) to run the office: its people,
// speech, dogs, courier and janitor. It sends a snapshot of who's where 4 times a second, but only while someone
// else is watching, and every other screen draws that, gliding between snapshots. Clicking someone on another
// screen asks the leader, so everyone sees the same hello. If the leader goes quiet (closed, or a hidden tab),
// another screen takes over from the last snapshot. With no relay, each screen runs its own office as before.
let syncMode = 'solo';   // 'solo' | 'lead' | 'follow'
let syncPeers = 0, lastSnapAt = 0, lastClaim = 0;
const SNAP_MS = 250;
const SYNC_V = 'v2:' + SEATS.length + ':' + workers.length;   // the same page version on both ends, or no syncing
const BASE_WORKERS = workers.length;                           // visitors come after these
const POSES = ['stand', 'walk', 'type', 'idle', 'eat', 'call', 'dance'], FACES = ['up', 'down', 'left', 'right'];
function relaySend_(o) { if (relay.ok) try { relay.ws.send(JSON.stringify(o)); } catch (e) {} }
function setRole_(lead, peers) {
  syncPeers = peers | 0;
  if (lead) {
    if (syncMode === 'follow') takeCharge_();
    syncMode = 'lead';
    if (syncPeers) sendSnap_();
  } else {
    syncMode = 'follow'; lastSnapAt = Date.now();   // give the leader a moment to send its first snapshot
    for (const w of workers) w.ctl = null;
    // the office TV: follow just long enough to pick up where everyone is, then ask to lead (the relay agrees unless
    // another TV leads). Driving lags a snapshot or two on a follower, and the TV is what people watch.
    if (TV_SCREEN) setTimeout(() => { if (syncMode === 'follow' && relay.ok) relaySend_({ t: 'tv' }); }, 1500);
  }
}
const extraIdx_ = w => { for (let i = 0; i < EXTRAS.length; i++) { const k = EXTRAS[i].ents.indexOf(w); if (k >= 0) return -1000 - i * 100 - k; } return null; };   // extras: -1000 - (registry slot * 100 + index)
const idxOf_ = w => extraIdx_(w) !== null ? extraIdx_(w) : (w === santa ? -9 : crew.includes(w) ? -200 - crew.indexOf(w) : mice.includes(w) ? -300 - mice.indexOf(w) : w === elf ? -8 : w === reindeer ? -7 : workers.indexOf(w));
const whoAt_ = i => i <= -1000 ? (EXTRAS[Math.floor((-1000 - i) / 100)] || { ents: [] }).ents[(-1000 - i) % 100] : i === -9 ? santa : i <= -300 ? mice[-300 - i] : i <= -200 ? crew[-200 - i] : i === -8 ? elf : i === -7 ? reindeer : workers[i];
const ent_ = o => [o.present ? 1 : 0, o.hidden ? 1 : 0, Math.round(o.px * 2) / 2, Math.round(o.py * 2) / 2, o.dir, o.pose,
  o.seated && o.sitAt ? SEATS.indexOf(o.sitAt) : -1, o.headset ? 1 : 0, o.bag ? 1 : 0];
function sendSnap_() {
  relaySend_({
    t: 'snap', v: SYNC_V, h: hallX(),
    w: workers.map(w => ent_(w).concat([Math.max(0, w.variants.indexOf(w.v)), w.visitor ? w.v.uid : 0, w.angryUntil > TIME ? Math.round((w.angryUntil - TIME) * 10) / 10 : 0, w.stareUntil > TIME ? Math.round((w.stareUntil - TIME) * 10) / 10 : 0])),
    x: EXTRAS.map(x => x.ents.map(e => e.present && x.pack(e) || 0)),   // the extras, in registry order
    rd: reindeer.present ? [Math.round(reindeer.px * 2) / 2, Math.round(reindeer.py * 2) / 2, reindeer.dir, reindeer.pose] : null,
    el: elf.present ? [Math.round(elf.px * 2) / 2, Math.round(elf.py * 2) / 2, elf.dir, elf.pose, elf.carry ? 1 : 0, TIME - elf.hop < 1 ? Math.round((TIME - elf.hop) * 10) / 10 : -1] : null,
    gf: [bigGift.on ? 1 : 0, bigGift.shake, TIME - bigGift.burstAt < 1.3 ? Math.round((TIME - bigGift.burstAt) * 10) / 10 : -1],
    sa: santa.present ? ent_(santa) : null,   // the holidays: Santa, the elves (desk / cleanup), the mice
    cr: crew.map(e => e.present ? [Math.round(e.px * 2) / 2, Math.round(e.py * 2) / 2, e.dir, e.pose, (e.carry ? 1 : 0) + (e.broom ? 2 : 0), e.seat ? SEATS.indexOf(e.seat) : -1] : 0),
    mi: mice.map(m => m.present ? [Math.round(m.px * 2) / 2, Math.round(m.py * 2) / 2, m.dir, m.pose, m.act === 'nibble' ? 2 : m.act === 'sniff' ? 1 : 0] : 0),
    s: speeches.map(x => [idxOf_(x.w), x.text, Math.round(x.t * 10) / 10, x.life, x.greet ? 1 : 0]),
  });
}
setInterval(() => {
  if (syncMode === 'lead' && syncPeers && !document.hidden) sendSnap_();
  // the leader went quiet: ask to take over (the relay agrees only if it hasn't heard from the leader either)
  if (syncMode === 'follow' && !document.hidden && Date.now() - lastSnapAt > 3000 && Date.now() - lastClaim > 2000) { lastClaim = Date.now(); relaySend_({ t: 'claim' }); }
}, SNAP_MS);
const num_ = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
let snapHall = 0;
function glideTo_(o, x, y) {   // follow a snapshot position smoothly; jump if it's far (or they just appeared)
  if (x < 0 && snapHall < 0) x = x * hallX() / snapHall;   // hallway positions depend on each screen's width
  const far = Math.abs(x - o.px) > 3 * C8 || Math.abs(y - o.py) > 3 * C8;
  if (!o.present || far) { o.px = x; o.py = y; o.glide = null; return; }
  o.glide = { x0: o.px, y0: o.py, x1: x, y1: y, t: 0 };
}
function applyEnt_(o, e) {
  const seat = e[6] >= 0 && SEATS[e[6]] ? SEATS[e[6]] : null;
  if (o.sitAt && o.sitAt !== seat && o.sitAt.occ === o) o.sitAt.occ = null;
  glideTo_(o, num_(e[2], -4000, GX * C8), num_(e[3], -64, GY * C8));
  o.present = !!e[0]; o.hidden = !!e[1];
  o.dir = FACES.includes(e[4]) ? e[4] : 'down'; o.pose = POSES.includes(e[5]) ? e[5] : 'stand';
  if (seat && o.glide && !o.seated && (o.glide.x0 !== o.glide.x1 || o.glide.y0 !== o.glide.y1)) {   // just sat down on the leader, but still gliding to the chair: walk the
    o.pendingSeat = seat; o.pendingPose = o.pose;   // last bit and sit when we get there (not sitting in mid-air)
    o.seated = false; o.sitAt = null; o.pose = 'walk';
  } else {
    o.pendingSeat = null;
    o.seated = !!seat; o.sitAt = seat; if (seat) seat.occ = o;
  }
  o.headset = !!e[7]; o.bag = !!e[8];
  o.tx = Math.round(o.px / C8); o.ty = Math.round(o.py / C8);
}
let okTexts = null, okFeed = null;
function okText_(t) {   // only lines this page could have said itself, so a forged snapshot can't put words on the TV
  if (!okTexts || okFeed !== feed) {
    okFeed = feed;
    const all = [].concat(CLICK_LINES, [ANGRY_LINE, WOOF, CFO_LINE], REINDEER_LINES, ELF_LINES, DESK_ELF_LINES, DANCE_ELF_LINES, WORKSHOP_LINES, POTLUCK_ELF_LINES, CREW_LINES, SANTA_LINES, MOUSE_LINES, GREETINGS.morning, GREETINGS.bye, ...EXTRAS.map(x => x.lines || []));
    for (const k in ROLES) if (ROLES[k].lines) all.push(...ROLES[k].lines);
    for (const k in ACTIONS) for (const a of ACTIONS[k]) if (a.lines) all.push(...a.lines);
    if (feed) for (const e of feed.feed) if (Array.isArray(e.speech)) all.push(...e.speech);
    okTexts = new Set(all.concat(all.map(x => String(x).toUpperCase())));
  }
  return okTexts.has(t);
}
function applySnap_(m) {
  if (!m || m.v !== SYNC_V || !Array.isArray(m.w)) return;   // a different version of the page: keep our own
  lastSnapAt = Date.now();
  snapHall = num_(m.h, -4000, 0);
  m.w.forEach((e, i) => {
    if (!Array.isArray(e)) return;
    if (i >= workers.length) {   // a visitor the leader has and we don't yet
      if (!e[10]) return;
      while (workers.length <= i && workers.length < BASE_WORKERS + MAX_VISITORS) {
        const w = makeWorker_({ x: 0, y: 25, face: 'right', kind: 'door' }, workers.length, 'staff');
        w.visitor = true; w.today = false; workers.push(w); cos.push(w.co = new Co(() => life(w), w));
      }
      if (i >= workers.length) return;
    }
    const w = workers[i];
    if (w.visitor && e[10] && w.v.uid !== String(e[10])) {
      const uid = String(e[10]), look = lookFor_(uid, () => seededLook_(uid)), v = { uid, dogOwner: false, look, frames: framesFor_(look) };
      Object.assign(w, { variants: [v], v, look, frames: v.frames, isDog: !!look.dog, talk: look.dog ? 0 : ROLES.staff.talk, mini: isClone_(uid) });
    }
    const v = w.variants[e[9] | 0];
    if (v && v !== w.v) { w.v = v; w.look = v.look; w.frames = v.frames; }
    applyEnt_(w, e);
    w.angryUntil = e[11] > 0 ? TIME + num_(e[11], 0, ANGRY_SECS) : 0;
    w.stareUntil = e[12] > 0 ? TIME + num_(e[12], 0, STARE_SECS) : 0;
  });
  EXTRAS.forEach((x, i) => x.ents.forEach((e, k) => {
    const a = Array.isArray(m.x) && Array.isArray(m.x[i]) ? m.x[i][k] : null;
    if (Array.isArray(a)) x.unpack(e, a); else e.present = false;
  }));
  if (Array.isArray(m.rd)) {   // the December reindeer
    const e = m.rd;
    reindeerFrames_();
    glideTo_(reindeer, num_(e[0], -4000, GX * C8), num_(e[1], -64, GY * C8));
    reindeer.present = true; reindeer.dir = FACES.includes(e[2]) ? e[2] : 'right'; reindeer.pose = e[3] === 'walk' ? 'walk' : 'stand';
  } else reindeer.present = false;
  if (Array.isArray(m.el)) {   // the December elf (and the present it brings)
    const e = m.el;
    elfFrames_();
    glideTo_(elf, num_(e[0], -4000, GX * C8), num_(e[1], -64, GY * C8));
    elf.present = true; elf.dir = FACES.includes(e[2]) ? e[2] : 'right'; elf.pose = e[3] === 'walk' ? 'walk' : 'stand'; elf.carry = !!e[4];
    if (e[5] >= 0 && TIME - elf.hop > 1) elf.hop = TIME - num_(e[5], 0, 1);
  } else elf.present = false;
  if (Array.isArray(m.gf)) {
    bigGift.on = !!m.gf[0]; bigGift.shake = num_(m.gf[1], 0, 1);
    if (m.gf[2] >= 0 && TIME - bigGift.burstAt > 1.3) bigGift.burstAt = TIME - num_(m.gf[2], 0, 1.3);
  }
  if (Array.isArray(m.sa)) { santa.frames = santa.frames || framesFor_(SANTA_LOOK); applyEnt_(santa, m.sa); } else santa.present = false;
  crew.forEach((e, k) => {
    const a = Array.isArray(m.cr) ? m.cr[k] : null;
    if (!Array.isArray(a)) { e.present = false; e.seat = null; return; }
    crewFrames_(k);
    glideTo_(e, num_(a[0], -4000, GX * C8), num_(a[1], -64, GY * C8));
    e.present = true; e.dir = FACES.includes(a[2]) ? a[2] : 'down'; e.pose = CREW_POSES.includes(a[3]) ? a[3] : 'stand';
    e.carry = !!(a[4] & 1); e.broom = !!(a[4] & 2); e.seat = a[5] >= 0 && SEATS[a[5]] || null;
  });
  mice.forEach((mo, k) => {
    const a = Array.isArray(m.mi) ? m.mi[k] : null;
    if (!Array.isArray(a)) { mo.present = false; return; }
    glideTo_(mo, num_(a[0], -4000, GX * C8), num_(a[1], -64, GY * C8));
    mo.present = true; mo.dir = FACES.includes(a[2]) ? a[2] : 'right'; mo.pose = a[3] === 'walk' ? 'walk' : 'stand'; mo.act = ['', 'sniff', 'nibble'][a[4]] || '';
  });
  if (Array.isArray(m.s)) speeches = m.s.filter(x => Array.isArray(x) && typeof x[1] === 'string' && okText_(x[1]))
    .map(x => ({ w: whoAt_(x[0]), text: x[1], t: num_(x[2], 0, 600), life: num_(x[3], 0, 600), greet: !!x[4] }))
    .filter(x => x.w).slice(-MAX_BUBBLES);
}
function followStep_(dt) {   // glide everyone toward the latest snapshot
  const glide = o => {
    if (o.glide) {
      const gl = o.glide; gl.t = Math.min(1, gl.t + dt * 1000 / SNAP_MS);
      o.px = gl.x0 + (gl.x1 - gl.x0) * gl.t; o.py = gl.y0 + (gl.y1 - gl.y0) * gl.t;
      if (gl.t >= 1) {
        o.glide = null;
        if (o.pendingSeat) { o.seated = true; o.sitAt = o.pendingSeat; o.pendingSeat.occ = o; o.pose = o.pendingPose; o.pendingSeat = null; }   // reached the chair
      }
    }
    if (o.pose === 'walk') o.walkT += dt;
  };
  workers.forEach(glide); glide(reindeer); glide(elf); crew.forEach(glide); mice.forEach(glide); glide(santa);
  for (const x of EXTRAS) x.ents.forEach(glide);
}
function seededLook_(uid) {   // a visitor with no look of their own: the same random look on every screen
  const keep = seed; seed = 0; for (const ch of String(uid)) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const lk = randomLook(); seed = keep; return lk;
}
// We were showing another screen's office and now run it ourselves: carry on from where everyone is.
function takeCharge_() {
  for (const k in SPOTS) for (const sp of SPOTS[k].spots) { sp.busy = null; sp.using = null; }
  LUNCH_SEATS.forEach(x => { x.claimed = false; });
  SEATS.forEach(x => { x.occ = null; });
  meeting = null;
  for (const w of workers) {
    Object.assign(w, { summon: null, meetSeat: null, held: false, fetch: null, chatWith: null, ctl: null, glide: null, hidden: false, bag: false });
    if (w.present && w.px < 0) { w.present = false; w.seated = false; w.sitAt = null; }   // out in the hallway: they've gone
    if (w.seated && w.sitAt) w.sitAt.occ = w;
    else if (w.present) { w.seated = false; w.sitAt = null; w.tx = clamp(Math.round(w.px / C8), 0, GX - 1); w.ty = clamp(Math.round(w.py / C8), 0, GY - 1); w.px = w.tx * C8; w.py = w.ty * C8; }
    w.co.restart(() => (function* () {
      if (w.present) {
        if (!wantPresent(w)) yield* leave(w);
        else if (!atDesk(w)) { standUp(w); yield* goHome(w); }
      }
      yield* life(w);
    })());
  }
  reindeer.present = false; reindeer.glide = null;
  elf.present = false; elf.glide = null; elf.carry = false; bigGift.on = false; bigGift.shake = 0; blocked[idx(BIG_GIFT_CELL[0], BIG_GIFT_CELL[1])] = 0;
  crew.forEach(e => { e.resume = e.present; Object.assign(e, { present: false, glide: null, seat: null, carry: false }); });
  ELF_DESKS.forEach(x => { x.elf = null; });
  mice.forEach(mo => { mo.present = false; mo.glide = null; });
  santa.resume = santa.present; santa.present = false; santa.glide = null;
  for (const e of BEASTS_()) e.ctl = null;
  for (const k in extraCos) extraCos[k].w = null;
  for (const x of EXTRAS) x.ents.forEach((e, k) => {
    e.glide = null;
    if (x.reset) x.reset(e); else e.present = false;
    extraCos[x.key + k].restart(() => x.life(e, k));
  });
  extraCos.reindeer.restart(reindeerLife); extraCos.elf.restart(elfLife);
  crew.forEach((e, k) => extraCos['crew' + k].restart(() => crewLife(e))); mice.forEach((mo, k) => extraCos['mouse' + k].restart(() => mouseLife(mo))); extraCos.santa.restart(santaLife);
}
// Today's real headcount arrived: right after the page opens, just swap who's at their desk (nobody walks in or
// out because the page started with the weekday guess); later on, people come and go on foot as usual.
function rosterNow_() {
  pickRoster();
  if (TIME > 15 || syncMode === 'follow' || carried) return;   // after a reload the office carried on: changes walk in / out
  for (const w of workers) {
    if (w.ctl || w.visitor) continue;
    const want = wantPresent(w);
    if (w.present && !want) { standUp(w); Object.assign(w, { present: false, tx: -1, ty: -1 }); w.co.restart(() => life(w)); }
    else if (!w.present && want) { w.present = true; placeAtHome_(w); w.greeted = rosterKey; w.co.restart(() => life(w)); }
  }
}

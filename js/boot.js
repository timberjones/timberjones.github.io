'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).boot = '7af49f4b';
// GM Office: Boot: start the office, clicks, keys, update checks, the main loop. Loaded last.

// ---------------------------------------------------------------- boot
buildSprites();
buildLayers();
buildDrawables();
// A reload (update, manual refresh) carries on from the page before it: the same people are in, with the same count,
// and anyone the new page doesn't want walks out / anyone missing walks in, instead of the office swapping at once.
const SNAP_KEY = 'gmOfficeSnap';
function saveSnap_() {
  try {
    sessionStorage.setItem(SNAP_KEY, JSON.stringify({ at: Date.now(), day: zoneDay().key, count: liveCount,
      in: workers.filter(w => w.present && !w.visitor).map(w => [w.sid, w.home.code]) }));
  } catch (e) {}
}
addEventListener('pagehide', saveSnap_);
const carried = (() => {
  try {
    const s = JSON.parse(sessionStorage.getItem(SNAP_KEY)); sessionStorage.removeItem(SNAP_KEY);
    return s && Date.now() - s.at < 3 * 60 * 1000 && s.day === zoneDay().key && Array.isArray(s.in) ? s : null;
  } catch (e) { return null; }
})();
if (carried) {
  if (carried.count && liveCount == null) { liveCount = carried.count; pickRoster(); }   // the count it had, until the relay sends it again
  const was = new Map(carried.in.map(a => [a[0], a[1]]));
  for (const w of workers) {
    if (!was.has(w.sid)) continue;
    const d = w.floater && deskSeats.find(s => s.code === was.get(w.sid));   // floaters: back at the desk they had
    if (d && deskFree_(d, w)) w.home = d;
    w.present = true; placeAtHome_(w); w.greeted = rosterKey;
  }
} else for (const w of workers) if (wantPresent(w)) { w.present = true; placeAtHome_(w); w.greeted = rosterKey; }   // already at work when the page opens (and already said good morning)
if (janitorTime_()) { placeJanitor_(); if (!carried) janitorWhoAt = 2.5; }   // opened at night: he's mid-shift, and hears you come in
const extraCos = { reindeer: new Co(reindeerLife), elf: new Co(elfLife) };
for (const x of EXTRAS) x.ents.forEach((e, k) => { extraCos[x.key + k] = new Co(() => x.life(e, k)); });   // the extras: dog0, robot3, janitor0...
crew.forEach((e, k) => { extraCos['crew' + k] = new Co(() => crewLife(e)); });   // the holidays: elves, mice, Santa
mice.forEach((mo, k) => { extraCos['mouse' + k] = new Co(() => mouseLife(mo)); });
extraCos.santa = new Co(santaLife);
const cos = [...workers.map(w => (w.co = new Co(() => life(w), w))), ...Object.values(extraCos)];
if (!params.has('seed')) seed = (Math.random() * 1e9) | 0;
if (params.get('dogs') === '1') dogs.forEach(d => { d.follow = true; });   // preview: both poodles come in right away
relayConnect_();
resize();
addEventListener('resize', resize);
// Click someone and they answer with a quick hello (anyone answers a click, even interns and HR).
const CLICK_LINES = ["Hi, what's up?", "I'm busy!", 'Trying to find a tree, want to help?', 'Hey there!', 'Oh, hi!',
  'Can it wait? Deadline today.', 'Need something?', "Don't tell anyone, but I'm on my third coffee.", 'Ask me after lunch.'];
function personAt_(e) {   // the front-most person under the mouse, or null
  const dpr = window.devicePixelRatio || 1, x = e.clientX * dpr / scale - OX, y = e.clientY * dpr / scale - OY;
  let best = null;
  for (const w of [...workers, santa]) {
    if (!w.present || w.hidden || !w.frames || w.isDog) continue;
    const h = w.seated ? 13 : 17;   // sprite box from the top of the head down
    if (x >= w.headX - 6 && x <= w.headX + 6 && y >= w.headTop - 1 && y <= w.headTop + h && (!best || w.headTop > best.headTop)) best = w;
  }
  for (const xt of EXTRAS) for (const t of xt.ents) {   // the extras: their own box, or the head box for a person
    if (!t.present || t.hidden) continue;
    const b = xt.box ? xt.box(t) : xt.person ? (t.frames ? [t.headX - 6, t.headTop - 1, 12, t.seated ? 13 : 17] : null) : t.box;
    if (b && x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3] && (!best || t.headTop > best.headTop)) best = t;
  }
  for (const d of workers.filter(w => w.isDog)) {   // a 101 dog: a smaller box around the whole dog
    if (!d.present) continue;
    if (x >= d.headX - 6 && x <= d.headX + 5 && y >= d.headTop - 3 && y <= d.headTop + 6 && (!best || d.headTop > best.headTop)) best = d;
  }
  const rb = reindeer.box;
  if (reindeer.present && rb && x >= rb[0] && x <= rb[0] + rb[2] && y >= rb[1] && y <= rb[1] + rb[3] && (!best || reindeer.headTop > best.headTop)) best = reindeer;
  const eb = elf.box;
  if (elf.present && eb && x >= eb[0] && x <= eb[0] + eb[2] && y >= eb[1] && y <= eb[1] + eb[3] && (!best || elf.headTop > best.headTop)) best = elf;
  for (const t of crew.concat(mice)) { const b = t.box; if (t.present && b && x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3] && (!best || t.headTop > best.headTop)) best = t; }
  return best;
}
// The cursor hides after a few seconds without movement (and on load), so it doesn't sit on the TV picture.
let cursorT = 0;
cv.style.cursor = 'none';
cv.addEventListener('mousemove', e => {
  cv.style.cursor = personAt_(e) ? 'pointer' : 'default';
  clearTimeout(cursorT); cursorT = setTimeout(() => { cv.style.cursor = 'none'; }, 3000);
});
// Full screen: F, the remote's OK / Enter, or a click on an empty spot. Old TV browsers only have the webkit- names.
// Inside the frame page (index.html, the TV's address) it's the frame page that goes fullscreen, so this page can
// reload (updates, the 3 am restart) without dropping out of it: a reloaded page may not go fullscreen by itself.
// If the frame page can't (an old browser not passing the click on), this page goes fullscreen as before.
function shellDoc_() {
  try { return window.parent !== window && parent.FRAME_SHELL ? parent.document : null; } catch (e) { return null; }
}
// The frame page keeps the TV's screensaver off with a tiny looping video, which some browsers only start on a click
// or key: pass each one on (it's a no-op once the video is playing)
function wakeShell_() { try { if (shellDoc_() && parent.keepAwake) parent.keepAwake(); } catch (e) {} }
addEventListener('click', wakeShell_, true);
addEventListener('keydown', wakeShell_, true);
function toggleFullscreen_(own) {
  const fs = x => x && (x.fullscreenElement || x.webkitFullscreenElement), sd = own ? null : shellDoc_();
  const on = fs(document) ? document : fs(sd) ? sd : null;
  if (on) { (on.exitFullscreen || on.webkitExitFullscreen).call(on); return; }
  const d = sd || document, el = d.documentElement;
  const go = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen;
  if (!go) { if (d !== document) toggleFullscreen_(true); return; }
  const p = go.call(el);
  if (p && p.catch) p.catch(() => { if (d !== document) toggleFullscreen_(true); });
}
cv.addEventListener('click', e => {
  const w = personAt_(e);
  if (!w) { toggleFullscreen_(); return; }
  if (syncMode === 'follow') { relaySend_({ t: 'poke', i: idxOf_(w) }); return; }   // the leader answers for everyone
  poke_(w);
});
// Click spam: after 5 hellos within 10 s, the next click makes them cross. Red face, an anger mark, "STOP
// CLICKING ME", and clicks on them do nothing for 5 s. Runs on the leader, so every screen sees the same tantrum.
const ANGRY_LINE = 'STOP CLICKING ME', CLICK_BURST = 5, CLICK_WINDOW = 10, ANGRY_SECS = 5;
const WOOF = 'Woof!';
// Someone walked in from gm-user.html wanders into the top half of the CFO's office: the CFO (if he's in) objects.
// Once per visit, at most every 20 s per person.
const CFO_LINE = "You shouldn't be here";
// 2155's office-mess grumbles: One-liners rows with User ID '2155@coffee', '2155@water' or '2155@wc' are said now and
// then when he stops at the coffee machine or the water cooler, or comes out of the washroom, whether the office or a
// person on gm-user.html is walking him (clones too). At most every 45 s. Only 2155 does this.
const PLACE_LINE_IDS = ['2155'];
const PLACE_CELLS = {};
['coffee', 'water', 'wc'].forEach(k => SPOTS[k].spots.forEach(p => { PLACE_CELLS[p.x + ',' + p.y] = k; }));
function placeWatch_(w) {
  const outOfWc = w.wasHidden && !w.hidden;
  w.wasHidden = !!w.hidden;
  const at = w.present && !w.hidden && w.tx >= 0 ? PLACE_CELLS[w.tx + ',' + w.ty] || null : null;
  const place = at && (w.pose !== 'walk' || outOfWc) ? at : null;   // stopped there (not walking past), or just out of the washroom
  const arrived = place && (place !== w.lastPlace || outOfWc);
  w.lastPlace = place;
  if (!arrived || !w.v || !w.v.uid || !PLACE_LINE_IDS.includes(baseUid_(w.v.uid))) return;
  if (place === 'wc' && !outOfWc && !w.ctl) return;   // the office walks people straight in: they grumble on the way out
  // someone walking him (gm-user.html): every time he stops at a spot (8 s guard per spot); the office walking him:
  // now and then (60%, 45 s guard per spot)
  const t = w.placeT || (w.placeT = {}), wait = w.ctl ? 8 : 45;
  if (TIME - (t[place] || -1e9) < wait) return;
  const lines = speechFor_(baseUid_(w.v.uid) + '@' + place);
  if (!lines.length || (!w.ctl && rand() > 0.6)) return;
  t[place] = TIME;
  let text = pick(lines); if (loud_(w)) text = text.toUpperCase();
  say_(w, text, 4, true);
}
function cfoWatch_(w) {
  const o = OFFICES[0], inside = w.present && !w.hidden && w.tx >= o.x0 && w.tx <= o.x1 && w.ty >= 0 && w.ty <= 3;
  if (inside && !w.inCfoTop && TIME - (w.cfoWarnT || -1e9) > 20) {
    const cfo = workers.find(x => x.role === 'cfo');
    if (cfo && cfo !== w && cfo.present && !cfo.hidden) { w.cfoWarnT = TIME; say_(cfo, CFO_LINE, 3.5, true); }
  }
  w.inCfoTop = inside;
}
function poke_(w) {
  const x = extraOf_(w);
  if (x && x.poke) { x.poke(w); return; }   // the extras answer their own way (a dog barks, the janitor asks who's there)
  if (w.isDog) { say_(w, WOOF, 2, true); return; }   // click a dog and it barks
  if (w === reindeer) { say_(w, pick(REINDEER_LINES), 3, true); return; }
  if (w === elf) { say_(w, pick(ELF_LINES), 3, true); return; }
  if (w === santa) { say_(w, pick(SANTA_LINES), 3.5, true); return; }
  if (crew.includes(w)) { say_(w, pick(w.broom || w.carry ? CREW_LINES : elfLines_(w)), 3, true); return; }
  if (mice.includes(w)) { say_(w, pick(MOUSE_LINES), 3.5, true); return; }
  if (w.angryUntil > TIME) return;   // still cross: clicks do nothing
  w.pokes = (w.pokes || []).filter(t => TIME - t < CLICK_WINDOW);
  if (w.pokes.length >= CLICK_BURST) {
    w.pokes = []; w.angryUntil = TIME + ANGRY_SECS;
    say_(w, ANGRY_LINE, ANGRY_SECS, true);
    return;
  }
  w.pokes.push(TIME);
  const any = () => CLICK_LINES[Math.floor(Math.random() * CLICK_LINES.length)];   // Math.random: leave the seeded sim untouched
  let text = any();
  for (let k = 0; k < 4 && speakingNow_(w) && speakingNow_(w).text === text; k++) text = any();   // no repeat on a double click
  if (loud_(w)) text = text.toUpperCase();   // account managers are loud
  say_(w, text, 3 + text.length * 0.06, true);
}
addEventListener('keydown', e => {
  const k = (e.key || '').toLowerCase();
  if (k === 'enter' || e.keyCode === 13) { toggleFullscreen_(); return; }
  if (k === 'n') forcedHour = 22;
  else if (k === 'd') forcedHour = 10.5;
  else if (k === 'c') forcedHour = null;
  else if (k === 'b') sayRandom();
  else if (k === 'w') { weather = WEATHERS[(WEATHERS.indexOf(weather) + 1) % 4]; exteriorDirty = true; }
  else if (k === 'f') toggleFullscreen_();
});
keepFresh_(fetchFeed, 15 * 60 * 1000);   // speech changes every 6 h, the weather every 15 min
if (params.get('robots') !== '0') keepFresh_(fetchRedash_, 2 * 60 * 1000);   // Redash status (the monitor checks every 10 min)
// New version published? Every 5 min, ask GitHub Pages for this page's ETag (a HEAD request, nothing downloaded)
// and reload when it changes, so the TV picks up updates without anyone touching it. Only after a successful
// check (so the network is up), and never from a local file.
let pageTag = null;
function checkForUpdate_() {
  if (typeof fetch !== 'function' || location.protocol === 'file:') return;
  fetch(location.pathname + '?check=' + Date.now(), { method: 'HEAD', cache: 'no-store' })
    .then(r => r.ok ? { tag: r.headers.get('etag') || r.headers.get('last-modified'), lm: Date.parse(r.headers.get('last-modified') || '') } : null)
    .then(x => {
      if (!x || !x.tag) return;
      // Pages' cache ignores ?v=, so a reload right after an update can get the copy before it (2026-12-18): if the
      // live page is newer than this copy, try again (every 5 min until we have it)
      const mine = Date.parse(document.lastModified);
      if (x.lm && mine && x.lm - mine > 120000) { reloadFresh_(); return; }
      if (pageTag == null) pageTag = x.tag; else if (x.tag !== pageTag) reloadFresh_();
    })
    .catch(() => {});
}
function reloadFresh_() {   // a new ?v= so the browser can't hand back its cached copy (Pages lets it keep one 10 min)
  const q = location.search.replace(/([?&])v=[^&]*&?/, '$1').replace(/[?&]$/, '');
  // not inside the frame page yet (a TV opened before it existed): move into it, so fullscreen survives from then on
  saveSnap_();
  const path = shellDoc_() || window.parent !== window ? location.pathname : location.pathname.replace(/gm-office\.html$/, 'index.html');
  const url = path + (q ? q + '&' : '?') + 'v=' + Date.now() + location.hash;
  // In the TV's frame page: let it throw this frame away and build a new one, which frees everything this page ever
  // held (a reload inside the same frame doesn't always, on an old TV browser left running for weeks)
  try { if (shellDoc_() && parent.freshFrame) { parent.freshFrame(url); return; } } catch (e) {}
  location.replace(url);
}
checkForUpdate_();
setInterval(checkForUpdate_, 5 * 60 * 1000);
setInterval(() => { MONTH = zoneNow().month || MONTH; }, 3600 * 1000);
setInterval(pickRoster, 60 * 1000);   // new day: a new set of people comes in
let last = performance.now(), acc = 0, dueAt = 0;
const STEP = 1 / FPS;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (document.hidden) return;
  if (dt > 0.25) dt = 0.25;
  if (dt < 0) dt = 0;   // the first frame's timestamp can be a hair before boot: a negative step broke walking sprites
  acc += dt;
  // frames are due every STEP on a running schedule (24 fps on a 60 Hz screen = every 2, then 3 refreshes, like film);
  // some slack: a frame a hair early (vsync jitter) still counts, else every other one is skipped and motion stutters
  if (now < dueAt - 4) return;
  dueAt = now - dueAt > 250 ? now + STEP * 1000 : dueAt + STEP * 1000;   // fell far behind (a stall): start the schedule again
  // the office steps at most 0.12 s a frame (no big jumps after a stall), but driven characters get the real time
  // (up to 0.5 s): a slow TV (150-230 ms frames) lost 20-50% of it, so they walked slower than the phone, fell up to
  // 6-7 cells behind and kept walking ~2 s after the button was let go
  const s = Math.min(acc, 0.12); driveDt = Math.min(acc, 0.5); acc = 0;
  try {
    const t0 = performance.now();
    step(s); render(); okAt = window.gmAlive = Date.now();   // gmAlive: the frame page's watchdog reads it
    const took = performance.now() - t0;
    if (DEBUG) debugFrame_(now, took);
  }
  catch (e) {   // a bad frame: keep going, but if it keeps failing for 30 s, start fresh rather than sit frozen on the TV
    if (Date.now() - okAt > 30000 && !healing) { healing = true; reloadFresh_(); }
    if (window.console && Date.now() - warnedAt > 5000) { warnedAt = Date.now(); console.warn('frame failed', e); }
  }
}
let okAt = Date.now(), warnedAt = 0, healing = false, driveDt = 1 / FPS;
// ?debug=1: frames per second and ms per frame in the corner (to see how a TV copes; IS_TV = 30 fps target)
const DEBUG = params.get('debug') === '1';
const dbg = { n: 0, ms: 0, t: 0, fps: 0, avg: 0, worst: 0, w: 0 };
function debugFrame_(now, ms) {
  dbg.n++; dbg.ms += ms; dbg.w = Math.max(dbg.w, ms);
  if (now - dbg.t >= 1000) { dbg.fps = Math.round(dbg.n * 1000 / (now - dbg.t || 1)); dbg.avg = dbg.ms / (dbg.n || 1); dbg.worst = dbg.w; dbg.n = 0; dbg.ms = 0; dbg.w = 0; dbg.t = now; }
  const fs = Math.max(14, Math.round(cv.height / 50)), txt = dbg.fps + ' fps (target ' + FPS + ')  ' + dbg.avg.toFixed(1) + ' ms/frame  worst ' + dbg.worst.toFixed(0) + ' ms  SS ' + SS + (IS_TV ? '  TV' : '');
  mctx.font = fs + 'px sans-serif'; const tw = mctx.measureText(txt).width;
  mctx.fillStyle = 'rgba(0,0,0,0.7)'; mctx.fillRect(0, 0, tw + fs, fs * 1.6);
  mctx.fillStyle = '#7fe0b0'; mctx.fillText(txt, fs / 2, fs * 1.15);
}
// A fresh start once a night (about 3 am Eastern, when nobody's in), so an old TV browser never runs for weeks on end. (Or push any change: the 5-min version check reloads the TV.)
// Inside a frame page that reloads itself each night (SHELL_NIGHTLY), that full reload replaces this one.
const shellNightly_ = () => { try { return !!(shellDoc_() && parent.SHELL_NIGHTLY); } catch (e) { return false; } };
setInterval(() => { const h = zoneNow().h; if (h >= 3 && h < 3.1 && performance.now() > 2 * 3600 * 1000 && location.protocol !== 'file:' && !shellNightly_()) reloadFresh_(); }, 60 * 1000);
requestAnimationFrame(frame);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  last = performance.now(); acc = 0;
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 20000) janitorWhoAt = TIME + 1;   // back to this tab after a while: the janitor hears someone
});

window.OFFICE_BOOTED = true;   // the loader check in gm-office.html: everything ran

'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).people = 'f2f381a8';
// GM Office: The office day: clock and weather, the coroutines, walking (and not walking through each other), the team
// and what they do all day, townhalls.

// old ?user=1234 links: driving your character moved to gm-user.html
{ const u = params.get('user') || ([...params.keys()].find(k => /^user_\d+$/.test(k)) || '').slice(5); if (u) location.replace('gm-user.html?id=' + encodeURIComponent(u)); }

// ---------------------------------------------------------------- clock (Eastern time)
const tzFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', hour12: false, hour: 'numeric', minute: 'numeric', second: 'numeric', month: 'numeric' });
function zoneNow() { const o = {}; for (const p of tzFmt.formatToParts(new Date())) o[p.type] = +p.value; return { h: (o.hour % 24) + o.minute / 60 + o.second / 3600, month: o.month }; }
const clockSpeed = parseFloat(params.get('speed') || '1') || 1;
const paramHour = params.has('hour') ? parseFloat(params.get('hour')) : null;
// ?time=14:30 (or 2:30pm, or 14) starts the clock at that time and lets it run normally from there
const paramTime = (() => {
  const m = (params.get('time') || '').trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let h = +m[1] % 24; const min = +(m[2] || 0);
  if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0;
  return h + min / 60;
})();
let forcedHour = clockSpeed === 1 && paramTime == null ? paramHour : null;
const startHour = paramTime != null ? paramTime : paramHour;
const bootMs = Date.now(), bootHour = startHour != null ? startHour : zoneNow().h;
function hourNow() {
  if (forcedHour != null) return forcedHour;
  if (clockSpeed !== 1 || paramTime != null) return (bootHour + (Date.now() - bootMs) / 3600000 * clockSpeed) % 24;
  return zoneNow().h;
}
// Montreal / Toronto sunrise and sunset by month (local clock time)
const SUNRISE = [7.6, 7.2, 6.9, 6.4, 5.6, 5.1, 5.3, 5.9, 6.6, 7.3, 6.9, 7.5];
const SUNSET = [16.6, 17.3, 18.7, 19.6, 20.3, 20.7, 20.6, 20.0, 19.1, 18.1, 16.5, 16.2];
let MONTH = zoneNow().month || 1;
const sunTimes = () => [SUNRISE[MONTH - 1], SUNSET[MONTH - 1]];
function daylight(h) {
  const [sr, ss] = sunTimes();
  if (h < sr - 0.75 || h > ss + 0.75) return 0;
  if (h < sr + 0.75) return (h - sr + 0.75) / 1.5;
  if (h > ss - 0.75) return (ss + 0.75 - h) / 1.5;
  return 1;
}

// ---------------------------------------------------------------- weather: sun | cloud | rain | snow
const WEATHERS = ['sun', 'cloud', 'rain', 'snow'];
let weather = WEATHERS.includes(params.get('weather')) ? params.get('weather') : 'sun';
const weatherForced = WEATHERS.includes(params.get('weather'));
// Speech + weather feed: Apps Script web app. Speech refreshes every 6 h from Redash; the window weather
// (sun | cloud | rain | snow) comes from OpenWeather via the same web app, so no API key lives in this page.
// Public and email-free. ?feed=0 turns it off, ?feed=<url> overrides.
const FEED_URL = params.get('feed') === '0' ? null : (params.get('feed') || FEED_DEFAULT);
let feed = null;   // { ok, updated, feed: [ { user_id, speech: [...] }, ... ] }
// Promises rather than async/await, so older TV browsers can run the page.
function getJson_(url, ms) {   // resolves null on any failure (offline, timeout, non-2xx, bad JSON)
  if (typeof fetch !== 'function') return Promise.resolve(null);
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  let tm;
  const timeout = new Promise(res => { tm = setTimeout(() => { if (ac) ac.abort(); res(null); }, ms); });
  const req = fetch(url, ac ? { signal: ac.signal, cache: 'no-store' } : { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null).catch(() => null);
  return Promise.race([req, timeout]).then(j => { clearTimeout(tm); return j; });
}
// Start the download right away, before any sprites are built, so it arrives while the page sets up.
let feedReq = FEED_URL ? getJson_(FEED_URL, 15000) : null;
function fetchFeed() {   // resolves true = got it (or nothing to do), false = try again soon
  if (!FEED_URL) return Promise.resolve(true);
  const req = feedReq || getJson_(FEED_URL, 15000); feedReq = null;
  return req.then(j => {
    if (!(j && j.ok && Array.isArray(j.feed))) return false;   // keep the last good feed + weather
    feed = j;
    rosterNow_();   // the feed lists the office folks: the random-look desks become them (see assignSpare_)
    const wx = j.weather && j.weather.now;
    if (!weatherForced && WEATHERS.includes(wx) && wx !== weather) { weather = wx; exteriorDirty = true; }
    return true;
  });
}
// Poll every `every` ms once it works; until then retry fast (30 s, 1, 2, 4, then every 5 min) so a TV that
// boots before the Wi-Fi is up doesn't sit without speech / weather for 15 minutes.
function keepFresh_(fn, every) {
  let retry = 30000;
  const run = () => Promise.resolve(fn()).catch(() => false).then(ok => {
    setTimeout(run, ok ? every : retry);
    retry = ok ? 30000 : Math.min(retry * 2, 5 * 60 * 1000);
  });
  run();
}


// ---------------------------------------------------------------- coroutines
let DT = 1 / FPS, TIME = 0;
class Co {
  constructor(fn, w) { this.w = w || null; this.restart(fn); }
  restart(fn) { this.it = fn(); this.wait = 0; this.until = null; this.done = false; }
  tick() {
    if (this.done) return;
    if (this.wait > 0) { this.wait -= DT; if (this.wait > 0) return; }
    if (this.until) { if (!this.until()) return; this.until = null; }
    const r = this.it.next();
    if (r.done) { this.done = true; return; }
    if (typeof r.value === 'number') this.wait = r.value;
    else if (typeof r.value === 'function') this.until = r.value;
  }
}
// People don't walk through each other. Before each step a person checks the next cell: if someone stands there
// (or is stepping into it) they wait; after a moment they route around; if there's no way around (two people face
// to face in a narrow gap) they squeeze past after a few seconds, so nobody is ever stuck. Dogs slip past
// people.
const isPerson_ = e => !!e.home || extraPeople_().includes(e);
function personIn_(x, y, me) {   // someone else standing in, or stepping into, cell (x, y)
  for (const o of workers.concat(extraPeople_())) {
    if (o === me || !o.present || o.hidden || o.seated) continue;
    if ((o.tx === x && o.ty === y) || (o.pose === 'walk' && o.nx === x && o.ny === y)) return o;   // a stale mark from an interrupted step doesn't count
  }
  return null;
}
function peopleCells_(me) {   // cells taken by other people standing around, to route around
  const set = new Set();
  for (const o of workers.concat(extraPeople_())) {
    if (o === me || !o.present || o.hidden || o.seated || o.tx < 0) continue;
    set.add(idx(o.tx, o.ty)); if (o.pose === 'walk' && o.nx != null) set.add(idx(o.nx, o.ny));
  }
  return set;
}
function* walkTo(e, tx, ty, speed = WALK) {
  let path = bfs(e.tx, e.ty, tx, ty);
  if (!path) return false;
  const person = isPerson_(e);
  let waited = 0, rerouted = false;
  e.pose = 'walk';
  for (let i = 0; i < path.length; i++) {
    const [nx, ny] = path[i];
    if (person && personIn_(nx, ny, e)) {   // someone's in the way
      e.pose = 'stand';
      waited += DT;
      if (waited > 0.6 && !rerouted) {      // try a way around them
        rerouted = true;
        const alt = bfs(e.tx, e.ty, tx, ty, peopleCells_(e));
        if (alt && alt.length && alt.length <= path.length - i + 8) { path = alt; i = -1; waited = 0; e.pose = 'walk'; continue; }
      }
      if (waited < 4) { i--; yield 0; continue; }   // wait a bit (then, still stuck: squeeze past)
    }
    waited = 0; rerouted = false; e.pose = 'walk';
    e.nx = nx; e.ny = ny;   // stepping into this cell: others treat it as taken
    e.dir = nx > e.tx ? 'right' : nx < e.tx ? 'left' : ny > e.ty ? 'down' : 'up';
    const gx = nx * C8, gy = ny * C8;
    for (;;) {
      const dx = gx - e.px, dy = gy - e.py, st = speed * DT;
      if (Math.abs(dx) + Math.abs(dy) <= st) { e.px = gx; e.py = gy; break; }
      e.px += Math.sign(dx) * Math.min(st, Math.abs(dx));
      e.py += Math.sign(dy) * Math.min(st, Math.abs(dy));
      e.walkT += DT;
      yield 0;
    }
    e.tx = nx; e.ty = ny; e.nx = e.ny = null;
  }
  e.pose = 'stand';
  return true;
}
// straight line in pixels, x first then y (used on the sidewalk outside)
function* walkStraight(e, x, y, speed = WALK) {
  e.pose = 'walk';
  for (;;) {
    const dx = x - e.px, dy = y - e.py, st = speed * DT;
    if (Math.abs(dx) + Math.abs(dy) <= st) { e.px = x; e.py = y; break; }
    if (Math.abs(dx) > 0.01) { e.dir = dx > 0 ? 'right' : 'left'; e.px += Math.sign(dx) * Math.min(st, Math.abs(dx)); }
    else { e.dir = dy > 0 ? 'down' : 'up'; e.py += Math.sign(dy) * Math.min(st, Math.abs(dy)); }
    e.walkT += DT;
    yield 0;
  }
  e.pose = 'stand';
}

// ---------------------------------------------------------------- the team
const world = { hour: hourNow() };
// Account managers talk in ALL CAPS. The AM desks (role 'am') already do; these AMs have no desk of their own and turn
// up at a spare desk (see assignSpare_) or as a visitor, so they're picked out by user id (2026-12-01).
const AM_UIDS = new Set(['2472', '2730']);
const loud_ = w => w.role === 'am' || !!(w.v && w.v.uid && AM_UIDS.has(baseUid_(w.v.uid)));
function makeWorker_(seat, i, role, lazyLook) {
  role = role || seat.role;
  const R0 = ROLES[role];
  const variants = lazyLook ? [{ uid: null, dogOwner: false, look: lazyLook, frames: null }] : (KNOWN[seat.code] || [{}]).map(p => {
    const lk = santaFor_(p.uid, p.look || R0.look || randomLook());
    return { uid: p.uid || null, dogOwner: !!p.dogOwner, look: lk, frames: buildFrames(lk) };
  });
  const v = variants[0], look = v.look;
  const w = {
    i, sid: role === 'hr' ? 'hr' : seat.code, look, role, acts: R0.acts, talk: R0.talk, fixed: !!R0.fixed, variants, v,
    frames: v.frames, home: seat, sitAt: null,
    px: seat.x * C8, py: seat.y * C8, tx: seat.x, ty: seat.y, dir: 'down',
    pose: 'stand', seated: false, present: false, hidden: false, held: false, summon: null, headset: false, walkT: 0, bubble: null,
    // buyers all leave at 4 pm; everyone else between ~16:25 and 17:50
    in: R0.in ? rnd(R0.in[0], R0.in[1]) : 7.9 + rnd(0, 1.2),
    out: R0.out ? rnd(R0.out[0], R0.out[1]) : role === 'buyer' ? 16.0 + rnd(0, 0.1) : 16.4 + rnd(0, 1.4),
    // lunch break inside 12:00-13:00 (execs and HR eat at their desk on their own clock); table/out/skip is picked daily in pickRoster
    lunch: R0.lunch ? 11.6 + rnd(0, 1.0) : 12.0 + rnd(0, 0.2), lunchLen: 0, lunchMode: R0.lunch || 'table', lunchDone: false,
    headX: 0, headTop: 0,
  };
  if (role !== 'hr') seat.owner = w;   // HR's seat is chosen per day in pickRoster
  return w;
}
const workers = deskSeats.map((seat, i) => makeWorker_(seat, i));   // one person per desk; who comes in depends on the day (see pickRoster)
const HR_SEATS = [CEO_SIDE_DESK, LUNCH_SEATS.find(s => s.face === 'up')];   // CEO's second desk, dining table bottom-middle
const hrVisitor = makeWorker_(HR_SEATS[0], workers.length, 'hr');
workers.push(hrVisitor);
const floater = makeWorker_({ code: 'floater', x: 0, y: 25, face: 'right', kind: 'door' }, workers.length, 'floater');   // home = whichever free desk she's at
floater.floater = true;
workers.push(floater);
// 1430: an account manager (ALL CAPS) with no desk of his own. He takes the CEO office's second desk when he can
// (not when HR has it that day), otherwise any free desk, and moves back to the CEO's when it frees up.
const amFloater = makeWorker_({ code: 'am-float', x: 0, y: 25, face: 'right', kind: 'door' }, workers.length, 'am');
amFloater.floater = true; amFloater.prefers = CEO_SIDE_DESK;
workers.push(amFloater);
// 1425: a buyer with no desk of her own. Like the floater, she takes whichever desk is free, a buyer one when she can.
const buyerFloater = makeWorker_({ code: 'buyer-float', x: 0, y: 25, face: 'right', kind: 'door' }, workers.length, 'buyer');
buyerFloater.floater = true; buyerFloater.side = /^buyer-/;
workers.push(buyerFloater);
// 2474: another account manager with no desk: any free one, or the one SEAT_DAYS gives him that day (2026-12-15).
const amFloater2 = makeWorker_({ code: 'am-float-2', x: 0, y: 25, face: 'right', kind: 'door' }, workers.length, 'am');
amFloater2.floater = true;
workers.push(amFloater2);
const floaters = [floater, amFloater, buyerFloater, amFloater2];
floaters.forEach(f => { f.prefers0 = f.prefers || null; });
const deskFree_ = (s, w) => !(s.occ && s.occ !== w) && !s.elf && !(s.owner && s.owner !== w && (s.owner.today || s.owner.present))
  && !workers.some(o => o.floater && o !== w && o.today && o.home === s);
function deskFor_(w, rf) { return w.prefers && deskFree_(w.prefers, w) ? w.prefers : freeDesk_(w, rf); }
// Townhall days: more people than desks. Up to 30 extra people, created now (same on every screen) but drawn
// only when they're in, sharing 10 looks so a packed day doesn't run an old TV out of memory.
const OVERFLOW_MAX = 30;
const overflowLooks = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(() => randomLook());
const overflow = [];
for (let k = 0; k < OVERFLOW_MAX; k++) {
  const w = makeWorker_({ code: 'extra-' + k, x: 0, y: 25, face: 'right', kind: 'door' }, workers.length, 'guest', overflowLooks[k % 10]);
  w.overflow = true; w.today = false;
  workers.push(w); overflow.push(w);
}
let standSpots = null;   // where the seatless stand: spread around inside the entrance
function standSpot_(j) {
  standSpots = standSpots || FLOOR.filter(([x, y]) => x >= 7 && x <= 15 && y >= 20 && y <= 26 && (x + y) % 2 === 0)
    .map(([x, y], k) => ({ x, y, face: ['right', 'down', 'up', 'left'][k % 4], kind: 'stand' }));
  return standSpots[j % standSpots.length];
}
// Seat the overflow: lunch table, then the spare bar stools (bottom right), then the conference room; the rest stand.
function assignOverflow_(want) {
  const inToday = workers.filter(w => w.today && !w.visitor && !w.overflow).length;
  const extra = want != null ? Math.max(0, Math.min(OVERFLOW_MAX, want - inToday)) : 0;
  SEATS.forEach(x => { if (x.owner && x.owner.overflow) x.owner = null; });
  const hrSeat = hrVisitor.today ? hrVisitor.home : null;
  const seats = [...LUNCH_SEATS.filter(x => x !== hrSeat), ...SEATS.filter(x => x.stool && !x.owner), ...MEET_SEATS];
  overflow.forEach((w, k) => {
    w.today = k < extra;
    if (!w.today) return;
    const seat = seats[k];
    if (seat) { w.home = seat; seat.owner = w; w.role = 'guest'; }
    else { w.home = standSpot_(k - seats.length); w.role = 'standee'; }
    w.acts = ROLES[w.role].acts; w.lunchMode = 'desk';
    if (!w.present) Object.assign(w, { px: w.home.x * C8, py: w.home.y * C8, tx: w.home.x, ty: w.home.y });
  });
}
// A desk she can take: an island / wall desk whose owner isn't in today and that nobody is sitting at.
const FLOAT_DESK = /^(buyer|co-op|intern|am)-/;
function freeDesk_(w, rf) {
  let ok = deskSeats.filter(s => FLOAT_DESK.test(s.code) && s !== w.home && deskFree_(s, w));
  if (w.side && ok.some(s => w.side.test(s.code))) ok = ok.filter(s => w.side.test(s.code));   // her own side first
  return ok.length ? ok[Math.floor((rf || rand)() * ok.length)] : null;
}
const lunchTime = w => world.hour >= w.lunch && world.hour < w.lunch + w.lunchLen;
// Who's in today: Tue/Thu 80-95% of desks, Mon/Wed/Fri 10-30%, weekends nobody. People with a user id are picked
// before the random-look desks.
// Seeded by the date so the same people show up all day (and on every screen showing the page that day).
// A live headcount for today (tools/office-headcount.ps1 on a laptop in the office, via the relay) replaces the
// weekday guess. Same seed, so a higher count just brings in more of the same people, and they come in right away
// rather than at their usual time (the scan saw them). The product seat is always one of them. An afternoon count (pm: the
// lowest after 2 pm, posted until that laptop's owner leaves) winds the day down: see windDown_.
// Vacations (Eastern dates, from and back are 'y-m-d'): those roles stay home from `from` until the day before `back`.
const AWAY = [{ roles: ['ceo', 'coo', 'cfo'], from: '2026-10-13', back: '2026-10-27' }];   // execs on vacation (2026-10-13)
// Office closed over the holidays (HOLS.closed): nobody comes in at all, whatever the live headcount says.
const closedDay_ = key => inRange_(key, HOLS.closed);
// People on vacation, by user id (Eastern dates, back = the day they're back): never picked by the headcount
const AWAY_IDS = [{ ids: ['2629', '2425', '2342'], from: '2026-12-22', back: '2027-1-4' }];   // already off for the holidays (2026-12-21)
const awayId_ = (uid, key) => AWAY_IDS.some(a => a.ids.includes(String(uid).replace(/c\d+$/, '')) && dayNum_(key) >= dayNum_(a.from) && dayNum_(key) < dayNum_(a.back));
const dayNum_ = key => { const [y, m, d] = key.split('-').map(Number); return (y * 12 + m) * 31 + d; };
const away_ = (role, key) => AWAY.some(a => a.roles.includes(role) && dayNum_(key) >= dayNum_(a.from) && dayNum_(key) < dayNum_(a.back));
// The random-look desks (no user id in KNOWN) go to office folks with no seat of their own: people in the feed (the
// sheet's Office Folks tab, with a name) who aren't in KNOWN. Picked at random each day, seeded by the date and the
// list, so every screen agrees. More desks than folks: the rest stay random looks (2026-12-01).
const anonDesks = workers.filter(w => !w.visitor && !w.overflow && !w.floater && w.role !== 'hr' && deskSeats.includes(w.home) && !w.variants.some(v => v.uid));
anonDesks.forEach(w => { w.anonV = w.v; });
const spareVs = {};   // uid -> their variant (look + sprites), built once
let spareKey = '';
// ids: today's who's-in list (see pickRoster). Anyone on it with no seat of their own is a folk too, even when
// they're not in the feed, and the listed folks get the desks first.
function spareFolks_(ids) {
  if (!feed) return [];
  const seated = new Set();
  Object.values(KNOWN).forEach(list => list.forEach(p => { if (p.uid) seated.add(String(p.uid)); }));
  const fed = feed.feed.filter(e => e && e.name && e.user_id != null).map(e => String(e.user_id));
  return fed.concat(ids ? [...ids].filter(u => /^\d+$/.test(u)) : [])
    .filter((u, i, a) => a.indexOf(u) === i && !seated.has(u) && !charOf_(u) && u !== DOG_ID).sort();
}
function assignSpare_(ids) {
  const folks = spareFolks_(ids), key = zoneDay().key + '|' + folks.join(',') + '|' + (ids ? [...ids].sort().join(',') : '');
  if (key === spareKey) return;
  spareKey = key;
  let s = 0; for (const ch of key) s = (Math.imul(s, 31) + ch.charCodeAt(0)) | 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffle = a => a.map(x => [r(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const desks = shuffle(anonDesks), ppl = ids ? [...shuffle(folks.filter(u => ids.has(u))), ...shuffle(folks.filter(u => !ids.has(u)))] : shuffle(folks);
  desks.forEach((w, i) => {
    if (w.ctl) return;   // someone's driving it right now: it keeps who it is
    const uid = ppl[i];
    let v = w.anonV;
    if (uid) {
      if (!spareVs[uid]) { const look = santaFor_(uid, looks[uid] || FOLK_LOOKS[uid] || seededLook_(uid)); spareVs[uid] = { uid, dogOwner: false, look, frames: framesFor_(look) }; }
      v = spareVs[uid];
    }
    w.variants = [v]; w.v = v; w.look = v.look; w.frames = v.frames;
  });
}
// Looks for office folks with no seat of their own (they sit at a random-look desk when they're in), by user id;
// a look picked on gm-user.html still wins.
const FOLK_LOOKS = {
  1429: { hair: '#2a1a14', skin: 3, shirt: '#6aa0c8', pants: '#2f3a5c', style: 'dreads', build: 'big' },   // big, brown skin, dreads (2026-12-10)
  2698: { hair: '#c8642a', skin: 0, shirt: '#4a5a6a', pants: '#2f3a5c', style: 'short' },   // reddish-orange hair; rarely in (2026-12-17)
};
// Who sat where on a given day, when it isn't their regular desk: day -> { user id: seat code }. That day each of them
// swaps desks with whoever has that one (a floater just takes it while its owner's out); every other day everyone is back at their own (2026-12-15).
const SEAT_DAYS = {
  '2026-12-15': {
    2730: 'am-1',                                   // left wall, top
    2694: 'buyer-3', 2688: 'buyer-5',               // middle island, left side, the two middle seats
    2210: 'buyer-14', 2342: 'buyer-13',             // right wall: top and bottom
    2472: 'intern-1', 2103: 'buyer-8',             // left island, top right; right island, top right
    1425: 'buyer-1', 2355: 'buyer-2',              // middle island, top left (a floater) and top right
    2474: 'co-op-3',                                // a floater: left island, left side, 3rd from the top (was in the CFO's office until he came in)
  },
  '2026-12-17': {
    2355: 'buyer-2', 1426: 'buyer-16',              // middle island, right side: top, and bottom (a floater)
    2056: 'co-op-1', 2425: 'co-op-2', 2297: 'co-op-3',   // left island, left side: top three (2056 has no desk of her own)
    2212: 'intern-4',                               // left island, right side, bottom
    2698: 'buyer-6',                                // no desk of his own (a random-look desk): middle island, right side, 3rd from the top
    2699: 'intern-1', 1425: 'intern-3',             // left island, right side: top (no desk of his own), and 2nd from the bottom (a floater)
    2166: 'co-op-4',                                // left island, left side, bottom (no desk of their own)
    2103: 'buyer-18',                               // right island, right side, bottom (its owner is out)
    2474: 'am-1',                                   // left wall, top (a floater)
    2688: 'buyer-5', 2695: 'buyer-15',              // middle island, left side: 3rd from the top, and bottom
    2155: 'buyer-13',                               // right wall, bottom (its owner is out)
  },
};
const deskWorkers = workers.filter(w => deskSeats.includes(w.home));
deskWorkers.forEach(w => { w.home0 = w.home; });
function seatPlan_(day) {
  const plan = SEAT_DAYS[day] || {}, was = new Map(deskWorkers.map(w => [w, w.home]));
  deskWorkers.forEach(w => { w.home = w.home0; });
  floaters.forEach(f => { f.prefers = deskSeats.find(x => x.code === plan[f.v.uid]) || f.prefers0; });
  for (const uid of Object.keys(plan)) {
    const w = deskWorkers.find(o => o.variants.some(v => String(v.uid) === uid)), seat = deskSeats.find(x => x.code === plan[uid]);
    const o = w && seat && deskWorkers.find(q => q.home === seat);
    if (o && o !== w) { o.home = w.home; w.home = seat; }
  }
  deskWorkers.forEach(w => {
    w.home.owner = w;
    if (!w.present && was.get(w) !== w.home) Object.assign(w, { px: w.home.x * C8, py: w.home.y * C8, tx: w.home.x, ty: w.home.y });
  });
}
let rosterKey = '';
let liveCount = null;  // { day, n, pm: { n, h } } from the relay
let liveToday = false;   // there's a live count for today: the people it counted are in now (2026-10-08), see wantPresent
function pickRoster() {
  const z = zoneDay();
  // the holidays: closed, or a quiet day the product seat's out (its laptop sends the count): a stray count is ignored (2026-12-19)
  const quiet = onDay_(z.key, HOLS.quiet);
  const lc = PEOPLE == null && liveCount && liveCount.day === z.key && !quiet && !closedDay_(z.key) ? liveCount : null;
  liveToday = !!lc;
  const pm = lc && lc.pm ? lc.pm : null;
  const ns = lc ? [lc.n, pm && pm.n].filter(v => v != null) : [];
  const live = ns.length ? Math.max(...ns) : null;
  // who's in today, by user id ('hr' = HR), when the owner's day log sent a list with the count: exactly those people
  // come in, instead of the count picking at random (2026-12-10)
  const ids = lc && Array.isArray(lc.ids) && lc.ids.length ? new Set(lc.ids.map(String)) : null;
  const listed = w => w.variants.some(v => v.uid != null && ids.has(String(v.uid)));
  assignSpare_(ids);   // who sits at the random-look desks today (needs the feed: until then they stay random)
  const key = z.key + '|' + live + '|' + (pm ? pm.n + '@' + pm.h : '') + '|' + spareKey + '|' + (ids ? [...ids].sort().join(',') : '');
  if (key === rosterKey) return;
  rosterKey = key;
  seatPlan_(z.key);   // today's desks, if they differ from the regular ones
  workers.forEach(w => { if (w.out0 == null) w.out0 = w.out; w.out = w.out0; });   // undo yesterday's wind-down
  let s = 0; for (const ch of z.key) s = (Math.imul(s, 31) + ch.charCodeAt(0)) | 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const closed = closedDay_(z.key);
  const frac = closed ? 0 : z.wd === 'tue' || z.wd === 'thu' ? 0.8 + 0.15 * r() : z.wd === 'sat' || z.wd === 'sun' ? 0 : 0.1 + 0.2 * r();
  const weekday = z.wd !== 'sat' && z.wd !== 'sun' && !closed;
  const rest = workers.filter(w => !w.fixed && w.role !== 'hr' && !w.visitor && !w.overflow);   // the execs and product come in (execs every weekday, product Tue/Thu)
  // HR visits ~30% of weekdays and picks one of her two spots for the day
  HR_SEATS.forEach(s => { s.owner = null; });
  hrVisitor.today = weekday && PEOPLE == null && r() < 0.3;
  if (ids) hrVisitor.today = ids.has('hr');
  hrVisitor.home = HR_SEATS[r() < 0.5 ? 0 : 1];
  if (hrVisitor.today) hrVisitor.home.owner = hrVisitor;
  if (!hrVisitor.present) Object.assign(hrVisitor, { px: hrVisitor.home.x * C8, py: hrVisitor.home.y * C8, tx: hrVisitor.home.x, ty: hrVisitor.home.y });
  // the count comes from the product laptop, so a count for today means that seat is in, whatever the day (2026-10-08)
  workers.forEach(w => { if (w.fixed) w.today = !away_(w.role, z.key) && ((lc && w.home.code === 'product-1') || (weekday && (!ROLES[w.role].days || ROLES[w.role].days.includes(z.wd)))); });
  if (ids) workers.forEach(w => { if (w.fixed) w.today = listed(w); });   // a who's-in list names the product seat too (2026-12-18: left off on a remote day)
  // a quiet holiday day: the product seat's out (stays empty), each exec comes in a third of the time, and 2-4 others
  if (quiet) workers.forEach(w => { if (w.fixed) w.today = w.today && w.home.code !== 'product-1' && r() < 0.33; });
  let want = PEOPLE != null ? PEOPLE : live;
  if (quiet && want == null) want = 2 + Math.floor(r() * 3) + workers.filter(w => (w.fixed || w === hrVisitor) && w.today).length;
  const n = Math.min(rest.length, want != null ? Math.max(0, want - workers.filter(w => (w.fixed || w === hrVisitor) && w.today).length) : Math.round(frac * rest.length));
  // people we know (a user id) fill the count first, in random order; the random-look desks only after them (2026-10-08)
  const known = w => w.variants.some(v => v.uid);
  // people on vacation (AWAY_IDS) aren't picked by the count (others fill it); a who's-in list still wins
  const isAway = w => !ids && w.variants.some(v => v.uid != null && awayId_(v.uid, z.key));
  rest.forEach(w => { if (isAway(w)) w.today = false; });
  const order = rest.filter(w => !isAway(w)).map(w => [r(), w]).sort((a, b) => (known(b[1]) - known(a[1])) || (a[0] - b[0])).map(p => p[1]);
  order.forEach((w, i) => { w.today = ids ? listed(w) : i < n; });
  if (ids) {   // listed people with no desk at all (more folks than random-look desks) come in as overflow guests
    const seen = new Set(); workers.forEach(w => w.variants.forEach(v => { if (v.uid != null) seen.add(String(v.uid)); }));
    want = workers.filter(w => w.today && !w.visitor && !w.overflow).length
      + [...ids].filter(u => u !== 'hr' && !seen.has(u) && !charOf_(u)).length;
  }
  workers.forEach(w => {   // today's lunch plan: most people break 12-1 at the dining table or out; execs/HR eat at their desk
    if (w.visitor) return;
    if (ROLES[w.role].lunch) { w.lunchLen = 0.4 + 0.35 * r(); return; }
    w.lunch = 12.0 + 0.2 * r();
    w.lunchLen = Math.min(13 - w.lunch, 0.5 + 0.35 * r());
    const x = r();
    w.lunchMode = x < 0.12 ? 'none' : x < 0.62 ? 'table' : 'out';   // ~12% skip lunch, the rest split table / out
    w.lunchDone = false;
  });
  floaters.forEach(f => {   // the floaters' desks for the day (once in, they keep theirs until they move)
    if (f.present) return;
    const desk = deskFor_(f, r);
    if (desk) f.home = desk; else f.today = false;   // every desk is taken: works from home today
    Object.assign(f, { px: f.home.x * C8, py: f.home.y * C8, tx: f.home.x, ty: f.home.y });
  });
  workers.forEach(w => {   // shared seats: whose turn it is today
    if (w.variants.length < 2 || w.ctl) return;
    w.v = w.variants[Math.floor(r() * w.variants.length)];
    if (ids && !ids.has(String(w.v.uid))) w.v = w.variants.find(v => v.uid != null && ids.has(String(v.uid))) || w.v;   // the one who's in
    w.look = w.v.look; w.frames = w.v.frames;
  });
  assignOverflow_(want);   // more people than desks (townhall): spare seats, then the entrance
  if (pm) windDown_(pm);
}
// The afternoon count was posted from the product laptop at pm.h, with pm.n people (that laptop included) still in.
// The product seat leaves then; the pm.n - 1 people who'd normally stay latest stay, and leave one by one, spread
// out until 6 pm; everyone else still in heads out within ~15 min.
const DAY_END = 18;
function windDown_(pm) {
  const at = pm.h;
  if (!(at < DAY_END)) return;
  const me = workers.find(w => w.home.code === 'product-1');
  const pool = workers.filter(w => w.today && w !== me).sort((a, b) => b.out0 - a.out0);
  const k = Math.min(pool.length, Math.max(0, pm.n - 1));
  pool.forEach((w, i) => {
    const jit = ((w.i * 7919) % 100) / 100;   // the same on every screen
    w.out = i < k ? at + (DAY_END - at) * (k - i - 0.5 + 0.4 * (jit - 0.5)) / k   // stayers: the latest leaves last, just before 6
                  : Math.min(w.out0, at + 0.03 + 0.22 * jit);
  });
  if (me) me.out = Math.min(me.out0, at);
}
pickRoster();
// ---------------------------------------------------------------- townhalls
// Company townhalls (Eastern time). Everyone stays at their desk or chair, turned to face the left wall; the CEO, COO
// and CFO stand by the left wall desk (emptied, like the small offices: those people sit elsewhere or stand) facing them. No speech bubbles, no meetings or deliveries, nobody leaves early;
// people just stand and watch, shifting a little now and then. ?townhall=1 shows one now.
const TOWNHALLS = [];   // { day: 'y-m-d', from: 15.5, to: 17 } (Eastern hours); the last were Oct 8 and Nov 19, 2026
const TOWNHALL_PARAM = params.get('townhall') === '1';
function townhallNow_() {
  if (TOWNHALL_PARAM) return true;
  const key = zoneDay().key, h = world.hour;
  return TOWNHALLS.some(t => t.day === key && h >= t.from && h < t.to);
}
const PRESENTER_SPOTS = { ceo: [9, 11], coo: [9, 13], cfo: [9, 15] };   // by the (emptied) left wall desk, facing right
// seats nobody uses during a townhall: the small offices / conference room (y < 9) and the left wall desk (x <= 8)
const offLimits_ = x => x.y < 9 || x.x <= 8;
let townhallSpots = null;
const thTaken = new Map();   // spot index -> worker
function townhallSpot_(w) {
  if (PRESENTER_SPOTS[w.role]) { const [x, y] = PRESENTER_SPOTS[w.role]; return { x, y, face: 'right' }; }
  if (!townhallSpots) {   // open floor right of the presenters, spread out, nearest the front first
    townhallSpots = FLOOR.filter(([x, y]) => x >= 11 && y >= 9 && y <= 19 && x % 2 === 1 && y % 2 === 0 && !isSeat[idx(x, y)])   // one per 2x2 cells (sprites are wider than a cell)
      .sort((a, b) => (a[0] - b[0]) || (Math.abs(a[1] - 14) - Math.abs(b[1] - 14)))
      .map(([x, y]) => ({ x, y, face: 'left' }));
  }
  for (const [k, o] of thTaken) if (o === w) return townhallSpots[k];
  for (let k = 0; k < townhallSpots.length; k++) if (!thTaken.has(k)) { thTaken.set(k, w); return townhallSpots[k]; }
  return null;
}
// A free chair in the open space for someone whose seat is in a small office or the conference room.
function openSeat_(w) {
  const ok = SEATS.filter(x => !offLimits_(x) && (x.kind === 'desk' || x.kind === 'lunch' || x.kind === 'bar') && !x.occ && !x.elf
    && !(x.owner && x.owner !== w && (x.owner.today || x.owner.present)));
  ok.sort((a, b) => (Math.abs(a.x - w.tx) + Math.abs(a.y - w.ty)) - (Math.abs(b.x - w.tx) + Math.abs(b.y - w.ty)));
  return ok[0] || null;
}
// During a townhall, people on side-facing chairs turn to face the left wall (chair and all); up/down chairs stay as they are.
const turnedLeft_ = (w, s) => townhallNow_() && !PRESENTER_SPOTS[w.role] && s && (s.face === 'right' || s.face === 'left') && w.dir === 'left';
function* watchTownhall(w, face) {   // still, now and then a glance up or down and back
  while (townhallNow_()) {
    yield rnd(4, 10);
    if (!townhallNow_()) break;
    if (rand() < 0.4) { w.dir = pick(['up', 'down']); yield rnd(0.6, 1.4); w.dir = face; }
  }
}
function* attendTownhall(w) {
  w.headset = false;
  if (PRESENTER_SPOTS[w.role]) {   // the CEO, COO and CFO: standing by the left wall, facing everyone
    const spot = townhallSpot_(w);
    standUp(w);
    if (TIME < 5) Object.assign(w, { px: spot.x * C8, py: spot.y * C8, tx: spot.x, ty: spot.y });   // page just opened: already there
    else yield* walkTo(w, spot.x, spot.y);
    w.pose = 'stand'; w.dir = 'right';
    yield* watchTownhall(w, 'right');
    w.pose = 'stand';
    return;
  }
  if (w.home.kind === 'stand') {   // no seat (packed day): stand where they are, facing the front
    if (!(w.tx === w.home.x && w.ty === w.home.y)) yield* goHome(w);
    w.pose = 'stand'; w.dir = 'left';
    yield* watchTownhall(w, 'left');
    return;
  }
  // everyone else stays at their desk / chair, turned to face the left wall; the small offices, the conference room and
  // the left wall desk (account managers) empty out: those people take a free chair elsewhere, or stand
  let seat = !offLimits_(w.home) ? w.home : (w.seated && w.sitAt && !offLimits_(w.sitAt) ? w.sitAt : openSeat_(w));
  if (!seat) {   // nowhere to sit: stand in the open space instead
    const spot = townhallSpot_(w);
    standUp(w);
    if (spot) yield* walkTo(w, spot.x, spot.y);
    w.pose = 'stand'; w.dir = 'left';
    yield* watchTownhall(w, 'left');
    for (const [k, o] of thTaken) if (o === w) thTaken.delete(k);
    return;
  }
  if (!(w.seated && w.sitAt === seat)) {
    standUp(w);
    if (TIME < 5) Object.assign(w, { px: seat.x * C8, py: seat.y * C8, tx: seat.x, ty: seat.y });
    else if (!(yield* walkTo(w, seat.x, seat.y))) { yield 2; return; }
    if (seat.occ && seat.occ !== w) { yield 2; return; }   // someone beat them to it: try again
    sit(w, seat);
  }
  const side = seat.face === 'right' || seat.face === 'left';
  w.pose = 'idle'; w.dir = side ? 'left' : seat.face;   // up/down chairs (lunch table ends) stay as they are
  while (townhallNow_()) {   // now and then: a glance back at their desk, or a few seconds of typing
    yield rnd(4, 10);
    if (!townhallNow_()) break;
    if (rand() < 0.4) {
      if (side && seat.face === 'right') { w.dir = 'right'; yield rnd(0.8, 1.6); w.dir = 'left'; }
      else { w.pose = 'type'; yield rnd(1.5, 3); w.pose = 'idle'; }
    }
  }
  if (w.seated && w.sitAt !== w.home) standUp(w);   // a borrowed chair: back to their own seat after
}
function wantPresent(w) {
  if (w.present && townhallNow_()) return true;   // nobody heads home in the middle of a townhall
  if (w.today && partyOf_(w)) return true;   // a party keeps them in until it ends (their usual hours or not)
  const h = world.hour;
  if (!w.today) return false;
  if ((h < w.in && !liveToday) || h >= w.out) return false;   // a live count means they're already here: no waiting for w.in
  if (w.lunchMode === 'out' && lunchTime(w)) return false;
  return true;
}
const say = (w, icon, dur) => { w.bubble = { icon, t: dur }; };
function sit(w, seat) {
  w.px = seat.x * C8; w.py = seat.y * C8; w.tx = seat.x; w.ty = seat.y;
  w.seated = true; w.sitAt = seat; seat.occ = w; w.dir = seat.face;
  w.pose = seat.kind === 'desk' ? 'type' : 'idle';
}
function standUp(w) {
  if (!w.seated) return;
  w.seated = false; if (w.sitAt) w.sitAt.occ = null; w.sitAt = null; w.pose = 'stand'; w.headset = false;
}
const atDesk = w => w.seated && w.sitAt === w.home;
// Office parties (2026-12-18): on that day, until `to` (Eastern hour), these user ids leave their desks and dance in
// the open space by the entrance, bobbing side to side; then back to work, or home at closing (see party / partySpot_).
const PARTIES = [{ day: '2026-12-18', to: 17, uids: ['2474', '2104', '2103'] }];
const partyOf_ = w => { const u = w.v && w.v.uid != null ? String(baseUid_(w.v.uid)) : null, key = zoneDay().key; return u && PARTIES.find(p => p.day === key && world.hour < p.to && p.uids.includes(u)); };
const PARTY_SPOTS = [[7, 21], [9, 22], [11, 21], [8, 23], [10, 20]];   // the empty floor just inside the entrance, left of the kitchen
function partySpot_(w, p) {   // their place in the list picks the spot
  const k = Math.max(0, p.uids.indexOf(String(baseUid_(w.v.uid)))), xy = PARTY_SPOTS[k % PARTY_SPOTS.length];
  return blocked[idx(xy[0], xy[1])] ? { x: w.home.x, y: w.home.y } : { x: xy[0], y: xy[1] };
}
function* party(w, p) {
  w.headset = false; standUp(w);
  const spot = partySpot_(w, p);
  yield* walkTo(w, spot.x, spot.y);
  w.pose = 'dance'; w.dir = 'down';
  while (partyOf_(w) && wantPresent(w) && !w.held && !townhallNow_()) { if (chance(0.2)) say(w, 'note', 1.4); yield rnd(2, 4); }
  w.pose = 'stand';
}
function* sitFor(w, t) { while ((t > 0 || w.held) && !(w.summon && !w.held) && !w.fetch && !(w.present && !w.hidden && townhallNow_())) { t -= DT; yield 0; } }
function* goHome(w) { yield* walkTo(w, w.home.x, w.home.y); placeAtHome_(w); }
function placeAtHome_(w) {   // sit at their seat, or (no seat: townhall overflow) just stand there
  if (w.home.kind !== 'stand') { sit(w, w.home); return; }
  Object.assign(w, { px: w.home.x * C8, py: w.home.y * C8, tx: w.home.x, ty: w.home.y, dir: w.home.face, pose: 'stand', seated: false });
}

function* life(w) {
  if (w.present) yield* sitFor(w, rnd(1, 25));   // stagger: people already at work don't all start something at once
  for (;;) {
    if (!wantPresent(w)) { if (w.present) yield* leave(w); yield 2; continue; }
    if (!w.present) yield* arrive(w);
    if (townhallNow_()) { yield* attendTownhall(w); if (!atDesk(w)) yield* goHome(w); continue; }   // then back to their desk
    { const p = partyOf_(w); if (p && !w.held) { yield* party(w, p); if (!wantPresent(w)) continue; if (!atDesk(w)) yield* goHome(w); continue; } }
    if (w.held) yield () => !w.held;
    if (w.summon) { yield* attendMeeting(w); continue; }
    if (w.fetch) { yield* fetchDelivery(w); continue; }   // the food courier is at the door
    if (lunchTime(w) && w.lunchMode === 'table' && !w.lunchDone) { yield* lunchAtTable(w); continue; }
    if (lunchTime(w) && w.lunchMode === 'desk' && !w.lunchDone) {   // execs eat at their desk
      if (!atDesk(w)) yield* goHome(w);
      w.pose = 'eat';
      while (lunchTime(w) && !w.summon) yield 0.5;
      w.lunchDone = true; if (atDesk(w)) w.pose = 'type';
      continue;
    }
    yield* activity(w);
  }
}
// people come down the building hallway (left) and in through our door
function* arrive(w) {
  const row = chance(0.5) ? 25 : 26;
  Object.assign(w, { present: true, hidden: false, seated: false, pose: 'stand', px: hallX(), py: row * C8, tx: -1, ty: -1 });
  yield* walkStraight(w, 0, row * C8);
  w.tx = 0; w.ty = row;
  yield* goHome(w);
  if (w.greeted !== rosterKey) { w.greeted = rosterKey; greet_(w, 'morning'); }   // first arrival of the day only, not back from lunch
  yield rnd(1, 3);
}
function* leave(w) {
  standUp(w); w.summon = null; yield 0.4;
  if (!(w.lunchMode === 'out' && lunchTime(w))) { greet_(w, 'bye'); yield 1.5; }   // done for the day (not just out for lunch)
  const row = chance(0.5) ? 25 : 26;
  yield* walkTo(w, 0, row);
  yield* walkStraight(w, hallX(), row * C8);
  w.present = false; w.bubble = null; w.tx = -1; w.ty = -1;
}
function* activity(w) {
  if (w.floater && w.home.owner && w.home.owner !== w && w.home.owner.present) { yield* reseat(w); return; }   // the owner's back
  if (w.prefers && w.home !== w.prefers && deskFree_(w.prefers, w) && (w.prefers !== w.prefers0 || chance(0.3))) { yield* reseat(w); return; }   // his favourite desk is free again (or it's his for the day, see SEAT_DAYS: right away)
  if (potluckNow_() && SPOTS.potluck.spots.length && chance(w.acts !== DESKBOUND ? 0.2 : 0.06)) { yield* potluckEat_(w); return; }   // the potluck table
  const a = weighted(w.acts);
  if (a === 'reseat') { yield* reseat(w); return; }
  if (a === 'type') {
    if (atDesk(w)) w.pose = 'type';
    if (chance(0.12)) { yield* sitFor(w, rnd(4, 10)); say(w, 'bulb', 1.6); }
    yield* sitFor(w, rnd(12, 40));
  } else if (a === 'call') yield* deskCall(w);
  else if (a === 'walkcall') yield* walkCall(w);
  else if (a === 'chat') yield* doChat(w);
  else if (a === 'meeting') yield* startMeeting(w);
  else if (a === 'loiter') yield* loiter(w);
  else if (a === 'prowl') yield* prowl(w);
  else yield* visit(w, a);
}
function* loiter(w) {   // no seat: drift around inside the entrance, and now and then ask
  const [x, y] = pick(FLOOR.filter(([x, y]) => x >= 7 && x <= 15 && y >= 20 && y <= 26));
  yield* walkTo(w, x, y);
  w.pose = 'stand'; w.dir = pick(['up', 'down', 'left', 'right']);
  if (chance(0.15)) sayLine_(w, 'Where do I sit?', false);
  yield rnd(6, 16);
}
// Walks the floor and stops behind 2-4 people working at their desks to watch how they work: two cells back (clear of
// their chair, eyes and all), a beat, then the eyes pop wide for STARE_SECS (drawStare_), then a few more seconds of
// watching. Just observing, not bossing. Not the offices.
const STARE_SECS = 2.2;
const BEHIND = { right: [-1, 0], left: [1, 0], down: [0, -1], up: [0, 1] };
function behindCell_(s) {
  const d = BEHIND[s.face], x = s.x + 2 * d[0], y = s.y + 2 * d[1];
  return x >= 6 && y >= 9 && x < GX && y < GY && !blocked[idx(x, y)] && !isSeat[idx(x, y)]
    && !workers.some(q => q.present && q.tx === x && q.ty === y) ? [x, y] : null;
}
function* prowl(w) {
  standUp(w); yield 0.3;
  const busy = () => w.summon || w.fetch || !wantPresent(w) || townhallNow_() || lunchTime(w);
  for (let k = irnd(2, 4); k > 0 && !busy(); k--) {
    const working = o => o !== w && o.present && !o.hidden && atDesk(o) && (o.pose === 'type' || o.pose === 'call') && o.home.kind === 'desk';
    const cands = workers.filter(o => working(o) && behindCell_(o.home));
    if (!cands.length) break;
    const o = pick(cands), cell = behindCell_(o.home);
    if (!(yield* walkTo(w, cell[0], cell[1])) || !working(o)) { yield rnd(1, 2); continue; }
    const d = BEHIND[o.home.face];
    w.pose = 'stand'; w.dir = o.home.face;   // looking past them at the same screen
    w.px += d[0] * 6; w.py += d[1] * 6;      // a little further back: the big eyes stay clear of their chair and head
    yield rnd(0.8, 1.6);
    if (working(o)) { w.stareUntil = TIME + STARE_SECS; yield rnd(4, 8); }
    w.px = w.tx * C8; w.py = w.ty * C8;
  }
  w.stareUntil = 0;
  yield* goHome(w);
}
// The floater moves to another free desk (and says so).
function* reseat(w) {
  const next = deskFor_(w);
  if (!next || next === w.home) { yield* sitFor(w, rnd(8, 15)); return; }
  standUp(w); yield 0.4;
  if (CHAT && !w.hidden && w.role === 'floater') { const text = ROLES.floater.lines[0]; say_(w, text, 3 + text.length * 0.06); }
  yield 1.2;
  w.home = next;
  yield* goHome(w);
}
function* deskCall(w) {
  if (!atDesk(w)) { yield* goHome(w); }
  w.pose = 'idle'; say(w, 'excl', 1.0); yield 1.0;
  w.pose = 'call'; w.headset = true;
  const end = rnd(12, 36);
  for (let t = 0; t < end && !w.summon;) { say(w, weighted(CALL_ICONS), 1.8); const gap = rnd(2.2, 4.4); yield gap; t += gap; }
  w.headset = false; w.pose = 'type';
  if (chance(0.4)) say(w, pick(['check', 'dollar', 'smile']), 1.5);
  yield* sitFor(w, rnd(3, 8));
}
// on the headset, pacing the aisle
function* walkCall(w) {
  standUp(w); w.headset = true; yield 0.4;
  const near = AISLE.filter(([x, y]) => Math.abs(x - w.home.x) + Math.abs(y - w.home.y) < 9);
  for (let k = irnd(2, 4); k > 0; k--) {
    const [x, y] = pick(near.length ? near : AISLE);
    say(w, weighted(CALL_ICONS), 1.8);
    yield* walkTo(w, x, y);
    say(w, weighted(CALL_ICONS), 1.8);
    yield rnd(2, 4);
  }
  w.headset = false;
  yield* goHome(w);
}
function visitCell(seat) {
  const d = { right: [-1, 0], left: [1, 0], down: [1, 0], up: [1, 0] }[seat.face];
  for (const [dx, dy] of [d, [0, 1], [0, -1], [-1, 0], [1, 0]]) {
    const x = seat.x + dx, y = seat.y + dy;
    if (x >= 6 && y >= 0 && x < GX && y < GY && !blocked[idx(x, y)] && !isSeat[idx(x, y)] && !workers.some(q => q.present && q.tx === x && q.ty === y)) return [x, y];
  }
  return null;
}
function* doChat(w) {
  const cands = workers.filter(o => o !== w && o.present && atDesk(o) && o.pose === 'type' && !o.held && !o.summon && !o.ctl && o.talk > 0);   // interns don't chat
  if (!cands.length) { yield* sitFor(w, rnd(8, 15)); return; }
  const near = cands.filter(o => Math.abs(o.home.x - w.home.x) + Math.abs(o.home.y - w.home.y) < 14);  // mostly their neighbours
  const o = pick(near.length && chance(0.75) ? near : cands), cell = visitCell(o.home);
  if (!cell) { yield* sitFor(w, 6); return; }
  standUp(w); yield 0.3;
  const ok = yield* walkTo(w, cell[0], cell[1]);
  if (ok && o.present && atDesk(o) && o.pose === 'type' && !o.summon) {
    o.held = true; o.pose = 'idle'; w.chatWith = o;
    w.dir = o.home.x > cell[0] ? 'right' : o.home.x < cell[0] ? 'left' : o.home.y < cell[1] ? 'up' : 'down';
    for (let k = irnd(3, 6); k > 0; k--) { say(k % 2 ? o : w, weighted(CHAT_ICONS), 1.6); yield rnd(1.8, 2.6); }
    o.held = false; w.chatWith = null; if (atDesk(o)) o.pose = 'type';
  }
  yield* goHome(w);
}
function* visit(w, kind) {
  const S = SPOTS[kind], free = S.spots.filter(s => !s.busy);
  if (!free.length) { yield* sitFor(w, rnd(6, 12)); return; }
  const spot = pick(free);
  spot.busy = w; standUp(w); yield 0.3;
  const ok = yield* walkTo(w, spot.x, spot.y);
  if (ok) {
    w.dir = spot.face; spot.using = w;
    if (S.hide) { yield 0.4; w.hidden = true; }
    else if (S.icon) say(w, S.icon, 1.8);
    yield rnd(S.dur[0], S.dur[1]);
    w.hidden = false; spot.using = null;
  }
  spot.busy = null;
  yield* goHome(w);
}
// lunch at the big table; if it's full they head out for lunch instead
function* lunchAtTable(w) {
  const open = () => LUNCH_SEATS.filter(s => !s.occ && !s.claimed && !s.elf && !(s.owner && s.owner.present));   // not HR's seat on her days
  if (!open().length) { w.lunchMode = 'out'; return; }   // life() sees lunch + 'out' and walks them out
  standUp(w); yield 0.3;
  if (chance(0.5) && !SPOTS.micro.spots[0].busy) {
    const s = SPOTS.micro.spots[0]; s.busy = w;
    if (yield* walkTo(w, s.x, s.y)) { w.dir = 'down'; s.using = w; yield rnd(4, 7); s.using = null; }
    s.busy = null;
  }
  const free = open();
  if (!free.length) { w.lunchMode = 'out'; return; }   // filled up while they were at the microwave
  const seat = pick(free);
  seat.claimed = w;
  const ok = yield* walkTo(w, seat.x, seat.y);
  seat.claimed = false;
  if (ok) {
    sit(w, seat); w.pose = 'eat'; say(w, 'food', 1.6);
    while (lunchTime(w) && !w.summon) yield 0.5;
  }
  w.lunchDone = true;
  standUp(w);
  yield* goHome(w);
}
// The potluck (2026-12-21): fill a plate at the end of the table, then sit down at it and eat for a few minutes (no
// free seat: eat standing there, then back to the desk)
function* potluckEat_(w) {
  const S = SPOTS.potluck, spot = pick(S.spots.filter(x => !x.busy));
  if (!spot) { yield* sitFor(w, rnd(6, 12)); return; }
  spot.busy = w; standUp(w); yield 0.3;
  const ok = yield* walkTo(w, spot.x, spot.y);
  if (ok) { w.dir = spot.face; spot.using = w; say(w, 'food', 1.8); yield rnd(4, 8); spot.using = null; }
  spot.busy = null;
  const free = LUNCH_SEATS.filter(x => !x.occ && !x.claimed && !x.elf && !(x.owner && x.owner.present));
  if (ok && free.length) {
    const seat = pick(free);
    seat.claimed = w;
    const sat = yield* walkTo(w, seat.x, seat.y);
    seat.claimed = false;
    if (sat && !seat.occ && !seat.elf) {
      sit(w, seat); w.pose = 'eat';
      if (chance(0.4)) say(w, pick(['heart', 'smile', 'food']), 1.8);
      const end = TIME + rnd(120, 300);
      while (TIME < end && !w.summon && !w.fetch && !townhallNow_() && wantPresent(w)) yield 0.5;
      standUp(w);
    }
  } else if (ok) yield rnd(10, 25);   // the table's full: eat standing up
  yield* goHome(w);
}
// meetings in the glass room top-right
let meeting = null;
function* startMeeting(w) {
  if (meeting || townhallNow_() || MEET_SEATS.some(x => x.owner && x.owner.present)) { yield* sitFor(w, 8); return; }   // townhall: people are working in there
  const cands = shuffle(workers.filter(o => o !== w && o.present && atDesk(o) && o.pose === 'type' && !o.held && !o.summon && !o.ctl && o.acts !== DESKBOUND && o.role !== 'hr'));   // execs and HR aren't pulled into meetings
  if (!cands.length) { yield* sitFor(w, 8); return; }
  const members = [w, ...cands.slice(0, irnd(1, Math.min(MEET_SEATS.length - 1, 5, cands.length)))];
  meeting = { members, end: TIME + 30 + rnd(50, 110), talkT: 0 };
  members.forEach((m, i) => { m.summon = meeting; m.meetSeat = MEET_SEATS[i]; });
  yield* attendMeeting(w);
}
function* attendMeeting(w) {
  const mt = w.summon;
  standUp(w); yield rnd(0.3, 1.5);
  if (yield* walkTo(w, w.meetSeat.x, w.meetSeat.y)) {
    sit(w, w.meetSeat);
    while (TIME < mt.end && wantPresent(w)) yield 0.5;
  }
  standUp(w); w.summon = null; w.meetSeat = null;
  if (meeting === mt && mt.members.every(m => !m.summon)) meeting = null;
  yield* goHome(w);
}

'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).core = '134c2200';
// GM Office: The office's people and layout, shared with gm-user.html (it loads this file): config, the Eastern clock,
// drawing primitives, character sprites, the floor plan, pathfinding, the team roster, the critters' sprites.
// Keep it page-agnostic: nothing here may touch the office canvas, the relay or the other files.

// ---------------------------------------------------------------- config
const params = new URLSearchParams(location.search);
// the speech + weather feed (Apps Script web app, see FEED_URL); gm-user.html reads people's first names from it
const FEED_DEFAULT = 'https://script.google.com/macros/s/AKfycbxuD6OJJPCtIqPTPoDGa4DD95pH6j_lNowkOir2TzLUx3K0xCwuY3PsC0sriTjo0Aq3VA/exec';
const PEOPLE = params.has('people') ? Math.max(0, parseInt(params.get('people')) || 0) : null;   // override today's headcount
const TZ = params.get('tz') || 'America/Toronto';
const LOFI = params.get('lofi') !== '0';
// 60 fps for smooth half-pixel motion; TV browsers (weak CPUs) get 24 by default (was 30, 2026-11-27). ?fps= overrides either way.
const IS_TV = /SMART-TV|SmartTV|Tizen|Web0S|WebOS|NetCast|HbbTV|BRAVIA|AFT[A-Z]|CrKey|Roku|Viera|Philips|Hisense|VIDAA/i.test(navigator.userAgent || '');
// The office TV runs the office for every other screen (see setRole_). A TV browser is spotted by its User-Agent;
// ?tv=1 marks any screen as the office TV (if the TV's browser isn't spotted), ?tv=0 never.
const TV_SCREEN = params.has('tv') ? params.get('tv') === '1' : IS_TV;
try { localStorage.removeItem('gmo-perf'); } catch (e) {}   // left by a short-lived lag guard (Nov 2026); start clean
const FPS = Math.max(15, Math.min(60, parseInt(params.get('fps')) || (IS_TV ? 24 : 60)));
const C8 = 8, GX = 48, GY = 28;          // 8px grid cells; x 0-5 is the entrance corridor, x 6-47 the office
// Point-and-pick (gm-user.html "Point your camera at the TV"): four markers drawn like QR finder squares (light
// edge, dark band, light band, dark centre: 1:1:3:1:1) in the office's own wood tones, centred on these office px
// spots (top-left, top-right, bottom-left, bottom-right). The phone finds them in its picture, so it knows which
// office spot is under its crosshair, on any size of screen. A runner rug in the CFO's office; the conference table
// itself (a thick walnut rim top and bottom, the white top, a dark laptop between a phone and a mug); a rug at the
// entrance; a round tray with a plant on the dining table (made 4 cells wide for it) (2026-11-27). Any shape works:
// the bands only have to be right across and down through the middle. (The three office windows were daytime
// markers too, with hanging plants; back to plain panes like the conference room's on 2026-12-01: the phone also
// reads the furniture now, see gm-user.html findScene.) The phone uses any 3 or more of these.
const AIM_MARKS = [[80.5, 46], [288.5, 36], [22.5, 207], [320.5, 184.5]];
const AIM_KIND = ['rug', 'table', 'rug', 'inlay'];
const AIM_MOD = 3;   // pattern module across, office px: a rug is 9 modules (27 px) with its fringe; the inlay is 7 (21 px)
const AIM_MOD_Y = [2, 3, 3, 3];   // ...and down: only the CFO's is a runner (2 px modules): that's all the floor between his desk and the glass
const AIM_FRINGE = [1, 0, 0.5, 0];   // a rug's light edge, in modules (the entrance one is thin: the hallway is only 26 px deep)
const AIM_DARK = '#6a4128', AIM_DARK2 = '#78492e';   // the markers' dark wood   // ...and down: runners (2 px modules) where there's only that much room
const WALK = 30;                          // px per second
const OUT = params.get('style') === 'classic' ? '#1a1c3a' : '#33251f';   // outline: warm dark brown (cozy style); classic = navy

// seeded randomness
// The office is built from a fixed seed, so every screen gets the same chair colours, faces and arrival / leaving
// times; after boot it's reseeded (unless ?seed=) so the day itself isn't a rerun.
let seed = params.has('seed') ? (parseInt(params.get('seed')) | 0) : 20261006;
function rand() { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const rnd = (a, b) => a + rand() * (b - a), irnd = (a, b) => Math.floor(rnd(a, b + 1)), pick = a => a[Math.floor(rand() * a.length)], chance = p => rand() < p;
function weighted(list) { let s = 0; for (const [, w] of list) s += w; let r = rand() * s; for (const [k, w] of list) { r -= w; if (r <= 0) return k; } return list[0][0]; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const hash = (x, y) => ((Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) >>> 0) % 1000 / 1000;


// ---------------------------------------------------------------- clock (Eastern time)  (cont.)
const dayFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric' });
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_PARAM = WEEKDAYS.includes((params.get('day') || '').toLowerCase().slice(0, 3)) ? params.get('day').toLowerCase().slice(0, 3) : null;
let dayMemo = null, dayMemoAt = 0;
function zoneDay() {   // weekday + date key in the office's time zone (?day=tue previews another weekday); worked out once a second at most (it's slow on a TV)
  const now = Date.now();
  if (dayMemo && now - dayMemoAt < 1000) return dayMemo;
  dayMemoAt = now; return (dayMemo = zoneDay_());
}
const DATE_PARAM = (params.get('date') || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);   // ?date=2026-12-25 previews that date
function zoneDay_() {
  if (DATE_PARAM) {
    const y = +DATE_PARAM[1], m = +DATE_PARAM[2], d = +DATE_PARAM[3];
    return { wd: DAY_PARAM || WEEKDAYS[new Date(y, m - 1, d).getDay()], key: `${y}-${m}-${d}${DAY_PARAM ? '-' + DAY_PARAM : ''}` };
  }
  const o = {}; for (const p of dayFmt.formatToParts(new Date())) o[p.type] = p.value;
  return { wd: DAY_PARAM || o.weekday.toLowerCase().slice(0, 3), key: `${o.year}-${o.month}-${o.day}${DAY_PARAM ? '-' + DAY_PARAM : ''}` };
}

// ---------------------------------------------------------------- weather: sun | cloud | rain | snow  (cont.)
// colour helpers
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const rgb = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mixC = (a, b, t) => { const A = hex(a), B = hex(b); return rgb(A.map((v, i) => v + (B[i] - v) * Math.max(0, Math.min(1, t)))); };
const shade = (c, k) => rgb(hex(c).map(v => v * k));

// ---------------------------------------------------------------- drawing primitives
const RD = { willReadFrequently: true };   // CPU-backed 2d context for canvases we read back (GPU readback cost ~100 ms each)
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
let g = null;
// SS = supersampling: the scene canvas runs at SS x the art resolution, so moving things can sit on half pixels
// (smoother motion, smoother light) while the art itself stays the same chunky pixels.
let SS = 1, sceneCtx = null;   // sceneCtx = the supersampled scene context (other canvases stay whole-pixel)
const snap = v => g === sceneCtx || g.sceneCache ? Math.round(v * SS) / SS : Math.round(v);
function R(x, y, w, h, c) { g.fillStyle = c; g.fillRect(snap(x), snap(y), w, h); }
function P(x, y, c) { g.fillStyle = c; g.fillRect(snap(x), snap(y), 1, 1); }
function line(x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let n = 0; n < 400; n++) {
    P(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function box(x, y, w, h, c) { R(x - 1, y - 1, w + 2, h + 2, OUT); R(x, y, w, h, c); }   // filled rect with outline
// ---- sprites ---------------------------------------------------------------------------------------
// Every sprite is kept twice: .lo = the plain 1x art (navy outline), and (ART 2, the default) a 2x copy
// with Scale2x-smoothed edges plus GM-yard style rims: a half-pixel highlight on the top-left edges and a
// shadow on the bottom-right. The 2x copy is used when the scene renders at 2x (SS 2), the 1x one otherwise.
const ART = params.get('hd') === '0' ? 1 : 2;
const RIM_LIGHT = 0.30, RIM_DARK = 0.34, EDGE = 1;
const RIM_LIT = params.get('style') === 'classic' ? [255, 255, 255] : [255, 240, 210], RIM_SHADE = params.get('style') === 'classic' ? [0, 0, 0] : [58, 34, 26];   // EDGE = outline marker in packed-pixel arrays
// ?style=classic = the original look (one navy outline everywhere, no drop shadows / grain / window light)
const CLASSIC = params.get('style') === 'classic';
// Tinted outlines (32-bit style): each outline pixel is a dark version of the colour it borders, blended with
// the navy. Tinted outline pixels carry alpha 254 so later steps still know they're outline.
const isEdge_ = v => v === EDGE || v >>> 24 === 254;
function tintEdges_(px, w, h) {
  if (CLASSIC) return;
  const [nr, ng, nb] = hex(OUT);
  for (let pass = 0; pass < 2; pass++) {   // pass 2 reaches the outer pixel of a 2px outline
    const src = px.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (src[i] !== EDGE) continue;
      let v = 0;
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const n = src[yy * w + xx];
        if (n > EDGE && (pass === 0 ? n >>> 24 !== 254 : true)) { v = n; break; }
      }
      if (!v) continue;
      if (v >>> 24 === 254) { px[i] = v; continue; }
      const r = v & 255, gg = v >>> 8 & 255, b = v >>> 16 & 255;
      const o = [r * 0.42 * 0.55 + nr * 0.45, gg * 0.42 * 0.55 + ng * 0.45, b * 0.42 * 0.55 + nb * 0.45].map(Math.round);   // dark, warm version of the material
      px[i] = (254 << 24 | o[2] << 16 | o[1] << 8 | o[0]) >>> 0;
    }
  }
}
const PK_CACHE = new Map();
const pk = c => { let v = PK_CACHE.get(c); if (v === undefined) { const [r, gg, b] = hex(c); v = (255 << 24 | b << 16 | gg << 8 | r) >>> 0; PK_CACHE.set(c, v); } return v; };
function blit(c, x, y) {
  const s = c.lo && !((g === sceneCtx || g.sceneCache) && SS >= 2) ? c.lo : c, a = s.art || 1;
  g.drawImage(s, snap(x) - 1, snap(y) - 1, s.width / a, s.height / a);
}
// Half size, feet on the same spot: the 1x art drawn at 0.5, so on the 2x scene each art pixel is one crisp pixel.
// Clones (the same id opened twice) are Mini-Me sized.
function blitMini_(c, x, y) {
  const s = c.lo || c, a = s.art || 1, w = s.width / a, h = s.height / a;
  g.drawImage(s, snap(x) - 1 + w / 4, snap(y) - 1 + h / 2, w / 2, h / 2);
}
const isClone_ = uid => /c\d+$/.test(String(uid || ''));
// 2x copy of packed pixels: plain doubling (square pixel corners) by default; ?round=1 = Scale2x / EPX,
// which rounds every corner (rounded looked overdone)
const ROUND = params.get('round') === '1';
function epx2_(a, w, h) {
  const o = new Uint32Array(w * h * 4), W = w * 2;
  if (!ROUND) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = a[y * w + x], k = y * 2 * W + x * 2; o[k] = o[k + 1] = o[k + W] = o[k + W + 1] = p; }
    return o;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = a[i], A = y > 0 ? a[i - w] : p, D = y < h - 1 ? a[i + w] : p, C = x > 0 ? a[i - 1] : p, B = x < w - 1 ? a[i + 1] : p;
    const k = y * 2 * W + x * 2;
    o[k] = C === A && C !== D && A !== B ? A : p;
    o[k + 1] = A === B && A !== C && B !== D ? B : p;
    o[k + W] = D === C && D !== B && C !== A ? C : p;
    o[k + W + 1] = B === D && B !== A && D !== C ? D : p;
  }
  return o;
}
function pxCanvas_(px, w, h, art) {
  const img = new ImageData(w, h), u = new Uint32Array(img.data.buffer), out = pk(OUT);
  for (let i = 0; i < px.length; i++) u[i] = px[i] === EDGE ? out : px[i] >>> 24 === 254 ? (px[i] | 0xff000000) >>> 0 : px[i];
  if (art > 1) {   // rims, on the body only (not the outline)
    const d = img.data, body = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const v = px[y * w + x]; return v > EDGE && v >>> 24 !== 254; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!body(x, y)) continue;
      const k = (y * w + x) * 4;
      // warm light (cream highlight) and warm shade (toward brown), not white / black
      if (!body(x - 1, y - 1)) for (let c = 0; c < 3; c++) d[k + c] += (RIM_LIT[c] - d[k + c]) * RIM_LIGHT;
      else if (!body(x + 1, y + 1)) for (let c = 0; c < 3; c++) d[k + c] += (RIM_SHADE[c] - d[k + c]) * RIM_DARK;
    }
  }
  const c = canvas(w, h);
  c.getContext('2d').putImageData(img, 0, 0);
  c.art = art;
  return c;
}
// px: packed pixels (0 = empty) of w x h, with a 1px empty pad. Adds the outline and builds both sizes.
function addEdge_(px, w, h) {   // empty pixels touching a filled one (4-neighbour) become the outline
  const on = i => px[i] > EDGE;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!px[i] && ((x > 0 && on(i - 1)) || (x < w - 1 && on(i + 1)) || (y > 0 && on(i - w)) || (y < h - 1 && on(i + w)))) px[i] = EDGE;
  }
}
function spriteOf_(px, w, h) {
  addEdge_(px, w, h); tintEdges_(px, w, h);
  const lo = pxCanvas_(px, w, h, 1);
  if (ART < 2) return lo;
  const hi = pxCanvas_(epx2_(px, w, h), w * 2, h * 2, 2);
  hi.lo = lo;
  return hi;
}
// a whole layer (floor, walls, surroundings) -> its Scale2x copy, once per rebuild
function x2Layer_(c) {
  if (ART < 2) return null;
  const px = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
  const img = new ImageData(c.width * 2, c.height * 2);
  new Uint32Array(img.data.buffer).set(epx2_(px, c.width, c.height));
  const o = canvas(c.width * 2, c.height * 2);
  o.getContext('2d').putImageData(img, 0, 0);
  return o;
}
// Static furniture drawn with R/P (already outlined by hand), captured once into a sprite: the 2x copy gets
// Scale2x edges and rims like everything else. { c, x0, y0 } = the sprite and where its top-left sits.
function capture_(x0, y0, w, h, fn) {
  const c = canvas(w, h), save = g; g = c.getContext('2d', RD); g.translate(-x0, -y0); fn(); g = save;
  if (ART < 2) return { c, x0, y0 };
  const px = new Uint32Array(c.getContext('2d').getImageData(0, 0, w, h).data.buffer), out = pk(OUT);
  for (let i = 0; i < px.length; i++) px[i] = px[i] >>> 24 === 0 ? 0 : px[i] === out ? EDGE : px[i];
  tintEdges_(px, w, h);
  const hi = pxCanvas_(epx2_(px, w, h), w * 2, h * 2, 2);
  hi.lo = c;
  return { c: hi, x0, y0 };
}
// draw part (sx, sy, sw, sh in art px) of a capture, or all of it at an offset
function blitCap_(cap, sx, sy, sw, sh, dx, dy) {   // dx, dy: optional offset to draw it at
  const hi = cap.c.lo && (g === sceneCtx || g.sceneCache) && SS >= 2, c = hi ? cap.c : (cap.c.lo || cap.c), k = hi ? 2 : 1;
  g.drawImage(c, (sx - cap.x0) * k, (sy - cap.y0) * k, sw * k, sh * k, sx + (dx || 0), sy + (dy || 0), sw, sh);
}
// procedural sprite: draw with R/P inside fn
function mk(w, h, fn) {
  const c = canvas(w + 2, h + 2), save = g; g = c.getContext('2d', RD); g.translate(1, 1); fn(); g = save;
  const px = new Uint32Array(c.getContext('2d').getImageData(0, 0, w + 2, h + 2).data.buffer);
  for (let i = 0; i < px.length; i++) if (px[i] >>> 24 === 0) px[i] = 0;
  return spriteOf_(px, w + 2, h + 2);
}
// Character-map sprite, built straight into packed pixels (no canvas read-back: that cost ~55 ms per person).
function bakeRows(rows, pal, flip) {
  const h = rows.length, w = rows[0].length, W = w + 2, px = new Uint32Array(W * (h + 2));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const col = pal[rows[j][i]];
    if (col) px[(1 + j) * W + 1 + (flip ? w - 1 - i : i)] = pk(col);
  }
  return spriteOf_(px, W, h + 2);
}
// ---- HD people: the 12x16 character map is Scale2x'd AS CHARACTERS (so every pixel keeps its meaning), then
// a detail pass adds what only fits at half-pixel size: eye glints, brows, mouth, cheeks, hair strands, collar,
// belt buckle, shoe shine. Same silhouettes and outline as everyone else, twice the detail.
// Everyone gets it on the 2x scene; ?hd=0 = the plain 1x look.
const CH = c => c.charCodeAt(0);
function detailHD_(X, w, h, view) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? X[y * w + x] : 0;
  const set = (x, y, to, ...from) => { if (from.map(CH).includes(at(x, y))) X[y * w + x] = CH(to); };
  const e = CH('e'), hh = CH('h'), t = CH('t'), T = CH('T'), p = CH('p'), k = CH('k'), s = CH('s'), S = CH('S');
  // eyes: 2x2 blocks -> glint top-right, brow two rows up, mouth and cheeks below
  const eyes = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === e && at(x - 1, y) !== e && at(x, y - 1) !== e) eyes.push([x, y]);
  for (const [x, y] of eyes) {
    set(x + 1, y, 'W', 'e');
    set(x, y - 2, 'H', 's'); set(x + 1, y - 2, 'H', 's');
  }
  if (view === 'down' && eyes.length >= 2) {
    const [a, b] = eyes, my = a[1] + 3, mx = (a[0] + b[0] + 1) >> 1;
    set(mx - 1, my, 'm', 's'); set(mx, my, 'm', 's');
  } else if (view === 'right' && eyes.length) {
    const [x, y] = eyes[0];
    set(x + 1, y + 3, 'm', 's');
  }
  // hair: a shadow where it meets the face, a short sheen near the crown
  const brow = eyes.length ? eyes[0][1] : h;   // only the hairline, not beards / goatees
  for (let y = 0; y < brow; y++) for (let x = 0; x < w; x++) if (at(x, y) === hh && (at(x, y + 1) === s || at(x, y + 1) === e)) X[y * w + x] = CH('H');
  let top = -1;
  for (let y = 0; y < h && top < 0; y++) for (let x = 0; x < w; x++) if (at(x, y) === hh) { top = y; break; }
  if (top >= 0) {
    const y = top + 3;
    let x0 = -1, x1 = -1;
    for (let x = 0; x < w; x++) if (at(x, y) === hh) { if (x0 < 0) x0 = x; x1 = x; }
    if (x1 - x0 >= 8) for (let i = 3; i <= 5; i++) { set(x0 + i, y, 'L', 'h'); if (i < 5) set(x0 + i + 1, y - 1, 'L', 'h'); }
  }
  // softer folds: the shirt's lowest row sits in shade; hair gets a mid tone just above the hairline shadow
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) {
    if (at(x, y) === t && at(x, y + 1) !== t && at(x, y + 1) !== T && at(x, y + 1) !== CH('s')) X[y * w + x] = T;
    if (at(x, y) === hh && at(x, y + 1) === CH('H') && y < brow) X[y * w + x] = CH('M');
  }
  // clothes: collar under the neck, belt + buckle at the waist, shine on the shoes
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
    const v = at(x, y), up = at(x, y - 1);
    if ((v === t || v === T) && (up === s || up === S)) X[y * w + x] = CH('C');
    else if (v === p && (up === t || up === T || up === CH('C'))) X[y * w + x] = CH('B');
    else if (v === k && up === p) X[y * w + x] = CH('K');
  }
  if (view === 'down') for (let y = 0; y < h; y++) {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < w; x++) if (at(x, y) === CH('B')) { if (x0 < 0) x0 = x; x1 = x; }
    if (x1 - x0 >= 5) { const c = (x0 + x1) >> 1; set(c, y, 'G', 'B'); set(c + 1, y, 'G', 'B'); }
  }
}
function bakeHD(rows, pal, flip, view) {
  const h = rows.length, w = rows[0].length, W = w + 2, H = h + 2, c1 = new Uint32Array(W * H);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (pal[rows[j][i]]) c1[(1 + j) * W + 1 + i] = CH(rows[j][i]);
  addEdge_(c1, W, H);
  const W2 = W * 2, H2 = H * 2, X = epx2_(c1, W, H);
  detailHD_(X, W2, H2, view);
  const px = new Uint32Array(X.length);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const v = X[y * W2 + (flip ? W2 - 1 - x : x)];
    px[y * W2 + x] = v === EDGE ? EDGE : v ? pk(pal[String.fromCharCode(v)]) : 0;
  }
  tintEdges_(px, W2, H2);
  const hi = pxCanvas_(px, W2, H2, 2);
  hi.lo = bakeRows(rows, pal, flip).lo || null;
  return hi;
}

const FONT = { W: [5, 5, 7, 7, 5], C: [3, 4, 4, 4, 3] };
function glyphs(s, x, y, c) {
  g.fillStyle = c;
  for (let k = 0; k < s.length; k++) { const gl = FONT[s[k]]; if (!gl) continue; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (gl[j] & (4 >> i)) g.fillRect(x + k * 4 + i, y + j, 1, 1); }
}

// 5x5 speech-bubble icons (bit 16 = left column)
const ICONS = {
  dots: { r: [0, 0, 21, 0, 0], c: OUT },
  excl: { r: [4, 4, 4, 0, 4], c: '#d9453b' },
  question: { r: [14, 17, 6, 0, 4], c: '#3b6fd6' },
  dollar: { r: [15, 20, 14, 5, 30], c: '#22b573' },
  check: { r: [1, 2, 20, 8, 0], c: '#22b573' },
  heart: { r: [10, 31, 31, 14, 4], c: '#e8506a' },
  note: { r: [6, 5, 4, 12, 12], c: '#8b5cf6' },
  smile: { r: [10, 10, 0, 17, 14], c: '#ec8f2b' },
  chart: { r: [1, 3, 7, 15, 31], c: '#22b573' },
  cup: { r: [10, 0, 30, 29, 28], c: '#8a5530' },
  bulb: { r: [14, 17, 17, 14, 4], c: '#e8a020' },
  food: { r: [0, 14, 31, 31, 14], c: '#e8a020' },
  zzz: { r: [30, 2, 4, 8, 30], c: '#5b6a95' },
};
const CALL_ICONS = [['dots', 6], ['dollar', 2], ['check', 2], ['question', 2], ['excl', 1], ['smile', 2], ['chart', 1]];
const CHAT_ICONS = [['dots', 3], ['smile', 3], ['question', 1], ['excl', 1], ['heart', 1], ['note', 1]];
const MEET_ICONS = [['chart', 3], ['bulb', 2], ['dots', 3], ['check', 2], ['question', 1]];

// ---------------------------------------------------------------- characters (12 wide; random looks, no names)
// h hair, s skin, S skin shade, e eye, t shirt, T shirt shade, p pants, k shoes
const DOWN = [
  '............', '...hhhhhh...', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhsshhsshh.', '.hssssssssh.', '.hsessssesh.', '..ssssssss..',
  '...ssSSss...', '..ttttTttt..', '.tttttttttt.', '.sttTttTtts.', '.s.tttttt.s.', '...pppppp...', '...pp..pp...', '...pp..pp...', '...kk..kk...',
];
const UP = [
  '............', '...hhhhhh...', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhhh.', '.hhhhhhhhhh.', '.hhhhhhhhhh.', '..hhhhhhhh..',
  '...ssssss...', '..tttttttt..', '.tttttttttt.', '.sttttttTts.', '.s.tttttt.s.', '...pppppp...', '...pp..pp...', '...pp..pp...', '...kk..kk...',
];
const RIGHT = [
  '............', '...hhhhhh...', '..hhhhhhhh..', '..hhhhhhhhh.', '..hhhhhhsss.', '..hhhhhsssss', '..hhhhsssse.', '...hhssssss.',
  '....ssSss...', '...tttttt...', '...tttttt...', '...ttstTt...', '...ttsTTt...', '...pppppp...', '....pppp....', '....pppp....', '....kkkkk...',
];
const SIDE_SIT_A = [
  '............', '...hhhhhh...', '..hhhhhhhh..', '..hhhhhhhhh.', '..hhhhhhsss.', '..hhhhhsssss', '..hhhhsssse.', '...hhssssss.',
  '....ssSss...', '...tttttt...', '...ttttttss.', '...ttttTt...', '...pppppppp.', '...pppppppp.', '.........pp.', '.........kkk',
];
const SIDE_SIT_B = SIDE_SIT_A.map((r, j) => j === 10 ? '...tttttts..' : j === 11 ? '...ttttTtss.' : r);
const LEGS_A = ['...pppppp...', '...pp..pp...', '...kk..pp...', '.......kk...'];
const LEGS_B = ['...pppppp...', '...pp..pp...', '...pp..kk...', '...kk.......'];
const LEGS_SIDE = ['...pppppp...', '...pp..pp...', '..pp....pp..', '..kk....kkk.'];
const SIT_UP_A = [
  '............', '...hhhhhh...', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhhh.', 'shhhhhhhhhh.', 'shhhhhhhhhhs',
  't.hhhhhhhh.t', 'tt.ssssss.tt', 'tttttttttttt', '.tttttttttt.', '.tttttttttt.', '..tttttttt..',
];
const SIT_UP_B = SIT_UP_A.map((r, j) => j === 5 ? '.hhhhhhhhhhs' : r);

function hairMods(r, view, m) {
  const s = (j, i, c) => { if (r[j] && i >= 0 && i < r[j].length) r[j][i] = c; };
  if (m.style === 'bun') { if (view === 'right') { s(0, 3, 'h'); s(0, 4, 'h'); } else { s(0, 5, 'h'); s(0, 6, 'h'); } }
  if (m.style === 'spiky') { s(0, 3, 'h'); s(0, 6, 'h'); s(0, 8, 'h'); }
  if (m.hat && m.santa) { /* Santa hat: drawn last, see below */ }
  else if (m.hat && m.beanie) {   // knit beanie ('c' = its colour): pulled down to the brows and over the ears, a little peak on top, no bill
    const cap = j => { if (r[j]) for (let i = 0; i < r[j].length; i++) if (r[j][i] === 'h') r[j][i] = 'c'; };
    [0, 1, 2, 3, 4].forEach(cap); s(0, 5, 'c'); s(0, 6, 'c');
    if (view === 'up') cap(5);
  } else if (m.hat) {   // baseball cap: crown over the hair, bill out front ('c' = cap colour)
    const cap = j => { if (r[j]) for (let i = 0; i < r[j].length; i++) if (r[j][i] === 'h') r[j][i] = 'c'; };
    if (view === 'down') { [0, 1, 2, 3].forEach(cap); for (let i = 2; i <= 9; i++) s(4, i, 'c'); }
    else if (view === 'up') [0, 1, 2, 3, 4].forEach(cap);
    else { [0, 1, 2, 3].forEach(cap); for (let i = 8; i <= 11; i++) s(4, i, 'c'); }
  }
  if (m.style === 'dreads') {   // locs: lighter strands through the hair ('d'), knobs on top, locks down to the shoulders
    const lock = (j, i) => { if (r[j] && r[j][i] === 'h') r[j][i] = 'd'; };
    if (view === 'down') {
      s(0, 4, 'h'); s(0, 7, 'h');
      for (const j of [1, 2, 3]) for (const i of [3, 5, 7, 9]) lock(j, i);
      for (const j of [7, 8, 9, 10]) { s(j, 1, 'h'); s(j, 10, 'h'); } s(8, 2, 'h'); s(8, 9, 'h'); s(9, 1, 'd'); s(9, 10, 'd');
    } else if (view === 'up') {
      s(0, 4, 'h'); s(0, 7, 'h');
      for (const j of [8, 9]) for (const i of [2, 3, 5, 6, 8, 9]) s(j, i, 'h');
      for (const i of [3, 5, 8]) s(10, i, 'h');
      for (let j = 1; j <= 9; j++) for (const i of [3, 6, 9]) lock(j, i);
    } else {
      s(0, 4, 'h'); s(0, 7, 'h');
      for (const j of [7, 8, 9, 10]) for (let i = 2; i <= 4; i++) s(j, i, 'h');
      for (let j = 1; j <= 10; j++) lock(j, 3);
    }
  }
  if (m.style === 'long') {
    if (view === 'down') { for (const j of [7, 8, 9]) { s(j, 1, 'h'); s(j, 10, 'h'); } s(8, 2, 'h'); s(8, 9, 'h'); }
    else if (view === 'up') { for (const j of [7, 8]) for (let i = 2; i <= 9; i++) s(j, i, 'h'); for (let i = 3; i <= 8; i++) s(9, i, 'h'); }
    else for (const j of [7, 8, 9]) for (let i = 2; i <= 4; i++) s(j, i, 'h');
  }
  if (m.goatee) {   // thin goatee: a line round the mouth and a little chin tuft
    if (view === 'down') { for (let i = 4; i <= 7; i++) s(7, i, 'h'); s(8, 5, 'h'); s(8, 6, 'h'); }
    else if (view === 'right') { s(7, 8, 'h'); s(7, 9, 'h'); s(8, 7, 'h'); }
  }
  if (m.moustache) {   // a moustache over the mouth, in the hair colour
    if (view === 'down') for (let i = 4; i <= 7; i++) s(7, i, 'h');
    else if (view === 'right') { s(7, 9, 'h'); s(7, 10, 'h'); }
  }
  if (m.glasses) {   // steel wire frames ('g'): a rim over each eye and the sides of the lenses; side view adds the arm to the ear
    if (view === 'down') { for (const i of [2, 3, 4, 7, 8, 9]) s(5, i, 'g'); for (const i of [2, 4, 7, 9]) s(6, i, 'g'); }
    else if (view === 'right') { for (const i of [9, 10, 11]) s(5, i, 'g'); for (const i of [7, 8, 9, 11]) s(6, i, 'g'); }
  }
  if (m.beard) {
    if (view === 'down') { for (let i = 2; i <= 9; i++) s(7, i, 'h'); for (let i = 4; i <= 7; i++) s(8, i, 'h'); }
    else if (view === 'right') { for (let i = 6; i <= 10; i++) s(7, i, 'h'); s(8, 6, 'h'); s(8, 7, 'h'); }
  }
  if (m.hat && m.santa) SANTA_HAT[view].forEach((row, j) => { for (let i = 0; i < 12; i++) if (row[i] !== '.') s(j, i, row[i]); });
}
// Santa hat, over the hair ('c' = its colour, 'n' its shade, 'f' white fur): a fur brim, the tip flopped over to one
// side (to the back in profile) with a pompom on the end (2026-12-15)
const SANTA_HAT = {
  down: ['...ccccc....', '..ccccccccn.', '.cccccccccnn', '.fffffffffnn', '..........ff', '..........ff'],
  up: ['....ccccc...', '.ncccccccc..', 'nnccccccccc.', 'nnfffffffff.', 'ff..........', 'ff..........'],
  right: ['...ccccc....', '.ncccccccc..', 'nncccccccccc', 'nnffffffffff', 'ff..........', 'ff..........'],
};
const HAIRS = ['#1a1a24', '#2a1a14', '#3a2a20', '#4a3020', '#6b3a22', '#8a5a32', '#c8742a', '#e3c26a', '#9aa4b0', '#1a1a24', '#2a1a14'];
const SKINS = [['#f6d0a8', '#e0b088'], ['#e8b48a', '#cf9668'], ['#c68a5e', '#a87048'], ['#8d5a3b', '#74472c'], ['#5e3b26', '#4a2d1c']];
const SHIRTS = ['#22b573', '#3b6fd6', '#ec8f2b', '#d9453b', '#8b5cf6', '#f1e9d6', '#2f9a8a', '#f472b6', '#e9c46a', '#5b6a95', '#f3ecdf', '#3a3f55', '#b85c38', '#6aa0c8'];
const PANTS = ['#2f3a5c', '#3a3f55', '#5a4a3a', '#3b5a96', '#2a2238', '#6b6f7a', '#8a7a5a'];
function randomLook() {
  const style = pick(['short', 'short', 'long', 'long', 'bun', 'spiky']);
  return { hair: pick(HAIRS), skin: irnd(0, 4), shirt: pick(SHIRTS), pants: pick(PANTS), style, beard: (style === 'short' || style === 'spiky') && chance(0.25) };
}
// build: 'tall' adds a row of height (head 1px higher), 'small' is a row shorter and a bit narrower, 'big' is tall and
// broader: the torso and hips a pixel wider each side (front / back), a pixel of belly in profile (2026-12-10)
function buildMod(rows, m, row, front) {
  if (m.build === 'big') {
    rows = rows.map((r, j) => {
      if (j < 9 || j > 13) return r;
      if (front) return r[0] === '.' && r[11] === '.' ? r.slice(1, 6) + r[5] + r[6] + r.slice(6, 11) : r;
      const R = Math.max(r.lastIndexOf('t'), r.lastIndexOf('T'), j === 13 ? r.lastIndexOf('p') : -1);
      return R > 0 && R < r.length - 1 && r[R + 1] === '.' ? r.slice(0, R + 1) + r[R] + r.slice(R + 2) : r;
    });
    return buildMod(rows, Object.assign({}, m, { build: 'tall' }), row, front);
  }
  if (m.build === 'small' && front) rows = rows.map((r, j) => {   // narrower torso / arms in front and back views
    if (j < 9 || j > 12) return r;
    const a = r.split('');
    if (a[1] === 's') a[2] = 's'; if (a[10] === 's') a[9] = 's';
    a[1] = a[1] === 'h' ? 'h' : '.'; a[10] = a[10] === 'h' ? 'h' : '.';
    return a.join('');
  });
  if (m.build === 'tall') { const r = rows.slice(1); r.splice(row - 1, 0, r[row - 1]); return r; }
  if (m.build === 'small') { const r = rows.slice(); r.splice(row, 1); r.unshift('.'.repeat(r[0].length)); return r; }
  return rows;
}
function buildFrames(m) {
  const sk = SKINS[m.skin];
  const pal = { h: m.hair, d: mixC(m.hair, '#ffffff', 0.22), s: sk[0], S: sk[1], e: '#1f1820', t: m.shirt, T: shade(m.shirt, 0.78), p: m.pants, k: m.shoes || '#2a2238', c: m.hat || m.hair, n: shade(m.hat || m.hair, 0.78), f: '#f7f2e8', g: '#8a91a3' };
  const mod = (base, view) => { const r = base.map(s => s.split('')); hairMods(r, view, m); return r.map(a => a.join('')); };
  const legs = (rows, l) => rows.slice(0, 13).concat(l);
  const down = mod(DOWN, 'down'), up = mod(UP, 'up'), right = mod(RIGHT, 'right');
  const F = {}, hd = ART >= 2;
  if (hd) Object.assign(pal, { W: '#fdfcf6', H: shade(m.hair, 0.7), L: mixC(m.hair, '#ffffff', 0.28), C: mixC(m.shirt, '#ffffff', 0.4),
    m: mixC(sk[1], '#a8505a', 0.35), M: shade(m.hair, 0.85), B: shade(m.pants, 0.6), G: '#d8b24a', K: '#5a5470' });
  // stand/walk frames stretch at the hips (row 13), seated frames at the chest (row 9)
  const b = (k, rows, flip, row = 13, front = true) => {
    const r = buildMod(rows, m, row, front);
    F[k] = hd ? bakeHD(r, pal, flip, k.startsWith('up') || k.startsWith('sitUp') ? 'up' : k.startsWith('down') || k === 'sitDown' ? 'down' : 'right') : bakeRows(r, pal, flip);
  };
  b('down', down); b('downA', legs(down, LEGS_A)); b('downB', legs(down, LEGS_B));
  b('up', up); b('upA', legs(up, LEGS_A)); b('upB', legs(up, LEGS_B));
  b('right', right, false, 13, false); b('rightA', legs(right, LEGS_SIDE), false, 13, false); b('left', right, true, 13, false); b('leftA', legs(right, LEGS_SIDE), true, 13, false);
  const sa = mod(SIDE_SIT_A, 'right'), sb = mod(SIDE_SIT_B, 'right');
  b('sitRightA', sa, false, 9, false); b('sitRightB', sb, false, 9, false); b('sitLeftA', sa, true, 9, false); b('sitLeftB', sb, true, 9, false);
  b('sitDown', down.slice(0, 14), false, 9); b('sitUpA', mod(SIT_UP_A, 'up'), false, 9); b('sitUpB', mod(SIT_UP_B, 'up'), false, 9);
  F.skin = sk[0];
  return F;
}

// ---------------------------------------------------------------- layout (grid cells; x 6-47 = office, 0-5 = corridor)
// 42 cells wide: 3 small offices of 8 cells + the conference room (15) along the windows
const blocked = new Uint8Array(GX * GY), isSeat = new Uint8Array(GX * GY);
const idx = (x, y) => y * GX + x;
const block = (x, y) => { if (x >= 0 && y >= 0 && x < GX && y < GY) blocked[idx(x, y)] = 1; };
const blockRect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) block(x, y); };
const OFFICES = [{ x0: 6, x1: 13 }, { x0: 15, x1: 22 }, { x0: 24, x1: 31 }, { x0: 33, x1: 47 }];
const DIVIDERS = [14, 23, 32];
const GLASS_DOORS = [[8, 11], [17, 20], [26, 29], [43, 46]];      // wide sliding patio doors: centred on the small offices, conference one on its right side
// only the half that slides open is walkable (the right panel is fixed glass)
const DOOR_CELLS = GLASS_DOORS.flatMap(([a, b]) => Array.from({ length: (b - a + 1) / 2 }, (_, i) => a + i));
const BLOCK = { x0: 16, x1: 26, y0: 21, y1: 27, wall: 20 };        // closet (17-19) | washroom (21-25)
const ROOM_DOORS = [{ x: 21, kind: 'wc' }];   // the closet has no door: nobody goes in
const LUNCH_RUG = { x0: 36, y0: 19, x1: 43, y1: 26 };
blockRect(0, 0, 5, 23);                                            // neighbours, above the corridor
for (let x = 6; x < GX; x++) if (!DOOR_CELLS.includes(x)) block(x, 8);   // office wall with the glass doors
for (const x of DIVIDERS) blockRect(x, 0, x, 7);
blockRect(BLOCK.x0, BLOCK.y0, BLOCK.x1, BLOCK.y1);

// tables: desk banks, office desks, conference, lunch and bar tables (drawn row by row so people sort around them)
const WHITE_DESK = { top: '#f2e9d8', frame: '#c08850', front: '#b97a45', legs: '#8a5a30' };
const WHITE_TABLE = { top: '#f3ecde', frame: '#dacfbd', front: '#e6dccb', legs: '#3e3833' };
const BAR_TABLE = { top: '#c8905a', frame: '#a86b3a', front: '#8a5a30', legs: '#3e3833' };
const TABLES = [
  { x0: 6, x1: 7, y0: 10, y1: 19, s: WHITE_DESK, mid: false, grow: [0, 4], tinsel: 52 },   // bank 1 (along the left wall, runs a bit long at the bottom)
  { x0: 15, x1: 17, y0: 10, y1: 16, s: WHITE_DESK, mid: true, grow: [3, 3], tinsel: 132 },   // bank 2
  { x0: 25, x1: 27, y0: 10, y1: 16, s: WHITE_DESK, mid: true, grow: [3, 3], tinsel: 212 },   // bank 3
  { x0: 35, x1: 37, y0: 10, y1: 16, s: WHITE_DESK, mid: true, grow: [3, 3], tinsel: 292 },   // bank 4
  { x0: 46, x1: 47, y0: 10, y1: 14, s: WHITE_DESK, mid: false, grow: [4, 0], tinsel: 380 },   // bank 5 (right wall)
  // small offices: an L-desk (two desks) against the right wall: one runs down the wall, the other comes off its bottom end
  ...OFFICES.slice(0, 3).flatMap(o => [{ x0: o.x1, x1: o.x1, y0: 0, y1: 3, s: WHITE_DESK }, { x0: o.x1 - 3, x1: o.x1 - 1, y0: 3, y1: 3, s: WHITE_DESK, clutter: true }]),
  { x0: 6, x1: 6, y0: 4, y1: 6, s: WHITE_DESK },                     // office 1: second desk on the left wall
  { x0: 22, x1: 22, y0: 5, y1: 6, s: WHITE_DESK },                   // office 2: second desk on the right wall
  { x0: 31, x1: 31, y0: 5, y1: 6, s: WHITE_DESK },                   // office 3: second desk on the right wall
  { x0: 33, x1: 41, y0: 3, y1: 5, s: WHITE_TABLE, laptop: 1 },       // conference table, against the left wall (3 rows tall): with its laptop, a point-and-pick marker (AIM_MARKS[1])
  { x0: 38, x1: 41, y0: 20, y1: 25, s: WHITE_TABLE, inlay: 3 },      // lunch table: 4 cells wide, for its inlay (a point-and-pick marker, AIM_MARKS[3])
  { x0: 47, x1: 47, y0: 19, y1: 22, s: BAR_TABLE, tinsel: 380 },                  // bar table on the right wall (work station)
];
for (const t of TABLES) blockRect(t.x0, t.y0, t.x1, t.y1);
// the Christmas tree's spot: right of the office TV, tucked against the washroom's right wall at the top of the kitchen,
// above the (shortened) counter (2026-12-08; was the bottom-right corner under the bar table). Only blocked while it's
// up: the kitchen is still reached past the island (x 30) and round its right side.
// The 2026 holidays (2026-12-19). Eastern dates 'y-m-d', compared as numbers (keys aren't zero-padded: 2027-1-3).
//   quiet:     few people in (2-4, the product seat empty) and elves working at the empty island desks
//   deskElves: the days elves work at the desks (the quiet days, and Dec 22, the product seat's last day, on the live headcount)
//   miceFrom:  the mice come out (and stay all Christmas Day): [day, Eastern hour]
//   closed:    the office is closed: nobody in, the live headcount is ignored, no night janitor
//   potluck:   the kitchen table is full of food (the team's menu), people pop over for some (Dec 22, 11-5)
//   cleanup:   Santa and his elves clean up, 8-6 every day, the decorations coming down bit by bit (gone by Jan 3)
// The tree and the reindeer stay up through the closure; Jan 4 is back to normal.
const HOLS = { quiet: ['2026-12-21', '2026-12-23', '2026-12-24'], deskElves: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'],
  miceFrom: ['2026-12-24', 17], miceDay: '2026-12-25', closed: ['2026-12-25', '2027-1-3'], cleanup: ['2026-12-26', '2027-1-3'], noJanitor: ['2026-12-24', '2027-1-3'],
  potluck: ['2026-12-22', 11, 17] };   // the team potluck: food all over the kitchen table, [day, from, to (Eastern hours)]
const dn_ = key => { const [y, m, d] = key.split('-').map(Number); return (y * 12 + m) * 31 + d; };
const onDay_ = (key, list) => list.some(d => dn_(d) === dn_(key));
const inRange_ = (key, r) => dn_(key) >= dn_(r[0]) && dn_(key) <= dn_(r[1]);
const xmasSeason_ = key => key.split('-')[1] === '12' || inRange_(key, HOLS.closed);   // December, and the closure into January
const XMAS_UP = params.has('xmas') ? params.get('xmas') !== '0' : xmasSeason_(zoneDay_().key);
const TREE_CORNER = { x0: 27, x1: 28, y0: 20, y1: 21 };
if (XMAS_UP) {
  blockRect(TREE_CORNER.x0, TREE_CORNER.y0, TREE_CORNER.x1, TREE_CORNER.y1);
  block(26, 20); blockRect(29, 20, 29, 22); blockRect(27, 22, 28, 22);   // and the floor round it, where the presents pile up
}

const CHAIR_COLS = ['#bab3a8', '#bab3a8', '#d6a24a', '#c9c1b4'];   // warm grey and mustard (office photos)
const SEATS = [];
function addSeat(x, y, face, kind, extra) {
  const chair = kind === 'desk' ? pick(CHAIR_COLS) : kind === 'meet' ? '#332d2a' : '#efe7d8';   // conference chairs are black
  const s = Object.assign({ x, y, face, kind, chair, occ: null, owner: null, lines: [0, 0, 0, 0, 0, 0, 0].map(() => irnd(0, 4)) }, extra || {});
  isSeat[idx(x, y)] = 1; SEATS.push(s); return s;
}
// desk seats; side seats face the bank (monitor in the next cell), 'down' seats sit behind an office desk
// role decides who sits there and how they behave (see ROLES); code matches the Seats tab in the GM Office Activity sheet
const deskSeats = ['cfo', 'coo', 'ceo'].map((role, i) => addSeat(OFFICES[i].x1 - 1, 2, 'right', 'desk', { role, code: role }));   // corner of each L-desk, facing the computer on the wall-side desk
deskSeats.push(addSeat(7, 5, 'left', 'desk', { role: 'cfoteam', code: 'cfo-team' }));   // CFO's office second desk: someone from his team (user 1642)
addSeat(21, 6, 'right', 'desk');   // COO's office second desk: nobody sits there
const CEO_SIDE_DESK = addSeat(30, 6, 'right', 'desk');                // CEO office's second desk: the HR visitor sometimes sits here
[11, 13, 15, 17].forEach((y, i) => deskSeats.push(addSeat(8, y, 'left', 'desk', { role: 'am', code: 'am-' + (i + 1) })));   // left wall: account managers
const islandCount = { 'co-op': 0, intern: 0, buyer: 0 };
// islands: left one co-ops (left side) and interns (right side), both the quiet intern role; then plant buyers
for (const [l, r, role, preL, preR] of [[14, 18, 'intern', 'co-op', 'intern'], [24, 28, 'buyer', 'buyer', 'buyer'], [34, 38, 'buyer', 'buyer', 'buyer']])
  for (const y of [10, 12, 14]) {   // every island has a 4th row, added below
    const pt = l === 34 && y === 14;   // right-most island, bottom-left seat (row 16): product + tech, with an extra monitor
    deskSeats.push(addSeat(l, pt ? 16 : y, 'right', 'desk', pt ? { role: 'product', code: 'product-1', extraMon: true } : { role, code: preL + '-' + (++islandCount[preL]) }));
    deskSeats.push(addSeat(r, y, 'left', 'desk', { role, code: preR + '-' + (++islandCount[preR]) }));
  }
// right wall desk: three buyers squeezed in, three monitors (top 2342, middle 2155, bottom 2210)
[[10, 'buyer-14'], [12, 'buyer-12'], [14, 'buyer-13']].forEach(([y, code]) => deskSeats.push(addSeat(45, y, 'right', 'desk', { role: 'buyer', code })));
// bar table: 2 stools, each with a monitor; the top one is a real work station, the second sits unused
deskSeats.push(addSeat(46, 20, 'right', 'desk', { chair: '#3e3833', stool: true, role: 'buyer', code: 'bar-1' }));   // bar work station: a buyer (nobody regular since 2679 moved to buyer-7)
addSeat(46, 22, 'right', 'desk', { chair: '#3e3833', stool: true });
// Every island has 4 seats on each side (the left one since early Dec 2026, the others since 2026-12-15): rows 10, 12,
// 14, 16, the 4th ones added last so the earlier seats keep their character ids (80000NN = deskSeats index). Four rows
// fit an island's 7 by drawing them 14 px apart instead of 16 (dy: drawn this many px lower than the seat's cell; the
// chairs nearly touch).
deskSeats.push(addSeat(14, 16, 'right', 'desk', { role: 'intern', code: 'co-op-' + (++islandCount['co-op']) }));
deskSeats.push(addSeat(18, 16, 'left', 'desk', { role: 'intern', code: 'intern-' + (++islandCount.intern) }));
[[24, 16, 'right', 'buyer-15'], [28, 16, 'left', 'buyer-16'], [34, 14, 'right', 'buyer-17'], [38, 16, 'left', 'buyer-18']]
  .forEach(([x, y, face, code]) => deskSeats.push(addSeat(x, y, face, 'desk', { role: 'buyer', code })));
for (const s of SEATS) if (s.kind === 'desk' && [14, 18, 24, 28, 34, 38].includes(s.x) && s.y >= 10 && s.y <= 16) s.dy = { 10: 5, 12: 3, 14: 1, 16: -1 }[s.y];
// Side seats at a widened work island sit back from it: the desk's extra width on that side + 2 px
for (const s of SEATS) {
  if (s.kind !== 'desk' || (s.face !== 'right' && s.face !== 'left')) continue;
  const mx = s.x + (s.face === 'right' ? 1 : -1);
  const t = TABLES.find(t => t.grow && mx >= t.x0 && mx <= t.x1 && s.y >= t.y0 && s.y <= t.y1);
  if (t) s.back = (t.grow[s.face === 'right' ? 0 : 1] + 2) * (s.face === 'right' ? -1 : 1);
}
// conference room: 3 chairs along the top, 3 along the bottom, 2 on the right end (the table is 3 rows tall)
const MEET_SEATS = [
  addSeat(42, 3, 'left', 'meet'), addSeat(37, 2, 'down', 'meet'), addSeat(37, 6, 'up', 'meet'), addSeat(42, 5, 'left', 'meet'),
  addSeat(34, 2, 'down', 'meet'), addSeat(34, 6, 'up', 'meet'), addSeat(40, 2, 'down', 'meet'), addSeat(40, 6, 'up', 'meet'),
];
const LUNCH_SEATS = [
  addSeat(37, 21, 'right', 'lunch'), addSeat(42, 21, 'left', 'lunch'), addSeat(37, 23, 'right', 'lunch'), addSeat(42, 23, 'left', 'lunch'),
  addSeat(37, 25, 'right', 'lunch'), addSeat(42, 25, 'left', 'lunch'), addSeat(39, 19, 'down', 'lunch'), addSeat(40, 26, 'up', 'lunch'),
];

// props: [kind, x, y, w, h] in cells. Pillars 1-2 and 2-3 are joined by thin shelf racks (people can't pass there)
const PROPS = [
  ['storage', 6, 0, 1, 2],                                           // office 1: black storage unit, top-left corner against the left wall, doors facing right
  ['silver', 45, 15, 3, 3],                                          // the secret QR art (was a silver storage unit) below the right-wall desks: see drawSecretArt_
  ['bookcase', 34, 27, 14, 1],                                       // white bookcases / cabinet storage along the bottom wall, fridge to right wall
  ['post', 11, 18, 1, 1], ['post', 21, 18, 1, 1], ['post', 31, 18, 1, 1], ['post', 41, 18, 1, 1],
  ['rack', 12, 18, 9, 1], ['rack', 22, 18, 9, 1],
  ['counterV', 27, 23, 1, 5], ['coffee', 29, 27, 2, 1], ['cooler', 31, 27, 1, 1], ['fridge', 32, 26, 2, 2], ['island', 31, 21, 2, 4],
];
for (const [, x, y, w, h] of PROPS) blockRect(x, y, x + w - 1, y + h - 1);
blockRect(12, 17, 30, 17);   // the shelf racks sit right against islands 1-2: no walking between them
// Desks drawn wider than their cells (grow: the work islands and the wall banks): standing in the free cells along
// those sides put people half inside the desk edge (2026-11-27), so they aren't floor. The chairs along there are
// still reached from the aisle. And the QR art is drawn a little wider than its cells: nobody stands against its left side.
for (const t of TABLES) if (t.grow) for (const [side, x] of [[0, t.x0 - 1], [1, t.x1 + 1]]) if (t.grow[side] > 0) for (let y = t.y0; y <= t.y1; y++) if (!isSeat[idx(x, y)]) block(x, y);
blockRect(44, 15, 44, 17);

// spots people walk to; face = which way they look once there
const SPOTS = {
  coffee: { dur: [4, 7], icon: 'cup', spots: [{ x: 29, y: 26, face: 'down' }, { x: 30, y: 26, face: 'down' }] },
  water: { dur: [3, 5], spots: [{ x: 31, y: 26, face: 'down' }] },
  fridge: { dur: [3, 5], spots: [{ x: 32, y: 25, face: 'down' }] },
  micro: { dur: [5, 8], spots: [{ x: 28, y: 23, face: 'left' }] },
  sink: { dur: [4, 6], spots: [{ x: 28, y: 24, face: 'left' }, { x: 28, y: 25, face: 'left' }] },
  wc: { dur: [25, 50], hide: true, spots: [{ x: 21, y: 20, face: 'down', door: 21 }] },
  island: { dur: [15, 30], icon: 'cup', spots: [{ x: 30, y: 22, face: 'right' }, { x: 33, y: 22, face: 'left' }] },
};
const ACTS = [['type', 44], ['call', 22], ['walkcall', 4], ['chat', 5], ['meeting', 2], ['coffee', 6], ['water', 3], ['fridge', 2], ['sink', 2], ['wc', 3], ['island', 3]];
const spotUser = (k, i) => SPOTS[k].spots[i] && SPOTS[k].spots[i].using;

const FLOOR = [], AISLE = [];
for (let y = 0; y < GY; y++) for (let x = 6; x < GX; x++) if (!blocked[idx(x, y)] && !isSeat[idx(x, y)]) { FLOOR.push([x, y]); if (y >= 9 && y <= 20) AISLE.push([x, y]); }

// ---------------------------------------------------------------- pathfinding (4-way BFS)
function bfs(sx, sy, tx, ty, avoid) {   // avoid: optional Set of cell indexes to route around (people in the way)
  if (sx === tx && sy === ty) return [];
  if (sx < 0 || sy < 0 || sx >= GX || sy >= GY) return null;
  const start = idx(sx, sy), goal = idx(tx, ty), prev = new Int16Array(GX * GY).fill(-1), q = [start];
  prev[start] = start;
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi];
    if (c === goal) break;
    const cx = c % GX, cy = (c / GX) | 0;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= GX || ny >= GY) continue;
      const n = idx(nx, ny);
      if (prev[n] !== -1 || ((blocked[n] || isSeat[n] || (avoid && avoid.has(n))) && n !== goal)) continue;
      prev[n] = c; q.push(n);
    }
  }
  if (prev[goal] === -1) return null;
  const path = [];
  for (let c = goal; c !== start; c = prev[c]) path.push([c % GX, (c / GX) | 0]);
  return path.reverse();
}


// ---------------------------------------------------------------- the team  (cont.)
// personalities. acts = activity weights, talk = how likely they are to say a one-liner (0 = never),
// fixed = in every weekday regardless of the day's headcount
const DESKBOUND = [['type', 64], ['call', 24], ['meeting', 1], ['coffee', 3], ['water', 2], ['wc', 2]];   // rarely leaves the desk
const ROLES = {
  cfo: { acts: DESKBOUND, talk: 0.5, fixed: true, in: [7.2, 7.4], out: [18.3, 18.6], lunch: 'desk',
    look: { hair: '#6b4a2a', skin: 0, shirt: '#3b5a96', pants: '#2a2238', style: 'short', beard: true } },
  coo: { acts: DESKBOUND, talk: 0.5, fixed: true, in: [7.9, 8.3], out: [17.0, 17.5], lunch: 'desk',
    look: { hair: '#1a1a24', skin: 2, shirt: '#e8506a', pants: '#2f3a5c', style: 'long', build: 'small' } },
  ceo: { acts: DESKBOUND, talk: 0.5, fixed: true, in: [7.9, 8.4], out: [17.0, 17.6], lunch: 'desk',
    look: { hair: '#8a5a32', skin: 0, shirt: '#f3ecdf', pants: '#3a3f55', style: 'short', build: 'tall' } },
  buyer: { talk: 3, acts: [['type', 26], ['call', 32], ['walkcall', 8], ['chat', 10], ['island', 5], ['coffee', 6], ['water', 3], ['fridge', 2], ['sink', 1], ['wc', 3], ['meeting', 1]] },
  am: { talk: 1.5, acts: ACTS },
  intern: { talk: 0, acts: [['type', 72], ['coffee', 6], ['water', 4], ['wc', 3], ['fridge', 2], ['sink', 2]] },
  staff: { talk: 1, acts: ACTS },
  // product + tech (2372): grey dress shirt, dark pants, black hair, glasses. Walks the floor a lot to see how people
  // work: 'prowl' stops behind someone at their desk and stares at their screen (eyes pop, see drawStare_)
  product: { talk: 1, fixed: true, days: ['tue', 'thu'], acts: [...ACTS, ['prowl', 40]], look: { hair: '#1a1a24', skin: 1, shirt: '#8d9099', pants: '#2a2a33', style: 'short', glasses: true } },
  // CFO's team member at the second desk in the CFO's office: no user id; all he ever says is his one line
  // townhall overflow (more people than desks): 'guest' works from a spare seat (lunch table, bar stools,
  // conference room) and eats there; 'standee' found no seat and hangs around the entrance
  guest: { talk: 1, acts: ACTS.filter(a => a[0] !== 'meeting'), lunch: 'desk' },
  standee: { talk: 1, lines: ['Where do I sit?'], acts: [['loiter', 70], ['coffee', 8], ['water', 8], ['wc', 4]], lunch: 'desk' },
  cfoteam: { talk: 0, acts: [['type', 62], ['call', 18], ['coffee', 6], ['water', 4], ['wc', 3], ['fridge', 2]],
    look: { hair: '#1a1a24', skin: 2, shirt: '#5b6a95', pants: '#2a2238', style: 'short' } },
  // floater: no desk of her own. Each day she takes the desk of someone who isn't in, and now and then (or when
  // that desk's owner turns up) she gets up and moves to another free one
  floater: { talk: 1, lines: ['I need to find another seat'], acts: [...ACTS, ['reseat', 4]] },
  // HR: visits some days, sits at the CEO office's second desk or the dining table's bottom-middle seat, never talks
  hr: { talk: 0, acts: [['type', 80], ['coffee', 5], ['water', 4], ['wc', 3]], in: [9.0, 9.6], out: [15.4, 16.4], lunch: 'desk',
    look: { hair: '#2a1a14', skin: 2, shirt: '#8b5cf6', pants: '#2f3a5c', style: 'long' } },
};
// People we know, by seat code. uid = Phoenix user id (matches the Seats tab of the GM Office Activity sheet),
// so their personalized lines come from their own activity. Several entries = they take turns at that seat.
const KNOWN = {
  // the execs have no Phoenix user id: made-up ones (2026-11-29), so their names can come from the feed too
  'cfo': [{ uid: '0001' }], 'coo': [{ uid: '0002' }], 'ceo': [{ uid: '0003' }],   // looks from ROLES
  'product-1': [{ uid: 2372 }],   // product + tech (look and prowling come from ROLES.product)
  'cfo-team': [{ uid: 1642 }],   // CFO's team member; his "nto nto nto..." lives in the sheet's One-liners tab (look from ROLES.cfoteam)
  'buyer-8': [
    { uid: 2183, look: { hair: '#3a2a20', skin: 0, shirt: '#5b6a95', pants: '#3a3f55', style: 'short' } },
  ],
  'buyer-10': [{ uid: 2629, look: { hair: '#1a1a24', skin: 2, shirt: '#f472b6', pants: '#2f3a5c', style: 'long' } }],
  'buyer-11': [{ uid: 2380, look: { hair: '#6b4a2a', skin: 0, shirt: '#2f9a8a', pants: '#3a3f55', style: 'short', build: 'tall' } }],
  'buyer-12': [{ uid: 2155, look: { hair: '#6b4a2a', skin: 0, shirt: '#1f1d24', pants: '#2f3a5c', style: 'short', hat: '#2a3a6c' } }],
  'buyer-14': [{ uid: 2342, look: { hair: '#b0844a', skin: 0, shirt: '#f3ecdf', pants: '#2f3a5c', style: 'long' } }],   // brown-blonde; top of the right wall desk
  'buyer-13': [{ uid: 2210, look: { hair: '#e3c26a', skin: 0, shirt: '#f5b48c', pants: '#3b5a96', style: 'bun' } }],   // "What's for lunch?" lives in the sheet's One-liners tab
  'buyer-18': [{ uid: 2350, dogOwner: true, look: { hair: '#8a5a32', skin: 0, shirt: '#2f9a8a', pants: '#2f3a5c', style: 'long' } }],   // the poodles' owner; bottom right of the right island
  'buyer-9': [{ uid: 2304, look: { hair: '#9aa4b0', skin: 0, shirt: '#1f1d24', pants: '#3b5a96', style: 'short' } }],   // right island, left side, 2nd from the top
  'am-float-2': [{ uid: 2474, look: { hair: '#6b4a2a', skin: 0, shirt: '#5b6a95', pants: '#2f3a5c', style: 'short', build: 'tall', moustache: true } }],   // tall, brown hair, moustache; AM with no desk (2026-12-15, see amFloater2)
  'am-4': [{ uid: 2726, look: { hair: '#e3c26a', skin: 0, shirt: '#22b573', pants: '#3a3f55', style: 'short' } }],   // blonde, medium height; bottom of the left wall desk
  'am-2': [{ uid: 2104, look: { hair: '#6b4a2a', skin: 0, shirt: '#1f1d24', pants: '#3a3f55', style: 'short', build: 'tall' } }],   // brown hair, black shirt, tall
  'am-3': [{ uid: 2411, look: { hair: '#8a5a32', skin: 0, shirt: '#5b6a95', pants: '#2f3a5c', style: 'short', hat: '#2a2238', beanie: true } }],   // wears a beanie
  'am-float': [{ uid: 1430, look: { hair: '#3a2a20', skin: 0, shirt: '#3b6fd6', pants: '#2f3a5c', style: 'short' } }],   // AM with no desk: CEO's second desk when free (see amFloater)
  'buyer-float': [{ uid: 1425, look: { hair: '#1a1a24', skin: 3, shirt: '#f3ecdf', pants: '#ece6da', shoes: '#e4ded2', style: 'long' } }],   // long dark hair, very tan, all white; buyer with no desk (see buyerFloater)
  'floater': [{ uid: 1426, look: { hair: '#6b4a2a', skin: 0, shirt: '#d97757', pants: '#2f3a5c', style: 'long' } }],   // no seat: see ROLES.floater
  // left island, left side, top to bottom: co-ops (intern role: they only speak if they have One-liners rows)
  'co-op-1': [{ uid: 2297, look: { hair: '#3a2a20', skin: 0, shirt: '#2f9a8a', pants: '#5a4a3a', style: 'short' } }],   // top left
  'co-op-4': [{ uid: 2425, look: { hair: '#1a1a24', skin: 3, shirt: '#8f2a2e', pants: '#2f3a5c', style: 'long' } }],   // black hair, dark red shirt
  'co-op-2': [{ uid: 2212, look: { hair: '#2a1a14', skin: 2, shirt: '#d9453b', pants: '#2f3a5c', style: 'long' } }],   // tanned, dark hair, red shirt
  'co-op-3': [{ uid: 2355, look: { hair: '#1a1a24', skin: 0, shirt: '#f3ecdf', pants: '#3a3f55', style: 'short' } }],   // black hair, white shirt
  'buyer-7': [{ uid: 2679, look: { hair: '#2a1a14', skin: 2, shirt: '#9a9ca3', pants: '#2a2238', style: 'short', goatee: true } }],
};
// Extra buttons on gm-user.html beyond walk / sit / talk, by user id. Only these ids get them (2026-10-07: nobody
// else until their actions are defined). The page sends { t: 'act', a: id }; the leading screen plays it (doAction_).
const ACTIONS = {
  2372: [{ id: 'stare', label: 'Stare', key: 'e', hint: 'stare' }],   // eyes pop (drawStare_)
  2210: [{ id: 'food', label: 'Food', key: 'e', hint: 'call a food delivery' }],   // the courier comes in with a bag (courierPending)
  2350: [{ id: 'dogs', label: 'Dogs', key: 'e', hint: 'call or send home the dogs', lines: ['I miss my dogs', 'Time for doggo nap time'] }],   // summon the poodles / send them home
};
// Characters with no user id (2026-11-27): anyone can take them over from gm-user.html by pointing the camera at
// the TV. Each gets a character id (never typed, never shown) so the relay and the office drive them like anyone:
// 80000NN = the desk deskSeats[NN] when it has no user id, 8000099 = HR, 8100001 = the reindeer,
// 81002NN = the poodles. The phone shows the name: from the feed when it has one (the poodles' real names are
// there, under these ids), else the name here; desks are role + seat number. Looks can't be changed. Real people's names (anyone with a user id) are never in this file: gm-user.html
// gets them from the feed (the sheet's Office Folks tab, 2026-11-29).
const CHAR_NAMES = { hr: 'HR', 'bar-1': 'Bar buyer' };   // labels, not people's names ('bar-1' would read Buyer#1, like the island's buyer-1)   // the CFO / COO / CEO have made-up user ids now (0001-0003, see KNOWN): their names come from the feed
const CHAR_TAG = { am: 'AM', intern: 'Intern', buyer: 'Buyer' };
const CHARS = {};
deskSeats.forEach((st, i) => {
  if (KNOWN[st.code] && KNOWN[st.code].some(p => p.uid)) return;
  const num = (st.code.match(/(\d+)$/) || [])[1];
  CHARS['80000' + String(i).padStart(2, '0')] = { kind: 'person', code: st.code, name: CHAR_NAMES[st.code] || (CHAR_TAG[st.role] || st.role) + (num ? '#' + num : '') };
});
CHARS['8000099'] = { kind: 'person', code: 'hr', name: CHAR_NAMES.hr };
CHARS['8100001'] = { kind: 'reindeer', name: 'Reindeer' };
CHARS['8100200'] = { kind: 'dog', k: 0, name: 'White poodle', coat: ['#f6f4ee', '#d4d0c6'] };      // the white poodle
CHARS['8100201'] = { kind: 'dog', k: 1, name: 'Brown poodle', coat: ['#8a5a32', '#6b4126'] };   // the brown one
CHARS['8100300'] = { kind: 'janitor', name: 'the janitor', look: { hair: '#9aa4b0', skin: 2, shirt: '#4f6d8f', pants: '#3a3f55', style: 'short', beard: true } };   // the night janitor
['Green elf', 'Red elf', 'Blue elf', 'Green elf #2'].forEach((name, k) => { CHARS['81004' + String(k).padStart(2, '0')] = { kind: 'elf', k, name }; });   // the holiday elves (desk / cleanup crew, 2026-12-21)
CHARS['8100500'] = { kind: 'santa', name: 'Santa', look: { hair: '#f2ebe0', skin: 0, shirt: '#d9302a', pants: '#d9302a', shoes: '#1a1214', style: 'short', beard: true, moustache: true, build: 'big', hat: '#d9302a', beanie: false, santa: true, sex: 'm' } };   // Santa himself (2026-12-21)
const charOf_ = uid => CHARS[String(uid)] || null;
// Santa hats handed out for Christmas, by user id (picked at random, 2026-12-15). Only on a look with no hat, and only until
// they save a look on gm-user.html: from then on it says whether they wear one (santa: true / false).
// They go with the tree (XMAS_UP: December, or ?xmas=1): the rest of the year every Santa hat comes off, saved ones too.
const SANTA_HATS = ['0001', '1425', '2679', '0003', '2694', '2103'];
const santaFor_ = (uid, look) => !XMAS_UP ? (look && look.santa ? Object.assign({}, look, { hat: null, santa: null }) : look)
  : look && !look.dog && !look.hat && look.santa == null && SANTA_HATS.includes(String(uid).replace(/c\d+$/, ''))
  ? Object.assign({}, look, { hat: '#d9453b', beanie: false, santa: true }) : look;

// ---------------------------------------------------------------- the toy poodles (one white, one brown) drop by now and then  (cont.)
const DOG_R_A = ['......WWW..', 'WW...WWWWW.', 'WW...WWeWWn', '.WWWWWccWW.', '..WWWWWWW..', '..W.W..W.W.', '..S.S..S.S.'];   // c = collar
const DOG_R_B = DOG_R_A.map((r, j) => j === 5 ? '...W.W..WW.' : j === 6 ? '...S.S..SS.' : r);
const DOG_D_A = ['..WWWW..', '.WWWWWW.', 'WWeWWeWW', 'WWWnnWWW', '.WccccW.', '.WWWWWW.', '.W.WW.W.', '.S.SS.S.'];
const DOG_D_B = DOG_D_A.map((r, j) => j === 6 ? '..W..W..' : j === 7 ? '..S..S..' : r);
const backOf = rows => rows.map((r, j) => j === 2 || j === 3 ? 'WWWWWWWW' : r);
function dogFrames(coat, coatShade, collar) {   // no collar: that strip is just coat
  const pal = { W: coat, S: coatShade, c: collar || coat, e: '#1f1820', n: '#1a1214' }, F = {};
  F.rightA = bakeRows(DOG_R_A, pal); F.rightB = bakeRows(DOG_R_B, pal); F.leftA = bakeRows(DOG_R_A, pal, true); F.leftB = bakeRows(DOG_R_B, pal, true);
  F.downA = bakeRows(DOG_D_A, pal); F.downB = bakeRows(DOG_D_B, pal); F.upA = bakeRows(backOf(DOG_D_A), pal); F.upB = bakeRows(backOf(DOG_D_B), pal);
  return F;
}
// Easter egg: user id 101 (101 Dalmatians) on gm-user.html is a dog. Its look is { dog: true, coat, collar }.
const DOG_ID = '101';
const DOG_LOOK = { dog: true, coat: '#f6f4ee', collar: '#d9453b' };
const dogFramesFor_ = l => dogFrames(l.coat, shade(l.coat, 0.82), l.collar);
// A person's or a dog's sprites (~100 small canvases), reused for a look we've already built: a relay reconnect
// re-sends everyone's look and couriers come back, and old TV browsers are slow to free canvas memory, so
// rebuilding each time slowly ran the office TV out of memory. Keeps the 40 most recent looks.
const FRAME_CACHE = new Map();
function framesFor_(l) {
  const key = JSON.stringify(l);
  let F = FRAME_CACHE.get(key);
  if (F) FRAME_CACHE.delete(key);   // re-insert: most recently used last
  else F = l && l.dog ? dogFramesFor_(l) : buildFrames(l);
  FRAME_CACHE.set(key, F);
  if (FRAME_CACHE.size > 40) FRAME_CACHE.delete(FRAME_CACHE.keys().next().value);
  return F;
}

// ---------------------------------------------------------------- the Christmas reindeer (December only, Eastern time)  (cont.)
// A front antler, a back antler, B body, b body shade, c muzzle / chest, e eye, N nose, n nose shine, R collar, Y bell,
// T tail, l far legs, H hooves
const DEER_R_A = [
  '............a......A..A.',
  '............a..a..A.A.A.',
  '.............a.a..A.AA..',
  '..............aa...AA...',
  '...............a...A....',
  '................a.A.....',
  '...............bBBBB....',
  '................BBeBB...',
  '...............BBBBBBBNn',
  '...............BBBBBccNN',
  '..............BBBBccc...',
  '..TBBBBBBBBBBBRRYR......',
  '..TBBBBBBBBBBBBBBB......',
  '...BBBBBBBBBBBBBBc......',
  '...BBBBBBBBBBBBBcc......',
  '...bBBBBBBBBBBBBc.......',
  '....bcccccccccBb........',
  '....BBl.....lBB.........',
  '....BBl.....lBB.........',
  '....B.l.....l.B.........',
  '....B.l.....l.B.........',
  '....B.l.....l.B.........',
  '....H.H.....H.H.........'];
const DEER_R_B = DEER_R_A.map((r, j) => j === 19 ? '...B..l....l...B........' : j === 20 ? '...B...l..l....B........' : j === 21 ? '..B....l..l.....B.......' : j === 22 ? '..H....H..H.....H.......' : r);
const DEER_D_A = [
  '..A..A....A..A..',
  '..A.A.A..A.A.A..',
  '...AAA....AAA...',
  '....A......A....',
  '.....A....A.....',
  '..bb..BBBB..bb..',
  '....bBBBBBBb....',
  '.....BeBBeB.....',
  '.....BBBBBB.....',
  '......cnNc......',
  '......cNNc......',
  '.....RRRYRR.....',
  '...BBBccccBBB...',
  '...BBBccccBBB...',
  '...BBBBccBBBB...',
  '...bBBBBBBBBb...',
  '....bbbbbbbb....',
  '....BB....BB....',
  '....BB....BB....',
  '....Bl....lB....',
  '....Bl....lB....',
  '....Bl....lB....',
  '....HH....HH....'];
const DEER_D_B = DEER_D_A.map((r, j) => j === 21 ? '....H.....lB....' : j === 22 ? '..........HH....' : r);
const DEER_U_A = DEER_D_A.map((r, j) => j === 7 ? '.....BBBBBB.....' : j === 9 || j === 10 ? '......BBBB......' : j === 11 ? '.....RRRRRR.....' : j >= 12 && j <= 14 ? '...BBBBBBBBBB...' : j === 16 ? '....bbbTTbbb....' : r);
const DEER_U_B = DEER_U_A.map((r, j) => j === 21 ? '....Bl.....H....' : j === 22 ? '....HH..........' : r);
const DEER_PAL = { A: '#d8bd8c', a: '#9c7c52', B: '#8b5a33', b: '#5e3b20', c: '#dcc09a', e: '#1a1214', N: '#e3201c', n: '#ff6a58', R: '#c22a2a', Y: '#f2c43c', T: '#f2ebe0', l: '#6a4226', H: '#2e1e14' };
const REINDEER_LINES = ['Jingle jingle!', 'Merry Christmas!', 'Snort!', 'Happy holidays!', 'Has anyone seen Santa?', 'Anyone got a carrot?'];

// ---------------------------------------------------------------- the Christmas elves (with the tree, office hours)  (cont.)
// (the elves' sprites: the crew elves can be driven from gm-user.html, 2026-12-21)
const ELF_D_A = [
  '....W....',
  '....G....',
  '...GGg...',
  '..GGGGg..',
  '..WWWWW..',
  '.sSSSSSs.',
  '..SeSeS..',
  '..SSmSS..',
  '...RRR...',
  '..TTTTt..',
  '.SKKYKKS.',
  '..TTTTt..',
  '...L.l...',
  '...l.L...',
  '..HH.HH..'];
const ELF_D_B = ELF_D_A.map((r, j) => j === 12 ? '..L...l..' : j === 13 ? '..l...L..' : j === 14 ? '.HH...HH.' : r);
const ELF_U_A = ELF_D_A.map((r, j) => j === 6 || j === 7 ? '..SSSSS..' : j === 10 ? '.SKKKKKS.' : r);
const ELF_U_B = ELF_D_B.map((r, j) => j === 6 || j === 7 ? '..SSSSS..' : j === 10 ? '.SKKKKKS.' : r);
const ELF_R_A = [
  'W........',
  '.gG......',
  '..GGG....',
  '..GGGGg..',
  '..WWWWW..',
  '.sSSSSS..',
  '..SSSeS..',
  '..SSSSm..',
  '...RRR...',
  '..TTTTt..',
  '..KKKYK..',
  '..tTTTTS.',
  '...L.l...',
  '...l.L...',
  '...HHHHH.'];
const ELF_R_B = ELF_R_A.map((r, j) => j === 12 ? '..L...l..' : j === 13 ? '.l.....L.' : j === 14 ? 'HH.....HH' : r);
const ELF_PAL = { G: '#2f8a46', g: '#1e6534', W: '#f2ebe0', S: '#f0c8a0', s: '#d8a070', e: '#1a1214', m: '#c25a50', R: '#d9302a',
  T: '#3aa556', t: '#2a7a40', K: '#2a1a10', Y: '#f2c43c', L: '#d9302a', l: '#f2ebe0', H: '#c22a2a' };
// the desk / cleanup elves' three outfits: green, red, blue
const CREW_PALS = [ELF_PAL, Object.assign({}, ELF_PAL, { G: '#d9302a', g: '#a8221e', T: '#d9302a', t: '#a8221e', L: '#2f8a46', H: '#2f8a46' }),
  Object.assign({}, ELF_PAL, { G: '#3b6fd6', g: '#2a4fa0', T: '#3b6fd6', t: '#2a4fa0' })];

'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).scene = 'ec6534a9';
// GM Office: The room: furniture sprites, the static building layer, the surroundings, weather and sky, the desks and
// their props (and the Christmas tinsel on them).

// ---------------------------------------------------------------- furniture sprites
const SPR = {};
function buildSprites() {
  SPR.post = mk(6, 22, () => {
    R(0, 0, 6, 22, '#b8763c'); R(0, 0, 6, 3, '#d29a5e'); R(4, 3, 2, 19, '#8a5428');
    for (const [x, y] of [[1, 6], [2, 11], [1, 15], [3, 18]]) R(x, y, 1, 2, '#9a6030');
  });
  SPR.coat = mk(8, 18, () => {
    R(3, 2, 2, 15, '#5e3820'); R(1, 16, 6, 2, '#5e3820'); R(0, 1, 8, 2, '#5e3820');
    R(0, 3, 3, 7, '#3b6fd6'); R(5, 3, 3, 8, '#7a4a2a'); R(1, 3, 1, 1, '#5b8af0');
  });
  SPR.shelf = mk(24, 18, () => {
    R(0, 0, 24, 18, '#f3ecdf'); R(1, 1, 22, 16, '#ddd2bf');
    for (const y of [5, 11]) R(1, y, 22, 1, '#f3ecdf');
    R(2, 1, 2, 4, '#3b6fd6'); R(4, 2, 2, 3, '#f1e9d6'); R(15, 2, 2, 3, '#d9453b'); R(17, 1, 2, 4, '#3b6fd6'); R(19, 2, 2, 3, '#e9c46a');
    R(3, 7, 5, 4, '#c8b48a'); R(11, 7, 7, 4, '#b8a070'); R(19, 8, 3, 3, '#f1e9d6');
    R(2, 13, 5, 4, '#f1e9d6'); R(10, 13, 4, 4, '#c8b48a'); R(17, 13, 4, 4, '#ec8f2b');
    R(0, 17, 1, 1, '#c8c8c2'); R(23, 17, 1, 1, '#c8c8c2');
  });
  SPR.cabinets = mk(8, 34, () => {
    R(0, 2, 8, 32, '#f1e9da'); R(0, 2, 8, 1, '#ffffff'); R(6, 2, 2, 32, '#d9cdb8');
    for (const y of [10, 18, 26]) R(0, y, 8, 1, '#d9cdb8');
    for (const y of [6, 14, 22, 30]) R(2, y, 3, 1, '#9aa4b0');
    R(1, 0, 4, 3, '#3b6fd6'); R(5, 1, 2, 2, '#e9c46a');
  });
  // kitchen island: light wood butcher-block top, white cabinet base (photo)
  SPR.island = mk(16, 36, () => {
    R(0, 0, 16, 30, '#dcc08e'); R(0, 0, 16, 1, '#ecd4a6'); for (let y = 4; y < 30; y += 5) R(1, y, 14, 1, '#ceb07c');
    R(0, 30, 16, 6, '#f1e9da'); R(0, 30, 16, 1, '#ffffff'); R(7, 31, 1, 5, '#d9cdb8'); R(3, 33, 2, 1, '#9aa4b0'); R(10, 33, 2, 1, '#9aa4b0');
    R(3, 3, 7, 4, '#f1e9da'); P(4, 3, '#d9453b'); P(6, 3, '#e9c46a'); P(5, 4, '#7fd06a'); P(8, 4, '#ec8f2b');   // fruit bowl
    R(9, 12, 5, 4, '#8a6a4a'); R(10, 13, 3, 1, '#a8885e');                                                   // boxes
    R(3, 19, 3, 3, '#f1e9d6'); R(10, 22, 3, 3, '#d9453b'); R(4, 25, 2, 2, '#3b6fd6');                         // mugs
  });
  // kitchen counter along the washroom's right wall (photo: light top, dark lower cabinets): microwave, sink, dish rack, toaster
  // (one cell shorter at the top since 2026-12-08, to make room for the Christmas tree's presents: same bottom end, sink where it was)
  SPR.counterV = mk(8, 42, () => {
    R(0, 2, 8, 40, '#3e3833'); R(0, 2, 6, 38, '#d9cdb9'); R(0, 2, 6, 1, '#efe6d6'); R(6, 2, 2, 40, '#4a433d');
    for (const y of [14, 26, 38]) P(7, y, '#9aa4b0');
    R(0, 0, 6, 8, '#f1e9da'); R(1, 2, 4, 4, '#2a2f3a'); P(4, 1, '#9aa4b0');                  // microwave
    R(1, 10, 4, 11, '#9aa4b0'); R(2, 11, 2, 9, '#6f7c8a'); R(0, 14, 2, 1, '#c8ccd2'); R(0, 17, 2, 1, '#c8ccd2');   // sink + taps
    R(1, 24, 4, 6, '#c8ccd2'); P(2, 25, '#3b6fd6'); P(3, 27, '#f1e9d6'); P(2, 28, '#d9453b');  // dish rack
    R(1, 33, 4, 5, '#2a2f3a'); R(2, 34, 2, 1, '#e8a040');                                       // toaster oven
  });
  SPR.cooler = mk(8, 20, () => {
    R(1, 0, 6, 1, '#5aa0d8'); R(0, 1, 8, 7, '#8fd0f8'); R(1, 2, 2, 4, '#d6f0ff'); R(0, 7, 8, 1, '#5aa0d8');
    R(0, 8, 8, 12, '#eef0f4'); R(0, 8, 8, 1, '#ffffff'); R(6, 9, 2, 11, '#c8ced8'); P(1, 11, '#3b6fd6'); P(4, 11, '#d9453b'); R(1, 14, 5, 1, '#c8ced8');
  });
  SPR.coffee = mk(16, 18, () => {
    R(0, 6, 16, 5, '#d9cdb9'); R(0, 6, 16, 1, '#efe6d6'); R(0, 11, 16, 7, '#3e3833'); R(1, 12, 6, 5, '#4a433d'); R(9, 12, 6, 5, '#4a433d');
    R(3, 0, 9, 10, '#1e2130'); R(3, 0, 9, 2, '#3a3f55'); R(5, 3, 5, 2, '#4a433d'); R(6, 7, 3, 1, '#9aa4b0');
  });
  SPR.fridge = mk(16, 24, () => {
    R(0, 0, 16, 24, '#f1e9da'); R(0, 0, 16, 1, '#ffffff'); R(0, 1, 1, 23, '#fbfbf8'); R(13, 0, 3, 24, '#d9cdb8'); R(15, 0, 1, 24, '#c4c4be'); R(0, 8, 16, 1, '#c8c8c2'); R(0, 9, 13, 1, '#fafaf6');
    R(11, 2, 1, 4, '#9aa4b0'); R(11, 10, 1, 8, '#9aa4b0'); P(3, 3, '#d9453b'); P(6, 4, '#3b6fd6'); R(2, 12, 4, 5, '#fff6b0');
  });
}

// ---------------------------------------------------------------- static building layer
const BGX = 24, BGY = 30;   // bg canvas margin around the building's local origin
let bg, wallFG, bg2 = null, wallFG2 = null, ext2 = null;   // *2 = Scale2x copies for the 2x scene
// one wide end-to-end window per small office; the conference room's window covers its left 30%
const WINDOWS = OFFICES.map((o, i) => {
  const x = o.x0 * C8 + 3, right = i < DIVIDERS.length ? DIVIDERS[i] * C8 - 1 : GX * C8 - 3;
  const w = i < DIVIDERS.length ? right - x : Math.round((right - x) * 0.3);
  return { x, y: -17, w, h: 12 };
});

const CLOCK = { x: 341, y: -11, w: 30, h: 14 };   // the conference room's digital wall clock (centre, size)
function buildLayers() {
  bg = canvas(GX * C8 + BGX * 2, GY * C8 + BGY + 12);
  g = bg.getContext('2d', RD); g.translate(BGX, BGY);
  // hardwood floor
  if (CLASSIC) {   // staggered planks, flat
    const planks = ['#c8894e', '#c2834a', '#cc8f55', '#bf7f45'];
    for (let y = 0; y < GY * C8; y += 4) {
      const row = y / 4, x0 = row * 7 % 24;
      for (let x = -24 + x0; x < GX * C8; x += 24) {
        const xs = Math.max(0, x), xe = Math.min(GX * C8, x + 24);
        if (xe > xs) R(xs, y, xe - xs, 4, planks[(row * 3 + Math.floor(x / 24)) & 3]);
        if (x >= 0) R(x, y, 1, 4, '#a86b38');
      }
      R(0, y + 3, GX * C8, 1, '#b2763f');
    }
  } else {   // cozy boards: random lengths, each its own tone, lit top edge, soft gap, a few grain streaks / knots
    const TONES = [['#d7a873', '#c9965f', '#c08d58'], ['#d1a06a', '#c28e58', '#b98551'], ['#dcae79', '#cf9c65', '#c6935e'],
                   ['#cc9a64', '#bd8853', '#b47f4c'], ['#d4a46e', '#c7935c', '#be8a55']];   // [lit edge, body, grain]
    const GAP = '#9c6c43', JOINT = '#a87647';
    for (let y = 0; y < GY * C8; y += 4) {
      const row = y / 4;
      let x = -Math.floor(hash(row, 3) * 30);
      for (let n = 0; x < GX * C8; n++) {
        const len = 18 + Math.floor(hash(row * 31 + n, 7) * 18), t = TONES[Math.floor(hash(row * 17 + n, 11) * TONES.length)];
        const xs = Math.max(0, x), xe = Math.min(GX * C8, x + len);
        if (xe > xs) {
          R(xs, y, xe - xs, 3, t[1]); R(xs, y, xe - xs, 1, t[0]);
          for (let k = 0; k < 1; k++) { const gx = x + 3 + Math.floor(hash(row * 13 + n, 20 + k) * (len - 8)), gl = 3 + Math.floor(hash(row + n, 30 + k) * 5); if (gx >= 0 && gx < xe) R(gx, y + 1 + k % 2, Math.min(gl, xe - gx), 1, t[2]); }
          if (hash(row * 7 + n, 40) < 0.08) { const kx = x + 4 + Math.floor(hash(n, row) * (len - 8)); if (kx >= 0 && kx + 2 < xe) { P(kx, y + 1, t[2]); P(kx + 1, y + 1, GAP); P(kx + 2, y + 1, t[2]); } }
        }
        if (x >= 0) { R(x, y, 1, 3, JOINT); P(x + 1, y, t[0]); }
        x += len;
      }
      R(0, y + 3, GX * C8, 1, GAP);
    }
  }
  g.clearRect(0, 0, 48, 24 * C8);   // above the corridor is outside
  // rug under the lunch table
  const r = LUNCH_RUG;
  R(r.x0 * C8 + 2, r.y0 * C8 + 2, (r.x1 - r.x0 + 1) * C8 - 4, (r.y1 - r.y0 + 1) * C8 - 4, '#bdb8ae'); R(r.x0 * C8 + 4, r.y0 * C8 + 4, (r.x1 - r.x0 + 1) * C8 - 8, (r.y1 - r.y0 + 1) * C8 - 8, '#cbc6bc');
  // the pattern rugs (point-and-pick markers, see AIM_MARKS): a walnut / pale oak medallion design, in the floor's own tones
  AIM_MARKS.forEach(([cx, cy], i) => {
    if (AIM_KIND[i] !== 'rug') return;
    const fr = AIM_FRINGE[i], m = AIM_MOD, n = AIM_MOD_Y[i], w = (7 + 2 * fr) * m, h = (7 + 2 * fr) * n, dk = AIM_DARK, dk2 = AIM_DARK2, lt = '#ecdab8', lt2 = '#e0caa2';
    const ex = cx - w / 2, ey = cy - h / 2, x0 = cx - 4.5 * m, y0 = cy - 4.5 * n;   // x0, y0: where a 1-module fringe would start (the pattern below is laid out from it)
    R(ex, ey, w, h, lt);
    if (fr >= 1) { R(x0 + m / 2, y0 + n / 2, 8 * m, 8 * n, lt2); R(x0 + m / 2 + 1, y0 + n / 2 + 1, 8 * m - 2, 8 * n - 2, lt); }   // fringe, with a faint stitched line
    R(x0 + m, y0 + n, 7 * m, 7 * n, dk);
    R(x0 + 2 * m, y0 + 2 * n, 5 * m, 5 * n, lt);
    R(x0 + 3 * m, y0 + 3 * n, 3 * m, 3 * n, dk);
    P(x0 + 4.5 * m, y0 + 3 * n + 1, dk2); P(x0 + 4.5 * m, y0 + 6 * n - 2, dk2); P(x0 + 3 * m + 1, y0 + 4.5 * n, dk2); P(x0 + 6 * m - 2, y0 + 4.5 * n, dk2);   // a little diamond in the medallion
    for (let k = 1; k < 7; k += 2) { P(x0 + m + k * m + 1, y0 + n + 1, dk2); P(x0 + m + k * m + 1, y0 + 8 * n - 2, dk2); }   // border dots
    for (let k = 1; k < w; k += 3) { P(ex + k, ey - 1, lt2); P(ex + k, ey + h, lt2); }   // tassels top and bottom
  });
  // soft shadows under furniture
  const sh = 'rgba(40,20,10,0.18)';
  if (CLASSIC) {
    for (const t of TABLES) { const gl = t.grow ? t.grow[0] : 0, gr = t.grow ? t.grow[1] : 0; R(t.x0 * C8 - gl, (t.y1 + 1) * C8 + 4, (t.x1 - t.x0 + 1) * C8 + gl + gr, 2, sh); }
    for (const [, x, y, w, h] of PROPS) R(x * C8, (y + h) * C8, w * C8, 2, sh);
    R(48, 0, GX * C8 - 48, 2, sh);
  } else {
    // drop shadows cast down-right (light from the top-left windows), soft edge + darker core
    const drop = (x, y, w, h, d = 3) => { R(x + d, y + d, w, h, 'rgba(60,30,10,0.07)'); R(x + d - 1, y + d - 1, w, h, 'rgba(60,30,10,0.07)'); };
    for (const t of TABLES) { const gl = t.grow ? t.grow[0] : 0, gr = t.grow ? t.grow[1] : 0; drop(t.x0 * C8 - gl, t.y0 * C8, (t.x1 - t.x0 + 1) * C8 + gl + gr, (t.y1 - t.y0 + 1) * C8 + 13); }
    for (const [k, x, y, w, h] of PROPS) { const top = k === 'bookcase' ? (y + h) * C8 - 5 : k === 'rack' ? (y + h) * C8 - 14 : y * C8; drop(x * C8, top, w * C8, (y + h) * C8 - top, k === 'post' ? 4 : 3); }
    // ambient occlusion: the floor darkens a little along the walls
    for (let k = 0; k < 4; k++) {
      const a = `rgba(40,20,8,${0.10 - k * 0.022})`;
      R(48, k, GX * C8 - 48, 1, a); R(48 + k, 0, 1, 24 * C8, a); R(GX * C8 - 1 - k, 0, 1, GY * C8, a); R(0, GY * C8 - 1 - k, GX * C8, 1, a);
      R(48, 8 * C8 + 7 + k, GX * C8 - 48, 1, a);   // under the office wall
      for (const x of DIVIDERS) { R(x * C8 + 6 + k, 0, 1, 8 * C8 + 2, a); R(x * C8 + 1 - k, 0, 1, 8 * C8 + 2, a); }
    }
  }
  // closet (roofed) on the left, then one large washroom (open view)
  const bx = BLOCK.x0 * C8, by = BLOCK.y0 * C8, bw = (BLOCK.x1 - BLOCK.x0 + 1) * C8, bh = (BLOCK.y1 - BLOCK.y0 + 1) * C8, cw = (BLOCK.wall - BLOCK.x0) * C8;
  R(bx, by, bw, bh, OUT); R(bx + 1, by + 1, bw - 2, bh - 2, '#e2cfae');
  R(bx + 3, by + 3, cw, bh - 6, '#d4ccbe'); for (let y = by + 3; y < by + bh - 3; y += 6) R(bx + 3, y, cw, 1, '#cac2b4');
  R(bx + 5, by + 12, 6, 5, '#b8a070'); R(bx + 6, by + 13, 4, 1, '#9a8458'); R(bx + 5, by + 20, 6, 5, '#b8a070'); R(bx + 14, by + 14, 8, 8, '#9a8458'); R(bx + 6, by + 32, 12, 3, '#9aa4b0');
  R(BLOCK.wall * C8 + 3, by + 1, 2, bh - 2, '#e2cfae'); R(BLOCK.wall * C8 + 3, by + 1, 1, bh - 2, '#c8b490');
  const wx0 = BLOCK.wall * C8 + 5, wx1 = bx + bw - 3, wy0 = by + 3, wy1 = by + bh - 3;   // washroom floor
  for (let y = wy0; y < wy1; y += 4) for (let x = wx0; x < wx1; x += 4) R(x, y, Math.min(4, wx1 - x), Math.min(4, wy1 - y), ((x - wx0 + y - wy0) / 4) % 2 ? '#e8eef2' : '#d8e2e8');
  // corner shower, bottom-left: tray + curved glass
  R(wx0, wy1 - 18, 18, 18, '#c8d4dc'); R(wx0 + 1, wy1 - 17, 16, 16, '#dce6ec'); P(wx0 + 8, wy1 - 9, '#8a98a4'); P(wx0 + 9, wy1 - 9, '#8a98a4');
  for (let a = 0; a <= 20; a++) { const t = a / 20 * Math.PI / 2; P(wx0 + Math.sin(t) * 17, wy1 - Math.cos(t) * 17, '#7fb8d0'); }
  R(wx0 + 1, wy1 - 17, 2, 2, '#9aa4b0');
  // double-sink vanity on the right wall (top half)
  R(wx1 - 8, wy0 + 2, 8, 24, OUT); R(wx1 - 7, wy0 + 3, 7, 22, '#f1e9da'); R(wx1 - 7, wy0 + 3, 1, 22, '#d9cdb8');
  for (const sy of [wy0 + 5, wy0 + 15]) { R(wx1 - 6, sy, 4, 6, '#c8d4dc'); R(wx1 - 5, sy + 1, 2, 4, '#9aaebc'); P(wx1 - 1, sy + 3, '#9aa4b0'); }
  R(wx1, wy0 + 3, 1, 22, '#bfe6f0');                                                         // mirror strip
  // toilet on the right wall (bottom), facing left: tank against the wall, bowl pointing into the room
  R(wx1 - 4, wy1 - 18, 4, 11, OUT); R(wx1 - 3, wy1 - 17, 3, 9, '#f3ecde');
  R(wx1 - 12, wy1 - 17, 9, 9, OUT); R(wx1 - 11, wy1 - 16, 8, 7, '#ffffff'); R(wx1 - 10, wy1 - 15, 6, 5, '#dce6ec'); P(wx1 - 11, wy1 - 16, OUT); P(wx1 - 11, wy1 - 10, OUT);
  R(wx0 + 13, wy0, 6, 7, OUT); R(wx0 + 14, wy0 + 1, 4, 5, '#6b727c'); R(wx0 + 14, wy0 + 1, 4, 1, '#9aa4b0'); R(wx0 + 15, wy0 + 2, 2, 1, '#4a433d');   // garbage can on the top wall, right of the door
  for (const d of ROOM_DOORS) { R(d.x * C8 + 1, by - 1, 6, 4, OUT); R(d.x * C8 + 2, by, 4, 3, '#9a6a3c'); P(d.x * C8 + 5, by + 1, '#e9c46a'); }
  // the office TV (this very screen): on the washroom's outside wall between its door and the kitchen, screen facing up
  // into the office, so from here we see its back and the lit edge of the screen along its top
  { const tx = 182, tw = 26; R(tx - 1, by - 5, tw + 2, 6, OUT); R(tx, by - 4, tw, 4, '#2b2e36'); R(tx, by - 4, tw, 1, '#9cc0ea'); R(tx + 1, by - 3, tw - 2, 1, '#3a3e48'); R(tx + tw / 2 - 3, by - 1, 6, 1, '#1e2028'); }
  // outer walls
  const WALL = '#efe6d5';
  R(45, 0, 3, 24 * C8, OUT); R(46, 0, 2, 24 * C8, WALL);
  R(GX * C8, -20, 3, GY * C8 + 24, OUT); R(GX * C8, -20, 2, GY * C8 + 24, WALL);
  R(-3, GY * C8, GX * C8 + 6, 4, OUT); R(-2, GY * C8, GX * C8 + 4, 3, WALL);
  R(-3, 24 * C8, 3, 4 * C8, OUT); R(-2, 24 * C8, 2, 4 * C8, WALL);
  g.clearRect(-3, 25 * C8, 3, 16); R(-3, 25 * C8, 3, 1, OUT); R(-3, 27 * C8 - 1, 3, 1, OUT);   // entrance door gap
  // corridor north wall face with a painting
  R(-3, 24 * C8 - 11, 51, 11, OUT); wallFace_(-2, 48, 24 * C8 - 10, 9); R(-2, 24 * C8 - 1, 50, 1, '#7a4e2a');
  R(14, 24 * C8 - 9, 14, 6, OUT); R(15, 24 * C8 - 8, 12, 4, '#d9453b'); R(18, 24 * C8 - 8, 4, 4, '#ec8f2b'); R(23, 24 * C8 - 7, 3, 2, '#2f9a8a');
  // north wall face (windows filled in each frame)
  R(45, -22, GX * C8 - 42, 22, OUT); wallFace_(46, GX * C8, -21, 20); R(46, -21, GX * C8 - 46, 1, '#ffffff'); R(46, -1, GX * C8 - 46, 1, '#7a4e2a');
  for (const w of WINDOWS) g.clearRect(w.x, w.y, w.w, w.h);
  // office dividers (white walls) meeting the north wall
  for (const x of DIVIDERS) { R(x * C8 + 2, -3, 4, 8 * C8 + 3, OUT); R(x * C8 + 3, -3, 2, 8 * C8 + 3, WALL); }
  // digital wall clock: a dark display (the time itself is drawn crisp on the screen canvas, see drawClockDigits_)
  box(CLOCK.x - CLOCK.w / 2, CLOCK.y - CLOCK.h / 2, CLOCK.w, CLOCK.h, '#2b2f3a');
  R(CLOCK.x - CLOCK.w / 2 + 1, CLOCK.y - CLOCK.h / 2 + 1, CLOCK.w - 2, CLOCK.h - 2, '#121318');
  R(CLOCK.x - CLOCK.w / 2, CLOCK.y - CLOCK.h / 2, CLOCK.w, 1, '#4a5060');

  // window frames on top of the sky
  wallFG = canvas(bg.width, bg.height); g = wallFG.getContext('2d', RD); g.translate(BGX, BGY);
  WINDOWS.forEach(({ x, y, w, h }) => {
    R(x - 2, y - 2, w + 4, h + 4, OUT); g.clearRect(x, y, w, h);
    R(x - 1, y - 1, w + 2, 1, '#2b2f3a'); R(x - 1, y + h, w + 2, 1, '#2b2f3a'); R(x - 1, y, 1, h, '#2b2f3a'); R(x + w, y, 1, h, '#2b2f3a');
    const panes = Math.max(2, Math.round(w / 15));
    for (let k = 1; k < panes; k++) R(Math.round(x + k * w / panes), y, 1, h, '#2b2f3a');
    R(x, y + 5, w, 1, '#2b2f3a');
    R(x - 3, y + h + 1, w + 6, 2, '#e3d8c4'); R(x - 3, y + h + 3, w + 6, 1, OUT);
  });
  bg2 = x2Layer_(bg); wallFG2 = x2Layer_(wallFG);
}

// ---------------------------------------------------------------- surroundings — fills any screen shape
// left / right / below: neighbouring units (greyed out); the entrance hallway continues left; above: cement alley
let ext = null, exteriorDirty = true, VW = 320, VH = 240, OX = 0, OY = 0;
const outdoors = y => y < OY - 22;                    // view y: only the alley above the building is outside
const HALL_Y0 = 24 * C8, HALL_Y1 = GY * C8;          // local y of the hallway floor
const hallX = () => -OX - 16;                         // local x just past the left edge of the screen
function buildExterior() {
  ext = canvas(VW, VH); g = ext.getContext('2d', RD);
  const snow = weather === 'snow', wet = weather === 'rain';
  // neighbouring units
  R(0, 0, VW, VH, '#7d808a');
  g.fillStyle = '#767983';
  for (let d = -VH; d < VW; d += 6) for (let t = 0; t < VH; t++) { const x = d + t; if (x >= 0 && x < VW) g.fillRect(x, t, 1, 1); }
  // cement alley / parking along the top
  const top = OY - 22;
  if (top > 0) {
    const joint = snow ? '#dde3ea' : wet ? '#7e7b75' : '#9a978f';
    R(0, 0, VW, top, snow ? '#eef2f6' : wet ? '#8e8b85' : '#aaa79f');
    for (let x = (OX % 24) - 24; x < VW; x += 24) R(x, 0, 1, top, joint);
    for (let y = top - 24; y > 0; y -= 24) R(0, y, VW, 1, joint);
    if (!snow) for (let k = 0; k < VW * top / 160; k++) P(hash(k, 1) * VW, hash(k, 2) * top, wet ? '#85827c' : '#a19e96');
    R(0, top - 1, VW, 1, OUT);
  }
  // hallway outside the entrance
  const hy0 = OY + HALL_Y0, hy1 = OY + HALL_Y1, hx1 = OX - 3;
  if (hx1 > 0) {
    for (let y = hy0; y < hy1; y += 8) for (let x = hx1 - 8; x > -8; x -= 8) R(x, y, 8, 8, (Math.round((hx1 - x) / 8) + (y - hy0) / 8) % 2 ? '#d6d0c4' : '#cdc7ba');
    R(0, hy0 - 11, hx1, 11, OUT); R(0, hy0 - 10, hx1, 9, '#efe6d5'); R(0, hy0 - 2, hx1, 1, '#d9cdb9');
    for (let x = hx1 - 40; x > -12; x -= 56) { R(x, hy0 - 10, 10, 10, OUT); R(x + 1, hy0 - 9, 8, 9, '#9a6a3c'); P(x + 7, hy0 - 5, '#e9c46a'); }   // other units' doors
    R(0, hy1, hx1, 4, OUT); R(0, hy1, hx1, 3, '#efe6d5');
  }
  ext2 = SS >= 2 ? x2Layer_(ext) : null;
  exteriorDirty = false;
}
const lampPositions = () => OY - 22 > 10 ? [[OX + 60, OY - 30], [OX + 220, OY - 30]] : [];

// ---------------------------------------------------------------- weather particles + sky
const clouds = Array.from({ length: 8 }, () => ({ x: rnd(-30, GX * C8), y: rnd(-17, -11), w: irnd(8, 16), v: rnd(1, 2.4) }));
const shadows = Array.from({ length: 5 }, () => ({ x: rnd(0, 1), y: rnd(0, 1), r: rnd(30, 60), v: rnd(2, 4) }));
const drops = Array.from({ length: 160 }, () => ({ x: rnd(0, 1), y: rnd(0, 1), v: rnd(0.8, 1.2) }));
const flakes = Array.from({ length: 130 }, () => ({ x: rnd(0, 1), y: rnd(0, 1), v: rnd(0.5, 1), p: rnd(0, 6), s: chance(0.25) ? 2 : 1 }));
const stars = Array.from({ length: 30 }, () => ({ x: irnd(50, GX * C8 - 4), y: irnd(-17, -8), p: rnd(0, 6) }));
const SKYLINE = []; for (let x = 46; x < GX * C8;) { const w = irnd(3, 7); SKYLINE.push({ x, w, h: irnd(2, 7), c: irnd(0, 2) }); x += w; }
function skyAt(h) {
  const [sr, ss] = sunTimes();
  const K = [[0, '#141a3c', '#262d5e'], [sr - 1, '#1b2350', '#3a3f78'], [sr, '#e88a6a', '#ffd59a'], [sr + 1.2, '#6fb8e6', '#bfe6f0'], [ss - 1.2, '#6fb8e6', '#c8e8ee'],
    [ss, '#f08a5a', '#ffcf8a'], [ss + 0.8, '#5a4a8a', '#d07a7a'], [ss + 1.8, '#1b2350', '#3a3f78'], [24, '#141a3c', '#262d5e']];
  let i = 0; while (i < K.length - 2 && h >= K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], t = (h - a[0]) / Math.max(0.01, b[0] - a[0]);
  let top = mixC(a[1], b[1], t), bot = mixC(a[2], b[2], t);
  const grey = { sun: null, cloud: ['#8c96a8', 0.45], rain: ['#66707f', 0.6], snow: ['#b4bcc8', 0.5] }[weather];
  if (grey) { top = mixC(top, grey[0], grey[1]); bot = mixC(bot, grey[0], grey[1] * 0.8); }
  return [top, bot];
}
function drawWindows() {
  const h = world.hour, night = 1 - daylight(h), [top, bot] = skyAt(h), [sr, ss] = sunTimes();
  const sunT = (h - sr) / (ss - sr);
  for (const win of WINDOWS) {
    g.save(); g.beginPath(); g.rect(win.x, win.y, win.w, win.h); g.clip();
    for (let r = 0; r < win.h; r++) R(win.x, win.y + r, win.w, 1, mixC(top, bot, r / (win.h - 1)));
    if (night > 0.4 && (weather === 'sun')) for (const s of stars) { g.globalAlpha = (night - 0.4) * (0.5 + 0.5 * Math.sin(TIME * 2 + s.p)); P(s.x, s.y, '#fff8e0'); g.globalAlpha = 1; }
    if (weather === 'sun' && sunT > 0 && sunT < 1) { const x = 46 + sunT * (GX * C8 - 46), y = -6 - Math.sin(Math.PI * sunT) * 9; R(x - 2, y - 1, 4, 2, '#fff3b0'); R(x - 1, y - 2, 2, 4, '#fff3b0'); }
    const cc = weather === 'sun' ? mixC('#ffffff', '#5a6290', night) : weather === 'cloud' ? mixC('#d0d6e0', '#3a4060', night) : mixC('#9aa2b0', '#2a3048', night);
    const nCl = weather === 'sun' ? 3 : clouds.length;
    for (let k = 0; k < nCl; k++) { const c = clouds[k]; R(c.x, c.y + 2, c.w, 2, cc); R(c.x + 2, c.y, c.w - 5, 2, cc); }
    const bcol = [mixC('#8fa0c4', '#1c2340', night), mixC('#7d8fb8', '#232a4c', night), mixC('#9aaccc', '#1a1f3a', night)];
    for (const b of SKYLINE) {
      if (b.x + b.w < win.x || b.x > win.x + win.w) continue;
      const by = win.y + win.h - b.h;
      R(b.x, by, b.w, b.h, weather === 'snow' ? mixC(bcol[b.c], '#e8eef4', 0.3) : bcol[b.c]);
      if (night > 0.4) for (let yy = by + 1; yy < win.y + win.h; yy += 2) for (let xx = b.x + 1; xx < b.x + b.w - 1; xx += 2) if (hash(xx, yy) < 0.3) P(xx, yy, '#f5d76e');
    }
    if (weather === 'rain') for (let k = 0; k < 7; k++) R(win.x + ((k * 5 + TIME * 22) % win.w), win.y + ((k * 7 + TIME * 60) % win.h), 1, 2, 'rgba(210,225,255,0.7)');
    if (weather === 'snow') for (let k = 0; k < 8; k++) P(win.x + ((k * 5 + Math.sin(TIME + k) * 2 + 40) % win.w), win.y + ((k * 7 + TIME * 6) % win.h), '#ffffff');
    g.restore();
  }
}
// The window views (sky gradient, clouds, skyline, rain) are ~200 rectangles; they change slowly, so they're
// repainted into a saved image 4 times a second (10 in rain or snow, which fall faster) and drawn from it.
let winCache = null;
function drawWindowsCached_() {
  const h = world.hour, night = 1 - daylight(h);
  if (!winCache) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const w of WINDOWS) { x0 = Math.min(x0, w.x); y0 = Math.min(y0, w.y); x1 = Math.max(x1, w.x + w.w); y1 = Math.max(y1, w.y + w.h); }
    x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); y1 = Math.ceil(y1);
    winCache = { cv: canvas((x1 - x0) * SS, (y1 - y0) * SS), x0, y0, w: x1 - x0, h: y1 - y0, t: -1e9, key: '' };
    winCache.ctx = winCache.cv.getContext('2d'); winCache.ctx.sceneCache = true;
  }
  const c = winCache, every = weather === 'rain' || weather === 'snow' ? 0.1 : 0.25, key = weather + '|' + SS;
  if (TIME - c.t >= every || c.key !== key) {
    c.t = TIME; c.key = key;
    const x = c.ctx, keep = g;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.cv.width, c.cv.height);
    x.setTransform(SS, 0, 0, SS, -c.x0 * SS, -c.y0 * SS); x.imageSmoothingEnabled = false;
    g = x; try { drawWindows(); } finally { g = keep; }
  }
  g.drawImage(c.cv, 0, 0, c.cv.width, c.cv.height, c.x0, c.y0, c.w, c.h);
  if (night < 0.95) for (const win of WINDOWS) lights.push({ x: win.x + win.w / 2, y: 6, r: 22, a: (1 - night) * 0.8 });   // every frame, as before
}
// who's at office px (x, y)? Of everyone whose sprite is under it (about a cell and a half from its middle; two for
// the big reindeer), the one whose middle is nearest, so a small poodle beside the reindeer can still be picked.
// Their user id, or their character id if they have none.
function pickAt_(x, y, tight) {   // tight: the phone's fit is rougher (it saw only 3 markers): only someone right under it
  let best = null, bd = Infinity;
  const near = (e, dy, r) => {
    if (!e.present || e.hidden || e.px < 0) return;
    if (tight) r *= 0.55;
    const d = Math.hypot(e.px + 4 - x, e.py + dy - y);
    if (d < r && d < bd) { bd = d; best = e; }
  };
  for (const w of workers) near(w, -2, 13);
  for (const x of EXTRAS) if (x.aim) for (const e of x.ents) near(e, x.aim[0], x.aim[1]);
  near(reindeer, -5, 18);
  for (const e of crew) near(e, 0, 12);   // the holiday elves
  near(santa, -3, 14);
  if (!best) return null;
  return best.v && best.v.uid ? baseUid_(best.v.uid) : charIdOf_(best);
}
// live Eastern time (frozen only when ?hour= is used), 12-hour like 3:16 (no am/pm); the colon blinks every second.
// Drawn on the screen canvas after the scene, in a system font, so it's sharp and readable across the room.
// The digits change once a second at most: they're drawn into a small canvas when they do, and that is reused.
let clockCache = { key: '', c: null };
function drawClockDigits_() {
  const h = world.hour, hh = Math.floor(h) % 12 || 12, mm = Math.floor((h % 1) * 60), colon = Math.floor(h * 3600) % 2 === 0;
  const cx = (OX + CLOCK.x) * scale, cy = (OY + CLOCK.y) * scale, bw = Math.ceil(CLOCK.w * scale), bh = Math.ceil(CLOCK.h * scale);
  const key = hh + ':' + mm + (colon ? 'c' : '') + '|' + bw + 'x' + bh;
  if (clockCache.key !== key) {
    const cc = clockCache.c && clockCache.c.width === bw && clockCache.c.height === bh ? clockCache.c : canvas(bw, bh);
    const k = cc.getContext('2d'); k.clearRect(0, 0, bw, bh);
    clockText_(k, hh, mm, colon, bw / 2, bh / 2, (CLOCK.h - 3) * scale);
    clockCache = { key, c: cc };
  }
  mctx.save(); mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.drawImage(clockCache.c, Math.round(cx - bw / 2), Math.round(cy - bh / 2));
  mctx.restore();
}
function clockText_(c, hh, mm, colon, cx, cy, ih) {
  c.save();
  c.font = `700 ${Math.round(ih * 0.95)}px Consolas, "Courier New", monospace`; c.textBaseline = 'middle';
  c.fillStyle = '#ff4a3a'; c.shadowColor = 'rgba(255,60,40,0.7)'; c.shadowBlur = scale * 1.5;
  const hs = String(hh), ms = String(mm).padStart(2, '0'), cw = c.measureText('0').width, gap = cw * 0.55;
  const total = cw * (hs.length + 2) + gap;   // fixed width per digit, so it doesn't jiggle as the minutes change
  let x = cx - total / 2;
  c.textAlign = 'center';
  for (const ch of hs) { c.fillText(ch, x + cw / 2, cy + scale * 0.5); x += cw; }
  if (colon) c.fillText(':', x + gap / 2, cy); x += gap;
  for (const ch of ms) { c.fillText(ch, x + cw / 2, cy + scale * 0.5); x += cw; }
  c.restore();
}

// ---------------------------------------------------------------- furniture drawing (row by row for depth)
function drawTableRow(t, r) {   // one row of the table's cached sprite (rows sort separately so people sit between them)
  const gl = t.grow ? t.grow[0] : 0, gr = t.grow ? t.grow[1] : 0, x = t.x0 * C8 - gl - 1, w = (t.x1 - t.x0 + 1) * C8 + gl + gr + 2;
  if (!t.cap) t.cap = capture_(x, t.y0 * C8 - 1, w, (t.y1 - t.y0 + 1) * C8 + 15, () => { for (let k = t.y0; k <= t.y1; k++) drawTableRowRaw_(t, k); });
  const y0 = r === t.y0 ? r * C8 - 1 : r * C8, y1 = r === t.y1 ? (r + 1) * C8 + 14 : (r + 1) * C8;
  blitCap_(t.cap, x, y0, w, y1 - y0);
  if (t.tinsel != null && CHRISTMAS) {
    const on = tinselOn_();
    if (t.capTinsel == null) t.capTinsel = on;   // baked just now, as it is
    else if (t.capTinsel !== on) { t.capTinsel = on; t.cap = null; }   // taken down (Dec 29): bake the table again without it
    if (on) drawTinselLights_(t, r);
  }
}
// ---------------------------------------------------------------- Christmas tinsel on the desk banks (with the tree)
// One line of red and green tinsel, twisted like a rope, down the length of each desk bank (the three islands, the two
// wall banks) and the bar table, at x = t.tinsel: the islands' clear centre strip, the wall banks' open strip beside the
// monitors. Little bulbs along it blink on and off slowly, each on its own beat. The tinsel is baked into the table's
// cached sprite; only the bulbs are drawn each frame (a few pixels per row). (2026-12-08)
const TINSEL_COLS = [['#d9302a', '#8e1c1c'], ['#2f8a46', '#1e6534']];   // [colour, its shade]
const tinselSpan_ = t => [t.y0 * C8 + 2, t.y1 * C8 + 6];   // under the top edge's highlight, to just above the front edge
const tinselOff_ = py => ((py / 3) | 0) % 2;   // the line wiggles a pixel side to side every 3 px
function drawTinselRow_(t, y) {
  const [a, b] = tinselSpan_(t), cx = t.tinsel;
  for (let py = Math.max(y, a); py <= Math.min(y + 7, b); py++) {
    const o = tinselOff_(py), k = (py >> 1) & 1;   // the two strands swap sides every 2 px: a twist
    P(cx - 1 + o, py, TINSEL_COLS[k][0]); P(cx + o, py, TINSEL_COLS[1 - k][py % 3 ? 0 : 1]);
    if ((py * 7 + cx) % 11 === 0) P(cx - 1 + o, py, '#ffffff');   // a glint of shiny tinsel now and then
  }
}
function tinselBulbs_(t) {   // [x, y, colour, beat offset], every 5 px, alternating sides
  if (t.bulbs) return t.bulbs;
  const [a, b] = tinselSpan_(t), out = [];
  for (let py = a + 2, k = 0; py <= b - 1; py += 5, k++) {
    const o = tinselOff_(py);
    out.push([k % 2 ? t.tinsel + 1 + o : t.tinsel - 2 + o, py, TREE_LIGHT_COLS[(k + t.x0) % TREE_LIGHT_COLS.length], hash(k, t.x0 + t.y0)]);
  }
  return (t.bulbs = out);
}
// ...and one little decoration on each of the four posts along the shelf racks (x 11, 21, 31, 41), left to right: a
// white star on a string, two candy canes, a green bow on a ribbon round the post, two candy canes (2026-12-08).
// [dx, dy] from the post's left edge / top; raw = no dark outline (the canes: an outline fills the gaps in their hooks).
const POST_PAL = { R: '#d9302a', W: '#f7f2ea', w: '#c8ccd2', G: '#2f8a46', g: '#1e6534', s: '#e8e2d8' };
const TWO_CANES = ['.WR.RW.', 'R.W.W.R', 'W.R.R.W', '..W.W..', '..R.R..', '..W.W..', '..R.R..', '..W.W..', '..R.R..', '..W.W..'];   // hooks facing out
const POST_DECOR = {
  11: [0, 2, ['...s...', '...s...', '...W...', '..WWw..', 'WWWWwww', '.WWWww.', '..WWw..', '.WW.ww.', '.W...w.']],   // white star on a string
  21: [0, 4, TWO_CANES, true],
  31: [-1, 5, ['GGGGGGGG', 'GG.gg.GG', 'GGGggGGG', 'GG.gg.GG', '...GG...', '..G..G..', '..G..G..']],                   // ribbon round the post, bow, tails
  41: [0, 4, TWO_CANES, true],
};
const POST_SPR = {};
function drawPostDecor_(x, top) {
  const cell = Math.round(x / C8), d = POST_DECOR[cell];
  if (!d) return;
  const [dx, dy, rows, raw] = d;
  if (raw) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (POST_PAL[row[i]]) P(x + 1 + dx + i, top + dy + j, POST_PAL[row[i]]); }); return; }
  if (!POST_SPR[cell]) POST_SPR[cell] = bakeRows(rows, POST_PAL);
  blit(POST_SPR[cell], x + 1 + dx, top + dy);
}
function drawTinselLights_(t, r) {
  for (const [x, y, c, ph] of tinselBulbs_(t)) {
    if (y < r * C8 || y >= (r + 1) * C8) continue;
    const on = (TIME / 2.6 + ph) % 1 < 0.55;   // slow: about 1.4 s on, 1.2 s off
    P(x, y, on ? c : shade(c, 0.45));
  }
}
// The conference table as a marker (AIM_MARKS[1]), pixel by pixel. Down through the laptop: the walnut rim (3), white
// top (4), laptop (10), white top (4), rim (3). Across it: phone (3), white (3), laptop (9), white (3), mug (3). The
// laptop sits between two chairs, so nothing dark is right above or below it.
function confTablePx_(t, x, y) {
  const x0 = t.x0 * C8, x1 = (t.x1 + 1) * C8, y0 = t.y0 * C8, y1 = (t.y1 + 1) * C8, [cx, cy] = AIM_MARKS[t.laptop];
  if (y < y0 + 3 || y >= y1 - 3 || x < x0 + 3 || x >= x1 - 3)   // the thick walnut edge, lit along the top
    return y === y0 ? '#8a5a38' : y === y1 - 1 || x === x0 || x === x1 - 1 ? '#553420' : AIM_DARK;
  const lx = x - (cx - 4.5), ly = y - (cy - 5);   // laptop: 9 x 10, top-left at (lx, ly) = 0
  if (lx >= 0 && lx < 9 && ly >= 0 && ly < 10) {
    if (ly === 0) return '#4a505c';                                       // the hinge, catching the light
    if (lx >= 3 && lx < 6 && ly >= 6 && ly < 9) return '#3e4450';         // trackpad
    return ly >= 1 && ly < 5 && (lx + ly) % 2 ? '#2b2f38' : '#323741';    // keys / body
  }
  if (x >= cx - 10.5 && x < cx - 7.5 && y >= cy - 3 && y < cy + 3) return y === cy - 3 ? '#4a505c' : (x === cx - 9.5 && y === cy + 1 ? '#5a7aa8' : '#2b2f38');   // a phone (a glint of screen)
  if (x >= cx + 7.5 && x < cx + 10.5 && y >= cy - 3 && y < cy + 2) return y === cy - 3 ? '#8a5a38' : (x === cx + 8.5 && y >= cy - 2 && y < cy + 1 ? '#3b2416' : '#6a4128');   // a mug of coffee
  return null;
}
// The round markers on the tables, pixel by pixel (office px, judged at the pixel's centre): a dark rim, a light ring,
// a dark middle, in widths 1:1:3 (x the module) from the outside in, which is what the phone looks for.
// Conference table (AIM_MARKS[1]): a speakerphone, charcoal with a light grey speaker ring and a tiny status light.
// Dining table (AIM_MARKS[3]): a walnut tray, cream liner, a little dark green plant in the middle.
function centerpiecePx_(i, x, y) {
  const [cx, cy] = AIM_MARKS[i], m = AIM_MOD, dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * AIM_MOD / AIM_MOD_Y[i], d = Math.hypot(dx, dy);
  if (d > 3.5 * m) return null;
  const phone = false, lit = dx + dy < -1.5 * m;   // light from the top-left windows (the conference table is its own marker now)
  if (d > 2.5 * m) return phone ? (lit ? '#4e5562' : d > 3.2 * m ? '#2a2e37' : '#3a404c') : (lit ? '#8a5a38' : d > 3.2 * m ? '#553420' : '#6a4128');   // body / tray rim
  if (d > 1.5 * m) return phone ? ((Math.round(dx) + Math.round(dy)) % 2 ? '#c4c8cf' : '#b8bcc4') : (lit ? '#f2e6cc' : '#e6d4b0');   // speaker grille / tray liner
  if (phone) {   // the middle: a dark display, two small lights off the centre lines
    if (Math.round(dx) === 2 && Math.round(dy) === -2) return '#3fbf6a';   // one small status light (off the centre lines)
    return d < 1.2 ? '#3a404c' : '#2b2f38';
  }
  const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;   // the plant: dark leaves, a few a shade lighter
  return d < 1.5 ? '#3d6e3f' : ['#2e5a33', '#264a2b', '#35633a'][h % 3];
}
function drawTableRowRaw_(t, r) {
  // grow = [left, right] extra px: the work islands are drawn a little wider than their grid cells (tighter aisles, like the real office)
  const gl = t.grow ? t.grow[0] : 0, gr = t.grow ? t.grow[1] : 0;
  const s = t.s, x = t.x0 * C8 - gl, w = (t.x1 - t.x0 + 1) * C8 + gl + gr, y = r * C8, first = r === t.y0, last = r === t.y1;
  R(x - 1, y - (first ? 1 : 0), w + 2, 8 + (first ? 1 : 0), OUT);
  R(x, y, w, 8, s.top);
  R(x + 1, y, 1, 8, shade(s.top, 1.03)); R(x + w - 2, y, 1, 8, shade(s.top, 0.95));   // soft light on the left, shade on the right
  R(x, y, 1, 8, s.frame); R(x + w - 1, y, 1, 8, s.frame);
  if (first) { R(x, y, w, 1, s.frame); R(x + 1, y + 1, w - 2, 1, '#fbf5ea'); }
  if (t.mid) R(x + gl + C8 + 2, y, C8 - 4, 8, shade(s.top, 0.96));   // centre strip stays over the middle cell
  if (t.laptop != null) {   // the conference table as a marker: only the part in this row
    for (let py = y; py < y + 8; py++) for (let px = x; px < x + w; px++) { const c = confTablePx_(t, px, py); if (c) P(px, py, c); }
  }
  if (t.inlay != null) {   // the round thing on this table (a point-and-pick marker): only the part in this row
    const [cx, cy] = AIM_MARKS[t.inlay], r = 3.5 * AIM_MOD;
    for (let py = Math.max(y, Math.floor(cy - r)); py < Math.min(y + 8, Math.ceil(cy + r)); py++)
      for (let px = Math.floor(cx - r); px < Math.ceil(cx + r); px++) { const c = centerpiecePx_(t.inlay, px, py); if (c) P(px, py, c); }
  }
  if (t.tinsel != null && tinselOn_()) drawTinselRow_(t, y);
  if (t.clutter && !CLASSIC) {   // exec L-desk arm: a paper stack and a pen cup
    R(x + 3, y + 2, 7, 5, OUT); R(x + 4, y + 3, 5, 3, '#ffffff'); R(x + 5, y + 4, 3, 1, '#c8ccd2'); R(x + 4, y + 5, 5, 1, '#e2e4ea');
    R(x + 13, y + 2, 4, 5, OUT); R(x + 14, y + 3, 2, 3, '#3a3f55'); P(x + 14, y + 2, '#d9453b'); P(x + 15, y + 1, '#3b6fd6');
  }
  if (last) {
    R(x + 1, y + 7, w - 2, 1, shade(s.top, 0.94));   // top's front edge in shade
    R(x - 1, y + 8, w + 2, 5, OUT); R(x, y + 8, w, 3, s.front); R(x, y + 8, w, 1, shade(s.front, 1.14)); R(x, y + 10, w, 1, shade(s.front, 0.86));
    if (w >= 20) for (let px = x + 8; px < x + w - 6; px += 16) { R(px, y + 9, 4, 1, shade(s.front, 0.8)); P(px + 1, y + 9, shade(s.front, 1.25)); }   // drawer pulls
    R(x, y + 11, 2, 3, s.legs); R(x + w - 2, y + 11, 2, 3, s.legs); R(x + 1, y + 11, 1, 3, shade(s.legs, 0.75)); R(x + w - 1, y + 11, 1, 3, shade(s.legs, 0.75));
    P(x - 1, y + 13, OUT); P(x + w, y + 13, OUT);
  }
}
const screenMode = s => { const o = s.owner; if (!o || !o.present) return 'off'; if (!atDesk(o)) return 'lock'; return o.pose === 'call' ? 'crm' : 'code'; };
const SCREEN = { off: '#141828', lock: '#22305a', code: '#1d2a4a', crm: '#dfe8f6' };
const CODE_C = ['#7fe0b0', '#f7c06a', '#7fa6f0', '#f08a7a', '#c8d0e8'];
const tri = (t, n) => n - Math.abs((t % (2 * n)) - n);
const typingNow = w => ((TIME * 0.55 + w.i * 0.71) % 3) < 2.2;
// monitor, keyboard and bits for one desk seat
function drawSeatKit(s) {
  const mode = screenMode(s), o = s.owner, blink = (TIME * 1.5 | 0) % 2;
  if (s.kind === 'desk' && (s.face === 'right' || s.face === 'left')) {
    const right = s.face === 'right', cx = (s.x + (right ? 1 : -1)) * C8, y = s.y * C8 + (s.dy || 0);
    const mx = right ? cx + 4 : cx + 1, kx = right ? cx + 1 : cx + 5;
    R(kx - 1, y + 1, 4, 7, OUT); R(kx, y + 2, 2, 5, '#d8dce4');
    const sx = right ? mx : mx + 1;      // screen column faces the person
    // [top, body height]: a normal monitor, or the product seat's two shorter ones stacked, clear of the desk edge
    for (const [top, h] of s.extraMon ? [[y - 8, 7], [y, 7]] : [[y - 4, 9]]) {
      const sh = h - 2, n = h === 9 ? 0 : (top >= y ? 3 : 0);
      R(mx - 1, top - 1, 5, h + 2, OUT); R(mx, top, 3, h, '#1e2130'); R(mx, top, 3, 1, '#3a3f55');
      R(sx, top + 1, 2, sh, SCREEN[mode]);
      if (mode === 'code') for (let k = 0; k < sh; k++) { const v = s.lines[(k + n) % 7]; if (v) P(sx + (k % 2), top + 1 + k, CODE_C[v]); }
      else if (mode === 'crm') { R(sx, top + 1, 2, 1, '#3b6fd6'); P(sx + (Math.floor(TIME * 2) % 2), top + 3 + (Math.floor(TIME / 1.5 + n) % (sh - 2)), '#22b573'); }
      else if (mode === 'lock') P(sx + (Math.floor(TIME * 2) % 2), top + 1 + Math.floor((TIME * 3) % sh), '#7fe0b0');
      else P(right ? mx + 2 : mx, top + h - 2, blink ? '#f5b93a' : '#5a4a20');
      R(mx, top + h + 1, 3, h === 9 ? 2 : 1, OUT); R(mx + 1, top + h + 1, 1, 1, '#1e2130');
    }
    if (mode !== 'off') lights.push({ x: right ? mx - 2 : mx + 4, y: y, r: 14, a: 0.85, c: mode === 'crm' ? '#c8d8ff' : '#6fa0ff' });
    if ((s.x * 7 + s.y) % 3 === 0) { const mg = right ? cx + 1 : cx + 5; box(mg, y - 3, 2, 2, ['#d9453b', '#f1e9d6', '#3b6fd6'][s.y % 3]); }
  } else if (s.face === 'up' && s.kind === 'desk') {   // L-desk corner: screen faces us over the person's shoulder
    const x = s.x * C8, y = (s.y - 1) * C8;
    R(x - 1, y - 5, 10, 9, OUT); R(x, y - 4, 8, 7, '#1e2130'); R(x, y - 4, 8, 1, '#3a3f55');
    const sx = x + 1, sy = y - 3;
    R(sx, sy, 6, 5, SCREEN[mode]);
    if (mode === 'code') for (let k = 0; k < 5; k++) { if (s.lines[k]) R(sx + (k % 2), sy + k, 2 + s.lines[k], 1, CODE_C[s.lines[k]]); }
    else if (mode === 'crm') { R(sx, sy, 6, 1, '#3b6fd6'); R(sx + 1, sy + 2 + (Math.floor(TIME / 1.5) % 3), 4, 1, '#22b573'); }
    else if (mode === 'lock') R(sx + Math.round(tri(TIME * 2 + s.x, 4)), sy + Math.round(tri(TIME * 1.6, 3)), 2, 2, '#7fe0b0');
    else P(x + 7, y + 2, blink ? '#f5b93a' : '#5a4a20');
    R(x + 3, y + 3, 2, 2, '#1e2130'); R(x + 1, y + 5, 6, 1, '#d8dce4');
    box((s.x + 1) * C8 + 2, y + 3, 3, 3, ['#d9453b', '#f1e9d6', '#3b6fd6'][s.x % 3]);   // mug on the corner
    if (mode !== 'off') lights.push({ x: x + 4, y: y + 4, r: 16, a: 0.85, c: mode === 'crm' ? '#c8d8ff' : '#6fa0ff' });
  } else if (s.face === 'down' && s.kind === 'desk') {   // office desk: monitor back beside the person, keyboard in front
    const y = (s.y + 1) * C8, mx = s.monX * C8;
    R(s.x * C8, y + 1, 7, 2, '#d8dce4'); R(s.x * C8 - 1, y, 9, 4, 'rgba(26,28,58,0.0)');
    box(mx + 1, y - 5, 6, 6, '#2a2f3a'); R(mx + 3, y + 1, 2, 2, '#2a2f3a');
    P(mx + 6, y - 4, mode === 'off' ? (blink ? '#f5b93a' : '#5a4a20') : '#7fe0b0');
    if (mode !== 'off') lights.push({ x: s.x * C8 + 4, y: y - 6, r: 14, a: 0.85, c: '#6fa0ff' });
    if (o && o.present && atDesk(o) && o.pose !== 'call') {
      const f = o.pose === 'type' && typingNow(o) ? (TIME * 9 + o.i | 0) % 2 : 0;
      R(s.x * C8 + 1, y + 1 + f, 2, 1, o.frames.skin); R(s.x * C8 + 5, y + 2 - f, 2, 1, o.frames.skin);
    }
  }
  // things on the table at meetings and lunch
  if ((s.kind === 'meet' || s.kind === 'lunch') && s.occ) {
    const off = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] }[s.face];
    const px = (s.x + off[0]) * C8 + 2, py = (s.y + off[1]) * C8 + 2;
    const onInlay = AIM_MARKS.some(([ix, iy], i) => AIM_KIND[i] === 'inlay' && Math.abs(px + 2 - ix) < 3.5 * AIM_MOD + 4 && Math.abs(py + 1.5 - iy) < 3.5 * AIM_MOD_Y[i] + 3.5);
    if (onInlay) return;   // nothing on a table's inlay (a point-and-pick marker)
    if (s.kind === 'lunch' && s.occ.role !== 'hr') { box(px, py, 4, 3, '#ffffff'); R(px + 1, py + 1, 2, 1, ['#e9a23a', '#7fd06a', '#d9453b'][s.y % 3]); }
    else { box(px, py, 4, 3, '#9aa4b0'); R(px, py, 4, 1, '#c8ccd2'); }
  }
}
// Desk monitors (and headsets) are dozens of tiny rectangles each, and only change a few times a second. Each
// frame we run the drawing code against a recorder (cheap: no canvas work), and only when the list of rectangles
// differs from last time do we paint it into a small saved canvas; otherwise we draw the saved one. Pixel-identical,
// and side effects like the screen glow (lights) still happen every frame. Cut ~600 fills a frame to ~40 draws.
const REC = { sceneCache: true, ops: [], fillStyle: '', fillRect(x, y, w, h) { this.ops.push(this.fillStyle, x, y, w, h); } };
function cachedOps_(holder, fn) {
  const keep = g; REC.ops = []; REC.fillStyle = ''; g = REC;
  try { fn(); } finally { g = keep; }
  const ops = REC.ops;
  if (!ops.length) return;
  let c = holder.opsCache, same = !!c && c.ss === SS && c.ops.length === ops.length;
  for (let i = 0; same && i < ops.length; i++) if (c.ops[i] !== ops[i]) same = false;
  if (!same) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < ops.length; i += 5) {
      x0 = Math.min(x0, ops[i + 1]); y0 = Math.min(y0, ops[i + 2]);
      x1 = Math.max(x1, ops[i + 1] + ops[i + 3]); y1 = Math.max(y1, ops[i + 2] + ops[i + 4]);
    }
    x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); y1 = Math.ceil(y1);
    const W = (x1 - x0) * SS, H = (y1 - y0) * SS;
    if (!c) c = holder.opsCache = { cv: canvas(W, H) };
    if (c.cv.width < W || c.cv.height < H) { c.cv.width = Math.max(c.cv.width, W); c.cv.height = Math.max(c.cv.height, H); }
    const x = c.cv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.cv.width, c.cv.height);
    x.setTransform(SS, 0, 0, SS, -x0 * SS, -y0 * SS);
    for (let i = 0; i < ops.length; i += 5) { x.fillStyle = ops[i]; x.fillRect(ops[i + 1], ops[i + 2], ops[i + 3], ops[i + 4]); }
    Object.assign(c, { ops, ss: SS, x0, y0, w: x1 - x0, h: y1 - y0 });   // a resize can change SS
  }
  g.drawImage(c.cv, 0, 0, c.w * SS, c.h * SS, c.x0, c.y0, c.w, c.h);
}
const CHAIR_CAPS = new Map();
function drawChair(s) {   // chairs come in a few kinds: each is drawn once and cached
  const face = s.occ && turnedLeft_(s.occ, s) ? 'left' : s.face;   // townhall: the chair turns with the person in it
  const key = [face, s.chair, s.kind, !!s.stool].join('|');
  let cap = CHAIR_CAPS.get(key);
  if (!cap) { const fs = Object.assign({}, s, { face }); cap = capture_(-5, -8, 18, 17, () => drawChairRaw_(fs, 0, 0)); CHAIR_CAPS.set(key, cap); }
  blitCap_(cap, -5, -8, 18, 17, s.x * C8 + (s.back || 0), s.y * C8 + (s.dy || 0));   // drawn at an offset (no save / translate / restore per chair)
}
function drawChairRaw_(s, x, y) {
  const c = s.chair, d = shade(c, 0.78), base = s.kind === 'desk' ? '#3e3833' : '#dacfbd';   // back = pulled out from a widened desk
  if (s.stool) {     // bar stool: round seat on a tall post with a foot ring
    R(x, y + 2, 8, 4, OUT); R(x + 1, y + 3, 6, 2, '#3e3833'); R(x + 1, y + 3, 6, 1, '#6a5e55');
    R(x + 3, y + 6, 2, 2, '#9aa4b0'); R(x + 1, y + 7, 6, 1, '#9aa4b0');
    return;
  }
  const hl = shade(c, 1.18), wheel = '#22252c';
  if (s.face === 'right' || s.face === 'left') {
    // the backrest sits 2 px behind the seat's back edge, so with someone in the chair it still shows as its own
    // piece behind them (flush, their back covered all but a 1 px grey sliver that read as a stripe on their back)
    const right = s.face === 'right', bx = right ? x - 3 : x + 8;
    R(x - 1, y + 3, 10, 4, OUT); R(x, y + 4, 8, 2, c); R(x, y + 4, 8, 1, hl); R(x, y + 5, 8, 1, d);   // seat
    R(bx - 1, y - 4, 5, 11, OUT); R(bx, y - 3, 3, 9, c); R(bx, y - 3, 1, 9, hl); R(bx + 2, y - 3, 1, 9, d); R(bx, y + 5, 3, 1, d);   // tall backrest
    R(x + 3, y + 6, 2, 1, base); R(x + 1, y + 7, 6, 1, base); P(x, y + 7, wheel); P(x + 7, y + 7, wheel);
  } else if (s.face === 'down') {
    box(x, y - 6, 8, 8, c); R(x, y - 6, 8, 1, hl); R(x, y - 6, 1, 7, hl); R(x + 7, y - 5, 1, 7, d); R(x, y + 1, 8, 1, d);
    R(x + 2, y - 4, 4, 1, shade(c, 0.9));   // stitching
  } else {
    box(x, y + 2, 8, 5, c); R(x, y + 2, 8, 1, hl); R(x, y + 6, 8, 1, d); R(x + 3, y + 7, 2, 1, base); P(x + 1, y + 7, wheel); P(x + 6, y + 7, wheel);
  }
}
const STATIC_PROPS = ['sidetable', 'credenza', 'bookcase', 'silver', 'storage', 'rack'];
function drawProp(p) {
  const [k, gx, gy, w, h] = p;
  if (STATIC_PROPS.includes(k)) {   // no animation: drawn once into a cached sprite
    const x0 = gx * C8 - 3, y0 = (gy + h) * C8 - Math.max(h * C8, 20) - 4, cw = w * C8 + 6, ch = (gy + h) * C8 + 3 - y0;
    if (!p.cap) p.cap = capture_(x0, y0, cw, ch, () => drawPropRaw_(p));
    blitCap_(p.cap, x0, y0, cw, ch);
    return;
  }
  drawPropRaw_(p);
}
// Secret QR where the silver storage unit used to be (3 x 3 cells under the right-wall desks), out only over lunch
// (12-1 pm Eastern; the rest of the day a desk-coloured storage cabinet stands in exactly its spot): scan it to open the
// player page (gm-user.html, via the short link u.html). Styled after the qr.svg design (rounded modules, rounded eyes)
// in the office colours, drawn from our own direct link as vector paths at the screen's resolution:
//  - a module with no dark neighbours is a dot; one neighbour rounds the far side; two at a corner round the opposite
//    corner; in a line or 3+ it stays square (so runs join into smooth strokes);
//  - eyes are a rounded square ring (radius 2.5 modules outside, 1.5 inside) with a round 3-module centre, dark like
//    a sleeping monitor, whose standby light blinks with theirs (a small dot off the centre lines, so scans still work).
// All modules go in one path and one fill, so neighbours join without seams. Drawn on the screen canvas after the
// scene, and anyone standing in front of it is drawn again.
// QR version 3-M of https://timberjones.github.io/u, one hex number per row (29 modules, top bit = left).
const SECRET_QR = '1fd7e37f 10539c41 1749125d 17526a5d 174c525d 1046b341 1fd5557f 001f3a00 16e2ae4b 0ab5e3f1 164f9db6 162b15c1 1a7a6a0c 132b5bc7 1159bb67 050356e2 0b7760ba 02a1592e 166be9f4 07aec874 0b42dffc 00132d1f 1fda5b5a 1050c51a 174d39f5 175830ba 1754cd25 1048115a 1fdaa3ca';
const QR_ROWS = SECRET_QR.split(' ').map(h => parseInt(h, 16)), QR_N = QR_ROWS.length, QR_Q = 2, QR_ALL = QR_N + QR_Q * 2;
const QR_COL = { bg: WHITE_DESK.top, dot: '#4f3626', eye: '#a4502a', eyeDot: SCREEN.off, frame: WHITE_DESK.frame };   // desk top, wood brown, rust, a sleeping screen, desk edge
const qrEye_ = (x, y) => (x < 7 && y < 7) || (x >= QR_N - 7 && y < 7) || (x < 7 && y >= QR_N - 7);
const qrOn_ = (x, y) => x >= 0 && y >= 0 && x < QR_N && y < QR_N && !qrEye_(x, y) && !!(QR_ROWS[y] & (1 << (QR_N - 1 - x)));
function qrRect_(q, x, y, w, h, tl, tr, br, bl) {   // rounded rect subpath, clockwise, corner radii per corner
  q.moveTo(x + tl, y); q.lineTo(x + w - tr, y); if (tr) q.arcTo(x + w, y, x + w, y + tr, tr);
  q.lineTo(x + w, y + h - br); if (br) q.arcTo(x + w, y + h, x + w - br, y + h, br);
  q.lineTo(x + bl, y + h); if (bl) q.arcTo(x, y + h, x, y + h - bl, bl);
  q.lineTo(x, y + tl); if (tl) q.arcTo(x, y, x + tl, y, tl);
  q.closePath();
}
const qrArt = {};   // size -> canvas
function secretArt_(S) {   // the QR with its 2-module border, S screen px square
  if (qrArt[S]) return qrArt[S];
  const c = canvas(S, S), q = c.getContext('2d'), p = S / QR_ALL, o = QR_Q * p, h = p / 2;
  q.fillStyle = QR_COL.bg; q.fillRect(0, 0, S, S);
  q.beginPath();
  for (let y = 0; y < QR_N; y++) for (let x = 0; x < QR_N; x++) {
    if (!qrOn_(x, y)) continue;
    const l = qrOn_(x - 1, y), r = qrOn_(x + 1, y), t = qrOn_(x, y - 1), b = qrOn_(x, y + 1), n = l + r + t + b, X = o + x * p, Y = o + y * p;
    if (!n) { q.moveTo(X + p, Y + h); q.arc(X + h, Y + h, h, 0, Math.PI * 2); continue; }
    if (n > 2 || (l && r) || (t && b)) { qrRect_(q, X, Y, p, p, 0, 0, 0, 0); continue; }
    if (n === 2) { qrRect_(q, X, Y, p, p, !t && !l ? h : 0, !t && !r ? h : 0, !b && !r ? h : 0, !b && !l ? h : 0); continue; }
    qrRect_(q, X, Y, p, p, r || b ? h : 0, l || b ? h : 0, l || t ? h : 0, r || t ? h : 0);   // one neighbour: round the far side
  }
  q.fillStyle = QR_COL.dot; q.fill();
  for (const [ex, ey] of [[0, 0], [QR_N - 7, 0], [0, QR_N - 7]]) {
    const X = o + ex * p, Y = o + ey * p;
    q.beginPath(); qrRect_(q, X, Y, 7 * p, 7 * p, 2.5 * p, 2.5 * p, 2.5 * p, 2.5 * p); qrRect_(q, X + p, Y + p, 5 * p, 5 * p, 1.5 * p, 1.5 * p, 1.5 * p, 1.5 * p);
    q.fillStyle = QR_COL.eye; q.fill('evenodd');
    q.beginPath(); q.arc(X + 3.5 * p, Y + 3.5 * p, 1.5 * p, 0, Math.PI * 2); q.fillStyle = QR_COL.eyeDot; q.fill();
  }
  return (qrArt[S] = c);
}
const ART_CELLS = { x: 45 * C8, y: 15 * C8, w: 3 * C8, h: 3 * C8 }, ART_SIZE = 26, ART_MIN = 72;   // the art's cells (art px, office coords); ~26 art px with its frame, never under 72 screen px
let artFix = null;   // small canvas to redraw people standing in front of the art
function drawArtCabinet_(c, ox, oy, S) {   // outside lunch: a white storage cabinet like the desks, in the QR's exact square
  const u = Math.max(1, Math.round(scale)), d = WHITE_DESK, fh = 3 * u, top = S - fh - u;   // u = one art px; fh = front face
  c.fillStyle = OUT; c.fillRect(ox, oy, S, S);
  c.fillStyle = d.top; c.fillRect(ox + u, oy + u, S - 2 * u, top - u);                                       // top
  c.fillStyle = d.frame; c.fillRect(ox + u, oy + u, S - 2 * u, u); c.fillRect(ox + u, oy + u, u, top - u); c.fillRect(ox + S - 2 * u, oy + u, u, top - u);   // edges
  c.fillStyle = '#fbf5ea'; c.fillRect(ox + 2 * u, oy + 2 * u, S - 4 * u, u);                                  // lit back edge
  c.fillStyle = shade(d.top, 0.94); c.fillRect(ox + 2 * u, oy + top - u, S - 4 * u, u);                      // front edge in shade
  c.fillStyle = d.front; c.fillRect(ox + u, oy + top, S - 2 * u, fh);                                          // doors
  c.fillStyle = shade(d.front, 1.14); c.fillRect(ox + u, oy + top, S - 2 * u, u);
  c.fillStyle = shade(d.front, 0.8); c.fillRect(ox + Math.round(S / 2) - Math.ceil(u / 2), oy + top, u, fh);   // door seam
  c.fillStyle = shade(d.front, 1.25);
  for (const hx of [Math.round(S / 2) - 3 * u, Math.round(S / 2) + 2 * u]) c.fillRect(ox + hx, oy + top + u, u, u);   // handles
  c.fillStyle = shade(d.top, 0.9);
  for (const [bx, by, bw, bh] of [[0.14, 0.2, 0.3, 0.26], [0.56, 0.3, 0.24, 0.2]]) c.fillRect(ox + Math.round(S * bx), oy + Math.round(top * by), Math.round(S * bw), Math.round(top * bh));   // a couple of paper trays on top
}
function drawSecretArt_() {
  // the QR fills a thin 2 px frame: ~ART_SIZE art px overall, but never under ART_MIN screen px (so on small windows
  // it grows past the cells); right edge on the right wall, centred on the cells vertically
  const A = ART_CELLS, size = Math.max(ART_MIN, Math.round(ART_SIZE * scale) - 4), outer = size + 4;
  const ox = Math.round((OX + A.x + A.w) * scale) - outer, oy = Math.round((OY + A.y + A.h / 2) * scale - outer / 2), x = ox + 2, y = oy + 2;
  const c = mctx;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
  c.fillStyle = 'rgba(40,20,8,0.28)'; c.fillRect(ox, oy + Math.round(scale), outer, outer);   // shadow (straight down: it's on the wall)
  {   // the QR, all day (2026-11-27; it used to show only over lunch, a storage cabinet the rest of the day)
    c.fillStyle = QR_COL.frame; c.fillRect(ox, oy, outer, outer);                              // frame: desk-edge brown
    c.drawImage(secretArt_(size), x, y);
    const p = size / QR_ALL, blink = (TIME * 1.5 | 0) % 2;   // the eyes' standby lights, in step with the sleeping monitors
    c.fillStyle = blink ? '#f5b93a' : '#5a4a20';
    for (const [ex, ey] of [[0, 0], [QR_N - 7, 0], [0, QR_N - 7]]) { c.beginPath(); c.arc(x + (QR_Q + ex + 4.3) * p, y + (QR_Q + ey + 4.3) * p, 0.32 * p, 0, Math.PI * 2); c.fill(); }
  }
  const art = { x: ox / scale - OX, y: oy / scale - OY, w: outer / scale };   // where it landed, in art px
  const dark = darkAt_(art.x + art.w / 2, art.y + art.w / 2);   // drawn after the lighting: dim it with the room (at night, the townhall)
  if (dark > 0.01) { c.fillStyle = `rgba(10,12,40,${dark.toFixed(3)})`; c.fillRect(ox, oy, outer, outer + Math.round(scale)); }
  c.restore();
  // people / dogs in front of it: draw them again over the art (same sprites, clipped to its spot)
  const r = { x: Math.floor(art.x) - 3, y: Math.floor(art.y) - 3, w: Math.ceil(art.w) + 7, h: Math.ceil(art.w) + 7 };
  const hit = e => e.present && !e.hidden && e.px + 12 > r.x && e.px - 3 < r.x + r.w && e.py + 9 > r.y && e.py - 12 < r.y + r.h && e.py + 8 > art.y + 2;
  const front = workers.filter(hit).map(w => [w, w.isDog ? drawDog : drawPerson]);
  for (const x of EXTRAS) for (const e of x.ents) if (hit(e)) front.push([e, x.draw]);
  if (hit(reindeer)) front.push([reindeer, drawReindeer]);
  if (hit(santa)) front.push([santa, drawSanta]);
  for (const e of crew) if (hit(e)) front.push([e, drawCrewElf]);
  for (const m of mice) if (hit(m)) front.push([m, drawMouse]);
  if (!front.length) return;
  front.sort((a, b) => a[0].py - b[0].py);
  if (!artFix) artFix = canvas(1, 1);
  artFix.width = r.w * SS; artFix.height = r.h * SS;
  const save = [g, sceneCtx], fx = artFix.getContext('2d');
  g = sceneCtx = fx; fx.setTransform(SS, 0, 0, SS, -r.x * SS, -r.y * SS); fx.imageSmoothingEnabled = false;
  for (const [e, draw] of front) draw(e);
  if (dark > 0.01) { fx.setTransform(1, 0, 0, 1, 0, 0); fx.globalCompositeOperation = 'source-atop'; fx.fillStyle = `rgba(10,12,40,${dark.toFixed(3)})`; fx.fillRect(0, 0, artFix.width, artFix.height); fx.globalCompositeOperation = 'source-over'; }   // dimmed like the box
  [g, sceneCtx] = save;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
  c.drawImage(artFix, Math.round((OX + r.x) * scale), Math.round((OY + r.y) * scale), r.w * scale, r.h * scale);
  c.restore();
}
function drawPropRaw_(p) {
  const [k, gx, gy, w, h] = p, x = gx * C8, y = gy * C8, bottom = (gy + h) * C8;
  switch (k) {
    case 'post': blit(SPR.post, x + 1, bottom - 22); if (postDecorOn_()) drawPostDecor_(x, bottom - 22); break;
    case 'coat': blit(SPR.coat, x, bottom - 18); break;
    case 'shelf': blit(SPR.shelf, x, bottom - 18); break;
    case 'cabinets': blit(SPR.cabinets, x, bottom - 34); break;
    case 'sidetable': {   // round wicker side table with a little plant-free book stack
      R(x + 3, y - 1, 10, 9, OUT); R(x + 2, y, 12, 7, OUT);
      R(x + 4, y, 8, 7, '#d8c49a'); R(x + 3, y + 1, 10, 5, '#d8c49a'); R(x + 4, y + 1, 8, 1, '#e8d8b0');
      for (let i = 0; i < 4; i++) R(x + 4 + i * 2, y + 3, 1, 3, '#b8a070');
      R(x + 6, y - 2, 5, 2, '#3b6fd6'); R(x + 6, y - 3, 4, 1, '#f1e9d6');
      break;
    }
    case 'cooler': {
      blit(SPR.cooler, x, bottom - 20);
      if (spotUser('water', 0)) for (let k = 0; k < 3; k++) { const ph = (TIME * 1.5 + k * 0.33) % 1; P(x + 2 + k, bottom - 14 - ph * 5, '#ffffff'); }
      break;
    }
    case 'island': blit(SPR.island, x, y); drawDonutBox_(x + 1, y + 8); break;
    case 'counterV': {
      const top = y - 2;
      blit(SPR.counterV, x, top);
      if (spotUser('micro', 0)) { R(x + 1, top + 2, 4, 4, (TIME * 4 | 0) % 2 ? '#f5d76e' : '#e8b84e'); lights.push({ x: x + 4, y: top + 4, r: 10, a: 0.7, c: '#ffe08a' }); }
      if (spotUser('sink', 0) || spotUser('sink', 1)) { const f = (TIME * 8 | 0) % 2; P(x + 2, top + 14 + f, '#bfe6ff'); P(x + 3, top + 16, '#bfe6ff'); P(x + 2, top + 18 - f, '#bfe6ff'); }
      break;
    }
    case 'coffee': {
      blit(SPR.coffee, x, bottom - 18);
      if (spotUser('coffee', 0) || spotUser('coffee', 1)) {
        box(x + 6, bottom - 11, 3, 2, '#f6f8fb');
        for (let j = 0; j < 2; j++) { const ph = (TIME * 1.2 + j * 0.5) % 1; g.globalAlpha = 1 - ph; P(x + 7 + j, bottom - 13 - ph * 6, '#ffffff'); g.globalAlpha = 1; }
      }
      break;
    }
    case 'fridge': {
      blit(SPR.fridge, x, bottom - 24);
      if (spotUser('fridge', 0)) { R(x + 1, y - 7, 11, 14, '#fff6c8'); R(x + 1, y - 2, 11, 1, '#d8d0a0'); R(x + 3, y - 5, 2, 3, '#d9453b'); R(x + 7, y, 3, 3, '#22b573'); lights.push({ x: x + 7, y, r: 12, a: 0.8, c: '#fff0b0' }); }
      break;
    }
    case 'credenza': {
      R(x - 1, y + 1, w * C8 + 2, 8, OUT); R(x, y + 2, w * C8, 3, '#f1e9da'); R(x, y + 5, w * C8, 3, '#ddd2bf');
      for (let i = 0; i < w; i++) { R(x + i * C8 + 3, y + 6, 2, 1, '#9aa4b0'); if ((gx + i) % 2) R(x + i * C8 + 1, y, 5, 2, ['#3b6fd6', '#d9453b', '#e9c46a'][i % 3]); }
      break;
    }
    case 'bookcase': {   // seen from above against the bottom wall: white tops, unit seams, a few things on top
      const cw = w * C8, top = bottom - 5;   // shallow: half the depth of a cell-and-a-bit
      R(x - 1, top - 1, cw + 2, 6, OUT); R(x, top, cw, 5, '#f1e9da'); R(x, top, cw, 1, '#ffffff'); R(x, bottom - 1, cw, 1, '#e2e2dc');
      for (let px = x + 16; px < x + cw; px += 16) R(px, top + 1, 1, 4, '#d0d0ca');
      for (let k = 0; k < w; k += 3) { const h = hash(gx + k, 27); if (h < 0.5) R(x + k * C8 + 3, top + 1, 4, 2, ['#c8b48a', '#3b6fd6', '#f1e9d6', '#9aa4b0'][(h * 8 | 0) % 4]); }
      break;
    }
    case 'silver': break;   // nothing in the scene: drawSecretArt_ paints the QR art over these cells
    case 'storage': {   // black storage cabinet against the wall
      if (h > w) {   // against the left wall, doors facing right: its top, the door seam and handles on the right, its front end
        const top = bottom - 22, end = bottom - 6;
        R(x - 1, top - 1, 9, bottom - top + 1, OUT); R(x, top, 7, end - top, '#3d3632'); R(x, top, 7, 1, '#544a43'); R(x, top, 1, end - top, '#544a43');
        R(x + 6, top + 1, 1, end - top - 1, '#231d1a'); R(x + 7, top, 1, end - top, '#3a3e4a');   // door edge, lit door face
        const mid = Math.round((top + end) / 2); R(x + 7, mid - 4, 1, 3, '#9aa4b0'); R(x + 7, mid + 1, 1, 3, '#9aa4b0');   // handles
        R(x, end, 8, 6, '#332d2a'); R(x, end, 8, 1, '#231d1a');                                       // front end
        R(x + 1, top + 2, 4, 5, '#c8b48a'); R(x + 1, top + 9, 4, 3, '#3b6fd6');                       // boxes on top
        break;
      }
      const top = bottom - 18, cw = w * C8;
      R(x - 1, top - 1, cw + 2, 19, OUT); R(x, top, cw, 17, '#332d2a'); R(x, top, cw, 4, '#3d3632'); R(x, top, cw, 1, '#544a43'); R(x, top + 4, cw, 1, '#231d1a');
      R(x + 1, top + 6, 1, 10, '#3a3e4a'); R(x + cw / 2 + 1, top + 6, 1, 10, '#3a3e4a');   // lit door edges
      R(x + cw / 2, top + 5, 1, 12, '#231d1a'); R(x + cw / 2 - 2, top + 9, 1, 3, '#9aa4b0'); R(x + cw / 2 + 2, top + 9, 1, 3, '#9aa4b0');
      R(x + 2, top + 1, 5, 2, '#c8b48a'); R(x + 9, top + 1, 4, 2, '#3b6fd6');   // boxes on top
      break;
    }
    case 'rack': {   // thin dark grey metal shelf rack between pillars: acts like a low wall
      const x1 = x + w * C8, top = bottom - 14;
      R(x - 1, top - 1, w * C8 + 2, 15, OUT); R(x, top, w * C8, 13, '#544b45');
      R(x, top, w * C8, 1, '#62584f');
      for (const sy of [top + 4, top + 9]) { R(x, sy, w * C8, 1, '#857a6f'); R(x, sy + 1, w * C8, 1, '#3f3732'); }
      for (let px = x; px < x1; px += 3) {
        const h1 = hash(px, 1), h2 = hash(px, 2);
        const book = (by, c, tall) => { R(px, by + 3 - tall, 2, tall, c); P(px, by + 3 - tall, shade(c, 1.25)); R(px + 1, by + 3 - tall, 1, tall, shade(c, 0.8)); };
        if (h1 < 0.55) book(top + 1, ['#3b6fd6', '#d9453b', '#e9c46a', '#f1e9d6', '#2f9a8a', '#c8b48a'][(h1 * 60 | 0) % 6], (h1 * 97 | 0) % 3 ? 3 : 2);
        if (h2 < 0.5) book(top + 6, ['#c8b48a', '#f1e9d6', '#9aa4b0', '#ec8f2b', '#3a3f55'][(h2 * 50 | 0) % 5], (h2 * 89 | 0) % 3 ? 3 : 2);
      }
      for (let px = x; px <= x1 - 1; px += 24) R(px, top, 1, 13, '#70665d');
      R(x, bottom - 1, w * C8, 1, '#342d29');
      break;
    }
  }
}
// solid office wall along row 8 with sliding patio-style glass double doors (they slide open as people come near)
const doorOpen = GLASS_DOORS.map(() => 0);
let wallStrip = null;
function wallFace_(x0, x1, y0, h) {   // painted wall face: soft panel seams + a faint texture, wood baseboard at the foot
  R(x0, y0, x1 - x0, h, '#efe6d5');
  R(x0, y0, x1 - x0, 1, '#f6eee0'); R(x0, y0 + h - 3, x1 - x0, 1, '#ddd0b9');   // soft light at the top, shade above the baseboard
  for (let xx = x0 + 23; xx < x1; xx += 24) R(xx, y0, 1, h - 2, '#e2d6c1');
  R(x0, y0 + h - 2, x1 - x0, 2, '#a86b3a'); R(x0, y0 + h - 2, x1 - x0, 1, '#c98d55');
}
function drawWall() {
  const y = 8 * C8;
  if (!wallStrip) wallStrip = capture_(48, y - 8, GX * C8 - 48, 15, () => {
    R(48, y - 8, GX * C8 - 48, 15, OUT);
    R(48, y - 7, GX * C8 - 48, 1, '#ffffff'); R(48, y - 6, GX * C8 - 48, 1, '#dccfb9');   // top of the wall
    wallFace_(48, GX * C8, y - 5, 9);
    R(48, y + 4, GX * C8 - 48, 2, '#7a4e2a');                                             // baseboard's shadowed lip
  });
  const seg = (x0, x1) => blitCap_(wallStrip, x0, y - 8, x1 - x0, 15);
  let x = 48;
  GLASS_DOORS.forEach(([a, b], i) => {
    const dx = a * C8, dw = (b - a + 1) * C8, half = dw / 2;
    if (dx > x) seg(x, dx);
    // patio door: the right panel is fixed, the left panel slides right over it, opening the left half
    const o = doorOpen[i], mx = Math.round(dx + o * (half - 1));   // moving panel's left edge
    // frame only: the opening itself stays clear, so the real floor (and anyone just behind the door) shows through
    R(dx - 1, y - 8, dw + 2, 1, '#2b2f3a'); R(dx - 1, y - 8, 1, 15, '#2b2f3a'); R(dx + dw, y - 8, 1, 15, '#2b2f3a');
    const pane = (px, glare) => {
      g.fillStyle = 'rgba(205,238,250,0.55)'; g.fillRect(px, y - 7, half, 13);
      R(px, y - 7, 1, 13, '#2b2f3a'); R(px + half - 1, y - 7, 1, 13, '#2b2f3a');
      g.fillStyle = 'rgba(255,255,255,0.55)';
      if (glare) { g.fillRect(px + 3, y - 2, 1, 3); g.fillRect(px + 4, y - 5, 1, 3); }
    };
    pane(dx + half, true);                                // fixed panel
    pane(mx, o < 0.6);                                    // sliding panel, in front of the fixed one when open
    R(mx + 2, y - 2, 1, 3, '#9aa4b0');                    // handle on the sliding panel (its open edge)
    R(dx, y + 5, dw, 1, '#3e3833');
    x = (b + 1) * C8;
  });
  if (x < GX * C8) seg(x, GX * C8);
}

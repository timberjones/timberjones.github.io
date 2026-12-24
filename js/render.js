'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).render = '4afeb089';
// GM Office: Drawing the people, lighting, speech bubbles, Scale2x smoothing, and the frame (draw list + step).

// ---------------------------------------------------------------- people drawing
function drawPerson(w) {
  if (w.hidden) return;
  if (!w.frames) { if (!w.v || !w.v.look) return; w.frames = w.v.frames = framesFor_(w.v.look); }   // overflow: built on first appearance
  const X = snap(w.px), Y = snap(w.py), F = w.frames;   // half-pixel positions when supersampling
  let sx = X - 2;
  let c, sy, view;
  if (w.seated) {
    const s = w.sitAt, busy = (w.pose === 'type' && typingNow(w)) || w.pose === 'eat';
    const face = turnedLeft_(w, s) ? 'left' : s.face;   // townhall: turned toward the left wall
    if (face !== s.face) sx += 2;   // the left-facing sprite's body sits 2 px further left in its frame than the right-facing one
    const f = busy ? ((TIME * (w.pose === 'eat' ? 2 : 9) + w.i) | 0) % 2 : 0;
    if (face === 'right' || face === 'left') { c = F[(face === 'right' ? 'sitRight' : 'sitLeft') + (f ? 'B' : 'A')]; sy = Y - 7 + (s.dy || 0); view = face; sx += s.back || 0; }   // sit back from a widened desk
    else if (face === 'down') { c = F.sitDown; sy = Y - 3; view = 'down'; }
    else { c = f ? F.sitUpB : F.sitUpA; sy = Y - 5; view = 'up'; }
  } else {
    let k = w.pose === 'walk' ? ['', 'A', '', 'B'][Math.floor(w.walkT * 7) % 4] : '';
    if ((w.dir === 'left' || w.dir === 'right') && k === 'B') k = 'A';
    c = F[w.dir + k]; sy = Y - 8; view = w.dir;
    if (w.pose === 'dance') {   // the party: side to side on the beat, a little hop, now and then a turn
      const beat = TIME * 3.2 + w.i * 0.7, b = Math.floor(beat), bar = Math.floor(beat / 8) % 4;
      const d = bar === 1 ? 'left' : bar === 3 ? 'right' : 'down';
      c = F[d + (d === 'down' ? ['A', '', 'B', ''][b % 4] : b % 2 ? 'A' : '')] || F[d]; view = d;
      sx += [0, 1, 0, -1][b % 4]; sy = Y - 8 - (b % 2 ? 0 : 1);
    }
  }
  if (w.mini) {   // a clone: Mini-Me
    if (!CLASSIC && !w.seated) groundShadow_(X + 4, Y + 8, 3);
    blitMini_(c, sx, sy);
    const hh = c.lo ? c.lo.height / (c.lo.art || 1) : c.height / (c.art || 1);
    w.headX = sx + 6; w.headTop = sy + 1 + hh / 2;
    return;
  }
  if (!CLASSIC && !w.seated) groundShadow_(X + 4, Y + 8, 5);
  blit(c, sx, sy);
  w.headX = sx + 6; w.headTop = sy + 1;
  if (w.headset) cachedOps_(w.hsCache || (w.hsCache = {}), () => drawHeadset(sx, sy + 1, view));
  if (w === janitor) { drawHeadphones_(sx, sy + 1, view, w.phones); if (w.mop) drawMop_(w, sx, sy, view); }
  if (w.angryUntil > TIME) drawAngry_(sx, sy, view);
  if (w.stareUntil > TIME) stares.push([sx, sy, view, STARE_SECS - (w.stareUntil - TIME)]);   // drawn over everyone (see drawScene)
  if (w.jug && !w.seated) {   // big blue water jug
    const jx = w.dir === 'left' ? sx - 3 : w.dir === 'down' ? sx + 3 : sx + 9, jy = sy + 6;
    R(jx - 1, jy - 1, 7, 10, OUT); R(jx, jy + 2, 5, 7, '#7fb8e8'); R(jx + 1, jy, 3, 2, '#3b6fd6');
    R(jx + 1, jy + 3, 1, 4, '#d8ecfa'); R(jx, jy + 5, 5, 1, '#5d9ad6');
  }
  if (w.bag && !w.seated) { const bx = sx + (w.dir === 'left' ? -1 : 9), by = sy + 10; R(bx - 1, by - 1, 6, 7, OUT); R(bx, by, 4, 5, '#c8a070'); R(bx, by, 4, 1, '#a8804a'); P(bx + 1, by + 2, '#d9453b'); }   // paper food bag
}
function drawAngry_(sx, sy, view) {   // red in the face, and a pulsing cartoon anger mark beside the head (the bubble is above it)
  g.fillStyle = 'rgba(217,40,30,0.55)';
  if (view === 'left') g.fillRect(sx + 1, sy + 4, 5, 4);
  else if (view === 'right') g.fillRect(sx + 6, sy + 4, 5, 4);
  else if (view === 'down') g.fillRect(sx + 3, sy + 4, 6, 4);   // seen from behind ('up'): no face to flush
  const big = (TIME * 4 | 0) % 2, red = '#d9453b';
  const x = view === 'right' ? sx - 4 - big : sx + 11, y = sy + 1 - big;   // on the side away from the face
  const mark = big ? ['.X.X.', 'XX.XX', '.....', 'XX.XX', '.X.X.'] : ['X.X', '...', 'X.X'];
  mark.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === 'X') P(x + i, y + j, red); });
}
// Watching someone work: comically big round eyes behind the glasses, wide and curious (no frown: observing, not
// bossing). They pop with a little overshoot, hold, and shrink back at the end. t = seconds since the stare began.
const stares = [];
function drawStare_(sx, sy, view, t) {
  if (view === 'up') return;   // seen from behind
  const k = t < 0.18 ? t / 0.18 * 1.25 : t < 0.32 ? 1.25 - (t - 0.18) / 0.14 * 0.25 : t > STARE_SECS - 0.25 ? Math.max(0, (STARE_SECS - t) / 0.25) : 1;
  if (k <= 0) return;
  const q = 1 / SS, sn = v => Math.round(v * SS) / SS;   // crisp: whole scene pixels, no anti-aliased edges
  const r = 3.2 * k, look = view === 'right' ? 1 : view === 'left' ? -1 : 0;
  const eyes = view === 'down' ? [sx + 2.5, sx + 9.5] : [view === 'right' ? sx + 10.5 : sx + 1.5];
  const cy = sn(sy + 6.5);
  const disc = (cx, y0, rad, c) => {
    g.fillStyle = c;
    for (let y = -rad; y < rad; y += q) { const hw = sn(Math.sqrt(Math.max(0, rad * rad - (y + q / 2) * (y + q / 2)))); if (hw > 0) g.fillRect(cx - hw, sn(y0 + y), hw * 2, q); }
  };
  for (const ex of eyes) {
    const cx = sn(ex);
    disc(cx, cy, r + 0.75, '#8a91a3');   // glasses rim
    disc(cx, cy, r, '#fdfcf6');
    const px = sn(cx + look * r * 0.35), pr = Math.max(0.75, r * 0.42);   // big round pupils: interested
    disc(px, cy, pr, '#1f1820');
    g.fillStyle = '#ffffff'; g.fillRect(sn(px - pr * 0.45), sn(cy - pr * 0.55), q, q);   // glint
  }
}
function groundShadow_(cx, cy, rx) {   // soft oval shadow at the feet (light comes from the top-left)
  g.fillStyle = 'rgba(40,20,8,0.22)';
  g.beginPath(); g.ellipse(cx + 1, cy, rx, rx * 0.4, 0, 0, Math.PI * 2); g.fill();
}
function drawHeadset(sx, ht, view) {
  const B = '#2a2238', M = '#55608a';
  if (view === 'right' || view === 'left') {
    const fx = x => view === 'right' ? sx + x : sx + 11 - x;
    for (let j = 0; j < 4; j++) P(fx(5), ht + j, B);
    R(Math.min(fx(4), fx(5)), ht + 4, 2, 2, B);
    for (let i = 6; i <= 9; i++) P(fx(i), ht + 6, M);
    P(fx(10), ht + 6, '#d9453b');
  } else {
    R(sx + 2, ht, 8, 1, B); R(sx, ht + 4, 2, 2, B); R(sx + 10, ht + 4, 2, 2, B);
    if (view === 'down') { P(sx + 10, ht + 6, M); P(sx + 9, ht + 7, M); P(sx + 8, ht + 7, '#d9453b'); }
  }
}
function drawBubble(w) {
  const b = w.bubble, ic = ICONS[b.icon] || ICONS.dots;
  const bx = Math.round(w.headX - 6), by = Math.round(w.headTop - 13);
  R(bx + 1, by, 10, 1, OUT); R(bx + 1, by + 9, 10, 1, OUT); R(bx, by + 1, 1, 8, OUT); R(bx + 11, by + 1, 1, 8, OUT);
  R(bx + 1, by + 1, 10, 8, '#ffffff'); R(bx + 1, by + 8, 10, 1, '#dfe4ee');
  R(bx + 5, by + 9, 2, 1, '#ffffff'); P(bx + 4, by + 10, OUT); P(bx + 5, by + 10, '#ffffff'); P(bx + 6, by + 10, OUT); P(bx + 5, by + 11, OUT);
  const rows = b.icon === 'dots' ? [0, 0, [0, 16, 20, 21][1 + (TIME * 3 | 0) % 3], 0, 0] : ic.r;
  g.fillStyle = ic.c;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (rows[j] & (16 >> i)) g.fillRect(bx + 3 + i, by + 2 + j, 1, 1);
}
function drawHeadphones_(sx, ht, view, on) {   // the janitor's big over-ear headphones: on his head, or down around his neck
  const B = '#2a2238', C = '#d9453b', Hi = '#f08070';
  if (view === 'right' || view === 'left') {
    const fx = x => view === 'right' ? sx + x : sx + 11 - x, l = Math.min(fx(4), fx(6));
    if (on) { R(Math.min(fx(3), fx(7)), ht - 1, 5, 1, B); R(fx(5), ht, 1, 2, B); R(l, ht + 2, 3, 3, C); P(fx(5), ht + 3, Hi); }
    else { R(l, ht + 7, 3, 2, C); R(Math.min(fx(3), fx(7)), ht + 8, 5, 1, B); }
  } else if (on) {
    R(sx + 2, ht - 1, 8, 1, B); P(sx + 1, ht, B); P(sx + 10, ht, B);
    R(sx, ht + 2, 2, 3, C); R(sx + 10, ht + 2, 2, 3, C);
    if (view === 'down') { P(sx, ht + 2, Hi); P(sx + 11, ht + 2, Hi); }
  } else { R(sx + 2, ht + 8, 8, 1, B); R(sx + 1, ht + 7, 2, 2, C); R(sx + 9, ht + 7, 2, 2, C); }
}
function drawMop_(w, sx, sy, view) {   // a wooden handle from his hands to the floor, the mop head swishing side to side while he mops
  const sw = w.mopping ? Math.round(Math.sin(TIME * 7) * 2) : 0;
  const [hx, hy, fx, fy] = view === 'right' ? [sx + 8, sy + 10, sx + 13, sy + 15] : view === 'left' ? [sx + 3, sy + 10, sx - 2, sy + 15]
    : view === 'down' ? [sx + 10, sy + 10, sx + 11, sy + 17] : [sx + 10, sy + 8, sx + 11, sy + 14];
  const ex = fx + sw, n = Math.max(Math.abs(ex - hx), Math.abs(fy - hy));
  for (let k = 0; k <= n; k++) {   // a light aluminium handle with a dark edge, so it shows on the wood floor
    const x = Math.round(hx + (ex - hx) * k / n), y = Math.round(hy + (fy - hy) * k / n);
    P(x + 1, y, OUT); P(x, y, '#e4e8ee');
  }
  R(ex - 3, fy, 6, 3, OUT); R(ex - 2, fy, 4, 2, '#ece6d4'); R(ex - 2, fy + 1, 4, 1, '#bdb6a2');
}

// ---------------------------------------------------------------- lighting
let lights = [];
const lc = { c: null, x: null };
// daylight through the top windows: a soft pool slanting down-right across each office floor
let winLight = null;
function drawWindowLight_() {
  const sun = daylight(world.hour) * ({ sun: 1, cloud: 0.45, rain: 0.25, snow: 0.6 }[weather] || 0.5);
  if (sun < 0.05) return;
  if (!winLight) {   // drawn once at full strength, then faded with globalAlpha
    winLight = canvas(GX * C8, 48); const x = winLight.getContext('2d');
    WINDOWS.forEach((wn, i) => {
      const xmax = i < DIVIDERS.length ? DIVIDERS[i] * C8 + 2 : GX * C8;
      for (let y = 0; y < 44; y++) {
        const x0 = wn.x + y * 0.35, x1 = Math.min(xmax, x0 + wn.w);
        x.fillStyle = `rgba(255,236,190,${(0.16 * (1 - y / 44)).toFixed(3)})`; x.fillRect(x0, y, x1 - x0, 1);
      }
    });
  }
  g.globalAlpha = sun; g.drawImage(winLight, 0, 0); g.globalAlpha = 1;
}
// Townhall: the office lights dim (fading over a few seconds) for the slides projected on the left wall behind the
// presenters; the screen glows and lights them up
let thDim = 0;
const PROJ_SCREEN = { x: 46, y0: 10 * C8 + 4, y1: 17 * C8 };   // on the left wall (office pixels), behind the CEO / COO / CFO
function projector_() {
  const a = thDim, mid = (PROJ_SCREEN.y0 + PROJ_SCREEN.y1) / 2;
  for (const y of [PROJ_SCREEN.y0 + 8, mid, PROJ_SCREEN.y1 - 8]) lights.push({ x: PROJ_SCREEN.x + 8, y, r: 30, a: 0.9 * a });   // no colour haze: it would spill outside the wall
}
function drawScreen_() {   // drawn over the dimming: bright, with a slide that changes every 20 seconds
  const slide = (TIME / 20 | 0) % 4, h = PROJ_SCREEN.y1 - PROJ_SCREEN.y0;
  g.globalAlpha = thDim;
  R(PROJ_SCREEN.x - 1, PROJ_SCREEN.y0 - 1, 3, h + 2, '#9aa4b0'); R(PROJ_SCREEN.x, PROJ_SCREEN.y0, 2, h, '#f4f8ff');
  R(PROJ_SCREEN.x, PROJ_SCREEN.y0 + 3, 2, 4, '#22b573');   // the title bar, then a chart / bullet points / a photo
  if (slide === 1) for (let k = 0; k < 4; k++) R(PROJ_SCREEN.x, PROJ_SCREEN.y0 + 12 + k * 9, 1 + (k % 2), 5, ['#2f6fd0', '#ec8f2b', '#22b573', '#d9453b'][k]);
  else if (slide === 2) for (let y = PROJ_SCREEN.y0 + 12; y < PROJ_SCREEN.y1 - 4; y += 5) R(PROJ_SCREEN.x, y, 2, 2, '#4a5468');
  else if (slide === 3) R(PROJ_SCREEN.x, PROJ_SCREEN.y0 + 12, 2, h - 18, '#7fb07a');
  g.globalAlpha = 1;
}
// How dark the office is at (x, y) (office px) this frame: the dimming, less any light nearby. For things drawn after
// the lighting pass (the art on the right wall), so they dim with the room.
let indoorDark = 0;
function darkAt_(x, y) {
  let d = indoorDark;
  for (const l of lights) { const k = l.a * Math.max(0, 1 - Math.hypot(x - l.x, y - l.y) / l.r); if (k > 0) d *= 1 - k; }
  return d;
}
function lighting() {
  const day = daylight(world.hour), occupied = workers.some(w => w.present);
  thDim = clamp(thDim + (townhallNow_() ? DT : -DT) / 3, 0, 1);
  if (thDim > 0) projector_();
  const gloom = weather === 'sun' ? 0 : weather === 'cloud' ? 0.08 : 0.14;
  const outDark = Math.min(0.85, 0.72 * (1 - day) + gloom * day);
  const empty = Math.min(janitor.present && janitor.px >= 0 ? 0.6 : 0.85, 0.06 + 0.72 * (1 - day));   // the janitor works with the lights dimmed, not off
  const inDark = Math.max(0.5 * thDim, occupied ? 0 : empty);   // office lights follow occupancy (and the townhall)
  indoorDark = inDark;
  if (outDark < 0.01 && inDark < 0.01) return;
  const L = lc.x;
  L.globalCompositeOperation = 'source-over'; L.setTransform(SS, 0, 0, SS, 0, 0);
  L.clearRect(0, 0, VW, VH);
  L.fillStyle = `rgba(10,12,40,${outDark})`; L.fillRect(0, 0, VW, VH);
  const indoor = [[OX + 45, OY - 22, GX * C8 - 42, GY * C8 + 26], [0, OY + 24 * C8 - 11, OX + 45, 4 * C8 + 15]];   // our office + the hallway (meeting edge to edge: an overlap got dimmed twice, a dark stripe by the entrance)
  for (const r of indoor) L.clearRect(...r);
  L.fillStyle = `rgba(10,12,40,${inDark})`;
  for (const r of indoor) L.fillRect(...r);
  L.globalCompositeOperation = 'destination-out';
  L.translate(OX, OY);
  for (const l of lights) {
    const gr = L.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    gr.addColorStop(0, `rgba(0,0,0,${l.a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    L.fillStyle = gr; L.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(lc.c, 0, 0); g.restore();
  if (thDim > 0) drawScreen_();
  if (Math.max(outDark, inDark) > 0.25) {
    g.globalCompositeOperation = 'lighter';
    for (const l of lights) if (l.c) {
      const [r, gg, b] = hex(l.c), gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.8);
      gr.addColorStop(0, `rgba(${r},${gg},${b},0.14)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      g.fillStyle = gr; g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    g.globalCompositeOperation = 'source-over';
  }
}

// ---------------------------------------------------------------- speech bubbles
// Every so often someone says one line. Lines come ONLY from the GM Office Activity sheet's speech feed:
// each person's workspace numbers as sentences + one-liners typed into its One-liners tab
// ("all" lines can be said by anyone). Drawn on the screen canvas with a system font so it stays crisp.
const CHAT = params.get('chat') !== '0';
// several people can talk at once (one bubble each, up to MAX_BUBBLES; the oldest gives way)
const MAX_BUBBLES = 4;
let speeches = [], chatT = rnd(10, 30), lastText = '';
const speakingNow_ = w => speeches.find(s => s.w === w);
function say_(w, text, life, greet) {
  if (townhallNow_()) return;   // everyone's listening: no speech bubbles during a townhall
  w.bubble = null;
  speeches = speeches.filter(s => s.w !== w);
  if (speeches.length >= MAX_BUBBLES) speeches.shift();
  speeches.push({ w, text, t: 0, life, greet: !!greet });
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Hello / goodbye: lines from the sheet's One-liners tab under User ID "morning" / "bye", else these defaults.
const GREETINGS = {
  morning: ['Good morning!', 'Morning, team!', 'Coffee first, then greatness.', "Let's make today count!", 'Rise and grind!'],
  bye: ['Have a good night!', 'See you tomorrow!', "That's a wrap!", 'Bye everyone!', 'Off to touch some grass.'],
};
function greet_(w, kind) {
  if (!CHAT || w.talk <= 0 || w.hidden) return;                  // interns and HR don't talk
  const lines = speechFor_(kind);
  let text = pick(lines.length ? lines : GREETINGS[kind]);
  if (loud_(w)) text = text.toUpperCase();                 // account managers are loud
  say_(w, text, 3 + text.length * 0.06, true);
}
function speechFor_(uid) {
  if (!feed) return [];
  const e = feed.feed.find(x => String(x.user_id) === String(uid));
  return e && Array.isArray(e.speech) ? e.speech.filter(Boolean) : [];
}
function ownLinesFor_(uid) {   // just their One-liners rows (feed 'lines'); an older feed without it: all their speech
  if (!feed) return [];
  const e = feed.feed.find(x => String(x.user_id) === String(uid));
  return !e ? [] : Array.isArray(e.lines) ? e.lines.filter(Boolean) : speechFor_(uid);
}
// Who speaks: someone in the office with their own lines (it's their turn at a shared seat), or anyone for "all" lines.
// The Talk button on gm-user.html: one line for that character (2026-10-08): their own One-liners rows first; else
// their group's (a role code like 'am', or a role's fixed lines); else their work numbers and then the 'all' lines,
// if their role talks at all (co-ops, HR and the like don't; product gets numbers, not 'all'); else nothing. At most every 2 s.
function doAction_(uid, a) {   // only ids that have that action (clones too); followers see it in the snapshots
  const list = ACTIONS[baseUid_(uid)] || [], hit = workerOf_(uid), w = hit && hit[0];
  if (!w || !w.present || w.hidden || !list.some(x => x.id === a)) return;
  if (a === 'stare' && !(w.stareUntil > TIME)) w.stareUntil = TIME + STARE_SECS;
  if (a === 'food' && !courier.present && !townhallNow_()) courierPending = true;   // courierLife sends one right away
  if (a === 'dogs' && TIME - (w.dogsT || -1e9) > 3) {   // the poodles' owner: dogs in -> they go home; none in -> they come
    w.dogsT = TIME;
    const [come, go] = ACTIONS[baseUid_(uid)][0].lines, here = dogs.filter(d => d.present);
    if (here.length) { here.forEach(d => { d.dismiss = true; }); say_(w, go, 3 + go.length * 0.06, true); }
    else { dogs.forEach(d => { d.summoned = true; d.follow = true; }); say_(w, come, 3 + come.length * 0.06, true); }
  }
}
function talkFor_(uid) {
  const hit = workerOf_(uid), w = hit && hit[0];
  if (!w || !w.present || w.hidden || w.isDog || TIME - (w.talkT || -1e9) < 2) return;
  const base = baseUid_(uid), R0 = ROLES[w.role] || {};
  let lines = ownLinesFor_(base);
  if (!lines.length) lines = speechFor_(w.role).concat(R0.lines || []);
  if (!lines.length && w.talk > 0) lines = speechFor_(base);
  if (!lines.length && w.talk > 0 && w.role !== 'product') lines = speechFor_('all');
  if (!lines.length) return;
  w.talkT = TIME;
  let text = pick(lines); if (loud_(w)) text = text.toUpperCase();
  say_(w, text, 5 + text.length * 0.08, true);
}
function sayRandom() {
  const here = workers.filter(w => w.present && !w.hidden && w.px >= 0);
  const pools = [];
  if (feed) {
    // roles that don't talk (co-ops, HR...) only ever say their own One-liners rows, never their work numbers
    const mine = here.filter(w => w.v.uid).map(w => [w, w.talk > 0 ? speechFor_(w.v.uid) : ownLinesFor_(w.v.uid)]).filter(p => p[1].length);
    if (mine.length) pools.push([() => { const [w, lines] = pick(mine); return [w, pick(lines)]; }, 3]);
    const all = speechFor_('all'), talkers = here.filter(w => w.talk > 0 && w.role !== 'product');   // interns + HR never talk; product only says their own lines
    if (all.length && talkers.length) pools.push([() => [weighted(talkers.map(c => [c, c.talk])), pick(all)], 2]);
  }
  // lines for a whole role: One-liners rows whose User ID is a role code (am, buyer, ...), said by anyone in that role
  const byRole = here.filter(w => w.talk > 0 && w.role !== 'product').map(w => [w, speechFor_(w.role)]).filter(p => p[1].length);
  if (byRole.length) pools.push([() => { const [w, lines] = pick(byRole); return [w, pick(lines)]; }, 2]);
  // people with a fixed line of their own (no user id, so not in the feed), e.g. the CFO's team member
  const fixed = here.filter(w => ROLES[w.role] && ROLES[w.role].lines);
  if (fixed.length) pools.push([() => { const w = pick(fixed); return [w, pick(ROLES[w.role].lines)]; }, 1]);
  if (!pools.length) return false;
  let w, text;
  for (let k = 0; k < 8; k++) { [w, text] = weighted(pools)(); if (text !== lastText && !speakingNow_(w)) break; }
  if (speakingNow_(w)) return false;   // everyone with something to say is already talking
  lastText = text;
  if (loud_(w)) text = text.toUpperCase();   // account managers are loud: ALL CAPS
  say_(w, text, 5 + text.length * 0.08);   // long enough to notice and read from a distance
  return true;
}
function updateSpeech(dt) {
  for (const s of speeches) s.t += dt;
  speeches = speeches.filter(s => s.t < s.life && s.w.present && !s.w.hidden);
  if (CHAT && syncMode !== 'follow' && (chatT -= dt) <= 0) chatT = sayRandom() ? rnd(45, 90) : rnd(5, 10);   // a new line every 45 s - 1.5 min, even if others are still talking
}
function wrapText(c, text, maxW) {
  const lines = []; let cur = '';
  for (const word of text.split(' ')) { const t = cur ? cur + ' ' + word : word; if (cur && c.measureText(t).width > maxW) { lines.push(cur); cur = word; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
function drawSpeech() {
  const placed = [];   // bubbles already drawn this frame; a new one that would overlap moves up above them
  for (const s of speeches.slice().sort((a, b) => b.w.headTop - a.w.headTop)) drawBubble_(s, placed);
}
function drawBubble_(s, placed) {
  const c = mctx, hx = (OX + s.w.headX) * scale, hy = (OY + s.w.headTop - 1) * scale;
  const fs = clamp(Math.round(cv.height / 44), 16, 52);   // ~24px on a 1080p TV, ~48px on 4K: readable across the room
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `600 ${fs}px "Segoe UI", system-ui, -apple-system, sans-serif`; c.textBaseline = 'top';
  const lines = wrapText(c, s.text, fs * 12), lh = Math.round(fs * 1.25), padX = Math.round(fs * 0.7), padY = Math.round(fs * 0.45);
  const tw = Math.ceil(Math.max(...lines.map(l => c.measureText(l).width)));
  const bw = tw + padX * 2, bh = lines.length * lh + padY * 2, tail = Math.round(fs * 0.6);
  const bx = Math.round(clamp(hx - bw / 2, 6, cv.width - bw - 6));
  let by = Math.round(Math.max(6, hy - tail - bh));
  for (let k = 0; k < placed.length; k++) {   // stack above any bubble it would cover
    const o = placed[k];
    if (bx < o.x + o.w + 6 && bx + bw + 6 > o.x && by < o.y + o.h + 6 && by + bh + 6 > o.y) { by = o.y - bh - 8; k = -1; }
  }
  by = Math.max(6, by);
  placed.push({ x: bx, y: by, w: bw, h: bh });
  const a = Math.min(1, s.t / 0.25, (s.life - s.t) / 0.5), pop = s.t < 0.25 ? 0.85 + 0.15 * (s.t / 0.25) : 1;
  c.globalAlpha = clamp(a, 0, 1);
  c.translate(hx, hy); c.scale(pop, pop); c.translate(-hx, -hy);
  const ol = Math.max(2, Math.round(scale / 2.5)), st = Math.max(2, Math.round(scale / 1.6));
  const tx = Math.round(clamp(hx, bx + st + tail, bx + bw - st - tail));
  const stem = Math.max(0, Math.round(hy - (by + bh) - tail));   // a lifted bubble keeps a thin stem down to the speaker
  const body = (grow, col) => {   // pixel-style box with notched corners + a stepped tail down to the speaker
    c.fillStyle = col;
    c.fillRect(bx - grow + st, by - grow, bw + grow * 2 - st * 2, bh + grow * 2);
    c.fillRect(bx - grow, by - grow + st, bw + grow * 2, bh + grow * 2 - st * 2);
    c.fillRect(tx - tail / 2 - grow, by + bh, tail + grow * 2, Math.round(tail * 0.5) + grow);
    c.fillRect(tx - tail / 4 - grow, by + bh + Math.round(tail * 0.5), tail / 2 + grow * 2, Math.round(tail * 0.5) + stem + grow);
  };
  body(ol, '#0b1020'); body(0, '#fffdf5');
  c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(bx + st, by + bh - ol, bw - st * 2, ol);
  c.fillStyle = '#0f172a';
  lines.forEach((l, i) => c.fillText(l, bx + padX, by + padY + i * lh + Math.round(fs * 0.05)));
  c.restore();
}

// ---------------------------------------------------------------- Scale2x / EPX smoothing on the GPU
// Pixel-art aware upscale: each art pixel becomes 2x2 and a corner takes a neighbour's colour when two
// neighbours agree, rounding off stair-stepped diagonals while keeping flat retro colours (less blocky on a TV).
// Runs as a WebGL shader so the frame never leaves the graphics card; without WebGL it falls back to plain
// sharp scaling. ?smooth=0 turns it off.
const SMOOTH = params.get('smooth') === '1' || ROUND;   // GPU Scale2x pass: off by default (crisp square pixels)
const EPX_FRAG = `precision mediump float;
uniform sampler2D t; uniform vec2 size; varying vec2 uv;
vec4 at(vec2 p) { return texture2D(t, (clamp(p, vec2(0.0), size - 1.0) + 0.5) / size); }
bool eq(vec4 a, vec4 b) { return all(lessThan(abs(a - b), vec4(0.002))); }
void main() {
  vec2 f = uv * size, p = floor(f), q = f - p;
  vec4 P = at(p), A = at(p + vec2(0.0, -1.0)), B = at(p + vec2(1.0, 0.0)), C = at(p + vec2(-1.0, 0.0)), D = at(p + vec2(0.0, 1.0));
  vec4 o = P;
  if (q.y < 0.5) {
    if (q.x < 0.5) { if (eq(C, A) && !eq(C, D) && !eq(A, B)) o = A; }
    else           { if (eq(A, B) && !eq(A, C) && !eq(B, D)) o = B; }
  } else {
    if (q.x < 0.5) { if (eq(D, C) && !eq(D, B) && !eq(C, A)) o = C; }
    else           { if (eq(B, D) && !eq(B, A) && !eq(D, C)) o = D; }
  }
  gl_FragColor = o;
}`;
let epx = null, epxOn = false;   // epx = { cv, gl, tex, uSize } once set up
function setupEpx_(w, h) {
  try {
    const c = epx ? epx.cv : canvas(w, h);
    c.width = w; c.height = h;
    if (epx) { epx.gl.viewport(0, 0, w, h); return true; }
    const gl = c.getContext('webgl', { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 pos; varying vec2 uv; void main() { uv = vec2(pos.x + 1.0, 1.0 - pos.y) * 0.5; gl_Position = vec4(pos, 0.0, 1.0); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, EPX_FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'pos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.viewport(0, 0, w, h);
    epx = { cv: c, gl, tex, uSize: gl.getUniformLocation(prog, 'size') };
    return true;
  } catch (e) { console.warn('EPX smoothing unavailable:', e.message); epx = null; return false; }
}
function drawEpx_() {   // scene canvas -> texture -> shader -> epx.cv (screen-sized)
  const gl = epx.gl;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, view);
  gl.uniform2f(epx.uSize, VW * SS, VH * SS);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

// ---------------------------------------------------------------- frame
const cv = document.getElementById('c'), mctx = cv.getContext('2d');
let view = null, vctx = null, scale = 1, vig = null;
const NEED_W = GX * C8 + 30, NEED_H = GY * C8 + 46;
function resize() {
  winCache = null;   // rebuilt at the new scene resolution
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  const fit = Math.min(cv.width / NEED_W, cv.height / NEED_H);
  scale = params.has('scale') ? parseFloat(params.get('scale')) : fit < 1 ? fit : (Math.floor(fit) / fit >= 0.85 ? Math.floor(fit) : fit);
  VW = Math.ceil(cv.width / scale); VH = Math.ceil(cv.height / scale);
  OX = Math.floor((VW - GX * C8) / 2); OY = Math.floor((VH - GY * C8) / 2) + 10;
  // The scene renders at 2x (HD sprites with rims, half-pixel motion; ?hd=0 for 1x) and is scaled up with
  // square pixels. ?smooth=1 adds a GPU Scale2x pass on the final upscale (rounder corners).
  epxOn = SMOOTH && scale >= 2 && setupEpx_(Math.round(VW * scale), Math.round(VH * scale));
  SS = epxOn ? ART : params.has('ss') ? Math.max(1, parseInt(params.get('ss')) || 1) : (scale >= 3.5 || scale === 2 ? ART : 1);   // 2x scene when each scene pixel is >= ~2 screen pixels (or exactly 1)
  view = canvas(VW * SS, VH * SS); vctx = view.getContext('2d'); sceneCtx = vctx;
  lc.c = canvas(VW * SS, VH * SS); lc.x = lc.c.getContext('2d');
  exteriorDirty = true;
  const vw = view.width, vh = view.height, cx = vw / 2, cy = vh / 2;   // the vignette is drawn on the scene (see render)
  vig = vctx.createRadialGradient(cx, cy, Math.min(vw, vh) * 0.35, cx, cy, Math.max(vw, vh) * 0.7);
  vig.addColorStop(0, 'rgba(10,8,30,0)'); vig.addColorStop(1, 'rgba(10,8,30,0.35)');
}
let STATIC = [];
function buildDrawables() {
  STATIC = [];
  for (const t of TABLES) for (let r = t.y0; r <= t.y1; r++) STATIC.push({ key: (r + 1) * C8 - 0.3, draw: () => drawTableRow(t, r) });
  for (const s of SEATS) {
    const ky = s.face === 'down' && s.kind === 'desk' ? s.y + 2 : s.face === 'up' ? s.y : s.face === 'down' ? s.y + 2 : s.y + 1;
    STATIC.push({ key: (s.extraMon ? ky + 1 : ky) * C8 - 0.1, draw: () => cachedOps_(s, () => drawSeatKit(s)) });   // the second (lower) monitor reaches into the next desk row
    STATIC.push({ key: (s.y + 1) * C8 + (s.face === 'up' ? 0.6 : 0.4), draw: () => drawChair(s) });
  }
  // tall-but-thin props people stand beside (island, sink counter) sort by their TOP row, so people next to them draw in front
  const BESIDE = ['island', 'counterV'];
  for (const p of PROPS) STATIC.push({ key: (BESIDE.includes(p[0]) ? p[2] + 1 : p[2] + p[4]) * C8 - 0.3, draw: () => drawProp(p) });
  STATIC.push({ key: 9 * C8 - 0.2, draw: drawWall });
  addDecor_();
}
function render() {
  lights = [];
  if (exteriorDirty) buildExterior();
  g = vctx; g.setTransform(SS, 0, 0, SS, 0, 0); g.imageSmoothingEnabled = false;
  const hiL = SS >= 2;   // the 2x scene uses the Scale2x copies of the static layers
  g.drawImage(hiL && ext2 || ext, 0, 0, VW, VH);
  const alley = Math.max(0, OY - 22);
  if ((weather === 'cloud' || weather === 'rain') && alley > 0) {   // cloud shadows drifting over the alley
    g.save(); g.beginPath(); g.rect(0, 0, VW, alley - 1); g.clip();
    g.fillStyle = 'rgba(20,24,50,0.10)';
    for (const s of shadows) { const x = s.x * (VW + 160) - 80, y = s.y * alley; g.beginPath(); g.ellipse(x, y, s.r * 1.6, s.r * 0.7, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  g.translate(OX, OY);
  g.drawImage(hiL && bg2 || bg, -BGX, -BGY, bg.width, bg.height);
  drawWindowsCached_();
  g.drawImage(hiL && wallFG2 || wallFG, -BGX, -BGY, bg.width, bg.height);
  if (!CLASSIC) drawWindowLight_();
  if (wet.length) drawWet_();
  if (CHRISTMAS) drawMess_();   // the wrapping paper (Christmas Day, until the cleanup's swept it up)
  for (const d of ROOM_DOORS) { const busy = d.kind === 'wc' && SPOTS.wc.spots.some(s => s.door === d.x && s.using && s.using.hidden); P(d.x * C8 + 6, 21 * C8 + 4, busy ? '#d9453b' : '#22b573'); }
  const list = STATIC.slice();
  for (const w of workers) if (w.present) list.push({ key: w.py + C8 + 0.5, draw: () => w.isDog ? drawDog(w) : drawPerson(w) });
  for (const x of EXTRAS) for (const e of x.ents) if (e.present) {
    list.push({ key: e.py + C8 + (x.z || 0.45), draw: () => x.draw(e) });
    const l = x.light && x.light(e);
    if (l) lights.push(l);
  }
  if (reindeer.present) {
    list.push({ key: reindeer.py + C8 + 0.45, draw: () => drawReindeer(reindeer) });
    const n = reindeerNose_(reindeer);
    if (n) lights.push({ x: n[0], y: n[1], r: 16, a: 0.45, c: '#ff2a1a' });   // the red nose glows in the dark
  }
  if (bigGift.on || TIME - bigGift.burstAt < 1.3) list.push({ key: BIG_GIFT_YB + 0.3, draw: drawBigGiftSpot_ });
  if (elf.present) list.push({ key: elf.py + C8 + 0.45, draw: () => drawElf(elf) });
  if (santa.present) list.push({ key: santa.py + C8 + 0.5, draw: () => drawSanta(santa) });
  for (const e of crew) if (e.present) list.push({ key: e.py + C8 + (e.pose === 'sit' ? 0.5 : 0.45), draw: () => drawCrewElf(e) });
  for (const m of mice) if (m.present) list.push({ key: m.py + C8 + 0.44, draw: () => drawMouse(m) });
  list.sort((a, b) => a.key - b.key);
  for (const it of list) it.draw();
  for (const a of stares) drawStare_(a[0], a[1], a[2], a[3]);   // the staring eyes pop out over the person he's watching
  stares.length = 0;
  // weather over the outdoor alley only (it falls a little past the roof edge onto it)
  g.setTransform(SS, 0, 0, SS, 0, 0);
  if (alley > 2) {
    const n = Math.ceil(drops.length * Math.min(1, alley / 60));
    if (weather === 'rain') {
      g.fillStyle = 'rgba(200,215,240,0.6)';
      for (let k = 0; k < n; k++) { const d = drops[k], x = d.x * VW, y = d.y * (alley + 3) - 3; if (outdoors(y + 3)) g.fillRect(x | 0, y | 0, 1, 3); }
      g.fillStyle = 'rgba(220,230,250,0.55)';
      for (let k = 0; k < 10; k++) { const x = hash(k, Math.floor(TIME * 3)) * VW, y = hash(k + 50, Math.floor(TIME * 3)) * (alley - 2); g.fillRect(x - 1, y, 3, 1); }
    } else if (weather === 'snow') {
      g.fillStyle = '#ffffff';
      for (let k = 0; k < Math.min(n, flakes.length); k++) { const f = flakes[k], x = (f.x * VW + Math.sin(TIME + f.p) * 3 + VW) % VW, y = f.y * alley; if (outdoors(y + f.s)) g.fillRect(x | 0, y | 0, f.s, f.s); }
    }
  }
  // alley lamps
  const night = 1 - daylight(world.hour);
  g.translate(OX, OY);
  if (night > 0.2) for (const [x, y] of lampPositions()) lights.push({ x: x - OX, y: y - OY, r: 30, a: 0.75, c: '#ffd890' });
  lighting();
  g.setTransform(SS, 0, 0, SS, 0, 0);
  // the lo-fi grade, on the scene before it's scaled up (the same look, ~4x fewer pixels than grading the screen)
  g.setTransform(1, 0, 0, 1, 0, 0);
  const gw = view.width, gh = view.height;
  if (!CLASSIC) {   // cozy grade: a little less saturation, lifted shadows
    g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,0.22)'; g.fillRect(0, 0, gw, gh);
    g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(60,44,30,0.10)'; g.fillRect(0, 0, gw, gh);
    g.globalCompositeOperation = 'source-over';
  }
  if (LOFI) {
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,176,110,0.20)'; g.fillRect(0, 0, gw, gh);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = vig; g.fillRect(0, 0, gw, gh);
  }
  // to the screen
  mctx.imageSmoothingEnabled = false;
  if (epxOn) { drawEpx_(); mctx.drawImage(epx.cv, 0, 0); } else mctx.drawImage(view, 0, 0, VW * scale, VH * scale);
  drawSecretArt_();   // the QR art, at whole screen pixels, after the grade (full contrast for phones)
  drawTriviaBest_();
  drawClockDigits_();
  drawSpeech();
}
// Secret plant trivia (played on gm-user.html by walking into the washroom): today's best score, written faintly on
// the closet roof (left of the washroom) so it doesn't stand out.
let triviaBest = null;   // { day, n, uid } from the relay
function drawTriviaBest_() {
  const t = triviaBest;
  if (!t || t.day !== zoneDay().key) return;
  const cx = (OX + (BLOCK.x0 + BLOCK.wall) / 2 * C8 + 2) * scale, top = (OY + BLOCK.y0 * C8 + 8) * scale, u = scale;
  const c = mctx;
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = 'rgba(70,52,38,0.32)';
  c.font = 'bold ' + Math.round(u * 9) + 'px sans-serif'; c.fillText(String(t.n), cx, top + u * 6);   // just the number
  c.restore();
}
function updateAmbient(dt) {
  for (const c of clouds) { c.x += c.v * dt; if (c.x > GX * C8 + 4) { c.x = 30 - c.w - rnd(0, 30); c.y = rnd(-17, -11); } }
  for (const s of shadows) { s.x += s.v * dt / (VW + 160); if (s.x > 1) { s.x = 0; s.y = rand(); } }
  for (const d of drops) { d.y += d.v * dt * 1.6; d.x -= d.v * dt * 0.25; if (d.y > 1) { d.y -= 1; d.x = rand(); } if (d.x < 0) d.x += 1; }
  for (const f of flakes) { f.y += f.v * dt * 0.12; if (f.y > 1) { f.y -= 1; f.x = rand(); } }
  for (const s of deskSeats) {
    const o = s.owner;
    if (o && o.present && atDesk(o) && o.pose === 'type' && typingNow(o) && chance(dt * 4)) { s.lines.shift(); s.lines.push(irnd(0, 4)); }
  }
  // background chatter: meetings, island, lunch table
  const talk = (group, icons, p) => { if (group.length > 1 && chance(dt * p)) { const w = pick(group); if (!w.bubble) say(w, weighted(icons), 1.6); } };
  if (meeting) talk(meeting.members.filter(m => m.sitAt && m.sitAt.kind === 'meet'), MEET_ICONS, 0.6);  talk(SPOTS.island.spots.map(s => s.using).filter(Boolean), CHAT_ICONS, 0.4);
  talk(LUNCH_SEATS.map(s => s.occ).filter(Boolean), CHAT_ICONS.concat([['food', 2]]), 0.35);
  if (meeting && TIME > meeting.end + 90) meeting = null;
  GLASS_DOORS.forEach(([a, b], i) => {   // sliding doors open when someone (or a dog) is close
    const near = workers.concat(dogs, [reindeer]).some(e => e.present && !e.hidden && e.px >= a * C8 - 8 && e.px <= b * C8 + 8 && e.py >= 6 * C8 && e.py <= 10 * C8);
    doorOpen[i] += ((near ? 1 : 0) - doorOpen[i]) * Math.min(1, dt * 6);
  });
  if (world.hour < 11) for (const w of workers) w.lunchDone = false;
}
function step(dt) {
  DT = dt; TIME += dt;
  world.hour = hourNow();
  if (syncMode === 'follow') followStep_(dt);   // another screen runs the office; we show what it sends
  else {
    for (const c of cos) if (!(c.w && c.w.ctl)) c.tick();
    for (const w of workers) if (w.ctl) { drive_(w, driveDt); cfoWatch_(w); }
    for (const e of BEASTS_()) if (e.ctl) { drive_(e, driveDt); if (e === janitor) e.mopping = !e.ctl.q.length && !e.ctl.enter && e.px >= 6 * C8; }   // animals (and the janitor) someone's driving (gm-user.html); he mops wherever he stops
    for (const w of workers) placeWatch_(w);
    janitorStep_(dt);
  }
  updateWet_();
  for (const w of workers) if (w.bubble && (w.bubble.t -= dt) <= 0) w.bubble = null;
  for (const d of dogs) {
    if (d.bubble && (d.bubble.t -= dt) <= 0) d.bubble = null;
  }
  updateAmbient(dt);
  updateSpeech(dt);
}

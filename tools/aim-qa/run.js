// Runs gm-user.html's picture reading (@cv-begin .. @cv-end: locate, the furniture then the markers) on the simulated
// shots and scores it against where each shot really points. usage: node run.js ../../gm-user.html [close|far|all] [v]
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const here = __dirname;
const html = fs.readFileSync(process.argv[2], 'utf8');
const cv = html.match(/\/\/ @cv-begin[^\n]*\n([\s\S]*?)\/\/ @cv-end/)[1];
// the layout straight from gm-office.html's @shared code (as gm-user.html loads it)
const office = fs.readFileSync(path.join(path.dirname(process.argv[2]), 'gm-office.html'), 'utf8');
const shared = [...office.matchAll(/\/\/ @shared-begin[^\n]*\n([\s\S]*?)\/\/ @shared-end/g)].map(m => m[1]).join('\n');
const sctx = { URLSearchParams, location: { search: '' }, console, Math, Date, setTimeout, navigator: { userAgent: '' }, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
vm.createContext(sctx);
vm.runInContext(shared + ';globalThis.__L = { AIM_MARKS, AIM_KIND, AIM_MOD, AIM_MOD_Y, GX, GY, C8 };', sctx);
const L = sctx.__L;
const ctx = { Math, Float32Array, Float64Array, Uint8Array, Int8Array, Int32Array, Set, Array, Number, isNaN, console, ...L };
vm.createContext(ctx);
vm.runInContext(cv + '\n;globalThis.__cv = { findMarks, findScene, readPicture, checkFit, brightPatches, refPatches, homography, homographyLS, applyH, locate };', ctx);
const { findMarks, findScene, readPicture, checkFit, homography, applyH, locate } = ctx.__cv;

function readPNG(file) {   // 8-bit RGB / RGBA, not interlaced (PNG is RGB on disk, whoever wrote it)
  const b = fs.readFileSync(file); let p = 8, w, h, ct, idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; }
    else if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[o + x - bpp] : 0, up = y ? px[o - stride + x] : 0, c = x >= bpp && y ? px[o - stride + x - bpp] : 0;
      let v = row[x];
      if (ft === 1) v += a; else if (ft === 2) v += up; else if (ft === 3) v += (a + up) >> 1;
      else if (ft === 4) { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[o + x] = v & 255;
    }
  }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = px[i * bpp]; data[i * 4 + 1] = px[i * bpp + 1]; data[i * 4 + 2] = px[i * bpp + 2]; data[i * 4 + 3] = 255; }
  return { data, width: w, height: h };
}
// the reference: the empty office at TV size (fref.png), 2 px per office px, as buildRef makes it on the phone
function makeRef(file) {
  const R0 = readPNG(file), W = 960, H = 540, g = new Float32Array(W * H), d = R0.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const i = ((y * 2 + b) * 1920 + x * 2 + a) * 4; s += d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29; } g[y * W + x] = s / 1024; }
  return { g, W, H, k: 2, ox: 48, oy: 33 };
}
const ref = makeRef(path.join(here, process.env.REF || 'fref.png'));
module.exports = { ctx, readPNG, here, L, ref };
if (require.main === module) {
  const shots = JSON.parse(fs.readFileSync(path.join(here, 'shots.json'), 'utf8')).filter(s => !process.argv[3] || process.argv[3] === 'all' || s.tag === process.argv[3]);
  const verbose = process.argv[4] === 'v';
  const stats = {}, add = (tag, k) => { stats[tag] = stats[tag] || { n: 0, right: 0, close: 0, wrong: 0, none: 0, marks: 0, tables: 0, ms: 0, errs: [] }; stats[tag][k] = (stats[tag][k] || 0) + 1; };
  for (const s of shots) {
    const img = readPNG(path.join(here, 'shots', s.file)), w = img.width, h = img.height, tag = s.tag + (s.night ? '-night' : '');
    const t0 = Date.now();
    let H = null, how = '', tb = null, chk = null;
    const pic = readPicture(img, w, h);
    findScene.why = ''; findScene.seen = 0;
    const r = locate(img, w, h, ref);
    if (r) { H = r.H; how = r.how === 'scene' ? 'tables' : 'marks'; tb = r.how === 'scene' ? { n: r.n, fit: 0 } : null; }
    const ms = Date.now() - t0;
    add(tag, 'n'); stats[tag].ms += ms;
    let res = 'none', err = null;
    if (H) {
      const [x, y] = applyH(H, w / 2, h / 2); err = Math.hypot(x - s.ox, y - s.oy);
      res = err <= 4 ? 'right' : err <= 8 ? 'close' : 'wrong';
      add(tag, how); stats[tag].errs.push(err);
    }
    add(tag, res);
    if (verbose && res !== 'right') console.log(s.file, tag, 'tv', s.tvFrac, 'd', s.dist, res, how, err == null ? '' : err.toFixed(1), tb ? 'n' + tb.n + ' fit ' + tb.fit.toFixed(2) : '', chk == null ? '' : 'chk ' + (chk === chk ? chk.toFixed(2) : '-'), findScene.why || '', 'hyps', findScene.seen);
  }
  for (const [tag, t] of Object.entries(stats)) {
    t.errs.sort((a, b) => a - b);
    console.log(`${tag}: ${t.n} shots | right (<=4px) ${t.right} (${(100 * t.right / t.n).toFixed(1)}%) | 4-8px ${t.close} | wrong ${t.wrong} | nothing ${t.none} | via marks ${t.marks || 0}, tables ${t.tables || 0} | median err ${(t.errs[t.errs.length >> 1] || 0).toFixed(1)} | ${(t.ms / t.n).toFixed(0)} ms/shot`);
  }
}

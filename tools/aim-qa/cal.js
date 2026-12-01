const fs = require('fs'), path = require('path');
const { ctx, readPNG, here, ref } = require('./run.js');
const { findScene, readPicture, applyH } = ctx.__cv;
findScene.min = -1;
const rows = [];
for (const s of JSON.parse(fs.readFileSync(path.join(here, 'shots.json'), 'utf8'))) {
  const img = readPNG(path.join(here, 'shots', s.file)), pic = readPicture(img, img.width, img.height), r = findScene(pic, ref);
  if (!r) continue;
  const [x, y] = applyH(r.H, img.width / 2, img.height / 2), err = Math.hypot(x - s.ox, y - s.oy);
  rows.push([r.fit, err, r.n, s.file]);
}
for (const t of [0.4, 0.45, 0.5, 0.55, 0.6, 0.65]) { const a = rows.filter(r => r[0] > t); console.log('fit >', t, 'kept', a.length, 'right', a.filter(r => r[1] <= 4).length, 'wrong', a.filter(r => r[1] > 8).length); }
console.log('wrong:', rows.filter(r => r[1] > 8).sort((a, b) => b[0] - a[0]).slice(0, 12).map(r => r[0].toFixed(2) + ' n' + r[2] + ' ' + r[3]).join(' | '));

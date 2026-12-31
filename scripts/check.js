'use strict';
// Zero-dependency regression check: run via `node scripts/check.js`
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const jsFiles = ['bank.js', 'art.js', 'figures.js', 'formula.js', 'store.js', 'app.js', 'sw.js'];

for (const f of jsFiles) {
  new Function(fs.readFileSync(path.join(root, f), 'utf8'));
}
console.log(`[OK] Syntax verified (${jsFiles.length} JS files)`);

// Manifest & PNG icon check
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'site.webmanifest'), 'utf8'));
for (const size of [192, 512]) {
  const f = `icon-${size}.png`;
  const buf = fs.readFileSync(path.join(root, f));
  assert.strictEqual(buf.slice(0, 8).toString('hex'), '89504e470d0a1a0a', f);
  assert.strictEqual(buf.readUInt32BE(16), size, f + ' width');
  assert.strictEqual(buf.readUInt32BE(20), size, f + ' height');
  assert(manifest.icons.some(i => i.src === './' + f), 'manifest missing ' + f);
}
console.log('[OK] Manifest & 192/512 PNG icons verified');

// Load bank + figures + formula + store in VM
const ctx = {
  console, Math, Date, Number, String, Array, Object, Set, Map, RegExp, JSON, Error,
  localStorage: { getItem: () => null, setItem: () => {} },
  setTimeout: () => 0, clearTimeout: () => {},
  button: (_, l) => `<button>${l}</button>`,
  icon: () => '<svg></svg>',
  warn: () => {}
};
vm.createContext(ctx);
for (const f of ['bank.js', 'figures.js', 'formula.js', 'store.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
}
const api = vm.runInContext('({qs, by, drawings, judge, valid, indexLog, isSprint, sample, buildExam, formatStem, splitPoints, prettyMath, state, getStats:()=>stats})', ctx);

assert.strictEqual(api.qs.length, 300, 'Total question count must be 300');
assert.strictEqual(api.drawings.length, 20, 'Drawings count must be 20');
const validCh = new Set([1, 2, 3, 5, 6, 7, 8, 9, 11]);
const ids = new Set();

for (const q of api.qs) {
  assert(!ids.has(q.id), 'Duplicate ID: ' + q.id);
  ids.add(q.id);
  assert(validCh.has(q.ch), 'Invalid chapter: ' + q.id);
  for (const k of ['id', 'ch', 'type', 'tag', 'q', 'a', 'why', 'src']) {
    assert(q[k] !== undefined && String(q[k]).trim() !== '', `Missing ${k} on ${q.id}`);
  }
  if (q.type === '单选') {
    assert(Array.isArray(q.options) && q.options.includes(q.a), 'Bad MCQ: ' + q.id);
    assert.strictEqual(new Set(q.options).size, q.options.length, 'Dup options: ' + q.id);
  }
  if (q.type === '判断') assert(['正确', '错误'].includes(q.a), 'Bad TF: ' + q.id);
  if (q.type === '计算') {
    assert(!isNaN(Number(q.a)) && typeof q.tol === 'number' && q.tol >= 0, 'Bad calc: ' + q.id);
    assert(api.judge(q, q.a), 'Calc bare self-judge failed: ' + q.id);
    if (q.unit && q.unit !== '无量纲') assert(api.judge(q, q.a + q.unit), 'Calc unit self-judge failed: ' + q.id);
  }
  if (q.type === '填空') {
    assert(api.judge(q, q.a), 'Fill self-judge failed: ' + q.id);
    for (const acc of (q.accept || [])) assert(api.judge(q, acc), `Fill accept failed: ${q.id} (${acc})`);
  }
}

// Drawings mask & bounding box checks (all 20 must have fig-ans and stay inside 420x196)
for (const d of api.drawings) {
  assert.strictEqual(d.hasMask, true, `Drawing ${d.id} missing fig-ans mask`);
  const rects = [...d.fig.matchAll(/<rect x="(-?\d+(?:\.\d+)?)" y="(-?\d+(?:\.\d+)?)" width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/g)];
  for (const r of rects) {
    const x = +r[1], y = +r[2], w = +r[3], h = +r[4];
    assert(x >= 0 && y >= 0 && x + w <= 420 && y + h <= 196, `Drawing ${d.id} rect OOB: (${x},${y},${w}x${h})`);
  }
}
console.log('[OK] All 300 questions & 20/20 masked SVG diagrams verified');

// Unit variants & math formatting
assert(api.judge(api.by.get('S150'), '-17.5 10^-11 Pa^-1'));
assert(api.judge(api.by.get('S121'), '300欧'));
assert(api.judge({ type: '计算', a: '41', tol: 0.1, unit: 'μV/℃' }, '41 uv/c'));
assert(api.prettyMath('E_AB = 10⁻¹¹ Pa⁻¹ + Tc').includes('E<sub>AB</sub>') && api.prettyMath('10⁻¹¹').includes('<sup>−11</sup>'));
assert(api.formatStem(api.by.get('S150')).includes('stemAsk'));
assert(api.splitPoints(api.by.get('D01')).length >= 3);

// Sprint SRS check
const sprintNow = Date.parse('2027-01-01T10:00:00+08:00');
const normalNow = Date.parse('2027-01-10T10:00:00+08:00');
assert.strictEqual(api.isSprint(sprintNow), true);
assert.strictEqual(api.isSprint(normalNow), false);
api.state.log.push({ id: 'S001', mode: '练习', user: '', time: sprintNow, ok: true });
api.indexLog(sprintNow);
assert.strictEqual(api.getStats().S001.due - sprintNow, 4 * 3600000, 'Sprint L1 interval must be 4h');
api.indexLog(normalNow);
assert.strictEqual(api.getStats().S001.due - sprintNow, 24 * 3600000, 'Normal L1 interval must be 1d');

// Exam builder & archive validation
const ex7 = api.buildExam('small');
assert.strictEqual(ex7.arr.length, 7);
assert.strictEqual(ex7.arr.every(q => ['计算', '简答', '识图'].includes(q.type)), true);
assert.strictEqual(api.valid({ v: 1, log: [], stars: {}, round: { ids: ['S001'], i: 0, mode: '模考', startedAt: sprintNow, elapsedMs: 1200, submitted: true, finishedAt: sprintNow + 1200, work: { S001: { user: '', ok: true, time: sprintNow } } } }), true);
assert.strictEqual(api.valid({ v: 1, log: [], stars: {}, round: { ids: ['S001'], i: 0, mode: '模考', elapsedMs: -1, work: { S001: { user: '' } } } }), false);
console.log('[OK] Unit variants, math formatter, sprint SRS, exam builder & archive validator verified');

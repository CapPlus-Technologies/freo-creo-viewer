// Turns the raw Creo export folder into the viewer's data folder.  node build.js <exportDir> <dataDir>
const fs = require('fs'), path = require('path'), { rebuild } = require('./sketch.js'); 
// keyOf(name) gives a file's id in the viewer; comp(name) the id of the copy an assembly or drawing in this folder uses.
function build(src, out, keyOf = n => n.replace('.', '_'), comp = null) { let nSk = 0, noSk = 0; fs.mkdirSync(out, { recursive: true });
const all = fs.readdirSync(src), index = [], warn = [], broken = [];
for (const f of all.filter(x => x.endsWith('.json'))) { try {
  const o = JSON.parse(fs.readFileSync(path.join(src, f), 'utf8')), base = f.slice(0, -5), key = keyOf(o.file);
  if (o.drawing) { const pdf = all.find(x => x === base + '.pdf'); if (!pdf) { warn.push(key + ': no pdf'); continue } fs.copyFileSync(path.join(src, pdf), path.join(out, key + '.pdf')); const models = (o.models || []).map(x => String(x).toLowerCase()); index.push({ key, file: o.file, kind: 'drw', sheets: o.sheets, models, ...(comp ? { mkeys: models.map(comp).filter(Boolean) } : {}) }); continue }
  const stl = path.join(src, base + '.stl');
  if (!o.asm && fs.existsSync(stl)) {
    const b = fs.readFileSync(stl), n = b.readUInt32LE(80), a = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) a[i * 9 + j] = b.readFloatLE(84 + i * 50 + 12 + j * 4);
    o.mesh = Buffer.from(a.buffer).toString('base64'); o.triangles = n; if (!n) delete o.mesh
  } else delete o.mesh;
  // Surfaces that are not part of a solid come as a sampled sheet; add them to the mesh.
  if (o.sheet) { const a = new Float32Array(o.sheet), b = Buffer.from(a.buffer); o.triangles = (o.mesh ? o.triangles : 0) + a.length / 9; o.mesh = Buffer.concat([o.mesh ? Buffer.from(o.mesh, 'base64') : Buffer.alloc(0), b]).toString('base64'); delete o.sheet }
  if (!o.asm && !o.mesh) warn.push(key + ': no solid shape');
  for (const x of o.features) if (x.sk) { const r = rebuild(x.sk); delete x.sk; if (r) { x.sketch3d = r; nSk++ } else { x.sketchMissing = true; noSk++; warn.push(`${key} feature ${x.number}: sketch lines not found, picture only`) } }
  for (const x of o.features) { for (const s of ['s', 'v']) { const j = `${base}_${s}${x.id}.jpg`, to = `${key}_${s}${x.id}.jpg`; if (all.includes(j) && !x.sketch3d) { fs.copyFileSync(path.join(src, j), path.join(out, to)); x[s === 's' ? 'sketchPic' : 'viewPic'] = to } } if (x.info) x.info = x.info.replace(/^\uFEFF/, '').replace(/\r/g, ''); if (x.component) { x.component = x.component.toLowerCase(); if (comp) x.key = comp(x.component) || null } }
  markBase(o.features);
  if (fs.existsSync(path.join(src, base + '.stp'))) { fs.mkdirSync(path.join(out, 'step'), { recursive: true }); fs.copyFileSync(path.join(src, base + '.stp'), path.join(out, 'step', key + '.stp')) } // a real solid, for Onshape or any other CAD
  fs.writeFileSync(path.join(out, key + '.js'), `CV.add(${JSON.stringify(key)},${JSON.stringify(o)})`);
  index.push({ key, file: o.file, kind: o.asm ? 'asm' : 'prt', features: o.features.filter(x => !x.embedded && !x.base).length, ...(o.asm ? { uses: uses(o) } : {}), ...(all.includes(base + '.stp') ? {} : { noStep: 1 }) });
} catch (e) { broken.push([f, e.message]); warn.push(f + ': ' + e.message) } } // one damaged file must not stop the others
for (const x of index) if (x.kind === 'asm') try { inside(out, x.key) } catch (e) { warn.push(x.key + ': ' + e.message) }
return { index, warn, nSk, noSk, broken } }
// The planes and coordinate system every model starts with are not real features: the leading datums that depend on nothing before them.
// (One can still name a later feature as its parent, after a mirror or a rerouted reference. A default coordinate system may sit on the default planes.)
function markBase(l) { const seen = new Set(), base = new Set(); for (const x of l) { if (x.embedded) continue; const csys = x.type === 'COORDINATE SYSTEM', p = (x.parents || []).filter(q => seen.has(q)); if (base.size >= 4 || !csys && x.type !== 'DATUM PLANE' || p.length && !(csys && base.size === 3 && p.every(q => base.has(q)))) break; x.base = true; base.add(x.id); seen.add(x.id) } return base.size }
// Keeps the positions that differ from the sub-assembly's own, relative to that sub-assembly: o.inside['44/12'] = matrix.
const load = (out, k) => { try { const t = fs.readFileSync(path.join(out, k + '.js'), 'utf8'); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) } catch { return null } };
const under = (a, b) => { const m = b, d = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]), v = [m[5] * m[10] - m[6] * m[9], m[2] * m[9] - m[1] * m[10], m[1] * m[6] - m[2] * m[5], m[6] * m[8] - m[4] * m[10], m[0] * m[10] - m[2] * m[8], m[2] * m[4] - m[0] * m[6], m[4] * m[9] - m[5] * m[8], m[1] * m[8] - m[0] * m[9], m[0] * m[5] - m[1] * m[4]].map(x => x / d), r = [];
  for (let i = 0; i < 4; i++) { const p = [0, 1, 2].map(j => a[i * 4 + j] - (i === 3 ? m[12 + j] : 0)); r.push(...[0, 1, 2].map(j => p[0] * v[j] + p[1] * v[3 + j] + p[2] * v[6 + j]), i === 3 ? 1 : 0) } return r }; // a * inverse(b), both affine
function inside(out, key) { const o = load(out, key); if (!o || !o.nested) return 0; const abs = o.nested, subs = new Map(), sub = k => { if (!subs.has(k)) subs.set(k, load(out, k)); return subs.get(k) }, keep = {}; let n = 0;
  const go = (own, pre, base) => { for (const f of own.features) { if (f.type !== 'COMPONENT' || !f.key || f.status !== 'FEAT_ACTIVE') continue; const p = pre + f.id, m = pre ? abs[p] : f.matrix; if (!Array.isArray(m)) continue; if (pre) { const l = under(m, base); if (Array.isArray(f.matrix) && l.some((v, i) => Math.abs(v - f.matrix[i]) > (i < 12 ? 1e-4 : 2e-3))) { keep[p] = l.map(v => Math.round(v * 1e9) / 1e9); n++ } } const s = /_asm_|asm$/.test(f.key) && sub(f.key); if (s && s.asm) go(s, p + '/', m) } };
  go(o, '', null); delete o.nested; if (n) o.inside = keep; else delete o.inside; fs.writeFileSync(path.join(out, key + '.js'), `CV.add(${JSON.stringify(key)},${JSON.stringify(o)})`); return n }
// What an assembly holds: [id, how many]. The viewer finds the main assemblies with it.
function uses(o) { const n = new Map(); for (const f of o.features) if (f.type === 'COMPONENT' && f.key && !f.embedded && f.status === 'FEAT_ACTIVE') n.set(f.key, (n.get(f.key) || 0) + 1); return [...n] }
module.exports = { build, uses, markBase, inside };
if (require.main === module) { const [, , src, out] = process.argv, { index, warn, nSk, noSk } = build(src, out);
index.sort((a, b) => a.file.localeCompare(b.file)); fs.writeFileSync(path.join(out, 'index.js'), 'CV.index=' + JSON.stringify(index));
console.log(index.length + ' files built, ' + nSk + ' sketches as real lines, ' + noSk + ' as pictures only'); warn.forEach(w => console.log('  ! ' + w)); }

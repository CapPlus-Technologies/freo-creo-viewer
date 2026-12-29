// Finds Creo Parametric and asks its license server whether a license is free. Set CREO_DIR for an unusual place, such as D:\PTC\Creo 10.0.1.0
const fs = require('fs'), path = require('path'), { execFileSync, execFile } = require('child_process'), slash = p => p.replace(/\\/g, '/').replace(/\/+$/, '');
const parametric = d => fs.existsSync(path.join(d, 'Parametric/bin/parametric.exe')), good = d => parametric(d) && fs.existsSync(path.join(d, 'Common Files/apps/creojs/creojsweb'));
let known = null;
function list(again) { // Windows remembers where Creo was installed; the usual folders are a second try
  if (known && !again) return known; const out = []; if (process.env.CREO_DIR) return known = [slash(process.env.CREO_DIR)].filter(parametric);
  try { for (const m of execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\PTC', '/s', '/v', 'InstallLocation'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 8000 }).matchAll(/InstallLocation\s+REG_SZ\s+(.+?)[\\/]Parametric[\\/]?\s*$/gm)) out.push(slash(m[1])) } catch { }
  for (const root of [process.env.ProgramFiles, 'C:/Program Files', 'D:/Program Files', 'C:', 'D:'].filter(Boolean)) try { for (const x of fs.readdirSync(root + '/PTC')) if (/^Creo \d+\./.test(x)) out.push(slash(root + '/PTC/' + x)) } catch { }
  const seen = new Set(); return known = out.filter(d => !seen.has(d.toLowerCase()) && seen.add(d.toLowerCase()) && parametric(d)).sort((a, b) => b.split('/').pop().localeCompare(a.split('/').pop(), undefined, { numeric: true }));
}
const find = again => list(again).find(good) || null;
// The startup file to use. Without naming one, Creo can stop to ask which, on a screen nobody sees.
function psf(d) { const bin = path.join(d, 'Parametric/bin'); try { const l = fs.readdirSync(bin).filter(f => /\.psf$/i.test(f)).sort((a, b) => /^parametric\.psf$/i.test(b) - /^parametric\.psf$/i.test(a)); for (const f of l) if (/^PRODUCT=.*Parametric/m.test(fs.readFileSync(path.join(bin, f), 'latin1'))) return path.join(bin, f) } catch { } return null }

// Reads the answer of PTC's own license status tool. state: ok, busy (all in use), down (server not reached), none (server has no Creo license), unknown
function read(text, wanted) {
  const down = [...text.matchAll(/Could not connect to the server:\s*(\S+)/gi)].map(m => m[1]), up = /License Server is UP/i.test(text), l = [];
  for (const x of text.split(/\r?\n/)) { const m = /^\s+(\S+)\s+(?:(\d+)\s+(\d+)\s*$|(Uncounted.*))/.exec(x); if (m) l.push({ name: m[1].replace(/[*^]+$/, ''), used: +m[2] || 0, free: m[4] ? 1 : +m[3], locked: /locked/i.test(m[4] || '') }) }
  const mine = l.filter(x => wanted.includes(x.name)), who = [...new Set([...text.matchAll(/\((\S+@\S+?)\)\s+(\S+)/g)].filter(m => wanted.includes(m[2])).map(m => m[1]))];
  if (mine.some(x => x.free > 0 && !x.locked)) return { state: 'ok' };
  if (mine.some(x => x.used)) return { state: 'busy', who }; if (mine.length) return { state: 'ok' };
  if (up && l.length && wanted.length) return { state: 'none' }; if (!up && down.length) return { state: 'down', servers: down }; return { state: 'unknown' };
}
function license(d) {
  const f = psf(d), text = f ? fs.readFileSync(f, 'latin1') : '', env = { ...process.env, PRO_DIRECTORY: path.normalize(d + '/Common Files'), PRO_MACHINE_TYPE: 'x86e_win64' }; env.PRO_LICENSE_RES = env.PRO_DIRECTORY + '\\text\\licensing\\license.res';
  for (const m of text.matchAll(/^ENV=PTC_D_LICENSE_FILE([+-]?)=(.*?)\s*$/gm)) { const old = env.PTC_D_LICENSE_FILE; env.PTC_D_LICENSE_FILE = m[1] && old ? (m[1] === '-' ? m[2] + ';' + old : old + ';' + m[2]) : m[2] }
  const wanted = [...text.matchAll(/^ENV=CREOPMA_FEATURE_NAME[+-]?=(.*)$/gm)].flatMap(m => m[1].replace(/\(.*?\)/g, ' ').trim().split(/\s+/)).filter(Boolean), exe = path.join(d, 'Common Files/x86e_win64/obj/plpf_status.exe');
  if (!env.PTC_D_LICENSE_FILE || !fs.existsSync(exe)) return Promise.resolve({ state: 'unknown' });
  return new Promise(r => execFile(exe, ['-a'], { env, windowsHide: true, timeout: 20e3, maxBuffer: 5e6 }, (e, out) => r(read(String(out || ''), wanted))));
}
module.exports = { find, list, psf, license, read, anyCreo: () => list().length > 0 };

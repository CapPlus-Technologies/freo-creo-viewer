// Small local server behind the viewer window. It only answers this computer, and only pages opened with its own key.
// It exists so the viewer can start a conversion. Viewing alone works without it (open app/index.html).
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn, execFile } = require('child_process'), creo = require('./convert/creo.js'), problems = require('./convert/problems.js'), os = require('os');
const VERSION = '1.0.0';
const ROOT = __dirname, DATA = path.join(ROOT, 'data'), WORK = path.join(ROOT, 'work'), INFO = path.join(WORK, 'server.json'), PORT = +process.env.PORT || 47811, KEY = crypto.randomBytes(24).toString('hex');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.stp': 'model/step', '.txt': 'text/plain; charset=utf-8' };
const json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } };
let port = PORT, job = null, last = null; const clients = new Set(); let idleSince = Date.now();

// ---------- finding Creo files
const CREO = /^.+\.(prt|asm|drw)(\.\d+)?$/i;
const SKIPS = ['step', 'pictures', 'sketches', 'versions', 'drawings'], skipOf = l => Array.isArray(l) ? SKIPS.filter(x => l.includes(x)) : []; // what the user chose to leave out
async function scan(folder, sub, skip = []) {
  const out = [], todo = [folder], skipped = []; let files = 0;
  while (todo.length) {
    const d = todo.pop(); let l; try { l = await fs.promises.readdir(d, { withFileTypes: true }) } catch (e) { if (d === folder) throw new Error('That folder could not be opened.'); skipped.push({ file: d, why: 'could not be opened (' + (e.code || e.message) + ')' }); continue }
    const names = new Map(); for (const x of l) if (x.isSymbolicLink()) { if (sub) skipped.push({ file: path.join(d, x.name), why: 'a link to somewhere else; convert that place on its own' }) } else if (x.isDirectory()) { if (sub && !/^(\$RECYCLE\.BIN|System Volume Information|node_modules|\.git)$/i.test(x.name)) todo.push(path.join(d, x.name)) } else if (x.isFile() && CREO.test(x.name) && !(skip.includes('drawings') && /\.drw(\.\d+)?$/i.test(x.name))) { const n = x.name.toLowerCase().replace(/\.\d+$/, ''), v = +(/\.(\d+)$/.exec(x.name) || [0, 0])[1]; if (!names.has(n) || names.get(n).v < v) names.set(n, { v, f: x.name }) }
    if (names.size) { let bytes = 0; for (const x of names.values()) try { bytes += (await fs.promises.stat(path.join(d, x.f))).size } catch { } out.push([d, names.size, bytes]); files += names.size }
  }
  return { folders: out.sort((a, b) => a[0].localeCompare(b[0])), files, skipped };
}
function pick() { // the normal Windows folder window
  const ps = "Add-Type -AssemblyName System.Windows.Forms; $o = New-Object System.Windows.Forms.Form; $o.TopMost = $true; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = 'Choose the folder with your Creo files'; $d.ShowNewFolderButton = $false; if ($d.ShowDialog($o) -eq 'OK') { [Console]::OutputEncoding = [Text.Encoding]::UTF8; $d.SelectedPath }";
  return new Promise(r => execFile('powershell', ['-NoProfile', '-STA', '-Command', ps], { windowsHide: false }, (e, out) => r((out || '').trim())));
}

// ---------- checks before converting: stop = cannot work, warn = may not work, info = good to know
async function check() {
  const out = [], add = (level, text) => out.push({ level, text }), d = creo.find(true), all = creo.list();
  if (!d) { add('stop', all.length ? `${all[0].split('/').pop()} is installed here, but without Creo.JS. Add it with the Creo installer (Customize, Application Features, Creo.JS), then check again.` : 'Creo Parametric was not found on this computer. Converting needs a computer with a licensed copy. Convert there, then copy the viewer folder here. Viewing needs no Creo.'); return { problems: out } }
  try { fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(WORK, { recursive: true }); for (const f of [DATA, WORK]) { const t = path.join(f, 'write-test-' + process.pid); fs.writeFileSync(t, ''); fs.rmSync(t) } } catch { add('stop', `The viewer cannot save in its own folder (${ROOT}). Move the viewer to a folder you can write to, such as Documents.`) }
  try { const s = fs.statfsSync(ROOT), gb = s.bavail * s.bsize / 1e9; if (gb < 1) add('stop', `Only ${gb.toFixed(1)} GB is free on this disk. Free some space first.`); else if (gb < 10) add('warn', `Only ${gb.toFixed(1)} GB is free on this disk. A large archive may not fit.`) } catch { }
  try { if (/^\\\\/.test(fs.realpathSync.native(ROOT))) add('warn', 'The viewer is on a network drive. Converting works best from a folder on this computer. Copy it to the network afterward.') } catch { }
  const l = await creo.license(d), t = problems.license(l); if (t) add('warn', t); return { creo: d.split('/').pop(), license: l.state, problems: out };
}
// What to send when asking for help. No designs and no user name, but it does name files.
async function report() {
  const tail = (f, n) => { try { return fs.readFileSync(f, 'utf8').slice(-n).trim() } catch { return '(none)' } }, c = await check(), me = os.userInfo().username, said = tail(path.join(WORK, 'std.out'), 1e5).split('\n').filter(x => !/DLL|^Lib:/i.test(x)).join('\n').slice(-1500);
  return [`Freo ${VERSION}, Node ${process.version}, Windows ${os.release()}`, 'Creo: ' + (creo.list().map(x => x.split('/').pop()).join(', ') || 'not found') + ', using ' + (c.creo || 'none') + ', license ' + (c.license || 'not checked'), ...c.problems.map(p => p.level + ': ' + p.text), last ? 'Last conversion: ' + JSON.stringify({ ...last, failed: last.failedCount, missing: last.missing.length, skipped: last.skipped.length, noStep: last.noStep.length }) : '', '--- On the Creo screen', tail(path.join(WORK, 'windows.txt'), 1500), '--- Creo said', said, '--- Converter', tail(path.join(DATA, 'run-detail.txt'), 3000)].join('\n').replace(new RegExp(me.replace(/[^\w ]/g, '\\$&'), 'gi'), '<user>').replace(/\b\d{2,5}@[\w.-]+/g, '<license server>').replace(/[\w.-]+@[\w.-]+/g, '<someone>').replace(new RegExp('\\b' + os.hostname().replace(/[^\w]/g, '\\$&') + '\\b', 'gi'), '<this pc>');
}

// ---------- converting
async function start(folder, sub, skip = []) {
  if (job) throw new Error('A conversion is already running.'); if (!creo.find()) throw new Error('Creo with Creo.JS was not found on this computer.'); { const p = (await check()).problems.find(p => p.level === 'stop'); if (p) throw new Error(p.text); if (job) throw new Error('A conversion is already running.') }
  folder = path.resolve(String(folder || '').trim().replace(/^"|"$/g, '')); job = { folder, files: 0, starting: true };
  try {
    const s = await scan(folder, sub, skip); if (!s.files) throw new Error(`No Creo parts${skip.includes('drawings') ? ' or' : ','} assemblies${skip.includes('drawings') ? '' : ' or drawings'} were found there.`);
    fs.mkdirSync(WORK, { recursive: true }); fs.mkdirSync(DATA, { recursive: true }); for (const f of [path.join(DATA, 'STOP'), path.join(WORK, 'progress.json')]) fs.rmSync(f, { force: true });
    const list = path.join(WORK, 'folders.json'); fs.writeFileSync(list, JSON.stringify(s.folders)); const began = Date.now();
    const p = spawn(process.execPath, [path.join(ROOT, 'convert', 'all.js'), DATA, list], { cwd: ROOT, env: { ...process.env, SKIP: skip.join(',') }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); let text = ''; p.on('error', e => text += '\nSTOPPED: ' + e.message); for (const o of [p.stdout, p.stderr]) o.on('data', x => text = (text + x).slice(-20000));
    job = { folder, files: s.files, at: Date.now() }; const skipped = s.skipped; last = null;
    p.on('close', code => { const st = json(path.join(DATA, 'state.json')) || { index: {}, failed: {} }, stopped = /Stopped on request/.test(text) || job.stop, err = ([...text.matchAll(/STOPPED: (.*)/g)].pop() || [])[1], partial = [...text.matchAll(/^batch (\d+) of.*STOPPED/gm)].length, missing = Object.entries(st.missing || {}).filter(([d]) => d.toLowerCase().startsWith(folder.toLowerCase())); const failed = Object.values(st.failed).filter(x => x.file.toLowerCase().startsWith(folder.toLowerCase())), mine = new Set(Object.entries(st.dirs || {}).filter(([d]) => d.toLowerCase().startsWith(folder.toLowerCase())).flatMap(([, l]) => l.map(x => x[0]))); last = { folder, skipped, noStep: Object.values(st.index).filter(x => x.noStep && !(x.lacks || []).includes('step') && mine.has(x.key)).map(x => ({ file: x.file, why: '' })), failedCount: failed.length, files: job.files, added: Object.values(st.index).filter(x => +x.run >= began).length, left: skip, stopped: !!stopped, error: stopped ? null : err ? problems.plain(err) : code ? 'The converter stopped without saying why. Press Copy details to see more.' : null, partial, missing: missing.map(([d, l]) => ({ file: d, why: l.join(', ') })).slice(0, 200), failed: failed.slice(0, 2000) }; job = null });
  } catch (e) { job = null; throw e }
}
const status = () => ({ creo: (creo.find() || '').split('/').pop() || null, anyCreo: creo.anyCreo(), job: job && { folder: job.folder, files: job.files, stopping: !!job.stop, ...(p => p ? { done: Math.min(job.files, (p.base || 0) + (p.done || 0)), file: p.file, waiting: p.waiting } : {})(json(path.join(WORK, 'progress.json'))) }, last });

// ---------- web server
const allowed = r => { const h = r.headers.host; return h === `127.0.0.1:${port}` && (!r.headers.origin || r.headers.origin === `http://${h}`) && (!r.headers['sec-fetch-site'] || ['same-origin', 'none'].includes(r.headers['sec-fetch-site'])) }, hasKey = r => (r.headers.cookie || '').split(/; */).includes('key' + port + '=' + KEY);
const body = r => new Promise((ok, no) => { let s = ''; r.on('data', x => { s += x; if (s.length > 1e5) { no(new Error('too long')); r.destroy() } }); r.on('end', () => { try { ok(s ? JSON.parse(s) : {}) } catch (e) { no(e) } }) });
// Opens File Explorer with the file selected. Windows leaves a window opened by a helper behind the others, so it is then asked to come forward. Windows only allows that right after a key press, hence F15, a key nothing uses.
function reveal(f) {
  spawn('explorer.exe', [`/select,"${f}"`], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore' }).unref();
  const ps = "$a = New-Object -ComObject Shell.Application; $n = $null; for ($i = 0; $i -lt 50 -and -not $n; $i++) { foreach ($w in $a.Windows()) { try { if (@($w.Document.SelectedItems() | Where-Object { $_.Path -eq $env:SHOW_FILE }).Count) { $n = $w.LocationName } } catch { } }; if (-not $n) { Start-Sleep -Milliseconds 100 } }; if ($n) { $s = New-Object -ComObject WScript.Shell; for ($i = 0; $i -lt 5; $i++) { $s.SendKeys('{F15}'); if ($s.AppActivate($n)) { break }; Start-Sleep -Milliseconds 100 } }";
  execFile('powershell', ['-NoProfile', '-Command', ps], { windowsHide: true, timeout: 15000, env: { ...process.env, SHOW_FILE: f } }, () => { });
}
const server = http.createServer(async (q, a) => {
  const send = (code, o) => { a.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); a.end(JSON.stringify(o)) };
  try {
    if (!allowed(q)) return send(403, { error: 'Not allowed.' }); const u = new URL(q.url, 'http://127.0.0.1'), p = decodeURIComponent(u.pathname);
    if (p === '/' && u.searchParams.get('key') === KEY) { a.writeHead(302, { 'Set-Cookie': `key${port}=${KEY}; Path=/; HttpOnly; SameSite=Strict`, Location: '/app/index.html' }); return a.end() }
    if (!hasKey(q)) return send(403, { error: 'Open the viewer with Start.cmd.' });
    if (p === '/api/events') { a.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); a.write(`data: ${JSON.stringify(status())}\n\n`); clients.add(a); q.on('close', () => { clients.delete(a); idleSince = Date.now() }); return }
    if (p.startsWith('/api/')) { if (q.method !== 'POST' || !/^application\/json/.test(q.headers['content-type'] || '')) return send(405, { error: 'Not allowed.' }); const b = await body(q);
      if (p === '/api/reveal') { const f = path.join(DATA, 'step', path.basename(String(b.key)) + '.stp'); if (!fs.existsSync(f)) return send(404, { error: 'The STEP file is not there anymore.' }); if (!process.env.NO_OPEN) reveal(f); return send(200, { file: f }) }
      if (p === '/api/pick') return send(200, { folder: await pick() });
      if (p === '/api/check') return send(200, await check()); if (p === '/api/report') return send(200, { text: await report() });
      if (p === '/api/scan') { const s = await scan(path.resolve(String(b.folder).trim().replace(/^"|"$/g, '')), b.sub, skipOf(b.skip)); return send(200, { folders: s.folders.length, files: s.files, skipped: s.skipped.length }) }
      if (p === '/api/convert') { await start(b.folder, b.sub, skipOf(b.skip)); return send(200, status()) }
      if (p === '/api/stop') { if (job) { job.stop = true; fs.writeFileSync(path.join(DATA, 'STOP'), '') } return send(200, status()) }
      return send(404, { error: 'Not found.' }) }
    const f = path.normalize(path.join(ROOT, p)); if (q.method !== 'GET' || !['app', 'data', 'sample'].some(d => f.startsWith(path.join(ROOT, d) + path.sep))) return send(404, { error: 'Not found.' });
    fs.stat(f, (e, s) => { if (e || !s.isFile()) return send(404, { error: 'Not found.' }); a.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); fs.createReadStream(f).on('error', () => a.destroy()).pipe(a) });
  } catch (e) { if (!a.headersSent) send(400, { error: problems.plain(e.message) }) }
});
setInterval(() => { const d = `data: ${JSON.stringify(status())}\n\n`; for (const c of clients) c.write(d); if (!clients.size && !job && Date.now() - idleSince > 20e3) { try { if ((json(INFO) || {}).key === KEY) fs.rmSync(INFO) } catch { } process.exit(0) } }, 1000); // closes by itself after the last window

function show(port, key) { const url = `http://127.0.0.1:${port}/?key=${key}`; if (process.env.NO_OPEN) return console.log(url); const edge = ['ProgramFiles(x86)', 'ProgramFiles'].map(k => path.join(process.env[k] || '', 'Microsoft/Edge/Application/msedge.exe')).find(x => fs.existsSync(x)); (edge ? spawn(edge, ['--app=' + url, '--window-size=1500,950'], { detached: true, stdio: 'ignore' }) : spawn('rundll32', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore' })).unref() }
function running() { const i = json(INFO); if (!i) return Promise.resolve(false); return new Promise(r => { const q = http.get({ host: '127.0.0.1', port: i.port, path: '/?key=' + i.key, timeout: 1500 }, a => { a.resume(); r(a.statusCode === 302 && i) }); q.on('error', () => r(false)); q.on('timeout', () => { q.destroy(); r(false) }) }) }
(async () => { const i = await running(); if (i) { show(i.port, i.key); return setTimeout(() => process.exit(0), 500) }
  server.on('error', e => { if (e.code === 'EADDRINUSE' && port < PORT + 20) server.listen(++port, '127.0.0.1'); else { console.error(e.message); process.exit(1) } });
  server.on('listening', () => { try { fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(INFO, JSON.stringify({ port, key: KEY })) } catch { } idleSince = Date.now() + 40e3; show(port, KEY) }); server.listen(port, '127.0.0.1') })();

// Turns what went wrong into something a person can act on.
const LICENSE = { '-4': 'All Creo licenses are in use right now. Close Creo on another computer, then try again.', '-9': 'The Creo license belongs to a different computer.', '-10': 'The Creo license has expired.', '-5': 'The license server has no license for this version of Creo Parametric.', '-15': 'The Creo license server could not be reached. Check that this computer is on the office network or VPN.' };
Object.assign(LICENSE, { '-7': LICENSE['-15'], '-16': LICENSE['-15'], '-96': LICENSE['-15'], '-97': LICENSE['-15'], '-18': LICENSE['-5'], '-21': LICENSE['-5'] });
const NORMAL = /^(Retrieval|Creo Parametric.*|Chrome Legacy Window|Creo)$/i;
// Why Creo did not get going. Without `why` it answers only when the cause is certain.
function why({ said = '', shown = '', blocked = '', why }) {
  if (/not digitally signed|running scripts is disabled|UnauthorizedAccess/i.test(blocked)) return 'Windows blocked one of Freo\'s scripts, usually because it was downloaded. Delete this folder, right-click the zip, choose Properties, tick Unblock, and extract it again. If that does not help, your IT team may not allow scripts.';
  if (blocked.trim()) return 'Windows did not let the converter start Creo out of sight. Security software may have blocked it. Windows said: ' + blocked.replace(/\s+/g, ' ').trim().slice(0, 200);
  const failed = /License request failed/i.test(said) || /^# .*licen[sc]e/im.test(shown);
  if (failed) { const code = (/(?:^|\n)\s*(-\d+)[:,]/.exec(said) || [])[1], more = (/(?:^|\n)\s*-\d+[^\n]*/.exec(said) || [''])[0].trim(); return (LICENSE[code] || 'Creo could not get a license.') + (more ? ` (Creo said: ${more})` : '') }
  const ask = [...new Set(shown.split(/\r?\n/).filter(x => x.startsWith('# ')).map(x => x.slice(2).trim()).filter(x => x && !NORMAL.test(x)))];
  if (ask.some(x => /startup configuration/i.test(x))) return 'Creo asks which startup configuration to use. Keep only one Creo Parametric startup file, or set one as the default, then try again.';
  if (!why) return null; if (ask.length) return `Creo is waiting for an answer to “${ask[0]}”. Open Creo yourself, answer it, close Creo and try again.`;
  if (why === 'Creo stopped') return 'Creo closed by itself while starting. Open Creo yourself to check that it works, close it and try again.';
  return 'Creo opened, but the converting script did not run. Check that Creo opens normally and that Creo.JS is installed, then try again.';
}
// Before starting: what the license server said
function license(l) { const here = '@' + require('os').hostname().toLowerCase(); return l.state === 'busy' && l.who && l.who.length && l.who.every(w => w.toLowerCase().endsWith(here)) ? 'Creo is already running on this computer and uses the license. Save your work and close it. If you start now, converting waits until Creo is closed.' : l.state === 'busy' ? 'All Creo licenses are in use' + (l.who && l.who.length ? ' by ' + l.who.slice(0, 3).join(', ') : '') + '. Close Creo there, then check again.' : l.state === 'down' ? `The Creo license server could not be reached (${l.servers.slice(0, 3).join(', ')}). Check that this computer is on the office network or VPN.` : l.state === 'none' ? 'The license server works, but has no license for this version of Creo Parametric.' : null }
// Errors from Windows or Node
function plain(m) { m = String(m || ''); return /ENOSPC/.test(m) ? 'The disk is full. Free some space and convert the same folder again; finished files are kept.' : /EACCES|EPERM|EROFS/.test(m) ? 'A file could not be written. Check that the viewer folder is not read-only and that security software is not blocking it. (' + m.slice(0, 160) + ')' : /ENOENT.*(scandir|open)/.test(m) ? 'A folder disappeared while converting. Check that the network drive is connected. (' + m.slice(0, 160) + ')' : m }
module.exports = { why, license, plain };

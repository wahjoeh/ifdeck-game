// Validates every world file in js/worlds/ — run:  node tools/check-worlds.js
//
// World schema (see js/worlds/lab.js for a full example):
//   id, tier (1-4), icon, name, sub, color, palette[3], echoTypes[], boss (key of BOSSES), rift[] (world ids),
//   intro, introId, learn { f, id, ex[[en, id]] }, pool?: 'all' (final world: uses every world's pairs)
//   pairs[]  { if, res, t (0|1|2|3|'m32'|'m23'), id (Indonesian), imp? (result is a command) }  — at least 16
//   fix[]    { s, wrong, fix, opts[], t, why }   wrong must be in s, fix in opts, the fixed sentence must be correct
//   verb[]   { s with {verb} blanks, ans[[...]] one list per blank, t, why }
//   reality[]{ s, q, a, no[[text, why]], why }
//   echo[]   { s, ask:'type', type } | { s, ask:'meaning', q, a, no[[text, why]] }
//   write[]  { p, pId, type (0-3|'mixed'|'any'), need[], inv?, starters[], model }   the model must pass the checker
//   vocab    { word: { d, id, ex } }  — at least 8
// Every card sentence is run through the same grammar engine the game uses (js/grammar.js).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const ctx = { console, window: {}, document: { addEventListener() {}, getElementById() { return null; } }, localStorage: { getItem: () => null, setItem() {} } };
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
load('js/core.js'); load('js/grammar.js'); load('js/data.js');
const worldFiles = fs.readdirSync(path.join(root, 'js/worlds')).filter((f) => f.endsWith('.js'));
worldFiles.forEach((f) => load('js/worlds/' + f));
const G = (expr) => vm.runInContext(expr, ctx);
const WORLDS = G('WORLDS'), BOSSES = G('BOSSES'), PERKS = G('PERKS'), Rich = G('Rich'), GLOSSARY = G('GLOSSARY');
const analyze = G('analyze'), checkWriting = G('checkWriting'), pairForms = G('pairForms'), joinClauses = G('joinClauses'), answerOk = G('answerOk');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const verbose = process.argv.includes('-v');
let errors = 0, warns = 0, infos = 0;
const err = (id, msg) => { errors++; console.log(`✗ ${id}: ${msg}`); };
const warn = (id, msg) => { warns++; console.log(`! ${id}: ${msg}`); };
const info = (id, msg) => { infos++; if (verbose) console.log(`· ${id}: ${msg}`); };
const need = (id, o, keys, where) => keys.forEach((k) => { if (o == null || o[k] == null || o[k] === '') err(id, `missing ${where}.${k}`); });
const T_OK = [0, 1, 2, 3, 'm32', 'm23'];
const sameType = (a, t) => (t === 'mix' ? a === 'm32' || a === 'm23' : a === t);
const vocabOk = (key) => { key = key.toLowerCase(); return WORLDS.some((w) => w.vocab && w.vocab[key]) || GLOSSARY[key]; };
const marks = (s, id) => (String(s).match(/\[\[([^\]]+)\]\]/g) || []).forEach((m) => {
  const inner = m.slice(2, -2), key = (inner.includes('|') ? inner.split('|')[1] : inner).trim();
  if (!vocabOk(key)) err(id, `vocab mark [[${inner}]] has no entry`);
});
const ids = new Set(), allIf = new Map(), allRes = new Map();
WORLDS.forEach((w) => {
  const id = w.id || '(no id)';
  if (ids.has(id)) err(id, 'duplicate world id'); ids.add(id);
  const file = worldFiles.find((f) => fs.readFileSync(path.join(root, 'js/worlds', f), 'utf8').includes(`id: '${id}'`));
  if (!file || !html.includes(`js/worlds/${file}`)) err(id, `index.html has no <script> for its file (${file})`);
  need(id, w, ['tier', 'icon', 'name', 'sub', 'color', 'palette', 'echoTypes', 'boss', 'rift', 'intro', 'introId', 'learn', 'fix', 'verb', 'reality', 'echo', 'write', 'vocab'], 'world');
  if (!(w.tier >= 1 && w.tier <= 4)) err(id, 'tier must be 1-4');
  if (!BOSSES[w.boss]) err(id, `unknown boss "${w.boss}"`);
  (w.rift || []).forEach((r) => { if (!WORLDS.some((x) => x.id === r)) err(id, `rift world "${r}" does not exist`); });
  if (!Array.isArray(w.palette) || w.palette.length !== 3) err(id, 'palette needs 3 colours');
  need(id, w.learn, ['f', 'id', 'ex'], 'learn');
  // ----- card pairs
  const all = w.pool === 'all';
  if (!all && w.pairs.length < 16) err(id, `needs at least 16 pairs (has ${w.pairs.length})`);
  const seenIf = new Set(), seenRes = new Set();
  w.pairs.forEach((p, i) => {
    const pid = `${id}.pairs[${i}]`;
    need(pid, p, ['if', 'res', 't', 'id'], 'pair');
    if (!T_OK.includes(p.t)) err(pid, `bad type ${p.t}`);
    if (!/^(If|Unless|Had|Were|Should) /.test(p.if)) err(pid, 'if-card must start with If / Unless / Had / Were / Should');
    if (/[.,!?]$/.test(p.if) || /[.,!?]$/.test(p.res)) err(pid, 'card texts must not end with punctuation');
    if (/^[A-Z]/.test(p.res) && !/^(I\b|I’|Pak |Bu )/.test(p.res)) warn(pid, `result card starts with a capital: "${p.res}"`);
    if (seenIf.has(p.if)) err(pid, 'duplicate if-card in this world'); seenIf.add(p.if);
    if (seenRes.has(p.res)) err(pid, 'duplicate result card in this world'); seenRes.add(p.res);
    if (allIf.has(p.if)) warn(pid, `same if-card also in ${allIf.get(p.if)}`); allIf.set(p.if, id);
    if (allRes.has(p.res)) warn(pid, `same result card also in ${allRes.get(p.res)}`); allRes.set(p.res, id);
    const f = pairForms(p);
    [[joinClauses(p.if, p.res, true, false), 'if-first'], [joinClauses(p.res, p.if, false, true), 'result-first']].forEach(([s, how]) => {
      const a = analyze(s);
      if (!a.cond) { err(pid, `${how}: not recognised as a conditional: ${s}`); return; }
      if (a.type !== p.t) err(pid, `${how}: analyser says ${a.type} (${a.ifForm}+${a.resForm}), data says ${p.t}: ${s}`);
      else if (a.ifForm !== f.i || a.resForm !== f.r) err(pid, `${how}: forms ${a.ifForm}+${a.resForm} differ from declared ${f.i}+${f.r}: ${s}`);
      if (a.flags.length) err(pid, `${how}: flags ${a.flags.join(',')}: ${s}`);
      if (!a.comma.ok) err(pid, `${how}: comma check failed: ${s}`);
    });
  });
  // ----- mini-challenges
  const MIN = { fix: 5, verb: 5, reality: 4, echo: 4, write: 3 };
  Object.keys(MIN).forEach((k) => { const m = all ? 2 : MIN[k]; if ((w[k] || []).length < m) err(id, `needs at least ${m} ${k} items`); });
  w.fix.forEach((x, i) => {
    const xid = `${id}.fix[${i}]`;
    need(xid, x, ['s', 'wrong', 'fix', 'opts', 't', 'why'], 'fix');
    if (x.s.split(x.wrong).length !== 2) err(xid, `"${x.wrong}" must appear exactly once in the sentence`);
    if (!x.opts.includes(x.fix)) err(xid, 'opts must include the fix');
    if (x.opts.includes(x.wrong)) err(xid, 'opts must not include the wrong form');
    if (new Set(x.opts).size !== x.opts.length) err(xid, 'duplicate opts');
    const fixed = x.s.replace(x.wrong, x.fix), a = analyze(fixed);
    if (!sameType(a.type, x.t)) err(xid, `fixed sentence analysed as ${a.type}, expected ${x.t}: ${fixed}`);
    if (a.flags.length) err(xid, `fixed sentence has flags ${a.flags.join(',')}: ${fixed}`);
    const b = analyze(x.s);
    if (b.type === a.type && !b.flags.length && b.comma.ok) info(xid, `the analyser cannot see the error itself (agreement): ${x.s}`);
  });
  w.verb.forEach((x, i) => {
    const xid = `${id}.verb[${i}]`;
    need(xid, x, ['s', 'ans', 't', 'why'], 'verb');
    const blanks = x.s.match(/\{[^}]+\}/g) || [];
    if (blanks.length !== x.ans.length) err(xid, `${blanks.length} blanks but ${x.ans.length} answer lists`);
    x.ans.forEach((a, k) => { if (!Array.isArray(a) || !a.length) err(xid, `ans[${k}] must be a non-empty list`); else if (!answerOk(a[0], a)) err(xid, `answer matcher rejects its own answer "${a[0]}"`); });
    let k = 0; const filled = x.s.replace(/\{[^}]+\}/g, () => (x.ans[k++] || [''])[0]);
    const a = analyze(filled);
    if (!sameType(a.type, x.t)) err(xid, `filled sentence analysed as ${a.type}, expected ${x.t}: ${filled}`);
    if (a.flags.length) err(xid, `filled sentence has flags ${a.flags.join(',')}: ${filled}`);
  });
  w.reality.forEach((x, i) => {
    const xid = `${id}.reality[${i}]`;
    need(xid, x, ['s', 'q', 'a', 'no', 'why'], 'reality');
    if (!Array.isArray(x.no) || x.no.length < 2) err(xid, 'needs at least 2 wrong options');
    (x.no || []).forEach((n) => { if (!n[0] || !n[1]) err(xid, 'each wrong option needs [text, why]'); if (n[0] === x.a) err(xid, 'a wrong option equals the answer'); });
    const a = analyze(Rich.plain(x.s)); if (!a.cond || a.type == null) err(xid, `sentence is not a valid conditional: ${x.s}`);
    marks(x.s, xid); marks(x.a, xid); (x.no || []).forEach((n) => marks(n[0], xid));
  });
  w.echo.forEach((x, i) => {
    const xid = `${id}.echo[${i}]`;
    need(xid, x, ['s', 'ask'], 'echo');
    const a = analyze(x.s);
    if (!a.cond || a.type == null || a.flags.length) err(xid, `sentence is not a clean conditional: ${x.s}`);
    if (x.ask === 'type') {
      if (!sameType(a.type, x.type)) err(xid, `analyser says ${a.type}, data says ${x.type}: ${x.s}`);
      if (!w.echoTypes.includes(x.type)) err(xid, `type ${x.type} is not in echoTypes`);
    } else if (x.ask === 'meaning') {
      need(xid, x, ['q', 'a', 'no'], 'echo');
      if (!x.no || x.no.length < 2) err(xid, 'needs at least 2 wrong options');
      marks(x.a, xid); (x.no || []).forEach((n) => marks(n[0], xid));
    } else err(xid, 'ask must be "type" or "meaning"');
  });
  w.write.forEach((x, i) => {
    const xid = `${id}.write[${i}]`;
    need(xid, x, ['p', 'pId', 'type', 'starters', 'model'], 'write');
    const r = checkWriting(x.model, x.type, { need: x.need, inv: x.inv });
    r.checks.filter((c) => !c.ok).forEach((c) => err(xid, `model fails check "${c.label}": ${x.model}`));
  });
  const vk = Object.keys(w.vocab || {});
  if (vk.length < 8) err(id, `needs at least 8 vocab words (has ${vk.length})`);
  vk.forEach((k) => need(`${id}.vocab.${k}`, w.vocab[k], ['d', 'id', 'ex'], 'vocab'));
});
// ----- shared data
const pids = new Set();
PERKS.forEach((p) => { if (pids.has(p.id)) err('PERKS', `duplicate perk ${p.id}`); pids.add(p.id); if (!p.fx && !p.special) err('PERKS', `${p.id} has no fx or special`); });
[1, 2, 3, 4].forEach((t) => { if (!WORLDS.some((w) => w.tier === t)) err('WORLDS', `no world in tier ${t}`); });
console.log(`\n${WORLDS.length} worlds, ${WORLDS.reduce((n, w) => n + w.pairs.length, 0)} card pairs checked: ${errors} error(s), ${warns} warning(s)` + (infos ? `, ${infos} note(s) (-v to show)` : '') + '.');
process.exit(errors ? 1 : 0);

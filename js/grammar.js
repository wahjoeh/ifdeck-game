'use strict';
/* ============================================================
   GRAMMAR ENGINE: verb forms, clause-tense detection,
   conditional analysis, glitch explanations, contraction-aware
   answer matching and the "Write your multiverse" checker.
   Pure logic (no DOM) so the validator can run it in node.
   ============================================================ */

/* ---------- irregular verbs: base past participle ---------- */
const IRREG_LIST = ('be was been|have had had|do did done|go went gone|get got got|make made made|take took taken|see saw seen|know knew known|'
  + 'eat ate eaten|drink drank drunk|give gave given|come came come|become became become|buy bought bought|bring brought brought|think thought thought|'
  + 'tell told told|say said said|find found found|leave left left|feel felt felt|keep kept kept|meet met met|pay paid paid|sell sold sold|send sent sent|'
  + 'spend spent spent|stand stood stood|understand understood understood|win won won|lose lost lost|forget forgot forgotten|write wrote written|'
  + 'drive drove driven|ride rode ridden|fly flew flown|grow grew grown|throw threw thrown|wear wore worn|wake woke woken|sleep slept slept|'
  + 'oversleep overslept overslept|swim swam swum|sing sang sung|run ran run|begin began begun|break broke broken|choose chose chosen|fall fell fallen|'
  + 'hide hid hidden|speak spoke spoken|steal stole stolen|catch caught caught|teach taught taught|fight fought fought|hear heard heard|hold held held|'
  + 'lend lent lent|put put put|cut cut cut|let let let|set set set|hit hit hit|read read read|shut shut shut|cost cost cost|hurt hurt hurt|'
  + 'build built built|learn learnt learnt|burn burnt burnt|freeze froze frozen|mean meant meant|sit sat sat|feed fed fed|light lit lit|shine shone shone|'
  + 'show showed shown|draw drew drawn|blow blew blown|forgive forgave forgiven|bite bit bitten|shake shook shaken|ring rang rung|sink sank sunk|'
  + 'lead led led|dig dug dug|hang hung hung|spread spread spread|split split split|quit quit quit|bet bet bet|upset upset upset|beat beat beaten|'
  + 'rise rose risen|mistake mistook mistaken|overhear overheard overheard|swing swung swung|stick stuck stuck|sweep swept swept|deal dealt dealt|'
  + 'bend bent bent|lie lay lain|prove proved proven|tear tore torn|wind wound wound|undo undid undone|overeat overate overeaten|rebuild rebuilt rebuilt').split('|');
const BASE = new Set(), PAST = new Map(), PP = new Map();
IRREG_LIST.forEach((row) => { const [b, p, pp] = row.split(' '); BASE.add(b); PAST.set(p, b); PP.set(pp, b); });
PAST.set('were', 'be'); PP.set('gotten', 'get');
/* words ending in -ed that are not past forms, or are normally adjectives */
const ED_NOT = new Set(['bed', 'shed', 'red', 'wed', 'hundred', 'sacred', 'naked', 'wicked', 'beloved', 'tired', 'bored', 'excited', 'interested', 'worried',
  'scared', 'surprised', 'confused', 'married', 'crowded', 'talented', 'skilled', 'used', 'advanced', 'detailed', 'experienced', 'limited', 'unlimited',
  'colored', 'coloured', 'salted', 'frightened', 'amazed', 'annoyed', 'pleased', 'satisfied', 'embarrassed', 'disappointed', 'relaxed', 'stressed',
  'sacred', 'ragged', 'rugged', 'kindred', 'speed', 'seed', 'need', 'feed', 'indeed', 'hatred', 'sled', 'shred', 'bled', 'naked', 'fried', 'tied']);
const isRegEd = (w) => /^[a-z]{2,}ed$/.test(w) && !/eed$/.test(w) && !ED_NOT.has(w) && !/^un[a-z]+ed$/.test(w);
const isPP = (w) => PP.has(w) || isRegEd(w);
const isPastV = (w) => PAST.has(w) || isRegEd(w);
const pastOnly = (w) => PAST.has(w) && !BASE.has(w) && !PP.has(w);
const ppOnly = (w) => PP.has(w) && !BASE.has(w) && !PAST.has(w);

const PRON = new Set(['i', 'you', 'he', 'she', 'it', 'we', 'they']);
const DET = new Set(['my', 'your', 'his', 'her', 'our', 'their', 'the', 'a', 'an', 'this', 'that', 'these', 'those', 'its', 'some', 'every', 'no']);
const SUBJ_START = new Set([...PRON, ...DET, 'people', 'everyone', 'everybody', 'nobody', 'someone', 'somebody', 'students', 'life', 'there', 'anyone', 'water', 'plants']);
const ADV = new Set(['not', 'never', 'always', 'probably', 'definitely', 'certainly', 'still', 'also', 'really', 'just', 'surely', 'even', 'ever', 'soon', 'already', 'only', 'all', 'both', 'so', 'easily', 'immediately', 'then', 'usually', 'often', 'happily', 'gladly', 'actually', 'quickly']);
const LINK = new Set(['am', 'is', 'are', 'was', 'were', 'be', 'been', 'feel', 'feels', 'felt', 'get', 'gets', 'got', 'look', 'looks', 'seem', 'seems', 'become', 'becomes', 'very', 'so', 'too', 'a', 'an', 'the', 'more', 'most', 'really', 'quite']);
const IMP = new Set(['call', 'tell', 'contact', 'report', 'ask', 'take', 'bring', 'send', 'wait', 'come', 'go', 'let', 'check', 'visit', 'text', 'try', 'use', 'remember',
  'keep', 'stay', 'wear', 'drink', 'turn', 'press', 'put', 'close', 'open', 'give', 'help', 'follow', 'pay', 'sit', 'listen', 'read', 'write', 'look', 'please',
  'switch', 'charge', 'save', 'leave', 'buy', 'return', 'show', 'inform', 'join', 'stop', 'be', 'eat', 'do', 'don\'t', 'never', 'find', 'meet', 'clean']);
const MODAL_W = new Set(['will', 'can', 'may', 'must', 'shall']);
const MODAL_D = new Set(['would', 'could', 'might']);
const NOT_BASE_ING = new Set(['bring', 'sing', 'ring', 'swing', 'sting', 'cling', 'fling', 'string', 'spring', 'king', 'thing']);

const NOUNISH = new Set(['fun', 'time', 'money', 'breakfast', 'lunch', 'dinner', 'homework', 'enough', 'more', 'less', 'fewer', 'lots', 'plenty', 'nothing',
  'everything', 'something', 'anything', 'many', 'much', 'any', 'no', 'some', 'to', 'two', 'three', 'free', 'extra', 'better', 'great', 'peace', 'power', 'food', 'courage', 'friends']);
/* index of the verb after a subject that starts at index s (pronoun, "the + noun", or one noun) */
function verbAfterSubject(W, s) {
  let k = s;
  if (DET.has(W[k])) { k += 2; if (W[k] && !looksBase(W[k]) && !isPastV(W[k]) && !/s$/.test(W[k]) && W[k + 1]) k++; } else k += 1;
  while (W[k] && ADV.has(W[k])) k++;
  return k;
}
/* a word right after a modal should be the base form (V1) */
function looksBase(w) {
  if (!w) return false;
  if (BASE.has(w)) return true;
  if (pastOnly(w) || ppOnly(w) || isRegEd(w)) return false;
  if (/ing$/.test(w) && w.length > 4 && !NOT_BASE_ING.has(w)) return false;
  if (/[^su]s$/.test(w) && !/(ss|us|is)$/.test(w)) return false;
  if (w === 'has' || w === 'does' || w === 'goes') return false;
  return true;
}

/* ---------- tokenising ---------- */
function tokenize(s) {
  const parts = String(s).match(/[A-Za-z’'-]+|\d+(?:[.,]\d+)*[%°]?[A-Za-z]*|[^\sA-Za-z\d]|\s+/g) || [];
  let wi = 0;
  return parts.map((t) => {
    const isW = /^[A-Za-z’'-]+$/.test(t) || /^\d/.test(t);
    return { t, isW, wi: isW ? wi++ : -1 };
  });
}
/* expand contractions; each item keeps the index (o) of the sentence word it came from */
function expandWords(list) { // list: [{w (lower), o}]
  const out = [];
  list.forEach(({ w, o }) => {
    w = w.replace(/’/g, "'");
    const push = (...xs) => xs.forEach((x) => out.push({ w: x, o }));
    if (w === "won't") push('will', 'not');
    else if (w === "can't" || w === 'cannot') push('can', 'not');
    else if (w === "shan't") push('shall', 'not');
    else if (/n't$/.test(w)) push(w.slice(0, -3), 'not');
    else if (/'ve$/.test(w)) { const st = w.slice(0, -3); if (/'d$/.test(st)) push(st.slice(0, -2), "'d", 'have'); else push(st, 'have'); }
    else if (/'ll$/.test(w)) push(w.slice(0, -3), 'will');
    else if (/'d$/.test(w)) push(w.slice(0, -2), "'d");
    else if (/'re$/.test(w)) push(w.slice(0, -3), 'are');
    else if (/'m$/.test(w)) push(w.slice(0, -2), 'am');
    else if (/'s$/.test(w)) { const st = w.slice(0, -2); if (['he', 'she', 'it', 'that', 'there', 'what', 'who', 'here'].includes(st)) push(st, 'is'); else push(st); }
    else if (/'$/.test(w)) push(w.slice(0, -1));
    else push(w);
  });
  // resolve 'd → had (before a past participle) or would
  out.forEach((x, i) => {
    if (x.w !== "'d") return;
    let j = i + 1; while (out[j] && ADV.has(out[j].w)) j++;
    const nx = out[j] ? out[j].w : '';
    x.w = (nx === 'better' || (isPP(nx) && !BASE.has(nx) && nx !== 'have')) ? 'had' : 'would';
  });
  return out;
}

/* ---------- clause forms ---------- */
/* if-clause forms: pres · past · pp · should ;  result forms: pres · imp · will · would · wh · past · pperf */
function ifForm(ws, inv) {
  const W = ws.map((x) => x.w), flags = [], vp = [];
  if (inv) {
    const aux = W[0], k = verbAfterSubject(W, 1);
    if (aux === 'should') {
      const v = [0]; if (W[k]) { v.push(k); if (!looksBase(W[k])) flags.push('baseAfterShould'); }
      return { form: 'should', flags, vp: v };
    }
    if (aux === 'were') return { form: 'past', flags, vp: [0] };
    if (aux === 'was') { flags.push('wasInversion'); return { form: 'past', flags, vp: [0] }; }
    if (aux === 'had') {
      const v = [0];
      if (W[k] && (isPP(W[k]) || W[k] === 'been')) v.push(k);
      else if (W[k] && (pastOnly(W[k]) || BASE.has(W[k]))) { v.push(k); flags.push('ppAfterHad'); }
      return { form: 'pp', flags, vp: v };
    }
  }
  // will / would inside the if-clause
  const mi = W.findIndex((w) => w === 'will' || w === 'would');
  if (mi >= 0) { flags.push('modalInIf'); vp.push(mi); if (W[mi + 1]) vp.push(mi + 1); }
  // had + V3
  const hi = W.indexOf('had');
  if (hi >= 0) {
    let j = hi + 1; while (W[j] && ADV.has(W[j])) j++;
    const w = W[j];
    if (w && (isPP(w) || w === 'been')) return { form: 'pp', flags, vp: vp.concat([hi, j]) };
    if (w && (pastOnly(w) || (BASE.has(w) && !PP.has(w)))) { flags.push('ppAfterHad'); return { form: 'pp', flags, vp: vp.concat([hi, j]) }; }
    return { form: 'past', flags, vp: vp.concat([hi]) };
  }
  if (mi >= 0) {
    // "If it will rain" → the student meant a present-time condition; "If I would be" → past
    return { form: W[mi] === 'would' ? 'past' : 'pres', flags, vp };
  }
  const wr = W.indexOf('were'); if (wr >= 0) return { form: 'past', flags, vp: [wr] };
  const wa = W.indexOf('was'); if (wa >= 0) { flags.push('was'); return { form: 'past', flags, vp: [wa] }; }
  const di = W.findIndex((w) => w === 'did' || w === 'could');
  if (di >= 0) { const v = [di]; let j = di + 1; while (W[j] && ADV.has(W[j])) j++; if (W[j]) v.push(j); return { form: 'past', flags, vp: v }; }
  const pm = W.findIndex((w) => ['am', 'is', 'are', 'do', 'does', 'has', 'have', 'can'].includes(w));
  if (pm >= 0) { const v = [pm]; if ((W[pm] === 'do' || W[pm] === 'does' || W[pm] === 'can') && W[pm + 1] === 'not' && W[pm + 2]) v.push(pm + 1, pm + 2); else if (['do', 'does', 'can'].includes(W[pm]) && W[pm + 1]) v.push(pm + 1); return { form: 'pres', flags, vp: v }; }
  let amb = -1;
  for (let i = 1; i < W.length; i++) {
    const w = W[i], prev = W[i - 1];
    if (PAST.has(w) && !BASE.has(w)) { if (!(PP.has(w) && LINK.has(prev))) return { form: 'past', flags, vp: [i] }; }
    else if (isRegEd(w) && !LINK.has(prev) && !DET.has(prev)) return { form: 'past', flags, vp: [i] };
    else if (PAST.has(w) && BASE.has(w) && amb < 0 && (PRON.has(prev) || i <= 3)) amb = i;
  }
  // present: highlight the verb after the subject
  if (amb >= 0) return { form: 'amb', flags, vp: [amb] };
  const v = verbAfterSubject(W, 0);
  return { form: 'pres', flags, vp: W[v] ? [v] : [] };
}

function resForm(ws) {
  const W = ws.map((x) => x.w), flags = [];
  const skip = (j) => { while (W[j] && ADV.has(W[j])) j++; return j; };
  const m = W.findIndex((w) => MODAL_D.has(w));
  if (m >= 0) {
    const j = skip(m + 1);
    if (W[j] === 'have') {
      const k = skip(j + 1);
      if (W[k] && (isPP(W[k]) || W[k] === 'been')) return { form: 'wh', flags, vp: [m, j, k] };
      // "would have more time" (have = main verb) vs "would have join" (wrong V1 after would have)
      if (!W[k] || NOUNISH.has(W[k]) || DET.has(W[k]) || PRON.has(W[k]) || /^\d/.test(W[k]) || (/[^s]s$/.test(W[k]) && !BASE.has(W[k]))) return { form: 'would', flags, vp: [m, j] };
      flags.push('ppAfterWouldHave'); return { form: 'wh', flags, vp: [m, j, k] };
    }
    if (W[j] && !looksBase(W[j])) flags.push('baseAfterModal');
    return { form: 'would', flags, vp: W[j] ? [m, j] : [m] };
  }
  let w = W.findIndex((x) => MODAL_W.has(x));
  const gi = W.findIndex((x, i) => x === 'going' && W[i + 1] === 'to');
  if (w < 0 && gi >= 0) return { form: 'will', flags, vp: [gi, gi + 1] };
  if (w >= 0) {
    const j = skip(w + 1);
    if (W[w] === 'will' && W[j] === 'have' && W[skip(j + 1)] && isPP(W[skip(j + 1)])) { flags.push('willHave'); return { form: 'will', flags, vp: [w, j, skip(j + 1)] }; }
    if (W[j] && !looksBase(W[j])) flags.push('baseAfterModal');
    return { form: 'will', flags, vp: W[j] ? [w, j] : [w] };
  }
  // imperative (no subject): "call me", "please contact…", "don't worry"
  if (W[0] === 'please' || (W[0] === 'do' && W[1] === 'not') || (IMP.has(W[0]) && !PRON.has(W[0]) && !DET.has(W[0]))) {
    const v = W[0] === 'please' ? 1 : W[0] === 'do' ? 2 : 0;
    return { form: 'imp', flags, vp: [v] };
  }
  const hi = W.indexOf('had');
  if (hi >= 0 && W[skip(hi + 1)] && isPP(W[skip(hi + 1)])) return { form: 'pperf', flags, vp: [hi, skip(hi + 1)] };
  const pi = W.findIndex((x, i) => x === 'was' || x === 'were' || x === 'did' || (pastOnly(x) && i > 0) || (isRegEd(x) && i > 0 && (PRON.has(W[i - 1]) || DET.has(W[i - 2] || '')) && !LINK.has(W[i - 1])));
  if (pi >= 0) return { form: 'past', flags, vp: [pi] };
  const v = verbAfterSubject(W, 0);
  return { form: 'pres', flags, vp: W[v] ? [v] : [] };
}

/* ---------- conditional types ---------- */
const COMBO = {
  'pres+pres': 0, 'pres+imp': 1, 'pres+will': 1, 'should+will': 1, 'should+imp': 1,
  'past+would': 2, 'pp+wh': 3, 'pp+would': 'm32', 'past+wh': 'm23',
};
const typeKey = (t) => (t === 'm32' || t === 'm23' ? 'mix' : t);
const TYPE_LABEL = { 0: 'Type 0', 1: 'Type 1', 2: 'Type 2', 3: 'Type 3', m32: 'Mixed (past → now)', m23: 'Mixed (now → past)', mix: 'Mixed' };
const IF_FORM_OF = { 0: 'pres', 1: 'pres', 2: 'past', 3: 'pp', m32: 'pp', m23: 'past' };
const RES_FORM_OF = { 0: 'pres', 1: 'will', 2: 'would', 3: 'wh', m32: 'would', m23: 'wh' };
const FORM_NAME = {
  pres: 'present simple (V1 / V-s)', past: 'past simple / were (V2)', pp: 'past perfect (had + V3)', should: 'Should + V1 (inversi Type 1)',
  will: 'will / can + V1', imp: 'kalimat perintah (V1)', would: 'would / could + V1', wh: 'would have + V3', pperf: 'past perfect (had + V3)',
};
const FORM_EN = { pres: 'present', past: 'past / were', pp: 'had + V3', should: 'Should + V1', will: 'will + V1', imp: 'command', would: 'would + V1', wh: 'would have + V3' };
function comboType(i, r) { const t = COMBO[i + '+' + r]; return t === undefined ? null : t; }

/* Indonesian explanation of why an if-form and a result-form clash */
function glitchWhy(i, r) {
  let s = `Klausa IF memakai <b>${FORM_NAME[i] || i}</b>, tetapi klausa hasil memakai <b>${FORM_NAME[r] || r}</b>. `;
  if (i === 'pres' && r === 'would') s += 'Syarat yang nyata/mungkin (present) berpasangan dengan <b>will + V1</b> (Type 1) atau present (Type 0). Kalau mau berandai-andai, if-clause harus <b>past / were</b>: <i>If I were…, I would…</i> (Type 2).';
  else if (i === 'pres' && r === 'wh') s += '<b>would have + V3</b> adalah pasangan <b>had + V3</b> (Type 3, masa lalu yang tidak terjadi). Present simple berpasangan dengan present (Type 0) atau will (Type 1).';
  else if (i === 'past' && (r === 'will' || r === 'imp')) s += 'If + past/were adalah khayalan (Type 2), jadi hasilnya <b>would + V1</b>, bukan will.';
  else if (i === 'past' && r === 'pres') s += 'Khayalan Type 2 (If + past/were) membutuhkan <b>would + V1</b> di klausa hasil.';
  else if (i === 'pp' && (r === 'will' || r === 'imp' || r === 'pres')) s += 'had + V3 membicarakan masa lalu yang <b>tidak terjadi</b> (Type 3), jadi hasilnya <b>would have + V3</b>.';
  else if (i === 'should') s += 'Inversi <b>Should + subjek + V1</b> sama dengan Type 1, jadi hasilnya <b>will + V1</b> atau kalimat perintah.';
  else if (r === 'past' || r === 'pperf') s += 'Klausa hasil kalimat pengandaian tidak memakai past simple / had + V3 biasa. Pakai present, will, would, atau would have.';
  else s += 'Pasangkan bentuk yang cocok: present → present/will · past → would · had + V3 → would have + V3.';
  return s;
}

/* ---------- full-sentence analysis ---------- */
function guessSplit(lw, from) {
  for (let i = from; i < lw.length; i++) {
    const w = lw[i];
    if (/'(ll|d)$/.test(w)) return i;
    if (MODAL_D.has(w) || MODAL_W.has(w) || /^(won't|wouldn't|couldn't|can't|mightn't)$/.test(w)) {
      if (PRON.has(lw[i - 1])) return i - 1;
      if (DET.has(lw[i - 2])) return i - 2;
      if (DET.has(lw[i - 3])) return i - 3;
      return i - 1;
    }
  }
  for (let i = from + 1; i < lw.length; i++) if (PRON.has(lw[i])) return i;
  return lw.length;
}
function analyze(sentence) {
  const raw = String(sentence || '').trim();
  const parts = tokenize(raw);
  const words = parts.filter((p) => p.isW);
  const lw = words.map((p) => p.t.toLowerCase().replace(/’/g, "'"));
  const A = { raw, parts, cond: false, flags: [] };
  if (lw.length < 3) return A;
  let kwAt = -1, inv = false, first = 'if';
  const hasLater = (from) => lw.slice(from).some((w) => MODAL_D.has(w) || MODAL_W.has(w) || /'(ll|d)$/.test(w) || /^(won't|wouldn't|couldn't|can't)$/.test(w)) || parts.some((p) => p.t === ',');
  if (lw[0] === 'if' || lw[0] === 'unless') kwAt = 0;
  else if (['had', 'were', 'should', 'was'].includes(lw[0]) && lw.length > 3 && hasLater(2)) { kwAt = 0; inv = true; }
  else {
    const i = lw.findIndex((w, k) => k > 0 && (w === 'if' || w === 'unless'));
    if (i > 0) { kwAt = i; first = 'res'; }
    else {
      const subj = (x) => PRON.has(x) || DET.has(x) || ['anyone', 'anybody', 'someone', 'somebody'].includes(x);
      const j = lw.findIndex((w, k) => k > 1 && ['had', 'were', 'should'].includes(w) && subj(lw[k + 1])
        && (w === 'should' || lw.slice(0, k).some((x) => MODAL_D.has(x) || MODAL_W.has(x) || /'(ll|d)$/.test(x) || /^(wouldn't|couldn't)$/.test(x))));
      if (j > 0) { kwAt = j; first = 'res'; inv = true; }
    }
  }
  if (kwAt < 0) return A;
  let ifR, resR, commaPresent = false, commaIdx = -1;
  if (first === 'if') {
    const ci = parts.findIndex((p) => p.t === ',');
    if (ci >= 0) {
      const n = parts.slice(0, ci).filter((p) => p.isW).length;
      ifR = [0, n]; resR = [n, lw.length]; commaPresent = true; commaIdx = ci;
    } else {
      const sp = guessSplit(lw, kwAt + 2);
      ifR = [0, sp]; resR = [sp, lw.length];
    }
  } else {
    ifR = [kwAt, lw.length]; resR = [0, kwAt];
    const pi = parts.findIndex((p) => p.wi === kwAt);
    for (let k = pi - 1; k >= 0; k--) { if (/^\s+$/.test(parts[k].t)) continue; commaPresent = parts[k].t === ','; if (commaPresent) commaIdx = k; break; }
  }
  const kw = lw[ifR[0]];
  const mk = (a, b) => expandWords(lw.slice(a, b).map((w, i) => ({ w, o: a + i })));
  const ifWs = mk(ifR[0] + (inv ? 0 : 1), ifR[1]);
  const resWs = mk(resR[0], resR[1]);
  if (ifWs.length < 2 || resWs.length < 1) return Object.assign(A, { partial: true });
  const fI = ifForm(ifWs, inv), fR = resForm(resWs);
  if (kw === 'unless' && ifWs.some((x) => x.w === 'not')) fI.flags.push('unlessNot');
  if (fI.form === 'amb') fI.form = fR.form === 'would' || fR.form === 'wh' ? 'past' : 'pres';
  const type = comboType(fI.form, fR.form);
  const needed = first === 'if';
  return Object.assign(A, {
    cond: true, first, inv, kw, unless: kw === 'unless', kwAt: inv ? -1 : ifR[0], ifR, resR,
    ifForm: fI.form, resForm: fR.form, type,
    ifVP: fI.vp.map((i) => ifWs[i] && ifWs[i].o).filter((x) => x != null),
    resVP: fR.vp.map((i) => resWs[i] && resWs[i].o).filter((x) => x != null),
    flags: fI.flags.concat(fR.flags),
    comma: { needed, present: commaPresent, ok: needed === commaPresent, idx: commaIdx },
    nWords: lw.length,
  });
}

/* ---------- contraction-aware answer matching (Type the verb) ---------- */
function expandToken(t) {
  if (t === "won't") return ['will not'];
  if (t === "can't" || t === 'cannot') return ['can not'];
  if (t === "shan't") return ['shall not'];
  if (/n't$/.test(t)) return [t.slice(0, -3) + ' not'];
  if (/'ve$/.test(t)) return expandToken(t.slice(0, -3)).map((x) => x + ' have');
  if (/'ll$/.test(t)) return expandToken(t.slice(0, -3)).map((x) => x + ' will');
  if (/'d$/.test(t)) { const st = expandToken(t.slice(0, -2)); return st.map((x) => x + ' would').concat(st.map((x) => x + ' had')); }
  if (/'re$/.test(t)) return [t.slice(0, -3) + ' are'];
  if (/'m$/.test(t)) return [t.slice(0, -2) + ' am'];
  if (/^(he|she|it|that|there|what|who)'s$/.test(t)) return [t.slice(0, -2) + ' is', t.slice(0, -2) + ' has'];
  return [t];
}
function normAns(s) {
  return String(s).toLowerCase().replace(/[’`´]/g, "'").replace(/[.!?,;:"()]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b(won|don|didn|wouldn|hadn|couldn|can|isn|aren|wasn|weren|doesn|haven|hasn|shouldn)t\b/g, "$1't");
}
function ansVariants(s) {
  let out = [''];
  normAns(s).split(' ').filter(Boolean).forEach((tk) => {
    const ex = expandToken(tk), next = [];
    out.forEach((o) => ex.forEach((e) => next.push((o ? o + ' ' : '') + e)));
    out = next.slice(0, 64);
  });
  return new Set(out);
}
function answerOk(input, answers) {
  const iv = ansVariants(input);
  return answers.some((a) => { for (const v of ansVariants(a)) if (iv.has(v)) return true; return false; });
}

/* ---------- writing checker ---------- */
const TARGET_LABEL = (t) => t === 'mixed' ? 'a mixed conditional' : t === 'any' ? 'any conditional type' : `a ${TYPE_LABEL[t]} conditional`;
function checkWriting(text, target = 'any', opt = {}) {
  const t = String(text || '').trim().replace(/\s+/g, ' ');
  const a = analyze(t);
  const low = t.toLowerCase();
  const checks = [];
  const add = (k, label, ok, tip) => checks.push({ k, label, ok: !!ok, tip });
  add('caps', 'Starts with a capital letter and ends with . ! or ?', /^[A-Z]/.test(t) && /[.!?]$/.test(t), 'Mulai dengan huruf kapital dan akhiri dengan tanda titik (.)');
  add('cond', 'Has a condition (if / unless / inversion) and a result clause', a.cond, 'Tulis dua klausa: klausa syarat (If…) dan klausa hasil. Contoh: If it rains, I will stay home.');
  const F = a.flags || [];
  if (a.cond) {
    add('nowill', 'No will / would inside the if-clause', !F.includes('modalInIf'), 'Klausa if tidak memakai will/would. ✗ If it will rain → ✓ If it rains');
    add('match', 'The two clauses use matching tenses', a.type != null, a.type == null ? glitchWhy(a.ifForm, a.resForm).replace(/<[^>]+>/g, '') : '');
    if (target !== 'any') {
      const ok = target === 'mixed' ? (a.type === 'm32' || a.type === 'm23') : a.type === target;
      add('type', `It is ${TARGET_LABEL(target)}`, ok, 'Rumus yang diminta: ' + (TYPE_FORMULA[target] || '') + (a.type != null ? ` · Kalimatmu: ${TYPE_LABEL[a.type]}.` : ''));
    }
    if (opt.inv) add('inv', 'Uses inversion (Had / Were / Should … without "if")', a.inv, 'Hilangkan "if" dan balik susunannya: If I had known → Had I known · If I were → Were I · If you need → Should you need');
    add('comma', a.first === 'if' ? 'Comma after the condition clause' : 'No comma before the if-clause (if-clause second)', a.comma.ok,
      a.first === 'if' ? 'Jika klausa syarat di depan, beri koma sebelum klausa hasil: If it rains, we will…' : 'Jika klausa if di belakang, TIDAK perlu koma: We will stay home if it rains.');
    const formBad = F.filter((f) => ['baseAfterModal', 'ppAfterHad', 'ppAfterWouldHave', 'willHave', 'baseAfterShould', 'wasInversion', 'unlessNot'].includes(f));
    add('form', 'Correct verb forms (V1 after will/would/should, V3 after had / would have)', !formBad.length, 'Setelah will/would/can/should → V1 (go, eat). Setelah had / would have → V3 (gone, eaten).' + (F.includes('unlessNot') ? ' Unless sudah berarti if … not — jangan tambah not.' : ''));
    if (target === 2 || a.type === 2 || a.type === 'm23') if (F.includes('was')) add('were', 'Uses "were" for all persons in the Type 2 if-clause', false, 'Dalam Type 2, pakai WERE untuk semua subjek: If I were, If she were, If it were.');
  } else {
    add('match', 'The two clauses use matching tenses', false, 'Belum ada struktur If… , … yang lengkap.');
  }
  if (opt.need && opt.need.length) add('need', 'Answers the prompt (uses: ' + opt.need.slice(0, 3).join(' / ') + ')', opt.need.some((k) => low.includes(k.toLowerCase())), 'Pastikan kalimatmu sesuai dengan topik yang diminta.');
  add('len', 'Long enough (at least 6 words)', (t.match(/[A-Za-z’'-]+/g) || []).length >= 6, 'Tulis kalimat yang lebih lengkap (minimal 6 kata).');
  const passed = checks.filter((c) => c.ok).length;
  return { checks, passed, total: checks.length, a, html: highlightSentence(a) };
}
const TYPE_FORMULA = {
  0: 'If + present simple, present simple', 1: 'If + present simple, will + V1', 2: 'If + past simple / were, would + V1',
  3: 'If + had + V3, would have + V3', mixed: 'If + had + V3, would + V1 (now) · If + past, would have + V3', any: 'Type 0, 1, 2 atau 3',
};

/* colour-coded sentence: if-verbs purple, result verbs orange, comma green/red */
function highlightSentence(a) {
  const escH = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (!a.cond) return escH(a.raw || '');
  const ifV = new Set(a.ifVP), resV = new Set(a.resVP);
  const err = new Set();
  if (a.type == null) { a.ifVP.forEach((i) => err.add(i)); a.resVP.forEach((i) => err.add(i)); }
  if ((a.flags || []).length) { (a.flags.includes('modalInIf') || a.flags.includes('was') || a.flags.includes('ppAfterHad') || a.flags.includes('wasInversion') || a.flags.includes('baseAfterShould') || a.flags.includes('unlessNot')) && a.ifVP.forEach((i) => err.add(i)); (a.flags.some((f) => /Modal|WouldHave|willHave/.test(f))) && a.resVP.forEach((i) => err.add(i)); }
  const lastIfWord = a.first === 'if' ? a.ifR[1] - 1 : -1;
  let html = '';
  a.parts.forEach((p, pi) => {
    if (p.isW) {
      const cls = [];
      if (p.wi === a.kwAt || (a.inv && p.wi === a.ifR[0])) cls.push('h-kw');
      if (ifV.has(p.wi)) cls.push('h-if');
      if (resV.has(p.wi)) cls.push('h-res');
      if (err.has(p.wi)) cls.push('h-err');
      html += cls.length ? `<span class="${cls.join(' ')}">${escH(p.t)}</span>` : escH(p.t);
      if (p.wi === lastIfWord && !a.comma.present) html += '<span class="h-miss" title="missing comma">,</span>';
    } else if (pi === a.comma.idx) {
      html += `<span class="h-comma ${a.comma.ok ? 'ok' : 'bad'}">,</span>`;
    } else html += escH(p.t);
  });
  return html;
}

/* declared forms of a designed pair (cards use these at runtime; the validator cross-checks them with analyze) */
function pairForms(p) {
  return { i: /^Should\b/.test(p.if) ? 'should' : IF_FORM_OF[p.t], r: p.imp ? 'imp' : RES_FORM_OF[p.t] };
}
/* join two clause texts into a sentence: first clause capitalised, the if-word lower-cased when it comes second */
const capFirstG = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function joinClauses(first, second, comma, secondIsIf) {
  const b = secondIsIf ? second.replace(/^(If|Unless|Had|Were|Should)\b/, (m) => m.toLowerCase()) : second;
  return capFirstG(first) + (comma ? ',' : '') + ' ' + b + '.';
}

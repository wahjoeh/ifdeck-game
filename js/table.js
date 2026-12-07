'use strict';
/* ============================================================
   TABLE: a Timeline — deal, select, discard, play a pair of
   clause cards, score Chips × Mult, glitches, bosses, cash-out
   ============================================================ */
const chipVal = (text) => clamp(text.split(/\s+/).length, 2, 10);
function makeCards(pairs) {
  const out = [];
  pairs.forEach((p) => {
    const f = pairForms(p);
    out.push({ uid: ++UID, kind: 'if', text: p.if, pid: p.pid, form: f.i, inv: /^(Had|Were|Should)\b/.test(p.if), unless: /^Unless\b/.test(p.if), chips: chipVal(p.if), pair: p });
    out.push({ uid: ++UID, kind: 'res', text: p.res, pid: p.pid, form: f.r, chips: chipVal(p.res), pair: p });
  });
  return out;
}
function buildDeck() {
  const P = R.pools;
  const main = shuffle(P.main).slice(0, P.rift.length ? 12 : 15);
  const ids = new Set(main.map((p) => p.pid));
  const rift = shuffle(P.rift.filter((p) => !ids.has(p.pid))).slice(0, 3);
  return shuffle(makeCards(main.concat(rift)));
}
const pairSentence = (p) => joinClauses(p.if, p.res, true, false);
function pickEndlessBoss() {
  const c = ['blind', 'rush', 'mirror', 'shuffler', 'paradox'];
  if (R.types.includes(3)) c.push('tide');
  if (R.hasInv) c.push('formal');
  return pick(c);
}

/* ---------- start ---------- */
function startTimeline(kind) {
  const w = R.world;
  const boss = kind === 'boss' ? w.boss : (kind === 'ante' && R.ante % 3 === 0 ? pickEndlessBoss() : null);
  const target = R.mode === 'endless'
    ? Math.round(280 * Math.pow(1.45, R.ante - 1) * (boss ? 1.25 : 1) / 10) * 10
    : Math.round(TARGETS[kind] * TIER_SCALE[w.tier] / 10) * 10;
  const T = R.T = {
    kind, boss, target, score: 0, hands: 4 + (hasPerk('hand') ? 1 : 0), discards: 3 + (hasPerk('pockets') ? 2 : 0), handSize: 8,
    deck: buildDeck(), hand: [], sel: [], order: 'if-first', comma: true, streak: 0, shieldUsed: false, busy: false,
    timer: null, tLeft: 0, revealed: new Set(), peek: false,
  };
  if (boss === 'rush') T.discards = Math.min(T.discards, 1);
  if (boss === 'shuffler') T.discards = 0;
  R.lastHand = null;
  Music.setMood(boss ? 'boss' : 'table');
  renderSide();
  if (boss) { Sound.play('boss'); UI.banner('Boss Timeline', BOSSES[boss].icon + ' ' + BOSSES[boss].name, BOSSES[boss].rule, '#ff4d5e'); }
  else UI.banner(R.mode === 'endless' ? 'Ante ' + R.ante : R.flow[R.stage].name, 'Score ' + fmt(target), `${T.hands} hands · ${T.discards} discards`, R.world.color);
  renderTable();
  tlDraw();
  renderHand();
  startHandTimer();
}

/* ---------- rendering ---------- */
const isDown = (c) => R.T.boss === 'blind' && !R.T.peek && !R.T.revealed.has(c.uid);
function cardHTML(c, { big = false, down = false } = {}) {
  const kind = c.kind === 'if' ? (c.unless ? 'UNLESS' : c.inv ? 'INVERT' : 'IF') : 'RESULT';
  if (down) {
    return `<div class="card ${c.kind} down${big ? ' big' : ''}" data-uid="${c.uid}" role="button" tabindex="0"><div class="c-in">
      <div class="c-top"><span class="c-kind">${kind}</span><span class="c-chip">+${c.chips}</span></div>
      <div class="c-back">?</div><button class="c-say big" data-card-say="${c.uid}" title="Listen">🔊</button></div></div>`;
  }
  return `<div class="card ${c.kind}${big ? ' big' : ''}" data-uid="${c.uid}" role="button" tabindex="0"><div class="c-in">
    <div class="c-top"><span class="c-kind">${kind}</span><span class="c-chip">+${c.chips}</span></div>
    <div class="c-text">${esc(c.text)}</div>
    ${hasPerk('goggles') ? `<div class="c-form">${esc(FORM_EN[c.form])}</div>` : ''}
    <button class="c-say" data-card-say="${c.uid}" title="Listen">🔊</button></div></div>`;
}
function renderTable() {
  const T = R.T, B = T.boss ? BOSSES[T.boss] : null;
  const timer = T.boss === 'rush' && !Save.data.settings.relaxed;
  $('#stage').innerHTML = `<div class="table${B ? ' is-boss boss-' + T.boss : ''}">
    ${B ? `<div class="boss-bar"><span class="bb-ic">${B.icon}</span><div><b>${esc(B.name)}</b><small>${esc(B.rule)}</small><div class="tr">${esc(B.ruleId)}</div></div>${T.boss === 'blind' ? '<button class="btn sm ghost" id="t-peek" title="Show all cards (no listening points)">👁 Can’t hear? Reveal</button>' : ''}</div>` : ''}
    ${timer ? '<div class="t-timer"><i id="t-tbar"></i><span id="t-tsec">25s</span></div>' : ''}
    <div class="zone" id="zone">${zoneIdle()}</div>
    <div class="builder" id="builder"></div>
    <div class="hand-wrap"><div class="hand" id="hand"></div><div class="deckpile" title="Cards left in the deck"><span>🂠</span><b id="t-deck">${T.deck.length}</b></div></div>
    <div class="actions">
      <button class="btn play" id="a-play" title="Play (Enter)">Play hand</button>
      <button class="btn swap" id="a-swap" title="Swap the order of the clauses (S)">⇄ Swap</button>
      <button class="btn comma" id="a-comma" title="Comma on / off (C)">, Comma</button>
      <button class="btn disc" id="a-disc" title="Discard 1–3 selected cards (D)">Discard</button>
    </div>
    <div class="t-hint" id="t-hint"></div></div>`;
  $('#a-play').onclick = playHand;
  $('#a-swap').onclick = swapOrder;
  $('#a-comma').onclick = toggleComma;
  $('#a-disc').onclick = discardSel;
  const pk = $('#t-peek'); if (pk) pk.onclick = () => { T.peek = true; pk.remove(); renderHand(); UI.toast('👁 Cards revealed — listening points are off for this timeline.'); };
  const hand = $('#hand');
  hand.onclick = (e) => {
    const el = e.target.closest('.card'); if (!el || T.busy) return;
    const c = T.hand.find((x) => x.uid === +el.dataset.uid); if (!c) return;
    if (e.target.closest('[data-card-say]')) {
      const spoke = Voice.say(c.text, { rate: 0.9 });
      if (!spoke && isDown(c)) { T.revealed.add(c.uid); renderHand(); }
      return;
    }
    if (isDown(c) && !Voice.ok) { T.revealed.add(c.uid); renderHand(); }
    toggleSel(c);
  };
  hand.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) { e.preventDefault(); e.stopPropagation(); e.target.click(); } };
  if (window.matchMedia && window.matchMedia('(pointer:fine)').matches && !reduceMotion()) {
    hand.onpointermove = (e) => {
      const el = e.target.closest('.card'); if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 22 + 'deg');
      el.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 22 + 'deg');
    };
    hand.onpointerout = (e) => { const el = e.target.closest('.card'); if (el) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); } };
  }
}
function zoneIdle() {
  return `<div class="zone-idle"><b>Pick</b> an <span class="k-if">IF</span> card + a <span class="k-res">RESULT</span> card.
    <small>Matching tenses = Chips × Mult · Matching meaning = <b class="lg">LOGIC ×${hasPerk('brain') ? 4 : 3}</b> · Clashing tenses = <b class="gl">GLITCH</b></small>
    <div class="tr">Pilih 1 kartu IF dan 1 kartu RESULT. Tense cocok = skor. Makna juga nyambung = LOGIC. Tense bentrok = GLITCH.</div></div>`;
}
function renderHand() {
  const T = R.T, box = $('#hand'); if (!box) return;
  box.innerHTML = T.hand.map((c) => cardHTML(c, { down: isDown(c) })).join('');
  let k = 0;
  $$('.card', box).forEach((el, i) => {
    const c = T.hand[i];
    el.style.setProperty('--i', i); el.style.setProperty('--n', T.hand.length);
    el.style.setProperty('--d', (i * 0.37 % 2).toFixed(2) + 's');
    if (T.sel.includes(c.uid)) el.classList.add('sel');
    if (c.fresh) { el.classList.add('deal'); el.style.animationDelay = (k * 70) + 'ms'; setTimeout(() => Sound.play('deal'), k * 70); k++; c.fresh = false; }
  });
  const d = $('#t-deck'); if (d) d.textContent = T.deck.length;
  updateBuilder(); updateButtons();
}
function selCards() { const T = R.T; return T.sel.map((u) => T.hand.find((c) => c.uid === u)).filter(Boolean); }
function toggleSel(c) {
  const T = R.T;
  if (T.sel.includes(c.uid)) T.sel = T.sel.filter((u) => u !== c.uid);
  else if (T.sel.length >= 3) { UI.toast('Max 3 cards (play 2, discard up to 3).'); return; }
  else T.sel.push(c.uid);
  Sound.play('card');
  const el = $(`#hand .card[data-uid="${c.uid}"]`); if (el) el.classList.toggle('sel', T.sel.includes(c.uid));
  updateBuilder(); updateButtons(); hint('');
}
function updateBuilder() {
  const T = R.T, b = $('#builder'); if (!b) return;
  const sel = selCards(), ifc = sel.find((c) => c.kind === 'if'), resc = sel.find((c) => c.kind === 'res');
  const ifFirst = T.order === 'if-first';
  const A = ifFirst ? ifc : resc, Bc = ifFirst ? resc : ifc;
  const txt = (c, first) => {
    if (!c) return first ? (ifFirst ? 'IF …' : 'RESULT …') : (ifFirst ? 'result …' : 'if …');
    if (isDown(c)) return '🔊 ▒▒▒▒▒';
    if (first) return esc(capFirst(c.text));
    return esc(c.kind === 'if' ? c.text.replace(/^(If|Unless|Had|Were|Should)\b/, (m) => m.toLowerCase()) : c.text);
  };
  const odd = sel.length === 2 && !(ifc && resc);
  b.innerHTML = `<div class="bl-line"><span class="bl-slot ${ifFirst ? 'if' : 'res'}${A ? '' : ' empty'}">${txt(A, true)}</span><button class="bl-comma ${T.comma ? 'on' : 'off'}" id="bl-comma" title="Comma on / off">${T.comma ? ',' : '·'}</button><span class="bl-slot ${ifFirst ? 'res' : 'if'}${Bc ? '' : ' empty'}">${txt(Bc, false)}</span><span class="bl-dot">.</span></div>
    ${odd ? '<div class="bl-meta">Two cards of the same kind can only be discarded. To play, choose 1 IF + 1 RESULT.</div>' : ''}`;
  $('#bl-comma').onclick = toggleComma;
}
function updateButtons() {
  const T = R.T, sel = selCards();
  const canPlay = sel.length === 2 && sel.some((c) => c.kind === 'if') && sel.some((c) => c.kind === 'res') && !T.busy;
  const p = $('#a-play'), d = $('#a-disc'), cm = $('#a-comma');
  if (p) p.disabled = !canPlay;
  if (d) { d.disabled = T.busy || !sel.length || T.discards <= 0; d.textContent = `Discard (${T.discards})`; }
  if (cm) { cm.classList.toggle('on', T.comma); cm.textContent = T.comma ? ', Comma: ON' : '· Comma: OFF'; }
  const sw = $('#a-swap'); if (sw) sw.disabled = T.busy;
}
function hint(html) { const h = $('#t-hint'); if (h) h.innerHTML = html; }
function swapOrder() { const T = R.T; if (!T || T.busy) return; T.order = T.order === 'if-first' ? 'res-first' : 'if-first'; Sound.play('flip'); updateBuilder(); }
function toggleComma() { const T = R.T; if (!T || T.busy) return; T.comma = !T.comma; Sound.play('click'); updateBuilder(); updateButtons(); }

/* ---------- deck ---------- */
function tlDraw() {
  const T = R.T;
  while (T.hand.length < T.handSize && T.deck.length) {
    const nIf = T.hand.filter((c) => c.kind === 'if').length, nRes = T.hand.length - nIf;
    let idx = 0;
    if (nIf >= 6) idx = T.deck.findIndex((c) => c.kind === 'res');
    else if (nRes >= 6) idx = T.deck.findIndex((c) => c.kind === 'if');
    if (idx < 0) idx = 0;
    const c = T.deck.splice(idx, 1)[0]; c.fresh = true; T.hand.push(c);
  }
  T.hand.sort((a, b) => (a.kind === b.kind ? a.uid - b.uid : a.kind === 'if' ? -1 : 1));
}
const handPlayable = () => R.T.hand.some((c) => c.kind === 'if') && R.T.hand.some((c) => c.kind === 'res');
function discardSel() {
  const T = R.T; if (!T || T.busy || T.discards <= 0) return;
  const sel = selCards(); if (!sel.length) return;
  T.discards--; T.hand = T.hand.filter((c) => !sel.includes(c)); T.sel = [];
  Sound.play('whoosh'); setCounter('sd-disc', T.discards);
  tlDraw(); renderHand();
  checkStuck();
}
function checkStuck() {
  const T = R.T;
  if (handPlayable()) return false;
  if (T.discards > 0 && T.deck.length) { hint('⚠️ No IF + RESULT pair in your hand — discard to draw new cards.'); return false; }
  timelineLost('No playable pair left in your hand or deck.');
  return true;
}

/* ---------- hand timer (Rush Hour) ---------- */
function startHandTimer() {
  const T = R && R.T; if (!T) return;
  clearInterval(T.timer); T.timer = null;
  if (T.boss !== 'rush' || Save.data.settings.relaxed) return;
  T.tLeft = 25;
  T.timer = setInterval(() => {
    if (!R || R.T !== T) { clearInterval(T.timer); return; }
    if (T.busy || !$('#modal').classList.contains('hidden')) return;
    const before = Math.ceil(T.tLeft); T.tLeft -= 0.1;
    const bar = $('#t-tbar'), sec = $('#t-tsec');
    if (bar) { bar.style.width = clamp(T.tLeft / 25 * 100, 0, 100) + '%'; bar.classList.toggle('low', T.tLeft <= 6); }
    if (sec) sec.textContent = Math.max(0, Math.ceil(T.tLeft)) + 's';
    if (T.tLeft <= 6 && Math.ceil(T.tLeft) !== before) Sound.play('tick');
    if (T.tLeft <= 0) { clearInterval(T.timer); T.timer = null; timeUp(); }
  }, 100);
}
async function timeUp() {
  const T = R.T; if (T.busy) return;
  T.busy = true; T.hands--; T.streak = 0; T.sel = [];
  Sound.play('buzz'); UI.shake(); setCounter('sd-hands', T.hands);
  $('#zone').innerHTML = '<div class="zone-idle"><b class="gl">⏱️ TOO SLOW!</b><small>The hand is lost. Rush Hour waits for nobody.</small><div class="tr">Waktu habis — satu giliran hangus.</div></div>';
  await wait(1100);
  afterPlay();
}

/* ---------- playing a pair ---------- */
async function playHand() {
  const T = R.T; if (!T || T.busy) return;
  const sel = selCards(), ifc = sel.find((c) => c.kind === 'if'), resc = sel.find((c) => c.kind === 'res');
  if (sel.length !== 2 || !ifc || !resc) return;
  if (T.boss === 'mirror' && T.order === 'if-first') { hint('🪞 <b>The Mirror:</b> put the RESULT card first — press ⇄ Swap.'); UI.shake($('#builder')); Sound.play('bad'); return; }
  T.busy = true; clearInterval(T.timer); T.timer = null;
  T.hand = T.hand.filter((c) => !sel.includes(c)); T.sel = [];
  T.hands--; setCounter('sd-hands', T.hands);
  const first = T.order === 'if-first' ? ifc : resc, second = first === ifc ? resc : ifc;
  const sentence = joinClauses(first.text, second.text, T.comma, second.kind === 'if');
  const blind = T.boss === 'blind' && !T.peek;
  renderHand(); updateButtons();
  $('#builder').innerHTML = '';
  const zone = $('#zone');
  zone.innerHTML = `<div class="played"><div class="pl-cards">${cardHTML(first, { big: true })}<span class="pl-comma ${T.comma ? 'on' : 'off'}">${T.comma ? ',' : ''}</span>${cardHTML(second, { big: true })}</div>
    <div class="pl-sent">${esc(sentence)}</div><div class="pl-tr"></div>
    <div class="pl-type" id="pl-type"></div>
    <div class="pl-calc"><span class="chips" id="pl-chips">0</span><i>×</i><span class="mult" id="pl-mult">0</span></div>
    <div class="pl-ev" id="pl-ev"></div><div class="pl-total" id="pl-total"></div></div>`;
  Sound.play('slam');
  if (Save.data.settings.readAloud) Voice.say(sentence, { rate: 0.95 });
  R.stats.hands++; Save.data.totals.hands++;
  await wait(650);
  const type = comboType(ifc.form, resc.form);
  if (type == null) { await glitch(ifc, resc, sentence, blind); return; }

  const key = typeKey(type), lv = R.levels[key], H = HANDS[key];
  let { chips, mult } = handStats(key, lv);
  const cEl = $('#pl-chips'), mEl = $('#pl-mult'), evBox = $('#pl-ev');
  const show = () => { cEl.textContent = fmt(chips); mEl.textContent = fmt(Math.round(mult * 10) / 10); setHandBox(`${H.name} · Lv ${lv}`, chips, Math.round(mult * 10) / 10); };
  const ev = async (text, cls, el, snd) => {
    const s = document.createElement('span'); s.className = 'ev ev-' + cls; s.textContent = text; evBox.appendChild(s);
    show(); UI.bump(cls === 'mult' || cls === 'xmult' || cls === 'logic' ? mEl : cEl);
    if (el) { UI.float(text, el, cls); UI.bump(el, 'wiggle'); }
    if (snd) Sound.play(snd);
    await wait(reduceMotion() ? 120 : 380);
  };
  $('#pl-type').innerHTML = `<b style="--hc:${H.color}">${H.icon} ${H.name}</b><small>${esc(TYPE_LABEL[type])} · Lv ${lv} · ${esc(H.f)}</small>`;
  UI.bump($('#pl-type'), 'pop-in'); Sound.play('pop'); show();
  await wait(450);
  const cardEls = $$('.pl-cards .card', zone);
  // card chips
  for (const [i, c] of [first, second].entries()) { chips += c.chips; Sound.chip(i * 4); await ev(`+${c.chips}`, 'chips', cardEls[i]); }
  if (ifc.inv) { chips += 20; await ev('🎩 Formal +20', 'chips', null, 'mult'); }
  // comma rule
  const commaOk = T.comma === (T.order === 'if-first');
  R.add('grammar', commaOk ? 1 : 0, 1);
  if (commaOk) { chips += 10; await ev(T.order === 'if-first' ? 'Comma ✓ +10' : 'No comma ✓ +10', 'chips', $('.pl-comma', zone)); }
  else {
    chips = Math.floor(chips / 2);
    await ev('Comma glitch ½', 'bad', $('.pl-comma', zone), 'bad');
    const why = T.order === 'if-first' ? 'Klausa if di DEPAN → pakai koma sebelum klausa hasil.' : 'Klausa if di BELAKANG → TIDAK pakai koma.';
    UI.toast('✏️ ' + why, 'warn', 3600);
    R.miss('Card play · comma', sentence, joinClauses(first.text, second.text, !T.comma, second.kind === 'if'), why);
  }
  // logic: the designed partner
  const logic = ifc.pid === resc.pid;
  if (logic) {
    const x = hasPerk('brain') ? 4 : 3; mult *= x;
    await ev(`LOGIC ×${x}`, 'logic', null, 'logic'); UI.bump(zone, 'flash');
    $('.pl-tr', zone).innerHTML = `<div class="tr">🇮🇩 ${esc(ifc.pair.id)}</div>`;
    R.stats.logic++; Save.data.totals.logic++;
  } else if (R.tips < 3) {
    R.tips++;
    $('.pl-tr', zone).innerHTML = '<small class="tip">✓ Grammar OK — but the two clauses come from different stories. The real partner gives LOGIC ×3!</small><div class="tr">Tata bahasa benar, tapi maknanya tidak nyambung. Pasangan aslinya memberi LOGIC ×3.</div>';
  }
  // perks
  const ctx = { hand: key, type, inv: ifc.inv, unless: ifc.unless, logic, order: T.order, commaOk, words: sentence.split(/\s+/).length, streak: T.streak };
  for (const p of R.perks) {
    const e = p.fx && p.fx(ctx); if (!e) continue;
    const pel = $(`#perkbar .perk[data-p="${p.id}"]`);
    if (e.chips) { chips += e.chips; await ev(`${p.icon} +${e.chips}`, 'chips', pel, 'mult'); }
    if (e.mult) { mult += e.mult; await ev(`${p.icon} +${e.mult} Mult`, 'mult', pel, 'mult'); }
    if (e.xmult) { mult *= e.xmult; await ev(`${p.icon} ×${e.xmult} Mult`, 'xmult', pel, 'xmult'); }
  }
  // boss rules
  let zero = '';
  if (T.boss === 'formal') { if (ifc.inv) { mult *= 2; await ev('🎩 Formal Core ×2', 'xmult', null, 'xmult'); } else { chips = Math.floor(chips / 2); await ev('🎩 Not inverted ½', 'bad', null, 'bad'); } }
  if (T.boss === 'tide' && key !== 3) zero = '🌊 The Regret Tide washed it away — only Type 3 scores here.';
  if (T.boss === 'paradox' && !logic) zero = '♾️ The Paradox Engine only accepts LOGIC pairs (grammar + meaning).';
  R.add('grammar', 1, 1);
  if (blind) R.add('listening', 1, 1);
  if (T.order === 'res-first' && commaOk) { Save.data.totals.mirror++; if (Save.data.totals.mirror >= 15) award('mirror'); }
  T.streak++;
  const total = zero ? 0 : Math.round(chips * mult);
  const tEl = $('#pl-total');
  if (zero) { tEl.innerHTML = `<span class="zero">0</span><small>${esc(zero)}</small>`; Sound.play('bad'); await wait(900); }
  else {
    tEl.innerHTML = '<span id="pl-tn">0</span>';
    Sound.play('total');
    await countUp($('#pl-tn'), 0, total, reduceMotion() ? 0 : 700);
    if (total >= T.target * 0.5 || total >= 1000) { tEl.classList.add('fire'); Sound.play('fire'); UI.shake(); }
  }
  R.stats.best = Math.max(R.stats.best, total); R.stats.total += total;
  if (total > (Save.data.bestHand || 0)) Save.data.bestHand = total;
  if (total >= 1000) award('big');
  if (R.stats.logic >= 5) award('logic5');
  Save.save();
  const before = T.score; T.score += total;
  await countUp($('#sd-score'), before, T.score, reduceMotion() ? 0 : 500, false);
  await wait(500);
  afterPlay();
}

async function glitch(ifc, resc, sentence, blind) {
  const T = R.T;
  Sound.play('glitch'); UI.glitchFx(); UI.shake();
  T.streak = 0; R.stats.glitch++; Save.data.totals.glitch++; Save.save();
  let saved = false;
  if (hasPerk('shield') && !T.shieldUsed) { T.shieldUsed = true; T.hands++; saved = true; setCounter('sd-hands', T.hands); }
  R.add('grammar', 0, 1); if (blind) R.add('listening', 0, 1);
  const why = glitchWhy(ifc.form, resc.form);
  const fixA = pairSentence(ifc.pair), fixB = pairSentence(resc.pair);
  R.miss('Card play · glitch', sentence, fixA + (fixB !== fixA ? '  /  ' + fixB : ''), why);
  setHandBox('GLITCH', 0, 0);
  $('#zone').innerHTML = `<div class="glitch-box pop-in"><h2 class="glitch-t" data-t="TIMELINE GLITCH">TIMELINE GLITCH</h2>
    <div class="pl-sent bad">${esc(sentence)}</div>
    <p class="why">${why}</p>
    <div class="gfix"><small>The real timelines:</small><div>✔ ${esc(fixA)}</div>${fixB !== fixA ? `<div>✔ ${esc(fixB)}</div>` : ''}</div>
    ${saved ? '<p class="saved">🛡️ Glitch Shield saved your hand!</p>' : '<p class="small">−1 hand</p>'}
    <button class="btn play" id="g-ok">Got it ›</button></div>`;
  await new Promise((res) => { $('#g-ok').onclick = res; });
  const z = $('#zone'); if (z) z.innerHTML = zoneIdle();
  afterPlay();
}

function afterPlay() {
  const T = R && R.T; if (!T || R.over) return;
  setCounter('sd-hands', T.hands);
  if (T.score >= T.target) { timelineWon(); return; }
  if (T.hands <= 0) { timelineLost('Out of hands.'); return; }
  if (T.boss === 'shuffler') { T.deck = shuffle(T.deck.concat(T.hand)); T.hand = []; UI.toast('🌀 The Shuffler reshuffles your hand!'); Sound.play('whoosh'); }
  tlDraw(); T.busy = false; T.sel = [];
  renderHand();
  if (checkStuck()) return;
  startHandTimer();
}

/* ---------- end of a timeline ---------- */
function timelineWon() {
  const T = R.T; T.busy = true; clearInterval(T.timer); T.timer = null;
  R.stats.cleared++; award('first');
  Sound.play('fanfare'); UI.confetti(60);
  const rows = [[`Timeline cleared`, REWARD[T.kind]]];
  if (T.hands > 0) rows.push([`${T.hands} hand(s) left × $1`, T.hands]);
  if (hasPerk('magnet')) rows.push(['🧲 Coin Magnet', 2]);
  const interest = Math.min(5, Math.floor(R.coins / 5)); if (interest) rows.push(['Interest ($1 per $5 you hold)', interest]);
  const total = rows.reduce((n, r) => n + r[1], 0);
  $('.table').classList.add('done');
  $('#zone').innerHTML = `<div class="cashout pop-in"><h2>TIMELINE SECURED</h2><div class="co-score">${fmt(T.score)} <small>/ ${fmt(T.target)}</small></div>
    ${rows.map((r) => `<div class="co-row"><span>${esc(r[0])}</span><b>$${r[1]}</b></div>`).join('')}
    <button class="btn gold big" id="co-go">Cash out $${total} ›</button></div>`;
  $('#builder').innerHTML = '';
  $('#co-go').onclick = async () => {
    $('#co-go').disabled = true;
    for (let i = 0; i < total; i++) { R.coins++; setCounter('sd-coins', '$' + R.coins); Sound.play('coin'); await wait(90); }
    if (R.coins >= 20) award('rich');
    R.T = null; nextStage();
  };
}
function timelineLost(reason) {
  const T = R.T; T.busy = true; clearInterval(T.timer); T.timer = null;
  Sound.play('sad'); UI.glitchFx(900);
  $('.table').classList.add('done');
  $('#builder').innerHTML = '';
  $('#zone').innerHTML = `<div class="lost pop-in"><h2 class="glitch-t" data-t="REALITY COLLAPSED">REALITY COLLAPSED</h2>
    <p>${esc(reason || 'Out of hands.')} <b>${fmt(T.score)}</b> / ${fmt(T.target)}</p>
    <p class="why">Tip: cari pasangan <b>LOGIC</b> (×3 Mult), pakai koma dengan benar (+10 chips), dan beli Perk/Lens di Shop.</p>
    <div class="row-btns center">${R.rewind > 0 ? '<button class="btn gold" id="ls-rw">⏪ Rewind this timeline <small>(1 per run)</small></button>' : ''}<button class="btn red" id="ls-end">End run ›</button></div></div>`;
  const rw = $('#ls-rw'); if (rw) rw.onclick = () => { R.rewind--; Sound.play('whoosh'); startTimeline(T.kind); };
  $('#ls-end').onclick = () => finishRun(false);
}

/* keyboard shortcuts at the table */
document.addEventListener('keydown', (e) => {
  if (!R || !R.T || R.T.busy || document.body.dataset.screen !== 'run' || !$('#modal').classList.contains('hidden')) return;
  if (/input|textarea/i.test((e.target.tagName || ''))) return;
  if (!$('#hand')) return;
  const k = e.key.toLowerCase();
  if (k === 'enter') { e.preventDefault(); playHand(); } else if (k === 'd') discardSel(); else if (k === 's') swapOrder(); else if (k === 'c') toggleComma();
});

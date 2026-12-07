'use strict';
/* ============================================================
   RUN: a world run or an Endless Ante run — flow, side panel,
        perk bar, run info, the end-of-run report
   ============================================================ */
const WORLD_FLOW = [
  { k: 'tl', kind: 'small', name: 'Small Timeline' },
  { k: 'rift', n: 'A', name: 'Coin Rift' },
  { k: 'shop', name: 'Shop' },
  { k: 'tl', kind: 'big', name: 'Big Timeline' },
  { k: 'rift', n: 'B', name: 'Coin Rift' },
  { k: 'shop', name: 'Shop' },
  { k: 'tl', kind: 'boss', name: 'Boss Timeline' },
];
const ENDLESS_FLOW = [{ k: 'tl', kind: 'ante', name: 'Timeline' }, { k: 'rift', n: 'E', name: 'Coin Rift' }, { k: 'shop', name: 'Shop' }];
const REWARD = { small: 3, big: 4, boss: 5, ante: 4 };
let UID = 0;

const worldById = (id) => WORLDS.find((w) => w.id === id);
function tierOpen(t) { return t === 1 || Save.data.unlockAll || WORLDS.some((w) => w.tier === t - 1 && Save.data.cleared[w.id]); }
const playableWorlds = () => WORLDS.filter((w) => w.tier < 4 && tierOpen(w.tier));
const hasPerk = (id) => !!(R && R.perks.some((p) => p.id === id));

/* the pairs and mini-challenge sources a run uses */
function runPools(world, mode) {
  if (mode === 'endless') { const ws = playableWorlds(); return { main: ws.flatMap((w) => w.pairs), rift: [], src: ws }; }
  if (world.pool === 'all') { const ws = WORLDS.filter((w) => w.tier < 4); return { main: ws.flatMap((w) => w.pairs), rift: [], src: [world].concat(ws) }; }
  return { main: world.pairs, rift: world.rift.flatMap((id) => worldById(id).pairs), src: [world] };
}

function newRun(world, mode) {
  const pools = runPools(world, mode);
  const all = pools.main.concat(pools.rift);
  R = {
    world, mode, flow: mode === 'endless' ? ENDLESS_FLOW : WORLD_FLOW, stage: -1, ante: 1,
    coins: 4, perks: [], levels: { 0: 1, 1: 1, 2: 1, 3: 1, mix: 1 }, lastHand: null,
    sk: { grammar: [0, 0], reading: [0, 0], listening: [0, 0], writing: [0, 0], vocab: [0, 0] },
    review: [], used: new Set(), tips: 0,
    stats: { logic: 0, glitch: 0, hands: 0, best: 0, total: 0, cleared: 0, echo: 0 },
    rewind: 1, T: null, rerollCost: 2, over: false, pools,
    types: [...new Set(all.map((p) => typeKey(p.t)))],
    hasUnless: all.some((p) => /^Unless\b/.test(p.if)), hasInv: all.some((p) => /^(Had|Were|Should)\b/.test(p.if)),
    add(skill, got, max) { this.sk[skill][0] += got; this.sk[skill][1] += max; },
    miss(where, q, a, why) { if (this.review.length < 40 && !this.review.some((r) => r.q === q)) this.review.push({ where, q, a, why }); },
  };
}

/* ---------- starting a run: the briefing ---------- */
function startRun(world, mode = 'world') {
  Rich.world = mode === 'endless' ? null : world;
  const B = BOSSES[world.boss];
  const card = mode === 'endless'
    ? UI.modal(`<div class="brief"><div class="br-h" style="--wc:#9bf6ff"><span>♾️</span><div><small>Arcade</small><h2>Endless Ante</h2></div></div>
      <p>One timeline per ante. The target grows every ante, and every third ante is a <b>boss</b>. How far can you go?</p>
      <p class="tr" style="display:block">Satu timeline per ante. Target terus naik, dan setiap ante ke-3 adalah boss. Kartu diambil dari semua world yang sudah terbuka.</p>
      <div class="br-meta"><span>🏆 Best: Ante ${Save.data.endless.ante || 0} · ${fmt(Save.data.endless.score || 0)} pts</span><span>🃏 Cards from ${playableWorlds().length} world(s)</span></div>
      <button class="btn play big" id="br-go">Shuffle up &amp; deal ›</button></div>`, { cls: 'wide' })
    : UI.modal(`<div class="brief"><div class="br-h" style="--wc:${world.color}"><span>${world.icon}</span><div><small>${esc(TIERS[world.tier].name)}</small><h2>${esc(world.name)}</h2><b>${esc(world.sub)}</b></div></div>
      ${UI.en(world.intro, world.introId)}
      <div class="br-rule"><small>Formula</small><code>${esc(world.learn.f)}</code><p class="id-note">${esc(world.learn.id)}</p>
        ${world.learn.ex.map(([en, id]) => `<div class="br-ex">${UI.say(en)} <span>${esc(en)}</span><div class="tr">${esc(id)}</div></div>`).join('')}</div>
      <div class="br-flow">${WORLD_FLOW.map((f) => `<span class="k-${f.k}">${f.k === 'tl' ? (f.kind === 'boss' ? B.icon : '🃏') : f.k === 'rift' ? '🪙' : '🛒'}<small>${esc(f.name)}</small></span>`).join('<i>›</i>')}</div>
      <div class="br-boss"><span>${B.icon}</span><div><b>Boss: ${esc(B.name)}</b><small>${esc(B.rule)}</small><div class="tr">${esc(B.ruleId)}</div></div></div>
      <button class="btn play big" id="br-go">Shuffle up &amp; deal ›</button></div>`, { cls: 'wide' });
  $('#br-go', card).onclick = () => {
    UI.close(); newRun(world, mode);
    Swirl.setPalette(world.palette, 1.2);
    UI.show('run'); Music.start('table'); Music.setMood('table');
    nextStage();
  };
}

function nextStage() {
  if (!R || R.over) return;
  R.stage++;
  if (R.mode === 'endless' && R.stage >= R.flow.length) { R.stage = 0; R.ante++; }
  if (R.mode === 'world' && R.stage >= R.flow.length) { finishRun(true); return; }
  const s = R.flow[R.stage];
  renderSide(); renderPerks();
  window.scrollTo(0, 0);
  if (s.k === 'tl') startTimeline(s.kind);
  else if (s.k === 'rift') openRift(s.n);
  else openShop();
}

/* ---------- side panel ---------- */
function tlNumber() { return R.flow.slice(0, R.stage + 1).filter((f) => f.k === 'tl').length; }
function renderSide() {
  if (!R) return;
  const s = R.flow[R.stage] || {}, T = s.k === 'tl' ? R.T : null, w = R.world, hk = R.lastHand;
  const B = T && T.boss ? BOSSES[T.boss] : null;
  $('#side').innerHTML = `
    <div class="sd-world" style="--wc:${R.mode === 'endless' ? '#9bf6ff' : w.color}"><span>${R.mode === 'endless' ? '♾️' : w.icon}</span><div><b>${R.mode === 'endless' ? 'Endless Ante' : esc(w.name)}</b><small>${esc(s.name || '')}</small></div></div>
    ${R.mode === 'world' ? `<div class="sd-pips">${R.flow.map((f, i) => `<i class="${i < R.stage ? 'done' : i === R.stage ? 'now' : ''} k-${f.k}${f.kind === 'boss' ? ' boss' : ''}" title="${esc(f.name)}"></i>`).join('')}</div>` : ''}
    ${T ? `<div class="sd-target${B ? ' boss' : ''}"><small>${B ? B.icon + ' ' + esc(B.name) : 'Score at least'}</small><b id="sd-target">${fmt(T.target)}</b><span>Reward: <em>${'$'.repeat(REWARD[T.kind])}</em></span></div>
      <div class="sd-score"><small>Round score</small><b id="sd-score">${fmt(T.score)}</b></div>`
    : `<div class="sd-score"><small>${s.k === 'shop' ? 'The Shop' : 'Coin Rift'}</small><b class="sd-ic">${s.k === 'shop' ? '🛒' : '🪙'}</b></div>`}
    <div class="sd-hand"><div class="sd-hname" id="sd-hname">${hk ? esc(hk.name) : '&nbsp;'}</div><div class="sd-cm"><span class="chips" id="sd-chips">${hk ? fmt(hk.chips) : 0}</span><i>×</i><span class="mult" id="sd-mult">${hk ? fmt(hk.mult) : 0}</span></div></div>
    <div class="sd-row"><div class="sd-box blue"><small>Hands</small><b id="sd-hands">${T ? T.hands : '–'}</b></div><div class="sd-box red"><small>Discards</small><b id="sd-disc">${T ? T.discards : '–'}</b></div></div>
    <div class="sd-row"><div class="sd-box gold"><small>Coins</small><b id="sd-coins">$${R.coins}</b></div><div class="sd-box"><small>${R.mode === 'endless' ? 'Ante' : 'Timeline'}</small><b>${R.mode === 'endless' ? R.ante : tlNumber() + '/3'}</b></div></div>
    <div class="sd-btns"><button class="hbtn" id="sd-info" title="Run info: hand levels">📊</button><button class="hbtn" id="sd-book" title="Handbook">📖</button><button class="hbtn tr-btn${Save.data.settings.tr ? ' on' : ''}" id="sd-tr" title="Indonesian translations">ID</button><button class="hbtn" id="sd-snd" title="Sound">${Save.data.settings.sound ? '🔊' : '🔇'}</button><button class="hbtn" id="sd-exit" title="Leave the run">✖</button></div>`;
  $('#sd-info').onclick = runInfo;
  $('#sd-book').onclick = () => handbook();
  $('#sd-tr').onclick = () => UI.setTr(!Save.data.settings.tr);
  $('#sd-snd').onclick = () => { toggleSound(); $('#sd-snd').textContent = Save.data.settings.sound ? '🔊' : '🔇'; };
  $('#sd-exit').onclick = leaveRun;
}
function setHandBox(name, chips, mult) {
  R.lastHand = { name, chips, mult };
  const n = $('#sd-hname'), c = $('#sd-chips'), m = $('#sd-mult');
  if (n) n.textContent = name; if (c) { c.textContent = fmt(chips); UI.bump(c); } if (m) { m.textContent = fmt(mult); UI.bump(m); }
}
function setCounter(id, v) { const el = $('#' + id); if (el) { el.textContent = v; UI.bump(el); } }

/* ---------- perk bar ---------- */
function renderPerks() {
  const bar = $('#perkbar'); if (!bar || !R) return;
  const slots = [];
  for (let i = 0; i < PERK_SLOTS; i++) {
    const p = R.perks[i];
    slots.push(p ? `<button class="perk r-${p.rar}" data-p="${p.id}" title="${esc(p.name)}: ${esc(p.d)}"><span>${p.icon}</span><small>${esc(p.name)}</small></button>` : '<div class="perk empty"></div>');
  }
  bar.innerHTML = `<div class="pb-label">Perks <small>${R.perks.length}/${PERK_SLOTS}</small></div><div class="pb-slots">${slots.join('')}</div>
    <div class="pb-lv" title="Hand levels">${R.types.map((k) => `<span style="--hc:${HANDS[k].color}">${HANDS[k].icon}<b>${R.levels[k]}</b></span>`).join('')}</div>`;
  $$('.perk[data-p]', bar).forEach((b) => b.onclick = () => perkInfo(R.perks.find((p) => p.id === b.dataset.p)));
}
function perkInfo(p) {
  if (!p) return;
  const busy = R.T && R.T.busy;
  const card = UI.modal(`<div class="pk-info"><div class="pk-big r-${p.rar}"><span>${p.icon}</span></div><h3>${esc(p.name)}</h3><small class="rar" style="color:${RARITY[p.rar].color}">${RARITY[p.rar].name}</small>
    <p>${esc(p.d)}</p><p class="id-note">🇮🇩 ${esc(p.dId)}</p>
    <button class="btn red" id="pk-sell" ${busy ? 'disabled' : ''}>Sell for $${Math.floor(p.price / 2)}</button></div>`);
  $('#pk-sell', card).onclick = () => {
    R.perks = R.perks.filter((x) => x !== p); R.coins += Math.floor(p.price / 2);
    Sound.play('coin'); UI.close(); renderPerks(); setCounter('sd-coins', '$' + R.coins);
    if (R.T && !R.T.busy && $('#hand')) renderHand();
    if (R.flow[R.stage] && R.flow[R.stage].k === 'shop' && R.shop) renderShop();
  };
}
function runInfo() {
  UI.modal(`<div class="ri"><h2>📊 Run info</h2><p class="tr" style="display:block">Level tipe kalimat naik jika kamu membeli Lens di Shop.</p>
    <table class="ri-table"><tr><th>Hand</th><th>Formula</th><th>Lv</th><th>Chips × Mult</th></tr>
    ${Object.keys(HANDS).map((k) => { const st = handStats(k, R.levels[k]); return `<tr class="${R.types.includes(isNaN(k) ? k : +k) ? '' : 'dim'}"><td><b style="color:${HANDS[k].color}">${HANDS[k].icon} ${HANDS[k].name}</b><small>${HANDS[k].label}</small></td><td><code>${esc(HANDS[k].f)}</code></td><td>${R.levels[k]}</td><td><span class="chips">${st.chips}</span> × <span class="mult">${st.mult}</span></td></tr>`; }).join('')}</table>
    <div class="ri-extra"><span>✔ Correct comma: <b>+10 chips</b></span><span>✘ Wrong comma: <b>½ chips</b></span><span>🧠 LOGIC pair: <b>×${hasPerk('brain') ? 4 : 3} mult</b></span><span>🎩 Inversion: <b>+20 chips</b></span></div>
    ${R.perks.length ? `<h3>Your perks</h3>${R.perks.map((p) => `<div class="ri-perk">${p.icon} <b>${esc(p.name)}</b> — ${esc(p.d)}</div>`).join('')}` : ''}</div>`, { cls: 'wide' });
}
function leaveRun() {
  const endless = R && R.mode === 'endless';
  UI.modal(`<div class="center"><h3>${endless ? 'End this Endless run?' : 'Leave this run?'}</h3><p>${endless ? 'Your ante and score will be saved and you will see your report.' : 'Your progress in this run will be lost.'}</p>
    <div class="row-btns center"><button class="btn ghost" id="lv-no">Stay</button><button class="btn red" id="lv-yes">${endless ? 'End run' : 'Leave'}</button></div></div>`);
  $('#lv-no').onclick = () => UI.close();
  $('#lv-yes').onclick = () => {
    UI.close();
    if (endless && R && !R.over) { finishRun(false); return; }
    stopRunTimers(); Voice.stop(); R = null; showMap();
  };
}
function stopRunTimers() { if (R && R.T) { clearInterval(R.T.timer); R.T.timer = null; } }

/* ---------- end of run: report ---------- */
function finishRun(won) {
  if (!R || R.over) return;
  stopRunTimers(); Voice.stop(); R.over = true;
  const w = R.world;
  let got = 0, max = 0; Object.values(R.sk).forEach(([g, m]) => { got += g; max += m; });
  const acc = max ? got / max : 0;
  let stars = 0, xp, headline, sub;
  if (R.mode === 'world') {
    stars = won ? (acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1) : 0;
    if (won) {
      Save.data.cleared[w.id] = 1; award('world');
      if (R.stats.glitch === 0) award('clean');
      if (w.id === 'omni') award('omni');
    }
    Save.data.stars[w.id] = Math.max(Save.data.stars[w.id] || 0, stars);
    Save.data.best[w.id] = Math.max(Save.data.best[w.id] || 0, Math.round(R.stats.total));
    if (Object.values(Save.data.stars).filter((s) => s >= 3).length >= 3) award('three');
    xp = (won ? 40 : 10) + R.stats.cleared * 10 + R.stats.logic * 5 + Math.round(got * 2);
    headline = won ? 'TIMELINE SECURED' : 'REALITY COLLAPSED';
    sub = won ? `You beat ${BOSSES[w.boss].name} and saved ${w.name}!` : `${w.name} slipped away… but every glitch teaches something.`;
  } else {
    const E = Save.data.endless, best = R.ante > (E.ante || 0) || (R.ante === E.ante && R.stats.total > (E.score || 0));
    if (best) { E.ante = R.ante; E.score = Math.round(R.stats.total); }
    if (R.ante >= 5) award('ante5');
    xp = 10 + R.stats.cleared * 12 + R.stats.logic * 4 + Math.round(got * 2);
    headline = `ANTE ${R.ante}`; sub = best ? '🏆 New Endless record!' : `Best: Ante ${E.ante} · ${fmt(E.score)} pts`;
  }
  Save.data.runs++; Save.save(); addXP(xp);
  Swirl.setPalette(won ? ['#05230f', '#1b8a4a', '#f5d547'] : ['#1a0408', '#6e0f1f', '#ff4d5e'], 0.6);
  Music.setMood('menu'); Sound.play(won ? 'fanfare' : 'sad');
  if (won) UI.confetti(120);
  const next = R.mode === 'world' ? WORLDS.find((x) => x.tier >= w.tier && x !== w && !Save.data.cleared[x.id] && tierOpen(x.tier)) : null;
  $('#screen-report').innerHTML = `<div class="report pop-in">
    <h1 class="rp-h ${won || R.mode === 'endless' ? 'win' : 'lose'}" data-t="${headline}">${headline}</h1>
    <p class="rp-sub">${esc(sub)}</p>
    ${R.mode === 'world' ? `<div class="rp-stars">${[1, 2, 3].map((i) => `<i class="${i <= stars ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</i>`).join('')}</div>` : ''}
    <div class="rp-stats">
      <div><small>Total score</small><b>${fmt(R.stats.total)}</b></div><div><small>Best hand</small><b>${fmt(R.stats.best)}</b></div>
      <div><small>LOGIC pairs</small><b>${R.stats.logic}</b></div><div><small>Glitches</small><b>${R.stats.glitch}</b></div>
      <div><small>Accuracy</small><b>${Math.round(acc * 100)}%</b></div><div><small>XP</small><b>+${xp}</b></div></div>
    <h3>Skills</h3><div class="rp-skills">${Object.entries(R.sk).filter(([, v]) => v[1] > 0).map(([k, [g, m]]) => { const p = Math.round((g / m) * 100); return `<div class="sk"><span>${SKILLS[k].icon} ${SKILLS[k].name}<small>${SKILLS[k].id}</small></span><div class="bar"><i style="width:${p}%"></i></div><b>${p}%</b></div>`; }).join('') || '<p class="small">No skill data yet.</p>'}</div>
    <h3>Mistakes to review <small>${R.review.length}</small></h3>
    ${R.review.length ? `<div class="rp-review">${R.review.map((r) => `<div class="rv"><small>${esc(r.where)}</small><div class="rv-q">${esc(r.q)}</div>${r.a ? `<div class="rv-a">✔ ${esc(r.a)}</div>` : ''}${r.why ? `<div class="rv-why">${r.why}</div>` : ''}</div>`).join('')}</div>` : '<p class="small">No mistakes — flawless timeline! ✨</p>'}
    <div class="row-btns center">
      <button class="btn play" id="rp-again">↻ Play again</button>
      ${next ? `<button class="btn gold" id="rp-next">${next.icon} Next: ${esc(next.name)} ›</button>` : ''}
      <button class="btn ghost" id="rp-map">🗺️ Multiverse map</button></div></div>`;
  UI.show('report');
  const runW = R.world, runMode = R.mode;
  $('#rp-again').onclick = () => startRun(runW, runMode);
  if (next) $('#rp-next').onclick = () => startRun(next, 'world');
  $('#rp-map').onclick = () => { R = null; showMap(); };
}

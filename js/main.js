'use strict';
/* ============================================================
   MAIN: title, profile, multiverse map, handbook, word bank,
         badges, settings, boot
   ============================================================ */
const TITLE_CARDS = [['If I were you,', 'I would play.'], ['If you heat ice,', 'it melts.'], ['Had I known,', 'I would have come.'], ['Unless you hurry,', 'you’ll miss it.']];

function showTitle() {
  Swirl.setPalette(['#1d0b2e', '#b3173f', '#1677b8'], 1);
  $('#screen-title').innerHTML = `<div class="title-box">
    <div class="t-cards">${TITLE_CARDS.map(([a, b], i) => `<div class="t-card if" style="--i:${i}">${esc(a)}</div><div class="t-card res" style="--i:${i}">${esc(b)}</div>`).join('')}</div>
    <div class="t-badge">SMA · English · Conditional Sentences</div>
    <h1 class="t-logo" data-t="IF DECK">IF DECK</h1>
    <p class="t-sub">A multiverse roguelike deckbuilder. Pair IF-cards with RESULT-cards, match the tenses, match the meaning — and don’t let reality glitch.</p>
    <div class="t-types">${[0, 1, 2, 3, 'mix'].map((k) => `<span style="--hc:${HANDS[k].color}">${HANDS[k].icon}<small>${HANDS[k].label}</small></span>`).join('')}</div>
    <button class="btn play big" id="t-go">${Save.data.name ? 'Continue as ' + esc(Save.data.name.split(' ')[0]) : 'PLAY'} ›</button>
    ${Save.data.name ? '<button class="btn ghost" id="t-new">New player</button>' : ''}
    <div class="t-foot">🎧 Sound on · Grammar · Meaning · Listening · Writing · Vocabulary</div></div>`;
  UI.show('title');
  $('#t-go').onclick = () => { Sound.init(); Music.start('menu'); if (Save.data.name) showMap(); else profile(); };
  const n = $('#t-new'); if (n) n.onclick = () => { Sound.init(); profile(true); };
}

function profile(fresh = false) {
  let av = fresh ? 0 : Save.data.av || 0;
  const card = UI.modal(`<div class="prof"><h2>🃏 New player</h2>
    <p class="tr" style="display:block">Ketik namamu dan pilih avatar kartu.</p>
    <label>Your name <input id="pf-name" maxlength="24" value="${fresh ? '' : esc(Save.data.name)}" placeholder="e.g. Rizky Pratama"></label>
    <div class="avs">${AVATARS.map((a, i) => `<button class="avb${i === av ? ' on' : ''}" data-i="${i}">${avatarHTML(i)}</button>`).join('')}</div>
    ${fresh && Save.data.name ? '<p class="warn">⚠️ A new player resets all progress on this device.</p>' : ''}
    <button class="btn play big" id="pf-go">Enter the multiverse ›</button></div>`, { close: !!Save.data.name });
  $$('.avb', card).forEach((b) => b.onclick = () => { av = +b.dataset.i; $$('.avb', card).forEach((x) => x.classList.toggle('on', x === b)); Sound.play('card'); });
  const inp = $('#pf-name', card); inp.focus();
  const go = () => {
    const nm = inp.value.trim().replace(/\s+/g, ' ').replace(/</g, '').replace(/\b\w/g, (c) => c.toUpperCase());
    if (nm.length < 2) { UI.shake(inp); return; }
    if (fresh) Save.data = freshData(Save.data.settings);
    Save.data.name = nm; Save.data.av = av; Save.save();
    UI.close(); Music.start('menu'); showMap();
  };
  $('#pf-go', card).onclick = go;
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
}

/* ---------- multiverse map ---------- */
function showMap() {
  R = null; Rich.world = null; Voice.stop();
  Swirl.setPalette(['#140a26', '#5b1a6e', '#1b6f8f'], 0.8);
  Music.setMood('menu');
  const rk = rankOf(Save.data.xp);
  const prog = rk.next ? Math.round((Save.data.xp - rk.from) / (rk.next - rk.from) * 100) : 100;
  const cleared = Object.keys(Save.data.cleared).length;
  const starSum = Object.values(Save.data.stars).reduce((a, b) => a + b, 0);
  $('#screen-map').innerHTML = `<header class="m-top">
      <div class="me">${avatarHTML(Save.data.av, 'big')}<div><b>${esc(Save.data.name)}</b><span>${rk.icon} ${rk.name} · ${Save.data.xp} XP</span><div class="bar"><i style="width:${prog}%"></i></div></div></div>
      <div class="m-stats"><span>🌍 ${cleared}/${WORLDS.length}</span><span>⭐ ${starSum}/${WORLDS.length * 3}</span><span>📚 ${Object.keys(Save.data.words).length}</span><span>🏅 ${Object.keys(Save.data.badges).length}/${Object.keys(BADGES).length}</span></div>
      <div class="m-tools"><button class="hbtn" id="m-hb" title="Handbook">📖 <span>Handbook</span></button><button class="hbtn" id="m-wb" title="Word Bank">📚 <span>Words</span></button>
        <button class="hbtn" id="m-bd" title="Badges">🏅</button><button class="hbtn tr-btn" id="m-tr" title="Indonesian translations">ID</button><button class="hbtn" id="m-set" title="Settings">⚙️</button></div></header>
    <div class="m-wrap">
      <div class="m-head"><h1>🌌 The Multiverse</h1><p>Pick a world. Each world = 3 timelines (small, big, boss), 2 Coin Rifts of mini-challenges and a Shop.</p>
        <p class="tr" style="display:block">Pilih world. Setiap world berisi 3 timeline (kecil, besar, boss), 2 Coin Rift berisi tantangan mini, dan Shop. Selesaikan world untuk membuka tier berikutnya.</p></div>
      ${[1, 2, 3, 4].map((t) => {
        const open = tierOpen(t);
        return `<section class="tier t${t}${open ? '' : ' locked'}"><h3><span>${t === 4 ? 'FINAL' : 'TIER ' + 'I'.repeat(t)}</span> ${esc(TIERS[t].name.split('·')[1] || TIERS[t].name)} <small>${open ? esc(TIERS[t].sub) : '🔒 ' + esc(TIERS[t].lock)}</small></h3>
          <div class="worlds">${WORLDS.filter((w) => w.tier === t).map((w) => {
            const st = Save.data.stars[w.id] || 0;
            return `<button class="wcard${open ? '' : ' locked'}${Save.data.cleared[w.id] ? ' cleared' : ''}" data-id="${w.id}" style="--wc:${w.color}" ${open ? '' : 'disabled'}>
              <div class="wc-ic">${w.icon}</div><div class="wc-b"><b>${esc(w.name)}</b><small>${esc(w.sub)}</small>
              <span class="wc-boss">${BOSSES[w.boss].icon} Boss: ${esc(BOSSES[w.boss].name)}</span></div>
              <div class="wc-stars">${[1, 2, 3].map((i) => `<i class="${i <= st ? 'on' : ''}">★</i>`).join('')}${Save.data.best[w.id] ? `<small>best ${fmt(Save.data.best[w.id])}</small>` : ''}</div>
              ${open ? '' : '<div class="wc-lock">🔒</div>'}</button>`;
          }).join('')}</div></section>`;
      }).join('')}
      <section class="extras">
        <button class="extra" id="x-endless"><span>♾️</span><div><b>Endless Ante</b><small>Arcade · targets grow forever · best Ante ${Save.data.endless.ante || 0} (${fmt(Save.data.endless.score || 0)} pts)</small></div></button>
        <button class="extra" id="x-hb"><span>📖</span><div><b>If Deck Handbook</b><small>Type 0–3, unless, comma, mixed & inversion (Bahasa Indonesia)</small></div></button>
      </section>
      <label class="teacher"><input type="checkbox" id="x-unlock" ${Save.data.unlockAll ? 'checked' : ''}> 👩‍🏫 Teacher mode: unlock all worlds</label>
      <p class="small center">ℹ️ All people, schools, shops and brands in this game are fictional, created for practice.</p></div>`;
  UI.show('map');
  $$('.wcard').forEach((b) => b.onclick = () => startRun(worldById(b.dataset.id), 'world'));
  $('#m-hb').onclick = $('#x-hb').onclick = () => handbook();
  $('#m-wb').onclick = wordBank;
  $('#m-bd').onclick = badges;
  $('#m-set').onclick = settings;
  $('#m-tr').onclick = () => UI.setTr(!Save.data.settings.tr);
  $('#x-endless').onclick = () => startRun(worldById('lab'), 'endless');
  $('#x-unlock').onchange = (e) => { Save.data.unlockAll = e.target.checked; Save.save(); showMap(); };
  UI.setTr(Save.data.settings.tr);
}

/* ---------- extras ---------- */
function handbook(open) {
  const card = UI.modal(`<div class="hb"><h2>📖 If Deck Handbook</h2>
    <div class="hb-tabs">${HANDBOOK.map((h, i) => `<button class="chip" data-i="${i}">${h.icon} ${esc(h.title)}</button>`).join('')}</div>
    <div class="hb-body" id="hb-body"></div></div>`, { cls: 'wide' });
  const show = (i) => { $('#hb-body', card).innerHTML = `<h3>${HANDBOOK[i].icon} ${esc(HANDBOOK[i].title)}</h3>${HANDBOOK[i].html}`; $$('.hb-tabs .chip', card).forEach((c) => c.classList.toggle('on', +c.dataset.i === i)); $('#hb-body', card).scrollTop = 0; };
  $$('.hb-tabs .chip', card).forEach((c) => c.onclick = () => show(+c.dataset.i));
  show(Math.max(0, HANDBOOK.findIndex((h) => h.id === open)));
}
function wordBank() {
  const keys = Object.keys(Save.data.words).sort();
  UI.modal(`<div class="wb"><h2>📚 Word Bank <small>${keys.length} collected</small></h2>
    <p class="tr" style="display:block">Ketuk kata bergaris di dalam game (atau main Word Warp) untuk mengumpulkannya.</p>
    ${keys.length ? `<div class="wb-list">${keys.map((k) => { const v = Rich.vocabFor(k); return v ? `<div class="wb-it"><b>${esc(k)}</b> ${UI.say(k)}<span>${esc(v.d)}</span><em>🇮🇩 ${esc(v.id)}</em></div>` : ''; }).join('')}</div>` : '<p class="center">No words yet. Tap the <span class="vw">underlined words</span> while you play!</p>'}
    <h3>Key terms</h3><div class="wb-list">${Object.keys(GLOSSARY).map((k) => `<div class="wb-it"><b>${Rich.html('[[' + k + ']]')}</b><span>${esc(GLOSSARY[k].d)}</span></div>`).join('')}</div></div>`, { cls: 'wide' });
}
function badges() {
  UI.modal(`<div class="bd"><h2>🏅 Badges</h2><div class="bd-grid">${Object.entries(BADGES).map(([id, b]) => `<div class="bd-it ${Save.data.badges[id] ? 'on' : ''}"><span>${b.icon}</span><b>${esc(b.name)}</b><small>${esc(b.d)}</small></div>`).join('')}</div>
    <h3>Ranks</h3><div class="ladder">${RANKS.map((r) => `<span class="${Save.data.xp >= r[0] ? 'on' : ''}">${r[2]} ${r[1]}<small>${r[0]} XP</small></span>`).join('')}</div>
    <h3>Lifetime</h3><p class="small">🃏 ${Save.data.totals.hands} hands played · 🧠 ${Save.data.totals.logic} LOGIC pairs · 👾 ${Save.data.totals.glitch} glitches · 💥 best hand ${fmt(Save.data.bestHand || 0)} · 🔁 ${Save.data.runs} runs</p></div>`, { cls: 'wide' });
}
function toggleSound() {
  Save.data.settings.sound = !Save.data.settings.sound; Save.save();
  if (!Save.data.settings.sound) { Music.stop(); Voice.stop(); } else { Sound.init(); if (Save.data.settings.music) Music.start(); }
}
function settings() {
  const s = Save.data.settings;
  const card = UI.modal(`<div class="set"><h2>⚙️ Settings</h2>
    ${[['sound', '🔊 Sound effects'], ['music', '🎵 Music'], ['voice', '🗣️ Voices (text-to-speech)'], ['readAloud', '📢 Read played sentences aloud'], ['tr', '🇮🇩 Indonesian translations'], ['relaxed', '🐢 Relaxed mode: no timers']].map(([k, l]) => `<label class="sw"><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}> ${l}</label>`).join('')}
    <div class="row-btns"><button class="btn ghost" id="set-prof">✏️ Edit profile</button> <button class="btn red" id="set-reset">Reset all progress</button></div></div>`);
  $$('[data-k]', card).forEach((c) => c.onchange = () => {
    s[c.dataset.k] = c.checked; Save.save();
    if (c.dataset.k === 'music') { if (c.checked) { Sound.init(); Music.start(); } else Music.stop(); }
    if (c.dataset.k === 'sound') { if (!c.checked) Music.stop(); else if (s.music) { Sound.init(); Music.start(); } }
    if (c.dataset.k === 'tr') UI.setTr(c.checked);
    if (c.dataset.k === 'voice' && !c.checked) Voice.stop();
  });
  $('#set-prof', card).onclick = () => { UI.close(); profile(false); };
  $('#set-reset', card).onclick = () => { if (confirm('Reset all progress? This cannot be undone.')) { UI.close(); profile(true); } };
}

/* ---------- boot ---------- */
WORLDS.forEach((w) => w.pairs.forEach((p, i) => { p.pid = w.id + ':' + i; p.wid = w.id; }));
window.addEventListener('DOMContentLoaded', () => {
  Save.load();
  UI.setTr(Save.data.settings.tr);
  Swirl.init();
  window.addEventListener('beforeunload', () => Voice.stop());
  showTitle();
});

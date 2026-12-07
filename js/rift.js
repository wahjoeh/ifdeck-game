'use strict';
/* ============================================================
   COIN RIFT: mini-challenges between timelines that earn coins
   fix · verb · reality · echo · write · word
   Each mini resolves with a score 0..1 after "Next".
   ============================================================ */
const RIFT_PLAN = {
  A: () => shuffle(['fix', 'verb', 'reality', 'word']),
  B: () => shuffle(['echo', pick(['fix', 'verb']), 'reality']).concat(['write']),
  E: () => shuffle(['fix', 'verb', 'reality', 'echo', 'word', 'write']).slice(0, 2),
};

/* choose an unused item of a kind from the run's worlds */
function riftItem(kind) {
  const src = R.pools.src;
  if (kind === 'word') {
    const all = [];
    src.forEach((w) => Object.entries(w.vocab || {}).forEach(([k, v]) => all.push({ key: k, v, wid: w.id })));
    const fresh = all.filter((x) => !R.used.has('word:' + x.key));
    const it = pick(fresh.length ? fresh : all); if (!it) return null;
    R.used.add('word:' + it.key);
    const others = shuffle(all.filter((x) => x.v.id !== it.v.id)).slice(0, 3).map((x) => x.v.id);
    return Object.assign({}, it, { opts: shuffle([it.v.id].concat(others)) });
  }
  const all = [];
  src.forEach((w) => (w[kind] || []).forEach((x, i) => all.push({ x, id: `${w.id}:${kind}:${i}`, w })));
  const fresh = all.filter((a) => !R.used.has(a.id));
  const a = pick(fresh.length ? fresh : all); if (!a) return null;
  R.used.add(a.id);
  return Object.assign({ _w: a.w }, a.x);
}

async function openRift(which) {
  Music.setMood('menu');
  const plan = (RIFT_PLAN[which] || RIFT_PLAN.E)();
  UI.banner('Coin Rift', 'Earn coins for the Shop', `${plan.length} challenges · $3 each`, '#f5b143');
  $('#stage').innerHTML = `<div class="rift"><div class="rift-head"><h2>🪙 COIN RIFT</h2>
    <div class="rift-dots">${plan.map((k) => `<span class="rd" title="${esc(MINIS[k].name)}">${MINIS[k].icon}</span>`).join('')}</div>
    <div class="rift-coins">$<b id="rf-coins">${R.coins}</b></div></div>
    <p class="tr" style="display:block">Selesaikan tantangan mini untuk mendapatkan koin: benar = $3 (+$1 jika beruntun).</p>
    <div class="rift-body" id="rift-body"></div></div>`;
  let streak = 0;
  for (let i = 0; i < plan.length; i++) {
    if (!R || R.over) return;
    const k = plan[i], item = riftItem(k);
    const dots = $$('.rd'); dots.forEach((d, j) => d.classList.toggle('now', j === i));
    if (!item) continue;
    const body = $('#rift-body'); body.innerHTML = '';
    const box = document.createElement('div'); box.className = 'mini card-panel pop-in mini-' + k; body.appendChild(box);
    const s = await MINI[k](box, item);
    if (!R || R.over) return;
    R.add(MINIS[k].skill, s, 1);
    if (k === 'echo' && s >= 1) { R.stats.echo++; if (R.stats.echo >= 3) award('ears'); }
    let coins = 0;
    if (s >= 1) { streak++; coins = 3 + (streak >= 2 ? 1 : 0); } else { streak = 0; coins = s >= 0.5 ? 1 : 0; }
    dots[i].classList.add(s >= 1 ? 'ok' : s > 0 ? 'part' : 'no');
    for (let c = 0; c < coins; c++) { R.coins++; $('#rf-coins').textContent = R.coins; setCounter('sd-coins', '$' + R.coins); Sound.play('coin'); await wait(110); }
    if (coins) UI.float(`+$${coins}${streak >= 2 && s >= 1 ? ' 🔥' : ''}`, $('#rf-coins'), 'coin');
  }
  if (R.coins >= 20) award('rich');
  const body = $('#rift-body');
  body.innerHTML = `<div class="rift-end pop-in"><h3>Rift closed</h3><p>You have <b class="gold">$${R.coins}</b> to spend.</p><button class="btn gold big" id="rf-go">Enter the Shop 🛒 ›</button></div>`;
  $('#rf-go').onclick = nextStage;
}

/* shared footer: feedback + Next button; resolves the promise */
function miniFinish(box, s, html, resolve, label = 'Next ›') {
  const f = document.createElement('div'); f.className = 'mini-fb';
  f.innerHTML = UI.fb(s, html) + `<div class="row-btns"><button class="btn play nx">${label}</button></div>`;
  box.appendChild(f); f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  Sound.play(s >= 1 ? 'good' : s > 0 ? 'ok' : 'bad');
  if (s < 1) UI.shake(box);
  $('.nx', f).onclick = () => resolve(s);
}
const miniHead = (k, instr, tr) => `<div class="mini-k"><span>${MINIS[k].icon}</span> ${esc(MINIS[k].name)}</div><div class="mini-q">${Rich.html(instr)}</div>${tr ? `<div class="tr">${esc(tr)}</div>` : ''}`;
function optsHTML(list) { return `<div class="mini-opts">${list.map((o, i) => `<button class="opt" data-i="${i}"><span class="opt-l">${'ABCDE'[i]}</span><span>${Rich.html(o.t)}</span></button>`).join('')}</div>`; }

const MINI = {
  /* 🛠️ tap the wrong verb, then choose the repair */
  fix(box, it) {
    return new Promise((resolve) => {
      const [pre, post] = it.s.split(it.wrong);
      const toks = (str) => (str.match(/[A-Za-z’'%°0-9-]+|[^\sA-Za-z’'%°0-9-]+/g) || []).map((t) => /[A-Za-z0-9]/.test(t) ? `<button class="tok">${esc(t)}</button>` : `<span class="punct">${esc(t)}</span>`).join(' ');
      box.innerHTML = miniHead('fix', 'One verb form in this sentence is glitched. **Tap it**, then repair it.'.replace(/\*\*/g, ''), 'Ada satu bentuk kata kerja yang salah. Ketuk kata itu, lalu perbaiki.')
        + `<div class="fix-s">${toks(pre)} <button class="tok w">${esc(it.wrong)}</button> ${toks(post)}</div><div class="fix-opts"></div>`;
      let tapOk = null;
      $$('.tok', box).forEach((b) => b.onclick = () => {
        if (tapOk !== null) return;
        tapOk = b.classList.contains('w');
        const w = $('.tok.w', box); w.classList.add('found');
        if (!tapOk) { b.classList.add('nope'); Sound.play('bad'); } else Sound.play('good');
        $$('.tok', box).forEach((x) => x.disabled = true);
        $('.fix-opts', box).innerHTML = `<p class="small">${tapOk ? '✔ Found it! Now choose the correct form:' : '✘ Not that one — the glitch is highlighted. Choose the correct form:'}</p>`
          + `<div class="mini-opts row">${shuffle(it.opts).map((o) => `<button class="opt sm" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
        $$('.fix-opts .opt', box).forEach((ob) => ob.onclick = () => {
          if (box.dataset.done) return; box.dataset.done = 1;
          const fixOk = ob.dataset.o === it.fix;
          $$('.fix-opts .opt', box).forEach((x) => { x.disabled = true; if (x.dataset.o === it.fix) x.classList.add('right'); });
          if (!fixOk) ob.classList.add('wrong');
          w.textContent = it.fix; w.classList.add('fixed');
          const s = (tapOk ? 0.5 : 0) + (fixOk ? 0.5 : 0);
          if (s < 1) R.miss('Fix the Glitch', it.s, it.s.replace(it.wrong, it.fix), it.why);
          miniFinish(box, s, `<b>${esc(it.s.replace(it.wrong, it.fix))}</b><br>${esc(it.why)}`, resolve);
        });
      });
    });
  },
  /* ⌨️ type the verb in brackets (contractions accepted) */
  verb(box, it) {
    return new Promise((resolve) => {
      let k = 0;
      const html = esc(it.s).replace(/\{([^}]+)\}/g, (m, v) => `<span class="vb-wrap"><input class="vb" data-i="${k++}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${v}" aria-label="${v}"><small>(${v})</small></span>`);
      box.innerHTML = miniHead('verb', 'Type the correct form of the verb in brackets.', 'Ketik bentuk kata kerja yang benar. Bentuk singkat (I’d, won’t, would’ve) juga diterima.')
        + `<div class="verb-s">${html}</div><div class="row-btns"><button class="btn play" id="vb-chk">✔ Check</button></div>`;
      const ins = $$('.vb', box);
      ins.forEach((i) => { i.style.width = Math.max(7, i.placeholder.length + 6) + 'ch'; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } }); });
      if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) ins[0].focus();
      const check = () => {
        if (box.dataset.done) return;
        if (ins.some((i) => !i.value.trim())) { const e = ins.find((i) => !i.value.trim()); UI.shake(e); e.focus(); return; }
        box.dataset.done = 1;
        let ok = 0;
        ins.forEach((inp, i) => {
          const good = answerOk(inp.value, it.ans[i]); if (good) ok++;
          inp.disabled = true; inp.classList.add(good ? 'ok' : 'bad');
          if (!good) inp.insertAdjacentHTML('afterend', `<b class="vb-ans">${esc(it.ans[i][0])}</b>`);
        });
        $('#vb-chk', box).remove();
        const s = ok / ins.length;
        let j = 0; const full = it.s.replace(/\{[^}]+\}/g, () => it.ans[j++][0]);
        if (s < 1) R.miss('Type the Verb', it.s.replace(/\{([^}]+)\}/g, '___ ($1)'), full, it.why);
        miniFinish(box, s, `<b>${esc(full)}</b><br>${esc(it.why)}`, resolve);
      };
      $('#vb-chk', box).onclick = check;
    });
  },
  /* 🔍 meaning: what is really true? */
  reality(box, it) {
    return new Promise((resolve) => {
      const list = shuffle([{ t: it.a, ok: 1 }].concat(it.no.map(([t, why]) => ({ t, why }))));
      box.innerHTML = miniHead('reality', it.q, 'Baca kalimatnya. Apa yang sebenarnya terjadi / benar?')
        + `<div class="reality-s">${UI.say(Rich.plain(it.s))} <span>${Rich.html(it.s)}</span></div>` + optsHTML(list);
      $$('.opt', box).forEach((b) => b.onclick = () => {
        if (box.dataset.done) return; box.dataset.done = 1;
        const o = list[+b.dataset.i];
        $$('.opt', box).forEach((x) => { x.disabled = true; if (list[+x.dataset.i].ok) x.classList.add('right'); });
        b.classList.add(o.ok ? 'right' : 'wrong');
        if (!o.ok) R.miss('Reality Check', Rich.plain(it.s) + ' — ' + it.q, Rich.plain(it.a), o.why + ' ' + it.why);
        miniFinish(box, o.ok ? 1 : 0, (o.ok ? '' : esc(o.why) + '<br>') + esc(it.why), resolve);
      });
    });
  },
  /* 🎧 listen, then identify the type or the meaning */
  echo(box, it) {
    return new Promise((resolve) => {
      const types = (it._w && it._w.echoTypes) || [0, 1, 2, 3, 'mix'];
      const isType = it.ask === 'type';
      const list = isType ? types.map((t) => ({ t: t === 'mix' ? 'Mixed' : 'Type ' + t, ok: t === it.type ? 1 : 0, key: t }))
        : shuffle([{ t: it.a, ok: 1 }].concat(it.no.map(([t, why]) => ({ t, why }))));
      const canHear = Voice.ok;
      box.innerHTML = miniHead('echo', isType ? 'Listen. Which conditional type do you hear?' : it.q, isType ? 'Dengarkan. Kalimat itu termasuk tipe berapa?' : 'Dengarkan kalimatnya, lalu jawab.')
        + `<div class="echo-ctl"><button class="btn big echo-play" id="ec-play">▶ Play echo</button><button class="btn ghost" id="ec-slow">🐢 Slow</button></div>
        <div class="echo-tx${canHear ? ' hidden' : ''}">${canHear ? '' : '<small>🔇 Voice is off or not available — read the transcript instead.</small><br>'}<b>${esc(it.s)}</b></div>`
        + optsHTML(list);
      const play = (rate) => { const b = $('#ec-play', box); if (b) UI.bump(b, 'pulse'); Voice.say(it.s, { rate }); };
      $('#ec-play', box).onclick = () => play(0.95); $('#ec-slow', box).onclick = () => play(0.7);
      if (canHear) setTimeout(() => { if (!box.dataset.done && box.isConnected) play(0.95); }, 500);
      $$('.opt', box).forEach((b) => b.onclick = () => {
        if (box.dataset.done) return; box.dataset.done = 1;
        const o = list[+b.dataset.i];
        $$('.opt', box).forEach((x) => { x.disabled = true; if (list[+x.dataset.i].ok) x.classList.add('right'); });
        b.classList.add(o.ok ? 'right' : 'wrong');
        const tx = $('.echo-tx', box); tx.classList.remove('hidden'); tx.innerHTML = '<small>Transcript</small><br>' + highlightSentence(analyze(it.s));
        let html = '';
        if (isType) { const key = it.type === 'mix' ? 'mix' : it.type; html = `It is <b>${it.type === 'mix' ? 'a mixed conditional' : 'Type ' + it.type}</b>: <code>${esc(HANDS[key].f)}</code> — ${esc(HANDS[key].use)}.`; }
        else html = o.ok ? 'Great listening!' : esc(o.why);
        if (!o.ok) R.miss('Echo', it.s, isType ? typeName(it.type) : it.a, isType ? 'Lihat bentuk kata kerja di kedua klausa untuk menentukan tipenya.' : o.why);
        miniFinish(box, o.ok ? 1 : 0, html, resolve);
      });
    });
  },
  /* ✍️ write your own conditional — rule-based checker with highlights */
  write(box, it) {
    return new Promise((resolve) => {
      const target = it.type === 'mixed' ? 'a mixed conditional' : it.type === 'any' ? 'any conditional' : 'Type ' + it.type + (it.inv ? ' (inversion)' : '');
      box.innerHTML = miniHead('write', it.p, it.pId)
        + `<div class="wr-target">🎯 Target: <b>${esc(target)}</b> · <code>${esc(TYPE_FORMULA[it.type] || '')}</code></div>
        <div class="starters"><small>Starters:</small> ${it.starters.map((s) => `<button class="chip st">${esc(s)}</button>`).join('')}</div>
        <textarea rows="3" maxlength="240" spellcheck="true" placeholder="Type your sentence in English…"></textarea>
        <div class="wr-tools"><span class="wc">0 words</span><button class="btn sm ghost ex">💡 Show a model (−50%)</button></div>
        <div class="model hidden"><b>Model:</b> ${highlightSentence(analyze(it.model))}</div>
        <div class="wr-hl hidden"></div><ul class="checks"></ul>
        <div class="row-btns"><button class="btn play chk">✔ Check my sentence</button><button class="btn gold use hidden">Lock it in ›</button><button class="btn ghost skip">Skip</button></div>
        <div class="lx-legend"><span class="h-if">if-clause verb</span><span class="h-res">result verb</span><span class="h-comma ok">,</span> comma <span class="h-err">problem</span></div>`;
      const ta = $('textarea', box);
      let last = null, sawModel = false, done = false;
      const wc = () => { $('.wc', box).textContent = (ta.value.match(/[A-Za-z’'-]+/g) || []).length + ' words'; };
      ta.addEventListener('input', () => { wc(); $('.use', box).classList.add('hidden'); });
      $$('.st', box).forEach((b) => b.onclick = () => { const v = ta.value.trim(); ta.value = (v ? v + ' ' : '') + b.textContent + ' '; ta.focus(); wc(); });
      $('.ex', box).onclick = () => { $('.model', box).classList.toggle('hidden'); sawModel = true; };
      $('.chk', box).onclick = () => {
        const t = ta.value.trim();
        if ((t.match(/[A-Za-z]+/g) || []).length < 3) { UI.shake(ta); return; }
        last = checkWriting(t, it.type, { need: it.need, inv: it.inv });
        const hl = $('.wr-hl', box); hl.classList.remove('hidden');
        hl.innerHTML = `<small>${last.a.cond ? `Detected: <b>${last.a.type != null ? esc(TYPE_LABEL[last.a.type]) : 'tense clash'}</b> · if-clause: ${esc(FORM_EN[last.a.ifForm] || last.a.ifForm)} · result: ${esc(FORM_EN[last.a.resForm] || last.a.resForm)}` : 'No conditional structure found yet.'}</small><div class="wr-sent">${last.html}</div>`;
        $('.checks', box).innerHTML = last.checks.map((c) => `<li class="${c.ok ? 'ok' : 'no'}">${c.ok ? '✅' : '⚠️'} ${esc(c.label)}${c.ok ? '' : `<small>${esc(c.tip)}</small>`}</li>`).join('');
        const good = last.passed === last.total;
        Sound.play(good ? 'good' : 'ok');
        const u = $('.use', box); u.classList.remove('hidden');
        u.textContent = good ? 'Lock it in ›' : `Lock it in anyway (${last.passed}/${last.total}) ›`;
      };
      const finish = (s, html) => {
        if (done) return; done = true;
        $$('button, textarea', box).forEach((b) => { b.disabled = true; });
        miniFinish(box, s, html, resolve);
      };
      $('.use', box).onclick = () => {
        const s = Math.round((last.passed / last.total) * (sawModel ? 0.5 : 1) * 100) / 100;
        if (last.passed === last.total && !sawModel) award('writer');
        if (last.passed < last.total) R.miss('Write Your Multiverse', ta.value.trim(), it.model, 'Belum lolos: ' + last.checks.filter((c) => !c.ok).map((c) => c.label).join('; '));
        finish(s, `${last.passed}/${last.total} checks passed${sawModel ? ' (model shown: −50%)' : ''}.<br><small>Model: ${esc(it.model)}</small>`);
      };
      $('.skip', box).onclick = () => { R.miss('Write Your Multiverse', it.p, it.model, 'Tugas menulis dilewati.'); finish(0, `Skipped. Model: <b>${esc(it.model)}</b>`); };
    });
  },
  /* 📚 vocabulary: pick the Indonesian meaning */
  word(box, it) {
    return new Promise((resolve) => {
      const list = it.opts.map((t) => ({ t, ok: t === it.v.id ? 1 : 0 }));
      box.innerHTML = miniHead('word', `What does “${it.key}” mean?`, 'Apa arti kata ini dalam bahasa Indonesia?')
        + `<div class="word-card"><b>${esc(it.key)}</b> ${UI.say(it.key)}<div class="word-ex">“${esc(it.v.ex)}” ${UI.say(it.v.ex)}</div></div>` + optsHTML(list);
      $$('.opt', box).forEach((b) => b.onclick = () => {
        if (box.dataset.done) return; box.dataset.done = 1;
        const o = list[+b.dataset.i];
        $$('.opt', box).forEach((x) => { x.disabled = true; if (list[+x.dataset.i].ok) x.classList.add('right'); });
        b.classList.add(o.ok ? 'right' : 'wrong');
        if (!Save.data.words[it.key]) { Save.data.words[it.key] = 1; Save.save(); if (Object.keys(Save.data.words).length >= 25) award('words'); }
        if (!o.ok) R.miss('Word Warp', it.key, it.v.id, it.v.d);
        miniFinish(box, o.ok ? 1 : 0, `<b>${esc(it.key)}</b> = ${esc(it.v.id)} — <i>${esc(it.v.d)}</i><br><small>📚 Added to your Word Bank.</small>`, resolve);
      });
    });
  },
};

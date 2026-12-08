'use strict';
/* ============================================================
   CORE: helpers, save data, procedural sound & music, voice,
         rich text (tappable words), the pixel swirl background
   ============================================================ */
const WORLDS = [];
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- save ---------- */
const SAVE_KEY = 'if-deck-v1';
const DEFAULT_SETTINGS = { sound: true, music: true, voice: true, tr: false, relaxed: false, readAloud: true };
function freshData(settings) {
  return {
    name: '', av: 0, xp: 0, stars: {}, best: {}, cleared: {}, words: {}, badges: {}, runs: 0,
    endless: { ante: 0, score: 0 }, bestHand: 0, totals: { logic: 0, mirror: 0, glitch: 0, hands: 0 },
    settings: Object.assign({}, DEFAULT_SETTINGS, settings || {}), unlockAll: false,
  };
}
const Save = {
  data: freshData(),
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (d) {
        const f = freshData();
        Object.assign(this.data, f, d);
        this.data.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
        this.data.totals = Object.assign({}, f.totals, d.totals || {});
        this.data.endless = Object.assign({}, f.endless, d.endless || {});
      }
    } catch (e) { /* ignore broken saves */ }
  },
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* storage full or blocked */ } },
};

/* ---------- sound (procedural, no files) ---------- */
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const Sound = {
  ctx: null, master: null, music: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(this.ctx.destination);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.13; this.music.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },
  get on() { return this.ctx && Save.data.settings.sound; },
  tone(f, dur, { type = 'sine', vol = 0.3, when = 0, slide = 0, out = null, attack = 0.005 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  hiss(dur, { vol = 0.2, when = 0, freq = 3000, q = 1, type = 'bandpass', out = null } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || this.master); s.start(t); s.stop(t + dur + 0.05);
  },
  /* rising "chip" blips while the score counts up */
  chip(i = 0) { if (this.on) this.tone(420 * Math.pow(1.06, Math.min(i, 30)), 0.06, { type: 'square', vol: 0.05 }); },
  play(name) {
    if (!this.on) return;
    const T = this.tone.bind(this), H = this.hiss.bind(this);
    switch (name) {
      case 'click': T(900, 0.04, { type: 'triangle', vol: 0.07 }); break;
      case 'card': T(1300, 0.035, { type: 'triangle', vol: 0.07 }); H(0.04, { vol: 0.08, freq: 5000, q: 2 }); break;
      case 'deal': H(0.07, { vol: 0.12, freq: 3500 + rand(1500), q: 1.2 }); break;
      case 'slam': T(95, 0.22, { vol: 0.5, slide: 0.5 }); H(0.12, { vol: 0.25, freq: 700, q: 0.7, type: 'lowpass' }); break;
      case 'mult': T(330, 0.16, { type: 'sawtooth', vol: 0.09, slide: 2.2 }); T(660, 0.12, { type: 'square', vol: 0.05, when: 0.05 }); break;
      case 'xmult': T(220, 0.3, { type: 'sawtooth', vol: 0.11, slide: 3 }); T(880, 0.25, { type: 'square', vol: 0.06, when: 0.1 }); H(0.3, { vol: 0.12, freq: 6000, type: 'highpass' }); break;
      case 'logic': [72, 76, 79, 84].forEach((m, i) => T(mtof(m), 0.22, { type: 'square', vol: 0.06, when: i * 0.06 })); T(mtof(96), 0.4, { type: 'triangle', vol: 0.08, when: 0.26 }); break;
      case 'glitch': for (let i = 0; i < 7; i++) T(80 + rand(1800), 0.05, { type: 'square', vol: 0.07, when: i * 0.045 }); H(0.45, { vol: 0.25, freq: 1200, q: 6 }); T(140, 0.5, { type: 'sawtooth', vol: 0.08, slide: 0.3, when: 0.1 }); break;
      case 'coin': T(1319, 0.06, { type: 'square', vol: 0.05 }); T(1760, 0.14, { type: 'square', vol: 0.05, when: 0.06 }); break;
      case 'buy': T(784, 0.08, { type: 'square', vol: 0.06 }); T(1047, 0.08, { type: 'square', vol: 0.06, when: 0.07 }); T(1568, 0.2, { type: 'square', vol: 0.05, when: 0.14 }); break;
      case 'good': T(660, 0.12, { type: 'triangle', vol: 0.2 }); T(990, 0.22, { type: 'triangle', vol: 0.18, when: 0.09 }); break;
      case 'ok': T(587, 0.14, { type: 'triangle', vol: 0.16 }); T(740, 0.18, { type: 'triangle', vol: 0.12, when: 0.08 }); break;
      case 'bad': T(240, 0.2, { type: 'sawtooth', vol: 0.08, slide: 0.7 }); T(170, 0.26, { type: 'square', vol: 0.05, when: 0.08 }); break;
      case 'tick': T(1800, 0.02, { type: 'square', vol: 0.035 }); break;
      case 'buzz': T(110, 0.35, { type: 'square', vol: 0.08 }); break;
      case 'pop': T(520, 0.08, { vol: 0.2, slide: 1.8 }); break;
      case 'flip': for (let i = 0; i < 6; i++) T(600 + i * 90, 0.04, { type: 'triangle', vol: 0.07, when: i * 0.05 }); break;
      case 'whoosh': H(0.45, { vol: 0.22, freq: 900, q: 0.7 }); T(300, 0.4, { vol: 0.05, slide: 3 }); break;
      case 'total': H(0.35, { vol: 0.15, freq: 2500, q: 0.6 }); [60, 64, 67, 72].forEach((m) => T(mtof(m + 12), 0.5, { type: 'triangle', vol: 0.09 })); break;
      case 'fire': H(0.8, { vol: 0.2, freq: 400, q: 0.4, type: 'lowpass' }); H(0.6, { vol: 0.08, freq: 3000, q: 0.5, when: 0.1 }); break;
      case 'boss': T(55, 1.6, { vol: 0.45 }); T(82, 1.3, { type: 'triangle', vol: 0.2 }); T(41, 1.8, { type: 'sawtooth', vol: 0.05 }); H(1.2, { vol: 0.1, freq: 300, type: 'lowpass' }); break;
      case 'level': [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, 0.3, { type: 'square', vol: 0.06, when: i * 0.07 })); break;
      case 'fanfare': [[60, 0], [64, 0.12], [67, 0.24], [72, 0.36], [67, 0.6], [72, 0.72], [76, 0.84]].forEach(([m, w]) => { T(mtof(m + 5), 0.45, { type: 'square', vol: 0.06, when: w }); T(mtof(m - 7), 0.5, { type: 'triangle', vol: 0.12, when: w }); }); break;
      case 'sad': [[64, 0], [62, 0.25], [57, 0.5], [52, 0.8]].forEach(([m, w]) => T(mtof(m), 0.5, { type: 'triangle', vol: 0.15, when: w })); break;
      default: break;
    }
  },
};

/* ---------- music: slow funky casino groove (menu / table / boss / shop) ---------- */
const Music = {
  timer: null, step: 0, next: 0, mood: 'menu',
  start(mood) {
    if (mood) this.mood = mood;
    if (!Sound.ctx || !Save.data.settings.music || !Save.data.settings.sound) return;
    if (this.timer) return;
    this.next = Sound.ctx.currentTime + 0.1; this.step = 0;
    this.timer = setInterval(() => this.tick(), 50);
  },
  stop() { clearInterval(this.timer); this.timer = null; },
  setMood(m) { this.mood = m; },
  tick() {
    const ctx = Sound.ctx; if (!ctx) return;
    const bpm = { menu: 84, table: 92, boss: 100, shop: 80 }[this.mood] || 88;
    const spb = 60 / bpm / 2;
    while (this.next < ctx.currentTime + 0.2) { this.note(this.step, this.next - ctx.currentTime); this.step++; this.next += spb; }
  },
  note(s, when) {
    const out = Sound.music, mood = this.mood;
    const prog = mood === 'boss'
      ? [[38, [62, 65, 69]], [36, [60, 63, 67]], [34, [58, 62, 65]], [33, [57, 61, 64]]]
      : [[45, [64, 67, 72, 76]], [41, [64, 69, 72, 77]], [43, [62, 67, 71, 74]], [40, [62, 64, 67, 71]]];
    const bar = Math.floor(s / 8) % prog.length, b = s % 8;
    const [root, ch] = prog[bar];
    // walking bass
    const bassPat = mood === 'boss' ? [0, 0, 12, 0, 0, 10, 0, 7] : [0, null, 7, null, 12, 10, 7, 5];
    const bp = bassPat[b];
    if (bp != null) Sound.tone(mtof(root + bp), 0.32, { type: 'triangle', vol: 0.5, when, out });
    if (b === 2 || b === 6) Sound.hiss(0.05, { vol: 0.06, freq: 9000, type: 'highpass', when, out });
    if (b === 4) Sound.hiss(0.12, { vol: 0.09, freq: 1700, q: 0.9, when, out });
    if (b === 0 || (mood === 'boss' && b === 3)) Sound.tone(62, 0.16, { vol: 0.4, slide: 0.5, when, out });
    if (b === 0) ch.forEach((n, i) => Sound.tone(mtof(n), 1.3, { type: 'sine', vol: 0.045, when: when + i * 0.02, out, attack: 0.08 }));
    if (mood !== 'boss' && (b === 3 || b === 7) && Math.random() < 0.5) Sound.tone(mtof(pick(ch) + 12), 0.28, { type: 'square', vol: 0.016, when, out });
    if (mood === 'shop' && b === 5) Sound.tone(mtof(ch[0] + 24), 0.2, { type: 'triangle', vol: 0.03, when, out });
  },
};

/* ---------- voice (text-to-speech) ---------- */
const Voice = {
  voices: [],
  load() { if ('speechSynthesis' in window) this.voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)); },
  find(gender) {
    if (!this.voices.length) this.load();
    const vs = this.voices;
    const fem = /female|libby|sonia|hazel|zira|aria|jenny|samantha|susan|natasha|google uk english female|google us english/i;
    const mal = /male|ryan|george|david|guy|mark|daniel|thomas|google uk english male/i;
    const want = gender === 'm' ? mal : fem;
    return vs.find((v) => want.test(v.name) && !(gender === 'm' ? /female/i.test(v.name) : false))
      || vs.find((v) => /en-GB/i.test(v.lang)) || vs[0] || null;
  },
  say(text, { rate = 0.95, gender = 'f', onend = null } = {}) {
    if (!this.ok) { if (onend) onend(); return false; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    // Pre-made Kokoro voice clips first; the browser voice only for lines without a clip.
    if (window.KVoice && KVoice.play(text, { gender, rate, onend })) return true;
    if (window.KVoice) KVoice.stop();
    if (!('speechSynthesis' in window)) { if (onend) onend(); return false; }
    const u = new SpeechSynthesisUtterance(Rich.plain(text).replace(/<[^>]+>/g, ''));
    const v = this.find(gender);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = rate; u.pitch = gender === 'm' ? 0.9 : 1.05;
    if (onend) { u.onend = onend; u.onerror = onend; }
    speechSynthesis.speak(u);
    return true;
  },
  stop() { if (window.KVoice) KVoice.stop(); if ('speechSynthesis' in window) speechSynthesis.cancel(); },
  get ok() { return ('speechSynthesis' in window || !!window.KVoice) && Save.data.settings.voice; },
};
if ('speechSynthesis' in window) { Voice.load(); speechSynthesis.onvoiceschanged = () => Voice.load(); }

/* ---------- rich text: [[word]] or [[shown|key]] vocab marks ---------- */
const Rich = {
  world: null,
  vocabFor(key) {
    key = String(key).toLowerCase();
    if (this.world && this.world.vocab && this.world.vocab[key]) return this.world.vocab[key];
    if (typeof GLOSSARY !== 'undefined' && GLOSSARY[key]) return GLOSSARY[key];
    for (const w of WORLDS) if (w.vocab && w.vocab[key]) return w.vocab[key];
    return null;
  },
  html(text) {
    return esc(text).replace(/\[\[([^\]]+)\]\]/g, (m, inner) => {
      const [shown, key0] = inner.includes('|') ? inner.split('|') : [inner, inner];
      const key = key0.trim().toLowerCase();
      const seen = Save.data.words[key] ? ' seen' : '';
      return `<span class="vw${seen}" data-vw="${esc(key)}">${shown}</span>`;
    }).replace(/\n/g, '<br>');
  },
  plain(text) { return String(text).replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1'); },
};

/* ---------- pixel swirl background (low-res canvas, Balatro-style) ---------- */
const Swirl = {
  cv: null, g: null, img: null, w: 112, h: 63, t: 0, raf: 0, last: 0, speed: 1,
  pal: [[34, 18, 60], [190, 40, 70], [20, 110, 160]], to: null,
  hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; },
  setPalette(hexes, speed = 1) { this.to = hexes.map((h) => this.hex(h)); this.speed = speed; if (reduceMotion()) { this.pal = this.to; this.draw(); } },
  init() {
    this.cv = document.getElementById('swirl'); if (!this.cv || !this.cv.getContext) return;
    this.cv.width = this.w; this.cv.height = this.h;
    this.g = this.cv.getContext('2d'); this.img = this.g.createImageData(this.w, this.h);
    this.draw();
    if (reduceMotion()) return;
    const loop = (ts) => {
      this.raf = requestAnimationFrame(loop);
      if (document.hidden || ts - this.last < 50) return;
      const dt = Math.min(0.1, (ts - this.last) / 1000); this.last = ts;
      this.t += dt * this.speed;
      if (this.to) { let done = true; this.pal = this.pal.map((c, i) => c.map((v, k) => { const d = this.to[i][k] - v; if (Math.abs(d) > 1) done = false; return v + d * 0.06; })); if (done) this.to = null; }
      this.draw();
    };
    this.raf = requestAnimationFrame(loop);
  },
  draw() {
    if (!this.g) return;
    const { w, h, t, pal } = this, d = this.img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x - w / 2) / h, dy = (y - h / 2) / h;
      const r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
      let v = Math.sin(a * 2 + r * 10 - t * 0.9 + Math.sin(r * 5 - t * 0.4) * 1.6) + 0.6 * Math.sin(r * 14 - t * 1.3 + a);
      v = (v + 1.6) / 3.2; v = Math.floor(clamp(v, 0, 0.999) * 6) / 5; // posterise into bands
      const c0 = v < 0.5 ? pal[0] : pal[1], c1 = v < 0.5 ? pal[1] : pal[2], f = v < 0.5 ? v * 2 : (v - 0.5) * 2;
      const dark = 1 - Math.min(0.55, r * 0.55);
      const i = (y * w + x) * 4;
      d[i] = (c0[0] + (c1[0] - c0[0]) * f) * dark; d[i + 1] = (c0[1] + (c1[1] - c0[1]) * f) * dark; d[i + 2] = (c0[2] + (c1[2] - c0[2]) * f) * dark; d[i + 3] = 255;
    }
    this.g.putImageData(this.img, 0, 0);
  },
};

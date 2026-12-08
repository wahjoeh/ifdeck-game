/* ============================================================
   KVoice · plays pre-generated Kokoro TTS clips.

   Each game ships audio/<voice>-<hash>.mp3 plus audio/index.js,
   which lists the clips (window.KVOICE_INDEX = { f: '…', m: '…' }).
   KVoice.play(text, { gender, rate, onend }) returns true when it
   can voice the text with clips (whole line, or line pieces that
   each have a clip). It returns false otherwise, and the game uses
   the browser voice as before.

   The same clean/key/hash code is used by the generator in Node,
   so a line always maps to the same file name.
   Master copy: Game Hub/tools/kokoro/kvoice.js (copied into every game).
   ============================================================ */
(function (root) {
  'use strict';
  const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"',
    ndash: '–', mdash: '—', hellip: '…', times: '×', middot: '·', rarr: '→', larr: '←' };

  // Text as it should be spoken: no markup, tags, entities or emoji.
  function clean(t) {
    return String(t == null ? '' : t)
      .replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e) => {
        if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1));
        const v = ENT[e.toLowerCase()];
        return v == null ? m : v;
      })
      .replace(/\*\*|%%|[{}]/g, '')
      .replace(/_{2,}/g, ' blank ')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  // Lookup key: lower case words and digits only.
  function key(t) {
    return clean(t).toLowerCase()
      .replace(/[’‘`´]/g, "'")
      .replace(/[^a-z0-9']+/g, ' ')
      .replace(/(^|\s)'+/g, '$1')
      .replace(/'+(?=\s|$)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function hash(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  // Pieces a line can be split into when it has no clip of its own: sentences, then clauses.
  function pieces(text) {
    const c = clean(text);
    const out = c.match(/[^.!?;:,]+[.!?;:,]*["'”’)]*\s*/g) || [];
    return out.map((s) => s.trim()).filter((s) => key(s));
  }

  const api = { clean, key, hash, pieces };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------------- browser player ---------------- */
  const KV = Object.assign(api, {
    base: root.KVOICE_BASE || 'audio/',
    sets: null,
    cur: null,
    token: 0,
    index() {
      if (this.sets) return this.sets;
      const idx = root.KVOICE_INDEX || {};
      this.sets = {};
      for (const v of Object.keys(idx)) this.sets[v] = new Set(String(idx[v]).split(' ').filter(Boolean));
      return this.sets;
    },
    // File names that voice the text, or null.
    plan(text, gender) {
      const set = this.index()[gender === 'm' ? 'm' : 'f'];
      if (!set || !set.size) return null;
      const whole = key(text);
      if (!whole) return null;
      const h = hash(whole);
      if (set.has(h)) return [h];
      // Greedy: longest run of pieces that has a clip, from left to right.
      const p = pieces(text);
      if (p.length < 2) return null;
      const out = [];
      for (let i = 0; i < p.length;) {
        let found = 0;
        for (let j = p.length; j > i; j--) {
          const hh = hash(key(p.slice(i, j).join(' ')));
          if (set.has(hh)) { out.push(hh); found = j; break; }
        }
        if (!found) return null;
        i = found;
      }
      return out;
    },
    has(text, gender) { return !!this.plan(text, gender); },
    play(text, opts) {
      const o = opts || {};
      const g = o.gender === 'm' ? 'm' : 'f';
      const list = this.plan(text, g);
      if (!list) return false;
      this.stop();
      const my = ++this.token;
      // Clips are made at a slightly slow pace; the games' usual rate (~0.95) plays them as they are.
      const rate = Math.max(0.7, Math.min(1.25, (o.rate || 0.95) / 0.95));
      const clips = list.map((h) => { const a = new Audio(this.base + g + '-' + h + '.mp3'); a.preload = 'auto'; return a; });
      let i = 0, done = false;
      const finish = () => { if (done) return; done = true; if (my === this.token) this.cur = null; if (o.onend) o.onend(); };
      const fail = () => {
        if (done || my !== this.token) return;
        this.cur = null;
        if (!this.browser(text, g, o.rate, finish)) finish();
      };
      const next = () => {
        if (my !== this.token) return;
        if (i >= clips.length) { finish(); return; }
        const a = clips[i++];
        this.cur = a;
        a.playbackRate = rate;
        a.onended = next;
        a.onerror = fail;
        const p = a.play();
        if (p && p.catch) p.catch(fail);
      };
      next();
      return true;
    },
    stop() {
      this.token++;
      if (this.cur) { try { this.cur.pause(); } catch (e) { /* ignore */ } this.cur = null; }
    },
    // Used only when a clip fails to load (e.g. offline).
    browser(text, g, rate, onend) {
      if (!('speechSynthesis' in root)) return false;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean(text));
        u.lang = 'en-US'; u.rate = rate || 0.95; u.pitch = g === 'm' ? 0.9 : 1.08;
        const v = speechSynthesis.getVoices().filter((x) => /^en[-_]/i.test(x.lang));
        if (v.length) u.voice = v[0];
        u.onend = onend; u.onerror = onend;
        speechSynthesis.speak(u);
        return true;
      } catch (e) { return false; }
    },
  });
  root.KVoice = KV;
})(typeof window !== 'undefined' ? window : globalThis);

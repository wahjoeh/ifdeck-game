'use strict';
/* ============================================================
   DATA: hand types, bosses, perks, lenses, ranks, badges,
         avatars, skills, glossary and the handbook
   ============================================================ */
const HANDS = {
  0: { name: 'ZERO TRUTH', label: 'Type 0', f: 'If + present, present', use: 'fakta umum / sains (selalu benar)', chips: 20, mult: 2, color: '#3ddc97', icon: '🧪', ex: 'If you heat ice, it melts.' },
  1: { name: 'FUTURE PLAN', label: 'Type 1', f: 'If + present, will + V1', use: 'kemungkinan nyata di masa depan', chips: 25, mult: 2, color: '#ffb347', icon: '🌆', ex: 'If it rains, we will stay home.' },
  2: { name: 'DAYDREAM', label: 'Type 2', f: 'If + past / were, would + V1', use: 'khayalan sekarang / tidak nyata', chips: 35, mult: 3, color: '#c77dff', icon: '☁️', ex: 'If I were rich, I would buy a car.' },
  3: { name: 'REGRET', label: 'Type 3', f: 'If + had + V3, would have + V3', use: 'masa lalu yang tidak terjadi (penyesalan)', chips: 45, mult: 3, color: '#4cc9f0', icon: '🏝️', ex: 'If I had studied, I would have passed.' },
  mix: { name: 'TIME SPLICE', label: 'Mixed', f: 'If + had + V3, would + V1 (now)  ·  If + past, would have + V3', use: 'campuran waktu: masa lalu → sekarang', chips: 60, mult: 4, color: '#ff5e78', icon: '🌀', ex: 'If I had eaten, I wouldn’t be hungry now.' },
};
const LEVEL_UP = { chips: 15, mult: 1 };
const handStats = (key, lv = 1) => ({ chips: HANDS[key].chips + (lv - 1) * LEVEL_UP.chips, mult: HANDS[key].mult + (lv - 1) * LEVEL_UP.mult });

const BOSSES = {
  blind: { icon: '🙈', name: 'The Blind Lab', rule: 'All cards are face down. Tap 🔊 on a card to hear it.', ruleId: 'Semua kartu tertutup. Ketuk 🔊 untuk mendengarkan isi kartu, lalu pilih pasangan yang tepat. (Jika suara mati, kartu terbuka saat diketuk.)' },
  rush: { icon: '⏱️', name: 'Rush Hour', rule: '25 seconds per hand and only 1 discard.', ruleId: '25 detik per giliran (timer mati di Relaxed mode) dan hanya 1 discard.' },
  mirror: { icon: '🪞', name: 'The Mirror', rule: 'The RESULT card must come first. The if-clause goes second.', ruleId: 'Kartu RESULT harus di depan, klausa if di belakang. Ingat aturan koma: if di belakang = tanpa koma!' },
  tide: { icon: '🌊', name: 'The Regret Tide', rule: 'Only Type 3 hands score.', ruleId: 'Hanya kalimat Type 3 (If + had + V3, would have + V3) yang mendapat skor.' },
  shuffler: { icon: '🌀', name: 'The Shuffler', rule: 'No discards. Your whole hand is reshuffled after every play.', ruleId: 'Tidak ada discard. Setelah setiap giliran, semua kartu di tanganmu dikocok dan diganti.' },
  formal: { icon: '🎩', name: 'The Formal Core', rule: 'Inverted sentences get ×2 Mult. Normal "if" sentences score half chips.', ruleId: 'Kalimat inversi (Had / Were / Should …) mendapat ×2 Mult. Kalimat "if" biasa hanya setengah chips.' },
  paradox: { icon: '♾️', name: 'The Paradox Engine', rule: 'Only LOGIC pairs (right grammar + right meaning) score.', ruleId: 'Hanya pasangan LOGIC (tata bahasa benar DAN maknanya nyambung) yang mendapat skor.' },
};

/* perks (joker-like modifiers). fx(c) returns {chips}|{mult}|{xmult} or false.
   c = { hand, type, inv, unless, logic, order, commaOk, words, streak } */
const PERKS = [
  { id: 'labcoat', icon: '🥼', name: 'Lab Coat', price: 4, rar: 'c', hand: 0, d: '+20 Chips on Type 0 hands.', dId: '+20 chips untuk kalimat Type 0.', fx: (c) => c.hand === 0 && { chips: 20 } },
  { id: 'weather', icon: '☂️', name: 'Weather App', price: 4, rar: 'c', hand: 1, d: '+3 Mult on Type 1 hands.', dId: '+3 mult untuk kalimat Type 1.', fx: (c) => c.hand === 1 && { mult: 3 } },
  { id: 'dreamer', icon: '👑', name: 'Daydreamer', price: 5, rar: 'c', hand: 2, d: '+4 Mult on Type 2 hands.', dId: '+4 mult untuk kalimat Type 2.', fx: (c) => c.hand === 2 && { mult: 4 } },
  { id: 'diary', icon: '📔', name: 'Regret Diary', price: 5, rar: 'c', hand: 3, d: '+4 Mult on Type 3 hands.', dId: '+4 mult untuk kalimat Type 3.', fx: (c) => c.hand === 3 && { mult: 4 } },
  { id: 'tape', icon: '📼', name: 'Mixed Tape', price: 5, rar: 'u', hand: 'mix', d: '+8 Mult on mixed conditionals.', dId: '+8 mult untuk mixed conditional.', fx: (c) => c.hand === 'mix' && { mult: 8 } },
  { id: 'comma', icon: '🚓', name: 'Comma Police', price: 4, rar: 'c', d: '+30 Chips when the if-clause comes second and there is NO comma.', dId: '+30 chips jika klausa if di belakang dan kamu TIDAK memakai koma.', fx: (c) => c.order === 'res-first' && c.commaOk && { chips: 30 } },
  { id: 'brain', icon: '🧠', name: 'Big Brain', price: 7, rar: 'r', d: 'LOGIC pairs give ×4 Mult instead of ×3.', dId: 'Pasangan LOGIC memberi ×4 mult (bukan ×3).', special: 'logic4' },
  { id: 'unless', icon: '⛔', name: 'Unless Badge', price: 4, rar: 'u', needs: 'unless', d: '+6 Mult if the sentence uses "unless".', dId: '+6 mult jika kalimat memakai "unless".', fx: (c) => c.unless && { mult: 6 } },
  { id: 'inverter', icon: '🔄', name: 'Inverter', price: 6, rar: 'u', needs: 'inv', d: '×1.5 Mult on inverted sentences (Had / Were / Should …).', dId: '×1.5 mult untuk kalimat inversi.', fx: (c) => c.inv && { xmult: 1.5 } },
  { id: 'long', icon: '📏', name: 'Long Sentence', price: 5, rar: 'c', d: '+2 Chips for every word in the sentence.', dId: '+2 chips untuk setiap kata dalam kalimat.', fx: (c) => ({ chips: 2 * c.words }) },
  { id: 'streak', icon: '🔥', name: 'Streak Engine', price: 6, rar: 'u', d: '+1 Mult for every glitch-free hand in a row (this timeline).', dId: '+1 mult untuk setiap giliran tanpa glitch berturut-turut.', fx: (c) => c.streak > 0 && { mult: c.streak } },
  { id: 'bulb', icon: '💡', name: 'Lightbulb', price: 5, rar: 'c', d: '+25 Chips on LOGIC pairs.', dId: '+25 chips untuk pasangan LOGIC.', fx: (c) => c.logic && { chips: 25 } },
  { id: 'shades', icon: '🕶️', name: 'Mirror Shades', price: 5, rar: 'u', d: '×1.5 Mult when the RESULT card comes first.', dId: '×1.5 mult jika kartu RESULT di depan.', fx: (c) => c.order === 'res-first' && { xmult: 1.5 } },
  { id: 'shield', icon: '🛡️', name: 'Glitch Shield', price: 5, rar: 'u', d: 'Your first glitch in each timeline does not cost a hand.', dId: 'Glitch pertama di setiap timeline tidak menghabiskan giliran.', special: 'shield' },
  { id: 'goggles', icon: '🥽', name: 'Tense Goggles', price: 3, rar: 'c', d: 'Shows the tense form on every card (a study aid).', dId: 'Menampilkan bentuk tense di setiap kartu (alat bantu belajar).', special: 'xray' },
  { id: 'hand', icon: '✋', name: 'Extra Hand', price: 6, rar: 'u', d: '+1 hand in every timeline.', dId: '+1 giliran di setiap timeline.', special: 'hand' },
  { id: 'pockets', icon: '👖', name: 'Big Pockets', price: 4, rar: 'c', d: '+2 discards in every timeline.', dId: '+2 discard di setiap timeline.', special: 'discard' },
  { id: 'magnet', icon: '🧲', name: 'Coin Magnet', price: 4, rar: 'c', d: '+2 coins after every cleared timeline.', dId: '+2 koin setiap timeline selesai.', special: 'magnet' },
];
const PERK_SLOTS = 5;
const RARITY = { c: { name: 'Common', color: '#2f9bff' }, u: { name: 'Uncommon', color: '#35c46a' }, r: { name: 'Rare', color: '#ff4d5e' } };

const RANKS = [
  [0, 'Glitch Rookie', '👾'], [150, 'Timeline Tourist', '🎫'], [400, 'Card Shark', '🦈'], [800, 'Paradox Apprentice', '🌀'],
  [1300, 'Multiverse Mechanic', '🔧'], [1900, 'Chrono Croupier', '🎰'], [2600, 'Reality Architect', '🏛️'], [3500, 'Omniverse Legend', '♾️'],
];
const BADGES = {
  first: { icon: '🃏', name: 'First Hand', d: 'Clear your first timeline.' },
  world: { icon: '🌍', name: 'World Walker', d: 'Clear a whole world (beat its boss).' },
  logic5: { icon: '🧠', name: 'Logic Lord', d: 'Play 5 LOGIC pairs in one run.' },
  clean: { icon: '✨', name: 'Clean Timeline', d: 'Clear a world without a single glitch.' },
  mirror: { icon: '🪞', name: 'Comma Cop', d: 'Play 15 hands with the if-clause second and no comma (total).' },
  big: { icon: '💥', name: 'Big Hand', d: 'Score 1,000+ points with one hand.' },
  writer: { icon: '✍️', name: 'Multiverse Author', d: 'Write a sentence that passes every check.' },
  ears: { icon: '🎧', name: 'Echo Ears', d: 'Get 3 Echo challenges right in one run.' },
  rich: { icon: '💰', name: 'High Roller', d: 'Hold 20 coins at once.' },
  perks: { icon: '🎴', name: 'Collector', d: 'Own 4 perks at the same time.' },
  three: { icon: '⭐', name: 'Triple Star', d: 'Get 3 stars in 3 worlds.' },
  ante5: { icon: '♾️', name: 'Ante Up', d: 'Reach Ante 5 in Endless Ante.' },
  omni: { icon: '👑', name: 'Omniverse Champion', d: 'Clear the Omniverse.' },
  words: { icon: '📚', name: 'Word Collector', d: 'Collect 25 words in your Word Bank.' },
};
const AVATARS = [
  { e: '🃏', c: '#e63946' }, { e: '🦊', c: '#f4a261' }, { e: '🐱', c: '#9b5de5' }, { e: '🤖', c: '#00bbf9' },
  { e: '👽', c: '#00c9a7' }, { e: '🐸', c: '#57cc99' }, { e: '🦄', c: '#f15bb5' }, { e: '🧙', c: '#e9c46a' },
];
const SKILLS = {
  grammar: { icon: '🔧', name: 'Grammar', id: 'Pola tense & bentuk kata kerja' },
  reading: { icon: '🔍', name: 'Meaning', id: 'Memahami makna (apa yang sebenarnya terjadi)' },
  listening: { icon: '🎧', name: 'Listening', id: 'Mendengarkan kalimat' },
  writing: { icon: '✍️', name: 'Writing', id: 'Menulis kalimat sendiri' },
  vocab: { icon: '📚', name: 'Vocabulary', id: 'Kosakata' },
};
const MINIS = {
  fix: { icon: '🛠️', name: 'Fix the Glitch', skill: 'grammar', d: 'Tap the wrong verb, then repair it.' },
  verb: { icon: '⌨️', name: 'Type the Verb', skill: 'grammar', d: 'Type the right form of the verb in brackets.' },
  reality: { icon: '🔍', name: 'Reality Check', skill: 'reading', d: 'What is really true?' },
  echo: { icon: '🎧', name: 'Echo', skill: 'listening', d: 'Listen, then answer.' },
  write: { icon: '✍️', name: 'Write Your Multiverse', skill: 'writing', d: 'Type your own conditional.' },
  word: { icon: '📚', name: 'Word Warp', skill: 'vocab', d: 'What does the word mean?' },
};
const TIERS = {
  1: { name: 'Tier I · Real Worlds', sub: 'Type 0 & Type 1 — facts and real possibilities', lock: '' },
  2: { name: 'Tier II · Unreal Worlds', sub: 'Type 2 & Type 3 — dreams and regrets', lock: 'Clear any Tier I world to unlock' },
  3: { name: 'Tier III · Deep Multiverse', sub: 'Mixed conditionals, unless & inversion', lock: 'Clear any Tier II world to unlock' },
  4: { name: 'Final · The Omniverse', sub: 'Every timeline at once', lock: 'Clear any Tier III world to unlock' },
};
/* timeline targets: base × tier scale */
const TARGETS = { small: 250, big: 420, boss: 600 };
const TIER_SCALE = { 1: 1, 2: 1.7, 3: 2.3, 4: 2.8 };

const GLOSSARY = {
  'conditional': { d: 'A sentence with a condition (if…) and a result.', id: 'kalimat pengandaian / bersyarat', ex: 'If it rains, we will stay home.' },
  'clause': { d: 'A group of words with a subject and a verb.', id: 'klausa (anak kalimat / induk kalimat)', ex: '“If it rains” is a clause.' },
  'condition': { d: 'Something that must happen first.', id: 'syarat', ex: 'The condition is “if you study”.' },
  'result': { d: 'What happens because of the condition.', id: 'hasil / akibat', ex: 'The result is “you will pass”.' },
  'unless': { d: 'If … not; except if.', id: 'kecuali jika / jika tidak', ex: 'Unless you hurry, you will miss the bus.' },
  'inversion': { d: 'Changing the normal word order, e.g. “Had I known” instead of “If I had known”.', id: 'inversi (pembalikan susunan kata)', ex: 'Had I known, I would have come.' },
  'hypothetical': { d: 'Imagined, not real.', id: 'hipotetis / khayalan', ex: 'A hypothetical situation: If I were a bird…' },
  'regret': { d: 'A feeling of being sorry about something you did or did not do.', id: 'penyesalan', ex: 'I regret not studying for the test.' },
  'past participle': { d: 'The third form of a verb (V3), e.g. gone, eaten, studied.', id: 'bentuk ketiga kata kerja (V3)', ex: 'go – went – gone' },
  'base form': { d: 'The simple form of a verb (V1), e.g. go, eat, study.', id: 'bentuk dasar kata kerja (V1)', ex: 'will go, would eat' },
};

/* ---------- handbook (Bahasa Indonesia) ---------- */
const HB_TYPE = (k, extra) => {
  const H = HANDS[k];
  return `<div class="hb-formula" style="--hc:${H.color}"><b>${H.label} · ${H.name}</b><code>${esc(H.f)}</code><span>Dipakai untuk: ${H.use}</span></div>${extra}`;
};
const HANDBOOK = [
  {
    id: 'intro', icon: '🧭', title: 'Apa itu Conditional?', html: `
    <p><b>Conditional sentence</b> (kalimat pengandaian/bersyarat) terdiri dari dua klausa:</p>
    <div class="hb-struct"><span class="lbl l-if">IF-CLAUSE · syarat (condition)</span><span class="lbl l-res">MAIN CLAUSE · hasil (result)</span></div>
    <p class="ex"><span class="h-kw">If</span> you <span class="h-if">heat</span> ice, it <span class="h-res">melts</span>.</p>
    <p><b>Fungsi sosial:</b> menyatakan fakta umum, membuat rencana dan peringatan, memberi saran, berandai-andai, dan menyatakan penyesalan.</p>
    <table class="hb-table"><tr><th>Tipe</th><th>Rumus</th><th>Makna</th></tr>
    ${[0, 1, 2, 3].map((k) => `<tr><td><b style="color:${HANDS[k].color}">${HANDS[k].label}</b></td><td><code>${esc(HANDS[k].f)}</code></td><td>${HANDS[k].use}</td></tr>`).join('')}</table>
    <p>💡 Kuncinya: <b>tense klausa if menentukan pasangan klausa hasil.</b> Present → present/will · Past → would · Had + V3 → would have + V3.</p>` },
  {
    id: 't0', icon: '🧪', title: 'Type 0', html: HB_TYPE(0, `
    <p>Untuk <b>fakta umum, hukum alam, kebiasaan</b> — hal yang <u>selalu</u> terjadi jika syaratnya terpenuhi. <i>If</i> di sini artinya hampir sama dengan <i>when</i> (setiap kali).</p>
    <p class="ex">If you <span class="h-if">mix</span> red and blue, you <span class="h-res">get</span> purple.</p>
    <p class="ex">If plants <span class="h-if">don't get</span> sunlight, they <span class="h-res">die</span>.</p>
    <p>⚠️ Ingat <b>V-s/es</b> untuk he/she/it: If water <b>reaches</b> 100°C, it <b>boils</b>.</p>`),
  },
  {
    id: 't1', icon: '🌆', title: 'Type 1 & unless', html: HB_TYPE(1, `
    <p>Untuk <b>kemungkinan nyata</b> di masa depan: rencana, janji, peringatan, ancaman.</p>
    <p class="ex">If it <span class="h-if">rains</span> this afternoon, we <span class="h-res">will cancel</span> the futsal match.</p>
    <p>Klausa hasil juga boleh memakai <b>can / may / must</b> atau <b>kalimat perintah</b>: <i>If you need help, <b>call</b> me.</i></p>
    <p>❌ <s>If it will rain…</s> → ✅ If it <b>rains</b>… — <b>jangan pakai will di klausa if!</b></p>
    <h4>Unless = if … not</h4>
    <p class="ex"><span class="h-kw">Unless</span> you <span class="h-if">hurry</span>, you<span class="h-res">'ll miss</span> the train. <small>(= If you don't hurry, …)</small></p>
    <p>❌ <s>Unless you don't hurry</s> — unless sudah bermakna negatif.</p>`),
  },
  {
    id: 't2', icon: '☁️', title: 'Type 2', html: HB_TYPE(2, `
    <p>Untuk <b>khayalan / situasi tidak nyata sekarang</b> atau yang hampir tidak mungkin terjadi.</p>
    <p class="ex">If I <span class="h-if">were</span> a K-pop idol, I <span class="h-res">would perform</span> in Jakarta every year.</p>
    <p><b>Makna (Reality check):</b> kenyataannya kebalikannya → <i>Saya BUKAN idol K-pop.</i></p>
    <p class="ex">If I <span class="h-if">had</span> a million rupiah, I <span class="h-res">would buy</span> martabak for the whole class.<br><small>→ Kenyataannya: saya tidak punya sejuta rupiah sekarang.</small></p>
    <p>⭐ <b>WERE untuk semua subjek</b> (I, he, she, it): If I <b>were</b> you… · If she <b>were</b> here… (bentuk "was" dianggap tidak formal).</p>
    <p>Ingat: <i>past</i> di sini bukan waktu lampau — past dipakai untuk menunjukkan "tidak nyata".</p>`),
  },
  {
    id: 't3', icon: '🏝️', title: 'Type 3', html: HB_TYPE(3, `
    <p>Untuk <b>masa lalu yang tidak terjadi</b> — penyesalan, kritik, atau "andai dulu…".</p>
    <p class="ex">If I <span class="h-if">had studied</span>, I <span class="h-res">would have passed</span>.</p>
    <p><b>Makna (Reality check):</b> kenyataannya → <i>Saya tidak belajar, dan saya tidak lulus.</i></p>
    <p class="ex">If Dimas <span class="h-if">had set</span> an alarm, he <span class="h-res">wouldn't have missed</span> the bus.<br><small>→ Dimas tidak memasang alarm dan ketinggalan bus.</small></p>
    <p>Bentuk singkat: <b>I'd</b> = I had (di klausa if) / I would (di klausa hasil) · <b>would've</b> = would have.</p>
    <table class="hb-table"><tr><th>V1</th><th>V2</th><th>V3</th></tr>${['go went gone', 'eat ate eaten', 'see saw seen', 'know knew known', 'take took taken', 'forget forgot forgotten', 'bring brought brought', 'leave left left', 'set set set', 'catch caught caught'].map((r) => `<tr>${r.split(' ').map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`),
  },
  {
    id: 'comma', icon: '✏️', title: 'Koma & urutan', html: `
    <p>Klausa if boleh di <b>depan</b> atau di <b>belakang</b>. Maknanya sama, tetapi aturan komanya berbeda:</p>
    <p class="ex">If you heat ice<span class="h-comma ok">,</span> it melts. <small>← if di depan: <b>pakai koma</b></small></p>
    <p class="ex">It melts if you heat ice. <small>← if di belakang: <b>tanpa koma</b></small></p>
    <p>Di game ini, tombol <b>⇄</b> menukar urutan kartu dan tombol <b>,</b> menyalakan/mematikan koma. Koma yang benar = <b>+10 chips</b>; koma salah = <b>chips dipotong setengah</b>.</p>
    <p>Saat klausa if pindah ke belakang, huruf kapital juga pindah: <i>It melts if you heat ice.</i></p>` },
  {
    id: 'mix', icon: '🌀', title: 'Mixed & Inversion', html: `
    <h4>Mixed conditional (campuran waktu)</h4>
    <p class="ex">If I <span class="h-if">had eaten</span> breakfast, I <span class="h-res">wouldn't be</span> hungry now. <small>(masa lalu → akibat sekarang)</small></p>
    <p class="ex">If I <span class="h-if">were</span> braver, I <span class="h-res">would have joined</span> the contest last week. <small>(sifat sekarang → akibat di masa lalu)</small></p>
    <h4>Inversion (formal, tanpa "if")</h4>
    <table class="hb-table"><tr><th>Biasa</th><th>Inversi</th></tr>
    <tr><td>If I had known…</td><td><b>Had I known</b>, I would have come.</td></tr>
    <tr><td>If I were you…</td><td><b>Were I you</b>, I would apologise.</td></tr>
    <tr><td>If you need help…</td><td><b>Should you need</b> help, please contact us.</td></tr></table>
    <p>⚠️ Setelah <b>Should</b> pakai V1 (<s>Should you needs</s>). Setelah <b>Had</b> pakai V3 (<s>Had I know</s>). Inversi hanya dengan <b>Were</b>, bukan <s>Was</s>.</p>` },
  {
    id: 'text', icon: '📜', title: 'Contoh teks', html: `
    <p>Conditional sering muncul dalam teks sehari-hari. Perhatikan label tipenya:</p>
    <div class="hb-text"><h4>🎤 OSIS Campaign Speech</h4>
    <p>Good morning, friends! My name is Nadia, candidate number 2. <span class="lbl l1">Type 1</span> <b>If you vote for me, I will open the library until five o'clock.</b>
    <span class="lbl l1">Type 1</span> <b>If our canteen gets cleaner, more students will eat there.</b>
    <span class="lbl l0">Type 0</span> <b>If students feel heard, they work harder.</b>
    <span class="lbl l2">Type 2</span> <b>If I were the principal, I would give every class a plant.</b> I am not the principal, but I can start small.
    <span class="lbl lu">Unless</span> <b>Unless we work together, nothing will change.</b> Thank you!</p></div>
    <div class="hb-text"><h4>📔 My diary, Sunday</h4>
    <p>What a day! <span class="lbl l3">Type 3</span> <b>If I had checked the weather forecast, I would have brought my umbrella.</b>
    <span class="lbl l3">Type 3</span> <b>If the ojek had come earlier, I wouldn't have missed the ceremony.</b>
    <span class="lbl lm">Mixed</span> <b>If I hadn't stayed up so late, I wouldn't be so tired now.</b> Tomorrow I will try again!</p></div>` },
  {
    id: 'play', icon: '🃏', title: 'Cara main', html: `
    <p><b>Tujuan:</b> capai <b>target skor</b> di setiap <i>Timeline</i> dengan jumlah giliran (hands) terbatas.</p>
    <ol><li>Pilih <b>1 kartu IF</b> (ungu) dan <b>1 kartu RESULT</b> (oranye).</li>
    <li>Atur urutan (⇄) dan koma (,), lalu tekan <b>Play</b>.</li>
    <li>Pasangan dengan <b>tense yang cocok</b> = skor <b>Chips × Mult</b> sesuai tipe.</li>
    <li>Jika <b>maknanya juga nyambung</b> (pasangan asli), kamu dapat <b>LOGIC ×3 Mult</b>!</li>
    <li>Tense tidak cocok = <b>GLITCH</b>: giliran hangus + penjelasan.</li></ol>
    <p><b>Discard</b>: buang 1–3 kartu untuk mengambil kartu baru.</p>
    <p>Di antara timeline ada <b>Coin Rift</b> (tantangan mini → koin) dan <b>Shop</b> (beli <b>Perk</b> dan <b>Lens</b> untuk menaikkan level tipe kalimat). Setiap world diakhiri <b>Boss Timeline</b> dengan aturan khusus.</p>
    <table class="hb-table"><tr><th>Tipe</th><th>Chips</th><th>Mult</th></tr>${Object.keys(HANDS).map((k) => `<tr><td>${HANDS[k].icon} ${HANDS[k].name} (${HANDS[k].label})</td><td>${HANDS[k].chips}</td><td>${HANDS[k].mult}</td></tr>`).join('')}</table>` },
];

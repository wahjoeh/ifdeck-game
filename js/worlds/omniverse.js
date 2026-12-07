'use strict';
/* FINAL · The Omniverse — every world's cards in one deck */
WORLDS.push({
  id: 'omni', tier: 4, icon: '♾️', name: 'The Omniverse', sub: 'Final · every timeline at once', color: '#9bf6ff',
  palette: ['#050014', '#3a0ca3', '#4cc9f0'], echoTypes: [0, 1, 2, 3, 'mix'], boss: 'paradox', rift: [], pool: 'all',
  intro: 'All six worlds collapse into one deck. Facts, plans, dreams, regrets, mixed timelines and formal inversions — only a true Multiverse Master can keep reality in one piece.',
  introId: 'Keenam world runtuh menjadi satu dek. Hanya Multiverse Master sejati yang bisa menjaga realitas tetap utuh!',
  learn: {
    f: 'present → present / will · past → would · had + V3 → would have + V3', id: 'Final: semua tipe bercampur. Lihat tense klausa if dulu, lalu cari pasangan hasil yang cocok DAN maknanya nyambung.',
    ex: [['If you heat ice, it melts.', 'Type 0'], ['If I were you, I would apologise.', 'Type 2'], ['Had I known, I would have come.', 'Type 3 (inversi)']],
  },
  pairs: [],
  fix: [
    { s: 'If I would have more time, I would learn Japanese.', wrong: 'would have', fix: 'had', opts: ['had', 'have', 'will have'], t: 2, why: 'Jangan pakai would di klausa if. Type 2: If I had more time, I would…' },
    { s: 'If she calls me, I would answer immediately.', wrong: 'would answer', fix: 'will answer', opts: ['will answer', 'answered', 'would have answered'], t: 1, why: 'If + present (calls) → will + V1 (Type 1).' },
    { s: 'Unless you don’t bring your ID card, you can’t take the exam.', wrong: 'don’t bring', fix: 'bring', opts: ['bring', 'brought', 'will bring'], t: 1, why: 'Unless = if … not. Hapus "don’t".' },
  ],
  verb: [
    { s: 'If you {mix} red and white, you {get} pink.', ans: [['mix'], ['get']], t: 0, why: 'Fakta umum → Type 0.' },
    { s: 'If I {have} wings, I {fly} to Raja Ampat.', ans: [['had'], ['would fly']], t: 2, why: 'Khayalan → If + past, would + V1.' },
    { s: 'Had we {know} about the jam, we {take} the train.', ans: [['known'], ['would have taken']], t: 3, why: 'Inversi Type 3: Had + S + V3 → would have + V3.' },
  ],
  reality: [
    { s: 'If I had joined the debate club, I would be more confident now.', q: 'What is true now?', a: 'The speaker didn’t join the club and isn’t very confident now.', no: [['The speaker joined the debate club.', 'had joined → kenyataannya TIDAK bergabung.'], ['The speaker is very confident now.', 'Kebalikannya.'], ['The speaker will join tomorrow.', 'Bukan makna kalimat ini.']], why: 'Mixed: masa lalu → sekarang.' },
    { s: 'Should the lights go out, stay calm and follow the teacher.', q: 'What is this sentence?', a: 'A formal instruction for a possible situation.', no: [['A regret about a blackout.', 'Should + V1 = Type 1, bukan penyesalan.'], ['A dream about the dark.', 'Bukan khayalan Type 2.'], ['A science fact about electricity.', 'Ini instruksi, bukan fakta sains.']], why: 'Should + S + V1 + perintah → instruksi formal (Type 1).' },
    { s: 'If I were you, I wouldn’t post that photo.', q: 'What is the speaker doing?', a: 'Giving advice.', no: [['Describing their own photo.', 'Kalimat ini memberi saran kepada orang lain.'], ['Talking about a past mistake.', 'Tidak ada past perfect di sini.'], ['Making a promise.', 'Janji biasanya memakai Type 1 (will).']], why: '"If I were you, I would/wouldn’t…" adalah pola klasik untuk memberi saran.' },
  ],
  echo: [
    { s: 'If you don’t charge your phone, it dies.', ask: 'type', type: 0 },
    { s: 'Were I the coach, I would change the team.', ask: 'type', type: 2 },
    { s: 'If I had saved more money, I would have a new laptop now.', ask: 'type', type: 'mix' },
  ],
  write: [
    { p: 'The final test! Write a real plan for after you graduate from SMA (Type 1).', pId: 'Tulis rencana nyata setelah lulus SMA (Type 1).', type: 1, need: ['graduate', 'graduation', 'university', 'college', 'work', 'job', 'study'], starters: ['If I graduate', 'If I get into university,', 'I will'], model: 'If I get into university, I will study computer science.' },
    { p: 'Imagine a different you. Write a Type 2 sentence about a superpower you don’t have.', pId: 'Bayangkan dirimu yang berbeda. Tulis kalimat Type 2 tentang kekuatan super.', type: 2, need: ['could', 'were', 'had', 'power', 'fly', 'invisible'], starters: ['If I could', 'If I were', 'I would'], model: 'If I could teleport, I would never be late for school.' },
    { p: 'Write a mixed conditional about your life: a past choice and how it affects you now.', pId: 'Tulis mixed conditional: pilihan di masa lalu dan akibatnya sekarang.', type: 'mixed', need: [], starters: ['If I had', 'If I hadn’t', 'I would', 'now'], model: 'If I hadn’t joined the scouts, I wouldn’t know how to build a tent now.' },
  ],
  vocab: {
    'confident': { d: 'sure about yourself and your abilities', id: 'percaya diri', ex: 'She felt confident before the speech.' },
    'graduate': { d: 'to finish your studies at a school or university', id: 'lulus', ex: 'I will graduate next year.' },
    'teleport': { d: 'to move instantly from one place to another (in science fiction)', id: 'berteleportasi', ex: 'If I could teleport, I would visit Papua today.' },
    'blackout': { d: 'a time when the electricity stops working', id: 'mati listrik', ex: 'There was a blackout during the exam.' },
    'advice': { d: 'an opinion about what someone should do', id: 'nasihat, saran', ex: 'My teacher gave me good advice.' },
    'reality': { d: 'the way things actually are', id: 'kenyataan', ex: 'In reality, I am not a K-pop idol.' },
    'timeline': { d: 'a series of events in time order', id: 'garis waktu', ex: 'In another timeline, I won the lottery.' },
    'multiverse': { d: 'the idea that there are many universes', id: 'multisemesta', ex: 'In the multiverse, there are many versions of you.' },
  },
});

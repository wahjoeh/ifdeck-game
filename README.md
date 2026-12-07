# If Deck · Conditional Sentences (SMA English Edition)

Game kartu *roguelike deckbuilder* bergaya Balatro untuk materi **Conditional Sentences** (Bahasa Inggris SMA):
**Type 0, Type 1, Type 2, Type 3, unless, mixed conditionals, dan inversi (Had I… / Were I… / Should you…)**.
Siswa terlempar ke multiverse yang sedang *glitch*. Di tangan ada kartu **IF** (klausa syarat) dan kartu **RESULT**
(klausa hasil). Siswa memainkan satu pasangan kartu: jika pola tense-nya benar, kalimat mendapat **chips**;
jika pasangannya juga **masuk akal** (pasangan LOGIC), mult dikali ×3. Pasangan yang salah membuat timeline
*glitch*, giliran hilang, dan muncul penjelasan berbahasa Indonesia tentang kesalahannya.

HTML, CSS, dan JavaScript murni. Tidak perlu build atau library.

## Menjalankan

Klik dua kali **`Mainkan.bat`**. Server menyala dan browser terbuka di **http://localhost:8805**.

Atau lewat terminal, dari folder ini:

```powershell
python -m http.server 8805 --bind 127.0.0.1
```

Untuk deploy, unggah seluruh folder ke Vercel / Netlify / GitHub Pages.

## Alur satu run (1 world)

| Tahap | Materi | Skill | Di dalam game |
|---|---|---|---|
| 🃏 **Small Timeline** | Pola tense tiap tipe conditional, aturan koma | Grammar, Meaning | Memilih 2 kartu (IF + RESULT), mengatur urutan (**⇄ Swap**) dan koma (**, Comma**), lalu **Play**. Skor = **chips × mult** dengan hitungan naik dan efek suara. Tipe kalimat menentukan "hand" (*Zero Truth, Future Plan, Daydream, Regret, Time Splice*). Pola salah = **glitch** + alasan dalam Bahasa Indonesia. Giliran dan *discard* terbatas; capai target skor untuk menang. |
| 💠 **Coin Rift A** | Bentuk kata kerja, makna kalimat, kosakata | Grammar, Meaning, Vocabulary | 4 tantangan singkat untuk mencari koin: 🛠️ **Fix the Glitch** (ketuk kata kerja yang salah lalu perbaiki), ⌨️ **Type the Verb** (ketik bentuk kata kerja yang benar, kontraksi seperti *wouldn't* diterima), 🔍 **Reality Check** (apa yang *sebenarnya* terjadi? mis. *If I had studied…* → aku tidak belajar), 📚 **Word Warp** (arti kata). |
| 🛒 **Shop** | — | Strategi | Membeli **Perk** (18 jenis, mis. *Comma Police*, *Big Brain*, *Inverter*, *Glitch Shield*) dan **Lens** untuk menaikkan level satu tipe conditional (+chips, +mult). Bisa *reroll* dan menjual perk. |
| 🃏 **Big Timeline** | Sama, target lebih tinggi | Grammar, Meaning | Target skor naik. Perk mulai berpengaruh. |
| 💠 **Coin Rift B** | Mendengarkan & menulis | Listening, Writing | 🎧 **Echo** (dengarkan kalimat lewat suara, lalu jawab; bisa diperlambat), satu tantangan tata bahasa, 🔍 Reality Check, lalu ✍️ **Write Your Multiverse**: siswa **menulis kalimat conditional sendiri** yang diperiksa otomatis. |
| 👾 **Boss Timeline** | Aturan khusus per world | Semua | Boss mengubah aturan: 🙈 kartu tertutup (harus didengarkan), ⏱️ 25 detik per giliran, 🪞 kartu RESULT wajib di depan (tanpa koma!), 🌊 hanya Type 3 yang berskor, 🌀 tangan dikocok ulang tiap giliran, 🎩 kalimat inversi ×2, ♾️ hanya pasangan LOGIC yang berskor. |
| 📊 **Report** | Rekap | — | Bintang (1–3), XP, lencana, nilai per skill, statistik (pasangan LOGIC, glitch, hand terbaik), dan **daftar kesalahan beserta penjelasan** dalam Bahasa Indonesia. |

Sekali per run, siswa boleh **Rewind** (mengulang timeline yang gagal).

### Pemeriksa tulisan (Write Your Multiverse)

Huruf kapital & tanda titik · memakai *if / unless* atau inversi sesuai tugas · pola tense yang diminta
(mis. Type 2 = *past + would + V1*) · *were* untuk semua subjek di Type 2 · tidak ada *will/would* di klausa if ·
V3 setelah *had* dan *would have* · **aturan koma** (if di depan → pakai koma; if di belakang → tanpa koma).
Sorotan warna menunjukkan klausa if, klausa hasil, kata kerja, dan bagian yang salah.

## World

| Tier | World | Materi | Boss |
|---|---|---|---|
| I · Real Worlds | 🧪 **Science Lab** | Type 0: fakta umum & sains | 🙈 The Blind Lab |
| I · Real Worlds | 🌆 **Tomorrow City** | Type 1: kemungkinan nyata, *unless* | ⏱️ Rush Hour |
| II · Unreal Worlds | ☁️ **Dream World** | Type 2: khayalan sekarang, *were* untuk semua subjek | 🪞 The Mirror |
| II · Unreal Worlds | 🏝️ **Regret Island** | Type 3: masa lalu yang tidak terjadi | 🌊 The Regret Tide |
| III · Deep Multiverse | 🌀 **Mixed Multiverse** | Semua tipe, *unless*, mixed conditionals | 🌀 The Shuffler |
| III · Deep Multiverse | ⚙️ **Inversion Core** | *Had I…, Were I…, Should you…* | 🎩 The Formal Core |
| Final | ♾️ **The Omniverse** | Semua materi sekaligus | ♾️ The Paradox Engine |

Setiap world berisi 20 pasangan kartu dan bank soal mini-game sendiri. Tier berikutnya terbuka setelah
menyelesaikan satu world di tier sebelumnya. Guru bisa mencentang **Teacher mode: unlock all** di peta multiverse.

**Endless Ante** (mode arcade): timeline tanpa akhir dengan target yang terus naik, boss tiap 3 ante,
Coin Rift dan Shop di antaranya. Skor dan ante tertinggi disimpan.

> Semua tokoh, sekolah, dan cerita di dalam game ini **fiktif**, dibuat untuk latihan.

## Fitur lain

Profil pemain dengan avatar · 8 peringkat & XP · 14 lencana · bintang per world ·
**Relaxed mode** (tanpa timer) di Settings · kata bergaris yang bisa diketuk (definisi + arti Indonesia + contoh + audio)
dan **Word Bank** · **Handbook** berbahasa Indonesia (pengertian, Type 0–3, *unless*, aturan koma, mixed & inversi,
contoh teks berlabel, cara main) · terjemahan Indonesia (tombol **ID**) · suara pembaca (TTS) ·
*Tense Goggles* sebagai alat bantu belajar · latar *pixel swirl* dan efek CRT · musik & efek suara prosedural ·
pintasan keyboard (**Enter** play, **D** discard, **S** swap, **C** comma) · progres tersimpan di `localStorage`.

## Menambah world

Salin `js/worlds/lab.js`, ubah isinya, tambahkan `<script>` di `index.html`, lalu jalankan validator.
Validator memakai mesin tata bahasa yang sama dengan game untuk memeriksa setiap pasangan kartu
(tipe, bentuk tense, koma) dan semua soal mini-game:

```powershell
node tools/check-worlds.js
```

Tambahkan `-v` untuk melihat catatan. Setelah mengubah file JS/CSS, naikkan angka `?v=` di `index.html`.

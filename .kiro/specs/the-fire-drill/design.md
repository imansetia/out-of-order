# Design — The Fire Drill

## Prinsip
1. Mesin deterministik memegang kebenaran: graf dependensi, snapshot, timer, skor, log.
2. AI hanya memilih dan menjelaskan: memilih inject terizinkan, menulis debrief dari log.
3. Adil dan bisa diperiksa: setiap kejutan punya pemicu tercatat.
4. Turun dengan anggun: tanpa AI, drill terskrip tetap selesai.
5. Satu layar, tanpa akun, sesi ±10 menit.

## Arsitektur
Satu file HTML mandiri bila memungkinkan (tanpa build step, mudah di-host untuk demo).
Bagian logis di dalamnya:

- **Scenario data** — layanan, graf dependensi, snapshot, pustaka inject, celah tertanam.
  Semua data tiruan berlabel skenario. Skenario demo adalah jalur yang dijamin jalan.
- **Engine (deterministik)** — state permainan, aksi restore, validasi dependensi,
  timer simulasi, perhitungan skor, verdict, log kejadian (append-only, bertimestamp).
- **Inject director** — memilih inject berikutnya dari pustaka berdasarkan state/riwayat.
  Dua implementasi: AI (memilih + alasan singkat) dan terskrip (fallback).
  Keluaran AI divalidasi skema; tidak valid → fallback. Inject berikutnya disiapkan
  di latar agar latensi tidak menghentikan permainan.
- **Debrief** — dari log kejadian: AI menulis narasi yang mengutip keputusan;
  fallback templat menyusun poin yang sama dari log. Checklist celah diekspor markdown.
- **UI satu layar** — status layanan & graf dependensi, daftar snapshot, timer, log
  kejadian, skor berjalan; layar akhir: verdict, skor, debrief, ekspor checklist.

## Model data inti
- Service: id, nama, dependensi[], kritis?, status (down/restoring/up/degraded/failed),
  verdict akhir (VERIFIED/DEGRADED/FAILED).
- Snapshot: id, tanggal, integritas (utuh/rusak/teracuni), dataHilangBilaDipakai,
  petunjuk bukti integritas.
- Inject: id, pemicu (kondisi state/keputusan), efek, teks kejadian, celah terkait.
- Event log: waktu simulasi, jenis, aktor (pemain/sistem/AI), detail, pemicu inject.
- Skor: waktu layanan kritis pulih, data hilang, kesalahan urutan, celah ditemukan.

## Alur demo yang dijamin
Server terenkripsi → restore app dulu gagal (auth belum pulih, dependensi ditunjukkan)
→ snapshot terbaru teracuni inject → mundur snapshot lama (data hilang tercatat)
→ urutan benar → layanan kritis pulih → skor + debrief mengutip log + ekspor checklist.

## Kelebihan pesaing yang diambil / kelemahan yang diperbaiki
- CyberTabletop: debrief terstruktur mengutip log — tanpa fasilitator/RBAC/akun.
- TableTop Sim: tanpa akun, jam terlihat — 10 menit solo, bukan 60–120 menit tim.
- DrillsForge: kesulitan adaptif — inject terizinkan & adil, bukan karangan bebas.
- Gremlin: konsekuensi terukur, skor reliabilitas — disimulasikan aman di browser.
- restic-drill: verdict jujur, integritas snapshot — jadi pilihan strategis pemain.
Analisis lengkap: ~/workspace/goals/keputusan-cosmo-hacks-forgehacks/files/Kelebihan-Kelemahan-Pesaing-ForgeHacks-20261225.md

## Risiko & mitigasi
- Keadilan desain game → inject terizinkan, pemicu tercatat, celah tertanam diketahui.
- Latensi LLM → inject cadangan/cache, permainan tidak menunggu AI.
- Demo gagal di depan juri → skenario demo deterministik, fallback tanpa AI teruji.
- Klaim berlebihan → larangan eksplisit di requirements US-7, diaudit sebelum submit.

# Requirements — The Fire Drill

ForgeHacks December 2026 · Track AI + Cybersecurity · Submission tutup 28 Des 2026 00.00 WIB
Video demo ≤3 menit · Repo GitHub + README · UI/demo bahasa Inggris
Judul: **The Fire Drill** — subjudul memikul mekanik, mis. "Restore the server before the clock runs out"

## Ringkasan
Simulator urutan-restore satu layar, solo, sesi ±10 menit, tanpa akun/database/multi-user.
Server mati; pemain memilih snapshot backup dan memulihkan layanan dalam urutan dependensi
yang benar sambil jam berjalan. AI lawan memilih inject dari pustaka terizinkan berdasarkan
state; AI debrief mengutip log kejadian. Mesin deterministik memegang aturan dan skor.

## User Stories & Kriteria Penerimaan

### US-1 Memulai drill tanpa hambatan
Sebagai pemain/juri, saya membuka satu halaman dan langsung bermain tanpa akun.
- WHEN halaman dibuka THEN skenario, layanan mati, snapshot tersedia, dan timer terlihat.
- WHEN pemain menekan Start THEN drill berjalan tanpa login/instalasi.
- IF AI tidak tersedia THEN drill tetap bisa dimainkan sampai selesai (mode terskrip).

### US-2 Urutan dependensi yang nyata
Sebagai pemain, pilihan urutan saya punya konsekuensi yang bisa saya pelajari.
- WHEN pemain me-restore layanan yang dependensinya belum pulih THEN restore gagal,
  dependensi yang kurang ditunjukkan, dan waktu simulasi tetap terbuang.
- WHEN dependensi sudah pulih THEN restore berhasil dan status layanan berubah.
- Graf dependensi minimal: network → auth → database → app → queue → web
  (boleh diperkaya, tidak boleh disederhanakan jadi daftar linear tanpa cabang).

### US-3 Snapshot sebagai pilihan strategis
Sebagai pemain, saya menimbang tanggal vs integritas snapshot.
- Setiap snapshot menampilkan tanggal, integritas (utuh/rusak/teracuni), dan konsekuensi
  data hilang bila mundur ke snapshot lama.
- WHEN snapshot rusak/teracuni dipilih THEN kegagalannya terlihat dari bukti di permainan,
  bukan vonis mendadak tanpa petunjuk.
- WHEN pemain mundur ke snapshot lama THEN data hilang tercatat dan masuk skor/debrief.

### US-4 Inject adaptif yang adil
Sebagai pemain, kejutan menekan titik lemah saya tetapi tetap bisa ditelusuri.
- Inject HANYA dari pustaka yang diizinkan, tervalidasi skema; AI memilih berdasarkan
  state dan riwayat keputusan, tidak mengarang bebas.
- Setiap inject tercatat di log dengan pemicunya (keputusan pemain / celah yang ditanam).
- Latensi AI tidak menghentikan permainan (inject cadangan/cache).
- Demo wajib memuat: snapshot terbaru rusak/teracuni di tengah permainan.

### US-5 Skor dan verdict jujur
- Skor dari: waktu layanan kritis pulih, data hilang, kesalahan urutan, celah ditemukan.
- Verdict per layanan: VERIFIED / DEGRADED / FAILED.
- Skor dihitung mesin deterministik dari log, bukan penilaian bebas LLM.

### US-6 Debrief dan checklist celah
- WHEN drill selesai THEN debrief mengutip keputusan nyata pemain dari log:
  yang memperlambat, celah yang ditemukan, perbaikan untuk backup sungguhan.
- Checklist celah bisa diekspor (unduh teks/markdown).
- IF AI tidak tersedia THEN debrief templat dari log tetap dihasilkan.

### US-7 Kejujuran klaim
- DILARANG klaim "drill AI pertama" atau sejenisnya di UI, README, deskripsi.
- Pitch: pendidikan keamanan + checklist celah. DILARANG klaim kesiapan terbukti.
- Semua data berlabel skenario tiruan.

## Non-goals
Auth, database, multi-user/fasilitator, infrastruktur sungguhan, integrasi backup nyata,
leaderboard, pembayaran.

## Kriteria demo (≤3 menit, tanpa penjelasan lisan)
1. Server mati → restore app dulu → gagal karena auth belum pulih.
2. Snapshot terbaru teracuni inject AI → mundur ke snapshot lama.
3. Layanan kritis pulih dalam urutan benar → skor + debrief + checklist ekspor.

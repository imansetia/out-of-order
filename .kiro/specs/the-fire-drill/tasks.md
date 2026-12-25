# Tasks — The Fire Drill

Setiap tugas diaudit Botchan sebelum lanjut ke tugas berikutnya.
Audit = memeriksa hasil terhadap requirements/design, menjalankan jalur demo,
dan mencatat temuan (lulus / perbaiki) di AUDIT.md. Tugas berikutnya tidak dimulai
sebelum temuan must-fix tugas sebelumnya beres.

- [x] 1. Kerangka satu layar + data skenario
  - Layanan, graf dependensi, snapshot, timer, log kejadian tampil.
  - Audit: US-1; tidak ada login/instalasi; skenario berlabel tiruan.
- [x] 2. Mesin restore deterministik
  - Aksi restore, validasi dependensi, kegagalan urutan membuang waktu, status berubah.
  - Audit: US-2; restore app sebelum auth gagal dengan dependensi ditunjukkan.
- [x] 3. Snapshot & integritas
  - Pilihan tanggal/integritas, bukti kerusakan, mundur = data hilang tercatat.
  - Audit: US-3; tidak ada vonis mendadak tanpa petunjuk.
- [x] 4. Inject director (terskrip dulu, lalu AI)
  - Pustaka inject terizinkan, pemicu tercatat, validasi skema, fallback, anti-latensi.
  - Audit: US-4; demo memuat snapshot terbaru teracuni; tanpa AI tetap selesai.
- [x] 5. Skor & verdict
  - Dihitung dari log oleh mesin; VERIFIED/DEGRADED/FAILED per layanan.
  - Audit: US-5; skor berubah sesuai keputusan, bukan penilaian LLM.
- [x] 6. Debrief & ekspor checklist
  - Debrief mengutip log; fallback templat; unduh checklist markdown.
  - Audit: US-6; debrief menyebut keputusan nyata permainan itu.
- [x] 7. Poles demo & README
  - Jalur demo ≤3 menit mulus; README masalah/cara main/mekanik/peran AI/cara jalan.
  - Audit: US-7 + kriteria demo; tidak ada klaim "pertama"/kesiapan terbukti.
- [ ] 8. Paket submission (Botchan, setelah audit lulus)
  - Repo GitHub publik, deskripsi Devpost, naskah video ≤3 menit.
  - Submit hanya atas persetujuan Soseki; target malam 27 Des 2026.

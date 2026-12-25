# Perbaikan Fire Drill dari riset kategori latihan krisis (25 Des 2026)

Sumber: ~/workspace/research_notes/kategori-latihan-krisis-fire-drill-20261225-1654/report.md
Aturan: AGENTS.md + ZCODE-RULES.md di folder ini wajib ditempel di setiap prompt.
Satu tugas, audit, baru lanjut. Jangan ubah UI/visual besar-besaran (riset UI menyusul);
perubahan tampilan hanya seperlunya untuk mekanik baru, mengikuti gaya yang ada.

## Tugas A — Smoke test verifikasi + hijau palsu
- Setelah layanan ter-restore, statusnya "restored — unverified" (bukan hijau penuh).
- Pemain menjalankan smoke test per layanan (klik, biaya waktu kecil mis. 5 dtk);
  lulus → verified hijau; satu layanan (mis. queue atau cache) smoke test-nya
  GAGAL pertama kali dengan bukti log (mis. backlog lama / data basi) dan butuh
  satu aksi perbaikan (biaya waktu) lalu verifikasi ulang.
- Skor: layanan kritis hanya dihitung pulih setelah terverifikasi (RTO = sampai
  terverifikasi). Debrief menyebut layanan yang dibiarkan belum terverifikasi.
Audit: jalur demo penuh; hijau palsu terbukti; skor berubah bila verifikasi dilewatkan.

## Tugas B — Komitmen hipotesis awal
- Sebelum Start (atau tepat saat Start), pemain memilih: snapshot mana yang ia
  yakini bersih + batas data hilang yang ia terima (pilihan sederhana).
- Debrief membandingkan hipotesis vs kenyataan run itu (benar/salah + bukti).
Audit: pilihan tercatat di log; debrief mengutipnya; tidak menghalangi demo cepat
(ada pilihan default yang masuk akal).

## Tugas C — Skor terdekomposisi dengan baris bukti
- Panel skor akhir: tiap komponen (waktu kritis terverifikasi, data hilang,
  salah urutan, inject ditangani, verifikasi) tampil dengan angka + satu baris
  bukti dari log (mis. "app gagal 1x: Auth belum pulih −30 dtk").
- Total tetap 0–1000 dan konsisten dengan formula lama yang disesuaikan Tugas A.
Audit: jumlah komponen = total; tiap baris bukti cocok dengan log run itu.

## Tugas D — Varian anti-hafalan + seed
- Posisi snapshot terinfeksi dan layanan hijau-palsu bervariasi per run dari seed
  deterministik (tampil seed-nya; Play again = seed baru; seed sama = run sama).
- Bukti snapshot tetap adil: petunjuk manifest/scanner selalu ada sebelum vonis.
Audit: dua seed berbeda menghasilkan varian berbeda; seed sama reproduksibel;
jalur demo tetap bisa selesai di kedua varian.

Setelah A–D lulus: perbarui README (mekanik baru + pelajaran kategori), AUDIT.md
lengkap, laporkan ringkasan + skor jalur demo baru. Jangan submit Devpost.

## Tugas E — Push ke GitHub (instruksi Soseki 26 Des 2026 00.00 WIB)
Setelah A–D lulus audit: buat repo GitHub PUBLIK `imansetia/the-fire-drill`
(ForgeHacks mewajibkan repo publik), isi: index.html, README.md, AUDIT.md,
AGENTS.md, spec .kiro, PERBAIKAN.md. Commit pertama jujur sebagai hasil build
hackathon (jangan backdate). Push, verifikasi repo bisa dibuka publik, laporkan
URL ke Soseki untuk ia cek/audit dan diskusikan dengan Claude/Codex/agent lain.
Jangan submit Devpost.

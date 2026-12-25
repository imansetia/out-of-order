# Audit — The Fire Drill

Botchan mengaudit tiap tugas ZCode sebelum tugas berikutnya dimulai.
Format per audit: tanggal/jam WIB, tugas, yang diperiksa, temuan, keputusan
(lulus / perbaiki dulu), bukti (jalur demo yang dijalankan, file yang dibaca).

## Audit 0 — Spec
- Diperiksa: requirements.md, design.md, tasks.md terhadap riset Fire Drill vs Almost
  dan analisis kelebihan/kelemahan pesaing.
- Keputusan: spec siap jadi acuan ZCode. Audit berikutnya setelah Tugas 1.

## Tinjauan proses — 25 Des 2026 22.22 WIB
- Temuan: run ZCode mulai 22.05, sampai 22.22 belum ada file hasil baru di folder tugas.
  Risiko sesuai pengalaman Soseki: GLM berpikir berulang dan menguras token tanpa keluaran.
- Perbaikan: ZCODE-RULES.md dibuat (tulis dulu, satu tugas satu hasil, maks 3 iterasi,
  dilarang baca ulang, checkpoint token ±5 juta per tugas, berhenti saat kriteria tercapai).
  Aturan ditempel di awal setiap prompt tugas berikutnya dan diaudit per tugas.
- Koreksi Soseki 22.23 WIB: berpikir tidak dilarang dan tidak dibatasi satu kali;
  yang dilarang loop tanpa keputusan/keluaran baru. ZCODE-RULES.md direvisi:
  berpikir dalam dianjurkan, checkpoint token berbasis kemajuan, bukan jumlah pikiran.
- Cek skill/pengalaman user lain 22.24 WIB: tidak ada skill khusus anti-loop GLM.
  Solusi komunitas: pin reasoning effort low (default Z.ai max; ZCode kita saat ini
  mode Max — tersangka utama borosnya), high per masalah sulit, subagent low,
  batasi keluaran tool, compaction sadar. Kebijakan effort ditambah ke ZCODE-RULES.md.

## Run 25 Des 2026 22.40 WIB — effort Low
- Run Max yang masih berjalan dihentikan; effort sesi diubah Max → **Low** (Ctrl+T di menu model, terkonfirmasi label "GLM-5.4 Low"). Subagent bawaan (Explore/general-purpose) di Settings hanya "Default", tidak ada pengatur effort terpisah — dicatat sesuai instruksi.
- Tugas 1 dikirim ulang dengan ZCODE-RULES.md ditempel; index.html tertulis ±4 menit (496 baris), jauh lebih cepat dari run Max.

## Audit Tugas 1 — 25 Des 2026 ±22.55 WIB
- Diperiksa: index.html penuh (492 baris), node --check JS lulus, grep klaim terlarang bersih, tanpa CDN/login.
- Lulus: satu layar, label simulasi, graf bercabang (cache, CDN), 4 snapshot tanggal/integritas/bukti/data-hilang, timer 10:00 + Start, log append-only (SCENARIO_LOADED, DRILL_STARTED), struktur SCENARIO/SERVICES/SNAPSHOTS/INJECTS/GAPS/ENGINE.
- Must-fix (sudah diperbaiki ZCode, diaudit ulang): teks "7 of 7" padahal 8 layanan → hitungan diturunkan dari SERVICES.length; tepi auth→database ditambah (rantai network→auth→database→app), layout digeser.
- Catatan proses: perbaikan kecil memakan ±7 menit karena ZCode mengulang skrip verifikasi geometri graf; dihentikan auditor setelah file benar. Tugas berikutnya: verifikasi cukup node --check + satu cek runtime sederhana.
- Catatan desain untuk Tugas 3/4: pill POISONED snapshot terbaru sudah terlihat sejak awal; inject Tugas 4 harus tetap punya momen pengungkapan (mis. integritas awal = hasil scan awal yang belum pasti, inject membuktikan/memperparah), jangan sampai pemain cukup menghindari label.
- Keputusan: **LULUS**. Tepi queue→web belum ada (web butuh app+cdn); ditambah di Tugas 2 agar rantai spec utuh.

## Audit Tugas 2 — 25 Des 2026 ±23.00 WIB
- Diperiksa: kode attemptRestore penuh, node --check lulus. Model: klik kartu, gagal dependensi = −30 dtk + dependensi disebut & disorot + RESTORE_FAILED (missingDeps, attempt), sukses = durasi per layanan terpotong dari jam, CRITICAL_SERVICES_UP sekali, ENGINE.failedAttempts/attempts untuk skor Tugas 5. Tepi queue→web ditambah, rantai spec utuh.
- Must-fix ditemukan auditor: RESTORE_SECONDS tanpa entri `web` → timeUsed NaN saat web pulih. Diperbaiki (web 25 dtk + console.assert) dan petunjuk awal di area pesan graf ditambah. Verifikasi ulang ZCode: jalur penuh app-gagal → network…web sukses, sisa jam 337 dtk finite sesuai hitungan.
- Keputusan: **LULUS** (US-2: restore app sebelum auth gagal, dependensi ditunjukkan, waktu terbuang).

## Audit Tugas 3 — 25 Des 2026 ±23.07 WIB
- Diperiksa: selectSnapshot + gating attemptRestore penuh, node --check lulus.
- Lulus: snapshot terbaru tampil UNVERIFIED + bukti; memilihnya = verifikasi 20 dtk gagal mengutip bukti manifest/scanner → POISONED·QUARANTINED, tak bisa dipilih lagi. Snapshot rusak serupa. Intact ter-commit: chosenSnapshotId + dataLossHours (54,7/78,7) tercatat di log SNAPSHOT_SELECTED; ganti sumber terkunci setelah restore sukses pertama. Gating urutan demo benar: gagal dependensi dulu (−30), dependensi beres tanpa snapshot = RESTORE_BLOCKED tanpa penalti.
- Keputusan: **LULUS** (US-3: tidak ada vonis mendadak tanpa petunjuk; mundur = data hilang tercatat).

## Audit Tugas 4 — 25 Des 2026 ±23.12 WIB
- Diperiksa: pustaka INJECTS (5) + GAPS (5), runDirector/fireInject/validateInjectChoice/prefetchNextInject penuh, node --check lulus, tidak ada API key/fetch eksternal.
- Lulus: inject hanya dari pustaka terizinkan, tiap tembakan INJECT_FIRED {injectId, triggerReason, gapId, chosenBy} + banner "Why now"; efek nyata (app +25 token, restore berikutnya +15 disk, queue +20 backlog, web +15 CDN; cap 3 di luar reveal); reveal encoder terintegrasi ke verifikasi snapshot terbaru dengan pemicu keputusan pemain + bukti. AI hook window.FIRE_DRILL_AI background + timeout 4 dtk + validasi skema (id di daftar eligible, reason 1–200) + cache; invalid/lambat → terskrip; badge jujur "scripted fallback". Tanpa AI jalur penuh selesai (sisa 290 dtk menurut stub ZCode).
- Keputusan: **LULUS** (US-4). Catatan: hook AI belum diuji dengan model sungguhan — integrasi dibuktikan di README/demo Tugas 7 bila ada model; fallback adalah jalur demo yang dijamin.

## Audit Tugas 5 — 25 Des 2026 ±23.25 WIB
- Proses: app ZCode sempat mati karena restart layanan di tengah perbaikan typo kutip; dinyalakan ulang (relay + app), effort tetap Low, sesi dilanjutkan, typo diperbaiki.
- Diperiksa: computeScore/computeVerdicts/finishDrill penuh, node --check lulus. Formula transparan 0–1000 dari log saja: Waktu 400×(1−t/600), Data 300×(1−jam/96), Kesalahan 200−50×gagal, Celah 100×ditemukan/total. Panel skor live + rincian; Finish aktif setelah kritis pulih; timeout/all-up mengakhiri; DRILL_FINISHED memuat skor akhir.
- Bukti stub ZCode: jalur demo 532 (kritis pulih 340 dtk) vs jalur bersih 596; timeout verdict FAILED untuk kritis yang masih mati; verdict per layanan + alasan (DEGRADED karena surcharge inject disebut).
- Must-fix auditor: tanpa snapshot ter-commit, komponen data memberi 300 poin penuh → diperbaiki jadi 0 + label jujur; timeout tanpa snapshot total 100, jalur demo tetap 532.
- Keputusan: **LULUS** (US-5: skor dari log oleh mesin, berubah sesuai keputusan).

## Audit Tugas 6 — 25 Des 2026 ±23.32 WIB
- Diperiksa: buildDebrief/buildChecklistMarkdown/validateDebriefReply ada dan murni dari log, node --check lulus (1417 baris).
- Lulus: debrief templat mengutip kejadian nyata (gagal app menyebut Auth, bukti manifest snapshot teracuni, data hilang ~54,7 jam, surcharge inject), celah hanya yang ditemukan run itu, maks 2 item tetap yang terbukti run; jalur bersih menampilkan baris "tidak ada …" jujur dan checklist lebih sedikit (3 vs 5 item). AI debrief opsional background, validasi string 50–4000, label sumber jujur, template tetap bila invalid. Ekspor markdown via Blob, nama fire-drill-gap-checklist.md, memuat label fiktif/skor/verdict/checklist - [ ]/keputusan ber-waktu-simulasi.
- Belum terverifikasi: unduhan Blob di browser sungguhan dan tampilan visual (Chromium headless VM menolak jalan); dicek manual saat demo/submission.
- Keputusan: **LULUS** (US-6).

## Audit Tugas 7 — 25 Des 2026 ±23.42 WIB
- Diperiksa: README.md penuh (masalah, cara main, mekanik, peran AI + fallback, batas jujur; auditor menambah seksi "Run it"), grep klaim terlarang bersih di README+index, node --check lulus, index.html 1448 baris satu file tanpa sumber eksternal (satu-satunya "http" adalah namespace SVG).
- Poles: Play again (reload berlabel), strip cara-main 5 langkah, tombol Finish hijau saat aktif, label kartu diperbaiki dari tumpang tindih, panel menumpuk di bawah 1360px, meta description.
- Jalur demo terverifikasi stub ZCode ujung ke ujung: Start → app gagal menyebut Auth → snapshot terbaru terkarantina via inject → commit 23 Des (data hilang 54,7 jam) → 8 layanan pulih → DRILL_FINISHED skor 532 → debrief mengutip kegagalan Auth + 54,7 jam → checklist 5 item + skor.
- Belum terverifikasi visual di browser sungguhan (layout 1280px, unduhan Blob, klik Play again) — wajib cek manual sebelum rekam video/submit.
- Keputusan: **LULUS** (US-7 + kriteria demo). Tugas 1–7 selesai; Tugas 8 (paket submission) menunggu persetujuan Loose untuk submit, target malam 27 Des, tenggat 28 Des 00.00 WIB.

## Perbaikan dari riset kategori latihan krisis — mulai 25 Des 2026 23.59 WIB
Acuan PERBAIKAN.md Tugas A–D berurutan, satu tugas diaudit sebelum lanjut.
App ZCode sempat mati; relay + app dinyalakan ulang, label "GLM-5.4 Low"
terkonfirmasi sebelum Tugas A dikirim. UI/visual tidak dirombak.

## Audit Tugas A (smoke test + hijau palsu) — 26 Des 2026 ±00.07 WIB
- Diperiksa: diff index.html (1448→1556 baris), node --check lulus, stub DOM
  independen auditor menjalankan jalur demo penuh + run tanpa verifikasi.
- Lulus: restore hanya sampai "restored — unverified" (amber); klik kartu =
  smoke test 5 dtk → verified; Job Queue hijau-palsu: smoke pertama GAGAL
  dengan bukti log (3.412 job lama, offset 88410–91822, 217 menunjuk order
  yang hilang), perbaikan drain 20 dtk → unverified → smoke ulang lulus.
  Dependensi cukup restored (unverified/verified). Skor waktu memakai t
  sampai kritis TERverifikasi (CRITICAL_SERVICES_VERIFIED, referensi lama
  bersih); Finish hanya aktif setelah kritis verified; auto-finish hanya
  bila semua verified. Verdict: kritis belum verified = FAILED (alasan
  membedakan down/unverified/smoke-failed), non-kritis belum verified =
  DEGRADED jujur; debrief + checklist menyebut yang tertinggal unverified.
- Bukti stub: jalur demo skor **489** (waktu 130 + data 129 + kesalahan 150
  + gap 80; kritis verified T+405, sisa 03:20) vs restore-semua-tanpa-smoke
  skor **359** (komponen waktu 0, Finish nonaktif, berakhir timeout, 4 kritis
  FAILED "restored but never smoke-tested"). Skor terbukti berubah bila
  verifikasi dilewatkan.
- Temuan ZCode di luar daftar (benar, diterima): tombol Finish sebelumnya
  tidak punya click listener sama sekali; kini terpasang.
- Must-fix auditor (diperbaiki + diaudit ulang): handler Finish tanpa guard
  → finishDrill("player") ditolak sebelum kritis verified (event
  FINISH_REJECTED); standing item smoke-test masuk checklist juga bila run
  pernah SMOKE_TEST_FAILED walau akhirnya verified (checklist demo 6 item);
  klik kartu verified di tengah run terbukti SERVICE_NOOP. Skor demo tetap 489.
- Belum terverifikasi: tampilan amber/baris petunjuk kartu di browser asli.
- Keputusan: **LULUS**.

## Audit Tugas B (komitmen hipotesis awal) — 26 Des 2026 ±00.12 WIB
- Diperiksa: kode panel hipotesis + commitHypothesis/buildHypothesisReport
  penuh, node --check lulus, stub auditor jalur demo.
- Lulus: dua select kecil di atas daftar snapshot (snapshot diyakini bersih;
  batas data hilang ≤12/36/60/84 jam), default diturunkan dari data SNAPSHOTS
  tanpa hardcode id/tanggal (snapshot terbaru yang dilaporkan intact =
  23 Des, batas 60 jam) sehingga Start langsung tidak terhalang. Start
  mencatat HYPOTHESIS_COMMITTED {believedSnapshotId, maxDataLossHours,
  isDefault} dan mengunci kedua kontrol. Debrief + ekspor markdown bagian
  "Opening hypothesis vs reality" membandingkan keyakinan vs integritas
  sebenarnya + bukti, dan batas vs data hilang aktual (jujur bila tidak ada
  snapshot ter-commit). Hipotesis tidak mengubah skor.
- Bukti stub ZCode + auditor: default → skor demo tetap 489, debrief
  "belief held … INTACT" + "limit held ≤60h vs ~54.7h"; hipotesis diubah
  (yakini snapshot terbaru, ≤12 jam) → "belief was wrong … POISONED" + bukti
  manifest/scanner, "limit exceeded"; ubah kontrol setelah Start tidak
  mengubah log (satu event, select disabled).
- Belum terverifikasi: tampilan panel + opsi select di browser asli
  (renderHypothesisControls dipanggil saat init; terbaca benar di kode).
- Keputusan: **LULUS**.

## Audit Tugas C (skor terdekomposisi + baris bukti) — 26 Des 2026 ±00.17 WIB
- Diperiksa: computeScore + COMPONENTS/scoreEvidence penuh, node --check
  lulus, stub auditor jalur demo + run tanpa verifikasi.
- Lulus: lima komponen murni dari log, total 0–1000 = jumlah komponen
  persis: Waktu kritis terverifikasi 350, Data hilang 250, Salah urutan
  150 (−50/gagal), Verifikasi 150 × verified/total (dari SERVICE_VERIFIED),
  Inject/celah 100. Panel akhir + ekspor markdown menampilkan poin/maks +
  satu baris bukti per komponen yang diturunkan dari log run itu; panel
  live konsisten (angka). DRILL_FINISHED memuat breakdown baru.
- Bukti stub: demo **552** (114+108+100+150+80) dengan bukti cocok log
  ("Critical services verified at T+405s (Web Frontend last)", "Committed
  snapshot 2026-12-23 … ~54.7h", "App Server failed 1×: Auth Service,
  Database and Cache / KV still down −30s", "8/8 … Job Queue failed its
  first smoke test and was repaired", "4/5 planted gaps exposed: …").
  Tanpa verifikasi (timeout) **288** (0+108+100+0+80), bukti menyebut
  kritis tidak pernah terverifikasi + 0/8 verified. Run bersih ZCode 611,
  bukti "No order mistakes".
- Catatan kecil: baris bukti salah urutan memakai nomor attempt kegagalan
  pertama, bukan hitungan kegagalan layanan itu; benar di jalur demo,
  diperbaiki sekalian di Tugas D.
- Belum terverifikasi: tata letak panel live lima sel di browser asli.
- Keputusan: **LULUS**. Skor demo baru 552 (pengganti 489).

## Audit Tugas D (varian anti-hafalan + seed) — 26 Des 2026 ±00.24 WIB
- Diperiksa: kode seed/varian penuh (FNV-1a + mulberry32), node --check
  lulus, stub auditor tiga seed dengan jalur demo yang disesuaikan per varian.
- Lulus: tanpa parameter seed "demo" dikunci ke susunan lama (teracuni =
  snapshot terbaru, rusak = kedua, hijau-palsu = Job Queue) sehingga jalur
  demo + skor 552 tidak berubah. ?seed=<teks> memilih seed; Play again
  reload dengan ?seed= acak baru. Seed tampil di strip skenario, tercatat di
  SCENARIO_LOADED dan header ekspor checklist. Posisi teracuni bervariasi di
  tiga snapshot ter-akhir, rusak di snapshot lain (selalu ≥2 intact),
  hijau-palsu di antara Job Queue/Cache/App Server/Database, masing-masing
  dengan bukti gagal + teks perbaikan sendiri. Bukti snapshot adil di semua
  varian (teracuni = UNVERIFIED + manifest/scanner, rusak = CORRUPTED +
  checksum, intact = checksums match; semua menyebut tanggalnya). Inject
  reveal encoder, hipotesis default, debrief, dan baris bukti skor dinamis
  mengikuti varian. Perbaikan kecil audit C masuk (hitungan kegagalan).
- Bukti stub auditor: demo 552 (varian lama); alpha = teracuni 24 Des,
  rusak 25 Des, hijau-palsu Database, selesai 552, hipotesis default tetap
  benar (23 Des/60 jam, debrief mengutip tepat), dijalankan dua kali
  identik; 2027 = teracuni 25 Des, rusak 23 Des, hijau-palsu Cache / KV,
  commit 24 Des (~30,7 jam), selesai 614. Dua seed berbeda = varian berbeda,
  jalur demo selesai di kedua varian.
- Catatan: snapshot teracuni tetap satu-satunya berpil UNVERIFIED sehingga
  posisinya terlihat sejak awal (desain Tugas 3 dipertahankan; yang
  bervariasi adalah posisi + layanan hijau-palsu, bukan keterlihatan petunjuk).
- Belum terverifikasi: tampilan seed/panel di browser asli, klik Play again
  sungguhan (reload ?seed=), unduhan Blob.
- Keputusan: **LULUS**. Perbaikan A–D selesai; README diperbarui auditor.
  Submit Devpost menunggu persetujuan Soseki (target malam 27 Des,
  tenggat 28 Des 00.00 WIB).

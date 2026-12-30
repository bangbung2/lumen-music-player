# Lumen — Pemutar Musik Super Ringan

Pemutar musik web yang **elegan dan sangat ringan**: tanpa framework, tanpa build step, tanpa dependensi eksternal, dan sepenuhnya berjalan lokal di peramban (file audio tidak pernah diunggah ke server mana pun).

## Fitur

- **Ringan**: total ~15 KB (HTML + CSS + JS), langsung jalan saat dibuka.
- **Elegan**: tema gelap kaca (glassmorphism), gradien ambient, animasi equalizer saat musik diputar.
- **Putar file lokal**: tombol *File*, tombol *Folder*, atau seret & letakkan (drag & drop) ke jendela.
- **Daftar putar**: daftar lagu, durasi, klik untuk memutar, tombol kosongkan.
- **Kontrol lengkap**: putar/jeda, sebelumnya/berikutnya, acak (shuffle), mode ulang (mati / semua / satu).
- **Progres & volume**: bilah geser pencarian, pengatur volume, bisu cepat.
- **Kelola daftar**: tombol `#` pada lagu untuk memindahkannya ke nomor urut tertentu, hapus satu lagu lewat tombol ×, atau kosongkan semua; aksi hapus/kosongkan lewat dialog konfirmasi.
- **Timer tidur**: tombol jam untuk berhenti otomatis setelah 5/15/30/60 menit (tekan berulang untuk berganti, sekali lagi untuk mati).
- **Tahan banting**: lagu yang formatnya tidak didukung dilewati otomatis; tidak ada lagi pemutaran menggantung saat file bermasalah.
- **Tersimpan di APK**: daftar putar dan urutannya diingat saat aplikasi ditutup dan dibuka kembali (versi web disimpan sementara di memori).
- **Pintasan keyboard**:
  - `Spasi` putar / jeda
  - `←` / `→` lagu sebelumnya / berikutnya
  - `S` acak · `R` ulangi · `M` bisukan
- **Responsif**: nyaman di ponsel maupun desktop.

## Cara Menjalankan

Tidak perlu instalasi apa pun:

1. Buka file `index.html` langsung di peramban (dobel klik), atau
2. Sajikan lewat server statis (opsional):

   ```bash
   python3 -m http.server 8000
   # lalu buka http://localhost:8000
   ```

3. Klik **File** / **Folder**, atau seret file audio (`.mp3`, `.wav`, `.ogg`, `.m4a`, `.flac`, `.aac`, …) ke jendela.

## Struktur Berkas

```
lumen-music-player/
├── index.html   # struktur halaman
├── style.css    # tema & tata letak
├── app.js       # logika pemutar (vanilla JS)
└── README.md
```

## Teknologi

- HTML5 `<audio>` API
- CSS modern (flexbox, glassmorphism, gradient, animasi)
- JavaScript murni (ES6), tanpa library
- `URL.createObjectURL` untuk memutar file lokal tanpa unggahan

## Versi Android (APK)

Folder [`android/`](android/) berisi proyek WebView yang membungkus aplikasi ini menjadi APK:

```bash
cd android
gradle assembleDebug
# hasil: android/app/build/outputs/apk/debug/app-debug.apk
```

- MinSdk 24 (Android 7.0), tanpa izin internet, lagu diputar offline.
- Detail build & instalasi: [`android/README.md`](android/README.md).

## Lisensi

MIT — bebas dipakai, dimodifikasi, dan didistribusikan.

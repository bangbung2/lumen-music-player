# Versi Android (APK) — Lumen

Pembungkus **WebView** dari aplikasi web yang sama. Aset HTML/CSS/JS dibundel ke dalam APK,
file audio dipilih lewat penyedia file sistem Android lalu disalin ke penyimpanan privat
aplikasi, sehingga pemutaran tetap **100% offline**.

## Fitur khusus APK

- Tombol **File** membuka pemilih audio sistem (bisa pilih banyak sekaligus).
- Lagu disalin ke folder privat aplikasi; tombol **Kosongkan** membersihkan cache lagu.
- Layar tetap menyala selama pemutaran, tombol kembali navigasi ke dalam halaman.
- Tanpa izin `INTERNET` — tidak ada jaringan yang dipakai.

## Build

Prasyarat: JDK 11+, Android SDK (platform `android-33`, build-tools `33.0.2`), Gradle 7.6.x.

```bash
cd android
gradle assembleDebug
```

Output APK debug (ditandatangani kunci debug bawaan, langsung bisa diinstal):

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## Spesifikasi

| Item | Nilai |
|---|---|
| applicationId | `com.lumen.player` |
| minSdk | 24 (Android 7.0) |
| targetSdk | 33 (Android 13) |
| compileSdk | 33 |
| Bahasa | Java (satu `MainActivity`) + aset web vanilla JS |

## Instalasi di HP

1. Salin `app-debug.apk` ke HP (WhatsApp/Telegram/USB).
2. Buka file APK, izinkan **Install unknown apps** untuk browser/pengelola berkas.
3. Instal, buka **Lumen**, tekan **File**, pilih lagu.

> Untuk rilis publik di Play Store sebaiknya dibuatkan keystore sendiri dan
> `assembleRelease`, karena APK debug tidak untuk distribusi resmi.

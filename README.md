# Lyric Motion Studio

Web app mobile-first untuk membuat video lyric typography vertikal 9:16.

## Fitur
- Upload audio (MP3/WAV/M4A/FLAC/OGG) atau video (MP4/MOV/WEBM/MKV).
- Transkripsi otomatis memakai OpenAI Whisper API.
- Timestamp kata bila tersedia dari API; fallback timestamp segmen bila tidak.
- Editor kata dan waktu mulai/akhir.
- Preview typography dan beberapa preset animasi.
- Rekam preview beserta audio di browser, lalu konversi WebM ke MP4 memakai FFmpeg.

## Catatan akurasi
Transkripsi lagu tidak selalu tepat. Whisper dapat salah mengenali vokal bernyanyi, backing vocal, efek, atau instrumen. Timestamp kata adalah hasil model, bukan jaminan sinkron sempurna. Periksa daftar kata dan waktu sebelum export. Tombol "Susun teks manual" hanya membagi durasi secara merata, bukan AI alignment.

## Deploy (Android-friendly)
1. Buat akun GitHub dan repository baru.
2. Upload seluruh isi folder project ini ke repository.
3. Buat akun Render, pilih **New + → Blueprint**, lalu hubungkan repository.
4. Tambahkan environment variable `OPENAI_API_KEY` pada service di Render. API key dibuat dari dashboard OpenAI Platform. Jangan pernah menaruh API key di file frontend atau membagikannya.
5. Deploy. Buka URL HTTPS yang diberikan Render dari Chrome Android.

Render dan OpenAI API dapat menimbulkan biaya. Periksa harga dan batas penggunaan sebelum menjalankan.

## Menjalankan lokal
Perlu Python 3.11+, FFmpeg, dan OpenAI API key.

```bash
pip install -r requirements.txt
# Linux/macOS:
export OPENAI_API_KEY="sk-..."
# Windows PowerShell:
$env:OPENAI_API_KEY="sk-..."
uvicorn app:app --host 0.0.0.0 --port 8000
```
Buka `http://127.0.0.1:8000`.

## Batasan browser Android
- Export menggunakan MediaRecorder. Kompatibilitas codec bergantung pada browser/perangkat.
- Proses export perlu halaman tetap terbuka dan audio diputar sampai selesai.
- Upload file besar memerlukan server dengan memori dan disk yang cukup.
- Hasil export MP4 dirender ulang oleh FFmpeg di server.
- Aplikasi ini tidak mengambil lirik dari katalog musik online. Transkripsi hanya memproses file yang kamu unggah dan berhak gunakan.

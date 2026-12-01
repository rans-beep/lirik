<div align="center">

  <a href="https://github.com/rans-beep">
    <img src="https://github.com/rans-beep.png?size=220" alt="rans-beep avatar" width="110" height="110" style="border-radius: 50%; border: 3px solid #79c0ff; box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);" />
  </a>

  # 🎬 Lyric Motion Studio

  <p>
    <strong>Web App Mobile-First untuk Membuat Video Lyric Typography Vertikal 9:16</strong><br/>
    <sub>Dibuat &amp; dikelola oleh <strong><a href="https://github.com/rans-beep">@rans-beep</a></strong></sub>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Aspect%20Ratio-9%3A16%20Vertical-79c0ff?style=for-the-badge" alt="9:16 Vertical" />
    <img src="https://img.shields.io/badge/Platform-Mobile--First%20%7C%20Android-238636?style=for-the-badge" alt="Mobile-First Android" />
    <img src="https://img.shields.io/badge/Backend-FastAPI%20%2B%20FFmpeg-8957e5?style=for-the-badge" alt="FastAPI + FFmpeg" />
    <img src="https://img.shields.io/badge/AI-OpenAI%20Whisper%20API-ff7b72?style=for-the-badge" alt="OpenAI Whisper API" />
  </p>

  <br/>

  <table>
    <tr>
      <td align="center" width="33%" style="background: #161b22; border-radius: 10px; padding: 14px; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);">
        <h3>⚡ 01 · Media &amp; Audio</h3>
        <p>Unggah <strong>Audio</strong> (MP3, WAV, M4A, FLAC, OGG) atau <strong>Video</strong> (MP4, MOV, WEBM, MKV) langsung dari perangkat.</p>
      </td>
      <td align="center" width="33%" style="background: #161b22; border-radius: 10px; padding: 14px; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);">
        <h3>🎯 02 · Smart Sync</h3>
        <p>Transkripsi via <strong>OpenAI Whisper API</strong> dengan timestamp kata (<em>word-level</em>) atau fallback segmen otomatis.</p>
      </td>
      <td align="center" width="33%" style="background: #161b22; border-radius: 10px; padding: 14px; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);">
        <h3>🎥 03 · 9:16 MP4 Export</h3>
        <p>Atur preset animasi &amp; editor kata, rekam preview WebM di browser, lalu konversi ke <strong>MP4</strong> via <strong>FFmpeg</strong>.</p>
      </td>
    </tr>
  </table>

</div>

---

## ✨ Fitur Utama

- **Multi-Format Media Input:** Upload audio (`MP3`, `WAV`, `M4A`, `FLAC`, `OGG`) atau video (`MP4`, `MOV`, `WEBM`, `MKV`) untuk diproses pada kanvas vertikal `9:16`.
- **Transkripsi Otomatis OpenAI Whisper API:** Menghasilkan teks transkripsi otomatis dari file media yang diunggah.
- **Word & Segment Timestamp:** Memakai *timestamp* kata bila tersedia dari API, dengan *fallback* ke *timestamp* segmen bila tidak tersedia.
- **Editor Kata & Waktu Presisi:** Sunting teks kata serta sesuaikan waktu mulai dan akhir sebelum proses *export*.
- **Live Typography Preview & Preset Animasi:** Pratinjau animasi teks secara langsung dengan beberapa pilihan *preset*.
- **Rekam WebM & Konversi MP4 (FFmpeg):** Merekam preview beserta audio di browser, lalu mengonversi hasil rekaman WebM menjadi MP4 memakai **FFmpeg**.

---

## ⚠️ Catatan Akurasi

> Transkripsi lagu tidak selalu tepat. Whisper dapat salah mengenali vokal bernyanyi, *backing vocal*, efek, atau instrumen. *Timestamp* kata adalah hasil model, bukan jaminan sinkron sempurna. Periksa daftar kata dan waktu sebelum *export*. Tombol **"Susun teks manual"** hanya membagi durasi secara merata, bukan *AI alignment*.

---

## 🚀 Deploy (Android-Friendly)

1. Buat akun GitHub dan *repository* baru.
2. Upload seluruh isi folder *project* ini ke *repository*.
3. Buat akun Render, pilih **New + → Blueprint**, lalu hubungkan *repository*.
4. Tambahkan *environment variable* `OPENAI_API_KEY` pada *service* di Render. API key dibuat dari *dashboard* OpenAI Platform. Jangan pernah menaruh API key di *file frontend* atau membagikannya.
5. *Deploy*. Buka URL HTTPS yang diberikan Render dari Chrome Android.

> **Biaya & Kuota:** Render dan OpenAI API dapat menimbulkan biaya. Periksa harga dan batas penggunaan sebelum menjalankan.

---

## 💻 Menjalankan Lokal

Memerlukan **Python 3.11+**, **FFmpeg**, dan **OpenAI API key**.

```bash
pip install -r requirements.txt

# Linux / macOS:
export OPENAI_API_KEY="sk-..."

# Windows PowerShell:
$env:OPENAI_API_KEY="sk-..."

uvicorn app:app --host 0.0.0.0 --port 8000

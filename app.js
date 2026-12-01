import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";

const $ = id => document.getElementById(id);
const fileInput = $("mediaFile"), audio = $("audio"), video = $("videoSource");
const canvas = $("preview"), ctx = canvas.getContext("2d");
let mediaURL = null, words = [], raf = null, transcriber = null, busy = false;

env.allowLocalModels = false;
env.useBrowserCache = true;

const media = () => audio.src ? audio : video;
const duration = () => media().duration || 0;
function setStatus(s) { $("status").textContent = s; }
function setProgress(p, msg) {
  $("progressWrap").hidden = false;
  $("progressBar").style.width = `${Math.max(0, Math.min(100, p))}%`;
  $("progressText").textContent = msg;
}
function hideProgress() { $("progressWrap").hidden = true; }

function activeWord(t) {
  const exact = words.find(w => t >= w.start && t <= w.end);
  if (exact) return exact;
  return words.reduce((prev, w) => w.start <= t ? w : prev, null);
}
function draw(t = 0) {
  const W = canvas.width, H = canvas.height, bg = $("bg").value;
  const g = ctx.createLinearGradient(0, 0, W, H);
  if (bg === "purple") { g.addColorStop(0, "#210d39"); g.addColorStop(.55, "#54236c"); g.addColorStop(1, "#090812"); }
  else if (bg === "black") { g.addColorStop(0, "#000"); g.addColorStop(1, "#111"); }
  else { g.addColorStop(0, "#10142b"); g.addColorStop(.5, "#24133a"); g.addColorStop(1, "#070710"); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) {
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(i * .45 + t * .035);
    ctx.strokeStyle = i % 2 ? "#ffffff0b" : "#c8ff0010"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 180 + i * 42, 420 + i * 35, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  const current = activeWord(t), text = current?.text || "YOUR LYRICS";
  const idx = words.indexOf(current), color = $("color").value, anim = $("anim").value;
  const progress = current ? Math.max(0, Math.min(1, (t - current.start) / Math.max(.05, current.end - current.start))) : 0;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `bold 74px "${$("font").value}"`; ctx.shadowColor = color; ctx.shadowBlur = anim === "glow" ? 45 : 24;
  let scale = anim === "pop" && current ? .82 + .18 * Math.min(1, progress * 5) : 1;
  let shown = text;
  if (anim === "type") shown = text.slice(0, Math.max(1, Math.ceil(text.length * progress)));
  ctx.save(); ctx.translate(W / 2, H * .51); ctx.scale(scale, scale);
  if (anim === "slide") ctx.translate(0, 100 * (1 - progress));
  ctx.lineWidth = 5; ctx.strokeStyle = "#080711"; ctx.strokeText(shown.toUpperCase(), 0, 0, 650);
  ctx.fillStyle = color; ctx.fillText(shown.toUpperCase(), 0, 0, 650); ctx.restore(); ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff88"; ctx.font = "20px Arial"; ctx.fillText("LYRIC MOTION STUDIO", W / 2, H * .87);
  ctx.fillStyle = "#ffffff55"; ctx.font = "16px Arial";
  ctx.fillText(current ? `${current.start.toFixed(2)}s · WORD ${idx + 1}/${words.length}` : "UPLOAD YOUR SOUND", W / 2, H * .91);
}
function loop() { draw(media().currentTime || 0); raf = requestAnimationFrame(loop); }
function startLoop() { if (raf === null) loop(); }
function stopLoop() { if (raf !== null) cancelAnimationFrame(raf); raf = null; draw(media().currentTime || 0); }

fileInput.addEventListener("change", () => {
  const f = fileInput.files?.[0]; if (!f) return;
  if (mediaURL) URL.revokeObjectURL(mediaURL);
  mediaURL = URL.createObjectURL(f); $("fileName").textContent = f.name;
  const isVideo = f.type.startsWith("video/");
  audio.style.display = isVideo ? "none" : "block"; video.style.display = isVideo ? "block" : "none";
  if (isVideo) { video.src = mediaURL; audio.removeAttribute("src"); }
  else { audio.src = mediaURL; video.removeAttribute("src"); }
  $("transcribeBtn").disabled = false; setStatus("File siap diproses"); draw(0);
});

async function getTranscriber() {
  if (transcriber) return transcriber;
  setProgress(2, "Memuat model AI Whisper… unduhan pertama bisa besar.");
  transcriber = await pipeline("automatic-speech-recognition", "onnx-community/whisper-tiny", {
    dtype: "q8",
    device: "wasm",
    progress_callback: p => {
      if (p.status === "progress" && p.total) {
        const pct = 5 + (p.progress / 100) * 85;
        setProgress(pct, `Mengunduh model AI: ${Math.round(p.progress)}%`);
      } else if (p.status === "done") setProgress(92, "Model siap, memproses audio…");
    }
  });
  return transcriber;
}
async function decodeAudio(file) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  try {
    const data = await file.arrayBuffer();
    const decoded = await ac.decodeAudioData(data);
    const targetRate = 16000, src = decoded.getChannelData(0);
    const ratio = decoded.sampleRate / targetRate, length = Math.floor(src.length / ratio);
    const out = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const pos = i * ratio, left = Math.floor(pos), frac = pos - left;
      out[i] = src[left] * (1 - frac) + (src[Math.min(left + 1, src.length - 1)] || 0) * frac;
    }
    return { audio: out, sample_rate: targetRate };
  } finally { await ac.close(); }
}
function chunkToWords(chunks, totalDuration) {
  const result = [];
  for (const chunk of chunks || []) {
    const text = (chunk.text || "").trim();
    if (!text) continue;
    const start = Number(chunk.timestamp?.[0] ?? 0);
    const end = Number(chunk.timestamp?.[1] ?? start + 2);
    const tokens = text.split(/\s+/).filter(Boolean);
    tokens.forEach((token, i) => {
      result.push({
        text: token,
        start: start + (end - start) * i / tokens.length,
        end: start + (end - start) * (i + 1) / tokens.length
      });
    });
  }
  if (!result.length) return [];
  return result.map(w => ({ ...w, start: Math.max(0, w.start), end: Math.min(totalDuration || w.end, Math.max(w.start + .08, w.end)) }));
}
$("transcribeBtn").addEventListener("click", async () => {
  const file = fileInput.files?.[0]; if (!file || busy) return;
  if (file.type.startsWith("video/")) {
    alert("Untuk AI transkripsi, upload file audio MP3/WAV/M4A. Video tetap bisa dipakai untuk preview dan export.");
    return;
  }
  busy = true; $("transcribeBtn").disabled = true; setStatus("AI sedang bekerja…");
  try {
    const pipe = await getTranscriber();
    setProgress(92, "Membaca audio dan mengenali ucapan…");
    const input = await decodeAudio(file);
    const output = await pipe(input.audio, {
      sampling_rate: input.sample_rate,
      chunk_length_s: 25,
      stride_length_s: 5,
      return_timestamps: true
    });
    words = chunkToWords(output.chunks, duration());
    if (!words.length && output.text) {
      const tokens = output.text.trim().split(/\s+/).filter(Boolean), d = duration() || tokens.length * .5;
      words = tokens.map((text, i) => ({ text, start: i * d / tokens.length, end: (i + 1) * d / tokens.length }));
    }
    $("lyrics").value = words.map(w => w.text).join(" ");
    renderWords(); hideProgress();
    setStatus(`${words.length} kata terdeteksi · periksa hasil AI`);
  } catch (err) {
    console.error(err); hideProgress(); setStatus("AI gagal dijalankan");
    alert("AI tidak berhasil berjalan di browser ini. Coba Chrome terbaru, audio lebih pendek, atau gunakan timing manual.\n\nDetail: " + (err.message || err));
  } finally { busy = false; $("transcribeBtn").disabled = !fileInput.files?.length; }
});

function renderWords() {
  const box = $("wordList"); box.replaceChildren();
  if (!words.length) { box.innerHTML = '<div class="empty">Belum ada timestamp.</div>'; return; }
  words.forEach((w, i) => {
    const row = document.createElement("div"); row.className = "word-row";
    const text = document.createElement("input"); text.setAttribute("aria-label", "kata"); text.value = w.text;
    const start = document.createElement("input"); start.type = "number"; start.step = ".01"; start.setAttribute("aria-label", "mulai"); start.value = w.start.toFixed(2);
    const end = document.createElement("input"); end.type = "number"; end.step = ".01"; end.setAttribute("aria-label", "akhir"); end.value = w.end.toFixed(2);
    text.addEventListener("change", () => { w.text = text.value; draw(media().currentTime || 0); });
    start.addEventListener("change", () => { w.start = Math.max(0, Number(start.value)); draw(media().currentTime || 0); });
    end.addEventListener("change", () => { w.end = Math.max(w.start + .05, Number(end.value)); draw(media().currentTime || 0); });
    row.append(text, start, end); box.append(row);
  });
}
$("applyText").addEventListener("click", () => {
  const tokens = $("lyrics").value.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) { alert("Tempel lirik dulu."); return; }
  const d = duration() || tokens.length * .45;
  words = tokens.map((text, i) => ({ text, start: i * d / tokens.length, end: (i + 1) * d / tokens.length }));
  renderWords(); setStatus("Timing awal dibuat merata. Sesuaikan waktu tiap kata.");
});
$("clearLyrics").addEventListener("click", () => { words = []; $("lyrics").value = ""; renderWords(); draw(0); });
$("playBtn").addEventListener("click", async () => {
  const el = media(); if (!el.src) { alert("Upload media dulu."); return; }
  try { if (el.paused) { await el.play(); startLoop(); } else el.pause(); }
  catch (e) { alert("Tidak bisa memutar media: " + e.message); }
});
[audio, video].forEach(el => {
  el.addEventListener("play", startLoop);
  el.addEventListener("pause", stopLoop);
  el.addEventListener("ended", stopLoop);
  el.addEventListener("timeupdate", () => draw(el.currentTime || 0));
});
["font", "anim", "color", "bg"].forEach(id => $(id).addEventListener("change", () => draw(media().currentTime || 0)));

async function exportVideo() {
  const el = media();
  if (!el.src) throw new Error("Upload media dulu.");
  if (!words.length) throw new Error("Tambahkan lirik dan timing dulu.");
  if (!window.MediaRecorder || !canvas.captureStream) throw new Error("Browser ini belum mendukung perekaman canvas.");
  el.pause(); el.currentTime = 0;
  const stream = canvas.captureStream(30);
  let audioContext, source, destination;
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    source = audioContext.createMediaElementSource(el);
    destination = audioContext.createMediaStreamDestination();
    source.connect(destination); source.connect(audioContext.destination);
    destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
    const types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const mimeType = types.find(t => MediaRecorder.isTypeSupported(t)) || "";
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 5000000 } : undefined);
    const chunks = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise((resolve, reject) => {
      recorder.onerror = e => reject(e.error || new Error("Perekaman gagal."));
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
    });
    await audioContext.resume();
    recorder.start(1000);
    await el.play(); startLoop();
    await new Promise(resolve => { el.addEventListener("ended", resolve, { once: true }); });
    recorder.stop(); stopLoop();
    const blob = await stopped;
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = "lyric-motion-video.webm"; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } finally {
    stream.getTracks().forEach(t => t.stop());
    try { source?.disconnect(); } catch {}
    if (audioContext) await audioContext.close();
  }
}
$("exportBtn").addEventListener("click", async () => {
  const btn = $("exportBtn"); btn.disabled = true; btn.textContent = "Merekam…";
  setStatus("Sedang merekam video. Jangan tutup tab atau kunci layar.");
  try { await exportVideo(); setStatus("Video WebM berhasil dibuat."); }
  catch (e) { console.error(e); setStatus("Export gagal"); alert(e.message || e); }
  finally { btn.disabled = false; btn.textContent = "⬇ Export video"; }
});

draw(0);

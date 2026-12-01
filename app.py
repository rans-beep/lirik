import os, uuid, shutil, subprocess, tempfile
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from openai import OpenAI

ROOT = Path(__file__).parent
WORK = ROOT / "work"
WORK.mkdir(exist_ok=True)
app = FastAPI(title="Lyric Motion Studio")
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")

@app.get("/")
def home():
    return FileResponse(ROOT / "static" / "index.html")

def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(p.stderr[-1800:])

@app.post("/api/transcribe")
async def transcribe(file: UploadFile = File(...)):
    key = os.getenv("OPENAI_API_KEY")
    if not key:
        raise HTTPException(503, "OPENAI_API_KEY belum dipasang di server.")
    suffix = Path(file.filename or "audio.mp3").suffix.lower()
    if suffix not in {".mp3",".wav",".m4a",".aac",".ogg",".flac",".mp4",".mov",".webm",".mkv"}:
        raise HTTPException(400, "Format file belum didukung.")
    job = WORK / str(uuid.uuid4())
    job.mkdir()
    source = job / ("source" + suffix)
    audio = job / "audio.mp3"
    try:
        with source.open("wb") as f:
            shutil.copyfileobj(file.file, f)
        if suffix in {".mp4",".mov",".webm",".mkv"}:
            run(["ffmpeg","-y","-i",str(source),"-vn","-ac","1","-ar","16000","-b:a","96k",str(audio)])
        else:
            shutil.copy(source, audio)
        client = OpenAI(api_key=key)
        with audio.open("rb") as f:
            result = client.audio.transcriptions.create(
                model="whisper-1", file=f, response_format="verbose_json",
                timestamp_granularities=["word","segment"]
            )
        words = []
        for w in (getattr(result, "words", None) or []):
            words.append({"text":w.word.strip(), "start":float(w.start), "end":float(w.end)})
        segments = []
        for s in (getattr(result, "segments", None) or []):
            segments.append({"text":s.text.strip(),"start":float(s.start),"end":float(s.end)})
        if not words and segments:
            # Fallback: spread segment text approximately; user can correct timing in editor.
            for s in segments:
                tokens=s["text"].split()
                if not tokens: continue
                dur=max(0.15,s["end"]-s["start"])
                for i,t in enumerate(tokens):
                    a=s["start"]+dur*i/len(tokens)
                    b=s["start"]+dur*(i+1)/len(tokens)
                    words.append({"text":t,"start":a,"end":b})
        return {"words":words,"segments":segments,"note":"Hasil pengenalan suara bisa keliru pada vokal bernyanyi atau musik yang padat. Periksa dan koreksi sebelum export."}
    except Exception as e:
        raise HTTPException(500, f"Gagal memproses audio: {str(e)}")
    finally:
        shutil.rmtree(job, ignore_errors=True)

@app.post("/api/export")
async def export_video(file: UploadFile = File(...)):
    job = WORK / str(uuid.uuid4())
    job.mkdir()
    inp=job/"recording.webm"; out=job/"lyric-motion.mp4"
    try:
        with inp.open("wb") as f: shutil.copyfileobj(file.file,f)
        run(["ffmpeg","-y","-i",str(inp),"-c:v","libx264","-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",str(out)])
        return FileResponse(out, filename="lyric-motion.mp4", media_type="video/mp4", background=None)
    except Exception as e:
        shutil.rmtree(job,ignore_errors=True)
        raise HTTPException(500,f"Export MP4 gagal: {str(e)}")

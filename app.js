import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2';

const $ = id => document.getElementById(id);
const audio=$('audio'), fileInput=$('mediaFile'), transcribeBtn=$('transcribeBtn');
const statusEl=$('status'), lyrics=$('lyrics'), wordList=$('wordList');
const canvas=$('preview'), ctx=canvas.getContext('2d');
let audioUrl=null, asr=null, abortController=null, words=[], raf=0, recorder=null, recordingStream=null;

env.allowLocalModels=false;
env.useBrowserCache=true;

function status(t){statusEl.textContent=t}
function progress(p,t){$('progressWrap').hidden=false;$('progressBar').style.width=Math.max(0,Math.min(100,p))+'%';$('progressText').textContent=t}
function hideProgress(){$('progressWrap').hidden=true}

fileInput.addEventListener('change',()=>{
  const file=fileInput.files?.[0]; if(!file)return;
  if(audioUrl)URL.revokeObjectURL(audioUrl);
  audioUrl=URL.createObjectURL(file);audio.src=audioUrl;
  $('fileName').textContent=file.name;transcribeBtn.disabled=false;
  status('Audio siap · '+formatTime(0)+' / '+formatTime(0));
  audio.onloadedmetadata=()=>status('Audio siap · durasi '+formatTime(audio.duration));
  draw(performance.now());
});

function formatTime(s){if(!Number.isFinite(s))return '00:00.0';return `${String(Math.floor(s/60)).padStart(2,'0')}:${(s%60).toFixed(1).padStart(4,'0')}`}
function tokenize(text){return text.match(/[^\s]+/g)||[]}
function makeWordsFromChunks(chunks){
  const result=[];
  for(const chunk of chunks||[]){
    const text=(chunk.text||'').trim();if(!text)continue;
    const tokens=tokenize(text);if(!tokens.length)continue;
    let start=chunk.timestamp?.[0]??0,end=chunk.timestamp?.[1]??(start+tokens.length*.35);
    if(end==null||!Number.isFinite(end))end=start+tokens.length*.35;
    const duration=Math.max(.12,end-start),weights=tokens.map(w=>Math.max(1,w.length*.72)),sum=weights.reduce((a,b)=>a+b,0);
    let cursor=start;
    tokens.forEach((word,i)=>{const d=duration*weights[i]/sum;result.push({text:word,start:cursor,end:cursor+d});cursor+=d});
  }
  return result;
}
function renderWords(){
  $('wordCount').textContent=words.length+' kata';
  if(!words.length){wordList.innerHTML='<div class="empty">Belum ada timestamp.</div>';return}
  wordList.replaceChildren();
  words.forEach((w,i)=>{
    const row=document.createElement('div');row.className='word-row';
    const label=document.createElement('b');label.textContent=w.text;
    const s=document.createElement('input');s.type='number';s.step='.05';s.min='0';s.value=w.start.toFixed(2);s.setAttribute('aria-label','Waktu mulai '+w.text);
    const e=document.createElement('input');e.type='number';e.step='.05';e.min='0';e.value=w.end.toFixed(2);e.setAttribute('aria-label','Waktu selesai '+w.text);
    s.addEventListener('change',()=>{w.start=Math.max(0,Number(s.value)||0);if(w.end<w.start)w.end=w.start+.08;renderWords()});
    e.addEventListener('change',()=>{w.end=Math.max(w.start+.04,Number(e.value)||w.start+.08);renderWords()});
    const del=document.createElement('button');del.textContent='×';del.title='Hapus kata';del.onclick=()=>{words.splice(i,1);renderWords()};
    row.append(label,s,e,del);wordList.append(row);
  });
}

transcribeBtn.addEventListener('click',async()=>{
  if(!audio.src)return;
  transcribeBtn.disabled=true;$('stopAiBtn').disabled=false;
  abortController=new AbortController();
  try{
    status('Menyiapkan model Whisper…');
    if(!asr){
      asr=await pipeline('automatic-speech-recognition','onnx-community/whisper-tiny',{dtype:'q8',progress_callback:p=>{
        if(p.status==='progress'&&p.total)progress(p.progress||0,`Mengunduh model: ${Math.round(p.progress||0)}%`);
        else if(p.status==='ready')progress(100,'Model siap');
        else if(p.status==='downloading')progress(0,'Mengunduh model AI…');
      }});
    }
    progress(0,'Membaca audio dan menjalankan AI…');status('AI sedang mendengarkan audio…');
    const blob=await fetch(audio.src).then(r=>r.blob());
    const buffer=await blob.arrayBuffer();
    const decoded=await decodeAudio(buffer);
    // Resample mono 16 kHz for Whisper.
    const mono=toMono(decoded,16000);
    const output=await asr(mono,{return_timestamps:true,chunk_length_s:20,stride_length_s:4,language:'indonesian',task:'transcribe'});
    const text=(output.text||'').trim();
    lyrics.value=text;
    words=makeWordsFromChunks(output.chunks||[]);
    if(!words.length)words=spreadText(text,audio.duration||1);
    renderWords();hideProgress();
    status(words.length?`Selesai · ${words.length} kata terdeteksi`:'Teks terdeteksi, timing perlu dibuat manual');
  }catch(err){
    console.error(err);hideProgress();
    status('Gagal memproses: '+(err?.message||'coba lagi atau gunakan browser terbaru'));
  }finally{transcribeBtn.disabled=false;$('stopAiBtn').disabled=true;abortController=null}
});
$('stopAiBtn').addEventListener('click',()=>{status('Permintaan berhenti. Jika proses model sedang berjalan, tunggu sampai selesai.');});

async function decodeAudio(arrayBuffer){
  const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
  try{return await ac.decodeAudioData(arrayBuffer.slice(0))}finally{await ac.close()}
}
function toMono(buffer,targetRate){
  const channels=[];for(let c=0;c<buffer.numberOfChannels;c++)channels.push(buffer.getChannelData(c));
  const len=buffer.length,mono=new Float32Array(len);
  for(let i=0;i<len;i++){let v=0;for(const ch of channels)v+=ch[i];mono[i]=v/channels.length}
  if(buffer.sampleRate===targetRate)return mono;
  const outLen=Math.floor(len*targetRate/buffer.sampleRate),out=new Float32Array(outLen),ratio=buffer.sampleRate/targetRate;
  for(let i=0;i<outLen;i++){const pos=i*ratio,idx=Math.floor(pos),frac=pos-idx;out[i]=(mono[idx]||0)*(1-frac)+(mono[Math.min(idx+1,len-1)]||0)*frac}
  return out;
}
function spreadText(text,duration){
  const t=tokenize(text),step=(duration||t.length*.4)/Math.max(1,t.length);
  return t.map((word,i)=>({text:word,start:i*step,end:(i+1)*step}));
}
$('applyText').addEventListener('click',()=>{
  const text=lyrics.value.trim();if(!text)return;
  // Evenly distribute typed words over the audio duration as a starter timing.
  words=spreadText(text,audio.duration||Math.max(1,tokenize(text).length*.4));
  renderWords();status('Timing awal dibuat merata. Sesuaikan timestamp agar tepat.');
});
$('clearLyrics').addEventListener('click',()=>{lyrics.value='';words=[];renderWords();status('Lirik dihapus')});
lyrics.addEventListener('input',()=>{});

function currentWord(time){return words.findIndex(w=>time>=w.start&&time<=w.end)}
function draw(now=0){
  const W=canvas.width,H=canvas.height,t=audio.currentTime||0;
  const bg=$('bg').value;
  let grad=ctx.createLinearGradient(0,0,W,H);
  if(bg==='purple'){grad.addColorStop(0,'#241044');grad.addColorStop(.55,'#100d24');grad.addColorStop(1,'#05040c')}
  else if(bg==='black'){grad.addColorStop(0,'#080808');grad.addColorStop(1,'#000')}
  else{grad.addColorStop(0,'#1d1533');grad.addColorStop(.55,'#090812');grad.addColorStop(1,'#030208')}
  ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  // Soft ambient light.
  const glow=ctx.createRadialGradient(W*.5,H*.43,20,W*.5,H*.43,500);glow.addColorStop(0,'#9b6cff20');glow.addColorStop(1,'#9b6cff00');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffffff55';ctx.font='500 18px Arial';ctx.textAlign='center';ctx.fillText('LYRIC MOTION STUDIO',W/2,100);
  ctx.fillStyle='#c8ff0088';ctx.fillRect(W*.42,H*.72,W*.16,3);
  const idx=currentWord(t),active=idx>=0?words[idx]:null;
  const prev=idx>0?words[idx-1]:null,next=idx>=0?words[idx+1]:null;
  const color=$('color').value,font=$('font').value,anim=$('anim').value;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold 58px "${font}", sans-serif`;
  if(prev){ctx.globalAlpha=.32;ctx.fillStyle='#fff';fitText(prev.text,W*.84,ctx,prev.text,58);ctx.fillText(prev.text,W/2,H*.43)}
  if(active){
    let p=Math.max(0,Math.min(1,(t-active.start)/Math.max(.05,active.end-active.start)));
    let scale=1;
    if(anim==='pop')scale=1+Math.sin(Math.min(1,p)*Math.PI)*.12;
    ctx.save();ctx.translate(W/2,H*.5);ctx.scale(scale,scale);
    ctx.globalAlpha=1;ctx.fillStyle=color;
    if(anim==='glow'){ctx.shadowColor=color;ctx.shadowBlur=38}
    if(anim==='slide')ctx.translate(0,(1-p)*45);
    let shown=active.text;
    if(anim==='type')shown=active.text.slice(0,Math.max(1,Math.ceil(active.text.length*p)));
    fitText(shown,W*.84,ctx,shown,58);ctx.fillText(shown,0,0);ctx.restore();
  }else{
    ctx.globalAlpha=.85;ctx.fillStyle='#ffffff';ctx.font='bold 36px Arial';ctx.fillText(words.length?'♪':'UPLOAD A TRACK',W/2,H*.5);
    ctx.globalAlpha=.5;ctx.font='22px Arial';ctx.fillText(words.length?'Play audio to preview lyrics':'AI LYRIC MOTION',W/2,H*.55);
  }
  if(next){ctx.globalAlpha=.32;ctx.fillStyle='#fff';ctx.font=`bold 38px "${font}", sans-serif`;fitText(next.text,W*.84,ctx,next.text,38);ctx.fillText(next.text,W/2,H*.58)}
  ctx.globalAlpha=1;ctx.fillStyle='#ffffff55';ctx.font='18px Arial';ctx.fillText('WORD SYNC  •  '+formatTime(t),W/2,H*.91);
  if(audio&&!audio.paused&& !recordingStream)raf=requestAnimationFrame(draw);
}
function fitText(text,maxWidth,context,str,size){let f=size;while(context.measureText(str).width>maxWidth&&f>20){f-=2;context.font=`bold ${f}px "${$('font').value}", sans-serif`}}
audio.addEventListener('play',()=>{cancelAnimationFrame(raf);draw()});
audio.addEventListener('pause',()=>{cancelAnimationFrame(raf);draw()});
audio.addEventListener('timeupdate',()=>{if(audio.paused)draw()});
['font','anim','color','bg'].forEach(id=>$(id).addEventListener('change',()=>draw()));

$('playBtn').addEventListener('click',async()=>{
  if(!audio.src){status('Upload audio dulu');return}
  if(audio.paused){try{await audio.play();$('playBtn').textContent='Ⅱ Pause preview'}catch(e){status('Browser tidak dapat memutar audio')}}else{audio.pause();$('playBtn').textContent='▶ Preview sync'}
});
audio.addEventListener('pause',()=>$('playBtn').textContent='▶ Preview sync');
audio.addEventListener('play',()=>$('playBtn').textContent='Ⅱ Pause preview');

$('exportBtn').addEventListener('click',async()=>{
  if(!audio.src){status('Upload audio dulu');return}
  if(!words.length){status('Buat atau transkripsikan timing lirik dulu');return}
  const capture=canvas.captureStream(30);
  try{
    const audioStream=audio.captureStream?audio.captureStream():null;
    const tracks=[...capture.getVideoTracks(),...(audioStream?.getAudioTracks()||[])];
    if(tracks.length<2){status('Browser tidak mendukung audio capture. Coba Chrome Android terbaru.');return}
    recordingStream=new MediaStream(tracks);
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))||'';
    recorder=new MediaRecorder(recordingStream,mime?{mimeType:mime}:undefined);
    const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    recorder.onstop=()=>{
      const blob=new Blob(chunks,{type:recorder.mimeType||'video/webm'}),url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;a.download='lyric-motion-video.webm';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);recordingStream=null;status('Video selesai diekspor');
    };
    recorder.start(250);audio.currentTime=0;await audio.play();status('Merekam video… jangan pindah aplikasi');
    audio.onended=()=>{if(recorder?.state==='recording')recorder.stop();capture.getTracks().forEach(t=>t.stop());};
  }catch(err){console.error(err);recordingStream=null;status('Export gagal: '+err.message)}
});
draw();

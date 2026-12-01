const $=id=>document.getElementById(id);
const fileInput=$('mediaFile'), audio=$('audio'), video=$('videoSource'), canvas=$('preview'), ctx=canvas.getContext('2d');
let mediaURL=null, words=[], raf=null, audioCtx=null, mediaSource=null, recording=false;
const duration=()=>audio.duration||video.duration||0;
function activeWord(t){return words.find(w=>t>=w.start&&t<=w.end)||words.reduce((p,w)=>w.start<=t?w:p,null)}
function draw(t=0){
 const W=canvas.width,H=canvas.height,bg=$('bg').value;
 let g=ctx.createLinearGradient(0,0,W,H);
 if(bg==='purple'){g.addColorStop(0,'#210d39');g.addColorStop(.55,'#54236c');g.addColorStop(1,'#090812')}
 else if(bg==='black'){g.addColorStop(0,'#000');g.addColorStop(1,'#111')}
 else{g.addColorStop(0,'#10142b');g.addColorStop(.5,'#24133a');g.addColorStop(1,'#070710')}
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 // abstract moving light streaks
 for(let i=0;i<7;i++){ctx.save();ctx.translate(W/2,H/2);ctx.rotate(i*.45+t*.035);ctx.strokeStyle=i%2?'#ffffff0b':'#c8ff0010';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,180+i*42,420+i*35,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
 const current=activeWord(t);let text=current?.text||'YOUR LYRICS';let idx=words.indexOf(current);
 const color=$('color').value,font=$('font').value,anim=$('anim').value;
 let progress=current?Math.max(0,Math.min(1,(t-current.start)/Math.max(.05,current.end-current.start))):0;
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold 74px "${font}"`;ctx.shadowColor=color;ctx.shadowBlur=28;
 let scale=1;
 if(anim==='pop')scale= current?(.82+.18*Math.min(1,progress*5)):1;
 ctx.save();ctx.translate(W/2,H*.51);ctx.scale(scale,scale);
 if(anim==='slide'){ctx.translate(0,100*(1-progress))}
 if(anim==='type'){let n=Math.max(1,Math.ceil(text.length*progress));text=text.slice(0,n)}
 ctx.lineWidth=5;ctx.strokeStyle='#080711';ctx.strokeText(text.toUpperCase(),0,0,650);
 ctx.fillStyle=color;ctx.fillText(text.toUpperCase(),0,0,650);
 ctx.restore();ctx.shadowBlur=0;
 ctx.fillStyle='#ffffff88';ctx.font='20px Arial';ctx.fillText('LYRIC MOTION STUDIO',W/2,H*.87);
 ctx.fillStyle='#ffffff55';ctx.font='16px Arial';ctx.fillText(current?`${(current.start).toFixed(2)}s  ·  WORD ${idx+1}/${words.length}`:'UPLOAD YOUR SOUND',W/2,H*.91);
}
function loop(){let t=audio.src?audio.currentTime:video.currentTime||0;draw(t);raf=requestAnimationFrame(loop)}
function setStatus(s){$('status').textContent=s}
fileInput.onchange=()=>{let f=fileInput.files[0];if(!f)return;if(mediaURL)URL.revokeObjectURL(mediaURL);mediaURL=URL.createObjectURL(f);$('fileName').textContent=f.name;$('transcribeBtn').disabled=false;
 const isVideo=f.type.startsWith('video/');audio.style.display=isVideo?'none':'block';video.style.display=isVideo?'block':'none';
 if(isVideo){video.src=mediaURL;audio.removeAttribute('src')}else{audio.src=mediaURL;video.removeAttribute('src')}
 setStatus('File siap diproses');draw(0)};
$('transcribeBtn').onclick=async()=>{let f=fileInput.files[0];if(!f)return;setStatus('AI sedang mendengarkan…');$('transcribeBtn').disabled=true;
 try{let fd=new FormData();fd.append('file',f);let r=await fetch('/api/transcribe',{method:'POST',body:fd});let d=await r.json();if(!r.ok)throw Error(d.detail||'Transkripsi gagal');words=d.words||[];$('lyrics').value=words.map(w=>w.text).join(' ');renderWords();setStatus(`${words.length} kata terdeteksi · cek akurasi`);alert(d.note||'Selesai')}
 catch(e){setStatus('Gagal');alert(e.message)}finally{$('transcribeBtn').disabled=false}};
function renderWords(){let box=$('wordList');box.innerHTML='';if(!words.length){box.innerHTML='<div class="empty">Belum ada timestamp.</div>';return}
 words.forEach((w,i)=>{let row=document.createElement('div');row.className='word-row';row.innerHTML=`<input aria-label="word" value=""><input aria-label="start" type="number" step=".01"><input aria-label="end" type="number" step=".01">`;let ins=row.querySelectorAll('input');ins[0].value=w.text;ins[1].value=w.start;ins[2].value=w.end;ins[0].onchange=()=>w.text=ins[0].value;ins[1].onchange=()=>w.start=Number(ins[1].value);ins[2].onchange=()=>w.end=Number(ins[2].value);box.append(row)})}
$('applyText').onclick=()=>{let tokens=$('lyrics').value.trim().split(/\s+/).filter(Boolean),d=duration()||tokens.length*.45;words=tokens.map((text,i)=>({text,start:i*d/tokens.length,end:(i+1)*d/tokens.length}));renderWords();setStatus('Timestamp perkiraan dibuat merata. Geser waktunya agar tepat.')};
$('clearLyrics').onclick=()=>{words=[];$('lyrics').value='';renderWords();draw(0)};
$('playBtn').onclick=()=>{let el=audio.src?audio:video;if(!el.src){alert('Upload media dulu');return}if(el.paused){el.play();if(!raf)loop()}else el.pause()};
[audio,video].forEach(el=>{el.onplay=()=>{if(!raf)loop()};el.onpause=()=>{cancelAnimationFrame(raf);raf=null;draw(el.currentTime||0)};el.ontimeupdate=()=>draw(el.currentTime||0)});
['font','anim','color','bg'].forEach(id=>$(id).onchange=()=>draw(audio.currentTime||video.currentTime||0));
async function recordCanvas(){
 const el=audio.src?audio:video;if(!el.src)throw Error('Upload media dulu');if(!words.length)throw Error('Belum ada lirik bertimestamp');
 el.pause();el.currentTime=0;
 const stream=canvas.captureStream(30);
 audioCtx=new (window.AudioContext||window.webkitAudioContext)();
 mediaSource=audioCtx.createMediaElementSource(el);const dest=audioCtx.createMediaStreamDestination();mediaSource.connect(dest);mediaSource.connect(audioCtx.destination);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
 let mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')?'video/webm;codecs=vp9,opus':'video/webm';
 let rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000});let chunks=[];
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 let done=new Promise(resolve=>rec.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'})));
 await audioCtx.resume();rec.start();await el.play();recording=true;loop();
 await new Promise(resolve=>{el.onended=resolve});
 rec.stop();recording=false;cancelAnimationFrame(raf);raf=null;await done;stream.getTracks().forEach(t=>t.stop());mediaSource.disconnect();await audioCtx.close();return new Blob(chunks,{type:'video/webm'});
}
$('exportBtn').onclick=async()=>{let b=$('exportBtn');b.disabled=true;b.textContent='Rendering…';setStatus('Rekam preview berlangsung. Jangan tutup halaman.');
 try{let blob=await recordCanvas();setStatus('Mengonversi ke MP4…');let fd=new FormData();fd.append('file',blob,'recording.webm');let r=await fetch('/api/export',{method:'POST',body:fd});if(!r.ok){let x=await r.json();throw Error(x.detail||'Export gagal')}let mp4=await r.blob();let url=URL.createObjectURL(mp4);let a=document.createElement('a');a.href=url;a.download='lyric-motion.mp4';a.click();setStatus('MP4 siap diunduh')}
 catch(e){alert(e.message);setStatus('Export gagal')}finally{b.disabled=false;b.textContent='⬇ Export MP4'}};
draw(0);

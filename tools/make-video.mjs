/* Makes the DUMMY hero video (assets/video/success-loop.mp4 + poster). Replace the mp4 with your own footage later.
   Scene: a results board - bars rising, score badges popping, confetti. Needs Playwright + ffmpeg (dev only). */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = '/tmp/epsilon-frames'; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
const W = 1280, H = 720, FPS = 24, DUR = 8, N = FPS * DUR;
const html = `<body style="margin:0;background:#0b1235"><canvas id=c width=${W} height=${H}></canvas><script>
const c=document.getElementById('c'),x=c.getContext('2d');
let s=7;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};
const conf=[...Array(70)].map(()=>({x:rnd()*${W},y0:rnd()*${H},v:60+rnd()*140,w:6+rnd()*10,h:10+rnd()*14,r:rnd()*6,c:['#F04F0C','#F5AE1E','#3AA0FA','#ffffff'][Math.floor(rnd()*4)],ph:rnd()*6}));
const ease=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
window.draw=t=>{
 const g=x.createLinearGradient(0,0,${W},${H});g.addColorStop(0,'#0b1235');g.addColorStop(1,'#17329E');x.fillStyle=g;x.fillRect(0,0,${W},${H});
 x.strokeStyle='rgba(255,255,255,.07)';x.lineWidth=2;for(let i=0;i<${W};i+=64){x.beginPath();x.moveTo(i,0);x.lineTo(i,${H});x.stroke()}for(let j=0;j<${H};j+=64){x.beginPath();x.moveTo(0,j);x.lineTo(${W},j);x.stroke()}
 const vals=[.38,.52,.47,.7,.64,.86,.95],bw=90,gap=38,x0=(${W}-(7*bw+6*gap))/2+130,base=600;
 vals.forEach((v,i)=>{const p=ease((t-.4-i*.35)/1.6),h=v*430*p,X=x0+i*(bw+gap);
  const gr=x.createLinearGradient(0,base-h,0,base);gr.addColorStop(0,i==6?'#F5AE1E':'#3AA0FA');gr.addColorStop(1,i==6?'#F04F0C':'#17329E');x.fillStyle=gr;x.fillRect(X,base-h,bw,h);
  if(p>.9){const k=ease((t-.4-i*.35-1.4)/.5);x.save();x.globalAlpha=k;x.fillStyle='#fff';x.font='700 30px Georgia';x.textAlign='center';x.fillText(Math.round(v*100)+'%',X+bw/2,base-h-16);x.restore()}});
 x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=4;x.beginPath();x.moveTo(x0-40,base+2);x.lineTo(x0+7*(bw+gap),base+2);x.stroke();
 const b=ease((t-3.2)/.7);x.save();x.translate(250,300);x.scale(.4+.6*b,.4+.6*b);x.globalAlpha=b;x.fillStyle='#F5AE1E';x.beginPath();x.arc(0,0,110,0,7);x.fill();x.fillStyle='#F04F0C';x.beginPath();x.arc(0,0,86,0,7);x.fill();x.fillStyle='#fff';x.font='italic 700 120px Georgia';x.textAlign='center';x.fillText('A+',0,40);x.restore();
 if(t>3.4){conf.forEach(f=>{const tt=t-3.4,y=(f.y0+f.v*tt)%(${H}+40)-20;x.save();x.globalAlpha=Math.min(1,(tt)/.5)*.9;x.translate(f.x+Math.sin(tt*2+f.ph)*24,y);x.rotate(f.r+tt*2);x.fillStyle=f.c;x.fillRect(-f.w/2,-f.h/2,f.w,f.h);x.restore()})}
 const fade=Math.min(ease(t/.6),1-ease((t-7.3)/.7));x.fillStyle='rgba(11,18,53,'+(1-fade)+')';x.fillRect(0,0,${W},${H});
};</script></body>`;
fs.writeFileSync(tmp + '/f.html', html);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H } });
await p.goto('file://' + tmp + '/f.html');
for (let i = 0; i < N; i++) {
  await p.evaluate(t => window.draw(t), i / FPS);
  await p.screenshot({ path: `${tmp}/f${String(i).padStart(4, '0')}.png` });
}
await b.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', tmp + '/f%04d.png', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', root + '/assets/video/success-loop.mp4']);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp + '/f0140.png', '-vf', 'scale=960:-1', '-q:v', '5', root + '/assets/img/hero-poster.jpg']);
console.log('video', (fs.statSync(root + '/assets/video/success-loop.mp4').size / 1024).toFixed(0) + ' KB');

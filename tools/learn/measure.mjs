// 3. 앱의 화면 분석 코드로 화면마다 수평선, 솟은 것, 빈 곳, 대칭을 잰다
import fs from 'node:fs'; import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {read} from '../../brain/detect/lines.js'; import {scan,COLS,ROWS} from '../../brain/detect/scan.js';
const L=JSON.parse(fs.readFileSync('raw.json'));
if(isMainThread){let out=[],n=0;for(let k=0;k<4;k++)new Worker(new URL(import.meta.url),{workerData:k}).on('message',m=>{out.push(...m);if(++n===4){fs.writeFileSync('feat.json',JSON.stringify(out));console.log(out.length)}})}
else{const fd=fs.openSync('raw.bin'),o=[];
for(let i=workerData;i<L.length;i+=4){const e=L[i],get=([w,h,p])=>{const b=Buffer.alloc(w*h*4);fs.readSync(fd,b,0,b.length,p);return b};
 const c=read(get(e.p[0]),e.p[0][0],e.p[0][1],true),l=read(get(e.p[1]),e.p[1][0],e.p[1][1],false),s=scan(c);
 // 가장자리 세기의 격자와 무게중심
 const G=new Array(12*12).fill(0);let M=0;for(let y=0;y<c.h;y++)for(let x=0;x<c.w;x++){const v=Math.min(40,c.m[y*c.w+x]);G[(y*12/c.h|0)*12+(x*12/c.w|0)]+=v/(c.w*c.h/144)}
 o.push({f:e.f,box:e.box,sc:e.sc,ar:c.w/c.h,H:l.horizon,top:l.top,ctop:c.top,point:s.point,mirror:s.mirror,frame:s.frame,calm:s.calm.map(v=>+v.toFixed(2)),G:G.map(v=>+v.toFixed(1)),roll:c.roll,vert:c.vert,lines:s.lines.slice(0,6)})}
parentPort.postMessage(o)}

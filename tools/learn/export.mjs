// 5. 배운 숫자를 brain/guide/learned.js로 옮긴다
import fs from 'node:fs';const M=JSON.parse(fs.readFileSync('model.json')),r=(v)=>+v.toFixed(3);
// 표준화를 풀어 원래 값에 바로 곱하는 숫자로 바꾼다
const flat=([m,s,W])=>[0,1,2].map(k=>[r(W[0][k]-m.reduce((t,v,i)=>t+v/s[i]*W[i+1][k],0)),...m.map((_,i)=>r(W[i+1][k]/s[i]))]);
fs.writeFileSync('../../brain/guide/learned.js','// 좋은 사진에서 배운 숫자 (docs/learning.md). 손으로 고치지 않는다\nexport const W = '+JSON.stringify({horizon:flat(M.horizon),tall:flat(M.tall)}).replace(/\],\[/g,'],\n [').replace('"tall"','\n"tall"')+';\n');

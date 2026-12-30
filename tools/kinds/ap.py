# 시험 사진에서 이름별 AP(맞힌 정도 0~1)와 상자가 얼마나 딱 맞는지
import sys; sys.path.insert(0,'py')
import json,glob,numpy as np
from groups import G
K=list(G); T=json.load(open('truth.json'))
def iou(r,b):
    a=max(0,min(r[0]+r[2],b[3])-max(r[0],b[1])); c=max(0,min(r[1]+r[3],b[4])-max(r[1],b[2])); return a*c/(r[2]*r[3]+(b[3]-b[1])*(b[4]-b[2])-a*c+1e-9)
def score(pat):
    D={}
    for f in glob.glob(pat): D.update(json.load(open(f)))
    res={}; ious=[]
    for g,k in enumerate(K):
        rows=[]; n=0; used={}
        for i in D:
            t=[b for b in T[i] if b[0]==k]; n+=sum(1 for b in t if not b[5] and (b[3]-b[1])*(b[4]-b[2])>.01)
            for r in D[i]:
                if int(r[5])==g: rows.append((r[4],i,r))
        rows.sort(key=lambda r:-r[0]); tp=fp=0; pr=[]
        for s,i,r in rows:
            t=[b for b in T[i] if b[0]==k]; o=[iou(r,b) for b in t]
            grp=[1 if t[j][5] and r[0]>=t[j][1]-.1 and r[1]>=t[j][2]-.1 and r[0]+r[2]<=t[j][3]+.1 and r[1]+r[3]<=t[j][4]+.1 else 0 for j in range(len(t))]
            j=int(np.argmax(o)) if o else -1
            if o and o[j]>=.5 and (i,j) not in used:
                used[(i,j)]=1
                if not t[j][5]: ious.append(o[j]) if s>.25 else None
                if (t[j][3]-t[j][1])*(t[j][4]-t[j][2])>.01 and not t[j][5]: tp+=1
                else: continue
            elif any(grp) or (o and max(o)>=.5): continue
            else: fp+=1
            pr.append((tp/max(n,1),tp/(tp+fp)))
        ap=0
        for q in np.linspace(0,1,21): ap+=max([p for r,p in pr if r>=q],default=0)/21
        res[k]=(ap,n)
    return res,ious
R=[score(p) for p in sys.argv[1:]]
for k in K: print(f'{k:12}{R[0][0][k][1]:5}',*[f'{r[0][k][0]:.2f}' for r in R])
print('평균',*[round(float(np.mean([v[0] for v in r[0].values() if v[1]>=8])),3) for r in R],'| 상자 겹침',*[f'{np.mean(r[1]):.3f}({len(r[1])})' for r in R])

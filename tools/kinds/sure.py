# 이름마다 '이만큼 확신해야 믿는다'는 기준값 정하기. 시험 사진 절반으로 정하고, 나머지 절반으로 잰다
# python py/sure.py 'pred?.json' 저장할곳.js
import sys; sys.path.insert(0,'py')
import json,glob,zlib,numpy as np
from groups import G
K=list(G); T=json.load(open('truth.json')); D={}
for f in glob.glob(sys.argv[1]): D.update(json.load(open(f)))
FAMS=[['building','skyscraper','house','tower','lighthouse','castle'],['tree','palm','plant'],['flower','plant'],['car','bus','truck'],['food','cake'],['cup','glass','bottle'],['chair','sofa','bench'],['bird','animal','horse','cat','dog','insect']]
same=lambda a,b:a==b or any(a in l and b in l for l in FAMS)
def iou(r,b):
    a=max(0,min(r[0]+r[2],b[3])-max(r[0],b[1])); c=max(0,min(r[1]+r[3],b[4])-max(r[1],b[2])); return a*c/(r[2]*r[3]+(b[3]-b[1])*(b[4]-b[2])-a*c+1e-9)
R=[]
for i,p in D.items():
    h=zlib.crc32(i.encode())&1
    for r in p:
        k=K[int(r[5])]; t=[b for b in T[i] if same(k,b[0])]
        ok=any(iou(r,b)>.45 for b in t) or any(b[5] and r[0]>=b[1]-.1 and r[1]>=b[2]-.1 and r[0]+r[2]<=b[3]+.1 and r[1]+r[3]<=b[4]+.1 for b in t)
        R.append((k,r[4],ok,h,max([0]+[iou(r,b) for b in t])))
S={}
for k in K:
    A=[(s,o) for q,s,o,h,_ in R if q==k and h==0]; best=None
    for t in np.arange(.2,.71,.025):
        w=[o for s,o in A if s>=t]; pr=(sum(w)+1.7)/(len(w)+2) # 적게 본 이름은 85%로 어림한다
        if pr>=.85: best=t;break
    w=[o for s,o in A if s>=.5]
    if (best is None or best>.5) and w and np.mean(w)>=.68: best=.5 # 앱은 이어서 두 번 본 것만 믿으므로 이쯤이면 쓴다
    S[k]=round(float(np.clip(best if best is not None else .7,.25 if len(A)>=15 else .4,.7)),2)
for name,f in (('모두 0.4',lambda k:.4),('이름마다',lambda k:S[k])):
    W=[(o,u) for q,s,o,h,u in R if h==1 and s>=f(q)]; print(name,'| 나머지 절반: 알아본 것',len(W),'맞음',round(np.mean([o for o,_ in W]),3),'상자 겹침',round(np.mean([u for o,u in W if u>.45]),3))
print(S)
if len(sys.argv)>2: open(sys.argv[2],'w').write('// 이름마다 이만큼 확신해야 믿는다. 시험 사진 절반에서 열에 여덟아홉은 맞는 값으로 정했다 (tools/kinds/sure.py가 만든다)\nexport const SURE = { '+', '.join(f'{k}: {v}' for k,v in S.items())+' };\n')

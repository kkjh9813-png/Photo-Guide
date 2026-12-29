# 4. 어긋난 화면에서 원래 자리를 맞히게 학습하고, 학습에 쓰지 않은 사진으로 다섯 번 나눠 시험한다
import json,numpy as np
A=json.load(open('feat.json')); rng=np.random.default_rng(0)
CO,RO=12,16
def reg(f,y1,y2,x1=0,x2=1):
    c=np.array(f['calm']).reshape(RO,CO); g=np.array(f['G']).reshape(12,12)
    a=c[int(round(y1*RO)):max(int(round(y1*RO))+1,int(round(y2*RO))),int(round(x1*CO)):max(int(round(x1*CO))+1,int(round(x2*CO)))]
    b=g[int(round(y1*12)):max(int(round(y1*12))+1,int(round(y2*12))),int(round(x1*12)):max(int(round(x1*12))+1,int(round(x2*12)))]
    return a.mean(),np.log1p(b.mean())
def fit(X,Y,l2=.02,it=1500):
    m,s=X.mean(0),X.std(0)+1e-6; Z=np.c_[np.ones(len(X)),(X-m)/s]; K=Y.max()+1; W=np.zeros((Z.shape[1],K)); T=np.eye(K)[Y]
    for _ in range(it):
        P=np.exp(Z@W); P/=P.sum(1,keepdims=True); g=Z.T@(P-T)/len(X)+l2*np.r_[np.zeros((1,K)),W[1:]]; W-=.5*g
    return m,s,W
def pred(M,X): m,s,W=M; P=np.exp(np.c_[np.ones(len(X)),(X-m)/s]@W); return P/P.sum(1,keepdims=True)
def cv(X,Y,name,cls,base):
    idx=rng.permutation(len(X)); hit=np.zeros(len(X)); ll=0
    for k in range(5):
        te=idx[k::5]; tr=np.setdiff1d(idx,te); P=pred(fit(X[tr],Y[tr]),X[te]); hit[te]=P.argmax(1)==Y[te]; ll-=np.log(P[np.arange(len(te)),Y[te]]+1e-9).sum()
    pr=np.bincount(Y)/len(Y); print(f'{name}: {len(Y)}장 분포 {dict(zip(cls,np.bincount(Y)))} | 늘 가장 흔한 것 {pr.max():.2f} | 지금 규칙 {base:.2f} | 학습 {hit.mean():.2f} | 손실 {ll/len(Y):.3f} vs 기본 {-(pr*np.log(pr)).sum():.3f}')
    return fit(X,Y)
G={}
for f in A: G.setdefault(f['f'],[]).append(f)
for g in G.values(): g.sort(key=lambda f:(f['box'][2]-f['box'][0])*(f['box'][3]-f['box'][1]),reverse=True)
def cvg(X,Y,g,name,cls,base):
    u=np.unique(g); rng.shuffle(u); P=np.zeros((len(X),Y.max()+1))
    w=1
    for k in range(5):
        te=np.isin(g,u[k::5]); P[te]=pred(fit(X[~te],Y[~te]),X[te])
    pr=np.bincount(Y)/len(Y); hit=P.argmax(1)==Y
    print(f'\n{name}: 사진 {len(u)}장, 화면 {len(Y)} | 분포 {dict(zip(cls,np.round(pr,2)))} | 가장 흔한 것 {pr.max():.3f} | 지금 규칙 {np.mean(base==Y):.3f} | 학습 {hit.mean():.3f}')
    for t in(.5,.6,.7): m=P.max(1)>t; print(f'   확신 {t}+: {m.mean():.2f}에서 맞힘 {hit[m].mean():.3f}, 그때 지금 규칙 {np.mean(base[m]==Y[m]):.3f}')
    return fit(X,Y),P
OUT={}
# A 수평선: 자른 화면에서 원래 높이 맞히기
X=[];Y=[];g=[];b=[]
for f,L in G.items():
    H=L[0]['H']
    if L[0]['sc'] not in('land','view','city') or not H or H['sure']<.5 or not .12<H['y']<.88: continue
    y0=0 if H['y']<.42 else 1 if H['y']<.58 else 2
    for c in L[1:]:
        h=c['H']; bx=c['box']
        if not h or h['sure']<.45 or abs(bx[1]+h['y']*(bx[3]-bx[1])-H['y'])>.04: continue
        y=h['y']; 
        if not .1<y<.9: continue
        ca,ga=reg(c,0,y); cb,gb=reg(c,y,1); t=c['top'] or c['ctop']
        X.append([y,ca,cb,ga,gb,1 if t else 0]); Y.append(y0); g.append(f); b.append(0 if y<.5 else 2)
X,Y,g,b=map(np.array,(X,Y,g,b)); NA=['지금 높이','위 빈 곳','아래 빈 곳','위 무늬','아래 무늬','솟은 것']
MA,PA=cvg(X,Y,g,'수평선 높이',['위','가운데','아래'],b)
for n,w in zip(['bias']+NA,MA[2]): print('  ',n,np.round(w,2))
OUT['horizon']=[a.tolist() for a in MA]
# B 솟은 것을 가운데 둘지 옆에 둘지, 왼쪽인지 오른쪽인지
X=[];Y=[];g=[];b=[]
for f,L in G.items():
    t0=L[0]['ctop']
    if L[0]['sc'] not in('land','view','city') or not t0 or t0['edge']: continue
    y0=1 if abs(t0['cx']-.5)<.09 else 0 if t0['cx']<.5 else 2
    for c in L[1:]:
        t=c['ctop']; bx=c['box']
        if not t or t['edge'] or abs(bx[0]+t['cx']*(bx[2]-bx[0])-t0['cx'])>.05: continue
        w=t['right']-t['left']; mi=c['mirror']; s=mi['sure'] if mi and abs(mi['x']-t['cx'])<.12 else .4
        l=reg(c,.3,1,0,max(.1,t['left'])); r=reg(c,.3,1,min(.9,t['right']),1)
        X.append([t['cx'],abs(t['cx']-.5),w,t['bottom']-t['top'],s,l[1]-r[1],abs(l[1]-r[1]),l[0]-r[0],c['sc']=='city']); Y.append(y0); g.append(f); b.append(1 if w>.45 else 0 if t['cx']<.5 else 2)
X,Y,g,b=map(np.array,(np.array(X,float),Y,g,b)); NB=['지금 x','가운데에서 거리','너비','높이','대칭','좌우 무늬','좌우 무늬차','좌우 빈곳','건물']
MB,PB=cvg(X,Y,g,'솟은 것 좌우',['왼쪽','가운데','오른쪽'],b)
for n,w in zip(['bias']+NB,MB[2]): print('  ',n,np.round(w,2))
OUT['tall']=[a.tolist() for a in MB]
json.dump(OUT,open('model.json','w'))

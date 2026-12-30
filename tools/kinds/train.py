import sys; sys.path.insert(0,'py')
import json,torch,numpy as np,time,random,torch.nn.functional as F
from ssd import SSD
from groups import G
torch.set_num_threads(4); torch.manual_seed(1); random.seed(1); np.random.seed(1)
K=list(G); EP=int(sys.argv[1]); LR=float(sys.argv[2]); OUT=sys.argv[3]; LIM=int(sys.argv[4]) if len(sys.argv)>4 else 10**9
FAMS=[['building','skyscraper','house','tower','lighthouse','castle'],['tree','palm','plant'],['flower','plant'],['car','bus','truck'],['food','cake'],['cup','glass','bottle'],['chair','sofa','bench'],['bird','animal','horse','cat','dog','insect'],['table','shelf']]
REL=np.eye(len(K),dtype=bool)
for l in FAMS:
    for a in l:
        for b in l: REL[K.index(a),K.index(b)]=1
X=np.load('train.npy',mmap_mode='r'); L=json.load(open('train.json')); ids=[i for i,l in enumerate(L) if l and l[0]][:LIM]
m=SSD(); own=m.own.numpy(); nG=len(K); cnt=np.zeros(nG)
for i in ids:
    for g in {b[0] for b in L[i][0]}: cnt[g]+=1
gw=np.clip((250/np.maximum(cnt,20))**.5,.7,2.5)
P={k:torch.nn.Parameter(v.clone()) for k,v in m.named_buffers() if k not in('own','an')}
for k,v in P.items():
    del m._buffers[k]; m.register_parameter(k,v)
heads=[v for k,v in P.items() if k[:2] in('cw','cb','bw','bb') and k[2].isdigit()]; hid={id(v) for v in heads}
opt=torch.optim.Adam([{'params':heads,'lr':LR*3},{'params':[v for v in P.values() if id(v) not in hid],'lr':LR}],eps=1e-4); base=[g['lr'] for g in opt.param_groups]
ema={k:v.detach().clone() for k,v in P.items()}
an=m.an.numpy(); A0,A1,A2,A3=an[:,1]-an[:,3]/2,an[:,0]-an[:,2]/2,an[:,1]+an[:,3]/2,an[:,0]+an[:,2]/2; area=an[:,2]*an[:,3]
C0,C1,C2,C3=[np.clip(v,0,1) for v in(A0,A1,A2,A3)]
idx=[torch.tensor(np.where(own==g)[0]) for g in range(nG)]
pad=torch.zeros(nG,max(len(i) for i in idx),dtype=torch.long); pm=torch.full(pad.shape,-1e4)
for g,i in enumerate(idx): pad[g,:len(i)]=i; pm[g,:len(i)]=0
def group(z): # 모델이 아는 이름들 → 앱의 이름
    return torch.amax(z[...,pad.reshape(-1)].reshape(*z.shape[:-1],*pad.shape)+pm,-1)
def sample(i):
    im=X[i].astype(np.float32); bs=np.array(L[i][0],dtype=np.float32).reshape(-1,6)
    if random.random()<.55: # 일부를 잘라 크게 본다
        w=random.uniform(.55,1); h=random.uniform(.55,1); x=random.uniform(0,1-w); y=random.uniform(0,1-h)
        a,b,c,d=int(x*300),int(y*300),int((x+w)*300),int((y+h)*300); im=F.interpolate(torch.tensor(im[b:d,a:c]).permute(2,0,1)[None],size=(300,300),mode='bilinear',align_corners=False)[0].permute(1,2,0).numpy()
        q=bs.copy(); q[:,[1,3]]=(q[:,[1,3]]*300-a)/(c-a); q[:,[2,4]]=(q[:,[2,4]]*300-b)/(d-b); o=(q[:,3]-q[:,1])*(q[:,4]-q[:,2]); q[:,1:5]=np.clip(q[:,1:5],0,1); v=(q[:,3]-q[:,1])*(q[:,4]-q[:,2])/np.maximum(o,1e-6); q[(v<.4),5]=2; bs=q[v>.05]
    if random.random()<.5: im=im[:,::-1].copy(); t=bs[:,1].copy(); bs[:,1]=1-bs[:,3]; bs[:,3]=1-t
    im=np.clip((im-128)*random.uniform(.8,1.2)+128+random.uniform(-25,25),0,255)
    y=np.zeros((len(an),nG),np.float32); w=np.full((1,nG),.35,np.float32).repeat(len(an),0); ver=L[i][1]; w[:,ver]=1
    tb=np.zeros((len(an),4),np.float32); pos=np.zeros(len(an),bool); best=np.zeros(len(an))
    for g,x0,y0,x1,y1,kind in bs:
        g=int(g)
        if x1-x0<.01 or y1-y0<.01: continue
        if kind: # 여럿이 모인 것, 잘린 것은 맞다고도 틀리다고도 하지 않는다
            cx=(np.minimum(C2,x1)-np.maximum(C0,x0)).clip(0)*(np.minimum(C3,y1)-np.maximum(C1,y0)).clip(0)/np.maximum((C2-C0)*(C3-C1),1e-6); r=cx>.4; w[np.ix_(r,REL[g])]*=(y[np.ix_(r,REL[g])]>0); continue
        it=(np.minimum(A2,x1)-np.maximum(A0,x0)).clip(0)*(np.minimum(A3,y1)-np.maximum(A1,y0)).clip(0); u=it/(area+(x1-x0)*(y1-y0)-it)
        p=u>=.5; p[np.argmax(u)]=True; mid=(u>.4)&~p; w[mid,g]=0; w[np.ix_(p,REL[g])]=0; w[p,g]=gw[g]; y[p,g]=1
        t=p&(u>=best); best[t]=u[t]; pos|=p; cx,cy,bw,bh=(x0+x1)/2,(y0+y1)/2,x1-x0,y1-y0
        tb[t]=np.stack([(cy-an[t,0])/an[t,2]*10,(cx-an[t,1])/an[t,3]*10,np.log(bh/an[t,2])*5,np.log(bw/an[t,3])*5],1)
    return im,y,w,tb,pos
def save():
    torch.save({k:v.clone() for k,v in ema.items()},OUT)
import concurrent.futures as C
B=16; step=0; total=EP*(len(ids)//B); t=time.time(); run=[]
pool=C.ThreadPoolExecutor(3)
for ep in range(EP):
    random.shuffle(ids); jobs=[]
    chunks=[ids[k:k+B] for k in range(0,len(ids)-B+1,B)]
    def make(c): return [np.stack(z) for z in zip(*[sample(i) for i in c])]
    q=[]
    it=iter(chunks)
    for _ in range(3):
        c=next(it,None)
        if c: q.append(pool.submit(make,c))
    while q:
        im,y,w,tb,pos=q.pop(0).result(); c=next(it,None)
        if c: q.append(pool.submit(make,c))
        f=min(1,(step+1)/60)*(.5+.5*np.cos(np.pi*step/total))+.02
        for g,b in zip(opt.param_groups,base): g['lr']=b*f
        x=torch.tensor(im).permute(0,3,1,2)*(2/255)-1; z,b=m.raw(x); z=group(z); y=torch.tensor(y); w=torch.tensor(w); pos=torch.tensor(pos); n=max(1,int(pos.sum()))
        p=torch.sigmoid(z); pt=torch.where(y>0,p,1-p); ce=F.binary_cross_entropy_with_logits(z,y,reduction='none'); lc=(w*torch.where(y>0,.75,.25)*(1-pt)**1.5*ce).sum()/n; lb=F.smooth_l1_loss(b[pos],torch.tensor(tb)[pos],reduction='sum')/n
        loss=lc*2+lb*.5; opt.zero_grad(set_to_none=True); loss.backward(); torch.nn.utils.clip_grad_norm_(list(P.values()),5.); opt.step(); step+=1; run.append((float(lc),float(lb)))
        with torch.no_grad():
            d=min(.998,(1+step)/(10+step))
            for k,v in P.items(): ema[k].mul_(d).add_(v,alpha=1-d)
        if step%50==0: print(ep,step,total,'loss',*np.round(np.mean(run[-50:],0),3),int(time.time()-t),'초',flush=True)
    save()
save(); print('끝',int(time.time()-t))

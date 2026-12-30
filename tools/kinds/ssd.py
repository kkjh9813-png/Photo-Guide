# SSD MobileNetV2 (Open Images V4)를 torch로 옮긴 모델
import re,glob,math,numpy as np,torch,torch.nn.functional as F
from graph import load
from groups import G
P=glob.glob('dl/ssd*/frozen_inference_graph.pb')[0]
def names():
    t=open('labels.pbtxt').read(); return {m[1]:int(m[0]) for m in re.findall(r'id: (\d+)\s+display_name: "([^"]+)"',t)}
class SSD(torch.nn.Module):
    def __init__(s,groups=G):
        super().__init__(); c,_=load(P); s.c={}
        for k,v in c.items():
            k=re.sub(r'/read/_.*','',k)
            if k.startswith(('FeatureExtractor','BoxPredictor')): s.c[k.replace('FeatureExtractor/MobilenetV2/','')]=v
        id=names(); s.keys=list(groups); flat=[]; own=[]
        for i,k in enumerate(s.keys):
            for n in groups[k]: flat.append(id[n]); own.append(i)
        s.register_buffer('own',torch.tensor(own)); s.L=[]
        def reg(n,a): s.register_buffer(n,torch.tensor(np.array(a,dtype=np.float32)))
        def conv(n):
            m=n.replace('/','_'); reg(m+'_w',s.c[n+'/weights'].transpose(3,2,0,1)); reg(m+'_b',s.c[n+'/Conv2D_bn_offset']); return m
        def dw(n):
            m=n.replace('/','_'); q=s.c; g,b,u,v=[q[f'{n}/BatchNorm/{x}'] for x in('gamma','beta','moving_mean','moving_variance')]
            k=g/np.sqrt(v+0.001); reg(m+'_w',(q[n+'/depthwise_weights'].transpose(2,3,0,1))*k[:,None,None,None]); reg(m+'_b',b-u*k); return m
        s.first=conv('Conv'); s.blocks=[]
        for i in range(17):
            n='expanded_conv'+(f'_{i}' if i else ''); s.blocks.append((conv(n+'/expand') if i else None,dw(n+'/depthwise'),conv(n+'/project'),2 if i in(1,3,6,13) else 1))
        s.last=conv('Conv_1'); s.extra=[(conv(f'layer_19_1_Conv2d_{i}_1x1_{a}'),conv(f'layer_19_2_Conv2d_{i}_3x3_s2_{b}')) for i,a,b in((2,256,512),(3,128,256),(4,128,256),(5,64,128))]
        s.heads=[]
        for i in range(6):
            A=3 if i==0 else 6; w=s.c[f'BoxPredictor_{i}/ClassPredictor/weights'][0,0]; b=s.c[f'BoxPredictor_{i}/ClassPredictor/biases']
            pick=[a*602+f for a in range(A) for f in flat]
            reg(f'cw{i}',w[:,pick].T[:,:,None,None]); reg(f'cb{i}',b[pick]); reg(f'bw{i}',s.c[f'BoxPredictor_{i}/BoxEncodingPredictor/weights'].transpose(3,2,0,1)); reg(f'bb{i}',s.c[f'BoxPredictor_{i}/BoxEncodingPredictor/biases']); s.heads.append(A)
        s.n=len(flat); del s.c
        sc=[.2+.15*i for i in range(6)]+[1.]; an=[]
        for i,g in enumerate((19,10,5,3,2,1)):
            B=[(.1,1.),(.2,2.),(.2,.5)] if i==0 else [(sc[i],r) for r in(1.,2.,.5,3.,.333299994469)]+[(math.sqrt(sc[i]*sc[i+1]),1.)]
            for y in range(g):
                for x in range(g):
                    for z,r in B: an.append([(y+.5)/g,(x+.5)/g,z/math.sqrt(r),z*math.sqrt(r)])
        reg('an',an)
    def cv(s,x,m,st=1,g=1,act=True):
        w=getattr(s,m+'_w'); k=w.shape[2]
        if k>1:
            h=x.shape[2]; t=max((-(-int(h)//st)-1)*st+k-int(h),0); x=F.pad(x,(t//2,t-t//2,t//2,t-t//2)) if t else x
        x=F.conv2d(x,w,getattr(s,m+'_b'),stride=st,groups=g); return torch.clamp(x,0,6) if act else x
    def raw(s,x):
        f=[]; x=s.cv(x,s.first,2)
        for i,(e,d,p,st) in enumerate(s.blocks):
            y=s.cv(x,e) if e else x
            if i==13: f.append(y)
            y=s.cv(y,d,st,int(getattr(s,d+'_w').shape[0])); y=s.cv(y,p,act=False)
            x=x+y if st==1 and x.shape[1]==y.shape[1] else y
        x=s.cv(x,s.last); f.append(x)
        for a,b in s.extra: x=s.cv(s.cv(x,a),b,2); f.append(x)
        C=[];B=[]
        for i,(q,A) in enumerate(zip(f,s.heads)):
            C.append(F.conv2d(q,getattr(s,f'cw{i}'),getattr(s,f'cb{i}')).permute(0,2,3,1).reshape(int(x.shape[0]),-1,s.n)); B.append(F.conv2d(q,getattr(s,f'bw{i}'),getattr(s,f'bb{i}')).permute(0,2,3,1).reshape(int(x.shape[0]),-1,4))
        return torch.cat(C,1),torch.cat(B,1)
    def forward(s,image):
        sc,b=s.raw(image); sc=torch.sigmoid(sc[0]); b=b[0]; top,k=torch.max(sc,1); v,i=torch.topk(top,60)
        b=torch.index_select(b,0,i); a=torch.index_select(s.an,0,i); g=torch.index_select(s.own,0,torch.index_select(k,0,i))
        cy=b[:,0]/10*a[:,2]+a[:,0]; cx=b[:,1]/10*a[:,3]+a[:,1]; h=torch.exp(b[:,2]/5)*a[:,2]; w=torch.exp(b[:,3]/5)*a[:,3]
        return torch.stack([cx-w/2,cy-h/2,w,h,v,g.float()],1)

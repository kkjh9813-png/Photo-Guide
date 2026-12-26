import numpy as np, torch, torch.nn as nn, torch.nn.functional as F, tflite
from tflite import Model, BuiltinOperator as B
OPS={v:k for k,v in vars(B).items() if isinstance(v,int)}
TY={0:np.float32,2:np.int32,3:np.uint8,9:np.int8,4:np.int64}
class Net(nn.Module):
    """efficientdet-lite0.tflite(EfficientDet-Lite0)을 그대로 옮긴 torch 모델"""
    def __init__(s,path):
        super().__init__()
        m=Model.GetRootAs(open(path,'rb').read()); g=m.Subgraphs(0); s.steps=[]
        T=[g.Tensors(i) for i in range(g.TensorsLength())]
        def q(i):
            z=T[i].Quantization()
            if z is None or z.ScaleLength()==0: return None
            return z.ScaleAsNumpy().astype(np.float64),z.ZeroPointAsNumpy().astype(np.float64),z.QuantizedDimension()
        def const(i):
            b=m.Buffers(T[i].Buffer())
            if b.DataLength()==0: return None
            a=np.frombuffer(b.DataAsNumpy().tobytes(),TY[T[i].Type()]).reshape([T[i].Shape(k) for k in range(T[i].ShapeLength())])
            z=q(i)
            if z is None: return a
            sh=[1]*a.ndim
            if len(z[0])>1: sh[z[2]]=-1
            return ((a.astype(np.float64)-z[1].reshape(sh))*z[0].reshape(sh)).astype(np.float32)
        def rng(i):
            z=q(i)
            if z is None or T[i].Type() not in(3,9): return None
            lo,hi=(-128,127) if T[i].Type()==9 else (0,255)
            return float((lo-z[1][0])*z[0][0]),float((hi-z[1][0])*z[0][0])
        s.shape=[[t.Shape(k) for k in range(t.ShapeLength())] for t in T]
        s.inp=g.Inputs(0); s.anchors=None
        for k in range(g.OperatorsLength()):
            o=g.Operators(k); c=m.OperatorCodes(o.OpcodeIndex()); code=max(c.BuiltinCode(),c.DeprecatedBuiltinCode()); n=OPS[code]
            I=[o.Inputs(j) for j in range(o.InputsLength())]; O=[o.Outputs(j) for j in range(o.OutputsLength())]
            opt=None
            if n in('CONV_2D','DEPTHWISE_CONV_2D','MAX_POOL_2D'):
                C={'CONV_2D':tflite.Conv2DOptions,'DEPTHWISE_CONV_2D':tflite.DepthwiseConv2DOptions,'MAX_POOL_2D':tflite.Pool2DOptions}[n]
                opt=C(); opt.Init(o.BuiltinOptions().Bytes,o.BuiltinOptions().Pos)
            p={}
            if n in('CONV_2D','DEPTHWISE_CONV_2D'):
                w=const(I[1]); w=w.transpose(0,3,1,2) if n=='CONV_2D' else w.transpose(3,0,1,2)
                s.register_buffer(f'w{k}',torch.tensor(w.copy())); s.register_buffer(f'b{k}',torch.tensor(const(I[2]).copy()))
                p=dict(k=w.shape[2],st=opt.StrideH(),same=opt.Padding()==0,g=w.shape[0] if n!='CONV_2D' else 1)
            elif n=='MAX_POOL_2D': p=dict(k=opt.FilterHeight(),st=opt.StrideH(),same=opt.Padding()==0)
            elif n=='CUSTOM':
                s.post=I[:2]; s.anchors=const(I[2]); continue
            if 'same' in p: p['h']=s.shape[I[0]][1]
            if n.startswith('RESIZE'):
                a,b=s.shape[I[0]][1],s.shape[O[0]][1]; p=dict(a=a,b=b); s.register_buffer(f'i{k}',torch.tensor([min(a-1,int(i*a/b)) for i in range(b)]))
            s.steps.append((k,n,I,O[0],p,rng(O[0])))
    def pad(s,x,p,v=0.):
        if not p['same']: return x
        h=p['h']; t=max((-(-h//p['st'])-1)*p['st']+p['k']-h,0)
        return F.pad(x,(t//2,t-t//2,t//2,t-t//2),value=v) if t else x
    def raw(s,x):              # x: 1x3x320x320, -1..1
        V={s.inp:x}
        for k,n,I,o,p,r in s.steps:
            a=V[I[0]]
            if n in('CONV_2D','DEPTHWISE_CONV_2D'): y=F.conv2d(s.pad(a,p),getattr(s,f'w{k}'),getattr(s,f'b{k}'),stride=p['st'],groups=p['g'])
            elif n=='ADD': y=a+V[I[1]]
            elif n=='MAX_POOL_2D': y=F.max_pool2d(s.pad(a,p,-1e4),p['k'],p['st'])
            elif n=='RESIZE_NEAREST_NEIGHBOR':
                y=F.interpolate(a,scale_factor=float(p['b']//p['a']),mode='nearest') if p['b']%p['a']==0 else torch.index_select(torch.index_select(a,2,getattr(s,f'i{k}')),3,getattr(s,f'i{k}'))
            elif n=='RESHAPE': y=a.permute(0,2,3,1).reshape(s.shape[o]) if a.dim()==4 else a.reshape(s.shape[o])
            elif n=='CONCATENATION': y=torch.cat([V[i] for i in I],1)
            elif n=='LOGISTIC': y=torch.sigmoid(a)
            elif n in('QUANTIZE','DEQUANTIZE'): y=a
            else: raise Exception(n)
            if r and n in('CONV_2D','DEPTHWISE_CONV_2D','ADD'): y=torch.clamp(y,r[0],r[1])
            V[o]=y
        return V[s.post[0]],V[s.post[1]]

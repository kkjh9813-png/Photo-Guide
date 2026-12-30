# 텐서플로 없이 얼린 그래프(.pb)에서 상수만 읽는다
import numpy as np
def vi(b,i):
    v=s=0
    while 1:
        c=b[i]; i+=1; v|=(c&127)<<s; s+=7
        if c<128: return v,i
def fields(b):
    i=0
    while i<len(b):
        t,i=vi(b,i); f,w=t>>3,t&7
        if w==0: v,i=vi(b,i)
        elif w==2: n,i=vi(b,i); v=b[i:i+n]; i+=n
        elif w==5: v=b[i:i+4]; i+=4
        elif w==1: v=b[i:i+8]; i+=8
        else: raise Exception(w)
        yield f,v
TY={1:np.float32,3:np.int32,9:np.int64}
def tensor(b):
    t=None; sh=[]; c=None; fv=[]
    for f,v in fields(b):
        if f==1: t=v
        elif f==2:
            for g,d in fields(v):
                if g==2: sh.append(next((x for h,x in fields(d) if h==1),0))
        elif f==4: c=v
        elif f==5: fv.append(bytes(v))
    if t not in TY: return None
    if c is None: c=b''.join(fv) 
    a=np.frombuffer(bytes(c),TY[t]); n=int(np.prod(sh)) if sh else 1
    if a.size!=n: 
        if a.size==1: a=np.repeat(a,n)
        else: return None
    return a.reshape(sh)
def load(p):
    out={}; ops={}
    for f,n in fields(memoryview(open(p,'rb').read())):
        if f!=1: continue
        name=op=None; inp=[]; val=None
        for g,v in fields(n):
            if g==1: name=bytes(v).decode()
            elif g==2: op=bytes(v).decode()
            elif g==3: inp.append(bytes(v).decode())
            elif g==5:
                d=dict(fields(v))
                if bytes(d.get(1,b''))==b'value':
                    for h,x in fields(d[2]):
                        if h==8: val=x
        ops[name]=(op,inp)
        if op=='Const' and val is not None:
            t=tensor(val)
            if t is not None: out[name]=t
    return out,ops

# 2. 사진마다 원래 화면 하나와 일부러 어긋나게 자른 화면 여섯을 만든다
import json,random
from multiprocessing import Pool
from PIL import Image
def one(a):
    f,sc=a
    try: im=Image.open(f).convert('RGBA')
    except Exception: return None
    W,H=im.size; q=random.Random(f); out=[]
    B=[(0,0,W,H)]
    for _ in range(6): # 어긋나게 자른 화면
        w,h=W*q.uniform(.6,.85),H*q.uniform(.6,.85); x,y=q.uniform(0,W-w),q.uniform(0,H-h); B.append((x,y,x+w,y+h))
    for b in B:
        r=(b[2]-b[0])/(b[3]-b[1]); o=[]
        for area in (180*240,120*160):
            h=int((area/r)**.5); w=int(h*r); o.append((w,h,im.resize((w,h),Image.BILINEAR,box=b,reducing_gap=2).tobytes()))
        out.append(([b[0]/W,b[1]/H,b[2]/W,b[3]/H],o))
    return f,sc,out
if __name__=='__main__':
    idx=json.load(open('idx.json')); 
    with Pool(4) as p, open('raw.bin','wb') as b, open('raw.json','w') as j:
        L=[];pos=0
        for x in p.imap(one,sorted(idx.items()),16):
            if not x: continue
            for box,o in x[2]:
                e={'f':x[0],'sc':x[1],'box':box,'p':[]}
                for w,h,d in o: b.write(d); e['p'].append([w,h,pos]); pos+=len(d)
                L.append(e)
        json.dump(L,j); print(len(L),pos>>20,'MB')

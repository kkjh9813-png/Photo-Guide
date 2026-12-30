import sys; sys.path.insert(0,'py')
import json,torch,numpy as np,time
from PIL import Image
from ssd import SSD
torch.set_num_threads(1); m=SSD().eval(); print(m.load_state_dict(torch.load(sys.argv[3]),strict=False)) if len(sys.argv)>3 else 0; T=json.load(open('truth.json')); ids=sorted(T); part,of=int(sys.argv[1]),int(sys.argv[2])
out={}
with torch.no_grad():
    for i in ids[part::of]:
        im=Image.open(f'img/{i}.jpg').convert('RGB'); x=torch.tensor(np.asarray(im.resize((300,300),Image.BILINEAR)).copy()).permute(2,0,1)[None].float()*(2/255)-1
        o=m(x).numpy(); o=o[o[:,4]>.05]; keep=[]
        for r in o:
            ok=True
            for q in keep:
                a=max(0,min(r[0]+r[2],q[0]+q[2])-max(r[0],q[0])); b=max(0,min(r[1]+r[3],q[1]+q[3])-max(r[1],q[1])); u=r[2]*r[3]+q[2]*q[3]-a*b
                if a*b/u>.55: ok=False;break
            if ok: keep.append(r)
        out[i]=[[round(float(v),4) for v in r] for r in keep]
json.dump(out,open((sys.argv[4] if len(sys.argv)>4 else 'pred')+f'{part}.json','w'))

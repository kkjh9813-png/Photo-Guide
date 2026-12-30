# 학습 사진: 시험 사진과 겹치지 않고, 사람이 없는 것만. 300x300으로 줄여 한 파일에 모은다
import csv,sys,random,collections,json,concurrent.futures as F,urllib.request,io,numpy as np,time
sys.path.insert(0,'py')
from groups import G
from PIL import Image
N={r[0]:r[1] for r in csv.reader(open('cls.csv'))}; al={'Common sunflower':'Sunflower','Lavender (Plant)':'Lavender'}
W={n:g for g,l in G.items() for n in l}; K=list(G)
HUMAN={'Person','Man','Woman','Boy','Girl','Human face','Human head','Human body','Human hand','Human arm','Human leg','Human hair','Human eye','Human nose','Human mouth','Human ear','Human foot','Human beard','Swimwear','Brassiere'}
B=collections.defaultdict(list); bad=set(json.load(open('truth.json')))
for r in csv.DictReader(open('val.csv')):
    n=N.get(r['LabelName']); n=al.get(n,n)
    if n in HUMAN: bad.add(r['ImageID'])
    if n in W: B[r['ImageID']].append([K.index(W[n]),float(r['XMin']),float(r['YMin']),float(r['XMax']),float(r['YMax']),int(r['IsGroupOf'])])
V=collections.defaultdict(set)
for r in csv.DictReader(open('lab.csv')):
    n=N.get(r['LabelName']); n=al.get(n,n)
    if n in W: V[r['ImageID']].add(K.index(W[n]))
P=[i for i in B if i not in bad]; random.seed(3); random.shuffle(P); C=collections.Counter(); take=[]
HOT={K.index(k) for k in('building','skyscraper','house','tower','tree','palm','flower','plant','door','window','stairs','streetlight','lamp','statue','fountain','bench','car','boat','food','cup')}
for i in P:
    g={b[0] for b in B[i]}
    if any(C[x]<(900 if x in HOT else 350) for x in g): take.append(i); C.update(g)
take=take[:9500]; print(len(P),len(take),flush=True)
X=np.lib.format.open_memmap('train.npy','w+',np.uint8,(len(take),300,300,3)); ok=np.zeros(len(take),bool)
def get(t):
    k,i=t
    for _ in range(2):
        try:
            d=urllib.request.urlopen(f'https://open-images-dataset.s3.amazonaws.com/validation/{i}.jpg',timeout=30).read(); im=Image.open(io.BytesIO(d)); im.draft('RGB',(600,600)); X[k]=np.asarray(im.convert('RGB').resize((300,300),Image.BILINEAR)); ok[k]=1; return
        except Exception: pass
t=time.time()
with F.ThreadPoolExecutor(24) as e:
    for n,_ in enumerate(e.map(get,enumerate(take))):
        if n%1000==0: print(n,int(time.time()-t),flush=True)
X.flush(); json.dump([[B[i],sorted(V[i])] if ok[k] else None for k,i in enumerate(take)],open('train.json','w')); print('끝',ok.sum())

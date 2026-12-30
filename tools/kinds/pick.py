# 정답이 달린 시험 사진 고르기: 사람이 나온 사진은 뺀다
import csv,sys,random,collections,json,concurrent.futures as F,urllib.request,os
sys.path.insert(0,'py')
from groups import G
N={r[0]:r[1] for r in csv.reader(open('cls.csv'))}
W={n:g for g,l in G.items() for n in l}
HUMAN={'Person','Man','Woman','Boy','Girl','Human face','Human head','Human body','Human hand','Human arm','Human leg','Human hair','Human eye','Human nose','Human mouth','Human ear','Human foot','Human beard','Swimwear','Brassiere'}
B=collections.defaultdict(list); bad=set()
for r in csv.DictReader(open('val.csv')):
    n=N.get(r['LabelName'])
    if n in HUMAN: bad.add(r['ImageID'])
    if n in W: B[r['ImageID']].append([W[n],float(r['XMin']),float(r['YMin']),float(r['XMax']),float(r['YMax']),int(r['IsGroupOf']),n])
P=[i for i in B if i not in bad]; random.seed(7); random.shuffle(P)
C=collections.Counter(); take=[]
for cap in (30,):
    for i in P:
        if any(C[b[0]]<cap for b in B[i]):
            take.append(i)
            for g in {b[0] for b in B[i]}: C[g]+=1
print(len(P),len(take),sorted(C.items(),key=lambda x:x[1])[:20])
json.dump({i:B[i] for i in take},open('truth.json','w'))
def get(i):
    p=f'img/{i}.jpg'
    if os.path.exists(p): return 1
    try:
        d=urllib.request.urlopen(f'https://open-images-dataset.s3.amazonaws.com/validation/{i}.jpg',timeout=30).read(); open(p,'wb').write(d); return 1
    except Exception as e: return 0
with F.ThreadPoolExecutor(12) as e: print(sum(e.map(get,take)))

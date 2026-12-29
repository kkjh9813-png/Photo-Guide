# 1. 위키미디어 공용의 우수 사진 목록에서 풍경·도시·건물·실내·음식 사진을 작은 크기로 받는다. 먼저 pages/에 목록 페이지를 받아 둔다
# 서버가 쉬라고 하면(429) 그만큼 기다린다. 사진은 저장소에 넣지 않는다
import re,glob,html,time,os,hashlib,urllib.request,urllib.error,json,random
G={'Places_Natural':'land','Places_Architecture_Cityscapes':'view','Places_Architecture_Exteriors':'city','Places_Architecture_Towers':'city','Places_Interiors':'room','Food_and_drink':'cafe'}
L={}
for g,sc in G.items():
    s=open(f'pages/{g}.html',errors='ignore').read()
    for m in re.finditer(r'<img[^>]+?src="(https://thumb\.wikimedia\.org/wikipedia/commons/thumb/(\w/\w\w/[^/"]+)/[^"]+?)"[^>]*?>',s):
        u,k=m.group(1),m.group(2)
        w=re.search(r'data-file-width="(\d+)"',m.group(0)); h=re.search(r'data-file-height="(\d+)"',m.group(0))
        if not re.search(r'\.jpe?g$',k,re.I) or not w or not h: continue
        r=int(w[1])/int(h[1])
        if r>2.1 or r<.45: continue
        L.setdefault(k,(sc,html.unescape(u).split('?')[0]))
it=list(L.items()); random.Random(1).shuffle(it); print('목록',len(it),flush=True)
idx={}; bad=0
for n,(k,(sc,u)) in enumerate(it):
    f='img/'+hashlib.md5(k.encode()).hexdigest()[:12]+'.jpg'
    if not os.path.exists(f):
        for t in range(4):
            try:
                d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'photo-stats/1.0'}),timeout=20).read(); open(f,'wb').write(d); break
            except urllib.error.HTTPError as e:
                if e.code==429: time.sleep(int(e.headers.get('retry-after') or 20)+5)
                else: bad+=1; break
            except Exception: time.sleep(3)
        time.sleep(.15)
    if os.path.exists(f): idx[f]=sc
    if n%100==0: json.dump(idx,open('idx.json','w')); print(n,len(idx),bad,flush=True)
json.dump(idx,open('idx.json','w')); print('끝',len(idx),bad)

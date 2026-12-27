# 포즈 그림 (brain/guide/poses.js의 이름과 같다). 관절 각도로 사람을 그린다
import json,os
from math import sin,cos,radians,degrees,atan2,acos,hypot
SKIN,PALE,DARK='#e9b893','#f0c8a4','#d9a27c'
A={'top':'#ffd34d','low':'#27344d','hair':'#33221c','skin':SKIN}
B={'top':'#5f8fb0','low':'#e7dfd0','hair':'#6b4630','skin':PALE}
C={'top':'#d8705a','low':'#3d4a44','hair':'#1f1a1c','skin':DARK}
def pictures(m):
    person_bg=lambda c,f,y=330: f'<path fill="{c}" d="M0 0h300v400H0z"/><path fill="{f}" d="M0 {y}h300v{400-y}H0z"/>'
    def go(p,a,l): return (p[0]+sin(radians(a))*l, p[1]+cos(radians(a))*l)  # 각도 0은 아래, 90은 오른쪽, 180은 위
    def path(d,f,x=''): return f'<path fill="{f}" d="{d}" {x}/>'
    def dot(x,y,r,f,o=1): return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{f}" opacity="{o}"/>'
    def limb(ps,c,w): return f'<path fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" d="M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in ps)+'"/>'
    # hip 엉덩이 자리, s 크기, lean 몸 기울기, L·R 팔, l·r 다리(각각 위·아래 각도), look 얼굴 방향(-1 왼쪽, 0 정면, 1 오른쪽, 'b' 뒤), nod 고개 기울기, front 몸 앞에 그릴 팔
    def man(x,y,s=1,lean=0,L=(-12,-4),R=(12,4),l=(-4,-2),r=(4,2),look=0,nod=0,w=A,front='LR',shut=False,wide=1,smile=1):
        neck=go((0,0),180-lean,86); hipL,hipR=(-9*wide,0),(9*wide,0)
        ax=cos(radians(lean))*21*wide; ay=sin(radians(lean))*21*wide
        shL=(neck[0]-ax,neck[1]+9-ay); shR=(neck[0]+ax,neck[1]+9+ay)
        def reach(p,q,out):  # 손이 q에 닿는 두 각도. out은 팔꿈치가 나가는 쪽(1 오른쪽)
            dx,dy=q[0]-p[0],q[1]-p[1]; d=min(79,max(6,hypot(dx,dy))); base=degrees(atan2(dx,dy)); b=degrees(acos((42*42+d*d-38*38)/(84*d)))
            best=max(((base+t) for t in (b,-b)),key=lambda t:go(p,t,42)[0]*out+go(p,t,42)[1]*.6); e=go(p,best,42)
            return best,degrees(atan2(p[0]+dx-e[0],p[1]+dy-e[1]))
        def arm(p,a):
            if a[0]=='via': return limb([p,a[1:3],a[3:]],w['top'],15)+limb([((a[1]+3*a[3])/4,(a[2]+3*a[4])/4),a[3:]],w['skin'],9)+dot(*a[3:],7,w['skin'])  # 팔꿈치와 손 자리를 바로 적을 때
            if a[0]=='to': a=reach(p,a[1:],1 if p[0]>0 else -1)
            e=go(p,a[0],42); h=go(e,a[1],38)
            return limb([p,e,go(e,a[1],28)],w['top'],15)+limb([go(e,a[1],27),h],w['skin'],9)+dot(*h,6.5,w['skin'])
        def leg(p,a):
            k=go(p,a[0],62); f=go(k,a[1],58); t=(f[0]+(9 if (a[1]>25 or look==1) else -9 if (a[1]<-25 or look==-1) else (4 if p[0]>0 else -4)),f[1]+3)
            return limb([p,k,f],w['low'],18)+limb([f,t],'#f2f0ea',11)
        arms={'L':arm(shL,L),'R':arm(shR,R)}
        o=''.join(arms[k] for k in 'LR' if k not in front)
        o+=leg(hipL,l)+leg(hipR,r)
        o+=f'<path fill="{w["top"]}" stroke="{w["top"]}" stroke-width="12" stroke-linejoin="round" d="M{shL[0]:.1f} {shL[1]:.1f}L{shR[0]:.1f} {shR[1]:.1f}L{hipR[0]+3:.1f} 4L{hipL[0]-3:.1f} 4z"/>'
        head=go(neck,180-lean-nod*.5,26); hx,hy=head
        o+=limb([(neck[0],neck[1]+4),head],w['skin'],11)
        d={'b':0}.get(look,look)
        h=''
        if look=='b': h=dot(0,0,20,w['hair'])+path('M-20 0q0 26 8 28h24q8-2 8-28z',w['hair'])
        else:
            h=dot(-d*5,-4,21,w['hair'])+path(f'M{-21-d*4} -4q-1 24 4 30h{9 if d<=0 else 14}v-30zM{21-d*4} -4q1 24-4 30h{-9 if d>=0 else -14}v-30z',w['hair'])+dot(d*2,2,17,w['skin'])
            h+=path(f'M{-17+d*2} 0q1-19 17-19t17 19q-7-11-17-11t-17 11z',w['hair'])
            for ex in (-6+d*6,6+d*6):
                if abs(ex)<13: h+=(f'<path fill="none" stroke="#33221c" stroke-width="1.800" stroke-linecap="round" d="M{ex-3} 2q3 3 6 0"/>' if shut else dot(ex,2,2,'#33221c'))
            h+=f'<path fill="none" stroke="#a8523f" stroke-width="2" stroke-linecap="round" d="M{d*6-4} 9q4 {4*smile} 8 0"/>'
        o+=f'<g transform="translate({hx:.1f} {hy:.1f}) rotate({lean+nod})">{h}</g>'+''.join(arms[k] for k in 'LR' if k in front)
        return f'<g transform="translate({x} {y}) scale({s})">{o}</g>'
    P,G1,G2,G3='#f3d9c9','#e2bda6','#cfe0e8','#a9c3b0'
    rose,mint,sand,sky=(person_bg('#f3d9c9','#e0b8a2'),person_bg('#d3e2dc','#a7c2b4'),person_bg('#efe6d6','#d3c2a6'),person_bg('#cfe3ef','#a5bf9b'))
    flat=lambda c: f'<path fill="{c}" d="M0 0h300v400H0z"/>'
    cup=lambda x,y,k=1: f'<g transform="translate({x} {y}) scale({k})"><path fill="#fff" d="M-13-14h26l-3 28h-20z"/><path fill="#d9d2c6" d="M-13-14h26l-.6 6h-24.800z"/></g>'
    move=lambda d: f'<path fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9" d="{d}"/>'
    shadow=lambda x,w,y=346: f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="8" fill="#0002"/>'
    O={}
    O['weight']=rose+shadow(150,52)+man(150,214,lean=-4,L=(-28,24),R=(10,6),l=(2,0),r=(26,2),nod=6)
    O['walk']=mint+shadow(150,60)+man(150,214,L=(-26,-16),R=(22,34),l=(-22,-34),r=(20,8),look=1,lean=3)
    O['pocket']=sand+shadow(150,46)+man(150,214,L=(-26,30),R=(26,-30),l=(-6,-4),r=(8,6))
    O['cross']=rose+shadow(150,46)+man(150,214,L=(-10,-2),R=(30,-40),l=(14,12),r=(-8,-10),lean=2,nod=-5)
    O['turn']=mint+shadow(150,60)+man(150,214,L=(-24,-34),R=(22,12),l=(-20,-32),r=(18,8),look=-1,nod=-6,front='')
    O['aside']=sky+path('M0 330q60-90 130-40t170-30v80H0z','#8fb0a0')+shadow(116,40)+man(116,214,wide=.6,L=(-6,4),R=(4,12),l=(-4,-6),r=(6,2),look=1)
    O['spin']=rose+shadow(150,46)+man(150,214,L=(-76,-96),R=(76,96),l=(-6,-2),r=(16,-24),nod=8,lean=4)+move('M70 366q80 26 160 0')+move('M218 362l14 3-6 13')
    O['jump']=sky+shadow(150,44,366)+man(150,188,L=(-140,-160),R=(140,160),l=(-34,-72),r=(30,-34),nod=4)
    O['wide']=sky+path('M0 330l70-90 50 50 70-110 110 150z','#8aa6b8')+shadow(150,48)+man(150,214,L=(-104,-112),R=(104,112),l=(-6,-4),r=(6,4),look='b',front='')
    O['squat']=sand+shadow(150,62)+man(150,268,lean=6,L=(-20,40),R=(40,70),l=(-72,24),r=(78,-14))
    O['floor']=mint+shadow(160,92,352)+man(120,326,lean=-8,L=(-34,-14),R=(74,100),l=(84,84),r=(142,16),look=1)
    O['wall']=sand+path('M0 0h112v400H0z','#c98f74')+''.join(path(f'M0 {y}h112v3H0z','#0000001a') for y in range(30,400,34))+shadow(136,40)+man(134,214,lean=-9,L=(-6,20),R=(26,-36),l=(14,8),r=(4,-14),look=1)
    st=''.join(path(f'M0 {y}h300v{400-y}H0z',c) for y,c in ((210,'#d9cbb6'),(262,'#cbbba3'),(314,'#bdab91'),(366,'#ae9b80')))
    O['steps']=flat('#efe6d6')+st+man(150,256,lean=2,L=(-20,40),R=(20,-40),l=(40,8),r=(56,12),nod=-4)
    O['bench']=sky+path('M60 258h180v14H60z','#9a6a42')+path('M74 272h10v72H74zM216 272h10v72h-10z','#5b4230')+shadow(150,100)+man(140,248,lean=12,L=(14,46),R=(34,20),l=(70,-8),r=(80,8),look=1)
    big=dict(s=1.75)
    O['hair']=flat('#f3d9c9')+man(140,372,**big,L=(-10,-4),R=('to',13,-128),nod=-10,look=0,front='R')
    O['arms']=flat('#d3e2dc')+man(150,372,**big,L=(-14,94),R=(14,-94),nod=4)
    O['over']=flat('#efe6d6')+man(150,372,**big,L=(-14,16),R=(14,-16),look=-1,nod=-8,front='')+path('M126 200q30 26 58-4l8 44h-74z',A['top'])+limb([(153,232),(151,372)],'#e2a92b',3)+limb([(128,226),(153,232),(180,224)],'#e2a92b',3)
    O['collar']=flat('#f3d9c9')+man(150,372,**big,L=(-30,146),R=(30,-146))
    O['laugh']=flat('#ffe9bd')+man(150,372,**big,lean=4,L=(-14,-4),R=(16,6),nod=16,shut=True,smile=1.8)+move('M226 128q22 16 14 46')+move('M58 128q-20 16-12 46')
    O['shade']=flat('#cfe3ef')+dot(246,56,28,'#fff0b8')+man(140,372,**big,L=(-12,-4),R=(118,-116),nod=-4,front='R')
    O['chin']=flat('#efe6d6')+man(150,410,**big,lean=5,L=(-26,112),R=('via',38,-46,5,-90),nod=-6)+path('M0 338h300v62H0z','#b98a5e')+path('M0 338h300v7H0z','#d0a273')
    O['mug']=flat('#d3e2dc')+man(150,372,**big,L=(-22,112),R=(22,-112),look=1,front='LR')+cup(150,282,1.7)
    near=dict(s=2.7)
    O['cheek']=flat('#f3d9c9')+man(150,480,**near,L=(-10,-4),R=('via',50,-58,17,-97),nod=-6,front='R')
    O['tilt']=flat('#d3e2dc')+man(150,480,**near,nod=20)
    O['eyes']=flat('#cfe3ef')+man(150,480,**near,shut=True,nod=-4)+move('M214 196q16-10 30 0t30 0')+move('M220 218q12-8 22 0t22 0')
    O['side']=flat('#efe6d6')+man(150,480,**near,look=1,nod=6)
    vee=lambda x,y,a=0,k=1,c=SKIN: f'<g transform="translate({x} {y}) rotate({a}) scale({k})">'+limb([(-3,0),(-9,-26)],c,7)+limb([(3,0),(9,-26)],c,7)+dot(0,2,10,c)+'</g>'
    O['vee']=flat('#ffe9bd')+man(140,480,**near,L=(-60,-60),R=('to',28,-100),nod=-10,front='R')+vee(216,206,8,2)
    O['heart']=flat('#f3d9c9')+man(140,480,**near,L=(-60,-60),R=('to',28,-100),nod=-8,front='R')+dot(216,208,18,SKIN)+limb([(210,200),(228,174)],SKIN,12)+limb([(222,200),(206,176)],SKIN,12)+path('M232 122q-14-22-26-6-6 12 26 34 32-22 26-34-12-16-26 6z','#d8705a')
    duo=lambda a,b,bg: bg+a+b
    O['hold']=mint+shadow(150,96)+man(98,214,L=(-22,-12),R=(24,24),l=(-18,-28),r=(16,6),look=1,w=B)+man(200,214,L=(-24,-24),R=(20,30),l=(-14,-6),r=(18,28),look=-1)
    O['backs']=rose+shadow(150,84)+man(120,214,lean=5,wide=.7,L=(-10,30),R=(4,0),l=(-18,0),r=(-2,0),look=-1,w=B)+man(180,214,lean=-5,wide=.7,L=(-4,0),R=(10,-30),l=(2,0),r=(18,0),look=1)
    O['face']=sky+shadow(150,84)+man(106,214,wide=.7,L=(-8,6),R=(38,84),l=(-6,-4),r=(6,0),look=1,w=B)+man(194,214,wide=.7,L=(-38,-84),R=(8,-6),l=(-6,0),r=(6,4),look=-1)
    mid=dict(s=1.4)
    O['lean']=flat('#ffe9bd')+man(202,398,**mid,lean=0,w=B,nod=0)+man(116,410,**mid,lean=9,nod=24,R=(40,60))
    O['hug']=flat('#d3e2dc')+man(172,376,**mid,w=B,lean=5,nod=8)+man(130,398,**mid,nod=-6,L=(-14,60),R=(14,-60))+limb([(200,300),(150,322),(104,318)],B['top'],21)+dot(98,316,10,PALE)
    O['tell']=flat('#f3d9c9')+man(96,392,**mid,look=1,lean=7,R=(44,150),L=(-10,-4),w=B)+man(212,400,**mid,shut=True,smile=1.8,nod=6)
    O['pull']=mint+shadow(150,104)+man(92,214,lean=-5,L=(-26,-14),R=(66,80),l=(-24,-10),r=(12,-6),look=1)+man(214,214,lean=-8,L=(-66,-80),R=(18,26),l=(-16,-6),r=(20,30),look=-1,w=B)
    O['heads']=flat('#cfe3ef')+man(88,480,s=2.1,lean=3,nod=10)+man(214,480,s=2.1,lean=-3,nod=-10,w=B)
    O['row']=sky+shadow(150,122)+man(66,220,s=.95,L=(-20,-12),R=(16,26),l=(-16,-26),r=(14,4),look=1,w=C)+man(150,214,s=.98,L=(-18,-28),R=(18,10),l=(-12,-2),r=(16,28))+man(234,220,s=.95,L=(-16,-10),R=(20,28),l=(-18,-30),r=(14,4),look=-1,w=B)
    O['leap']=sky+''.join(shadow(x,28,372) for x in (62,150,238))+man(62,206,s=.85,L=(-140,-160),R=(120,150),l=(-26,-70),r=(20,-26),w=C)+man(150,186,s=.88,L=(-150,-165),R=(150,165),l=(-40,-10),r=(40,10))+man(238,206,s=.85,L=(-120,-150),R=(140,160),l=(-20,26),r=(26,70),w=B)
    O['tier']=sand+shadow(150,124)+man(104,206,s=.95,w=C)+man(196,206,s=.95,w=B)+man(56,292,s=.92,L=(-16,40),R=(16,-20),l=(44,0),r=(60,8))+man(150,296,s=.92,L=(-16,40),R=(16,-40),l=(-50,-4),r=(50,4),w={**B,'top':'#7fa06a'})+man(244,292,s=.92,L=(-16,20),R=(16,-40),l=(-60,-8),r=(-44,0),w={**C,'top':'#e7dfd0'})
    tri=dict(s=1.15)
    O['link']=flat('#ffe9bd')+man(68,400,**tri,lean=4,R=(98,92),w=C,nod=6)+man(232,400,**tri,lean=-4,L=(-98,-92),w=B,nod=-6)+man(150,392,**tri)+limb([(94,304),(128,308)],C['top'],16)+limb([(206,304),(172,308)],B['top'],16)+dot(134,309,8,DARK)+dot(166,309,8,PALE)
    O['chat']=flat('#d3e2dc')+man(64,400,**tri,look=1,R=(30,130),w=C)+man(236,400,**tri,look=-1,L=(-20,20),w=B,smile=1.8)+man(150,388,**tri,shut=True,smile=1.8,L=(-24,60),R=(20,-20),nod=-6)
    sign=lambda x,y,w: vee(x,y,0,1.15,w['skin'])
    def hand(x,y,s,r):  # man()의 오른팔 끝 자리
        a=go(go((21,-77),r[0],42),r[1],38); return x+a[0]*s,y+a[1]*s
    cheer=signs=''
    for x,y,r,w in ((58,404,(30,172),C),(146,388,(56,184),A),(232,410,(26,170),B)):
        hx,hy=hand(x,y,1.15,r); cheer+=man(x,y,**tri,R=r,w=w,front='R',smile=1.6); signs+=sign(hx,hy-4,w)
    O['cheer']=flat('#f3d9c9')+cheer+signs
    # 화보 느낌의 자세 22가지. 관절 각도는 앱이 화면에 겹쳐 그리는 것과 같은 파일에서 읽는다
    FIG=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../brain/guide/figures.json')))
    def fig(k,x,y,**kw):
        f={a:b for a,b in FIG[k].items() if a!='half'}; return man(x,y,**{**f,**kw})
    room=lambda c='#efe6d6',f='#cdb392': person_bg(c,f,292)
    def chair(x,y,c='#8a5a3c',back=1):  # (x, y)는 앉는 자리
        o=limb([(x-26,y+16),(x-30,y+84)],c,7)+limb([(x+28,y+16),(x+32,y+84)],c,7)+f'<rect x="{x-34}" y="{y+8}" width="70" height="11" rx="5" fill="{c}"/>'
        return (limb([(x-32,y+12),(x-40,y-70)],c,7)+f'<rect x="{x-50}" y="{y-76}" width="20" height="34" rx="6" fill="{c}"/>' if back else '')+o
    desk=lambda x,y,w=130: path(f'M{x} {y}h{w}v11h{-w}z','#d0a273')+limb([(x+w/2,y+11),(x+w/2,y+110)],'#7a5136',9)+limb([(x+w/2-26,y+112),(x+w/2+26,y+112)],'#7a5136',7)
    rail=lambda y: ''.join(limb([(x,y),(x,346)],'#5d6b70',4) for x in range(6,300,24))+limb([(-5,y),(305,y)],'#46545a',10)
    brick='#c98f74'; lines=lambda x,w: ''.join(path(f'M{x} {y}h{w}v3h{-w}z','#0000001a') for y in range(30,400,34))
    glass=lambda x,y,w,h: path(f'M{x-8} {y-8}h{w+16}v{h+16}h{-w-16}z','#fffdf6')+path(f'M{x} {y}h{w}v{h}h{-w}z','#bfe0ee')+path(f'M{x} {y+h*.7}q{w*.3} {-h*.2} {w*.6} 0t{w*.4} {-h*.05}v{h*.35}h{-w}z','#a9c9a6')+limb([(x+w/2,y),(x+w/2,y+h)],'#fffdf6',6)
    st2=''.join(path(f'M{x} {y}h300v{400-y}h-300z',c) for x,y,c in ((150,198,'#ddd0bc'),(110,240,'#d0c1aa'),(64,284,'#c2b298'),(10,330,'#b3a287')))
    couch=lambda x,y,c='#6f8f86',d='#577369': f'<rect x="{x-110}" y="{y-66}" width="220" height="80" rx="18" fill="{d}"/><rect x="{x-112}" y="{y+8}" width="224" height="52" rx="12" fill="{c}"/>'+limb([(x-90,y+60),(x-90,y+74)],'#5b4230',7)+limb([(x+90,y+60),(x+90,y+74)],'#5b4230',7)
    O['chairside']=room()+shadow(160,80,314)+chair(130,226)+fig('chairside',130,226)
    O['chairback']=room('#d3e2dc','#a7c2b4')+shadow(150,74,318)+man(150,226,**{**FIG['chairback'],'L':(-12,-4),'R':(12,4)},front='')+''.join(limb([(x,184),(x,250)],'#7a5136',7) for x in (126,150,174))+path('M114 178h72v14h-72z','#8a5a3c')+limb([(118,250),(112,316)],'#8a5a3c',7)+limb([(182,250),(188,316)],'#8a5a3c',7)+limb([(107,183),(162,178)],A['top'],14)+limb([(193,183),(138,186)],A['top'],14)+dot(166,178,7,SKIN)+dot(134,187,7,SKIN)
    O['chairlean']=room('#f3d9c9','#dcb59d')+shadow(160,80,314)+chair(116,228)+fig('chairlean',116,228)
    O['tableelbow']=flat('#efe6d6')+glass(168,40,110,130)+path('M0 292h300v108H0z','#cdb392')+shadow(160,90,320)+chair(108,234)+fig('tableelbow',108,234)+desk(150,212)+limb([(152,205),(166,206)],SKIN,9)+cup(238,197,.8)
    O['tablewin']=flat('#d3e2dc')+glass(176,36,108,140)+path('M0 292h300v108H0z','#a7c2b4')+shadow(160,90,320)+chair(100,234)+fig('tablewin',100,234)+desk(140,212,150)+cup(248,197,.8)
    O['sofaside']=room('#f3d9c9','#dcb59d')+couch(150,236)+shadow(170,100,314)+fig('sofaside',122,236)
    O['sofafloor']=room()+couch(120,268)+shadow(170,100,356)+fig('sofafloor',128,330)
    O['bededge']=flat('#e9e2ee')+glass(196,40,84,120)+path('M0 290h300v110H0z','#cbb79c')+f'<rect x="-20" y="236" width="170" height="54" rx="14" fill="#fffdf6"/><rect x="-20" y="270" width="166" height="44" rx="6" fill="#b9a7c9"/><rect x="-10" y="206" width="66" height="36" rx="14" fill="#fff"/>'+shadow(190,70,312)+fig('bededge',126,230)
    O['benchback']=sky+path('M0 300q80-70 160-30t140-40v110H0z','#8fb0a0')+path('M20 176h260v12H20zM20 200h260v12H20z','#9a6a42')+path('M20 246h260v14H20z','#a97a50')+path('M40 176h10v140H40zM250 176h10v140h-10z','#5b4230')+shadow(150,120,318)+fig('benchback',176,238)
    O['stepwide']=flat('#efe6d6')+st+fig('stepwide',120,252)
    O['stepfoot']=flat('#d3e2dc')+st2+fig('stepfoot',92,210,s=.97)
    O['wallfoot']=sand+path('M0 0h118v400H0z',brick)+lines(0,118)+shadow(150,46)+fig('wallfoot',142,214)
    O['wallarm']=mint+path('M0 0h92v400H0z',brick)+lines(0,92)+shadow(152,44)+fig('wallarm',152,214,front='LR')
    O['railback']=sky+path('M0 230q60-70 130-30t170-40v180H0z','#8fb0a0')+rail(178)+shadow(150,50)+fig('railback',150,214,front='LR')
    O['railfront']=sky+path('M0 240l80-80 60 50 70-90 90 100v130H0z','#8aa6b8')+shadow(130,50)+fig('railfront',112,214)+rail(176)+limb([(196,170),(210,168)],SKIN,9)
    O['groundside']=mint+shadow(160,104,352)+fig('groundside',124,328)
    O['hugknee']=rose+shadow(150,84,352)+fig('hugknee',126,326)
    O['windowlean']=flat('#efe6d6')+path('M190 0h110v400H190z','#e3d6c0')+glass(204,40,110,190)+path('M0 330h300v70H0z','#cdb392')+shadow(166,46)+fig('windowlean',166,214)
    O['coat']=rose+shadow(150,48)+fig('coat',150,214)
    O['neckhand']=sand+shadow(150,46)+fig('neckhand',150,214)
    O['sleeve']=mint+shadow(150,46)+fig('sleeve',150,214,shut=True)
    O['pause']=sky+shadow(150,60)+fig('pause',150,214)
    def up(k,z,dy):  # 배경은 두고 사람만 키워 올린다
        i=O[k].index('/>')+2; O[k]=O[k][:i]+f'<g transform="translate(150 {400-dy}) scale({z}) translate(-150 -400)">{O[k][i:]}</g>'
    for k,z,dy in (('lean',1.3,50),('hug',1.3,50),('tell',1.2,60),('heads',1,20),('link',1.12,95),('chat',1.12,95),('cheer',1.08,95)): up(k,z,dy)
    return {'pose-'+k:(v,([],[])) for k,v in O.items()}

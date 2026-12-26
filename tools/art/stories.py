# 흔하지 않은 구도의 예시 그림 46장. make.py의 사람, 나무, 건물 그리기를 빌려 쓴다 (모두 새로 그린 것)
import random
T=[100,200]  # 삼분할 세로선
def pictures(m):
    person,back,face,tower,tree,flower,clouds,hill=(m[k] for k in ('person','back','face','tower','tree','flower','clouds','hill'))
    R=random.Random(7)
    def bg(f): return f'<path fill="{f}" d="M0 0h300v400H0z"/>'
    def dark(s): return f'<g style="filter:brightness(0)">{s}</g>'
    def soft(s,b=5): return f'<g style="filter:blur({b}px)">{s}</g>'
    def flip(s,o=.5,y=400): return f'<g transform="matrix(1 0 0 -1 0 {y})" opacity="{o}">{s}</g>'
    def path(d,f,x=''): return f'<path fill="{f}" d="{d}" {x}/>'
    def line(d,c,w,x=''): return f'<path fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" d="{d}" {x}/>'
    def dot(x,y,r,f,o=1): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" opacity="{o}"/>'
    def windows(x,y,w,h,nx,ny,f,lit=(),on='#ffd98a'):
        gx,gy=w/nx,h/ny
        return ''.join(path(f'M{x+i*gx+gx*.18:.1f} {y+j*gy+gy*.16:.1f}h{gx*.64:.1f}v{gy*.68:.1f}h{-gx*.64:.1f}z',on if (i,j) in lit else f) for i in range(nx) for j in range(ny))
    def block(x,y,w,h,c,win,p=.3,on='#ffd98a'):
        nx,ny=max(2,int(w/13)),max(2,int(h/18))
        return path(f'M{x} {y}h{w}v{h}h{-w}z',c)+windows(x+3,y+5,w-6,h-8,nx,ny,win,{(i,j) for i in range(nx) for j in range(ny) if R.random()<p},on)
    def leaf(x,y,k,a,c='#3f6f45'): return f'<g transform="translate({x} {y}) rotate({a}) scale({k})"><path fill="{c}" d="M0 0q-26-34 0-84 26 50 0 84z"/><path stroke="#0002" stroke-width="2" d="M0 0v-70"/></g>'
    def branch(x,y,a,k=1,c='#14171d',n=4):  # 갈라지는 가지
        s=''
        def go(x,y,a,l,w,n):
            nonlocal s
            import math
            X,Y=x+l*math.cos(a),y+l*math.sin(a); s+=line(f'M{x:.0f} {y:.0f}L{X:.0f} {Y:.0f}',c,round(w,1))
            if n:
                go(X,Y,a-.42,l*.74,w*.62,n-1); go(X,Y,a+.36,l*.78,w*.62,n-1)
        go(x,y,a,70*k,11*k,n); return s
    skyline=block(0,120,62,280,'#33405c','#4a5878')+block(58,70,50,330,'#2a3550','#46536f')+block(104,146,44,254,'#3b4866','#55637f')+block(146,40,56,360,'#26304a','#46536f')+block(200,110,48,290,'#354261','#4f5d7b')+block(246,84,60,316,'#2c3854','#48567a')
    mountain='<path fill="#8fa7ba" d="M-40 330L96 60l34 44 26-34 70 104 30-26 90 182z"/><path fill="#fff" d="M96 60l-36 72 22-12 14 16 16-18 22 10-10-32zM156 70l-18 40 18-8 14 12 10-10z"/>'
    A={}
    # ---- 자연 + 인물
    A['wild-tiny']=(bg('url(#lake)')+path('M0 220l70-70 50 40 70-86 110 130v80H0z','#a9c1cf')+path('M0 262q70-46 150-14t150-22v100H0z','#86a5b5')+path('M0 336q90-10 300 0v64H0z','#5f8c6b')+person(200,338,80),(T,[296]))
    A['wild-ridge']=(bg('url(#dusk)')+dot(214,150,34,'#fff0cf',.9)+path('M0 330L60 288l40-18 46 40 60 8 94-54v136H0z','#14171d')+dark(person(100,274,108)),(T,[272]))
    grass=lambda c,s,b: soft(''.join(line(f'M{x} 420q{R.randint(-30,30)} -120 {R.randint(-40,40)} {-R.randint(150,330)}',c,R.randint(9,18)) for x in range(-10,320,s)),b)
    A['wild-veil']=(bg('url(#grass)')+path('M0 0h300v170H0z','url(#day)')+tree(60,190,.7)+person(200,378,240)+grass('#7fa06a',34,5)+soft(flower(56,300,.9)+flower(258,366,.8,'#fff')+flower(120,392,.7),4),(T,[160]))
    shore=path('M0 0h300v200H0z','url(#dusk)')+path('M0 200v-34q80-40 160-10t140-14v58z','#5f7f98')+person(150,200,130)
    A['wild-twin']=(shore+flip(shore,1)+path('M0 200h300v200H0z','#2c6f8f55')+line('M20 246h70M210 270h64M60 330h90','#fff8',2),([150],[200]))
    A['wild-giant']=(bg('url(#day)')+f'<g transform="translate(-30 -20) scale(1.2)">{mountain}</g>'+path('M0 326q150-24 300 0v74H0z','url(#grass)')+back(150,344,144),([150],[272]))
    A['wild-lying']=(bg('#5f8f55')+''.join(leaf(R.randint(0,300),R.randint(20,400),R.uniform(.3,.6),R.randint(0,360),R.choice(['#6fa062','#4e7d43','#7fae6e'])) for _ in range(60))+'<ellipse cx="156" cy="212" rx="70" ry="140" fill="#0002"/>'+f'<g transform="rotate(-24 150 200)">{dot(150,72,34,"#33221c")}{person(150,340,284)}</g>'+''.join(flower(x,y,k,c) for x,y,k,c in [(46,70,.42,'#fff'),(250,60,.5,'#f4a7b5'),(40,330,.5,'#f4a7b5'),(262,300,.45,'#fff'),(230,372,.34,'#f4a7b5'),(26,200,.32,'#fff')]),([150],[200]))
    A['wild-edge']=(path('M0 0h300v252H0z','url(#rose)')+path('M0 250h300v44H0z','url(#lake)')+path('M0 292h300v108H0z','#e6cfae')+path('M250 318l-120 26 6 6 118-28z','#0002')+person(258,318,140),([42,258],[248]))
    A['wild-bend']=(path('M0 0h300v120H0z','url(#day)')+hill(120)+path('M0 118h300v282H0z','url(#grass)')+path('M20 400C40 330 300 330 262 268 236 226 90 254 112 214 124 192 170 200 194 188l14 3C190 210 140 206 146 220 156 238 288 214 296 276 304 344 130 340 130 400z','#e3d5bb')+tree(60,206,.5)+tree(270,196,.45)+tree(52,322,.8)+back(200,192,80),(T,[152]))
    # ---- 도시 + 인물
    A['urban-beam']=(bg('#1b1d24')+path('M0 0h96v400H0zM236 0h64v400h-64z','#101217')+path('M150 0h80L262 340H146z','#ffe9a8','opacity=".55"')+path('M0 318h300v82H0z','#2a2c33')+'<ellipse cx="204" cy="326" rx="62" ry="15" fill="#ffe9a8"/>'+path('M200 318l-90 44 8 6 92-46z','#101217')+person(200,319,110),(T,[264]))
    A['urban-lamp']=(bg('#1c2236')+path('M0 0l84 110v190L0 400zM300 0l-84 110v190l84 100z','#12141c')+dot(150,186,100,'#ffd98a',.22)+dot(150,186,58,'#ffd98a',.45)+dot(150,186,26,'#fff3cf')+path('M0 400l100-108h100l100 108z','#343a4c')+path('M128 300h44l30 100h-104z','#ffd98a','opacity=".35"')+dark(person(150,318,140)),([150],[248]))
    A['urban-over']=(bg('#55585f')+'<g transform="rotate(-18 150 200)">'+''.join(path(f'M-60 {y}h420v30h-420z','#f2f0ea') for y in range(-60,480,62))+'</g>'+path('M100 250l130 78 12-10-120-84z','#0006')+person(100,255,110),(T,[200]))
    A['urban-glass']=(bg('#6b5140')+dot(240,90,40,'#ffd98a',.5)+face(100,152,1.15)+'<g opacity=".34">'+block(150,30,70,370,'#a9c4d6','#dcebf2',0)+block(214,90,90,310,'#8fb0c6','#dcebf2',0)+block(-10,190,70,220,'#a9c4d6','#dcebf2',0)+'</g>'+path('M0 0h110L0 260z','#fff','opacity=".16"')+''.join(dot(R.randint(6,294),R.randint(6,394),R.uniform(1.5,4),'#fff',.55) for _ in range(60))+line('M4 4h292v392H4z','#2b2320',9),(T,[152]))
    A['urban-wall']=(bg('#c9674a')+''.join(line(f'M0 {y}h300','#0000001f',2) for y in range(30,350,32))+''.join(line(f'M{x+(j%2)*25} {30+j*32}v32','#0000001f',2) for j in range(-1,10) for x in range(0,320,50))+path('M0 358h300v42H0z','#6b6660')+path('M196 360l-70 14 4 6 74-16z','#0003')+person(200,360,88),(T,[360]))
    A['urban-canyon']=(bg('url(#day)')+path('M0 400L0 0h40l66 120v280zM300 400V0h-40l-66 120v280z','#8a9aa8')+path('M0 0h40l66 120-20 6zM300 0h-40l-66 120 20 6z','#a9b8c5')+''.join(line(f'M0 {60+i*46}L104 {150+i*34}M300 {60+i*46}L196 {150+i*34}','#5f7385',4) for i in range(7))+path('M112 400V170h76v230z','#c3b49b')+person(150,380,264),([150],[248]))
    A['urban-layer']=(bg('url(#wall)')+path('M0 40h140v220H0z','#5f7f78')+path('M150 60h150v200H150z','#b3785f')+path('M14 90h112v150H14z','#dcebf2')+path('M166 100h120v26H166z','#ffd98a')+path('M0 260h300v140H0z','#8d877f')+back(60,268,78)+back(272,266,72)+person(200,297,130)+soft(dot(26,236,40,'#33221c')+path('M-60 400q0-130 86-130t96 130z','#2b3550'),4),(T,[232]))
    A['urban-shadow']=(bg('#e6d3bd')+''.join(line(f'M0 {y}h300','#0000000f',2) for y in range(40,400,60))+f'<g transform="translate(150 168) scale(1.25 -2) translate(-150 -168)" opacity=".62">{dark(person(150,168,110))}</g>'+person(150,168,110),([150],[168]))
    # ---- 도시풍경
    far=lambda c,o,ys: f'<g opacity="{o}">'+''.join(path(f'M{x} {y}h{w}V400h{-w}z',c) for x,y,w in ys)+'</g>'
    A['view-stack']=(bg('url(#rose)')+far('#a7a3b8',.8,[(0,90,40),(46,50,36),(130,70,44),(180,30,34),(240,80,60)])+far('#7d7f9c',1,[(20,150,50),(140,140,60),(214,120,46),(266,170,40)])+block(72,86,58,320,'#4c5570','#6d7793',.45)+block(-8,226,72,180,'#39415a','#59637e',.5)+block(128,250,76,160,'#313950','#59637e',.5)+block(210,214,100,190,'#39415a','#59637e',.5),(T,[144]))
    A['view-slit']=(bg('url(#dusk)')+dot(150,168,20,'#fff3cf')+path('M144 400V230l6-34 6 34v170z','#3b435b')+path('M0 0h122v400H0zM178 0h122v400H178z','#12141c')+windows(6,10,100,380,5,14,'#1d212c',{(1,3),(3,7),(0,10)})+windows(194,10,100,380,5,14,'#1d212c',{(3,2),(1,8),(4,11)}),([150],[168]))
    A['view-puddle']=(bg('#3a3c42')+''.join(line(f'M{x} 0L{x*2-150} 400','#0003',2) for x in range(-60,380,44))+'<clipPath id="pd"><path d="M20 250q-10-90 110-96t150 66-20 136-190 20-50-126z"/></clipPath><g clip-path="url(#pd)">'+path('M0 100h300v300H0z','url(#night)')+flip(skyline,1,470)+'</g>'+line('M20 250q-10-90 110-96t150 66-20 136-190 20-50-126z','#9aa3b8',3)+path('M0 0h300v60H0z','#24262b'),([150],[264]))
    A['view-odd']=(bg('#3b435b')+windows(0,0,300,400,9,14,'#272e42',{(6,4)},'#ffd34d')+dot(216,129,46,'#ffd34d',.16),(T,[144]))
    import math
    sp=''
    for i in range(34):
        r0,r1=230*.905**i,230*.905**(i+1); a,b=i*.42,(i+1)*.42+.03
        P=lambda r,t:(186+r*math.cos(t),160+r*math.sin(t))
        q=[P(r0*1.2,a),P(r0*1.12,b),P(r1*.62,b),P(r0*.66,a)]
        sp+=path('M'+'L'.join(f'{x:.0f} {y:.0f}' for x,y in q)+'z',['#e9dfce','#c3b49b'][i%2])
    spiral=line('M'+'L'.join(f'{186+230*.905**(t/3)*.64*math.cos(t/3*.42):.1f} {160+230*.905**(t/3)*.64*math.sin(t/3*.42):.1f}' for t in range(100)),'#5b4230',6)
    A['view-spiral']=(bg('#8f8069')+sp+spiral+dot(186,160,7,'#2b2320'),([186],[160]))
    roofs=''.join(f'<g transform="translate({x} {y}) rotate(-28)">{path("M-26 -26h52v52h-52z",c)}{path("M-26 -26h52v14h-52z","#fff3")}{path("M26 -26l10 10v52l-10-10zM-26 26l10 10h52l-10-10z","#0003")}</g>' for x,y,c in [(30,40,'#a9b8c5'),(100,30,'#c98a5a'),(170,34,'#e9dfce'),(40,120,'#e9dfce'),(120,104,'#8a9aa8'),(24,204,'#b3785f'),(96,186,'#a9b8c5'),(210,300,'#c98a5a'),(280,250,'#a9b8c5'),(270,340,'#e9dfce'),(150,376,'#8a9aa8'),(226,214,'#e9dfce'),(288,160,'#b3785f'),(216,384,'#a9b8c5'),(30,276,'#8a9aa8')])
    A['view-corner']=(bg('#6f8a68')+roofs+path('M-20 420L40 420 290 62 262 40-40 380z','#55585f')+line('M0 400L272 56','#ffd98a',3,'stroke-dasharray="16 12"')+''.join(f'<g transform="translate({x} {y}) rotate(-53)">{path("M-9 -5h18v10h-18z",c)}</g>' for x,y,c in [(70,326,'#d8374a'),(116,240,'#fff'),(176,190,'#ffd34d'),(210,122,'#fff')]),([42,258],[72]))
    A['view-hole']=(bg('#1d1f26')+'<clipPath id="hl"><circle cx="150" cy="176" r="92"/></clipPath><g clip-path="url(#hl)">'+path('M0 0h300v400H0z','url(#day)')+clouds+tower(150,130,40,c='#e9dfce',d='#c3b49b')+tower(96,196,46)+tower(206,184,44)+'</g>'+line('M242 176a92 92 0 1 1-184 0a92 92 0 1 1 184 0','#4a4e5a',7),([150],[176]))
    sg=''
    for x,y,w,h,c in [(0,10,110,60,'#d8374a'),(116,0,80,96,'#26304a'),(202,14,98,54,'#ffd34d'),(-6,76,60,130,'#1f6a80'),(60,82,50,90,'#f2f0ea'),(118,104,74,120,'#d8374a'),(200,76,100,70,'#4c8050'),(198,152,50,140,'#f2f0ea'),(254,152,50,100,'#d98a78'),(56,180,56,130,'#ffd34d'),(-4,214,54,110,'#d98a78'),(118,232,74,70,'#5f7f98'),(0,332,120,60,'#26304a'),(126,310,66,90,'#4c8050'),(198,300,102,46,'#d8374a'),(200,352,100,48,'#1f6a80')]:
        ink='#27344d' if c in('#f2f0ea','#ffd34d') else '#fff'; v=h>w
        n=3
        sg+=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="{c}" stroke="#0004" stroke-width="3"/>'+''.join((f'<rect x="{x+w*.3:.0f}" y="{y+h*(.1+i*.29):.0f}" width="{w*.4:.0f}" height="{h*.19:.0f}" rx="4" fill="{ink}" opacity=".85"/>' if v else f'<rect x="{x+w*(.1+i*.29):.0f}" y="{y+h*.3:.0f}" width="{w*.19:.0f}" height="{h*.4:.0f}" rx="4" fill="{ink}" opacity=".85"/>') for i in range(n))
    A['view-signs']=(bg('#14171d')+sg,(T,[133.3,266.7]))
    # ---- 도시 + 자연
    rim=[(x,y,k,a) for x,y,k,a in [(-6,40,1.5,130),(30,-8,1.4,170),(80,-14,1.3,190),(140,-20,1.3,175),(200,-14,1.4,200),(262,-6,1.5,215),(306,50,1.5,250),(308,120,1.4,265),(-8,110,1.4,100),(-10,190,1.4,80),(308,200,1.4,280),(-6,280,1.5,60),(306,290,1.5,300),(20,380,1.4,30),(290,390,1.5,330)]]
    A['mix-leaves']=(bg('url(#day)')+tower(150,110,70,c='#e9dfce',d='#c3b49b')+tower(86,200,50)+tower(214,180,50)+soft(''.join(leaf(x,y,k,a,'#35613c') for x,y,k,a in rim),4)+''.join(leaf(x+8,y+6,k*.8,a+14,'#4c8050') for x,y,k,a in rim),([150],[180]))
    A['mix-bare']=(bg('url(#night)')+block(66,70,68,330,'#c98a5a','#8a5a3c',.7)+block(150,150,60,250,'#7a6a86','#574c66',.6)+block(222,110,80,290,'#9a7a70','#6a5450',.6)+branch(300,330,-2.5,1.45,n=5)+branch(-10,300,-.75,1.0,n=4)+path('M0 372q150-26 300 0v28H0z','#14171d'),(T,[160]))
    A['mix-tree']=(bg('#c9d3dc')+windows(0,0,300,340,8,10,'#8fa3b5')+path('M0 336h300v64H0z','#8d877f')+tree(200,340,1.15),(T,[264]))
    A['mix-crack']=(bg('#9b9da2')+soft(block(170,-10,60,200,'#7f8a99','#a9b8c5',0)+block(236,30,70,160,'#8a8f98','#b5bfca',0)+block(20,20,70,170,'#8a94a3','#b5bfca',0),5)+path('M0 210h300v190H0z','#86888d')+line('M0 372l60-32 40-6 50 14 60-20 90 12','#4a4c50',7)+line('M100 338q-6-40 0-64','#4c8050',6)+leaf(100,334,.75,-62,'#6fa062')+leaf(100,334,.75,58,'#4c8050')+leaf(100,330,.5,-30,'#7fae6e')+flower(100,266,.42,'#ffd34d'),(T,[272]))
    crowns=''.join(dot(R.randint(-10,300),R.randint(212,410),R.randint(16,28),R.choice(['#3f6f45','#4c8050','#35613c','#5f8f55'])) for _ in range(120))
    A['mix-half']=(path('M0 0h300v210H0z','#77808c')+''.join(block(x,y,34,40,c,'#0002',0) for y in range(-8,200,48) for x,c in [(4,'#a9b8c5'),(46,'#e9dfce'),(88,'#8a9aa8'),(130,'#c98a5a'),(172,'#a9b8c5'),(214,'#e9dfce'),(256,'#8a9aa8')])+path('M0 206h300v194H0z','#3f6f45')+crowns+line('M0 200h300','#e3d5bb',9),([150],[200]))
    night=path('M0 0h300v200H0z','url(#night)')+''.join(block(x,y,w,200-y,c,'#33405c',.55) for x,y,w,c in [(0,120,44,'#1d2438'),(48,70,34,'#26304a'),(88,104,42,'#1d2438'),(134,44,36,'#26304a'),(174,96,46,'#1d2438'),(224,60,34,'#26304a'),(262,112,44,'#1d2438')])
    A['mix-river']=(night+flip(night,.8)+path('M0 200h300v200H0z','#1f6a8033')+line('M20 250h80M180 280h90M60 330h70','#fff5',2)+''.join(line(f'M{x} 404q{-6} -50 {d} -{h}','#14171d',5) for x,d,h in [(10,8,110),(26,-10,140),(40,14,90),(286,-12,120),(270,6,150)]),([150],[200]))
    A['mix-moon']=(bg('url(#night)')+dot(200,128,58,'#fff0cf',.18)+dot(200,128,42,'#fff0cf')+dot(188,118,8,'#e6d3ae')+dot(212,138,6,'#e6d3ae')+path('M60 400V214l70-40 96-14v240z','#12141c')+path('M196 162v-30h8v30z','#12141c')+windows(76,226,140,170,6,7,'#232838',{(1,2),(4,4)})+soft(leaf(10,400,1.8,20,'#1d2b22')+leaf(50,410,1.5,-10,'#1d2b22'),4),(T,[128]))
    A['mix-shade']=(bg('#ecd9bd')+path('M0 352h300v48H0z','#b8a088')+'<g opacity=".5">'+soft(branch(196,352,-1.57,1.25,'#5b4a3c',5)+''.join(leaf(196+R.randint(-95,95),180+R.randint(-90,70),R.uniform(.25,.42),R.randint(0,360),'#5b4a3c') for _ in range(46)),1.6)+'</g>'+path('M34 96h54v84H34z','#fffdf6')+path('M40 102h42v72H40z','#5f7f98'),(T,[180]))
    # ---- 자연
    A['land-alone']=(bg('#e8eef0')+path('M0 326q150-12 300 0v74H0z','#f7f9fa')+f'<g opacity=".95">{tree(150,342,.72)}</g>'+'<ellipse cx="156" cy="344" rx="34" ry="5" fill="#0002"/>',([150],[304]))
    A['land-curve']=(path('M0 0h300v112H0z','url(#dusk)')+path('M0 116q60-60 130-20t170-34v60H0z','#6f8fa8')+path('M0 110h300v290H0z','url(#grass)')+path('M0 400C30 330 330 340 280 260 240 200 60 236 96 176 114 146 176 150 196 112h12C200 160 150 160 142 178 130 214 320 190 330 270 340 360 150 350 150 400z','#bfe0ec')+line('M70 384C110 330 320 344 298 262','#fff8',3)+tree(40,250,.5)+tree(248,176,.35)+tree(196,330,.6),(T,[112]))
    A['land-front']=(path('M0 0h300v170H0z','url(#dusk)')+f'<g transform="translate(60 4) scale(.62 .55)">{mountain}</g>'+path('M0 166h300v90H0z','url(#lake)')+path('M0 250h300v150H0z','#6b6f76')+'<ellipse cx="216" cy="330" rx="50" ry="22" fill="#565a61"/><ellipse cx="256" cy="268" rx="26" ry="9" fill="#7d828a"/><ellipse cx="190" cy="262" rx="16" ry="6" fill="#565a61"/>'+path('M10 374L46 262l44-44 40 38 52 118q-86 30-172 0z','#3b3f47')+path('M46 262l44-44 40 38-34 22z','#6b7079')+path('M96 278l34-22 52 118q-40 14-74 14z','#2b2e35'),(T,[288]))
    look=''
    for i in range(12):
        a=i*math.pi/6+.2; c,s_=math.cos(a),math.sin(a); X,Y=150+300*c,200+300*s_; x,y=150+58*c,200+66*s_; n=16
        look+=path(f'M{X-n*s_:.0f} {Y+n*c:.0f}L{x:.0f} {y:.0f}L{X+n*s_:.0f} {Y-n*c:.0f}z',['#5b4230','#4a3426'][i%2])+''.join(dot(round(150+r*c+R.randint(-16,16)),round(200+r*1.1*s_+R.randint(-16,16)),R.randint(13,22),R.choice(['#4c8050','#6fa062','#e2a92b','#5f8f55']),.88) for r in (84,112,140,176,215))
    A['land-look']=(bg('url(#day)')+look,([150],[200]))
    A['land-cave']=(bg('#14171d')+path('M70 330q-26-110 6-180 34-72 92-64 66 10 70 96 4 86-22 148z','url(#day)')+'<clipPath id="cv"><path d="M70 330q-26-110 6-180 34-72 92-64 66 10 70 96 4 86-22 148z"/></clipPath><g clip-path="url(#cv)">'+f'<g transform="translate(66 110) scale(.56)">{mountain}</g>'+path('M0 262h300v90H0z','url(#lake)')+'</g>'+path('M0 330h300v70H0z','#1d2026')+line('M76 150q34-72 92-64 66 10 70 96','#3a3f49',6),([150],[184]))
    pat=''.join(path(f'M-10 {y}'+''.join(f'q{25} {-20-(i%3)*6} 50 0t50 0' for i in range(4))+f'v14'+''.join(f'q-25 {-10-(i%3)*4} -50 0t-50 0' for i in range(4))+'z',['#b98d5f','#a87c50'][k%2]) for k,y in enumerate(range(0,440,27)))
    A['land-pattern']=(bg('#e2bd8c')+f'<g transform="rotate(-14 150 200) scale(1.25) translate(-40 -40)">{pat}</g>',(T,[133.3,266.7]))
    rays=''.join(f'<path fill="#fff7dc" opacity=".85" d="M-3 0L0 -{70 if i%2 else 104}L3 0z" transform="translate(200 136) rotate({i*22.5+8})"/>' for i in range(16))
    A['land-spark']=(bg('url(#dusk)')+dot(200,136,70,'#fff0cf',.3)+rays+dot(200,136,15,'#fffdf0')+path('M0 340q150-50 300 0v60H0z','#14171d')+branch(330,250,-2.45,1.35,n=5)+line('M300 400Q232 260 206 130T190 0','#14171d',15),(T,[136]))
    trees=''.join(tree(x,40,.9) for x in (20,90,170,250))
    A['land-float']=(bg('url(#lake)')+flip(f'<g opacity=".6">{trees}</g>',.75,40)+f'<g opacity=".7" transform="translate(0 110)">{clouds}</g>'+path('M0 0h300v400H0z','#1f6a8033')+line('M150 300h90M190 330h70M20 230h60','#fff6',2)+''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*.45:.0f}" fill="{c}"/>' for x,y,r,c in [(100,300,62,'#4c8050'),(236,372,44,'#3f6f45'),(24,378,36,'#5f8f55')])+path('M100 300l60-16 4 18z','#2c6f8f')+f'<g transform="translate(96 284) scale(.44 .34)">{"".join(f"""<ellipse cy="-44" rx="26" ry="50" fill="{c}" stroke="#0001" stroke-width="2" transform="rotate({a})"/>""" for a,c in [(-80,"#f4a7b5"),(80,"#f4a7b5"),(-45,"#f7bcc7"),(45,"#f7bcc7"),(0,"#fbd3da")])}</g>',(T,[288]))
    # ---- 도시·건물
    A['city-shape']=(bg('url(#day)')+clouds.replace('cy="78"','cy="190"').replace('cy="66"','cy="180"').replace('cy="128"','cy="236"')+path('M0 0h300L206 104l-60 12-52-14zM0 0l94 102-10 70 14 60-6 62L0 400z','#6b5a50')+path('M0 0h300L206 104l-60 12-52-14z','#8a7464')+path('M300 0v400l-90-100 8-74-12-60v-62z','#54463e')+path('M0 400l92-106 60-10 58 16 90 100z','#75624f')+line('M30 60L92 148M22 130l66 50M20 220l72 6M20 310l70-46M270 60l-60 88M280 140l-64 40M280 230l-64-8M270 330l-58-60M90 24l20 74M150 20v90M214 24l-18 78M90 376l22-80M150 384v-94M216 376l-20-74','#ffffff26',5),([150],[200]))
    prow=path('M150 40L0 120v280h150z','#e9dfce')+path('M150 40l150 80v280H150z','#a89a88')
    for i in range(9):
        y=62+i*38
        for j in range(5):
            t0,t1=j*30+8,j*30+24; f=lambda t:y+t*.53*(1-i*.11)
            for sgn,c in ((-1,'#8f8069'),(1,'#5f5446')): prow+=path(f'M{150+sgn*t0} {f(t0)+8:.0f}L{150+sgn*t1} {f(t1)+8:.0f}v20L{150+sgn*t0} {f(t0)+28:.0f}z',c)
    A['city-prow']=(bg('url(#day)')+prow+line('M150 40v360','#fff9',2)+path('M0 376h300v24H0z','#6b6660')+person(196,388,44),([150],[]))
    A['city-rhythm']=(bg('#d8ccba')+''.join(path(f'M{x} {y}h44v36h-44z','#7a6a5a' if (x*3+y)%7 else '#ffd98a')+path(f'M{x-4} {y+36}h52v12h-52z',['#c98a5a','#5f7f98','#b9a58c'][(x//60+y//66)%3])+path(f'M{x+20} {y}h4v36h-4z','#fff8') for x in range(8,300,60) for y in range(-20,420,66)),(T,[133.3,266.7]))
    old=tower(150,90,110,c='#c98a5a',d='#a86f45')
    mir=''.join(f'<g transform="translate({x} {y})"><clipPath id="m{x}_{y}"><path d="M2 2h71v62H2z"/></clipPath><g clip-path="url(#m{x}_{y})">{path("M0 0h75v66H0z","url(#day)")}<g transform="translate({-x+R.randint(-9,9)} {-y+R.randint(-7,7)}) skewX({R.randint(-5,5)})">{clouds}{old}</g></g></g>' for x in range(0,300,75) for y in range(0,400,66))
    A['city-mirror']=(bg('#33485c')+mir+path('M0 0h150L0 300z','#fff','opacity=".12"'),([150],[180]))
    A['city-slash']=(bg('url(#day)')+f'<g transform="rotate(27 150 200)">{path("M150 -200h300v800H150z","#e9dfce")}{path("M150 -200h26v800h-26z","#c3b49b")}'+''.join(path(f'M190 {y}h170v18H190z','#5f7385') for y in range(-180,600,46))+'</g>',(T,[133.3,266.7]))
    A['city-dark']=(bg('#ecc98f')+windows(20,24,260,330,4,5,'#8a5a3c')+path('M0 384h300v16H0z','#b8a088')+path('M0 0h300v400z','#12141c','opacity=".93"')+person(96,388,64),([150],[200]))
    return A

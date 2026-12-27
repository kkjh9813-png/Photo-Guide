# 흔하지 않은 구도의 예시 그림 76장과 즉석 구도 그림 7장. make.py의 사람, 나무, 건물 그리기를 빌려 쓴다 (모두 새로 그린 것)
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
    OP='opacity=".42"'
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
    # ---- 인물 (영화 같은 스냅)
    side,cup,cake,potted,lamp,pane,bag=(m[k] for k in ('side','cup','cake','potted','lamp','pane','bag'))
    def clip(i,shape,s): return f'<clipPath id="{i}">{shape}</clipPath><g clip-path="url(#{i})">{s}</g>'
    def chair(x,y,k,c='#e2a92b',d='#ffd34d'): return f'<g transform="translate({x} {y}) scale({k})"><path stroke="#5b4230" stroke-width="6" d="M-34 0l8-50M34 0l-8-50"/><rect x="-42" y="-70" width="84" height="24" rx="10" fill="{c}"/><path fill="{d}" d="M-38-68q-10-86 38-86t38 86z"/></g>'
    def sit(x,y,k,f=1): return f'<g transform="translate({x} {y}) scale({k*f} {k})"><path fill="#27344d" d="M-14 0h52q12 0 12 14l4 62h-16l-8-52h-46z"/><path fill="#f2f0ea" d="M38 74h24q6 8-2 10H36z"/><path fill="#ffd34d" d="M-18 6q-6-66 14-76 18-4 22 14l4 62z"/><path fill="#e2a92b" d="M2-58q18 24 30 50l-8 8q-20-16-30-40z"/><path fill="#e9b893" d="M-2-82h10v16H-2z"/><circle cx="4" cy="-92" r="15" fill="#e9b893"/><path fill="#33221c" d="M-12-84q-8-28 14-28 20 0 18 16-10-4-14-6-2 14-8 20z"/></g>'
    A['person-mirror']=(bg('#cbbda9')+path('M0 0h300v400H0z','#8a6b52','opacity=".25"')+clip('mr','<ellipse cx="196" cy="180" rx="84" ry="128"/>',path('M0 0h300v400H0z','url(#lake)')+face(200,152,.8))+'<ellipse cx="196" cy="180" rx="84" ry="128" fill="none" stroke="#7a4a2c" stroke-width="10"/>'+soft(dot(40,250,66,'#33221c')+path('M-80 420q0-130 110-130t130 130z','#e2a92b'),4),(T,[152]))
    rain=''.join(line(f'M{x} {y}l-5 22','#fff',1.6,'opacity=".5"') for x,y in [(R.randint(0,300),R.randint(0,380)) for _ in range(60)])
    A['person-umbrella']=(bg('url(#night)')+dot(50,120,26,'#ffd98a',.3)+dot(258,90,34,'#ffd98a',.25)+path('M0 356h300v44H0z','#26304a')+person(150,356,210)+line('M176 270V100','#e9dfce',4)+'<g transform="translate(0 -26)">'+path('M40 166Q60 70 150 64q90 6 110 102-18-14-36 0-18-14-37 0-18-14-37 0-18-14-37 0-18-14-37 0-18-14-36 0z','#d8374a')+path('M150 64q-34 40-37 102 18-14 37 0 18-14 37 0-3-62-37-102z','#b32c3d')+'</g>'+rain,([150],[240]))
    A['person-peek']=(bg('#1b1714')+path('M96 0h112v400H96z','url(#wall)')+path('M96 330h112v70H96z','url(#wood)')+pane(116,60,72,110)+person(150,352,240)+path('M0 0h96v400H0z','#2b2320')+path('M208 0h92v400h-92z','#3a2e27')+path('M208 0h12v400h-12z','#5b4230')+dot(232,214,7,'#e2a92b'),([150],[224]))
    A['person-shoulder']=(bg('#5f7f78')+dot(60,70,34,'#fff',.15)+dot(250,60,44,'#ffd98a',.25)+face(200,146,1.0)+path('M90 344h220v60H90z','#ffd34d')+soft(path('M-120 420q0-190 120-206 90 10 116 206z','#2b3550')+dot(20,176,78,'#33221c'),6),(T,[144]))
    A['person-half']=(bg('#dcd3c6')+face(284,160,1.9)+path('M0 0h150L0 220z','#fff','opacity=".25"'),([42,258],[160]))
    A['person-step']=(bg('#b9a58c')+''.join(path(f'M0 {y}h300v{h}H0z',['#e9dfce','#cdbda5'][i%2]) for i,(y,h) in enumerate([(j*25,25) for j in range(16)]))+line('M300 0L170 400','#5b4230',7)+line('M250 150v52M212 268v52M288 36v50','#5b4230',4)+person(100,200,122),(T,[144]))
    A['person-window']=(bg('#2b2723')+path('M0 20h74v300H0z','url(#day)')+path('M66 14h12v312H66z','#fffdf6')+path('M74 30l170 110v260H74z','#fff3cf','opacity=".16"')+clip('wf','<path d="M0 0h200v400H0z"/>',face(200,146,1.35))+clip('ws','<path d="M200 0h100v400H200z"/>',face(200,146,1.35)+path('M200 0h100v400H200z','#17120f','opacity=".68"')),(T,[144]))
    A['person-wind']=(bg('url(#day)')+clouds+path('M0 300q150-26 300 0v100H0z','url(#grass)')+person(200,358,240)+path('M192 206q-60-24-120 8-34 16-62 0 24 34 66 24 60-16 116 2z','#d8374a')+path('M188 134q-40-22-70 6 36-8 72 14z','#33221c')+path('M184 262q-40 10-52 50 30-10 58 0z','#ffd34d')+line('M20 120h60M40 262h50M12 330h70','#fff8',3),(T,[232]))
    ghosts=lambda xs,o: '<g opacity="%s">'%o+soft(''.join(dark(person(x,f,h)) for x,f,h in xs),5)+'</g>'
    A['person-crowd']=(bg('#a9a59d')+path('M0 0h300v190H0z','#8d949c')+block(0,-10,90,200,'#7d8791','#9aa5af',0)+block(206,-10,100,200,'#7d8791','#9aa5af',0)+ghosts([(40,330,190),(86,320,176),(224,326,184),(268,334,196)],.45)+person(150,324,194)+ghosts([(14,410,290),(292,410,300)],.6),([150],[224]))
    A['person-sit']=(bg('url(#rose)')+path('M0 300h300v100H0z','url(#lake)')+path('M0 316h232v84H0z','#8a8f98')+path('M0 316h232v12H0z','#a9aeb6')+sit(100,316,1.12),(T,[256]))
    A['person-train']=(bg('#33383f')+clip('tw','<rect x="24" y="50" width="252" height="230" rx="22"/>',path('M0 0h300v400H0z','url(#dusk)')+hill(210)+path('M0 206h300v90H0z','url(#grass)')+''.join(line(f'M{R.randint(0,200)} {y}h{R.randint(50,120)}','#fff6',2) for y in range(216,280,10)))+line('M46 50h208a22 22 0 0 1 22 22v186a22 22 0 0 1-22 22H46a22 22 0 0 1-22-22V72a22 22 0 0 1 22-22z','#5a616b',7)+side(258,168,1.15,-1)+path('M0 300h180v14H0z','#5a616b'),([42,258],[168]))
    A['person-bokeh']=(bg('#14182a')+''.join(dot(R.randint(0,300),R.randint(0,300),R.randint(12,30),R.choice(['#ffd98a','#d98a78','#7fb3d6','#ffd34d']),round(R.uniform(.25,.6),2)) for _ in range(34))+path('M-32 380h264v24H-32z','#ffd34d')+face(100,148,1.2),(T,[148]))
    # ---- 카페
    table=path('M0 270h300v130H0z','url(#wood)')
    A['cafe-steam']=(bg('#231d1a')+path('M240 0h60v270h-60z','#fff3cf','opacity=".16"')+table+soft(line('M84 232q-24-36 0-70t0-76','#fff',9,'opacity=".55"')+line('M116 232q24-40 0-76t6-70','#fff',8,'opacity=".45"'),4)+'<ellipse cx="100" cy="312" rx="66" ry="9" fill="#0004"/>'+path('M58 236h84l-10 66q-2 8-12 8H80q-10 0-12-8z','#fbfaf7')+line('M140 250q30 0 24 22-4 16-28 14','#fbfaf7',8),(T,[272]))
    A['cafe-hand']=(m['cloth']+cup(150,216,50)+path('M300 330L214 246q-14-14-28-8l-14 8q-4 12 10 14l8 2q-8 10 4 16 4 14 18 14L300 400z','#e9b893')+path('M300 312l-52-40-34 48 86 80z','#5f7f98'),([150],[216]))
    A['cafe-seat']=(bg('url(#wall)')+pane(20,24,130,130)+path('M0 210h300v190H0z','#b8a088')+chair(200,226,1.05,'#5f7f98','#7f9cb3')+path('M0 262h300v138H0z','url(#wood)')+soft(cup(96,356,58),2),(T,[144]))
    A['cafe-glow']=(bg('#3a241a')+dot(150,150,150,'#ffb54a',.35)+dot(150,170,90,'#ffd98a',.35)+table+path('M150 300L60 400h180z','#ffb54a','opacity=".5"')+path('M92 96h116l-12 210h-92z','#fff','opacity=".25"')+path('M98 146h104l-9 152h-86z','#e2802b')+path('M98 146h104l-3 40H101z','#ffc94d')+'<g fill="#fff" opacity=".6"><rect x="116" y="156" width="30" height="30" rx="5" transform="rotate(12 130 170)"/><rect x="156" y="170" width="28" height="28" rx="5" transform="rotate(-14 170 184)"/><rect x="128" y="200" width="28" height="28" rx="5" transform="rotate(24 142 214)"/></g>'+line('M170 140L196 56','#fffdf6',7),([150],[208]))
    A['cafe-crop']=(m['cloth']+cake(262,316,88)+'<g transform="translate(76 150) rotate(20)" stroke="#b9bec4" stroke-width="5" stroke-linecap="round" fill="none"><path d="M0 0v110M-10-34v22q0 12 10 12t10-12v-22M0-34v34"/></g>',([42,258],[312]))
    A['cafe-shadow']=(bg('#e2bd8c')+f'<g transform="rotate(-24 150 200)">{path("M-80 -100h460v600H-80z","#6b4a30",chr(111)+"pacity=\".42\"")}{"".join(path(f"M{x} {y}h84v120h-84z","#f3d6a8") for x in (-40,60,160,260) for y in (-60,76,212,348))}</g>'+path('M206 268l-150-76-20 44 150 60z','#6b4a30','opacity=".45"')+cup(200,266,36),(T,[264]))
    # ---- 실내
    A['room-beam']=(bg('#5b5048')+path('M0 0h300v196H0z','#6b5f55')+path('M0 196h300v8H0z','#8a7c6f')+'<g fill="#ffe2a0">'+path('M150 216h54l22 50h-60zM212 216h48l34 50h-60zM170 276h60l26 64h-68zM240 276h56l44 64h-74z','#ffe2a0')+'</g>'+path('M300 40L170 216h110l20-20z','#ffe2a0','opacity=".12"')+potted(52,232,1),(T,[256]))
    A['room-mirror']=(bg('#d9cdbd')+path('M0 320h300v80H0z','url(#wood)')+clip('rm','<path d="M58 300V120a42 42 0 0 1 84 0v180z"/>',path('M0 0h300v400H0z','#8fa7a0')+pane(74,110,40,64)+path('M50 262h110v50H50z','#9a6a42')+f'<g transform="translate(110 280) scale(.5)">{m["sofa"](0,0,1)}</g>')+line('M58 302V120a42 42 0 0 1 84 0v182z','#7a4a2c',8)+potted(226,340,1.1),(T,[168]))
    A['room-layers']=(bg('#cbbda9')+path('M44 30h212v370H44z','#fffdf6')+path('M58 44h184v356H58z','#a8a08f')+path('M92 84h116v300H92z','#fffdf6')+path('M102 94h96v290h-96z','#7f7768')+path('M122 124h56v210h-56z','#fffdf6')+path('M128 130h44v204h-44z','#ffe2a0')+path('M58 400l44-60h96l44 60z','url(#wood)')+path('M128 334h44l10 14h-64z','#9a6a42')+person(150,334,92),([150],[192]))
    A['room-floor']=(bg('url(#wall)')+path('M0 0h300L230 60H70z','#f7f1e6')+pane(112,86,76,86)+path('M0 236h300v164H0z','url(#wood)')+''.join(line(f'M{150+d*.5} 236L{150+d*3} 400','#0002',2) for d in range(-150,151,25))+m['sofa'](238,256,.62)+lamp(44,262,.8)+'<ellipse cx="150" cy="392" rx="150" ry="34" fill="#d98a78"/>'+path('M50 340q34-22 60 0l22 26q-40 14-86 0z','#5f7f98')+path('M60 344q24-14 42 2l-10 10H64z','#33485c'),([150],[200]))
    A['room-empty']=(bg('#d8dfd8')+path('M0 332h300v68H0z','url(#wood)')+path('M0 326h300v6H0z','#fffdf6')+path('M60 40h90l70 130H130z','#fff','opacity=".4"')+chair(258,350,.9),([42,258],[288]))
    folds=lambda x0,x1,n,o: ''.join(path(f'M{x0+(x1-x0)*i/n:.0f} 0h{(x1-x0)/n+1:.0f}v400h{-(x1-x0)/n-1:.0f}z',['#fffdf6','#ece4d6'][i%2],f'opacity="{o}"') for i in range(n))
    A['room-curtain']=(bg('url(#day)')+tree(204,300,1.5)+path('M0 292h300v108H0z','url(#grass)')+folds(-4,164,9,.86)+folds(238,304,4,.86),(T,[180]))
    # ---- 일반
    A['free-hands']=(bg('#5b6b5a')+soft(dot(60,80,50,'#fff',.1)+dot(260,300,70,'#fff',.08))+line('M150 210q-6 70 10 150','#4c8050',7)+flower(150,170,.62,'#fff')+path('M-10 330q80-70 134-68 26-4 44 8 10 8-4 16l-26 4q30 0 34 10t-16 14q-60 14-90 34L-10 400z','#e9b893')+path('M-10 318l56-40 40 66-96 66z','#ffd34d'),([150],[208]))
    leafs=''.join(leaf(R.randint(0,300),R.randint(10,400),R.uniform(.35,.65),R.randint(0,360),R.choice(['#e2802b','#d8374a','#e2a92b','#b3581f'])) for _ in range(90))
    shoe=lambda x: f'<rect x="{x-22}" y="306" width="44" height="120" rx="22" fill="#f2f0ea"/><rect x="{x-14}" y="350" width="28" height="60" rx="8" fill="#5f7f98"/><path d="M{x-10} 340h20M{x-10} 350h20" stroke="#27344d" stroke-width="3"/>'
    A['free-feet']=(bg('#7a5a3c')+leafs+shoe(120)+shoe(180),([150],[328]))
    A['free-lone']=(bg('#e8dccb')+path('M250 326l-150-50-6 14 150 50z','#0002')+'<circle cx="258" cy="318" r="25" fill="#e2802b"/><circle cx="250" cy="309" r="7" fill="#fff5"/>'+leaf(260,296,.26,40,'#4c8050'),([42,258],[320]))
    A['free-repeat']=(bg('#8fb0a0')+''.join(f'<g transform="translate({x+(y//86%2)*20-10} {y}) rotate(-8)"><path fill="{c}" d="M-26 0a26 26 0 0 1 52 0z"/><path fill="{d}" d="M-9 0a9 26 0 0 1 18 0z"/><path d="M0 0v22q0 8 8 6" stroke="#5b4230" stroke-width="3" fill="none"/></g>' for y in range(20,440,86) for x in range(0,340,66) for c,d in [('#d8374a','#f2b9a4')]),(T,[133.3,266.7]))
    A['free-through']=(bg('#6f8a68')+soft(tower(60,120,60)+tower(240,150,70,c='#e9dfce',d='#c3b49b')+path('M0 300h300v100H0z','url(#grass)'),7)+clip('gl','<path d="M66 60h168l-18 280H84z"/>',path('M0 0h300v400H0z','url(#day)')+tower(150,120,64,c='#c98a5a',d='#a86f45')+path('M0 300h300v100H0z','url(#grass)'))+path('M66 60h168l-18 280H84z','#fff','opacity=".14"')+line('M66 60h168l-18 280H84z','#fff',4,'opacity=".8"')+path('M84 74h16l10 250H98z','#fff','opacity=".4"'),([150],[192]))
    A['free-color']=(bg('#5f8f8a')+''.join(f'<ellipse cx="{x+(y//50%2)*24}" cy="{y}" rx="23" ry="21" fill="{R.choice(["#7fb0a8","#74a69e","#8bbab2"])}"/><ellipse cx="{x+(y//50%2)*24-7}" cy="{y-7}" rx="6" ry="4" fill="#fff4"/>' for y in range(6,420,50) for x in range(-20,320,50))+dot(200,256,26,'#ffd34d')+dot(192,248,6,'#fff',.6),(T,[256]))
    # ---- 즉석 구도. 노란 선은 앱이 화면에서 찾은 선이라는 뜻
    Y='#ffd60a'
    found=lambda d: line(d,'#000',8,'opacity=".45"')+line(d,Y,5)
    A['now-mine']=(bg('url(#dusk)')+path('M0 262h300v138H0z','url(#sea)')+path('M0 262h300v26H0z','#5b4230')+person(200,262,150)+found('M0 262h300'),(T,[266.7]))
    A['now-space']=(bg('#d9e4e6')+path('M0 352h300v48H0z','#b8c6c9')+person(64,352,96)+f'<path d="M112 34h166v290H112z" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="12 10"/>',(T,[]))
    A['now-lead']=(bg('url(#day)')+hill(170)+path('M0 168h300v232H0z','url(#grass)')+path('M0 400L186 168h28L300 330v70z','#b9a58c')+person(200,196,84)+found('M0 400L186 170')+found('M300 332L214 170'),(T,[168]))
    A['now-thirds']=(bg('url(#rose)')+path('M0 300h300v100H0z','url(#lake)')+path('M150 292q50 18 100 0l-12 26h-74z','#5b4230')+path('M198 288V170l46 104z','#fff')+path('M192 288V190l-30 88z','#f2e4d0'),(T,[266.7]))
    A['now-tri']=(m['cloth']+m['cup'](150,116,38)+m['cake'](78,268,38)+m['book'](226,272,.9)+found('M150 116L78 268L226 272z'),([150],[200]))
    A['now-frame']=(bg('#4a3f37')+path('M58 52h184v296H58z','url(#day)')+path('M58 250h184v98H58z','url(#grass)')+tree(150,276,1.15)+found('M58 52h184v296H58z'),([150],[200]))
    A['now-sym']=(m['arch']+found('M150 24v352'),([150],[]))
    m['kit']=dict(bg=bg,dark=dark,soft=soft,flip=flip,path=path,line=line,dot=dot,windows=windows,block=block,leaf=leaf,branch=branch,clip=clip,chair=chair,sit=sit,far=far,mountain=mountain,skyline=skyline,grass=grass)  # extra.py도 쓴다
    return A

# 셀카 구도의 예시 그림 16장. make.py의 얼굴과 배경 그리기를 빌려 쓴다 (모두 새로 그린 것)
T=[100,200]  # 삼분할 세로선
def pictures(m):
    face0,side,flower,tower,tree,hill,clouds,pane=(m[k] for k in ('face','side','flower','tower','tree','hill','clouds','pane'))
    head=face0
    def face(x,y,k): return head(x,y,k).replace('M-110 200q','M110 560H-110V200q')  # 몸이 화면 아래까지 이어지게
    def bg(f): return f'<path fill="{f}" d="M0 0h300v400H0z"/>'
    def path(d,f,x=''): return f'<path fill="{f}" d="{d}" {x}/>'
    def line(d,c,w,x=''): return f'<path fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" d="{d}" {x}/>'
    def dot(x,y,r,f,o=1): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" opacity="{o}"/>'
    def turn(s,a,x,y): return f'<g transform="rotate({a} {x} {y})">{s}</g>'
    # 다른 사람: 옷, 머리, 살색만 바꾼다
    def other(s,top,hair,skin='#e9b893'): return s.replace('#ffd34d',top).replace('#33221c',hair).replace('#e9b893',skin)
    # 폰을 든 팔. 어깨에서 화면 아래 모서리로 갈수록 굵어진다
    def arm(x,y,right=1,c='#ffd34d'):
        e=300 if right else 0; s=1 if right else -1
        return path(f'M{x} {y}q{34*s} 6 {(e-x)*.6:.0f} 60L{e} {y+118}V400H{e-96*s}L{x-26*s} {y+70}z',c)
    A={}
    room=bg('#8fb0a0')+dot(40,90,46,'#fff',.14)+dot(262,60,60,'#fff',.12)
    A['selfie-high']=(room+arm(210,322)+face(150,160,1.2),([150],[160]))
    turned=lambda x,y,k: f'<g transform="translate({x} {y}) scale({k})"><path fill="#33221c" d="M-64 96q-16-66-8-104 10-62 68-62 60 0 62 60 2 20-6 34l-14 40-20 32z"/><path fill="#ffd34d" d="M102 560H-116V200q2-76 66-88l44-8 44 8q58 12 58 88z"/><path fill="#dba981" d="M-26 60h42v50q-20 16-42 0z"/><path fill="#e9b893" d="M-44-14q2-46 50-46 42 0 46 40l2 22 8 16-9 5 0 12q-6 34-44 38-48-6-53-70z"/><path fill="#33221c" d="M-50 4q-6-68 52-68 48 0 54 50-22-22-50-26-26 24-46 26-6 6-10 18z"/><circle cx="8" cy="2" r="5" fill="#33221c"/><circle cx="38" cy="2" r="4.500" fill="#33221c"/><path d="M-2-12q10-6 19-1M32-13q6-4 13 0M8 46q14 11 26-2" stroke="#33221c" stroke-width="3.500" fill="none" stroke-linecap="round"/><circle cx="-8" cy="24" r="9" fill="#f0907a" opacity=".45"/><circle cx="40" cy="24" r="7" fill="#f0907a" opacity=".45"/></g>'
    A['selfie-angle']=(bg('#c9674a')+dot(60,70,60,'#fff',.1)+arm(210,322)+turned(150,160,1.2),([150],[160]))
    street=path('M0 0h300v400H0z','url(#day)')+tower(196,90,64,c='#e9dfce',d='#c3b49b')+tower(262,130,60,c='#c98a5a',d='#a86f45')+tower(140,170,44,c='#a9b8c5')+path('M0 330h300v70H0z','#9b9389')
    A['selfie-thirds']=(street+arm(60,290,0)+face(100,152,.98),(T,[152]))
    mount=path('M0 0h300v300H0z','url(#day)')+clouds+path('M-20 290L84 96l40 58 34-44 142 180z','#8fa7ba')+path('M84 96l-30 56 18-9 14 12 14-15 20 3z','#fff')+path('M0 260h300v140H0z','url(#lake)')
    A['selfie-bg']=(mount+arm(238,344)+face(200,264,.62),(T,[264]))
    A['selfie-close']=(bg('#5f7f78')+face(150,176,2.25),([150],[168]))
    A['selfie-half']=(bg('#e2a92b')+dot(210,110,70,'#fff',.12)+face(36,168,1.75),([42,258],[168]))
    A['selfie-peek']=(path('M0 0h300v400H0z','url(#day)')+clouds+tower(66,120,58,c='#e9dfce',d='#c3b49b')+tower(232,80,66,c='#a9b8c5')+face(150,340,1.25),([150],[320]))
    A['selfie-sky']=(path('M0 0h300v400H0z','url(#day)')+clouds+line('M196 60l14 8 14-8M236 88l10 6 10-6','#fff',4)+arm(62,350,0)+face(100,248,.95),(T,[248]))
    leaf=lambda x,y,a,c: f'<path fill="{c}" d="M0 0q-9-16 0-40 9 24 0 40z" transform="translate({x} {y}) rotate({a})"/>'
    lawn=bg('#5f8f55')+''.join(leaf((i*53)%310,(i*97)%410,(i*41)%360,['#6fa062','#4e7d43','#7fae6e'][i%3]) for i in range(90))
    hair=path('M60 210q-46-70 0-130 90-80 180 0 48 70 0 130-90 50-180 0z','#33221c')
    A['selfie-top']=(lawn+hair+flower(48,72,.36,'#fff')+flower(262,98,.4)+flower(40,300,.3)+face(150,168,1.15)+arm(210,318),([150],[168]))
    A['selfie-gaze']=(path('M0 0h300v400H0z','url(#rose)')+path('M0 250h300v150H0z','url(#lake)')+dot(236,150,20,'#fff6dc')+side(100,152,1.15),(T,[152]))
    A['selfie-light']=(bg('url(#wall)')+pane(14,24,84,190)+path('M98 24l202 60v316H98z','#fff','opacity=".22"')+face(150,160,1.2)+path('M80 60q-20 90 0 170l30 6q-24-90 0-176z','#fff','opacity=".28"')+arm(210,322),([150],[160]))
    A['selfie-dusk']=(path('M0 0h300v400H0z','url(#dusk)')+path('M0 262h300v138H0z','url(#sea)')+dot(200,168,96,'#ffd98a',.35)+f'<g stroke="#ffd98a" stroke-width="10" stroke-linejoin="round">{face(200,168,1.0)}</g>'+face(200,168,1.0),(T,[168]))
    mug='<g transform="translate(182 214)"><path fill="#fbfaf7" d="M-30-30h60l-5 62q-2 8-10 8h-30q-8 0-10-8z"/><path d="M29-18q24 0 20 20-4 14-24 12" fill="none" stroke="#fbfaf7" stroke-width="8"/><ellipse cy="-30" rx="30" ry="7" fill="#8a5630"/></g>'
    A['selfie-hand']=(bg('#7d5434')+dot(250,70,50,'#ffd98a',.3)+dot(40,50,34,'#ffd98a',.22)+face(100,160,1.15)+path('M250 400L214 262q-10-22-34-18l-22 4q-6 10 8 12l10 2q-8 12 6 18 6 14 20 14l4 106z','#e9b893')+mug+path('M160 246q20-10 40 2l-2 12q-20-8-38-2z','#e9b893'),(T,[160]))
    night=path('M0 0h300v400H0z','url(#night)')
    A['selfie-tilt']=(turn(path('M-120 -120h560v700h-560z','url(#night)')+tower(30,110,70,460,c='#4c5570',d='#3b435b')+tower(262,70,80,460,c='#465069',d='#363e55')+dot(212,60,14,'#fff0cf')+face(150,168,1.15),-12,150,200)+arm(214,322),([150],[168]))
    friend=lambda x,y,k: other(face(x,y,k),'#5f7f98','#7a4a2c','#f0c9a8')
    third=lambda x,y,k: other(face(x,y,k),'#d8374a','#1b1d22','#c98f66')
    A['selfie-duo']=(path('M0 0h300v400H0z','url(#rose)')+path('M0 300h300v100H0z','url(#lake)')+turn(friend(98,180,.92),8,98,240)+turn(face(204,176,.96),-8,204,240)+arm(262,300),([150],[168]))
    A['selfie-group']=(path('M0 0h300v400H0z','url(#day)')+clouds+path('M0 280h300v120H0z','url(#grass)')+third(60,132,.62)+friend(146,164,.76)+face(230,204,.92)+arm(276,330),([150],[168]))
    return A

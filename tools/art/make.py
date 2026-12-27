# 예시 그림 256장 (모두 새로 그린 것), 300x400
# 준비: pip install playwright && playwright install chromium   실행: python tools/art/make.py   일부만: python tools/art/make.py selfie-
import os,json,sys
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(HERE,'../../App/Assets.xcassets/Examples')
def g(i,a,b): return f'<linearGradient id="{i}" x2="0" y2="1"><stop stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>'
DEF='<defs>'+g('dusk','#2f6f9f','#f6c7a1')+g('sea','#e9a987','#1f6a80')+g('day','#4a9bd6','#d5ecf7')+g('lake','#cfe6ee','#2c6f8f')+g('wood','#c89666','#9a6a42')+g('wall','#e8dfd2','#cbbda9')+g('grass','#8fb56a','#4e7d43')+g('table','#efe7dc','#d8c9b6')+g('night','#26304a','#7a6a86')+g('rose','#f2b9a4','#fbe3d2')+'</defs>'
def person(x,feet,h):  # 키 203인 그림을 옮기고 줄인다
    k=h/203
    return f'''<g transform="translate({x-151*k} {feet-381*k}) scale({k})"><path fill="#27344d" d="M136 296h30l3 78h-12l-5-52-6 52h-12z"/><path fill="#f2f0ea" d="M128 374h16v7h-20zM157 374h13l5 7h-18z"/><path fill="#ffd34d" d="M137 214q14-8 28 0l10 88h-46z"/><path fill="#e2a92b" d="M155 211q8 0 10 3l10 88h-15z"/><path fill="#ffd34d" d="M137 215q-10 8-12 52l9 2 9-36zM165 215q11 9 13 50l-9 3-9-36z"/><path fill="#e9b893" d="M146 204h10v10h-10z"/><circle cx="151" cy="196" r="14" fill="#e9b893"/><path fill="#33221c" d="M136 200q-3-22 15-22 18 0 16 20l-2 10q-1-16-8-19-8 5-17 4l-1 13z"/></g>'''
def cup(x,y,r,c='#fff'):
    return f'<ellipse cx="{x+4}" cy="{y+8}" rx="{r*1.45}" ry="{r*1.45}" fill="#0002"/><circle cx="{x}" cy="{y}" r="{r*1.42}" fill="{c}"/><circle cx="{x}" cy="{y}" r="{r*1.05}" fill="#0001"/><path d="M{x+r*.62} {y+r*.52}l{r*.72} {r*.6}" stroke="{c}" stroke-width="{r*.3}" stroke-linecap="round"/><circle cx="{x}" cy="{y}" r="{r}" fill="#fbfaf7"/><circle cx="{x}" cy="{y}" r="{r*.84}" fill="#8a5630"/><path d="M{x} {y+r*.5}q{-r*.62} {-r*.42} {-r*.34} {-r*.72}q{r*.24} {-r*.16} {r*.34} {r*.14}q{r*.1} {-r*.3} {r*.34} {-r*.14}q{r*.28} {r*.3} {-r*.34} {r*.72}z" fill="#f0dcc0"/>'
def cake(x,y,r):
    return f'<circle cx="{x+4}" cy="{y+7}" r="{r*1.35}" fill="#0002"/><circle cx="{x}" cy="{y}" r="{r*1.35}" fill="#f7f4ee"/><circle cx="{x}" cy="{y}" r="{r*1.12}" fill="none" stroke="#dcd4c6" stroke-width="2"/><path d="M{x-r*.8} {y+r*.5}L{x+r*.75} {y-r*.1}L{x-r*.55} {y-r*.65}z" fill="#f6d9d0"/><path d="M{x-r*.8} {y+r*.5}L{x+r*.75} {y-r*.1}l0 {r*.28}L{x-r*.76} {y+r*.8}z" fill="#d98a78"/><circle cx="{x-r*.35}" cy="{y-r*.08}" r="{r*.2}" fill="#d8374a"/>'
def book(x,y,k=1):
    return f'<g transform="translate({x} {y}) rotate(-14) scale({k})"><rect x="-38" y="-50" width="80" height="106" rx="4" fill="#0002"/><rect x="-42" y="-54" width="80" height="106" rx="4" fill="#38617a"/><rect x="-30" y="-36" width="56" height="8" rx="2" fill="#e8dcc6"/><rect x="-30" y="-22" width="36" height="6" rx="2" fill="#a9bfca"/></g>'
wood='<path fill="url(#wood)" d="M0 0h300v400H0z"/><path stroke="#0000001a" stroke-width="2" d="M60 0v400M130 0v400M205 0v400M262 0v400"/>'
cloth='<path fill="url(#table)" d="M0 0h300v400H0z"/><path fill="#fff6" d="M0 0h120L0 210z"/>'
def tower(x,top,w,base=400,c='#c9d3dc',d='#8a9aa8'):
    s=f'<path fill="{c}" d="M{x-w/2} {top}h{w}V{base}h{-w}z"/><path fill="{d}" d="M{x+w*.18} {top}h{w*.32}V{base}h{-w*.32}z"/><path stroke="{d}" stroke-width="3" d="M{x} {top}v-26"/>'
    y=top+16
    while y<base-10:
        s+=f'<path fill="#5f7385" d="M{x-w*.38} {y}h{w*.2}v9h{-w*.2}zM{x-w*.1} {y}h{w*.2}v9h{-w*.2}z"/>'; y+=22
    return s
clouds='<g fill="#fff" opacity=".8"><ellipse cx="80" cy="78" rx="44" ry="13"/><ellipse cx="104" cy="66" rx="28" ry="13"/><ellipse cx="226" cy="128" rx="38" ry="10"/></g>'
def hill(y): return f'<path fill="#6f8fa8" d="M0 {y}q44-40 92-16t78-6 60 4 70 18z"/>'
def tree(x,y,k=1): return f'<g transform="translate({x} {y}) scale({k})"><path fill="#5b4230" d="M-5 0h10v-46h-10z"/><circle cy="-74" r="38" fill="#3f6f45"/><circle cx="-24" cy="-56" r="24" fill="#4c8050"/><circle cx="24" cy="-54" r="25" fill="#35613c"/></g>'
sunset='<path fill="url(#dusk)" d="M0 0h300v270H0z"/><circle cx="222" cy="214" r="22" fill="#fff0cf"/><path fill="url(#sea)" d="M0 250h300v90H0z"/><path fill="#d9b48c" d="M0 332q90-20 180-6t120-4v78H0z"/>'
arch='<path fill="url(#wall)" d="M0 0h300v400H0z"/><path fill="#f7f1e6" d="M70 400V170a80 80 0 0 1 160 0v230z"/><path fill="url(#day)" d="M86 400V172a64 64 0 0 1 128 0v228z"/><path fill="#b8a892" d="M20 0h16v400H20zM264 0h16v400h-16z"/><path fill="#c9bba6" d="M0 372h300v28H0z"/>'
A={
'person-thirds':(sunset+person(100,640,560),'t'),
'person-center':(arch+person(150,392,280),'c'),
'person-full':('<path fill="url(#rose)" d="M0 0h300v400H0z"/><path fill="#e6a58f" d="M0 318h300v82H0z"/><path fill="#fff5" d="M190 0h70v318h-70z"/>'+person(150,348,284),'f'),
'person-bg':('<path fill="url(#day)" d="M0 0h300v400H0z"/>'+clouds+'<path fill="#8fa7ba" d="M0 230l70-96 52 60 60-98 118 134z"/><path fill="#fff" d="M182 96l-22 36 14-6 9 10 10-9 13 8z"/><path fill="url(#grass)" d="M0 226q150-26 300 0v174H0z"/>'+person(200,316,112),'t'),
'cafe-center':(wood+cup(150,206,58),'x'),
'cafe-thirds':(cloth+cup(200,267,40)+'<path fill="#7fa06a" d="M-10 40q60 6 74 60-52-2-74-30z"/><path fill="#5f8850" d="M-6 0q70 0 92 44-56 12-92-14z"/>','t'),
'cafe-diag':(wood+cup(104,262,46)+cake(200,140,46),'t'),
'cafe-tri':(cloth+cup(150,270,46)+cake(84,140,40)+book(218,152,.9),'t'),
'land-sky':('<path fill="url(#day)" d="M0 0h300v268H0z"/>'+clouds+hill(267)+'<path fill="url(#grass)" d="M0 266h300v134H0z"/>'+tree(100,282,.95),'t'),
'land-ground':('<path fill="url(#dusk)" d="M0 0h300v134H0z"/><path fill="url(#sea)" d="M0 133h300v267H0z"/><circle cx="200" cy="112" r="18" fill="#fff0cf"/><g stroke="#fff0cf" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M184 146h34M176 166h50M188 190h28M168 220h62M182 256h40M160 300h76"/></g><path fill="#d9b48c" d="M0 356q110-22 190 4t110-8v48H0z"/>','t'),
'land-half':('<path fill="url(#day)" d="M0 0h300v200H0z"/><path fill="#6f8fa8" d="M0 200l64-84 44 48 62-104 130 140z"/><path fill="#fff" d="M170 60l-22 37 13-5 9 9 10-8 13 7z"/><g transform="matrix(1 0 0 -1 0 400)" opacity=".62"><path fill="url(#day)" d="M0 0h300v200H0z"/><path fill="#5f7f98" d="M0 200l64-84 44 48 62-104 130 140z"/><path fill="#fff" d="M170 60l-22 37 13-5 9 9 10-8 13 7z"/></g><path fill="#2c6f8f55" d="M0 200h300v200H0z"/><path stroke="#fff8" stroke-width="2" d="M30 236h60M190 262h70M80 306h90"/>','h'),
'city-center':('<path fill="url(#day)" d="M0 0h300v400H0z"/>'+tower(38,190,62,c='#a9b8c5')+tower(262,190,62,c='#a9b8c5')+tower(150,78,112,c='#e9dfce',d='#c3b49b'),'c'),
'city-thirds':('<path fill="url(#night)" d="M0 0h300v400H0z"/><circle cx="222" cy="92" r="16" fill="#fff0cf"/>'+tower(230,300,60,c='#4c5570',d='#3b435b')+tower(284,270,50,c='#465069',d='#363e55')+tower(100,92,72,c='#8f9ab5',d='#626c8a'),'t'),
'city-alley':('<path fill="url(#day)" d="M0 0h300v400H0z"/><path fill="#cdb79c" d="M0 0l132 150v56L0 400z"/><path fill="#b3785f" d="M300 0L168 150v56l132 194z"/><path fill="#9b9389" d="M0 400l132-194h36l132 194z"/><path fill="#fff7" d="M150 210l-12 190h24z"/><g fill="#5d6f7d"><path d="M22 92l28 22v54l-28-6zM70 130l20 14v36l-20-2zM102 158l12 8v22l-12-2z"/><path d="M278 92l-28 22v54l28-6zM230 130l-20 14v36l20-2zM198 158l-12 8v22l12-2z"/></g>','a'),
'free-thirds':('<path fill="url(#day)" d="M0 0h300v400H0z"/><path fill="url(#grass)" d="M0 268h300v132H0z"/><path fill="#fff" d="M186 268l6-120h16l6 120z"/><path fill="#d8374a" d="M189 206h22l1.500 26h-25zM190 148h20v-18h-20z"/><path fill="#ffe08a" d="M194 146h12v-14h-12z"/><path fill="#7a2230" d="M186 130h28l-14-14z"/>','t'),
'free-center':('<path fill="url(#rose)" d="M0 0h300v400H0z"/><path fill="#e8a08b" d="M0 290h300v110H0z"/><ellipse cx="154" cy="298" rx="58" ry="10" fill="#0002"/><path fill="#fbfaf7" d="M112 216h76l-10 80h-56z"/><path fill="#5f8850" d="M150 218q-64-20-56-86 50 10 56 60 4-60 48-84 20 70-40 110z"/><path fill="#7fa06a" d="M150 218q-14-70 4-118 28 50 4 118z"/>','x'),
}
def side(x,y,k,flip=1):  # 옆모습 상반신. (x,y)는 눈 위치, flip=1이면 오른쪽을 본다
    return f"""<g transform="translate({x} {y}) scale({k*flip} {k})"><path fill="#33221c" d="M-34 -6q-4-40 28-42 26 0 30 22l-8 10-14 2-6 34-2 46q-22 4-32-10 6-30 4-62z"/><path fill="#e9b893" d="M-10 12l-2 46h26l-2-24q16 2 16-8l-1-7 4-3-3-4 5-3-7-13q0-20-12-26-22 6-24 42z"/><path fill="#33221c" d="M-14 14q-4-34 34-42-18-22-42-6-16 14-10 50z"/><path fill="#ffd34d" d="M-14 52q-34 8-40 44l-10 120h112l-10-118q-4-36-26-46z"/><path fill="#e2a92b" d="M-14 52q-34 8-40 44l-10 120h40l6-100z"/><path d="M14 2l7 1" stroke="#33221c" stroke-width="3" stroke-linecap="round"/></g>"""
def bag(x,y,k=1): return f'<g transform="translate({x} {y}) scale({k})"><path d="M-16-22q16-30 32 0" fill="none" stroke="#7a4a2c" stroke-width="5"/><path d="M-32-22h64l6 48h-76z" fill="#b9714a"/><path d="M-32-22h64l2 14h-68z" fill="#a05f3c"/><rect x="-5" y="-12" width="10" height="9" rx="2" fill="#ffe08a"/></g>'
win='<path fill="#17191f" d="M0 0h300v400H0z"/><path fill="url(#rose)" d="M42 34h216v276H42z"/><circle cx="196" cy="150" r="30" fill="#fff6dc"/><path fill="#17191f" d="M146 34h8v276h-8zM42 158h216v8H42zM0 310h300v90H0z"/><path stroke="#17191f" stroke-width="3" d="M92 0v70"/><circle cx="92" cy="78" r="9" fill="#ffc94d"/>'
flowers=''.join(f'<g transform="translate({x} {y}) scale({k})"><path d="M0 0q-3 30 0 70" stroke="#5f8850" stroke-width="5" fill="none"/><g fill="{c}"><circle cx="-9" r="9"/><circle cx="9" r="9"/><circle cy="-9" r="9"/><circle cy="9" r="9"/></g><circle r="6" fill="#ffe08a"/></g>' for x,y,k,c in [(18,340,1.5,'#f4a7b5'),(58,366,1.2,'#fff'),(262,350,1.4,'#fff'),(286,322,1.6,'#f4a7b5'),(226,376,1.1,'#f4a7b5'),(100,384,1,'#f4a7b5')])
stairs='<path fill="url(#day)" d="M0 0h300v400H0z"/><path fill="#cdb79c" d="M0 0l112 96v88L0 400z"/><path fill="#b9a085" d="M300 0L188 96v88l112 216z"/>'+''.join(f'<path fill="{"#a89a88" if i%2 else "#c0b3a1"}" d="M{112-i*14} {184+i*i*3.38}h{76+i*28}l{(2*i+1)*0+14} {(2*i+1)*3.38}h{-(76+i*28+28)}z"/>' for i in range(8))
A.update({
'person-gaze':('<path fill="url(#rose)" d="M0 0h300v400H0z"/><path fill="#8fb0a0" d="M0 262q80-40 170-14t130-20v172H0z" opacity=".7"/><circle cx="238" cy="96" r="20" fill="#fff6dc"/>'+side(100,133,1.5),'t'),
'person-frame':('<path fill="#8a6b52" d="M0 0h300v400H0z"/><path fill="#6f5340" d="M44 26h212v374H44z"/><path fill="url(#day)" d="M62 44h176v356H62z"/><path fill="url(#grass)" d="M62 286h176v114H62z"/>'+tree(212,292,.7)+person(150,328,206),'c2'),
'person-line':(stairs+person(150,330,150),'l'),
'person-low':('<path fill="url(#day)" d="M0 0h300v400H0z"/>'+clouds+person(150,362,290)+flowers,'o'),
'person-flow':('<path fill="url(#wall)" d="M0 0h300v400H0z"/><path fill="#fff5" d="M0 0h170L40 260H0z"/><path fill="#9a6a42" d="M0 306h300v16H0z"/><path fill="#7d5434" d="M0 322h300v78H0z"/>'+person(100,560,470)+bag(206,282,1.25)+'<path d="M112 150L190 252" stroke="#fff" stroke-width="2.500" stroke-dasharray="7 6"/><circle cx="100" cy="136" r="40" fill="none" stroke="#fff" stroke-width="2.500"/><circle cx="206" cy="278" r="54" fill="none" stroke="#fff" stroke-width="2.500"/>','t'),
'person-sil':(win+'<g style="filter:brightness(0)">'+person(100,366,250)+'</g>','t'),
'person-dutch':('<g transform="rotate(-12 150 210) scale(1.3) translate(-35 -46)"><path fill="url(#night)" d="M-60 -60h440v400H-60z"/>'+tower(40,120,60,c='#4c5570',d='#3b435b')+tower(250,80,70,c='#465069',d='#363e55')+'<path fill="#c98a5a" d="M-60 318h440v160H-60z"/>'+person(150,346,200)+'</g>','d'),
})

def back(x,feet,h):  # 뒷모습: 얼굴 자리를 머리카락으로 덮는다
    k=h/203
    return person(x,feet,h)+f'<g transform="translate({x-151*k} {feet-381*k}) scale({k})" fill="#33221c"><path d="M135 198q0-20 16-20t16 20q2 18-3 28h-26q-5-10-3-28z"/></g>'
def face(x,y,k):  # 정면 얼굴. (x,y)는 두 눈 사이
    return f'''<g transform="translate({x} {y}) scale({k})"><path fill="#33221c" d="M-62 90q-14-60-8-100 8-66 70-66t70 66q6 40-8 100z"/><path fill="#ffd34d" d="M-110 200q0-74 62-86l48-8 48 8q62 12 62 86z"/><path fill="#dba981" d="M-20 60h40v50q-20 16-40 0z"/><path fill="#e9b893" d="M-48-14q0-46 48-46t48 46v24q0 66-48 72-48-6-48-72z"/><path fill="#33221c" d="M-52 2q-4-66 52-66t52 66q-14-34-40-44-30 22-58 20-4 10-6 24z"/><circle cx="-20" cy="2" r="5" fill="#33221c"/><circle cx="20" cy="2" r="5" fill="#33221c"/><path d="M-30-12q10-6 18-1M12-13q8-5 18 1M-14 46q14 13 28 0" stroke="#33221c" stroke-width="3.500" fill="none" stroke-linecap="round"/><g fill="#f0907a" opacity=".45"><circle cx="-32" cy="24" r="9"/><circle cx="32" cy="24" r="9"/></g></g>'''
def fork(x,y): return f'<g transform="translate({x} {y})" stroke="#b9bec4" stroke-width="5" stroke-linecap="round" fill="none"><path d="M0 0v110M-10-34v22q0 12 10 12t10-12v-22M0-34v34"/></g>'
def flower(x,y,k,c='#f4a7b5'): return f'<g transform="translate({x} {y}) scale({k})">'+''.join(f'<ellipse cx="0" cy="-44" rx="24" ry="42" fill="{c}" stroke="#0001" stroke-width="2" transform="rotate({i*45})"/>' for i in range(8))+'<circle r="24" fill="#ffd34d"/><circle r="13" fill="#e2a92b"/></g>'
mount='<path fill="url(#dusk)" d="M0 0h300v400H0z"/><circle cx="206" cy="96" r="34" fill="#fff0cf"/><path fill="#8fa7ba" d="M-20 400L100 132l46 62 34-40 140 246z"/><path fill="#fff" d="M100 132l-30 66 18-10 14 14 14-16 22 4z"/><path fill="#5f7f98" d="M0 300q60-60 120-20t180-30v150H0z"/><path fill="#35506b" d="M0 350q80-40 160-10t140-10v70H0z"/>'
panes=''.join(f'<g transform="translate({x} {y})"><rect width="76" height="104" rx="4" fill="#f7f1e6"/><path fill="#5d7f98" d="M8 8h27v40H8zM41 8h27v40H41zM8 54h27v42H8zM41 54h27v42H41z"/><path fill="#fff5" d="M8 8h27L8 40z"/></g>' for y in (-40,162+0,330) for x in (-8,96,200))
A.update({
'person-close':('<path fill="#5f7f78" d="M0 0h300v400H0z"/><circle cx="40" cy="70" r="46" fill="#fff2"/><circle cx="270" cy="130" r="60" fill="#fff2"/>'+face(150,160,1.75),'pc'),
'person-high':('<path fill="#c9bba6" d="M0 0h300v400H0z"/><path stroke="#fff6" stroke-width="3" d="M0 80h300M0 180h300M0 280h300M60 0v400M160 0v400M250 0v400"/><ellipse cx="150" cy="322" rx="70" ry="26" fill="#0002"/><path fill="#27344d" d="M128 280h20l-4 58h-12zM154 280h20l-6 58h-10z"/><path fill="#f2f0ea" d="M128 334h18v14h-18zM156 334h18v14h-18z"/><path fill="#ffd34d" d="M98 200q52-34 104 0l-20 92h-64z"/>'+face(150,144,.95).replace('<path fill="#ffd34d" d="M-110 200q0-74 62-86l48-8 48 8q62 12 62 86z"/>',''),'ph'),
'person-back':(sunset+back(150,372,280),'pb'),
'cafe-close':(wood+cup(150,200,118),'x'),
'cafe-top':(cloth+cup(88,120,40)+cake(206,128,44)+cake(90,276,44)+cup(212,282,40)+fork(150,200),'x'),
'cafe-side':('<path fill="url(#wall)" d="M0 0h300v400H0z"/><path fill="#fff6" d="M170 0h100L150 300H50z"/><path fill="url(#wood)" d="M0 312h300v88H0z"/><ellipse cx="156" cy="322" rx="70" ry="9" fill="#0003"/><path fill="#fff9" d="M92 118h116l-14 204h-88z"/><path fill="#6b3f22" d="M97 190h106l-9 132h-88z"/><path fill="#c99a6b" d="M95 160h110l-2 36H97z"/><path fill="#fbf4e6" d="M94 136h112l-1 28H95z"/><path d="M160 150L186 60" stroke="#3f6f45" stroke-width="9" stroke-linecap="round"/><path fill="#fff5" d="M108 130h12l6 180h-10z"/>','cs'),
'land-tele':(mount,'t'),
'land-wide':('<path fill="url(#day)" d="M0 0h300v268H0z"/>'+clouds+hill(268)+'<path fill="url(#grass)" d="M0 266h300v134H0z"/>'+tree(226,276,.35)+''.join(flower(x,y,k,c) for x,y,k,c in [(50,350,.62,'#f4a7b5'),(150,376,.5,'#fff'),(244,356,.66,'#f4a7b5'),(104,318,.28,'#fff'),(196,314,.26,'#f4a7b5')]),'t'),
'land-road':('<path fill="url(#day)" d="M0 0h300v170H0z"/>'+clouds+hill(170)+'<path fill="url(#grass)" d="M0 168h300v232H0z"/><path fill="#d9cbb2" d="M144 168h12l104 232H40z"/><path stroke="#fff" stroke-width="5" stroke-dasharray="26 18" d="M150 184v216"/>'+tree(52,300,.95)+tree(98,226,.5)+tree(250,300,.95)+tree(204,226,.5),'r'),
'city-detail':('<path fill="#b3785f" d="M0 0h300v400H0z"/>'+panes+'<path fill="#5f8850" d="M92 262h84v16H92z"/><g fill="#d8374a"><circle cx="104" cy="258" r="9"/><circle cx="124" cy="254" r="9"/><circle cx="146" cy="258" r="9"/><circle cx="164" cy="254" r="9"/></g>','t'),
'city-wide':('<path fill="url(#day)" d="M0 0h300v400H0z"/>'+clouds+tower(20,150,70,320,c='#a9b8c5')+tower(100,96,58,320,c='#e9dfce',d='#c3b49b')+tower(206,170,50,320,c='#c98a5a',d='#a86f45')+tower(276,120,62,320,c='#a9b8c5')+'<path fill="#77736e" d="M0 318h300v82H0z"/><path fill="#fff" d="M20 336h26l-16 64H-6zM80 336h26l-6 64H64zM140 336h24l4 64h-34zM198 336h26l16 64h-36zM256 336h26l30 64h-40z"/>','t'),
'city-up':('<path fill="url(#day)" d="M0 0h300v400H0z"/><ellipse cx="150" cy="190" rx="34" ry="11" fill="#fffc"/><path fill="#a9b8c5" d="M0 0l96 128-6 160L0 400z"/><path fill="#8a9aa8" d="M300 0l-92 122 4 160 88 118z"/><path fill="#e9dfce" d="M0 400l90-112h122l88 112z"/><path fill="#c3b49b" d="M0 0h300l-92 122H96z"/><g stroke="#5f738599" stroke-width="4"><path d="M24 32L20 376M48 64l-4 280M72 96l-4 220M276 32l2 338M252 64l2 276M230 94l2 214M60 24h180M78 60h146M40 372h222M66 334h174"/></g>','x'),
'free-close':('<path fill="#4e7d43" d="M0 0h300v400H0z"/><circle cx="50" cy="60" r="60" fill="#fff1"/><circle cx="260" cy="340" r="80" fill="#fff1"/>'+flower(150,200,1.85),'x'),
'free-top':('<path fill="#e6d3bd" d="M0 0h300v400H0z"/><g transform="translate(36 60)"><rect width="100" height="130" rx="6" fill="#38617a"/><rect x="18" y="22" width="64" height="10" rx="3" fill="#e8dcc6"/></g><g transform="translate(168 70)"><rect y="10" width="100" height="70" rx="10" fill="#33363d"/><rect x="32" width="36" height="14" rx="4" fill="#33363d"/><circle cx="50" cy="46" r="26" fill="#6b7079"/><circle cx="50" cy="46" r="15" fill="#1b1d22"/></g><g transform="translate(40 226)" fill="none" stroke="#7a4a2c" stroke-width="7"><circle cx="24" cy="34" r="22"/><circle cx="78" cy="34" r="22"/><path d="M46 34h10"/></g>'+flower(222,232,.62)+'<rect x="60" y="318" width="180" height="16" rx="8" fill="#d98a78"/>','x'),
})

def sofa(x,y,k,c='#5f7f98',d='#4b687e'): return f'<g transform="translate({x} {y}) scale({k})"><rect x="-70" y="-62" width="140" height="50" rx="12" fill="{d}"/><rect x="-84" y="-40" width="24" height="46" rx="10" fill="{c}"/><rect x="60" y="-40" width="24" height="46" rx="10" fill="{c}"/><rect x="-62" y="-26" width="124" height="30" rx="8" fill="{c}"/><path stroke="{d}" stroke-width="2" d="M0-26v30"/><rect x="-50" y="-50" width="30" height="28" rx="6" fill="#ffd34d" transform="rotate(-8 -35 -36)"/><path stroke="#5b4230" stroke-width="5" d="M-66 6v10M66 6v10"/></g>'
def lamp(x,y,k): return f'<g transform="translate({x} {y}) scale({k})"><path stroke="#5b4230" stroke-width="4" d="M0 0v-130"/><path fill="#5b4230" d="M-18 0h36v5h-36z"/><circle cy="-140" r="44" fill="#ffe9a8" opacity=".35"/><path fill="#ffd98a" d="M-16-166h32l12 40h-56z"/></g>'
def potted(x,y,k): return f'<g transform="translate({x} {y}) scale({k})"><path fill="#b9714a" d="M-18-30h36l-6 32h-24z"/><g fill="#4c8050"><path d="M0-30q-40-10-44-52 38 6 44 52z"/><path d="M0-30q40-10 44-52-38 6-44 52z"/><path fill="#3f6f45" d="M0-30q-20-40 0-76 20 36 0 76z"/></g></g>'
def pane(x,y,w,h): return f'<path fill="#fffdf6" d="M{x-6} {y-6}h{w+12}v{h+12}h{-w-12}z"/><path fill="url(#day)" d="M{x} {y}h{w}v{h}h{-w}z"/><path stroke="#fffdf6" stroke-width="5" d="M{x+w/2} {y}v{h}M{x} {y+h/2}h{w}"/>'
def art(x,y,w,h,c): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#fffdf6" stroke="#5b4230" stroke-width="4"/><circle cx="{x+w/2}" cy="{y+h/2}" r="{min(w,h)*.26}" fill="{c}"/>'
floor='<path fill="url(#wood)" d="M0 296h300v104H0z"/><path fill="#fffdf6" d="M0 288h300v8H0z"/>'
A.update({
'room-center':('<path fill="url(#wall)" d="M0 0h300v400H0z"/>'+floor+art(108,96,84,104,'#d98a78')+'<ellipse cx="150" cy="362" rx="130" ry="20" fill="#f2b9a4"/>'+sofa(150,336,1.15)+lamp(36,344,1.05)+potted(270,344,.9),'v'),
'room-thirds':('<path fill="#dfe6df" d="M0 0h300v400H0z"/>'+floor+'<g transform="translate(200 352)"><path stroke="#5b4230" stroke-width="6" d="M-34 0l8-50M34 0l-8-50"/><rect x="-42" y="-70" width="84" height="24" rx="10" fill="#e2a92b"/><path fill="#ffd34d" d="M-38-68q-10-86 38-86t38 86z"/></g>'+lamp(262,352,1.35),'t'),
'room-corner':('<path fill="#e8dfd2" d="M0 0h150v400H0z"/><path fill="#d3c6b4" d="M150 0h150v400H150z"/><path fill="#f7f1e6" d="M0 0h300L150 70z"/><path fill="url(#wood)" d="M0 372L150 268l150 104v28H0z"/><path stroke="#0002" stroke-width="2" d="M150 70v198"/><path fill="#fffdf6" d="M28 116l72 14v104L28 256z"/><path fill="url(#day)" d="M36 126l56 11v90L36 244z"/><path fill="#fffdf6" stroke="#5b4230" stroke-width="3" d="M206 138l52-10v70l-52 4z"/><circle cx="232" cy="166" r="14" fill="#5f7f98"/>'+potted(150,306,.95)+sofa(232,352,.72)+'<ellipse cx="104" cy="358" rx="44" ry="12" fill="#5b4230"/><path stroke="#5b4230" stroke-width="5" d="M80 362v26M128 362v26"/>','v'),
'room-wide':('<path fill="#f7f1e6" d="M0 0h300L212 104H88z"/><path fill="url(#wall)" d="M88 104h124v132H88z"/><path fill="#d8ccba" d="M0 0l88 104v132L0 400z"/><path fill="#cbbda9" d="M300 0l-88 104v132l88 164z"/><path fill="url(#wood)" d="M0 400l88-164h124l88 164z"/>'+pane(116,128,68,62)+'<path fill="#fffdf6" d="M14 74l50 48v124l-50 62z"/><path fill="url(#day)" d="M20 90l38 38v110l-38 46z"/><path fill="#5b4230" d="M232 150l54-30v26l-54 24zM232 196l54-16v26l-54 10z"/><path fill="#d98a78" d="M240 134l8-4v18l-8 4zM252 128l8-4v18l-8 4z"/><path fill="#5f7f98" d="M268 121l8-4v18l-8 4z"/>'+'<path fill="#f2b9a4" d="M96 270h108l40 90H56z"/>'+sofa(150,272,.62)+potted(222,280,.5)+lamp(82,276,.62),'v'),
'room-window':('<path fill="#d9cdbd" d="M0 0h300v400H0z"/>'+floor+pane(44,60,112,170)+'<path fill="#fff" opacity=".45" d="M150 296l110 0 40 70v34H190z"/><path fill="#fffdf6" opacity=".85" d="M22 40h26q8 120-8 250H14zM154 40h26l8 250h-28q-14-130-6-250z"/><path fill="#5b4230" d="M10 38h182v6H10z"/><ellipse cx="226" cy="316" rx="40" ry="9" fill="#5b4230"/><path stroke="#5b4230" stroke-width="5" d="M226 318v52M206 372h40"/>'+potted(226,314,.8),'t'),
'room-door':('<path fill="#4a4038" d="M0 0h300v400H0z"/><path fill="#6f5c4c" d="M52 24h196v376H52z"/><path fill="url(#wall)" d="M68 40h164v360H68z"/><path fill="url(#wood)" d="M68 288h164v112H68z"/><path fill="#fffdf6" d="M68 282h164v6H68z"/><path fill="#fff" opacity=".4" d="M112 288h76l34 112H78z"/>'+pane(116,96,68,96)+'<g transform="translate(150 334) scale(.8)"><path stroke="#5b4230" stroke-width="6" d="M-34 0l8-50M34 0l-8-50"/><rect x="-42" y="-70" width="84" height="24" rx="10" fill="#e2a92b"/><path fill="#ffd34d" d="M-38-68q-10-86 38-86t38 86z"/></g>','x'),
'room-detail':('<path fill="#5f7f78" d="M0 0h300v400H0z"/><circle cx="50" cy="90" r="50" fill="#fff2"/><circle cx="36" cy="250" r="36" fill="#ffe9a833"/><path fill="#7d5434" d="M0 330h300v70H0z"/><circle cx="200" cy="150" r="104" fill="#ffe9a8" opacity=".3"/><path stroke="#e2a92b" stroke-width="9" d="M200 180v150"/><path fill="#e2a92b" d="M156 326h88v12h-88z"/><path fill="#ffd98a" d="M164 78h72l36 112H128z"/><path fill="#fff5" d="M176 78h16l-20 112h-26z"/><g transform="rotate(-4 70 340)"><rect x="24" y="312" width="86" height="14" rx="2" fill="#38617a"/><rect x="30" y="298" width="76" height="14" rx="2" fill="#d98a78"/></g>','t'),
})

from stories import pictures  # 흔하지 않은 구도 76장
A.update(pictures(globals()))
from selfie import pictures as selfies  # 셀카 16장
A.update(selfies(globals()))
from extra import pictures as extras  # 더 다양한 구도 71장
A.update(extras(globals()))
from pose import pictures as poses  # 포즈 64장 (격자 없음)
A.update(poses(globals()))
if len(sys.argv)>1: A={k:v for k,v in A.items() if k.startswith(sys.argv[1])}  # 앞글자가 같은 것만 다시 그린다

G={'t':([100,200],[133.3,266.7]),'c':([150],[144]),'f':([150],[48,348]),'x':([150],[200]),'h':([100,200],[200]),'a':([150],[180]),'c2':([150],[224]),'l':([150],[256]),'o':([150],[360]),'d':([150],[220]),'pc':([150],[160]),'ph':([150],[144]),'pb':([150],[232]),'cs':([150],[220]),'r':([150],[168]),'v':([150],[])}
def svg(k):
    s,gr=A[k]; v,h=G[gr] if isinstance(gr,str) else gr; d=''.join(f'M{x} 0V400' for x in v)+''.join(f'M0 {y}H300' for y in h)
    if k=='city-center': d='M150 0V400'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" style="display:block;width:100%">{DEF}{s}<path d="{d}" stroke="#000" stroke-opacity=".22" stroke-width="3.500"/><path d="{d}" stroke="#fff" stroke-opacity=".85" stroke-width="1.500"/></svg>'
os.makedirs(OUT,exist_ok=True); json.dump({"info":{"author":"xcode","version":1}},open(OUT+'/Contents.json','w'))
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':900,'height':1200})
    for k in A:
        d=f'{OUT}/{k}.imageset'; os.makedirs(d,exist_ok=True)
        pg.set_viewport_size({'width':900,'height':1200}); pg.set_content(f'<body style="margin:0">{svg(k)}'); pg.screenshot(path=f'{d}/{k}.png')
        json.dump({"images":[{"filename":k+'.png',"idiom":"universal"}],"info":{"author":"xcode","version":1}},open(d+'/Contents.json','w'))
    pg.set_viewport_size({'width':1660,'height':920}); pg.set_content('<body style="margin:8px;display:grid;grid-template-columns:repeat(8,1fr);gap:8px;font:14px sans-serif">'+''.join(f'<div><img width="198" src="data:image/png;base64,{__import__("base64").b64encode(open(f"{OUT}/{k}.imageset/{k}.png","rb").read()).decode()}"><br>{k}</div>' for k in A)); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(HERE,'sheet.png'))

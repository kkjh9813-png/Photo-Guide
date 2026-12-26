# icon.svg를 앱 아이콘 PNG로 바꾼다. 웹 앱 아이콘도 함께 만든다
# 준비: pip install playwright && playwright install chromium   실행: python tools/icon/make.py
import os
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); svg=open(HERE+'/icon.svg',encoding='utf8').read()
OUT={1024:'App/Assets.xcassets/AppIcon.appiconset/icon.png',**{z:f'web/icons/icon-{z}.png' for z in (180,192,512)}}
with sync_playwright() as p:
    b=p.chromium.launch()
    for z,f in OUT.items():
        g=b.new_page(viewport={'width':z,'height':z}); g.set_content(f'<body style="margin:0"><div style="width:{z}px;height:{z}px">{svg}</div>'); g.screenshot(path=os.path.join(HERE,'../..',f))

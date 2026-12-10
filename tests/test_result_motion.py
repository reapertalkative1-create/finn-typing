from pathlib import Path
from playwright.sync_api import sync_playwright
import os, re, base64, mimetypes
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get('FINNIE_TEST_OUTPUT',str(ROOT/'test-output'))); OUT.mkdir(parents=True,exist_ok=True)
checks=[]
def load(page):
    # Chromium policy may block local network and file URLs in sandbox environments.
    public=ROOT/'public'
    def asset(name):
        f=public/name
        return 'data:'+mimetypes.guess_type(f.name)[0]+';base64,'+base64.b64encode(f.read_bytes()).decode()
    html=(public/'index.html').read_text()
    css='\n'.join((public/f).read_text() for f in ['style.css','keyboard.css','motion.css'])
    css=re.sub(r"url\('([^']+)'\)",lambda m:"url('"+asset(m.group(1))+"')",css)
    html=re.sub(r'<link rel="stylesheet" href="(?:style|keyboard|motion)\.css(?:\?[^"]*)?">','',html).replace('</head>','<style>'+css+'</style></head>')
    for js in ['keyboard.js','app.js']:
        html=re.sub(r'<script defer src="'+re.escape(js)+r'(?:\?[^"]*)?"></script>','',html)
        html=html.replace('</body>','<script>'+(public/js).read_text()+'</script></body>')
    html=re.sub(r'(src|href)="(assets/[^"]+)"',lambda m:m.group(1)+'="'+asset(m.group(2))+'"',html)
    page.set_content(html,wait_until='load')

def check(name,condition):
    assert condition,name
    checks.append(name);print('PASS',name,flush=True)
from PIL import Image
from io import BytesIO
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1100,'height':850})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    load(page);page.locator('#result').click()
    d=page.locator('#dialog')
    check('modal opens with ocean jump',d.evaluate('(e)=>getComputedStyle(e).animationName==="result-ocean-jump"'))
    check('decorations ignore pointer events',d.locator('.result-water-burst').evaluate('(e)=>getComputedStyle(e).pointerEvents==="none"'))
    check('all six bubbles animate',d.locator('.result-water-burst i').evaluate_all('(es)=>es.length===6&&es.every(e=>getComputedStyle(e).animationName==="result-bubble-rise")'))
    page.evaluate("() => {window.demoAnimations=document.getAnimations().filter(a=>a.animationName?.startsWith('result-')); document.getAnimations().forEach(a=>a.pause());}")
    frames=[]
    # Skip GIF rendering when repeating automated checks.
    if not os.environ.get("FINNIE_SKIP_GIF"):
        for t in list(range(0,1251,83))+[1400]:
            page.evaluate('(t)=>window.demoAnimations.forEach(a=>a.currentTime=t)',t)
            frames.append(Image.open(BytesIO(page.screenshot())).convert('RGB').resize((880,680),Image.Resampling.LANCZOS))
        frames[0].save(OUT/'result-motion.gif',save_all=True,append_images=frames[1:],duration=[83]*(len(frames)-1)+[1250],loop=0,disposal=2)
    page.evaluate("()=>window.demoAnimations.forEach(a=>a.currentTime=1400)")
    page.screenshot(path=str(OUT/'result-final.png'))
    check('final dialog centered',d.evaluate('(e)=>{const r=e.getBoundingClientRect();return Math.abs((r.left+r.right)/2-innerWidth/2)<2&&Math.abs((r.top+r.bottom)/2-innerHeight/2)<2&&new DOMMatrix(getComputedStyle(e).transform).isIdentity}'))
    page.locator('#close').click();check('close still works',not d.is_visible())
    page.locator('#result').click();check('animation restarts on reopening',d.evaluate('(e)=>e.getAnimations().some(a=>a.animationName==="result-ocean-jump"&&a.currentTime<760)'))
    page.keyboard.press('Escape');check('Escape closes result',not d.is_visible())
    page.locator('#motionToggle').click();page.locator('#result').click();check('motion toggle disables result and bubbles',d.evaluate('(e)=>getComputedStyle(e).animationName==="none"&&getComputedStyle(e.querySelector("i")).animationName==="none"'))
    page.locator('#retry').click();check('retry still works',not d.is_visible() and page.locator('#typing').input_value()=='')
    reduced=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');load(reduced);reduced.locator('#result').click()
    check('reduced motion disables result jump',reduced.locator('#dialog').evaluate('(e)=>getComputedStyle(e).animationName==="none"'))
    mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);load(mobile);mobile.locator('#result').click();mobile.wait_for_timeout(850)
    check('mobile result fits viewport',mobile.locator('#dialog').evaluate('(e)=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}'))
    check('no JavaScript errors',not errors)
    browser.close()
print(f'{len(checks)} result motion checks passed')

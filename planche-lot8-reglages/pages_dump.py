# relevé au rendu des pages des rangées des Réglages, dans le prototype (430 × 932 : l'appareil à l'échelle 1), deux thèmes
import json
from playwright.sync_api import sync_playwright
D='/Users/macbookpro/Documents/IA projetcs/Promi/Promi App/Promi 2026/planche-lot8-reglages/'
INIT="""Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false,configurable:true});localStorage.setItem('promi_veille_off','1');localStorage.setItem('ob_fini','1');localStorage.setItem('promi_onb','1');localStorage.setItem('promi_guide','1');localStorage.setItem('promi_prenom','Tom');localStorage.setItem('promi_theme','THEME');"""
P=['display','position','fontFamily','fontSize','fontWeight','fontStyle','letterSpacing','textTransform','lineHeight','color','backgroundColor','borderTopWidth','borderTopColor','borderTopLeftRadius','paddingTop','paddingLeft','marginTop','marginBottom','opacity','textAlign','translate','overflow','whiteSpace']
PAGES=[('cgu','cguCard','legalScreen'),('pol','polCard','legalScreen'),('apropos','aboutCard','aboutScreen'),('priv','privCard','privScreen'),('notif','notifCard','notifScreen')]
JS=r"""([sel,P])=>{const s=document.getElementById(sel);if(!s)return null;const D=document.getElementById('device').getBoundingClientRect();const R=[];
 for(const e of [s,...s.querySelectorAll('*')]){const r=e.getBoundingClientRect();const cs=getComputedStyle(e);if(!(r.width>0&&r.height>0)||cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<0.01)continue;
  const o={tag:e.tagName.toLowerCase(),id:e.id,cls:typeof e.className==='string'?e.className:'',txt:[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('').trim().slice(0,200),box:[r.left-D.left,r.top-D.top,r.width,r.height].map(v=>+v.toFixed(2))};for(const q of P)o[q]=cs[q];
  for(const ps of ['::before','::after']){const a=getComputedStyle(e,ps);if(a.content&&a.content!=='none'&&a.content!=='normal')o[ps]={content:a.content.slice(0,80),w:a.width,h:a.height,bg:a.backgroundColor,bi:a.backgroundImage.slice(0,80)}}
  R.push(o)}
 const c=s.querySelector('.v16-corps')||s;return {bg:getComputedStyle(s).backgroundColor,html:(s.querySelector('.v16-corps')||s).innerHTML.slice(0,20000),corpsH:c.scrollHeight,els:R}}"""
with sync_playwright() as p:
    b=p.webkit.launch()
    for th in ('light','dark'):
        for nom,carte,ecran in PAGES:
            c=b.new_context(viewport={'width':430,'height':932},device_scale_factor=2); c.add_init_script(INIT.replace('THEME',th)); pg=c.new_page()
            pg.goto('http://127.0.0.1:8752/app.html'); pg.wait_for_timeout(8000)
            pg.evaluate("()=>{const o=document.getElementById('promiOnb');if(o){o.classList.add('gone');o.style.display='none'}const g=document.getElementById('guide');if(g)g.remove();document.getElementById('settingsBtn').click()}")
            pg.wait_for_timeout(2000)
            pg.evaluate("(c)=>{const e=document.getElementById(c);e.scrollIntoView({block:'center'});e.click()}",carte); pg.wait_for_timeout(2500)
            dv=pg.evaluate("()=>{const r=document.getElementById('device').getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height}}")
            pg.screenshot(path=D+f'page-{nom}-{th}.png',clip=dv)
            out=pg.evaluate(JS,[ecran,P])
            json.dump(out,open(D+f'page-{nom}-{th}.json','w'),ensure_ascii=False,indent=0)
            print(th,nom,ecran, None if out is None else (out['bg'], len(out['els']), out['corpsH']))
            c.close()
    b.close()

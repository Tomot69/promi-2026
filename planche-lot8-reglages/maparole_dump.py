import json, sys
Et=json.load(open('/Users/macbookpro/Documents/IA projetcs/Promi/Promi App/Promi 2026/banc-etats/etat-10.json')); Et.pop('promi_theme',None)
from playwright.sync_api import sync_playwright
D='/Users/macbookpro/Documents/IA projetcs/Promi/Promi App/Promi 2026/planche-lot8-reglages/'
INIT="""Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false,configurable:true});if(!sessionStorage.getItem('__e')){sessionStorage.setItem('__e','1');localStorage.clear();var E=ETAT;for(var k in E)localStorage.setItem(k,E[k]);localStorage.setItem('promi_veille_off','1');localStorage.setItem('promi_theme','THEME');localStorage.setItem('ob_fini','1');localStorage.setItem('promi_guide','1');localStorage.setItem('promi_prenom','Tom');}Math.random=(function(){var s=7;return function(){s=(s*16807)%2147483647;return (s-1)/2147483646}})();"""
P=['display','position','fontFamily','fontSize','fontWeight','fontStyle','letterSpacing','textTransform','lineHeight','color','backgroundColor','backgroundImage','borderTopWidth','borderTopStyle','borderTopColor','borderTopLeftRadius','paddingTop','paddingLeft','boxShadow','textShadow','opacity','textAlign','justifyContent','alignItems','filter','transform','zIndex','overflow','whiteSpace']
with sync_playwright() as p:
    b=p.webkit.launch()
    for th in ('light','dark'):
        c=b.new_context(viewport={'width':430,'height':932},device_scale_factor=2); c.add_init_script(INIT.replace('THEME',th).replace('ETAT',json.dumps(Et)))
        pg=c.new_page(); pg.goto('http://127.0.0.1:8752/app.html'); pg.wait_for_timeout(9000)
        pg.evaluate("()=>{const o=document.getElementById('promiOnb');if(o){o.classList.add('gone');o.style.display='none'}const g=document.getElementById('guide');if(g)g.remove();document.getElementById('settingsBtn').click()}")
        pg.wait_for_timeout(2500)
        pg.evaluate("()=>document.getElementById('openPlusTop').click()")
        pg.wait_for_timeout(14000)
        pg.screenshot(path=D+f'mp-proto-{th}.png')
        out=pg.evaluate("""(P)=>{const s=document.getElementById('plusScreen');const D=document.getElementById('device').getBoundingClientRect();const R=[];
          const vis=(e)=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.01};
          for(const e of [s,...s.querySelectorAll('*')]){if(!vis(e))continue;const r=e.getBoundingClientRect();if(r.bottom<D.top||r.top>D.bottom||r.right<D.left||r.left>D.right)continue;const cs=getComputedStyle(e);const o={tag:e.tagName.toLowerCase(),id:e.id,cls:e.className&&e.className.baseVal===undefined?e.className:'',txt:[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('').trim().slice(0,80),box:[r.left-D.left,r.top-D.top,r.width,r.height].map(v=>+(v*390/D.width).toFixed(2))};
            for(const q of P)o[q]=cs[q];for(const ps of ['::before','::after']){const a=getComputedStyle(e,ps);if(a.content&&a.content!=='none'&&a.content!=='normal')o[ps]={content:a.content,w:a.width,h:a.height,bg:a.backgroundColor,bi:a.backgroundImage.slice(0,120),bs:a.boxShadow,filter:a.filter,pos:a.position,l:a.left,t:a.top,op:a.opacity,bc:a.borderTopColor,bw:a.borderTopWidth,br:a.borderTopLeftRadius,disp:a.display}}
            R.push(o)}
          const cad=document.getElementById('pcCadre');
          return {k:D.width/390,bg:getComputedStyle(s).backgroundColor,cad:cad?cad.className:null,vars:cad?['--pc-ink','--pc-sub','--pc-sec','--pc-secl','--pc-ring'].map(v=>v+'='+getComputedStyle(cad).getPropertyValue(v)):null,els:R}}""",P)
        json.dump(out,open(D+f'mp-proto-{th}.json','w'),ensure_ascii=False,indent=0)
        print(th, out['k'], out['cad'], out['vars'], len(out['els']))
        # le toucher sur le bouton d'achat, sans compte
        pg.evaluate("()=>document.getElementById('buyMonth').click()"); pg.wait_for_timeout(1800)
        pg.screenshot(path=D+f'mp-proto-{th}-achat.png')
        print(pg.evaluate("()=>{const p=document.querySelector('.onbv-compte');return p?[p.parentNode.id,p.innerText.replace(/\\n/g,' | ')]:'aucun panneau'}"))
        c.close()
    b.close()

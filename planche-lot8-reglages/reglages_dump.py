import json
from playwright.sync_api import sync_playwright
S='/private/tmp/claude-501/s/844081420134/scratchpad/'
INIT="""Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false,configurable:true});localStorage.clear();localStorage.setItem('promi_veille_off','1');localStorage.setItem('promi_theme','%s');localStorage.setItem('ob_fini','1');localStorage.setItem('promi_guide','1');localStorage.setItem('promi_prenom','Tom');"""
P=['display','position','fontFamily','fontSize','fontWeight','letterSpacing','textTransform','lineHeight','color','backgroundColor','backgroundImage','borderTopWidth','borderTopColor','borderTopLeftRadius','paddingTop','paddingLeft','paddingRight','boxShadow','textShadow','opacity','textAlign','justifyContent','alignItems','filter']
with sync_playwright() as p:
    b=p.webkit.launch()
    for th in ('light','dark'):
        c=b.new_context(viewport={'width':430,'height':932},device_scale_factor=2); c.add_init_script(INIT%th)
        pg=c.new_page(); pg.goto('http://127.0.0.1:8752/app.html'); pg.wait_for_timeout(9000)
        pg.evaluate("()=>{const o=document.getElementById('promiOnb');if(o){o.classList.add('gone');o.style.display='none'}const g=document.getElementById('guide');if(g)g.remove();document.getElementById('settingsBtn').click()}")
        pg.wait_for_timeout(3000)
        pg.screenshot(path=S+f'reg-proto-{th}-0.png')
        out=pg.evaluate("""(P)=>{const s=document.getElementById('settingsScreen');const D=document.getElementById('device').getBoundingClientRect();const R=[];
          const vis=(e)=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.01};
          for(const e of [s,...s.querySelectorAll('*')]){if(!vis(e))continue;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);const o={tag:e.tagName.toLowerCase(),id:e.id,cls:e.className&&e.className.baseVal===undefined?e.className:'',txt:[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('').trim().slice(0,80),box:[r.left-D.left,r.top-D.top+s.scrollTop,r.width,r.height].map(v=>+v.toFixed(2))};
            for(const q of P)o[q]=cs[q];for(const ps of ['::before','::after']){const a=getComputedStyle(e,ps);if(a.content&&a.content!=='none'&&a.content!=='normal')o[ps]={content:a.content,w:a.width,h:a.height,bg:a.backgroundColor,bi:a.backgroundImage.slice(0,80),bs:a.boxShadow,filter:a.filter,pos:a.position,l:a.left,t:a.top}}
            R.push(o)}
          return {sh:s.scrollHeight,bg:getComputedStyle(s).backgroundColor,els:R}}""",P)
        json.dump(out,open(S+f'reg-proto-{th}.json','w'),ensure_ascii=False,indent=0)
        # défilé au bout
        pg.evaluate("()=>{const s=document.getElementById('settingsScreen');s.scrollTop=s.scrollHeight}"); pg.wait_for_timeout(800)
        pg.screenshot(path=S+f'reg-proto-{th}-bas.png')
        print(th, out['sh'], len(out['els']))
        c.close()
    b.close()

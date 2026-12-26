import os
from portable_fixture import show_export
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--disable-gpu','--disable-webgl','--disable-dev-shm-usage'])
 a=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
 a.context.set_offline(True)
 a.set_default_timeout(15000)
 a.on("pageerror",lambda err:print("error",err))
 show_export(a)
 a.wait_for_selector('.chapter-track')
 a.evaluate('document.fonts.ready')
 for w,h in [(390,844),(320,568),(390,475),(1366,820)]:
  a.set_viewport_size({'width':w,'height':h})
  a.wait_for_timeout(350)
  print(w,h,flush=True)
  report=a.evaluate(r"""async first=>{
    let out=[], track=document.querySelector('.chapter-track'), set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    for(let i=first;i<=23;i++) {
      set.call(track,String(i));track.dispatchEvent(new Event('input',{bubbles:true})); track.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const q=s=>document.querySelector(s), pos=s=> {const box=q(s)?.getBoundingClientRect();return box&&[box.x,box.y,box.width,box.height].map(Math.round)};
      const panel=pos('.flow-panel'),h=q('h1')?.innerText.replace(/\n/g,' '),menu=track.value;
      const errors=[];
      if(q('.meter')) throw Error('Visible slide count');
      if(i!==Number(menu))errors.push('chapter '+menu)
      if(innerWidth<document.documentElement.scrollWidth)errors.push('scroll overflow');
      if(panel&&(panel[0]<0||panel[1]<0||panel[0]+panel[2]>innerWidth+1||panel[1]+panel[3]>innerHeight+1))errors.push('panel out of viewport '+panel)
      if(i===20){
        for(const sel of ['.flow-composer','.flow-primary','.flow-composer button[type=submit]','.flow-add']){
          const b=pos(sel); if(!b||b[3]<44||b[2]<44)throw Error('Small or missing control '+sel)
          if(sel!=='.flow-add'&&(b[1]<0||b[1]+b[3]>innerHeight))throw Error('Offscreen '+sel)
        }
      }
      if(i===20)errors.push(['composer','cartButton','innerChat','send','add'].map((key,n)=>key+' '+pos(['.flow-composer','.flow-primary','.flow-dialogue','.flow-composer button','.flow-add'][n])).join(' / '));
      out.push([i,h,errors.join(' ')].filter(Boolean).join(' '))
    }
    return out.join(' · ')
  }""",1 if h in [820,844] else 18)
  print(report, flush=True)
  assert all(msg not in report for msg in ['chapter ', 'scroll overflow', 'out of viewport', 'undefined']), report
 b.close()

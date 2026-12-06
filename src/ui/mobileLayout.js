// One responsive dock on every screen size. Keep original panel visibility state.
const dock=document.createElement('nav');
dock.className='mobile-dock';dock.setAttribute('aria-label','Simulation panels');document.body.append(dock);
const specs=[['#simulation-ui','World'],['#map-panel','Map'],['#science-panel','Science'],['#entry-hud','Entry data'],['#tsunami-hud','Tsunami data'],['.graphics-settings','Graphics'],['.character-mode','Character'],['.live-graphs','Graphs'],['.live-physics','Equations'],['.mobile-audio','Audio']];
let selected=null;const buttons=new Map();const root=document.documentElement;
const available=e=>e&&!e.hidden&&!e.classList.contains('hidden')&&e.style.display!=='none';
function refresh(){
 const audio=[...document.body.children].find(e=>e.tagName==='DETAILS'&&e.querySelector('summary')?.textContent.toLowerCase().includes('audio'));audio?.classList.add('mobile-audio');
 for(const [selector,label] of specs){const panel=document.querySelector(selector);if(!panel)continue;
 let b=buttons.get(selector);if(!b){b=document.createElement('button');b.type='button';b.textContent=label;dock.append(b);buttons.set(selector,b);b.onclick=()=>{selected=selected===selector?null:selector;if(selected){const d=panel.matches('details')?panel:panel.querySelector('details');if(d)d.open=true;}refresh();};}
 b.hidden=!available(panel);panel.classList.add('managed-panel');
 }
 if(selected&&buttons.get(selected)?.hidden)selected=null;
 // Automatically reveal required world/map/science controls when newly shown.
 for(const [selector] of specs.slice(0,3)){const p=document.querySelector(selector);if(!p)continue;const on=available(p);if(on&&p.dataset.dockAvailable!=='true')selected=selector;p.dataset.dockAvailable=String(on);}
 for(const [selector,b] of buttons){const p=document.querySelector(selector);p?.classList.toggle('mobile-collapsed',selected!==selector);b.setAttribute('aria-pressed',String(selected===selector));}
 dock.hidden=![...buttons.values()].some(b=>!b.hidden);
 const dh=dock.hidden?0:dock.getBoundingClientRect().height;
 root.style.setProperty('--dock-height',`${dh}px`);
 const bars=['#entry-toolbar','#tsunami-toolbar'].map(s=>document.querySelector(s)).filter(available);
 let bottom=dh+8;
 for(const bar of bars){bar.style.setProperty('--bar-bottom',`${bottom}px`);bottom+=bar.getBoundingClientRect().height+8;}
 root.style.setProperty('--panel-bottom',`${bottom}px`);
}
refresh();window.addEventListener('resize',refresh);setInterval(refresh,100);

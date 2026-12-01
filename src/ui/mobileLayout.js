// Mobile dock exposes existing panels without changing their simulation visibility state.
const mq=matchMedia('(max-width:800px), (pointer:coarse) and (max-height:600px)');
const dock=document.createElement('nav');dock.className='mobile-dock';dock.setAttribute('aria-label','Simulation panels');document.body.append(dock);
const specs=[['#simulation-ui','World'],['#map-panel','Map'],['#science-panel','Science'],['#entry-hud','Entry'],['#tsunami-hud','Tsunami'],['.graphics-settings','Graphics'],['.character-mode','Character'],['.live-graphs','Graphs'],['.live-physics','Equations'],['.mobile-audio','Audio']];
let selected=null;const buttons=new Map();
function refresh(){
 const audio=[...document.body.children].find(e=>e.tagName==='DETAILS'&&e.querySelector('summary')?.textContent.toLowerCase().includes('audio'));audio?.classList.add('mobile-audio');
 dock.hidden=!mq.matches;
 for(const [selector,label] of specs){const panel=document.querySelector(selector);if(!panel)continue;
 let b=buttons.get(selector);if(!b){b=document.createElement('button');b.type='button';b.textContent=label;dock.append(b);buttons.set(selector,b);b.onclick=()=>{selected=selected===selector?null:selector;if(selected){const d=panel.matches('details')?panel:panel.querySelector('details');if(d)d.open=true;}refresh();};}
 const available=!panel.hidden&&!panel.classList.contains('hidden')&&panel.style.display!=='none';b.hidden=!available;b.setAttribute('aria-pressed',String(selected===selector));panel.classList.toggle('mobile-collapsed',mq.matches&&selected!==selector);
 }
 if(selected&&buttons.get(selected)?.hidden)selected=null;
}
// Poll at low frequency because simulation panels are created and hidden dynamically.
refresh();mq.addEventListener('change',refresh);setInterval(refresh,250);

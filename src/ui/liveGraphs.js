import { HIROSHIMA_J, hiroshimaEquivalent, entryEnergyLoss } from '../physics/energyEquivalent.js';
// Read-only charts: sample actual playback states, never advance the solver.
import Chart from 'chart.js/auto';
import './liveGraphs.css';
const entryMetrics = [ ['Altitude','km',s=>s.altitude/1000], ['Velocity','km/s',s=>s.velocity/1000], ['Remaining mass','kg',s=>s.mass], ['Mass lost','kg',(s,r)=>Math.max(0,r.history[0].mass-s.mass)], ['Kinetic energy','J',s=>s.energy], ['Dynamic pressure','Pa',s=>s.dynamicPressure] ];
const waveMetrics = [ ['Peak wave height','m',s=>s.peakHeight], ['Maximum propagation distance','km',s=>s.maximumDistance/1000], ['Maximum shallow-water speed','m/s',s=>s.maximumSpeed], ['Cumulative flooded area','km²',s=>s.floodedArea/1e6], ['Peak flood depth','m',s=>s.peakFloodDepth], ['Maximum inland distance','km',s=>s.maximumInlandDistance/1000], ['Structures destroyed','count',(s,d)=>(d.buildingsDestroyed??0)+(d.housesDestroyed??0)], ['Vehicles destroyed','count',(s,d)=>d.carsDestroyed??0], ['Estimated people injured','count',(s,d)=>d.peopleInjured??0], ['Estimated people killed','count',(s,d)=>d.peopleKilled??0], ['Estimated wildlife killed','count',(s,d)=>d.wildlifeKilled??0] ];
export function createLiveGraphs(playback, tsunami, config){
    const root=document.createElement('details'); root.className='live-graphs'; root.hidden=true;
    const summary=document.createElement('summary'); summary.textContent='Live scientific graphs'; root.append(summary);
    const body=document.createElement('div'); body.className='live-graphs-body'; root.append(body);
    const phase=document.createElement('select'); phase.setAttribute('aria-label','Simulation phase');
    for(const [value,label] of [['entry','Atmospheric entry'],['wave','Impact and tsunami']]) phase.add(new Option(label,value));
    const metric=document.createElement('select'); metric.setAttribute('aria-label','Graph measurement');
    const log=document.createElement('label'); const check=document.createElement('input'); check.type='checkbox'; log.append(check,' Logarithmic Y axis (positive values only)');
    const note=document.createElement('p'); const wrap=document.createElement('div'); wrap.className='live-graph-canvas'; const canvas=document.createElement('canvas'); wrap.append(canvas);
    body.append(phase,metric,log,wrap,note); document.body.append(root);
    let chart=null, run=null, impact=null, entry=[], wave=[], lastDraw=0, lastWave=0;
    let settings=null, finalStats=null, finalImpact=null;
    // Export snapshots, not mutable solver arrays or scene objects.
    const exportBar=document.createElement('div'); exportBar.className='results-export';
    const report=document.createElement('p');
    function download(name,content,type){
        const url=URL.createObjectURL(new Blob([content],{type}));
        const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function csv(metrics,rows){
        const header=['Simulated time (s)',...metrics.map(([n,u])=>`${n} (${u})`)];
        return [header.map(v=>`"${v.replaceAll('"','""')}"`).join(','),...rows.map(r=>[r.time,...r.values].map(v=>Number.isFinite(v)?v:'').join(','))].join('\n');
    }
    function addExport(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);exportBar.append(b);return b;}
    const jsonButton=addExport('Download results (JSON)',()=>download('impact-results.json',JSON.stringify({settings,entryOutcome:run?{reachedSurface:run.reachedSurface,burnedUp:run.burnedUp,impactEnergy:run.impactEnergy,finalMass:run.finalMass,finalVelocity:run.finalVelocity}:null,impact:finalImpact,tsunami:finalStats,hiroshimaEquivalent:finalImpact?hiroshimaEquivalent(finalImpact.impactEnergy):null,initialHiroshimaEquivalent:run?hiroshimaEquivalent(run.initialEnergy):null,netAtmosphericKineticLossJ:run?entryEnergyLoss(run):null,netAtmosphericKineticLossEquivalent:run?hiroshimaEquivalent(entryEnergyLoss(run)):null,entryColumns:entryMetrics.map(([name,unit])=>({name,unit})),waveColumns:waveMetrics.map(([name,unit])=>({name,unit})),entry,wave,limitations:'Educational model; casualty estimates are illustrative. Sampled history may be compacted. Results are a snapshot, not a prediction.'},null,2),'application/json'));
    const entryButton=addExport('Entry data (CSV)',()=>download('atmospheric-entry.csv',csv(entryMetrics,entry),'text/csv'));
    const waveButton=addExport('Impact data (CSV)',()=>download('impact-tsunami.csv',csv(waveMetrics,wave),'text/csv'));
    body.append(report,exportBar);
    function updateReport(){
        jsonButton.disabled=!run;entryButton.disabled=!entry.length;waveButton.disabled=!wave.length;
        const d=finalImpact?.dashboard??{};
        report.textContent=finalImpact?`Impact energy: ${finalImpact.impactEnergy.toExponential(4)} J | Structures destroyed: ${(d.buildingsDestroyed??0)+(d.housesDestroyed??0)} | Estimated people injured: ${d.peopleInjured??0} | Estimated people killed: ${d.peopleKilled??0}`:run?'Entry results available. Impact results appear after contact.':'Run a simulation to export results.';
    }
    updateReport();
    const metrics=()=>phase.value==='entry'?entryMetrics:waveMetrics;
    function options(){metric.replaceChildren(...metrics().map(([name],i)=>new Option(name,String(i))));}
    function draw(){
        if(!root.open||root.hidden)return;
        const [name,unit]=metrics()[Number(metric.value)||0];
        const rows=phase.value==='entry'?entry:wave;
        const points=rows.map(r=>({x:r.time,y:r.values[Number(metric.value)||0]})).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&(!check.checked||p.y>0));
        if(!chart)chart=new Chart(canvas,{type:'line',data:{datasets:[{data:[],borderColor:'#8dd8ff',backgroundColor:'#8dd8ff',pointRadius:0,pointHitRadius:12,borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,animation:false,parsing:false,interaction:{mode:'nearest',intersect:false},plugins:{legend:{display:false}},scales:{x:{type:'linear',title:{display:true,text:'Simulated time (s)',color:'#d5e4ef'},ticks:{color:'#d5e4ef'},grid:{color:'#ffffff18'}},y:{ticks:{color:'#d5e4ef'},grid:{color:'#ffffff18'},title:{display:true,color:'#d5e4ef'}}}}});
        chart.data.datasets[0].label=`${name} (${unit})`; chart.data.datasets[0].data=points;
        chart.options.scales.y.type=check.checked?'logarithmic':'linear'; chart.options.scales.y.title.text=`${name} (${unit})`; chart.update('none');
        note.textContent=points.length?`${points.length.toLocaleString()} samples. Hover for values. ${phase.value==='wave'?'Peak and maximum values are solver statistics; casualty estimates are illustrative.':'Entry samples follow the recorded trajectory.'}`:'Waiting for simulation data (or positive values for log scale).';
    }
    function append(rows,time,values){if(!Number.isFinite(time))return; const last=rows.at(-1);if(last&&time<last.time)return;if(last&&time===last.time)rows[rows.length-1]={time,values};else rows.push({time,values}); if(rows.length>4000){const compact=rows.filter((_,i)=>i%2===0||i===rows.length-1);rows.splice(0,rows.length,...compact);}}
    function recordEntry(s){if(s&&run)append(entry,s.time,entryMetrics.map(m=>m[2](s,run)));}
    phase.addEventListener('change',()=>{options();draw();});metric.addEventListener('change',draw);check.addEventListener('change',draw);root.addEventListener('toggle',draw);options();
    return {update(visible){root.hidden=!visible;const e=playback.getStatus(),w=tsunami.getStatus();
        if(e.result&&e.result!==run){run=e.result;settings=structuredClone(config);finalStats=null;finalImpact=null;impact=null;entry=[];wave=[];lastWave=0;phase.value='entry';options();recordEntry(run.history[0]);}
        if(e.currentState)recordEntry(e.currentState);
        if(w.active&&w.impact&&w.impact!==impact){impact=w.impact;if(run)recordEntry(run.history.at(-1));phase.value='wave';options();lastWave=0;}
        const now=performance.now();if(w.active&&w.stats&&(!wave.length||now-lastWave>=250)){lastWave=now;finalStats=structuredClone(w.stats);finalImpact=structuredClone(w.impact);append(wave,w.stats.time,waveMetrics.map(m=>m[2](w.stats,w.impact?.dashboard??{})));}
        if(now-lastDraw>=250){lastDraw=now;updateReport();draw();}
    }};
}

import { HIROSHIMA_J, hiroshimaEquivalent, entryEnergyLoss } from '../physics/energyEquivalent.js';
// Read-only scientific inspector. Never modifies the numerical solver.
import './livePhysics.css';

const fmt = n => !Number.isFinite(n) ? '—' : n === 0 ? '0' : Math.abs(n)>=1e5 || Math.abs(n)<0.001 ? n.toExponential(4) : Number(n.toPrecision(6)).toLocaleString('en-US',{maximumFractionDigits:8});

// All calculations use SI units, matching the simulation modules.
export function physicsRows(config, entry={}, tsunami={}) {
    const a=config.asteroid, p=config.planet, o=config.ocean;
    const state=entry.currentState, result=entry.result, impact=tsunami.impact, s=tsunami.stats;
    const f=fmt, D=a.diameter, volume=Math.PI*D**3/6, m0=volume*a.density;
    const rows=[];
    const add=(name,formula,variables,substitution,value,unit)=>rows.push({name,formula,variables,substitution,result:`${f(value)} ${unit}`});
    add('Spherical volume','V = πD³ / 6','D: diameter (m)',`π × ${f(D)}³ / 6`,volume,'m³');
    add('Initial mass','m₀ = ρₐ V','ρₐ: asteroid density (kg/m³); V: volume (m³)',`${f(a.density)} × ${f(volume)}`,m0,'kg');
    add('Initial kinetic energy','K₀ = ∫ mv dv = ½m₀v₀²','m₀: initial mass (kg); v₀: entry speed (m/s)',`0.5 × ${f(m0)} × ${f(a.velocity)}²`,0.5*m0*a.velocity**2,'J');
    add('Initial Hiroshima energy equivalent','N₀ = K₀ / Eref','15 kt TNT reference; before atmospheric losses',`${f(0.5*m0*a.velocity**2)} / ${HIROSHIMA_J}`,hiroshimaEquivalent(0.5*m0*a.velocity**2),'equivalents');
    if(entry.finished && result) add('Atmospheric kinetic energy loss','ΔK = K₀ − Kf','Net kinetic energy decrease; not a measured airburst yield',`${f(result.initialEnergy)} − ${f(result.finalEnergy)}`,entryEnergyLoss(result),'J');
    if (!tsunami.active) {
        const h=state?.altitude??p.entryAltitude, m=state?.mass??m0, v=state?.velocity??a.velocity;
        const rho=p.atmosphereEnabled?p.atmosphereDensity*Math.exp(-Math.max(0,h)/p.scaleHeight):0;
        const g=p.gravity*(p.radius/(p.radius+h))**2;
        const fragmented=result?.fragmented && state && h<=result.fragmentationAltitude;
        const area=Math.PI*Math.cbrt(3*m/(4*Math.PI*a.density))**2*(fragmented?4:1);
        const q=0.5*rho*v*v, drag=a.dragCoefficient*q*area, heat=0.5*a.heatTransferCoefficient*rho*area*v**3;
        add('Atmospheric density','ρ(h) = ρ₀ exp(−h/H)','h: altitude (m); H: scale height (m); ρ₀: surface air density',p.atmosphereEnabled?`${f(p.atmosphereDensity)} × exp(−${f(h)} / ${f(p.scaleHeight)})`:'Atmosphere disabled',rho,'kg/m³');
        add('Gravity at altitude','g(h) = g₀[R/(R+h)]²','R: planet radius (m); g₀: surface gravity (m/s²)',`${f(p.gravity)} × [${f(p.radius)}/(${f(p.radius)} + ${f(h)})]²`,g,'m/s²');
        add('Effective cross section','A = π[3m/(4πρₐ)]^(2/3) × k','k = 4 after modeled fragmentation; otherwise 1',`π × [3 × ${f(m)} / (4π × ${f(a.density)})]^(2/3) × ${fragmented?4:1}`,area,'m²');
        add('Dynamic pressure','q = ½ρv²','ρ: air density; v: current speed',`0.5 × ${f(rho)} × ${f(v)}²`,q,'Pa');
        add('Drag force','Fᴅ = Cᴅ q A','Cᴅ: drag coefficient; q: dynamic pressure; A: effective area',`${f(a.dragCoefficient)} × ${f(q)} × ${f(area)}`,drag,'N');
        add('Drag acceleration','aᴅ = Fᴅ/m; F = m d²x/dt²','m: remaining mass (kg)',`${f(drag)} / ${f(m)}`,m>0?drag/m:NaN,'m/s²');
        add('Ablation heating power','P = ½ CₕρAv³','Cₕ: heat transfer coefficient',`0.5 × ${f(a.heatTransferCoefficient)} × ${f(rho)} × ${f(area)} × ${f(v)}³`,heat,'W');
        add('Mass change rate','dm/dt = −P/Q','Q: ablation energy (J/kg)',a.ablationEnabled?`−${f(heat)} / ${f(a.ablationEnergy)}`:'Ablation disabled',a.ablationEnabled?-heat/a.ablationEnergy:0,'kg/s');
        add('Remaining kinetic energy','K = ½mv²','m: current mass; v: current speed',`0.5 × ${f(m)} × ${f(v)}²`,0.5*m*v*v,'J');
        if(entry.finished && result) add('Surface impact energy','Kimpact = ½mf vf² if surface reached','mf: final mass; vf: final speed',result.reachedSurface?`0.5 × ${f(result.finalMass)} × ${f(result.finalVelocity)}²`:'No surface impact',result.impactEnergy,'J');
    }
    if(impact && tsunami.active){
        const m=impact.mass,v=impact.velocity,d=impact.remainingDiameter,E=impact.impactEnergy;
        add('Impact kinetic energy','K = ½mv²','m: remaining mass; v: impact speed',`0.5 × ${f(m)} × ${f(v)}²`,E,'J');
        add('Hiroshima energy equivalent','N = K / (15 × 4.184 × 10¹²)','Reference yield: 15 kilotons TNT; energy only',`${f(E)} / 6.276e13`,hiroshimaEquivalent(E),'equivalents');
        add('Remaining diameter','D = [6m/(πρₐ)]^(1/3)','m: impact mass; ρₐ: asteroid density',`[6 × ${f(m)} / (π × ${f(a.density)})]^(1/3)`,d,'m');
        add('Estimated crater diameter','Dc = 1.161(ρₐ/2700)^(1/3) D^0.78 v^0.44 g^−0.22 max(0.01,sin θ)^(1/3)','θ: entry angle; empirical SI scaling; target density 2700 kg/m³',`1.161 × (${f(a.density)}/2700)^(1/3) × ${f(d)}^0.78 × ${f(v)}^0.44 × ${f(p.gravity)}^−0.22 × max(0.01,sin ${f(a.entryAngle)}°)^(1/3)`,impact.craterDiameter,'m');
        add('Crater radius','Rc = Dc/2','Dc: crater diameter',`${f(impact.craterDiameter)} / 2`,impact.craterRadius,'m');
        add('Crater depth','dc = 0.20 Dc','Approximate transient crater depth',`0.20 × ${f(impact.craterDiameter)}`,impact.craterDepth,'m');
        add('Requested wave energy','Ew = K η fw','η: configured efficiency; fw: sampled water overlap fraction',`${f(E)} × ${f(o.waveEnergyEfficiency)} × ${f(impact.waterFraction)}`,impact.waveEnergy,'J');
        if(s?.gridCells>0){
            add('Local shallow-water speed','c = √(gh)','h: water depth at modeled source; not the maximum domain speed',`√(${f(p.gravity)} × ${f(s.impactDepth)})`,Math.sqrt(p.gravity*s.impactDepth),'m/s');
            add('Initialized wave energy','Einit = ½ρw g Σ(ηᵢ² ΔA)','ηᵢ: surface displacement; ΔA: cell area; numerical sum','Solver-integrated initial energy',s.initialWaveEnergy,'J');
            add('Grid cell area','ΔA = Δx Δz','Δx, Δz: solver grid spacing',`${f(s.dx)} × ${f(s.dz)}`,s.dx*s.dz,'m²');
            add('Flooded area','Af = Nwet ΔA','Nwet: counted flooded land cells (cumulative)',`${f(s.floodedArea/(s.dx*s.dz))} × ${f(s.dx*s.dz)}`,s.floodedArea,'m²');
        }
    }
    return rows;
}

// Collapsible overlay; textContent avoids injecting markup from settings.
export function createLivePhysics(config, playback, tsunami){
    const root=document.createElement('details'); root.className='live-physics';
    const summary=document.createElement('summary'); summary.textContent='Live physics equations'; root.append(summary);
    const body=document.createElement('div'); body.className='live-physics-body'; root.append(body); document.body.append(root);
    let last=0;
    return {update(visible){
        root.hidden=!visible; if(!visible||!root.open||performance.now()-last<250)return; last=performance.now();
        const entry=playback.getStatus(), wave=tsunami.getStatus();
        const heading=document.createElement('p'); heading.textContent=wave.active?'Impact and water solver':entry.active?'Atmospheric entry — sampled state':'Initial settings — preview';
        const note=document.createElement('p'); note.textContent='SI units. Displayed substitutions are rounded. Entry forces are reconstructed from sampled states; crater and wave coupling are educational approximations.';
        const nodes=[heading,note];
        for(const row of physicsRows(config,entry,wave)){
            const section=document.createElement('section');
            for(const [tag,text] of [['h3',row.name],['div',row.formula],['small',row.variables],['div',`= ${row.substitution}`],['strong',`= ${row.result}`]]){
                const el=document.createElement(tag);el.textContent=text;section.append(el);
            } nodes.push(section);
        }
        body.replaceChildren(...nodes);
    }};
}

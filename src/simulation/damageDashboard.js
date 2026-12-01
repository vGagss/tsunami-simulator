// Educational exposure estimates, not validated casualty predictions.
export function summarizeDamage(buildings, living, impact, sample, evacuationRate=0) {
    const result={buildings:0,buildingsDamaged:0,buildingsDestroyed:0,houses:0,housesDamaged:0,housesDestroyed:0,cars:0,carsDamaged:0,carsDestroyed:0,people:0,peopleInjured:0,peopleKilled:0,peopleEvacuated:0,wildlife:0,wildlifeInjured:0,wildlifeKilled:0,treesDestroyed:0};
    const evac=Math.max(0,Math.min(1,Number(evacuationRate)||0));
    for(const b of buildings?.buildingData??[]) {
        const depth=sample?.(b.x,b.z)?.maximumFloodDepth??0;
        const near=Math.hypot(b.x-impact.x,b.z-impact.z)*1000<impact.craterRadius*1.5;
        if(!b.destroyed && (near||depth>1)) b.damage=Math.max(b.damage||0,.5);
        result.buildings++;
        if(b.destroyed) result.buildingsDestroyed++; else if(b.damage>0) result.buildingsDamaged++;
        const pop=b.population||0, evacuated=Math.floor(pop*evac), exposed=pop-evacuated;
        result.people+=pop;result.peopleEvacuated+=evacuated;
        // Fixed illustrative outcome fractions, applied to non-evacuated occupants.
        if(b.destroyed){const killed=Math.floor(exposed*.5);result.peopleKilled+=killed;result.peopleInjured+=exposed-killed;}
        else if(b.damage>0)result.peopleInjured+=Math.floor(exposed*.25);
    }
    for(const r of living?.records??[]) {
        const s=r.state;
        if(r.type==='house'){result.houses++;if(s==='destroyed')result.housesDestroyed++;else if(s==='damaged')result.housesDamaged++;}
        if(r.type==='car'){result.cars++;if(s==='destroyed')result.carsDestroyed++;else if(s==='damaged')result.carsDamaged++;}
        if(r.type==='person'){result.people++;if(s==='killed')result.peopleKilled++;else if(s==='injured')result.peopleInjured++;}
        if(r.type==='wildlife'){result.wildlife++;if(s==='killed')result.wildlifeKilled++;else if(s==='injured')result.wildlifeInjured++;}
        if(r.type==='tree'&&s==='destroyed')result.treesDestroyed++;
    }
    return result;
}
export function combineDamage(...parts){const out={};for(const part of parts)for(const [key,value] of Object.entries(part??{}))out[key]=(out[key]??0)+value;return out;}

// Conservative visual footprint in world kilometers, including suburban roads.
export const settlementRadius = city => city ? 22 : 12;
export const SETTLEMENT_GAP = 10;
// Half the gap is reserved on each region edge, so independently streamed
// neighbors cannot overlap, regardless of load order or unloading.
export function fitsRegion(x,z,radius,cx,cz,width,length) {
    const margin=radius+SETTLEMENT_GAP/2;
    return Math.abs(x-cx)+margin<=width/2 && Math.abs(z-cz)+margin<=length/2;
}
export function separatedFrom(x,z,radius,sites) {
    return sites.every(s=>Math.hypot(x-s.x,z-s.z)>=radius+(s.radius??settlementRadius(s.city??(s.type==='City')))+SETTLEMENT_GAP);
}

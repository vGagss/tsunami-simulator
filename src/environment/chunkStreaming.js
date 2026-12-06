// Fixed-world compatibility adapter. No external chunks are ever created.
import * as THREE from 'three';
export function createChunkStreaming() {
    const group = new THREE.Group();
    group.visible = false;
    return {group, update(){}, dispose(){}, setWaterDomain(){}, applyCrater(){},
        damageSummary(){return {};}, finishDamage(){}, get labels(){return [];}, get count(){return 0;}};
}

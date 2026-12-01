import {VERTICAL_SCALE} from '../environment/terrain.js';

// Overlay only the 3D viewport; menus and HUD remain above it.
export function createUnderwaterEffect(canvas) {
    const overlay = document.createElement('div');
    overlay.setAttribute('aria-hidden','true');
    Object.assign(overlay.style, {
        position:'absolute', inset:'0', pointerEvents:'none', zIndex:'1',
        background:'linear-gradient(180deg, #1688bc, #063a78 65%, #031d48)',
        opacity:'0', visibility:'hidden'
    });
    canvas.parentElement.appendChild(overlay);
    let opacity=0;
    function update(camera, terrain, tsunami, dt, enabled) {
        let target=0;
        if (enabled) {
            const {x,y,z}=camera.position;
            const sample=tsunami.sampleCameraWater(x,z);
            let surface=null;
            if (sample) {
                // Match the water mesh's inland/ocean vertical scaling.
                if (sample.depth>0.03) {
                    const ground=sample.surface-sample.depth;
                    const t=Math.max(0,Math.min(1,-ground/200));
                    const blend=t*t*(3-2*t);
                    const scale=VERTICAL_SCALE+(tsunami.getStatus().verticalExaggeration-VERTICAL_SCALE)*blend;
                    surface=sample.surface*scale/1000;
                }
            } else {
                // Outside the active solver, use the initial ocean or freshwater surface.
                const level=terrain.waterLevel(x,z);
                if (level!==null) surface=level*VERTICAL_SCALE/1000;
            }
            if (surface!==null && y<surface) {
                const depth=(surface-y)*1000;
                target=.25+.49*(1-Math.exp(-depth/100));
            }
        }
        // Exponential smoothing is independent of frame rate.
        opacity+=(target-opacity)*(1-Math.exp(-Math.max(0,dt)*12));
        if (!enabled || (target===0 && opacity<.002)) opacity=0;
        overlay.style.opacity=opacity.toFixed(3);
        overlay.style.visibility=opacity>0?'visible':'hidden';
    }
    return {update};
}

// Rendering-only controls: never modify numerical simulation settings.
export function createGraphicsSettings(renderer, hemisphere, sunlight) {
    const panel = document.createElement('details');
    panel.className = 'graphics-settings';
    panel.innerHTML = `<summary>Graphics & performance</summary><div class="graphics-body">
      <label>Render quality <select data-quality><option value="low">Low</option><option value="medium">Medium</option><option value="high" selected>High</option><option value="ultra">Ultra</option></select></label>
      <label>Exposure <input data-exposure type="range" min="0.6" max="1.6" step="0.05" value="1.15"></label>
      <label>Lighting <select data-light><option value="day">Daylight</option><option value="soft">Soft daylight</option><option value="warm">Warm daylight</option></select></label>
      <label>Performance monitor <input data-monitor type="checkbox" checked></label>
      <output data-stats></output></div>`;
    document.body.append(panel);
    const quality = panel.querySelector('[data-quality]');
    const stats = panel.querySelector('[data-stats]');
    function applyQuality() {
        const ratio = {low:0.65,medium:1,high:1.5,ultra:2}[quality.value];
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,ratio));
    }
    quality.addEventListener('change',applyQuality);
    panel.querySelector('[data-exposure]').addEventListener('input',e=>renderer.toneMappingExposure=Number(e.target.value));
    panel.querySelector('[data-light]').addEventListener('change',e=>{
        const preset={day:[2,3,0xffe5c1],soft:[2.3,1.6,0xe4efff],warm:[1.5,3.2,0xffc58a]}[e.target.value];
        hemisphere.intensity=preset[0]; sunlight.intensity=preset[1]; sunlight.color.setHex(preset[2]);
    });
    panel.querySelector('[data-monitor]').addEventListener('change',e=>stats.hidden=!e.target.checked);
    let frames=0, start=performance.now();
    function update(now) {
        frames++; if(now-start<500)return;
        const elapsed=now-start; const fps=frames*1000/elapsed;
        if(panel.open&&!stats.hidden) stats.textContent=`${fps.toFixed(0)} FPS · ${(elapsed/frames).toFixed(1)} ms/frame\n${renderer.info.render.calls.toLocaleString()} draw calls · ${renderer.info.render.triangles.toLocaleString()} triangles\n${renderer.info.memory.geometries} geometries · ${renderer.info.memory.textures} textures`;
        frames=0;start=now;
    }
    return {update,open:()=>{panel.open=true;}};
}

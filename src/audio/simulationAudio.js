// Original procedural soundscape. Audio starts only after a user gesture.
export function createSimulationAudio(config) {
    const settings = config.simulation;
    settings.musicVolume ??= 0.35;
    settings.effectsVolume ??= 0.65;
    settings.cameraShake ??= false;
    settings.uiSounds ??= true;
    let lastClick = -Infinity;
    let ctx, master, music, effects, noise, wind, water, ambience, nextNote = 0, note = 0;
    let wasImpact = false, shakeUntil = 0;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function gain(parent, value = 0) {
        const g = ctx.createGain(); g.gain.value = value; g.connect(parent); return g;
    }
    function noiseLoop(frequency, type) {
        const source = ctx.createBufferSource(); source.buffer = noise; source.loop = true;
        const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = frequency;
        const level = gain(effects); source.connect(filter); filter.connect(level); source.start();
        return {level, filter};
    }
    function unlock() {
        if (!ctx) {
            const Audio = window.AudioContext || window.webkitAudioContext;
            if (!Audio) return;
            ctx = new Audio();
            master = gain(ctx.destination, settings.soundEnabled ? settings.masterVolume : 0); music = gain(master); effects = gain(master, settings.effectsVolume);
            noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
            const data = noise.getChannelData(0); let last = 0;
            for (let i=0;i<data.length;i++) { last = 0.82*last + 0.18*(Math.random()*2-1); data[i]=last; }
            wind = noiseLoop(900,'lowpass'); water = noiseLoop(380,'lowpass'); ambience = noiseLoop(180,'lowpass');
        }
        if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
    }
    window.addEventListener('pointerdown', unlock, {passive:true});
    window.addEventListener('keydown', unlock);
    // Delegated events also cover controls created dynamically after startup.
    const interactive = 'button, summary, select, input, textarea, a[href], [role="button"], [role="tab"]';
    function uiClick(event) {
        const target = event.target instanceof Element ? event.target.closest(interactive) : null;
        if (!target || target.matches(':disabled,[aria-disabled="true"]') || !settings.uiSounds || !settings.soundEnabled) return;
        if (event.type === 'change' && !target.matches('select')) return;
        if (event.type === 'input' && !target.matches('input[type="range"],input[type="number"],input[type="text"],textarea')) return;
        if (event.type === 'click' && target.matches('input[type="range"]')) return;
        if (performance.now() - lastClick < 65) return;
        unlock(); if (!ctx) return;
        lastClick = performance.now();
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); osc.type = 'triangle';
        osc.frequency.setValueAtTime(1250,t); osc.frequency.exponentialRampToValueAtTime(480,t+0.045);
        const envelope = gain(effects,0.0001); osc.connect(envelope);
        envelope.gain.exponentialRampToValueAtTime(0.16,t+0.004);
        envelope.gain.exponentialRampToValueAtTime(0.0001,t+0.065);
        osc.start(t); osc.stop(t+0.07); osc.onended=()=>{osc.disconnect();envelope.disconnect();};
    }
    document.addEventListener('click',uiClick,true);
    document.addEventListener('input',uiClick,true);
    document.addEventListener('change',uiClick,true);
    function smooth(param, value) { param.setTargetAtTime(value,ctx.currentTime,0.15); }
    // A quiet original ambient progression, synthesized rather than using copyrighted recordings.
    const chords = [[48,55,60,63],[44,51,56,60],[51,58,63,67],[46,53,58,62]];
    function scheduleMusic() {
        const t = ctx.currentTime;
        if (nextNote < t) nextNote = t + 0.03;
        if (nextNote > t + 0.25) return;
        const chord = chords[note++ % chords.length];
        for (const midi of chord) {
            const osc = ctx.createOscillator(); osc.type='sine'; osc.frequency.value=440*2**((midi-69)/12);
            const envelope = gain(music); osc.connect(envelope);
            envelope.gain.setValueAtTime(0,nextNote); envelope.gain.linearRampToValueAtTime(0.055,nextNote+0.8);
            envelope.gain.linearRampToValueAtTime(0,nextNote+3.8); osc.start(nextNote); osc.stop(nextNote+3.9);
            osc.onended=()=>{osc.disconnect();envelope.disconnect();};
        }
        nextNote += 3.2;
    }
    function explosion(impact, camera) {
        const distance = Math.hypot(camera.position.x-impact.x,camera.position.z-impact.z);
        const scale = clamp(Math.log10(Math.max(1,impact.impactEnergy))/24,0.1,1);
        const level = scale/(1+distance/100);
        const t=ctx.currentTime, duration=2+scale*3;
        const source=ctx.createBufferSource(); source.buffer=noise; source.loop=true;
        const filter=ctx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.setValueAtTime(1800,t); filter.frequency.exponentialRampToValueAtTime(65,t+duration);
        const envelope=gain(effects); envelope.gain.setValueAtTime(level,t); envelope.gain.exponentialRampToValueAtTime(0.001,t+duration);
        // Stereo placement approximates the source direction relative to camera orientation.
        const pan=ctx.createStereoPanner(); const e=camera.matrixWorld.elements;
        pan.pan.value=clamp(((impact.x-camera.position.x)*e[0]+(impact.z-camera.position.z)*e[2])/Math.max(1,distance),-1,1);
        envelope.disconnect(); envelope.connect(pan); pan.connect(effects); source.connect(filter); filter.connect(envelope);
        source.start(t); source.stop(t+duration); source.onended=()=>{source.disconnect();filter.disconnect();envelope.disconnect();pan.disconnect();};
        // Add a sharp initial crack and a low-frequency pressure boom.
        const crack=ctx.createBufferSource(); crack.buffer=noise;
        const high=ctx.createBiquadFilter(); high.type='highpass'; high.frequency.value=650;
        const hit=gain(effects,Math.max(0.0001,level*0.85)); crack.connect(high); high.connect(hit);
        hit.gain.exponentialRampToValueAtTime(0.0001,t+0.32); crack.start(t); crack.stop(t+0.33);
        crack.onended=()=>{crack.disconnect();high.disconnect();hit.disconnect();};
        const boom=ctx.createOscillator(); boom.type='sine'; boom.frequency.setValueAtTime(95,t); boom.frequency.exponentialRampToValueAtTime(27,t+1.4);
        const bass=gain(effects,Math.max(0.0001,level*0.6)); boom.connect(bass); bass.gain.exponentialRampToValueAtTime(0.0001,t+1.5);
        boom.start(t); boom.stop(t+1.51); boom.onended=()=>{boom.disconnect();bass.disconnect();};
        shakeUntil=performance.now()+Math.min(1800,1200*level);
    }
    function update(menu, entry, tsunami, camera) {
        if (!ctx || ctx.state !== 'running') return;
        smooth(master.gain,settings.soundEnabled?clamp(settings.masterVolume,0,1):0);
        smooth(music.gain,settings.musicVolume*(menu?1:0.45)); smooth(effects.gain,settings.effectsVolume);
        scheduleMusic();
        const flying=entry.active&&!entry.finished&&!entry.paused;
        const pressure=entry.currentState?.dynamicPressure??0;
        smooth(wind.level.gain,flying?clamp(Math.log10(1+pressure)/12,0,0.6):0);
        smooth(wind.filter.frequency,400+clamp(Math.log10(1+pressure)*180,0,1800));
        const wave=tsunami.active&&!tsunami.paused?tsunami.stats?.peakHeight??0:0;
        const distance=tsunami.impact?Math.hypot(camera.position.x-tsunami.impact.x,camera.position.z-tsunami.impact.z):0;
        smooth(water.level.gain,clamp(Math.log10(1+Math.max(0,wave))/6,0,0.6)/(1+distance/150));
        smooth(ambience.level.gain,menu?0.12:0.05);
        if(tsunami.active&&!wasImpact&&tsunami.impact) explosion(tsunami.impact,camera);
        wasImpact=tsunami.active;
    }
    // Settings are available in both the menu and simulation.
    const panel=document.createElement('details'); panel.style.cssText='position:fixed;bottom:12px;right:12px;z-index:1000;background:#14202de8;color:white;padding:10px;border:1px solid #65758a;border-radius:8px;font:13px system-ui;max-width:220px';
    panel.innerHTML='<summary style="cursor:pointer">Audio settings</summary>';
    function control(label,key,type) {
        const row=document.createElement('label'); row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px'; row.textContent=label;
        const input=document.createElement('input'); input.type=type;
        if(type==='checkbox') input.checked=settings[key]; else {input.min=0;input.max=1;input.step=0.01;input.value=settings[key];input.style.width='95px';}
        input.addEventListener('input',()=>{settings[key]=type==='checkbox'?input.checked:Number(input.value);unlock();}); row.append(input);panel.append(row);
    }
    control('Sound enabled','soundEnabled','checkbox');control('Master','masterVolume','range');control('Music','musicVolume','range');control('Effects','effectsVolume','range');control('UI clicks','uiSounds','checkbox');control('Camera shake','cameraShake','checkbox');document.body.append(panel);
    // Apply shake only for rendering; restore the camera immediately to avoid control drift.
    function render(renderer,scene,camera) {
        const remaining=shakeUntil-performance.now();
        if(!settings.cameraShake||remaining<=0){renderer.render(scene,camera);return;}
        const original=camera.position.clone(); const amount=Math.min(0.08,remaining/18000);
        camera.position.x+=(Math.random()-0.5)*amount;camera.position.y+=(Math.random()-0.5)*amount;
        try{renderer.render(scene,camera);}finally{camera.position.copy(original);camera.updateMatrixWorld();}
    }
    return {update,render};
}

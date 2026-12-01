// Lightweight canvas HUD; north is negative world Z, east is positive X.
export function createCharacterCompass(){
    const root=document.createElement('div');
    root.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);width:min(480px,72vw);z-index:1003;pointer-events:none;background:#101a25dd;border:1px solid #65758a;border-radius:8px;overflow:hidden';
    const canvas=document.createElement('canvas');canvas.style.cssText='display:block;width:100%;height:88px';root.append(canvas);document.body.append(root);root.hidden=true;
    const ctx=canvas.getContext('2d');let last=0;
    const norm=a=>(a%360+360)%360;
    const bearing=(x,z)=>norm(Math.atan2(x,-z)*180/Math.PI);
    const names=['N','NE','E','SE','S','SW','W','NW'];
    const relative=(a,b)=>norm(a-b+180)-180;
    function hide(){root.hidden=true;last=0;}
    function update(camera,player,entry,tsunami,yaw){
        root.hidden=false;const now=performance.now();if(now-last<50)return;last=now;
        const w=canvas.clientWidth,h=88,dpr=Math.min(2,window.devicePixelRatio||1);if(!w)return;
        if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
        ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
        // Camera forward is the negative third column of its world matrix.
        camera.updateMatrixWorld();const m=camera.matrixWorld.elements;const heading=Number.isFinite(yaw)?norm(-yaw*180/Math.PI):bearing(-m[8],-m[10]);const scale=w/150;
        ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#b9c5d1';
        for(let a=Math.floor((heading-75)/5)*5;a<=heading+75;a+=5){const x=w/2+(a-heading)*scale;const n=norm(a);const major=n%15===0;ctx.beginPath();ctx.moveTo(x,30);ctx.lineTo(x,major?42:36);ctx.stroke();if(major){ctx.font=n%45===0?'bold 13px system-ui':'11px system-ui';ctx.fillText(n%45===0?names[n/45]:String(n),x,24);}}
        ctx.beginPath();ctx.moveTo(w/2-5,3);ctx.lineTo(w/2+5,3);ctx.lineTo(w/2,11);ctx.fill();ctx.font='bold 12px system-ui';ctx.fillText(`${String(Math.round(heading)%360).padStart(3,'0')}° ${names[Math.round(heading/45)%8]}`,w/2,81);
        // Source bearing, not a prediction of local wave direction after refraction.
        let source=null,label='',color='';
        if(tsunami.active&&tsunami.impact?.generatesTsunami){source={x:tsunami.impact.waveSourceX,z:tsunami.impact.waveSourceZ};label='TSUNAMI';color='#55caff';}
        else if(entry.active&&!entry.finished&&entry.worldPosition){source=entry.worldPosition;label='ASTEROID';color='#ff9944';}
        if(source&&Number.isFinite(source.x)&&Number.isFinite(source.z)){const dx=source.x-player.x,dz=source.z-player.z;if(Math.hypot(dx,dz)<1e-6)return;const b=bearing(dx,dz),r=relative(b,heading),x=Math.max(55,Math.min(w-55,w/2+r*scale));ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,44);ctx.lineTo(x-5,52);ctx.lineTo(x+5,52);ctx.fill();ctx.font='bold 11px system-ui';ctx.fillText(`${r<-75?'‹ ':''}${label} ${Math.round(b)%360}°${r>75?' ›':''}`,x,65);}
    }
    return {update,hide};
}

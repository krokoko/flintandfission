// Coordinates and rotation origins are baked in Blender at 1/20 map unit.
const wardenNames = {
  Wolf:"Grey wolf", Revenant:"Hollow sentry", Magus:"Ash archivist",
  Colossus:"Stone colossus", Scorpion:"Bronze scorpion",
};
const wardenHeight = {Wolf:26, Revenant:37, Magus:41, Colossus:51, Scorpion:43};
// Aim along the body so a click on a tall guardian's head also lands.
function wardenDistance(w, x, y) {
  const feet = w.y - (renderer ? .79 * walkingHeight(w.x, w.y) : 0);
  const above = feet - y;
  const upper = Math.max(12, .79 * wardenHeight[w.beast] - 12);
  return Math.hypot(x - w.x, above - clamp(above, 12, upper));
}
function animateWarden(mesh, w, flat=false) {
  const time = state.time + volleyTime(), phase = w.id*3.73;
  const stride = w.moving ? Math.sin(time*(w.beast==="Wolf"?14:8)+phase) : 0;
  const breath = reduceWeather() ? 0 : Math.sin(time*2.6+phase);
  const attack = shotFor(w.id) ? Math.sin(Math.PI*Math.min(1,volleyTime()/.56)) : 0;
  const floating = w.beast==="Magus" ? 2+breath*1.8 : 0;
  const ready = w.charge/(w.period*10);
  const heading = w.heading;
  mesh.place(flat?0:w.x,flat?0:w.y,heading,1,(flat?0:walkingHeight(w.x,w.y))+floating);
  for (const [part,pivot,vertices,colors,faces] of wardenModels[w.beast]) {
    const side=part.endsWith("-1")?-1:1;
    const leg= /^(step|fore|hind|leg)/.test(part);
    let angle=0, sway=0;
    if(leg) {
      const opposite=part.startsWith("hind") || /^leg[13]/.test(part);
      angle=side*(opposite?-1:1)*stride*.43;
    } else if(part.startsWith("arm")) {
      angle=-side*stride*.21+breath*.04;
      if(w.beast==="Scorpion") sway=side*attack*.32;
      else if(w.beast==="Revenant" && side<0) angle-=attack*1.1;
      else if(w.beast==="Magus") angle+=attack*.36;
      else angle+=w.beast==="Colossus"?ready*1.85+attack*.9:attack*.34;
    } else if(part==="tail") {
      angle=w.beast==="Scorpion"?ready*.31-attack*.84:0;
      sway=breath*.18;
    } else if(part==="head") angle=breath*.06-attack*.52;
    const lift=leg?Math.max(0,angle)*3:.32*breath+.7*Math.abs(stride);
    const co=Math.cos(angle),si=Math.sin(angle),a=Math.cos(sway),b=Math.sin(sway);
    const pts=[];
    for(let i=0;i<vertices.length;i+=3) {
      const x=vertices[i]/20, y=vertices[i+1]/20, z=vertices[i+2]/20;
      const r=y*co-z*si;
      pts.push(mesh.point([pivot[0]+x*a-r*b,pivot[1]+x*b+r*a,pivot[2]+z*co+y*si+lift]));
    }
    for(let i=0;i<faces.length;i+=4) {
      const color=colors[faces[i+3]];
      const material=color===0xe7ad50?finish.gold:color===0x99562a?finish.copper:
        color===0x64fff2 || color===0xff501b?finish.glass:
        color===0xa7b3b7?finish.steel:w.beast==="Colossus"?finish.rock:0;
      mesh.face(pts[faces[i]],pts[faces[i+1]],pts[faces[i+2]],color+material);
    }
  }
}

const guardianStamps = new Map();
function drawWardens(ctx) {
  for (const w of state.info.wardens || []) {
    if(Math.abs(w.x-cx)>innerWidth/(2*scale)+70 || Math.abs(w.y-cy)>innerHeight/(2*scale)+120) continue;
    const h=wardenHeight[w.beast], ground=w.y-(renderer ? .79*walkingHeight(w.x,w.y):0);
    if(w.beast==="Colossus" && shotFor(w.id) && volleyTime()<.55 && !quietFire()) {
      const t=volleyTime()/.55;
      ctx.save();
      ctx.translate(w.x,ground);
      ctx.globalAlpha=1-t;
      ctx.strokeStyle="#e5c892";
      ctx.lineWidth=(1-t)*4;
      ctx.beginPath();ctx.arc(0,0,10+42*t,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<22;i++){
        const r=12+t*(21+(i*13)%27),a=i*2.4;
        ctx.fillStyle=i%2?"#998568":"#d1bd97";
        ctx.fillRect(r*Math.cos(a),r*Math.sin(a)-Math.sin(t*Math.PI)*(4+i%9),2,2);
      }
      ctx.restore();
    }
    if(w.charge) {
      ctx.save();
      ctx.translate(w.x,ground);
      ctx.lineWidth=2/scale;
      ctx.strokeStyle="#ffc683";
      ctx.fillStyle="#c030181e";
      ctx.beginPath();ctx.arc(0,0,w.reach,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(0,0,w.reach,-Math.PI/2,Math.PI*(2*w.charge/(w.period*10)-.5));ctx.stroke();
      ctx.restore();
    }
    if(!renderer) {
      const key=[w.beast,Math.round(w.heading*4),w.moving,Math.floor(w.charge/5),!!shotFor(w.id),Math.floor(volleyTime()*6),state.time%2].join("/");
      let canvas=guardianStamps.get(key);
      if(!canvas) {
        canvas=document.createElement("canvas");
        canvas.width=384;canvas.height=320;
        const brush=canvas.getContext("2d"),mesh=new Mesh();
        animateWarden(mesh,w,true);
        projectRuin(brush,mesh,3);
        if(guardianStamps.size>=32) guardianStamps.delete(guardianStamps.keys().next().value);
        guardianStamps.set(key,canvas);
      }
      ctx.fillStyle="#1c120e70";
      ctx.beginPath();ctx.ellipse(w.x,w.y,14,6,0,0,Math.PI*2);ctx.fill();
      ctx.drawImage(canvas,w.x-64,w.y-68,128,320/3);
    }
    if(w.beast==="Magus" && scale>.6 && !reduceWeather()) {
      ctx.save();
      const time=state.time+volleyTime(), a=w.heading;
      const x=w.x-11*Math.cos(a)-8*Math.sin(a);
      const y=ground+.62*(-11*Math.sin(a)+8*Math.cos(a))-.79*(39+1.8*Math.sin(time*2.6+w.id*3.73));
      const glow=ctx.createRadialGradient(x,y,0,x,y,6);
      glow.addColorStop(0,"#d8ffff");glow.addColorStop(.28,"#53fff0bb");glow.addColorStop(1,"#1997ee00");
      ctx.fillStyle=glow;ctx.fillRect(x-9,y-9,18,18);
      ctx.restore();
    }
    const y=ground-h*.79-9/scale;
    const over=hover && Math.abs(pointer[0]-w.x)<20 && pointer[1]>=y && pointer[1]<ground+8;
    if(over || w.hp<w.max || scale>.6) {
      ctx.fillStyle="#251816";ctx.fillRect(w.x-15/scale,y,30/scale,5/scale);
      ctx.fillStyle="#ff7050";ctx.fillRect(w.x-14/scale,y+1/scale,28*w.hp/w.max/scale,3/scale);
    }
    if(over) label(w.x,ground+24/scale,wardenNames[w.beast]+" · "+w.hp+"/"+w.max+" HP · "+w.damage+" / "+w.period+"s","#ed875e");
  }
}

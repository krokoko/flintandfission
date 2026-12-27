// One immutable volley per simulation second. All positions, smoke and
// fragments are sampled from the saved clock, including after pause or load.
let volley, shooters;
function shotFor(id) {
  if (!id) return;
  if (volley !== state.strikes) {
    volley = state.strikes;
    shooters = new Map();
    for (const s of volley) if (s[2]) shooters.set(s[2].id, s);
  }
  return shooters.get(id);
}
function volleyTime() {
  return (state.phase + elapsed * 10) / 10;
}
function quietFire() {
  return quietWeather.matches;
}

// Flight time, apex as a fraction of range and impact tint.
const ballistics = {
  melee: [0.22, 0, "#ffdda1"],
  stone: [0.39, 0.21, "#e1be8f"],
  arrow: [0.31, 0.105, "#efdcad"],
  bolt: [0.22, 0.055, "#e8dcc3"],
  fireArrow: [0.34, 0.14, "#ff8c32"],
  boulder: [0.61, 0.36, "#efac66"],
  musket: [0.12, 0.012, "#ffcb7d"],
  rifle: [0.09, 0, "#ffe592"],
  burst: [0.08, 0, "#ffbc58"],
  cannon: [0.39, 0.11, "#ff9b48"],
  shell: [0.48, 0.21, "#ff9b48"],
  rocket: [0.56, 0.24, "#ff9034"],
  bomb: [0.43, 0.06, "#ff8432"],
  laser: [0.12, 0, "#60efff"],
  rail: [0.105, 0, "#b7a6ff"],
  plasma: [0.37, 0.08, "#85d3ff"],
  pulse: [0.32, 0.12, "#ffe59c"],
};
function glow(x, y, r, color, opacity) {
  if (opacity <= 0 || r <= 0) return;
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, "#fffbe8");
  gradient.addColorStop(0.22, color);
  gradient.addColorStop(1, color + "00");
  c.save();
  c.globalAlpha *= opacity;
  c.globalCompositeOperation = "lighter";
  c.fillStyle = gradient;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
// Radius in map units. Only visible ground hits leave a temporary mark.
const craterSize={cannon:8,shell:12,rocket:14,bomb:18};
const shellMarks=[];
function recordShell(to,shot,at){
  const radius=craterSize[shot.weapon];
  if(!radius || shot.impact!==9 || !inSight(...to)) return;
  const [x,y]=to;
  if(walkingHeight(x,y)>relief(x,y)+.1) return;
  shellMarks.push({x,y,at,radius,life:18,weapon:shot.weapon,seed:shot.id});
  if(shellMarks.length>96) shellMarks.shift();
}

function shellDust(){
  for(const mark of shellMarks){
    const a=battleAge(mark), {x,y,radius}=mark;
    if(a<0 || a>=2 || !inSight(x,y) || Math.abs(x-cx)*scale>innerWidth/2+120 ||
       Math.abs(y-cy)*scale>innerHeight/2+120) continue;
    const front=state.info.weather?.[0];
    const local=front && weatherAge(front,x)>=0 && weatherAge(front,x)<front.duration;
    const wet=local && ["Rain","Snow"].includes(front.kind);
    const wind=local ? front.wind??5 : 5;
    const base=y-.79*relief(x,y);
    // Late rounds can still be venting when the next volley replaces them.
    if(state.time>Math.floor(mark.at) && a<.38)
      shellBurst(x,base-.79*9,a,mark.weapon,mark.seed);
    for(let i=0;i<8;i++){
      const angle=i*2.4+x, t=a/2;
      const d=radius*(.4+.24*(i%3))*Math.sqrt(t);
      plume(wet?smokeTile:dustTile,x+d*Math.cos(angle)+wind*t*t,
        base+d*.62*Math.sin(angle)-(8+i*3)*t,radius*(.45+1.2*t),
        (wet?.16:.42)*Math.min(1,a*7)*(1-t)**2,angle+t);
    }
  }
}

function rocketWake(point,u,seed){
  smokeTile ??= smokeStamp();
  // Each puff stays where the motor released it, then drifts and thins.
  for(let i=0;i<44;i++){
    const p=i/44, age=u-p;
    if(age<=0 || age>.57) continue;
    const [x,y]=point(p), curl=Math.sin(seed+i*2.4);
    plume(smokeTile,x+age*(3+curl*4),y-age*(9+curl*3),2+age*12,
      .74*(1-age/.57)**2,i+age);
  }
}

// Black powder throws dirt and fragments. Explosive rounds also bloom
// briefly before their darker smoke rolls outwards.
function shellBurst(x,y,age,kind,seed){
  if(age<0 || age>=.38) return;
  const t=age/.38, r=craterSize[kind], powder=kind==="cannon";
  blastClouds ??= [blastBillow(false,0),blastBillow(false,94),blastBillow(true,173)];
  const random=siteRandom(seed,x+y);
  const heat=powder?0:Math.max(0,1-t*2.1);
  glow(x,y,r*(1.3+Math.sqrt(t)), "#ffab4e",(1-t)**7);
  for(let i=0;i<10;i++){
    const a=i*2.4+seed, d=r*(.42+.63*random())*Math.sqrt(t);
    const px=x+Math.cos(a)*d, py=y+Math.sin(a)*d*.6-t*r*(.35+random());
    const size=r*(.2+.67*Math.sqrt(t))*(.6+.47*random());
    plume(blastClouds[i%2],px,py,size,.68*(1-t),a+t);
    if(heat) plume(blastClouds[2],px,py,size*1.12,heat,a+t);
    const dx=Math.cos(a)*d*2.3, dy=Math.sin(a)*d*1.3-4*t*(1-t)*r*(1+random());
    c.save();
    c.globalAlpha*=Math.min(1,(1-t)*5);
    line(i%3 || !heat?"#483829":"#ffda82",.65+random(),x+dx*.91,y+dy*.91,x+dx,y+dy);
    c.restore();
  }
}

// The first wisp follows the bore. Slower billows rise behind it.
function powderSmoke(x,y,dx,dy,time,seed,volume=1) {
  const age=time/(.5*volume);
  if (age<0 || age>=1) return;
  smokeTile ??= smokeStamp();
  const distance=Math.hypot(dx,dy) || 1;
  c.save();
  for (let i=0;i<7;i++) {
    const f=i/6, spread=(1-f*.82)*(1-Math.exp(-age*10))*14;
    const curl=Math.sin(seed*1.7+i*2.4+age*3)*Math.sqrt(age)*4;
    const size=(5+f*4+Math.sqrt(age)*14)*volume;
    const px=x+dx/distance*spread+age*5+curl;
    const py=y+dy/distance*spread-age*(7+8*f)+curl*.58;
    c.globalAlpha=.68*volume*(1-age)**2;
    c.drawImage(smokeTile,px-size/2,py-size/2,size,size);
  }
  c.restore();
}

function impactFX(x, y, age, color, heavy, energy, seed) {
  const t = age / (heavy ? 0.38 : 0.26);
  if (t < 0 || t >= 1) return;
  const r = (heavy ? 28 : 12) * Math.sqrt(t);
  c.save();
  c.globalAlpha *= 1 - t;
  if (energy) {
    c.lineWidth = 1.6;
    c.strokeStyle = color;
    c.beginPath();
    c.ellipse(x, y, r * 1.2, r * 0.59, 0, 0, Math.PI * 2);
    c.stroke();
  } else if (heavy) {
    dustTile ??= dustStamp();
    smokeTile ??= smokeStamp();
    for(let i=0;i<9;i++){
      const direction=seed*.31+2.4*i;
      const spread=r*(.42+.14*(i%4));
      const rise=t*(12+6*(i%3));
      plume(i%3?dustTile:smokeTile,x+Math.cos(direction)*spread,
        y+Math.sin(direction)*spread*.55-rise,6+spread*1.37,.52*(1-t),direction+t);
    }
  }
  glow(x, y, (heavy ? 34 : 13) * (1 - 0.48 * t), color, heavy && !energy ? .88*(1-t)**5 : .88);
  for (let i = 0; i < (heavy ? 12 : 5); i++) {
    const a = seed * 1.83 + i * 2.4,
      v = 0.72 + (i % 4) * 0.25;
    const dx = r * v * Math.cos(a),
      dy = r * v * Math.sin(a) * 0.65 - r * (1 - t);
    line(i % 2 ? color : "#fff6c7", 1.25, x + dx * 0.7, y + dy * 0.7, x + dx, y + dy);
  }
  c.restore();
}
// Anchored to the volley clock. Dust expands while chips follow short arcs.
function siegeDust(x, y, age, seed) {
  if (age < 0 || age >= .38) return;
  const p = age / .38;
  c.save();
  c.translate(x, y);
  const random = siteRandom(seed, 47);
  for (let i = 0; i < 12; i++) {
    const angle = random() * Math.PI * 2;
    const radius = (3 + random() * 14) * Math.sqrt(p);
    const dx = Math.cos(angle) * radius + p * 6;
    const dy = Math.sin(angle) * radius * .56 - p * 12;
    const size = (4 + 11 * p) * (.65 + random());
    const puff = c.createRadialGradient(dx, dy, 0, dx, dy, size);
    puff.addColorStop(0, "#bb9975");
    puff.addColorStop(.48, "#86684aab");
    puff.addColorStop(1, "#80675000");
    c.globalAlpha = .48 * (1 - p) ** 1.5;
    c.fillStyle = puff;
    c.fillRect(dx - size, dy - size, size * 2, size * 2);
    const a = dx * 2, b = dy - 4 * p * (1 - p) * (8 + random() * 17);
    c.globalAlpha = Math.min(1, 4 * (1 - p));
    poly(i % 2 ? "#624635" : "#a68969", a, b, a + 1.6, b - 2, a + 2.2, b + 1);
  }
  c.restore();
}
const burstSpacing=.086, burstRounds=3;
const bowRelease = .24, carbineRelease = .26;
function bowForm(kind) {
  if (kind === "B") return "bow";
  const form = troopFor(kind)?.form;
  return form === "bow" || form === "horsebow" || form === "crossbow" ? form : null;
}

function weaponRelease(kind) {
  if (!kind) return 0;
  if (kind==="Ñ") return .24;
  if (kind==="Õ") return .36;
  if (kind==="Ï") return .24;
  if (kind==="Ó") return .32;
  if (kind==="Î") return .16;
  if (kind==="Ò") return .22;
  if (kind==="_") return .22;
  if (kind==="¿") return .2;
  if (kind==="ÿ") return .24;
  if (siegeForm(kind)) return siegeRelease;
  if (citizenRig && heroLooks[kind]?.weapon==="melee") return ballistics.melee[0];
  if (citizenRig && stockArms[kind]) return stockArms[kind].release;
  if (citizenRig && kind==="k") return .28;
  if (citizenRig && kind==="Ô") return .26;
  if (citizenRig && kind==="É") return carbineRelease;
  if (citizenRig && ["S","L","À","Á","Â","Ú","à"].includes(kind)) return ballistics.melee[0];
  if (bowForm(kind)) return bowRelease;
  return citizenRig && (kind === "n" || kind === "r") ? attackContact : 0;
}

function drawShot([[x, y], [tx, ty], shot], time, reduced, fighter) {
  const siege = fighter && siegeForm(fighter.kind);
  const suit = fighter?.kind==="Ô" && citizenRig && !reduced;
  const prophet=fighter?.kind==="k" && citizenRig && !reduced;
  const machine=fighter?.kind==="Î" || fighter?.kind==="Ò" || fighter?.kind==="_" || fighter?.kind==="¿" || fighter?.kind==="ÿ";
  const artillery=fighter?.kind==="Ñ" || fighter?.kind==="Õ";
  const tank=fighter?.kind==="Ï" || fighter?.kind==="Ó";
  const focused=machine || suit || prophet || (citizenRig && !reduced && stockArms[fighter?.kind]?.beam);
  // A hand or barrel yields an absolute height. Ordinary ground shots use
  // the same floor as the actor even where the ramp rises over water.
  let launch = (shot?.launch ?? 14) + walkingHeight(x,y);
  if (fighter && !reduced) {
    time -= weaponRelease(fighter.kind);
    // A tick plus its fractional frame can fall one ulp below release.
    if (time < -1e-9) return;
    time=Math.max(0,time);
    const bow = bowForm(fighter.kind);
    const arm=stockArms[fighter.kind];
    if (machine || tank || artillery) {
      const lens=renderer?.emitters.get(fighter.id);
      if (lens) [x,y,launch]=lens;
    } else if (prophet) {
      // All targets in the volley share the same casting hand and heading.
      const [from,to]=shotFor(fighter.id);
      const staff=new Mesh();
      staff.place(x,y,Math.atan2((to[1]-from[1])/.62,to[0]-from[0]),1,walkingHeight(x,y));
      const grip=citizenRig.field.clips.raid[4][1].slice(0,3).map(v=>v/64);
      [x,y,launch]=staff.point(staffCrown(grip));
    } else if (suit) {
      const attackPhase=.5*suitExtension([x,y],[tx,ty]);
      const sample=citizenSample(citizenRig.field,{clip:"powerStrike",attackPhase});
      const hand=new Mesh();
      hand.place(x,y,Math.atan2((ty-y)/.62,tx-x),1,walkingHeight(x,y));
      [x,y,launch]=hand.point(suitEmitter([3,4,5].map(i=>sample(1,i)/64)));
    } else if (citizenRig && arm) {
      const anchors=citizenRig.field.clips[arm.clip][2][1];
      const point=i=>anchors.slice(i,i+3).map(v=>v/64);
      const hand=new Mesh();
      hand.place(x,y,Math.atan2((ty-y)/.62,tx-x),1,walkingHeight(x,y));
      [x,y,launch]=hand.point(stockTip(stockAxis(point(0),point(18)),arm));
    } else if (bow || fighter.kind==="É") {
      const hand = new Mesh();
      const angle = Math.atan2((ty-y)/.62,tx-x);
      hand.place(x,y,angle,1,walkingHeight(x,y));
      const clip = fighter.kind==="Ã" ? "mountedLoose" : bow==="bow" ? "loose" : null;
      const palms = !bow && citizenRig.field.clips.carbine[4][1].map(n=>n/64);
      const tip = palms ? carbineAxis(palms.slice(0,3),palms.slice(3,6))(carbineLength) :
        clip && citizenRig ?
        arrowPoint(citizenRig.field.clips[clip][4][1].slice(3,6).map(n=>n/64)) :
        [bow==="crossbow" ? 21 : 20,1,bow==="horsebow" ? 33 : 24];
      [x,y,launch] = hand.point(tip);
    } else if (fighter.kind === "r" || (siege && siege !== "ram")) {
      // Keep projectiles tied to the recorded origin even if a crew marches on.
      const fromX = siege ? x : fighter.x, fromY = siege ? y : fighter.y;
      const angle = Math.atan2((ty - fromY) / .62, tx - fromX);
      const hand = new Mesh();
      if (siege) hand.carriage(fromX,fromY,angle);
      else hand.place(fromX, fromY, angle, 1, walkingHeight(fromX, fromY));
      [x, y, launch] = hand.point(siege ? siegeMotion(siege, fighter.kind, siegeRelease).launch : rockRelease);
    }
  }
  const kind = shot?.weapon || "stone";
  const [duration, lift, tint] = ballistics[kind];
  const color=fighter?.kind==="_" ? "#ff192b" : tint;
  const ay = y - .79*launch,
    by = ty - .79*((shot?.impact ?? 9) + walkingHeight(tx,ty));
  const dx = tx - x,
    dy = by - ay,
    range = Math.hypot(dx, dy);
  const heavy = ["boulder", "cannon", "shell", "rocket", "bomb", "plasma"].includes(kind);
  const beam = kind === "rail" || kind === "laser";
  const energy = beam || kind === "plasma" || kind === "pulse";
  const burst = kind === "burst" ? burstRounds : 1;
  const smallArms=burst>1 && (fighter?.kind==="Î" || stockArms[fighter?.kind]?.burst);
  const age = time - duration - (burst - 1) * burstSpacing;
  if (age > 0.39) return;
  if (reduced) {
    c.globalAlpha = 0.58;
    if (kind !== "melee") line(color, 1.7, x, ay, tx, by);
    oval(tx, by, 3, 2, color);
    return;
  }
  const seed = shot?.id || 0;
  if (kind === "melee") {
    if (siege) siegeDust(tx, by, time, seed);
    else {
      const contact = fighter ? time : age;
      if (contact < 0 && !fighter) {
        // A narrow blade glint approaches the target before sparks depart.
        const reach = -contact/duration;
        const angle = Math.atan2(dy,dx) + (seed%2 ? 1 : -1)*reach*.63;
        const tip = d => [tx-d*Math.cos(angle),by-d*Math.sin(angle)];
        line("#c9b995",.84,...tip(11*reach+5),...tip(11*reach));
        line("#fff2cc",.46,...tip(11*reach+2),...tip(11*reach));
      } else if (contact >= 0 && contact < .19) {
        const f = contact/.19;
        c.globalAlpha *= (1-f);
        const y = by;
        glow(tx,y,3.8,color,.42);
        for (let i=0;i<5;i++) {
          const direction = Math.atan2(dy,dx)+Math.sin(seed+i*9)*1.25;
          const sx = (5+2*i)*Math.cos(direction), sy = (5+2*i)*Math.sin(direction);
          line(color,.59,tx+sx*f*.52,y+sy*f*.52,tx+sx*f,y+sy*f+3*f*f);
        }
      }
    }
    return;
  }
  if (siege === "cannon") powderSmoke(x,ay,dx,dy,time,seed,1.35);
  else if (kind==="musket") powderSmoke(x,ay,dx,dy,time,seed);
  else if (kind==="rifle" && stockArms[fighter?.kind]?.clip==="breech") powderSmoke(x,ay,dx,dy,time,seed,.54);
  else if (artillery && kind==="rocket" && time<.32) {
    const f=time/.32, reach=Math.hypot(dx,dy)||1;
    powderSmoke(x-dx/reach*6,ay+4,-dx,-dy,time,seed,.63);
    glow(x,ay,5*(1-f),"#ffa858",.85*(1-f));
  }
  else if (artillery && kind==="plasma" && time<.16) glow(x,ay,6,"#a6eeff",1-time/.16);
  else if (tank && kind==="shell") powderSmoke(x,ay,dx,dy,time,seed,.92);
  else if (kind === "cannon" || kind === "shell") powderSmoke(x,ay,dx,dy,time,seed,kind==="cannon"?1.25:.82);
  for (let j = 0; j < burst; j++) {
    const offset=time-j*burstSpacing;
    if (offset < -1e-9) break;
    const dt=Math.max(0,offset);
    if (smallArms) powderSmoke(x,ay,dx,dy,dt,seed+j,.32);
    const u = dt / duration;
    const height = (tank && kind==="shell" ? .035 : siege === "thrower" ? .22 : lift) * range + (kind === "bomb" ? 9 : 0);
    const point = (p) => [
      x + dx * p,
      ay + dy * p - 4 * p * (1 - p) * height + (j === 0 ? 0 : (j === 1 ? -3 : 3) * p),
    ];
    if(kind==="rocket") rocketWake(point,u,seed);
    if (smallArms && u>=1) {
      // Keep the spark on the end of each tracer, including the third
      // round, which lands below the centre of the target.
      const f=(dt-duration)/.13;
      if (f<1) {
        const [px,py]=point(1);
        glow(px,py,3.6,color,.5*(1-f));
        for (let i=0;i<3;i++) {
          const angle=seed*1.7+j*2+i*2.4;
          const sx=6*f*Math.cos(angle), sy=5*f*Math.sin(angle)-8*f+7*f*f;
          line(i ? "#d7b58399" : "#ffdf9eb0",.5,px+sx*.64,py+sy*.64,px+sx,py+sy);
        }
      }
      continue;
    }
    if (u > 1) {
      if (j + 1 < burst) impactFX(...point(1), dt - duration, color, false, false, seed + j);
      continue;
    }
    const [px, py] = point(u);
    if (artillery) {
      if(kind==="plasma") {
        line("#75cfff66",3.4,...point(Math.max(0,u-.19)),px,py);
        line("#d8faff",.93,...point(Math.max(0,u-.09)),px,py);
        glow(px,py,5.4,color,.75);
      } else {
        c.save();
        c.translate(px,py);
        c.rotate(Math.atan2(dy-4*height*(1-2*u),dx));
        const tail=-Math.min(8,u*range);
        line("#48483b",2.3,tail,0,0,0);
        line("#ddd4b9",1.2,tail,-.26,0,-.26);
        poly("#a67a46",0,-1,2.3,0,0,1);
        if(tail<-4) {
          poly("#515545",tail,-2.4,tail+3,0,tail,2.4);
          glow(tail-2,0,4.5,"#ff973a",.9);
          line("#ffdf99",1.1,tail,0,tail-4,0);
        }
        c.restore();
      }
      continue;
    }
    if (prophet) {
      glow(px,py,4.2,color,.55);
      line("#d9974755",1.8,...point(Math.max(0,u-.16)),px,py);
      line("#fff1bf",.66,...point(Math.max(0,u-.06)),px,py);
      continue;
    }
    if (tank && kind==="rail") {
      c.save();
      c.globalAlpha=(1-u)**2;
      line("#a0afff50",3.6,x,ay,tx,by);
      line("#e6f4ff",.86,x,ay,tx,by);
      glow(x,ay,6,color,.63);
      glow(tx,by,8,color,.75);
      c.restore();
      continue;
    }
    if (focused && beam) {
      c.save();
      c.globalAlpha=1-u*.76;
      if(fighter?.kind==="_"){
        line(color+"52",4.6,x,ay,tx,by);
        line(color,1.65,x,ay,tx,by);
        line("#ffdfc2",.48,x,ay,tx,by);
      } else {
        line("#60efff4d",3.4,x,ay,tx,by);
        line("#deffff",.77,x,ay,tx,by);
      }
      glow(x,ay,3.8,color,.74);
      glow(tx,by,5.2,color,.84);
      c.restore();
      continue;
    }
    if (beam) {
      const alpha = 1 - u * 0.72;
      c.save();
      c.globalAlpha = alpha * 0.22;
      line(color, kind === "rail" ? 12 : 8, x, ay, tx, by);
      c.globalAlpha = alpha;
      line(color, 4, x, ay, tx, by);
      line("#f5ffff", 1.45, x, ay, tx, by);
      if (kind === "rail")
        for (let i = 1; i < 6; i++) {
          const [a, b] = point(i / 6);
          c.save();
          c.translate(a, b);
          c.rotate(Math.atan2(dy, dx));
          c.strokeStyle = color;
          c.lineWidth = 1;
          c.beginPath();
          c.ellipse(0, 0, 2, 5 + u * 4, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
      glow(x, ay, 14, color, 0.7);
      glow(tx, by, 18, color, 0.85);
      c.restore();
      continue;
    }
    const tracer = ["musket", "rifle", "burst"].includes(kind);
    if (tank && kind==="shell") {
      glow(x,ay,9,color,Math.max(0,1-dt*15));
      line("#ffd3959c",1.2,...point(Math.max(0,u-.095)),px,py);
      line("#443b2d",1.45,...point(Math.max(0,u-.032)),px,py);
      continue;
    }
    if (siege === "cannon") {
      glow(x, ay, 17, color, Math.max(0, 1 - dt * 13));
      line("#77685780", 3.2, ...point(Math.max(0, u - .07)), px, py);
      line("#d4c9ab70", 1.4, ...point(Math.max(0, u - .04)), px, py);
    } else if ((fighter?.kind==="É" || fighter?.kind==="Î" || stockArms[fighter?.kind]) && tracer) {
      // Brief black-powder flash. Keep the ball subtle at inspection zoom.
      glow(x, ay, burst>1 ? 3.2 : kind==="rifle" ? 2.8 : 4, color,
        Math.max(0, .8 - dt * (burst>1 ? 22 : 16)));
      line("#f2d8a87a", .43, ...point(Math.max(0, u - .048)), px, py);
      continue;
    } else if (tracer || kind === "shell" || kind === "cannon") {
      glow(x, ay, tracer ? 12 : 20, color, Math.max(0, 1 - dt * 7));
      line("#ffb55588", 4, ...point(Math.max(0, u - 0.25)), px, py);
      line("#fff6ca", 1.4, ...point(Math.max(0, u - 0.18)), px, py);
      if (tracer) continue;
    }
    if (kind === "fireArrow" || energy) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const p = u - i * 0.027;
        if (p < 0) break;
        const [a, b] = point(p);
        c.save();
        c.globalAlpha = (1 - i / n) * 0.74;
        line(color, 4 - i * 0.34, a, b, ...point(Math.max(0, p - 0.03)));
        c.restore();
      }
      glow(px, py, energy ? 15 : 9, color, 0.8);
    }
    if (heavy) oval(px, y + (ty - y) * u, 5, 2, "#21150944");
    c.save();
    c.translate(px, py);
    c.rotate(Math.atan2(dy - 4 * height * (1 - 2 * u), dx));
    if (["arrow", "bolt", "fireArrow"].includes(kind)) {
      const size = kind === "bolt" ? 8 : 12;
      line("#422f1c",1.15,-size,0,0,0);
      line("#b59365",.46,-size,-.24,-1,-.24);
      poly("#c9b99b",-size,-.93,-size+3,0,-size,.93,-size+.45,0);
      poly("#555c5b",-2.7,-.88,.6,0,-2.7,.88,-2.2,0);
      line("#dde1d5",.32,-2.7,-.88,.6,0);
    } else if (kind === "bomb" || kind === "rocket") {
      line("#2e302d", 3, -9, -4, -6, 0, -9, 4);
      oval(0, 0, 8, 3.5, kind === "bomb" ? "#33382c" : "#d7d8ce");
      line("#ffc650", 1.6, 3, -3, 3, 3);
      if (kind === "rocket") glow(-10, 0, 9, "#ff9d35", 1);
    } else if (siege === "thrower") {
      c.rotate(u * 4);
      poly("#4c4941", -3, -2, .5, -3.5, 3.3, -1.8, 3.6, 1.4, .7, 3.4, -2.8, 2);
      poly("#897f6c", -3, -2, .5, -3.5, 3.3, -1.8, .4, .6, -2.8, 2);
      poly("#bbae94", -3, -2, .5, -3.5, .4, .6);
    } else if (energy) {
      oval(0, 0, 5, 4, "#edffff");
    } else {
      const r = kind === "boulder" ? 6 : siege ? 2.45 : fighter ? Math.max(1.4, 2.6 / scale) : 3;
      oval(0, 0, r, r, "#342e28");
      oval(-r / 3, -r / 3, r * 0.6, r * 0.5, "#bcb2a0");
    }
    c.restore();
  }
  if (focused && age>=0) {
    const f=age/.19;
    if (f<1) {
      glow(tx,by,5*(1-f),color,.56);
      for (let j=0;j<6;j++) {
        const angle=seed+j*2.4;
        const sx=Math.cos(angle)*f*8, sy=Math.sin(angle)*f*6-12*f+10*f*f;
        line("#f9da9688",.49,tx+sx*.72,by+sy*.72,tx+sx,by+sy);
      }
    }
    return;
  }
  if (smallArms) return;
  if (craterSize[kind]) shellBurst(tx,by,age,kind,seed);
  else if (siege) siegeDust(tx, by, age, seed);
  else if (kind === "arrow" || kind === "bolt") {
    if (age>=0 && age<.15) glow(tx,by,4.2,color,.47*(1-age/.15));
  } else impactFX(tx, by, age, color, heavy, energy, seed);
}
function drawStrikes() {
  if (!state.time || !state.strikes.length) return;
  const t = volleyTime(),
    quiet = quietFire() || reduceWeather();
  const w = innerWidth / (2 * scale) + 100,
    h = innerHeight / (2 * scale) + 180;
  const fighters = new Map();
  if (renderer && !quiet)
    for (const u of state.units)
      if (weaponRelease(u.kind)) fighters.set(u.id, u);
  for (const s of state.strikes) {
    const [[x, y], [a, b]] = s;
    if (
      Math.min(x, a) > cx + w ||
      Math.max(x, a) < cx - w ||
      Math.min(y, b) > cy + h ||
      Math.max(y, b) < cy - h
    )
      continue;
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    drawShot(s, t, quiet, fighters.get(s[2]?.id));
    c.restore();
  }
}

// Only consecutive, visible snapshots can start a reaction. Losing sight,
// embarking, changing matches and loading a save must never create a casualty.
const battleMarks = new Map();
const recoveredHP = new Map();
// A breached corner must not create a new diagonal between existing arms.
// Key by surviving site IDs so a rebuilt section can form fresh connections.
const breachedJoins = new Map();
const exposedEnds = new Map();
function blockWallJoin(a,b){
  for(const [from,to] of [[a,b],[b,a]]){
    if(!breachedJoins.has(from)) breachedJoins.set(from,new Set());
    breachedJoins.get(from).add(to);
  }
}
function rememberBreach(b,sites,prior){
  const arms=sites.filter(o=>o.side===b.side && o.hp>0 && "23t".includes(o.kind));
  for(const a of arms){
    const dx=b.x-a.x, dy=b.y-a.y;
    if(wallSpans(a,prior).some(([x,y])=>x===dx && y===dy))
      exposedEnds.set(a.id,[[dx,dy],[-dx,-dy]]);
    if(a.x!==b.x || Math.abs(a.y-b.y)!==36) continue;
    for(const c of arms){
      if(c.y!==b.y || Math.abs(c.x-b.x)!==60) continue;
      blockWallJoin(a.id,c.id);
    }
  }
}
let battleMatch;
function observeBattle(before, after) {
  if (battleMatch !== sim || !before || before.mapSeed !== after.mapSeed ||
      after.time < before.time || after.time > before.time + 1) {
    battleMatch = sim;
    shellMarks.length=0;
    battleMarks.clear();
    breachedJoins.clear();
    exposedEnds.clear();
    recoveredHP.clear();
    return;
  }
  for(let i=shellMarks.length-1;i>=0;i--){
    const {x,y,at,life}=shellMarks[i];
    if(after.time-at>life || !inSight(x,y)) shellMarks.splice(i,1);
  }
  if (!battleMarks.size && before.time === after.time) return;
  const present = new Map([...after.sites, ...after.units, ...after.workers].map(u => [u.id, u]));
  for (const [id, mark] of battleMarks) {
    if (!inSight(mark.u.x, mark.u.y) || after.time - mark.at > mark.life ||
        (mark.dead && present.get(id)?.hp > 0) ||
        (mark.site && mark.dead && after.sites.some(b => b.id !== id && Math.hypot(b.x-mark.u.x,b.y-mark.u.y)<24)))
      battleMarks.delete(id);
  }
  if (after.time === before.time) return;
  for(const id of exposedEnds.keys()) if(!present.has(id)) exposedEnds.delete(id);
  for(const [id,others] of breachedJoins){
    for(const other of others) if(!present.has(other)) others.delete(other);
    if(!present.has(id) || !others.size) breachedJoins.delete(id);
  }
  // Highlight only the net gain after simultaneous damage and healing.
  recoveredHP.clear();
  for(const u of [...before.units,...before.workers]){
    const next=present.get(u.id);
    if(!u.side && next && !next.side && !u.inside && !next.inside && u.hp>0 &&
       next.kind===u.kind && next.max===u.max && next.hp>u.hp)
      recoveredHP.set(u.id,u.hp);
  }
  // Multiple arrivals in one volley can have different flight times.
  // React to the first visible hit and fall on the last one.
  const shooters = new Map(after.units.map(u => [u.id, u.kind]));
  const arrivals = new Map();
  for (const [from, to, shot] of after.strikes) {
    if (!shot) continue;
    const kind = shooters.get(shot.id);
    const release = weaponRelease(kind);
    const flight = shot.weapon === "melee" && release ? 0 : ballistics[shot.weapon][0];
    const at = after.time + release + flight;
    recordShell(to,shot,at);
    if (!shot.target) continue;
    const hit = { at, impact:shot.impact, angle: Math.atan2((to[1]-from[1])/.62, to[0]-from[0]) };
    const last = shot.weapon === "burst" ? {...hit,at:at+(burstRounds-1)*burstSpacing} : hit;
    const hits = arrivals.get(shot.target);
    if (!hits) arrivals.set(shot.target, {first:hit,last});
    else {
      if (at < hits.first.at) hits.first = hit;
      if (last.at > hits.last.at) hits.last = last;
    }
  }
  for (const u of [...before.sites, ...before.units, ...before.workers]) {
    const live = present.get(u.id);
    if (u.inside || live?.inside || !inSight(u.x,u.y) || (live && live.hp >= u.hp)) continue;
    const site = u.work !== undefined;
    const dead = !live || live.hp <= 0;
    const hits = arrivals.get(u.id);
    if (!hits && (!site || !dead || u.work !== 100)) continue;
    if (site && dead && after.sites.some(b => b.id !== u.id && Math.hypot(b.x-u.x,b.y-u.y)<24)) continue;
    if(site && dead && "23t".includes(u.kind)) rememberBreach(u,after.sites,before.sites);
    const impact = hits ? (dead ? hits.last : hits.first) : {angle:0, at:after.time};
    if (site && dead && u.work === 100 && hits)
      riverMusic.collapse(u.x,u.y,impact.at-after.time);
    battleMarks.set(u.id, {u, site, dead, age: before.ages[u.side], ...impact,
      life: !dead ? .48 : site ? 60 : 5});
  }
}

function battleAge(mark) {
  // The simulation clock stops on the winning blow.
  return state.result ? 2 : state.time + volleyTime() - mark.at;
}

// Lift dust only at the two diagonal hoof contacts, in map coordinates.
function hoofContacts(pose,steps) {
  if(!pose.advance || !pose.gait || !"ÂÃÉàÚ".includes(pose.kind)) return;
  const co=Math.cos(pose.heading), si=Math.sin(pose.heading);
  for(const s of [-1,1]) for(const q of [-1,1]){
    const phase=pose.cycle+(s*q>0?0:Math.PI);
    const f=(phase/(2*Math.PI)-Math.floor(phase/(2*Math.PI)))*3;
    if(f>=1) continue;
    const {x,y}=hoofPosition(pose.cycle,pose.gait,s,q,pose.curvature);
    steps.push([pose.x+x*co-y*si,pose.y+.62*(x*si+y*co),f,pose.gait]);
  }
}

function battleSmoke() {
  if (!renderer || reduceWeather() || quietFire() || state.result) return;
  smokeTile ??= smokeStamp();
  dustTile ??= dustStamp();
  const t = state.time + volleyTime(), front = state.info.weather?.[0];
  c.save();
  shellDust();
  for(const [x,y,f,gait,type] of renderer.steps){
    if(!inSight(x,y) || walkingHeight(x,y)>relief(x,y)+.1) continue;
    // Match the renderer’s five-second drying period. Hooves neither
    // kick dry dust through slush nor throw spray after the rain ends.
    const age=front?weatherAge(front,x)+elapsed:-1;
    const wet=age>=0 && age<front.duration*1.2;
    const rain=wet && front.kind==="Rain" && age<front.duration;
    const py=y-.79*walkingHeight(x,y);
    const opacity=gait*Math.sin(Math.PI*f);
    if(wet && front.kind==="Snow"){
      plume(smokeTile,x,py-6*f,2+6*f,.55*opacity,x+f);
    }else if(rain){
      c.save();
      c.globalAlpha*=.6*opacity;
      for(const sign of [-1,1]) {
        const h=14*f*(1-f);
        line("#b9cbd1",.5,x+sign*4*f,py-h,x+sign*5*f,py-h-.88);
      }
      c.restore();
    } else if(!wet || (front.kind!=="Snow" && front.kind!=="Rain")){
      plume(dustTile,x+f*2,py-f*3,3+f*7,.37*opacity,f*2);
      if(type<=8 && scale>2 && Math.sin(x*8+y)>.43){
        const dx=6*f*Math.sin(x), dy=-22*f*(1-f);
        c.save();
        c.globalAlpha*=opacity;
        line("#948254",.68,x+dx,py+dy,x+dx+2*Math.cos(f*7),py+dy+Math.sin(f*7));
        c.restore();
      }
    }
  }
  for (const b of state.sites) {
    const stage = damageStage(b);
    if (stage < 2 || stage === 4 || !inSight(b.x,b.y) || Math.abs(b.x-cx)*scale > innerWidth/2+160 ||
        Math.abs(b.y-cy)*scale > innerHeight/2+260 || "23".includes(b.kind)) continue;
    const mark = battleMarks.get(b.id);
    if (mark && battleAge(mark) < 0 && damageStage(mark.u) < stage) continue;
    const age = state.ages[b.side];
    const x = b.x + (b.id%2 ? 1 : -1) * (b.kind === "v" ? 13 : 6);
    const y = b.y - .79 * (relief(x,b.y) + (b.kind === "v" ? 29 : 16) * (stage === 3 ? .58 : 1));
    const local = front && weatherAge(front,x) >= 0 && weatherAge(front,x) < front.duration;
    const wind = local ? (front.wind ?? 5) : 5;
    const wet = local && ["Rain","Snow"].includes(front.kind);
    const burning = stage === 3 && age < 10 && !"123t".includes(b.kind);
    const phase = b.id * .74;
    for (let i=0; i<16; i++) {
      const f = (phase + t*.37 + i/16)%1;
      plume(burning ? smokeTile : dustTile, x+wind*f*f+Math.sin(6*f+t+phase)*f*6,
        y-f*(stage === 3 ? 53 : 30), (5+f*27)*(stage === 3 ? 1 : .65),
        (1-f)**1.5*(burning ? .61 : .23), phase+i+f);
    }
    if (!burning) continue;
    const heat = (age === 0 ? 1.3 : age === 1 ? 1 : .84) * (wet ? .45 : 1);
    c.save();
    c.globalCompositeOperation = "lighter";
    glow(x,y,19*heat,"#ff5715",.29);
    for (let i=0;i<15;i++) {
      const f = (t*1.7+i*.618)%1, dx = Math.sin(phase+i*37)*8;
      const px = x + dx*(1-.52*f) + wind*f*.32 + Math.sin(i+t*6)*1.4;
      const py = y - heat*f*(19+8*Math.sin(i));
      c.save();
      c.translate(px,py);
      c.rotate(Math.atan(wind/36)+Math.sin(phase+i+t*5)*.22);
      c.scale(.58,1.36);
      glow(0,0,(1-f)*5.1+1,f<.4 ? "#ff9022" : "#ff390b",heat*(1-f)*.49);
      c.restore();
    }
    c.restore();
  }
  for (const mark of battleMarks.values()) {
    const a = battleAge(mark), {u,site,dead,angle} = mark;
    if (a<0 || a>(site && dead?14:1.8) || !inSight(u.x,u.y) || Math.abs(u.x-cx)*scale>innerWidth/2+240 ||
        Math.abs(u.y-cy)*scale>innerHeight/2+240) continue;
    const rand = siteRandom(u.x,u.y);
    const y = u.y-.79*(site ? relief(u.x,u.y) : walkingHeight(u.x,u.y));
    if (site && dead) {
      const wet=front && ["Rain","Snow"].includes(front.kind) && weatherAge(front,u.x)>=0 && weatherAge(front,u.x)<front.duration;
      if(a>1 && !wet){
        const radius="123t".includes(u.kind)?6:u.kind==="v"?17:12;
        const heat=Math.min(1,a-1,(14-a)/10);
        for(let i=0;i<12;i++){
          const vent=i%3, f=(a*(.27+.04*vent)+i*5/12)%1;
          const drift=f*f*(front?.wind??6)+f*3*Math.sin(6*f+vent*3);
          plume(smokeTile,u.x+(vent-1)*radius+drift,y-3-f*(18+22*heat)+vent*2,
            3+radius*(.3+f),.31*Math.sin(f*Math.PI)*heat,i+f);
        }
      }
      if(a>1.8) continue;
      for (let i=0;i<19;i++) {
        const d = i*2.4, f = clamp((a-.14-rand()*.34)/1.26,0,1);
        const r = (18+32*rand())*Math.sqrt(f);
        plume(dustTile,u.x+Math.cos(d)*r,y+.52*Math.sin(d)*r-f*18,
          8+23*f,Math.sin(f*Math.PI)*(wet?.15:.51),d+f);
      }
    }
    if (!site && dead && !u.flight && !"ôõöøûýòó÷ùúü·".includes(u.kind)) {
      const {duration,direction,heavy,mounted}=fallTiming(u,angle);
      const progress=(a-duration)/.56;
      if(progress>0 && progress<1 && walkingHeight(u.x,u.y)<=relief(u.x,u.y)+.1){
        const distance=heavy?3:mounted?13:9;
        const x=u.x+distance*Math.cos(direction), py=y+.62*distance*Math.sin(direction);
        const local=front ? weatherAge(front,x)+elapsed : -1;
        const wet=local>=0 && local<front.duration*1.2 && ["Snow","Rain"].includes(front.kind);
        const spread=(mounted || heavy ? 21 : 13)*Math.sqrt(progress);
        const opacity=Math.sin(Math.PI*Math.sqrt(progress))*(1-progress);
        for(const sign of [-1,1]){
          if(wet){
            const h=progress*(1-progress)*20;
            c.save();
            c.globalAlpha*=opacity*.68;
            line(front.kind==="Rain"?"#b5cdda":"#e0e4e8",.8,x+sign*spread,py-h,x+sign*spread*.83,py-h-.9);
            c.restore();
          } else plume(dustTile,x+sign*spread*.64,py-progress*4,4+spread,.43*opacity,direction+sign*progress);
        }
      }
    }
    const f = a/(site ? .68 : .32);
    if (f>=1) continue;
    // Cloth and leather absorb a strike without a second shower of sparks.
    const metal = site ? mark.age>=10 : fallTiming(u,angle).heavy && mark.age>=8;
    if (!site && !metal) continue;
    c.save();
    c.globalAlpha*=1-f*f;
    for (let i=0;i<(site ? 14 : 5);i++) {
      const d = angle+(rand()-.5)*3.4, r = (site ? 43 : 18)*f*(.4+rand());
      const x = u.x+Math.cos(d)*r;
      const py = y+.62*Math.sin(d)*r-(1-f)*(.79*(mark.impact??17)*(1+f)+rand()*f*54);
      const spin=d+f*(2+i%5);
      const size=metal?2.6:mark.age<2?4.7:2.2;
      const tint=metal?"#ffd596":mark.age<2?(i%2?"#75452b":"#b78652"):(i%2?"#736858":"#c0ad90");
      line(tint,metal?.55:mark.age<2?.94:1.7,x,py,x+Math.cos(spin)*size,py+Math.sin(spin)*size);
    }
    c.restore();
  }
  c.restore();
}

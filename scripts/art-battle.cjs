// Fixed simulation snapshots isolate visual changes on Twin Fords.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

function verifyBattle() {
  reset(true);
  started = false;
  const marks=["c","Â","Ã","B","Æ","R","À",Array.from(atlas.heroes.keys)[0]].map(kind=>unitMark({kind}));
  if(marks.join()!=="circle,chevron,chevron,triangle,triangle,square,diamond,star" ||
    unitMark({kind:"c",engineer:true})!=="hammer") throw Error("Role markers "+marks);
  const groupMarks=[];
  for(const [side,x] of [[0,300],[0,301],[1,301],[0,390]])
    addRiderMark(groupMarks,{side,x},300,x===301);
  if(groupMarks.length!==3 || groupMarks[0].count!==2 || !groupMarks[0].chosen)
    throw Error("Overlapping rider marks");
  const site = {...state.sites[0],max:100};
  for(const [producing,offline,expected] of [[false,false,0],[true,true,0],[true,false,1]]){
    const shop=new Mesh();
    shop.vents=[];
    edifice(shop,{...site,level:0,kind:"w",work:100,producing,offline},5,0,new Mesh(),[]);
    if(shop.vents.length!==expected)throw Error("Feudal flue activity");
  }
  const stages = [100,76,75,51,50,26,25,1,0].map(hp => damageStage({...site,hp}));
  if (stages.join("") !== "001122334" || damageStage({...site,work:50,hp:1}))
    throw Error("Invalid damage threshold");
  for (let age=0;age<14;age++) {
    const mesh = new Mesh();
    brokenStructure(mesh,site,age,0,new Mesh(),3,.27);
    if (!mesh.vertices.every(Number.isFinite)) throw Error("Bad settlement mesh "+age);
  }
  for(const kind of ["S","À","Â"]){
    const mesh=new Mesh(), stream=citizenStream(citizenRig.field);
    const guard=citizenPose({kind,id:470,x:420,y:310,side:0,route:[]},null,0);
    battlePose(mesh,stream,guard,0,{dead:true,angle:.4,at:state.time-1});
    if(!guard.released) throw Error("Missing released shaft "+kind);
    const [first,end]=guard.released;
    for(let i=first+2;i<end;i+=stride)
      if(!(Math.abs(mesh.vertices[i]-walkingHeight(420,310))<3.5)) throw Error("Floating shaft "+kind);
  }
  const sample=(_,i)=>[0,0,128,0,0,1280][i];
  const weighted=marchWeight(sample,.3,1,false);
  if(weighted(0,2)!==128 || weighted(0,5)>=1280 || weighted(0,5)!==weighted(1,5) ||
      marchWeight(sample,0,0,false)!==sample) throw Error("Unstable march sockets");
  if(hitBend(-.1,9,false) || hitBend(.32,9,false) || hitBend(.06,9,false)<=hitBend(.06,9,true) ||
      hitBend(.26,9,false)>=0) throw Error("Impact recovery");
  if(rubbleFlight(0) || rubbleFlight(.74) || rubbleFlight(1) ||
      !(rubbleFlight(.37)>rubbleFlight(.87) && rubbleFlight(.87)>0)) throw Error("Rubble bounce");
  const a = {...state,time:11,sites:[site],workers:[],units:[]};
  const b = {...a,time:12,sites:[],strikes:[]};
  const fog = vision;
  try {
    vision = new Exploration(state.bounds);
    observeBattle(a,b);
    if (battleMarks.size) throw Error("Fog created ruins");
    vision = null;
    observeBattle(a,{...b,sites:[{...site,hp:0}]});
    if (!battleMarks.get(site.id)?.dead) throw Error("Zero HP camp survived");
    const mark=battleMarks.get(site.id);
    if(mark.life!==60) throw Error("Short-lived ruins");
    const scar=new Mesh();
    burnScar(scar,site,1,0,1);
    if(scar.vertices.length) throw Error("Premature burn");
    burnScar(scar,site,3,0,1);
    if(!scar.vertices.length || !scar.vertices.every(Number.isFinite)) throw Error("Missing burn");
    observeBattle(b,{...b,sites:[{...site,id:site.id+1,work:1}]});
    if(battleMarks.size) throw Error("Rebuilding retained debris");
    battleMarks.set(site.id,mark);
    vision=new Exploration(state.bounds);
    observeBattle(b,b);
    if(battleMarks.size) throw Error("Fog retained debris");
    vision=null;
    battleMarks.set(site.id,mark);
    observeBattle(b,a);
    if (battleMarks.size) throw Error("Rewind retained debris");
    const battery={id:719,kind:"Ñ",side:0,x:290,y:310,hp:40,route:[]};
    const volley={...a,sites:[],units:[battery]};
    const salvo={...b,units:[battery],strikes:[9,22,26].map(impact=>
      [[290,310],[420,310],{id:719,weapon:"rocket",impact}])};
    observeBattle(volley,salvo);
    if(shellMarks.length!==1 || Math.abs(shellMarks[0].at-12.8)>.001)
      throw Error("Ground impact timing or target height");
    observeBattle(salvo,salvo);
    if(shellMarks.length!==1) throw Error("Repeated crater");
    vision=new Exploration(state.bounds);
    observeBattle(salvo,salvo);
    if(shellMarks.length) throw Error("Fog retained crater");
    vision=null;
    observeBattle(volley,salvo);
    observeBattle(salvo,volley);
    if(shellMarks.length) throw Error("Rewind retained crater");
    observeBattle(volley,salvo);
    for(let time=13;time<=31;time++){
      observeBattle({...b,time:time-1},{...b,time});
      if(shellMarks.length!==Number(time<31)) throw Error("Crater lifetime "+time);
    }
    const u={id:450,kind:"Â",x:420,y:310,hp:13,side:0,route:[[500,310]]};
    const walking=citizenPose({...u,x:427},u,0);
    if (Math.abs(walking.advance-Math.PI/3)>.0001) throw Error("Mounted gait");
    const steps=[];
    hoofContacts({...walking,cycle:.1},steps);
    hoofContacts({...walking,advance:0,cycle:.1},steps);
    if(steps.length!==2 || !steps.flat().every(Number.isFinite) ||
       (steps[0][1]-walking.y)*(steps[1][1]-walking.y)>=0) throw Error("Diagonal hoof contact");
    const turn=citizenPose({...u,x:427,route:[[392,310]]},walking,1);
    if (!(turn.heading>0 && turn.heading<.7 && turn.gait===.5)) throw Error("Abrupt mounted turn");
    const stopped=citizenPose({...u,x:427},turn,2);
    if (stopped.gait || stopped.cycle!==turn.cycle) throw Error("Marching in place");
    const hiddenRoute=citizenPose({...u,route:[],x:423},stopped,3);
    if (!hiddenRoute.advance || !hiddenRoute.gait) throw Error("No movement with a private route");
    const melee = {...b,strikes:[
      [[480,310],[421,310],{id:812,target:451,weapon:"melee",impact:9}],
      [[350,310],[420,310],{id:811,target:450,weapon:"melee",impact:9}]
    ]};
    observeBattle({...a,units:[u]},{...melee,units:[{...u,hp:7}]});
    const hit=battleMarks.get(450);
    if (!hit || hit.dead || hit.impact!==9 || Math.abs(hit.at-12.22)>.001) throw Error("Hit response timing");
    if (Math.cos(hit.angle)<.99) throw Error("Reaction assigned to a neighboring strike");
    observeBattle(melee,a);
    const burst={...b,strikes:[[[370,310],[420,310],{id:814,target:u.id,weapon:"burst",impact:9}]]};
    observeBattle({...a,units:[u]},{...burst,units:[{...u,hp:2}]});
    if(Math.abs(battleMarks.get(u.id).at-12.08)>.001) throw Error("Missed first round");
    observeBattle({...a,units:[u]},burst);
    if(Math.abs(battleMarks.get(u.id).at-12.252)>.001) throw Error("Missed last round");
    observeBattle(burst,a);
    const rider=fallTiming(u,0), guard=fallTiming({...u,kind:"S"},0), ram=fallTiming({...u,kind:"R"},0);
    if(!(rider.duration>guard.duration && guard.duration>ram.duration && ram.heavy))
      throw Error("Incorrect landing times");
    const archer={...u,id:813,kind:"B",side:1};
    const crossfire={...melee,units:[archer],strikes:[...melee.strikes,
      [[500,310],[420,310],{id:813,target:450,weapon:"arrow",impact:9}]]};
    observeBattle({...a,units:[u,archer]},crossfire);
    const fatal=battleMarks.get(u.id);
    if (!fatal?.dead || Math.cos(fatal.angle)>-.99 || Math.abs(fatal.at-12.55)>.001)
      throw Error("Fall before the last impact");
    observeBattle(crossfire,a);
    observeBattle({...a,sites:[],units:[u]},b);
    if (battleMarks.size) throw Error("Noncombat departure");
    const pref=$("weatherEffects"), saved=pref.value, original=state;
    try {
      pref.value="reduced";
      state={...a,sites:[{...site,hp:13}]};
      scene(0);
      // Let the ground cache capture after the camera reset. Compare
      // two independently drawn frames with the same terrain source.
      renderer.render(.5);
      const quiet=renderer.render(1).toDataURL();
      if (quiet!==renderer.render(2).toDataURL()) throw Error("Reduced motion changed damage");
    } finally {
      pref.value=saved;
      state=original;
    }
  } finally {
    vision=fog;
    battleMarks.clear();
  }
}

// Start both views from the same saved formation. Movement, targeting,
// armor, damage and casualties from here on are the simulation's own.
function skirmish(name) {
  const dense=name==="Overview" || name==="Town";
  reset(true);
  const opening=zoom;
  started = false;
  const save = JSON.parse(output(sim,sim.save()));
  const first = save.next_id;
  for (let side=0; side<2; side++) {
    const sign = side ? -1 : 1;
    for (let row=-3; row<=3; row++) {
      for (let rank=0; rank<(dense?6:2); rank++) {
        const flank = Math.abs(row)===3;
        const kind = rank ? (flank ? "Ã" : "B") : flank ? "Â" : row%2 ? "Á" : "À";
        const hp = rank ? 8 : flank ? 13 : 9;
        const x = 438-sign*(49+rank*(dense?22:40)), y=332+row*22;
        const route = [[438-sign*(rank ? 61 : 15),y]];
        if (flank) route.unshift([x+sign*12,y+Math.sign(row)*13]);
        save.units.push({id:save.next_id++,kind,hp,max_hp:hp,side,lane:0,walk:{pos:[x,y],route}});
      }
    }
  }
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  read();
  const canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d"), frames=[];
  const targets = new Set(), fallen = new Set(), timeline = [];
  for (let tick=0;tick<=42;tick++) {
    if (tick) { sim.command(1); read(); }
    if (state.phase===0) timeline.push(state.strikes.map(s=>[s[2].id,s[2].target]));
    for (const [, ,shot] of state.strikes) {
      if (shot.id>=first && !shot.target) throw Error("Missing target ID");
      targets.add(shot.target);
    }
    for (const [id,mark] of battleMarks) if (mark.dead && id>=first) fallen.add(id);
    zoom=name==="Overview" ? 1.7 : name==="Town" ? opening : name==="Field" ? 4.8 : 9;
    cx=438;
    cy=316;
    elapsed=0;
    camera();
    scene(tick*.2);
    ctx.drawImage(world,-78,-54);
    frames.push({tick,image:canvas.toDataURL("image/webp",.86),label:(tick/10).toFixed(1)+" s"});
  }
  if (targets.size<5 || fallen.size<2) throw Error("Insufficient contact "+[targets.size,fallen.size]);
  return {name,frames,targets:[...targets],fallen:[...fallen],timeline};
}

function capture(name) {
  reset(true);
  started = false;
  if (!renderer) throw Error("WebGL unavailable");
  const base = state;
  const save = JSON.parse(output(sim,sim.save()));
  if(name==="Frontage"){
    const [west,mid,east]=atlas.river.decks[1];
    const first=save.next_id;
    for(let i=0;i<6;i++){
      const pos=[west[0]-80-(i%2)*40,west[1]-28+Math.floor(i/2)*28];
      save.units.push({id:save.next_id++,kind:"Â",side:0,hp:13,max_hp:13,lane:1,
        walk:{pos,route:[west,mid,east,[east[0]+108,east[1]]]}});
    }
    sim=stage({version:saveVersion,game:JSON.stringify(save)});
    let hall;
    const canvas=document.createElement("canvas"),frames=[];
    canvas.width=900;
    canvas.height=540;
    const ctx=canvas.getContext("2d");
    for(let tick=1;tick<=110;tick++){
      sim.command(1);
      if(tick<70)continue;
      read();
      zoom=7.3;cx=1045;cy=352;elapsed=0;
      camera();
      scene(tick/10);
      ctx.drawImage(world,-78,-54);
      frames.push({tick,image:canvas.toDataURL("image/webp",.86),label:(tick/10).toFixed(1)+" s"});
      if(tick===100){
        hall=state.sites.find(b=>b.side && b.kind==="b");
        if(!hall)throw Error("Missing enemy Barracks");
      }
      if(tick>=100){
        const riders=state.units.filter(u=>u.id>=first && u.id<first+6);
        if(state.sites.some(b=>b.id===hall.id)!==(tick<110))throw Error("Unexpected Barracks fall at tick "+tick);
        const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
        if(riders.length!==6 || riders.some(a=>distance(a,hall)>56 ||
          riders.some(b=>b!==a && distance(a,b)<24)))throw Error("Lost mounted frontage at tick "+tick);
      }
    }
    return {name,frames};
  }
  const site = {...base.sites[0],id:401,x:411,y:330,level:1,max:100,hp:100};
  const guard = {id:402,x:408,y:330,kind:"S",side:1,route:[],hp:9,max:9};
  const rider = {...guard,id:403,x:364,y:333,side:0,kind:"Â"};
  const cavalry = name === "Cavalry", collapse = name === "Collapse", repair = name === "Repair";
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 540;
  const ctx = canvas.getContext("2d"), frames = [];
  const town = name === "Village", seasons = name === "Seasons";
  const sequence = town ? [0,2,4,6,8,10,12,14,16,18,20] : seasons ? [0,25,49,65,88,111,142,163,184,210] : repair ? [100,75,50,25,50,75,100] : name === "Materials" ? [0,1,3,5,8,10,12,13] :
    Array.from({length:collapse ? 34 : 27}, (_,i)=>i-8);
  let prior, intact;
  for (const n of sequence) {
    const tick = seasons ? 0 : repair || name === "Materials" ? 0 : n;
    const live = tick<0;
    const hp = repair ? n : collapse ? 22 : 40;
    const age = name === "Materials" ? n : 5;
    const units = cavalry ? [{...rider,x:rider.x+Math.min(0,tick)*2,route:live?[[408,330]]:[]},
      ...(live?[guard]:[]),{...guard,kind:"Ã",id:404,side:0,x:340,y:362}] : [];
    const strikes = town || seasons || live || repair || name === "Materials" ? [] : cavalry ?
      [[[364,333],[408,330],{id:403,target:402,weapon:"melee",impact:9}]] :
      tick < 10 ? [[[267,320],[411,330],{id:407,target:401,weapon:"boulder",impact:22}]] : [];
    const next = {...base,workers:[],resources:[],units,strikes,ages:[age,5],
      sites:cavalry || (collapse && !live) ? [] : [{...site,hp}],
      time:20+Math.floor(tick/10),phase:(tick+10)%10,info:{...base.info,weather:null}};
    if (town || seasons) {
      next.sites = ["h","y","f"].map((kind,i)=>({...site,level:0,kind,x:330+i*86,y:i===1 ? 363 : 323,id:701+i,remaining:240}));
      if (seasons) {
        save.time=n;
        sim=stage({version:saveVersion,game:JSON.stringify(save)});
        next.time=n;
        next.info.weather=snapshotOf(sim).info.weather;
        if (next.info.weather[0].kind!==(n<108 ? "Wind" : "Snow")) throw Error("Forecast mismatch");
        next.resources=base.resources.filter(r=>r.wood).slice(0,2).map((r,i)=>({...r,x:364+i*80,y:251}));
      }
    }
    if (prior) observeBattle(prior,next);
    prior = state = next;
    if (tick===0 && (collapse || cavalry) && !battleMarks.get(cavalry ? 402 : 401)?.dead)
      throw Error("Missing visible casualty");
    zoom = town ? 6.8 : seasons ? 4.3 : cavalry ? 10 : 6.4;
    cx = cavalry ? 382 : 411;
    cy = seasons || town ? 323 : cavalry ? 318 : 306;
    elapsed=0;
    camera();
    if (!frames.length) scene(tick*.2+2);
    scene(tick*.2+2);
    ctx.drawImage(world,-78,-54);
    if (repair && hp===100) {
      const pixels=ctx.getImageData(0,0,900,540).data;
      if (intact) {
        const changed=pixels.reduce((n,v,i)=>n+Number(Math.abs(v-intact[i])>2),0);
        if (changed>200) throw Error("Incomplete repair "+changed);
      }
      intact=pixels;
    }
    frames.push({tick,image:canvas.toDataURL("image/webp",.9),label:seasons ? n+" s" : repair ? n+"% HP" :
      name === "Materials" ? "Epoch "+n : (tick/10).toFixed(1)+" s"});
  }
  if (renderer.render(0).getContext("webgl").getError()) throw Error("Battle rendering");

  return {name,frames};
}

function crossing(name) {
  reset(true);
  started=false;
  const save=JSON.parse(output(sim,sim.save()));
  const [west,mid,east]=atlas.river.decks[1];
  const crew=save.next_id;
  for (const side of [0,1]) {
    const bank=side ? east : west, sign=side ? -1 : 1;
    for (const [i,kind] of [...(side ? "SSB" : "RSSB")].entries()) {
      const hp=kind==="R" ? 15 : 10;
      const d=side ? -28-i*30 : [-15,65,33,-49][i];
      const pos=[bank[0]+sign*d,bank[1]+Math.max(0,d)*.5];
      const route=[mid,side ? west : east];
      if (d<0) route.unshift(bank);
      save.units.push({id:save.next_id++,kind,side,hp,max_hp:hp,lane:1,walk:{pos,route}});
    }
  }
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  vision=new Exploration(state.bounds);
  sim.enable_scouting();
  read();
  const timeline=[], frames=[], canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d");
  let hidden=false, onDeck=false, impact=false;
  for (let tick=0;tick<=92;tick++) {
    if (tick) { sim.command(1); read(); }
    const ram=state.units.find(u=>u.id===crew);
    if (ram && walkingHeight(ram.x,ram.y)===8) onDeck=true;
    if (tick===0) hidden=!state.units.some(u=>u.side);
    for (const [a,b] of state.strikes) {
      if (!inSight(...a) || !inSight(...b)) throw Error("Unseen attack");
      if (walkingHeight(...b)===8) impact=true;
    }
    if (tick%2) continue;
    timeline.push(state.units.map(u=>[u.id,u.x,u.y,u.hp]));
    zoom=name==="Deck" ? 7.1 : 3.5;
    cx=name==="Deck" ? mid[0]-25 : mid[0];
    cy=mid[1]-46;
    elapsed=0;
    camera();
    scene(tick*.2);
    ctx.drawImage(world,-78,-54);
    frames.push({tick,image:canvas.toDataURL("image/webp",.86),label:(tick/10).toFixed(1)+" s"});
  }
  vision=null;
  if (!hidden || !onDeck || !impact) throw Error("Bridge coverage "+[hidden,onDeck,impact]);
  return {name,frames,timeline};
}

function catalog(name) {
  reset(true);
  started=false;
  vision=null;
  const base=state, frames=[], canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d");
  const rows={
    Grounds:[[2,"ID"],[5,"ID",1],[7,"ID",2],[11,"ID",3],[12,"ID",4],
      [2,"ID",0,50],[5,"ID",1,25],[7,"ID",2,50],[11,"ID",3,25],[12,"ID",4,50],
      [2,"ID",0,100,5],[12,"ID",4,100,5],[12,"ID",4,50,5]],
    Civic:[[2,"¶ZY"],[7,"¶ZY",1],[10,"¶ZY",2],[13,"¶ZY",3],[7,"¶ZY",1,50],[7,"¶ZY",1,25]],
    Streets:[[0,"bZ"],[0,"wY"],[0,"1l"],[1,"bZ"],[2,"bl"],[5,"bE"],[5,"EH",1],[4,"45"],[7,"ZY"],[9,"CN"],[11,"QT"],[13,"VW"]],
    Companies:[[0,"cnr9"],[3,"SBLM"],[5,"ikd9"],[5,"ÀÁÂ"],[7,"ÃÄ"],[9,"ÆÈÉ"],[11,"ÊÌÐ"],[13,"ÔÔ"]],
    Machines:[[10,"ÎÏ"],[12,"ÑÒ"],[13,"ÓÕ"],[8,"ÈÇ"],[10,"ËÍ"]],
    Fleet:[[7,"òó"],[9,"òó"],[11,"ôõ"],[12,"÷ø"],[13,"ûý"]]
  };
  for (const [age,kinds,level=0,hp=100,fieldZoom] of rows[name]) {
    const grounds=name==="Grounds", civic=name==="Civic", buildings=grounds || civic || name==="Streets", fleet=name==="Fleet";
    const spacing = buildings ? 97 : fleet ? 0 : name==="Machines" ? 74 : 39;
    cx=fleet ? 720 : 411;
    cy=fleet ? 314 : buildings ? 306 : 314;
    zoom=fieldZoom ?? (civic ? 6.4 : grounds ? 11 : buildings ? 9 : fleet ? 8 : name==="Machines" ? 11 : 14);
    const group=Array.from(kinds,(kind,i)=>({
      ...(buildings ? base.sites[0] : {}),kind,id:800+frames.length*10+i,side:0,
      x:cx+(i-(kinds.length-1)/2)*spacing,y:fleet ? 294+i*70 : 330,route:[],heading:fleet ? 1.27 : i%2 ? .55 : 1.08,
      level:grounds ? (kind==="I" ? Math.max(0,level-1) : 0) : civic && kind!=="¶" ? 0 : level,
      improved:grounds && level>0,work:100,max:100,hp
    }));
    state={...base,workers:[],resources:[],strikes:[],ages:[age,age],
      sites:buildings ? group : [],units:buildings ? [] : group,info:{...base.info,weather:null}};
    const mesh=new Mesh();
    for (const item of group) {
      if (buildings && hp<100) brokenStructure(mesh,item,age,0,new Mesh(),damageStage(item));
      else if (buildings) edifice(mesh,item,age);
      else actor(mesh,item,1,true);
    }
    if (!mesh.vertices.every(Number.isFinite)) throw Error("Invalid mesh "+kinds);
    elapsed=0;
    camera();
    scene(1);
    ctx.drawImage(world,-78,-54);
    const label=grounds ? (fieldZoom ? "Field" : "Ward "+(level+1))+" · "+hp+"% HP" :
      hp<100 ? hp+"% HP" : atlas.ages[age].name+(level ? " +" : "");
    frames.push({tick:frames.length,image:canvas.toDataURL("image/webp",.92),label});
  }
  return {name,frames};
}

function drill(name) {
  reset(true);
  started=false;
  vision=null;
  const base=state, frames=[], canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d");
  const ranks=name==="Ranks", heroes=name==="Heroes", volley=name==="Volley";
  const approachView=name==="Paddock";
  const riding=heroes || volley || name==="Riders" || approachView;
  if(volley)base.ages=[7,7];
  const temple=name==="Vigil" || name==="Procession";
  const specialists=temple || name==="Aid" || name==="Patrol";
  const suit=["Armour","Breach","Assault"].includes(name);
  const rapid=name==="Burst" || name==="Squad" || name==="Firelock" || name==="Formation";
  const loading=rapid || name==="Reload" || name==="Line";
  const pair={
    Armour:[["Ô",18,"laser",4]],
    Breach:[["Ô",27,"laser",-22.32]],
    Assault:[["Ô",18,"laser",4],["Ô",27,"laser",-22.32]],
    Burst:[["Ì",128,"burst",36],["Ð",146,"burst"]],
    Squad:[["Ì",128,"burst",36],["Ð",146,"burst"]],
    Firelock:[["È",116,"musket",30],["Ê",146,"rifle"]],
    Formation:[["È",116,"musket",30],["Ê",146,"rifle"]],
    Reload:[["Ä",134,"bolt",31],["Æ",126,"musket"]],
    Line:[["Ä",134,"bolt",31],["Æ",126,"musket"]],
    Vigil:[["i"],["k",51,"pulse",16]],
    Procession:[["i"],["k",51,"pulse",16]],
    Aid:[["M"],["L",25]],
    Patrol:[["M"],["L",25]],
    Heroes:[["Ú",39],["à",39]],
    Volley:[["É",124,"musket",36],["Ã",126,"arrow"]],
    Riders:[["Â",37],["Ã",126,"arrow"]],
    Paddock:[["Â"],["Ã"]],
    Ranks:[["Á",28],["À",46]],
    Drill:[["S",32],["B",126,"arrow"]]
  }[name];
  const units=pair.map(([kind],i)=>({id:960+i,kind,rank:heroes ? 3 : 1,
    x:riding ? 369+76*i : 374+59*i,y:330,
    side:0,route:[],max:10,hp:10,heading:riding ? -1.2 : undefined}));
  const strikes=units.flatMap(({x,y,id},i)=>{
    const [,dx,weapon="melee",dy=8]=pair[i];
    return dx ? [[[x,y],[x+dx,y+dy],{id,weapon,impact:9}]] : [];
  });
  const sites=[];
  if(approachView){
    const site={...base.sites[0],side:0,hp:120,max:120,work:100,level:0,improved:false};
    sites.push({...site,id:940,x:344,y:282,kind:"E"});
    for(const i of [-1,0,1])sites.push({...site,id:946+i,x:446,y:330+i*36,kind:i?"2":"3"});
    base.info={...base.info,regions:[{kind:"Plateau",pos:[507,344]}]};
    terrain=null;
  }
  if (suit) {
    for (const [from,to,shot] of strikes) {
      if (Math.hypot(to[0]-from[0],(to[1]-from[1])/.62)>44.99) {
        shot.impact=22;
        sites.push({...base.sites[0],id:991,side:1,kind:"2",work:100,x:to[0],y:to[1],hp:100,max:100});
      } else {
        units.push({...units[0],id:992,kind:"L",side:1,x:to[0],y:to[1],heading:Math.PI});
      }
    }
  }
  if (specialists) {
    units[0].patient=962;
    units.push({...units[1],kind:"S",id:962,x:400,y:344,hp:6,heading:-2.4});
  }
  if (temple) {
    const {x,y,id}=units[1];
    strikes.push([[x,y],[x+54,y-13],{id,weapon:"pulse",impact:9}]);
    if (name==="Procession") units.push({...units[0],kind:"M",id:963,x:340,y:350});
  }
  if (name==="Formation" || name==="Squad") {
    for (const [i,u] of units.slice().entries()) {
      for (const s of [-1,1]) {
        const copy={...u,id:u.id+10+2*s,x:u.x+s*13,y:u.y+s*36};
        units.push(copy);
        strikes.push([[copy.x,copy.y],[copy.x+pair[i][1],copy.y+(pair[i][3] ?? 8)],
          {...strikes[i][2],id:copy.id}]);
      }
    }
  }
  zoom=loading ? (name==="Reload" || name==="Firelock" || name==="Burst" ? 17 : 5) : specialists ? (name==="Vigil" ? 13 : name==="Aid" ? 15 : 5) : riding ? 13.5 : ranks ? 16 : 19;
  cx=410;
  cy=315;
  if (suit) {
    zoom=name==="Armour" ? 22 : name==="Breach" ? 12 : 6;
    if (name!=="Armour") cy=298;
    cx=name==="Armour" ? 381 : name==="Breach" ? 394 : 423;
  }
  for (let i=riding ? -40 : suit ? -30 : specialists || loading ? -20 : 0;i<=(loading ? 99 : specialists || suit ? 46 : 35);i++) {
    const tick=Math.floor(i/5);
    if (riding) {
      cx=413+Math.min(0,i);
      cy=313+.58*Math.min(0,i/5)**2;
      started=true;
      paused=false;
    }
    if(approachView){
      zoom=4.2;
      cx=403;
      cy=305;
    }
    const approach=approachView ? units.map((u,j)=>({...u,heading:0,x:415+tick*9-j*45})) : suit && i<0 ? units.map((u,j)=>{
      if (u.side) return u;
      const wall=strikes[j][2].impact===22;
      return {...u,x:u.x+(wall ? 2.4 : 4)*tick,y:u.y-(wall ? 1.984 : 0)*tick};
    }) :
      i>=50 && !rapid ? units.map(u=>({...u,reloading:true})) :
      i<0 && (specialists || loading) ? units.map(u=>({...u,patient:null,x:u.x+4*tick})) : i<0 ? units.map(u=>({...u,x:u.x+5*tick,y:u.y+.58*tick*tick})) : units;
    state={...base,time:10+Math.floor(tick/10),phase:(tick+10)%10,units:approach,strikes:i<0 || (!rapid && i>=50) ? [] : strikes,workers:[],sites,resources:[],
      info:{...base.info,weather:null}};
    elapsed=(i-5*tick)/50;
    camera();
    scene(i/50);
    ctx.drawImage(world,-78,-54);
    frames.push({tick:i,image:canvas.toDataURL("image/webp",.91),label:(i/50).toFixed(2)+" s"});
  }
  elapsed=0;
  started=false;
  return {name,frames};
}

// Match each hero to the recruitment epoch, independent of the player's
// current epoch. The two views use the same frame index and volley clock.
function motorStudy(name) {
  reset(true);
  started=true;
  paused=false;
  vision=null;
  const base=state,frames=[],canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d"), deck=atlas.river.decks[1];
  const [mid,center]=deck[1], grade=deckGrade(deck);
  const artillery=name==="Launch" || name==="Salvo";
  const tanks=artillery || name==="Tracks" || name==="Column", close=name==="Motor" || name==="Tracks" || name==="Launch";
  zoom=close ? (tanks ? 11 : 14) : 5;
  for (const [j,kind] of (artillery ? ["Ñ","Õ"] : tanks ? ["Ï","Ó"] : ["Î","Ò"]).entries()) {
    const id=1890+j, x=mid-76,y=center+76*grade;
    const weapon=artillery ? (j ? "plasma" : "rocket") : tanks ? (j ? "rail" : "shell") : (j ? "laser" : "burst");
    const strike=[[x,y],[x+90,y+(j ? -34 : 3)],{id,weapon,impact:10}];
    let releaseTip;
    for (let i=-15;i<25;i++) {
      const tick=Math.floor(i/2.5), dx=Math.min(tick,0)*(tanks ? 4 : 7)
        + (artillery ? Math.max(0,tick-5)*2 : 0);
      const hp=artillery ? 21+2*j : tanks ? 29-2*j : 17+j;
      const u={kind,id,side:0,x:x+dx,y:y-grade*dx,heading:Math.atan2(-grade,.62),hp,max:hp,route:[]};
      state={...base,units:[u],strikes:i<0 ? [] : [strike],sites:[],workers:[],resources:[],
        time:71+2*j+Math.floor(tick/10),phase:(tick+10)%10,ages:[13,13],info:{...base.info,weather:null}};
      elapsed=i/25-tick/10;
      cx=u.x+(close ? 3 : 32);
      cy=u.y-15;
      camera();
      scene(frames.length/12.5);
      const tip=renderer.emitters.get(id);
      if (i>=0 && (!tip || !tip.every(Number.isFinite))) throw Error("Missing vehicle emitter "+kind);
      const dt=volleyTime()-weaponRelease(kind);
      if (dt>=-1e-9 && dt<(weapon==="burst" ? 2*burstSpacing : ballistics[weapon][0]) && i>=0) {
        if(artillery) {
          if(!releaseTip) releaseTip=tip.slice();
          if(tip.some((v,k)=>Math.abs(v-releaseTip[k])>.01)) throw Error("Moving launch origin "+kind);
          const h=tip[2]-walkingHeight(x,y);
          if(j ? h<14 || h>34 : h<35) throw Error("Bad launcher elevation "+kind+" "+h);
        }
        // Reconstruct the bearing from the axle heights independently of the gun.
        const span=tanks ? 16 : j ? 12 : 10, c=Math.cos(u.heading),s=Math.sin(u.heading);
        const width=tanks ? 10 : 9.6;
        const floor=d=>[-width,width].reduce((sum,b)=>sum+walkingHeight(x+d*c-b*s,y+.62*(d*s+b*c))/2,0);
        const slope=(floor(span)-floor(-span))/(2*span);
        const offset=((tanks || j ? 0 : -3)-(tanks ? 16 : j ? 15.7 : 18)*slope)/Math.hypot(1,slope);
        const px=x+c*offset,py=y+.62*s*offset;
        const yaw=Math.atan2((strike[1][1]-py)/.62,strike[1][0]-px);
        if (Math.abs((tip[0]-px)*Math.sin(yaw)-(tip[1]-py)/.62*Math.cos(yaw))>.001)
          throw Error("Vehicle weapon misses target "+kind);
      }
      ctx.drawImage(world,-78,-54);
      frames.push({tick:frames.length,image:canvas.toDataURL("image/webp",.92),
        label:(artillery ? (j ? "Mass driver" : "Rocket battery") : tanks ? (j ? "Railgun carrier" : "Medium tank") : (j ? "Recon rover" : "Scout car"))+(i<0 ? " · Approach" : " · "+volleyTime().toFixed(2)+" s")});
    }
  }
  elapsed=0;
  started=false;
  return {name,frames};
}

function machineStudy(name) {
  reset(true);
  started=true;
  paused=false;
  vision=null;
  const base=state,frames=[],canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d"), field=name==="Range";
  const pair=["¿","ÿ"].map((kind,i)=>({kind,id:1850+i,side:0,x:380+i*56,y:330,
    heading:.48,hp:i ? 42 : 28,max:i ? 42 : 28,route:[]}));
  const strikes=pair.map(({id,x,y},i)=>[[x,y],[x+(i ? 44 : 132),y+(i ? -8 : 36)],{id,weapon:"laser",impact:10}]);
  zoom=field ? 5 : 16;
  cx=field ? 435 : 412;
  cy=316;
  for (let i=-15;i<75;i++) {
    const tick=Math.floor(i/2.5), locked=i>=25 && i<50, recovery=i>=50;
    const units=pair.map((u,j)=>({...u,x:u.x+Math.min(tick,0)*5,y:u.y+Math.min(tick,0)*1.4,
      locked,repairing:j===1 && recovery,hp:j===1 && i>=25 ? recovery ? 20 : 18 : u.hp}));
    state={...base,units,strikes:i>=0 && !locked ? strikes : [],sites:[],workers:[],resources:[],
      time:71+Math.floor(tick/10),phase:(tick+10)%10,ages:[13,13],info:{...base.info,weather:null}};
    elapsed=i/25-tick/10;
    camera();
    scene((i+15)/12.5);
    for (const [j,u] of units.entries()) {
      const tip=renderer.emitters.get(u.id);
      if (locked || i<0) {
        if (tip) throw Error("Machine emitter active during lockout or approach");
        continue;
      }
      if (!tip || !tip.every(Number.isFinite)) throw Error("Missing machine emitter");
      const dt=volleyTime()-weaponRelease(u.kind);
      if (dt>=-1e-9 && dt<ballistics.laser[0]) {
        const [x,y]=strikes[j][1];
        const yaw=Math.atan2((y-u.y)/.62,x-u.x);
        const projected=(tip[0]-u.x)*Math.sin(yaw)-(tip[1]-u.y)/.62*Math.cos(yaw);
        if (Math.abs(projected)>.001) throw Error("Machine emitter misses target");
      }
    }
    ctx.drawImage(world,-78,-54);
    const label=i<0 ? "Approach" : locked ? "Weapons locked" : recovery ? "Weaver repair" : "Volley";
    frames.push({tick:frames.length,image:canvas.toDataURL("image/webp",.92),label:label+" · "+volleyTime().toFixed(2)+" s"});
  }
  elapsed=0;
  started=false;
  return {name,frames};
}

function scoutStudy(name) {
  reset(true);
  started=true;
  paused=false;
  vision=null;
  const base=state, frames=[], canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d"), field=name==="Trail";
  const scout={kind:"d",id:910,side:0,x:345,y:300,route:[],heading:.38,hp:12,max:12};
  const worker={...base.workers[0],x:438,y:350,route:[],job:"Idle",idle:true,heading:-2.5};
  const crossing=name==="Footing", watch=name==="Watch";
  const deck=atlas.river.decks[1], [mid,center]=deck[1];
  if(crossing)Object.assign(scout,{x:mid-94,y:center+94*deckGrade(deck),heading:0});
  if(watch)Object.assign(scout,{x:314,y:320,heading:2.6});
  const herd={...base.resources.find(n=>n.herd),id:1010,kind:"food",herd:true,x:361,y:300,
    remaining:300,max:300,wolves:true,exposed:false,party:false,escort:true,village:false};
  for (let tick=0;tick<=20;tick++) {
    const speed=watch ? 0 : tick===0 || tick>15 ? 0 : tick<=6 || tick>=14 ? 4 : 8;
    const angle=crossing ? Math.atan(-deckGrade(deck)/.62) : .38+clamp(tick-10,0,4)*.34;
    scout.x+=speed*Math.cos(angle);
    scout.y+=speed*.62*Math.sin(angle);
    state={...base,workers:[worker],units:[{...scout}],sites:[],resources:[],strikes:[],
      time:10+Math.floor(tick/10),phase:tick%10,info:{...base.info,weather:null}};
    if(watch)Object.assign(state,{ages:[0,0],resources:[herd],time:100+Math.floor(tick/10),
      workers:[{...worker,x:343,y:322,job:"Hunting",idle:false,workPoint:[361,300],
        huntProgress:tick<12 ? Math.min(9,tick) : null,load:tick<12 ? null : {resource:"food",amount:16}}]});
    for (let j=0;j<4;j++) {
      elapsed=j/40;
      zoom=field ? 5 : 21;
      cx=field ? 394 : scout.x-speed*Math.cos(angle)*(1-j/4);
      cy=field ? 312 : scout.y-speed*.62*Math.sin(angle)*(1-j/4)-7;
      if(watch){cx=345;cy=305;zoom=6;}
      if(crossing){zoom=13;cy-=walkingHeight(cx,cy)*.79;}
      camera();
      scene((tick+j/4)/5);
      ctx.drawImage(world,-78,-54);
      const label=watch ? (tick<12 ? "Guard" : "Stand down") : crossing ? "Bridge approach" : tick===0 ? "Watch" : tick<=6 ? "Walk" : tick<=10 ? "Trot" : tick<=15 ? "Turn" : "Settle";
      frames.push({tick:frames.length,image:canvas.toDataURL("image/webp",.92),label:label+" · "+((tick+j/4)/10).toFixed(3)+" s"});
    }
  }
  elapsed=0;
  started=false;
  return {name,frames};
}

function checkRoster(epochs){
  reset(true);
  started=false;
  vision=null;
  const heroes=Array.from(atlas.heroes.keys);
  const roster=new Set(epochs.flat());
  if(epochs.length!==atlas.ages.length || heroes.some(k=>!roster.has(k)))
    throw Error("Motion catalog incomplete");
  const streams=Object.values(citizenRig).map(citizenStream);
  let tested=0;
  for(const [age,kinds] of epochs.entries())for(const kind of kinds)for(const side of [0,1]){
    const id=401;
    const base={id,kind:kind==="9"?"c":kind,engineer:kind==="9",side,x:400,y:330,
      hp:10,max:10,job:"Idle",route:side?[]:[[470,330]],heading:"c9".includes(kind)?undefined:0,era:age};
    state={...state,units:[],workers:[],ages:[age,age],strikes:[],phase:0};
    const step=(u,old,tick)=>siegeForm(kind)?siegePose(u,old):citizenPose(u,old,tick);
    const a=step(base,null,0), b=step({...base,x:404},a,1);
    const turn=step({...base,x:404,y:333,route:side?[]:[[404,380]]},b,2);
    if(!Number.isFinite(turn.heading) || !(Math.sin(turn.heading)>.01))
      throw Error("No visible turn "+kind+" side "+side);
    const stop={...base,x:404,y:333,route:[]};
    let idle=turn;
    for(let j=3;j<=6;j++)idle=step(stop,idle,j);
    if(idle.advance || idle.gait)throw Error("Motion after stopping "+kind);
    for(const stream of streams){
      const draw=u=>{
        stream.count=stream.shadow.length=stream.offsets.length=0;
        const model=new Mesh();
        actor(model,{...u,kind:u.engineer?"9":u.kind},.3,false,stream);
        if((!stream.count && !model.vertices.length) || !model.vertices.every(Number.isFinite) ||
           !stream.data.subarray(0,stream.size*stride*stream.count).every(Number.isFinite))
          throw Error("Invalid moving model "+kind+" side "+side);
      };
      draw(turn);
      draw(idle);
    }
    tested++;
  }
  // Compare the same instant and heading with two foot phases, including
  // hidden routes. At release the glove sockets must be identical.
  for(const kind of [...heroes,..."nrSBÀÁÄÆÈÊÌÐÔLk"]){
    if(troopFor(kind)?.form?.startsWith("horse"))continue;
    for(const side of [0,1]){
      const age=heroLooks[kind]?.age??13, time=weaponRelease(kind);
      state={...state,ages:[age,age],phase:0,strikes:[[[400,330],[470,330],{id:403,impact:9}]]};
      elapsed=time;
      const u={kind,id:403,x:400,y:330,side,heading:0,gait:1,advance:1,route:[],era:age};
      for(const stream of streams){
        const pose=cycle=>{
          stream.count=stream.shadow.length=stream.offsets.length=0;
          const fighter="nr".includes(kind) ? fighterPose(u,{...u,x:396,cycle},3) : u;
          actor(new Mesh(),{...fighter,cycle},time,false,stream);
          return stream.points.slice();
        };
        const left=pose(0),right=pose(Math.PI),rest=stream.rig.clips.idle[0][0];
        let foot=0, upper=0;
        for(let i=0;i<left.length;i+=3){
          const move=Math.abs(left[i]-right[i]);
          if(rest[i+2]<4*64)foot=Math.max(foot,move);
          if(rest[i+2]>17*64)upper=Math.max(upper,move);
        }
        if(!(foot>.1) || upper>.001)throw Error("Release stride "+kind+" "+foot+" "+upper);
      }
    }
  }
  elapsed=0;
  return {regular:roster.size-heroes.length,heroes:heroes.length,tested,rigs:streams.length};
}

function checkArrival(){
  reset(true);
  started=true;
  paused=false;
  const base=state, draw=actor, samples=[];
  try{
    actor=(m,u,...rest)=>{
      if(u.id===2301)samples.push([u.x,u.y,u.heading]);
      return draw(m,u,...rest);
    };
    cx=410;cy=320;zoom=6;camera();
    for(const [phase,x,y,route] of [[0,400,330,[[404,330]]],[1,404,330,[[404,340]]],[2,404,334,[]]]){
      const worker={...base.workers[0],id:2301,x,y,job:"Idle",heading:phase?Math.PI/2:0,route};
      state={...base,phase,time:10,sites:[],workers:[worker],units:[],resources:[],strikes:[]};
      elapsed=.05;
      scene(1);
    }
    if(samples.length!==3 || Math.abs(samples[2][1]-332)>.001)
      throw Error("Last step snapped on arrival "+JSON.stringify(samples));
    if(Math.abs(samples[1][2]-Math.PI/4)>.001)
      throw Error("Skipped turn between steps "+JSON.stringify(samples));
  }finally{
    actor=draw;
    state=base;
    started=false;
    elapsed=0;
  }
}

function recoveryStudy(name){
  reset(true);
  started=true;
  paused=false;
  vision=null;
  const base=state, frames=[], canvas=document.createElement("canvas");
  canvas.width=900;canvas.height=540;
  const ctx=canvas.getContext("2d"),enemy=name==="Rivals";
  const age=6, side=Number(enemy);
  const kinds=["Æ",...Array.from(atlas.heroes.keys).slice(age*2,age*2+2)];
  const strikes=kinds.map((kind,i)=>[[360+42*i,330],[485+42*i,330],{id:2201+i,weapon:"musket",impact:9}]);
  for(let i=0;i<64;i++){
    const tick=Math.floor(i/4)-2, distance=4*clamp(tick-2,0,8);
    const units=kinds.map((kind,j)=>({id:2201+j,kind,side,x:360+42*j+distance,y:330+clamp(tick-7,0,5)*1.7,
      heading:0,hp:20,max:20,route:enemy||tick>=12?[]:tick>=10?[[392+42*j,370]]:[[510,330]]}));
    state={...base,time:10+Math.floor(tick/10),phase:(tick+10)%10,ages:[age,age],units,
      strikes:tick>=0&&tick<10?strikes:[],workers:[],sites:[],resources:[],info:{...base.info,weather:null}};
    elapsed=i%4/40;
    zoom=9;cx=418;cy=317;
    camera();scene(1+i/40);
    ctx.drawImage(world,-78,-54);
    const label=i<8?"Ready":i<20?"Raise":i===20?"Release":i<32?"Recover":i<48?"March":"Turn";
    frames.push({tick:i,image:canvas.toDataURL("image/webp",.91),label:label+" · "+((i-8)/40).toFixed(3)+" s"});
  }
  elapsed=0;started=false;
  return {name,frames};
}

function heroStudy(name) {
  reset(true);
  started=false;
  vision=null;
  const base=state, frames=[], canvas=document.createElement("canvas");
  canvas.width=900;
  canvas.height=540;
  const ctx=canvas.getContext("2d"), field=name==="Escort";
  const roster=Array.from(atlas.heroes.keys);
  if (roster.length!==28 || roster.length!==atlas.ages.length*2) throw Error("Hero roster");
  const rigs=Object.values(citizenRig).map(rig=>({stream:citizenStream(rig),seen:new Set()}));
  const escort=["n","S","Â","À","Á","Â","Æ","È","Ê","Ì","Ì","Ð","Ð","Ô"];
  for (let age=0;age<atlas.ages.length;age++) {
    const kinds=roster.slice(age*2,age*2+2);
    const mounted=kinds.some(k=>troopFor(k).form==="horse");
    const weapon=age<8 ? "musket" : age===8 ? "rifle" : age<12 ? "burst" : "laser";
    const pair=kinds.map((kind,i)=>{
      const power=heroPower(kind);
      if (power.role!==(i ? "Research" : "War")) throw Error("Hero order "+kind);
      const release=age<6 ? [i ? .24 : .22] : {musket:[.3],rifle:[.16],burst:[.14,.2],laser:[.18]}[weapon];
      if (!release.includes(weaponRelease(kind))) throw Error("Hero release "+kind+" "+weaponRelease(kind));
      return {id:1500+2*age+i,kind,x:410+(i ? 1 : -1)*(mounted ? 34 : 26),y:330,
        heading:.45,side:0,route:[],hp:20,max:20,hero:{active:false,mana:0}};
    });
    const strikes=pair.map(({x,y,id},i)=>[[x,y],[x+(age<6 ? (i ? 103 : 37) : 132),y+(i ? -6 : age<6 ? 8 : 31)],
      {id,weapon:age<6 ? (i ? "arrow" : "melee") : weapon,impact:9}]);
    const release=weaponRelease(pair[0].kind);
    const sequence=[[-.4,""],[-.3,"Stride"],[.1,"Raise"],[release,"Release"],
      [age<6 ? .24 : release+.04,age<6 ? "Loose" : age>=12 ? "Pulse" : "Recoil"],[.62,"Recovery"],[1.2,age>=6 && age<=8 ? "Reload" : "Reset"]];
    zoom=field ? 5 : mounted ? 13.5 : 19;
    cx=415;
    cy=mounted ? 313 : 317;
    for (const [t,pose] of sequence) {
      const tick=Math.floor(t*10);
      const units=pair.map(u=>({...u,x:u.x+4*Math.min(tick,0),reloading:t>=1 && age>=6 && age<=8}));
      if (field) {
        for (const s of [-1,1]) units.push({id:1700+2*age+s,kind:escort[age],side:0,
          x:410+82*s,y:360,heading:.45,route:[],hp:10,max:10});
      }
      state={...base,time:10+Math.floor(t),phase:(tick+10)%10,ages:[age,age],units,
        strikes:t>=0 && t<1 ? strikes : [],workers:[],sites:[],resources:[],info:{...base.info,weather:null}};
      elapsed=t-tick/10;
      if (!field && pose) {
        for (const {stream,seen} of rigs) for (const u of units) {
          const mesh=new Mesh();
          stream.count=0;
          stream.shadow.length=stream.offsets.length=0;
          actor(mesh,{...u,gait:Number(t<0),cycle:1.4},0,false,stream);
          if (stream.count!==1 || !mesh.vertices.length || !mesh.vertices.every(Number.isFinite) ||
              !stream.data.subarray(0,stream.size*stride).every(Number.isFinite))
            throw Error("Invalid hero "+u.kind+" "+pose);
          if (pose==="Reload") {
            const moving=reloading=>{
              const march=new Mesh();
              stream.count=0;
              actor(march,{...u,reloading,gait:1,cycle:1.4},0,false,stream);
              return march.vertices;
            };
            const loaded=moving(false), loading=moving(true);
            if (loaded.length!==loading.length || loaded.some((v,i)=>v!==loading[i]))
              throw Error("Loose equipment during march "+u.kind);
          }
          if (t>=1) {
            // Compare equipment independently of the body mesh and world position.
            const local=new Mesh();
            stream.count=0;
            actor(local,{...u,x:410,y:330,id:1800,reloading:false,gait:0,cycle:0},0,false,stream);
            let hash=0;
            for (const v of local.vertices) hash=(Math.imul(hash,31)+Math.round(10000*v))|0;
            if (seen.has(hash)) throw Error("Duplicate hero equipment "+u.kind);
            seen.add(hash);
          }
        }
      }
      camera();
      scene(t);
      if (!pose) continue;
      ctx.drawImage(world,-78,-54);
      const label=kinds.map(k=>troopFor(k).name).join(" / ")+" · "+pose;
      frames.push({tick:frames.length,image:canvas.toDataURL("image/webp",.91),label});
    }
  }
  elapsed=0;
  return {name,frames};
}

function checkInfantry() {
  reset(true);
  started=false;
  const save=JSON.parse(output(sim,sim.save()));
  if (weaponRelease("k")!==.28) throw Error("Prophet release");
  for (const rig of Object.values(citizenRig)) {
    const stream=citizenStream(rig);
    for (const kind of ["i","k"]) {
      const mesh=new Mesh();
      stream.count=0;
      actor(mesh,{kind,id:981,x:380,y:330,heading:.3,gait:1,cycle:.5,side:0},0,false,stream);
      if (stream.count!==1 || !mesh.vertices.length || !mesh.vertices.every(Number.isFinite))
        throw Error("Temple equipment "+kind);
    }
  }
  const medic=save.next_id;
  for (const [kind,hp,x] of [["M",5,315],["S",3,350]])
    save.units.push({id:save.next_id++,kind,hp,max_hp:10,side:0,lane:0,walk:{pos:[x,330],route:[]}});
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  for (let second=1;second<=3;second++) {
    for (let tick=0;tick<10;tick++) sim.command(1);
    read();
    const healer=state.units.find(u=>u.id===medic);
    if (healer.patient!==(second===2 ? medic+1 : undefined))
      throw Error("Treatment snapshot at "+second);
  }
  // Check the browser snapshot across a real volley, including its quiet second.
  const first=save.next_id;
  save.nations[0].age=6;
  for (const [kind,side,x,y] of [["Ä",0,320,300],["Æ",0,320,350],["S",1,386,330]])
    save.units.push({id:save.next_id++,kind,side,hp:10,max_hp:10,lane:0,walk:{pos:[x,y],route:[]}});
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  for (let second=1;second<=3;second++) {
    for (let tick=0;tick<10;tick++) sim.command(1);
    read();
    for (const id of [first,first+1]) {
      const shooter=state.units.find(u=>u.id===id);
      if (!!shooter.reloading!==(second===3) || !!shotFor(id)!==(second===2))
        throw Error("Reload snapshot "+id+" at "+second);
    }
  }
  for (const [kind,release] of [["Ä",.24],["Æ",.3]]) {
    if (weaponRelease(kind)!==release || loadingFrame(release,release)!==2 ||
        loadingFrame(1.99,release)!==12) throw Error("Release and reload "+kind);
  }
  // These two weapons must fire on consecutive seconds. Keep separate
  // targets alive for the second volley without changing their armour.
  save.units=save.units.filter(u=>u.id<first);
  save.nations[0].age=8;
  const line=save.next_id;
  for (const [kind,side,x,y] of [["È",0,320,300],["Ê",0,320,350],["S",1,386,300],["S",1,386,350]])
    save.units.push({id:save.next_id++,kind,side,hp:12,max_hp:12,lane:0,walk:{pos:[x,y],route:[]}});
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  for (let second=1;second<=2;second++) {
    for (let tick=0;tick<10;tick++) sim.command(1);
    read();
    if (shotFor(line)?.[2].weapon!=="musket" || shotFor(line+1)?.[2].weapon!=="rifle")
      throw Error("Line volley "+second);
  }
  for (const [kind,release] of [["È",.22],["Ê",.16]]) {
    if (weaponRelease(kind)!==release || loadingFrame(release,release,true)!==2 ||
        loadingFrame(.99,release,true)!==12) throw Error("One-second cycle "+kind);
  }
  save.units=save.units.filter(u=>u.id<first);
  save.nations[0].age=11;
  const squad=save.next_id;
  for (const [kind,side,x,y] of [["Ì",0,320,300],["Ð",0,320,350],["S",1,386,300],["S",1,386,350]])
    save.units.push({id:save.next_id++,kind,side,hp:12,max_hp:12,lane:0,walk:{pos:[x,y],route:[]}});
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  for (let tick=0;tick<10;tick++) sim.command(1);
  read();
  for (const id of [squad,squad+1]) {
    if (shotFor(id)?.[2].weapon!=="burst") throw Error("Missing automatic fire "+id);
  }
  if (weaponRelease("L")!==ballistics.melee[0]) throw Error("Raider contact timing");
  // Measure the poll against planted feet, independently of the rider's idle clip.
  function waitingMount(id,time){
    const horse=new Mesh(),feet=[];
    horse.place(320,360,0,1,walkingHeight(320,360));
    let ear;
    const joint=horse.joint.bind(horse),band=horse.band.bind(horse);
    horse.joint=(a,b,...rest)=>{
      if(a[0]===14.6 && a[1]===1.74)ear=b;
      joint(a,b,...rest);
    };
    horse.band=(x,y,z,w,d,h,color,...rest)=>{
      if(color===0x302b26)feet.push([x,y,z]);
      band(x,y,z,w,d,h,color,...rest);
    };
    charger(horse,id,0x3276ad,0,0,time,null,1,0,5,true);
    if(!ear || feet.length!==4 || !horse.vertices.every(Number.isFinite))throw Error("Incomplete resting mount");
    return {ear,feet};
  }
  const watch=waitingMount(701,1.587), relaxed=waitingMount(701,4.926);
  if(watch.ear[2]-relaxed.ear[2]<1 || JSON.stringify(watch.feet)!==JSON.stringify(relaxed.feet))
    throw Error("Resting horse lost its head movement or hoof contact");
  if(Math.abs(watch.ear[2]-waitingMount(702,1.587).ear[2])<.35)
    throw Error("Synchronized mount attention");
  for(const age of [1,2,3,4]){
    for(const [producing,offline] of [[false,false],[true,false],[true,true]]){
      const forge=new Mesh(), colors=[];
      const round=forge.round.bind(forge);
      forge.round=(x,y,z,r,h,color,...rest)=>{
        colors.push(color);
        round(x,y,z,r,h,color,...rest);
      };
      metalYard(forge,{id:3,x:320,y:360,producing,offline},age,0,0x514131,false);
      if(colors.includes(0xffb647)!==(producing && !offline))throw Error("Incorrect furnace activity "+age);
    }
  }
  // Neither toe-off nor landing should snap the foot to a new velocity.
  const stepMesh=new Mesh();
  for(const s of [-1,1])for(const q of [-1,1]){
    for(const phase of [0,Math.PI]){
      const before=horseStep(phase-.0001,1,s,q), after=horseStep(phase+.0001,1,s,q);
      if(Math.abs((after.dx-before.dx)/.0002+42/(2*Math.PI))>.01 ||
         Math.abs(after.lift-before.lift)>.000001) throw Error("Hoof velocity discontinuity");
    }
    for(let i=0;i<64;i++){
      const phase=i*Math.PI/32;
      const leg=horseLeg(stepMesh,phase,1,s,q,saddleRise(phase,1),false);
      if(!Object.values(leg).flat().every(Number.isFinite) || leg.hoof[2]<1.24 ||
         leg.knee[2]<leg.ankle[2])throw Error("Folded horse leg "+i);
    }
  }
  for (let i=0;i<32;i++) {
    const phase=i*Math.PI/16;
    const front=horseStep(phase,1,1,1), rear=horseStep(phase,1,-1,-1);
    if (front.dx!==rear.dx || front.lift!==rear.lift) throw Error("Broken diagonal trot");
    if (i<16 && Math.abs(front.dx+42*i/32-10.5)>.001) throw Error("Sliding planted hoof");
  }
  for (const rig of Object.values(citizenRig)) {
    const stream=citizenStream(rig);
    for (const distance of [14,18,45]) {
      const extension=suitExtension([0,0],[distance,0]);
      const pose={clip:"powerStrike",attackPhase:.5,extension};
      const sample=suitSample(rig,pose);
      for (let i=1;i<=20;i++) {
        const recovery=suitSample(rig,{...pose,attackPhase:.5+i/40});
        if (recovery(1,3)>sample(1,3)+1) throw Error("Suit overreach "+distance);
      }
      const tip=suitEmitter([3,4,5].map(i=>sample(1,i)/64));
      if (!(tip[0]>8 && tip[0]<distance && tip[2]>14) || weaponRelease("Ô")!==.26)
        throw Error("Gauntlet clearance "+distance);
    }
    for (const kind of ["Ì","Ð"]) {
      const arm=stockArms[kind], release=weaponRelease(kind);
      const tip=t=>{
        const sample=citizenSample(rig,{clip:arm.clip,attackPhase:burstFrame(t-release,release)/3});
        const point=i=>[0,1,2].map(j=>sample(1,i+j)/64);
        return stockTip(stockAxis(point(0),point(18)),arm);
      };
      const aim=tip(release);
      for (let j=0;j<3;j++) {
        const t=release+.086*j, recoil=tip(t+.028);
        if (tip(t).some((v,i)=>Math.abs(v-aim[i])>.01) || recoil[2]<aim[2]+.45 || recoil[0]>=aim[0])
          throw Error("Burst alignment "+kind+" "+j);
      }
      if (burstFrame(.99-release,release)!==0) throw Error("Burst recovery");
    }
    for (const clip of ["spanBow","matchlock","breech"]) {
      const frames=rig.clips[clip], aim=frames[2][1], kick=frames[3][1];
      if (Math.abs(aim[20]-aim[8])>64 || kick[0]>=aim[0] || kick[2]<=aim[2])
        throw Error("Stock placement or recoil "+clip);
      for (const i of [0,2,12]) {
        const points=frames[i][1];
        if (points.slice(3,6).some((v,j)=>v!==points[18+j])) throw Error("Trigger grip "+clip);
      }
    }
    for (const kind of ["S","B","À","Á","Â","Ã","É","Ú","à","M","L","Ä","Æ","È","Ê","Ì","Ð","Ô"]) {
      const u={kind,id:965,x:400,y:330,heading:.3,side:0,cycle:2,route:[]};
      for (const gait of [0,.5,1]) {
        const mesh=new Mesh();
        const count=stream.count;
        actor(mesh,{...u,gait},0,false,stream);
        if (stream.count!==count+1 || !mesh.vertices.length ||
            !mesh.vertices.every(Number.isFinite) || !stream.data.every(Number.isFinite))
          throw Error("Invalid infantry pose "+kind+" "+gait);
      }
    }
    for (const clip of ["loose","brace","guardMarch","bowMarch","cut","levelPike","pikeMarch","swordMarch","couch","mountedLoose","carbine","dress","careMarch","raid","raidMarch","matchlock","spanBow","stockMarch","breech","supportFire","carbineBurst","powerStrike","suitMarch"]) {
      for (const [body,anchors] of rig.clips[clip]) {
        if (["matchlock","spanBow","stockMarch","breech","supportFire","carbineBurst"].includes(clip)) {
          const span=Math.hypot(...anchors.slice(0,3).map((n,j)=>n-anchors[j+18]))/64;
          if (Math.abs(span-6.5)>.03) throw Error("Fore-end grip "+clip);
          if (clip.endsWith("March") && Math.abs(anchors[8]-anchors[20]-384)>1)
            throw Error("Stock lifted by stride "+clip);
        }
        if (clip==="powerStrike" || clip==="suitMarch") {
          if (anchors.length!==42 || Math.min(anchors[26],anchors[35])!==96)
            throw Error("Suit tread contact");
          for (const [i,j] of [[18,21],[21,24],[27,30],[30,33],[36,12],[39,15]]) {
            const span=Math.hypot(...anchors.slice(i,i+3).map((n,k)=>n-anchors[j+k]))/64;
            if (!(span>4 && span<8)) throw Error("Suit joint clearance "+span);
          }
        }
        if (clip==="carbine") {
          const [aim,kick]=rig.clips.carbine.slice(4,6).map(frame=>frame[1].map(n=>n/64));
          const span=Math.hypot(...anchors.slice(0,3).map((n,j)=>n-anchors[j+3]))/64;
          const muzzle=carbineAxis(aim.slice(0,3),aim.slice(3,6))(carbineLength);
          if (muzzle[0]<24 || muzzle[1]<4 || weaponRelease("É")!==.26)
            throw Error("Dragoon muzzle clearance or timing");
          if (Math.abs(span-6.5)>.03 || kick[6]>=aim[6] || kick[2]<=aim[2])
            throw Error("Carbine grip or recoil");
        }
        if (clip==="levelPike" || clip==="pikeMarch") {
          const span=Math.hypot(...anchors.slice(0,3).map((n,j)=>n-anchors[j+3]))/64;
          if (Math.abs(span-8.15)>.04) throw Error("Pike grip span "+span);
        }
        const seated=clip==="couch" || clip==="mountedLoose" || clip==="carbine";
        const sole=Math.min(...body.filter((_,i)=>i%3===2));
        if (Math.abs(sole-(seated ? 768 : 0))>2) throw Error("Foot contact "+clip);
        if (seated) {
          const fixed=(channel,index)=>(channel ? anchors : body)[index];
          for (const cycle of [0,Math.PI/2,Math.PI,3*Math.PI/2]) {
            const rise=saddleRise(cycle,1);
            const sample=seatedSample(fixed,rise,cycle,1,0,.42);
            if (Math.abs(sample(1,11)/64-rise-25.1)>.01) throw Error("Seat contact "+clip);
            const feet=[Infinity,Infinity];
            for (let j=0;j<body.length;j+=3) {
              const side=Number(sample(0,j+1)>0);
              feet[side]=Math.min(feet[side],sample(0,j+2)/64);
            }
            if (feet.some(z=>Math.abs(z-rise-12)>.04)) throw Error("Stirrup contact "+clip);
          }
        }
        for (const hand of [0,3]) {
          let nearest=Infinity;
          for (let i=0;i<body.length;i+=3)
            nearest=Math.min(nearest,Math.hypot(body[i]-anchors[hand],body[i+1]-anchors[hand+1],body[i+2]-anchors[hand+2]));
          if (nearest>64) throw Error("Detached grip "+clip);
        }
      }
    }
  }
}

function checkDeck() {
  reset(true);
  started=false;
  for (const [kind,time] of [["Î",.16],["Ò",.22],["Ï",.24],["Ó",.32],["Ñ",.24],["Õ",.36]]) {
    if (weaponRelease(kind)!==time) throw Error("Vehicle release "+kind);
    const u={kind,x:350,y:330,side:1,route:[]};
    const moving=citizenPose({...u,x:360},citizenPose(u,null,0),1);
    const turn=citizenPose({...u,x:360,y:336.2},moving,2);
    const stop=citizenPose(turn,citizenPose(turn,turn,2),3);
    if (moving.advance!==10 || !turn.bank || Math.abs(stop.cycle-20)>1e-6 || stop.advance) throw Error("Vehicle travel "+kind);
    const deck=atlas.river.decks[1], [mid,center]=deck[1];
    const x=mid-76,y=center+76*deckGrade(deck);
    const mesh=new Mesh();
    if (["tank","rocket"].includes(troopFor(kind).form)) {
      const a=trackPoint(12,0), b=trackPoint(12,4);
      if (Math.abs(a[0]-b[0]-4)>1e-6 || a[1]!==b[1]) throw Error("Track slips on road");
      tankBody(mesh,{...u,x,y,cycle:3},0,false,0,1,0,null);
      for (const side of [-1,1]) {
        for (const axle of [-16,-8,0,8,16]) {
          let gap=Infinity;
          for (let i=0;i<mesh.vertices.length;i+=stride) {
            const wx=mesh.vertices[i];
            if (Math.abs(wx-x-axle)<1.6 && (mesh.vertices[i+1]-y)*side>4)
              gap=Math.min(gap,Math.abs(mesh.vertices[i+2]-walkingHeight(wx,y+.62*side*10)));
          }
          if (gap>.24) throw Error("Track contact "+kind+" "+axle);
        }
      }
      continue;
    }
    reconVehicle(mesh,{...u,x,y,cycle:3},0,false,0,1,0,null);
    for (const axle of kind==="Î" ? [-10,10] : [-12,0,12]) {
      for (const side of [-1,1]) {
        const ground=walkingHeight(x+axle,y+.62*side*9.6);
        let bottom=Infinity;
        for (let i=0;i<mesh.vertices.length;i+=stride) {
          if (Math.abs(mesh.vertices[i]-x-axle)<3 && (mesh.vertices[i+1]-y)*side>4)
            bottom=Math.min(bottom,mesh.vertices[i+2]);
        }
        if (Math.abs(bottom-ground)>.15) throw Error("Recon wheel contact "+kind);
      }
    }
  }
  for (const [kind,time] of [["¿",.2],["ÿ",.24],["_",.22]]) {
    if (weaponRelease(kind)!==time) throw Error("Machine release "+kind);
    const u={kind,id:698,x:350,y:330,side:1,route:[],hp:18,max:42};
    const walk=citizenPose({...u,x:357},citizenPose(u,null,0),1);
    if (!walk.gait || !walk.advance) throw Error("Stationary machine "+kind);
    for (const s of [-1,1]) {
      let prior;
      for (let i=0;i<=100;i++) {
        const cycle=i*Math.PI/50;
        const [x,z]=machineFoot(cycle,1,s);
        if (prior && !z && !prior[1] && Math.abs(x-prior[0]+.23)>.0001) throw Error("Sliding machine tread");
        prior=[x,z];
        const mesh=new Mesh();
        actor(mesh,{...walk,cycle,locked:i<25,repairing:i>=25},0,false);
        if (!mesh.vertices.length || !mesh.vertices.every(Number.isFinite))
          throw Error("Invalid machine joint "+kind);
      }
    }
  }
  // Check the beam itself, away from the two endpoint flashes.
  {
    const old=c, strip=document.createElement("canvas");
    strip.width=160; strip.height=120;
    try{
      c=strip.getContext("2d");
      c.translate(-300,-250);
      drawShot([[330,330],[430,330],{weapon:"laser",id:9800}],.24,false,{kind:"_",id:9800});
      const column=c.getImageData(80,0,1,120).data;
      if(!column.some((r,i)=>i%4===0 && r>column[i+2]+80 && column[i+3]>110))
        throw Error("Missing red Lancer beam");
    }finally{c=old}
  }
  const dog={kind:"d",id:700,side:1,x:350,y:330,route:[]};
  const rest=citizenPose(dog,null,0);
  const walk=citizenPose({...dog,x:354},rest,1);
  const trot=citizenPose({...dog,x:363},walk,2);
  if (rest.gait!==0 || walk.trot!==0 || trot.trot!==1 || !(trot.cycle>walk.cycle))
    throw Error("Scout must follow visible travel without a route");
  const refresh=citizenPose({...dog,x:363},trot,2);
  if (refresh.cycle!==trot.cycle || refresh.advance!==trot.advance || refresh.trot!==1)
    throw Error("Scout motion changed on command refresh");
  const turn=citizenPose({...dog,x:363,y:335},trot,3);
  if (!(turn.bank>0 && turn.heading>0 && turn.heading<Math.PI/2)) throw Error("Scout turn");
  const guard={...dog,side:0,heading:Math.PI};
  const herd=[{x:445,y:330}];
  if(scoutWatch(guard,herd)!==0 || scoutWatch(dog,herd)!=null ||
     scoutWatch({...guard,x:349},herd)!=null || scoutWatch({...guard,route:[[1,1]]},herd)!=null)
    throw Error("Scout watch range or orders");
  let pose=scoutPose(guard,null,0);
  for(let i=1;i<=10;i++){
    const next=scoutPose({...guard,watchAngle:0},pose,i);
    if(Math.abs(next.heading-pose.heading)>.461 || (next.bank && !next.advance))
      throw Error("Scout pivot without footwork");
    pose=next;
  }
  if(pose.watch!==1 || pose.heading!==0 || pose.gait || scoutPose(guard,pose,11).watch>=1)
    throw Error("Scout failed to settle or stand down");
  for(const deck of atlas.river.decks.slice(0,2)){
    const [mid,center]=deck[1];
    for(const offset of [-76,0,76]){
      const x=mid+offset,y=center+Math.abs(offset)*deckGrade(deck);
      const body=new Mesh(), soles=[];
      const band=body.band.bind(body);
      body.band=(a,b,z,w,...args)=>{
        if(w===2.15)soles.push(body.point([a-.32,b,z]));
        band(a,b,z,w,...args);
      };
      actor(body,{...guard,x,y,gait:0,cycle:0},0);
      if(soles.length!==4 || soles.some(([a,b,z])=>Math.abs(z-walkingHeight(a,b))>1e-6))
        throw Error("Scout paw missed deck "+offset);
    }
  }
  const gap=citizenPose({...dog,x:500},turn,4);
  if (gap.advance || gap.gait || gap.bank) throw Error("Scout crossed a visibility gap");
  for (const pace of [0,.5,1]) {
    const contacts=[];
    for (const front of [false,true]) for (const side of [-1,1]) {
      let last;
      for (let i=0;i<=120;i++) {
        const cycle=i*Math.PI/60;
        const foot=scoutStep(cycle,1,pace,front,side);
        const height=(front ? 10.2 : 10.15-.24*Math.sin(cycle))+(.19+.34*pace)*Math.cos(2*cycle+.24);
        const {root,knee,joint}=scoutLeg(cycle,1,pace,front,side,height);
        const span=p=>Math.hypot(p[0]-knee[0],p[2]-knee[2]);
        if (Math.abs(span(root)-(front ? 4.57 : 4.89))>1e-6 ||
            Math.abs(span(joint)-(front ? 5.29 : 4.68))>1e-6) throw Error("Scout limb stretch");
        if (foot.lift<0 || !Number.isFinite(foot.dx+foot.lift)) throw Error("Scout paw");
        if (last && !foot.lift && !last.lift &&
            Math.abs(foot.dx-last.dx+scoutStride(pace)/120)>1e-6) throw Error("Sliding paw");
        if (last?.lift && !foot.lift) contacts.push(i%120);
        last=foot;
      }
    }
    if (pace===1 && (contacts[0]!==contacts[3] || contacts[1]!==contacts[2]))
      throw Error("Scout trot lost diagonal pairs");
    if (contacts.length!==4 || new Set(contacts).size!==(pace===1 ? 2 : 4))
      throw Error("Scout footfall sequence "+contacts);
  }
  // Include the less common heroes and upgraded production sites even
  // when they do not feature in the side-by-side studies.
  // A fighter rolls toward the turn and levels out as it reaches a moving deck.
  const airTurn=flightPose({x:400,y:320,kind:"ô",side:0},{x:400,y:310,heading:0},5);
  if(airTurn.bank>=0 || airTurn.altitude!==30) throw Error("Aircraft did not bank");
  const fleet=state.units;
  try{
    state.units=[{x:430,y:330,kind:"÷",side:0}];
    const approach=flightPose({...airTurn,x:425,y:330,route:[[429,330]],flight:{status:"Refueling run"}},airTurn,6);
    const climb=flightPose({...approach,x:438,flight:{status:"En route"}},approach,7);
    if(approach.altitude>=airTurn.altitude || climb.altitude<=approach.altitude || Math.abs(approach.bank)>.15)
      throw Error("Deck approach or climb");
    for(const kind of "òó÷ùúü·"){
      const mesh=new Mesh();
      actor(mesh,{kind,id:10,side:0,x:720,y:310,route:[[720,300]]},1,false);
      if(!mesh.vertices.length || !mesh.vertices.every(Number.isFinite)) throw Error("Invalid wake "+kind);
    }
  }finally{state.units=fleet}
  const roster=new Set(["·","S","B","L","R","i","k","M","9","d",...Object.keys(atlas.machines)]);
  for (const [i,troop] of atlas.troops.entries()) if (troop) roster.add(String.fromCharCode(192+i));
  for (const kind of roster) {
    const mesh=new Mesh();
    actor(mesh,{kind,id:10,side:0,x:0,y:0,rank:3},1,true);
    if (!mesh.vertices.length || !mesh.vertices.every(Number.isFinite)) throw Error("Invalid unit "+kind);
  }
  for (const {key:kind} of [...atlas.bases,...atlas.halls]) {
    for (const level of [0,1]) {
      const mesh=new Mesh();
      brokenStructure(mesh,{...state.sites[0],kind,level,work:100},13,0,new Mesh(),2);
      if (!mesh.vertices.length || !mesh.vertices.every(Number.isFinite)) throw Error("Invalid site "+kind);
    }
  }
  // Ignore the flags when comparing silhouettes. Upgrades should be
  // visible in the structure itself, even at a fixed epoch.
  for (const kind of ["D","I"]) {
    const shapes=new Set();
    for (let tier=0;tier<=(kind==="I" ? 4 : 1);tier++) {
      const site={...state.sites[0],kind,work:100,improved:tier>0,level:Math.max(0,tier-1)};
      const mesh=new Mesh(), shade=new Mesh();
      edifice(mesh,site,12,0,shade,[]);
      if (!mesh.vertices.length || !mesh.vertices.every(Number.isFinite)) throw Error("Bad model "+kind);
      if (!shade.vertices.length || !shade.vertices.every(Number.isFinite) || !entranceYard(site,12))
        throw Error("Missing entrance "+kind);
      const shape=mesh.vertices.filter((_,i)=>i%stride<3).join(",");
      if (shapes.has(shape)) throw Error("Indistinguishable upgrade "+kind+" "+tier);
      shapes.add(shape);
      for (const stage of [1,2,3,4]) {
        const damaged=new Mesh();
        brokenStructure(damaged,site,12,0,new Mesh(),stage,stage===4 ? 1 : 0);
        if (!damaged.vertices.length || !damaged.vertices.every(Number.isFinite))
          throw Error("Bad damage model "+kind+" "+tier+" "+stage);
      }
    }
  }
  const before=c, canvas=document.createElement("canvas");
  canvas.width=canvas.height=96;
  try {
    c=canvas.getContext("2d");
    for (const deck of atlas.river.decks.slice(0,2)) {
      const [x,y]=deck[1];
      const frame=new Mesh();
      frame.carriage(x-78,y,0);
      for (const d of [-15.05,15.05]) {
        const [a,b,z]=frame.point([d,0,0]);
        if (Math.abs(z-walkingHeight(a,b))>.2) throw Error("Axle off ramp");
      }
      c.setTransform(1,0,0,1,0,0);
      c.clearRect(0,0,96,96);
      c.translate(48-x,48-y);
      drawShot([[x-45,y],[x,y],{id:41,weapon:"melee",impact:9}],.1,true);
      if (!c.getImageData(48,Math.round(48-.79*17),1,1).data[3]) throw Error("Impact below deck");
    }
  } finally { c=before; }
}

async function run() {
  const browser = await chromium.launch({ args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1056, height: 720 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error") console.error(m.text().slice(0,500))});
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.click("#new");
    await page.selectOption("#matchWeather", "dynamic");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "5");
    await page.fill("#mapSeed", "34");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);

    const motion=process.argv.includes("--motion");
    const scouts=process.argv.includes("--scouts");
    const riders=process.argv.includes("--riders");
    const front=process.argv.includes("--front");
    await page.evaluate(front || scouts ? checkDeck : verifyBattle);
    if(motion){
      await page.evaluate(checkArrival);
      const {execFileSync}=require("node:child_process");
      const {pages}=JSON.parse(execFileSync("cargo",["run","--locked","--features","balance","--example","manual"],
        {encoding:"utf8",maxBuffer:8e6}));
      const audit=await page.evaluate(checkRoster,pages.map(p=>p.units.map(u=>u.kind)));
      console.log(audit);
      assert.equal(audit.heroes,28);
      assert.equal(audit.regular,49);
    }
    if (front || riders || scouts || motion) await page.evaluate(checkInfantry);
    const trials = [];
    const names=motion ? ["Advance","Rivals","Muster","Escort"] : scouts ? ["Scout","Trail","Footing","Watch"] : riders ? ["Riders","Volley","Heroes","Paddock"] : front ? ["Crossing","Deck","Streets","Companies","Machines","Fleet","Drill","Civic","Ranks","Riders","Grounds","Volley","Heroes","Aid","Patrol","Vigil","Procession","Reload","Line","Firelock","Formation","Burst","Squad","Armour","Breach","Assault","Scout","Trail","Robotics","Range","Motor","Convoy","Tracks","Column","Launch","Salvo","Muster","Escort"] : ["Field","Close","Overview","Town","Frontage","Repair","Collapse","Cavalry","Materials","Village","Seasons"];
    for (const name of names) {
      if(name==="Watch")await page.evaluate(()=>{
        const draw=actor;
        window.guardFrames=[];
        actor=function(mesh,u,...args){
          if(u.kind==="d" && u.id===910)window.guardFrames.push([u.watch,u.heading,u.x,u.y]);
          return draw(mesh,u,...args);
        };
      });
      const trial = await page.evaluate(motion ? (["Advance","Rivals"].includes(name) ? recoveryStudy : heroStudy) : scouts ? scoutStudy : riders ? drill : front ? (["Motor","Convoy","Tracks","Column","Launch","Salvo"].includes(name) ? motorStudy : ["Robotics","Range"].includes(name) ? machineStudy : ["Scout","Trail"].includes(name) ? scoutStudy : ["Muster","Escort"].includes(name) ? heroStudy : trials.length<2 ? crossing : ["Drill","Ranks","Riders","Volley","Heroes","Aid","Patrol","Vigil","Procession","Reload","Line","Firelock","Formation","Burst","Squad","Armour","Breach","Assault"].includes(name) ? drill : catalog) : trials.length<4 ? skirmish : capture, name);
      if(name==="Watch"){
        const poses=await page.evaluate(()=>window.guardFrames);
        assert.ok(poses.some(([watch,heading])=>watch===1 && Math.cos(heading-Math.atan2(-20/.62,47))>Math.cos(.01)));
        assert.ok(poses.every(([,,x,y])=>x===314 && y===320));
        assert.equal(poses.at(-1)[0],0);
      }
      if (name==="Town") {
        const wide=trials.find(t=>t.name==="Overview");
        for(const k of ["timeline","targets","fallen"]) assert.deepEqual(trial[k],wide[k]);
      }
      if (name==="Close" || name==="Deck") {
        assert.deepEqual(trial.timeline,trials[0].timeline);
        assert.deepEqual(trial.targets,trials[0].targets);
        assert.deepEqual(trial.fallen,trials[0].fallen);
      }
      console.log(name, trial.frames.length);
      assert.notEqual(trial.frames[1].image, trial.frames.at(-1).image);
      trials.push(trial);
    }
    const file = motion ? "target/art/motion.html" : scouts ? "target/art/scouts.html" : riders ? "target/art/riders.html" : front ? "target/art/front.html" : "target/art/battle.html";
    await fs.mkdir("target/art", { recursive: true });
    const template = await fs.readFile("art/battle.html","utf8");
    await fs.writeFile(file, template.replace("/* trials */ []", () => JSON.stringify(trials)));
    await page.goto(pathToFileURL(file).href);
    await page.locator("input").press("ArrowRight");
    await page.getByRole("button",{name:names[1],exact:true}).click();
    assert.equal(await page.locator("input").inputValue(),"1");
    for (const {name} of trials) {
      await page.getByRole("button",{name,exact:true}).click();
      await page.locator("input").press("End");
      await page.evaluate(() => document.querySelector("img").decode());
      assert.equal(await page.innerText("h1"), name);
    }
    if (front || motion) {
      // Keep the same pose when toggling between the two zoom levels.
      for (const [near,far] of motion ? [["Advance","Rivals"],["Muster","Escort"]] : [["Launch","Salvo"],["Tracks","Column"],["Motor","Convoy"],["Robotics","Range"],["Scout","Trail"],["Muster","Escort"]]) {
        await page.getByRole("button",{name:far,exact:true}).click();
        await page.locator("input").press("Home");
        await page.locator("input").press("ArrowRight");
        const label=await page.innerText("output");
        await page.getByRole("button",{name:near,exact:true}).click();
        assert.equal(await page.locator("input").inputValue(),"1");
        assert.equal(await page.innerText("output"),label);
      }
      await page.locator("input").press("Home");
    }
    await page.click("#play");
    await page.waitForFunction(() => +document.querySelector("input").value > 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });

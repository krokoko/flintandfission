// Prehistoric and Feudal production trials run in a disposable offline game with real worker orders.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

// Run the same winter pickup with an unguarded hunter, a pair and a scout.
function winterEncounter(){
  reset(true);
  started=false;
  const start=JSON.parse(output(sim,sim.save()));
  start.truces=[2,1,0,0];
  sim=stage({version:saveVersion,game:JSON.stringify(start)});
  const home=state.sites.find(b=>!b.side && b.kind==="v");
  if(!sim.act("d".charCodeAt(0),home.id))throw Error("Missing winter scout");
  for(let i=0;i<100;i++)sim.command(0);
  const saved=output(sim,sim.save()), herd=s=>s.resources.find(n=>n.id===1);
  const {x,y}=herd(snapshotOf(sim));
  for(const mode of ["lone","party","escort"]){
    const game=JSON.parse(saved), pair=mode==="party", escort=mode==="escort";
    const scout=game.units.find(u=>!u.side && u.kind==="d");
    scout.walk.pos=[x-(escort?95:96),y];
    const team=game.workers.filter(w=>!w.side).slice(0,pair?2:1);
    team.forEach((w,i)=>w.walk.pos=[x-18+36*i,y+18]);
    const trial=stage({version:saveVersion,game:JSON.stringify(game)});
    input(trial,JSON.stringify(team.map(w=>w.id)));
    if(!trial.issue(x,y))throw Error("Winter order rejected");
    let prior=null,attack=false,pickup=false;
    for(let i=0;i<28;i++){
      trial.command(1);
      const snap=snapshotOf(trial),n=herd(snap);
      const workers=snap.workers.filter(w=>team.some(member=>member.id===w.id));
      const wolf=wolfEncounter(n,visibleHunt(n,workers).hunters,snap.time+snap.phase/10,prior);
      if(!wolf || wolf.safe!==(pair||escort) || n.party!==pair || n.escort!==escort)
        throw Error("Wrong protection for "+mode);
      if(wolf.safe && (wolf.target!=null || wolf.strike))throw Error("Protected hunter attacked");
      if(wolf.strike>.6)attack=true;
      prior=wolf;
      if(workers.every(w=>w.load)){
        for(const w of workers){
          if(w.load.amount!==(pair?20:escort?16:8) || w.hp!==team.find(a=>a.id===w.id).hp-(wolf.safe?0:1))
            throw Error("Wrong pickup for "+mode);
        }
        if(!wolf.safe && !wolf.retreat)throw Error("Wolf stayed on the hunter");
        pickup=true;
        break;
      }
    }
    if(!pickup || attack!==(mode==="lone"))throw Error("Missed winter encounter "+mode);
  }
}

// Follow both studies through the first winter and the spring return.
function firstYear() {
  reset(true);
  const data = JSON.parse(output(sim,sim.save()));
  data.truces = [2,1,0,0];
  data.nations[0].food = data.nations[0].timber = 500;
  sim = stage({version:saveVersion,game:JSON.stringify(data)});
  read();
  const herd = () => state.resources.find(r => r.id === 1);
  const home = herd().x;
  const advance = seconds => {
    for (let i=0; i<seconds; i++) sim.command(0);
    read();
  };
  for (const [k,x,y] of [["f",390,330],["b",270,480],["Z",270,185]]) {
    input(sim,"[1,2,3,4,5]");
    if (!sim.plot(k.charCodeAt(0),x,y,true)) throw Error("Cannot place " + k);
    advance(21);
  }
  const hearth = state.sites.find(b => !b.side && b.kind === "Z");
  for (const k of ["²","³"]) {
    if (!sim.invest(hearth.id,k.charCodeAt(0))) throw Error("Cannot fund " + k);
    advance(12);
  }
  advance(3);
  const garden = state.sites.find(b => !b.side && b.kind === "f");
  if (!garden.goats || !state.info.foodYear.seed || herd().x === home ||
      state.info.foodYear.season !== "Winter") throw Error("Missing first winter");
  zoom = 10;
  cx = garden.x;
  cy = garden.y;
  camera();
  scene(0);
  const canvas = document.createElement("canvas");
  canvas.width = 536;
  canvas.height = 346;
  canvas.getContext("2d").drawImage(world,-260,-148);
  const plot = canvas.toDataURL();
  if (!herd().wolves || !herd().exposed) throw Error("Missing winter hunt risk");
  cx = herd().x;
  cy = herd().y;
  camera();
  scene(0);
  canvas.getContext("2d").drawImage(world,-260,-148);
  const wolves = canvas.toDataURL();
  advance(30);
  if (herd().wolves || herd().x !== home || state.info.foodYear.season !== "Spring") throw Error("Lost spring return");
  // The pen belongs to the plot. Grazing is independent of a farm order.
  const model=(age,active,t)=>{
    const pen=new Mesh(), feet=[], box=pen.box.bind(pen);
    pen.box=(x,y,z,w,d,h,k)=>{
      if(k===0x352921)feet.push(pen.point([x,y,z]));
      box(x,y,z,w,d,h,k);
    };
    goatPen(pen,{...garden,milking:active},t,age);
    const terrain=fieldGround();
    if(feet.length!==16 || feet.some(([x,y,z])=>Math.abs(z-terrain(x,y))>.55))
      throw Error("Goat hoof lost contact with the plot");
    if(!pen.vertices.every(Number.isFinite))throw Error("Invalid livestock mesh");
    return pen.vertices;
  };
  for(let age=0;age<14;age++){
    const idle=model(age,false,1),active=model(age,true,1);
    const still=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);
    if(active.length<=idle.length || still(idle,model(age,false,3)) || still(active,model(age,true,3)))
      throw Error("Missing livestock motion or milking equipment in epoch "+age);
  }
  const icon=tileArt({subsistence:"goat"});
  if(!icon.getContext("2d").getImageData(0,0,184,112).data.some(v=>v))throw Error("Empty goat study");
  const plotNow=()=>state.sites.find(b=>b.id===garden.id);
  if(plotNow().milking)throw Error("Unstaffed garden producing milk");
  input(sim,"[1]");
  if(!sim.issue(garden.x,garden.y))throw Error("Cannot assign gardener");
  let delivered=false;
  for(let i=0;i<70;i++){
    advance(1);
    const worker=state.workers.find(w=>w.id===1);
    if(worker.load && worker.job==="Gathering food"){
      if(!plotNow().milking)throw Error("Milk lost on delivery");
      delivered=true;
      break;
    }
  }
  if(!delivered)throw Error("Missing garden delivery");
  return {plot,wolves};
}

function campLife() {
  reset(true);
  started=false;
  const pictures={};
  const own=kind=>state.sites.find(b=>!b.side && b.kind===kind && b.work===100);
  const vents=(site,type)=>renderer.vents.filter(v=>v[3]===site.x && v[4]===site.y && v[5]===type).length;
  const capture=(kind,name,type)=>{
    const site=own(kind);
    if (!site) throw Error("Missing "+kind);
    zoom=12;
    cx=site.x;
    cy=site.y-15;
    camera();
    scene(0);
    for (const tag of ["hearth","smoker"])
      if (vents(site,tag)!==Number(type===tag)) throw Error(name+" unexpected "+tag);
    const canvas=document.createElement("canvas");
    canvas.width=660;
    canvas.height=420;
    canvas.getContext("2d").drawImage(world,330-innerWidth/2,210-(innerHeight-74)/2);
    pictures[name]=canvas.toDataURL();
  };
  const advance=n=>{
    for(let i=0;i<n;i++) sim.command(0);
    read();
  };
  capture("v","settlement","hearth");
  const data=JSON.parse(output(sim,sim.save()));
  data.truces=[2,1,0,0];
  data.nations[0].food=data.nations[0].timber=0;
  const stageCamp=()=>{
    sim=stage({version:saveVersion,game:JSON.stringify(data)});
    read();
  };
  stageCamp();
  capture("v","empty","hearth");
  if(pictures.empty===pictures.settlement) throw Error("Stale camp stores");
  data.nations[0].food=data.nations[0].timber=500;
  stageCamp();
  for (const [k,x,y] of [["h",390,330],["l",270,480],["Z",270,185]]) {
    input(sim,"[1,2,3,4,5]");
    if(!sim.plot(k.charCodeAt(0),x,y,true)) throw Error("Cannot place "+k);
    advance(21);
  }
  capture("h","shelter");
  capture("l","cache");
  capture("Z","teaching","hearth");
  if(!sim.invest(own("Z").id,"~".charCodeAt(0))) throw Error("Cannot fund Firekeeping");
  advance(13);
  capture("l","smoking","smoker");
  capture("v","stocked","hearth");
  if(!sim.act("u".charCodeAt(0),own("v").id)) throw Error("Cannot settle");
  read();
  capture("v","town","smoker");
  if(!sim.act("0".charCodeAt(0),own("h").id)) throw Error("Cannot upgrade shelter");
  advance(20);
  capture("h","permanent");
  return pictures;
}

// Compare silhouettes on the same ground, without changing any game orders.
function evolutionStudy(){
  reset(true);
  const data=JSON.parse(output(sim,sim.save()));
  // Hold the upgrade fixed across each transition. Compare vertex positions
  // only, with the same seed, terrain, animation time and site coordinates.
  const prior=new Map();
  let comparisons=0;
  const start=state;
  try {
    for(let age=0;age<=13;age++) {
      data.nations[0].age=age;
      data.nations[0].keep=100+5*age;
      state=snapshotOf(stage({version:saveVersion,game:JSON.stringify(data)}));
      const site=state.sites[0];
      state.sites=[];
      for(const {key:kind,name} of state.build) {
        // -1 denotes the original building. The first retrofit has level zero.
        let levels="vY@".includes(kind) ? [-1] : [-1,0];
        if(!age && "w3".includes(kind) || kind==="Z" && age<5) levels=[-1];
        if(atlas.electric[kind]) levels=atlas.electric[kind].flatMap((t,i)=>t.age<=age ? [i-1] : []);
        else if(kind==="t") levels=[-1,...atlas.towerTiers.flatMap((t,i)=>atlas.ages.findIndex(a=>a.name===t.age)<=age ? [i] : [])];
        else if("23".includes(kind)) levels=Array.from({length:age+2},(_,i)=>i-1);
        else if("hI1[]W".includes(kind)) {
          const stages={h:[0,4,6,9,11,12,13],I:[5,7,11,12],1:[1,4,8,11,13],"[":[7,7,8,10],"]":[10,11,11,12],W:[13,13,13]};
          levels=[-1,...stages[kind].flatMap((a,i)=>a<=age ? [i] : [])];
        }
        for(const n of levels) {
          const b={...site,kind,id:800,side:0,x:360,y:330,work:100,remaining:240,level:Math.max(0,n),improved:n>=0,hp:100,max:100};
          const m=new Mesh();
          edifice(m,b,age,1,new Mesh(),[]);
          if(!m.vertices.length || !m.vertices.every(Number.isFinite)) throw Error("Invalid "+name);
          const shape=JSON.stringify(m.vertices.filter((v,j)=>j%stride<3).map(v=>Math.round(v*100)));
          const key=kind+"/"+n;
          if(prior.has(key)) {
            comparisons++;
            if(prior.get(key)===shape) throw Error("Unchanged "+name+" tier "+(n+1)+" entering "+atlas.ages[age].name);
          }
          prior.set(key,shape);
        }
      }
    }
    return comparisons;
  }finally{state=start}
}

// Compare inherited architecture at identical coordinates. Read both catalogs
// from playable saves so late-only machinery never needs a fictional early model.
function buildingStudy() {
  reset(true);
  const start=state;
  const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
  const data=JSON.parse(output(sim,sim.save()));
  const keys=[...new Set(catalogs.join(""))];
  canvas.width=9*206;
  canvas.height=Math.ceil(keys.length/9)*210;
  ctx.fillStyle="#16201e";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#e9dab2";
  ctx.font="bold 14px sans-serif";
  const inherited=new Map();
  try {
    for(const age of [5,13]) {
      data.nations[0].age=age;
      data.nations[0].keep=100+5*age;
      const base=snapshotOf(stage({version:saveVersion,game:JSON.stringify(data)}));
      for(const [i,kind] of keys.entries()) {
        const entry=base.build.find(a=>a.key===kind);
        if(!entry && age===5) continue;
        if(!entry) throw Error("Missing catalog entry "+kind);
        const b={...base.sites[0],kind,id:800,side:0,x:360,y:330,work:100,remaining:240,
          level:0,improved:false,hp:100,max:100};
        state={...base,workers:[],units:[],resources:[],sites:[b],info:{...base.info,weather:null}};
        function shape(improved,level) {
          const m=new Mesh();
          edifice(m,{...b,improved,level},age,1,new Mesh(),[]);
          if(!m.vertices.length || !m.vertices.every(Number.isFinite)) throw Error("Invalid "+entry.name);
          return JSON.stringify(m.vertices.filter((v,j)=>j%stride<3));
        }
        const model=shape(false,0);
        if(age===5) {
          inherited.set(kind,model);
          continue;
        }
        if(inherited.get(kind)===model) throw Error("Unchanged Feudal model for "+entry.name);
        for(let n=1;n<(atlas.electric[kind]?.length||0);n++) shape(true,n-1);
        cx=360;cy=308;zoom=3.5;camera();scene(1);
        const x=i%9*206, y=Math.floor(i/9)*210;
        ctx.drawImage(world,innerWidth/2-100,(innerHeight-74)/2-88,200,176,x+3,y+3,200,176);
        ctx.fillText(entry.name,x+9,y+199,188);
      }
    }
    return canvas.toDataURL();
  } finally {
    state=start;
  }
}

// A matched field-scale row keeps visual changes across ages easy to compare.
// Use the same captures as the interactive workwear and district studies.
async function epochPlate(rows) {
  const canvas=document.createElement("canvas");
  canvas.width=1660;
  canvas.height=rows.length*194+50;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#14201f";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#e8d6ad";
  ctx.font="bold 17px sans-serif";
  const columns=[[190,"Citizen and Engineer"],[472,"Civic center and workshop"],[868,"Barracks and housing"],[1264,"Local industry and services"]];
  ctx.fillText("Epoch",15,30);
  for(const [x,name] of columns) ctx.fillText(name,x,30);
  for(const [i,{name,images}] of rows.entries()) {
    const y=50+i*194;
    ctx.fillText(name,15,y+95,164);
    for(const [col,url] of images.entries()) {
      const img=new Image();
      img.src=url;
      await img.decode();
      ctx.drawImage(img,columns[col][0],y,col ? 387 : 273,182);
    }
  }
  return canvas.toDataURL("image/jpeg",.94);
}

function districtStudy(periods) {
  reset(true);
  // The staged harbor lies outside the opening scout radius.
  const exploration=vision;
  vision=null;
  const base=state, images={};
  const canvas=document.createElement("canvas");
  canvas.width=920;
  canvas.height=420;
  const overview=document.createElement("canvas");
  overview.width=7*260;
  overview.height=2*274;
  const training=document.createElement("canvas");
  training.width=5*406;
  training.height=2*265;
  const academy=training.getContext("2d");
  academy.fillStyle="#16201e";
  academy.fillRect(0,0,training.width,training.height);
  academy.fillStyle="#e9dab2";
  academy.font="bold 15px sans-serif";
  const defenses=document.createElement("canvas");
  defenses.width=4*410;
  defenses.height=4*272;
  const border=defenses.getContext("2d");
  border.fillStyle="#16201e";
  border.fillRect(0,0,defenses.width,defenses.height);
  border.font="bold 15px sans-serif";
  border.fillStyle="#e9dab2";
  const plate=overview.getContext("2d");
  plate.fillStyle="#16201e";
  plate.fillRect(0,0,overview.width,overview.height);
  plate.font="bold 16px sans-serif";
  plate.fillStyle="#e9dab2";
  const seen=new Set(), checked=new Set();
  try {
    for(let age=0;age<periods.length;age++) {
      const groups=age===0 ? [["civic","vw"],["defense","bh"]] : age>=11 ? [
        ["signals","TZ"],["engine","Nw"],["campus","¶¶"],["civic","vw"],["industry","OQ"],["marine","K["],
        ["defense","bh"],["sacred","mY"],["council","Al"],["schools","bb"],["service","DI"],["trade","y5"],["stone","45"],["homes","hh"],
        ...(age>=12 ? [["robotics","VT"]] : []),
        ...(age===13 ? [["launch","WW"],["skyline","hh"]] : []),
      ] : [["industry",age===10 ? "OQ" : "Ow"],["engine","Nw"],["defense","bh"],["sacred","mY"],["council","Al"],["trade","y5"],["stone","45"],["schools","bb"],["service","DI"],["civic","vw"],["arsenal","Jw"],["marine","K["],["homes","hh"]];
      if(age>=7) groups.push(["wards","II"]);
      if(age) groups.push(["sentries","t1"]);
      if(age>=4) groups.push(["training","DE"]);
      if([6,8,11,13].includes(age)) groups.push(["water","FP"],["riding","Eh"]);
      if(age>=12) groups.push(["laser","¬1"]);
      if(age>=2) groups.push(["forestry","Xw"]);
      if(age>=3) groups.push(["smelting","Cw"]);
      if(age>=12) groups.push(["automation","«V"]);
      if(age>=5) groups.push(["fort","HC"]);
      if(age>=11) groups.push(["arsenal","Jw"]);
      for(const [group,kinds] of groups) {
        for(const improved of [false,true]) {
          if(group==="wards" && !improved) continue;
          if(group==="laser" && improved && age<13) continue;
          if(group==="industry" && age<9) continue;
          if(group==="engine" && age<8) continue;
          if(group==="homes" && (age<4 || improved)) continue;
          if(group==="arsenal" && age<6 || group==="marine" && age<7) continue;
          if(group==="schools" && !improved || group==="service" && age===1) continue;
          const origin=group==="marine" ? bankEdge(330,-1)-101 : 360;
          const sites=Array.from(kinds,(kind,i)=>{
            let level=0, upgraded=improved && kind!=="Y";
            if(kind==="v") {
              level=Number(age>0)+Number(improved);
              upgraded=false;
            } else if((group==="sentries" || group==="laser" && kind==="1") && improved) {
              if(kind==="t") level=atlas.towerTiers.findLastIndex(t=>atlas.ages.findIndex(a=>a.name===t.age)<=age);
              else level=[4,8,11,13].filter(a=>age>=a).length;
            } else if(group==="wards") {
              level=i;
            } else if(group==="campus") {
              const tier=(improved ? Math.min(2,age-10) : 0)+i;
              level=Math.max(0,tier-1);
              upgraded=tier>0;
            } else if(group==="launch") {
              level=improved ? 1+i : 0;
              upgraded=improved || i===1;
            } else if(group==="skyline" || group==="homes") {
              level=group==="homes" ? i+Number(age>=6) : 3+2*Number(improved)+i;
              upgraded=true;
            }
            return {...base.sites[0],kind,id:800+i,side:0,marksmen:group==="schools" && i===1,
              x:origin+i*101,y:330,level,improved:upgraded,hp:100,max:100,work:100};
          });
          state={...base,workers:[],units:[],resources:[],sites,ages:[age,age],info:{...base.info,weather:null}};
          for(const b of sites) {
            const variant=[age,b.kind,b.level,b.improved,b.marksmen].join("/");
            if(checked.has(variant)) continue;
            checked.add(variant);
            // Use identical ground and seed. Ignore tint and material differences.
            function model(time,still=false,offline=false,producing=b.kind==="w" && !offline) {
              const mesh=new Mesh(), shade=new Mesh();
              mesh.stillBanners=still;
              mesh.vents=[];
              edifice(mesh,{...b,id:800,x:360,offline,producing},age,time,shade,[]);
              if(b.kind==="O" && (mesh.vents.length!==Number(!offline) ||
                !offline && mesh.vents[0][5]!=="coal")) throw Error("Incorrect mill exhaust");
              if(b.kind==="N") {
                const stacks=mesh.vents.filter(v=>v[5]==="coal");
                const steam=mesh.vents.filter(v=>v[5]==="steam");
                if(stacks.length!==(offline ? 0 : improved ? 2 : 1) || steam.length!==Number(!offline) ||
                  offline && mesh.vents.length || mesh.vents.some(v=>!v.slice(0,5).every(Number.isFinite)))
                  throw Error("Incorrect Engine House emissions");
              }
              if(!mesh.vertices.length || !shade.vertices.length || !mesh.vertices.every(Number.isFinite))
                throw Error("Missing yard or invalid model "+age+b.kind);
              return JSON.stringify(mesh.vertices.filter((v,i)=>i%stride<3).map(v=>Math.round(v*100)));
            }
            const shape=model(1);
            if(b.kind==="w" && model(1,false,false,false)!==model(2,false,false,false))
              throw Error("Unstaffed Workshop moving in "+age);
            if(b.kind==="T" || b.kind==="V" || b.kind==="«") {
              // Include the extremes of the sweep and the return stroke.
              const rate=b.kind==="T" ? .91 : b.kind==="«" ? 1.6 : 1.7;
              for(let i=0;i<=16;i++) model(i*Math.PI/(8*rate));
            }
            if("ym45XNOQK[TVW«".includes(b.kind) && model(1,false,true)!==model(2,false,true)) throw Error("Offline machinery moving "+b.kind);
            if(("ym45K[NOQTVW«".includes(b.kind) || b.kind==="X" && age>=3 || b.kind==="w" && age>0 && (age!==5 || improved)) && (shape===model(2) || model(1,true)!==model(2,true)))
              throw Error("Unexpected motion in "+age+b.kind);
            if(b.kind==="1" && b.level>=3 && (shape===model(2) || model(1,true)!==model(2,true) ||
               model(1,false,true)!==model(2,false,true))) throw Error("Unexpected sentinel sweep");
            if(seen.has(shape)) throw Error("Indistinguishable building "+age+b.kind+" upgraded="+improved);
            seen.add(shape);
          }
          if(group==="training" && improved) {
            cx=origin+50;cy=311;zoom=4;camera();scene(1);
            const x=406*((age-4)%5), y=265*Math.floor((age-4)/5);
            academy.drawImage(world,innerWidth/2-200,(innerHeight-74)/2-112,400,224,x+3,y+3,400,224);
            academy.fillText(atlas.ages[age].name,x+12,y+250);
          }
          if(group==="sentries" && improved || group==="laser") {
            cx=origin+50;cy=294;zoom=4;camera();scene(1);
            const slot=group==="laser" ? age+1+Number(improved) : age-1;
            const x=410*(slot%4), y=272*Math.floor(slot/4);
            border.drawImage(world,innerWidth/2-201,(innerHeight-74)/2-117,402,234,x+4,y+4,402,234);
            const label=group==="laser" ? atlas.electric["¬"][Number(improved)].name : atlas.towerTiers[sites[0].level].name;
            border.fillText(atlas.ages[age].name+"   /   "+label,x+12,y+260);
          }
          if(group==="civic" && improved) {
            cx=origin;cy=305;zoom=5.4;camera();scene(1);
            const x=260*(age%7), y=274*Math.floor(age/7);
            plate.drawImage(world,innerWidth/2-127,(innerHeight-74)/2-117,254,234,x+3,y+3,254,234);
            plate.fillText(String(age+1).padStart(2,"0")+"   "+atlas.ages[age].name,x+12,y+261);
          }
          for(const magnification of ["trade","civic","arsenal","marine","engine","industry","signals","robotics","campus","launch","skyline","wards"].includes(group) && improved ? [10,5] : [10]) {
            // Leave room for the signal mast and the foot of the Workshop at the same scale across epochs.
            cx=origin+50;
            cy=group==="civic" ? 290 : ["sentries","laser"].includes(group) ? 294 :
              ["launch","skyline"].includes(group) ? 303 : group==="engine" ? 300 : 315;
            zoom=group==="civic" && magnification===10 ? 8.2 : magnification;
            camera();scene(1);
            canvas.getContext("2d").drawImage(world,460-innerWidth/2,210-(innerHeight-74)/2);
            images[periods[age]+"-"+group+(improved?"-upgraded":"")+(zoom===5?"-field":"")]=canvas.toDataURL();
          }
        }
      }
    }
  } finally {state=base;vision=exploration;}
  images["training-progression"]=training.toDataURL();
  images["defense-progression"]=defenses.toDataURL();
  images["civic-progression"]=overview.toDataURL();
  return images;
}

function craftStudy() {
  reset(true);
  started=false;
  const data=JSON.parse(output(sim,sim.save()));
  data.truces=[2,1,0,0];
  data.nations[0].food=data.nations[0].timber=2200;
  data.nations[0].ledger.stone=16;
  sim=stage({version:saveVersion,game:JSON.stringify(data)});
  read();
  const site=k=>state.sites.find(b=>!b.side && b.kind===k && b.work===100);
  const advance=n=>{
    for(let i=0;i<n;i++) sim.command(0);
    read();
  };
  const build=(k,x,y)=>{
    input(sim,"[1,2,3,4,5]");
    if(![[x,y],[512,320],[516,137],[575,455],[300,567],[132,465],[605,232],[335,78],[88,139],[120,325]].some(([a,d])=>sim.plot(k.charCodeAt(0),a,d,true))) throw Error("Cannot build "+k);
    advance(23);
    if(!site(k)) throw Error("Unfinished "+k);
  };
  const act=(kind,k)=>{
    if(!sim.act(k.charCodeAt(0),site(kind).id)) throw Error("Cannot order "+k+" at "+kind);
    read();
  };
  const study=k=>{
    if(!sim.invest(site("Z").id,k.charCodeAt(0))) throw Error("Cannot study "+k);
    advance(13);
    for(let i=0;i<24 && state.info.program?.project;i++) advance(1);
    if(!site("w").craft.trained) throw Error("Missing technique "+k+JSON.stringify([state.info.program?.project, state.time, state.result, site("w").craft]));
  };
  const images={};
  const shot=(kind,key,t=0)=>{
    const b=site(kind);
    zoom=kind==="v" ? 8 : 14;
    cx=b.x;
    cy=b.y-9;
    camera();
    // Compare the same yard in clear weather throughout the trial.
    const real=state;
    // Stage the active yard for motion comparisons without spending the
    // stone reserved for the flint upgrade on a training order.
    const sites=real.sites.map(site=>site===b && (kind==="w" || kind==="b") ? {...site,producing:true} : site);
    state={...real,sites,info:{...real.info,weather:null}};
    try { scene(t); } finally { state=real; }
    const canvas=document.createElement("canvas");
    canvas.width=536;
    canvas.height=372;
    canvas.getContext("2d").drawImage(world,268-innerWidth/2,186-(innerHeight-74)/2);
    images[key]=canvas.toDataURL();
  };
  build("w",390,330);
  build("b",270,480);
  build("Z",270,185);
  const clock=(24*Math.PI-site("w").id*1.37)/3.28;
  shot("b","hides",.5);
  shot("b","scraping",1.25);
  shot("w","stone",clock);
  shot("w","raised",clock+Math.PI/3.28);
  shot("w","shaping",clock+Math.PI*6.4/3.28);
  if (images.stone===images.raised || images.raised===images.shaping || images.hides===images.scraping)
    throw Error("Unmoving craft yard");
  if (site("w").craft.flint || site("w").craft.trained) throw Error("Early tools");
  act("w","5");
  if (!site("w").craft.flint || state.stocks[2]!==0) throw Error("Missing flint");
  shot("w","flint",clock);
  if(images.flint===images.stone) throw Error("Unchanged flint bench");
  study("n");
  shot("w","hafting",clock);
  build("h",110,330);
  act("v","u");
  act("v","e");
  advance(46);
  if(state.ages[0]!==1 || site("w").craft.trained) throw Error("Copper transition");
  shot("w","copper");
  shot("v","copper-town");
  build("m",126,465);
  build("t",530,330);
  act("v","u");
  study("r");
  // Alloying is the Copper Age technology required alongside unit research.
  study("±");
  if(!site("w").craft.alloy) throw Error("Missing Alloying before Bronze Age");
  shot("v","capitol");
  shot("w","copper-tools");
  act("v","e");
  advance(76);
  if(state.ages[0]!==2 || site("w").craft.trained) throw Error("Bronze transition");
  shot("w","bronze",1.1);
  build("D",510,160);
  study("S");
  shot("w","casting",1.1);
  if (images.bronze===images.casting || images.copper===images["copper-tools"])
    throw Error("Missing workshop progression");
  shot("Z","tablets");
  shot("v","city");
  const workshop=site("w");
  sim=stage({version:saveVersion,game:output(sim,sim.save())});
  read();
  if(site("w").id!==workshop.id || !site("w").craft.trained || !site("w").craft.flint)
    throw Error("Lost workshop knowledge on reload");
  return images;
}

function captureHunt() {
  reset(true);
  started = false;
  const herd = () => state.resources.find(n => n.id === 1);
  const home = herd().x, food = state.food;
  input(sim,"[1]");
  if (!sim.issue(home,herd().y)) throw Error("Hunt order failed");
  const frames = {};
  const canvas = document.createElement("canvas");
  canvas.width = 536;
  canvas.height = 346;
  for (let i=0; i<300; i++) {
    sim.command(1);
    read();
    const u = state.workers.find(w => w.id === 1);
    const pose = citizenPose(u,null,i);
    if (state.food > food) {
      if (state.food-food !== 16 || herd().remaining !== 284 || !frames.flight || !frames.strike || !frames.dressing)
        throw Error("Incomplete hunt " + Object.keys(frames));
      return frames;
    }
    if(u.huntProgress!=null && visibleHunt(herd(),[u]).hunters[0]?.id!==u.id)
      throw Error("Hunter has no visible target");
    if(u.huntProgress!=null && (u.workPoint?.[0]!==herd().x || u.workPoint[1]!==herd().y))
      throw Error("Hunter lost the assigned herd");
    const shot = u.huntProgress === 4 ? "strike" : u.huntProgress === 8 ? "dressing" :
      herd().x !== home && u.route.length && !u.load ? "flight" : null;
    if (!shot || frames[shot]) continue;
    if ((shot === "strike" && pose.clip !== "chop") || (shot === "dressing" && pose.clip !== "gather"))
      throw Error("Incorrect hunt pose " + pose.clip);
    zoom = shot === "flight" ? 6 : 13;
    cx = shot === "flight" ? herd().x : u.x;
    cy = (shot === "flight" ? herd().y : u.y)-10;
    camera();
    scene(0);
    canvas.getContext("2d").drawImage(world,-260,-148);
    frames[shot] = canvas.toDataURL();
  }
  throw Error("Hunter did not return");
}

function capture(job) {
  reset(true);
  started = false;
  const goods = ["food", "timber", "stone", "ore", "gold"];
  const index = goods.indexOf(job);
  const initial = state.stocks[index];
  const node = state.resources.find((n) => n.kind === job);
  const citizen = () => state.workers.find((u) => u.id === 1);
  const site = () => state.sites.find((b) => !b.side && b.kind === "w");
  input(sim, "[1]");
  const ok = node ? sim.issue(node.x, node.y) : sim.plot("w".charCodeAt(0), 390, 330, true);
  if (!ok || !renderer || !citizenRig) throw Error("Unable to start " + job);
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  const frames = [], changes = [];
  let old, amount, arrival;
  for (let i = 0; i < 250; i++) {
    sim.command(1);
    read();
    const u = citizen();
    if (u.route.length) {
      const goal = u.load ? state.sites.find(b => b.id === u.destination?.site) : node ?? site();
      const [x, y] = displayRoute(u).at(-1);
      if (!goal || (inSight(goal.x, goal.y) && (x !== goal.x || y !== goal.y)))
        throw Error("Wrong route marker during " + u.job);
    }
    const pose = citizenPose(u, old, i);
    if (!pose.clip) throw Error("Lost Citizen rig during " + u.job);
    if(pose.clip==="mine" || pose.clip==="gather" && job==="food"){
      if(u.workPoint?.[0]!==node.x || u.workPoint[1]!==node.y ||
         Math.abs(pose.heading-Math.atan2((node.y-u.y)/.62,node.x-u.x))>.001)
        throw Error("Lost the assigned "+job+" deposit");
    }
    if (old?.clip !== pose.clip) {
      if (old && pose.transition?.clip !== old.clip) throw Error("Missing transition from " + old.clip);
      changes.push(pose.clip);
    }
    old = pose;
    if (pose.clip !== "walk" && arrival === undefined) arrival = i;
    if (u.load) {
      if (u.load.resource !== job || pose.tool !== "Basket") throw Error("Incorrect cargo");
      amount = u.load.amount;
    }
    if (node && state.stocks[index] > initial) break;
    const near = Math.hypot(u.x - (node?.x ?? 390), u.y - (node?.y ?? 330)) < 78;
    if (near && (!node || arrival === undefined || i - arrival < 22)) {
      zoom = 12;
      cx = u.x;
      cy = u.y - 12;
      camera();
      scene(i / 5);
      ctx.drawImage(world, -288, -163);
      const image = canvas.toDataURL("image/jpeg", 0.88);
      frames.push({ tick: i, clip: pose.clip, tool: pose.tool, image });
    }
    if (!node && site().work === 100 && i > pose.since + 3) break;
  }
  return { job, changes, frames, amount, result: node ? state.stocks[index] - initial : site().work };
}

function bridgeMaintenance() {
  reset(true);
  started=false;
  const save=JSON.parse(output(sim,sim.save()));
  const worker=save.workers.find(w=>w.id===1);
  const [[x,y],mid]=atlas.river.decks[0];
  worker.engineer=true;
  worker.walk.pos=[x-10,y];
  save.crossings[0]=4;
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  vision=null;
  const canvas=document.createElement("canvas"),frames=[];
  canvas.width=480;
  canvas.height=320;
  const ctx=canvas.getContext("2d");
  let old;
  for (let tick=0;tick<=23;tick++) {
    if (tick) sim.command(1);
    read();
    const u=state.workers.find(w=>w.id===worker.id);
    const pose=citizenPose(u,old,tick);
    const working=tick<20;
    if (state.crossings[0]!==4-2*Math.min(2,Math.floor(tick/10)) ||
        pose.clip!==(working ? "build" : "idle") ||
        (working && (u.job!=="Maintaining bridge" || u.workPoint[0]!==mid[0] || pose.heading!==Math.atan2((mid[1]-u.y)/.62,mid[0]-u.x))))
      throw Error("Bridge maintenance at tick "+tick);
    old=pose;
    zoom=15;
    cx=x-4;
    cy=y-14;
    elapsed=0;
    camera();
    scene(tick/5);
    ctx.drawImage(world,-288,-163);
    frames.push({tick,clip:pose.clip,tool:working ? "Banded mallet" : "Hammer",image:canvas.toDataURL("image/webp",.93)});
  }
  return {job:"bridge",frames,result:state.crossings[0]};
}

// Staged comparison. Hold the camera, worker IDs and daylight constant.
const workwearStudy=require("./workwear.cjs");

function stanceStudy(){
  let slide=0,drift=0;
  const mesh=new Mesh();
  for(const k of [-.018,0,.018]){
    const marks=new Map();
    for(let n=0;n<=32;n++){
      const d=42*n/32, a=k*d;
      const x=310+(k?Math.sin(a)/k:d), y=412+.62*(k?(1-Math.cos(a))/k:0);
      mesh.place(x,y,a,1,walkingHeight(x,y));
      for(const s of [-1,1])for(const q of [-1,1]){
        const cycle=n*Math.PI/16;
        const {hoof}=horseLeg(mesh,cycle,1,s,q,saddleRise(cycle,1),true,k);
        const [px,py,z]=mesh.point(hoof);
        if((n+(s*q>0?0:16))%32>16)continue;
        if(Math.abs(z-1.24-walkingHeight(px,py))>.001)throw Error("Hoof missed slope");
        const key=s+","+q;
        if(n===0 || (n+(s*q>0?0:16))%32===0)marks.set(key,[px,py]);
        const [mx,my]=marks.get(key);
        slide=Math.max(slide,Math.hypot(mx-px,(my-py)/.62));
      }
    }
  }
  if(slide>.001)throw Error("Hoof slipped on bend "+slide);
  for(const rig of Object.values(citizenRig)){
    const stream=citizenStream(rig);
    for(const clip of ["walk","carry"]){
      const marks=[];
      for(let n=0;n<=16;n++){
        const x=310+n*(clip==="walk"?23:19)/16, y=412;
        const pose={kind:"c",side:0,era:5,x,y,clip,id:1,tick:n,cycle:Math.PI*(n/8+.5),heading:0};
        stream.count=0;
        drawCitizen(mesh,stream,pose,0x554433,0xbe8877);
        for(const [j,{sole}] of stream.boots.entries()){
          if(!sole.length)throw Error("Missing sole");
          const mean=i=>sole.reduce((v,b)=>v+stream.points[b+i],0)/sole.length;
          const px=mean(0),py=mean(1);
          const height=Math.min(...sole.map(i=>stream.points[i+2]))-walkingHeight(px,py);
          if(height>.08){marks[j]=null;continue}
          if(height<-.01)throw Error("Buried boot");
          marks[j]??=px;
          drift=Math.max(drift,Math.abs(px-marks[j]));
        }
      }
    }
  }
  if(drift>.6)throw Error("Sliding boot "+drift);
  // Hold the pose and camera still. Only local rain should change the load.
  const before=state.info.weather;
  try{
    const cargo=(kind,edge)=>{
      const front={kind,edge,duration:20,velocity:40};
      state.info.weather=[front,front];
      const m=new Mesh(), colors=[];
      const face=m.face.bind(m);
      m.face=(a,b,c,color)=>{colors.push(color);face(a,b,c,color)};
      drawCitizen(m,citizenStream(citizenRig.field),{kind:"c",side:0,era:5,x:310,y:412,id:1,
        clip:"carry",tick:2,cycle:0,heading:0,tool:"Bundle",load:{resource:"timber"}},0x554433,0xbe8877);
      if(!m.vertices.every(Number.isFinite))throw Error("Invalid wet bundle");
      return colors;
    };
    const dry=cargo("Wind",500),wet=cargo("Rain",500);
    if(!wet.includes(0xffd791) || !wet.includes(0xeabe7e) || !wet.includes(0x442f24) ||
       dry.join()!==cargo("Rain",200).join() || dry.join()!==cargo("Rain",1200).join())
      throw Error("Timber finish outside local rain or missing wet end grain");
  }finally{state.info.weather=before}
  return {slide,drift};
}

async function run() {
  const browser = await chromium.launch({ args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1056, height: 720 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "5");
    await page.fill("#mapSeed", "4122077388");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    console.log("Stance",await page.evaluate(stanceStudy));
    await page.evaluate(() => {
      for (const action of ["chop", "mine", "build"]) {
        const period = action === "build" ? 7 : 9;
        const sample = (p) => workStroke(action, p * period);
        if (sample(1/3) > 1e-6 || sample(2/3) < .999 || sample(.71) !== 1 ||
            Math.abs(sample(1 - 1e-6) - sample(0)) > .0001)
          throw Error("Discontinuous swing or lost impact for " + action);
      }
      const cartGeometry=(resource,amount,cycle)=>{
        const m=new Mesh(), z=walkingHeight(390,330);
        m.place(390,330,.4,1,z);
        pushCart(m,{load:{resource,amount},cycle},5,[0,0,25]);
        if(m.z!==z || m.roll || !m.vertices.length || !m.vertices.every(Number.isFinite))
          throw Error("Cart corrupted the actor transform or geometry");
        return m.vertices;
      };
      for(const resource of ["timber","food"]){
        const full=cartGeometry(resource,24,0), rotated=cartGeometry(resource,24,1);
        if(full.length<=cartGeometry(resource,8,0).length ||
           full.every((v,i)=>v===rotated[i]))
          throw Error("Static cart or missing cargo for "+resource);
      }
      // Rebuilding visible resources after fog changes must preserve the
      // geometry of each site and leave the terrain generator untouched.
      const initialSeed = seed;
      for (const kind of ["timber", "food", "ore", "gold", "stone"]) {
        const node = state.resources.find((n) => n.kind === kind);
        const a = new Mesh(), b = new Mesh();
        deposit(a, node);
        deposit(b, node);
        if (!a.vertices.length || a.vertices.length !== b.vertices.length ||
            a.vertices.some((v, i) => !Number.isFinite(v) || v !== b.vertices[i]) || seed !== initialSeed)
          throw Error("Unstable resource mesh for " + kind);
      }
      const worker = { kind: "c", side: 0, era: 5, id: 1, x: 0, y: 0, job: "Building" };
      for (const change of [{ kind: "v" }]) {
        const other = { ...worker, ...change };
        if (citizenPose(other, null, 0) !== other) throw Error("Unexpected Citizen animation");
      }
      for (let era=0;era<atlas.ages.length;era++) {
        const moves=[
          ["Idle","idle","Axe"],["Building","walk","Hammer",null,[[25,10]]],
          ["Building","build","Hammer"],["Cutting timber","chop","Axe"],
          ["Idle","carry","Bundle","timber"],["Gathering food","gather",null],
          ["Mining gold","mine","Pick"],["Idle","carry","Basket","gold"],
          ["Repairing","build","Hammer"],["Retrofitting","build","Hammer"]
        ];
        let old;
        const streams=Object.values(citizenRig).map(citizenStream);
        for (const [i,[job,clip,tool,resource,route=[]]] of moves.entries()) {
          const u={...worker,job,era,route,idle:job==="Idle",load:resource ? {resource} : null};
          const pose=citizenPose(u,old,i*10);
          if (pose.clip!==clip || pose.tool!==tool || (old && old.clip!==clip && pose.transition?.clip!==old.clip))
            throw Error("Citizen "+job+" epoch "+era+" missing "+clip);
          for (const stream of streams) for (const offset of [1,6]) {
            const m=new Mesh();
            stream.count=stream.shadow.length=stream.offsets.length=0;
            actor(m,{...pose,tick:i*10+offset},0,false,stream);
            if (stream.count!==1 || !m.vertices.every(Number.isFinite) ||
                !stream.data.subarray(0,stream.size*stride).every(Number.isFinite))
              throw Error("Invalid Citizen "+clip+" epoch "+era);
          }
          old=pose;
        }
        for (const job of ["Building","Repairing","Retrofitting","Deploying bridge","Maintaining bridge"]) {
          const u={...worker,engineer:true,era,job,workPoint:[0,15]};
          const walk=citizenPose({...u,route:[[0,5]]},null,0);
          const work=citizenPose(u,walk,1);
          if (walk.clip!=="walk" || work.clip!=="build" || work.heading!==Math.PI/2 ||
              work.transition?.clip!=="walk") throw Error("Engineer "+job+" epoch "+era);

          for (const rig of Object.values(citizenRig)) {
            const stream=citizenStream(rig);
            for (const tick of [1,2,3,5,7]) {
              stream.count=0;
              const m=new Mesh();
              actor(m,{...work,kind:"9",tick},0,false,stream);
              if (stream.count!==1 || !m.vertices.length || !m.vertices.every(Number.isFinite) ||
                  !stream.data.subarray(0,stream.size*stride).every(Number.isFinite))
                throw Error("Invalid Engineer "+job+" at "+tick);
            }
          }
        }
      }
      for (const rig of Object.values(citizenRig)) {
        const pick=rig.clips.mine.at(-1)[1];
        if(!pick.some((v,i)=>i%3===0 && Math.hypot(v/64-15.3,pick[i+1]/64-.7,pick[i+2]/64-8.1)<.3))
          throw Error("Pick misses the slab");
        const sockets=rig.clips.build.at(-1).at(-1).map(n=>n/64);
        const [x,y,z]=sockets.slice(9);
        const dx=(x-sockets[6])/8, dz=(z-sockets[8])/8;
        if (sockets.length!==15 || Math.hypot(x+3.25*dz-19.5,y-3.34,z-3.25*dx-14.15)>.18)
          throw Error("Mallet misses the brace");
      }
      for(const [x,y] of [[21,25],[-21,25],[21,-25],[-21,-25],[38,0],[-38,0]]){
        const picker=citizenPose({...worker,x,y,job:"Gathering food",workPoint:[0,0]},null,0);
        const frame=new Mesh();
        frame.place(x,y,picker.heading);
        for(const rig of Object.values(citizenRig)){
          const sample=citizenSample(rig,picker,4.5);
          const [u,v,h]=frame.point([sample(1,0)/64+8.3,2.2,sample(1,2)/64-5.94]);
          if(!berryTips.some(([a,b])=>Math.hypot(u-a,v/.62-b,h-9.3)<.4))
            throw Error("Hand misses the berry shoot");
        }
      }
      const impact=age=>{
        const mesh=new Mesh();
        breakingRock(mesh,{job:"Quarrying stone",tick:age,since:0});
        if(!mesh.vertices.every(Number.isFinite)) throw Error("Invalid stone fragments");
        return mesh.vertices.length;
      };
      if(impact(5)!==impact(9) || impact(7)<=impact(5)) throw Error("Mistimed pick strike");
      const sites = state.sites;
      try {
        const finished = { side: 0, work: 100, hp: 100, max: 100, x: 1, y: 0 };
        for (const [job, target] of [["Building", { work: 20 }], ["Repairing", { hp: 80 }],
          ["Retrofitting", { offline: true }]]) {
          state.sites = [finished, { ...finished, ...target, x: 0, y: 12 }];
          const pose = citizenPose({ ...worker, job }, null, 0);
          const switched=citizenPose({...worker,job,workPoint:[-18,0]},pose,1);
          if(switched.heading!==Math.PI) throw Error("Stale hammer target for "+job);
          if (pose.heading !== Math.PI / 2 || pose.tool !== "Hammer") throw Error("Wrong target for " + job);
        }
      } finally {
        state.sites = sites;
      }
    });
    await page.evaluate(()=>{
      reset(true);
      started=false;
      const save=JSON.parse(output(sim,sim.save()));
      save.nations[0].keep-=8;
      sim=stage({version:saveVersion,game:JSON.stringify(save)});
      read();
      const hall=()=>state.sites.find(b=>b.kind==="v" && !b.side);
      const start=hall().hp;
      input(sim,"[1]");
      if(!sim.issue(hall().x,hall().y)) throw Error("Repair order rejected");
      let worked=false;
      for(let i=0;i<150;i++){
        sim.command(1);
        read();
        const u=state.workers.find(w=>w.id===1), b=hall();
        if(u.job==="Repairing" && !u.route.length){
          if(u.workPoint?.[0]!==b.x || u.workPoint[1]!==b.y || u.engineer)
            throw Error("Citizen lost the repair target");
          worked ||= b.repairing;
        }
        if(worked && b.hp===b.max && b.hp>start && !b.repairing && u.job!=="Repairing") return;
      }
      throw Error("Citizen did not repair the hall");
    });
    const dir = "target/art";
    await fs.mkdir(dir, { recursive: true });
    const harvest = await page.evaluate(() => {
      started = false;
      const kinds = ["timber", "food", "stone", "ore", "gold"];
      const original = state;
      const sheet = document.createElement("canvas");
      sheet.width = 1120;
      sheet.height = 930;
      const ctx = sheet.getContext("2d");
      ctx.fillStyle = "#182624";
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      ctx.font = "17px system-ui";
      ctx.fillStyle = "#edd5a6";
      const deposits = kinds.map((kind, i) => {
        const node = original.resources.find(n => n.kind === kind);
        ctx.fillText(node.name, 12, 130 + 175 * i, 112);
        for (const far of [true, false]) {
          let size = 0, seam = [];
          for (let stage = 0; stage <= 4; stage++) {
            const remaining = stage * node.max / 4;
            const mesh = new Mesh();
            deposit(mesh, {...node, remaining}, far);
            if (harvestStage(remaining, node.max) !== stage ||
                (stage < 4 && harvestStage(remaining + 1, node.max) !== stage + 1) ||
                (stage ? mesh.vertices.length <= size : mesh.vertices.length !== 0))
              throw Error("Incorrect depletion for " + kind + " at " + remaining);
            if(stage && ["stone","ore","gold"].includes(kind)){
              const floor=mesh.vertices.findIndex((v,i)=>i%stride===6 && v===37);
              if(floor<stride || seam.some((v,i)=>mesh.vertices[i]!==v))
                throw Error("Surviving rock moved at "+kind+" "+remaining);
              seam=mesh.vertices.slice(0,floor-6);
              // Downward-facing soil triangles turn the cleared edge black.
              const v=mesh.vertices;
              for(let i=floor-6;i<v.length && v[i+6]===37;i+=3*stride){
                const a=i+stride,b=a+stride;
                if((v[a]-v[i])*(v[b+1]-v[i+1])<=(v[b]-v[i])*(v[a+1]-v[i+1]))
                  throw Error("Inverted excavation floor at "+kind);
              }
            }
            size = mesh.vertices.length;
          }
        }
        return {...node, x: 240 + 83 * i, y: 320};
      });
      cx = 406;
      cy = 305;
      zoom = 2.35 * W / innerWidth;
      camera();
      for (let col = 0; col < 5; col++) {
        const share = 1 - col / 4;
        ctx.fillText(share * 100 + "%", 205 + 198 * col, 32);
        state = {...original, workers: [], units: [], sites: [],
          resources: share ? deposits.map(n => ({...n, remaining: n.max * share})) : []};
        const view = renderer.render(0);
        for (const [row, n] of deposits.entries()) {
          const left = innerWidth / 2 + (n.x - cx) * scale - 98;
          ctx.drawImage(view, left, (innerHeight - 74) / 2 - (row ? 67 : 96), 196, 173,
            125 + col * 198, 47 + row * 175, 196, 173);
        }
      }
      state = original;
      return sheet.toDataURL();
    });
    await fs.writeFile(dir + "/harvest.png", Buffer.from(harvest.split(",")[1], "base64"));
    const outfits=await page.evaluate(workwearStudy);
    assert.equal(outfits.frames.length,84);
    for(let i=0;i<84;i+=6){
      const row=outfits.frames.slice(i,i+6);
      assert.equal(new Set(row.map(f=>f.image)).size,6,row[0].epoch);
    }
    assert.equal(new Set(outfits.frames.filter((_,i)=>i%6===0).map(f=>f.image)).size,14);
    const bridge=await page.evaluate(bridgeMaintenance);
    const trials = [];
    for (const job of ["build", "food", "stone", "ore", "gold"]) {
      const trial = await page.evaluate(capture, job);
      const { frames, ...stats } = trial;
      console.log(stats);
      const work = job === "food" ? "gather" : job === "build" ? "build" : "mine";
      const contact = frames.filter((f) => f.clip === work)[work === "mine" ? 6 : 5];
      await fs.writeFile(dir + "/" + job + ".jpg", Buffer.from(contact.image.split(",")[1], "base64"));
      if (job === "build") {
        assert.deepEqual(stats.changes, ["walk", "build", "idle"]);
        assert.equal(stats.result, 100);
      } else {
        assert.deepEqual(stats.changes, ["walk", work, "carry", "walk"]);
        assert.ok(stats.amount > 0);
        assert.equal(stats.result, stats.amount);
      }
      trials.push(trial);
    }
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "0");
    await page.fill("#mapSeed", "4122077388");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    await page.evaluate(winterEncounter);
    const garden = await page.evaluate(firstYear);
    await fs.writeFile(dir + "/first-winter.png", Buffer.from(garden.plot.split(",")[1], "base64"));
    await fs.writeFile(dir + "/winter-hunt.png", Buffer.from(garden.wolves.split(",")[1], "base64"));
    const camp = await page.evaluate(campLife);
    for (const [shot, url] of Object.entries(camp))
      await fs.writeFile(dir + "/camp-" + shot + ".png", Buffer.from(url.split(",")[1], "base64"));
    console.log("Fixed-tier epoch comparisons",await page.evaluate(evolutionStudy));
    const audit=await page.evaluate(buildingStudy);
    await fs.writeFile(dir+"/building-audit.png",Buffer.from(audit.split(",")[1],"base64"));
    const periods=["prehistoric","copper","bronze","iron","classical","feudal","renaissance","sail","steam","industrial","motor","atomic","information","orbital"];
    // A full district export exceeds Node's single-string limit on the wire.
    const gallery=await page.evaluateHandle(districtStudy,periods);
    const districts={};
    try {
      const keys=await gallery.evaluate(images=>Object.keys(images));
      for(let i=0;i<keys.length;i+=16){
        const batch=await gallery.evaluate((images,names)=>names.map(name=>images[name]),keys.slice(i,i+16));
        for(const [j,url] of batch.entries()){
          const shot=keys[i+j];
          districts[shot]=url;
          await fs.writeFile(dir+"/district-"+shot+".png",Buffer.from(url.split(",")[1],"base64"));
        }
      }
    }finally{await gallery.dispose()}
    const workers=outfits.frames.filter((_,i)=>i%6===0);
    const focus=["civic","trade","stone","service","training","fort","arsenal","marine","engine","industry","industry","signals","robotics","launch"];
    const rows=periods.map((period,i)=>{
      const groups=["civic-upgraded","defense-upgraded",focus[i]+(i ? "-upgraded" : "")];
      return {name:workers[i].epoch,images:[workers[i].image,...groups.map(key=>districts[period+"-"+key])]};
    });
    for(const i of [0,1]) {
      const plate=await page.evaluate(epochPlate,rows.slice(i*7,i*7+7));
      await fs.writeFile(dir+"/epoch-review-"+(i+1)+".jpg",Buffer.from(plate.split(",")[1],"base64"));
    }
    const craft = await page.evaluate(craftStudy);
    for (const [shot, url] of Object.entries(craft))
      await fs.writeFile(dir + "/craft-" + shot + ".png", Buffer.from(url.split(",")[1],"base64"));
    const hunt = await page.evaluate(captureHunt);
    for (const [shot, url] of Object.entries(hunt))
      await fs.writeFile(dir + "/hunt-" + shot + ".png", Buffer.from(url.split(",")[1], "base64"));
    const opening = await page.evaluate(capture, "food");
    assert.deepEqual(opening.changes, ["walk", "gather", "carry", "walk"]);
    assert.ok(opening.amount > 0 && opening.result === opening.amount);
    trials.push(opening,bridge,outfits);
    const views = await page.evaluate(() => {
      reset(true);
      started = false;
      input(sim, "[1]");
      if (!sim.plot("h".charCodeAt(0), 390, 330, true)) throw Error("Cannot place opening home");
      for (let i = 0; i < 220; i++) sim.command(1);
      read();
      const images = {};
      for (const kind of ["v", "h"]) {
        const b = state.sites.find(site => !site.side && site.kind === kind);
        if (b?.work !== 100 || state.ages[0]) throw Error("Incomplete opening " + kind);
        for (const level of [0, 1]) {
          const model = new Mesh(), yard = new Mesh(), flags = [];
          edifice(model, {...b, level}, 0, 0, yard, flags);
          const hide = !level;
          const roof = model.vertices.some((v, i) => i % stride === 6 &&
            (hide ? v <= -4194304 : v > 4 && v < 4.5));
          if (!yard.vertices.length || flags.length !== 1 || model.vertices.length > buildingPages({...b,level},0) * buildingPageTriangles * 3 * stride || !roof)
            throw Error("Missing roof, entrance, banner or retained model for " + kind + " level " + level);
        }
        zoom = 11;
        cx = b.x;
        cy = b.y - 11;
        camera();
        scene(0);
        images[kind] = world.toDataURL();
      }
      zoom = 4;
      cx = 305;
      cy = 295;
      camera();
      scene(0);
      images.field = world.toDataURL();
      return images;
    });
    for (const [key, image] of Object.entries(views))
      await fs.writeFile(dir + "/opening-" + key + ".png", Buffer.from(image.split(",")[1], "base64"));
    // A staged volley isolates the swing and release from pathfinding.
    const frames = await page.evaluate(() => {
      started = false;
      const units = ["r", "n", "n"].map((kind, i) => ({
        id: 300 + i, x: [336, 398, 426][i], y: [340, 343, 346][i],
        side: i === 2 ? 1 : 0, kind, route: [], hp: 8, max: 8,
      }));
      const strikes = units.slice(0, 2).map(u => [[u.x, u.y], [426, 346],
        { id: u.id, weapon: u.kind === "n" ? "melee" : "stone", impact: 16 }]);
      state = { ...state, workers: [{...state.workers[0], x: 362, y: 366}], units, strikes, time: 1 };
      if (citizenPose(units[0], null, 10).clip !== "throw" || citizenPose(units[1], null, 10).clip !== "club")
        throw Error("Missing opening fighter");
      for (const rig of Object.values(citizenRig)) {
        for (const clip of ["club", "throw"]) {
          const samples = rig.clips[clip];
          if (JSON.stringify(samples[0]) !== JSON.stringify(samples.at(-1))) throw Error("Guard pose drift");
          if (clip === "throw") {
            const rock = samples[4][1];
            for (let axis = 0; axis < 3; axis++) {
              const values = rock.filter((_, j) => j % 3 === axis);
              const center = values.reduce((a, b) => a + b) / values.length / 64;
              if (Math.abs(center - rockRelease[axis]) > .45) throw Error("Stone release drift");
            }
          }
          if (samples.some(([body]) => body.length !== rig.ao.length * 3)) throw Error("Broken body topology");
        }
      }
      cx = 380;
      cy = 338;
      zoom = 12;
      camera();
      const canvas = document.createElement("canvas");
      canvas.width = 940;
      canvas.height = 440;
      const ctx = canvas.getContext("2d");
      return Array.from({length: 25}, (_, i) => {
        state = {...state, phase: Math.floor(i * .4)};
        elapsed = (i * .4 - state.phase) / 10;
        scene(i * .04);
        ctx.drawImage(world, -58, -96);
        return canvas.toDataURL("image/webp", .91);
      });
    });
    assert.notEqual(frames[4], frames[8]);
    const combat = dir + "/combat.html";
    const player = await fs.readFile("art/combat.html", "utf8");
    await fs.writeFile(combat, player.replace("/* frames */ []", () => JSON.stringify(frames)));
    await page.goto(pathToFileURL(combat).href);
    await page.click("button");
    await page.waitForFunction(() => Number(document.querySelector("input").value) > 4);
    await page.locator("input").press("End");
    await page.evaluate(() => document.querySelector("img").decode());
    assert.equal(await page.innerText("output"), "0.96 s");
    const file = dir + "/work.html";
    const template = await fs.readFile("art/work.html", "utf8");
    await fs.writeFile(file, template.replace("/* trials */ []", () => JSON.stringify(trials)));
    await page.goto(pathToFileURL(file).href);
    await page.click("#play");
    await page.waitForFunction(() => Number(document.querySelector("input").value) > 0);
    await page.click("#play");
    for (const [i, trial] of trials.entries()) {
      assert.ok(trial.frames.every((frame, j) => !j || frame.tick === trial.frames[j - 1].tick + 1));
      await page.locator("nav button").nth(i).click();
      await page.locator("input").press("End");
      await page.evaluate(() => document.querySelector("img").decode());
      assert.equal(await page.innerText("#action"), trial.job==="outfits" ? "Field view" : trial.job==="bridge" || !i ? "Resting" : "Carrying");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

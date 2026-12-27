// Offline handbook. Capture through the installed client, including its material
// library, ground shadows, epoch-specific costumes and GPU building meshes.
const fs=require("node:fs");
const {execFileSync}=require("node:child_process");
const {pathToFileURL}=require("node:url");
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const run=()=>execFileSync("cargo",["run","--locked","--features","balance","--example","manual"],{encoding:"utf8",maxBuffer:8e6});
const {pages,levels,academyAge}=JSON.parse(run());
const audit=process.argv.includes("--epoch-audit");
const cache=audit?"target/art/epoch-audit/":"target/manual/";
fs.mkdirSync(cache,{recursive:true});

function prepare(){
  reset(true);
  started=false;
  vision=null;
  selected=-1;
  elapsed=0;
  const regions=["Floodplain","Swamp","Volcano","Tundra","Plateau","Cave"].map((kind,i)=>({kind,pos:[1100+400*(i%3),360+500*Math.floor(i/3)]}));
  window.orig=state;
  state={...state,sites:[],workers:[],units:[],resources:[],strikes:[],info:{...state.info,regions,weather:null}};
  terrain=null;
  scene(1);
  if(!renderer)throw Error("WebGL is required for manual captures");
  window.emptyScene=state;
  const board=JSON.parse(output(sim,sim.research_board()));
  return {heritages:atlas.heritages,ages:atlas.ages.map((a,i)=>({...a,unlocks:unlocks(i)})),regions,unitRoles,
    details,heroes:Object.fromEntries([...atlas.heroes.keys].map(k=>[k,heroPower(k)])),
    research:[...board.choices.filter(t=>t.field||t.medical),...board.subsistence,...board.crafts,board.energy],
    version:document.getElementById("buildLabel").textContent};
}
function renderCards(batch){
  const base=window.emptyScene;
  const canvas=document.createElement("canvas");
  canvas.width=256;canvas.height=192;
  const ctx=canvas.getContext("2d");
  return batch.map(({u,age,index,type,point,stage})=>{
    const k=u.kind,site=type==="building",boat="òó÷ùúü·".includes(k),air="ôõöøûý".includes(k);
    const [x,y]=point || (boat?[720,345]:[360,330]);
    const big="RÅÇËÍÏÑÓÕ".includes(k);
    const mounted=type==="unit" && troopFor(k)?.form?.startsWith("horse");
    const size=site ? (k==="v" ? 1.55 : "1tWµ¬£".includes(k) ? 1.85 : 2.25)
      : boat||air ? 2.55 : big ? 3.05 : mounted ? 3.92 : "LÎÒ¿ÿ_".includes(k) ? 3.95 : 5.6;
    scale=u.zoom || size;
    cx=x;cy=y-(u.rise ?? (site ? 23 : mounted ? 21 : air ? 26 : boat ? 9 : 11));
    // Compare upgrades on one plot. Changing the site ID also changes roof and yard details.
    const id=u.captureId ?? (site ? 1500+k.codePointAt(0) : index+500);
    const item={...u,id,side:0,x,y,work:100,max:u.hp,remaining:u.stock,route:[],heading:.62};
    state={...base,time:18,phase:0,ages:[age,age]};
    if(site) state.sites=[{...item,craft:k==="w"?{cooperative:u.cooperative,...u.craft}:null}];
    if(type==="unit"){
      if(k==="c"||k==="9") state.workers=[{...orig.workers[0],...item,kind:"c",engineer:k==="9"}];
      else state.units=[item];
    }
    if(type==="node"){
      const resource=orig.resources.find(r=>r.kind===k&&r.herd===!!u.herd);
      if(!resource)throw Error(k);
      state.resources=[{...resource,x,y,wolves:u.wolf,remaining:resource.max*stage/100}];
    }
    if(u.wolf){
      // Frame the winter predator, with the edge of the herd for scale.
      state.time=100;
      state.resources[0]={...state.resources[0],id:1010,exposed:true,party:false,escort:false};
      cx=x-31;cy=y-8;scale=5.15;
    }
    if(type==="goat"){
      cx=x+17;cy=y+12;scale=5.65;
      state.sites=[{...item,kind:"f",level:0,hp:24,max:24,remaining:180,goats:true}];
    }
    if(type==="weather"){
      const front={kind:k,edge:x+520,velocity:40,duration:26,wind:18,sight:100,speed:100};
      state={...state,time:42,sites:[{...item,kind:"v",level:1,hp:100,max:100}],info:{...state.info,weather:[front,front]}};
    }
    if(type==="event"){
      state={...state,phase:4,info:{...state.info,outlook:{event:k,phase:"Active",remaining:30,zone:[x,y,180,180]}}};
    }
    if(type==="rift")state.info={...state.info,raiders:[{...item,swarm:k==="swarm"}]};
    const frame=renderer.render(1);
    ctx.drawImage(frame,0,0,336,252,0,0,256,192);
    if(["weather","event","rift"].includes(type)||k==="@"||k==="region"){
      const old=c;
      c=ctx;c.save();c.scale(256/336,256/336);
      const screen=c.getTransform();
      c.translate(168,126);c.scale(scale,scale);c.translate(-cx,-cy);
      if(k==="region")regionalAir();
      else if(type==="weather")drawWeather(screen);
      else if(type==="event")eventSurface(state.info.outlook);
      else drawRifts();
      c.restore();c=old;
    }
    return canvas.toDataURL("image/webp",.77).split(",")[1];
  });
}
// Exercise construction and damage with the same catalog as the guide.
// Keep the districts and sky fixed while comparing the actual model vertices.
function verifyStructures({age,groups}){
  state={...emptyScene,ages:[age,age]};
  const draws=new Map(), seen=new Map();
  for(const family of groups)for(const variant of family){
    const b={...variant,id:1500+variant.kind.codePointAt(0),side:0,x:360,y:330,
      work:100,max:variant.hp,remaining:variant.stock,queue:[],
      craft:variant.kind==="w"?{cooperative:variant.cooperative}:null};
    const draw=(stage,build)=>{
      const mesh=new Mesh(),shade=new Mesh();
      build(mesh,shade);
      if(!mesh.vertices.length || mesh.vertices.length%(stride*3) ||
         !mesh.vertices.every(Number.isFinite) || !shade.vertices.every(Number.isFinite))
        throw Error([age,b.name,stage,"malformed structure"].join(" "));
      draws.set(stage,(draws.get(stage)||0)+1);
      return mesh;
    };
    const body=draw("finished",(m,s)=>edifice(m,b,age,1,s));
    // Same character and branch, even when the local display name changes.
    const key=JSON.stringify([b.kind,b.level,b.improved,b.marksmen,b.cooperative,b.core]);
    if(seen.has(key))throw Error("Ambiguous building "+key);
    seen.set(key,body.vertices.length);
    draw("construction",(m,s)=>edifice(m,{...b,work:48},age,1,s));
    const damaged={...b,hp:Math.ceil(b.hp*.4)};
    draw("repair",m=>buildingWorks(m,damaged,age,1,true));
    draw("damage",(m,s)=>brokenStructure(m,damaged,age,1,s,2));
    draw("collapse",(m,s)=>brokenStructure(m,{...b,hp:0},age,1,s,4,.56));
    if(b.kind==="3"){
      state.workers=[{x:b.x,y:b.y,hp:10,side:0}];
      const open=draw("open",(m,s)=>edifice(m,b,age,1,s));
      if(open.vertices.every((v,i)=>v===body.vertices[i]))throw Error("Unmoving gate "+key);
      state.workers=[];
    }
  }
  return Object.fromEntries(draws);
}
async function main(){
  const browser=await chromium.launch({args:["--single-process","--in-process-gpu","--enable-unsafe-swiftshader"]});
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1152,height:800}});
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.goto(pathToFileURL("target/FlintAndFission.html").href);
    await p.click("#new");await p.selectOption("#mapSize","0");await p.fill("#mapSeed","34");
    await p.click("#replace");await p.waitForFunction(()=>!inMenu);
    await p.keyboard.press("j");
    await p.evaluate(()=>{paused=true;scene(1)});
    const screen=await p.screenshot({type:"jpeg",quality:88});
    await p.setViewportSize({width:336,height:326});
    const data=await p.evaluate(prepare);
    if(process.argv.includes("--structures")){
      const total={};
      for(const [age,page] of pages.entries()){
        const tally=await p.evaluate(verifyStructures,{age,groups:page.buildings});
        for(const [stage,n] of Object.entries(tally))total[stage]=(total[stage]||0)+n;
        console.log(data.ages[age].name,tally.finished);
      }
      console.log(total);
      assert.deepEqual(errors,[]);
      return;
    }
    for(const [age,page] of pages.entries())await p.evaluate(({groups,age})=>{
      state={...emptyScene,ages:[age,age]};
      for(const family of groups){
        for(const variant of family){
          const b={...variant,id:500,side:0,x:360,y:330,work:100,max:variant.hp};
          const model=remaining=>{
            const mesh=new Mesh();
            edifice(mesh,{...b,remaining},age);
            if(!mesh.vertices.length || !mesh.vertices.every(Number.isFinite))
              throw Error("Invalid model in epoch "+age+" for "+variant.name);
            return mesh.vertices.length;
          };
          const full=model(b.stock);
          if(age===5 && b.kind==="F"){
            let prior=full;
            for(const fraction of [.75,.5,.25,0]){
              const next=model(b.stock*fraction);
              if(next>=prior)throw Error("Missing catch stage for "+variant.name);
              prior=next;
            }
            const trays=harvest=>{
              const m=new Mesh();
              feudalJetty(m,finish.wood,!!b.improved,harvest);
              return m.vertices.length;
            };
            if(trays(4)<=trays(0))throw Error("Fish left on empty trays");
          }
        }
      }
    },{groups:page.buildings,age});
    const jobs=[];
    function add(u,type,age=0,extra={}){
      u.art=jobs.length;
      jobs.push({u,type,age,index:u.art,...extra});
    }
    for(const [age,part] of pages.entries()){
      for(const u of part.units)add(u,"unit",age);
      for(const b of part.buildings.flat())add(b,"building",age);
    }
    const world=[];
    const fish={name:"School of fish",kind:"fish",zoom:5.8,rise:0};
    world.push(fish);
    add(fish,"land",7,{point:[720,330]});
    function field(name,kind,zoom,rise,point,extra={}){
      const u={name,kind,zoom,rise,...extra};
      world.push(u);add(u,"land",0,{point});
    }
    for(const [name,kind,herd] of [["Deer","food",true],["Berry patch","food"],["Timber","timber"],["Stone quarry","stone"],["Iron mine","ore"],["Gold mine","gold"]]){
      for(const stage of [100,75,50,25,0]){
        const u={name,kind,herd:!!herd,stage,zoom:kind==="timber"?2.5:3.35,rise:kind==="timber"?18:5};
        world.push(u);add(u,"node",0,{stage});
      }
    }
    for(const u of [{name:"Wolves",kind:"food",herd:true,wolf:true,zoom:2.45},{name:"Goats",kind:"f",zoom:2.6}]){
      world.push(u);add(u,u.wolf?"node":"goat",0,{stage:100});
    }
    for(const r of data.regions)field(r.kind,"region",.96,0,r.pos);
    field("Grassland","land",1.6,0,[360,330]);
    field("Riverbank","land",1.6,0,[630,338]);
    field("River channel","land",1.9,0,[720,345]);
    field("Timber crossing","land",.93,0,[720,80]);
    for(const [kind,name] of [["swarm","Needle Choir drone"],["walker","Vesper siege walker"]]){
      const u={kind,name,zoom:5,hp:kind==="swarm"?26:72,attack:kind==="swarm"?4:10,range:165};
      world.push(u);add(u,"rift");
    }
    for(const kind of ["Rain","Fog","Wind","Snow","Meteorite"]){
      const u={name:kind,kind,zoom:kind==="Meteorite"?.91:1.35,rise:0};
      world.push(u);add(u,kind==="Meteorite"?"event":"weather",5);
    }
    for(const [age,part] of pages.entries()){
      for(const u of part.units.filter(u=>u.researchable)){
        const start=u.first<2?u.first:Math.max(academyAge,u.first);
        u.ranks=[u.art];
        for(let rank=2;rank<=levels.length;rank++){
          if(rank>=3 && (age<start || rank===4 && age<academyAge)) continue;
          const v={...u,rank};delete v.ranks;
          add(v,"unit",age);u.ranks.push(v.art);
        }
      }
    }
    data.previews=[];
    for(const [age,kind,flag] of [[0,"l","baskets"],[1,"w","alloy"],[2,"w","charcoal"]]){
      const base=pages[age].buildings.find(group=>group[0].kind===kind)[0];
      const study=data.ages[age].technology || "Basket weaving";
      const u={...base,age,study,base:base.art,baskets:flag==="baskets",craft:{[flag]:true}};
      add(u,"building",age);data.previews.push(u);
    }
    data.screen=screen.toString("base64");
    data.pages=pages;data.levels=levels;data.world=world;
    fs.writeFileSync(cache+"catalog.json",JSON.stringify(data));
    let captures=jobs;
    if(audit){
      const subjects=new Set(pages.flatMap(page=>page.buildings.flat().map(b=>b.art)
        .concat(page.units.filter(u=>!u.hero).map(u=>u.art))));
      captures=jobs.filter(j=>subjects.has(j.index)).map(j=>({...j,u:{...j.u,captureId:500+j.u.kind.codePointAt(0)+(j.type==="building"?1000:0)}}));
    }
    const n=captures.length;
    for(let i=0;i<n;i+=20){
      const batch=captures.slice(i,i+20);
      const images=await p.evaluate(renderCards,batch);
      images.forEach((image,j)=>fs.writeFileSync(cache+batch[j].index+".webp",Buffer.from(image,"base64")));
      if(i%200===0)console.log(i,n);
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(cache+"count",String(n));
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

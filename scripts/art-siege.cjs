// Live recruitment and movement, followed by controlled volleys at fixed zoom.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

function recruit() {
  reset(true);
  started = false;
  sim.godmode();
  input(sim, "[1]");
  if (!sim.plot("w".charCodeAt(0), 390, 330, true)) throw Error("Workshop placement");
  const advance = ticks => {
    for (let i = 0; i < ticks; i++) sim.command(1);
    read();
  };
  advance(200);
  const workshop = state.sites.find(b => b.kind === "w" && !b.side);
  if (!workshop || !sim.act("R".charCodeAt(0), workshop.id)) throw Error("Ram recruitment");
  advance(130);
  const ram = () => state.units.find(u => u.kind === "R" && !u.side);
  const start = ram();
  input(sim, JSON.stringify([start.id]));
  if (!sim.explore(510, 280)) throw Error("Ram move " + JSON.stringify(start));
  // A rigid chassis must touch a planar road at all four wheels, even
  // with simultaneous pitch and roll. Check both directions of travel.
  const terrainHeight=walkingHeight;
  try{
    walkingHeight=(x,y)=>3+.26*x-.19*y/.62;
    const model=new Mesh();
    for(const angle of [0,.56,Math.PI,Math.PI+.56]){
      model.carriage(100,100,angle);
      for(const axle of [-15.05,15.05]) for(const side of [-10.5,10.5]){
        const [x,y,z]=model.point([axle,side,0]);
        if(!(Math.abs(z-walkingHeight(x,y))<.001)) throw Error("Floating carriage wheel");
      }
    }
  }finally{walkingHeight=terrainHeight}
  const previous = siegePose(start);
  advance(1);
  const next = siegePose(ram(), previous);
  if (!next.advance || !ram().route.length) throw Error("Missing travel");
  const mesh = new Mesh(), stream = citizenStream(citizenRig.field);
  actor(mesh, next, 0, false, stream);
  return [stream.count, mesh.vertices.every(Number.isFinite)];
}

// Stage only the starting positions and the visible grade. Movement, targeting,
// damage and the breach come from one attack order in the running simulation.
function junction() {
  const save=JSON.parse(output(sim,sim.save()));
  // Keep the Workshop clear of the crew in the close camera view.
  save.sites.find(b=>!b.side && b.kind==="w").pos=[390,450];
  save.units.find(u=>!u.side && u.kind==="R").walk.pos=[300,260];
  const first=save.next_id, base=save.sites.find(b=>b.side===1 && b.kind==="b");
  const line=[[480,330],[480,294],[480,258],[480,366],[540,330]];
  for(const [i,pos] of line.entries())
    save.sites.push({...base,pos,id:save.next_id++,kind:i<2?"3":"2"});
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  const sample=()=>{
    read();
    state.info={...state.info,regions:[{kind:"Plateau",pos:[471,330]}]};
  };
  sample();
  terrain=null;
  const ram=()=>state.units.find(u=>!u.side && u.kind==="R");
  const gate=id=>state.sites.find(b=>b.id===id && b.hp>0);
  const max=gate(first).hp;
  if(wallSpans(gate(first)).length!==3 || wallHeading(wallSpans(gate(first)))!==Math.PI/2)
    throw Error("Missing gate junction");
  input(sim,JSON.stringify([ram().id]));
  if(!sim.issue(...line[0]))throw Error("Ram order rejected");
  const canvas=document.createElement("canvas");
  canvas.width=960;
  canvas.height=520;
  const ctx=canvas.getContext("2d"), frames=[];
  let pose, breach, hits=0, hp=max, steep=0;
  for(let i=0;i<260;i++){
    sim.command(1);
    sample();
    const old=pose;
    pose=siegePose(ram(),old);
    if(i>0 && i<40 && Math.abs(pose.heading-old.heading)>.08)
      throw Error("Ram swerves on straight road at tick "+i);
    const mesh=new Mesh(), stream=citizenStream(citizenRig.field);
    actor(mesh,pose,0,false,stream);
    if(stream.count!==2 || !stream.points.every(Number.isFinite))throw Error("Missing ram operators");
    mesh.carriage(pose.x,pose.y,pose.heading);
    if(pose.advance && mesh.pitch>.25)steep++;
    const target=gate(first), next=gate(first+1);
    if(target && (gateClearance(target) || next.hp!==max))throw Error("Wrong gate responds");
    if((target?.hp??0)<hp){hits++;hp=target?.hp??0}
    if(!target && !breach){
      breach=i;
      if(wallSpans(gate(first+3)).some(([x])=>x!==0))throw Error("Exposed wall rotated");
      if(next.hp!==max || wallSpans(next).length!==1)throw Error("Broken gate join");
    }
    zoom=5.3;
    cx=Math.min(443,pose.x+18);
    cy=pose.y-21;
    camera();
    elapsed=0;
    scene(i/10);
    ctx.drawImage(world,-48,-64);
    frames.push(canvas.toDataURL("image/webp",.82));
    if(breach && next.hp<max)break;
  }
  if(steep<12 || !breach || hits<2 || gate(first+1).hp>=max)
    throw Error("Incomplete siege "+JSON.stringify({steep,breach,hits}));
  // Read the unmodified game snapshot before saving the staged hillside.
  read();
  const spans=()=>line.slice(1).map((_,i)=>wallSpans(gate(first+1+i)));
  const before=JSON.stringify(spans());
  started=live=paused=true;
  if(!saveMatch("Twin gates"))throw Error("Could not save breached junction");
  const saved=slots().find(slot=>slot.name==="Twin gates");
  if(!saved || !restore(saved))throw Error("Could not restore breached junction");
  if(JSON.stringify(spans())!==before)throw Error("Wall rotated on reload "+before+" -> "+JSON.stringify(spans()));
  const survivor=gate(first+3), arm=gate(first+4);
  const rebuilt={...arm,id:999999};
  if(!wallSpans(survivor,[survivor,rebuilt]).some(([x,y])=>x===60 && y===-36))
    throw Error("Replacement wall inherited a gap");
  const legacy=structuredClone(saved);
  delete legacy.view.walls;
  if(!restore(legacy) || exposedEnds.size || breachedJoins.size)throw Error("Breach leaked across saves");
  if(!restore(saved) || JSON.stringify(spans())!==before)throw Error("Breach lost on second reload");
  return {name:"Twin gates",frames,step:100,
    caption:"Live attack on a staged hillside. The ram climbs the slope and breaks the first gate in "+hits+" hits. Watch it turn to the surviving gate at "+(breach/10).toFixed(1)+" s."};
}

function towerCurtain() {
  const original = state;
  const base = original.sites[0];
  const sites = ["t","2","3","2","t"].map((kind,i)=>({
    ...base, id:500+i, kind, work:100, hp:100, max:100, side:0, level:0, improved:false,
    x:300+51*i, y:355-14*i
  }));
  state={...original, sites, workers:[], units:[], strikes:[], resources:[]};
  for (let age=1; age<14; age++) {
    state.ages=[age,age];
    for (const site of sites.slice(1,4)) {
      const mesh=new Mesh();
      edifice(mesh,site,age);
      if (wallSpans(site).length!==2 || !mesh.vertices.every(Number.isFinite))
        throw Error("Broken tower join at age "+age);
    }
  }
  state.ages=[5,5];
  zoom=5; cx=402; cy=301;
  camera();
  scene(1);
  const image=world.toDataURL("image/png");
  state=original;
  return image.split(",")[1];
}

function volley(index) {
  const hillside=index===5;
  if(hillside) index=0;
  const kinds = ["R", ...atlas.troops.flatMap((t, i) =>
    ["thrower", "cannon"].includes(t.form) ? [String.fromCharCode(192 + i)] : [])];
  const kind = kinds[index], form = siegeForm(kind);
  if (!form) throw Error("No siege mechanism for " + kind);
  const weapon = ["melee", "boulder", "cannon", "shell", "shell"][index];
  const name = hillside ? "Hillside gate" : troopFor(kind)?.name ?? "Ram Crew";
  const range = index ? 139 : 46;
  const aim = [350 + range, 330 + range * .16];
  const original = state;
  const unit = { id: 400, kind, x: 350, y: 330, side: 0, hp: 15, max: 15, route: [] };
  const strikes = [[[350, 330], aim, { id: 400, weapon, launch: 15, impact: 22 }]];
  const age = index === 0 && !hillside ? 0 : 5;
  const max = age ? original.keepMax[0] : 100;
  const target = { ...original.sites[0], id: 402, side: 1, level: age ? 2 : 0,
    x: aim[0] + 24, y: aim[1] + 4, max, hp: max - 30 };
  const guard = { ...unit, kind: "n", id: 401, x: index ? 389 : 300, y: 371 };
  state = { ...original, ages: [5, age], workers: [], resources: [], sites: [target] };
  if(hillside){
    const gate={...target,kind:"3",core:true,level:5,improved:true,x:397,y:338,work:100};
    state.sites=Array.from({length:7},(_,i)=>({...gate,id:402+i,kind:i===3?"3":"2",
      x:gate.x+60*(i-3),y:gate.y-36*(i-3)}));
    state.info={...state.info,regions:[{kind:"Plateau",pos:[470,352]}]};
    terrain=null;
    const section=new Mesh();
    edifice(section,state.sites[3],age);
    if(!section.vertices.every(Number.isFinite)) throw Error("Hillside gate coordinates");
    let sunk=false;
    for(let i=0;i<section.vertices.length;i+=stride){
      const v=section.vertices;
      if(v[i+2]<relief(gate.x,gate.y)-5 && v[i+2]<=relief(v[i],v[i+1])-3.9) sunk=true;
    }
    if(!sunk) throw Error("Downhill gate footing exposed");
  }
  zoom = hillside ? 6.2 : index ? 7.4 : 10;
  cx = index ? 411 : 368;
  cy = 310;
  camera();
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 520;
  const ctx = canvas.getContext("2d");
  const frames = [];
  for (let frame = -12; frame < 25; frame++) {
    const moving = frame < 0;
    const x = unit.x + Math.min(0, frame) * 1.4;
    const u = { ...unit, x, y: 330 + (x - 350) * .16, route: moving ? [aim] : [] };
    const ticks = frame * .4;
    state = { ...state, units: [u, guard], strikes: moving ? [] : strikes,
      time: 20 + Math.floor(ticks / 10), phase: (10 + Math.floor(ticks)) % 10 };
    elapsed = (ticks - Math.floor(ticks)) / 10;
    scene(frame * .04 + 1);
    ctx.drawImage(world, -48, -64);
    frames.push(canvas.toDataURL("image/webp", .84));
  }
  for (const rig of Object.values(citizenRig)) {
    const mesh = new Mesh(), stream = citizenStream(rig);
    const pose = siegePose(unit);
    actor(mesh, pose, 0, false, stream);
    if (stream.count !== 2 || !mesh.vertices.every(Number.isFinite) || !stream.points.every(Number.isFinite))
      throw Error("Invalid crew for " + name);
  }
  if (form === "thrower") {
    for (let i = 0; i <= 100; i++) {
      const { end, weight } = siegeMotion(form, kind, i / 100);
      if (Math.abs(Math.hypot(end[0]-weight[0],end[2]-weight[2])-34) > .001 || weight[2]-10 < 11)
        throw Error("Broken pivot or counterweight clearance");
    }
  }
  if (form === "cannon") {
    const tip = time => siegeMotion(form, kind, time).launch[0];
    if (tip(0) !== tip(1) || tip(.28) >= tip(siegeRelease)) throw Error("Recoil");
  }
  state = original;
  elapsed = 0;
  return { name, frames, max };
}

async function run() {
  const browser = await chromium.launch({ args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1056, height: 720 } });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "5");
    await page.fill("#mapSeed", "4122077388");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    assert.deepEqual(await page.evaluate(recruit), [2, true]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => {
      const ram = state.units.find(u => u.kind === "R" && !u.side);
      const original = state;
      const strikes = [[[ram.x, ram.y], [ram.x + 38, ram.y], { id: ram.id, weapon: "melee" }]];
      const sample = phase => {
        state = { ...original, strikes, phase };
        const mesh = new Mesh();
        actor(mesh, siegePose(ram), phase / 10);
        return mesh.vertices;
      };
      if (JSON.stringify(sample(0)) !== JSON.stringify(sample(2))) throw Error("Reduced motion ram swing");
      state = original;
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await fs.mkdir("target/art", { recursive: true });
    await fs.writeFile("target/art/tower-curtain.png",Buffer.from(await page.evaluate(towerCurtain),"base64"));
    const trials = [];
    for (let i = 0; i < 6; i++) {
      const clip = await page.evaluate(volley, i);
      console.log(clip.name);
      assert.notEqual(clip.frames[12], clip.frames[17]);
      trials.push(clip);
    }
    const live=await page.evaluate(junction);
    console.log(live.caption);
    trials.push(live);
    const file = "target/art/siege.html";
    await fs.mkdir("target/art", { recursive: true });
    const template = await fs.readFile("art/siege.html", "utf8");
    await fs.writeFile(file, template.replace("/* trials */ []", () => JSON.stringify(trials)));
    await page.goto(pathToFileURL(file).href);
    for (const trial of trials) {
      await page.getByRole("button", { name: trial.name, exact: true }).click();
      await page.locator("input").press("End");
      await page.evaluate(() => document.querySelector("img").decode());
      assert.equal(await page.locator("input").inputValue(),String(trial.frames.length-1));
      assert.equal(await page.locator("h1").innerText(), trial.name);
    }
    await page.click("#play");
    await page.waitForFunction(() => +document.querySelector("input").value > 2 && +document.querySelector("input").value < 10);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });

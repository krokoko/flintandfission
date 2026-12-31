// Isolate each long-range event from short local fronts on Twin Fords.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

function checkRuin() {
  const original = state, hardware = renderer;
  const ruin = state.info.ruins[0];
  if (!ruin || !hardware) throw Error("Expected a revealed ruin and WebGL");
  const [x,y] = ruin.pos;
  const crop = document.createElement("canvas");
  crop.width = crop.height = 288;
  const brush = crop.getContext("2d");
  zoom = 9;
  cx = x;
  cy = y-16;
  camera();
  const frame = site => {
    state = {...original, info:{...original.info, weather:null, ruins:site?[site]:[], wardens:[]}};
    scene(0);
    brush.drawImage(world, (x-cx)*-scale+144-innerWidth/2, (y-cy)*-scale+192-(innerHeight-74)/2);
    return brush.getImageData(0,0,crop.width,crop.height).data;
  };
  // Ignore tiny rounding differences in the GPU's terrain and shadow cache.
  const changed = (a,b) => {
    let count = 0;
    for (let i=0; i<a.length; i+=4) {
      const delta = Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]);
      if (delta > 40) count++;
    }
    return count;
  };
  try {
    for (const mode of [hardware, null]) {
      renderer = mode;
      const absent = frame(undefined);
      const previous = [];
      for (const kind of ["Treasury","Fortress","Library","Settlement","Sanctuary"]) {
        const site = {...ruin, kind, claimed:null};
        const unopened = frame(site);
        const empty = frame({...site, claimed:[0, 0]});
        if (changed(empty,unopened)<250 || changed(unopened,absent)<5000) throw Error("Missing artwork for "+kind);
        if (previous.some(other => changed(unopened,other)<3500)) throw Error("Reused silhouette for "+kind);
        if (kind==="Fortress" && changed(empty,absent)>20) throw Error("Fortress overlaps restored Tower");
        if (changed(empty,frame({...site, claimed:[1, 0]}))>20) throw Error("Rival claim looks different for "+kind);
        if (changed(unopened,frame(site))>20) throw Error("Unstable ruin geometry for "+kind);
        previous.push(unopened);
      }
    }
  } finally {
    renderer = hardware;
    state = original;
    reset(true);
  }
}

// Start a practice match so no rival can intercept the scout. A click on the
// crown must lead to the steps of each monument.
function checkRuinApproach([seed, kind]) {
  $("opponents").value = "0";
  $("mapSeed").value = String(seed);
  $("startingAge").value = "0";
  reset();
  if (!sim.act("d".charCodeAt(0),state.sites[0].id)) throw Error("Scout training failed");
  for (let i=0; i<4; i++) sim.command(0);
  read();
  const [x,y] = state.info.ruins[0].pos;
  const guarded=state.info.ruins[2];
  if(!guarded.guard || !state.info.wardens.some(w=>w.beast===guarded.guard))
    throw Error("Missing guarded approach for "+seed);
  const w = state.info.wardens[0];
  const mesh = new Mesh();
  animateWarden(mesh,w,true);
  if (mesh.vertices.length<6000 || !mesh.vertices.every(Number.isFinite))
    throw Error("Invalid guardian mesh "+w.beast);
  const original=state,hardware=renderer;
  const [gx,gy]=guarded.pos;
  zoom=7;cx=gx;cy=gy+23;camera();
  const sample=units=>{
    state={...original,info:{...original.info,wardens:units,weather:null}};
    scene(0);
    const brush=world.getContext("2d");
    return brush.getImageData((innerWidth/2-165)*world.width/innerWidth,
      ((innerHeight-74)/2-130)*world.height/innerHeight,330,260).data;
  };
  try {
    for(const mode of [hardware,null]){
      renderer=mode;
      const sceneWithout=sample([]), idle=sample(original.info.wardens);
      const attack=sample(original.info.wardens.map(a=>({...a,charge:8,moving:true,heading:1.25})));
      for(const other of [sceneWithout,attack]){
        let delta=0;
        for(let i=0;i<idle.length;i+=4)
          if(Math.abs(idle[i]-other[i])+Math.abs(idle[i+1]-other[i+1])+Math.abs(idle[i+2]-other[i+2])>40)delta++;
        if(delta<500) throw Error("Missing guardian pose "+[kind,!!mode,delta]);
      }
    }
  } finally { renderer=hardware;state=original; }
  const scout = state.units.find(u => u.kind === "d");
  selectSquads([scout.id]);
  send(...guarded.pos);
  if (!notice.includes("Clear the guards first")) throw Error("Missing guard warning");
  send(x, y-51-.79*relief(x,y));
  for (let i=0; i<95; i++) sim.command(0);
  read();
  const dog = state.units.find(u => u.id === scout.id);
  if (!dog || dog.y < y+22 || Math.hypot(dog.x-x,dog.y-y)>56)
    throw Error("Scout failed to stop at the steps");
  const trial = stage({version:saveVersion, game:output(sim, sim.save())});
  trial.command(0);
  const saved = snapshotOf(trial);
  if (saved.info.ruins[0]?.kind !== kind || saved.info.ruins[0]?.claimed?.[0] !== 0 ||
      saved.stocks[4] !== (kind==="Treasury" ? 24 : 0) ||
      (kind==="Fortress" && !saved.sites.some(b => b.kind==="t" && b.hp<b.max)) ||
      (kind==="Settlement" && saved.workers.length!==7) ||
      (kind==="Library" && researchSeconds(120)!==10))
    throw Error("Incorrect reward after reload for "+kind+" on seed "+seed);
}

function checkRuinSettings() {
  if(!languageRows.every(r=>r.length===7 && r.every(Boolean))) throw Error("Incomplete localization");
  $("visibility").value="full";
  $("mapSize").value="0";
  $("mapSeed").value="4";
  for(const [i,count] of [0,2,3,5].entries()){
    $("ruinDensity").value=String(i);
    const code=scenarioCode();
    $("ruinDensity").value="0";
    applyScenario(code);
    reset();
    if(state.info.ruins.length!==count)throw Error("Wrong ruin density "+i);
    const before=JSON.stringify(state.info.ruins);
    $("ruinDensity").value="0";
    reset(true);
    if(JSON.stringify(state.info.ruins)!==before)throw Error("Retry layout changed");
  }
  const old=JSON.parse(scenarioCode());delete old.setup.ruinDensity;
  applyScenario(JSON.stringify(old));
  if($("ruinDensity").value!=="2")throw Error("Missing scenario fallback");
  $("visibility").value="explore";
  reset();
  if(state.info.ruins.length || state.info.wardens.length)throw Error("Unscouted ruins or guards");
}

function checkGuardBattle(){
  $("mapSeed").value="6";
  $("opponents").value="0";
  $("startingAge").value="0";
  $("ruinDensity").value="2";
  $("visibility").value="full";
  reset();
  if(!sim.act(100,state.sites[0].id)) throw Error("Train scout");
  for(let i=0;i<5;i++) sim.command(0);
  const game=JSON.parse(output(sim,sim.save()));
  const {pos:[x,y],id}=game.frontier.sites[2].guards[0];
  // Start within reach to exercise the order, attack, clearing and collection.
  const squad=[];
  for(let i=0;i<6;i++){
    const member=structuredClone(game.units[0]);
    member.kind="n";
    member.hp=member.max_hp=6;
    member.id=game.next_id++;
    member.walk.pos=[x+i,y+16];
    game.units.push(member);
    squad.push(member.id);
  }
  sim=stage({version:saveVersion,game:JSON.stringify(game)});
  read(true);
  selectSquads(squad);
  // The upper part of the giant is a valid target too.
  send(x,y-.79*walkingHeight(x,y)-39);
  if(!JSON.parse(output(sim,sim.save())).units.some(u=>u.service?.orders?.follow===id)) throw Error("Focus fire failed "+notice);
  zoom=6;cx=x;cy=y;camera();
  for(let i=0;i<6;i++){
    sim.command(0);read();scene(0);
    const copy=stage({version:saveVersion,game:output(sim,sim.save())});
    if(JSON.stringify(snapshotOf(copy))!==JSON.stringify(snapshotOf(sim)))throw Error("Guard save mismatch");
  }
  if(state.info.wardens.length || state.info.ruins[2].guard || state.info.ruins[2].claimed)
    throw Error("Guard encounter did not clear");
  selectSquads([game.units[0].id]);send(...state.info.ruins[2].pos);
  for(let i=0;i<95;i++) sim.command(0);
  read();
  if(state.info.ruins[2].claimed?.[0]!==0)throw Error("Claim failed");
}

function checkVisibility() {
  reset(true);
  started = false;
  const fog = new Exploration(state.bounds);
  const observed = fog.observe(state);
  if (observed.sites.some(b => b.side)) throw Error("Unscouted building");
  const cells = fog.save().cells;
  const surface = document.createElement("canvas");
  for (const width of [420, 1440, 2880]) {
    surface.width = width;
    surface.height = Math.round(width * H / W);
    const ctx = surface.getContext("2d");
    const sample = color => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, surface.height);
      fog.draw(ctx, width, surface.height);
      return ctx.getImageData(0, 0, width, surface.height).data;
    };
    const light = sample("white"), dark = sample("black");
    let open = 0, hidden = 0;
    for (let y = 0; y < surface.height; y++) {
      for (let x = 0; x < width; x++) {
        const p = 4 * (y * width + x);
        if (fog.explored(leftEdge + (x+.5)*W/width, topEdge + (y+.5)*H/surface.height)) {
          if (light[p] - dark[p] > 245) open++;
        } else {
          if (light[p] !== dark[p]) throw Error("Shroud leak at " + [x,y,width]);
          hidden++;
        }
      }
    }
    if (!open || !hidden) throw Error("Missing visibility comparison");
  }
  const restored = new Exploration(state.bounds, fog.save());
  restored.observe(state);
  if (restored.save().cells !== cells || restored.mask.toDataURL() !== fog.mask.toDataURL())
    throw Error("Exploration changed on reload");
  // Once explored, the live edge should move continuously across a cell.
  const trail=new Exploration([0,0,480,480]);
  const circle=(x,radius)=>trail.observe({...state,workers:[],units:[],sites:[],resources:[],
    info:{...state.info,orbit:{passes:[{target:[x,240],radius}]}}});
  // A selected unit keeps its destination across darkness. Changing an
  // unseen bend must leave the entire overlay byte-for-byte identical.
  circle(240,108);
  const oldVision=vision, oldContext=c, oldScale=scale;
  try {
    vision=trail;
    scale=1;
    surface.width=surface.height=480;
    c=surface.getContext("2d");
    const preview=(route,side=0)=>{
      c.clearRect(0,0,480,480);
      drawMovementPath({id:99991,side,x:240,y:240,route});
      return surface.toDataURL();
    };
    const blank=surface.toDataURL(), goal=[430,240];
    const direct=preview([goal]);
    const ink=(x,y,w,h)=>c.getImageData(x,y,w,h).data.some(v=>v);
    if(explored(...goal) || !ink(360,237,40,6) || !ink(438,236,5,8))
      throw Error("Missing path or destination in unexplored terrain");
    if(preview([[390,360],goal])!==direct || preview([goal],1)!==blank)
      throw Error("Hidden bend or enemy order disclosed");
    if(preview([[260,210],goal])===direct)throw Error("Lost visible waypoint");
  } finally {
    vision=oldVision;
    c=oldContext;
    scale=oldScale;
  }
  circle(240,350);
  circle(240,108);
  const alpha=()=>trail.image.data[(44*trail.mask.width+65)*4+3];
  const start=alpha(), before=trail.save().cells;
  circle(242,108);
  if(!(alpha()<start && alpha()>0) || trail.save().cells!==before)throw Error("Stepped live sight edge");
  // No path survives fog filtering. A gait must still reach the baked legs.
  for(const kind of ["n","r","c"]){
    const contact=x=>{
      const man={id:19001,side:1,kind,x,y:240,route:[[380,240]],job:"Idle"};
      const view=trail.observe({...state,sites:[],resources:[],units:kind==="c"?[]:[man],
        workers:kind==="c"?[man]:[],info:{...state.info,orbit:{passes:[{target:[240,240],radius:108}]}}});
      return (kind==="c"?view.workers:view.units)[0];
    };
    if(contact(430))throw Error("Hidden enemy visible");
    const first=contact(265);
    if(first.route.length)throw Error("Private enemy order disclosed");
    const idle=citizenPose(first,null,10);
    const a=citizenPose(contact(261),idle,11), b=citizenPose(contact(257),a,12);
    if(a.clip!=="walk" || b.clip!=="walk" || !(b.cycle>a.cycle) || Math.cos(b.heading)>-.99)
      throw Error("Enemy sliding in exploration: "+kind);
    const refresh=citizenPose(contact(257),b,12);
    if(refresh.clip!=="walk" || refresh.cycle!==b.cycle || citizenPose(contact(257),refresh,13).clip==="walk")
      throw Error("Enemy gait changed on refresh or continued at rest");
    for(const rig of Object.values(citizenRig)){
      const left=citizenSample(rig,a,11),right=citizenSample(rig,b,12);
      let swing=0;
      for(let j=0;j<rig.ao.length*3;j+=3)
        if(left(0,j+2)<4*64)swing=Math.max(swing,Math.abs(left(0,j)-right(0,j))/64);
      if(swing<.25)throw Error("Frozen enemy feet: "+kind);
    }
  }
  return cells.length;
}

// Compare event layers over an identical map. No unit or weather motion
// should be mistaken for an effect of the long-range event.
function checkMotion() {
  reset(true);
  started = false;
  const original = state, preference = $("weatherEffects"), saved = preference.value;
  const oldContext = c;
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 420;
  const sample = (event, mode, phase = 3) => {
    preference.value = mode;
    const zone = event === "Drought" ? null : [380, 330, 180, 180];
    const outlook = { event, phase:"Active", remaining:30, zone };
    state = {...original, phase, info:{...original.info, outlook, weather:null}};
    c = canvas.getContext("2d");
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,720,420);
    c.translate(leftEdge, topEdge);
    eventSurface(outlook);
    return canvas.toDataURL();
  };
  try {
    elapsed = 0;
    for (const kind of ["Ice","Flood"]) {
      const before = sample(kind,"reduced");
      c.resetTransform();
      drawEventZone(c,false);
      if (canvas.toDataURL() !== before) throw Error("Hard event boundary over " + kind);
      state.info.outlook.phase = "Warning";
      drawEventZone(c,false);
      if (canvas.toDataURL() === before) throw Error("Missing warning for " + kind);
    }
    const empty = sample("Meteorite","reduced");
    if (empty !== sample("Drought","reduced") || empty === sample("Meteorite","full") ||
        empty === sample("Drought","full")) throw Error("Reduced particle layer");
    for (const zoomLevel of [2, 6]) {
      zoom = zoomLevel;
      cx = 380;
      cy = 330;
      camera();
      const ground = (event, phase) => {
        sample(event, "reduced", phase);
        state = {...state, sites:[], workers:[], units:[], resources:[]};
        state.info.wardens = []; // Isolate the terrain from all animated actors.
        state.info.outlook.remaining = 20;
        return renderer.render(0).toDataURL();
      };
      const clear = ground("Forest", 0);
      for (const event of ["Meteorite","Ice","Drought","Flood"])
        if (ground(event, 0) === clear) throw Error("Missing " + event + " ground");
      if (ground("Flood", 1) !== ground("Flood", 8)) throw Error("Moving reduced flood");
    }
  } finally {
    c = oldContext;
    preference.value = saved;
    state = original;
  }
}

function capture(name) {
  reset(true);
  started = false;
  if (!renderer) throw Error("WebGL required");
  const saved = JSON.parse(output(sim, sim.save()));
  const cycle = { Meteorite: 0, Flood: 1, Ice: 3, Drought: 4, Exploration: 0 }[name];
  saved.time = 180 * cycle + (name === "Exploration" ? 0 : 128);
  sim = stage({version: saveVersion, game: JSON.stringify(saved)});
  read();
  const exploring = name === "Exploration", meteor = name === "Meteorite";
  if (!exploring && state.info.outlook.event !== name) throw Error("Unexpected deck");
  if (exploring) vision = new Exploration(state.bounds);
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  const frames = [];
  const times = meteor ? Array.from({length: 61}, (_,i) => i-20).concat([55,75,100,150,220,275,300])
    : exploring ? [0,1,2] : [0,15,30,55,80,105,130,155,180,205,230,255,280,300];
  let last = -20;
  for (const tick of times) {
    if (exploring) {
      const passes = tick === 1 ? [{target:[585,350],radius:165}] : [];
      const info = {...state.info,orbit:{...state.info.orbit,passes}};
      state = vision.observe({...snapshotOf(sim), info});
    } else {
      for (; last < tick; last++) sim.command(1);
      read();
      const phase = tick < 0 ? "Warning" : tick < 300 ? "Active" : "Recovery";
      if (state.info.outlook?.phase !== phase) throw Error("Unexpected event phase at " + tick);
    }
    state = {...state,info:{...state.info,weather:null}};
    elapsed = 0;
    zoom = meteor ? 3.84 : exploring ? 2.3 : 2.15;
    cx = meteor ? 432 : exploring ? 410 : 475;
    cy = meteor ? 317 : 330;
    camera();
    scene(tick / 5);
    ctx.drawImage(world, -78, -54);
    const image = canvas.toDataURL("image/webp", .88);
    if (meteor && tick === 3) {
      scene(tick / 5);
      ctx.drawImage(world, -78, -54);
      if (canvas.toDataURL("image/webp", .88) !== image) throw Error("Paused frame changed");
    }
    frames.push({tick, image});
  }
  if (renderer.render(0).getContext("webgl").getError()) throw Error("WebGL event pass");
  vision = null;
  return {name, frames};
}
async function run() {
  const browser = await chromium.launch({ args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1056, height: 720 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.click("#new");
    await page.selectOption("#matchWeather", "dynamic");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "5");
    await page.fill("#mapSeed", "34");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    await page.evaluate(checkRuin);
    assert.ok(await page.evaluate(checkVisibility));
    await page.evaluate(checkMotion);
    const trials = [];
    for (const name of ["Meteorite","Flood","Ice","Drought","Exploration"]) {
      const trial = await page.evaluate(capture, name);
      console.log(name, trial.frames.length);
      assert.notEqual(trial.frames[1].image, trial.frames.at(-1).image);
      trials.push(trial);
    }
    for (const entry of [[1,"Settlement"],[2,"Sanctuary"],[3,"Treasury"],[4,"Fortress"],[6,"Library"]])
      await page.evaluate(checkRuinApproach,entry);
    await page.evaluate(checkGuardBattle);
    await page.evaluate(checkRuinSettings);
    const file = "target/art/events.html";
    await fs.mkdir("target/art", { recursive: true });
    const template = await fs.readFile("art/events.html","utf8");
    await fs.writeFile(file, template.replace("/* trials */ []", () => JSON.stringify(trials)));
    await page.goto(pathToFileURL(file).href);
    for (const {name} of trials) {
      await page.getByRole("button",{name,exact:true}).click();
      await page.locator("input").press("End");
      await page.evaluate(() => document.querySelector("img").decode());
      assert.equal(await page.innerText("h1"), name);
    }
    await page.click("#play");
    await page.waitForFunction(() => +document.querySelector("input").value > 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });

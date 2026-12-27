// Isolate each long-range event from short local fronts on Twin Fords.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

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
    assert.ok(await page.evaluate(checkVisibility));
    await page.evaluate(checkMotion);
    const trials = [];
    for (const name of ["Meteorite","Flood","Ice","Drought","Exploration"]) {
      const trial = await page.evaluate(capture, name);
      console.log(name, trial.frames.length);
      assert.notEqual(trial.frames[1].image, trial.frames.at(-1).image);
      trials.push(trial);
    }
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

// Inspect the offline scene without HUD overlays. The ordinary game still owns visibility.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

// Exercise routing independently of camera position and the live map seed.
function checkPaths() {
  const home = { id: 1, kind: "h", side: 0, x: 390, y: 330, level: 0, work: 100 };
  const map = { ...state, sites: [home], resources: [], lakes: [], mountains: [], groves: [],
    info: { regions: [] }, terrain: { ocean: 0 }, ages: [5, 5] };
  // The calendar changes plant height, never the number of stocked rows.
  let prior=Infinity;
  for(const remaining of [240,180,120,60,0]){
    const mesh=new Mesh();
    edifice(mesh,{...home,kind:"f",remaining},4,0,new Mesh());
    const ground=fieldGround();
    let tips=0,roots=0,base;
    for(let i=6;i<mesh.vertices.length;i+=stride){
      const code=mesh.vertices[i];
      if(code>=35 && code<36){
        // Each stalk bends about its own two roots on the sloping furrow.
        if(code===35 && mesh.vertices[i+stride]===35){
          const x=(mesh.vertices[i-6]+mesh.vertices[i+stride-6])/2;
          const y=(mesh.vertices[i-5]+mesh.vertices[i+stride-5])/2;
          base=ground(x,y);
        }
        if(!Number.isFinite(base))throw Error("Missing grain root pair");
        const height=mesh.vertices[i-4]-base-mesh.s;
        if(Math.abs((code-35)*16-height)>.001)throw Error("Detached grain vertex");
        if(code===35)roots++;
        else tips++;
      }
    }
    if(tips>=prior || (remaining===0)!==(roots===0) || (remaining===0)!==(tips===0))
      throw Error("Invalid grain rows at "+remaining);
    prior=tips;
  }
  const before = seed;
  for(const kind of "bmyv") for(const age of [4,5,9,12]){
    const square={...map,sites:[{...home,kind}],ages:[age,age]};
    const [road]=settlementPaths(square,false);
    if(!road || road.age!==age || road.points.length<2) throw Error("Missing public path "+[kind,age]);
    const hidden={...square,sites:[{...home,kind,side:1}]};
    if(settlementPaths(hidden,true).length) throw Error("Hidden public path "+kind);
  }
  const [rx,ry]=trailPoint(0,42,0);
  const house={...home,x:rx,y:ry-40};
  const street={...map,sites:[house],ages:[11,11]};
  const paved=cartStreets(street,false);
  const road=pathMesh(paved).vertices;
  if(!road.length || !road.every(Number.isFinite) || paved.some(p=>p.age!==11 ||
    p.points.some(([x,y,i])=>Math.abs(i-100)<=12 || Math.hypot(x-rx,(y-house.y)/.78)>153)))
    throw Error("Pavement exceeds its settlement or covers a bridge");
  if(!paved.some(p=>p.points.some(([, ,i])=>i===42)))throw Error("Missing local resurfacing");
  for(const change of [{size:1},{ages:[1,1]},{sites:[]},{sites:[{...house,work:99}]},{sites:[{...house,side:1}]}]){
    if(cartStreets({...street,...change},true).length)throw Error("Unexpected paved street");
  }
  for(const age of [1,2,3,4,5,7,9,11,13]){
    for(const kind of ["v","w","4","5","X"]){
      const site={...home,kind,improved:true};
      if(!entranceYard(site,age))throw Error("Missing entrance "+[age,kind]);
    }
  }
  // A plateau blocks only the north rim. Production paths should reach
  // the road from the open side, even when its center is inside the region.
  for(const kind of "CJNOQ«"){
    const site={...home,kind,improved:true,hp:100};
    const district={...map,sites:[site],ages:[13,13],
      info:{regions:[{kind:"Plateau",pos:[home.x-90,home.y]}]}};
    const [route]=settlementPaths(district,false);
    if(!route || route.points.length<2)throw Error("Missing plateau path "+kind);
    if(route.points.some(([x,y])=>Math.abs(x-home.x+90)<92 && Math.abs(y-home.y+54)<12))
      throw Error("Path crosses the north face "+kind);
  }
  // A neighboring yard cuts the flight short. A hidden rival must have
  // no effect on the geometry of a friendly building.
  const original=state;
  try{
    const tower={...home,level:4,improved:true,hp:100};
    const model=new Mesh();
    placeBuilding(model,tower);
    const [x,y]=model.point([0,55,0]);
    const neighbor={...tower,id:2,x,y};
    for(const [side,expected] of [[0,8],[1,24]]){
      state={...map,size:1,ages:[11,11],sites:[tower,{...neighbor,side}]};
      const run=approachLength(model,tower,26,11);
      if(Math.abs(run-expected)>1)throw Error("Neighbor stair clearance "+[side,run]);
    }
  }finally{state=original}
  const [path] = settlementPaths(map, false);
  if (!path || path.points.length < 3) throw Error("Missing entrance path");
  const [x, y] = path.points.at(-1);
  if (![0, 1].some(lane => Array.from({ length: 201 }, (_, i) => {
    const [a, b] = trailPoint(lane, i, 0);
    return Math.hypot(x - a, y - b);
  }).some(distance => distance <= 5))) throw Error("Path misses cart road");
  const layout = pathLayout(map, false);
  for (const age of [0,4,9,10,13]) {
    const next = {...map, ages:[age,5]};
    const vertices = pathMesh(settlementPaths(next,false)).vertices;
    if (pathLayout(next,false)===layout || !vertices.length ||
        vertices.some((v,i)=>i%stride===5 && v!==age)) throw Error("Stale road surface "+age);
  }
  for (const sites of [[], [{ ...home, work: 99 }], [{ ...home, level: 1, improved: true }]]) {
    const changed = { ...map, sites };
    if (layout === pathLayout(changed, false)) throw Error("Stale path layout");
    if (!sites[0]?.level && settlementPaths(changed, false).length) throw Error("Ghost path");
  }
  for(const [age,level] of [[4,1],[7,2],[9,3],[11,4],[12,5],[13,6]]){
    const sites=[{...home,level,improved:true}];
    const roads=settlementPaths({...map,sites,ages:[age,5]},false);
    if(!roads.length) throw Error("Missing upgraded House path "+[age,level]);
  }
  if (settlementPaths({ ...map, sites: [{ ...home, side: 1 }] }, true).length)
    throw Error("Rival path disclosed through fog");
  const bank = { ...home, x: river(330) };
  if (settlementPaths({ ...map, sites: [bank] }, false).length) throw Error("Path in river");

  // A generated map has no cart tracks. Link the homes across dry ground
  // and take the long way around a wall, even while it is being built.
  const first = { ...home, x: 210 };
  const wall = { id: 3, kind: "2", side: 0, x: 310, y: 350, work: 30 };
  const village = { ...map, size: 1, sites: [first, { ...home, id: 2 }, wall] };
  const [detour] = settlementPaths(village, false);
  if (!detour || detour.points.some(([u, v]) => Math.abs(u - wall.x) < 42 && Math.abs(v - wall.y) < 29))
    throw Error("Path intersects wall");
  if (settlementPaths({ ...village, lakes: [[390, 330]] }, false).length)
    throw Error("Path on lake");
  for(const [kind,age] of [["h",5],["v",12]]){
    const rays=options=>{
      const yard=new Mesh();
      yard.spill=new Mesh();
      edifice(new Mesh(),{...home,kind,hp:100,max:100,...options},age,0,yard,[]);
      return yard.spill.vertices;
    };
    const lit=rays({});
    if(!lit.length || lit.length%(6*stride) || !lit.every(Number.isFinite) ||
       rays({offline:true}).length || rays({hp:25}).length || rays({work:25}).length)
      throw Error("Invalid window light "+kind);
    for(let i=0;i<lit.length;i+=stride)
      if(lit[i+6]!==11 || Math.abs(lit[i+2]-relief(lit[i],lit[i+1]))>.001)
        throw Error("Window light detached from ground");
  }
  const grass=vergeMesh([path,detour]).vertices;
  if(!grass.length || !grass.every(Number.isFinite) ||
    JSON.stringify(grass)!==JSON.stringify(vergeMesh([path,detour]).vertices))
    throw Error("Missing or unstable road verge");
  const crossing={points:[[100,100]],verge:[[100,108]]};
  const crossLane={points:[[88,108],[112,108]],verge:[]};
  if(vergeMesh([crossing,crossLane]).vertices.length)throw Error("Grass growing between path samples");
  const edgePlants=vergeMesh([],street,true).vertices;
  const cleared=vergeMesh([],{...street,sites:[]},true).vertices;
  if(!edgePlants.length || JSON.stringify(cleared)!==JSON.stringify(vergeMesh([],
    {...street,sites:[{...house,side:1}]},true).vertices))throw Error("Hidden settlement changed verge");
  const priorSight=vision;
  try{
    vision=null;
    const tuft=vergeMesh([crossing]), bend=vergeResponse(tuft), original=tuft.vertices.slice();
    const mark={x:100,y:108,co:1,si:0,type:7,tick:10};
    if(!bend([mark],10) || tuft.vertices[2*stride+2]>=original[2*stride+2] ||
      tuft.vertices.slice(0,2*stride).some((v,i)=>v!==original[i])) throw Error("Grass roots or tips");
    bend([],33);
    if(tuft.vertices.some((v,i)=>v!==original[i])) throw Error("Grass did not recover");
    for(const [kind,type,count] of [["Ï",7,8],["Î",8,6],["Â",9,2],["S",10,1]]){
      const prints=[], start={kind,x:390,y:330}, half={...start,x:396}, end={...start,x:402};
      travelMarks(prints,start,half,1);
      travelMarks(prints,half,end,2);
      travelMarks(prints,end,{...end},3);
      travelMarks(prints,end,{...end,x:500},4);
      if(prints.length!==count || prints.some(p=>p.type!==type)) throw Error("Travel spacing "+kind);
      const faded=new Mesh(), steps=[];
      drawTravelMarks(faded,prints,steps,150,()=>true,true);
      if(faded.vertices.length || steps.length) throw Error("Expired movement trail");
      vision={visible:()=>false};
      travelMarks(prints,start,half,5);
      drawTravelMarks(faded,prints,steps,2,()=>true,true);
      if(prints.length!==count || faded.vertices.length || steps.length) throw Error("Hidden travel");
      vision=null;
    }
  }finally{vision=priorSight}
  if(!vergeMesh([crossing]).vertices.length || vergeMesh([crossing,{points:[[100,108]],verge:[]}]).vertices.length ||
     vergeMesh([]).vertices.length) throw Error("Grass across a junction or removed path");
  for(const age of [0,5,9,12]){
    const bed=new Mesh();
    edifice(new Mesh(),{...home,hp:100,max:100},age,0,bed,[]);
    let outer=0, sill=0;
    for(let i=0;i<bed.vertices.length;i+=stride){
      const [x,y,z,u,v,w,code]=bed.vertices.slice(i,i+stride);
      if(Math.round((code%1)*32)!==age) throw Error("Wrong foundation epoch "+age);
      if(Math.abs(u)>w){
        if(Math.abs(z-relief(x,y))>.001) throw Error("Floating yard edge");
        outer++;
      }
      if(u===0 && v===16){
        if(Math.abs(z-relief(home.x,home.y))>.001) throw Error("Detached sill");
        sill++;
      }
    }
    if(!outer || !sill) throw Error("Missing yard profile "+age);
  }
  if (seed !== before || JSON.stringify(settlementPaths(map, false)) !== JSON.stringify([path]))
    throw Error("Nonrepeatable paths");
  if (!pathMesh([path, detour]).vertices.every(Number.isFinite)) throw Error("Invalid path mesh");
}

// Build a real street, then remove the houses from the view only to check
// that an unchanged camera and cached ground do not preserve old paths.
function captureStreet() {
  reset(true);
  started = false;
  const workers = state.workers.filter(w => !w.side);
  const plots = [[390, 330], [310, 190], [300, 475], [175, 485], [485, 330]];
  for (const [i, [x, y]] of plots.entries()) {
    input(sim, JSON.stringify([workers[i].id]));
    if (!sim.plot("h".charCodeAt(0), x, y, true)) throw Error("Cannot build street");
  }
  for (let i = 0; i < 450; i++) sim.command(1);
  read();
  zoom = 4.6;
  cx = 295;
  cy = 324;
  camera();
  scene(0);
  const built = state, houses = built.sites.filter(b => !b.side && b.kind === "h" && b.work === 100);
  const paths = settlementPaths(built, false);
  if (houses.length !== plots.length || houses.some(b => !paths.some(p => p.id === b.id)))
    throw Error("Disconnected street");
  const canvas = renderer.render(0);
  renderer.render(1);
  renderer.render(0);
  // Sample the shared tread between the southern pair, beyond the yards.
  const south = houses.find(b => b.x === 175 && b.y === 485);
  const { points } = paths.find(p => p.id === south.id);
  const [x, y] = points[Math.floor(points.length / 2)];
  const gl = canvas.getContext("webgl");
  const sample = () => {
    const rgba = new Uint8Array(9 * 9 * 4);
    const u = innerWidth / 2 + (x - cx) * scale;
    const v = (innerHeight + 74) / 2 - (y - .79 * relief(x, y) - cy) * scale;
    gl.readPixels(Math.round(u * canvas.width / innerWidth) - 4, Math.round(v * canvas.height / innerHeight) - 4, 9, 9, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    return rgba;
  };
  const result = canvas.toDataURL(), tread = sample();
  try {
    state = { ...built, sites: built.sites.filter(b => !houses.includes(b)) };
    renderer.render(0);
    if (renderer.vents.length) throw Error("Smoke survived house removal");
    if (!sample().some((v, i) => Math.abs(v - tread[i]) > 8)) throw Error("Stale street");
  } finally {
    state = built;
    renderer.render(0);
  }
  if (renderer.vents.length !== houses.length) throw Error("Missing restored chimney");
  if (canvas.toDataURL() !== result) throw Error("Street changed after restoring homes");
  return result;
}

// Use controlled snapshots to compare both build directions on the same
// water frame. The browser skirmish separately unlocks and builds Spans.
function capturePontoon(lane) {
  reset(true);
  started = false;
  const original = state, preference = $("weatherEffects"), saved = preference.value;
  const priorVision = vision;
  const [west, mid, east] = atlas.river.decks[lane];
  [cx, cy] = mid;
  zoom = 7;
  const images = {};
  try {
    preference.value = "full";
    scene(0);
    const canvas = renderer.render(0), gl = canvas.getContext("webgl");
    const project = { lane, side: 0, bank: 0, work: 0, life: original.pontoon.life };
    const half = original.pontoon.build / 2;
    function draw(p, tick = 0) {
      state = { ...original, time: Math.floor(tick / 10), phase: tick % 10,
        pontoon: { ...original.pontoon, project: p } };
      scene(0);
      const rgba = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      return rgba;
    }
    const empty = draw(null);
    function covered(frame, x) {
      const col = Math.round((.5 + (x - cx) * scale / innerWidth) * canvas.width);
      const row = Math.round((.5 + 37 / innerHeight) * canvas.height);
      let changed = 0;
      for (let y = row - 6; y < row + 6; y++)
        for (let u = col - 6; u < col + 6; u++) {
          const i = 4 * (y * canvas.width + u);
          if (Math.abs(frame[i] - empty[i]) > 8 || Math.abs(frame[i+2] - empty[i+2]) > 8) changed++;
        }
      return changed > 70;
    }
    const left = (west[0] + cx) / 2, right = (east[0] + cx) / 2;
    function check(frame, a, b) {
      if (covered(frame, left) !== a || covered(frame, right) !== b)
        throw Error("Unexpected pontoon coverage on lane " + lane + " expected " + [a,b]);
    }
    check(draw({ ...project, work: half, life: 0 }), true, false);
    images.west = world.toDataURL();
    check(draw({ ...project, bank: 1, side: 1, work: half, life: 0 }), false, true);
    images.east = world.toDataURL();
    check(draw(project), true, true);
    images.open = world.toDataURL();
    check(draw({ ...project, life: 0 }), true, true);
    if (walkingHeight(cx, cy) !== 7) throw Error("Closing deck dropped its occupants");
    draw(null, 1);
    const retreat = draw(null, 8);
    check(retreat, true, false);
    if (walkingHeight(cx, cy) !== relief(cx, cy)) throw Error("Retired pontoon still carries units");
    if (draw(null, 8).some((v, i) => v !== retreat[i])) throw Error("Unstable removal");
    check(draw(null, 16), false, false);
    preference.value = "reduced";
    check(draw(project), true, true);
    check(draw(null, 1), false, false);
    preference.value = "full";
    vision = new Exploration(original.bounds);
    check(draw({ ...project, side: 1 }), true, true);
    const hidden = vision.observe({ ...state, workers: [], units: [], sites: [] });
    if (hidden.pontoon.project) throw Error("Hidden enemy project disclosed");
    check(draw(hidden.pontoon.project, 1), false, false);
    if (gl.getError()) throw Error("Pontoon readback failed");
    return images;
  } finally {
    preference.value = saved;
    vision = priorVision;
    state = original;
    scene(0);
  }
}

function checkCamera(){
  const view=[cx,cy,scale,zoom], mode=$("weatherEffects"), saved=mode.value;
  try {
    mode.value="full";
    fit();
    zoom=3;
    camera();
    const pointer={clientX:innerWidth*.55,clientY:innerHeight*.48}, anchor=ground(pointer);
    magnify(1.25,pointer);
    magnify(1.25,pointer);
    const start=zoomMotion.start;
    for(const ms of [40,80,160]){
      advanceZoom(start+ms);
      if(ms<160 && !(zoom>3 && zoom<4.6875)) throw Error("Zoom skipped transition");
      if(ground(pointer).some((v,i)=>Math.abs(v-anchor[i])>1e-6)) throw Error("Zoom drift");
    }
    if(zoom!==4.6875 || zoomMotion) throw Error("Lost wheel input");
    arrows.add("ArrowRight");
    const x=cx;
    scrollCamera(.05);
    const first=cx-x;
    scrollCamera(.05);
    const end=cx;
    arrows.clear();
    scrollCamera(.05);
    if(!(first>0 && first<end-x-first) || cx!==end) throw Error("Unexpected pan acceleration or coast");
    magnify(.8);
    fit();
    advanceZoom(start+500);
    if(zoom!==1) throw Error("Fit interrupted");
    mode.value="reduced";
    magnify(2);
    if(zoom!==2 || zoomMotion) throw Error("Reduced motion still animates");
  } finally {
    arrows.clear();
    cancelTravel();
    mode.value=saved;
    [cx,cy,scale,zoom]=view;
  }
}

function checkHabitat(){
  const original=state, old=c, sight=vision, view=[cx,cy,scale], before=seed;
  const pref=$("weatherEffects"), saved=pref.value;
  const overlay=document.createElement("canvas");
  overlay.width=500;overlay.height=380;
  const blank=overlay.toDataURL();
  try{
    vision=null;
    pref.value="full";
    cx=river(330);cy=330;scale=3;
    const front={kind:"Wind",edge:cx+100,velocity:30,duration:26,wind:20};
    state={...original,info:{...original.info,weather:[front,front]},time:240,phase:0};
    c=overlay.getContext("2d");
    function mist(time){
      state={...state,time};
      c.clearRect(0,0,500,380);
      c.save();c.translate(250-cx,190-cy);morningMist();c.restore();
      return overlay.toDataURL();
    }
    const dawn=mist(240);
    if(dawn===blank || mist(242)===dawn || mist(240)!==dawn || mist(60)!==blank)
      throw Error("Dawn mist timing");
    function motion(time,map){
      const m=new Mesh();
      habitatMotion(m,map,time,()=>true);
      if(!m.vertices.every(Number.isFinite)) throw Error("Invalid habitat geometry");
      return m.vertices.join();
    }
    const birds={...state,groves:[],lakes:[]};
    const leaves={...state,size:1,lakes:[],groves:[[cx,cy]]};
    for(const [map,time] of [[birds,9],[leaves,76]]){
      const first=motion(time,map);
      if(!first || first===motion(time+.25,map) || first!==motion(time,map))
        throw Error("Unstable habitat motion");
    }
    if(motion(200,birds) || motion(15,leaves)) throw Error("Habitat clock");
    vision={visible:()=>false};
    if(mist(240)!==blank || motion(9,birds) || motion(76,leaves)) throw Error("Hidden habitat");
    vision=null;pref.value="reduced";
    if(mist(240)!==blank) throw Error("Mist ignores reduced motion");
    for(const kind of ["hearth","shelter"]) for(const distant of [true,false]){
      const m=new Mesh();
      abandonedCamp(m,cx,cy,kind,distant);
      if(!m.vertices.length || !m.vertices.every(Number.isFinite)) throw Error("Invalid camp");
      for(let i=0;i<m.vertices.length;i+=stride)
        if(Math.abs(m.vertices[i]-cx)>=46 || Math.abs(m.vertices[i+1]-cy)>=45)
          throw Error("Camp extends beyond grove");
    }
    if(seed!==before) throw Error("Habitat changed map randomness");
  }finally{
    state=original;c=old;vision=sight;pref.value=saved;
    [cx,cy,scale]=view;
  }
}

async function review() {
  const browser = await chromium.launch({ args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1056, height: 720 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await fs.mkdir("target/art/terrain", { recursive: true });
    for (const mode of ["fords", "desert", "mountains", "regions"]) {
      await page.goto("about:blank");
      await page.goto(pathToFileURL("target/FlintAndFission.html").href);
      await page.click("#new");
      await page.selectOption("#mapSize", mode === "fords" ? "0" : "1");
      await page.selectOption("#visibility", "full");
      if(mode==="regions"){
        await page.click("#terrainOptions summary");
        for(const option of await page.locator("#regions input").all()) await option.check();
        await page.click("#terrainOptions summary");
      } else if (mode === "mountains") {
        await page.click("#terrainOptions summary");
        await page.selectOption("#mountains", "2");
        await page.click("#terrainOptions summary");
      } else if (mode === "desert") {
        await page.click("#terrainOptions summary");
        await page.selectOption("#ocean", "1");
        await page.selectOption("#sand", "2");
        await page.selectOption("#lakes", "2");
        await page.click("#terrainOptions summary");
      }
      await page.selectOption("#startingAge", "5");
      await page.fill("#mapSeed", "4122077388");
      await page.click("#replace");
      await page.waitForFunction(() => !inMenu);
      const views = await page.evaluate(() => {
        started = false;
        scene(0);
        const tiles = $("groundTiles");
        if (!renderer || tiles.naturalWidth !== 1024 || tiles.naturalHeight !== 1024)
          throw Error("Missing ground materials");
        const saved = seed, image = terrain.cover;
        // Both relief layers share existing samplers. Only alpha may change.
        const tile = document.createElement("canvas");
        tile.width = tile.height = 512;
        const brush = tile.getContext("2d");
        brush.drawImage(tiles, 0, 0);
        const original = brush.getImageData(0, 0, 512, 512).data;
        const counts = [false, true].map(clumps => {
          const a = meadowRelief(tile, clumps).data;
          const b = meadowRelief(tile, clumps).data;
          let bright = 0, dark = 0;
          for (let i = 0; i < a.length; i++) {
            if (a[i] !== b[i] || (i % 4 !== 3 && a[i] !== original[i]))
              throw Error("Grass relief changed on redraw or altered the base material");
            if (i % 4 !== 3) continue;
            if (a[i] > 155) bright++;
            if (a[i] < 100) dark++;
          }
          if (!bright || !dark) throw Error("Missing grass highlights or roots");
          return bright + dark;
        });
        if (counts[0] < counts[1] * 2) throw Error("Tufts crowd out the short grass");
        const {cols,rows} = groundGrid();
        const margins = groundMargins(state,cols,rows);
        const copy = groundMargins(state,cols,rows);
        if (margins.some((v,i)=>!Number.isFinite(v) || v!==copy[i] || Math.abs(v)>1))
          throw Error("Unstable terrain margins");
        if (state.groves.length && !margins.some(v=>v<-.1)) throw Error("Missing woodland floor");
        if (state.mountains.length && !margins.some(v=>v>.1)) throw Error("Missing rocky slopes");
        const repeat = groundCover(state);
        if (seed !== saved || repeat.toDataURL() !== image.toDataURL())
          throw Error("Ground cover changed on redraw or altered map randomness");
        if (state.size) {
          const { boards, frame } = timberCrossings(state);
          if (boards.vertices.length || frame.vertices.length) throw Error("Twin Fords bridge on frontier");
          if (image.width !== 1 || image.height !== 1) throw Error("Twin Fords mask on frontier");
          if(state.info.regions?.length){
            const views=new Map();
            for(const r of state.info.regions){
              const [x,y]=r.pos;
              views.set(r.kind,[r.kind,x,y-10,7.5]);
              for(const distant of [true,false]){
                const m=new Mesh();
                landmark(m,r.kind,x,y,distant);
                regionalCover(m,r.kind,x,y,distant);
                if(!m.vertices.length || !m.vertices.every(Number.isFinite))
                  throw Error("Invalid landmark "+r.kind);
              }
            }
            if(views.size!==6 || saved!==seed) throw Error("Incomplete region coverage");
            return [...views.values()];
          }
          if (state.terrain.mountains) {
            const [x, y] = state.mountains[0];
            return [["peak", x, y - 35, 6], ["ridge", x, y - 35, 3.6]];
          }
          const [x, y] = state.lakes[0];
          return [["lake", x, y, 6], ["coast", 450, 0, 4]];
        }
        // Plateau coordinates are already in world space. Applying the
        // model origin again would place the stone rim across the map.
        const rim = scenery({ size: 1, groves: [], mountains: [],
          info: { regions: [{ kind: "Plateau", pos: [450, 300] }] } }, false);
        for (let i = 0; i < rim.vertices.length; i += stride) {
          if (Math.abs(rim.vertices[i] - 450) > 110 || Math.abs(rim.vertices[i + 1] - 246) > 18)
            throw Error("Misplaced plateau rim");
        }
        function sample([x, y]) {
          return image.getContext("2d").getImageData((x - leftEdge) / 2, (y - topEdge) / 2, 1, 1).data;
        }
        for (const lane of [0, 1]) {
          if (sample(trailPoint(lane, 46, 8))[0] < 210 ||
              sample(trailPoint(lane, 46, 40))[0] !== 0 ||
              sample(atlas.river.decks[lane][1])[2] !== 255) throw Error("Misaligned road or deck");
        }
        for (const side of [-1, 1]) {
          if (sample([bankEdge(360, side), 360])[1] < 160 || sample([river(360), 360])[1] !== 0)
            throw Error("Gravel lost the waterline");
        }
        const [gx, gy] = state.groves[0];
        return [["north", ...atlas.river.decks[0][1], 9], ["south", ...atlas.river.decks[1][1], 9],
          ["grove", gx, gy - 16, 9], ["stand", 494, 425, 12], ["stone", 24, 230, 12],
          ["food", 416, 460, 12], ["bank", 580, 449, 4.6], ["road", 471, 407, 10], ["shore", 675, 360, 11],
          ["far", 560, 355, 2.4], ["home", 303, 305, 6]];
      });
      if (mode === "fords"){
        await page.evaluate(checkCamera);
        await page.evaluate(checkPaths);
        await page.evaluate(checkHabitat);
      }
      if(mode==="regions") await page.evaluate(()=>{
        const old=c, original=state, sight=vision, mode=$("weatherEffects"), saved=mode.value;
        const overlay=document.createElement("canvas");
        overlay.width=420;overlay.height=360;
        const blank=overlay.toDataURL();
        try{
          c=overlay.getContext("2d");
          for(const kind of ["Volcano","Swamp"]){
            const r=original.info.regions.find(r=>r.kind===kind);
            [cx,cy]=r.pos;
            function air(time){
              state={...original,time,info:{...original.info,regions:[r],weather:null}};
              c.clearRect(0,0,420,360);
              c.save();c.translate(210-cx,180-cy);regionalAir();c.restore();
              return overlay.toDataURL();
            }
            vision=null;
            mode.value="full";
            const first=air(132);
            if(first===blank || first===air(133) || first!==air(132)) throw Error("Unstable regional air "+kind);
            vision={visible:()=>false};
            if(air(132)!==blank) throw Error("Regional air disclosed through fog");
            vision=null;mode.value="reduced";
            if(air(132)!==blank) throw Error("Regional air ignores reduced motion");
          }
        }finally{c=old;state=original;vision=sight;mode.value=saved}
      });
      for (const [name, x, y, z] of views) {
        const url = await page.evaluate(([name, x, y, z]) => {
          cx = x;
          cy = y;
          zoom = z;
          camera();
          scene(0);
          const canvas = renderer.render(0), gl = canvas.getContext("webgl");
          if (gl.getError() || gl.isContextLost()) throw Error("WebGL terrain render failed");
          const first = canvas.toDataURL();
          function pixels() {
            const rgba = new Uint8Array(canvas.width * canvas.height * 4);
            gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
            return rgba;
          }
          const raw = pixels();
          renderer.render(1);
          const next = pixels();
          renderer.render(2);
          if (["shore", "lake", "coast", "north", "south"].includes(name)) {
            // Sample open water away from animated foliage. Both bridges
            // must keep the planks still while the downstream wake moves.
            const deck = name === "north" || name === "south";
            const patch = (image, offset) => {
              const values = [];
              const row = Math.round(canvas.height * ((innerHeight + 74) / 2 - scale * offset) / innerHeight);
              for (let y = row - 8; y < row + 8; y++)
                for (let x = (canvas.width >> 1) - 12; x < (canvas.width >> 1) + 12; x++)
                  values.push(image[4 * (y * canvas.width + x) + 1]);
              return values;
            };
            const offset = deck ? 34 : name === "coast" ? -38 : 0;
            // The sheltered lake phase advances at 17% of river speed.
            if (name === "lake") renderer.render(7);
            const moving = pixels();
            const diff = (a, b, y) => {
              const before = patch(a, y);
              return patch(b, y).filter((v, i) => Math.abs(v - before[i]) > 2).length;
            };
            if (diff(next, moving, offset) < 40) throw Error("Frozen water in " + name);
            if (deck && diff(next, moving, 0)) throw Error("Moving deck in " + name);
            const mode = $("weatherEffects"), saved = mode.value;
            mode.value = "reduced";
            renderer.render(1);
            const still = pixels();
            renderer.render(name === "lake" ? 7 : 2);
            if (diff(still, pixels(), offset)) throw Error("Water ignores reduced motion in " + name);
            mode.value = saved;
          }
          renderer.render(0);
          // Resolving multisampled triangle edges into a texture can round
          // color channels slightly. Alpha must remain fully opaque.
          let delta = 0;
          pixels().forEach((v, i) => {
            const difference = Math.abs(v - raw[i]);
            if (difference > 4 || (i % 4 === 3 && v !== 255)) throw Error("Snapshot mismatch in " + name);
            delta += difference;
          });
          if (delta / raw.length > .01) throw Error("Excessive color drift in " + name);
          if (name === "grove") {
            const preference = $("weatherEffects");
            const saved = preference.value;
            preference.value = "full";
            renderer.render(1);
            const moving = pixels();
            renderer.render(2);
            if (!pixels().some((v, i) => v !== moving[i])) throw Error("Frozen canopy");
            preference.value = "reduced";
            renderer.render(2);
            const still = pixels();
            renderer.render(3);
            if (pixels().some((v, i) => v !== still[i])) throw Error("Canopy ignores reduced motion");
            preference.value = saved;
          }
          if (["grove", "shore", "ridge", "road"].includes(name)) {
            const copy = gl.copyTexImage2D;
            let copies = 0;
            gl.copyTexImage2D = function (...args) {
              copies++;
              return copy.apply(this, args);
            };
            try {
              const baseX = cx, baseY = cy;
              for (const [dx, dy] of [[73, -42], [-119.5, 47.25], [0, 0]]) {
                const previousX = cx, previousY = cy;
                cx = baseX + dx / scale;
                cy = baseY + dy / scale;
                camera();
                const shiftX = (cx - previousX) * scale * canvas.width / innerWidth;
                const shiftY = (previousY - cy) * scale * canvas.height / innerHeight;
                const before = copies;
                renderer.render(0);
                const moving = pixels();
                if (copies !== before) throw Error("Copied a short pan in " + name);
                // A paused frame at the same clock must still settle to an
                // independently shaded reference with no interpolation.
                renderer.render(0);
                if (copies !== before + 1) throw Error("Missing pan refresh in " + name);
                const still = pixels();
                let error = 0, border = 0, samples = 0;
                for (let i = 0; i < still.length; i++) {
                  const diff = Math.abs(still[i] - moving[i]);
                  if (i % 4 === 3 && moving[i] !== 255) throw Error("Transparent pan");
                  error += diff;
                  const u = (i >> 2) % canvas.width + shiftX;
                  const v = Math.floor((i >> 2) / canvas.width) + shiftY;
                  if (u < -1 || u > canvas.width || v < -1 || v > canvas.height) {
                    border += diff;
                    samples++;
                  }
                }
                // One bilinear lookup can soften subpixel motion. The strip
                // outside the snapshot should match fresh shading exactly.
                if (error / still.length > 2.5 || !samples || border / samples > .01)
                  throw Error("Terrain misaligned during pan in " + name);
                if (dx === 0 && still.some((v, i) => Math.abs(v - raw[i]) > 4))
                  throw Error("Terrain drift after pan in " + name);
              }
            } finally {
              gl.copyTexImage2D = copy;
            }
          }
          if (gl.getError()) throw Error("WebGL ground snapshot failed");
          return first;
        }, [name, x, y, z]);
        await fs.writeFile("target/art/terrain/" + name + ".png", Buffer.from(url.split(",")[1], "base64"));
      }
      if (mode === "fords") {
        const reflections = [];
        for (const [name, time] of [["river-noon", 80], ["river-dusk", 160], ["river-night", 200]]) {
          const riverView = await page.evaluate(time => {
            const original = state;
            try {
              const front = { kind: "Rain", edge: leftEdge, duration: 26, velocity: 24,
                wind: 16, sight: 85, speed: 90 };
              state = { ...state, time, phase: 0, info: { ...state.info, weather: [front, front] } };
              cx = river(360);
              cy = 360;
              zoom = 10;
              scene(0);
              // Read the raw water before the atmospheric overlay can tint it.
              const gl = renderer.render(0).getContext("webgl");
              const water = new Uint8Array(96 * 96 * 4);
              gl.readPixels((gl.drawingBufferWidth >> 1) - 48, (gl.drawingBufferHeight >> 1) - 48,
                96, 96, gl.RGBA, gl.UNSIGNED_BYTE, water);
              let warmth = 0;
              for (let i = 0; i < water.length; i += 4) warmth += water[i] - water[i + 2];
              return { image: world.toDataURL(), warmth: warmth / (96 * 96) };
            } finally {
              state = original;
            }
          }, time);
          await fs.writeFile("target/art/terrain/" + name + ".png", Buffer.from(riverView.image.split(",")[1], "base64"));
          reflections.push(riverView.warmth);
        }
        assert.ok(reflections[1] > Math.max(reflections[0], reflections[2]) + 5, "Missing dusk reflection");
        for (const lane of [0, 1]) {
          const image = await page.evaluate(lane => {
            reset(true);
            started = false;
            const deck = atlas.river.decks[lane];
            [cx, cy] = deck[1];
            zoom = 12;
            camera();
            input(sim, "[4]");
            if (!sim.explore(...deck[2])) throw Error("Crossing order rejected");
            let portrait, approach = false;
            for (let i = 0; i < 300; i++) {
              sim.command(1);
              read();
              const worker = state.workers.find(w => w.id === 4);
              const dx = worker.x - cx;
              if (dx < -96) continue;
              if (dx >= 96) {
                if (!approach || !portrait) throw Error("Skipped deck");
                return portrait;
              }
              const expected = cy + Math.abs(dx) * (deck[0][1] - cy) / (cx - deck[0][0]);
              if (Math.abs(worker.y - expected) > 2) throw Error("Worker left deck " + JSON.stringify([lane,dx,worker.y,expected]));
              if (dx < -60) approach = true;
              if (Math.abs(dx) <= 60) {
                const body = new Mesh();
                actor(body, worker, 0, false);
                if (body.z !== 8) throw Error("Feet below raised deck");
              }
              if (!portrait && Math.abs(dx) < 6) {
                scene(0);
                const canvas = renderer.render(0);
                portrait = canvas.toDataURL();
              }
            }
            throw Error("Worker never crossed lane " + lane);
          }, lane);
          await fs.writeFile("target/art/terrain/crossing-" + lane + ".png", Buffer.from(image.split(",")[1], "base64"));
        }
        for (const lane of [2, 3]) {
          const frames = await page.evaluate(capturePontoon, lane);
          for (const [name, url] of Object.entries(frames))
            await fs.writeFile("target/art/terrain/pontoon-" + lane + "-" + name + ".png",
              Buffer.from(url.split(",")[1], "base64"));
        }
        const street = await page.evaluate(captureStreet);
        await fs.writeFile("target/art/terrain/street.png", Buffer.from(street.split(",")[1], "base64"));
        const doorstep = await page.evaluate(() => {
          const view = [cx, cy, zoom];
          cx = 441;
          cy = 330;
          zoom = 12;
          scene(0);
          const image = renderer.render(0).toDataURL();
          [cx, cy, zoom] = view;
          scene(0);
          return image;
        });
        await fs.writeFile("target/art/terrain/doorstep.png", Buffer.from(doorstep.split(",")[1], "base64"));
        const lighting = await page.evaluate(() => {
          const view = [cx, cy, zoom], original = state;
          const mode = $("weatherEffects"), saved = mode.value;
          const images = {};
          try {
            cx = 441;
            cy = 307;
            zoom = 12;
            mode.value = "full";
            // Hold the geometry and camera steady to isolate smoke in clear skies.
            function draw(time, weather) {
              state = { ...original, time, phase: 0, info: { ...original.info, weather } };
              scene(0);
              return world.toDataURL();
            }
            draw(45);
            const overlay = document.createElement("canvas");
            overlay.width = innerWidth;
            overlay.height = innerHeight;
            function smoke(time) {
              const previous = c;
              try {
                c = overlay.getContext("2d");
                c.clearRect(0, 0, innerWidth, innerHeight);
                const screen = c.getTransform();
                c.save();
                c.translate(innerWidth / 2 + (leftEdge - cx) * scale,
                  (innerHeight - 74) / 2 + (topEdge - cy) * scale);
                c.scale(scale, scale);
                state = { ...state, time };
                drawWeather(screen);
                c.restore();
                return overlay.toDataURL();
              } finally {
                c = previous;
              }
            }
            const blank = overlay.toDataURL();
            function sky(time,reduced){
              const previous=c;
              try{
                c=overlay.getContext("2d");
                c.fillStyle="#808080";
                c.fillRect(0,0,innerWidth,innerHeight);
                daylight(time,innerWidth,innerHeight,reduced);
                return c.getImageData(0,0,innerWidth,innerHeight).data;
              }finally{c=previous}
            }
            const drift=sky(0,false), cycle=sky(240,false), replay=sky(0,false);
            if(!drift.some((v,i)=>Math.abs(v-cycle[i])>5) || drift.some((v,i)=>v!==replay[i]))
              throw Error("Cloud drift or replay");
            const still=sky(0,true), repeat=sky(240,true);
            if(still.some((v,i)=>Math.abs(v-repeat[i])>1)) throw Error("Moving reduced cloud shadows");
            if(sky(60,false)[(innerWidth-1)*4]<=sky(180,false)[0])
              throw Error("Missing warm sunset");
            const first = smoke(45);
            if (first === smoke(46) || first !== smoke(45))
              throw Error("Chimney motion missing or unstable");
            const sight = vision;
            try {
              vision = { visible: () => false };
              if (smoke(45) !== blank) throw Error("Hidden house emitted smoke");
            } finally {
              vision = sight;
            }
            mode.value = "reduced";
            if (smoke(45) !== blank || smoke(46) !== blank) throw Error("Smoke ignores reduced motion");
            mode.value = "full";
            const front = { kind: "Rain", edge: cx - 150, duration: 26, velocity: 24,
              wind: 16, sight: 85, speed: 90 };
            const weather = [front, front];
            // The front is still off screen. Check the raw pane light before
            // compositing daylight, smoke and the moving cloud field.
            const canvas = renderer.render(0), gl = canvas.getContext("webgl");
            const pixels = new Uint8Array(canvas.width * canvas.height * 4);
            function lamps() {
              gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
              let lit = 0;
              for (let i = 0; i < pixels.length; i += 4)
                if (pixels[i] > 145 && pixels[i] > 1.6 * pixels[i + 1]) lit++;
              return lit;
            }
            images.noon = draw(80, weather);
            const baseline = lamps();
            images.dusk = draw(160, weather);
            images.night = draw(200, weather);
            if (lamps() < baseline + 20) throw Error("Unlit night windows");
            images.arrival = draw(160, [{ ...front, edge: cx + 55 }, front]);
            return images;
          } finally {
            [cx, cy, zoom] = view;
            mode.value = saved;
            state = original;
            scene(0);
          }
        });
        for (const [name, url] of Object.entries(lighting))
          await fs.writeFile("target/art/terrain/" + name + ".png", Buffer.from(url.split(",")[1], "base64"));
        for (const kind of ["Rain", "Snow", "Fog", "Wind"]) {
          const url = await page.evaluate(kind => {
            const original = state;
            const mode = $("weatherEffects");
            const saved = mode.value;
            const velocity = kind === "Snow" ? -24 : 24;
            const front = { kind, edge: cx + 13 * velocity, duration: 26, velocity,
              wind: kind === "Wind" ? 48 : Math.sign(velocity) * 19, sight: 85, speed: 90 };
            try {
              mode.value = "reduced";
              const canvas = renderer.render(0);
              const gl = canvas.getContext("webgl");
              function surface() {
                const data = new Uint8Array(canvas.width * canvas.height * 4);
                gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
                return data;
              }
              const time=kind==="Wind"?75:15;
              const distant={...front,edge:cx-10000};
              function compare(day,f){
                // Isolate the seasonal surface from worker and herd animation.
                const fixed=f?original:{...original,sites:[],workers:[],units:[],resources:[],shoals:[]};
                state={...fixed,time:day,phase:0,info:{...original.info,outlook:null,weather:f?[f,f]:null}};
                scene(0);
                return surface();
              }
              if(kind==="Wind"){
                const spring=compare(15), autumn=compare(75), winter=compare(105);
                if(!autumn.some((v,i)=>i%4===1 && Math.abs(v-spring[i])>6))
                  throw Error("Missing autumn tint");
                if(!winter.some((v,i)=>i%4===2 && v>spring[i]+25))
                  throw Error("Missing winter frost");
                if(!compare(135).every((v,i)=>v===spring[i]))
                  throw Error("Season failed to repeat");
              }
              const dry=compare(time,distant);
              if(kind==="Snow" || kind==="Rain"){
                const trace=compare(time,{...front,edge:cx+28*velocity});
                const center=4*(Math.floor(canvas.height/2)*canvas.width+Math.floor(canvas.width/2));
                if(!trace.subarray(center-160,center+160).some((v,i)=>Math.abs(v-dry[center-160+i])>4))
                  throw Error("Surface cleared before thaw or drainage");
              }
              const wet=compare(time,front);
              let changed = 0;
              for (let i = 0; i < dry.length; i += 4)
                if (Math.abs(wet[i + 1] - dry[i + 1]) > 6) changed++;
              const fraction = changed / (canvas.width * canvas.height);
              if (kind === "Rain" || kind === "Snow" ? fraction < .15 : fraction > .001)
                throw Error("Unexpected surface response to " + kind);
              const still = world.toDataURL();
              mode.value = "full";
              scene(0);
              const frame = world.toDataURL();
              scene(0);
              if (frame !== world.toDataURL()) throw Error("Unstable paused " + kind);
              if (frame === still) throw Error("Reduced motion ignored for " + kind);
              state = { ...state, time: state.time + 1 };
              scene(0);
              if (frame === world.toDataURL()) throw Error("Frozen " + kind);
              return frame;
            } finally {
              mode.value = saved;
              state = original;
              scene(0);
            }
          }, kind);
          await fs.writeFile("target/art/terrain/" + kind + ".png", Buffer.from(url.split(",")[1], "base64"));
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log("Ground materials, route alignment, weather and shoreline checks passed");
  } finally {
    await browser.close();
  }
}
review().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

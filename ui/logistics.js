// Passenger lists are read on demand so they never enter fogged snapshots.
const operations = {
  scan: [
    "Satellite",
    "◉",
    "Click the map or minimap to reveal a region, even through fog. Each launch spends 100 energy.",
  ],
  laser: [
    "Zenith laser",
    "⟡",
    "Choose any map or minimap location. All units and buildings inside the circle will be destroyed, including allies.",
  ],
  load: [
    "Load",
    "↥",
    "Choose nearby ground troops or idle Citizens. Heroes and units in training stay behind. Stop before boarding.",
  ],
  drop: ["Unload", "↧", "Click clear land inside the loading circle. One order disembarks everyone."],
  collect: ["Collect", "◆", "Load a nearby deposit. The cargo counts as income only after delivery."],
  deliver: [
    "Deliver",
    "↧",
    "Stop within the loading radius of a friendly settlement, depot, airport or docks to deposit the cargo.",
  ],
  fire: [
    "Launch",
    "◎",
    "Click anywhere on the battlefield or minimap, then confirm. Allies and your own troops take damage too.",
  ],
};
const targeting = () => orbitalAim(aiming) || aiming === "fire" || aiming === "drop";
function manifest(u) {
  const h = u.hold;
  return h.passengers
    ? h.crew.length + " / " + h.capacity + " aboard"
    : h.goods
      ? h.goods[1] + " " + h.goods[0]
      : "Empty · " + h.capacity + " cargo";
}
function cargoOrders(u) {
  const h = u.hold;
  const keys = h.passengers ? ["load", "drop"] : [h.goods ? "deliver" : "collect"];
  return keys.map((key) => ({
    key,
    name: operations[key][0],
    payment: manifest(u),
    reason:
      u.route.length || u.flight?.status === "Refueling run"
        ? "Stop first"
        : key === "drop" && !h.crew.length
          ? "Empty"
          : key === "load" && h.crew.length >= h.capacity
            ? "Full"
            : null,
  }));
}
function finishOperation(ok, success, error) {
  if (!ok) {
    hint(error);
    return false;
  }
  aiming = "";
  started = true;
  read();
  hint(success);
  return true;
}
function transportOrder(u, key, preselected = []) {
  hideUpgradeTip();
  if (orbitalAim(key) && !canAimOrbit(u,key)) return;
  if (orbitalAim(key) || key === "fire" || key === "drop") {
    aiming = aiming === key ? "" : key;
    notice = "";
    update();
    return;
  }
  if (key === "deliver") {
    finishOperation(
      sim.unload(u.id, 0, 0),
      "Cargo delivered",
      "Move within the loading radius of a working settlement, depot, airport or docks",
    );
    return;
  }
  const panel = $("cargoPanel"),
    list = $("cargoList"),
    btn = $("cargoGo"),
    h = u.hold;
  stopCamera();
  list.replaceChildren();
  $("cargoTitle").textContent = u.name + " · " + manifest(u);
  $("cargoHint").textContent = operations[key][2];
  const picks = new Set();
  function sync() {
    btn.disabled = !picks.size;
    btn.textContent = h.passengers
      ? "Board " + picks.size + " / " + (h.capacity - h.crew.length)
      : "Collect cargo";
    for (const el of list.querySelectorAll("input"))
      el.disabled = h.passengers && !el.checked && picks.size + h.crew.length >= h.capacity;
  }
  const candidates = h.passengers
    ? JSON.parse(output(sim, sim.boardable(u.id)))
        .map((id) => people().find((v) => v.id === id))
        .filter(Boolean)
    : state.resources.filter((r) => Math.hypot(r.x - u.x, r.y - u.y) <= u.hold.reach);
  for (const v of candidates) {
    const label = document.createElement("label"),
      box = document.createElement("input");
    box.type = h.passengers ? "checkbox" : "radio";
    box.name = "payload";
    if (h.passengers && preselected.includes(v.id) && picks.size + h.crew.length < h.capacity) {
      picks.add(v.id);
      box.checked = true;
    }
    box.onchange = () => {
      if (!h.passengers) picks.clear();
      if (box.checked) picks.add(v.id);
      else picks.delete(v.id);
      sync();
    };
    label.append(
      box,
      " " +
        v.name +
        (h.passengers
          ? " #" + v.id + " · " + v.hp + " HP"
          : " · " + Math.min(v.remaining, h.capacity) + " available to load"),
    );
    list.append(label);
  }
  if (!candidates.length)
    list.textContent =
      "Nothing in range. Move within " +
      u.hold.reach +
      " of " +
      (h.passengers ? "troops or idle Citizens." : "a visible resource deposit.");
  btn.onclick = () => {
    input(sim, JSON.stringify([...picks]));
    if (finishOperation(sim.embark(u.id), "Loaded · Right-click to move", "Stop the vehicle and check range"))
      panel.close();
    else $("cargoHint").textContent = notice;
  };
  sync();
  panel.showModal();
}
$("cargoClose").onclick = () => $("cargoPanel").close();
$("cargoPanel").onclose = () => {
  last = undefined;
};
function targetOperation(x, y) {
  const u = inspect();
  if (!u || paused || state.result) return;
  if (orbitalAim(aiming)) return targetOrbit(u, x, y);
  if (aiming === "drop") {
    finishOperation(
      sim.unload(u.id, x, y),
      "Passengers disembarked",
      "Select open land within " + u.hold.reach,
    );
    return;
  }
  if (
    !confirm(
      "Launch nuclear missile at " +
        Math.round(x) +
        ", " +
        Math.round(y) +
        "?\nImpact in " +
        atlas.flightTime +
        "s. All factions within " +
        atlas.blast +
        " take damage, including your own.",
    )
  )
    return;
  finishOperation(
    sim.launch(u.id, x, y),
    "Launch confirmed",
    "Target must be inside the map and missile ready",
  );
}
function impactNotices() {
  const incoming = (button, name, shot) => {
    button.hidden = !!state.result || !(shot?.impact > state.time);
    if (button.hidden) {
      button.onclick = null;
      return;
    }
    const text = "⚠ " + name + " impact · " + (shot.impact - state.time) + "s · Locate";
    if (button.textContent !== text) button.textContent = text;
    button.onclick = () => {
      cancelTravel();
      [cx, cy] = shot.target;
      camera();
    };
  };
  incoming(
    $("missileAlert"),
    "Nuclear",
    state.info.launches?.find((m) => m.impact > state.time),
  );
  incoming($("orbitAlert"), "Zenith", state.info.orbit?.strike);
}
// A billow has a sunlit upper rim, a denser underside and a broken edge.
// Bake the noise once. All motion comes from the saved impact clock.
let blastClouds;
function blastBillow(hot,phase){
  const tile=document.createElement("canvas");
  tile.width=tile.height=128;
  const ctx=tile.getContext("2d"), image=ctx.createImageData(128,128);
  cloudTile ??= cloudDensity();
  const grain=cloudTile.getContext("2d").getImageData(0,0,256,256).data;
  const sample=(x,y)=>grain[4*((x&255)+256*(y&255))+3]/255-.5;
  for(let j=0;j<128;j++) for(let i=0;i<128;i++){
    const x=(i-64)/51, y=(j-64)/51, off=(j*128+i)*4;
    const noise=sample(i+phase,j)*.62+sample(i*3,j*3+phase)*.26+sample(i*7+phase,j*7)*.12;
    const depth=1-x*x-y*y+.63*noise;
    if(depth<=0) continue;
    const shade=clamp(.31-.26*x-.36*y+.28*Math.sqrt(depth)+.48*noise,0,1);
    image.data[off]=hot?175+155*shade:47+192*shade;
    image.data[off+1]=hot?33+197*shade:40+185*shade;
    image.data[off+2]=hot?7+145*shade**3:37+172*shade;
    image.data[off+3]=246*clamp(depth*3.7,0,1);
  }
  ctx.putImageData(image,0,0);
  return tile;
}
function mushroomCloud(x,y,age,radius,still){
  if(age<0 || age>=3) return;
  const t=still || state.result ? 1.65 : age;
  const rise=1-Math.exp(-1.55*t), height=radius*1.88*rise;
  const width=radius*(.12+1.04*(1-Math.exp(-1.9*t)));
  const fade=still? .68 : (1-clamp((t-2.08)/.92,0,1))**2;
  blastClouds ??= [blastBillow(false,0),blastBillow(false,94),blastBillow(true,173)];
  const random=siteRandom(x,y);
  c.save();
  c.translate(x,y-.79*relief(x,y));
  c.globalAlpha*=fade;
  const wave=radius*Math.min(1,Math.sqrt(t*1.32));
  if(!still){
    glow(0,-height*.45,radius*(.48+.63*rise),"#ffb24b",Math.max(0,1-2*t));
    if(t<.8){
      c.strokeStyle="rgba(255,218,157,"+(.68*(1-t/.8))+")";
      c.lineWidth=1.8+5*t;
      c.beginPath();
      c.arc(0,0,wave,0,Math.PI*2);
      c.stroke();
    }
  }
  // Low dust rolls away from the centre while the stem draws debris up.
  for(let i=0;i<32;i++){
    const a=i*2.4, d=wave*(.57+.41*random());
    plume(blastClouds[i%2],Math.cos(a)*d,Math.sin(a)*d*.48,
      radius*(.09+random()*.13),.38*rise*(1-t/3),a+t*.47);
  }
  for(let i=0;i<24;i++){
    const f=(i/24+t*.56)%1;
    const spread=radius*(.15+.24*(2*f-1)**2);
    plume(blastClouds[i%2],Math.sin(i*7.7+t*3)*spread*.42,-f*height,
      spread*(1.2+.49*random()),.9*Math.min(1,f*12),.43*Math.sin(i+t));
  }
  // The cap expands sideways. Its underside curls up around the rim.
  for(let row=0;row<3;row++){
    for(let i=0;i<14;i++){
      const u=(i/13-.5)*2, roll=t*1.9+i*.64+row*2.1;
      const x=u*width*(row===0?.74:.91)+Math.sin(roll)*width*.044;
      const y=-height+width*(.16*(row-1)+u*u*.17-.09+Math.cos(roll)*.046);
      const size=width*(.32+.18*random())*(1-.21*u*u);
      const heat=still?0:clamp(1.65-t*1.48+.19*row-.55*Math.abs(u),0,1);
      plume(blastClouds[i%2],x,y,size,.98,.34*Math.sin(roll));
      if(heat>0) plume(blastClouds[2],x,y+size*.09,size,heat,.37*Math.sin(roll));
    }
  }
  if(!still) glow(0,-height+width*.24,width*.94,"#ff7a25",Math.max(0,.83-t*.53));
  c.restore();
}

// Project the actual hatch on the southeast corner of the launch complex.
// Enemy launch records omit their origin, including under exploration fog.
function siloMouth(from){
  const pad=new Mesh();
  placeBuilding(pad,{kind:"W",x:from[0],y:from[1]});
  const [x,y,z]=pad.point(siloHatch);
  return [x,y-.79*z];
}

function drawHatch(x,y,open){
  c.save();
  c.translate(x,y);
  c.scale(1,.62);
  c.rotate(-.53);
  oval(0,0,9.4,9.4,"#474b48");
  oval(0,0,8.5,8.5,"#161a1b");
  oval(0,1,7.7,7.7,"#090c0e");
  for(const s of [-1,1]){
    c.save();
    c.scale(s,1);
    c.translate(7.6*open,0);
    c.beginPath();
    c.arc(0,0,8.5,-Math.PI/2,Math.PI/2);
    c.clip();
    c.fillStyle="#868a83";
    c.fillRect(0,-9,9,18);
    for(const j of [-5,-2,2,5]){
      line("#585d59",.56,0,j,9,j);
      line("#bdc0b4",.32,0,j-.4,9,j-.4);
    }
    line("#323838",.77,0,-9,0,9);
    line("#b18f50",.65,1,-9,1,9);
    c.restore();
  }
  c.restore();
}

// Shape the casing as narrow strips around an ogive. The highlight tracks
// the light on the map as the body pitches over. No screen-space outline.
function missileSkin(turn){
  const light=.73*Math.cos(turn)+.48*Math.sin(turn);
  const coating=c.createLinearGradient(-7,0,7,0);
  for(let i=0;i<=24;i++){
    const u=i/12-1, n=Math.sqrt(1-u*u);
    const sun=Math.max(0,n*.63-u*light);
    const glint=32*Math.exp(-((u+.42*light)**2)*23);
    const l=Math.round(56+37*n+86*sun+glint);
    coating.addColorStop(i/24,`rgb(${l},${l+3},${l+1})`);
  }
  c.save();
  c.beginPath();
  c.moveTo(0,0);
  c.bezierCurveTo(-2,2,-6.8,16,-7,26);
  c.lineTo(-7,107); c.lineTo(-6,111); c.lineTo(6,111);
  c.lineTo(7,107); c.lineTo(7,26);
  c.bezierCurveTo(6.8,16,2,2,0,0);
  c.clip();
  c.fillStyle=coating;
  c.fillRect(-7,0,14,111);
  c.fillStyle="#2228279e"; c.fillRect(-7,0,14,16);
  c.fillStyle="#313a3bc2"; c.fillRect(-7,99,14,13);
  c.fillStyle="#874d35aa"; c.fillRect(-7,28,14,1.8);
  for(const h of [16,25,31,47,48.5,75,77,95,99,107]){
    line("#23262597",.62,-7,h,7,h);
    line("#ffffef80",.4,-7,h+.56,7,h+.56);
  }
  line("#25292788",1.34,4,34,4,98);
  line("#ccd0bf",.53,3.55,34,3.55,98);
  const grain=siteRandom(31,7);
  for(let i=0;i<74;i++){
    c.fillStyle=i%2 ? "#14171819" : "#f6f2db20";
    c.fillRect(grain()*14-7,grain()*108,.31,grain()*6);
  }
  for(let i=0;i<6;i++)line("#242d2e",.54,-3,36+i,-1+i%2,36+i);
  c.restore();
  poly("#292d2b",-4,111,4,111,5,115,-5,115);
  line("#88877b",.65,-5,114,5,114);
}

function missileFlight(m,elapsed){
  const [x,y]=m.target, [a,b]=m.from ? siloMouth(m.from) : [x,y-400];
  const end=y-.79*relief(x,y), duration=atlas.flightTime-1;
  const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
  // Ease out of the tube before pitching over. Leave a little lateral
  // separation between ascent and descent on near-vertical map routes.
  function position(seconds){
    const s=Math.max(0,seconds-1);
    const v=(s-.38*(1-Math.exp(-s/.38)))/(duration-.38*(1-Math.exp(-duration/.38)));
    const f=ease((v-.095)/.905), arc=4*v*(1-v);
    // Keep lateral velocity through the projected apex. A symmetric
    // sideways arc can stop there and flip the whole body in one frame.
    const offset=(end>=b ? v : v-1)*ease((v-.095)/.29)*ease((1-v)/.32);
    const bend=(x<a?-1:1)*190*Math.exp(-Math.abs(x-a)/150)*offset;
    return [a+(x-a)*f+bend,b+(end-b)*f-(443+.16*Math.abs(end-b))*arc];
  }
  function pose(seconds){
    const [px,py]=position(seconds), [qx,qy]=position(seconds+.001);
    const turn=Math.atan2(qx-px,py-qy);
    return {px,py,turn,tailX:px-115*Math.sin(turn),tailY:py+115*Math.cos(turn)};
  }
  const {px,py,turn,tailX,tailY}=pose(elapsed);
  const burn=ease((elapsed-2.04)/.25)*(1-ease((elapsed-4.3)/.68));
  const clouds=blastClouds ??= [blastBillow(false,0),blastBillow(false,94),blastBillow(true,173)];
  const random=siteRandom(a,b);
  if(m.from && elapsed<5.6){
    // Project the emerging casing onto the pad, softening as it lifts.
    const height=Math.max(0,(b-py)/.79);
    if(height>0 && height<310){
      c.save();
      c.globalAlpha*=.26*(1-ease(height/310));
      c.lineCap="round";
      const root=Math.max(0,height-115/.79);
      line("#1a1c21",12,a+root*.63,b+root*.25,a+height*.63,b+height*.25);
      c.restore();
    }
    if(elapsed<4)drawHatch(a,b,ease(elapsed/.93)*(1-ease(elapsed-3)));
    // Ground dust rolls radially, then drifts with the vented vapour.
    for(let i=0;i<46;i++){
      const age=elapsed-.88-random()*1.65, angle=i*2.4;
      const speed=20+random()*39, drift=random()*14;
      if(age<=0 || age>3)continue;
      const r=speed*(1-Math.exp(-age*1.46));
      plume(clouds[i%2],a+r*Math.cos(angle)+age*7,b+r*.44*Math.sin(angle)-drift*age,
        6+Math.sqrt(age)*20,.39*ease(age*5)*(1-ease(age/3)),angle+age*.31);
    }
    if(burn && elapsed<2.85)glow(a,b,42,"#d99a5e",.28*burn*(1-ease((elapsed-2.25)/.6)));
  }
  if(elapsed<=1)return;
  // Emission times stay fixed in world space. Old wakes keep expanding
  // after motor cutoff instead of following the nose around the arc.
  for(let i=0;i<135;i++){
    const time=2.05+i*.022, age=elapsed-time;
    if(age<=0 || age>=2.65)continue;
    const p=pose(time), spread=3+age*9, drift=Math.sin(i*7.1);
    const alpha=.43*(1-ease(age/2.65))*(1-ease((time-4.35)/.64));
    plume(clouds[i%2],p.tailX+age*9+spread*drift,p.tailY+spread*Math.cos(i*3.77)-age*6,
      8+Math.sqrt(age)*(14+4*drift),alpha,i*.41+age*.33);
  }
  c.save();
  if(elapsed<2.32){
    c.beginPath();c.rect(a-100,b-450,200,453);c.clip();
  }
  c.translate(px,py);
  c.rotate(turn);
  if(burn){
    c.save();
    c.translate(0,115);
    c.globalAlpha*=burn;
    c.globalCompositeOperation="lighter";
    c.scale(1,1+.07*Math.sin(elapsed*29));
    // Layer elongated lobes of decreasing temperature and opacity.
    for(const [h,w,l,tint] of [[29,15,46,"#ad562260"],[17,8,31,"#f491428c"],[8,5,20,"#fff2c3ed"]]){
      c.save(); c.translate(0,h); c.scale(w,l);
      const jet=c.createRadialGradient(0,0,0,0,0,1);
      jet.addColorStop(0,tint);jet.addColorStop(1,"#ff963300");
      c.fillStyle=jet;c.fillRect(-1,-1,2,2);c.restore();
    }
    c.restore();
  }
  missileSkin(turn);
  c.restore();
  if(burn)glow(tailX,tailY,12,"#ffd698",burn*.64);
}

function drawOperations() {
  const u = inspect();
  function circle(x, y, r, color) {
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color + "22";
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 2 / scale;
    c.setLineDash([7 / scale, 5 / scale]);
    c.stroke();
    c.restore();
  }
  if (u?.hold) circle(u.x, u.y, u.hold.reach, "#76f6dc");
  drawOrbit(circle);
  if (targeting() && !orbitalAim(aiming) && hover) {
    const [x, y] = pointer;
    circle(x, y, aiming === "fire" ? atlas.blast : 14, aiming === "fire" ? "#ff6b48" : "#9af4dc");
    if (aiming === "fire") circle(x, y, 65, "#ffb34e");
  }
  const still=quietFire() || reduceWeather();
  for (const m of state.info.launches || []) {
    const [x, y] = m.target,
      eta = m.impact - state.time - volleyTime(),
      r = atlas.blast;
    if (eta > 0) {
      circle(x, y, r, "#ff6b48");
      label(x, y - 25, "Impact · " + Math.ceil(eta) + "s", "#ff8663");
      if (still) continue;
      missileFlight(m,atlas.flightTime-eta);
    } else mushroomCloud(x,y,-eta,r,still);
  }
}

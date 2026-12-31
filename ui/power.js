// Rust supplies the tier definitions, local forecast and live relay graph.
const powerUnits = (hundredths) => String(hundredths / 100);
function togglePower(open) {
  $("powerPanel").hidden = !open;
  $("powerButton").setAttribute("aria-expanded", String(open));
  if (open) {
    toggleStudy(false);
    toggleLedger(false);
    updatePower(state.info.energy);
  }
}
$("powerButton").onclick = () => togglePower($("powerPanel").hidden);
$("powerClose").onclick = () => togglePower(false);

function updatePower(g) {
  const button = $("powerButton"), report = $("gridReport");
  button.hidden = report.hidden = !g;
  if (!g) {
    if (!$("powerPanel").hidden) togglePower(false);
    return;
  }
  $("energyStock").textContent = "⚡ " + powerUnits(g.stock);
  button.title = "Energy production +" + powerUnits(g.rate) + "/s · Demand " + powerUnits(g.demand) + "/s";
  const deficit = g.demand - g.rate;
  const status =
    g.used < g.demand
      ? "Brownout · backup systems active"
      : deficit > 0
        ? Math.floor(g.stock / deficit) + "s of reserves"
        : g.stock >= g.capacity * 100
          ? "Storage full"
          : "Grid stable";
  report.textContent = [
    "Energy · " + powerUnits(g.stock) + " stored · +" + powerUnits(g.rate) + " per second",
    "Capacity " + g.capacity + " · Demand " + powerUnits(g.demand) + "/s · Used " + powerUnits(g.used) + "/s",
    (g.day ? "Day" : "Night") + " · In 30s +" + powerUnits(g.forecast) + "/s · " + status,
    "Teal lines carry power · Red rings need a link",
  ].join("\n");
  if ($("powerPanel").hidden) return;
  $("powerRate").textContent = powerUnits(g.rate) + "/s";
  $("powerDemand").textContent = powerUnits(g.demand) + "/s";
  $("powerUsed").textContent = powerUnits(g.used) + "/s";
  $("powerStorage").textContent = powerUnits(g.stock) + " / " + g.capacity;
  $("powerForecast").textContent = powerUnits(g.forecast) + "/s";
  $("gridStatus").textContent = (g.day ? "Day" : "Night") + " · " + status;
  const sources = [];
  for (const site of state.sites) {
    if (site.side || g.rates[site.id] === undefined) continue;
    sources.push(site.name + " · " + powerUnits(g.rates[site.id]) + " energy/s");
  }
  $("powerSources").textContent = sources.join("\n") || "No generators yet.";
}
function powerBenefit(kind, level) {
  const tier = atlas.electric[kind]?.[level];
  if (kind === "«" && state.info.factoryBonus)
    return tier.benefit.replace(/\+\d+%/, "+" + state.info.factoryBonus[level] + "%");
  return tier?.benefit;
}
function powerStatus(b) {
  const g = state.info.energy,
    t = atlas.electric[b.kind][levelOfWard(b)];
  if (b.offline) return "Upgrading · Offline";
  if (b.kind === "¶") return t.benefit;
  if (t.output) {
    if (b.kind === "þ" && b.hp * 4 < b.max) return "Safety shutdown · Repair to 25% HP";
    if (b.kind === "¡" && !state.timber && !state.godmode) return "Out of timber";
    if (b.kind === "¦" && g.stock < 10000) return "Containment · Store 100 energy";
    return "+" + powerUnits(g.rates[b.id] || 0) + " energy/s · " + (g.day ? "Day" : "Night");
  }
  if (b.kind !== "§" && !(b.kind === "µ" && state.godmode) && !g.online.includes(b.id))
    return "Disconnected · Extend power from a source";
  return powerBenefit(b.kind, levelOfWard(b));
}
function powerCircle(x, y, r, color) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.strokeStyle = color;
  c.lineWidth = 1.4 / scale;
  c.setLineDash([7, 5]);
  c.stroke();
  c.restore();
}
function gridRange(b) {
  if (b.kind === "v") return 200;
  const tier = atlas.electric[b.kind]?.[levelOfWard(b)];
  return tier && (tier.output || "¨©ª".includes(b.kind)) ? tier.radius : 0;
}
function previewPower(k, x, y) {
  const t = atlas.electric[k][0],
    g = state.info.energy;
  let text = t.name;
  if (t.output) {
    const rate = (a) => powerUnits(sim.power_preview(k.charCodeAt(0), x, y, a));
    text = "+" + rate(0) + "/s now · +" + rate(30) + "/s in 30s";
  } else if (k !== "§" && k !== "¶") {
    const source = state.sites.find(
      (b) => !b.side && g.online.includes(b.id) && Math.hypot(x - b.x, y - b.y) <= gridRange(b),
    );
    text = source ? "Connected · " + source.name : "Outside grid";
    if (source) line("#95f8d7", 2, source.x, source.y, x, y);
  }
  if (t.radius) powerCircle(x, y, t.radius, "#83d9c8");
  label(x, y - 78, text, "#ffe4a3");
}
function drawPowerGrid() {
  const g = state.info.energy,
    b = inspect();
  if (
    !g ||
    placing === "¶" ||
    b?.kind === "¶" ||
    ($("ledger").hidden && $("powerPanel").hidden && !atlas.electric[placing] && (!b?.site || b.side || !atlas.electric[b.kind]))
  )
    return;
  const sites = new Map(
    state.sites.filter((s) => !s.side && s.work === 100 && !s.offline).map((s) => [s.id, s]),
  );
  const live = new Set(g.online);
  for (const [start, end] of g.links) {
    const a = sites.get(start),
      z = sites.get(end);
    if (!a || !z) continue;
    line("#16302f", 4, a.x, a.y, z.x, z.y);
    line("#64e8c6", 2, a.x, a.y, z.x, z.y);
  }
  for (const s of sites.values()) {
    const r = gridRange(s);
    if (r && live.has(s.id) && (s === b || atlas.electric[placing])) powerCircle(s.x, s.y, r, "#7ce7c599");
    if (
      atlas.electric[s.kind] &&
      !live.has(s.id) &&
      s.kind !== "¶" &&
      s.kind !== "§" &&
      !(s.kind === "µ" && state.godmode)
    )
      ring(s.x, s.y, 44, "#ff785f");
  }
  if (b?.site && !b.side && "«®".includes(b.kind) && live.has(b.id))
    powerCircle(b.x, b.y, atlas.electric[b.kind][levelOfWard(b)].radius, "#9bd5ff");
}

// Shared mesh primitives render in the world, construction preview and card portraits.
// The equipment footprint belongs to the installed technology. Rebuild the
// service access, control cabinets and weather protection around it by era.
function gridEnclosure(m,k,age,flag) {
  const steel=finish.steel+0x535d61, concrete=0x0ea8aaa1;
  if(k==="©") {
    if(age>=10) m.band(0,0,0,12,12,10,concrete,.72);
    if(age>=11) m.box(0,0,8,12,10,5,steel);
    if(age>=12) m.box(0,5,9,10,1,2,flag);
    if(age===13) for(const s of [-1,1]) m.joint([s*10,0,0],[s*3,0,14],1.3,0xcad3d4);
    return;
  }
  if(age<10) return;
  const span=k==="þ" ? 34 : 31;
  for(const s of [-1,1]) {
    const x=s*span;
    m.box(x,0,0,3,49,4,concrete);
    if(age>=11) {
      m.box(x,-18,4,4,10,11,steel);
      m.box(x,-18,15,5,11,1.2,0xcbd0c6);
      m.box(x,-13,9,3,1,3,flag);
    }
    if(age>=12) {
      for(const y of [4,21]) m.box(x,y,4,1.2,1.2,7,steel);
      m.box(x,12,11,6,21,1.5,finish.glass+0x385468);
    }
    if(age===13) {
      m.joint([x,-22,4],[x,-12,21],1.5,0xcbcfcb);
      m.joint([x,4,4],[x,-6,21],1.5,0xcbcfcb);
      m.box(x,-9,21,6,11,1.3,0xd4d8cf);
    }
  }
}

function electricModel(m, b, t, flag, age) {
  const k = b.kind,
    n = levelOfWard(b);
  if (!"¡¢£¤¥¦§¨©ª«®µ".includes(k)) return false;
  gridEnclosure(m,k,age,flag);
  const steel = 0x56636b,
    light = 0xced9d4,
    dark = 0x28363e,
    copper = 0xc07840,
    amber = 0xffba53,
    cyan = finish.glass + 0x51888f;
  const pad = (x, y, w, d, h) => {
    m.box(x, y, 1, w, d, h, steel);
    m.box(x, y, h + 1, w + 1, d + 1, 2, light);
    m.box(x, y + d / 2, h - 3, w, 1, 3, flag);
  };
  const mast = (x, y, h) => {
    for (const s of [-1, 1]) {
      m.joint([x + s * 8, y, 0], [x + s * 2, y, h], 2, steel);
      for (let z = 0; z < h - 10; z += 10)
        m.joint([x + s * (8 - (6 * z) / h), y, z], [x - s * (8 - (6 * (z + 10)) / h), y, z + 10], 1, light);
    }
  };
  function loop(x, y, z, r, color, tilt = 0) {
    const point = (a) => [
      x + r * Math.cos(a),
      y + r * Math.sin(a) * Math.cos(tilt),
      z + r * Math.sin(a) * Math.sin(tilt),
    ];
    for (let i = 0; i < 16; i++) m.joint(point((i * Math.PI) / 8), point(((i + 1) * Math.PI) / 8), 2, color);
  }
  m.box(0, 0, -1, k === "©" ? 32 : 65, k === "©" ? 24 : 48, 3, 0x616869);
  if (k === "µ") {
    pad(0, -4, 48, 28, 12);
    for (const side of [-1, 1]) {
      m.box(24 * side, 6, 1, 9, 29, 8, flag);
      for (let i = 0; i < 4; i++) m.box(24 * side, i * 7 - 5, 10, 9, 6, 1, 0x335280);
    }
    for (const x of n ? [-13, 13] : [0]) {
      m.round(x, 0, 14, 6, 12, steel);
      m.round(x, 0, 26, 5, 8, light, 2.4);
      m.round(x, 0, 34, 12, 1, dark);
      m.joint([x, 0, 34], [x, 0, 43], 2, copper);
      loop(x, 0, 35, 12, cyan);
    }
    if (n === 2) {
      mast(0, -15, 61);
      for (const angle of [0, Math.PI / 2]) loop(0, -15, 62, 14, amber, t * 0.45 + angle);
      m.round(0, -15, 57, 4, 12, 0xff6045);
    }
  } else if (k === "¤") {
    const rows = n + 1;
    for (let j = 0; j < rows; j++) {
      const y = (j - (rows - 1) / 2) * 16;
      for (const x of [-19, 19]) m.box(x, y, 0, 2, 3, 10, steel);
      m.joint([-29, y, 9], [29, y, 9], 2, light);
      const p = (x, v) => [x, y + v, 11 - v * 0.55];
      for (let a = 0; a < 7; a++)
        for (let i = 0; i < 3; i++) {
          const x = -28 + a * 8,
            v = -7 + i * 5;
          m.quad(p(x, v), p(x + 7.65, v), p(x + 7.65, v + 4.6), p(x, v + 4.6), i === 0 ? 0x4d86ad : 0x214779);
        }
    }
    m.box(-30, 0, 1, 4, 12, 7, flag);
  } else if (k === "£") {
    for (const [x, y, h] of n
      ? [
          [-21, -11, 39],
          [14, -12, 48],
          [3, 16, 33],
        ]
      : [[0, 0, 49]]) {
      m.round(x, y, 1, 4, h, light, 0.42, 8);
      m.box(x, y, h, 5, 12, 5, flag);
      m.joint([x, y, h + 2], [x, y + 9, h + 2], 3, steel);
      for (let i = 0; i < 3; i++) {
        const a = t * 1.7 + (i * 2 * Math.PI) / 3 + x;
        const blade = (r) => [x + r * Math.cos(a), y + 9, h + 2 + r * Math.sin(a)];
        const r = n ? 15 : 22;
        m.joint(blade(0), blade(r - 3), 3.2, light, 1.3);
        m.joint(blade(r - 3), blade(r), 1.3, copper, 0.55);
      }
    }
  } else if (k === "¡" || k === "«") {
    pad(-6, 0, 37, 37, n ? 22 : 16);
    for (let i = 0; i < (n ? 4 : 3); i++) {
      const y = -13 + i * (n ? 9 : 13);
      m.box(-6, y, n ? 24 : 18, 36, 5, 4, dark);
      m.box(-6, y + 2, n ? 26 : 20, 34, 2, 1, amber);
    }
    if (k === "¡") {
      for (let i = 0; i <= n; i++) {
        const y = -10 + i * 21;
        m.round(21, y, 1, 7, 47, 0x955542, 0.64);
        for (let j = 31; j < 46; j += 8) m.round(21, y, j, 5, 4, light);
        m.round(21,y,48,4.8,1,dark);
        m.round(21,y,49,3.9,.24,0x241e1a);
        if(!b.offline) m.vents?.push([...m.point([21,y,49.3]),b.x,b.y,"coal"]);
        m.joint([10,y,11],[21,y,11],5,steel);
      }
      for(const x of [-19,-10,-1,8]){
        m.box(x,19,1,1,1,n?20:14,steel);
        for(const z of [5,10]) m.box(x+4,19,z,6,.9,3,0x94a7a3);
      }
    } else {
      // Fixed-length pick arms work over a roller line beside the hall.
      const rail=finish.steel+0x424c51, top=n?24:18;
      for(const x of [14,28])m.box(x,0,1,1.6,42,7,rail);
      for(let y=-19;y<=19;y+=3)m.joint([14,y,7],[28,y,7],1,light);
      for(const y of [-13,0,13]){
        m.box(21,y,8,10,8,2,rail);
        m.box(21,y,10,7,6,3,0x879290);
      }
      for(const y of n?[-13,13]:[0]){
        m.box(9,y,top-2,6,7,6,rail);
        const angle=(n?.51:.85)+.36*Math.sin(t*1.6+y);
        const elbow=[10+10*Math.cos(angle),y,top+4+10*Math.sin(angle)];
        const wrist=[elbow[0]+11*Math.sin(angle),y,elbow[2]-11*Math.cos(angle)];
        m.joint([10,y,top+4],elbow,2.2,copper);
        m.joint(elbow,wrist,1.8,0xc68b32);
        for(const p of [elbow,wrist])m.joint([p[0],y-2,p[2]],[p[0],y+2,p[2]],2.2,rail);
        for(const s of [-1,1])m.box(wrist[0]+s*2,y,wrist[2]-3,1,2,3,rail);
      }
      // Leave the center bay clear for the door and its loading apron.
      for(const x of [-23,-12,-6,6,11])m.box(x,19,1,1,2,top,rail);
      m.box(0,19,1,11,1.5,11,dark);
      for(let i=0;i<5;i++)m.box(0,20,6+i,10,.6,.84,steel);
      m.box(0,21,12,14,6,1,rail);
      m.box(0,23,11.4,10,.5,.55,b.offline?steel:amber);
      m.box(0,22,0,12,7,1.1,light);
      for(const x of [-6,6])m.round(x,23,1,.64,3.6,amber);
      if(age===13){
        for(const y of [-17,17])m.box(-12,y,top,2,2,12,rail);
        m.box(-12,0,top+12,15,38,2,light);
        for(const y of [-12,0,12])m.box(-12,y,top+14,13,10,.7,finish.glass+0x345663);
      }
    }
  } else if (k === "¢") {
    pad(-18, -4, 23, 29, 15);
    if (n) {
      m.band(9, -1, 2, 38, 43, 28, 0xa4ada6, 0.76);
      for (const x of [-3, 8, 19]) {
        m.box(x, 18, 2, 7, 7, 24, dark);
        m.box(x, 21, 3, 6, 6, 15, 0x54a4b5);
      }
      m.box(9, 0, 30, 42, 39, 3, steel);
    } else {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 + t;
        m.joint([14, 0, 17], [14, 15 * Math.cos(a), 17 + 15 * Math.sin(a)], 3, copper);
        m.box(14, 15 * Math.cos(a), 17 + 15 * Math.sin(a), 16, 3, 3, light);
      }
      m.joint([-15, 0, 17], [27, 0, 17], 4, steel);
    }
  } else if (k === "§") {
    for (let j = 0; j <= n; j++) {
      const y = (j - n / 2) * 15;
      for (const x of [-15, 15]) {
        pad(x, y, 26, 12, 12 + j * 3);
        for (let v = 0; v < 4; v++) m.box(x - 9 + v * 6, y + 6.5, 4, 3, 1, 5, cyan);
      }
    }
  } else if (k === "©") {
    if (n === 0) {
      m.round(0, 0, 1, 3, 46, 0x75583b);
      m.box(0, 0, 43, 38, 4, 3, 0x907451);
      for (const x of [-15, -6, 6, 15]) m.round(x, 0, 44, 2, 5, light);
    } else if (n === 1) {
      mast(0, 0, 58);
      for (const z of [39, 51]) {
        m.box(0, 0, z, 44, 3, 2, steel);
        for (const x of [-20, 20]) m.round(x, 0, z - 7, 2, 7, cyan);
      }
    } else if (n === 2) {
      pad(0, 0, 30, 20, 7);
      for (const x of [-10, 0, 10]) m.box(x, 0, 10, 4, 19, 1, copper);
    } else {
      mast(0, 0, 36);
      m.round(0, 0, 34, 5, 13, light, 4);
      loop(0, 0, 47, 20, cyan);
      m.round(0, 0, 44, 2, 12, copper);
    }
  } else if (k === "¨" || k === "ª") {
    pad(-13, 0, 28, 38, 14 + 4 * n);
    for (let i = 0; i <= n + 1; i++) {
      const y = -16 + (i * 32) / (n + 1);
      m.round(13, y, 2, 4, 16, copper);
      for (let j = 6; j < 18; j += 4) m.round(13, y, j, 5, 2, dark);
      m.joint([13, y, 18], [24, y, 25], 1.5, light);
    }
    m.box(24, 0, 25, 3, 38, 2, flag);
    if (k === "ª") {
      for (const y of [-12, 0, 12]) m.joint([-20, y, 17], [-6, y, 30], 3, amber);
    } else if (n > 0) {
      mast(-15, 0, 24 + 8 * n);
      if (n > 2) loop(-15, 0, 24 + 8 * n, 12, cyan, n === 4 ? 1.4 : 0);
    }
  } else {
    const glow = k === "¦" ? 0xa68cab : k === "®" ? 0x7695ae : 0x72a3a6;
    const rib = finish.steel + 0x46525b;
    m.round(0, 0, 1, 24, 10, steel, 0.9);
    m.round(0, 0, 11, 18, 6, rib);
    // Break the plinth into access panels. Keep a narrow band of team paint.
    m.round(0,0,14,18.4,1.3,flag,1,16);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      m.joint([23*Math.cos(a),23*Math.sin(a),3],[18*Math.cos(a),18*Math.sin(a),16],1.35,light,.89);
    }
    if (k === "®") {
      m.round(0, 0, 16, 8, 24, light, 0.55);
      for (let i = 0; i <= n; i++){
        const z=39+i*7, r=19-i*5;
        for(let j=0;j<4;j++){
          const a=j*Math.PI/2;
          m.joint([0,0,z-6],[r*Math.cos(a),r*Math.sin(a),z],1.15,rib,.8);
        }
        loop(0,0,z,r,glow);
      }
    } else {
      for (let i = 0; i < (k === "¦" ? 3 : n + 1); i++) loop(0, 0, 32, 18 + i * 3, glow, t * 0.4 + i * 1.1);
      m.round(0,0,16,6,11,rib,.78,12);
      m.round(0,0,26,8,12,finish.glass+glow,.9,12);
      for(const z of [26,36])m.round(0,0,z,8.4,2,light,.95,12);
      m.round(0,0,38,6.8,2,rib,.84,12);
      for (const s of [-1, 1]) m.round(26 * s, 0, 1, 5, k === "¦" ? 49 : 32, steel);
    }
  }
  return true;
}

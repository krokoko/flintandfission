// A 2:1 ground plane. Roads follow the two projected grid axes.
let W = 2880,
  H = 1320,
  leftEdge = -720,
  topEdge = -330;
const factionNames = ["Azure", "Crimson", "Amber", "Violet"],
  blue = "#2788d5",
  red = "#ce4832",
  teams = [blue, red, "#edaa20", "#9954d3"];
let c,
  seed = 317;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function poly(color, ...p) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function oval(x, y, w, h, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}
function line(color, width, ...p) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function at(x, y, s, fn) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  fn();
  c.restore();
}
function path(lane, t) {
  const { camps, decks } = atlas.river;
  const a = camps[0],
    b = camps[1],
    mid = decks[lane][1];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (mid[1] - a[1]) * (1 - Math.abs(2 * t - 1))];
}

function river(y) {
  // Both sine waves meet the fixed decks at their midpoints.
  const [[, [center, north]], [, [, south]]] = atlas.river.decks;
  const angle = ((y - north) * 2 * Math.PI) / (south - north);
  return center + 24 * Math.sin(angle) + 6 * Math.sin(2 * angle);
}
// Ground units and the planks share this profile. The stone abutments
// land on either bank, with a short ramp down to the unmodified road.
function deckGrade([end, mid]) {
  return (end[1] - mid[1]) / (mid[0] - end[0]);
}
function deckHeight(deck, dx) {
  const [x, y] = deck[1];
  const distance = Math.abs(dx);
  if (distance <= 60) return 8;
  const road = relief(x + Math.sign(dx) * 96, y + deckGrade(deck) * 96);
  return 8 + (road - 8) * (distance - 60) / 36;
}
// The tongue of the pontoon meets the existing road at either end.
function pontoonHeight(deck, x) {
  const [[west, y], , [east]] = deck;
  const ramp = Math.min(x - west, east - x);
  if (ramp >= 35) return 7;
  const bank = relief(x, y);
  return bank + (7 - bank) * clamp(ramp / 35, 0, 1);
}

// Build from the crew's bank. Keep winding and plank grain independent
// of build direction, including the short final board of a partial span.
function pontoonMeshes(project, length, retiring) {
  const deck = atlas.river.decks[project.lane];
  const [[west, y], , [east]] = deck;
  const start = project.bank ? east : west, dir = project.bank ? -1 : 1;
  const xAt = u => start + dir * u;
  const height = u => pontoonHeight(deck, xAt(u));
  const base = new Mesh(), lines = new Mesh();
  base.place(0, y);
  lines.place(0, y);
  const point = (u, v, z = 0) => [xAt(u), v, height(u) + z];
  const wood = finish.wood + 0x66422a, tar = finish.wood + 0x402d21;
  const rope = 0xb19969, band = 0x403c33;
  const random = siteRandom(start, y);
  if (!retiring) {
    const h = height(0);
    lines.box(start, -24, h - 4, 2, 2, 35, wood);
    lines.box(start, -24, h + 29, 2.8, 2.8, 1.8, band);
  }
  for (let u = 0; u < length; u += 7) {
    const end = Math.min(u + 7, length);
    if (end - u < .01) break;
    const l = dir > 0 ? u : end, r = dir > 0 ? end : u;
    const width = 19 + random() * .65;
    const tint = [0x98734c, 0xac875e, 0x896843, 0x97724e][Math.floor(random() * 4)];
    base.quad(point(l,-width), point(r,-width), point(r,width), point(l,width), tint);
    base.quad(point(r,width), point(l,width), point(l,width,-2), point(r,width,-2), wood);
    for (const s of [-1, 1]) {
      const v = s * 16;
      base.joint(point(u,v,-2.3), point(end,v,-2.3), 1.55, tar);
      if (end - u > 3) base.box(xAt(u+2), v, height(u+2), 1, 1.4, .22, band);
    }
  }
  for (let u = 0; u <= length && length > 0; u += 35) {
    const x = xAt(u), h = height(u);
    // Paired curved gunwales, a dark hollow and iron straps form each float.
    if (x > bankEdge(y, -1) + 5 && x < bankEdge(y, 1) - 5) {
      base.box(x, 0, h-7, 10, 52, 3, tar);
      base.box(x, 0, h-4, 8, 52, .3, 0x251e19);
      for (const s of [-1, 1]) {
        base.box(x+s*5, 0, h-7, 1.4, 52, 4.8, wood);
        base.box(x, s*22, h-7.2, 12, 1.8, 5.4, band);
        for (const k of [-1, 1])
          lines.joint([x+k*5, s*25, h-2.2], [x, s*18, h+2], .61, rope);
        const tip = [x, s*35, h-1.2];
        for (const k of [-1, 1]) {
          const corner = [x+k*5, s*26, h-2.2];
          base.joint(corner, tip, .9, wood);
          base.quad(corner, tip, [x,s*33,h-6], [x+k*5,s*26,h-7], tar);
        }
      }
    }
    for (const s of [-1, 1]) {
      const v = 18 * s;
      lines.box(x, v, h-3, 2.3, 2.5, 12, wood);
      lines.box(x, v, h+5.8, 2.65, 2.85, 1.6, rope);
      lines.box(x, v, h+8.8, 2.5, 2.6, .6, 0xc0996b);
      if (u === 0) continue;
      // The rope can only tension once both stakes are in place.
      const knot = i => point(u-35+i*7, v, 6.5-.42*i*(5-i));
      for (let i = 0; i < 5; i++) lines.joint(knot(i), knot(i+1), .65, rope);
    }
  }
  return { base, lines };
}

function walkingHeight(x, y) {
  if (state && !state.size) {
    const project = state.pontoon?.project;
    if (project && !project.work) {
      const deck = atlas.river.decks[project.lane];
      if (x >= deck[0][0] && x <= deck[2][0] && Math.abs(y - deck[1][1]) < 12)
        return pontoonHeight(deck, x);
    }
    for (let i = 0; i < 2; i++) {
      const deck = atlas.river.decks[i], [mid, center] = deck[1];
      const dx = x - mid;
      if (Math.abs(dx) < 96 && Math.abs(y - center - deckGrade(deck) * Math.abs(dx)) < 20)
        return Math.max(relief(x, y), deckHeight(deck, dx));
    }
  }
  return relief(x, y);
}

function timberCrossings(map) {
  const boards = new Mesh(), frame = new Mesh();
  if (map.size) return { boards, frame };
  for (const deck of atlas.river.decks.slice(0, 2)) {
    const [x, y] = deck[1], grade = deckGrade(deck);
    const random = siteRandom(x, y);
    boards.place(x, y);
    frame.place(x, y);
    const point = (dx, offset, z = 0) =>
      [dx, (grade * Math.abs(dx) + offset) / .62, deckHeight(deck, dx) + z];
    const oak = finish.wood + 0x775138, dark = finish.wood + 0x513827;
    const iron = 0x393630, cap = finish.wood + 0xa17b52;
    // Plank ends follow the sloping route on either side of the crown.
    for (let u = -96; u < 96; u += 6) {
      const a = u + .14, b = u + 5.86, width = 20 + random() * .45;
      const color = [0x977451, 0x846348, 0x9c7957, 0x916d4c][Math.floor(random() * 4)];
      boards.quad(point(a,-width), point(b,-width), point(b,width), point(a,width), color);
      boards.quad(point(b,width), point(a,width), point(a,width,-2), point(b,width,-2), 0x61432b);
      // A dark backing closes the seams without exposing moving water.
      boards.quad(point(u,-20,-.45), point(u+6,-20,-.45), point(u+6,20,-.45), point(u,20,-.45), 0x38291e);
      for (const s of [-1, 1]) {
        const v = s * 16;
        boards.quad(point(u+2.45,v-.36,.06), point(u+3.55,v-.36,.06),
          point(u+3.55,v+.36,.06), point(u+2.45,v+.36,.06), iron);
      }
    }
    for (const s of [-1, 1]) {
      const side = s * 19;
      for (let u = -84; u <= 84; u += 21) {
        const [a, b, z] = point(u, side);
        const foot = Math.abs(u) <= 42 ? -9 : z - 4;
        boards.box(a, b, foot, 3.1, 3.2, z - foot, dark);
        frame.box(a, b, z, 3.1, 3.2, 10, oak);
        frame.box(a, b, z + 7, 3.45, 3.55, 1.1, iron);
        frame.box(a, b, z + 10, 3.6, 3.7, .7, cap);
        if (Math.abs(u) === 63) {
          for (let j = 0; j < 3; j++)
            boards.box(a, b, z - 13 + j * 4, 11 - j, 10 - j, 3.8, finish.stone + 0x827767);
        }
        if (u === 84) continue;
        const beam = (h, r, tint) => frame.joint(point(u,side,h), point(u+21,side,h), r, tint);
        boards.joint(point(u,side,-2.6), point(u+21,side,-2.6), 2.6, dark);
        beam(8.7, 1.45, oak);
        beam(3.4, .85, dark);
        if (Math.abs(u + 10.5) < 60) {
          const start = u < 0 ? u + 21 : u;
          boards.joint(point(start,side,-7), point(u+10.5,side,-2), 1.3, oak);
        }
      }
    }
  }
  return { boards, frame };
}

// Both the ground texture and the static reed mesh use this waterline.
// Keep bank decorations clear of the sloped decks and deployable bridges.
function bankEdge(y, side) {
  const margin = 48 + 7 * Math.cos(y * 0.032) + 2.8 * Math.sin(y * 0.105 + side) +
    1.4 * Math.cos(y * 0.24 - side);
  return river(y) + side * margin;
}
function openBank(y) {
  return atlas.river.decks.every(([end, mid]) =>
    Math.abs(y - (end[1] + mid[1]) / 2) > 34 + Math.abs(mid[1] - end[1]) / 2,
  );
}
// Follow the route between the fixed camps and decks. Both wheel tracks
// merge into the deck approach. Do not consume the map's random sequence.
function trailPoint(lane, i, offset) {
  const [x, y] = path(lane, i / 200);
  const verge = Math.min(1, i / 12, (200 - i) / 12, Math.max(0, Math.abs(i - 100) - 17) / 10);
  const drift = 4.1 * Math.sin(i * .156 + lane) + 1.5 * Math.sin(i * .37);
  return [x, y + verge * drift + offset * (1 + .12 * verge * Math.sin(i * .31))];
}

function cartTrail(lane, mask) {
  const route = (offset) => Array.from({ length: 201 }, (_, i) => trailPoint(lane, i, offset)).flat();
  const center = route(0);
  c.lineJoin = "round";
  c.lineCap = "round";
  for (const [width, paint, weight] of [
    [49, "#96704425", 24], [42, "#96744755", 66], [36, "#97714888", 118],
    [30, "#a68154bf", 154], [23, "#bc9866", 189], [7, "#7c804838", 106],
  ]) line(mask ? `rgb(${weight},0,0)` : paint, width, ...center);
  for (const side of [-1, 1]) {
    const track = route(side * 8);
    line(mask ? "#e90000" : "#71533860", 6, ...track);
    line(mask ? "#ff0000" : "#61472f55", 3, ...track);
    if (!mask) line("#ebc6926b", 1.4, ...route(side * 8 - 2));
  }
}

// The mask separates wear, alluvial gravel and timber even where their
// albedos match. Only Twin Fords needs it. The minimap keeps the painted map.
function groundCover(map) {
  const mask = document.createElement("canvas");
  mask.width = map.size ? 1 : W / 2;
  mask.height = map.size ? 1 : H / 2;
  if (map.size) return mask;
  const before = c;
  c = mask.getContext("2d");
  c.scale(.5, .5);
  c.translate(-leftEdge, -topEdge);
  for (let lane = 0; lane < 2; lane++) cartTrail(lane, true);
  for (let y = topEdge; y < topEdge + H; y += 2) {
    const west = bankEdge(y, -1), east = bankEdge(y, 1);
    const gravel = c.createLinearGradient(west - 24, 0, east + 24, 0);
    for (const side of [-1, 1]) {
      for (const [d, tint] of [[-24, "#000000"], [-11, "#006000"], [-3, "#00ff00"], [7, "#00b000"], [20, "#000000"]]) {
        const t = (24 + d) / (east - west + 48);
        gravel.addColorStop(side < 0 ? t : 1 - t, tint);
      }
    }
    c.fillStyle = gravel;
    c.fillRect(west - 24, y, east - west + 48, 2);
  }
  // Keep the shoreline gravel underneath the deck exclusion mask.
  c.globalCompositeOperation = "lighter";
  for (const [end, [x, y]] of atlas.river.decks.slice(0, 2)) {
    const rise = 96 * (end[1] - y) / (x - end[0]);
    poly("#0000ff", x - 96, y + rise - 20, x, y - 20, x + 96, y + rise - 20,
      x + 96, y + rise + 20, x, y + 20, x - 96, y + rise + 20);
  }
  c = before;
  return mask;
}

// Moving units, changing stock counts and construction ticks leave the
// network unchanged. Visibility-filtered obstacles can change its layout.
function pathLayout(map, fog) {
  if (classicBuildings || !map.sites.some(b=>!fog || !b.side)) return "";
  return [fog, ...map.ages, ...map.sites.map(b =>
    [b.id, b.kind, b.side, b.x, b.y, b.work === 100, b.improved, b.level]),
    ...map.resources.filter(n => !n.herd).map(n => [n.x, n.y])].join("/");
}

// A short, local search for visual wear. Never issue orders or consult
// unrevealed simulation objects. Coordinates use the projected map plane.
function settlementPaths(map, fog) {
  const roads = [], paths = [], obstacles = [], doors = [];
  if (classicBuildings) return paths;
  if (!map.size) {
    for (const lane of [0, 1])
      for (let i = 0; i <= 200; i++) roads.push(trailPoint(lane, i, 0));
  }
  const block = (x, y, w, h) => obstacles.push([x, y, w, h]);
  for (const [x, y] of map.lakes) block(x, y, 124, 93);
  for (const [x, y] of map.mountains) block(x, y, 111, 77);
  for (const [x, y] of map.groves) block(x, y, 54, 44);
  for (const n of map.resources) if (!n.herd) block(n.x, n.y, 29, 23);
  for (const r of map.info.regions || [])
    // Only the north face is impassable. Keep wear off the rocky lip.
    if (r.kind==="Plateau") block(r.pos[0],r.pos[1]-54,103,19);
    else if (["Volcano", "Cave"].includes(r.kind)) block(...r.pos, 156, 112);
  for (const b of map.sites) {
    const yard = b.work === 100 && entranceYard(b, map.ages[b.side]);
    if (!yard) {
      if ("23".includes(b.kind)) block(b.x, b.y, 42, 29);
      else if (b.kind === "v") block(b.x, b.y, 61, 45);
      else block(b.x, b.y, 47, 34);
      continue;
    }
    const [, offset, width, depth] = yard;
    const model = new Mesh();
    placeBuilding(model, b);
    const [x, y] = model.point([0, offset, 0]);
    const size = model.s;
    obstacles.push([x, y, (width / 2 + 2) * size + 8, depth / 2 * size + 8,
      model.co / size, model.si / size]);
    if (b.kind==="h" && map.ages[b.side]>0) {
      const basic=!b.level && !b.improved;
      // Route the worn strip between the two boundary ends, even when
      // a later house joins an earlier path from the side.
      for(const sign of [-1,1]) {
        const [u,v]=model.point([sign*16,basic?20:24,0]);
        obstacles.push([u,v,12,5,model.co,model.si]);
      }
      if(basic && housePlot(model)===2 && map.ages[b.side]>=3 && map.ages[b.side]!==5){
        const [u,v]=model.point([-24,-5,0]);
        obstacles.push([u,v,10,16,model.co,model.si]);
      }
    }
    if (!fog || !b.side) {
      const start = model.point([0, offset + depth / 2 + 12, 0]);
      doors.push({ id: b.id, side: b.side, start });
    }
  }
  // Stable ordering lets a later home share an earlier footpath. On maps
  // without cart roads the first doorway serves as the settlement hub.
  const joins = new Map();
  for (const { id, side, start } of doors.sort((a, b) => a.id - b.id)) {
    if (!joins.has(side)) joins.set(side, roads.slice());
    const targets = joins.get(side);
    const [x, y] = start;
    const nearby = obstacles.filter(([a, b, w, h]) =>
      Math.abs(x - a) < w + 250 && Math.abs(y - b) < h + 180);
    function clear(u, v) {
      if (u < leftEdge + 8 || u > leftEdge + W - 8 || v < topEdge + 8 || v > topEdge + H - 8) return false;
      if (!map.size && u > bankEdge(v, -1) - 16 && u < bankEdge(v, 1) + 16) return false;
      if (map.terrain.ocean && v < 22) return false;
      for (const [a, b, w, h, co, si] of nearby) {
        const dx = u - a, dy = v - b;
        if (co === undefined) {
          if (Math.abs(dx) < w && Math.abs(dy) < h) return false;
        } else if (Math.abs(dx * co + dy * si / .62) < w && Math.abs(dy * co / .62 - dx * si) < h)
          return false;
      }
      return true;
    }
    if (!clear(x, y)) continue;
    const points = footpath(x, y, targets, clear);
    targets.push([x, y]);
    if (points.length < 2) continue;
    const verge=[];
    // Sample in the same uncompressed plane as the tread. Avoid doorways
    // and junctions, and check the shoulder itself against the route mask.
    for(let i=2;i<points.length-2;i++){
      const [u,v]=points[i], random=siteRandom(u,v);
      if(random()<.38) continue;
      const dx=points[i+1][0]-points[i-1][0], dy=(points[i+1][1]-points[i-1][1])/.62;
      const distance=Math.hypot(dx,dy);
      if(distance<1) continue;
      const offset=(random()<.5?-1:1)*(7.3+random()*1.9)/distance;
      const px=u-dy*offset, py=v+.62*dx*offset;
      if(clear(px,py)){
        verge.push([px,py]);
        // Patchy seed heads follow the outside edge, clear of the threshold.
        if(random()<.58){
          const u2=px-dy*offset*.43, v2=py+.62*dx*offset*.43;
          if(clear(u2,v2))verge.push([u2,v2]);
        }
      }
    }
    paths.push({ id, points, age: map.ages[side], verge });
    for (let i = 1; i < points.length; i += 2) targets.push(points[i]);
  }
  return paths;
}

function footpath(x, y, targets, clear) {
  // Bound the search to a square 24 cells either side of the entrance.
  const radius = 24, width = radius * 2 + 1, center = radius * (width + 1), goals = new Set();
  const point = i => [x + (i % width - radius) * 8, y + (Math.floor(i / width) - radius) * 6];
  for (const [a, b] of targets) {
    const dx = Math.round((a - x) / 8), dy = Math.round((b - y) / 6);
    if (Math.abs(dx) <= radius && Math.abs(dy) <= radius) goals.add(center + dy * width + dx);
  }
  if (!goals.size) return [];
  const parent = new Int16Array(width * width).fill(-1);
  const queue = [center];
  parent[center] = center;
  // Visit cardinal neighbours first so both cells beside a diagonal have
  // known clearance before allowing a turn around a wall.
  const steps = [1, width, -1, -width, width + 1, width - 1, 1 - width, -width - 1];
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (goals.has(i)) {
      const line = [];
      for (let j = i; j !== center; j = parent[j]) line.push(point(j));
      line.push([x, y]);
      // Round grid turns twice, retaining the original route where a
      // smoothed point would approach an obstacle.
      for (let pass = 0; pass < 2; pass++)
        for (let k = 1; k < line.length - 1; k++) {
          const p = line[k].map((v, axis) => (line[k - 1][axis] + 2 * v + line[k + 1][axis]) / 4);
          if (clear(...p)) line[k] = p;
        }
      return line.reverse();
    }
    for (const step of steps) {
      const j = i + step;
      if (j < 0 || j >= parent.length || parent[j] !== -1 || Math.abs(j % width - i % width) > 1) continue;
      if (!clear(...point(j))) {
        parent[j] = -2;
        continue;
      }
      if (Math.abs(step) > 1 && Math.abs(step) !== width &&
          (parent[i + Math.sign(step) * width] === -2 || parent[j - Math.sign(step) * width] === -2)) continue;
      parent[j] = i;
      queue.push(j);
    }
  }
  return [];
}

// A later side street may cut through an earlier verge. Index the final
// network once per layout so grass cannot grow across a shared crossing.
// Index only path-side tufts. Keep their original tips for recovery and
// never move the two root vertices that anchor each blade to the slope.
function vergeResponse(mesh){
  const v=mesh.vertices, cells=new Map(), bent=new Map(), original=v.slice();
  const key=(x,y)=>Math.floor(x/12)+"/"+Math.floor(y/8);
  for(let i=0;i<v.length;i+=27*stride){
    const cell=key(v[i],v[i+1]);
    if(!cells.has(cell)) cells.set(cell,[]);
    cells.get(cell).push(i);
  }
  return (marks,tick)=>{
    for(const p of marks){
      if(p.tick!==tick) continue;
      for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++)
        for(const i of cells.get(key(p.x+dx*12,p.y+dy*8))||[]){
          if(Math.hypot(v[i]-p.x,(v[i+1]-p.y)/.62)<(p.type<=8?5:3)) bent.set(i,p);
        }
    }
    if(!bent.size) return false;
    for(const [i,p] of bent){
      const force=inSight(p.x,p.y)?clamp(1-(tick-p.tick)/23,0,1)*(p.type<=8?.85:.55):0;
      for(let j=i+2*stride;j<i+27*stride;j+=3*stride){
        const h=original[j+2]-original[j-stride+2];
        v[j]=original[j]+h*p.co*force;
        v[j+1]=original[j+1]+h*.62*p.si*force;
        v[j+2]=original[j+2]-h*force;
      }
      if(!force) bent.delete(i);
    }
    return true;
  };
}

function vergeMesh(paths,map,fog=false) {
  const mesh=new Mesh(), cells=new Map();
  const cell=(x,y)=>Math.floor(x/12)+"/"+Math.floor(y/8);
  // Also index the middle of diagonal links. Their endpoints alone can
  // leave enough space for a clump to appear in the middle of a turn.
  for(const {points} of paths) for(let i=0;i<points.length;i++){
    const [x,y]=points[i], [a,b]=points[i+1] || points[i];
    const steps=Math.max(1,Math.ceil(Math.hypot(a-x,(b-y)/.62)/4));
    for(let j=0;j<steps;j++){
      const p=[x+(a-x)*j/steps,y+(b-y)*j/steps], key=cell(...p);
      if(!cells.has(key)) cells.set(key,[]);
      cells.get(key).push(p);
    }
  }
  function onRoad(x,y){
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
      for(const [u,v] of cells.get(cell(x+i*12,y+j*8)) || [])
        if(Math.hypot(u-x,(v-y)/.62)<6.8) return true;
    return false;
  }
  // Use the same lane coordinates for the baked trail and its live verge.
  // Reconsider the plants whenever a side road cuts through a former shoulder.
  const main=map && !map.size;
  const [west,east]=main?atlas.river.camps:[];
  function tuft(x,y,age){
    if(onRoad(x,y))return;
    if(main){
      const i=200*(x-west[0])/(east[0]-west[0]);
      if(i>=0 && i<=200)for(let lane=0;lane<2;lane++){
        const center=trailPoint(lane,i,0)[1];
        if(Math.abs(y-center)<Math.abs(trailPoint(lane,i,17)[1]-center))return;
      }
    }
    const random=siteRandom(x,y);
    const lean=random()*1.8-.9;
    const straw=random()<.36, growth=(.72+.57*random())*(age>=10?.64:1);
    for(let i=0;i<9;i++){
      const a=i*2.4, r=random()*1.7, dx=Math.cos(a), dy=Math.sin(a);
      const u=x+dx*r,v=y+.62*dy*r, z=relief(u,v)-.3;
      const h=(1.9+random()*3.4)*growth;
      const tint=.76+random()*.34;
      const blade=(p,q,w,light)=>[p,q,w,(straw?.62:.39)*tint*light,
        (straw?.53:.48)*tint*light,(straw?.31:.22)*tint*light,36];
      mesh.vertices.push(...blade(u-.38,v,z,.57),...blade(u+.38,v,z,.65),
        ...blade(u+lean+dx*r,v+dy*r*.62,z+h,1.15));
    }
  }
  for(const {verge,age=0} of paths)for(const [x,y] of verge)tuft(x,y,age);
  if(main){
    const random=siteRandom(map.mapSeed||49,73);
    for(let lane=0;lane<2;lane++)for(const side of [-1,1]){
      for(let i=12;i<187;i+=1+random()*4){
        if(Math.abs(i-100)<19)continue;
        for(let j=0;j<4;j++){
          const [x,y]=trailPoint(lane,i+random()*2,side*(18+random()*14));
          if(!map.sites.some(b=>(!fog || !b.side) && Math.abs(b.x-x)<36 && Math.abs(b.y-y)<24))tuft(x,y,0);
        }
      }
    }
  }
  return mesh;
}

// Resurface only the stretches serving completed buildings. Keep the original
// map tracks and timber decks underneath so demolition restores the old trail.
function cartStreets(map,fog){
  if(map.size || classicBuildings)return [];
  const sites=map.sites.filter(b=>b.work===100 && (!fog || !b.side) &&
    map.ages[b.side]>=2 && entranceYard(b,map.ages[b.side]));
  if(!sites.length)return [];
  const streets=[];
  for(let lane=0;lane<2;lane++){
    let run;
    for(let i=0;i<=200;i++){
      const [x,y]=trailPoint(lane,i,0);
      let age=0, fade=0;
      if(Math.abs(i-100)>12)for(const b of sites){
        const dist=Math.hypot(x-b.x,(y-b.y)/.78);
        const weight=clamp((153-dist)/51,0,1);
        if(weight>fade || weight===fade && weight>0 && map.ages[b.side]>age){
          age=map.ages[b.side];
          fade=weight;
        }
      }
      if(!age){run=null;continue}
      if(!run || run.age!==age){
        run={points:[],age,verge:[],lane};
        streets.push(run);
      }
      run.points.push([x,y,i,fade]);
    }
  }
  return streets;
}

function pathMesh(paths) {
  const mesh = new Mesh();
  for (const { points, age = 0, lane } of paths) {
    let previous, along=0;
    for (let i = 0; i < points.length; i++) {
      const [x, y, index, reach] = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = (b[1] - a[1]) / .62;
      const length = Math.hypot(dx, dy) || 1;
      const main=lane!==undefined;
      along+=Math.hypot(x-a[0],(y-a[1])/.62);
      const end=Math.min(i, points.length-1-i);
      const fade=main?Math.min(reach,end*.3):Math.min(1,.58+.4*end);
      // Carry distance along the bend for paving courses. The fractional
      // material code carries edge fade independently of the epoch.
      const code=(main?3.25:3)+fade*.125;
      const edges = (main?[-9,-4.5,0,4.5,9]:[-9,0,9]).map(d => {
        const [u,v]=main?trailPoint(lane,index,d*2.9):[x-d*dy/length,y+.62*d*dx/length];
        const course=main?along+(v-y)*dy/(.62*length):along;
        return [u,v,relief(u,v),d,course,age,code];
      });
      if(previous)for(let j=1;j<edges.length;j++)
        mesh.vertices.push(...previous[j-1],...previous[j],...edges[j-1],
          ...edges[j-1],...previous[j],...edges[j]);
      previous=edges;
    }
  }
  return mesh;
}

function paintRiver() {
  for (let y = topEdge - 2; y < topEdge + H + 2; y++) {
    const west = bankEdge(y, -1), east = bankEdge(y, 1);
    const wash = c.createLinearGradient(west - 26, 0, east + 26, 0);
    for (const side of [-1, 1]) {
      const gravel = 6 + 4 * Math.sin(y * 0.056 + side);
      for (const [offset, color] of [
        [-26, "#79834c00"], [-17, "#676f3f"], [-gravel, "#ac956c"],
        [-2, "#756348"], [0, "#635842"], [2, "#78a798"],
        [10, "#538786"], [27, "#305c66"],
      ]) {
        const fraction = (26 + offset) / (east - west + 52);
        wash.addColorStop(side < 0 ? fraction : 1 - fraction, color);
      }
    }
    c.fillStyle = wash;
    c.fillRect(west - 26, y, east - west + 52, 1.3);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 450; i++) {
      const y = topEdge + rand() * H;
      if (!openBank(y)) continue;
      const x = bankEdge(y, side) + side * (rand() * 17 - 3);
      for (let j = 0; j < 12; j++) {
        const a = x + rand() * 6, b = y + rand() * 10;
        const r = 0.3 + rand() ** 3 * 2.2;
        oval(a, b, r, r * 0.6, "#40372785");
        oval(a - 0.2, b - r * 0.28, r * 0.85, r * 0.44, rand() < 0.5 ? "#b8ab90aa" : "#746c5edd");
      }
    }
  }
}

function bankPlants(model, random) {
  for (const side of [-1, 1]) {
    // Long bare reaches alternate with short, dense beds and low sedges.
    let end=topEdge, reeds=false, density=0;
    for (let y = topEdge; y < topEdge + H; y += 6 + random() * 10) {
      if(y>=end){
        end=y+31+random()*66;
        density=random();
        reeds=random()<.53;
      }
      if (!openBank(y-9) || !openBank(y+9) || density<.18 || random()>.47+density*.68) continue;
      const x = bankEdge(y, side) + side * (3 + random() * 10);
      model.place(x, y, 0, 1, relief(x, y));
      if (random() < 0.25) {
        boulder(model, 0, 0, -1, 2 + random() * 4, 0x857f6d);
        continue;
      }
      const bank=siteRandom(x,y);
      if(bank()<.34){
        // Shingle bars and exposed roots lie along the contour of the bank.
        for(let i=0;i<9;i++){
          const dx=-side*(4+bank()*7), dy=bank()*24-12;
          boulder(model,dx,dy,relief(x+dx,y+dy*.62)-model.z-.44,1+bank()*2.4,0x817863);
        }
        for(const sign of [-1,1]){
          model.joint([side*3,0,1],[-side*4,sign*6,1.5],.96,finish.wood+0x57412e,.52);
          model.joint([-side*4,sign*6,1.5],[-side*8,sign*9,0],.51,0x695442,.16);
        }
      }
      const height = reeds ? 8+bank()*7 : 3+bank()*4;
      const count=Math.round(6+bank()*12+density*6);
      const colors=reeds ? [0x77773b,0x899452,0xb4a263,0x536337] : [0x556434,0x697841,0x948947,0x445632];
      const lean=bank()*3-2;
      for (let j = 0; j < count; j++) {
        const a = random() * 9 - 4, b = random() * 18 - 9;
        const z = height * (0.4 + random() * 0.7);
        const base=relief(x+a,y+b*.62)-model.z;
        const tip = [a + lean + a*(reeds?.37:1.1), b*(reeds?1.13:1.57), base+z];
        const color = colors[Math.floor(bank()*4)];
        const bend=a+.26*(tip[0]-a), mid=b+.2*(tip[1]-b);
        const l=[bend-.35,mid,base+z*.64], r=[bend+.35,mid,base+z*.64];
        model.quad([a+.48,b,base-.6],[a-.48,b,base-.6],l,r,color-0x181908);
        model.tri(r,l,tip,color);
        if(reeds && bank()<.13){
          model.joint([a,b,base-.6],[a+lean,b,base+z+2],.26,0x766e38);
          model.joint([a+lean,b,base+z+2],[a+lean*1.2,b,base+z+4.5],.79,0x663e27,.58);
        }
        if(j<4){
          const dx=a-side*4;
          model.band(dx,b,relief(x+dx,y+b*.62)-model.z-.7,2+j*.5,1.8,1.3,finish.rock+0x776e5e,.65,6);
        }
      }
    }
  }
}
function pine(x, y, s) {
  at(x, y, s, () => {
    oval(9, 3, 25, 9, "#1a301c55");
    line("#533920", 7, 0, 0, 0, -20);
    for (let i = 0; i < 3; i++) {
      let w = 24 - 5 * i,
        h = -8 - i * 15;
      poly(["#1b402d", "#235337", "#32683b"][i], -w, h, 0, h - 39, w, h, 0, h + 6);
      poly(["#346536", "#4c7d40", "#729441"][i], -w, h, 0, h - 39, -4, h - 9, 3, h - 3, 0, h + 6);
      poly("#b9c85a66", -w, h, 0, h - 39, -9, h - 10);
    }
  });
}
function stone(x, y, s) {
  at(x, y, s, () => {
    oval(3, 0, 15, 6, "#30362766");
    poly("#676c60", -13, 0, -7, -12, 6, -14, 13, 0, 4, 5);
    poly("#c7c4a4", -13, 0, -7, -12, 6, -14, 2, -5);
    poly("#939785", -13, 0, 2, -5, 4, 5);
  });
}
function frontierRelief(map) {
  const { sand, ocean } = map.terrain;
  if (sand) {
    if (sand === 2) {
      c.fillStyle = "#e3b875cf";
      c.fillRect(leftEdge, topEdge, W, H);
    }
    for (let i = 0; i < (W * H) / 45000; i++) {
      const x = leftEdge + rand() * W,
        y = topEdge + rand() * H;
      const glow = c.createRadialGradient(x, y, 10, x, y, 185);
      glow.addColorStop(0, "#e7c07d");
      glow.addColorStop(1, "#e7ba6f00");
      oval(x, y, 185, 185, glow);
      for (let j = 0; j < 6; j++) {
        const a = x + rand() * 130 - 65,
          b = y + rand() * 90 - 45;
        const width = 12 + 9 * Math.cos(a);
        line("#875d3820", 1.3, a - width, b + 2, a, b, a + width, b + 1);
        line("#ffe7a72b", 1, a - width, b + 1, a, b - 1, a + width, b);
      }
    }
  }
  if (ocean) {
    const depth = -topEdge;
    const sea = c.createLinearGradient(0, topEdge, 0, 0);
    sea.addColorStop(0, "#1b3e53");
    sea.addColorStop(0.7, "#326678");
    sea.addColorStop(1, "#558987");
    c.fillStyle = sea;
    c.fillRect(leftEdge, topEdge, W, depth);
    for (let i = 0; i < (W * depth) / 1100; i++) {
      const x = leftEdge + rand() * W,
        y = topEdge + rand() * depth;
      line(renderer ? "#a4dad509" : "#a4dad52a", 1.2, x, y, x + rand() * 28, y - 1);
    }
    // One continuous strandline. Translucent contours soften the drop
    // from dry sand through saturated sediment into green shallows.
    const coast = [];
    for (let x = leftEdge; x <= leftEdge + W; x += 4) {
      const y = 3 * Math.sin(x / 25) + 6 * Math.cos(x / 55) + 1.3 * Math.sin(x * .32);
      coast.push(x, y);
    }
    c.lineJoin = "round";
    for (const [width, color] of [
      [58, "#dfc28c26"], [42, "#d6b37bc0"], [31, "#bc955fe0"], [24, "#866948"],
      [18, "#705b46"], [15, "#84a99b"], [11, "#73a598"], [8, "#6b9b93"],
    ]) line(color, width, ...coast.map((v, i) => i % 2 ? v - (width < 17 ? 8 : 0) : v));
    const tide = c.createLinearGradient(0, -46, 0, 0);
    for (const [t, color] of [[0, "#50858300"], [.5, "#508583cc"], [.82, "#63988e"], [1, "#94b4a1"]])
      tide.addColorStop(t, color);
    poly(tide, leftEdge, -46, ...coast, leftEdge + W, -46);
    for (const [x, y] of map.islands) {
      const phase = rand() * Math.PI * 2;
      const shore = Array.from({ length: 96 }, (_, i) => {
        const a = (i * Math.PI) / 48;
        const edge = 1 + 0.05 * Math.sin(5 * a + phase) + 0.04 * Math.cos(9 * a - phase) + 0.04 * rand();
        const curve = (v) => Math.sign(v) * Math.abs(v) ** 0.34 * edge;
        return [curve(Math.cos(a)), curve(Math.sin(a))];
      });
      for (const [r, color] of [
        [19, "#60b8ac"],
        [9, "#b9e4cc"],
        [4, "#eaca92"],
        [-12, sand === 2 ? "#d8a668" : "#93a954"],
      ]) {
        poly(color, ...shore.flatMap(([a, b]) => [x + (160 + r) * a, y + (100 + r) * b]));
      }
      for (const [a, b] of shore) {
        if (rand() < 0.12 && (Math.abs(a) > 0.4 || b < 0))
          stone(x + 158 * a, y + 96 * b, 0.35 + rand() * 0.6);
      }
      for (let i = 0; i < 32; i++) {
        const a = x + rand() * 270 - 135,
          b = y + rand() * 156 - 78;
        line("#453f2533", 2, a, b, a + 7, b - 2);
      }
      line("#6d503a", 96, x, y + 95, x, 12);
      for (let b = y + 95; b < 17; b += 9) line("#c9985e", 7, x - 46, b, x + 46, b);
      for (const a of [x - 44, x + 44]) line("#edd39c", 4, a, y + 95, a, 15);
    }
  }
  if (!renderer)
    for (const [x, y] of map.mountains)
      at(x, y, 1, () => {
        oval(0, 0, 110, 75, "#443d3280");
        for (const [a, b, s] of [
          [-53, -20, 0.75],
          [48, -16, 0.85],
          [0, 22, 1],
          [-45, 47, 0.48],
          [54, 51, 0.52],
        ])
          at(a, b, s, () => {
            poly("#524e4b", -70, 0, 6, -123, 70, 0, 0, 26);
            poly("#a8977d", -70, 0, 6, -123, -4, -47, 0, 26);
            poly("#756c60", -4, -47, 6, -123, 38, -14, 0, 26);
            poly("#f6f0dc", -19, -83, 6, -123, 29, -79, 10, -89, 0, -70, -4, -88);
            line("#d1bf97", 3, -48, -13, -23, -55, -35, -18);
          });
      });
}
function landscape(map) {
  const { banks, decks, camps } = atlas.river;
  seed = map.mapSeed ?? 317;

  const a = document.createElement("canvas");
  const resolution = Math.min(1.5, 4608 / W);
  a.width = W * resolution;
  a.height = H * resolution;
  c = a.getContext("2d");
  c.scale(resolution, resolution);
  c.translate(-leftEdge, -topEdge);
  const field = renderer ? ["#94a950", "#719e64", "#b4a655"] : ["#929c60", "#84935d", "#a4a164"];
  c.fillStyle = field[seed % 3];
  c.fillRect(leftEdge, topEdge, W, H);
  for (let i = 0; i < 6200; i++) {
    const x = leftEdge + rand() * W,
      y = topEdge + rand() * H,
      r = 15 + rand() * 90;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() < 0.53 ? "#23573440" : "#ead26340");
    g.addColorStop(1, "#66823600");
    oval(x, y, r, r, g);
  }
  for (let i = 0; i < 172000; i++) {
    let x = leftEdge + rand() * W,
      y = topEdge + rand() * H;
    const tint = rand() < .5 ? "#33532640" : "#ffe99255";
    const width = rand() * 1.5 + .4, dx = rand() * 4, dy = rand() * 3;
    line(tint, width, x, y, x + dx, y - dy);
    // Keep the fallback's extra strokes independent of the map random stream.
    if (!renderer && i % 17 === 0) {
      line("#353b2580", 1.3, x - 2, y, x + 3, y + 1);
      line("#d5d98c92", .85, x - dx, y - dy, x, y, x + dx * .5, y - dy - 1);
    }
  }
  frontierRelief(map);
  for (const r of map.info.regions || []) paintRegion(r);
  for (const [x, y] of map.lakes) {
    const shore = lakeShore(x,y);
    for (let r = 23; r >= -54; r--) {
      const color = r > 13 ? "#6d753712" : r > 8 ? "#c1a36c58" : r > 5 ? "#695941a0" :
        r > 2 ? "#84ac9bad" : r > -12 ? "#48858030" : "#28596419";
      poly(color, ...shore.flatMap(([dx, dy]) => [x + dx * (104 + r), y + dy * (76 + r)]));
    }
    for (let i = 0; i < 60; i++) {
      const dx = x + rand() * 150 - 75,
        dy = y + rand() * 116 - 58;
      line(renderer ? "#b6e3df0c" : "#b6e3df42", 1.2, dx, dy, dx + rand() * 17, dy - 1);
    }
    for (let i = 0; i < 14; i++) {
      const [dx, dy] = shore[Math.floor(rand() * shore.length)];
      const a = x + dx * 111,
        b = y + dy * 83;
      if (i % 3 === 0) stone(a, b, 0.4 + rand() * 0.5);
      else
        for (let j = -4; j <= 4; j++)
          line(j % 2 ? "#566332" : "#8e9237", 2, a + j * 2, b, a + j * 3, b - 6 - rand() * 10);
    }
  }
  if (!map.size) {
    for (let l = 0; l < 2; l++) {
      c.save();
      cartTrail(l, false);
      c.restore();
      for (let i = 0; i < 3500; i++) {
        let [x, y] = path(l, rand());
        oval(x, y + rand() * 52 - 26, rand() * 4, rand() * 1.6, rand() < 0.5 ? "#60432b33" : "#dbc7a344");
      }
    }
    paintRiver();
    for (const [end, [center, y]] of decks.slice(0, 2)) {
      if (renderer) {
        // Keep the legacy plank choices in the map seed sequence.
        for (let x = -84; x < 84; x += 6) rand();
        continue;
      }
      const grade = (end[1] - y) / (center - end[0]);
      at(center, y, 1, () => {
        const deck = (x) => grade * Math.abs(x);
        const beam = (offset, width, tint) =>
          line(tint, width, -84, deck(-84) + offset, 0, offset, 84, deck(84) + offset);
        beam(7, 48, "#17272565");
        beam(2, 43, "#493a2c");
        for (let x = -84; x < 84; x += 6) {
          const h = deck(x), next = deck(x + 6);
          const timber = ["#937558", "#a88c67", "#968065", "#9e805f"][Math.floor(rand() * 4)];
          poly(timber, x, h - 20, x + 6, next - 20, x + 6, next + 20, x, h + 20);
          // End checks, longitudinal fibres and worn edges follow each board.
          for (let j = 0; j < 6; j++) {
            const u = x + .65 + j * .88;
            const v = h + (next - h) * (u - x) / 6;
            const phase = Math.sin(x * 13 + j * 24);
            const end = phase > 0 ? 19 : -19;
            line(j % 2 ? "#35271667" : "#ead5ae4f", .52,
              u, v + end, u + phase * .43, v + end * .47, u, v - end * Math.abs(phase));
          }
          line("#352e27ad", 0.9, x, h - 20, x, h + 20);
          line("#e0ca9b92", 0.8, x + 1, h - 19, x + 1, h + 19);
          for (const edge of [-16, 16]) oval(x + 3, (h + next) / 2 + edge, 0.85, 0.65, "#392f26");
        }
        for (const side of [-1, 1]) {
          const h = side * 21;
          beam(h - side * 4, 7, "#2e211e44");
          beam(h - 10, 3.8, "#59412f");
          beam(h - 11, 1.1, "#c3a47b");
          for (let x = -84; x <= 84; x += 21) {
            const base = h + deck(x);
            line("#503c2d", 4, x, base + 1, x, base - 13);
            oval(x, base - 13, 2.2, 1.35, "#c4ab83");
          }
        }
      });
    }
  }
  const trees = [];
  for (let i = 0; i < [5200, 1700, 7400][map.terrain.trees]; i++) {
    let x = leftEdge + rand() * W,
      y = topEdge + rand() * (H + 55);
    if (map.terrain.ocean && y < 45) continue;
    let boundary = Math.min(x - leftEdge, leftEdge + W - x);
    if (
      boundary < 32 + rand() * 45 ||
      (boundary < 1170 && Math.min(y - topEdge, topEdge + H - y) < 24 + rand() * 45) ||
      (!map.size && banks.some((bank) => Math.abs(x - bank) < 56) && Math.abs(y - camps[0][1]) < rand() * 72)
    ) {
      trees.push([x, y, 0.55 + rand() * 0.85]);
    }
  }
  for (const [x, y] of map.groves) {
    const litter = c.createRadialGradient(x, y, 12, x, y, 69);
    litter.addColorStop(0, "#403925e0");
    litter.addColorStop(.48, "#54472a94");
    litter.addColorStop(1, "#51412600");
    oval(x, y, 69, 69, litter);
    // Leaf litter follows forest edges without changing the terrain seed.
    const scatter = siteRandom(x, y);
    for (let i = 0; i < 56; i++) {
      const a = i * 2.4, r = 24 + scatter() * 39;
      const u = x + r * Math.cos(a), v = y + .74 * r * Math.sin(a);
      for (let j = 0; j < 6; j++) {
        const dx = u + scatter() * 10, dy = v + scatter() * 6;
        line(j % 3 ? "#5139208a" : "#ca9e5370", .85, dx, dy, dx + 3 * scatter(), dy + 2 * scatter() - 1);
      }
    }
    for (let i = 0; i < 24; i++)
      trees.push([x + rand() * 82 - 41, y + rand() * 80 - 40, 0.54 + rand() * 0.65]);
  }
  if (!renderer)
    for (let [x, y, s] of trees.sort((a, b) => a[1] - b[1])) rand() < 0.12 ? stone(x, y, s) : pine(x, y, s);
  if (renderer) a.cover = groundCover(map);
  return a;
}
// A square prism with independently lit walls.
function block(x, y, w, h, top = "#efe0b7", left = "#c4ae88", right = "#8d795f") {
  const d = w / 2;
  poly(left, x - w, y, x, y + d, x, y + d - h, x - w, y - h);
  poly(right, x, y + d, x + w, y, x + w, y - h, x, y + d - h);
  poly(top, x - w, y - h, x, y - d - h, x + w, y - h, x, y + d - h);
}
// Ochre hide, thatch, poles and hearths. The same silhouettes appear in the command bar.
function hut(side) {
  const mesh = new Mesh();
  edifice(mesh, { kind: "h", side }, 1);
  mesh.paint(c);
}
function structure(kind, side = 0, level = 0, t = 0, improved = false, id, hall) {
  const mesh = new Mesh(),
    age = state?.ages[side] || 0;
  mesh.box(0, 0, -2, 56, 45, 3, masonry[age]);
  edifice(mesh, { kind, side, level, improved, id, hall, work: 100 }, age, t);
  mesh.paint(c);
}
function figure(kind, side, phase, job = "", load, rank, heading) {
  const mesh = new Mesh();
  actor(
    mesh,
    { kind, side, rank, heading, x: 0, y: 0, job, load, route: phase ? [[30, 10]] : [] },
    phase,
    true,
  );
  mesh.paint(c);
}
// The placed wall already reaches into the tower. Only the ghost tower
// needs a matching half-span while the player chooses its foundation.
function towerLinks({ x, y, side }) {
  for (const b of state.sites) {
    if (b.side !== side || !"23".includes(b.kind) || !wallStep(b.x-x,b.y-y)) continue;
    const mesh = new Mesh();
    const core = b.kind === "3" ? b.core : b.improved;
    perimeterMesh(mesh, {kind:"2", side, improved:core, level:b.level},
      state.ages[side], pigment(teams[side]), [[b.x-x, b.y-y]]);
    mesh.paint(c);
  }
}
// Canvas previews are already translated to the site by the caller.
// Use world coordinates for adjacency but local coordinates for the mesh.
function drawFortification(b, preview = []) {
  const mesh=new Mesh();
  const wall=b.kind==="3" && b.id==null && state.sites.find(o=>
    o.kind==="2" && o.side===b.side && o.x===b.x && o.y===b.y);
  const site=wall?{...b,level:wall.level,core:wall.improved}:b;
  perimeterMesh(mesh,site,state.ages[b.side],pigment(teams[b.side]),
    wallSpans(site,preview.length ? state.sites.concat(preview) : state.sites));
  mesh.paint(c);
}

// Irregular shore contours share a local seed with the terrain, never
// the simulation. Preserve the full-width plank crossing through the bog.
function regionDetail(kind,x,y){
  const random=siteRandom(x,y);
  function patch(u,v,w,h,tint){
    const points=[];
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9, r=.73+random()*.46;
      points.push(u+w*r*Math.cos(a),v+h*r*Math.sin(a));
    }
    poly(tint,...points);
  }
  if(kind==="Swamp"){
    for(const side of [-1,1]) for(let i=0;i<24;i++){
      const u=(random()-.5)*218, v=side*(23+random()*45)*(1-.27*Math.abs(u)/110);
      const w=10+random()*21, h=5+random()*10;
      patch(u,v,w+4,h+3,"#393f28");
      patch(u,v,w,h,"#284944");
      patch(u,v,w*.77,h*.66,"#375958");
      for(let j=0;j<9;j++)
        oval(u+(random()-.5)*w*1.4,v+(random()-.5)*h,.55+random(),.65,"#939d57aa");
    }
  }else if(kind==="Floodplain"){
    for(const sign of [-1,1]){
      const points=[];
      for(let i=-128;i<=128;i+=4)
        points.push(i,sign*29+12*Math.sin(.039*i+sign)+7*Math.sin(.071*i)+random()*2);
      c.lineJoin=c.lineCap="round";
      for(const [color,w] of [["#82704eaa",20],["#ad9c71",14],["#486760",11],["#416164",7]])
        for(let j=0;j<points.length-2;j+=2){
          const taper=Math.min(1,(j+1)/14,(points.length-2-j)/14);
          line(color,w*taper,...points.slice(j,j+4));
        }
    }
  }else if(kind==="Volcano"){
    for(let i=0;i<32;i++){
      const a=random()*6.28, end=62+random()*69;
      const points=[];
      for(let r=12;r<end;r+=8){
        const drift=a+.11*Math.sin(r*.07+i)+random()*.055;
        points.push(Math.cos(drift)*r,Math.sin(drift)*r*.65);
      }
      line("#261f1d55",3+random()*4,...points);
      line("#92817155",1.3,...points);
    }
  }else{
    for(let i=0;i<80;i++){
      const a=random()*6.28,d=130*Math.sqrt(random());
      patch(d*Math.cos(a),d*.65*Math.sin(a),8+random()*16,4+random()*6,
        kind==="Tundra"?(i%3?"#e0dfd781":"#777e665d"):"#53493238");
    }
  }
}

function paintRegion({ kind, pos: [x, y] }) {
  const colors = {
    Floodplain: ["#5b8741", "#a3ad51"],
    Tundra: ["#abb0a0", "#898e79"],
    Plateau: ["#997753", "#c0a474"],
    Volcano: ["#443a35", "#746057"],
    Cave: ["#594e3e", "#a59267"],
    Swamp: ["#324d42", "#547155"],
  };
  at(x, y, 1, () => {
    const [dark, light] = colors[kind];
    c.save();
    c.scale(1, 0.7);
    const ground = c.createRadialGradient(0, 0, 15, 0, 0, 159);
    ground.addColorStop(0, dark);
    ground.addColorStop(0.76, light);
    ground.addColorStop(1, light + "00");
    oval(0, 0, 160, 160, ground);
    for (let i = 0; i < 460; i++) {
      const a = rand() * Math.PI * 2,
        d = rand() * 146;
      oval(
        Math.cos(a) * d,
        Math.sin(a) * d,
        1 + rand() * 6,
        1 + rand() * 3,
        rand() < 0.5 ? "#faf8de27" : "#312e2229",
      );
    }
    c.restore();
    if(renderer) return regionDetail(kind,x,y);
    if (kind === "Floodplain") {
      for (const dy of [-30, 25])
        for (const [stroke, w] of [
          ["#cfbb82", 14],
          ["#54928a", 9],
          ["#bad5b7", 2],
        ])
          line(stroke, w, -129, dy, -78, dy + 17, -19, dy - 8, 38, dy + 12, 112, dy - 11);
    } else if (kind === "Swamp") {
      for (let i = 0; i < 36; i++) {
        const a = rand() * 6.28,
          d = rand() * 112,
          u = d * Math.cos(a),
          v = d * Math.sin(a) * 0.66;
        oval(u, v, 18, 6, "#264340");
        oval(u + 4, v, 9, 2, "#719383");
        for (let j = 0; j < 4; j++) line("#afae65", 2, u + j * 3, v, u + j * 4 - 3, v - 10 * rand());
      }
      for (let i = -150; i < 150; i += 6) line("#937449", 5, i, -14, i, 14);
      for (const j of [-11, 11]) line("#4b3b2c", 2, -150, j, 150, j);
    } else if (kind === "Volcano") {
      for (let i = 0; i < 24; i++) {
        const a = i * 0.262,
          u = Math.cos(a),
          v = Math.sin(a);
        line(i % 5 ? "#513e34" : "#bf6031", 3, 0, 0, u * 34, v * 22, u * 74 + 9, v * 44);
      }
      oval(0, 0, 27, 17, "#261f1e");
      oval(0, 0, 19, 12, "#c95524");
      oval(2, 0, 12, 6, "#ffb14b");
    } else if (kind === "Plateau") {
      for (let i = -92; i <= 92; i += 9) stone(i, -54, 1);
      for (const s of [-1, 1])
        for (let j = 0; j < 5; j++) line("#e5c785", 3, s * (102 + j * 5), -19, s * (102 + j * 5), 14);
    } else if (kind === "Cave") {
      for (let i = -4; i <= 4; i++) stone(i * 9, -15 + Math.abs(i) * 5, 1.5);
      oval(0, -4, 21, 15, "#211f19");
      line("#b68c50", 5, -20, 6, -20, -20, 20, -20, 20, 6);
    } else
      for (let i = 0; i < 40; i++) {
        const a = rand() * 6.28,
          d = rand() * 115;
        oval(d * Math.cos(a), 0.65 * d * Math.sin(a), 10 + rand() * 13, 4, "#f2f9f5a8");
      }
  });
}
// Render in map space before weather and fog, never over tactical labels.
function regionalAir() {
  if(!renderer || reduceWeather()) return;
  const time=state.time+state.phase/10+elapsed;
  const front=state.info.weather?.[0];
  for(const {kind,pos:[x,y]} of state.info.regions || []){
    if((kind!=="Volcano" && kind!=="Swamp") || !inSight(x,y) ||
       Math.abs(x-cx)>innerWidth/(2*scale)+200 || Math.abs(y-cy)>innerHeight/(2*scale)+180) continue;
    const age=front?weatherAge(front,x)+elapsed:-1;
    const wind=age>=0 && age<front.duration?front.wind:6;
    if(kind==="Swamp"){
      smokeTile ??= smokeStamp();
      for(let i=0;i<9;i++){
        const f=(time*.075+i*.618)%1;
        c.save();
        c.translate(x+86*Math.cos(7*i)+wind*(f-.5),y+(i%2?1:-1)*(31+i*3));
        c.scale(1,.24);
        plume(smokeTile,0,0,31+22*f,Math.sin(f*Math.PI)*.18,i+.32*f);
        c.restore();
      }
      continue;
    }
    coalTile ??= smokeStamp(true);
    const cycle=time%150, ash=cycle>=130;
    const strength=clamp((cycle-110)/20,0,1)*clamp((150-cycle)/4,0,1);
    const vent=y-.79*(relief(x,y)+5);
    for(let i=0;i<24;i++){
      const f=(time*.27+i/24)%1;
      const drift=(wind+6)*f*f*1.7+Math.sin(i*13+f*5)*f*9;
      plume(coalTile,x+drift,vent-f*(43+strength*52),5+f*(22+strength*23),
        (.36+strength*.33)*(1-f)**1.7,i+f);
    }
    if(ash){
      for(let i=0;i<110;i++){
        const f=(time*.41+i*.618)%1, u=114*Math.sin(i*17)+wind*(f-.5);
        const v=(f-.5)*140;
        if(Math.hypot(u/150,v/105)<1)
          oval(x+u,y+v,.84,.62,i%3?"#45372bb0":"#d1bea88a");
      }
    }
  }
}

function regionalSignals() {
  for (const [i, r] of (state.info.regions || []).entries()) {
    const {
      kind,
      pos: [x, y],
    } = r;
    if (!explored(x, y)) continue;
    const period = kind === "Volcano" ? 150 : 120;
    const duration = kind === "Tundra" ? 40 : 20;
    const left = period - (state.time % period);
    const event = { Volcano: "Ashfall", Floodplain: "Flood", Tundra: "Winter" }[kind];
    const gauge =
      kind === "Floodplain" &&
      state.sites.some((b) => !b.side && b.kind === "G" && b.work === 100 && !b.offline);
    const active = event && left <= duration;
    const warn = event && left <= duration + (gauge ? 45 : 20);
    const over =
      hover &&
      regionDistance(r, ...ground(hover)) <= 1 &&
      !resourceAt(...ground(hover)) &&
      !buildingAt(...ground(hover));
    if (active || over || warn) {
      c.save();
      c.beginPath();
      c.ellipse(x, y, 150, 105, 0, 0, Math.PI * 2);
      c.strokeStyle = warn ? "#ffbb69" : "#ece1ac";
      c.lineWidth = 1.3 / scale;
      c.setLineDash([8, 6]);
      c.stroke();
      if (active) {
        const shade=c.createRadialGradient(x,y,8,x,y,150);
        const tone={Floodplain:"#428dbb",Volcano:"#332822",Tundra:"#ffffff"}[kind];
        shade.addColorStop(0,tone+"26");
        shade.addColorStop(.75,tone+"59");
        shade.addColorStop(1,tone+"15");
        c.fillStyle=shade;
        c.fill();
      }
      c.restore();
    }
    const surveyed = state.info.surveyed;
    const title =
      kind === "Cave"
        ? "Cave " + (i ? "B" : "A") + (surveyed & (1 << i) ? " · Surveyed" : " · Uncharted")
        : kind;
    if (over || warn || (kind === "Cave" && scale > 0.45))
      label(
        x,
        y - 80,
        title +
          (event ? " · " + event + (active ? " ends in " + left : " in " + (left - duration)) + "s" : ""),
        warn ? "#ffbd75" : "#fff0bb",
      );
    if (over)
      label(
        x,
        y - 80 + 22 / scale,
        {
          Floodplain: "+8 farm load · Irrigation or stone levee protects people",
          Volcano: "Evacuate before ash stops mining and training",
          Swamp: "Slow and illness risk · Use planks or station an idle Citizen",
          Tundra: "Half harvest in winter · House uses 2 timber + 1 food / 10s",
          Plateau: "+100 sight · North face blocked · Enter from the sides",
          Cave:
            surveyed === 3
              ? state.info.caveOpen === undefined
                ? "Far entrance out of sight · Right-click to attempt crossing"
                : state.info.caveOpen
                  ? "Stand at mouth and right-click the other exit"
                  : "Enemy barricade · Travel overland"
              : "Visit both entrances with ground units",
        }[kind],
        "#d6e5d7",
      );
  }
}

// The ground paint and mesh use identical samples, independent of camera LOD.
function lakeShore(x,y){
    const phase = siteRandom(x,y)() * 6.28;
    // A single shoreline shared by the sand, shallows and deeper water.
    return Array.from({ length: 52 }, (_, i) => {
      const a = (i * Math.PI) / 26,
        edge = 1 + 0.055 * Math.cos(5 * a + phase) + 0.04 * Math.sin(3 * a + phase);
      const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.66) * edge;
      return [curve(Math.cos(a)), curve(Math.sin(a))];
    });
}

function lakeMargin(m,x,y,distant){
  const shore=lakeShore(x,y), random=siteRandom(y,x);
  for(let i=0;i<shore.length;i++){
    const [u,v]=shore[i];
    const ax=x+u*111, ay=y+v*83;
    if(Math.sin(i*.49+x)<-.23 || random()<.31) continue;
    m.place(ax,ay,0,1,relief(ax,ay));
    if(i%5===0){
      boulder(m,0,0,-1,3.8,0x716d5d);
      boulder(m,4,2,-1,2.6,0x88806a);
      continue;
    }
    understory(m,4*u,5*v,0,6+i%4,distant);
    for(let j=0;j<(distant?3:8);j++){
      const a=3*Math.sin(j*4.2), b=4*Math.cos(j*2.4), h=7+4*Math.sin(i+j);
      const tip=[a-1.4*u,b-v,h];
      m.tri([a-.52,b,-1],[a+.52,b,-1],tip,j%2?0x72783f:0x979753);
      if(!j) m.joint(tip,[a-2*u,b-v,h+2.6],.84,0x69462b,.61);
    }
  }
}

function regionalCover(m,kind,x,y,distant){
  const wet=kind==="Swamp" || kind==="Floodplain";
  if(!wet && kind!=="Tundra") return;
  const random=siteRandom(x,y);
  for(let i=0;i<22;i++){
    const a=i*2.4, r=.48+.46*random();
    const dx=116*r*Math.cos(a), dy=75*r*Math.sin(a);
    if(kind==="Swamp" && Math.abs(dy)<24) continue;
    m.place(x+dx,y+dy,0,1,relief(x+dx,y+dy));
    if(wet){
      understory(m,0,0,0,kind==="Swamp"?14:8,distant);
      if(i%4===0) m.joint([-5,0,1],[5,4,1.5],2.2,finish.wood+0x55422c,1.4);
    }else{
      boulder(m,0,0,-1,2+random()*3,0x898c85);
      for(let j=0;j<4;j++) spray(m,3,[2,0,0],[6*Math.sin(j*2),5*Math.cos(j*2),3],2,j*2,0x807e59);
    }
  }
}

// Keep landmark geometry on the same relief surface as moving units.
// Coordinates inside each model use the unprojected local ground plane.
function landmark(m,kind,x,y,distant){
  const random=siteRandom(x,y);
  const base=relief(x,y);
  const floor=(u,v)=>relief(x+u,y+.62*v)-base;
  m.place(x,y,0,1,base);
  if(kind==="Volcano"){
    const n=32, rim=[];
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n, u=Math.cos(a), v=Math.sin(a);
      const lip=19+random()*5+2*Math.sin(3*a);
      const peak=10+random()*6+2*Math.cos(a*5)-Math.max(0,v)*5;
      const foot=63+random()*23, shoulder=lip+10+random()*13;
      const outer=r=>[u*r,v*r,floor(u*r,v*r)];
      const edge=outer(foot), slope=outer(shoulder);
      edge[2]-=6;
      slope[2]+=i%3?3:7;
      rim.push([edge,slope,[u*lip,v*lip,peak],[u*(lip-6),v*(lip-6),peak-2],
        [u*(lip-10),v*(lip-10),3.6]]);
    }
    for(let i=0;i<n;i++){
      const a=rim[i], b=rim[(i+1)%n];
      for(let j=0;j<4;j++){
        const tint=finish.cliff+[0x655b50,0x554b43,0x796455,0x50352a][j];
        m.tri(a[j],b[j],a[j+1],tint);
        m.tri(a[j+1],b[j],b[j+1],tint-0x090705);
      }
      m.tri([0,0,3.6],a[4],b[4],0x26ff7021);
    }
    for(let i=0;i<42;i++){
      const a=i*2.4, r=52+random()*54;
      const u=Math.cos(a)*r,v=Math.sin(a)*r;
      boulder(m,u,v,floor(u,v)-1,2+random()*6,0x554940);
    }
  }else if(kind==="Swamp"){
    const timber=finish.wood+0x765535;
    for(let u=-147;u<150;u+=6){
      // Split the boards along the crown so the ends follow uneven ground.
      const color=0x27765535+Math.floor(random()*4)*0x060503;
      for(const s of [-1,1]){
        const v=s*(22.6+random()*.42);
        const a=[u-2.9,0,floor(u-2.9,0)+1.15], b=[u+2.9,0,floor(u+2.9,0)+1.15];
        const d=[a[0],v,floor(a[0],v)+1.15], e=[b[0],v,floor(b[0],v)+1.15];
        if(s>0) m.quad(a,b,e,d,color);
        else m.quad(b,a,d,e,color);
        m.quad(d,e,[e[0],v,e[2]-2],[d[0],v,d[2]-2],color-0x151208);
        if(!distant) m.round(u,s*17,floor(u,s*17)+1.15,.46,.22,0x332d26,1,5);
      }
    }
    for(let u=-144;u<=144;u+=24) for(const s of [-1,1]){
      const z=floor(u,s*23);
      m.round(u,s*23,z-4,1.5,10+random()*2,timber,.79,7);
      if(u<144) m.joint([u,s*22,z],[u+24,s*22,floor(u+24,s*23)],1.4,timber);
    }
    for(const [u,v] of [[-72,-68],[55,-57],[94,53],[-32,73]]){
      const z=floor(u,v);
      m.joint([u,v,z-2],[u-3,v,z+21],3.5,finish.wood+0x534432,1.45);
      for(let j=0;j<6;j++){
        const a=j*1.047, dx=Math.cos(a), dy=Math.sin(a);
        m.joint([u,v,z+6],[u+dx*10,v+dy*10,z-.8],1.6,0x50412f,.48);
        const tip=[u+dx*11,v+dy*11,z+20+random()*9];
        m.joint([u-2,v,z+14],tip,1.36,0x544432,.46);
        for(let k=-1;k<=1;k++)
          spray(m,2,tip,[tip[0]+dx*5+k*4,tip[1]+dy*5,tip[2]-12-random()*7],5,a+k,0x596337);
      }
    }
  }else if(kind==="Cave"){
    for(let i=0;i<17;i++){
      const a=i*Math.PI/16, u=46*Math.cos(a), v=-34*Math.sin(a);
      outcrop(m,u,v,14+random()*13,finish.cliff+0x736955,random,floor(u,v));
    }
    // Recessed, tapering opening behind a fractured stone lintel.
    m.quad([-20,0,-2],[20,0,-2],[13,0,23],[-14,0,23],0x151410);
    for(const s of [-1,1]){
      outcrop(m,s*24,2,11,finish.cliff+0x827361,random,-1);
      m.joint([s*18,5,-2],[s*14,5,18],2,finish.wood+0x64432b);
      m.joint([s*15,5,11],[s*9,5,18],1.35,finish.wood+0x735136);
    }
    m.box(0,5,17,38,4,3,finish.wood+0x735136);
    for(let j=-2;j<=2;j++) outcrop(m,j*9,-5,10+random()*3,finish.cliff+0x756954,random,20-Math.abs(j)*2);
  }else if(kind==="Plateau"){
    // Leave both side routes open and follow the blocked north face.
    for(let u=-82;u<=82;u+=9+random()*8){
      const v=(-54+random()*5-2.5)/.62;
      const z=floor(u,v);
      const top=9+6*Math.sin(u*.091)+random()*8;
      for(let j=0;j<3;j++)
        m.band(u,v-j,z-3+j*top/3,19+random()*6,20-j*2,top/3+3,
          finish.cliff+[0x706354,0x90795e,0xa18c73][j],.86,6);
      boulder(m,u,v+10,z,3+random()*4,0x796858);
    }
  }
}

// Remains of a low dry-stone shelter or a cold hearth. Keep the entire
// clearing inside the existing grove obstacle (46 by 45 half-extents).
function groveRemnant(x,y){
  const roll=siteRandom(x-137,y+53)();
  return roll<.16?"shelter":roll<.32?"hearth":null;
}

function abandonedCamp(m,x,y,kind,distant){
  const random=siteRandom(x+5,y);
  const wood=finish.wood+0x56402b;
  const place=(u,v,a=0)=>m.place(x+u,y+v,a,1,relief(x+u,y+v));
  if(kind==="shelter"){
    // Overlapping courses with a collapsed end and moss on the exposed caps.
    for(const side of [false,true]){
      const count=side?4:8;
      for(let i=0;i<count;i++){
        const layers=Math.max(1,Math.round((1-i/count)*3+random()));
        for(let j=0;j<layers;j++){
          const t=i*5.7+(j%2)*2;
          place(side?-21:t-21,side?19+.62*t:19, (side?Math.PI/2:0)+random()*.18-.09);
          const h=2.8*j;
          m.band(0,0,h-1.1,5.9,5,4.2,finish.rock+(i%2?0x827b66:0x706c5d),.87);
          if(j===layers-1 && random()<.57)
            m.band(-.5,0,h+3,4.6,4,.7,0x575d36,.69,6);
        }
      }
    }
    for(let i=0;i<9;i++){
      place(9+random()*19,23+random()*14,random()*3);
      m.band(0,0,-.9,4+random()*3,4,2+random()*2,finish.rock+0x817665,.74,5);
    }
    place(0,26);
    m.joint([-18,5,1],[-10,-9,8],1.35,wood,.91);
    m.joint([-16,3,1.2],[8,-6,2],1.15,wood,.65);
  }else{
    place(-11,27);
    for(const s of [-1,1]){
      m.joint([s*5,-2,0],[0,0,12],.74,wood,.43);
      m.joint([0,0,12],[s*3,0,17],.46,wood,.28);
    }
    m.joint([0,0,12],[21,3,1],.76,wood,.47);
  }
  place(kind==="shelter"?0:8,33);
  m.round(0,0,-.75,7,1.2,0x3e352c,.82,10);
  for(let i=0;i<9;i++){
    const a=i*2.4;
    boulder(m,6*Math.cos(a),6*Math.sin(a),0,1.7+random(),0x6c6251);
  }
  for(let i=-1;i<=1;i++) m.joint([-4,i*2,1.2],[4,i,1.6],.92,0x2c261e,.68);
  if(!distant) understory(m,10,5,0,7,false);
}

// Articulated wading bird. The wrist trails the shoulder through each
// downstroke and the primaries fold toward the body during recovery.
function waterBird(m,x,y,z,yaw,phase,flap,bank){
  m.place(x,y,yaw,1,z);
  const pale=0xbcbcb0, grey=0x808987, ink=0x343d40;
  m.joint([-5,0,.42],[-1,0,.55],.84,grey,1.84);
  m.joint([-1,0,.55],[2,0,.74],1.85,pale,1.43);
  m.joint([.4,0,1.54],[4,0,1.9],1.04,pale,.69);
  m.joint([2,0,0],[3,0,1.9],1.41,pale,.86);
  m.joint([3,0,1.9],[5,0,2],.92,pale,.75);
  m.round(4.65,0,1.45,.9,1.35,grey,.72,7);
  m.joint([5,0,2],[8.6,0,1.8],.47,0xad7e40,.06);
  for(const s of [-1,1]){
    m.joint([-3,s*.6,0],[-10,s*.62,-.43],.28,ink,.14);
    const lift=flap*Math.sin(phase)+s*bank;
    const fold=flap*Math.max(0,Math.cos(phase));
    const elbow=[-.6,s*4,.4+lift*2.35];
    const wrist=[1.64-2*fold,s*(7.8-fold),.66+lift*4.2];
    const edge=[-3.3,wrist[1],wrist[2]-.24];
    const tail=[-4.3,s*3.6,elbow[2]-.38];
    // Reverse the right wing winding so both upper surfaces face the sky.
    const panel=(a,b,d,e,tint)=>s>0?m.quad(a,b,d,e,tint):m.quad(e,d,b,a,tint);
    panel([1.4,s*.65,.53],elbow,tail,[-3.2,s*.68,.37],grey);
    panel(elbow,wrist,edge,tail,0x9fa7a8);
    const sweep=3.65*flap*Math.sin(phase-.66);
    const feather=(u,extension=1)=>{
      const span=(6.1-2.4*fold)*(1-.65*u*u)*extension;
      return [wrist[0]-span*(.25+.62*fold)-u*5.4,
        wrist[1]+s*span,wrist[2]+sweep*span/6+.39*u];
    };
    const root=u=>[wrist[0]-u*4.94,wrist[1],wrist[2]-.24*u];
    for(let j=0;j<7;j++){
      const a=j/7,b=(j+1)/7;
      panel(root(a),feather(a,.71),feather(b,.71),root(b),0x676f73);
      panel(feather(a,.71),feather(a+.025),feather(b-.025,.96),feather(b,.71),ink);
    }
  }
}

// Stamp by distance, never by display frame. Use only consecutive visible
// poses so a newly revealed unit cannot disclose its earlier route.
function travelMarks(out,old,u,tick){
  if(!old || old.kind!==u.kind || u.flight || !inSight(old.x,old.y) || !inSight(u.x,u.y)) return;
  const form=troopFor(u.kind)?.form;
  const belt=form==="tank" || form==="rocket", car=form==="car";
  const mounted=form?.startsWith("horse");
  if(!belt && !car && !mounted && !u.clip && !["blade","bow","crossbow","gun","pike"].includes(form) &&
     !"SBLMik".includes(u.kind)) return;
  const dx=u.x-old.x, dy=(u.y-old.y)/.62, distance=Math.hypot(dx,dy);
  if(distance>=18) return;
  const spacing=belt?3:car?4:mounted?10.5:u.load?9.5:11.5;
  const start=old.traveled??0;
  u.traveled=start+distance;
  if(!distance) return;
  const co=dx/distance, si=dy/distance;
  for(let i=Math.floor(start/spacing)+1;i*spacing<=u.traveled;i++){
    const along=i*spacing-start;
    for(const side of [-1,1]){
      if(!belt && !car && !mounted && side!==(i%2?1:-1)) continue;
      const lateral=side*(belt?10:car?9.6:mounted?3.2:1.65);
      const d=along+(mounted?side*(i%2?2:-2):0);
      const x=old.x+co*d-si*lateral, y=old.y+.62*(si*d+co*lateral);
      if(!inSight(x,y) || walkingHeight(x,y)>relief(x,y)+.1) continue;
      out.push({x,y,co,si,tick,side,type:belt?7:car?8:mounted?9:10});
    }
  }
}

function drawTravelMarks(m,marks,steps,tick,onScreen,moving){
  for(const mark of marks){
    const {x,y,co,si,side,type}=mark;
    const age=(tick-mark.tick)/10, life=type<=8?14:8;
    if(age<0 || age>=life || !onScreen(mark) || !inSight(x,y)) continue;
    const width=type===7?3.2:type===8?2.1:1.32;
    const length=type===7?1.53:type===8?2.04:type===9?1.55:2.15;
    const fade=Math.min(1,(life-age)/3);
    const corner=(a,b)=>{
      const px=x+a*length*co-b*width*si, py=y+.62*(a*length*si+b*width*co);
      return [px,py,relief(px,py),a,b*side,fade,type];
    };
    const a=corner(-1,-1),b=corner(1,-1),c=corner(1,1),d=corner(-1,1);
    m.vertices.push(...a,...b,...c,...a,...c,...d);
    if(moving && type!==9 && age<.34 && scale>=1.4)
      steps.push([x,y,age/.34,type<=8?.68:.33,type]);
  }
}

function habitatMotion(m,map,time,onScreen){
  const front=map.info.weather?.[0];
  const autumn=fieldSeason(time).fall;
  if(autumn>0 && scale>=1.4) for(const [x,y] of map.groves){
    if(!onScreen({x,y}) || !inSight(x,y)) continue;
    const random=siteRandom(x,y);
    const age=front?weatherAge(front,x)+elapsed:-1;
    const wind=age>=0 && age<front.duration?front.wind:5;
    for(let i=0;i<19;i++){
      const phase=random()*6.28, f=(time*(.21+random()*.13)+random())%1;
      const u=x+Math.cos(phase)*39+wind*.65*f+5*Math.sin(phase+f*11);
      const v=y+Math.sin(phase)*29+7*f+3*Math.cos(f*14+phase);
      if(!inSight(u,v)) continue;
      const size=autumn*Math.min(1,10*f,8*(1-f));
      const roll=Math.sin(phase+f*18);
      m.place(u,v,phase+f*8,size,relief(u,v)+(31+12*Math.cos(phase))*(1-f*f));
      m.quad([-1.7,0,0],[0,roll,.45],[1.3,0,0],[0,-roll,-.23],i%2?0xbe7731:0xa84c1e);
    }
  }
  if(front && sunlight(time)<-.22) return;
  const fly=(x,y,offset)=>{
    const a=time*.19+offset, co=Math.cos(a), si=Math.sin(a);
    const yaw=Math.atan2(85*co/.62,-146*si);
    for(let i=0;i<3;i++){
      const trailing=[0,18,42][i], side=[0,12,-7][i];
      const u=x+146*co-trailing*Math.cos(yaw)-side*Math.sin(yaw);
      const v=y+85*si-.62*(trailing*Math.sin(yaw)-side*Math.cos(yaw));
      if(!onScreen({x:u,y:v}) || !inSight(u,v) || u<leftEdge || u>leftEdge+W || v<topEdge || v>topEdge+H) continue;
      const phase=time*8.6+i*1.8;
      const flap=clamp(1.6*Math.sin(time*1.3+i*1.73+offset)+.5,0,1);
      waterBird(m,u,v,76+i*3+5*Math.sin(a*3)-.65*flap*Math.cos(phase),yaw,phase,flap,.32);
    }
  };
  if(!map.size) fly(river(330),330,0);
  for(const [x,y] of map.lakes || []){
    const random=siteRandom(x,y);
    if(random()<.45) fly(x,y,random()*6.28);
  }
}

// Low ribbons of mist drift along the water at dawn. Kept separate from
// the actual fog front and its effects on sight and movement.
function morningMist(){
  if(!renderer || reduceWeather() || !state.info.weather?.[0]) return;
  const time=state.time+state.phase/10+elapsed;
  const solarTime=time%atlas.cycleSeconds;
  const strength=Math.max(0,1-Math.min(solarTime,atlas.cycleSeconds-solarTime)/22);
  if(!strength) return;
  smokeTile ??= smokeStamp();
  function wisp(x,y,i){
    if(!inSight(x,y) || Math.abs(x-cx)*scale>innerWidth/2+95*scale ||
       Math.abs(y-cy)*scale>innerHeight/2+25*scale) return;
    const phase=time*.21+i*1.9;
    c.save();
    c.translate(x+Math.sin(phase)*12,y+Math.cos(phase)*3);
    c.scale(1,.29);
    plume(smokeTile,0,0,67+14*Math.sin(i),strength*(.55+.16*Math.cos(phase)),i+.22*phase);
    plume(smokeTile,14,19,39,strength*.26,-phase*.4);
    c.restore();
  }
  if(!state.size) for(let i=0;i<40;i++){
    const y=topEdge+i*34;
    if(openBank(y)) wisp(river(y)+19*Math.sin(i*2.4),y,i);
  }
  for(const [x,y] of state.lakes) for(let i=0;i<8;i++)
    wisp(x+58*Math.cos(i*2.4),y+45*Math.sin(i*2.4),i);
}

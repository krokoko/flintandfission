// Architecture is assembled at its footprint. Styles run from wattle and
// thatch through fired brick, lead roofs, workshops, steel and glazed panels.
// The offline packager embeds the indexed Blender export. Keep the original
// builder available for comparisons and clients without the asset.
const classicBuildings = location.hash === "#classic";
const workshopMesh = classicBuildings ? null : /* workshop mesh */ null;
const settlementMeshes = /* settlement meshes */ null;

// Preserve the game-space footprint and the authored winding. Animated
// props and windows still belong to the plot rather than the shared mesh.
function settlementShell(m,key,point,finishFor){
  const [vertices,faces]=settlementMeshes[key];
  const projected=vertices.map(v=>m.point(point(...v)));
  for(const [a,b,c,color] of faces)
    m.face(projected[a],projected[b],projected[c],finishFor?finishFor(color):color);
}
const masonry = [
  0xb89567, 0xcda874, 0xe0c698, 0xc1af94, 0xe0d2af, 0xafa897, 0xd1b593, 0xe2d0b4, 0xba7550, 0x975640,
  0xb1a999, 0xd0c9b7, 0x879da0, 0xe3dece,
];
const roofs = [
  0x98703b, 0xae6741, 0x916045, 0x624d3e, 0xae5839, 0x515661, 0x904633, 0x405d62, 0x514e46, 0x4b5252,
  0x5d6869, 0x7b837f, 0x3d6170, 0x394858,
];
function levelOfWard(b) {
  return (b.level || 0) + Number(!!b.improved);
}
// The Feudal hall shares the workshop's slate, fieldstone and dressed stone.
function feudalHall(m, h) {
  const first = m.vertices.length;
  const stone = 0x0cb8ae9b, base = 0x0c948773, trim = 0x0ed2c6ad;
  const oak = finish.wood + 0x825333, iron = 0x39332d;
  // Stretch only the lower courses. The stair, arrow loops, cornice and
  // roof keep their dimensions as the upper floor moves up a storey.
  settlementShell(m,"hall",(x,y,z)=>[x,y,z+(h-26)*clamp((z-7)/9,0,1)]);

  // Build each visible wall around its openings. The dark backing sits
  // behind the splayed stone reveals, with a projecting sill below each.
  function facade(side, left, right, windows) {
    const point = (u, z, depth = 0) => side ? [-28 - depth, -u, z] : [-u, 18 + depth, z];
    const panel = (a, b, low, high, color) =>
      m.quad(point(a, low), point(b, low), point(b, high), point(a, high), color);
    let start = left;
    for (const u of windows) {
      const a = u - 1.9, b = u + 1.9, low = h - 10, top = h - 2;
      panel(start, a, 5, h + 2, stone);
      panel(a, b, 5, low, stone);
      panel(a, b, top, h + 2, stone);
      for (const s of [-1, 1]) {
        const x = u + s * 1.9, inner = u + s * 1.2;
        m.quad(point(x, low), point(inner, low, -2), point(inner, top, -2), point(x, top), base);
      }
      m.quad(point(a, low), point(b, low), point(b, low, -2), point(a, low, -2), trim);
      if (side) m.box(-28, -u, low - .8, 2, 5, .8, trim);
      else m.box(-u, 18, low - .8, 5, 2, .8, trim);
      start = b;
    }
    panel(start, right, 5, h + 2, stone);
  }
  facade(false, -28, -6, [-23, -14]);
  facade(false, 6, 28, [10]);
  facade(true, -18, 18, [3, 12]);

  // The voussoirs and the ends of the oak boards follow the same arch.
  const spring = 14;
  m.box(0, 17, spring + 6, 12, 2, h - 18, stone);
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 1.42;
    m.box(x, 16.5, 3, 1.36, .9, spring - 3 + Math.sqrt(36 - x * x), oak);
  }
  for (const side of [-1, 1]) {
    m.box(side * 7, 18, 3, 2.4, 4, spring - 3, trim);
    for (const z of [6, 12]) m.box(side * 3.3, 17.1, z, 5, .5, .65, iron);
    m.box(side * 1.1, 17.5, 9, .65, .8, 1.4, 0xa27c42);
  }
  for (let i = 0; i < 11; i++) {
    const point = (t, r, y) => [Math.cos(t) * r, y, spring + Math.sin(t) * r];
    const a = i * Math.PI / 11, b = (i + 1) * Math.PI / 11;
    const r = i === 5 ? 9 : 8.2, y = i === 5 ? 20.6 : 20;
    const tint = i % 2 ? trim : 0x0eb5aa97;
    m.quad(point(a, 5.7, y), point(a, r, y), point(b, r, y), point(b, 5.7, y), tint);
    m.quad(point(a, 5.7, 16), point(a, 5.7, y), point(b, 5.7, y), point(b, 5.7, 16), base);
    m.quad(point(a, r, y), point(a, r, 18), point(b, r, 18), point(b, r, y), tint);
  }
  for (let i = 0; i < 3; i++) m.box(0, 21 + i * 2, -2, 17 + i, 2.3, 7 - i * 1.5, trim);

  for(const [x,y] of [[-31,-21],[31,-21],[31,21]])
    m.joint([x,y,h+3],[Math.sign(x)*21,0,h+17],.65,iron);
  encodeMasonry(m, first);
}

// Stable choices per plot keep the same household finishes across upgrades.
function feudalHome(m, longhouse, courtyard, footprint) {
  const first = m.vertices.length;
  const random = siteRandom(m.x, m.y);
  const plaster = [0x0be1cba6, 0x0bd3c6ab, 0x0be3c399][Math.floor(random() * 3)];
  const region=localMaterial(m.x,m.y), plot=housePlot(m);
  const palette={
    stone:[0x666661,0x565c61,0x75716a],
    clay:[0x995b40,0x82503b,0xa56850],
    timber:[0x686b42,0x727342,0x615f39],
    plain:[0x77594a,0x686769,0x8b5941]
  };
  const tile=palette[region][Math.floor(random()*3)];
  const oak = finish.wood + 0x805739, post = finish.wood + 0x593d2c;
  const shutter = finish.wood + (random() < .5 ? 0x627064 : 0x966441);
  const stone = 0x0c988b76, sill = 0x0ebdac92;
  const [, offset, width, length] = footprint;
  const depth = courtyard ? 19 : length;
  const y = courtyard ? -11 : offset, front = y + depth / 2;
  const height = longhouse ? 20 : 16;
  const rise = (courtyard ? 10 : 11) + plot*2 + random()*2 + (region==="timber"?-3:region==="stone"?2:0);

  // The wings turn their gables toward the lane. Rotate the tile projection
  // with the ridge so the slate courses meet the lower edge on both axes.
  function shell(x, y, w, d, h, pitch, wing = false) {
    const half = (wing ? d : w) / 2, run = (wing ? w : d) / 2;
    const point = (u, v, z) => wing ? [x - v, y + u, z] : [x + u, y + v, z];
    const peak = h + pitch, edge = half + 2, eave = run + 2;
    const roof = (wing ? 0x0f000000 : 0x06000000) + tile;
    settlementShell(m,"home",(a,b,z)=>{
      const height=z<=5?z:z<=16?5+(z-5)*(h-5)/11:h+(z-16)*pitch/13;
      const fit=(v,old,size)=>Math.sign(v)*(Math.min(Math.abs(v),old)*size/old+Math.max(0,Math.abs(v)-old));
      return point(fit(a,18,half),fit(b,15.5,run),height);
    },color=>(color>>>24)===6?roof:(color>>>24)===11?plaster:color);
    for (const s of [-1, 1]) {
      if(region==="timber") m.joint(point(-edge,s*eave,h),point(edge,s*eave,h),1.75,post);
      // Overlap the stone courses, with the heaviest slates at the eave.
      if(region==="stone"){
        for(const f of [.25,.46,.64,.79,.91]){
          const z=h+pitch*f+.18, v=s*eave*(1-f);
          m.joint(point(-edge,v,z),point(edge,v,z),.38,finish.stone+0x62605b);
        }
      } else if(region==="timber"){
        // Exposed sod edge held behind the eave board.
        m.joint(point(-edge,s*eave,h+.74),point(edge,s*eave,h+.74),1.25,0x535534);
      }
      const end = (v, z) => point(s * half, v, z);
      for (const side of [-1, 1]) {
        m.joint(point(s * edge, side * eave, h), point(s * edge, 0, peak), .85, oak);
        if (wing ? s > 0 : s < 0)
          m.joint(end(0, h), end(side * run * .52, h + pitch * .42), .68, post);
      }

    }
    m.joint(point(-edge, 0, peak), point(edge, 0, peak), 1, post);
    if(region==="clay"){
      const n=Math.ceil(edge*.62);
      for(let i=0;i<n;i++){
        const u=edge*(2*i/n-1);
        m.joint(point(u,0,peak+.4),point(u+2*edge/n+.24,0,peak+.4),
          1.44,i%3?0xb86743:0x924938,1.24);
      }
    }
  }

  function windowBay(x, face, z) {
    // Reserve a fractional plain finish for the panes only. Vary the
    // strength by household without changing the plot random sequence.
    const pane = m.vertices.length;
    m.box(x, face, z, 5.2, .75, 5.5, 0x241e17);
    const lamp = .14 + .28 * siteRandom(m.x + x, m.y + face)();
    windowLight(m,x,face,5.2,lamp*2.2);
    for (let i = pane + 6; i < m.vertices.length; i += stride) m.vertices[i] = lamp;
    m.box(x, face + .4, z, .55, .7, 5.5, oak);
    m.box(x, face + .5, z - .8, 7, 2.2, .8, sill);
    for (const s of [-1, 1]) {
      const a = x + s * 2.6, b = x + s * 4.6;
      const inner = [a, face + .5], outer = [b, face + 1];
      const [left, right] = s < 0 ? [outer, inner] : [inner, outer];
      m.quad([...right, z], [...left, z], [...left, z + 5.5], [...right, z + 5.5], shutter);
    }
  }

  shell(0, y, width, depth, height, rise);
  if(!courtyard && plot===1 && region!=="timber"){
    // Project the loft opening out of the front pitch, above the entrance.
    const v=y+(depth/2+2)*.65, z=height+rise*.35;
    m.box(0,v-3,z-.5,8,6,5.6,plaster);
    m.tri([-4,v,z+5],[4,v,z+5],[0,v,z+8.5],plaster);
    for(const s of [-1,1]){
      m.quad([s*5,v+1,z+5],[0,v+1,z+9],[0,v-10,z+9],[s*5,v-10,z+5],0x0f000000+tile);
      m.joint([s*5,v+1,z+5],[0,v+1,z+9],.64,post);
    }
    m.box(0,v+.2,z+.55,4.8,.58,3.4,0x302a21);
    m.box(0,v+.55,z+.55,.55,.55,3.4,oak);
  }
  for (const s of [-1, 1]) {
    m.box(s * 4.5, front, 3, 1.5, 1.6, height - 3, post);
    if (courtyard) {
      shell(s * 17, 9, 15, 21, 14, 8, true);
      windowBay(s * 17, 19.5, 6);
    } else {
      windowBay(s * width * .31, front, 7);
      if (!longhouse) m.joint([s * 4.5, front, height - 5], [s * 9, front, height], .8, oak);
      if (longhouse) m.box(s * 21, front, 4, 1.3, 1.5, 16, post);
    }
  }
  m.box(0, front, 3, 8, 1, 11, 0x2b1c16);
  for (let i = -2; i <= 2; i++) m.box(i * 1.35, front + .6, 3, 1.26, .6, 10.4, oak);
  m.box(0, front, 14, 11, 2.6, 1.4, post);
  for (const z of [6, 12]) m.box(-1.5, front + 1, z, 4, .4, .55, 0x36312a);
  m.box(0, front + 2, -1, 10, 4, 4.5, sill);
  m.box(0, front + 5, -2, 11, 2.4, 3.8, sill);
  if(courtyard){
    for(const s of [-1,1]) m.box(6*s,front+6,0,1.2,1.2,13,post);
    m.box(0,front+6,12,15,1,1.2,oak);
    m.quad([8,front+7,13],[-8,front+7,13],[-8,front,16],[8,front,16],0x06000000+tile);
  }
  if (longhouse && !courtyard) {
    const edge = front + 9;
    for (const s of [-1, 1]) {
      m.box(s * 7, edge - 1, -1, 1.3, 1.3, 14, post);
      m.joint([s * 7, edge - 1, 9], [s * 4, edge - 1, 12.5], .7, oak);
      m.joint([s * 9, edge, 13], [s * 9, front, 17], .7, oak);
    }
    m.box(0, edge - 1, 12, 18, 1.4, 1.4, post);
    m.quad([9, edge, 13], [-9, edge, 13], [-9, front, 17], [9, front, 17], 0x06000000 + tile);
  }
  if (longhouse) {
    const x = courtyard ? 5 : 13, y = front + (courtyard ? 11 : 4);
    m.round(x, y, -.6, 2.6, 6, oak, .95, 8);
    for (const z of [1, 4.6]) m.round(x, y, z, 2.7, .45, 0x46413a, 1, 8);
    m.round(x, y, 5.4, 2.1, .1, 0x3b3931, 1, 8);
  }
  const flue = (random() < .5 ? -1 : 1) * (width / 2 - 7);
  m.box(flue, y - 3, height, 4, 4, rise + 5, 0x0dab6243);
  m.box(flue, y - 3, height + rise + 5, 5, 5, 1.2, stone);
  m.box(flue, y - 3, height + rise + 6.2, 3, 3, .2, 0x28211b);
  m.vents?.push([...m.point([flue, y - 3, height + rise + 6.4]), m.x, m.y]);

  // Split firewood stacked against the sheltered end wall.
  for (let i = 0; i < 5; i++) {
    const x = -width / 2 - 2 - (i % 3) * 1.5 - (i >= 3 ? .75 : 0);
    const z = i < 3 ? 1.2 : 2.7;
    m.joint([x, y, z], [x, y + 7 + random() * 2, z], 1, oak);
  }
  // A low split-rail return encloses one working corner, leaving the
  // doorstep, approach and banner clear. Keep the opposite side open.
  if (!courtyard) {
    const side = random() < .5 ? -1 : 1;
    const end = side * (width / 2 + 2), gate = side * (longhouse ? 11 : 7);
    const outer = front + 11 + random() * 3;
    const fence = [[end, front + 1], [end, outer], [gate, outer]];
    for (const [i, [x, y]] of fence.entries()) {
      m.joint([x,y,-1], [x+.4,y,5.6+random()], 1.18, post, .91);
      if (i) for (const z of [2, 4.6])
        m.joint([...fence[i-1],z], [x,y,z-.35], .72, oak, .58);
    }
    if (!longhouse) {
      const x = side * 13, y = front + 5;
      if (random() < .5) {
        // Fired clay storage jar with a rolled lip and recessed mouth.
        m.round(x,y,-.4,1.9,3.6,0x955138,1.42,7);
        m.round(x,y,3.2,2.7,1.8,0xb86a46,.53,7);
        m.round(x,y,5,1.67,.45,0xc68158,1,7);
        m.round(x,y,5.46,1.2,.1,0x302016,1,7);
      } else {
        for (const d of [-3,3]) m.box(x+d,y,0,1.4,3,2.7,post);
        m.box(x,y,2.7,9,3.5,.8,oak);
      }
    }
  }
  encodeMasonry(m, first);
}

function encodeMasonry(m, first) {
  // Height above the foundation travels in the fractional finish code.
  for (let i = first + 6; i < m.vertices.length; i += stride) {
    if (m.vertices[i] >= 11 && m.vertices[i] < 15)
      m.vertices[i] += ((m.vertices[i - 4] - m.z) / m.s + 8) / 128;
  }
}

// Overlapping reed courses. Share the uneven eave between adjacent bundles
// so low sun cannot shine through a crack in the roof.
function roundhouse(m, x, y, radius, height, seed) {
  if(!classicBuildings) roundhouseDetails(m,x,y,radius,height);
  const count = 16, wood = finish.wood + 0x684833;
  const wave = i => Math.sin(i * 2 * Math.PI / count + seed);
  const point = (i, r, z) => {
    const theta = i * 2 * Math.PI / count;
    return [x + Math.sin(theta) * r, y + Math.cos(theta) * r, z];
  };
  const eave = 14 + radius * .16;
  const ring = (i, t, lip) => point(i, (radius + 3 + .54 * wave(i * 5)) * (1 - t) + lip,
    eave + height * t + wave(i * 7) * .81 * (1 - t));
  for (let i = 0; i < count; i++) {
    const j = i + 1;
    const a = point(i, radius, -2), b = point(j, radius, -2);
    if (i && j < count) {
      m.quad(b, a, point(i, radius, eave + 2), point(j, radius, eave + 2),
        finish.stone + (i % 3 ? 0xb59670 : 0xa98b68));
      if (i % 2) m.joint(a, point(i, radius, eave + 1), .95, wood, .71);
    }
    for (const [low, high, color] of [[0,.36,0x997447],[.36,.68,0xaa8759],[.68,1,0xb29060]]) {
      const r = ring(i, low, .88), s = ring(j, low, .88);
      const tone = Math.round(wave(i * 3 + low * 8) * 8) * 0x010101;
      const start = m.vertices.length;
      m.quad(s, r, ring(i, high, 0), ring(j, high, 0), finish.thatch + color + tone);
      // Unwrap each course around the cone. Keep the seam at the doorway.
      for (let v = 0; v < 6; v++)
        m.vertices[start + v * stride + 6] += .01 + .4 * ([0, 4, 5].includes(v) ? j : i) / count;
      const under = k => low ? ring(k, low, 0) : point(k, radius - .8, eave - 1.8);
      m.quad(r, s, under(j), under(i), finish.thatch + 0x614831);
    }
  }
  // Two bound courses fasten the straw to the roof frame.
  for(const f of [.31,.65])for(let i=0;i<count;i++)
    m.joint(ring(i,f,1),ring(i+1,f,1),.29,0x66472c);
  const door = radius * Math.sin(Math.PI / 8), front = y + radius * Math.cos(Math.PI / 8);
  m.box(x, front - .6, -1, door * 2, 1, eave + 1, 0x251b15);
  for (const sign of [-1, 1]) {
    const u = x + sign * door;
    m.joint([u, front, -1], [u, front + 1, eave], 1.12, wood);
    m.joint([u, front, eave - 1], [u, front + 7, 12], .75, wood);
  }
  m.quad([x-door,front+8,12], [x-door,front,eave], [x+door,front,eave],
    [x+door,front+8,12], finish.thatch + 0x977344);
  m.box(x, front + 7, 11.5, door * 2 + 1, 1, 1, wood);
  m.round(x, y, eave + height - 2, 2.2, 4, finish.thatch + 0x836342, .62, 7);
  m.round(x, y, eave + height, 1.86, .82, wood, 1, 7);
}

function entranceYard(b, age) {
  if (b.kind==="I" || b.kind==="D") return [0,0,60,46];
  if (age === 0 && b.kind === "v") return [0, 0, 72, 60];
  if (age === 0 && b.kind === "h") return b.improved || b.level ? [0,-5,36,31] : [0,0,46,36];
  const high = b.improved || b.level > 0;
  // Use the same apron dimensions as the visible compound, including
  // industrial retrofits. A road must survive a change of building tier.
  if(b.kind==="X")return [0,0,60,46];
  if(b.kind==="«")return [0,0,66,50];
  if(b.kind==="C")return [0,0,55,42];
  if(b.kind==="N")return [0,0,55,44];
  if(b.kind==="J")return [0,0,58,43];
  if(b.kind==="Q" || b.kind==="O")return [0,0,56,44];
  if("45bmy".includes(b.kind))return age?[0,0,56,42]:[0,0,44,32];
  if(b.kind==="w" && age!==5)return !age?[0,0,44,32]:age<5?[0,0,56,43]:age<=10?[0,0,58,43]:[0,0,60,45];
  if(b.kind==="v"){
    if(age<=2)return [0,0,72,58];
    if(age<=4)return [0,0,62,50];
    if(age===5)return [0,0,58,39];
    return age>=11?[0,0,60,45]:[0,0,58,43];
  }
  if (b.kind==="h") {
    if(b.level===6) return [0,0,54,36];
    if(b.level>=3) return [0,0,age>=11?50:44,36];
    if(b.level===2 || (b.level===1 && age!==5)) return [0,0,54,39];
  }
  if (age !== 5) {
    if (b.kind === "h" && !high) return [0, -5, 36, 31];
    if (b.kind === "h" && b.level === 0) return [0, 0, 52, 27];
    return;
  }
  if (b.kind === "w") return high?[0,-5,56,25]:[0,-4,52,32];
  if (b.kind === "h" && (b.level ?? 0) <= 1) {
    if (b.level === 1) return [0, 0, 50, 40];
    return [0, -4, high ? 50 : 36, high ? 27 : 30];
  }
}

function placeBuilding(m, b) {
  const x = b.x || 0, y = b.y || 0;
  m.place(x, y, "23".includes(b.kind) ? 0 : -.53, b.kind === "v" ? 1.28 : 1,
    b.x === undefined ? 0 : relief(x, y));
  // Keep the entrance above an uphill approach, including during repairs.
  // Icons have no map position. Ordinary rolling ground needs no lift.
  if(!classicBuildings && b.x!==undefined && (industrialSite(b) || b.kind==="h" && b.level>=2)
      && state?.info?.regions?.some(r=>(r.kind==="Plateau" || r.kind==="Volcano") && regionDistance(r,x,y)<1.5)){
    const ground=fieldGround();
    let sill=m.z;
    for(const u of [-6,6]){
      const [px,py]=m.point([u,26,0]);
      sill=Math.max(sill,ground(px,py));
    }
    if(sill>m.z+2)m.z=sill+.25;
  }
}

function bannerCloth(m, a, b, h, flag, t) {
  if (m.stillBanners) t = 0;
  const x = m.point([a, b, h])[0];
  const age = m.front ? (m.edge - x) / (m.front.duration * m.front.velocity) : 0;
  const strength = clamp(Math.min(age, 1 - age) * 6, 0, 1);
  const gust = strength * (m.front?.wind ?? 0);
  const tension = Math.abs(gust) / 60;
  // Turn through the downstage direction as a westbound front arrives.
  const turn = gust < 0 ? strength * Math.PI : 0;
  const phase = t * 1.8 + .047 * x + .03 * m.y + .7 * Math.sin(3 * t + x);
  function point(j, low) {
    const fold = phase - j * 1.05 + low * .39;
    const span = j * (2.06 + tension * .32);
    const ripple = j * (.31 + .12 * tension) * Math.sin(fold);
    const drop = (.48 - .39 * tension) * j + .14 * j * Math.cos(fold);
    return [a + span * Math.cos(turn) - ripple * Math.sin(turn),
      b + span * Math.sin(turn) + ripple * Math.cos(turn), h - 1 - drop - low * 8];
  }
  for (let i = 0; i < 7; i++) {
    const left = turn > Math.PI / 2 ? i + 1 : i, right = i * 2 + 1 - left;
    m.quad(point(right, 0), point(left, 0), point(left, 1), point(right, 1), flag);
  }
}

// All points on a pen use the same terrain triangles as the planted rows.
function penHeight(m,ground,x,y){
  const [u,v]=m.point([x,y,0]);
  return (ground(u,v)-m.z)/m.s;
}

function goat(m,t,ground,doe,feeding){
  const hide=doe?0xd3c4aa:0x996745, flank=doe?0xb8a084:0xb6814b;
  const mask=doe?0x604839:0x422f26, horn=0xb6a481;
  const breath=.11*Math.sin(t*2.6);
  // Sloping haunch, barrel and the narrower ridge of the shoulders.
  m.band(-.5,0,5.4,8,3.5,2.2+breath,flank,1.56,10);
  m.band(-.5,0,7.6+breath,12.5,5.46,3.1-breath,hide,.81,10);
  m.band(-.5,0,10.7,10.1,4.42,.98,flank,.45,10);
  m.joint([-5,0,10],[-7,.52*Math.sin(t*6),11.7],1.56,hide,.42);
  for(const s of [-1,1]){
    m.joint([-4,s*1.38,9],[-3.55,s*1.68,6.6],2.63,mask,1.8);
    m.joint([-4.4,s*1.75,9.96],[1,s*2.5,8.7],1.64,flank,.11);
    for(const e of [-1,1]){
      const rear=e<0, x=e*4+s*.55,y=s*1.59;
      const knee=[rear?-3.08:4.22,y,5.76],hock=[rear?-4.67:3.87,y,3.53];
      const z=penHeight(m,ground,x,y);
      m.joint([e*3.87,s*1.57,9],knee,rear?2.54:1.83,hide,1.24);
      m.joint(knee,hock,1.21,flank,.87);
      m.joint(hock,[x,y,z+.52],.86,mask,.52);
      for(const d of [-1,1])m.box(x+.15,y+d*.23,z-.09,1.14,.4,.78,0x352921);
    }
  }
  if(doe){
    m.band(-2.5,0,4.1,2.5,2,1.96,0xb68972,1.38,8);
    for(const d of [-1,1])m.joint([-2.5,d*.55,4.3],[-2.4,d*.58,3.57],.36,0xba8467,.23);
  }
  // Pause at both ends of a grazing stroke. Move the poll and jaw together.
  const a=clamp(.5+.84*Math.sin(t*.94),0,1);
  const graze=feeding ? .92+.05*Math.sin(t*2) : a*a*(3-2*a);
  const angle=.91-1.94*graze, x=4.02+5.75*Math.cos(angle);
  const chew=Math.sin(t*8.3);
  const z=9+5.75*Math.sin(angle)+.15*chew+
    graze*penHeight(m,ground,x+2,0);
  const nose=[x+2.65-graze,0,z-2.38-.48*graze];
  m.joint([3.1,0,8.9],[x,0,z],3.82,hide,2.19);
  m.joint([x-.5,0,z+.38],nose,2.55,mask,1.44);
  m.joint([x,0,z-1.24],[nose[0],0,nose[2]-.44+.16*chew],1.43,flank,.84);
  m.round(nose[0],0,nose[2]-.37,.74,.7,0x352b25,.85,7);
  m.joint([x+.72,0,z-1.9],[x+.38,0,z-3.71+.52*graze],.95,hide,.12);
  for(const s of [-1,1]){
    const ear=[x-1.14,s*2.87,z-.64+.42*Math.sin(t*3+s)];
    m.joint([x,s*.71,z],ear,.98,hide,.32);
    m.joint([x,s*1.04,z+.13],ear,.49,mask,.08);
    m.round(x+.52,s*1.04,z-.58,.28,.52,0x221d18,.94,6);
    m.joint([x,s*.76,z],[x-.76,s,z+2.04],.75,horn,.51);
    m.joint([x-.76,s,z+2.04],[x-2.12,s*1.2,z+2.98],.52,horn,.27);
    m.joint([x-2.12,s*1.2,z+2.98],[x-3.2,s*1.33,z+2.89],.28,horn,.06);
  }
}

// A seated yard hand is part of the building, like the Depot operator.
function dairyStand(m,ground,age,t,active){
  const steel=finish.steel+0x87918f,oak=finish.wood+0x88603d;
  const rim=age<3?0x5e422b:steel, pail=age<8?oak:steel;
  const floor=penHeight(m,ground,-2.4,0);
  m.round(-2.4,0,floor,1.17,2.04,pail,1.25,9);
  m.round(-2.4,0,floor+2,1.52,.22,rim,1,9);
  m.round(-2.4,0,floor+2.22,1.31,.12,active?0xeee4cc:0x3b3125,1,9);
  const seat=penHeight(m,ground,-7.2,5);
  for(const x of [-8.2,-6.2])for(const y of [4,6])
    m.joint([x,y,penHeight(m,ground,x,y)],[x,y,seat+3],.62,oak);
  m.box(-7.2,5,seat+3,4.2,3.6,.7,oak);
  if(!active)return;
  const sleeve=age<2?0x825839:age<9?0x596c81:0x465863,skin=0xad7955;
  const sway=.24*Math.sin(t*5);
  m.band(-7.18,5,seat+3.68,4.9,3.67,2.64,sleeve,.82,9);
  m.band(-6.35,4.47,seat+5.88,4.28,3.51,3.12+sway,sleeve,1.12,9);
  m.band(-6.45,4.66,seat+5.95,4.73,3.69,.64,0x473728,.97,8);
  for(const d of [-1,1])
    m.joint([-6.35+d*1.61,4.82,seat+8.92+sway],[-6.35+d*.75,6.04,seat+6.34],.27,0xb39c78);
  m.round(-5.63,4,seat+8.82+sway,1.12,.83,skin);
  m.round(-5.14,3.7,seat+9+sway,1.6,2.86,skin,.86,8);
  m.round(-5.24,3.82,seat+10.8+sway,1.71,1.56,age<8?0x402f24:0x9b9f8b,.72,8);
  if(age>=1)m.round(-5.24,3.82,seat+11.1+sway,2.45,.38,age<8?0xc89e59:0x45565a);
  for(const s of [-1,1]){
    const knee=[-6.95+s*1.7,3.2,seat+3.5],foot=[-6.95+s*1.7,2.9,seat+.38];
    m.joint([-7.2+s,5,seat+4],knee,1.73,0x51463a);
    m.joint(knee,foot,1.19,0x47392c);
    const stroke=.5+.5*Math.sin(t*6*s);
    const elbow=[-4.95+s*1.83,3.35,seat+5.2-stroke*.48];
    const palm=[-2.4+s*.55,1.12,4.35-stroke*.68];
    m.joint([-6.17+s*1.79,4,seat+8+sway],elbow,.88,sleeve,.66);
    m.joint(elbow,palm,.68,skin,.49);
    if(stroke>.54 && floor<1)m.joint([-2.4,s*.58,3.57],[-2.4,s*.46,floor+2.34],.14,0xfff5d8);
  }
}

function goatPen(m,b,t,age){
  placeBuilding(m,b);
  const ground=fieldGround(), steel=finish.steel+0x737c78;
  const post=age<9?finish.wood+0x775339:age<12?steel:0x374a4e;
  const rail=age<2?0x97704c:age<9?finish.wood+0x956f44:steel;
  const point=(x,y,z)=>[x,y,z+penHeight(m,ground,x,y)];
  const fence=(x,y,u,v)=>{
    for(const z of [2.2,4.9])m.joint(point(x,y,z),point(u,v,z),age<2?.46:.58,rail);
  };
  // The opening faces the downhill path. The ends close against the beds.
  for(const y of [26,43]){
    for(const x of [-26,-14,-5,5,14,26]){
      m.joint(point(x,y,-.4),point(x,y,6.56),1.02,post,.79);
      if(age<4)m.joint(point(x,y,4.53),point(x,y,5.36),1.29,0xc19a64);
    }
    for(const [x,u] of [[-26,-14],[-14,-5],[5,14],[14,26]])fence(x,y,u,y);
    if(y===26)fence(-5,y,5,y);
  }
  for(const x of [-26,26])fence(x,26,x,43);
  if(age>=12){
    // A sealed collection can and the pump control face the service gate.
    const h=penHeight(m,ground,-23,39);
    m.round(-23,39,h,2.27,5,steel,.91,10);
    m.round(-23,39,h+5,2.13,1,steel,.63,10);
    m.round(-23,39,h+6,1.48,.62,post);
    m.joint([-23,39,h+6.4],[-23,40,h+7],.33,0x393a35);
    m.joint([-23,40,h+7],point(-26,43,5),.33,0x393a35);
    const gate=penHeight(m,ground,-26,43);
    m.box(-26,43,gate+4,3,2,4,0xced1c7);
    m.box(-26,44.1,gate+5,2,.26,1.7,b.milking?0x529d83:0x323e42);
  }
  const random=siteRandom(b.id,49);
  for(let i=0;i<112;i++){
    const u=random()*48-24,v=random()*14+27;
    m.tri(point(u-.22,v,.16),point(u+.22,v,.16),point(u+random()*3-1.5,v+1.85,.23),
      i%3?0x947444:0xc2a76a);
  }
  for(const x of [-7,7])for(let i=0;i<36;i++){
    const u=x+random()*4-2,v=32+random()*4;
    m.tri(point(u-.36,v,0),point(u+.36,v,0),point(u+random()-.5,v+.58,1+random()*1.32),
      i%3?0x988448:0xc1a565);
  }
  const places=[m.point([-15,33,0]),m.point([15,34,0])];
  const active=b.milking;
  places.forEach(([x,y],i)=>{
    m.place(x,y,-.53+i*Math.PI,i?.89:1,ground(x,y));
    goat(m,t+b.id*1.71+i*3.26,ground,!i,!i && active);
    if(!i)dairyStand(m,ground,age,t,active);
  });
}

// Shared hearth and smoking pits. Keep the stonework in the building mesh
// and animate the coals separately so cached buildings can still change.
function firePit(m,x,y) {
  m.band(x,y,.12,15,13,.4,0x46372b,.95,10);
  m.band(x,y,.53,10,9,.42,0x231f1c,.9,9);
  for (let i=0;i<10;i++) {
    const a=i*Math.PI/5, h=1.55+.55*Math.sin(i*4);
    m.band(x+5.8*Math.cos(a),y+5.3*Math.sin(a),.12,3.57,3.2,h,
      [0x736355,0x574f48,0x867a68][i%3],.69,5);
  }
  for (const d of [-1,1]) m.joint([x-4,y+2*d,1],[x+4,y-2*d,1.75],1.14,0x392e24,.85);
}

function campFire(m,b,x,y,t,smoulder=false) {
  const phase=t*6.7+b.id;
  m.vents?.push([...m.point([x,y,smoulder ? 3 : 6]),b.x,b.y,smoulder ? "smoker" : "hearth"]);
  m.round(x,y,1.3,3.8,.68,0xb64d21,.7,7);
  for (let i=0;i<5;i++) {
    const a=i*2.4, r=i ? 2.25 : 0;
    const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;
    const h=(smoulder ? .42 : 1)*(4.4+1.2*Math.sin(phase+i)+.8*Math.cos(phase*1.43+i*3));
    m.joint([u,v,1.78],[u+.73*Math.sin(phase+i),v+.36,h+2],1.45,0xfd7927,.04);
    m.joint([u,v+.64,1.8],[u+.3,v+.8,h*.63+2],.92,0xffce67,.04);
  }
}

function dryingRack(m,b,t) {
  const town=b.kind==="v", x=town ? 18 : 13, y=town ? 24 : 8;
  const wood=finish.wood+0x65432d;
  for (const d of [-1,1]) {
    const a=x+d*8;
    for (const s of [-1,1]) m.joint([a,y+4*s,0],[a,y-s,16],.79,wood,.54);
    m.round(a,y,12.7,1.26,1.36,0xb59865,.9,6);
  }
  m.joint([x-10,y,14],[x+10,y,14],.78,wood);
  for (let i=-2;i<=2;i++) {
    const a=x+i*2.87, z=6.1+1.47*Math.sin(i*6.99);
    const sway=.44*Math.sin(t*2+i);
    m.joint([a,y,14.6],[a,y+.7,12.3],.36,0xd9ba86);
    m.joint([a,y+.65,12.8],[a+sway,y+1,z],1.47,i%2 ? 0x983f27 : 0x713228,.69);
    m.joint([a+.78,y+1.26,12],[a+.39+sway,y+1.47,z+.7],.26,0xd99d6c,.12);
  }
  firePit(m,x,y);
  campFire(m,b,x,y,t,true);
}

// Seated beside the spit, below the silhouette of a selectable Citizen.
function hearthKeeper(m,t) {
  const hide=finish.cloth+0x745036, fur=0x977855, skin=0xad724e, hair=0x38251d;
  const lean=.65*Math.sin(t*.78), breath=.19*Math.cos(t*1.6);
  m.joint([-10,10,1.43],[-10,20,1.43],1.74,finish.wood+0x60412e);
  for (const s of [-1,1]) {
    m.joint([-10,15+s*1.6,4],[-6,15+s*2.5,5],1.66,hide,1.35);
    m.joint([-6,15+s*2.5,5],[-5,15+s*2.7,1],1.31,0x58402d,.88);
    m.joint([-5,15+s*2.7,1],[-3,15+s*2.85,.87],.97,0x422e22,.79);
  }
  m.joint([-10,15,3.2],[-9+lean,15,11+breath],3.45,hide,2.84);
  m.band(-9+lean,15,9+breath,6.62,7.3,2.68,fur,.61,8);
  m.round(-8.55+lean,15,11+breath,1.85,3.8,skin,.89,8);
  m.round(-9+lean,15,13.3+breath,2.06,2.29,hair,.63,8);
  m.joint([-10+lean,15,14],[-11+lean,15,10],1.51,hair,.85);
  for (const s of [-1,1]) {
    const elbow=[-7+lean,15+3*s,7.9+breath];
    const hand=s===1 ? [-6,17,5.8] : [-6,15+.65*Math.cos(t),8.7+.65*Math.sin(t)];
    m.joint([-9+lean,15+2.5*s,10.5],elbow,1.4,hide,.97);
    m.joint(elbow,hand,.96,skin,.59);
    m.round(...hand,.69,1,skin,.79,5);
  }
}

// Woven panniers by the cache entrance. Split cane rims frame an open interior.
function wovenStores(m) {
  for(const [x,y,r,h] of [[-14,18,4,7],[-6,20,3.4,5.5],[-10,13,3.2,8]]) {
    m.round(x,y,.15,r*.69,h,0x936334,1.44,10);
    for(let j=1;j<=5;j++) {
      const f=j/5;
      m.round(x,y,h*f,r*(.72+.31*f),j===5?.66:.32,j%2?0xc99c5a:0x654326,1,10);
    }
    m.round(x,y,h+.68,r*.84,.16,0x432c1c,1,10);
    if(scale>1.5) for(let i=0;i<8;i++){
      const a=i*Math.PI/4, u=r*Math.sin(a), v=r*Math.cos(a);
      m.joint([x+.7*u,y+.7*v,.35],[x+u,y+v,h+.36],.16,0xb68b52);
    }
  }
}

function campStores(m,b,stocks,t) {
  const town=b.level>0;
  const food=Math.min(4,Math.ceil(stocks[0]/50)), timber=Math.min(6,Math.ceil(stocks[1]/35));
  for(let i=0;i<food;i++) {
    const x=(town ? -29 : -5)+i%2*5.6, y=(town ? 14 : 27)+Math.floor(i/2)*5;
    m.round(x,y,.14,2.05,4.3,0xa7804d,1.3,8);
    m.round(x,y,4.2,2.88,.54,0x654429,1,8);
    m.round(x,y,4.74,2.46,1.23,i%2 ? 0xb48447 : 0x873f2c,.62,7);
    if (scale>2) for (let j=0;j<5;j++)
      m.round(x+1.45*Math.sin(j*2),y+1.45*Math.cos(j*2),5.1,.76,.96,i%2 ? 0xd4a762 : 0xa84f30,.66,5);
  }
  for (let i=0;i<timber;i++) {
    const x=town ? -31 : 18, y=(town ? 24 : 16)+[0,3,6,1.5,4.5,3][i], z=1.52+2.44*(i<3 ? 0 : i<5 ? 1 : 2);
    const end=x+13+1.3*Math.sin(i*5);
    m.joint([x,y,z],[end,y,z],1.66,finish.wood+0x68432c,1.52);
    m.joint([end,y,z],[end+.25,y,z],1.28,0xbf9460);
  }
  if (town) return;
  // A spit rests in forked branches above the coals.
  for (const x of [-5,11]) {
    m.joint([x,16,0],[x,16,10],.71,0x573823,.44);
    m.joint([x,16,7],[x,14.3,10],.56,0x573823,.4);
  }
  m.joint([-7,15,8.7],[14,15,8.7],.54,0x38271d);
  if (food) {
    const spin=t*.85+b.id;
    if (scale>=1.65) hearthKeeper(m,spin);
    m.joint([-.5,15,8.7],[7,15,8.7],1.78,0x8c4728,1.17);
    m.joint([1,15,8.7],[3,15+2*Math.cos(spin),8.7+2*Math.sin(spin)],1.03,0xb87745,.54);
  }
}

function hideCamp(m,k,wood,flag,high,harvest) {
  const bone=0xcbb790;
  function shelter(x,y,r,rise,dye) {
    const tip=[x-2,y-1,r*rise];
    const point=(i,f)=>{
      const a=i*Math.PI/6, bow=f*(1+.24*(1-f));
      return [x+r*Math.sin(a)*bow-2*(1-f),y+r*Math.cos(a)*bow-1+f,
        tip[2]*(1-f)+.52*Math.sin(i*Math.PI*5/6)*f];
    };
    for (let i=0;i<12;i++) {
      const p=point(i,1), q=point(i+1,1);
      if (i%2) m.joint(p,point(i,-.15),.86,wood,.52);
      const tone=finish.cloth+dye+Math.round(9*Math.sin(i*3+x))*0x010101;
      const a=point(i,.56), b=point(i+1,.56);
      if (i && i!==11) {
        m.quad(q,p,a,b,tone);
        m.joint(p,a,.25,0x4b3223);
        if (i%2) m.band(p[0],p[1],-.3,3.6,3,1.85,0x766654,.68,5);
      }
      m.tri(b,a,tip,tone-0x110f0b);
    }
    // Rawhide ties follow the actual panel seams down to stake heads.
    for(const i of [2,5,8,10]){
      const anchor=point(i,1), stake=[x+(anchor[0]-x)*1.17,y+(anchor[1]-y)*1.17,.85];
      m.joint(point(i,.53),stake,.18,0xba9766);
      m.joint([stake[0],stake[1],-.4],stake,.46,wood,.32);
      for(const f of [.34,.42,.5])m.joint(point(i-.11,f),point(i+.11,f),.17,0xd1ab71);
    }
    // A recessed entrance and overlapping flaps shade the sleeping area.
    const left=point(11,1), right=point(1,1), upper=point(0,.56);
    const back=[x-1,y+r*.29,upper[2]+1];
    m.tri(left,right,back,0x211a15);
    m.tri(left,back,upper,0x342116);
    m.tri(right,upper,back,0x241911);
    m.tri(left,upper,point(11,.56),finish.cloth+dye-0x130c08);
    m.tri(right,point(1,.56),upper,finish.cloth+dye+0x0a0804);
    m.tri(left,[x-r*.2,y+r*.88,.4],upper,finish.cloth+dye-0x080807);
    m.joint(left,upper,.43,0x664831);
    m.joint(right,upper,.43,0x664831);
    m.round(tip[0],tip[1],tip[2]-1,1.53,1.5,bone,.68,6);
    m.tri(point(1,.63),point(2,.6),point(1,.35),flag);
  }
  if (k==="v") {
    shelter(-22,-7,16,1.29,0x91613f);
    shelter(17,-11,20,1.54,0xb08054);
    shelter(-19,18,11,1.21,0x805a42);
    firePit(m,3,16);
    return;
  }
  if (k==="h") {
    const plot=housePlot(m);
    shelter(-5,-4,17+plot,1.48-.11*plot,0x9d714b);
    shelter(14,3+plot*2,10-plot,1.16,0x74523b);
    return;
  }
  if (k==="1") {
    for (const x of [-6,6]) for (const y of [-5,5]) m.joint([x,y,0],[x*.7,y*.7,19],1.25,wood);
    for (let j=-2;j<=2;j++) m.box(0,j*2.6,14,15,2.4,1.5,wood);
    m.joint([-5,4,15],[-7,3,29],.8,wood);
    m.tri([-7,3,29],[-7,3,22],[1,4,25],flag);
    return;
  }
  shelter(-9,-5,high ? 17 : 14,1.5,0x976747);
  if ("YA".includes(k)) shelter(13,-7,10,1.32,0x815636);
  if (k==="w" || k==="b") return;
  if(k==="4"){
    const chips=siteRandom(19,41);
    for(const x of [8,15,22]){
      outcrop(m,x,-6,6,finish.rock+0x8a8378,chips);
      if(high)outcrop(m,x,-9,5,finish.rock+0x978b7a,chips,4);
      m.joint([x,1,1],[x+1,8,4],.62,wood);
    }
    for(let i=0;i<13;i++)outcrop(m,5+chips()*20,5+chips()*12,1+chips()*2,finish.rock+0xa19886,chips);
    return;
  }
  if (k==="P" || k==="G") {
    m.band(12,10,0,21,16,.72,0x634932,.91,10);
    m.band(12,10,.74,17,13,.34,0x4b5d50,.93,10);
    for(let i=0;i<19;i++) {
      const x=12+8*Math.cos(i*2.4), y=10+6*Math.sin(i*2.4);
      m.joint([x,y,1],[x+Math.sin(i)*2,y+1,4+(i*7)%9],.48,i%2 ? 0x737137 : 0x98924b,.1);
    }
    if (k==="G") {
      m.joint([12,10,1],[12,10,23],1.62,wood,1.1);
      for(const z of [5,10,15,20]) m.round(12,10,z,1.57,.94,bone,1,6);
      if (high) m.round(12,10,22,1.54,3.5,0x3c2b20,2.75,8);
    }
    return;
  }
  if ("ZYA".includes(k)) {
    firePit(m,8,10);
    if (k==="Y") {
      for(const x of [-20,-10]) m.joint([x,16,0],[x,16,19],.91,wood);
      m.joint([-21,16,18],[-9,16,18],.91,wood);
      m.quad([-19,16,17],[-11,16,17],[-11,16,9],[-19,16,7],finish.cloth+0xab7d4c);
      for(const d of [-1,1]) m.joint([-15,16.5,10],[-15+d*3,16.5,15],.57,0x733423);
    } else if (k==="A") {
      for(const x of [-13,22]) m.joint([x,8,1.8],[x,18,1.8],2.1,wood);
    } else {
      for(let i=0;i<5;i++) m.band(-16+3*i,14+i%2,0,3.1,4.4,2+i%2,0x817467,.69,5);
    }
    for (const s of [-1,1]) m.joint([-5,10+12*s,2],[19,10+12*s,2],2.2,wood);
  } else if (k==="l") {
    for (let i=0;i<3;i++) {
      const x=-17+6*i;
      m.round(x,14,0,2.5,5,0x996c3f,1.24,8);
      m.round(x,14,5,3.28,1.53,0xb99460,.23,8);
      m.round(x,14,4.68,3.19,.51,0x543825,1,8);
    }
  } else {
    for (const x of [6,20]) m.joint([x,8,0],[x,8,16],.92,wood);
    m.joint([4,8,13],[22,8,13],1,wood);
    for (let i=0;i<(k==="F" ? harvest : 5);i++) {
      const x=8+i*(k==="F" ? 3.3 : 2.6);
      if (k==="F") {
        const z=6+i%3;
        m.joint([x,8,13],[x,8,11],.21,bone);
        m.tri([x-1,8,12],[x+1,8,12],[x,8,10],0x77807b);
        m.joint([x,8,10],[x,8,8],.49,0x8c9690,1.26);
        m.joint([x,8,8],[x,8,z-.7],1.26,0xbdc0a1,.41);
      }
    }
  }
}

// Cut triangles at the current course. Preserve the original face lighting
// and interpolate texture coordinates so the finished courses stay put.
function buildCourses(out,v,top) {
  const face=3*stride;
  for(let i=0;i<v.length;i+=face){
    const low=v[i+2]<=top, mid=v[i+stride+2]<=top, end=v[i+2*stride+2]<=top;
    if(low && mid && end){
      for(let j=i;j<i+face;j++) out.push(v[j]);
      continue;
    }
    if(!low && !mid && !end) continue;
    const polygon=[];
    for(let a=i+2*stride,d=i;d<i+face;a=d,d+=stride){
      const za=v[a+2], zd=v[d+2];
      if((za<=top)!==(zd<=top)){
        const fraction=(top-za)/(zd-za), edge=[];
        for(let j=0;j<stride;j++) edge.push(v[a+j]+fraction*(v[d+j]-v[a+j]));
        polygon.push(edge);
      }
      if(zd<=top) polygon.push(v.slice(d,d+stride));
    }
    for(let j=2;j<polygon.length;j++) out.push(...polygon[0],...polygon[j-1],...polygon[j]);
  }
}

// Keep the front path open. Prefer the wing with more clearance for
// stationary workers, measuring in the rotated, scaled building frame.
function repairWing(m,b,y){
  let left=Infinity,right=Infinity;
  for(const u of state.workers){
    if(u.job!=="Repairing" || u.route?.length || u.load || u.side!==b.side ||
       u.workPoint?.[0]!==b.x || u.workPoint[1]!==b.y) continue;
    const dx=u.x-m.x,dy=(u.y-m.y)/.62;
    const x=(dx*m.co+dy*m.si)/(m.s*m.s);
    const depth=(dy*m.co-dx*m.si)/(m.s*m.s);
    const gap=Math.max(0,y-depth,depth-y-8);
    left=Math.min(left,Math.hypot(Math.max(0,Math.abs(x+16)-8),gap));
    right=Math.min(right,Math.hypot(Math.max(0,Math.abs(x-16)-8),gap));
  }
  return left+.01>=right?-16:16;
}

function buildingWorks(m,b,age,t,repair){
  placeBuilding(m,b);
  const narrow="123t".includes(b.kind), steel=age>=9;
  const pole=steel?finish.steel+0x687274:finish.wood+0x795331;
  const plank=finish.wood+0xaa8053, tie=steel?0x41474a:0xc29e64;
  let w=narrow?12:26, y=narrow?12:21, h=narrow?14:19;
  if(repair && "23".includes(b.kind)){
    m.place(m.x,m.y,wallHeading(wallSpans(b)),1,m.z);
  }
  if(!repair){
    const model=new Mesh();
    model.stillBanners=true;
    edifice(model,{...b,work:100,producing:false},age,0,new Mesh(),[]);
    const v=model.vertices;
    let peak=0, right=0, front=0;
    for(let i=0;i<v.length;i+=stride){
      const dx=v[i]-m.x, dy=(v[i+1]-m.y)/.62;
      right=Math.max(right,Math.abs(dx*m.co+dy*m.si)/(m.s*m.s));
      front=Math.max(front,(dy*m.co-dx*m.si)/(m.s*m.s));
      peak=Math.max(peak,v[i+2]-m.z);
    }
    w=clamp(right,6,45);
    y=clamp(front,6,38)+1;
    const rise=peak*b.work/100;
    h=Math.max(4,rise/m.s+3);
    // A sloping site's finished retaining wall already supports the courses.
    const plan=entranceYard(b,age);
    if(!plan)m.box(0,0,-1.6,2*w,2*y,2,0x71583e);
    buildCourses(m.vertices,v,m.z+rise);
    // Erect the bays ahead of the cladding. Leave the shop floor open
    // for the forge or machine tools in the front yard.
    if(b.kind==="w" && age>=2 && b.work>0 && b.work<82){
      const half=age<5?14:21, center=age<5?-10:0;
      const cap=Math.min(18,rise+5), frame=age>=8?finish.steel+0x515658:pole;
      for(const x of [center-half,center,center+half]){
        for(const d of [-17,-2])m.box(x,d,0,1.2,1.2,cap,frame);
        if(b.work>=18){
          m.joint([x,-17,cap],[x,-2,cap],.92,frame);
          if(b.work>=37){
            m.joint([x,-17,cap],[x,-10,cap+5],.76,frame);
            m.joint([x,-10,cap+5],[x,-2,cap],.76,frame);
          }
        }
      }
      if(b.work>=18)for(const d of [-17,-2])m.box(center,d,cap-.8,2*half+1,1.4,1.3,frame);
    }
  }
  // Size scaffolds from the yard, excluding stairs, ramps and flags.
  const yard=!narrow && entranceYard(b,age);
  if(yard){
    w=yard[2]/2;
    y=Math.max(26,yard[1]+yard[3]/2+2);
    if(b.kind==="v")y=Math.max(28,y);
    if(b.kind==="b")y=27;
  }
  if(repair && age===5 && "lym".includes(b.kind))
    y=Math.max(y,b.kind==="l"?32:b.kind==="y"?27:25);
  if(repair){
    if(b.kind==="h" && b.level>=3)h=[32,47,59,62][b.level-3];
    if(industrialSite(b))h=26;
    h*=.6+.4*clamp((1-b.hp/b.max)*2,0,1);
  }
  const clock=m.stillBanners || !b.builders || quietFire() ? 0 : t;
  const floor=fieldGround();
  function base(x,d){
    if(!Number.isFinite(b.x))return 0;
    const [u,v]=m.point([x,d,0]);
    return Math.min(0,(floor(u,v)-m.z)/m.s);
  }
  function liftBay(start,end,ladder,hoist){
    const deck=Math.max(2,h-5), span=end-start;
    for(const x of [start,end]){
      const z=base(x,y);
      m.box(x,y,z-.5,2.6,2.6,.8,steel?0x454948:plank);
      m.joint([x,y,z],[x,y,h],steel?.68:1.02,pole,.83);
      m.box(x,y,deck-.6,1.55,1.55,1.1,tie);
      m.joint([x,y+5,base(x,y+5)-.3],[x,y,deck],.9,pole);
      if(z<-3)m.joint([x,y,z+1],[x,y-3,0],.66,pole);
    }
    for(let z=0,i=0;z<deck;z+=12,i++){
      const upper=Math.min(z+12,deck);
      m.joint([i%2?end:start,y,z],[i%2?start:end,y,upper],steel?.45:.65,pole);
      if(steel)m.joint([i%2?start:end,y,z],[i%2?end:start,y,upper],.36,tie);
      if(upper<deck)m.box(start+span/2,y,upper,span,.86,.85,pole);
    }
    m.box(start+span/2,y,h-.6,span,.88,.85,pole);
    if(h<7)return;
    for(let j=0;j<3;j++)m.box(start+span/2,y+1.6*j,deck,span,1.5,.63,plank);
    for(const x of [start,end])m.box(x,y+3.7,deck,.68,.68,4.6,pole);
    for(const z of steel?[1,2.6,4.5]:[4.5])
      m.box(start+span/2,y+3.7,deck+z,span,.52,.55,steel && z===1?0xc29239:pole);
    if(ladder){
      const a=start+3.1, foot=base(a,y+8);
      for(const dx of [-1.8,1.8])m.joint([a+dx,y+8,base(a+dx,y+8)-.25],[a+dx,y+3,deck+1],.51,pole);
      for(let z=foot+1;z<deck;z+=2)m.box(a,y+8-5*(z-foot)/(deck+1-foot),z,3.7,.53,.48,steel?pole:plank);
    }
    if(!hoist)return;
    const x=end-3.45, reach=y+6, top=deck+6;
    const load=age<2?plank:steel?finish.steel+0x667476:finish.stone+0xad9874;
    if(age<2){
      // Carry a lashed bundle up the leaning ladder.
      const f=.5-.5*Math.cos(clock*1.72+(b.id??0));
      const u=start+3, foot=base(u,y+8), z=foot+1+(deck-foot)*f;
      for(const d of [-1,0,1])m.joint([u-3,y+9-5*f,z+d*.75],[u+3,y+9-5*f,z+d*.75],.52,plank);
      for(const d of [-2,2])m.box(u+d,y+9-5*f,z-1,.42,1.25,2.3,tie);
      return;
    }
    const low=base(x,reach)+.75;
    const z=low+(deck-low)*(.5-.5*Math.cos(clock*1.72+(b.id??0)));
    m.joint([x,y,deck],[x,y,top],.85,pole);
    m.joint([x,y,top],[x,reach+1,top],.76,pole);
    m.joint([x,y,deck+1],[x,reach-1,top],.49,pole);
    m.joint([x,reach,top],[x,reach,z+3],.22,tie);
    for(const s of [-1,1]){
      m.joint([x,reach,z+3],[x+s*2.6,reach,z],.21,tie);
      m.box(x+s*1.22,reach,z,2.36,2.35,1.46,load);
    }
    m.box(x,reach,z-.48,5.5,2.6,.48,plank);
    for(let i=0;i<Math.ceil(4*(1-(repair?b.hp/b.max:b.work/100)));i++)
      m.box(start+span*.48,y+1.6,deck+.64+i*.84,4,2,.8,load);
  }
  if(narrow){
    const offset=repair && b.kind==="3"?18:0;
    const half=repair?6:w;
    liftBay(offset-half,offset+half,true,true);
    return;
  }
  const side=repair?Math.sign(repairWing(m,b,y)):-1;
  const inner=industrialSite(b)?10:9, outer=Math.min(28,Math.max(inner+10,w));
  if(!repair || side<0)liftBay(-outer,-inner,true,repair);
  if(!repair || side>0)liftBay(inner,outer,repair || age<2,true);
}

// Fixed endpoints can shorten or tilt the ordinary 60 by 36 wall step.
function wallStep(x,y){
  return Math.abs(x)<=60 && Math.abs(y)<=36 && (Math.abs(x)>34 || Math.abs(y)>21);
}
// A right-angle join already seals the corner, so omit its diagonal chord.
function wallSpans(b,sites=state.sites){
  const blocked=breachedJoins.get(b.id);
  const ends=sites.filter(o=>!blocked?.has(o.id) && o.side===b.side && "23t".includes(o.kind) &&
    (b.id==null || o.id!==b.id) && !(o.hp<=0)).map(o=>[o.x-b.x,o.y-b.y]).filter(([x,y])=>
      wallStep(x,y));
  const spans=ends.filter(([x,y])=>!x || !y ||
    !ends.some(([u,v])=>(u===x && !v) || (v===y && !u)));
  return spans.length ? spans : exposedEnds.get(b.id) ?? [[-60,0],[60,0]];
}

function gateClearance(b){
  if(b.x==null || b.y==null || b.work!==100 || b.hp<=0) return 0;
  let nearest=58;
  for(const group of [state.workers,state.units]) for(const u of group || []){
    if(u.side!==b.side || u.inside || u.hp<=0 || "ôõöøûýòó÷ùúü·".includes(u.kind)) continue;
    nearest=Math.min(nearest,Math.hypot(u.x-b.x,(u.y-b.y)/.62));
  }
  const f=clamp((58-nearest)/30,0,1);
  return f*f*(3-2*f);
}

function wallHeading(spans){
  // Opposite arms define the opening. Break ties by compass direction,
  // independent of build order, including at a junction of two gates.
  const directions=spans.slice().sort(([a,d],[u,v])=>Math.abs(d)-Math.abs(v) || u-a || v-d);
  const axis=directions.find(([a,d])=>spans.some(([u,v])=>a===-u && d===-v)) || directions[0];
  return Math.atan2(axis[1]/.62,axis[0]);
}

function perimeterMesh(m,b,age,flag,spans=wallSpans(b)){
  const {x,y,z}=m, gate=b.kind==="3", tier=b.level || 0;
  const core=!!(tier || (gate?b.core:b.improved)), house=gate && b.improved;
  const iron=finish.steel+0x4d5557, oak=finish.wood+0x744a2a, pale=finish.wood+0xb68a59;
  const plank=age<2 && !core, modern=age>=8;
  const h=(age===0?17:age<4?23:age<8?30:26)+(core?5:0)+Math.min(tier,7);
  const skin=age>=13?0x0eb5bfc1:age>=10?0x0e878e8a:age>=8?0x0d945946:
    age<2?finish.stone+0x80715a:finish.stone+0x998877;
  const face=tier===1?0xa87853:tier===8?iron:tier>=9?0x0e858b85:skin;
  const cap=modern?iron:age<4?oak:finish.stone+0xb0a38a;
  const heading=wallHeading(spans);
  for(const [dx,dy] of spans){
    // Towers have no matching half-panel. Run the curtain into the plinth.
    const tower=b.x!=null && state.sites.some(o=>o.side===b.side && o.kind==="t" &&
      o.x===b.x+dx && o.y===b.y+dy && o.hp>0);
    const distance=Math.hypot(dx,dy/.62);
    const len=tower?distance-10:distance*.512, start=gate?13:0;
    const mid=(start+len)/2, width=len-start;
    m.place(x,y,Math.atan2(dy/.62,dx),1,z);
    // Each end of a run needs a return, including a lone gate jamb.
    if(spans.length===1 && !gate){
      m.box(-4,0,-3,10,plank?6:18,h+4,plank?oak:face);
      m.box(-4,0,h,11,plank?7:19,2,cap);
    }
    if(plank){
      // Paired lashings on a light stockade, braced timbers in Copper.
      for(const side of [-1,1]){
        if(age===0){
          for(const a of [start+3,len-3])
            m.box(a,side*2.51,h-4.5,1.2,.65,2.6,0xb89d68);
        }else m.joint([start+1,side*2.8,5],[len-1,side*2.8,h-4],1.04,pale);
      }
      const n=Math.ceil(width/3.5);
      for(let i=0;i<n;i++){
        const a=start+(i+.5)*width/n, top=h+1.5*Math.sin(a*2);
        m.round(a,0,-3,1.93,top+3,oak,.9,7);
        m.round(a,0,top,1.72,3,pale,.05,7);
      }
      for(const s of [-1,1]) for(const level of [5,h-4])
        m.box(mid,s*2,level,width,.97,1.6,oak);
      continue;
    }
    m.band(mid,0,-3,width+.6,core?17:13,h+3,face,1);
    m.box(mid,0,h-2,width+.5,core?20:15,3,cap);
    if(age===0){
      for(let i=start+2;i<len;i+=4) m.band(i,0,h,4,14,1.8+Math.sin(i),face,.78);
      continue;
    }
    // A battered stone footing supports the Bronze Age wall. Stop at
    // each jamb so the threshold and swinging leaves stay clear.
    if(age===5 && width>0){
      const depth=core?17:13;
      m.band(mid,0,-3,width,depth+8,11,finish.stone+0x756b60,.76);
      m.box(mid,0,8,width,depth+3,1.4,cap);
      // Projecting piers follow the span, including diagonal connections.
      if(width>=12)for(const side of [-1,1]){
        m.band(mid,side*depth/2,-3,6,8,h-6,face,.61);
        m.box(mid,side*depth/2,h-9,5,6,1.4,cap);
      }
    }
    if(age===2) {
      m.band(mid,0,-2,width,core?24:21,9,finish.stone+0x89735c,.82);
      m.box(mid,0,7,width,core?20:17,1.4,finish.stone+0xb09878);
    }
    if(age<8){
      if(age===3) for(const side of [-1,1])
        m.box(mid,side*(core?8.5:6.5),h-7,width,2,2.5,oak);
      if(age===4) {
        m.band(mid,0,-2,width,core?22:18,8,finish.stone+0x817465,.86);
        m.box(mid,0,h-4,width,core?19:15,1.7,finish.stone+0xd4bc94);
      }
      if(age===7) for(const side of [-1,1]){
        m.box(mid,side*9,h-10,width*.62,3,5,finish.stone+0x655d52);
        m.box(mid,side*10.5,h-9,width*.35,.6,2.8,0x282523);
      }
      for(let i=start+2;i<len;i+=6) m.box(i,0,h,3.7,core?17:13,4,face);
      if(age===5 || tier===5) m.box(mid,0,h-4,width,22,2,face);
      if(age>=6) m.band(mid,0,-2,width,26,13,face,.8);
      if(age===5) for(let a=start+2;a<len;a+=5)
        m.band(a,0,h-8,2.5,16,5,face,1.38);
      if(age===6) m.band(mid,0,-2,width*.56,38,h-4,face,.61);
    }else{
      m.band(mid,0,-2,width,23,11,face,.82);
      if(age===8) for(const sign of [-1,1])
        m.joint([start,sign*9,3],[len,sign*9,h-2],1.4,iron);
      // Keep reinforcement between the jamb and the end of each half-span.
      // The skirts support the cap without intruding on the gate opening.
      if(age===9 || age===10)for(const sign of [-1,1]){
        const edge=sign*(core?8.6:6.8);
        if(age===9){
          m.box(mid,edge,6,width,2,2,iron);
          m.joint([start+1,edge,8],[len-1,edge,h-3],1.05,iron);
        }else m.band(mid,edge,-2,width*.34,10,h-1,0x0e747871,.56);
      }
      if(age===11){
        const concrete=0x0ea6a393;
        m.band(mid,0,-3,width,32,h-5,0x0e777973,.62);
        m.box(mid,0,h-8,width,21,2,concrete);
        m.band(mid,0,h-2,width,24,6,concrete,.78);
      }
      if(age===12)for(const side of [-1,1]){
        const post=mid+side*width*.29;
        m.band(post,0,1,3.8,25,h,0x0e8a9392,.86);
        m.box(post,0,h+1,4,21,1.5,iron);
      }
      if(age>=10) for(const sign of [-1,1]){
        m.box(mid,sign*9,h-9,width,.8,1,iron);
        if(age>=12) m.box(mid,sign*9,h-4,width,2,1.3,age===13?0xe0e3dd:0x838f92);
        if(age===13) m.band(mid,sign*9,3,width*.74,5,h-14,0xb6c1c4,.77);
      }
      for(const s of [-1,1]){
        m.box(mid,s*6,h,width,1.4,2.6,iron);
        if(age>=11) m.box(mid,s*8,h-5,width,.9,1.4,age>=13?0xcad7dc:iron);
      }
    }
    for(let i=start+4;i<len;i+=age===5?7:10){
      const brace=tier===2?bronzeTint:modern || tier===3?iron:age<4?oak:face;
      m.box(i,0,0,modern?1.8:3,core?18:15,h-2,brace);
      if(tier===4) m.box(i,0,0,5,20,6,cap);
      if(tier===5) m.box(i,0,h-8,3,23,5,face);
      if(tier>=6 && tier<8) m.band(i,0,0,6,29,h-8,face,.68);
      if(tier===7 || age===7) m.box(i,0,h-8,4,21,1.7,0x292724);
      if(tier===8) for(let j=4;j<h;j+=6) m.box(i,0,j,1.1,19,1.1,0xb09874);
      if(age>=12) m.box(i,0,h-7,2,19,1,flag);
    }
  }
  m.place(x,y,heading,1,z);
  if(gate){
    const open=gateClearance(b), lintel=house?h+3:h;
    for(const s of [-1,1]){
      m.box(s*14,0,-3,house?8:5,house?21:13,lintel+3,plank?oak:face);
      if(modern){
        if(age===11){
          m.band(s*16,0,-2,9,32,lintel,0x0e89897f,.75);
          m.box(s*16,0,lintel-2,9,25,4,0x0eb1ad9e);
        }
        // Panels retract into the jambs, leaving the road clear.
        const a=s*(5.5+10*open);
        m.box(a,0,0,11,2,lintel-2,iron);
        for(let j=3;j<lintel-3;j+=5) m.box(a,0,j,10,2.5,.7,0x858f8c);
        m.box(a,0,6,10,2.7,1.4,0xc09847);
      }else{
        const angle=open*1.48;
        m.place(x+s*11*Math.cos(heading),y+.62*s*11*Math.sin(heading),heading-s*angle,1,z);
        for(let j=0;j<6;j++) m.box(-s*(j+.5)*1.83,0,0,1.78,1.7,lintel-2,j%2?oak:finish.wood+0x8c5c38);
        for(const k of [3,lintel-6]) m.box(-s*5.5,0,k,11,2.3,1.2,age<3?pale:iron);
        m.joint([-s,1,4],[-s*10,1,lintel-5],1.2,pale);
        if(age===5){
          // Ironwork shares the leaf transform as it swings.
          for(const level of [3,lintel-6])for(const offset of [2,6,10])
            m.box(-s*offset,1.25,level,.77,.54,.77,0xb89760);
          m.box(-s*1.6,1.3,10,2,.6,3,iron);
          m.box(-s*1.6,1.9,10,1,.8,1,oak);
        }
        m.place(x,y,heading,1,z);
      }
    }
    m.box(0,0,lintel-2,34,plank?6:15,3,cap);
    if(house){
      m.box(0,0,lintel,35,20,8,face);
      for(const s of [-1,1]) m.box(0,s*10,lintel+3,modern?25:10,1,2,0x202a2b);
      if(age<=3){
        m.roof(0,0,lintel+8,38,23,8,age<3?finish.thatch+0xad895a:finish.slate+0x555456);
        for(const x of [-14,-6,6,14]) m.box(x,0,lintel,1.5,21,8,oak);
      }else if(age<=7){
        m.box(0,0,lintel+7,39,23,2,cap);
        for(const i of [-15,-9,-3,3,9,15]) m.box(i,0,lintel+9,3.4,21,3,face);
        if(age===5) for(const x of [-15,15]){
          m.round(x,0,lintel-6,6,18,face,1,10);
          m.round(x,0,lintel+12,7,9,finish.slate+0x514e49,.06,10);
        }
        if(age>=6) for(const x of [-14,14]) m.band(x,0,-2,10,31,lintel+4,face,.72);
      }else if(age===8){
        m.roof(0,0,lintel+8,39,23,5,iron);
        for(const x of [-15,-7,7,15]) m.box(x,0,lintel,1.4,21,8,iron);
      }else{
        const glass=finish.glass+0x446071;
        m.box(0,0,lintel+8,38,23,2,iron);
        if(age>=10) for(const sign of [-1,1]){
          m.box(0,sign*10.2,lintel+2,29,1,4,glass);
          for(const x of [-13,-6,0,6,13]) m.box(x,sign*11,lintel+2,.8,1,4,iron);
          m.box(0,sign*11,lintel+6,33,4,1,cap);
        }
        if(age===9 || age===10) for(const x of [-14,14])
          m.band(x,0,-1,11,28,lintel+1,face,.72);
        if(age===11) m.band(0,0,lintel+10,24,14,3,face,.8);
        if(age>=12) for(const sign of [-1,1]){
          const shell=age===13?0xc5ccca:0x889394;
          m.band(sign*17,0,0,11,27,lintel+10,shell,.64);
          m.box(sign*17,0,6,2.3,27,lintel-3,iron);
          if(age===13) m.band(sign*17,0,lintel+10,8,16,6,shell,.55);
        }
      }
    }
    m.box(0,0,lintel-2,6,16,2,flag);
  }
  // Sensors belong to the paid core, never to the epoch alone.
  if(tier>=10){
    const base=h+(house?13:1);
    m.box(0,0,base,1.5,1.5,9,iron);
    if(tier===11 || tier===13) m.round(0,0,base+8,tier===13?7:5,4,0xb4b9b6,.39,12);
    else m.box(0,0,base+7,tier===10?8:5,5,5,iron);
    m.box(0,2.6,base+8,4,1,2,tier>=12?0x74b6c1:0xffdf89);
  }
}

// Plot details stay put across upgrades and never consume simulation RNG.
function housePlot(m) {
  return Math.floor(siteRandom(m.x+17,m.y-31)()*3);
}

// The parcel determines the plan. Regional materials change the covering
// without consuming the shared scenery random stream.
function publicPlot(b){
  return Math.floor(siteRandom((b.x??0)+31,(b.y??0)-53)()*3);
}

function localMaterial(x,y) {
  if(!Number.isFinite(x) || !Number.isFinite(y)) return "plain";
  for(const region of state?.info?.regions || []){
    if(regionDistance(region,x,y)>1) continue;
    if(["Plateau","Volcano","Cave"].includes(region.kind)) return "stone";
    if(["Floodplain","Swamp"].includes(region.kind)) return "clay";
    if(region.kind==="Tundra") return "timber";
  }
  return "plain";
}

// Project a widening band through each lit ground-floor bay. Geometry
// follows the sill angle and terrain. Brightness is set by the day cycle.
function windowLight(m,x,face,width,level){
  if(!m.lightGround) return;
  const corner=(side,d)=>{
    const [u,v]=m.point([x+side*(width*.65+d*4),face+d*24,0]);
    return [u,v,relief(u,v),side,d,level,11];
  };
  const a=corner(-1,0), b=corner(1,0), c=corner(1,1), d=corner(-1,1);
  m.lightGround.vertices.push(...a,...b,...c,...a,...c,...d);
}

// Keep the street side legible even when the rear yard is occluded.
function streetFront(m,b,age){
  placeBuilding(m,b);
  const metal=age>=9, early=age<4;
  const frame=metal?finish.steel+0x485557:finish.wood+0x735034;
  const edge=metal?finish.steel+0x777d78:finish.wood+0x997449;
  if(b.kind==="h"){
    // Upper housing tiers already have an entrance canopy.
    if(b.level>=3)return;
    // The longhouse carries its own projecting porch. A courtyard has
    // a covered doorway between its wings, behind the street frontage.
    if(age===5 && (b.improved || b.level===1) && (b.level??0)<=1) return;
    // A low rain porch leaves the door and the kitchen garden clear.
    const height=early?10:13, half=early?5:7;
    for(const s of [-1,1]){
      m.box(s*half,22,0,1.12,1.12,height,frame);
      m.joint([s*half,22,height-4],[s*(half-3),22,height],.52,edge);
    }
    if(!metal) m.roof(0,18,height,2*half+4,12,early?3:4,
      early?finish.thatch+0xac8956:finish.slate+0x62544a);
    else m.box(0,18,height,2*half+4,12,1.34,edge);
    m.box(0,23,height-.58,2*half+3,1,.9,frame);
  }else if(b.kind==="b"){
    // Paired standards frame the muster yard. Broad eaves shelter the guard.
    const height=early?17:age===5?16:metal?21:23;
    for(const s of [-1,1]){
      const x=13*s;
      m.box(x,22,0,2.3,2.3,height+5,frame);
      m.box(x,22,0,3.4,3.4,4.2,edge);
      m.box(x,22,height+4,3,3,1.6,edge);
      m.box(x,23.4,height-8,4,.56,9,pigment(teams[b.side]));
      m.box(x,23.8,height-7,4,.35,.8,0xcbb589);
      m.joint([x,22,height-5],[s*8,22,height],.82,frame);
    }
    if(age===5) return; // Leave the path to the timber gatehouse open.
    m.box(0,22,height,32,3,2,frame);
    if(metal) m.box(0,21,height+2,34,9,1.36,edge);
    else m.roof(0,21,height+2,34,9,3,early?finish.thatch+0x957248:finish.slate+0x524941);
  }else{
    // The side loading frame is separate from the moving repair lift.
    const h=early?18:metal?32:26;
    for(const y of [-9,4]){
      m.box(-28,y,0,2.3,2.3,h,frame);
      m.joint([-28,y,h-8],[-34,y,h],1,edge);
      m.box(-29,y,h,15,2.5,1.8,frame);
    }
    m.box(-35,-2.5,h,2,17,2,edge);
    m.joint([-35,-2.5,h],[-35,-2.5,h-9],.43,0x473727);
    m.round(-35,-2.5,h-10,1.5,2.5,frame,.78,7);
    m.joint([-35,-2.5,h-10],[-35,-2.5,h-13],.56,0x383530);
    m.joint([-35,-2.5,h-13],[-33,-2.5,h-12],.52,0x383530,.24);
  }
}

function edifice(m,b,age,t=0,contacts=null,flags=null) {
  const first=m.vertices.length;
  m.lightGround=b.work===100 && b.hp>0 && !b.offline && damageStage(b)<2 ? contacts?.spill : null;
  buildingModel(m,b,age,t,contacts,flags);
  m.lightGround=null;
  if(b.work<100 || classicBuildings || !"hvbmylw".includes(b.kind)) return;
  const material=localMaterial(b.x,b.y);
  if(material==="plain") return;
  // Only finish masonry, timber and roofing. Preserve team cloth, glass
  // and fractional lamp codes, including in the retained Feudal models.
  const tone=material==="stone"?[.78,.86,.96]:material==="clay"?[1.12,.9,.76]:[.89,.78,.66];
  const roofFinish=age>=4 && age<8 ? {stone:.125,clay:.25,timber:.375}[material] : 0;
  const v=m.vertices;
  for(let i=first;i<v.length;i+=stride){
    const code=Math.floor(v[i+6]);
    // Reserve fractions of the pitched roof codes for regional textures.
    // Transport and factory production bring more uniform covers from Steam on.
    if(roofFinish && (code===2 || code===6 || code===15)){
      v[i+6]=code+roofFinish;
      // Carry the value of the original facet into the local clay palette.
      if(material==="clay" && b.kind!=="h"){
        const light=.3*v[i+3]+.55*v[i+4]+.15*v[i+5];
        v[i+3]=1.36*light;
        v[i+4]=.82*light;
        v[i+5]=.61*light;
      }
    }
    if((code>=1 && code<=4) || code===6 || (code>=11 && code<=15))
      for(let j=0;j<3;j++) v[i+3+j]*=1+(tone[j]-1)*(age>=8?.46:1);
  }
}

// Two narrow wheel ruts follow the headland. Leave the corners clear for
// arriving farmers and keep the livestock pen out of the cart lane.
function feudalMargins(m,b,wood){
  const rand=siteRandom(b.id??0,93);
  if(!b.goats){
    for(const s of [-1,1]){
      const rut=x=>28+s*2.7+.0019*x*x+.42*Math.sin(x*.22);
      for(let x=-31;x<29;x+=6){
        const a=rut(x),d=rut(x+6);
        m.quad([x,a-1,.31],[x+6,d-1,.31],[x+6,d+1,.31],[x,a+1,.31],0x2571583d);
        m.quad([x,a-.49,.43],[x+6,d-.49,.43],[x+6,d+.5,.43],[x,a+.5,.43],0x254d3a29);
      }
    }
  }
  for(const side of [-1,1]){
    const x=side*33;
    for(const y of [-12,-4,4,12]){
      m.joint([x,y,0],[x+.48*side,y,5+rand()],.88,wood,.68);
      if(y<12) for(const z of [1.8,3.8])
        m.joint([x,y,z],[x,y+8,z+.31*rand()],.65,finish.wood+0x856040);
    }
    for(let i=0;i<36;i++){
      const a=x+side*rand()*2,y=rand()*29-14;
      m.tri([a-.67,y,0],[a+.67,y,0],[a+rand()*2-1,y+.7,1+rand()*3],i%3?0x737039:0xa19253);
    }
  }
}

function fieldFurrow(m,x,cut,age){
  const soil=cut?0x25735135:age<2?0x25604832:0x25543725;
  const edge=v=>age<3?Math.sin(v*.19)*.68:0;
  for(let y=-23;y<25;y+=8){
    const ridge=(a,b)=>[x+a+edge(b),b,Math.abs(a)>2.5?.44:1.12];
    for(const [a,b] of [[-3,-2],[-2,2],[2,3]]){
      m.quad(ridge(a,y),ridge(b,y),ridge(b,y+8),ridge(a,y+8),soil);
    }
    // Low, broken soil along the crest catches light between seedlings.
    const clods=siteRandom(x+43,y+93);
    for(let i=0;i<6;i++){
      const v=y+clods()*7,u=x+edge(v)+clods()*3-1.5;
      const r=.24+clods()*.58;
      m.tri([u-r,v,1.13],[u+r,v,1.13],[u,v+r,1.14+r*.55],i%2?0x25664a35:0x25443324);
    }
    if(cut){
      // Broken strands lie in irregular swaths between the stubble.
      const rng=siteRandom(x,y);
      for(let i=0;i<10;i++){
        const u=x+rng()*2-1,v=y+rng()*6;
        m.tri([u-.25,v,1.24],[u+.25,v,1.24],[u+rng()*2-1,v+2.8,1.36],i%3?0x98713a:0xb39557);
      }
    }
  }
}

// Keep the service strip behind the crop, opposite the goat pen.
function farmEquipment(m,b,age,watered,t,wood,ground){
  const steel=finish.steel+0x495453, water=finish.glass+0x476f70;
  const working=b.harvesting && !b.offline && b.remaining>0;
  const phase=working?t:0;
  if(age===0){
    for(const x of [-23,-9,7,21]){
      m.round(x,-25,0,1,5,wood,.73,6);
      m.joint([x,-25,3],[x+7,-25,2],.62,wood);
    }
    if(watered){
      m.band(16,-22,1,16,7,2,0x84654b,1.1);
      m.box(16,-22,3,14,5,.25,water);
    }
  }
  if(watered){
    for(const x of [-21,-3,15]){
      if(age<8){
        if(age===5){
          for(let y=-24;y<24;y+=6)
            m.quad([x-1,y,.97],[x+1,y,.97],[x+1,y+6,.97],[x-1,y+6,.97],water);
        }else m.box(x,0,.12,2.15,48,.78,water);
        if(age) m.box(x,-24,1,2,5,2.3,wood);
      }else{
        m.joint([x,-26,2],[x,24,.8],.55,steel);
        for(const y of [-14,12]){
          m.round(x,y,1,.55,9,steel);
          m.round(x,y,10,1.45,1,0xb18b51,.62);
        }
      }
    }
    if(age>=4 && age<8){
      // Keep the entire wheel on one axle, even on a hillside.
      const first=m.vertices.length;
      for(const x of [-25,-13])m.box(x,-26,1,2,3,10,wood);
      m.joint([-26,-26,10],[-12,-26,10],1.1,wood);
      const rim=(x,j)=>[x,-26+8*Math.cos(j),10+8*Math.sin(j)];
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6+phase*.64;
        for(const x of [-23,-15]){
          m.joint(rim(x,a),rim(x,a+Math.PI/6),.72,wood);
          if(!(j%3))m.joint([x,-26,10],rim(x,a),.57,wood);
        }
        m.joint(rim(-23,a),rim(-15,a),1.1,finish.wood+0xa67943);
      }
      if(ground){
        const height=ground(...m.point([-19,-26,0]));
        for(let n=first;n<m.vertices.length;n+=stride)
          m.vertices[n+2]+=height-ground(m.vertices[n],m.vertices[n+1]);
      }
    }
  }
  if(age<8){
    if(working && age)for(const x of [-12,-7]){
      m.joint([x,-21,1],[x+2,-21,12],2.7,0xa68343,1.7);
      m.round(x+1,-21,6,2.5,1,wood);
    }
    return;
  }
  const machineStart=m.vertices.length;
  const paint=age===8?wood:age<11?0x89412b:age<13?0x546844:0xb9c3bd;
  // The feed reel turns on a horizontal axle. The wheeled frame stays parked.
  for(const x of [5,19]){
    m.joint([x-1,-20,4],[x+1,-20,4],4,0x302d28);
    m.joint([x-1.2,-20,4],[x+1.2,-20,4],2,paint);
    m.joint([x,-21,8],[x,-13,6],.94,steel);
  }
  m.box(12,-21,4,13,9,5,paint);
  m.band(12,-21,9,10,6,age>=10?5:3,paint,1.32);
  m.box(12,-21,age>=10?14:12,11,6,.4,0x35352c);
  m.joint([2,-13,6],[22,-13,6],.9,steel);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+phase*3.1,y=-13+4*Math.sin(a),z=6+4*Math.cos(a);
    for(const x of [3,21])m.joint([x,-13,6],[x,y,z],.45,steel);
    m.joint([3,y,z],[21,y,z],.55,0xb28c48);
  }
  if(age>=10){
    m.box(8,-19,13,6,6,6,finish.glass+0x33474c);
    m.box(8,-19,19,8,8,1,paint);
    if(age>=12)m.round(8,-19,20,1.8,1.5,0xdad3b1);
  }
  if(ground){
    // Keep the axle and reel rigid while the beds follow the slope.
    const base=ground(...m.point([12,-20,0]));
    for(let i=machineStart;i<m.vertices.length;i+=stride)
      m.vertices[i+2]+=base-ground(m.vertices[i],m.vertices[i+1]);
  }
  if(age>=11 && watered){
    for(const x of [-27,0,27])m.box(x,-26,11,1,1,6,steel);
    m.joint([-27,-26,17],[27,-26,17],.91,steel);
    for(let x=-24;x<=24;x+=8)m.round(x,-26,14,.6,3,steel);
  }
}

function industrialSite(b){
  return "CJNOQ«".includes(b.kind);
}

// Limit the flight to the verge, including the outer corner on a bend.
// The two cart tracks are sampled at integer stations in trailPoint.
function approachLength(m,site,front,width){
  let limit=24;
  // Clip the approach to the near edge of a neighboring friendly plot.
  // Enemy construction must never change a visible stair through fog.
  // These models are drawn live, so changing a neighbor also updates the run.
  const live=industrialSite(site) || site.kind==="h" && site.level>=2;
  if(live)for(const other of state.sites){
    if(other.side!==site.side || other.id===site.id || other.hp<=0 ||
       Math.abs(other.x-m.x)>125 || Math.abs(other.y-m.y)>80)continue;
    const yard=entranceYard(other,state.ages[other.side]);
    if(!yard)continue;
    const dx=other.x-m.x,dy=(other.y-m.y)/.62, size=other.kind==="v"?1.28:1;
    const across=(dx*m.co+dy*m.si)/m.s;
    if(Math.abs(across)>(width*m.s+yard[2]*size)/2+2)continue;
    const ahead=(dy*m.co-dx*m.si)/m.s;
    if(ahead<=0)continue;
    const edge=(ahead+(yard[1]-yard[3]/2)*size-2)/m.s-front;
    limit=Math.min(limit,Math.max(0,2*Math.floor(edge/2)));
  }
  if(state.size)return limit;
  const [[start],[end]]=atlas.river.camps;
  for(let run=2;run<=limit;run+=2)for(const side of [-1,1]){
    const [x,y]=m.point([side*(width/2+.3),front+run,0]);
    const station=(x-start)*200/(end-start), i=Math.floor(station);
    if(i<0 || i>=200)continue;
    for(const lane of [0,1]){
      const a=trailPoint(lane,i,0)[1], b=trailPoint(lane,i+1,0)[1];
      if(Math.abs(y-a-(b-a)*(station-i))<13)return run-2;
    }
  }
  return limit;
}

// A level sill over the downhill face. Sample the same triangles as the terrain,
// including the isometric Y compression and the larger civic footprint.
function hillsideFooting(m,b,age){
  const plot=entranceYard(b,age);
  if(!plot)return;
  placeBuilding(m,b);
  const [x,y,w,d]=plot, half=w/2+1, back=y-d/2-1;
  const front=Math.max(y+d/2+1,b.kind==="v"?24:26);
  const ground=fieldGround();
  function drop(u,v){
    const [px,py]=m.point([u,v,0]);
    return (m.z-ground(px,py))/m.s;
  }
  const depth=Math.max(...[-half,0,half].flatMap(u=>[drop(x+u,back),drop(x+u,front)]));
  if(depth<4 && m.z<=relief(b.x,b.y)+2)return;
  const facing=age<2?finish.rock+0x795a3c:age<9?finish.stone+0x897c69:finish.stone+0x858987;
  const cap=age<2?finish.wood+0x805632:finish.stone+0xb2a691;
  const bottom=-depth-4;
  m.box(x,(back+front)/2,bottom,2*half,front-back,-bottom-1,facing);
  m.box(x,(back+front)/2,-1,2*half+.8,front-back+.8,.85,cap);
  // Stop at the first buried tread. Keep the landing between the yard posts.
  const freight=industrialSite(b);
  const width=freight?16:b.kind==="v"?15:11;
  const run=approachLength(m,b,front,width);
  if(!run)return;
  if(freight){
    // A flush loading apron with curbs instead of a flight of stairs.
    const left=-width/2,right=width/2;
    let last=[[left,front,-.14],[right,front,-.14]];
    for(let i=2;i<=run;i+=2){
      const v=front+i;
      const next=[left,right].map(u=>{
        const end=.24-drop(u,front+run);
        return [u,v,Math.max(.12-drop(u,v),end*i/run)];
      });
      m.quad(last[0],last[1],next[1],next[0],facing);
      for(const side of [0,1]){
        const a=last[side],edge=next[side];
        const base=Math.min(bottom,a[2]-2,edge[2]-2);
        m.quad(a,edge,[edge[0],v,base],[a[0],a[1],base],facing);
        m.joint(a,edge,.49,i%6===0?0xb99547:cap);
      }
      last=next;
    }
    return;
  }
  const rise=Math.max(1.48,(drop(x,front+run)-.25)/(run/2));
  let steps=0;
  for(let i=0;i<run/2;i++){
    const v=front+1+i*2, top=-.25-i*rise;
    const low=Math.max(drop(x-width/2,v+1),drop(x+width/2,v+1),drop(x,v+1));
    if(low+top<-.5)break;
    const base=Math.min(top-2,-low-3);
    m.box(x,v,base,width,2.1,top-base-.4,facing);
    m.box(x,v,top-.4,width+.4,2.2,.4,cap);
    steps++;
  }
  const rail=age>=8?finish.steel+0x4b5356:finish.wood+0x6e482f;
  for(const side of [-1,1]){
    // Buttress the outer corners and frame the opening without crossing it.
    for(const u of [half-1,width/2+1.6]){
      const foot=-drop(x+side*u,front)-3;
      if(foot>=-4)continue;
      m.box(x+side*u,front,foot,2.7,2.4,-foot,age<2?rail:facing);
      m.box(x+side*u,front,0,3.1,2.8,.64,cap);
    }
    if(steps<3)continue;
    const a=x+side*(width/2-.54);
    const post=i=>[a,front+1+i*2,4.7-i*rise];
    for(let i=0;i<steps;i++)if(i%3===0 || i===steps-1){
      const [u,v,h]=post(i);
      m.box(u,v,h-5,.82,.82,5,rail);
    }
    m.joint(post(0),post(steps-1),.51,rail);
  }
}

function buildingModel(m,b,age,t,contacts,flags){
  if(!classicBuildings && b.work===100 && Number.isFinite(b.x) && Number.isFinite(b.y) &&
      ("vhbwIDmy45X".includes(b.kind) || industrialSite(b)))hillsideFooting(m,b,age);
  // Keep animated banner vertices after all retained geometry.
  if(!classicBuildings && b.work===100 && age && "hbw".includes(b.kind))
    streetFront(m,b,age);
  structureBody(m,b,age,t,contacts,flags);
}

// The front corner belongs to the founding hall. Keep each extension inside
// the same plot and use the same local axes for Canvas and retained WebGL.
function landmark(m, hall, age, flag) {
  const stone = finish.stone + 0xc5b9a2, oak = finish.wood + 0x875234;
  const metal = age >= 8 ? 0x495863 : oak, brass = 0xdea44f, ink = 0x28313a;
  const x = -25, y = 18;
  m.box(x,y,-1,15,15,4,stone);
  if (hall === "Watch") {
    m.round(x,y,3,7,43,stone,.81,8);
    for (const z of [9,23,37]) {
      m.round(x,y,z,7.3,1.4,metal,1,8);
      m.box(x,y+6,z+4,1.6,1,5,ink);
    }
    m.round(x,y,46,8,3,metal,1,8);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      m.box(x+6*Math.cos(a),y+6*Math.sin(a),49,2.6,2.6,3,stone);
    }
    m.round(x,y,49,4,4,ink,1.3);
    m.round(x,y,53,4,8,0xf07b31,.06);
    m.round(x-1,y+1,53,3,5,0xffdc80,.1);
  } else if (hall === "Works") {
    for(const dx of [-4,4]) {
      m.joint([x+dx,y,3],[x,y,45],3,metal,2);
      m.joint([x+dx,y,20],[x-11,y,40],1.8,metal);
    }
    m.box(x,y,39,30,3,3,metal);
    m.box(x+10,y,33,7,6,6,stone);
    m.joint([x-13,y,42],[x,y,50],.7,ink);
    m.joint([x,y,42],[x,y,50],2,metal);
    for(const dx of [-2,2]) m.joint([x-12+dx,y,40],[x-12+dx,y,21],.5,ink);
    m.box(x-12,y,17,8,6,4,stone);
    for(const z of [3,6,9]) m.box(x,y+4,z,9,4,2.8,stone);
  } else if (hall === "Quay") {
    // A signal mast, two triangular sails and a striped lamp gallery.
    m.round(x,y,3,6.6,27,stone,.72,10);
    for(const z of [9,19]) m.round(x,y,z,6.5-(z-9)*.07,4,flag,.94,10);
    m.round(x,y,30,7,2,metal);
    m.round(x,y,32,4,6,0xffd98a);
    for(const dx of [-4,4]) m.box(x+dx,y,32,1,1,6,metal);
    m.round(x,y,38,7,5,0x387874,.2);
    m.joint([x,y,42],[x,y,61],1.2,metal);
    m.tri([x-1,y,59],[x-13,y,45],[x-1,y,45],0xffedc2);
    m.tri([x+1,y,58],[x+1,y,47],[x+9,y,47],flag);
  } else {
    // A courier loft with semaphore arms and a clock on the street side.
    m.box(x,y,3,12,12,29,stone);
    m.box(x,y+6,3,6,.6,12,oak);
    for(const dx of [-6,6]) m.box(x+dx,y+6,3,1.4,1.4,29,metal);
    m.box(x,y+6,19,10,1,10,ink);
    m.joint([x,y+7,24],[x,y+7,28],.9,brass);
    m.joint([x,y+7,24],[x+3,y+7,23],.9,brass);
    m.roof(x,y,32,16,15,8,0x974729);
    m.box(x,y,38,1.6,1.6,15,metal);
    for(const sign of [-1,1]){
      m.joint([x,y,48],[x+sign*10,y,48+sign*5],2.2,flag);
      m.box(x+sign*10,y,46+sign*5,3,2,5,brass);
    }
  }
}

function structureBody(m, b, age, t, contacts, flags) {
  const { kind: k, side } = b,
    wall = masonry[age] + (age < 2 ? finish.wood : age < 10 ? finish.stone : 0),
    roof = roofs[age] + (age === 0 ? finish.thatch : age < 10 ? finish.slate : 0),
    flag = pigment(teams[side]),
    wood = timberTint + finish.wood;
  const high = b.improved || b.level > 0;
  placeBuilding(m, b);
  if (b.hall && b.work === 100) landmark(m, b.hall, age, flag);
  // Build in plot coordinates before any local transforms or animated flags.
  if(!classicBuildings && b.work===100 && !"23".includes(k)){
    if("FGX".includes(k)) watersideArchitecture(m,b,age);
    if("t1H".includes(k)) garrisonArchitecture(m,b,age);
    if(age<=3) earlyArchitecture(m,b,age);
    else if(age<=8) middleArchitecture(m,b,age);
    else lateArchitecture(m,b,age);
  }
  const { x, y, z } = m;
  function banner(a, b, h) {
    m.box(a, b, 0, 1.5, 1.5, h, wood);
    if (flags) flags.push([a, b, h]);
    else bannerCloth(m, a, b, h, flag, t);
  }
  // Use the same transform as the doorway, including settlement scale.
  // The contact shader receives local coordinates and foundation half-width.
  function yard(a, d, w, l, courtyard = false) {
    const width = w / 2 + 1;
    // Keep the sill level. Let the apron meet the actual slope at the
    // outer edge instead of projecting a flat rectangle over a hillside.
    const finishCode=(courtyard ? 4 : 2)+age/32;
    const columns=[-width-16,-width,0,width,width+16];
    let previous;
    for(const v of [-32,-16,0,16,30,56]){
      const row=columns.map(u=>{
        const [x,y,z]=m.point([a+u,d+v*l/32,0]);
        const blend=clamp(Math.max(Math.abs(u)-width,(Math.abs(v)-16)*l/32)/12,0,1);
        return [x,y,z+(relief(x,y)-z)*blend,u,v,width,finishCode];
      });
      if(previous) for(let i=1;i<row.length;i++)
        contacts.vertices.push(...previous[i-1],...previous[i],...row[i],...previous[i-1],...row[i],...row[i-1]);
      previous=row;
    }
  }
  function house(a, d, w, l, h, entrance = false) {
    if (contacts && entrance) yard(a, d, w, l);
    m.box(a, d, -3, w + 2, l + 2, 6, finish.stone + 0x807563);
    const first = m.vertices.length;
    const finishCode = age < 2 ? 3 : age < 5 ? 12 : age < 8 ? 11 : age < 10 ? 13 : 14;
    m.box(a, d, 3, w, l, h, masonry[age] + finishCode * 0x1000000);
    for (let floor=19; floor<h; floor+=10)
      m.box(a,d,floor,w+1.4,l+1.4,1.1,age<7 ? wood : finish.stone+0x918574);
    if (age < 2 || age === 5 || age === 6) {
      for (const i of [-1, 0, 1]) m.box(a + i * (w / 2 - 1), d, 3, 1.8, l + 1, h, wood);
      m.box(a, d, h - 1, w + 1, l + 1, 2, wood);
    }
    for (let i = -w * 0.37; i <= w * 0.4; i += 8)
      for (let j = 11; j < h; j += 10) {
        if (Math.abs(i) < 5 && j < 15) continue;
        const width = age > 8 ? 5 : 2.7;
        m.box(a + i, d + l / 2, j, width, 1, 5, age >= 7 ? finish.glass+0x24383d : 0x29221c);
        m.box(a + i, d + l / 2, j - 0.8, width + 1.5, 2, 1, wall);
        if (age >= 7) m.box(a+i,d+l/2+.65,j,.37,.38,5,ironTint);
        if (age > 4) m.box(a + i, d + l / 2 + 0.6, j + 3, width, 0.4, 0.4, wood);
      }
    for (let i = -l * 0.34; i < l * 0.45; i += 8) m.box(a - w / 2, d + i, h * 0.6, 1, 3, 5, 0x493d30);
    const front = d + l / 2;
    const trim = age < 8 ? wood : finish.stone + 0x958d79;
    for (const side of [-1,1]) {
      m.box(a+side*4,front+.75,3,1.1,1.9,11,trim);
      if (age<7 && w>25)
        m.joint([a+side*(w/2-1),front+1,h+1],[a+side*(w/2-7),front+1,h-5],.78,wood);
    }
    m.box(a,front+.9,14,10,2.4,1.6,trim);
    m.box(a,front+5.6,0,13,4,1.45,finish.stone+0x80786a);
    m.box(a, front, 3, 8, 2, 12, 0x302519);
    m.box(a, front + 1, 3, 6, 1, 10, wood);
    for (const height of [5, 11]) m.box(a, front + 1.6, height, 6, 0.5, 0.65, ironTint);
    m.box(a, front + 3, 0, 11, 6, 3, finish.stone + 0x91836e);
    if (age < 10) {
      m.box(a, d, h + 2, w + 3, l + 3, 1.6, wood);
      if (age >= 3 && w > 32) {
        m.box(a + w * 0.27, d - 4, h + 6, 4, 5, 12, finish.stone + 0x95654e);
        m.box(a + w * 0.27, d - 4, h + 18, 5.5, 6.5, 2, 0x584135);
      }
    }
    if (age < 10) m.roof(a, d, h + 3, w + 5, l + 5, age === 0 ? 17 : 11, roof);
    else {
      m.box(a, d, h + 3, w + 2, l + 2, 3, roof);
      for (const q of [-1,1]) {
        m.box(a+q*w/2,d,h+6,1,l+1,1.4,wall);
        m.box(a,d+q*l/2,h+6,w,1,1.4,wall);
      }
      m.box(a-w/4,d,h+6,w/3,l/2,4,ironTint);
      for (let i=-l/5;i<=l/5;i+=1.8) m.box(a-w/4,d+i,h+10,w/4,1,.35,0x30383b);
      m.joint([a-w/4,d,h+7],[a+w/3,d,h+7],.73,finish.steel+0x909791);
    }
    encodeMasonry(m,first);
  }
  function turret(a, d, h, r, open = false) {
    const first = m.vertices.length;
    m.round(a,d,-1,r,h,age<2 ? wood : 0xc000000+masonry[age],.92,12);
    encodeMasonry(m,first);
    m.round(a,d,-2,r+2,10,wall,.84,12);
    m.round(a,d,h-9,r*.95,4,wall,1.19,12);
    m.round(a, d, h - 5, r + 2, 5, roof, 1, 12);
    for (let i = 0; i < 10; i++) {
      const theta = (i * Math.PI) / 5;
      m.box(a + r * Math.sin(theta), d + r * Math.cos(theta), h, 3, 3, 4, wall);
      if (i % 2 === 0)
        m.box(a + 0.96 * r * Math.sin(theta), d + 0.96 * r * Math.cos(theta), h - 14, 1.7, 2, 6, 0x332c27);
    }
    if(age===5){
      // A corbelled walk, with a dark rain line under the coping.
      m.round(a,d,h-6,r+2.4,1,finish.stone+0x574f47,1,12);
      m.round(a,d,h-1,r+2.5,1.25,finish.stone+0x85796b,1,12);
      if(open)m.round(a,d,h+.25,r-1,.21,finish.wood+0x594535,1,12);
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        m.band(a+r*Math.cos(angle),d+r*Math.sin(angle),h-10,2,2,5,wall,1.6);
      }
    }
    if (open) return;
    if (age < 4 || age === 5) m.round(a, d, h + 3, r + 1, r * 1.2, roof, 0.04, 12);
  }
  if (b.work < 100) return buildingWorks(m,b,age,t,false);
  if ("23".includes(k)) {
    const first=m.vertices.length;
    perimeterMesh(m,b,age,flag);
    // Sink footings into downhill ground, keeping each parapet level.
    // Leave the moving gate panels clear of the road.
    if(b.x!=null) for(let i=first;i<m.vertices.length;i+=stride){
      const v=m.vertices;
      if(v[i+2]<z-1) v[i+2]=Math.min(v[i+2],relief(v[i],v[i+1])-4);
    }
    return;
  }
  const harvest = harvestStage(b.remaining, b.improved ? 360 : 240);
  if (!age && ((k==="v" && !high) || "ZYAblw14FGP".includes(k) || (k==="h" && !high))) {
    if (k === "v") {
      if (contacts) yard(...entranceYard(b, age));
      banner(36,4,39);
    } else if (k==="h") {
      if (contacts) yard(...entranceYard(b,age));
      banner(19,-7,27);
    } else if (contacts && !"123".includes(k)) yard(0,0,44,32);
    hideCamp(m,k,wood,flag,high,harvest);
    const clock=m.stillBanners || b.offline || (k==="w" && !b.producing) ? 0 : t;
    const detail=!!contacts && scale>=1.35 && !b.offline;
    if (k==="G" && high && !b.offline) {
      m.round(12,10,25.5,3.62,.64,0xc35824,.87,7);
      for(let i=0;i<4;i++) m.round(12+1.55*Math.cos(i*2),10+1.45*Math.sin(i*2),
        26,1.37,4+1.58*Math.sin(clock*6+i),0xff9936,.07,6);
      if (contacts) m.vents?.push([...m.point([12,10,29]),b.x,b.y,"hearth"]);
    }
    if (k==="w") toolBench(m,b,0,clock,wood,detail && b.producing);
    if (k==="b") {
      hideFrame(m,wood,high);
      if(b.marksmen){
        // A stretched hide target with a charcoal aiming mark.
        for(const x of [-24,-12])m.joint([x,23,0],[x,20,15],.84,wood);
        m.box(-18,21,5,12,.65,9,finish.cloth+0xb49468);
        m.joint([-18,21,9.5],[-18,22,9.5],2.55,0x48352b);
      }
      if (detail) benchWorker(m,14,22,clock*2.63,"hide",0);
      for(let i=0;i<4;i++) {
        const x=-21+i*3;
        m.joint([x,15,0],[x+3,12,18],.55,wood);
        m.joint([x+3,12,18],[x+3.5,11.5,21],1,0x655e54,.05);
      }
    }
    return;
  }
  if (k==="v" && (age===1 || age===2)) {
    if (contacts) yard(0,0,72,58,true);
    earlyCenter(m,b,age,wood,flag,banner);
    if(high && age===1){
      // Shade the storage jars beside the main doorway.
      for(const x of [7,27])for(const y of [13,23])m.box(x,y,0,1.4,1.4,15,wood);
      m.roof(17,18,15,24,14,4,finish.thatch+0xaa814f);
    }
    return;
  }
  if (k==="v" && (age===3 || age===4)) {
    if(contacts) yard(0,0,62,50,true);
    ancientCenter(m,b,age,wood,flag,banner);
    return;
  }
  if (k==="w" && age>=1 && age<=4) {
    if (contacts) yard(0,0,56,43);
    metalYard(m,b,age,m.stillBanners || b.offline || !b.producing ? 0 : t,wood,!!contacts && scale>=1.35 && !b.offline && b.producing);
    banner(-23,8,33);
    return;
  }
  const merchant=age>=6 && age<=10;
  const clock=m.stillBanners || b.offline || (k==="w" && !b.producing) ? 0 : t;
  const modern=age>=11;
  if(k==="W" && age===13) {
    if(contacts) yard(0,0,62,50,true);
    launchYard(m,b,clock,flag);
    banner(-28,18,39);
    return;
  }
  if(k==="h" && b.level===6) {
    if(contacts) yard(0,0,54,36,true);
    gardenArcology(m,flag);
    banner(-25,17,35);
    return;
  }
  if(k==="h" && age===4 && b.level===1) {
    if(contacts) yard(0,0,54,39,true);
    ancientHall(m,age,0,-13,0,50,16,17,wood);
    for(const x of [-18,18]) ancientHall(m,age,x,7,0,14,21,14,wood);
    banner(26,16,33);
    return;
  }
  if(modern && ("TZ¶vwK".includes(k) || k==="V" && age>=12)) {
    if(contacts) yard(0,0,60,45,k==="v" || k==="¶");
    if(k==="T") radarStation(m,age,high,clock,flag);
    if(k==="V") roboticsCell(m,age,high,clock);
    if(k==="¶") researchCampus(m,b,age,flag);
    if(k==="Z") {
      observatory(m,(x,y,w,d,h)=>modernBlock(m,age,x,y,w,d,h+(high ? 9 : 0)),wood,()=>banner(-29,19,43),age,scopeAngle(m,b,t,contacts));
      return;
    }
    if(k==="K") marineYard(m,age,high,clock,wood);
    if(k==="v") {
      modernBlock(m,age,0,-5,56,28,19,false,0,true);
      const top=b.level>1 ? 45 : b.level ? 40 : 35;
      modernBlock(m,age,-9,-10,27,16,top);
      for(const s of [-1,1]) m.box(10*s,15,0,1.5,1.5,14,ironTint);
      m.box(0,13,14,23,7,1.6,flag);
      // The upper civic wing grows from a concrete screen into a shaded
      // glass gallery. The open truss spans the roof in the Orbital Age.
      if(age===11){
        for(let i=-3;i<=3;i++) m.box(-9+i*4,-.96,21,1.05,3.5,top-19,0x0ec9c6b6);
        m.box(-9,-10,top+2,32,20,1.35,0x0ec1bfae);
      }else if(age===12){
        for(let i=0;i<3;i++){
          m.box(-9,-.3,top-12+i*6,29,3.8,.63,ironTint);
          m.box(-23.3,-10,top-12+i*6,2.7,20,.63,ironTint);
        }
        m.box(-9,-10,top+2,30,18,.89,ironTint);
        m.box(-9,-10,top+2.89,23,11,3.3,finish.glass+0x405e67);
        m.box(-9,-10,top+6.19,24,12,.67,ironTint);
      }else{
        for(const y of [-17,-3]){
          for(let i=0;i<6;i++){
            const x=-23+i*5;
            m.joint([x,y,top+1],[x+2.5,y,top+8],.56,ironTint);
            m.joint([x+2.5,y,top+8],[x+5,y,top+1],.56,ironTint);
          }
          m.box(-8,y,top+8,35,1.2,1,ironTint);
        }
        for(let i=-2;i<=2;i++) m.box(-8+i*7,-10,top+9,6.74,20,.71,finish.glass+0x32546b);
      }
      // A recessed strip under the canopy throws light past the steps.
      const strip=m.vertices.length;
      m.box(0,16.52,13.65,17,.45,.55,0x83765f);
      if(!b.offline && damageStage(b)<2)
        for(let i=strip+6;i<m.vertices.length;i+=stride) m.vertices[i]=.43;
      windowLight(m,0,18,14,1);
      // Shaded public steps, with a clear central aisle.
      const span=publicPlot(b)*2+29;
      for(let j=0;j<3;j++) m.box(0,18-j*2,j*.47,span-j*2,2.2,.55,0x0eb1afa5);
      for(const side of [-1,1]){
        m.box(side*18,14,0,7,6,2.1,0x0e867f75);
        for(let j=-1;j<=1;j++) m.round(side*18+j*2,14,2,1.65,2.6,0x526336,.65,7);
        m.box(side*10,13,15.6,1.2,7,2,ironTint);
      }
      if(age>=12){
        for(let j=-2;j<=2;j++) m.box(j*4,13,15.7,3.8,7,.48,finish.glass+0x477083);
      }
    }
    if(k==="w") {
      machineShop(m,age,high);
      if(b.craft?.cooperative)assemblyBench(m,age,wood);
      const steel=finish.steel+0x53585a;
      for(const x of b.craft?.cooperative ? [16] : high ? [-16,16] : [-16]) {
        m.box(x,13,0,15,9,6,steel);
        m.box(x,13,6,16,10,1,0xb9b4a4);
        m.box(x-5,13,7,4,7,7,0x4a7367);
        m.joint([x-3,13,10],[x+6,13,10],1.37,ironTint);
        const u=x+1+2*Math.sin(clock*1.6);
        m.box(u,15,7,3,4,4,0x567e75);
      }
    }
    banner(k==="T" ? -27 : 28,16,37);
    return;
  }
  if(age>=9 && age<=13 && (k==="O" || (k==="Q" && age>=10))) {
    if(contacts) yard(0,0,56,44);
    if(k==="O") ordnanceMill(m,b,age,high,clock);
    else motorPool(m,age,high,clock);
    banner(27,2,40);
    return;
  }
  if(age>=8 && age<=13 && k==="N") {
    if(contacts) yard(0,0,55,44);
    steamWorks(m,b,age,high,clock);
    banner(26,1,40);
    return;
  }
  if(modern && k==="J") {
    if(contacts) yard(0,0,58,43);
    gunYard(m,age,high,wood);
    return;
  }
  if(merchant && (k==="v" || k==="J" || k==="w" || (age>=7 && k==="K"))) {
    if(contacts) yard(0,0,58,43,k==="v");
    if(k==="v") merchantCourt(m,b,age,wood,flag,banner);
    else {
      if(k==="J") gunYard(m,age,high,wood);
      else if(k==="K") marineYard(m,age,high,clock,wood);
      else {
        merchantHall(m,age,0,-9,0,high ? 54 : 43,22,high ? 25 : 18,wood);
        if(!classicBuildings && age===7)sailLoft(m,high?25:18,wood);
        if(!classicBuildings && age===9)boilerHouse(m,high?25:18);
        if(b.craft?.cooperative)assemblyBench(m,age,wood);
        else if(age<10) feudalForge(m,b,clock,wood);
        else {
          // A recessed inspection lane, removable decking and extraction hood.
          m.box(-9,12,0,29,18,1,0x8a8378);
          m.box(-9,12,1,24,7,.45,0x25292b);
          for(const x of [-20,-17,-2,1]) m.box(x,12,1.5,2.7,9,.54,wood);
          for(const y of [7,17]) m.box(-9,y,1,27,1,1,ironTint);
          for(const y of [7,17]) m.box(-9,y,1,1.5,1.5,14,ironTint);
          m.box(-9,12,15,2,13,1.3,ironTint);
          const lift=7+3*Math.sin(clock*1.5);
          m.joint([-9,12,15],[-9,12,lift],.45,ironTint);
          m.box(-9,12,lift-3,7,5,3,finish.steel+0x595d5a);
          m.band(-14,3,15,14,9,5,ironTint,.4);
          m.joint([-14,3,20],[-14,3,36],1.8,ironTint);
          m.joint([-14,3,36],[-18,3,36],1.86,ironTint);
        }
        if(high) for(let i=0;i<4;i++) m.box(22,8+i*3,0,11,2,3,ironTint);
      }
      banner(26,1,40);
    }
    return;
  }
  if (((merchant || modern) && ("bmAYly45".includes(k) || k==="h" && !(b.level>0))) ||
      (age>=1 && age<=4 && "bhmAYly45".includes(k)) ||
      (age===5 && !classicBuildings && "bmAYly45".includes(k))) {
    if (contacts) yard(0,0,k==="h" && !high ? 38 : 56,42);
    earlyDistrict(m,b,age,m.stillBanners || b.offline ? 0 : t,wood,flag,banner);
    return;
  }
  if ((k==="Z" && age<8) || (k==="¶" && age<5)) {
    if (contacts) yard(0,0,49,35);
    if (age===2) earthHall(m,-4,-6,0,39,24,17,wood,0x824c32);
    else if (age<2) roundhouse(m,-7,-6,12+age*2,13+age*3,b.id ?? 0);
    else if(age>=6) merchantHall(m,age,-5,-6,0,39,26,high ? 28 : 22,wood,true);
    else if(age===5){
      feudalLodge(m,-5,-6,0,39,26,high?25:18,wood,true);
      for(const x of [-19,10]){
        m.box(x,10,0,2,2,15,wood);
        m.joint([x,10,10],[x,5,16],.85,wood);
      }
      m.box(-4,10,14,32,2,1,wood);
      m.roof(-4,8,15,35,10,5,roof);
      for(const x of [-12,0,12])for(const dx of [-2,2])
        m.joint([x+dx,13,4],[x+dx,17,4],.63,0xc59860);
    }
    else if(age>=3) ancientHall(m,age,-5,-6,0,39,26,high ? 19 : 14,wood);
    for (const x of [-12,0,12]) {
      m.box(x,15,0,9,4,3,wood);
      m.box(x,15,3,5,3,.6,age<3 ? 0xb17b52 : 0xd7c6a2);
      if (age===2) {
        for(let i=-1;i<=1;i++) m.box(x+.9*i,15,3.6,.33,1.9,.18,0x603d2b);
        m.joint([x+2,13,3.83],[x+4,16,3.83],.27,0xc9af7a,.11);
      }
    }
    banner(21,-4,28);
    return;
  }
  if ("¶ZY".includes(k)) {
    if (contacts) yard(0,0,61,46,true);
    if (k==="¶") campus(m,levelOfWard(b),wood,flag,age);
    if (k==="Z") {
      observatory(m,house,wood,banner,age,scopeAngle(m,b,t,contacts));
      if(high){
        for(const x of [-27,-6])m.box(x,22,0,1.4,1.4,13,ironTint);
        m.box(-16,19,13,26,10,1,ironTint);
        for(const x of [-25,-19,-13,-7])m.box(x,19,14,5.5,9,.5,finish.glass+0x405d68);
      }
    }
    if (k==="Y") heroesHall(m,age,wood,flag,banner);
    return;
  }
  if(k==="¬") {
    if(contacts) yard(0,0,47,38);
    const trim=finish.steel+0x45545c;
    m.band(0,0,-2,47,38,15,trim,.72);
    m.band(0,0,13,age===13 ? 26 : 32,25,39,age===13 ? 0xc3cdcc : 0x879698,.47);
    for(const s of [-1,1]) {
      m.joint([s*17,0,8],[s*10,0,54],4,trim,2);
      for(let i=0;i<5;i++) m.box(s*10,0,15+i*5,8,26-1.8*i,2,trim);
    }
    m.round(0,0,52,13,4,trim,1,8);
    m.round(0,0,56,10,2,flag,1,8);
    aimDefense(m,b.id);
    m.box(0,0,58,14,15,10,trim);
    for(const d of high ? [-5,5] : [0]) {
      m.joint([-8,d,65],[17,d,65],4,0x29343c,3);
      for(const u of [6,11,16]) m.joint([u,d,65],[u+2,d,65],3.6,0xb2b9b8);
      m.joint([18,d,65],[19,d,65],2,b.offline ? ironTint : 0xff7755);
    }
    return;
  }
  if(k==="«" && contacts) yard(...entranceYard(b,age));
  if (k !== "þ" && electricModel(m, b, clock, flag,age)) return;
  if (k === "þ") {
    gridEnclosure(m,k,age,flag);
    if (b.improved) {
      for (const x of [-29, 29]) {
        m.box(x, 14, 3, 7, 22, 30, 0x485963);
        m.box(x, 14, 33, 8, 23, 3, 0x63d6df);
        m.joint([x, 12, 30], [x, -8, 37], 2.5, 0xb8c6c4);
      }
      m.box(0, 0, 22, 51, 6, 5, 0xffbe61);
    }
    m.box(0, 0, 0, 66, 52, 4, 0x495458);
    for (const x of [-16, 16]) {
      // Crossed inlet supports beneath a continuous waisted concrete shell.
      const foot=(i,z,r)=>[x+r*Math.cos(i*Math.PI/8),-10+r*Math.sin(i*Math.PI/8),z];
      for(let i=0;i<16;i++){
        for(const d of [-1,1]) m.joint(foot(i,4,15),foot(i+d,10,13.8),.94,0x0e979689);
      }
      m.round(x,-10,4,12,1,0x37444a,1,16);
      for(const [z,r,h,end] of [[10,14,10,11.6],[20,11.6,10,10],[30,10,7,10.4],[37,10.4,7,12]])
        m.round(x,-10,z,r,h,0x0ebbb9ae,end/r,16);
      m.round(x,-10,44,12.4,1.5,0xa35237,1,16);
      m.round(x,-10,45.5,11,.25,0x37444a,1,16);
      if(!b.offline) m.vents?.push([...m.point([x,-10,46]),b.x,b.y,"cooling"]);
    }
    m.box(0, 15, 2, 53, 18, 15, 0x747d82);
    m.box(0, 15, 17, 55, 20, 2, 0x56636b);
    m.box(0,24.8,16,53,1,2,flag);
    for(const x of [-16,16]){
      m.box(x,14,19,11,10,3,0x879492);
      for(const d of [-3,0,3]) m.joint([x+d,14,22],[x+d,3,6],1.5,0xa3b1af);
    }
    for (let x = -21; x <= 21; x += 7) m.box(x, 24.5, 10, 4, 1, 5, 0xffda86);
    return;
  }
  if (k === "@") {
    m.round(0, 0, 0, 34, 5, 0x323b4c, 0.94, 12);
    m.round(0, 0, 5, 30, 2, 0xb88848, 1, 12);
    m.round(0, 0, 7, 27, 2, 0x1f3240, 1, 12);
    for (const s of [-1, 1]) {
      m.joint([s * 27, 0, 6], [s * 32, 0, 40], 7, 0x596677, 4);
      m.joint([s * 32, 0, 40], [s * 18, 0, 68], 5, 0xb6925b, 1);
      m.joint([s * 22, 0, 9], [s * 26, 0, 40], 1.7, 0x63f5f1);
      for (let j = 0; j < 4; j++) m.box(s * (26 + j), 0, 11 + j * 6, 11, 12, 1.8, j === 1 ? flag : 0x253445);
    }
    m.joint([0, -20, 6], [0, -13, 70], 6, 0x384758, 2);
    m.round(0, -13, 68, 4, 10, 0x86edef, 0.05);
    for (let j = 0; j < 5; j++) m.box(0, 31 - j * 3, j * 1.6, 21, 6, 2, 0x82919e);
    if (!b.id) m.round(0, 0, 9, 15, 41, 0x3f9399, 0.04);
    return;
  }
  if (k === "[") {
    const pier=age>=7 && age<=13;
    if(pier && contacts) yard(-22,0,21,36);
    for (const j of [-22, 22]) {
      for (let i = -34; i <= 34; i += 5) m.box(i, j, 1, 4.8, 14, 3, wood);
      for (let i = -32; i <= 32; i += 16) {
        if(pier) {
          for(const s of [-1,1]) {
            m.round(i,j+s*6,-12,1.65,20,wood,1,8);
            m.round(i,j+s*6,6,1.8,1,ironTint,1,8);
          }
          m.box(i,j,0,3,15,1,wood);
        } else m.round(i, j + 6, 0, 1.7, 8, wood);
      }
    }
    if(pier) merchantHall(m,age,-22,0,0,21,32,high ? 26 : 17,wood);
    else house(-22, 0, 21, 38, high ? 30 : 20);
    for (const x of high ? [0, 22] : [14]) {
      if(age>=8 && pier) {
        m.round(x,-22,4,5,9,ironTint,.8,10);
        for(const s of [-1,1]) m.joint([x+s*4,-22,10],[x,-22,38],1.1,ironTint);
      } else m.joint([x, -22, 2], [x, -22, 38], 2, wood);
      m.joint([x, -22, 32], [x, 9, 46], 1.6, age>=8 && pier ? ironTint : wood);
      if(pier) {
        m.joint([x,-22,15],[x,-2,41],1,wood);
        m.joint([x,-22,38],[x,9,46],.42,0x625031);
        const z=14+5*Math.sin(clock*.82+x);
        m.joint([x,9,46],[x,9,z+10],.38,0x62482c);
        for(const s of [-1,1]) {
          m.joint([x,9,z+10],[x+s*4,9,z+6],.37,0x62482c);
          m.box(x+s*3,9,z,1,8.5,6.4,ironTint);
        }
        m.box(x,9,z,8,8,6,wood);
      } else {
        m.joint([x, 9, 46], [x, 9, 17], 0.5, ironTint);
        m.box(x, 9, 15, 6, 6, 6, wood);
      }
    }
    if (b.level) {
      for (let j = 0; j < b.level; j++) m.box(-24 + j * 11, 18, 7, 10, 8, 9, j % 2 ? 0x985536 : 0xbb8c44);
      if (b.level >= 2) {
        m.round(8, 0, 0, 2, 46, 0xd1974a);
        m.joint([-5, 0, 43], [34, 0, 43], 1.8, 0xd1974a);
        m.joint([29, 0, 43], [29, 0, 15], 0.45, ironTint);
      }
      if (b.level >= 3) m.round(-22, 0, 38, 7, 10, 0xdedcd2, 0.4);
    }
    if(pier) banner(-32,16,50);
    else banner(-22, -4, 48);
    return;
  }
  if (k === "]") {
    m.box(0, 15, 0, 78, 19, 2, 0x585853);
    for (let i = -34; i < 38; i += 10) m.box(i, 15, 2, 6, 1, 0.4, 0xf2e3c0);
    if(contacts) yard(-11,-12,42,26);
    if(modern) modernBlock(m,age,-11,-12,42,26,b.level ? 30 : 19,true);
    else house(-11, -12, 42, 26, 19);
    m.box(-11, 2, 0, 32, 2, 15, 0x303941);
    m.round(21, -9, 0, 7, high ? 45 : 32, wall);
    const h = high ? 45 : 32;
    m.round(21, -9, h, 12, 8, 0x354956);
    m.round(21, -9, h + 8, 13, 2, roof);
    m.joint([21, -9, h + 10], [21, -9, h + 24], 0.8, ironTint);
    if (b.level) {
      for(const x of [-22,-6]) m.box(x,-10,19,2,2,13,ironTint);
      m.round(-14, -10, 32, 14, 2, 0x3a4b50, 1, 12);
      for (const d of [-4, 4]) m.box(-14 + d, -10, 34, 2, 12, 0.5, 0xf0d999);
      m.box(-14, -10, 34, 9, 2, 0.5, 0xf0d999);
      if (b.level >= 2) for (let j = 0; j < 3; j++) m.box(-32 + j * 9, 3, 0, 8, 6, 7, 0xab7e42);
      if (b.level >= 3) m.round(21, -9, h + 22, 8, 11, 0xe1e3de, 0.52);
    }
    banner(-30, -8, 42);
    return;
  }
  if (!classicBuildings && age === 0 && (k === "v" || k === "h")) {
    if (contacts) yard(...entranceYard(b, age));
    if (k === "v") {
      roundhouse(m, -21, -10, 15, 17, 1);
      roundhouse(m, 19, -10, 18, 23, 3);
      roundhouse(m, 0, 19, 11, 12, 5);
      if (side) for (const [d, z] of [[14, 1.6], [17, 1.6], [15.5, 4]]) {
        m.joint([24, d, z], [35 + z, d, z], 1.65, wood, 1.43);
        m.joint([35 + z, d, z], [35.3 + z, d, z], 1.2, 0xbd9764);
      }
      banner(19, 23, high ? 60 : 48);
    } else {
      roundhouse(m, 0, -5, 16, 18, b.id ?? 0);
      banner(21, 13, 39);
    }
    return;
  }
  if (k === "h" && age === 5 && contacts && !classicBuildings && (b.level ?? 0) <= 1) {
    const courtyard = b.level === 1;
    const footprint = entranceYard(b, age);
    yard(...footprint, courtyard);
    feudalHome(m, high, courtyard, footprint);
    banner(high ? 28 : 21, courtyard ? 20 : 13, 33);
    return;
  }
  if((merchant || modern) && k==="h" && (b.level===1 || b.level===2)) {
    if(contacts) yard(0,0,54,38,true);
    if(b.level===1) {
      merchantHall(m,age,0,-13,0,48,16,19,wood,true);
      for(const x of [-17,17]) merchantHall(m,age,x,8,0,15,23,15,wood,true);
    } else {
      for(const x of [-18,0,18]) merchantHall(m,age,x,0,0,16,30,27,wood,true);
    }
    banner(27,18,38);
    return;
  }
  if (k === "h" && high) {
    if(contacts && b.level>=3) yard(...entranceYard(b,age));
    const tier = b.level;
    if (tier < 3) {
      if (tier === 0) house(0, 0, 52, 27, 19, true);
      if (tier === 1) {
        house(0, -13, 48, 16, 18);
        for (const d of [-17, 17]) house(d, 7, 14, 25, 14);
      }
      if (tier === 2) for (const d of [-17, 0, 17]) house(d, 0, 16, 34, 27);
    } else {
      const floors = [4, 6, 8][tier - 3];
      for (let i = 0; i < floors; i++) {
        const w = 42,
          h = i * 8;
        m.box(0, 0, h, w, 29, 7.15, wall);
        m.box(0, 0, h + 7, w + 2, 31, 1, roof);
        for (const d of [-1, 1]) {
          if (tier === 5)
            for (let j = -16; j <= 16; j += 4)
              m.box(j, d * 15, h + 2, 3, 1, 4, (i + j) % 3 ? 0x314954 : 0xe5bd78);
          else m.box(0, d * 14.7, h + 2, w - 4, 1, 4, 0x314954);
          m.box((d * w) / 2, 0, h + 2, 1, 24, 4, 0x314954);
        }
      }
      m.box(0, 15, 0, 9, 2, 8, 0x313631);
      m.box(0, 17, 8, 13, 7, 1, flag);
      const top=floors*8;
      if(age>=10) {
        // Balconies, a service stair and later sun screens retrofit older blocks.
        for(let i=1;i<floors;i++) {
          const z=i*8;
          m.box(0,16,z,41,4,1,0xa9aaa2);
          m.box(0,18,z+1,41,.6,3,age>=12 ? finish.glass+0x42616b : ironTint);
        }
        if(age>=11) m.box(-21,-5,0,7,10,top+4,0x0ebcb9aa);
        if(age>=12) for(const x of [-20,-10,10,20]) m.box(x,17,0,1,4,top+1,0xc7cfce);
        if(age===13) for(const x of [-20,20]) m.joint([x,20,0],[x,17,top+1],1.4,0xd9dcd3);
      }
      m.box(0,0,top,44,31,1.2,0x717877);
      m.box(8,-3,top+1,12,10,4,0xadb4b0);
      for(const x of [-14,-7]) {
        m.box(x,-3,top+1,6,8,2,ironTint);
        m.round(x,-3,top+3,2.5,.55,0x30383a,1,10);
      }
    }
    banner(tier>=3 ? -22 : -19,tier>=3 ? 18 : 14,28);
    return;
  }
  if (k==="I" || k==="D") {
    if (contacts) yard(...entranceYard(b,age),true);
    const hall=merchant || modern ? (x,y,w,d,h)=>merchantHall(m,age,x,y,0,w,d,h,wood,true) :
      age===5 && !classicBuildings ? (x,y,w,d,h)=>feudalLodge(m,x,y,0,w,d,h,wood) :
      age===3 || age===4 ? (x,y,w,d,h)=>ancientHall(m,age,x,y,0,w,d,h,wood) :
      age===2 ? (x,y,w,d,h)=>earthHall(m,x,y,0,w,d,h,wood,k==="I" ? 0x446557 : 0x82422d) : house;
    if (k==="I") medicalWard(m,levelOfWard(b),wood,hall,banner,age);
    else drillYard(m,age,high,wood,flag,hall,banner);
    return;
  }

  if (k === "t") {
    const tier = high ? b.level + 1 : 0,
      r = 16 + Math.floor(tier / 3);
    if(contacts) yard(0,0,36,36);
    if(age<3 || age>=6) defenseFrame(m,age,false,high,flag,wood);
    else {
      turret(0, 0, 57, r, true);
      if (high) {
        for (const a of [-1, 1])
          for (const d of [-1, 1])
            m.joint(
              [a * r * 0.8, d * r * 0.8, 0],
              [a * r * 0.61, d * r * 0.61, 49],
              4,
              tier < 5 ? wall : ironTint,
              2,
            );
        m.round(0, 0, 51, r + 2, 1.5, tier < 5 ? 0xba8741 : ironTint, 1, 12);
      }
    }
    if(age===4) m.round(0,0,5,r+3,11,wall,.86,12);
    if(age===5){
      m.round(0,0,33,r,4,roof,1.08,12);
      for(const x of [-5,5])m.joint([x,15,19],[x,22,28],1,wood);
      m.box(0,19,28,13,9,1.4,wood);
      m.box(0,22,29,13,1,4,wood);
      m.box(0,15,28,6,2,9,0x302820);
      for(let i=0;i<4;i++)m.box(0,19+i*2,0,10,2,4-i,wall);
      m.box(0,16,1,8,2,14,wood);
      m.roof(0,18,15,13,9,4,roof);
    }
    if(age<8) banner(-11,-9,86);
    const shot=aimDefense(m,b.id);
    const recoil = shot && !quietFire() ? 4 * Math.max(0, 1 - volleyTime() * 4) : 0;
    towerMount(m, tier, recoil, wood);
    return;
  }
  if (k === "1") {
    if(contacts) yard(0,0,26,26);
    if(age<3 || age>=6) defenseFrame(m,age,true,high,flag,wood);
    else {
      turret(0,0,43,11,high);
      if(high) turret(15,6,29,9);
      if(age===5){
        m.round(0,0,4,16,12,wall,.75,12);
        if(!high){
          for(const x of [-8,8])for(const y of [-8,8])m.box(x,y,42,1.5,1.5,12,wood);
          m.roof(0,0,54,26,26,9,roof);
        }
        for(const q of [-1,1])m.joint([q*3,19,0],[q*3,11,34],.63,wood);
        for(let i=1;i<=11;i++)m.box(0,19-8*i/11,34*i/11,7,1,1,wood);
      }
    }
    if(high) signalArray(m,b.level,clock);
    if(age<8) banner(-10,0,66);
    return;
  }
  if(k==="X"){
    if(contacts)yard(0,0,60,46);
    coppiceYard(m,b,age,high,clock,wood,!!contacts);
    return;
  }
  if (k === "f") {
    const first=m.vertices.length, feudal=age===5;
    if(feudal) feudalMargins(m,b,wood);
    if(age<8) {
      // Drainage channel, then a raised edge and lined sluice.
      const lining=age>=4 ? 0x0c988c78 : wood;
      if(age) {
        m.box(0,-26,0,62,3,1.1,0x3f5048);
        for(const y of [-28,-24]) m.box(0,y,0,62,1,age<3 ? 1.6 : 3,lining);
        if(age>=2) for(const x of [-28,28]) m.box(x,-26,0,2,6,5,lining);
        if(age>=4) for(const x of [-18,0,18]) m.box(x,-26,1,3,6,2,lining);
        if(age>=5) {
          for(const x of [17,24]) m.box(x,-26,0,1,1,10,wood);
          m.box(20.5,-26,9,10,2,1,wood);
        }
        if(age>=6) m.box(21,-26,2,6,2,6,wood);
        if(age===7) m.round(21,-26,10,4,2,ironTint);
      }
    } else {
      // Service edge stays clear of the crop rows and depletion masks.
      const pipe=finish.steel+0x737a76;
      m.joint([-31,-26,2],[31,-26,2],1,pipe);
      for(const x of [-27,0,27]) {
        m.round(x,-26,1,1,age>=11 ? 10 : 5,pipe);
        if(age>=11) m.box(x,-26,11,6,1,1,pipe);
      }
      if(high) m.box(23,-26,0,10,5,6,0x445f59);
      if(age>=9) m.round(-19,-26,0,4,age===9 ? 7 : 11,pipe);
      if(age>=12) {
        m.box(-19,-26,11,11,8,1,finish.glass+0x345771);
        if(age===13) m.joint([-19,-26,12],[-19,-26,21],.7,pipe);
      }
    }
    const ground=b.x!=null ? fieldGround():null;
    farmEquipment(m,b,age,high,clock,wood,ground);
    for(let i=-30;i<=30;i+=6) fieldFurrow(m,i,i+30>=16*harvest,age);
    if(ground){
      const v=m.vertices;
      for(let n=first;n<v.length;n+=stride) v[n+2]+=ground(v[n],v[n+1])-m.z;
    }
    const baseZ=m.z;
    for (let i = -30; i <= 30; i += 6) {
      const plot = siteRandom(i+37,b.id ?? 0);
      if(!feudal) plot(); // Preserve the existing seed sequence for each bed.
      for (let d = -22; d <= 22; d += 8)
        if (i + 30 < 16 * harvest) {
          const limit=age>=8 && i>=0 && i<=24?-8:
            !age && high && i>=6 && i<=24?-17:
            high && age>=4 && age<8 && i>=-24 && i<=-12?-16:-22;
          // Stable gaps keep uncut stalks in place as neighboring rows disappear.
          const count=age>=4?11:8;
          for (let j=0;j<count;j++) {
            const spread=age>=8?2.8:high?3.6:4.3;
            const offset=(plot()-.5)*spread, y=d+j*8/count+plot()-.5;
            const x=i+offset+(age<3?Math.sin(y*.19)*.68:0);
            const wave=Math.sin(i*.24+y*.16+(b.id??0))*(age>=8?.30:.53);
            const h=Math.min(7.49,4.1+plot()*2.6+(high?.65:0)+wave), bend=plot()*1.8-.3+wave*.5;
            const straw=(high ? 0x938237 : 0x807337)+Math.floor(plot()*5)*0x090806;
            if(y<limit || (!age && (j%3===0 || Math.abs(i)===30)))continue;
            if(ground) m.z=ground(...m.point([x,y,0]));
            // Store height above the furrow with the grain finish. The
            // renderer can bend both tips without moving the roots.
            const start=m.vertices.length;
            const tip=x+bend, side=j%2?1:-1;
            const mid=x+bend*.5, z=(h+1)*.5;
            m.tri([x,y-.79,1],[x,y+.79,1],[mid-side*1.1,y+.12,z+.9],straw);
            m.quad([x-.42,y,1],[x+.42,y,1],[tip+.14,y+.4,h],[tip-.14,y+.4,h],straw);
            m.tri([mid,y+.2,z-.7],[mid,y+.2,z+.55],[mid+side*1.65,y+.9,h-.35],straw);
            // A bent ear catches the light above the flag leaf.
            const ear=tip+.3*bend, tint=straw+0x221a0a;
            m.tri([tip,y+.4,h-.45],[ear-.44,y+.4,h+.5],[ear+.44,y+.4,h+.5],tint);
            m.tri([ear-.44,y+.4,h+.5],[ear+.44,y+.4,h+.5],[ear+bend*.55,y+.62,h+1.45],tint);
            for(let v=start+6;v<m.vertices.length;v+=stride)
              m.vertices[v]=35+Math.max(0,m.vertices[v-4]-m.z-m.s)/16;
          }
        } else if(age || Math.abs(i)<30){
          // Cut stems stay short even when the standing grain sways.
          for(let j=0;j<7;j++){
            const x=i+plot()*4-2,y=d+j;
            if(age>=8 && i>=0 && i<=24 && y<-8)continue;
            if(ground) m.z=ground(...m.point([x,y,0]));
            m.tri([x-.5,y,1],[x+.5,y,1],[x+plot()-.5,y+.45,1.6+plot()],0xb29558);
          }
        }
    }
    m.z=baseZ;
    return;
  }
  if (k === "v" && age < 2) {
    for (const [a, d, r] of [
      [-22, -8, 17],
      [18, -9, 21],
      [-15, 19, 12],
    ]) {
      m.round(a, d, 0, r, 16, wall, 0.93);
      m.round(a, d, 15, r + 3, 22, roof, 0.11, 16);
      m.box(a, d + r - 2, 0, 7, 4, 12, 0x402e20);
      for (let i = 0; i < 12; i++)
        m.joint(
          [a, d, 37],
          [a + (r + 2) * Math.sin(i * 0.524), d + (r + 2) * Math.cos(i * 0.524), 14],
          0.58,
          0x755336,
        );
    }
    banner(5, 23, high ? 60 : 48);
    return;
  }
  if (k === "v" || k === "m" || k === "A") {
    const h = 26 + (b.level || 0) * 5;
    if (k === "v" && age === 5 && contacts && !classicBuildings) {
      yard(...entranceYard(b, age));
      feudalHall(m, h);
      // A public proclamation gallery to the right of the main staircase.
      const gallery=publicPlot(b), width=12+gallery*2;
      for(const x of [18-width/2,18+width/2]){
        m.box(x,24,-1,1.35,1.35,14,wood);
        m.joint([x,24,9],[x,20,14],.72,wood);
      }
      m.box(18,22,3,width+2,7,1.8,finish.stone+0xa09781);
      m.box(18,24,8,width,1,1,wood);
      for(let i=-2;i<=2;i++) m.box(18+i*width/6,24,4.5,.56,.6,3.5,wood);
      m.quad([10,18,16],[26,18,16],[26,26,12],[10,26,12],0x065b6167);
      m.box(18,25,5,5,.55,4,flag);
      if(b.level>1) {
        const first=m.vertices.length;
        for(const x of [-9,9]) {
          m.box(x,20,-1,4,6,h+3,0x0c918571);
          m.box(x,20,h+2,5,7,2,0x0ecbbda5);
        }
        m.box(0,21,h-8,21,6,3,0x0c9c9181);
        for(let i=-2;i<=2;i++) m.box(i*4.4,23,h-5,2.6,2,3.4,0x0caba08d);
        encodeMasonry(m,first);
        for(const x of [-9,9]) {
          m.box(x,23.2,h-22,4,.55,12,flag);
          m.box(x,23.6,h-21,4,.4,.8,0xcfad63);
        }
      }
    } else {
      house(0, 0, 55, 36, h, true);
      if (k === "m" || age <= 6) turret(-21, 9, h + 21, 10);
      else if (age < 9) {
        m.round(0, 0, h + 8, 14, 9, wall);
        m.round(0, 0, h + 17, 15, 10, roof, 0.63);
        m.round(0, 0, h + 27, 10, 6, roof, 0.1);
      } else {
        house(-7, -7, 29, 23, h + 22);
        if (age===9) {
          for (const x of [-17,-8]) {
            m.round(x,-7,h+29,3.46,21,finish.stone+0x894735,.76,8);
            m.round(x,-7,h+49,3.21,2,ironTint);
          }
        } else {
          const glass = age<12 ? 0x40565d : 0x456878;
          for (let i=0;i<3;i++) {
            m.box(-7,5,h+6+i*7,27,1.2,4.6,glass);
            m.box(-7,5,h+5+i*7,30,2.3,1,0x979b91);
          }
          for (let x=-19;x<=6;x+=5) m.box(x,5.6,h+5,1,1,20,ironTint);
          if (age>=11) m.joint([1,-6,h+28],[1,-6,h+46],.8,ironTint,.19);
          if (age>=12) for (let i=0;i<3;i++)
            m.box(17,-12+i*9,h+7,15,8,1.3,0x2b445b);
          if (age===13) m.round(-11,-8,h+29,9,9,glass,.36,12);
        }
      }
    }
    banner(23, 14, h + 34);
    return;
  }
  if (k === "H" && age>=6) {
    if(contacts) yard(0,0,59,44,true);
    fortifiedPost(m,age,high,flag,wood);
    return;
  }
  if (k === "H") {
    if(contacts) yard(0,0,58,44,true);
    if(age===5){
      // Entrance forebuilding, with the draw chains outside the opening.
      for(const x of [-7,7]){
        m.box(x,20,0,4,8,23,wall);
        m.joint([x,23,15],[x,30,1],.41,ironTint);
      }
      for(let i=0;i<7;i++)m.box(0,18+2*i,0,13,1.9,1.4,wood);
      m.box(0,20,17,16,8,6,wall);
      m.roof(0,20,23,20,12,7,roof);
      for(const x of [-4,0,4])m.box(x,24,18,1,1,4,0x28211d);
    }
    if(high) turret(0,-8,58,13);
    house(0, 0, 48, 35, 32);
    for (const a of [-24, 24]) for (const d of [-17, 17]) turret(a, d, 43, 8);
    banner(22, 16, 72);
    return;
  }
  if (k === "F") {
    for (let i = -30; i < 32; i += 6) m.box(i, 0, 1, 5, 54, 3, wood);
    for (let i = 0; i < harvest; i++) {
      const a = 4 + i * 6;
      m.round(a, 17, 4, 3.2, 5, finish.wood + 0x956139, .94, 8);
      m.round(a, 17, 9, 2.6, .8, 0x9cabb0, .82, 8);
    }
    if(contacts) yard(-10,-7,26,23);
    if(high && age>=1 && age<=4){
      for(const y of [10,23]){
        for(const x of [-26,-6])m.round(x,y,3,1,10,wood);
        m.joint([-26,y,12],[-6,y,12],.82,wood);
        for(let x=-24;x<=-8;x+=2)m.joint([x,y,12],[x+2,y,5],.26,0xc5ad81);
      }
    }
    if(age===5) feudalJetty(m,wood,high,harvest);
    else if(age===3 || age===4) ancientHall(m,age,-10,-7,0,26,23,14,wood);
    else if(age>=6) merchantHall(m,age,-10,-7,0,26,23,high ? 19 : 14,wood);
    else house(-10, -7, 26, 23, 14);
    m.joint([11, 9, 3], [23, 7, 31], 1.3, wood);
    return;
  }
  if (k === "G") {
    if(age>=8) {
      const steel=finish.steel+0x626966;
      m.box(0,0,0,31,23,4,0x0ea6a194);
      for(const s of [-1,1]) {
        m.box(s*11,0,4,2,3,24,steel);
        m.joint([s*11,0,5],[-s*11,0,27],1,steel);
      }
      m.box(0,0,28,29,15,2,steel);
      m.box(-6,0,30,12,10,high ? 14 : 10,0xc1bdb2);
      if(age>=9) m.box(-6,0,high ? 44 : 40,15,13,2,steel);
      if(age>=10) m.box(-6,0,high ? 46 : 42,11,9,1,0x304357);
      if(age>=12) m.box(0,7,25,24,1.5,5,0x2e5259);
      if(age===13) m.round(9,0,54,4,5,0xcad0ca,.25,10);
      m.box(-6,5,34,9,1,4,finish.glass+0x283a40);
      m.round(9,0,3,1.5,38,steel);
      for(let i=0;i<8;i++) m.box(9,1,5+3*i,2,1,1,0xd5bd79);
      if(age>=11) {
        m.round(9,0,41,1,12,steel);
        m.box(9,0,53,16,8,1,finish.glass+0x365776);
      }
      return;
    }
    if(age>=2) {
      m.box(0,0,0,30,16,age>=4 ? 7 : 4,age<4 ? wood : wall);
      if(age>=3) for(const s of [-1,1]) m.joint([s*12,0,4],[-s*12,0,38],1,wood);
      if(age>=5) {
        for(const x of [-10,10]) m.box(x,0,42,1,1,11,wood);
        m.roof(0,0,53,26,17,age===6 ? 8 : 5,roof);
        if(age===7) m.box(0,0,42,18,11,8,wood);
      }
    }
    if(age===5){
      // Guard the observation deck, leaving the ladder opening free.
      for(const x of [-15,15]){
        for(const y of [-10,10])m.box(x,y,42,1.5,1.5,8,wood);
        for(const z of [45,49])m.box(x,0,z,1.3,21,1,wood);
        m.joint([x*.7,0,29],[x,10,38],1.15,wood);
      }
      for(const z of [45,49])m.box(0,-10,z,31,1.2,1,wood);
      for(const y of [-6,6])m.box(0,y,1,36,2,6,finish.stone+0x736855);
      if(high){
        m.box(-15,0,42,2,2,17,wood);
        m.round(-15,0,59,2,4,ironTint,1.8,8);
        if(!b.offline)m.round(-15,0,63,2.7,6,0xe9973a,.12,7);
        m.box(-7,1,42,9,6,6,wood);
        m.box(-7,1,48,7,4,.5,0xcfbb91);
      }
    }
    if(high && age!==5){
      m.box(-15,8,42,2,2,16,wood);
      m.joint([-15,8,52],[-10,8,42],1,wood);
      m.round(-15,8,58,2,4,age<3?0x945336:ironTint,1.8,8);
      if(!b.offline)m.round(-15,8,62,2.7,6,0xe9973a,.12,7);
    }
    // Water gauge with a ladder and a marked measuring staff.
    for (const i of [-11, 11]) m.box(i, 0, 0, 3, 4, 39, wood);
    for (let i = 4; i < 38; i += 4) m.box(0, 0, i, 22, 2, 1.4, wood);
    m.box(0, 0, 38, 34, 25, 4, wood);
    m.box(16, 7, 0, 4, 4, 54, wall);
    for (let i = 4; i < 54; i += 5) m.box(16, 9, i, 4, 1, 2, flag);
    return;
  }
  if (k === "7") {
    if(age<6) {
      turret(0,0,22,15,true);
      if(age===5) m.round(0,0,4,19,12,wall,.76,10);
    }
    else {
      m.band(0,0,-2,35,32,22,age>=9 ? 0x0e97968a : wall,.74);
      m.box(0,0,20,30,29,3,ironTint);
      if(age>=7) for(const s of [-1,1]) {
        m.box(s*13,0,0,age>=9 ? 6 : 3,31,age>=8 ? 17 : 12,age>=8 ? ironTint : wood);
        if(age>=10) m.box(s*13,0,17,7,34,3,0x0ea3a299);
        if(age>=11) m.box(s*13,0,20,5,29,2,0x374349);
        if(age>=12) m.box(s*13,0,22,4,20,1,finish.glass+0x355463);
        if(age===13) m.joint([s*17,0,0],[s*13,0,23],2,0xbac9cc);
      }
    }
    // Keep the bolt and its twin guides visible as the old timber frame
    // gives way to a powered carriage and an enclosed siege mount.
    if(age>=8 && !classicBuildings){
      siegeEmplacement(m,age,high);
      banner(-11,10,49);
      return;
    }
    if(high) for(const x of [-12,12]) m.box(x,0,22,3,25,5,age>=8 ? ironTint : wood);
    {
      const frame=age>=8?ironTint:wood;
      if(high)for(const q of [-1,1]){
        m.joint([q*12,10,27],[q*5,3,34],1.35,frame);
        m.joint([q*5,3,34],[q*19,7,34],1.42,ironTint,.66);
      }
      m.round(0,0,22,7,6,frame,.65,10);
      m.round(0,0,28,6,1,ironTint,1,10);
      for(const q of [-1,1]){
        m.box(q*5,2,28,3,5,10,frame);
        for(const z of [28,36])m.round(q*5,2,z,2.8,2,ironTint,1,8);
        m.joint([q*5,2,33],[q*22,8,33],1.65,frame,.75);
        m.joint([q*22,8,33],[0,17,29],.35,0xd4b88b);
        m.joint([q*1.6,17,27],[q*1.6,-17,36],1.21,frame);
      }
      m.joint([0,17,29],[0,-18,38],.72,0xc49556);
      m.joint([0,-18,38],[0,-23,39.4],1.5,ironTint,.05);
    }
    banner(-7, 4, 49);
    return;
  }
  if ("45WPTV".includes(k)) {
    if(k==="P" && contacts) yard(-17,-7,24,24);
    if(k==="P" && age>=1 && age<8){
      settlingBasins(m,age,high,wood);
      return;
    }
    const utility=age===3 || age===4 ? (x,y,w,d,h)=>ancientHall(m,age,x,y,0,w,d,h,wood) : age>=6 ? (x,y,w,d,h)=>merchantHall(m,age,x,y,0,w,d,h+(high ? 6 : 0),wood) : house;
    productionSite(m,b,utility,high,wood,wall,roof);
    return;
  }
  if (k === "y") {
    if (contacts) yard(0,0,59,47);
    else m.box(0, 0, -1, 64, 54, 2, 0x9a815d);
    for (const i of [-19, 19]) {
      for (const j of [-10, 10]) m.box(i, j, 0, 2, 2, 18, wood);
      const canvas = i>0 ? 0x67756d : 0xaa6c42;
      m.box(i,0,24,24,1,1,wood);
      for (const side of [-1,1]) {
        for (let j=0;j<6;j++) {
          const x=i-12+4*j;
          const tint=j%2 ? 0xd0b78c : canvas;
          m.quad([x,0,25],[x+4,0,25],[x+4,side*9,19.6],[x,side*9,19.6],tint);
          m.quad([x,side*9,19.6],[x+4,side*9,19.6],[x+4,side*17,17],[x,side*17,17],tint);
        }
        m.joint([i-12,side*16,16.6],[i+12,side*16,16.6],.66,wood);
        m.joint([i,side*10,13],[i+6,side*10,18],.64,wood);
        m.joint([i,side*10,13],[i-6,side*10,18],.64,wood);
      }
    }
    house(0, -20, 34, 12, 11);
    banner(-29, 5, 42);
    return;
  }
  if (k === "w" && age === 5 && contacts && workshopMesh) {
    if(high) yard(0,0,54,45);
    else yard(...entranceYard(b, age));
    // The Blender stack ends at the flue rim in art/workshop.py.
    if(b.work===100 && b.producing && !b.offline && !b.reviewing)
      m.vents?.push([...m.point([15,-10,44.15]),b.x,b.y]);
    const [points, faces] = workshopMesh;
    const projected = points.map((point) => m.point(point));
    const first = m.vertices.length;
    for (const [a, b, c, tint] of faces) m.face(projected[a], projected[b], projected[c], tint);
    encodeMasonry(m, first);
    if(b.craft?.cooperative)assemblyBench(m,age,wood);
    else if(high) feudalForge(m,b,m.stillBanners || b.offline ? 0 : t,wood);
    banner(24, 15, 39);
    return;
  }
  if (k==="E") {
    const handling=contacts && scale>=1.55 && activeTraining(b);
    const beat=handling?trainingBeat(m,b,t):null;
    stableYard(m,age>=8 ? ironTint : wood,roof,high,age,beat);
    if(handling) stallResident(m,-6.5,12,age,beat,"groom");
    if (contacts) yard(0,-8,56,26);
    banner(24,17,high ? 48 : 35);
    return;
  }
  if(k==="C" && age>=3) {
    if(contacts) yard(0,0,55,42);
    ironWorks(m,age,high,wood,roof,!b.offline);
    banner(24,14,38);
    return;
  }
  house(0,-5,k==="h" ? 36 : k==="b" ? 56 : 50,k==="b" ? 25 : 31,k==="h" ? 15 : 23,true);
  productionYard(m,k,wood,house);
  if (high) house(-21, 16, 19, 18, 19);
  banner(21, 13, high ? 54 : 39);
}

// Both batteries share the simulation's 65-unit firing height.
function siegeEmplacement(m,age,heavy){
  const steel=finish.steel+0x434b4b, edge=finish.steel+0x8a918b;
  const shell=age===13?0xc5d0cc:age>=12?0x7a8d92:age>=10?0x616751:0x464a45;
  m.round(0,0,23,12,3,steel,.9,12);
  m.round(0,0,26,10,2,edge,1,12);
  const rise=y=>34-y*.24;
  if(age<10){
    // Exposed winding drums and a steel bow on the first rotary mount.
    for(const q of [-1,1]){
      m.box(q*5,1,27,3,11,9,shell);
      m.round(q*5,1,36,3,1,edge,1,8);
      m.joint([q*5,1,33],[q*17,4,33],1.8,steel,1.2);
      m.joint([q*17,4,33],[q*22,9,32],1.2,edge,.67);
      m.joint([q*22,9,32],[0,16,30],.38,0xb69165);
      m.round(q*8,9,25,3,6,age===8?0x9e703c:steel,1,8);
      if(age===9)m.band(q*9,-5,25,5,13,12,steel,.71);
    }
  }else{
    const r=heavy?14:11;
    m.band(0,2,27,r*2,21,9,shell,.73,age===10?8:4);
    m.box(0,4,36,13,10,1.3,steel);
    for(const q of [-1,1]){
      if(age>=11)m.band(q*(r-2),0,28,6,22,9,age===11?steel:edge,.75);
      if(age>=12){
        m.box(q*7,5,36,4,9,3,shell);
        m.box(q*7,9.6,37,3,.56,1.35,finish.glass+0x284858);
      }
      if(age===13)m.joint([q*10,4,37],[q*5,-18,40],1.6,shell,.82);
    }
  }
  for(const q of [-1,1]){
    m.joint([q*2,15,rise(15)],[q*2,-20,rise(-20)],heavy?1.7:1.14,steel);
    if(heavy)m.joint([q*8,-2,30],[q*3,-16,37],1.46,edge);
  }
  m.joint([0,15,rise(15)+1],[0,-20,rise(-20)+1],.94,age<10?0xc99658:edge);
  m.joint([0,-20,rise(-20)+1],[0,-26,rise(-26)+1],1.87,steel,.08);
}

function aimDefense(m,id) {
  const shot=shotFor(id);
  if(shot) m.place(m.x,m.y,Math.atan2((shot[1][1]-shot[0][1])/.62,shot[1][0]-shot[0][0]),1,m.z);
  return shot;
}

// The deck height is the weapon pivot. Keep its world position stable through refits.
function defenseFrame(m,age,watch,armed,flag,wood) {
  const deck=watch ? 43 : 57, r=(watch ? 10 : 15)+(age===2 || age===7 || age===9 || age===11 ? 1 : 0);
  const early=age<3, lattice=early || watch && age<11;
  const metal=finish.steel+0x485256, edge=finish.steel+0x858b87;
  const skin=age===13 ? 0x0ed6d7cf : age===12 ? 0x0e91a3a8 : age>=10 ? 0x0e9b9a8d :
    age>=8 ? 0x0d8b5847 : 0x0ca59478;
  const frame=early || (age<8 && watch) ? wood : age<8 ? 0x0c9b8971 : metal;
  const pane=finish.glass+0x253d45;
  const width=r*2+(armed ? 5 : 1);
  m.box(0,0,-2,width+4,width+3,6,early ? wood : 0x0c777569);
  if(watch && age>=11) {
    // Keep the sight line through the mast open above a low receiver cabin.
    const height=age===11 ? 11 : age===12 ? 15 : 17;
    m.box(0,0,4,width,width-2,height,skin);
    m.box(0,0,height+4,width+2,width,2,metal);
    m.box(0,(width-2)/2,5,7,1.4,height-1,metal);
    for(let i=0;i<3;i++) m.box(-7,(width-2)/2,7+i*2,4,1,1,edge);
    for(const s of [-1,1]) {
      for(const d of [-1,1]) {
        m.joint([s*9,d*8,height+6],[s*3,d*3,42],1.5,metal);
        m.joint([s*9,d*8,height+6],[-s*5,d*5,32],.85,edge);
        m.joint([s*5,d*5,32],[s*3,-d*3,42],.85,edge);
      }
      if(age>=12) m.box(s*7,0,height+6,3,10,8,metal);
    }
    m.box(0,0,31,13,12,2,edge);
    m.box(0,0,41,10,10,2,metal);
    m.box(0,width/2,height+4,10,1,2,flag);
    return;
  }
  if(lattice) {
    const top=deck-13, bays=age>=9 ? 3 : 2;
    for(const s of [-1,1]) {
      for(const d of [-1,1])
        m.joint([s*r,d*r,3],[s*(r-4),d*(r-4),top],early ? 3 : 2,frame,1.5);
      for(let i=0;i<bays;i++) {
        const a=r-4*i/bays, b=r-4*(i+1)/bays;
        const z=3+i*(top-3)/bays, h=z+(top-3)/bays;
        for(const d of [-1,1]) {
          m.joint([d*a,s*a,z],[-d*b,s*b,h],.8,frame);
          m.joint([s*a,d*a,z],[s*b,-d*b,h],.8,frame);
        }
      }
    }
    if(age===2) {
      m.band(0,0,4,width,width,watch ? 10 : 19,0x0c99846b,.82);
      for(const s of [-1,1]) m.box(s*(r-2),0,top+2,2,width,8,0x916335);
    }
    if(age===7) m.box(0,0,4,width-4,width-4,12,skin);
    if(age>=8) m.box(0,0,4,12,10,6+(age-8)*2,skin);
    m.box(0,0,top,width,width,2,frame);
    m.box(0,0,top+2,width-3,width-3,6,early ? wood : skin);
    for(const x of [-1,1]) for(const y of [-1,1])
      m.box(x*(width/2-2),y*(width/2-2),top+8,2,2,5,frame);
  } else {
    const narrow=age>=12, shoulder=age>=10 ? 12 : 5;
    const w=narrow ? r+2 : 2*r-3;
    if(age<8) {
      m.band(0,0,3,width+5,width+5,age===7 ? 31 : 22,skin,.75);
      for(const s of [-1,1]) m.box(s*(r-1),0,deck-6,6,width,5,0x0caa987e);
    }
    if(age===9) {
      for(const s of [-1,1]) m.band(s*r,0,3,9,27,28,0x0e949184,.67);
      m.box(0,0,30,width+3,width,3,edge);
    }
    if(age===10 || age===11) {
      for(const s of [-1,1]) m.box(s*r,0,4,8,width-3,age===10 ? 29 : 19,skin);
      m.box(0,0,deck-16,width+5,width+4,4,metal);
    }
    m.box(0,0,4,width,width-1,shoulder,skin);
    m.box(0,0,4+shoulder,w,w,deck-17-shoulder,skin);
    for(const s of [-1,1]) {
      for(const d of [-1,1]) {
        m.joint([s*(width/2-2),d*(width/2-2),4],[s*w*.43,d*w*.43,deck-11],
          age===13 ? 3 : 4,age>=12 ? edge : skin,2);
      }
      if(narrow) {
        m.box(s*w*.5,0,13,3,8,deck-25,metal);
        m.box(s*(w*.5+1.6),0,17,.6,2,deck-33,0x83c3ca);
      }
    }
    m.box(0,width/2,4,8,1.2,shoulder,metal);
    for(let i=0;i<age-5;i++) m.box(0,w/2,shoulder+7+i*1.6,7,1,.75,metal);
    m.box(0,0,deck-13,width,width-1,5,skin);
    m.box(0,0,deck-8,width-2,width-3,5,age<9 ? 0x302b26 : pane);
    for(const s of [-1,1]) for(let j=-2;j<=2;j++) {
      m.box(j*(width-4)/4,s*(width-3)/2,deck-8,1.3,1,5,frame);
      m.box(s*(width-2)/2,j*(width-5)/4,deck-8,1,1.3,5,frame);
    }
    if(age===13) for(const s of [-1,1])
      m.joint([s*r,0,4],[s*(r+1),0,deck-10],4,skin,1.6);
  }
  m.box(0,0,deck-3,width+2,width+2,3,frame);
  m.box(0,width/2+1,deck-3,12,1,2.7,flag);
  if(armed) for(const s of [-1,1]) m.box(s*(width/2-1),0,deck,2,16,2,frame);
}

function signalArray(m,level,t) {
  const z=49+level*6, steel=finish.steel+0x505b5e;
  m.round(0,0,43,3,z-43,steel,.58,8);
  if(level===1) {
    m.round(0,0,z,3,4,steel,2);
    m.round(0,0,z+4,4,8,0xe99a43,.12);
  } else if(level===2) {
    for(const s of [-1,1]) {
      m.joint([0,0,z],[s*14,0,z+s*8],1.4,0xb75a32);
      m.joint([s*10,0,z+s*6],[s*14,0,z+s*8],1.6,0xd6c7a6);
    }
  } else if(level>=3) {
    const p=(x,h)=>[x*Math.cos(t),x*Math.sin(t),z+h];
    m.round(0,0,z-3,5,4,steel,1,10);
    for(const h of [1,5,9]) m.joint(p(-14,h),p(14,h),1.15,0xbfc6bf);
    for(let i=-12;i<=12;i+=4) m.joint(p(i,1),p(i,9),.73,steel);
    if(level===4) for(const s of [-1,1]) {
      m.joint([0,0,48],[s*19,0,53],1.5,steel);
      for(let i=0;i<4;i++) m.box(s*(9+4*i),0,54,3.7,12,1,finish.glass+0x305070);
    }
  }
}

function towerMount(m, tier, kick, wood) {
  const dark = 0x313b40,
    brass = 0xc08b43,
    light = 0x8af7fb;
  if (tier === 0) {
    for (const a of [-4, 0, 4]) for (const d of [-3, 2]) m.round(a, d, 57, 3, 5, 0x796c5c, 0.45);
    return;
  }
  m.round(0, 0, 57, 9, 5, tier < 4 ? wood : dark, 0.82);
  if (tier <= 3) {
    const span = tier === 1 ? 8 : 14;
    for (const side of [-1, 1]) {
      m.joint([5, 0, 65], [0, side * span, 65], 1.6, wood, 0.7);
      m.joint([0, side * span, 65], [-9, 0, 65], 0.4, 0xe1d0ae);
      if (tier === 3) {
        m.round(0, side * span, 60, 3, 5, dark, 1.35);
        m.round(0, side * span, 65, 3, 7, 0xff932d, 0.05);
      }
    }
    m.box(0, 0, 62, 21, 3, 3, wood);
    m.joint([-9, 0, 66], [15, 0, 66], 0.8, 0xe0bb78);
    m.joint([14, 0, 66], [18, 0, 66], 2, ironTint, 0.05);
    return;
  }
  m.box(-4, 0, 61, 16, 15, 9, ironTint);
  if (tier === 7) {
    for (const d of [-6, 0, 6])
      for (const h of [65, 71]) {
        m.joint([-9, d, h], [11, d, h + 6], 3, dark);
        m.joint([11, d, h + 6], [15, d, h + 7], 2.3, 0xdc7242, 0.05);
      }
    return;
  }
  if (tier >= 8) {
    m.joint([2, 0, 66], [24, 0, 66], 2, light);
    if (tier === 8)
      for (const a of [6, 13, 20]) {
        m.joint([a, 0, 66], [a + 3, 0, 66], 7 - a / 7, dark);
        m.joint([a + 3, 0, 66], [a + 4, 0, 66], 6 - a / 7, light);
      }
    else
      for (const d of [-4, 4]) {
        m.box(11 - kick, d, 63, 34, 4, 6, dark);
        for (const a of [8, 14, 20]) m.box(a - kick, d, 62, 2, 5, 8, brass);
      }
    return;
  }
  const barrel = tier === 4 ? brass : dark;
  for (const d of tier === 6 ? [-5, 5] : [0]) {
    const end = (tier === 4 ? 19 : 26) - kick,
      r = tier === 6 ? 1.7 : 3;
    m.joint([0, d, 66], [end, d, 69], r + 1, barrel, r);
    m.joint([end - 2, d, 69], [end + 1, d, 69], r + 0.6, barrel);
    m.joint([end + 1, d, 69], [end + 1.3, d, 69], r * 0.75, 0x171919);
  }
}

// Apply damage after assembly so imported buildings and procedural ones share
// the same fracture pattern, including their projected shadow geometry.
function damageStage(b) {
  if (b.work !== 100 || !(b.max > 0)) return 0;
  return b.hp <= 0 ? 4 : b.hp * 4 <= b.max ? 3 : b.hp * 2 <= b.max ? 2 : b.hp * 4 <= b.max * 3 ? 1 : 0;
}

// Normalized time from release to rest, with a smaller second arc.
function rubbleFlight(time) {
  const u=clamp(time,0,1);
  const t=u<.74 ? u/.74 : (u-.74)/.26;
  return (u<.74 ? 4 : .46)*t*(1-t);
}

// Leave a recognizable part of the building inside its original footprint.
function brokenEquipment(m,b,age,rise){
  const iron=finish.steel+0x494842, char=finish.wood+0x453629;
  if(b.kind==="w"){
    if(age<2){
      // Fold the hide screen over a snapped ridge pole.
      for(const x of [5,19])m.joint([x,-9,0],[x-3,-6,11*rise],1,char);
      m.quad([2,-6,11*rise],[16,-6,11*rise],[19,5,2],[8,2,4],finish.cloth+0x79513a);
      if(age===1)m.round(-13,12,1,4.2,5*rise,finish.copper+0x875842,.64,8);
    }else if(age<8){
      // A broken flue with an open throat and an uneven last course.
      const x=age<5?14:-14,y=age<5?-6:2;
      const rows=[3,4,5,5,6,7][age-2];
      for(let j=0;j<rows;j++)for(let k=0;k<8;k++){
        if(j===rows-1 && k>3)continue;
        const q=(k+.5*(j%2))*Math.PI/4;
        const point=a=>[x+4*Math.cos(a),y+4*Math.sin(a),rise*(1.4+2.4*j)];
        m.joint(point(q),point(q+Math.PI/4),1.46,age<4?0x866148:finish.stone+(k%2?0x874c38:0x675348));
      }
      if(age===4 || age>=6)for(let i=0;i<4;i++)
        m.box(-x,8+i*2,1+i*.4,8-i,1.7,1.3,0x985239);
    }else if(age<11){
      // A tilted drive wheel, hub and the surviving section of its belt.
      const r=age===8?7:5,x=-12;
      const point=a=>[x+r*Math.cos(a),10+2*Math.sin(a),rise*(r+2+r*Math.sin(a))];
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        m.joint(point(a),point(a+Math.PI/6),.89,iron);
        if(!(i%2))m.joint(point(a),[x,10,rise*(r+2)],.53,iron);
      }
      m.joint([x,10,rise*(r+2)],[x,17,rise*(r+1)],1.41,iron);
      if(age===10)m.box(13,8,2,7,8,6*rise,iron);
    }else{
      // One bay of the sawtooth roof has folded around its steel truss.
      for(const y of [-14,-6,2]){
        m.joint([-20,y,1],[-6,y,14*rise],.89,iron);
        m.joint([-6,y,14*rise],[-3,y,1],.81,iron);
      }
      m.quad([-20,-14,1],[-6,-14,14*rise],[-6,2,14*rise],[-20,2,1],
        age===13?finish.glass+0x253f4c:finish.steel+0x636d6e);
    }
  }else if(b.kind==="h" && b.level>=3){
    // Floors split along the stair core and slide in opposite directions.
    for(let j=0;j<Math.min(4,b.level-1);j++){
      const z=(4+j*3)*rise, shift=j%2?3:-3;
      for(const sign of [-1,1]){
        const x=sign*(19-j)+shift, edge=shift+sign*2;
        const tip=z+(sign*shift-1)*rise;
        m.quad([x,-12,z],[edge,-9,tip],[edge-sign*3,4,tip+2],[x,11-j,z-3],finish.stone+0x766e65);
        m.joint([x,-12,z],[x,11-j,z-3],.93,iron);
        m.joint([edge,-9,tip],[edge-sign*3,4,tip+2],.85,iron);
      }
    }
    if(b.level===6){
      // A sheared planting trough still carries soil and a few shrubs.
      m.box(-8,10,7*rise,17,5,3,0x979086);
      m.box(-8,10,10*rise,16,4,.85,0x4e3a2a);
      for(const x of [-14,-10,-7])m.round(x,10,10*rise,2,3,finish.foliage+0x465032,.5,7);
    }
  }else if(b.kind==="«"){
    // The pick arms fold over the roller bed when the roof gives way.
    for(const x of [8,20])m.joint([x,-12,2],[x,13,8*rise],1.2,iron);
    for(let j=0;j<7;j++)m.joint([8,-12+j*4,2+j*rise],[20,-12+j*4,2+j*rise],.85,iron);
    for(const y of b.improved?[-9,9]:[0]){
      const elbow=[5,y,15*rise], wrist=[17,y-4,9*rise];
      m.joint([-3,y,2],elbow,1.9,0x9e5728);
      m.joint(elbow,wrist,1.65,0xb47132);
      m.joint([5,y-2,15*rise],[5,y+2,15*rise],2.2,iron);
    }
  }else if(b.kind==="Q" || b.kind==="O"){
    m.joint([-22,12,2],[-16,8,16*rise],1.6,iron);
    m.joint([-16,8,16*rise],[9,12,3],2.2,b.kind==="Q"?0x9d7037:0x873f32);
  }
}

function wreckage(m, b, age, stage, fall) {
  const rand = siteRandom(b.x, b.y);
  const narrow = "123t".includes(b.kind);
  const radius = narrow ? 15 : b.kind === "v" ? 43 : 31;
  const wood = age < 2, steel = age >= 9;
  const floor=fieldGround();
  const fixed=m.vertices.length;
  // The footing and broken courses remain while loose dust settles.
  if (fall > .35) {
    placeBuilding(m,b);
    const w = narrow ? 10 : 22;
    const height = (fall-.35)/.65;
    m.band(0,0,-1,w*2,w*1.56,2*height,wood ? 0x493728 : finish.stone+0x675e50,.93);
    for (let j=0;j<11;j++) {
      const x = (j%6-2.5)*w*.35, y = j<6 ? -w*.65 : w*.59;
      const h = (3+6*(.5+.5*Math.sin(j*71+b.id)))*height;
      if (wood) m.joint([x,y,0],[x+j%4,y-2,h],1.7,finish.wood+0x3c2a20,.8);
      else {
        m.band(x,y,0,w*.34,4.5,h,finish.stone+(j%2?0x726755:0x8f8372),.78);
        if (steel) m.joint([x,y,0],[x+2,y,h*1.45],.45,0x493e34);
      }
    }
    for (const sign of [-1,1]) {
      m.joint([-w,sign*w*.55,1],[w*.72,-sign*w*.44,5*height],1.8,steel?finish.steel+0x3f4445:finish.wood+0x372920);
    }
    // Fold opposite roof sections against the broken wall returns.
    for(const side of [-1,1]){
      const point=(s,d)=>[side*w*(.14+s*.65),w*(d-.47+.15*side),
        height*(3.3+s*(side>0?5:2)+d*1.8)];
      const panel=age>=12 && side>0;
      const skin=wood?finish.wood+0x805130:panel?0x273d51:steel?finish.steel+0x485253:0x884631;
      for(let j=0;j<6;j++){
        const a=j/7, b=(j+.94)/7, end=.94-.11*((j*5)%3);
        m.quad(point(a,0),point(b,0),point(b,end),point(a,end),skin);
        m.joint(point(a,0),point(a,end),panel?.17:steel?.34:.51,
          panel?0x8c9ca3:steel?finish.steel+0x394349:finish.wood+0x462e20);
        if(panel) for(const d of [.22,.44,.66]) m.joint(point(a,d),point(b,d),.13,0x828d94);
      }
    }
  }
  // A few whole rafters break free and tumble before coming to rest.
  if(fall>0){
    placeBuilding(m,b);
    const span=narrow?6:13;
    for(let i=0;i<4;i++){
      const sign=i%2?1:-1;
      const u=clamp((Math.sqrt(fall)-.07*i)/(.82-.04*i),0,1);
      if(!u) continue;
      const angle=sign*(1-u)*1.42, dx=span*Math.cos(angle), dz=span*Math.sin(angle);
      const x=sign*span*(.22+.64*u), y=(i-1.5)*span*.61;
      const z=2+i*.67+Math.abs(dz)+span*(1-u*u)+2*rubbleFlight(u);
      m.joint([x-dx,y-2,z-dz],[x+dx,y+2,z+dz],1.6,
        steel?finish.steel+0x4c5254:finish.wood+0x553724,.77);
    }
  }
  if(fall>.42 && !wood){
    // Partial returns at the two rear corners, sheared off at different
    // heights. Bent uprights and a sagging lintel survive in steel frames.
    placeBuilding(m,b);
    const w=narrow?10:22, rise=(fall-.42)/.58;
    for(const sign of [-1,1]){
      const x=sign*w*.87, h=(sign>0?9:16)*rise;
      if(steel){
        m.joint([x,-w*.65,0],[x,-w*.65,h],2,finish.steel+0x414342);
        m.joint([x,-w*.65,h],[x*.23,-w*.4,h*.38],1.6,finish.steel+0x685044);
      }else{
        for(let j=0;j<3;j++){
          const height=h*(1-j*.33);
          m.box(x,-w*.64+4*j,0,3.5,4,height,finish.stone+(j%2?0x695948:0x7a7060));
          m.box(x+.4,-w*.64+4*j,height,3,2.6,rise,0x39332d);
        }
      }
    }
  }
  if(fall>.42 && b.work===100)brokenEquipment(m,b,age,(fall-.42)/.58);
  // Bring the ruins down onto the terrain as the supporting floor fails.
  // A raised terrace can be several metres above the downhill edge.
  if(fall>0){
    const v=m.vertices, settle=Math.min(1,fall*1.6);
    for(let i=fixed;i<v.length;i+=stride)
      v[i+2]+=settle*(floor(v[i],v[i+1])-m.z);
  }
  const count=narrow?3:8;
  const cleared=b.repairing && !fall ? clamp(b.hp/b.max,0,1) : 0;
  const pieces=fall>0?count*10:Math.ceil(count*stage*(1-cleared));
  for (let i = 0; i < pieces; i++) {
    const a = rand() * 6.283;
    const r = radius * (i < count * 4 ? .78 + rand() * .45 : rand() ** .7);
    const x = b.x + Math.cos(a) * r, y = b.y + .62 * Math.sin(a) * r;
    const h = 1 + rand() * (age >= 10 ? 4 : 3);
    // Consume the same random sequence before, during and after collapse.
    const spin=a+rand()*3;
    const release=.09+.36*((i*37)%53)/53;
    const u=i<count*stage ? 1 : clamp((Math.sqrt(fall)-release)/.54,0,1);
    const travel=1-(1-u)**2;
    const origin=(b.id%2?1:-1)*radius*.32;
    const px=b.x+origin*(1-travel)+(x-b.x)*travel, py=b.y+(y-b.y)*travel;
    const lift=(1-u)*(.24*radius)+rubbleFlight(u)*(h+radius*.22);
    m.place(px,py,spin+(1-u)*5,1,floor(px,py)+lift);
    if (wood || i % 5 === 0) {
      const length = 4 + rand() * 11;
      if(!u) continue;
      m.joint([-length * .5, 0, .4], [length * .5, 0, h], 1.6,
        steel ? 0x474e51 : finish.wood + (i % 2 ? 0x482f20 : 0x966541), .4);
    } else {
      if(!u) continue;
      m.band(0, 0, -.6, h * (steel ? 3 : 1.7), h * 1.4, h,
        finish.stone + [0x6d6253, 0x94897b, 0x544c45, 0x857869][i % 4], .62, 5);
    }
  }
}

// Ground pass 5 carries local coordinates and burn intensity. Follow the
// slope at every corner so the scar stays under the debris on uneven land.
function burnScar(shade,b,stage,fall,remaining){
  if(!shade || (stage<2 && !fall)) return;
  const size="123t".includes(b.kind)?23:b.kind==="v"?66:48;
  const strength=Math.max(stage===4?1:(stage-1)*.32,fall)*remaining;
  const offset=(b.id%2?1:-1)*size*.34*(1-fall);
  groundPatch(shade,b.x+offset,b.y,size*(.44+.56*strength),strength,5);
}

function groundPatch(shade,cx,cy,radius,strength,material){
  let previous;
  for(let j=-2;j<=2;j++){
    const row=[];
    for(let i=-2;i<=2;i++){
      const x=cx+radius*i/2, y=cy+.62*radius*j/2;
      row.push([x,y,relief(x,y),i/2,j/2,strength,material]);
      if(previous && i>-2){
        const k=i+2;
        shade.vertices.push(...previous[k-1],...previous[k],...row[k],...previous[k-1],...row[k],...row[k-1]);
      }
    }
    previous=row;
  }
}

function brokenStructure(m, b, age, t, shade, stage, fall = 0, remaining = 1) {
  if (fall < 1) {
    const first = m.vertices.length, v = m.vertices;
    // A falling roof no longer supports operating stacks or vents.
    const vents=m.vents?.length;
    edifice(m, b, age, t, shade);
    if(fall && vents!==undefined) m.vents.length=vents;
    placeBuilding(m,b);
    const base=m.z, floor=fall?fieldGround():null;
    const dir = b.id % 2 ? 1 : -1;
    const extent = b.kind === "v" ? 42 : "123t".includes(b.kind) ? 14 : 27;
    for (let i = first; i < v.length; i += stride) {
      const x = v[i] - b.x, y = (v[i+1] - b.y) / .62, z = Math.max(0, v[i+2] - base);
      const grain = Math.sin(2.4*x + y) * Math.cos(.7*y - z);
      const breach = clamp(.37 + (dir*x + .27*y) / extent + .07*grain, 0, 1);
      const load = breach * [.035, .26, .66, .66][stage-1];
      // Unsupported spans give way first. Both ends settle by the last frame.
      const delay=.36*(1-breach);
      const slide=clamp((fall-delay)/(1-delay),0,1);
      // The upper storey pitches away as its supports buckle.
      const pitch=Math.sin(Math.PI*slide)*clamp((z-6)/24,0,1);
      v[i]+=dir*z*.28*pitch;
      v[i+1]+=z*.09*pitch;
      const drop = load + (1-load) * slide;
      v[i] += dir * z * drop * (.17 + .025*grain);
      v[i+1] += z * drop * .07;
      v[i+2] -= z * drop;
      if(slide && z>0)v[i+2]+=slide*(floor(v[i],v[i+1])-base);
      const soot = (1 - .18*stage*breach) * (1 - .48*fall);
      // Negative red carries a fracture stage without changing material UVs.
      v[i+3] = -2 * stage - v[i+3] * soot;
      v[i+4] = 2*Math.round(breach*16) + v[i+4]*soot;
      v[i+5] *= soot;
    }
    // Open treatment bays and training lanes have no front wall to
    // expose. Their posts already deform with the damaged structure.
    if (stage >= 2 && b.kind!=="I" && b.kind!=="D") {
      m.place(b.x, b.y, 0, 1, base);
      const frame = age >= 9 ? finish.steel+0x4b5050 : finish.wood + 0x483022;
      for (let i = 0; i < 4; i++) {
        const x = dir * extent * (.23 + .16 * i);
        const h = extent * (1.08 - .13 * i) * (1 - fall);
        m.joint([x, extent*.68, 0], [x - dir*6, 0, h], age >= 9 ? .72 : 1.35, frame, .58);
      }
    }
  }
  burnScar(shade,b,stage,fall,remaining);
  const start=m.vertices.length;
  wreckage(m, b, age, stage, fall);
  if(remaining<1){
    const v=m.vertices;
    for(let i=start;i<v.length;i+=stride)
      v[i+2]-=(1-remaining)*16;
  }
}

// Keep the center of the threshold open. These low boundaries carry no
// collision and stay well below defensive walls at every zoom.
// Only a visible, completed home of the same player can close a side yard.
// The dividing return stays within the plot and never blocks the door.
function streetNeighbor(b,sites){
  return sites.some(other=>other.kind==="h" && other.id!==b.id && other.side===b.side &&
    other.work===100 && other.hp>0 && other.x>b.x && other.x-b.x<106 &&
    Math.abs(other.y-b.y)<43 && inSight(other.x,other.y));
}
function frontCourt(m,b,age,wood) {
  const material=localMaterial(b.x,b.y), plot=housePlot(m);
  const masonry=age>=3 && (material==="stone" || material==="clay" ||
    (material==="plain" && plot===1));
  const modern=age>=10;
  const post=modern?finish.steel+0x535c59:wood;
  const stone=material==="clay"?0x0da36245:0x0c898778;
  const y=b.level || b.improved?24:20;
  if(!b.level && !b.improved && age>=3 && streetNeighbor(b,state.sites)){
    const x=24;
    if(age>=10){
      // Narrow planted strip and a low retaining edge between modern plots.
      m.box(x,1,0,3,36,1.4,0x0e918c82);
      for(let j=0;j<8;j++){
        const h=3.1+.63*Math.sin(b.id+j);
        m.round(x,-14+4.1*j,1.3,2.24,h,0x485d32,.79,7);
      }
    }else if(masonry || age>=8){
      for(let i=0;i<4;i++){
        const v=15-i*9;
        m.box(x,v,-1,1.8,9,5,age>=8?0x0d874733:stone);
        m.box(x,v,4,2.3,8.9,.74,finish.stone+0xa3947d);
      }
    }else{
      for(const v of [-16,-4,8]) {
        m.box(x,v,-1,1,1,6.8,post);
        for(const z of [2,4.4]) m.box(x,v+6,z,.72,12,.74,post);
      }
    }
  }
  for(const sign of [-1,1]){
    if(sign<0 && !b.level && !b.improved) continue;
    const x=16*sign;
    if(masonry){
      m.box(x,y,-1,16,2.1,5,stone);
      m.box(x,y,4,17,2.6,.8,finish.stone+0xb3a995);
      for(const end of [-7,7]) m.box(x+end,y,0,2.7,2.7,6,stone);
    } else {
      for(const end of [-8,0,8]) m.box(x+end,y,0,1,1,5.4,post);
      for(const z of [1.7,4]) m.box(x,y,z,17,.7,.82,post);
      if(age<6) m.joint([x-8,y,1],[x,y,4],.44,wood);
    }
    if((plot===2 || material==="timber") && age<9) {
      for(let j=0;j<5;j++){
        const v=y-2-(j%3)*1.5, z=j<3?1:2.4;
        m.joint([x-4,v,z],[x+4,v,z],.87,wood);
        m.joint([x+4,v,z],[x+4.3,v,z],.72,0xb18e62);
      }
    } else if(modern || b.level===1){
      m.box(x,y-3,0,11,3,2.7,0x88857b);
      for(const u of [-4,0,4]) m.round(x+u,y-3,2.7,1.86,2.7,0x52603c,.52,6);
    }
  }
}

// A resident kneels outside the bed, bracing one arm on a raised knee.
// The other hand guides the tool through a short pull, lift and return.
function gardenKeeper(m,b,age,t,wood) {
  const phase=t*1.64+b.id*2.37;
  const work=clamp(1.5+2*Math.cos(phase*.27),0,1);
  const reach=work*(.5+.5*Math.cos(phase));
  const lift=work*Math.max(0,-Math.sin(phase));
  const skin=0xa86e49, boot=0x483127, hair=0x392921;
  const cloth=finish.cloth+(age<5?0x966339:age<9?0x81734b:0x426268);
  const legs=finish.cloth+0x49423a;
  const p=(x,y,z)=>[-22+x,30+y,z];
  const rod=(a,d,r,c,s=r)=>m.joint(p(...a),p(...d),r,c,s);
  rod([0,1,5],[3,1,1.5],1.7,legs,1.4);
  rod([3,1,1.5],[-2,1,1],1.25,legs,.92);
  rod([-2,1,1],[-3,1,.55],1,boot);
  rod([0,-1,5],[4,-1,6],1.7,legs,1.4);
  rod([4,-1,6],[4,-1,1],1.25,legs,.94);
  rod([4,-1,1],[6,-1,1],1,boot);
  const lean=2.2+reach*2, h=11.8-reach*1.6;
  rod([0,0,4],[lean*.45,0,7.6],2.31,cloth,1.94);
  rod([lean*.39,0,7.1],[lean,0,h],1.96,cloth,2.48);
  rod([lean,-1.92,h-.52],[lean,1.92,h-.52],1.1,cloth);
  rod([lean,0,h],[lean+1,0,h+1.37],.96,skin);
  m.band(...p(lean+1,0,h+.69),2.62,2.34,2.24,skin,1.17,8);
  m.round(...p(lean+.66,0,h+2.31),1.65,1.36,hair,.82,8);
  if(age>=3) {
    const hat=age<9?0xc49b5c:0x918569;
    m.round(...p(lean+1,0,h+3.1),2.98,.36,hat,1,10);
    m.round(...p(lean+.65,0,h+3.5),1.88,1.38,hat,.7,9);
  }
  rod([lean,-2,h],[2,-2,8],1.28,cloth,.96);
  rod([2,-2,8],[4,-1,6.8],.94,skin,.68);
  const grip=[6+reach*2,0,4.6+lift*2];
  rod([lean,2,h],[lean+1,2.7,7+lift],1.26,cloth,.96);
  rod([lean+1,2.7,7+lift],grip,.95,skin,.7);
  const tip=[grip[0]+2,-3,grip[2]-3];
  rod([grip[0]-.5,.7,grip[2]+.7],tip,.38,wood);
  rod(tip,[tip[0]+.8,-3,tip[2]-.5],.71,age<3?0x776657:0x62605a,.24);
  // Shallow woven basket with a bent handle.
  m.round(-9,30,0,2.8,3,0x926239,1.18,9);
  m.round(-9,30,3,3,.48,0xc69759,1,9);
  m.round(-9,30,3.48,2.52,.08,0x543722,1,9);
  for(const [x,y] of [[-10,30],[-8.5,29],[-8,31]])
    m.round(x,y,3.5,.88,1.12,0x82894a,.58,7);
  for(const s of [-1,1]) rod([13+s*2.6,0,3],[13,0,6],.26,wood);
}

// Residents are local to a plot. They use its axes and have no simulation
// identity, team colours, path or selection circle.
function stallResident(m,x,y,age,phase,role,walk=0,stridePhase=0,load=0){
  const cook=role==="cook", seller=cook || role==="seller", reader=role==="reader", scholar=role==="scholar";
  const facing=seller || scholar?1:-1, reach=.5+.5*Math.sin(phase);
  const nod=clamp(1.9*Math.sin(phase*.46)-.6,0,1);
  const skin=seller?0xa36a48:0xbe8760, boots=0x403226;
  const archer=role==="archer", groom=role==="groom", recruit=archer || role==="drill";
  const coat=finish.cloth+(scholar?(age>=9?0xd2cfbc:age>=3?0x476572:0x9c734c):recruit?(age>=9?0x505945:age>=5?0x784235:0x976749):seller?(age>=10?0x4e655f:0x984f35):
    reader?(age>=9?0x444846:0x826747):0x878350);
  const leg=finish.cloth+(age>=9?0x3b4242:0x5c4934);
  const p=(a,d,h)=>[x+facing*a,y+facing*d,h];
  const rod=(a,b,w,tint,tip=w)=>m.joint(p(...a),p(...b),w*.61,tint,tip*.61);
  const lean=reader?.32*nod:reach*1.45*(1-walk)+.44*walk;
  const shoulder=12.3-.6*lean;
  for(const s of [-1,1]){
    const foot=s*(.91*(1-walk)+2.42*walk*Math.sin(stridePhase));
    const lift=walk*Math.max(0,s*Math.cos(stridePhase));
    const knee=[s*1.2,foot*.55+.65+lift,3.6+.5*lift];
    rod([s,0,6.9],knee,1.65,leg,1.35);
    rod(knee,[s*1.38,foot,.63+lift],1.35,leg,.92);
    rod([s*1.38,foot-.38,.62+lift],[s*1.38,foot+1.27,.58+lift],1.18,boots,.97);
  }
  if(age<9) m.band(x,y,4,5,3.6,4,coat,.72,8);
  m.band(x,y,6.5,3.9,3,2.3,coat,.92,8);
  // An oval rib cage leans with the working arm. Taper the collar to the neck.
  const ring=(i,w,d,z,bend)=>p(w*Math.cos(i*Math.PI/4),bend+d*Math.sin(i*Math.PI/4),z);
  for(let i=0;i<8;i++){
    const waist=j=>ring(j,1.9,1.45,8,0);
    const chest=j=>ring(j,2.38,1.6,shoulder-.46,lean);
    const collar=j=>ring(j,1.04,.93,shoulder+.69,lean+.18);
    m.quad(waist(i),waist(i+1),chest(i+1),chest(i),coat);
    m.quad(chest(i),chest(i+1),collar(i+1),collar(i),coat);
  }
  rod([-1.88,lean,shoulder-.4],[1.88,lean,shoulder-.4],1.44,coat);
  m.band(x,y,8,4,3.5,.64,boots,1,8);
  if(seller){
    const apron=finish.cloth+0xcab68b;
    m.quad(p(-1.96,1.98,4.8),p(1.96,1.98,4.8),p(1.45,lean+2,shoulder),p(-1.45,lean+2,shoulder),apron);
  }
  const head=lean+.47+.45*nod;
  rod([0,lean,shoulder],[0,head,shoulder+1.74],1.38,skin);
  m.band(...p(0,head,shoulder+1.17),2.4,2.46,2.3,skin,1.19,8);
  m.round(...p(0,head-.36,shoulder+2.68),1.65,1.44,0x3b2b22,.66,8);
  rod([0,head+1.2,shoulder+2.5],[0,head+1.64,shoulder+2.12],.58,skin,.27);
  if(recruit || seller || age===9){
    const cap=recruit?(age>=9?0x40493e:age>=3?0x686665:0x61402c):age<5?0xc2a681:age<9?0x725037:0x49443a;
    m.round(...p(0,head,shoulder+3.66),age<9?2.34:1.82,.46,cap,1,9);
    m.round(...p(0,head,shoulder+4),1.68,1.04,cap,.58,8);
  }
  // Both palms follow a rigid practice staff or the stock of a training rifle.
  const rifle=age>=8, angle=(rifle?-.65:1.28)*(1-reach);
  const weapon=d=>[1.35-.24*d,lean+2.1+d*Math.cos(angle),shoulder-2+reach*1.8+d*Math.sin(angle)];
  const drillGrip=s=>weapon(s<0?4.2:0);
  const draw=clamp((reach-.1)*1.35,0,1);
  const bow=[-1,4.8+draw,10.4+2*draw], string=[1,2.9-1.2*draw,10.4+2*draw];
  if(archer){
    for(const sign of [-1,1]){
      const bend=[-1,bow[1]-.55,bow[2]+sign*4.1];
      const tip=[-1,bow[1]-1.9,bow[2]+sign*7.2];
      rod(bow,bend,.61,0xb97c41,.47);
      rod(bend,tip,.47,0xca9457,.21);
      rod(tip,string,.14,0xe0c89a);
    }
  }else if(recruit){
    const stock=age>=11?0x383f41:0x815635;
    rod(weapon(-2),weapon(rifle?5:12),rifle?1.03:.66,stock,.58);
    if(rifle){
      rod(weapon(4),weapon(age>=11?8:11),.55,0x343737);
      rod(weapon(-2),weapon(1),1.38,stock,.83);
    }
  }
  for(const s of [-1,1]){
    const grip=scholar?(s<0?[-2.5,3.8,8.7]:[.7+1.6*Math.sin(phase*2),4.4+.65*Math.cos(phase),9.25+.43*nod]):
      groom?[s*1.65,4.5+.58*Math.cos(phase),s>0?13.7+1.2*Math.sin(phase):12.1]:
      archer?(s<0?bow:string):recruit?drillGrip(s):cook && s>0?[1.1+1.21*Math.cos(phase),4.17+.73*Math.sin(phase),10.9+.44*Math.sin(phase)]:
      reader?[s*1.5,2.7,8.3+nod]:
      s<0?[-2.45,2.25,7.2]:[1.3+1.75*Math.cos(phase),3.25+2.49*reach,10.7+Math.max(0,Math.cos(phase))*1.62];
    if(walk && s>0){
      const swing=[2.68,1-2*Math.sin(stridePhase),7.2];
      for(let i=0;i<3;i++) grip[i]+=walk*(swing[i]-grip[i]);
    }
    const elbow=groom?[s*2.7,2.5,grip[2]-1.9]:archer && s>0?[3.5,1-draw,10.3+2*draw]:
      [s*2.9,1.55+lean,9.4];
    rod([s*2,lean,shoulder],elbow,1.41,coat,1.1);
    rod(elbow,grip,1.05,age>=9?coat:skin,.71);
    m.round(...p(...grip),.65,1.05,skin,.77,6);
    if(scholar && s>0 && age<3){
      m.band(...p(grip[0],grip[1],grip[2]-.64),1.4,1.15,1,0x665b4b,.55,6);
    }else if(scholar && s>0 && age<11){
      rod([grip[0]+.8,grip[1]-.7,grip[2]+2.2],[grip[0]-.35,grip[1]+.4,8.36],.35,0x553926,.16);
    }else if(groom && s>0){
      rod([grip[0],grip[1],grip[2]-.95],[grip[0],grip[1],grip[2]+.95],1.12,0xb48a51);
    }else if(cook && s>0){
      rod([grip[0],grip[1],grip[2]+.72],[grip[0]*.67,6+.87*Math.sin(phase),8.2],.35,0x9c7443);
    }else if(seller && s>0){
      const f=clamp(4*Math.cos(phase),0,1);
      if(f) m.round(...p(grip[0],grip[1],grip[2]-.24),.94*f,1.4*f,0xad572a,.75,7);
    }
  }
  if(!seller && !reader && !recruit && !groom && !scholar){
    const bag=age>=10?0x846d4b:0x996338;
    m.band(...p(-3.5,2.25,2.7),4.6,3.4,3.1,bag,1.14,age>=10?4:9);
    if(load>0) for(let i=0;i<4;i++)
      m.round(...p(-3.5+1.1*Math.cos(i*1.57),2.25+.85*Math.sin(i*1.57),4.5+load),
        .85,1.32,[0xad572a,0x9a963b,0xd5a446,0x923721][i],.72,7);
    for(const s of [-1,1]) rod([-3.5+s*2,2.25,5.8],[-2.45,2.25,7.2],.32,boots);
  }
}

// A slate-grey pigeon walks along the paving, stopping to peck.
function courtBird(m,x,y,t,dir){
  const step=Math.sin(t*4), walk=Math.max(0,Math.sin(t)), peck=Math.max(0,-Math.sin(t))**3;
  const z=1.46+.29*walk*Math.abs(step);
  const neck=[x+dir*1.68,y,z+1.42-2.23*peck];
  for(const s of [-1,1]){
    m.joint([x,y+s*.54,z],[x+s*walk*step,y+s*.54,.48*walk*Math.max(0,s*Math.cos(t*4))],.22,0x925445);
    m.joint([x+dir*.45,y+s*.64,z+.63],[x-dir*2.63,y+s*.59,z+.74],.85,0x7f8787,.26);
  }
  m.band(x,y,z-.37,3.12,2.15,1.66,0x656e71,.65,8);
  m.joint([x-dir*3.25,y,z+.86],[x+dir*.86,y,z+.5],.46,0x39424a,1.14);
  m.joint([x+dir*.63,y,z+.46],neck,1.02,0x3b5553,.71);
  m.round(...neck,.83,1.41,0x424b56,.72,7);
  m.round(neck[0]+dir*.23,y+.67,neck[2]+.66,.18,.31,0xe6b670,1,5);
  m.joint([neck[0],y,neck[2]+.5],[neck[0]+dir*1.38,y,neck[2]-.14],.39,0xb89e76,.06);
}

function yardWeather(b){
  const front=state.info.weather?.[0];
  const outside=front?weatherAge(front,b.x):-1;
  const storm=outside>=0 && outside<front.duration && ["Rain","Snow"].includes(front.kind);
  const open=!front || sunlight(state.time+state.phase/10)>-.38;
  return {storm,open};
}

// Stop to browse at each end. Turn on the spot before taking two steps.
function marketVisitor(m,b,age,phase){
  const cycle=phase/12-Math.floor(phase/12);
  const u=(cycle*2)%1, inbound=cycle>=.5;
  const smooth=v=>v*v*(3-2*v);
  const travel=smooth(clamp((u-.34)/.58,0,1));
  const turn=smooth(clamp((u-.12)/.22,0,1));
  const yaw=Math.PI*((inbound?1:0)+turn);
  const [x,y,z]=m.point([-14,20+10*(inbound?1-travel:travel),0]);
  m.place(x,y,-.53+yaw,1,z);
  const walk=smooth(clamp(Math.min(u-.12,1-u)*10,0,1));
  // Fill the basket at the counter, empty it at the far end of the lane.
  const transfer=smooth(clamp(u/.12,0,1));
  stallResident(m,0,0,age,phase+.74,"buyer",walk,travel*2*Math.PI,inbound?1-transfer:transfer);
  placeBuilding(m,b);
}

// A removable trestle closes the work lane during a retrofit.
function yardBarrier(m,b,age){
  if(classicBuildings || !inSight(b.x,b.y)) return;
  placeBuilding(m,b);
  const y=b.kind==="w" && age>=5?37:26;
  const timber=finish.wood+0x906136;
  for(const x of [-9,9]){
    for(const s of [-1,1]) m.joint([x,y+3*s,0],[x,y,8],.84,timber);
    m.joint([x,y-2,3],[x,y+2,3],.55,timber);
  }
  m.box(0,y,6,25,1.5,3,age>=9?0xe2ad47:timber);
  if(age>=9) for(let x=-11;x<11;x+=5)
    m.quad([x,y+.8,6],[x+2,y+.8,6],[x+4,y+.8,9],[x+2,y+.8,9],0x363632);
}

// The national project, flood investigation and Study Hall can run together.
// A preferred desk in the Research window alone does not mean it is staffed.
function researchActive(b){
  if(classicBuildings || b.side || b.work!==100 || b.hp<=0 || b.offline || damageStage(b) ||
     !inSight(b.x,b.y)) return false;
  const study=state.study, hall=study?.academy;
  if(b.kind==="w") return study?.desk===b.id && study.stage==="Working" && study.working && study.remaining>0;
  if(b.kind==="m") return hall?.state?.hall===b.id && hall.attending && hall.state.remaining>0;
  const project=state.info.program?.project;
  return project?.center===b.id && project.remaining>0;
}

function researchDesk(m,b,age,time){
  if(!researchActive(b)) return;
  placeBuilding(m,b);
  const phase=trainingBeat(m,b,time)*.82;
  const field=b.kind==="w" || b.kind==="m";
  const x=b.kind==="w"?-17:b.kind==="Z"?12:b.kind==="I"?6:-13;
  const y=field || b.kind==="I"?32:29;
  const frame=age>=9?finish.steel+0x495354:finish.wood+0x795236;
  const box=(u,v,z,w,d,h,c)=>m.box(x+u,y+v,z,w,d,h,c);
  if(age<3){
    for(const s of [-1,1])m.round(x+s*5,y,0,2.6,7.3,frame,.86,8);
  }else for(const s of [-1,1]){
    for(const q of [-1,1])box(6*s,2*q,0,.95,1,7.5,frame);
    box(6*s,0,2,1,5,.86,frame);
  }
  box(0,0,7.3,15,6,.78,frame);
  const sheet=age<2?0xb48b57:age<4?0xc29564:0xddd0ad;
  box(0,0,8.08,7,4,.24,sheet);
  if(field){
    // The assigned Citizen already has a world model. Show their work on the table.
    const progress=b.kind==="w"?1-state.study.remaining/state.study.total:
      1-state.study.academy.state.remaining/state.study.academy.total;
    if(b.kind==="w"){
      for(const s of [-1,1])box(4*s,0,8.32,1.4,3,1.6,0x817569);
      for(const q of [-1,1])box(0,q,9.48,9,.48,.44,frame);
      for(let j=0;j<Math.floor(progress*9);j++)box(j-4,0,9.92,.89,3.6,.55,0xbc8c53);
    }else{
      for(let j=0;j<Math.floor(progress*7);j++)box(-3+j,0,8.32,.46,2.6,.18,0x705036);
    }
    if(age<3){
      for(const s of [-1,1])m.round(x+5.9*s,y,8.1,.91,1.5,0x75634a,.51,6);
      return;
    }
    // A loose corner lifts off the stack, hinged to its bound edge.
    const page=(u,v)=>[x-6+u,y+v,8.1+u*(.26+.18*Math.sin(phase))];
    m.quad(page(0,-2),page(2,-2),page(2,2),page(0,2),sheet);
    box(-6,0,8.1,.42,4.4,.42,frame);
    return;
  }
  stallResident(m,x,y-5,age,phase,"scholar");
  if(age<3){
    // A hide mat and chipped samples for the Teaching Hearth and Craft Circle.
    for(let j=0;j<5;j++)m.band(x+4.8+j%2*1.4,y-1.7+j*.85,8.1,1.6,1.1,.84,
      j%2?0x4d4740:0x867463,.38,5);
    m.joint([x-2,y,8.7],[x+2,y+.5,8.7],.57,0xc8a169,.32);
    return;
  }
  if(age>=11){
    box(0,2,8,1,1,3.5,frame);
    box(0,2,10,8,.65,5,frame);
    box(0,2.35,10.45,7,.1,4,0x204048);
    for(let i=0;i<9;i++){
      const h=1.5+Math.sin(phase+i*.85);
      box(-2.8+i*.7,2.47,10.8,.4,.13,h,0x86c7b3);
    }
  }else{
    for(let i=-1;i<=1;i++)box(-.7,i,8.32,4,.19,.06,0x70513c);
    if(age>=5)for(const s of [-1,1])m.round(x+3.4*s,y,8.35,.53,1.1,0x9a744e,1,7);
  }
  if(age>=6 && b.kind!=="¶"){
    for(const u of [4.6,6.2]){
      m.round(x+u,y,8.1,.78,2.1,finish.glass+0x638b87,.65,8);
      m.round(x+u,y,10.2,.36,1.2,finish.glass+0x94aba6,1,7);
    }
  }else{
    for(let i=0;i<3;i++)box(5.4,0,8.1+i*.66,2.8,3.4,.62,i===1?0xb29363:0x754537);
  }
}

function activeTraining(b){
  return !classicBuildings && !b.side && b.producing && b.work===100 && !b.offline &&
    !b.reviewing && b.hp>0 && !damageStage(b) && inSight(b.x,b.y);
}

function trainingBeat(m,b,time){
  return (m.stillBanners || quietFire()?0:time)*2.35+b.id*.71;
}

function musterDrill(m,b,age,time){
  if(!activeTraining(b)) return;
  placeBuilding(m,b);
  const beat=trainingBeat(m,b,time);
  if(b.kind==="D"){
    // Stand on the approach side of the firing line, clear of the covered bays.
    const modern=age>=9;
    for(let i=0;i<(b.improved || b.level>0?2:1);i++){
      stallResident(m,(modern?-22:-23)+13*i,18,age,beat*.74+i*1.7,modern?"drill":"archer");
    }
    return;
  }
  for(const x of [-7,7]){
    const phase=beat+x*.032;
    const [u,v,z]=m.point([x,31,0]);
    m.place(u,v,Math.PI-.81,1,z);
    stallResident(m,0,0,age,phase,"drill");
    placeBuilding(m,b);
  }
}

function squareLife(m,b,age,time){
  if(classicBuildings || age<1 || b.hp<=0 || b.work!==100 || b.offline || b.repairing ||
     damageStage(b) || !inSight(b.x,b.y)) return;
  const market=b.kind==="y";
  if(!market && (b.kind!=="v" || age<4)) return;
  placeBuilding(m,b);
  const clock=m.stillBanners || quietFire()?0:time;
  const phase=clock*1.16+b.id*2.37;
  const {storm,open}=yardWeather(b);
  const wood=finish.wood+0x795236, metal=finish.steel+0x525b59;
  if(market){
    if(!open) return;
    // Face along the counters so the awnings leave both hands visible.
    const serve=(x,y,role)=>{
      const [u,v,z]=m.point([x,y,0]);
      m.place(u,v,-.53-Math.PI/2,1,z);
      stallResident(m,0,0,age,phase+(role==="cook"?1.54:0),role);
      placeBuilding(m,b);
    };
    serve(-32,12,"seller");
    serve(19,21,"cook");
    for(const s of [-1,1]){
      const x=19*s;
      for(let j=-1;j<=1;j++){
        const z=age>=9?8.21:9.59;
        for(let i=0;i<5;i++) m.round(x+j*6+1.26*Math.cos(i*2.4),12+1.24*Math.sin(i*2.4),
          z+(i%2)*.28,.81,1.23,[0xa34c31,0xc89949,0x798449][j+1],.69,6);
      }
    }
    if(!storm) marketVisitor(m,b,age,phase);
    // Steam rises from a small food counter on the open side.
    const body=age<6?0x8c5138:age<10?0x403b31:metal;
    m.box(25,21,0,7,6,5,age<9?wood:metal);
    m.round(25,21,5,2.12,2.8,body,1.26,9);
    m.round(25,21,7.8,2.75,.48,body,1,9);
    m.round(25,21,8.28,2.3,.11,0x553a25,1,9);
    for(const s of [-1,1]) m.joint([25+s*2,21,7],[25+s*3.53,21,7.5],.61,body);
    m.vents?.push([...m.point([25,21,8.5]),b.x,b.y,"steam"]);
  }else{
    const frame=age>=9?metal:wood, face=age>=12?finish.glass+0x396067:age<5?0xb2a080:0x574939;
    for(const x of [12,24]) m.box(x,29,0,1,1,14,frame);
    m.box(18,29,6,13,1,8,face);
    m.box(18,29,14,15,2.4,.74,frame);
    if(age>=5 && age<12){
      for(const x of [15,20]) m.box(x,29.6,8,3.9,.32,x===15?4:5,0xcab68e);
    }else for(let i=0;i<4;i++) m.box(18-i%2,29.6,8+i*1.38,9-i%2*2,.29,.36,age<5?0x655547:0x94b5ae);
    if(open && !storm) stallResident(m,17,34,age,phase,"reader");
  }
  if(open && !storm){
    const x=market?10:-14, y=28;
    for(const s of [-1,1]) courtBird(m,x+s*3.7+1.28*Math.cos(phase+s),y+s*1.74,phase+s,s);
  }
}

// A scratching hen with a raised fan of tail feathers and two following chicks.
function farmFlock(m,t){
  const step=Math.sin(t*5), scratch=Math.max(0,-Math.cos(t))**4;
  const x=17+3*Math.sin(t*.5), y=30;
  const neck=[x-2.15-scratch,y,3.94-3.32*scratch];
  for(const s of [-1,1]){
    const foot=[x+s*.66*step,y+s*.59,.54*Math.max(0,s*Math.cos(t*5))];
    m.joint([x,y+s*.5,2],foot,.21,0xae743b);
    m.joint(foot,[foot[0]-1,foot[1],foot[2]],.18,0xae743b,.06);
    m.joint([x-.59,y+s*.95,2.48],[x+2.57,y+s*.65,2.62],1.18,0x934827,.24);
  }
  for(let i=0;i<4;i++)
    m.joint([x+1,y,2.34],[x+3.88-i*.41,y,3+i*.76],.84,i%2?0x393c32:0x272c28,.21);
  m.band(x,y,1.05,4.76,3.2,2.63,0x763b24,.65,9);
  m.joint([x-1,y,2.35],neck,1.42,0xc08242,.83);
  m.round(...neck,.96,1.52,0xad652b,.75,8);
  m.joint([neck[0],y,neck[2]+1.44],[neck[0]+.61,y,neck[2]+2],.54,0xa32519,.3);
  m.joint(neck,[neck[0]-1.54,y,.16+neck[2]*(1-scratch)],.48,0xe2ad53,.05);
  for(const s of [-1,1]){
    const cx=x+5.4+s*1.39+Math.sin(t+s), cy=y+s*1.72;
    const z=.52+.34*Math.abs(Math.sin(t*4+s));
    m.round(cx,cy,z,.94,1.37,0xd4a24c,.67,7);
    m.round(cx-.69,cy,z+.87,.67,1.06,0xe5be72,.73,7);
    m.joint([cx-.9,cy,z+1.27],[cx-1.85,cy,z+1],.24,0xcd7735,.05);
    for(const d of [-1,1]) m.joint([cx,cy+d*.28,z],[cx+d*.38,cy+d*.28,0],.12,0x91532c);
  }
}

// Small moving objects stay out of the retained architecture buffers.
function household(m,b,age,t) {
  const wood = finish.wood+0x765039, rope = 0x493427;
  placeBuilding(m,b);
  if(m.stillBanners || quietFire()) t=0;
  const sway = Math.sin(t*1.46+b.id);
  const {storm,open}=yardWeather(b);
  const outside=open && !storm && !b.offline && !b.repairing && !damageStage(b) && inSight(b.x,b.y);
  if(b.kind==="f" && !b.goats && outside && age>=2 && !classicBuildings)
    farmFlock(m,t*1.8+b.id);
  // Pairs of sparrows forage at the edge of a farm, away from the entrance.
  if (b.kind==="f" && !b.goats && outside && age>0 && (age<2 || classicBuildings)) {
    for (const i of [0,1]) {
      const phase=t*3+b.id+i*2.4;
      const hop=Math.max(0,Math.cos(phase))**8;
      const peck=Math.max(0,-Math.cos(phase))**4;
      const x=15+7*i+1.7*Math.sin(phase*.5), y=27+i*3, z=.65+hop;
      const dir=i?-1:1;
      m.round(x,y,z,1.36,1.63,0x6a503a,.54,6);
      m.joint([x,y,z+.7],[x-2.8*dir,y,z+1.26],.67,0x40352d,.21);
      const head=[x+1.22*dir,y,z+1.82-1.69*peck];
      m.round(...head,.71,1.04,0x493a31,.65,6);
      m.joint(head,[x+2.45*dir,y,head[2]-.54*peck],.28,0xb99653,.04);
      for(const d of [-1,1]) m.joint([x,y+d*.44,z],[x+.22,y+d*.44,hop],.12,rope);
    }
  }
  if(b.kind==="h" && age>0 && !classicBuildings) frontCourt(m,b,age,wood);
  if (b.kind === "h" && !b.improved && !b.level && age>0) {
    // A narrow kitchen garden beyond the wash line. Keep the doorway clear.
    const bed=age>=9 ? 0x79746b : wood;
    m.box(-15,25,0,18,6,1.1,0x51382a);
    for(const s of [-1,1]) m.box(-15,25+3*s,0,18,.63,1.55,bed);
    for(let j=0;j<6;j++){
      const x=-22.5+j*3, y=25+Math.sin(j+b.id);
      m.round(x,y,1,1.32,1.36,j%2?0x58723c:0x727b43,.54,6);
      m.joint([x,y,1],[x+sway*.38,y+.54,3.4],.62,0x899559,.17);
    }
    if(outside && scale>=1.65 && b.id%3!==0)
      gardenKeeper(m,b,age,t,wood);
    const plot=housePlot(m);
    if(plot===1 || age>=10){
      // Slatted shade over a seat, with metal uprights on later terraces.
      const pole=age>=10?finish.steel+0x43504c:wood;
      for(const x of [-22,-9]) {
        for(const y of [13,20]) m.box(x,y,0,.9,.9,11,pole);
        m.box(x,16.5,10.5,1,9,1,pole);
      }
      for(let j=0;j<6;j++) m.box(-15.5,12.5+j*1.6,11.5,16,1.05,.7,age>=10?0xabb4ad:wood);
      m.box(-15.5,16,0,11,3,2.8,wood);
      return;
    }
    if(plot===2){
      for(const x of [-21,-15]) {
        m.round(x,17,0,2.5,5,age>=5?wood:0x996141,1,9);
        m.round(x,17,5,2.6,.6,0x4e3c2c,1,9);
        m.round(x,17,5.6,2,.12,0x455658,1,9);
      }
      return;
    }
    for (const x of [-24,-6]) m.box(x,19,0,.92,.92,10,wood);
    m.joint([-24,19,9],[-6,19,9],.23,rope);
    for (let j=0;j<3;j++) {
      const x=-23+5.6*j, y=19+sway*(.78+.16*j);
      m.quad([x,19,9],[x+4,19,9],[x+4,y,4+j],[x,y+.53,4+j],[0xb7ad8f,0x906549,0x76807c][j]);
    }
  } else if (b.kind === "y" && age===5 && classicBuildings) {
    for (const side of [-1,1]) {
      const x=19*side;
      m.box(x,11,1,19,7,5,wood);
      for (let j=-1;j<=1;j++) {
        m.round(x+j*6,11,6,2.3,2.76,0x976536,1.14,7);
        m.round(x+j*6,11,8.56,2.45,1.84,[0x963e23,0xc99843,0x677337][j+1],.37,7);
      }
      for (let j=0;j<6;j++) {
        const a=x-12+j*4;
        m.quad([a,17,17],[a+4,17,17],[a+4,17.6+sway*.48,14],[a,17.6+sway*.48,14],
          j%2 ? 0xd4bc8c : side<0 ? 0x86432b : 0x4d6258);
      }
    }
    // A two-wheeled handcart and stacked sacks between the stalls.
    m.box(0,3,3,9,14,2,wood);
    for (const s of [-1,1]) {
      m.box(s*4,3,5,1,14,3,wood);
      m.joint([s*3,8,4],[s*3,22,1],.54,wood);
      for (let j=0;j<10;j++) {
        const rim = n=>[s*5,3+3.72*Math.cos(n*.62832),4.6+3.72*Math.sin(n*.62832)];
        m.joint(rim(j),rim(j+1),.51,rope);
        if (j%2===0) m.joint([s*5,3,4.6],rim(j),.33,wood);
      }
      m.round(0,3+s*3,5,3.45,5,0xb5986b,.44,7);
    }
  } else if (b.kind === "f" && !b.side && state.info.foodYear?.seed) {
    // Set seed grain apart from the standing crop, behind the goat pen.
    for (const x of [-11,-3,5]) {
      m.round(x,-28,0,3.7,5,0x91714b,1.09,9);
      m.round(x,-28,5,4,1.4,0xc5a365,.86,9);
      m.round(x,-28,6,3.1,.72,0xd2ad62,.58,8);
    }
  }
}

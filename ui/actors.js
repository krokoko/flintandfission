// Blender evaluates the armature offline. The three mesh sizes share clip timing.
const citizenRig = location.hash === "#procedural" ? null : /* citizen poses */ null;
const workerJobs = {
  "Cutting timber": ["chop", "Axe", "timber"],
  Hunting: ["chop", "Axe", "food"],
  "Gathering food": ["gather", null, "food"],
  "Mining gold": ["mine", "Pick", "gold"],
  "Mining iron": ["mine", "Pick", "ore"],
  "Quarrying stone": ["mine", "Pick", "stone"],
  Building: ["build", "Hammer"],
  "Deploying bridge": ["build", "Hammer"],
  "Maintaining bridge": ["build", "Hammer"],
  Repairing: ["build", "Hammer"],
  Retrofitting: ["build", "Hammer"],
};
const cargoTints = { food: 0xad382d, stone: finish.rock+0xaaa69c, gold: finish.gold+0xa88d54, ore: finish.iron+0x99654c };

// Frame four is shared by the hand release and the melee contact.
const attackContact = .32;
const rockRelease = [13.15, 4.05, 27.75];
// Enemy waypoints stay private. Use only consecutive visible positions,
// preserving the last pose if a command refreshes the same simulation tick.
function observedStep(u,old,tick){
  if(!u.side || !old || old.kind!==u.kind)return null;
  const dx=u.x-old.x,dy=(u.y-old.y)/.62;
  if(!dx && !dy && old.tick===tick && old.stepping)return old.heading;
  const distance=Math.hypot(dx,dy);
  return distance>0 && distance<25 ? Math.atan2(dy,dx) : null;
}

function fighterPose(u, old, tick) {
  const shot=shotFor(u.id);
  const dx=old ? u.x-old.x : 0, dy=old ? (u.y-old.y)/.62 : 0;
  const distance=Math.hypot(dx,dy);
  const stepping=distance>0 && distance<25 || (!distance && old?.tick===tick && old.stepping);
  const advance=stepping ? distance*2*Math.PI/23 : 0;
  const cycle=(old?.cycle ?? u.id*.8)+advance;
  const goal=u.route?.[0];
  const heading=stepping && distance ? Math.atan2(dy,dx) :
    !stepping && goal ? Math.atan2((goal[1]-u.y)/.62,goal[0]-u.x) :
    old?.heading ?? u.heading ?? (u.side ? -2.5 : .67);
  const attacking=!!shot && (!stepping || tick%10<6);
  const clip=!attacking && (stepping || goal) ? "walk" : u.kind==="r" ? "throw" : "club";
  const tool = u.kind === "r" ? "Pebble" : "Club";
  const same = old?.clip === clip && old.tool === tool;
  const since = same ? old.since : tick;
  const transition = same ? old.transition : old?.tool === tool ? { ...old, transition: undefined } : null;
  return { ...u, clip, heading, tool, since, cycle, advance, tick, stepping, attacking,
    transition: tick - since < 2 ? transition : null };
}

function citizenSample(rig, pose, tick) {
  const { clip } = pose;
  const samples = rig.clips[clip];
  const loop = clip.endsWith("March") || clip === "winch" || clip === "push" || clip === "walk" || clip === "carry" || clip === "idle";
  const phase = clip === "idle" ? tick * 0.032 + pose.id * 0.37
    : clip === "winch" ? pose.cycle / (2 * Math.PI)
    : loop ? pose.cycle / (2 * Math.PI) - 0.25
    : ["club","throw","brace","loose","cut","levelPike","couch","mountedLoose","carbine","dress","raid","spanBow","matchlock","breech","supportFire","carbineBurst","powerStrike"].includes(clip) ? pose.attackPhase ?? 0
    : pose.huntProgress != null && clip === "chop" ? workStroke(clip, pose.huntProgress * 1.45)
    : pose.huntProgress != null && clip === "gather" ? clamp((pose.huntProgress-4)/3,0,1)
    : workStroke(clip, tick - pose.since);
  const index = loop ? (phase - Math.floor(phase)) * samples.length : phase * (samples.length - 1);
  const first = Math.floor(index), ratio = index - first;
  const a = samples[first], b = samples[(first + 1) % samples.length];
  const sample = (channel, i) => a[channel][i] + ratio * (b[channel][i] - a[channel][i]);
  if (!pose.march || !(pose.gait || pose.legGait)) return sample;
  const walk = citizenSample(rig,{clip:pose.march,cycle:pose.cycle});
  if (pose.gait===1) return walk;
  if (pose.legGait>pose.gait) {
    // Use the rest mesh so the mask stays fixed through a lunge. Keep
    // gloves and elbows on the firing clip even when a hand drops low.
    const rest=rig.clips.idle[0][0];
    return (channel,i)=>{
      const foot=channel===0 ? clamp((14-rest[i-i%3+2]/64)/6,0,1)
        : pose.clip==="powerStrike" && i>=18 && i<36 ? (i%9>=3 ? 1 : 0) : 0;
      const blend=pose.gait+(pose.legGait-pose.gait)*foot;
      if(!blend)return sample(channel,i);
      return sample(channel,i)*(1-blend)+walk(channel,i)*blend;
    };
  }
  return (channel,i)=>sample(channel,i)*(1-pose.gait)+walk(channel,i)*pose.gait;
}

function workStroke(clip, ticks) {
  const p = (ticks / (clip === "build" ? 7 : 9)) % 1;
  if (clip === "gather") return Math.sin(p * Math.PI) ** 2;
  // Take up the weight, accelerate, then let the head settle before lifting.
  if (p < 1 / 3) return 0.42 * (1 - p * 3) ** 2;
  if (p < 2 / 3) return (p * 3 - 1) ** 2;
  if (p < 0.72) return 1;
  const recovery = (p - 0.72) / 0.28;
  return 1 - 0.58 * recovery ** 2;
}

// Find disconnected garment pieces once, before UV seams split their vertices.
function shadowPieces(faces, count) {
  const parent = Array.from({ length: count }, (_, i) => i);
  function root(i) {
    while (parent[i] !== i) i = parent[i];
    return i;
  }
  for (const [a, b, c] of faces) {
    parent[root(b)] = root(a);
    parent[root(c)] = root(a);
  }
  const pieces = new Map();
  for (let i = 0; i < count; i++) {
    const key = root(i);
    if (!pieces.has(key)) pieces.set(key, []);
    pieces.get(key).push(i);
  }
  return Array.from(pieces.values());
}

// Project each closed piece onto the ground and draw just its outer contour.
// Separate hulls preserve the gaps between limbs. The stencil resolves overlaps.
function citizenShadow(stream) {
  const { points, sx, sy, hull, pieces, vertex, size, limit } = stream;
  const base = (stream.count % limit) * size;
  for (let i = 0; i < sx.length; i++) {
    const h = Math.max(0, points[3 * i + 2]);
    sx[i] = points[3 * i] + .63 * h;
    sy[i] = points[3 * i + 1] + .25 * h;
  }
  function append(c, min) {
    while (hull.length >= min) {
      const a = hull[hull.length - 2], b = hull[hull.length - 1];
      if ((sx[b] - sx[a]) * (sy[c] - sy[a]) > (sy[b] - sy[a]) * (sx[c] - sx[a])) break;
      hull.pop();
    }
    hull.push(c);
  }
  const order = (a, b) => sx[a] - sx[b] || sy[a] - sy[b];
  const out = stream.shadow;
  if (!base) stream.offsets.push(out.length);
  for (const piece of pieces) {
    if (piece.length < 3) continue;
    piece.sort(order);
    hull.length = 0;
    for (const i of piece) append(i, 2);
    const min = hull.length + 1;
    for (let j = piece.length - 2; j >= 0; j--) append(piece[j], min);
    for (let i = 2; i < hull.length - 1; i++)
      out.push(base + vertex[hull[0]], base + vertex[hull[i - 1]], base + vertex[hull[i]]);
  }
}

// Keep one render vertex per combination of position, material and UV.
// A seam can split the color without splitting the normal of the posed skin.
function citizenStream(rig) {
  const lookup = new Map(), corners = [], indices = [], faces = [];
  for (const face of rig.parts.Citizen) {
    for (let j = 0; j < 3; j++) {
      const point = face[j], tint = face[3], uv = face[j + 4];
      faces.push(point * 3);
      const key = point + "/" + tint + "/" + uv;
      if (!lookup.has(key)) {
        lookup.set(key, corners.length / 3);
        corners.push(point, tint, uv);
      }
      indices.push(lookup.get(key));
    }
  }
  const size = lookup.size;
  // Reuse the same 16-bit index buffer for successive groups on WebGL 1.
  const limit = Math.floor(65535 / size);
  const elements = new Uint16Array(limit * indices.length);
  for (let i = 0; i < limit; i++)
    for (let j = 0; j < indices.length; j++) elements[i * indices.length + j] = size * i + indices[j];
  const points = new Float64Array(rig.ao.length * 3), normals = new Float64Array(points.length);
  const lights = new Float64Array(rig.ao.length);
  const vertex = new Uint16Array(lights.length);
  for (let j = 0; j < size; j++) vertex[corners[j * 3]] = j;
  return { rig, elements, limit, size, points, normals, lights, vertex,
    pieces: shadowPieces(rig.parts.Citizen, lights.length), shadow: [], offsets: [],
    hull: [], sx: new Float64Array(lights.length), sy: new Float64Array(lights.length),
    faces: new Uint32Array(faces), corners: new Int32Array(corners), count: 0, data: new Float32Array(0) };
}

// Workwear follows the current settlement. Equipment shares the original
// contact edges, even as cast metal replaces stone and steel replaces bronze.
const workwear=[
  // Shirt, head covering, haft, tool head, working edge
  [0x996842,0x493225,0x775034,0x545453,0x898884],
  [0xb7986c,0xaf895f,0x875937,0xad6744,0xe29865],
  [0xc6b58c,0x845436,0x835332,0x997039,0xd2a65d],
  [0x88715a,0x514039,0x744932,0x494b48,0xa5a59b],
  [0xd2c6a6,0xb68d52,0x906039,0x636460,0xb9b8ac],
  [0xc3af8d,0x634b39,0x86583b,0x6a7275,0xd8dddc],
  [0xbbab8e,0x723f36,0x794c31,0x595e5e,0xbec5bf],
  [0xb4aaa1,0x3d5262,0x71432b,0x505655,0xb6bfbc],
  [0x817660,0x504939,0x815431,0x3e4242,0x9a9d98],
  [0x4b5c65,0x5c6262,0x9b683a,0x525858,0xb2b8b5],
  [0x696d56,0x3c4444,0x996236,0x424749,0xbac2be],
  [0x65777b,0xc09b56,0xa57239,0x555b60,0xcbceca],
  [0x374e5b,0xddd6be,0xb67d39,0x393f44,0xb9c8cd],
  [0xabb5b4,0xc6ccc7,0x364448,0x717e80,0xd2dedd]
];
function hideMantle(m,[x,y,z],[a,b,h],id) {
  const base=finish.cloth+[0x775033,0x96704c,0x795940,0x906345][id%4];
  const edge=(i,top)=>{
    const theta=i*Math.PI/7;
    const drop=1.7*Math.sin(i*4+id)+1.1*Math.cos(theta);
    return top ? [x+3.65*Math.cos(theta),y+4.9*Math.sin(theta),z-.35]
      : [a+4.7*Math.cos(theta),b+5.4*Math.sin(theta),h+drop];
  };
  for (let i=2;i<13;i++) {
    const p=edge(i,false), q=edge(i+1,false);
    m.quad(p,q,edge(i+1,true),edge(i,true),base+(i%3)*0x050402);
    m.tri(p,q,[p[0]-.25,p[1],p[2]-1.35],base-0x161310);
  }
  m.band(x,y,z-1.1,8.8,11.4,1.7,base-0x181410,.76,10);
  m.joint([x+3,y-2,z],[x+3.1,y+1,z-.65],.43,0xd9be8e);
}

function citizenClothes(m,pose,anchor,coat,era) {
  const [x,y,z]=anchor(0), [a,b,h]=anchor(3), [u,v,w]=anchor(12);
  const cloth=finish.cloth+workwear[era][1];
  const team=finish.cloth+((coat & 0xfcfcfc) >>> 1)+0x292620;
  const leather=0x583b29, brass=finish.steel+0xac864c;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  const hat=(dz,width,height,color,taper=1)=>m.band(u,v,w+dz,width,width*.91,height,color,taper,10);
  const collar=(color,width=9)=>m.band(x,y,z-2,width,10,2.26,color,.61,10);
  const strap=(s,color)=>rod([x+1.45,y+s*3.1,z-.88],[a+3.9,b+s*2,h+.65],.61,color);
  // Use the same interpolated shaft as the blade. Hide the fittings
  // while a different tool is still leaving the hands.
  if (["Axe","Hammer","Pick"].includes(pose.tool) &&
      (!pose.transition || pose.transition.tool===pose.tool || pose.tick-pose.since>=1)) {
    const root=anchor(6), end=anchor(9);
    const shaft=d=>root.map((value,i)=>value+(end[i]-value)*d/8);
    const eye=pose.tool==="Hammer" ? 6 : pose.tool==="Pick" ? 9 : 8;
    if (era<=3) {
      for (let i=0;i<3;i++) rod(shaft(eye-i*.46),shaft(eye-i*.46+.39),.65,i===1 ? leather : 0xa58459);
    } else if (era>=8) {
      rod(shaft(eye-1.38),shaft(eye+.28),.62,finish.steel+workwear[era][3]);
      if (era>=11) rod(shaft(-1.9),shaft(1.88),.59,0x322e2a);
    }
  }
  if (era<=4) {
    // Wrapped waistcloth, shoulder fastening and a low belt pouch.
    m.band(a,b,h-3.5,9.4,10.17,3.85,finish.cloth+workwear[era][0],.82,10);
    m.band(a,b,h-.57,8.48,9.22,.94,leather,.98,10);
    m.box(a,b-4.64,h-1.12,3.22,1.61,2.41,leather);
    if (era===0) {
      rod([x-1,y+3,z-1],[a-3.5,b-2,h],.84,leather);
      hat(-.74,5.03,.67,leather);
    } else if (era===1) {
      hat(-.78,5.34,1.21,cloth,.93);
      rod([u-1.8,v,w],[x-3.3,y+1,z-.8],.98,cloth,.63);
    } else if (era===2) {
      collar(cloth);
      hat(-.82,5.49,.69,team);
      m.round(x+2.4,y+2.8,z-.85,.75,.57,brass);
    } else if (era===3) {
      hat(-.72,5.1,2.84,cloth,.29);
      rod([x+2,y+3,z-1],[a+3.6,b-2.5,h],.77,leather);
    } else {
      // Shallow woven sun hat with a bound underside.
      hat(-.91,7.94,.46,leather,.97);
      hat(-.5,7.75,1.81,cloth,.48);
      collar(0x9c5943);
    }
    return;
  }
  if (era===5) return; // The base mesh already wears the Feudal cap and tunic.
  if (era<=7) {
    collar(era===6 ? 0xd6c8ae : 0x7d3932);
    hat(-.72,era===6 ? 6.7 : 5.42,1.52,cloth,era===6 ? .83 : .93);
    if (era===6) m.band(u-.65,v,w+.68,5.68,5.47,.84,cloth,.58,10);
    else rod([u-2,v,w],[x-3.58,y-1,z],.77,cloth,.48);
    m.band(a,b,h-1,8.64,9.32,1.73,team,.97,10);
    return;
  }
  if (era<=10) {
    // Flat cap, denim bib and canvas braces give way to a short peaked cap.
    hat(-.77,5.63,1.67,cloth,.78);
    m.band(u+1.82,v,w-.86,3.55,4.56,.37,cloth,.87,8);
    const bib=finish.cloth+(era===8 ? 0x634331 : era===9 ? 0x35495b : 0x555d45);
    for (const s of [-1,1]) strap(s,bib);
    m.quad([x+3,y-2,z-3],[x+3,y+2,z-3],[a+4,b+2.85,h],[a+4,b-2.85,h],bib);
    if (era===8) collar(0x884e35);
    if (era===9) m.box(a,b-4.35,h,3.7,1.64,3.46,bib);
    if (era===10) for (const s of [-1,1]) m.round(u+1.92,v+s*1.18,w,.93,.74,leather);
    return;
  }
  const shell=workwear[era][1];
  hat(-1.04,era===11 ? 6.98 : 6.19,.48,shell);
  hat(-.58,5.77,2.51,shell,.62);
  if (era===11) {
    rod([u-2.5,v,w+.81],[u+2.44,v,w+.81],.61,shell);
    collar(0x41494b);
  } else {
    const trim=era===12 ? 0xd69135 : 0x566772;
    for (const s of [-1,1]) {
      strap(s,trim);
      rod([x+2,y+s*2.98,z-2.2],[x+2.4,y+s*2.8,z-3.38],.74,0xdcd9be);
    }
    if (era===13) {
      hat(-3.32,5.91,2.33,finish.glass+0x34505b,.98);
      collar(0x465358);
      // Keep the pressure cylinders aligned with the spine in a deep crouch.
      for (const s of [-1,1]) {
        const tank=f=>[a-4.56+f*(x-a),b+s*1.66+f*(y-b),h+.63+f*(z-h)];
        rod(tank(0),tank(.88),1.32,0x515e62);
        rod(tank(.07),tank(.78),1.46,shell);
        rod(tank(.59),tank(.68),1.54,trim);
        rod(tank(.86),[x-1.16,y+s*2.48,z-.85],.48,trim);
      }
    }
  }
}

function shadeCitizen(stream, coat, skin, id, prehistoric, kind, outfit) {
  const { rig, faces, corners, points: p, normals: n, lights } = stream;
  n.fill(0);
  for (let f = 0; f < faces.length; f += 3) {
    const i = faces[f], j = faces[f + 1], k = faces[f + 2];
    const x = p[j] - p[i], y = (p[j + 1] - p[i + 1]) / 0.62, z = p[j + 2] - p[i + 2];
    const u = p[k] - p[i], v = (p[k + 1] - p[i + 1]) / 0.62, w = p[k + 2] - p[i + 2];
    const nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    for (let j = f; j < f + 3; j++) {
      const a = faces[j];
      n[a] += nx / length;
      n[a + 1] += ny / length;
      n[a + 2] += nz / length;
    }
  }
  for (let i = 0; i < lights.length; i++) {
    const x = n[3 * i], y = n[3 * i + 1], z = n[3 * i + 2];
    const sun = (-0.55 * x - 0.32 * y + 0.77 * z) / (Math.sqrt(x * x + y * y + z * z) || 1);
    lights[i] = (0.57 + 0.6 * Math.max(0, sun) + 0.1 * sun) * rig.ao[i] / 65025;
  }
  const dye = ((coat & 0xfcfcfc) >>> 2) * 2 + 0x393530;
  const lot = Math.imul(id, 0x9e3779b1) >>> 30;
  const linen = outfit ? outfit[0] : heroLooks[kind] ? heroLooks[kind].cloth : kind==="9" ? 0x645c4c : kind==="i" ? 0xd2c2a0 : kind==="k" ? 0x44384c : kind==="Ô" ? 0x333c41 : kind==="Ì" ? 0x726749 : kind==="Ð" ? 0x49583f : kind==="È" ? 0x34425a : kind==="Ê" ? 0x566047 : kind==="Ä" ? 0x847357 : kind==="Æ" ? 0x66514a : kind==="M" ? 0xbdbba6 : kind==="L" ? 0x614637 : kind==="É" ? 0x39485a :
    kind==="Á" ? 0x626972 : kind==="À" ? 0x887354 : kind==="S" ? 0x747979 : kind==="B" ? 0x7a7651 : prehistoric ? [0x996842, 0xa67f54, 0xad845b, 0x926240][lot] : [0xd0b995, 0xa89878, 0xbca17a, 0xb29170][lot];
  const cap = outfit ? outfit[1] : prehistoric ? 0x493225 : [0x634b39, 0x8a7e68, 0x857054, 0x674334][lot];
  let offset = stream.count++ * stream.size * stride;
  if (stream.count * stream.size * stride > stream.data.length) {
    const next = new Float32Array(stream.count * stream.size * stride * 2);
    next.set(stream.data);
    stream.data = next;
  }
  const data = stream.data;
  for (let i = 0; i < corners.length; i += 3) {
    const point = corners[i], tint = corners[i + 1], light = lights[point];
    const color = tint === -1 ? dye : tint === -2 ? skin :
      tint === -4 ? linen : tint === -5 ? cap : tint;
    data[offset++] = p[point * 3];
    data[offset++] = p[point * 3 + 1];
    data[offset++] = p[point * 3 + 2];
    data[offset++] = (color >> 16) * light;
    data[offset++] = ((color >> 8) & 255) * light;
    data[offset++] = (color & 255) * light;
    data[offset++] = corners[i + 2];
  }
}

// The body lies crosswise at the hunter's feet. Fold the hide back as
// the gathering pose reaches down, then replace it with the carried load.
function dressDeer(m, progress) {
  const hide=0x875338, neck=0x75432b, belly=0xd2b68c, hoof=0x392a21;
  const fold=clamp((progress-5)/4,0,1);
  const fall=clamp((progress-3.5)/2.5,0,1);
  const drop=fall*fall, x=15-4*fall;
  const ground=fieldGround();
  const base=ground(...m.point([x,0,0]))-m.z;
  const z=10-7*drop+base;
  deerBody(m,hide,belly,false,fall,x,z);
  const head=[x+2,8+3*fall,z+5-6.8*drop];
  m.joint([x,4,z],head,2.8,neck,1.26);
  m.joint(head,[x-2,head[1]+3,head[2]-.5],1.64,hide,.7);
  m.round(x-2,head[1]+3,head[2]-.46,.76,.61,hoof,.88,6);
  for (const s of [-1,1]) m.joint(head,[head[0]+s*2,head[1]-1,head[2]+2-.9*fall],.8,belly,.12);
  m.joint([x,-5,z],[x+1,-9,z-1],1.42,belly,.46);
  for (const end of [-1,1]) for (const side of [-1,1]) {
    const knee=[x+side*1.3-5*fall,5*end+side,base+5-3.8*drop];
    const foot=[x+side*1.5-6*fall,(5+4*fall)*end+side,.6];
    foot[2]+=ground(...m.point(foot))-m.z;
    m.joint([x+side,4*end,z+side*fall],knee,1.44,hide,.61);
    m.joint(knee,foot,.64,neck,.39);
    m.box(foot[0],foot[1],foot[2]-.6,1,1.3,.69,hoof);
  }
  if (progress < 6) return;
  m.joint([11+fold*2,-5,base+5.6],[11+fold*2,5,base+5.7],.78,belly,1);
  const rest=(u,v)=>[u,v,ground(...m.point([u,v,0]))-m.z+.48];
  m.joint(rest(2,-7),rest(21,-9),.48,0x775337,.38);
  m.joint(rest(21,-9),rest(25,-9.4),1.1,0x686764,.06);
}
// Clothing follows the neck and hips. Weapon sockets, hand poses and the
// silhouette of the shield or bow stay with the original troop type.
function fieldDress(m,age,kind,[x,y,z],[a,b,h],coat){
  const cloth=finish.cloth+workwear[age][0], edge=finish.cloth+workwear[age][1];
  const belt=age<9?0x543522:0x393932, trim=age<4?0xba8a52:0xa49772;
  const crew=kind==="crew", light="rB".includes(kind);
  const back=(x+a)*.5-4.2;
  if(age<4){
    const cap=age===1?edge:age===2?finish.copper+0x996442:finish.steel+0x63605a;
    m.band(x,y,z+3.53,5.9,5.6,age===3?3.54:2.76,cap,age===3?.32:.74,10);
    m.band(x,y,z+3.4,6.2,5.82,.6,age===1?belt:trim,1,10);
    if(age>=2)for(const q of [-1,1])
      m.joint([x+.5,y+q*2.5,z+3.56],[x+1.3,y+q*2.1,z+1.59],.65,cap,.41);
  }else if(crew && age>=8){
    // A low work cap clears the windlass. Later crews wear ear defenders.
    m.band(x+.82,y,z+3.5,6.95,5.7,.53,belt,.92,10);
    m.band(x,y,z+3.86,5.92,5.47,age===8?2.3:3,edge,.65,10);
    if(age>=10)for(const q of [-1,1])m.box(x,y+q*2.62,z+1.86,2.07,1.3,2.72,belt);
  }else if(light && age===5){
    m.band(x-.58,y,z+3.39,6.73,6.32,3.74,edge,.47,10);
    m.joint([x-2,y,z+4.6],[x-3.3,y,z-.81],1.5,edge,2.25);
  }else serviceHeadgear(m,age,[x,y,z],coat,trim,true);
  m.band(a,b,h-.55,8.73,9.27,1.12,belt,.96,10);
  if(age<=6){
    m.band(a,b,h-3.65,9.5,10,3.23,cloth,.86,10);
    if(age>=2 && !light && !crew){
      const metal=age===2?finish.copper+0x997148:age===5?0x626665:finish.steel+0x777772;
      for(const q of [-1,1]){
        m.band(x,y+q*3.68,z-2.9,4.8,3.82,2.31,metal,.72,8);
        m.band(x,y+q*3.68,z-2.9,4.92,3.95,.46,trim,.96,8);
      }
    }
    if(age===4 || age===6)m.band(x,y,z-2,8.67,10,1.82,edge,.64,10);
  }else{
    m.band(x,y,z-1.93,8.48,9.8,1.85,edge,.65,10);
    if(!light){
      m.band(back,b,h+1,4,7.7,6.83,cloth,.89,8);
      if(age<10)m.joint([back,b-4.32,h+8],[back,b+4.32,h+8],1.25,edge);
      else m.box(back,b,h+7.59,4.28,7.71,.83,edge);
      for(const q of [-1,1])m.joint([back-1.95,b+q*2,h+1],[back-1.95,b+q*2,h+8],.33,belt);
    }
  }
  m.joint([x+1,y-3.38,z-.71],[x+3.79,y,z-4.5],.54,belt);
  m.joint([x+3.79,y,z-4.5],[a+2,b+3.7,h],.54,belt);
  m.box(a,b+4.64,h-.81,3.73,1.79,3.65,light?edge:belt);
  m.box(a,b+5.55,h+1.07,3.62,.37,.58,trim);
  if(crew || kind==="r"){
    // Spare pins or sling stones hang on the free side.
    for(const dx of [-1,1])m.round(a+dx,b-4.58,h-1,.97,crew?4:2.6,crew?0x575450:edge,.8,7);
  }
}

// The gather rig bends at the waist. Reconstruct its right grip from the
// baked neck socket and the same reach curve used in art/citizen.py.
function harvestTool(m,pose,age,sample,mix){
  const phase=((pose.tick-pose.since)%9)/9, reach=workStroke("gather",pose.tick-pose.since);
  const x=sample(1,0)/64+3.05+5.25*reach,y=sample(1,1)/64+2.2,z=sample(1,2)/64-5.3-.64*reach;
  const steel=finish.steel+0x9caaa9, wood=finish.wood+0x94633c;
  const shaft=age<10?wood:age<12?0x9e492b:0x485455;
  const [px,py]=m.point([16,2,0]), floor=walkingHeight(px,py)-m.z;
  const drop=clamp(z-floor-(age<8?2:3),2,7.2), sweep=Math.sin(phase*Math.PI*2);
  const end=[x+3.2,y+sweep*3,z-drop], [a,b,h]=end;
  if(mix<.85)return;
  m.joint([x-.8,y,z+1.5],end,.51,shaft);
  if(age<8){
    // A haft set with flakes, then a continuous curved metal edge.
    const edge=age===0?0x635b4c:age<3?finish.steel+0xbb8549:steel;
    const arc=(i,r)=>[a+Math.sin(i*.43)*r,b+(Math.cos(i*.43)-1)*r,h+i*.1];
    for(let i=0;i<6;i++){
      const width=age===0?1.22:1.55-.19*i;
      m.quad(arc(i,3.7),arc(i+1,3.7),arc(i+1,3.7-width),arc(i,3.7-width),edge);
      m.joint(arc(i,3.7),arc(i+1,3.7),age===0?.43:.24,age===0?wood:edge);
      if(!age)m.tri(arc(i,2.6),arc(i+1,2.6),arc(i+.5,2.1),0x403c36);
    }
    m.joint([a-.67,b-.5*sweep,h+1.44],end,.61,0xc6a573);
  }else{
    // Beside the reaper, pull the loose straw into a windrow.
    m.joint([a,b-3.8,h],[a,b+3.8,h],.5,age<9?wood:steel);
    for(let i=-3;i<=3;i++)m.joint([a,b+i,h],[a-.6,b+i,h-1.55],.21,steel);
    if(age>=12)m.joint([x-.55,y,z+1], [x+.56,y,z-1],.69,0xd2a243);
  }
  // A small handful folds towards the blade, then follows the return stroke.
  const pull=clamp((phase-.5)*4,0,1);
  const fade=clamp(Math.min(phase,1-phase)*6,0,1);
  const growth=fieldSeason(state.time).height;
  for(let j=0;j<9;j++){
    const d=j-4, u=16+Math.sin(j*4)*1.3+(a-16)*pull;
    const v=2+d*.58+(b-2)*pull;
    const root=[u,v,floor+1.1+pull*(h-floor-1)];
    const len=(4.8+Math.sin(j*7)*1.2)*fade*growth;
    const tip=[u+len*(.15-pull),v+d*.15,root[2]+len*(age>=8?.23:.97-.62*pull)];
    const straw=growth<.7?0x8d944c:j%2?0xbf944b:0xd7b16c;
    m.tri([u-.28,v,root[2]],[u+.28,v,root[2]],tip,straw);
    m.tri([tip[0]-.38,tip[1],tip[2]],[tip[0]+.38,tip[1],tip[2]],
      [tip[0]-.23*len,tip[1]+.32,tip[2]+.25*len],straw);
  }
}

// Use the same sole vertices throughout a stride, even when the knees cross.
// Let the ankle follow the slope and taper the correction out below the hip.
function groundBoots(stream,base){
  const p=stream.points;
  if(!stream.boots){
    const rest=stream.rig.clips.idle[0][0];
    stream.boots=[-1,1].map(side=>{
      const leg=[],sole=[];
      for(let i=0;i<rest.length;i+=3){
        const h=rest[i+2]/64;
        if(h>=12 || (rest[i+1]<0?-1:1)!==side)continue;
        leg.push(i,clamp((12-h)/8,0,1));
        if(h<1)sole.push(i);
      }
      return {leg,sole};
    });
  }
  for(const {leg,sole} of stream.boots){
    if(!sole.length)continue;
    let x=0,y=0;
    for(const i of sole){x+=p[i];y+=p[i+1]}
    const dz=clamp(walkingHeight(x/sole.length,y/sole.length)-base,-3,3);
    for(let j=0;j<leg.length;j+=2)p[leg[j]+2]+=dz*leg[j+1];
  }
}

function drawCitizen(m, stream, pose, coat, skin, sample = citizenSample(stream.rig,pose,pose.tick)) {
  const { rig } = stream;
  const { clip, tick, transition } = pose;
  const era=pose.era ?? state?.ages?.[pose.side] ?? 0;
  const enlisted=pose.crew || !heroLooks[pose.kind] && "nrSBÀÁÄÆÈÊÌÐL".includes(pose.kind);
  const outfit=(pose.kind==="c" || pose.engineer) && era!==5 ? workwear[era] : null;
  const last = transition && citizenSample(rig, transition, pose.since);
  const t = transition ? clamp((tick - pose.since) / 2, 0, 1) : 1;
  const mix = t * t * (3 - 2 * t);
  const turn = transition ? transition.heading - pose.heading : 0;
  const angle = pose.heading + (1 - mix) * Math.atan2(Math.sin(turn), Math.cos(turn));
  m.place(pose.x, pose.y, angle, 1, pose.icon ? 0 : walkingHeight(pose.x, pose.y));
  if(clip==="build" && pose.workPoint && !pose.icon && !(pose.engineer && era>=4))
    workTrestle(m,pose,era);
  if(clip==="mine" && pose.workPoint && !pose.icon)
    breakingRock(m,pose);
  if(clip==="chop" && pose.job==="Cutting timber" && pose.workPoint && !pose.icon)
    splittingWood(m,pose);
  if(clip==="gather" && pose.farming && !pose.icon) harvestTool(m,pose,era,sample,mix);
  else if(clip==="gather" && pose.huntProgress==null && pose.workPoint && !pose.icon &&
     state.resources.some(n=>n.kind==="food" && !n.herd && n.x===pose.workPoint[0] && n.y===pose.workPoint[1])){
    const phase=((tick-pose.since)%9)/9;
    if(phase>=.5){
      const reach=workStroke("gather",tick-pose.since);
      // Follow the baked neck socket as the picking hand retracts.
      const x=sample(1,0)/64+3.05+5.25*reach,z=sample(1,2)/64-5.3-.64*reach;
      m.round(x+.44,2.25,z,.73,.94,0xa52b24,.72,6);
    }
  }
  if (pose.huntProgress != null && (clip === "chop" || clip === "gather")) dressDeer(m,pose.huntProgress);
  function coordBody(i) {
    const value=sample(0,i);
    return (last ? value+(last(0,i)-value)*(1-mix) : value)/64;
  }
  function part(key, channel, prior) {
    const coord = (i) => {
      const n = sample(channel, i);
      return (last && prior >= 0 ? n + (last(prior, i) - n) * (1 - mix) : n) / 64;
    };
    if (key === "Citizen") {
      const p = stream.points;
      for (let i = 0; i < p.length; i += 3) {
        const x = coord(i), y = coord(i + 1);
        p[i] = m.x + x * m.co - y * m.si;
        p[i + 1] = m.y + 0.62 * (x * m.si + y * m.co);
        p[i + 2] = m.z + coord(i + 2);
      }
      if(!pose.icon && !pose.crew && !["couch","mountedLoose","carbine"].includes(clip))
        groundBoots(stream,m.z);
      citizenShadow(stream);
      return shadeCitizen(stream, coat, skin, pose.id, era===0, pose.kind, enlisted && era ? workwear[era] : outfit);
    }
    const points = [];
    for (let i = 0; i < rig.clips[clip][0][channel].length; i += 3)
      points.push(m.point([coord(i), coord(i + 1), coord(i + 2)]));
    const rain=key==="Bundle" && !pose.icon && state.info.weather?.[0];
    const age=rain?.kind==="Rain" ? weatherAge(rain,pose.x) : -1;
    const wet=age>=0 && age<rain.duration;
    if(wet && scale>1 && !reduceWeather()){
      // Runoff leaves the bottom of the moving bundle at alternating ends.
      for(const side of [-1,1]){
        const phase=(tick*.17+pose.id*.31+(side>0?.5:0))%1;
        if(phase>.62)continue;
        let lowest=Infinity,edge;
        for(let i=0;i<points.length;i++){
          if(coord(i*3+1)*side>8 && points[i][2]<lowest){
            lowest=points[i][2];
            edge=i*3;
          }
        }
        if(edge===undefined)continue;
        const x=coord(edge),y=coord(edge+1),z=coord(edge+2)-38*phase*phase;
        m.joint([x,y,z],[x,y,z-.6-2*phase],.17,0xadc3c9,.08);
      }
    }
    for (const [i, j, k, tint] of rig.parts[key]) {
      const color = tint === -1 ? coat : tint === -2 ? skin : tint === -3 ? (pose.job==="Hunting" && pose.load.resource==="food"?0x926342:cargoTints[pose.load.resource]) :
        !outfit ? tint : tint===0x86583b ? outfit[2] : tint===0x6a7275 ? outfit[3] : tint===0xd8dddc ? outfit[4] : tint;
      // Wet bark darkens while freshly split end grain stays exposed.
      const timber=key==="Bundle" && tint===0xd8ab72 ? (wet?0xffd791:0xeab97d)
        : wet && tint===0xb9804a ? 0xeabe7e
        : wet && tint===0xb4854e ? 0xd4a76a
        : wet && tint===0x65432b ? 0x442f24 : color;
      m.face(points[i], points[j], points[k], timber);
    }
  }
  part("Citizen", 0, 0);
  if (pose.crew || pose.kind==="n" || pose.kind==="r") {
    // Combat clips share body topology with idle but omit work-tool sockets.
    const rest=rig.clips.idle[0][0];
    stream.hidePins ??= [24,15].map(height=>{
      const pins=[];
      for (let i=0;i<rest.length;i+=3) {
        const d=Math.hypot(rest[i]/64,rest[i+1]/64,rest[i+2]/64-height);
        if (d<5) pins.push(i);
      }
      return pins;
    });
    const [shoulders,hip]=stream.hidePins.map(pins=>[0,1,2].map(j=>
      pins.reduce((sum,i)=>sum+coordBody(i+j),0)/pins.length));
    if(!era)hideMantle(m,shoulders,hip,pose.id || 0);
    else fieldDress(m,era,pose.crew?"crew":pose.kind,shoulders,hip,coat);
  }
  // The baked idle clip carries only an axe. Keep a waiting builder's
  // hammer in the hand using the same shaft sockets as the Engineer.
  const idleHammer=clip==="idle" && pose.tool==="Hammer";
  if (pose.engineer || outfit || idleHammer) {
    const channel=rig.equipment[clip].length+1;
    const prior=transition && rig.equipment[transition.clip].length+1;
    const anchor=i=>[0,1,2].map(j=>{
      const n=sample(channel,i+j);
      return (last ? n+(last(prior,i+j)-n)*(1-mix) : n)/64;
    });
    if (!era) hideMantle(m,anchor(0),anchor(3),pose.id || 0);
    if (pose.job === "Hunting" && pose.tool === "Axe") {
      const base = anchor(6), end = anchor(9);
      const point = f => base.map((x,i) => x + f*(end[i]-x));
      m.joint(point(-.92), point(1.35), .62, 0x735137, .46);
      m.joint(point(1.12), point(1.35), .8, 0xb39769);
      if (!pose.side && state.info.foodYear?.flint) {
        m.joint(point(1.35),point(1.52),.78,0x443f39,1.61);
        m.joint(point(1.52),point(1.95),1.61,0x858886,.04);
      } else m.joint(point(1.35), point(1.78), 1.37, 0x504e49, .05);
      return;
    }
    if (pose.engineer && era>=4) {
      if (era!==5) citizenClothes(m,{...pose,tool:null},anchor,coat,era);
      engineerKit(m,pose,anchor,coat,era);
      if (pose.tool==="Hammer") return;
    } else {
      if(era!==5) citizenClothes(m,pose,anchor,coat,era);
      if(idleHammer) handHammer(m,pose,anchor,false,era);
      if (pose.engineer) {
        const [x,y,z]=anchor(3);
        // A tied bundle of marking stakes. Copper tools have a broad axe head.
        const top=anchor(0);
        for(const s of [-1,1]){
          const tip=[top[0]-4.5,top[1]+s*3,top[2]+5+s];
          m.joint([x-4,y+s*1.7,z],tip,.58,0xb48b56,.45);
          if(s>0 && era>0)m.box(tip[0],tip[1],tip[2]-.9,1.4,4,1.9,finish.steel+0xb16940);
          m.joint([x-4,y+s*1.7,z+2],[top[0]+1,top[1]-s*3,top[2]-1],.55,0x62462f);
        }
        m.box(x-2,y+4,z-1,3,2.5,4,0x704324);
        for (const d of [-1,0,1]) m.joint([x-2+d,y+4,z+1],[x-2+1.3*d,y+4,z+4+d],.34,0xcdac7d);
      }
    }
  }
  if (!pose.tool) return;
  const channel = rig.equipment[clip].indexOf(pose.tool) + 1;
  const prior = transition ? rig.equipment[transition.clip].indexOf(pose.tool) + 1 : 0;
  // A newly collected load appears once the hands meet. Never blend unrelated meshes.
  if (channel && (prior || !transition || mix >= 0.5)){
    if(clip==="carry" && pose.load?.cart && !pose.icon){
      const socket=rig.equipment[clip].length+1;
      pushCart(m,pose,era,[0,1,2].map(i=>sample(socket,i)/64));
    }else part(pose.tool,channel,prior || -1);
  }
}

// Worker sockets follow the tool channels, whose count varies by clip.
function engineerKit(m,pose,anchor,coat,era) {
  const [x,y,z]=anchor(0), [a,b,h]=anchor(3);
  const hide=0x573623, brass=finish.steel+0xb58a4d, steel=finish.steel+0x545d60;
  const canvas=finish.cloth+0x8c724d, dye=finish.cloth+coat;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  if (era===5) {
    // Riveted kettle helm, split leather apron and crossed shoulder straps.
    m.band(x+.3,y,z+3.47,7.89,7.47,.48,steel,.87,12);
    m.band(x+.3,y,z+3.94,5.94,5.66,2.48,brass,.49,12);
    m.band(x+.3,y,z+4.12,6,5.71,.62,hide,.94,12);
    m.band(a,b,h-.46,8.6,9.24,1.56,hide,.99,12);
    m.box(a+4.24,b,h+.32,.63,2.17,1.34,brass);
    const sway=pose.clip==="walk" ? Math.sin(pose.cycle) : 0;
    for (const s of [-1,1]) {
      rod([x+1,y+3.26*s,z-1.4],[a+3.6,b-2.17*s,h+.67],.69,hide);
      rod([x-1,y+3.55*s,z-1.44],[x+1,y+3.55*s,z-1.44],1.68,dye);
      const toe=a+4.85+s*sway*2;
      m.quad([a+3.8,b,h],[a+3,b+s*3.66,h],[toe,b+s*4,h-5],[toe,b+s*.42,h-5],canvas);
    }
  } else if (era<8) {
    // A surveyor's graduated staff and a bound wax tablet or plan roll.
    rod([a-4,b-4,h-5],[a-4,b-4,h+14],.61,workwear[era][2]);
    for(let i=0;i<6;i++) rod([a-4,b-4,h+i*2],[a-4,b-4,h+i*2+.45],.69,hide);
    if (era===4) {
      m.box(a,b-4.6,h,5,1.4,4,0xb9844c);
      m.box(a,b-5.3,h+.4,4,.3,3,0x432d22);
    } else rod([a-2,b-5,h-1],[a+2,b-5,h+4],1.22,0xd6bf95);
  } else if (era<11) {
    // A folding brass rule strapped alongside a dark tool roll.
    m.box(a,b-4.8,h-1,4,2,5,hide);
    for(const d of [-1,1]) rod([a+d,b-5,h],[a+d,b-5,h+5],.48,brass);
  } else {
    for(const d of [-1,1]) {
      rod([x+2,y+3*d,z-1],[a+4,b+2*d,h],.84,era===11 ? 0xc49337 : 0xcdcfaf);
      rod([x+2,y+3*d,z-1],[a+3,b+2.5*d,h+3],.86,steel);
    }
    m.box(a,b-5,h-1,5,1.6,4,steel);
    if (era>=12) m.box(a,b-5.86,h,4,.3,2,finish.glass+0x46727c);
  }
  m.box(a,b+4.66,h-1,4.18,2.27,3.51,hide);
  m.box(a,b+4.81,h+.53,4.43,2.46,.74,canvas);
  for (let i=-1;i<=1;i++) rod([a+i,b+4.86,h],[a+i*1.33,b+5,h+2.76-.51*i],.32,steel);
  const bridge=pose.job==="Deploying bridge" || pose.job==="Maintaining bridge" ||
    state.pontoon?.kits?.includes(pose.id);
  if (bridge) {
    // A coil of hawser with two lashings on the pack frame.
    const rim=(i,d)=>[a-4.7-d,b+3.28*Math.cos(i*Math.PI/6),h+4+3.28*Math.sin(i*Math.PI/6)];
    rod([x-2,y+2,z-1],[a-5,b,h+6.5],.78,hide);
    rod([a-5,b,h+6.5],[a-5,b,h+1],.94,hide);
    for (const d of [0,1,2]) for (let i=0;i<12;i++)
      rod(rim(i,d),rim(i+1,d),.61,i%2 ? 0xba945e : 0xa57c49);
    for (const i of [3,9]) rod(rim(i,-.6),rim(i,2.6),.72,hide);
  } else {
    if(era>=10){
      // Survey instrument case, then a compact field terminal and antenna.
      const shell=era===10?0x735739:era===11?0x5e6652:0x40535d;
      m.box(a-5,b,h+1,3.5,7.5,8,shell);
      m.box(a-5,b,h+9,4,8,1.3,era===10?hide:steel);
      for(const s of [-1,1]){
        rod([a-7,b+2*s,h+1],[a-7,b+2*s,h+10],.42,canvas);
        rod([a-7,b+2*s,h+10],[x-1,y+3*s,z-1],.48,hide);
        m.box(a-5,b+s*3.81,h+6,3.66,.36,1.4,era===10?brass:steel);
      }
      m.box(a-5,b,h+8.35,3.75,7.87,.56,0x292821);
      if(era>=11){
        const tip=[x-5,y-3,z+(era===11?8:4)];
        rod([a-6,b-3,h+9],tip,.28,steel);
        if(era===13)m.band(...tip,4,4,1.56,0xbfc8c3,.8,8);
      }
    }else{
      rod([a-3.55,b-4,h+2],[x-4,y+4,z-2],1.26,hide);
      rod([x-4,y+4,z-2],[x-4,y+4.86,z-1.31],1.37,brass);
    }
  }
  if (!["idle","walk","build"].includes(pose.clip) || (pose.tool && pose.tool!=="Hammer")) return;
  // At full extension the striking face is 14 units above the ground.
  // Fit the stock on a trestle at the work position, clear of the legs.
  if (pose.clip==="build" && !pose.icon) {
    const wood=finish.wood+0x825933;
    for (const s of [-1,1]) {
      const v=3.34+s*5;
      for (const d of [-1,1])
        rod([19.5+d*3.7,v,0],[19.5+d*.8,v,10.7],.91,wood,.78);
      rod([16.6,v,3.5],[22.4,v,3.5],.54,hide);
      m.box(19.5,v,9.7,5,1.92,1.64,wood);
    }
    m.box(19.5,3.34,11.3,4.54,15,2.08,wood);
    m.box(19.5,3.34,13.36,4.68,2.67,.38,steel);
    m.round(19.5,3.34,13.73,.77,.42,brass);
  }
  handHammer(m,pose,anchor,bridge,era);
}

function handHammer(m,pose,anchor,bridge,era){
  const hide=0x573623, brass=finish.steel+0xb58a4d;
  const steel=era<2?0x6b6051:era===2?0x997043:finish.steel+0x545d60;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  const grip=anchor(6), tip=anchor(9);
  const dx=tip[0]-grip[0], dz=tip[2]-grip[2], length=Math.hypot(dx,dz)||1;
  // Cant the resting mallet outward at the wrist so the head clears the
  // apron. Keep the grip and the authored hammer stroke fixed.
  const out=pose.engineer && pose.clip==="idle" ? Math.sign(grip[1] || 1)*.44 : 0;
  const along=Math.sqrt(1-out*out);
  const at=(d,r=0)=>[grip[0]+(dx*d*along+dz*r)/length,grip[1]+d*out,
    grip[2]+(dz*d*along-dx*r)/length];
  rod(at(-2),at(8.6),.54,0x845337,.42);
  rod(at(6.4),at(7.2),.64,hide);
  if (bridge) {
    rod(at(8,-3.25),at(8,3.25),1.65,0x926338);
    for (const s of [-1,1]) rod(at(8,s*2.2),at(8,s*2.77),1.74,steel);
  } else if (pose.job==="Retrofitting") {
    rod(at(8,-3.4),at(8,1),.26,steel,1.28);
    rod(at(8,1),at(8,3.2),1.06,brass);
  } else {
    rod(at(8,-2.64),at(8,2.81),1.11,steel);
    rod(at(8,2.81),at(8,3.34),1.26,era<3?steel:finish.steel+0x989a91);
  }
}

// The carry clip places both palms relative to the neck (art/citizen.py).
// Keep the handles in the hands while the axle follows the ground.
function pushCart(m,pose,age,neck){
  const [nx,ny,nz]=neck, iron=finish.steel+0x535858, oak=finish.wood+0x93613a;
  const modern=age>=9, frame=modern?iron:oak, rim=modern?0x282929:0x4e3725;
  const grip=[nx+5.35,ny,nz-6.79], axle=17, radius=5.6;
  const wheels=[];
  for(const side of [-1,1]){
    const y=side*7, [px,py]=m.point([axle,y,0]);
    const z=walkingHeight(px,py)-m.z+radius;
    wheels.push([axle,y,z]);
    const angle=-pose.cycle*19/(2*Math.PI*radius);
    const point=(i,d,r)=>{
      const a=angle+i*Math.PI/8;
      return [axle+Math.cos(a)*r,y+side*d,z+Math.sin(a)*r];
    };
    const hub=point(0,0,0);
    for(let i=0;i<16;i++){
      m.quad(point(i,-.68,radius),point(i+1,-.68,radius),point(i+1,.68,radius),point(i,.68,radius),rim);
      m.quad(point(i,.68,radius),point(i+1,.68,radius),point(i+1,.68,radius-.81),point(i,.68,radius-.81),frame);
      if(!(i%2))m.joint(hub,point(i,0,radius-.38),.37,frame);
    }
    m.joint(hub,point(0,1.4,0),1.15,iron);
    const [x,v,h]=grip, hand=[x,v+side*3.5,h];
    m.joint([x-1,hand[1],h],hand,.61,0x503623);
    m.joint(hand,[axle,y*.72,z+1.2],.65,frame);
  }
  m.joint(...wheels,.86,iron);
  // Roll the bed across the axle, independently of the operator's stride.
  const height=m.z;
  m.z+=(wheels[0][2]+wheels[1][2])/2;
  const bank=Math.atan2(wheels[1][2]-wheels[0][2],14);
  m.roll=Math.sin(bank);m.rollCos=Math.cos(bank);
  for(const y of [-4,-2,0,2,4])m.box(axle,y,.8,14,1.93,1.1,frame);
  for(const s of [-1,1]){
    for(const x of [11,23])m.box(x,s*5.4,1,.78,.84,7,frame);
    for(const z of [2.1,5])m.box(axle,s*5.4,z,14,.59,1.5,modern?0x697876:oak);
  }
  const {resource,amount}=pose.load;
  const rows=clamp(Math.ceil(amount/8),1,4);
  if(resource==="timber"){
    for(let i=0;i<rows;i++)for(let j=0;j<3-i%2;j++)
      felledLog(m,9+i%2,j*3.1-3.1+i%2*1.55,3.3+i*2.48,25-j*.42,.14,1.5);
    for(const x of [12,22]){
      const z=4.75+(rows-1)*2.48;
      for(const s of [-1,1])m.joint([x,s*5.4,1.5],[x,s*3.3,z],.31,0xc39e64);
      m.joint([x,-3.3,z],[x,3.3,z],.31,0xc39e64);
    }
  }else{
    for(let i=0;i<rows;i++){
      const x=14+i%2*6,y=i<2?-2.4:2.4;
      m.band(x,y,1.9,5.7,4.5,5,finish.cloth+0xb99156,1.07,8);
      m.band(x,y,6.9,6,4.7,1,0x62462e,1,8);
      for(const a of [-1,1])for(const d of [-1,1])
        m.round(x+a*1.32,y+d,7,1.35,2,pose.job==="Hunting"?0x8a4d36:d>0?0xa03c25:0xc88b35,.64,7);
    }
  }
  m.z=height;m.roll=0;m.rollCos=1;
}

// The baked hammer bottoms out at (20.33, 3.34, 14.08) on frame nine.
function workTrestle(m,pose,age){
  const wood=finish.wood+0x90633c, frame=age>=9?finish.steel+0x566063:wood;
  for(const y of [-2,8]){
    for(const s of [-1,1]){
      const x=20+s*3.4, [px,py]=m.point([x,y,0]);
      m.joint([x,y,walkingHeight(px,py)-m.z-.35],[20+s*.72,y,11],.86,frame);
    }
    m.box(20,y,10.5,5.6,1.8,1.4,frame);
  }
  m.box(20,3,11.8,4.8,16,2,wood);
  m.box(20.3,3.34,13.8,3,2.1,.3,age<2?0x59452f:finish.steel+0x5c6061);
  const f=((pose.tick-pose.since)%7-14/3)/2.3;
  if(f<=0 || m.stillBanners || quietFire())return;
  for(let i=0;i<4;i++){
    const x=20.3+f*(i-1)*3,y=3.34+f*(i%2?5:-5),z=14+f*(6+i)-13*f*f;
    if(z>=13.8)m.tri([x,y,z],[x+.81,y,z],[x,y+.38,z+.53],0xc69454);
  }
}

function timberContact(dx,dy){
  const a=dx+cuttingBlock[0], b=dy+cuttingBlock[1];
  return Math.abs(Math.hypot(a,b)-19)<5 ? [a,b] : null;
}

// The low point of the baked pick stroke is (15.3, .7, 7.9).
// A loose slab at the face stays within reach as the bench recedes.
function breakingRock(m,pose){
  const kind=workerJobs[pose.job][2], tint=cargoTints[kind];
  m.band(16,.7,-2,10,8,7,tint-0x26241d,.85,6);
  m.band(16,.7,5,8.5,6.8,3.1,tint-0x1a1816,.74,6);
  m.tri([13,.5,8.14],[15.5,.7,8.14],[13.7,1.2,8.14],0x4c423a);
  const t=((pose.tick-pose.since)%9-6)/3;
  if(t<=0 || m.stillBanners || quietFire()) return;
  for(let i=0;i<8;i++){
    const a=15.3+(i-3)*t*2,b=.7+(i%2?-1:1)*(4+i)*t;
    const z=8+t*(9+i)-18*t*t;
    m.tri([a,b,z],[a+.85,b+.26,z+.2],[a-.32,b+.54,z+.93],tint);
  }
}

function splittingWood(m,pose){
  const [x,y]=pose.workPoint;
  const block=timberContact(x-pose.x,(y-pose.y)/.62);
  // Other approaches split a short round at the reach of the axe.
  if(!block){
    m.round(19,0,-2,3.6,11,finish.wood+0x60422f,.88,8);
    m.round(19,0,9,2.9,.32,0xc79e69,1,8);
  }
  // The chopping clip contacts at tick six of each nine-tick stroke.
  const t=((pose.tick-pose.since)%9-6)/3;
  if(t<=0 || m.stillBanners || quietFire()) return;
  const reach=block?Math.hypot(...block):19;
  for(let i=0;i<6;i++){
    const a=reach+t*(i-3)*2,b=(i%2?-1:1)*t*(5+i);
    const z=9+t*(11+i)-20*t*t;
    m.tri([a,b,z],[a+.94,b+.33,z+.25],[a-.4,b+.61,z+.69],i%2?0xd6b079:0xaa7741);
  }
}

function workHeading(u, clip, resource, fallback) {
  function aim(dx,dy){
    if(clip==="chop" && resource==="timber"){
      const block=timberContact(dx,dy);
      if(block) return Math.atan2(block[1],block[0]);
    }
    return Math.atan2(dy,dx);
  }
  if (u.workPoint) return aim(u.workPoint[0]-u.x,(u.workPoint[1]-u.y)/.62);
  if (u.job==="Deploying bridge") return state.pontoon?.project?.bank ? Math.PI : 0;
  const building = clip === "build";
  let heading = fallback, nearest = 80;
  const candidates = building ? state.sites : state.resources;
  for (const item of candidates) {
    if (building ? item.side !== u.side : item.kind !== resource) continue;
    if (building && (u.job === "Building" ? item.work >= 100
      : u.job === "Repairing" ? item.hp >= item.max : !item.offline)) continue;
    const dx = item.x - u.x, dy = (item.y - u.y) / 0.62;
    const d = Math.hypot(dx, dy);
    if (d >= nearest) continue;
    nearest = d;
    heading = aim(dx,dy);
  }
  return heading;
}

// Keep a single outgoing pose for two ticks. Reloads, hidden workers and long
// gaps discard history in the renderer. No animation state enters a save.
function citizenPose(u, old, tick) {
  if (u.kind==="d") return scoutPose(u,old,tick);
  if (citizenRig && (u.kind === "n" || u.kind === "r")) return fighterPose(u, old, tick);
  const form = troopFor(u.kind)?.form;
  if("ôõ".includes(u.kind)) return flightPose(u,old,tick);
  if("öøûýòó÷ùúü·".includes(u.kind)){
    // Observe hull travel directly. Enemies have no waypoints, and a
    // stationary ship with a queued route should leave no wake.
    const dx=old ? u.x-old.x : 0, dy=old ? (u.y-old.y)/.62 : 0;
    const moving=Math.hypot(dx,dy)<25 && !!(dx || dy);
    const last=old?.heading ?? u.heading ?? (u.side ? -2.5 : .67);
    const aim=moving ? Math.atan2(dy,dx) : last;
    const turn=Math.atan2(Math.sin(aim-last),Math.cos(aim-last));
    const limit="öøûý".includes(u.kind) ? .78 : .48;
    return {...u,heading:last+clamp(turn,-limit,limit),motionTick:tick,
      gait:old?.motionTick===tick ? old.gait : Number(moving)};
  }
  if (form==="car" || form==="tank" || form==="rocket") return vehiclePose(u,old,tick);
  const mounted = form?.startsWith("horse");
  if (mounted || heroLooks[u.kind] || ["pike","blade","bow","crossbow","gun","sentry","weaver","lancer"].includes(form) || "SBLMik".includes(u.kind)) {
    // Opposing routes are private. Recover direction and stride from two
    // visible positions, and let a stopped rank settle even with a queued order.
    const dx = old ? u.x-old.x : 0, dy = old ? (u.y-old.y)/.62 : 0;
    const distance = Math.hypot(dx,dy);
    const delta = tick-(old?.motionTick ?? tick-1);
    if(!delta && !distance)return {...u,heading:old.heading,bank:old.bank,curvature:old.curvature,gait:old.gait,
      cycle:old.cycle,advance:old.advance,motionTick:tick};
    const travel = distance<25 && delta>0 && delta<=2 ? distance : 0;
    const shot = shotFor(u.id);
    const patient = (u.kind==="M" || u.kind==="i") && u.patient && u.patient!==u.id && !travel && !quietFire() &&
      state.units.find(v=>v.id===u.patient && v.side===u.side && (!v.side || inSight(v.x,v.y)));
    // A recorded shot lasts a whole second. Once moving, the feet follow
    // travel and armedFigure aligns the weapon only through contact.
    const goal = patient ? [patient.x,patient.y] : !travel && (shot?.[1] ?? u.route?.[0]);
    const aim = goal ? Math.atan2((goal[1]-u.y)/.62,goal[0]-u.x) :
      travel ? Math.atan2(dy,dx) : old?.heading ?? u.heading ?? (u.side ? -2.5 : .67);
    const last = old?.heading ?? aim;
    const turn = Math.atan2(Math.sin(aim-last),Math.cos(aim-last));
    const limit = Math.max(0,delta)*(shot && !travel ? 1.6 : mounted ? .61 : 1.1);
    const heading = last+clamp(turn,-limit,limit);
    const pivot=!travel && !mounted && !shot && !patient && !["sentry","weaver","lancer"].includes(form)
      ? Math.abs(heading-last) : 0;
    const advance = (travel+3.2*pivot)*2*Math.PI/(mounted ? 42 : 23);
    const gait = travel ? 1 : Math.max(.52*pivot,(old?.gait ?? 0)-.5*Math.max(0,delta),0);
    const bank=mounted && travel ? clamp(heading-last,-.42,.42) : 0;
    const curvature=mounted && travel ? clamp((heading-last)/travel,-.021,.021) : 0;
    return {...u, motionTick:tick, gait, advance, heading, bank, curvature, cycle:(old?.cycle ?? u.id*.8)+advance};
  }
  if (u.kind !== "c" || (u.engineer && !citizenRig)) return u;
  const job = u.huntProgress >= 5 ? workerJobs["Gathering food"] : workerJobs[u.job], dest = u.route?.[0];
  const load = u.load?.resource;
  const timber = u.job === "Cutting timber" || load === "timber";
  if (!citizenRig && !timber) return u;
  const direction=observedStep(u,old,tick);
  // Keep the repair order and hammer while the crew waits for a delivery.
  const waiting = u.job==="Repairing" && !u.side && u.workPoint && state.stocks?.[1]===0;
  const clip = load ? "carry" : dest || direction!=null ? "walk" : waiting ? "idle" : job?.[0] ?? "idle";
  const tool = load ? (load === "timber" ? "Bundle" : "Basket") : job ? job[1] : u.engineer ? "Hammer" : "Axe";
  const distance = old ? Math.hypot(u.x - old.x, (u.y - old.y) / 0.62) : 0;
  const advance = distance < 25 ? (distance * 2 * Math.PI) / (load ? 19 : 23) : 0;
  const cycle = (old?.cycle ?? u.id * 0.8) + advance;
  const same = old?.clip === clip && old.tool === tool;
  const since = same ? old.since : tick;
  let heading = u.heading ?? old?.heading ?? (u.side ? -2.5 : 0.67);
  if(direction!=null)heading=direction;
  else if (dest) heading = u.heading ?? Math.atan2((dest[1] - u.y) / 0.62, dest[0] - u.x);
  else if (job && !load && (!same || u.workPoint || u.engineer || u.job === "Hunting")) heading = workHeading(u, clip, job[2], heading);
  let transition;
  if (same && tick - since < 2) transition = old.transition;
  if (!same && old?.clip) {
    const { id, clip, cycle, tool, since, heading } = old;
    transition = { id, clip, cycle, tool, since, heading };
  }
  const farming=clip==="gather" && u.workPoint && state.sites.some(b=>b.kind==="f" &&
    b.side===u.side && b.harvesting && b.x===u.workPoint[0] && b.y===u.workPoint[1]);
  return { ...u, cycle, advance, heading, clip, tool, since, transition, tick, farming, stepping:direction!=null };
}

// One shaft defines the two grips and blade throughout the recovery and strike.
function timberArms(m, lean, chest, skin, coat, loaded, strike) {
  const elbow = (side, grip) => {
    const shoulder = [lean, side * 4, chest];
    const bend = [(lean + grip[0]) / 2 - 1, side * 5, (chest + grip[2]) / 2 - 2.4];
    m.joint(shoulder, bend, 1.9, coat, 1.45);
    m.joint(bend, grip, 1.5, skin, 1.15);
    m.round(...grip, 1.25, 1.5, skin, 0.8, 6);
  };
  if (loaded) {
    for (const side of [-1, 1]) elbow(side, [lean + 5, side * 4, chest - 7]);
    for (const [dx, dz, span] of [[0, 0, 10], [3.2, 0, 9], [1.6, 3, 11]]) {
      const x = lean + 4 + dx, z = chest - 5 + dz;
      // Vary the bark around the circumference and leave a sapwood rim.
      const ring = (side, i, radius) => [
        x + radius * Math.cos(i * Math.PI / 4),
        side * span,
        z + radius * Math.sin(i * Math.PI / 4),
      ];
      for (let i = 0; i < 8; i++) {
        const a = ring(-1, i, 1.84), b = ring(-1, i + 1, 1.84);
        const c = ring(1, i + 1, 1.84), d = ring(1, i, 1.84);
        m.quad(a, d, c, b, finish.wood + (i % 2 ? 0x715238 : 0x846144));
        for (const side of [-1, 1]) {
          const j = side < 0 ? i : i + 1, k = side < 0 ? i + 1 : i;
          const start = ring(side, j, 1.3), end = ring(side, k, 1.3);
          m.quad(ring(side, j, 1.84), ring(side, k, 1.84), end, start, 0xd5ad75);
          m.tri([x, side * span, z], start, end, 0xb67a45);
        }
      }
    }
    return;
  }
  const angle = -0.55 + strike * 2.75;
  const point = (r, edge = 0) => [
    lean + 4.5 + r * Math.sin(angle) + edge * Math.cos(angle),
    0,
    chest + 2 - 6 * strike + r * Math.cos(angle) - edge * Math.sin(angle),
  ];
  elbow(-1, point(-2));
  elbow(1, point(2.5));
  m.joint(point(-4), point(12), 0.78, 0x885a34);
  m.joint(point(11, -1), point(11, 2.8), 1.3, ironTint, 2.3);
  m.joint(point(11, 2.8), point(11, 3.3), 2.3, 0xbcbdb4, 1.9);
}

// A planted foot, moving knee and opposing arm swing share one gait cycle.
// The shot record lasts one second. Sample the linkage and projectile from
// the same clock so pause, scrubbing and reduced motion do not accumulate drift.
function siegeForm(kind) {
  if (kind === "R") return "ram";
  const form = troopFor(kind)?.form;
  return form === "thrower" || form === "cannon" ? form : null;
}
function siegePose(u, old) {
  const aim = shotFor(u.id)?.[1];
  const distance = old ? Math.hypot(u.x - old.x, (u.y - old.y) / .62) : 0;
  const advance = distance < 25 ? distance : 0;
  // Integer steps alternate between two and three pixels. Steer toward
  // the waypoint and hold the firing angle between blows at a blocked gate.
  const waypoint=u.route?.[0];
  const goal = aim || (advance ? waypoint ?? [2*u.x-old.x,2*u.y-old.y] : old ? null : waypoint);
  const heading = goal ? Math.atan2((goal[1] - u.y) / .62, goal[0] - u.x)
    : old?.heading ?? (u.side ? -2.5 : .67);
  return { ...u, heading, advance, gait: Number(advance>0), cycle: (old?.cycle ?? 0) + advance };
}
const siegeRelease = .2;
function siegeMotion(form, kind, time) {
  function ramp(start, end) {
    const f = clamp((time - start) / (end - start), 0, 1);
    return f * f * (3 - 2 * f);
  }
  const reload = ramp(.43, .98);
  if (form === "thrower") {
    const lift = ramp(.01, .32) * (1 - reload);
    const angle = 3.66 - 2.47 * lift;
    const point = d => [6 + d * Math.cos(angle), 0, 39 + d * Math.sin(angle)];
    return { reload, end: point(23), weight: point(-11), launch: point(26) };
  }
  if (form === "ram") {
    const swing = -.59 * ramp(0, .09) + 1.22 * ramp(.09, siegeRelease) -
      .79 * ramp(siegeRelease, .43) + .16 * reload;
    return { reload, offset: 10 * Math.sin(swing), height: 28 - 10 * Math.cos(swing) };
  }
  const mortar = troopFor(kind)?.name === "Steam mortar";
  const bombard = troopFor(kind)?.name === "Bombard";
  const pitch = mortar ? .68 : bombard ? .23 : .14;
  const recoil = 5 * ramp(siegeRelease, .28) * (1 - reload);
  const bore = d => [(d - recoil) * Math.cos(pitch), 0, 19 + (d - recoil) * Math.sin(pitch)];
  const length = mortar ? 17 : bombard ? 25 : 32;
  return { reload, bore, length, launch: bore(length), bombard, mortar };
}

function siegeCarriage(m, u, form, angle, moving, time, stream, coat, skin) {
  const age=u.era ?? state?.ages?.[u.side] ?? 0;
  const oak=age>=9?finish.steel+0x55594e:finish.wood+0x815c3e;
  const end=age>=9?finish.steel+0x393e38:finish.wood+0x523828;
  const iron = 0x464541, rope = 0xb79864;
  const motion = siegeMotion(form, u.kind, time);
  const rod = (a, b, width, tint, tip) => m.joint(a, b, width, tint, tip);
  const shaft = moving ? 0 : motion.reload * 2 * Math.PI;
  const crank = [-23 + 2 * Math.cos(shaft), 19 + 2 * Math.sin(shaft)];
  for (const s of [-1, 1]) {
    m.box(-1, s * 7, 6, 42, 3.6, 5, oak);
    for (const x of [-15, 0, 15]) {
      m.box(x, s * 7, 5.8, 2.1, 4, 5.6, iron);
      m.round(x, s * 7, 11.4, .75, .45, bronzeTint, 1, 6);
    }
    m.box(5, s * 9, 8, 9, 1, 5, coat);
    if(age>=3){
      // Lash spare tackle to the rail between the wheels.
      const y=s*10, strap=age<8?rope:iron;
      if(age<6){
        for(let i=0;i<3;i++)rod([-10,y,8+i*1.22],[-2,y,8+i*1.22],.69,oak);
      }else{
        m.box(-6,y,7,9,3,4.6,end);
        m.box(-6,y,11.6,9.4,3.3,.81,oak);
      }
      for(const x of [-9,-3])m.box(x,y,7,.74,3.53,age<6?4.26:5.68,strap);
    }
    if(age>=8){
      m.box(0,s*8.9,5.2,37,.83,1.7,iron);
      for(const x of [-16,-8,0,8,16])m.box(x,s*9.49,5.57,.84,.53,.85,age===8?bronzeTint:0x88887b);
    }
    rod([-14, s * 6, 9], [-23, s * 6, 19], 1.3, end);
    // The crew stands on the road while the axle follows the ramp.
    // Transform the two upright wrist anchors back into the pitched chassis.
    const [px,py]=m.point([-29,s*9,0]);
    const wristZ=stream ? walkingHeight(px,py)+crank[1]-m.z : crank[1];
    const grip=y=>{
      const level=m.pitch?m.level:1, across=m.roll?m.rollCos:1;
      const along=crank[0]+29*(1-level)-s*9*m.roll*m.pitch;
      const lateral=s*(y+9*(across-1));
      const up=wristZ*level-along*m.pitch;
      return [along*level+wristZ*m.pitch,lateral*across+up*m.roll,up*across-lateral*m.roll];
    };
    rod([-23,s*5,19],grip(5),.77,iron);
    rod(grip(5),grip(13),.67,oak);
  }
  for (let i = -17; i <= 17; i += 4) m.box(i, 0, 9, 3.8, 14, 2, i % 3 ? oak : end);
  if(age>=10){
    for(const s of [-1,1]){
      m.box(-16,s*7,12,6,3,4,iron);
      if(age>=11)m.box(-16,s*7,16,6,3,.92,0x818475);
      if(age>=12)m.box(-16,s*8.58,13.2,3,.47,1.4,finish.glass+0x495f61);
      if(age===13)m.band(-16,s*7,17,5,2.8,2.51,0xabb2ac,.6,6);
    }
  }
  rod([-23, -6, 19], [-23, 6, 19], 1.8, end);
  for (let j = -3; j < 4; j++) rod([-23, j, 19], [-23, j + .8, 19], 2.1, rope);
  if (form === "ram") {
    const { offset, height } = motion;
    for (const s of [-1, 1]) {
      for (const x of [-13, 13]) {
        rod([x, s * 8, 10], [x, s * 7, 29], 1.48, oak);
        rod([x, s * 6, 28], [x + offset, s * 3, height], .64, rope);
        m.box(x + offset, 0, height - 3.7, 1.8, 7.4, 7.4, iron);
      }
      rod([-13, s * 8, 12], [13, s * 7, 27], .95, end);
      m.box(0, s * 7, 27, 36, 2, 2, end);
      for (let j = -18; j < 18; j += 4) {
        const a = [-1, 1].map(k => [j + 2 + k * s * 2, 0, 34]);
        const b = a.map(([x]) => [x, s * 11, 27]);
        m.quad(a[0], a[1], b[1], b[0], j % 3 ? oak : end);
        rod(b[0], b[1], .7, end);
      }
      rod([-18, 0, 34], [18, 0, 34], .85, end);
      m.box(3, 10 * s, 22, 9, 1, 6, coat);
    }
    rod([-18 + offset, 0, height], [26 + offset, 0, height], 3.6, oak);
    rod([24 + offset, 0, height], [30 + offset, 0, height], 4.5, iron, 3.3);
  } else if (form === "thrower") {
    const { end: tip, weight, launch } = motion;
    for (const s of [-1, 1]) {
      const pivot = [6, s * 6, 39];
      for (const x of [-16, 16]) rod([x, s * 7, 10], pivot, 1.92, oak, 1.42);
      rod([-9, s * 7, 21], [9, s * 7, 21], 1, end);
      m.box(6, s * 6, 35, 5, 3.4, 5, coat);
      rod([weight[0], s * 2, weight[2]], [weight[0], s * 3, weight[2] - 5], .6, iron);
    }
    rod([6, -9, 39], [6, 9, 39], 1.63, iron);
    rod(weight, tip, 2.15, oak, 1.05);
    m.box(weight[0], 0, weight[2] - 10, 8, 8, 7, end);
    for (const x of [-2.6, 2.6]) m.box(weight[0] + x, 0, weight[2] - 10, 1, 8.3, 7.3, iron);
    rod(tip, launch, 2, end, 3.8);
    if (time < siegeRelease || time >= .93)
      m.round(launch[0], 0, launch[2] - 2.2, 3.6, 6, finish.rock + 0x898073, .78, 8);
    if (!time || time > .43) rod([-23, 0, 19], tip, .36, rope);
  } else {
    const { bore, length, bombard, mortar } = motion;
    const barrel = bombard ? 0x83613d : 0x474e4c;
    for (const s of [-1, 1]) {
      m.box(-1, s * 5, 11, 21, 3, 8, mortar ? iron : oak);
      rod([0, s * 3, 19], [0, s * 8, 19], 2, iron);
      if (mortar) m.round(-12, s * 5, 10, 2, 13, iron, .78, 7);
    }
    const r = mortar ? 4.9 : bombard ? 4.1 : 2.9;
    // Lathe the gun around its pitched bore, including the recessed muzzle.
    const [dx, , dz] = bore(1).map((v, i) => v - bore(0)[i]);
    const section = (d, radius, i) => {
      const [x, , z] = bore(d), theta = i * Math.PI / 6;
      const radial = radius * Math.sin(theta);
      return [x - dz * radial, radius * Math.cos(theta), z + dx * radial];
    };
    const rings = [[-10, 0], [-9, r, iron], [-8, r + 1, barrel], [-6, r + 1, iron],
      [-5.7, r + .6, iron], [3, r + .5, barrel], [3.2, r + .9, iron], [4.4, r + .9, iron],
      [5, r + .3, iron], [length - 4, r - .3, barrel], [length - 3, r + .45, barrel],
      [length, r + .45, iron], [length, r * .66, barrel], [length - 4, r * .66, 0x171715],
      [length - 4, 0, 0x121311]];
    for (let j = 1; j < rings.length; j++) {
      const [a, ra] = rings[j - 1], [b, rb, tint] = rings[j];
      for (let i = 0; i < 12; i++)
        m.quad(section(a, ra, i), section(a, ra, i + 1),
          section(b, rb, i + 1), section(b, rb, i), tint);
    }
  }
  if (!stream) return;
  const positions = [-1, 1].map(s => m.point([-29, s * 9, 0]));
  for (const [i, [x, y]] of positions.entries()) {
    const cycle = moving ? u.cycle * 2 * Math.PI / 23 + i * Math.PI : shaft;
    drawCitizen(m, stream, { x, y, side: u.side, heading: angle, id: u.id * 2 + i,
      crew:true,era:u.era,tick: 0, since: 0, cycle, clip: moving ? "push" : "winch" }, coat, skin);
  }
}

// The animation and projectile share the same release frame and barrel end.
const stockArms={
  "Ä":{clip:"spanBow",release:.24,length:9},
  "Æ":{clip:"matchlock",release:.30,length:18},
  "È":{clip:"matchlock",release:.22,length:18,rapid:true},
  "Ê":{clip:"breech",release:.16,length:16,rapid:true},
  "Ì":{clip:"supportFire",release:.2,length:17,burst:true},
  "Ð":{clip:"carbineBurst",release:.14,length:12,burst:true}
};

// The muzzle is back on the aim key at each release. Spend more of
// the interval absorbing the kick than moving back into the shoulder.
function burstFrame(elapsed,release) {
  if (elapsed<0) return 2*clamp(1+elapsed/release,0,1);
  if (elapsed>=burstRounds*burstSpacing)
    return 2*(1-clamp((elapsed-burstRounds*burstSpacing-.1)/.34,0,1));
  const fraction=elapsed/burstSpacing;
  const phase=fraction-Math.floor(fraction);
  return 2+Math.min(phase/.32,(1-phase)/.68);
}

function automaticKit(m,arm,axis,neck,hip,coat,age) {
  const [x,y,z]=neck,[a,b,h]=hip;
  const heavy=arm.clip==="supportFire";
  const steel=finish.steel+0x42484a, edge=finish.steel+0x707572;
  const canvas=finish.cloth+(heavy ? 0x706441 : 0x4e5841), strap=0x413b2e;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  // Rolled steel rim on the Gunner, soft field hat with a sloping brim
  // and an earpiece on the Ranger.
  if(age>=12)serviceHeadgear(m,age,neck,coat,edge,true);
  else if (heavy) {
    m.band(x+.25,y,z+3.44,7.9,7.25,.43,steel,.97,14);
    m.band(x+.25,y,z+3.8,6.6,6.2,2.15,0x57573e,.87,14);
    m.band(x+.25,y,z+5.92,5.74,5.4,1.16,0x69694b,.47,14);
  } else {
    m.band(x+.28,y,z+3.26,9.15,8.6,1.12,canvas,.68,14);
    m.band(x+.28,y,z+4.3,6.2,5.85,2.12,canvas,.76,12);
    m.band(x+.28,y,z+4.35,6.28,5.95,.64,strap,.94,12);
    m.round(x,y+2.5,z+2.6,.83,1.6,0x282924);
    rod([x,y+2.7,z+2.6],[x+2.56,y+1.35,z+1.43],.14,steel);
  }
  // Webbing, belt pouches and an ammunition pack follow the crouch.
  const back=(x+a)*.5-4.5;
  const depth=heavy ? 5.6 : 4.3;
  m.band(back,b,h+.72,depth*.84,6.72,1.32,canvas,1.17,8);
  m.band(back,b,h+2,depth,7.84,4.96,canvas,.96,8);
  m.band(back,b,h+6.5,depth+.35,8.16,1.86,canvas,.74,8);
  m.band(back,b,h+6.46,depth+.39,8.2,.24,strap,.99,8);
  for (const s of [-1,1]) {
    const strapX=back-depth*.42;
    rod([strapX,b+s*1.62,h+2],[strapX,b+s*1.62,h+7.25],.27,strap);
    rod([strapX,b+s*1.62,h+7.25],[back,b+s*2,h+8.34],.29,strap);
    m.box(strapX,b+s*1.62,h+5,.68,.84,.58,edge);
    rod([back,b+s*2,h+8],[x,y+s*3.2,z-.55],.62,strap);
    rod([x,y+s*3.2,z-.55],[a+2,b+s*2.6,h+1],.68,canvas);
    m.band(a,b+s*4,h-.65,4,2.74,3.94,canvas,.94,8);
    m.box(a,b+s*4,h+2,4,2.68,.64,strap);
    m.band(x,y+s*3.6,z-1.55,3.85,3.1,1.08,finish.cloth+coat,.89,8);
  }
  if (!heavy) rod([back,b-3,h+6],[back-.96,b-3,h+14],.15,steel);
  automaticWeapon(m,arm,axis);
}

function automaticWeapon(m,arm,axis) {
  const heavy=arm.clip==="supportFire", strap=0x413b2e;
  const steel=finish.steel+0x42484a, edge=finish.steel+0x707572;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  rod(axis(-4.9,0,-.62),axis(.5),1.12,heavy ? 0x69462f : strap,.67);
  rod(axis(.25),axis(.1,0,-2.64),.56,strap);
  rod(axis(-.4,0,.47),axis(6,0,.47),1.07,steel,.89);
  rod(axis(5,0,.62),stockTip(axis,arm),.54,steel,.37);
  rod(axis(arm.length-1.52,0,.72),stockTip(axis,arm),.61,edge);
  if (heavy) {
    // Drum, cooling jacket, front sight and folded bipod.
    rod(axis(3,-1.4,-1.4),axis(3,1.4,-1.4),2.34,steel);
    rod(axis(3,1.4,-1.4),axis(3,1.63,-1.4),1.67,edge);
    rod(axis(6,0,.63),axis(12,0,.63),.92,steel,.78);
    for (let i=7;i<=11;i++) rod(axis(i,0,.63),axis(i+.25,0,.63),.95,edge);
    for (const s of [-1,1]) rod(axis(13,s*.48,.4),axis(8,s*.72,-.8),.24,steel);
    rod(axis(14,0,.7),axis(14,0,1.88),.22,steel);
  } else {
    rod(axis(3,0,-.2),axis(3.6,0,-3.3),.84,steel);
    rod(axis(3.6,0,-3.3),axis(4.2,0,-4.5),.84,steel);
    rod(axis(1,0,1.8),axis(4.5,0,1.8),.71,steel);
    rod(axis(4.5,0,1.8),axis(5,0,1.8),.84,edge);
  }
}

function lineInfantryKit(m,arm,axis,right,neck,hip,frame,coat,steel,brass,age) {
  const rifle=arm.clip==="breech";
  const [x,y,z]=neck,[a,b,h]=hip;
  const wool=rifle ? 0x414936 : 0x292c34, belt=rifle ? 0x513521 : 0xd5c8a6;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  m.band(x,y,z-1.7,7.6,6.7,1.6,finish.cloth+coat,.77,10);
  for (const s of [-1,1]) {
    const shoulder=[x,y+s*3.4,z-.7];
    const center=[(a+x)/2+3.1,b+s*(rifle ? 2.8 : 0),h+6];
    rod(shoulder,center,.53,belt);
    rod(center,[a+2.1,b+(rifle ? s : -s)*3,h+1],.53,belt);
    m.band(...shoulder,3.8,2.86,.87,finish.cloth+coat,.84,8);
  }
  m.box(a+1,b+4,h-1,4,2.3,3.8,0x412e21);
  m.box(a+1,b+5.25,h+.5,1,.24,.88,brass);
  if(age>=9){
    serviceHeadgear(m,age,neck,coat,brass,true);
    const back=(x+a)*.5-4;
    m.band(back,b,h+1,4.6,7.6,7,finish.cloth+workwear[age][1],.93,8);
    for(const q of [-1,1]){
      rod([back,b+q*2,h+8],[x,y+q*3,z-.6],.55,belt);
      m.box(back-2.3,b+q*2,h+1,.5,.58,6.8,belt);
    }
  }else if (rifle) {
    // Short visor, low crown and rolled blanket over a field pack.
    m.band(x+1.4,y,z+3.6,7,5.1,.45,0x2c251d,.94,12);
    m.band(x+.2,y,z+4,5.6,5.1,2.5,wool,1.06,12);
    m.band(x+.2,y,z+4,5.7,5.2,.56,coat,1,12);
    const back=(a+x)/2-4.1;
    m.box(back,b,h+1,4.4,7,7,finish.cloth+0x70634b);
    rod([back,b-4.2,h+8],[back,b+4.2,h+8],1.49,0x91836b);
    for (const s of [-1,1]) rod([back,b+s*2,h+8],[back,b+s*2.44,h+8],1.56,belt);
  } else {
    // Fold three sides of a felt brim up against the crown.
    m.band(x+.3,y,z+3.6,5.8,5.4,2.94,wool,.8,12);
    const rim=i=>{
      const angle=i*Math.PI/9, r=4.13+1.04*Math.cos(3*angle);
      return [x+.3+r*Math.cos(angle),y+r*Math.sin(angle),z+5.2-.91*Math.cos(3*angle)];
    };
    for (let i=0;i<18;i++) {
      m.tri([x,y,z+3.2],rim(i),rim(i+1),finish.cloth+wool);
      rod(rim(i),rim(i+1),.19,0xbca477);
    }
    m.round(x+1,y+3.5,z+5.84,.72,1.36,coat);
  }
  lineWeapon(m,arm,axis,right,frame,steel,brass);
}

function lineWeapon(m,arm,axis,right,frame,steel,brass) {
  const rifle=arm.clip==="breech";
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  rod(axis(-5,0,-1.2),axis(-1),1.22,0x593322,.79);
  rod(axis(-1),axis(arm.length-3),.82,0x75492c,.45);
  rod(axis(0,0,.72),stockTip(axis,arm),.56,steel,.37);
  for (const d of [4,arm.length-4]) rod(axis(d,0,.36),axis(d+.48,0,.36),.86,rifle ? steel : brass);
  rod(axis(.6),axis(.6,0,-1.2),.21,brass);
  if (rifle) {
    const open=clamp(Math.min(frame-5,10-frame),0,1);
    rod(axis(0,0,.6),axis(2,0,.6),.89,steel);
    rod(axis(1,.7,.54),axis(1-open,1.36,1.72-2*open),.36,steel);
    if (frame>=7 && frame<9) rod(right,[right[0]+1.4,right[1],right[2]],.32,brass);
  } else {
    const fall=clamp(frame-1,0,1)*clamp(11-frame,0,1);
    rod(axis(.7,.7,.23),axis(.2+fall,.7,2.24-fall),.36,steel);
    if (frame>=7 && frame<=10) rod(right,axis(14,0,.72),.21,0x98866b);
  }
}

function loadingFrame(time,release,rapid=false) {
  const times=rapid ?
    [0,release/2,release,release+.05,.34,.42,.5,.58,.66,.74,.82,.9,.98] :
    [0,release/2,release,release+.05,.5,.7,.88,1.1,1.32,1.5,1.66,1.84,1.98];
  const i=times.findIndex(t=>t>time);
  if(i<0) return 12;
  if(i===0) return 0;
  const u=(time-times[i-1])/(times[i]-times[i-1]);
  // Keep the firing impulse sharp. Ease the grip into each reload key.
  return i-1+(i<=3?u:u*u*(3-2*u));
}

function stockAxis(left,lock) {
  const dx=left[0]-lock[0], dz=left[2]-lock[2], length=Math.hypot(dx,dz);
  return (d,side=0,h=0)=>[lock[0]+(dx*d-dz*h)/length,lock[1]+side,lock[2]+(dz*d+dx*h)/length];
}

function stockTip(axis,arm) {
  return axis(arm.length,0,arm.clip==="spanBow" ? 1.18 : .72);
}

function stockKit(m,arm,axis,right,neck,hip,frame,coat,steel,brass,age) {
  const [x,y,z]=neck, [a,b,h]=hip;
  const crossbow=arm.clip==="spanBow";
  const wood=0x74452b, hide=0x513324;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  const blend=(p,q,f)=>p.map((v,j)=>v+(q[j]-v)*clamp(f,0,1));
  // Iron kettle brim and padded collar, or a crested morion and bandolier.
  if(age>=7)serviceHeadgear(m,age,neck,coat,brass,true);
  else{
    m.band(x+.4,y,z+3.54,crossbow ? 8.6 : 6.7,6.7,.54,steel,.84,12);
    m.band(x+.4,y,z+4,5.5,5.1,2.54,steel,.57,12);
  }
  m.band(x,y,z-1.6,7.6,6.7,1.85,finish.cloth+coat,.76,10);
  rod([x-1,y+3,z],[a,b+3,h+1],.69,hide);
  m.box(a,b+4,h-1,4,2.64,4.26,hide);
  rod(axis(-5,0,-1),axis(-1),1.36,wood,.85);
  rod(axis(-1),axis(10),.92,wood,.59);
  rod(axis(.7),axis(.7,0,-1.46),.25,brass);
  if (crossbow) {
    for (let j=-1;j<=1;j++) rod([a+j,b+4,h+2],[a+j-.6,b+4.2,h+6+j*.43],.3,0xcebc96);
    const draw=frame<2 ? 1 : frame<3 ? 3-frame : clamp((frame-6)/2,0,1);
    const catchPoint=axis(7-6*draw,0,1.18);
    for (const s of [-1,1]) {
      const tip=axis(8-2*draw,s*9,1.18);
      rod(axis(10,0,1.18),axis(9.6,s*5,1.18),.77,steel,.56);
      rod(axis(9.6,s*5,1.18),tip,.56,steel,.24);
      rod(tip,catchPoint,.13,0xe0ceaa);
      rod(axis(10,s*1.5),axis(12,s*1.3),.24,steel);
    }
    rod(axis(12,-1.3),axis(12,1.3),.25,steel);
    if (frame<2 || frame>=9) {
      const from=frame<2 ? catchPoint : blend(right,catchPoint,frame-9.5);
      const to=frame<2 ? stockTip(axis,arm) : blend([right[0]+6,right[1],right[2]+5],stockTip(axis,arm),frame-9.5);
      rod(from,to,.22,0xdabe89);
      rod(blend(from,to,.78),to,.52,steel,.04);
    }
  } else {
    if(age<7){
      rod([x-2,y,z+5.5],[x+.5,y,z+7.6],.55,steel,.89);
      rod([x+.5,y,z+7.6],[x+3,y,z+5],.89,steel,.37);
    }
    for (let j=0;j<5;j++) {
      const p=blend([x,y+4,z-1],[a+3,b+3,h+2],j/5);
      rod(p,[p[0],p[1]+.23,p[2]-2.4],.5,0x936039);
    }
    rod(axis(0,0,.72),stockTip(axis,arm),.67,steel,.44);
    for (const d of [3,9,17.4]) rod(axis(d,0,.72),axis(d+.45,0,.72),.72,brass);
    const cock=axis(.4+clamp((frame-1)*1.4,0,1.4),.76,1.83);
    rod(axis(1,.76,0),cock,.27,steel);
    m.round(...cock,.26,.5,frame<2 ? 0xe78332 : hide);
    if (frame>=7 && frame<=10) rod(right,axis(14,0,.72),.21,wood);
  }
}

// The Prophet's staff stays in the left hand while the right hand casts.
function staffCrown([x,y,z]) {
  return [x+6,y,z+15];
}

function templeKit(m,priest,anchor,coat,cycle,gait,phase,age) {
  const [x,y,z]=anchor(6), [a,b,h]=anchor(9), left=anchor(0),right=anchor(3);
  const fabric=priest ?
    [0,0xcdb791,0xe2d2ae,0xb8ad92,0xe0d5bd,0xd2c2a0,0xe2c6a5,0xc0b9a5,0xb5ac9c,0xb1b0ab,0x9baba4,0xc3bda8,0xd4d7c7,0xe1e2dc] :
    [0,0x855136,0x803e2f,0x64453a,0x703f49,0x44384c,0x5c3443,0x493d4c,0x494357,0x423f45,0x45494c,0x384b54,0x343e52,0x464458];
  const wool=finish.cloth+fabric[age];
  const lining=finish.cloth+(priest ? 0x705039 : 0x793e2d);
  const trim=finish.steel+0xb88d50, dye=finish.cloth+coat;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  // Overlapping panels open along the stride. Shorten the front when bowing.
  const swing=gait*Math.sin(cycle), hem=Math.max(3,h-10);
  m.band(a,b,h-4,9.7,10.2,5,wool,.82,12);
  m.band(a,b,h,8.6,9.4,1.56,0x503421,.98,12);
  for (const s of [-1,1]) {
    const edge=t=>[a-1+5*s+4*t*swing,b+4.6*t,hem+(s>0 ? 1.3 : -.6)];
    const fold=[a+5*s,b,hem+(s>0 ? 2.5 : -.25)];
    for (const t of [-1,1]) {
      m.quad([a+4*s,b,h],[a+4*s,b+t*3.7,h],edge(t),fold,wool);
      rod(edge(t),fold,.31,lining);
    }
    const top=[a,b+s*3.7,h-1], foot=[a-1+4*s*swing,b+s*4.6,hem];
    const back=[foot[0]-5,foot[1],hem-.6],front=[foot[0]+5,foot[1],hem+1.3];
    m.quad([a-4,top[1],h], [a+4,top[1],h], front,back,wool);
    rod(back,front,.32,lining);
    rod([x+2,y+s*2.5,z-.8],[a+4,b+s*2,h],.86,dye,.72);
    rod([a+4,b+s*2,h],[a+4+s*swing,b+s*2.4,hem+2],.72,lining,.91);
    const elbow=anchor(s<0 ? 12 : 15);
    rod([x,y+s*3.4,z-2],elbow,2.02,wool,1.68);
    rod(elbow,(s<0 ? left : right).map((v,i)=>.4*v+.6*elbow[i]),1.73,lining,1.96);
  }
  m.band(x,y,z-2.5,9.4,11.6,2.6,lining,.59,12);
  m.round(x+3.7,y,z-2,.95,.68,trim);
  // A woven back panel gives way to a bound mantle and a book satchel.
  const back=(x+a)/2-3.85;
  for(const q of [-1,1]){
    const fold=[back-1.6,b+q*3.66,h+(age<5?1:-2)];
    m.quad([x-2.6,y,z],[x-2.3,y+q*3.85,z-1],fold,[back-1.5,b,h-1],wool);
    rod([x-2.3,y+q*3.85,z-1],fold,.42,lining);
  }
  if(age>=4){
    m.box(a-1.4,b-5,h-1.4,4.51,2,4.9,age<9?0x69402c:0x333c40);
    m.box(a-1.4,b-6.07,h+1.61,4.42,.36,1.6,lining);
    rod([x-1.25,y-3.7,z-.4],[a-1.4,b-4.96,h+2],.56,0x664638);
  }
  if(age>=8)m.band(x,y,z-1,7.74,8.46,1.32,wool,.82,10);
  if (priest) {
    // Folded linen coif and a shallow chased bronze offering bowl.
    m.band(x,y,z+3.32,6.26,5.86,age<4?1.94:age<8?3.6:2.4,wool,age<8?.73:.94,12);
    m.band(x,y,z+3.62,6.46,6.02,.64,trim,.98,12);
    rod([x-2,y,z+4],[x-3.5,y,z-2],2.1,wool,2.85);
    const [u,v,w]=left.map((n,i)=>(n+right[i])/2);
    m.band(u,v,w-.5,3.1,3.1,1.74,0x84532e,1.8,14);
    m.band(u,v,w+1.2,5.81,5.81,.38,trim,1,14);
    m.round(u,v,w+1.58,2.5,.18,0x42372a);
    for (const s of [-1,1]) rod([u,v,w+1.65],[u+s*1.41,v+s,w+2.1],.57,0x70764c,.12);
    return;
  }
  // Layered hood, split veil and an open bronze sun wheel.
  m.band(x-.3,y,z+3,6.7,6.7,age<5?3:4.2,wool,age<8?.32:.74,10);
  m.band(x-.3,y,z+3.23,6.76,6.76,.66,lining,.92,10);
  for (const s of [-1,1])
    rod([x-1,y+s*1.8,z+4],[x-2.4,y+s*3,z-.8],1.39,wool,1.96);
  const crown=staffCrown(left);
  const drop=Math.min(16,left[2]-.45);
  const base=[left[0]-.4*drop,left[1],left[2]-drop];
  rod(base,crown,.58,0x68442a,.44);
  rod(base,[base[0]+.52,base[1],base[2]+1.3],.62,trim);
  const rim=t=>[crown[0]+2.55*Math.cos(t),crown[1],crown[2]+2.55*Math.sin(t)];
  for (let j=0;j<12;j++) rod(rim(j*Math.PI/6),rim((j+1)*Math.PI/6),.36,trim);
  m.round(...crown,.99,1.1,Math.abs(phase-.5)<.1 ? 0xffe7ab : 0xbf7039);
}

function specialistKit(m,medic,left,right,neck,hip,coat,steel,brass,phase,impact,age) {
  const [x,y,z]=neck, [a,b,h]=hip;
  const hide=age<9?0x573824:0x343a33;
  const canvas=age<5?0xb59465:age<9?0xd2c6a2:age<12?0x777964:0xb3bfc0;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  // A diagonal strap follows the shoulder as the torso rotates.
  rod([x+.7,y-3,z-.3],[x+3,y,z-3],.57,hide);
  rod([x+3,y,z-3],[a+2.6,b+3,h+1],.57,hide);
  if(age>=7)serviceHeadgear(m,age,neck,coat,brass,true);
  if (medic) {
    const back=(x+a)*.5-4.2, base=h+1;
    m.box(back,b,base,4.2,8.6,7.3,finish.cloth+canvas);
    m.box(back,b,base+6.5,4.6,9,.94,hide);
    for (const s of [-1,1]) {
      m.box(back,b+s*3,base,4.5,.52,7.6,hide);
      m.box(back,b+s*4.36,base+3,3.4,.3,1.1,0x325843);
      m.box(back,b+s*4.36,base+1.8,1.1,.3,3.5,0x325843);
    }
    if(age<7){
      m.band(x+.4,y,z+3.5,5.6,5.1,age<4?1.76:2.7,canvas,age===5?.45:.81,12);
      m.band(x+.4,y,z+3.6,5.75,5.24,.73,coat,.98,12);
    }
    if(age<5){
      for(const q of [-1,1])for(let i=0;i<3;i++)
        rod([back,b+q,base+6],[back-1+i,b+q*2,base+8+i*.6],.44,age===2?0x717037:0x516138,.19);
    }else if(age<9){
      rod([back,b-3.3,base+8.5],[back,b+3.3,base+8.5],1.21,0xe3d3b7);
      if(age>=6)for(const q of [-1,1])m.round(back-2.2,b+q*2,base+2,.86,3,0x7b5137,.74,7);
    }else{
      m.box(back-2.27,b,base+.85,.9,5.6,4,hide);
      m.box(back-2.81,b,base+2,.29,4,.73,0xdfdfc8);
      m.box(back-2.81,b,base+1,.29,.76,2.8,0xdfdfc8);
    }
    const edge=(p,s)=>[p[0]+.6,p[1],p[2]+s*.84];
    rod(edge(left,-1),edge(left,1),1.03,canvas);
    const mid=left.map((v,i)=>(v+right[i])*.5);
    mid[2]-=.68;
    for (const [p,q] of [[left,mid],[mid,right]])
      m.quad(edge(p,-1),edge(p,1),edge(q,1),edge(q,-1),finish.cloth+0xe8dfc6);
    return;
  }
  // A short recurved blade leaves the other hand free for balance.
  if(age<7){
    m.band(x+.4,y,z+3.5,5.65,5.27,age===3?3.5:2.65,workwear[age][1],age===4?.92:.68,10);
    m.band(x+.4,y,z+3.7,5.74,5.32,.73,coat,.98,10);
  }
  if(age>=5)rod([x-2.87,y-3,z-1],[a-3,b+2,h],1.04,hide,.68);
  m.band(x,y,z-1.2,7.3,7,1.9,finish.cloth+coat,.72,10);
  m.box(a,b+3.6,h-1,4,2.5,3.6,hide);
  const angles=[.8,1.41,2.18,1.14,0,-.84,-.63,.1,.8];
  const f=phase*8,i=Math.min(7,Math.floor(f));
  const cut=Math.sin(Math.PI*phase)**3;
  const pitch=angles[i]+(angles[i+1]-angles[i])*(f-i)+
    cut*clamp(Math.atan2(impact-right[2]-1.8,14),-.68,.54);
  const yaw=-cut*Math.atan2(right[1],14);
  const blade=(d,w=0,side=0)=>{
    const reach=d*Math.cos(pitch)-w*Math.sin(pitch);
    return [right[0]+reach*Math.cos(yaw)-side*Math.sin(yaw),
      right[1]+reach*Math.sin(yaw)+side*Math.cos(yaw),right[2]+d*Math.sin(pitch)+w*Math.cos(pitch)];
  };
  rod(blade(-3),blade(1.6),.56,hide);
  rod(blade(-3.5),blade(-2.9),.83,brass);
  rod(blade(1.45,-1.7),blade(1.45,1.7),.42,brass);
  // Two bevels meet at the cutting edge. Keep the spine dark against the glint.
  const sections=[[1.5,0,.74],[8,0,.87],[12,.65,1.08],[14.5,1.86,.02]];
  for (let j=1;j<sections.length;j++) {
    const [d,w,r]=sections[j-1], [e,v,s]=sections[j];
    for (const side of [-.28,.28]) {
      m.quad(blade(d,w+r),blade(d,w,side),blade(e,v,side),blade(e,v+s),steel);
      m.quad(blade(d,w,side),blade(d,w-r),blade(e,v-s),blade(e,v,side),finish.steel+0xb6bbb9);
    }
  }
}

// Stop the thrust early at close range. Hold that same key for the
// entire pulse so the emitter and the beam use one attachment point.
function suitExtension(from,to) {
  const reach=Math.hypot(to[0]-from[0],(to[1]-from[1])/.62);
  return clamp(.75+(reach-14)/34,.54,1);
}

function suitSample(rig,pose) {
  const {attackPhase,extension}=pose;
  if (extension===undefined || extension===1) return citizenSample(rig,pose);
  // A short strike must never play the full-extension key on the way back.
  const strike=citizenSample(rig,{...pose,attackPhase:Math.min(.5,attackPhase)*extension});
  if (attackPhase<=.5) return strike;
  const rest=citizenSample(rig,{...pose,attackPhase:1});
  const t=2*attackPhase-1, weight=t*t*(3-2*t);
  return (channel,i)=>strike(channel,i)*(1-weight)+rest(channel,i)*weight;
}

function suitEmitter(hand) {
  return [hand[0]+2.24,hand[1],hand[2]+.35];
}

function poweredArmour(m,anchor,coat,rank,badge) {
  const [x,y,z]=anchor(6), [a,b,h]=anchor(9);
  const plate=finish.steel+0x657780, rim=finish.steel+0xa6aaa4;
  const graphite=finish.steel+0x313c42, seal=0x262825, glass=finish.glass+0x255263;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  const mix=(p,q,f)=>p.map((v,i)=>v+(q[i]-v)*f);
  // Leave flexible gaps around each bearing and run a piston along
  // the outside of the shin. The tread rests on the baked sole.
  for (const i of [0,1]) {
    const s=i ? 1 : -1, base=18+9*i;
    const thigh=anchor(base), knee=anchor(base+3), heel=anchor(base+6);
    const shoulder=anchor(36+3*i), elbow=anchor(12+3*i), glove=anchor(i*3);
    const outside=(p,d)=>[p[0],p[1]+s*d,p[2]];
    const bearing=(p,r)=>{
      rod(outside(p,-r),outside(p,r),r,graphite);
      rod(outside(p,r),outside(p,r+.42),r*.72,rim);
      rod(outside(p,r+.42),outside(p,r+.55),r*.39,seal);
    };
    rod(mix(thigh,knee,.17),mix(thigh,knee,.77),2.57,plate,2.1);
    bearing(knee,1.94);
    rod(mix(knee,heel,.17),mix(knee,heel,.84),2.17,graphite,1.74);
    const upper=outside(knee,2.04), lower=outside(heel,1.53);
    rod(upper,mix(upper,lower,.55),.59,plate);
    rod(mix(upper,lower,.54),lower,.31,rim);
    const [u,v,w]=heel;
    m.band(u+1,v,w-1.5,6,3.95,.74,seal,.98,8);
    m.band(u+1,v,w-.76,5.88,3.85,2.18,plate,.74,8);
    rod(mix(shoulder,elbow,.23),mix(shoulder,elbow,.82),2.24,graphite,1.72);
    bearing(elbow,1.38);
    rod(mix(elbow,glove,.15),glove,1.71,plate,2.02);
    rod(mix(elbow,glove,.75),mix(elbow,glove,.88),2.08,graphite);
    m.round(...glove,1.83,2.61,graphite,.92,8);
    const [p,q,r]=shoulder;
    m.band(p,q,r-1.74,6.3,5.73,3.42,plate,.79,8);
    m.band(p,q,r-.83,6.32,5.76,.68,coat,.96,8);
    for (let j=1;j<rank;j++) m.box(p-1.6+j*.77,q+s*1.23,r+1.6,.45,1.64,.25,badge);
  }
  // Segmented cuirass follows the hip-to-neck axis during the lunge.
  const waist=[a,b,h], chest=[x,y,z];
  for (let j=0;j<3;j++)
    rod(mix(waist,chest,.09+j*.18),mix(waist,chest,.24+j*.18),4.44,graphite,4.63);
  rod(mix(waist,chest,.56),chest,5.12,plate,4.56);
  rod([x+3.66,y-1.75,z-1],[x+3.66,y+1.75,z-1],.65,coat);
  const pack=(x+a)*.5-4.46;
  m.band(pack,b,h+1,5.3,8.2,8.25,graphite,.86,8);
  for (const s of [-1,1]) {
    rod([pack,b+s*2.34,h+1],[pack,b+s*2.34,h+9],1.63,plate);
    rod([pack,b+s*2.34,h+9],[x-2,y+s*3.1,z],.57,seal);
  }
  for (let j=0;j<4;j++) m.box(pack-2.42,b,h+3+j*1.12,.58,3.42,.52,seal);
  m.band(x+.4,y,z+.5,6.3,5.9,4.83,graphite,.96,10);
  m.band(x+.4,y,z+4.42,6.8,6.37,1.82,plate,.82,12);
  m.band(x+.4,y,z+6.2,5.58,5.23,.79,rim,.62,12);
  for (const s of [-1,1]) {
    rod([x,y+s*2.5,z+3.23],[x,y+s*3.47,z+3.23],1.32,plate);
    rod([x,y+s*3.47,z+3.23],[x,y+s*3.67,z+3.23],.83,graphite);
  }
  m.band(x+2.17,y,z+2.15,3.84,5.45,2.02,glass,.93,8);
  m.box(x+4.03,y,z+3.56,.32,2.46,.31,0x99cdd0);
  const hand=anchor(3), tip=suitEmitter(hand);
  rod(hand,tip,1.84,graphite,1.54);
  rod(mix(hand,tip,.78),tip,1.57,rim);
  rod(tip,[tip[0]+.08,tip[1],tip[2]],1.12,glass);
}

// The second baked channel holds the two gloves, neck and pelvis. Sample
// both channels with the same weights so kit stays attached through a stop.
function armedFigure(m, stream, u, coat, skin, hit, rank, badge, t) {
  const suit=u.kind==="Ô", stock=stockArms[u.kind];
  const priest=u.kind==="i", prophet=u.kind==="k";
  const medic=u.kind==="M" || priest, raider=u.kind==="L" || prophet;
  const gun=u.kind==="É", knight=u.kind==="à", lord=u.kind==="Ú";
  const riding=gun || knight || lord || u.kind==="Â" || u.kind==="Ã";
  const age=u.era ?? state?.ages?.[u.side] ?? 0;
  const hero=heroLooks[u.kind], heroFoot=hero?.weapon==="melee" && !riding;
  const bow = hero?.weapon==="arrow" || u.kind === "B" || u.kind==="Ã", pike = u.kind==="À", sword = heroFoot || u.kind==="Á";
  const time = quietFire() ? 0 : hit ? volleyTime() : stock && u.reloading ? 1+volleyTime() : 0;
  const contact = stock || suit || prophet ? weaponRelease(u.kind) : gun ? carbineRelease : bow ? bowRelease : ballistics.melee[0];
  // The stock kicks in 50 ms. Allow the shoulder longer to settle.
  const recovery=time-contact;
  const attackPhase = suit ? .5*clamp(time/contact,0,1)+.5*clamp((recovery-ballistics.laser[0])/.48,0,1) :
    stock?.beam ? 2/3*clamp(time/contact,0,1)*(1-clamp((recovery-ballistics.laser[0])/.46,0,1)) :
    stock?.burst ? burstFrame(recovery,contact)/3 :
    stock ? loadingFrame(time,contact,stock.rapid)/12 : medic ? (u.patient && !quietFire() ? clamp(volleyTime()/.9,0,1) : 0) :
    time < contact ? .5*time/contact :
    gun ? .5+.125*clamp(recovery/.05,0,1)+.375*clamp((recovery-.05)/.37,0,1) :
    .5+.5*clamp(recovery/.42,0,1);
  const clip=suit ? "powerStrike" : stock ? stock.clip : medic ? "dress" : raider ? "raid" : gun ? "carbine" : riding ? (bow ? "mountedLoose" : "couch") :
    bow ? "loose" : pike ? "levelPike" : sword ? "cut" : "brace";
  const march=suit ? "suitMarch" : stock ? "stockMarch" : medic ? "careMarch" : raider ? "raidMarch" : riding ? null :
    bow ? "bowMarch" : pike ? "pikeMarch" : sword ? "swordMarch" : "guardMarch";
  // Blend back to the stride if an order moves the unit after the burst.
  const strideWeight=suit || stock?.beam ? clamp((recovery-ballistics.laser[0])/.24,0,1) : stock?.burst ? clamp((recovery-burstRounds*burstSpacing)/.16,0,1) : 0;
  // Return to the march after the weapon settles. Never move the release key.
  const recover=suit || stock?.burst || stock?.beam ? strideWeight :
    stock ? clamp((recovery-.08)/.22,0,1) : clamp((recovery-.21)/.21,0,1);
  const strideBlend=recover*recover*(3-2*recover);
  const pose={...u,clip,march,attackPhase,gait:(u.gait ?? 0)*(hit ? strideBlend : 1)};
  if(hit && march && u.advance)pose.legGait=u.gait;
  if (hero) pose.era=hero.age;
  // March replaces the loading pose. Keep loose ammunition stowed
  // until the right hand is back on the loading track.
  const loadFrame=pose.gait ? 0 : attackPhase*12;
  const shot=hit && shotFor(u.id);
  if (shot) {
    // The volley records its origin even if the unit moves during recovery.
    const [from,to] = shot;
    const aim = Math.atan2((to[1]-from[1])/.62,to[0]-from[0]);
    if (suit) pose.extension=suitExtension(from,to);
    const turn = aim-u.heading;
    const alignment=stock?.burst || stock?.beam ? clamp(attackPhase*1.5,0,1) :
      Math.sin(Math.PI*(stock ? Math.min(1,attackPhase*3) : attackPhase));
    pose.heading += Math.atan2(Math.sin(turn),Math.cos(turn))*alignment*(1-strideBlend);
  }
  const baked = suit ? suitSample(stream.rig,pose) : citizenSample(stream.rig,pose);
  const gait=u.gait ?? 0, cycle=u.cycle ?? 0;
  const rise=riding ? saddleRise(cycle,gait) : 0;
  // Absorb the trot above the waist. The same transform drives the
  // equipment sockets, with the heels and pelvis locked to the saddle.
  const sample = riding ? seatedSample(baked,rise,cycle,gait,attackPhase,u.bank ?? 0) :
    marchWeight(baked,cycle,pose.gait,suit);
  drawCitizen(m,stream,pose,coat,skin,sample);
  const anchor = i => [0,1,2].map(j=>sample(1,i+j)/64);
  if (suit) return poweredArmour(m,anchor,coat,rank,badge);
  const left=anchor(0), right=anchor(3), [x,y,z]=anchor(6), hip=anchor(9);
  if (riding) {
    // Loop the reins at the withers when both hands hold a weapon.
    const age=pose.era ?? state?.ages?.[u.side] ?? 5;
    const loop=age<5 ? [6,0,25+rise] : [3,0,26+rise];
    charger(m,u.id,coat,cycle,gait,t,bow || gun ? loop : left,rank,badge,age,!pose.icon,u.curvature);
  }
  const steel=finish.steel+0x747b79, leather=0x593721, brass=rank>1 ? badge : 0xa6814a;
  const shaft=(a,b,r,c,end=r)=>m.joint(a,b,r,c,end);
  for (const side of [0,1]) {
    const glove=side ? right : left, elbow=anchor(12+side*3);
    const at=f=>glove.map((v,j)=>v+f*(elbow[j]-v));
    shaft(at(.18),at(.82),1.04,leather,1.42);
    shaft(at(.7),at(.8),1.44,brass);
  }
  if(!hero && "SBÀÁ".includes(u.kind))fieldDress(m,age,u.kind,[x,y,z],hip,coat);
  if (priest || prophet)
    return templeKit(m,priest,anchor,coat,cycle,pose.gait,attackPhase,age);
  if(riding && !hero) riderDress(m,pose.era ?? state?.ages?.[u.side] ?? 5,[x,y,z],hip,coat,brass,bow);
  if (lord || knight) heroMantle(m,[x,y,z],hip,cycle,gait,knight);
  if (hero) {
    const {age,war}=hero;
    if (age<6) earlyHeroKit(m,age,war,anchor,coat,attackPhase,cycle,gait,
      hit ? Math.hypot(hit[0]-u.x,(hit[1]-u.y)/.62) : 0,
      shot ? (shot[2]?.impact ?? 9)+7/.79+walkingHeight(...hit)-m.z : 17);
    else lateHeroKit(m,age,war,anchor,coat,attackPhase*(1-pose.gait),cycle,pose.gait);
    const cuff=anchor(12);
    const band=f=>cuff.map((v,j)=>v+f*(left[j]-v));
    shaft(band(.38),band(.61),1.55,finish.cloth+(war ? 0x853829 : 0x286261));
    shaft(band(.38),band(.43),1.59,war ? 0xd8ad64 : 0x9acebe);
    for (let i=1;i<rank;i++) {
      shaft(band(.09*i),band(.09*i+.05),1.52,badge);
    }
    if (heroFoot) return;
    if (stock) {
      const axis=stockAxis(left,anchor(18));
      if (stock.beam) beamCarbine(m,stock,axis,war,attackPhase*1.5);
      else if (stock.burst) automaticWeapon(m,stock,axis);
      else lineWeapon(m,stock,axis,right,loadFrame,steel,brass);
      return;
    }
  }
  if (stock?.burst) {
    automaticKit(m,stock,stockAxis(left,anchor(18)),[x,y,z],hip,coat,age);
  } else if (stock) {
    const kit=stock.rapid ? lineInfantryKit : stockKit;
    kit(m,stock,stockAxis(left,anchor(18)),right,[x,y,z],hip,loadFrame,coat,steel,brass,age);
  } else if (medic || raider) {
    specialistKit(m,medic,left,right,[x,y,z],hip,coat,steel,brass,attackPhase,
      shot ? (shot[2]?.impact ?? 9)+7/.79+walkingHeight(...hit)-m.z : 17,age);
  } else if (gun) {
    dragoonKit(m,left,right,brass,steel);
  } else if (bow) {
    const base=[hip[0]-2.8,hip[1]-2.4,hip[2]+1];
    const mouth=[x-4,y+2,z+2];
    shaft(base,mouth,1.53,leather,2.02);
    shaft(mouth,[x-4,y+2.3,z+2.65],2.15,brass);
    for (let j=0;j<5;j++) {
      const a=x-5+j*.48, h=z+6+j%3*.53;
      shaft([a,y+2,z+2],[a-.6,y+3,h],.16,0xc3a67c);
      shaft([a-.48,y+2.8,h-1],[a-.6,y+3,h],.4,0xd9ccb3,.16);
    }
    const [a,b,h]=left;
    const released=time>=contact && time<contact+.39;
    const nock=released ? [a-3.4,b,h] : right;
    const flex=clamp((a-nock[0]-3.4)/6.8,0,1);
    for (const s of [-1,1]) {
      const limb=[a-.8-flex,b-(riding ? s*2.8 : 0),h+s*(riding ? 4.5 : 6)];
      const tip=[a-2.8-flex*3.4,b-(riding ? s*5.4 : 0),h+s*((riding ? 8.8 : 11.8)-flex*1.4)];
      shaft(left,limb,.56,0x966339,.45);
      shaft(limb,tip,.45,leather,.25);
      shaft(tip,nock,.13,0xdfcfa9);
    }
    if (!released) {
      const tip=arrowPoint(nock);
      shaft(nock,tip,.22,0xd3b888);
      shaft([tip[0]-1.7,b,h],tip,.62,steel,.04);
    }
  } else {
    if(hero){
      // Rolled helmet rim, cheek plates and a low crown over the coif.
      m.band(x+.35,y,z+3.54,5.55,5.04,.53,brass,.98,12);
      m.band(x+.35,y,z+4,5.29,4.84,1.65,steel,.82,12);
      m.band(x+.35,y,z+5.65,4.37,4,1.44,steel,.23,12);
      for (const s of [-1,1]) {
        shaft([x+.62,y+s*2.06,z+4],[x+1.23,y+s*1.72,z+1.42],.72,steel,.41);
      }
    }
    if (lord) {
      // Bronze comb and a transverse horsehair crest.
      for (let j=-4;j<=4;j++) {
        const h=z+8.8-.11*j*j;
        shaft([x,y+j*.46,z+5.9],[x,y+j*.79,h],.52,0xc5924e);
        shaft([x,y+j*.79,h],[x-.8,y+j*1.04,h+1.94],.75,0x822e20);
      }
    } else if (knight) {
      m.band(x+.35,y,z+1.66,5.42,4.85,2.48,steel,1,12);
      for (const s of [-1,1])
        shaft([x,y,z+6],[x-4,y+s*2,z+11],1.24,0xe7d6ac,.17);
      shaft([x,y,z+6],[x-1,y,z+9],1.07,brass,.54);
      shaft([x-1,y,z+9],[x-6,y,z+7],1.33,coat,.2);
    } else if (pike) {
      if(age===5 || age===6){
        m.band(x+.3,y,z+3.8,7.4,6.6,.6,steel,.9,12);
        shaft([x+.6,y,z+6],[x+.5,y,z+8.6],1.37,brass,.15);
      }
    } else if (!riding) {
      const size=sword ? .76 : 1;
      const point=(i,r,d)=>[left[0]+d,left[1]+size*r*Math.cos(i*Math.PI/8),left[2]+size*r*Math.sin(i*Math.PI/8)];
      const boss=point(0,0,2.15);
      for (let i=0;i<16;i++) {
        m.tri(point(i,6,.8),point(i+1,6,.8),boss,i%8<2 ? 0xb39a6a : coat);
        m.quad(point(i,6,.8),point(i,6.55,.61),point(i+1,6.55,.61),point(i+1,6,.8),brass);
        m.quad(point(i,6.55,.61),point(i,6.55,0),point(i+1,6.55,0),point(i+1,6.55,.61),leather);
      }
      shaft(left,boss,1.22,leather);
      shaft(boss,point(0,0,3.43),1.9,steel,.78);
    }
    if (sword && (hero || age===4 || age===5)) {
      shaft([x-1.8,y,z+5],[x+.8,y,z+7.6],.72,brass);
      shaft([x+.8,y,z+7.6],[x+2.9,y,z+4],.72,brass);
      shaft([x+2.9,y,z+4],[x+2.85,y,z+2.5],.42,steel);
      for (const q of [-1,1]) {
        m.band(x,q*3.65+y,z-1.5,4.6,3.4,2.1,steel,.74,8);
        m.band(x,q*3.65+y,z-1.6,4.7,3.5,.38,brass,.98,8);
      }
    }
    const thrust=Math.sin(Math.PI*attackPhase)**3;
    const reach=hit ? Math.hypot(hit[0]-u.x,(hit[1]-u.y)/.62) : 0;
    const height=shot ? (shot[2]?.impact ?? 9)+7/.79+walkingHeight(...hit)-m.z : 17;
    const weaponStart=m.vertices.length;
    let shaftTip;
    if (pike) {
      // Derive the axis from both baked grips, then slide the fixed-length
      // shaft through them to accommodate closer ranks.
      const delta=left.map((v,i)=>v-right[i]);
      const length=Math.hypot(...delta);
      // Pivot inside the palms to compensate for ground height. Limit
      // the change to half a unit at either glove, even on a steep bank.
      const center=right.map((v,i)=>v+delta[i]*.5);
      const axis=delta.map(v=>v/length);
      const aim=[Math.max(6,reach-center[0]),-center[1],height-center[2]];
      const distance=Math.hypot(...aim);
      const correction=axis.map((v,i)=>aim[i]/distance-v);
      const mix=thrust**3*Math.min(1,.116/(Math.hypot(...correction)||1));
      const direction=axis.map((v,i)=>v+mix*correction[i]);
      const scale=Math.hypot(...direction);
      const slide=thrust*clamp(distance+length*.5-42,-23,5);
      const along=d=>center.map((v,i)=>v+(d+slide-length*.5)*direction[i]/scale);
      if(u.drop) shaftTip=along(42);
      shaft(along(-13),along(37),.57,0x855732,.42);
      shaft(along(-13.5),along(-11),.71,steel);
      shaft(along(34),along(37),.66,brass);
      shaft(along(37),along(38),.72,steel,1.07);
      shaft(along(38),along(42),1.07,steel,.03);
    } else if (sword) {
      const times=[.97,1.53,2.1,1.03,0,-.69,-.46,.36,.97];
      const f=attackPhase*8, i=Math.min(7,Math.floor(f));
      const pitch=times[i]+(times[i+1]-times[i])*(f-i)+
        thrust*Math.atan2(height-right[2],Math.max(5,reach-right[0]));
      const yaw=thrust*Math.atan2(-right[1],Math.max(5,reach-right[0]));
      const along=d=>[right[0]+d*Math.cos(pitch)*Math.cos(yaw),
        right[1]+d*Math.cos(pitch)*Math.sin(yaw),right[2]+d*Math.sin(pitch)];
      shaft(along(-2.7),along(1.6),.48,leather);
      shaft(along(-3.3),along(-2.6),.76,brass);
      const [a,b,c]=along(1.5);
      shaft([a,b-2.45,c],[a,b+2.45,c],.44,brass);
      shaft(along(1.6),along(15.8),.94,finish.steel+0xb9bdbc,.57);
      shaft(along(15.8),along(18.6),.57,steel,.02);
    } else {
      const forward=Math.max(5,reach-right[0]);
      const pitch=.67+thrust*(Math.atan2(height-right[2],Math.hypot(forward,right[1]))-.67);
      const yaw=thrust*Math.atan2(-right[1],forward);
      const length=riding ? 33 : 26;
      const slide=thrust*clamp(Math.hypot(forward,right[1],height-right[2])-length,-17,6);
      const along=d=>[right[0]+(d+slide)*Math.cos(pitch)*Math.cos(yaw),
        right[1]+(d+slide)*Math.cos(pitch)*Math.sin(yaw),right[2]+(d+slide)*Math.sin(pitch)];
      if(u.drop) shaftTip=along(length);
      shaft(along(-11),along(length-5),riding ? .85 : .55,0x855732,.55);
      shaft(along(length-7),along(length-5),.74,brass);
      shaft(along(length-5),along(length-3.6),.63,steel,1.25);
      shaft(along(length-3.6),along(length),1.25,steel,.04);
      if (riding) {
        shaft(along(1),along(3),1.65,brass,.84);
        const end=along(length-(knight ? 16 : 12));
        m.tri(along(length-6),end,[end[0]-5,end[1]+1,end[2]-3],finish.cloth+coat);
      }
    }
    if(u.drop && !sword) {
      // A released shaft rotates as a rigid object about the grip.
      const grip=m.point(right), tip=m.point(shaftTip);
      const ax=tip[0]-grip[0], ay=(tip[1]-grip[1])/.62;
      const yaw=Math.atan2(ay,ax), pitch=Math.atan2(tip[2]-grip[2],Math.hypot(ax,ay));
      const co=Math.cos(yaw), si=Math.sin(yaw);
      const c=Math.cos(pitch*u.drop), s=Math.sin(pitch*u.drop);
      const v=m.vertices;
      for(let i=weaponStart;i<v.length;i+=stride){
        const dx=v[i]-grip[0], dy=(v[i+1]-grip[1])/.62, dz=v[i+2]-grip[2];
        const along=dx*co+dy*si, slide=along*(c-1)+dz*s;
        v[i]+=co*slide;
        v[i+1]+=.62*si*slide;
        v[i+2]=grip[2]+dz*c-along*s-(grip[2]-m.z-1.25)*u.drop;
      }
      u.released=[weaponStart,v.length];
    }
  }
  if (!riding && !hero) for (let i=1;i<rank;i++) m.round(x+.32,y,z+4+i*.49,2.56-i*.12,.37,badge,1,12);
}

function arrowPoint(nock) {
  return [nock[0]+15,nock[1],nock[2]];
}

// Canvas portraits consume triangles directly, unlike indexed battlefield draws.
let portraitStream;
// Transfer weight over the supporting leg. Mesh and equipment sockets
// share the same displacement in rig coordinates (64 units per map unit).
function marchWeight(sample,cycle,gait,armoured) {
  if (!gait) return sample;
  const shift=Math.sin(cycle)*gait*(armoured?.43:.69);
  const sink=Math.max(0,Math.cos(2*cycle-.48))*gait*(armoured?.89:.53);
  return (channel,i)=>{
    const axis=i%3, value=sample(channel,i);
    const height=sample(channel,i+2-axis);
    const weight=clamp((height/64-3)/11,0,1);
    return value+64*weight*(axis===0 ? .46*gait : axis===1 ? shift : -sink);
  };
}

function infantryPortrait(m,u,coat,skin,rank,badge,t) {
  const stream=portraitStream ??= citizenStream(citizenRig.field);
  stream.count=stream.shadow.length=stream.offsets.length=0;
  if (u.kind==="n" || u.kind==="r") {
    drawCitizen(m,stream,fighterPose({...u,id:0,route:[]},null,0),coat,skin);
    for (let i=1;i<rank;i++) m.round(0,0,15+i*.74,5,.54,badge,1,12);
  } else if (u.kind==="9" || u.kind==="c") {
    const pose=citizenPose({...u,kind:"c",engineer:u.kind==="9",idle:true},null,0);
    drawCitizen(m,stream,{...pose,kind:u.kind},coat,skin);
  } else armedFigure(m,stream,u,coat,skin,false,rank,badge,t);
  for (let i=0;i<stream.faces.length;i++) {
    const offset=stream.elements[i]*stride;
    for (let j=0;j<stride;j++) m.vertices.push(stream.data[offset+j]);
  }
}

function actor(m, u, t, icon = false, stream = null) {
  const { kind: k, x, y, side } = u;
  const style =
    troopFor(k)?.form ||
    {
      S: "guard",
      B: "bow",
      n: "club",
      L: "blade",
      R: "ram",
      r: "sling",
      d: "hound",
      i: "robe",
      k: "robe",
      M: "medic",
      9: "tool",
      c: "tool",
    }[k] ||
    "blade";
  const dest = u.route?.[0],
    hit = !icon && shotFor(u.id)?.[1];
  const target = hit || dest;
  const angle =
    u.heading ?? (target ? Math.atan2((target[1] - y) / 0.62, target[0] - x) : side ? -2.5 : 0.67);
  const moving = u.gait !== undefined ? u.gait > 0 : u.stepping || !!dest && !hit,
    work =
      !moving &&
      !u.load &&
      [
        "Mining gold",
        "Gathering food",
        "Hunting",
        "Deploying bridge",
        "Building",
        "Cutting timber",
        "Mining iron",
        "Repairing",
        "Quarrying stone",
        "Retrofitting",
      ].includes(u.job);
  const carrying = k === "c" && u.load?.resource === "timber";
  const cutting = k === "c" && work && u.job === "Cutting timber" && !hit;
  const cycle = u.cycle ?? (t * (style.startsWith("horse") ? 6 : 4.6) + (u.id || 0) * 0.8),
    step = moving ? Math.sin(cycle)*(u.gait ?? 1) : 0;
  let strike = 0;
  if (hit) {
    const contact = shotFor(u.id)[2]?.weapon === "melee" ? ballistics.melee[0] : .3;
    const phase = volleyTime()/contact;
    strike = quietFire() ? 0 : Math.sin(Math.PI*.5*clamp(phase<=1 ? phase : 1-(phase-1)*.65,0,1));
  } else if (cutting && u.swing !== undefined) strike = u.swing;
  else if (work) strike = Math.pow((1 + Math.sin(t * 3.6 + (u.id || 0))) * 0.5, 2);
  const age = u.era ?? state?.ages?.[side] ?? 0;
  const rank = u.rank || 1,
    badge = [0, 0, 0xc08047, 0xcad5d6, 0xf4c453][rank];
  const coat = pigment(teams[side]),
    metal = finish.steel + (rank > 1 ? badge : ironTint),
    hide = 0x6a4936,
    skin = [0xb6805b, 0xcf9870, 0xa26a49, 0xd7a27c][(u.id || 0) % 4];
  if (icon && !stream && citizenRig && (k==="c" || k==="9" || k==="n" || k==="r" || style.startsWith("horse") || stockArms[k] || "SBÀÁLM".includes(k) || heroLooks[k] || k==="i" || k==="k"))
    return infantryPortrait(m,{...u,id:0,icon,heading:angle,cycle,gait:Number(moving)},coat,skin,rank,badge,t);
  if (stream && (heroLooks[k] || stockArms[k] || ["i","k","S","B","À","Á","Â","Ã","É","M","L","Ô"].includes(k))) {
    armedFigure(m,stream,u,coat,skin,hit,rank,badge,t);
    return;
  }
  if (stream && k==="9" && !u.clip) {
    const pose=citizenPose({...u,kind:"c",engineer:true,idle:true},null,0);
    drawCitizen(m,stream,{...pose,kind:k},coat,skin);
    return;
  }
  if (stream && u.clip && (k === "n" || k === "r")) {
    const phase = u.attacking && !quietFire() ? clamp(volleyTime() / (2 * attackContact), 0, 1) : 0;
    const tool = k === "r" && phase >= .5 && phase < .9 ? null : u.tool;
    const pose={...u,tool,attackPhase:phase};
    if(u.attacking){
      const shot=shotFor(u.id);
      if(shot){
        const [from,to]=shot;
        const turn=Math.atan2((to[1]-from[1])/.62,to[0]-from[0])-u.heading;
        const weight=u.stepping ? Math.sin(phase*Math.PI) : 1;
        pose.heading+=weight*Math.atan2(Math.sin(turn),Math.cos(turn));
      }
      if(u.stepping)Object.assign(pose,{march:"walk",legGait:1,gait:0});
    }
    drawCitizen(m, stream, pose, coat, skin);
    for (let i=1;i<rank;i++) m.round(0,0,15+i*.74,5,.54,badge,1,12);
    return;
  }
  if (stream && u.clip && (u.engineer || (k === "c" && !hit))) {
    drawCitizen(m, stream, u, coat, skin);
    return;
  }
  if (k === "¿" || k === "ÿ" || k === "_") {
    m.place(x, y, angle, 1, icon ? 0 : walkingHeight(x, y));
    machineBody(m,u,angle,cycle,u.gait ?? Number(moving),coat,rank,badge,
      hit && shotFor(u.id),icon ? 0 : volleyTime());
    return;
  }
  if ("øûý".includes(k)) {
    m.place(x, y, angle, icon ? 0.8 : 1, icon ? 0 : 28 + Math.sin(t * 4));
    fleetAircraft(m, k, t, coat, metal, u.hold?.goods,age);
    if (k === "ý")
      for (const s of [-1, 1]) for (let i = 1; i < rank; i++) m.box(6 - 3 * i, s * 12, 1, 2, 7, 2, badge);
    return;
  }
  if(k==="·"){
    m.place(x,y,angle,icon ? .84 : 1,icon?0:relief(x,y)+.48*Math.sin(t*1.5));
    return fishingBoat(m,u,t,age,coat,moving);
  }
  if ("ùúü".includes(k)) {
    m.place(x, y, angle, icon ? 0.74 : 1, icon ? 0 : relief(x, y) + Math.sin(t * 1.4) * 0.6);
    if (k === "ü") {
      patrolShip(m, age, false, coat, metal, moving, t);
      for (const s of [-1, 1]) for (let i = 1; i < rank; i++) m.box(3 + 4 * i, s * 7, 8, 3, 3, 5, badge);
      for (const s of [-1, 1])
        for (const j of [-13, -8]) m.joint([j, 5 * s, 9], [j + 3, 5 * s, 16], 1.9, metal, 1.3);
    } else cargoShip(m, k, coat, metal, moving, u.hold?.goods || u.hold?.crew.length,t,age);
    return;
  }
  if (k === "ö") {
    m.place(x, y, angle, icon ? 0.81 : 1, icon ? 0 : 28 + Math.sin(t * 4));
    const paint = age >= 12 ? 0xb4cdcf : 0xe0ddc6;
    if (age >= 11)
      for (const s of [-1, 1]) {
        m.joint([-12, s * 4, 5], [4, s * 4, 5], 2.2, metal);
        if (age >= 12) {
          m.box(-2, s * 10, 2, 6, 16, 1, paint);
          m.round(-2, s * 16, 2, 4, 3, metal);
          m.round(-2, s * 16, 5, 3, 1, age === 13 ? 0x72ebff : 0x36535a);
        }
      }
    m.joint([-9, 0, 0], [11, 0, 0], 7, paint, 6);
    m.joint([11, 0, 0], [16, 0, 0], 6, 0x29484c, 3);
    m.joint([-8, 0, 0], [-27, 0, 6], 3, coat, 1);
    m.tri([-27, 0, 5], [-31, 0, 13], [-23, 0, 5], coat);
    for (const s of [-1, 1]) {
      m.joint([-9, 5 * s, -8], [12, 5 * s, -8], 0.9, metal);
      for (const i of [-5, 7]) m.joint([i, 3 * s, -3], [i, 5 * s, -8], 0.8, metal);
      m.box(0, 7 * s, -1, 8, 1, 2, 0x38745c);
      m.box(0, 7 * s, -4, 2, 1, 8, 0x38745c);
    }
    m.box(0, 0, 5, 2, 2, 8, metal);
    for (let i = 0; i < 4; i++) {
      const a = t * 18 + (i * Math.PI) / 2;
      m.joint([0, 0, 13], [22 * Math.cos(a), 22 * Math.sin(a), 13], 0.85, metal);
    }
    return;
  }
  if (k === "÷") {
    m.place(x, y, angle, icon ? 0.67 : 1, icon ? 0 : relief(x, y) + Math.sin(t * 1.4) * 0.5);
    m.box(-2, 0, 0, 61, 19, 8, 0x394753);
    m.box(0, 0, 7, 76, 24, 3, 0x586471);
    for (const s of [-1, 1]) {
      m.box(0, 11 * s, 9, 72, 0.7, 0.4, coat);
      m.quad([27, 9 * s, -4], [42, 0, 1], [38, 0, 8], [27, 9 * s, 8], 0x414d55);
      if (moving && s===1) sternWake(m,t,31,10);
    }
    for (let i = -30; i <= 30; i += 10) m.box(i, -2, 9, 6, 0.8, 0.3, 0xf6ebc7);
    for (const y of [-8, 4]) m.box(0, y, 9, 71, 0.5, 0.4, 0xe9b651);
    if (age >= 11) {
      m.quad([-32, -11, 10], [-30, -19, 10], [16, -11, 10], [12, 0, 10], 0x65707b);
      m.joint([-31, -15, 10.5], [20, -4, 10.5], 0.6, 0xe8dfab);
      m.round(-7, 8, 30, 2.8, 4, 0xf1f2ed, 0.65);
      if (age >= 12)
        for (const a of [-24, 22]) {
          m.round(a, 10, 10, 3, 6, metal, 0.5);
          m.box(a, 10, 16, 4, 2, 1, age >= 13 ? 0x78f6ff : coat);
        }
    }
    m.box(-7, 8, 12, 16, 5, 8, 0x72818b);
    m.box(-5, 8, 17, 12, 6, 3, coat);
    m.box(-7, 8, 22, 1, 1, 10, metal);
    for (let i = 1; i < rank; i++) m.box(6 + i * 5, 8, 11, 3, 3, 5, badge);
    for (const dx of [-25, 18]) {
      m.box(dx, -2, 10, 10, 1.6, 2, 0xc9d4d7);
      m.tri([dx + 4, -2, 11], [dx - 2, -7, 11], [dx - 2, 3, 11], 0xe8e9dd);
    }
    return;
  }
  if ("òóôõ".includes(k)) {
    const plane = "ôõ".includes(k),
      heavy = "óõ".includes(k);
    const size = (icon ? 0.78 : 1) * (heavy ? 1.13 : 1);
    m.place(
      x,
      y,
      angle,
      size,
      icon ? 0 : plane ? (u.altitude ?? 25) : relief(x, y) + Math.sin(t * 1.7),
    );
    if(plane && !icon && !m.stillBanners){
      m.roll=Math.sin(u.bank || 0);
      m.rollCos=Math.cos(u.bank || 0);
    }
    if (plane && heavy && age >= 12) return flyingWing(m, age, coat, rank, badge);
    for (let i = 1; i < rank; i++)
      for (const s of [-1, 1]) {
        if (plane) m.box(-3, s * (5 + i * 3), 1.5, 11, 1.9, 0.6, badge);
        else m.box(13 - i * 4, s * 6, 3, 2.5, 2, 6, badge);
      }
    if (rank >= 3 && !plane) m.box(-8, 0, 5, 11, 12, 4, metal);
    if (rank === 4 && !plane) m.tri([-8, 0, 19], [-8, 0, 25], [-19, 0, 22], badge);
    if (!plane && age >= 8) return patrolShip(m, age, heavy, coat, metal, moving, t);
    if (plane) {
      const paint = age >= 12 ? 0x424f5a : heavy ? 0x696d56 : 0x939ea0;
      m.joint([-22, 0, 0], [12, 0, 0], 3.4, paint, 5);
      m.joint([12, 0, 0], [23, 0, 0], 5, paint, 0.5);
      m.round(6, 0, 3, 3, 3, 0x284558);
      for (const s of [-1, 1]) {
        const tip = s * (heavy ? 29 : 23);
        const sweep = age === 10 ? 5 : age === 11 ? -4 : -10;
        m.quad(
          [age >= 12 ? 14 : 9, 0, 1],
          [sweep, tip, 1],
          [sweep - 7, tip, 1],
          [age >= 12 ? -19 : -7, 0, 1],
          paint,
        );
        if (age === 10) {
          const a = t * 25;
          m.joint([5, 9 * s, 0], [10, 9 * s, 0], 2.6, paint, 1);
          for (const d of [-1, 1])
            m.joint(
              [10, 9 * s, 0],
              [10, 9 * s + Math.sin(a) * d * 8, Math.cos(a) * d * 8],
              0.84,
              0x352e24,
              0.5,
            );
        } else m.joint([-14, 9 * s, 0], [-10, 9 * s, 0], 1.5, age === 13 ? 0x75edff : 0xf79c56, 2.3);
        if (age >= 12) m.tri([-21, 4 * s, 1], [-23, 10 * s, 10], [-9, 4 * s, 1], coat);
        m.quad([-13, 0, 0], [-20, 12 * s, 1], [-24, 12 * s, 1], [-22, 0, 0], coat);
        m.joint([-10, 9 * s, 0], [4, 9 * s, 0], 2.3, metal);
        m.box(sweep - 1, s * 17, 1, 5, 3, 0.5, coat);
      }
      if (age < 12) m.tri([-23, 0, 1], [-21, 0, 12], [-10, 0, 1], coat);
    } else {
      m.box(-4, 0, 0, 37, 14, 7, 0x503523);
      m.box(-4, 0, 7, 37, 14, 1, 0xc49b68);
      for (const s of [-1, 1]) {
        m.quad([14, 7 * s, 0], [27, 0, 3], [27, 0, 9], [14, 7 * s, 8], hide);
        m.tri([14, 7 * s, 8], [27, 0, 9], [14, 0, 8], 0xc49b68);
        for (let i = -18; i < 13; i += 7) m.box(i, 7 * s, 4, 3, 4, 2, metal);
        if (moving && s===1) sternWake(m,t,21,7);
      }
      for (const i of heavy ? [-12] : [-13, 6]) {
        m.joint([i, 0, 7], [i, 0, 40], 1, hide);
        for (let j = 0; j < 2; j++) {
          let h = 36 - j * 12;
          m.joint([i,-11,h],[i,11,h],.56,hide);
          const sail = (q,f) => [i+3*f+2.2*Math.sin(Math.PI*f),q*(9+2*f),h-10*f];
          for (let f=0;f<1;f+=.25)
            m.quad(sail(-1,f),sail(1,f),sail(1,f+.25),sail(-1,f+.25),finish.cloth+0xe2d5b8);
          for (const q of [-1,1]) m.joint([i,0,h],[i-4,q*7,8],.21,hide);
        }
        m.tri([i, 0, 40], [i - 11, 0, 38], [i, 0, 35], coat);
      }
      if (heavy) m.joint([5, 0, 8], [12, 0, 16], 4, metal);
    }
    return;
  }
  const base = icon ? 0 : walkingHeight(x, y);
  if (!icon && siegeForm(k)) m.carriage(x,y,angle);
  else m.place(x, y, angle, 1, base);
  const rod = (a, b, r, color, w = r) => m.joint(a, b, r, color, w);
  if (style==="car") return reconVehicle(m,u,angle,icon,coat,rank,badge,hit && shotFor(u.id));
  if (style==="tank" || style==="rocket") return tankBody(m,u,angle,icon,coat,rank,badge,hit && shotFor(u.id));
  if (siegeForm(k)) {
    const len = 43;
    for (const sign of [-1, 1]) {
      for (let i = 1; i < rank; i++) m.box(10 - i * 5, sign * 12, 11, 3, 2, 5, badge);
      if (rank >= 3) m.box(0, sign * 10, 10, len, 3, 3, metal);
      if (rank === 4) m.box(-10, sign * 10, 14, 10, 2, 3, coat);
      for (let i = -1; i <= 1; i++) {
        if (!i) continue;
        const axle = i * len * 0.35;
        const rim = (j, offset, r) => {
          const theta = (j * Math.PI) / 6 - (u.cycle !== undefined ? cycle / 6 : moving ? t * 3.4 : 0);
          return [axle + r * Math.cos(theta), sign * offset, 6 + r * Math.sin(theta)];
        };
        const hub = [axle, sign * 12, 6];
        for (let j = 0; j < 12; j++) {
          m.quad(rim(j, 9, 6), rim(j + 1, 9, 6), rim(j + 1, 12, 6), rim(j, 12, 6), 0x302d24);
          m.quad(
            rim(j, 12, 6),
            rim(j + 1, 12, 6),
            rim(j + 1, 12, 4.5),
            rim(j, 12, 4.5),
            0x63503b,
          );
          if (j % 2 === 0) rod(hub, rim(j, 12, 5), 0.5, hide);
        }
        rod([axle, sign * 7, 6], [axle, sign * 13, 6], 1.5, metal);
      }
    }
    siegeCarriage(m, u, style, angle, moving, hit && !quietFire() ? volleyTime() : 0, stream, coat, skin);
    return;
  }
  if (style==="hound")
    return canineScout(m,u.id ?? 0,coat,cycle,u.gait ?? Number(moving),u.trot ?? 0,u.bank ?? 0,icon ? 0 : t,false,age,{icon,watch:u.watch});
  const mounted = style.startsWith("horse");
  const rise = mounted ? charger(m,u.id || 0,coat,cycle,u.gait ?? Number(moving),icon ? 0 : t,null,rank,badge,heroLooks[k]?.age ?? age,!icon,u.curvature) : 0;
  const hip = mounted ? 24+rise : 15+Math.abs(step)*.8;
  const breath = icon ? 0 : Math.sin(t * 1.6 + u.id) * 0.32;
  const lean = carrying
    ? 2.6 + Math.abs(step) * 0.45
    : work ? 1 + strike * 6 : hit ? 1 + strike*2.25 : moving ? 1.85 : 1 + breath;
  const robe = style === "robe";
  for (const s of [-1, 1]) {
    // During stance, linear travel back along the stride cancels forward motion.
    let offset = s * step * 6;
    if (cutting) offset = s * 3;
    else if (u.cycle !== undefined && moving)
      offset = (Math.asin(s * step) / Math.PI) * (carrying ? 9.5 : 11.5);
    const foot = [
      mounted ? 1 : offset,
      s * (mounted ? 6 : 2),
      mounted ? 13+rise : 1 + Math.max(0, s * Math.cos(cycle) * (moving ? 4 : 0)),
    ];
    const knee = [mounted ? 5 : 2 + s * step * 3, s * (mounted ? 6 : 2), mounted ? 18+rise : 8 + foot[2] * 0.5];
    rod([0, s * 2, hip], knee, 2.5, 0x564738, 1.7);
    m.band(foot[0]+.91,foot[1],foot[2]-1,4.7,2.96,1.86,0x3c3026,.75,7);
    rod(foot,knee,1.48,0x493729,1.87);
  }
  const chest = hip + 9 + breath - (work ? strike * 3 : 0);
  const linen = [0xb9a58a, 0x97856c, 0xc4b7a1, 0x99775a][(u.id || 0) % 4];
  const plated = style==="blade" || style==="guard";
  const fabric = plated ? finish.steel+0x74797a :
    finish.cloth+(style==="tool" ? linen : robe ? 0xdfd1b5 : 0x515a52);
  // Flared hem, leather baldric and a narrow strip of faction cloth.
  if (!mounted && !robe) m.round(0, 0, hip - 3, 4.6, 5, fabric, 0.8, 8);
  // Narrow waist, broad shoulders. Offset the rings with the action pose.
  const torso = (i,top) => {
    const a = Math.PI*i/4;
    return [(top ? lean : 0)+(top ? 3.9 : 3.6)*Math.cos(a),
      (top ? 5.4 : 4)*Math.sin(a),top ? chest : hip-1];
  };
  for (let i=0;i<8;i++) m.quad(torso(i,false),torso(i+1,false),torso(i+1,true),torso(i,true),fabric);
  if (k==="Ô") {
    m.band(lean-4,0,hip,5,9,11,finish.steel+0x43525a,.82);
    for (const q of [-1,1]) {
      rod([0,q*4,hip+2],[2+step*q*3,q*3,9],1.3,metal);
      m.band(lean,q*5,chest-3,6,5,5,finish.steel+0x657780,.7);
      m.box(lean+2,q*5,chest,1.3,3,.69,0x82d0db);
    }
  }
  if (style==="gun") {
    m.band(lean-4.7,0,hip+2,4,7,7,finish.cloth+0x76684d,.9);
    m.box(lean-5,0,hip+8,4,7.4,1.2,hide);
    for (const q of [-1,1]) rod([lean-6,q*2,hip+5],[lean-4,q*2,chest],.49,hide);
  }
  m.band(lean,0,chest-1.36,8.4,11,1.55,finish.cloth+coat,.86,8);
  m.band(lean,0,chest,6.8,8.8,1.1,fabric,.59,8);
  rod([lean + 1, -4, chest], [4, 2, hip + 2], 0.85, 0x61422c);
  m.box(2, 2.5, hip + 0.4, 2, 2, 2.7, 0x705138);
  if (robe) {
    const wool=finish.cloth+(k==="k" ? 0x614458 : 0xdfcba6);
    const pleat=(i,top)=>{
      const a=i*Math.PI/10, r=top ? 3.75 : i%2 ? 6.3 : 5.5;
      return [r*Math.cos(a),r*Math.sin(a),top ? hip+3 : hip-11+.45*Math.sin(3*a)];
    };
    for (let i=0;i<20;i++) m.quad(pleat(i,false),pleat(i+1,false),pleat(i+1,true),pleat(i,true),wool);
  }
  m.round(0.4, 0, hip + 2, 4.5, 1.4, hide);
  m.round(lean, 0, chest, 2, 2, skin);
  m.band(lean+.86,0,chest+1,4,3.4,2,skin,1.3,8);
  m.band(lean+.56,0,chest+3,5.7,4.6,3.2,skin,.88,10);
  for (const q of [-1,1]) {
    m.round(lean+.1,q*2.23,chest+2.65,.49,1.3,skin);
    rod([lean+3,q*.46,chest+4],[lean+2.68,q*1.61,chest+3.89],.24,0x50392c,.13);
  }
  const hero = heroPower(k);
  if (hero) {
    const trim = hero.role === "War" ? 0xe2b856 : 0x92d9db;
    const cape = hero.role === "War" ? 0x81362b : 0x244873;
    const hem = -7 - 2 * step;
    m.quad([lean - 3, -5, chest], [lean - 3, 5, chest], [hem, 6, hip - 5], [hem, -6, hip - 5], cape);
    rod([hem, -6, hip - 5], [hem, 6, hip - 5], 0.65, trim);
    m.round(lean, 0, chest + 5, 3.4, 1.4, trim);
    for (const j of [-1, 1]) m.box(lean, j * 5, chest, 5, 3, 1.6, trim);
  }
  if (rank > 1) {
    m.round(lean, 0, chest + 4.9, 3.6, 1.6, badge);
    for (const s of [-1, 1]) m.box(lean, s * 4, chest - 1, 5, 3, 3, badge);
    if (rank >= 3) {
      rod([0, 0, hip + 2], [lean, 0, chest - 2], 4.7, 0x67747a, 5.5);
      m.round(lean, 0, chest + 6, 3.2, 2, badge, 0.5);
    }
    if (rank === 4) {
      m.quad(
        [lean - 3, -4, chest],
        [lean - 3, 4, chest],
        [-9, 5, hip - 4 + step],
        [-9, -5, hip - 4 + step],
        coat,
      );
      rod([lean, 0, chest + 8], [lean - 5, 0, chest + 10], 1.7, badge);
    }
  }
  const civilian = style === "tool" || robe;
  m.round(lean, 0, chest + 4.7, 2.95, 2.3, k === "9" ? bronzeTint : civilian ? 0x503829 : metal, 0.53);
  m.round(lean - 1, 0, chest + 2.7, 2.35, 2.4, k === "9" ? bronzeTint : civilian ? 0x503829 : metal, 1);
  m.band(lean+3.05,0,chest+2.84,1.06,1.12,1.41,skin,.4,6);
  if (!civilian) {
    const plate = finish.steel+(age < 3 ? 0x9d7547 : age < 8 ? 0x687075 : 0x474c48);
    m.round(lean,0,chest+4.5,3.25,.56,plate);
    if (k==="Ô") m.band(lean+2,0,chest+2.5,3.5,5,2,0x294247,.87,8);
    m.round(lean-.34,0,chest+6,2.61,1.14,plate,.44,8);
    const armored = ["blade","pike","horse","guard"].includes(style);
    for (const q of [-1,1]) {
      m.box(lean-.2,q*2.59,chest+2.28,2,.73,2.47,plate);
      if (armored) {
        m.round(lean,q*4.47,chest-2.45,2.46,2.94,plate,.72,7);
        m.round(lean,q*4.47,chest-2.56,2.54,.47,bronzeTint,.96,7);
        m.joint([lean+3.5,q*2.65,chest-1],[3.85,q*1.77,hip+3],.65,plate,.34);
      }
    }
    m.box(4.72,0,hip+2,1.1,2.32,1.55,bronzeTint);
    if (style.includes("bow")) {
      m.joint([-4,-2,hip],[-4,3,chest+2],2.18,hide,1.85);
      for (let j=0;j<4;j++) m.joint([-5+j*.64,3,chest],[-5+j*.67,4,chest+4+j%2],.32,0xc9ba95);
    }
  }
  if (style === "tool" && u.job === "Gathering food") {
    m.round(lean, 0, chest + 5, 4.5, 0.6, 0xbb9457);
    m.round(lean, 0, chest + 5.5, 3, 2.4, 0xb68e51, 0.5);
  }
  if (style==="guard" || style==="pike") {
    rod([lean+2,0,chest+6],[lean-1,0,chest+8],1.15,coat,1.47);
    rod([lean-1,0,chest+8],[lean-5,0,chest+6],1.47,coat,.36);
  }
  if (carrying || cutting) {
    timberArms(m, lean, chest, skin, coat, carrying, strike);
    return;
  }
  const bowTime = hit && !quietFire() && style.includes("bow") ? volleyTime() : -1;
  const released = bowTime>=bowRelease && bowTime<.82;
  const pull = bowTime<0 ? 0 : bowTime<bowRelease ? bowTime/bowRelease :
    clamp(1-(bowTime-bowRelease)/.11,0,1);
  let hand;
  for (const q of [-1, 1]) {
    const elbow = [lean + 1 - step * q * 2, q * 5, chest - 4];
    const grip = [4 - step * q * 4 + strike * 5, q * 4, chest - 6 + strike * 4];
    if (["gun", "horsegun", "bow", "crossbow", "horsebow"].includes(style)) {
      grip[0] = q > 0 ? 4 : 10;
      grip[1] = q > 0 ? 3 : 1;
      grip[2] = chest - 1;
      if (q>0 && (style==="bow" || style==="horsebow")) {
        grip[0] = 4-3*pull;
        grip[1] = 2;
        elbow[0] -= 4*pull;
      }
    }
    rod([lean,q*4,chest],elbow,1.89,finish.cloth+coat,1.41);
    m.round(...elbow,1.54,1.14,hide,.96,6);
    m.round(...grip, 1.2, 1.5, skin, 0.8, 6);
    rod(elbow, grip, 1.5, skin, 1.1);
    if (style==="guard" && q<0) {
      // Boss and dished boards share the off-hand grip through the thrust.
      const point=(i,r,depth)=>[grip[0]+depth,grip[1]+r*Math.cos(i*Math.PI/7),grip[2]+r*Math.sin(i*Math.PI/7)];
      for (let j=0;j<14;j++) {
        m.tri(point(j,6,1),point(j+1,6,1),point(0,0,2.6),coat);
        m.quad(point(j,6,1),point(j,6.6,.9),point(j+1,6.6,.9),point(j+1,6,1),bronzeTint);
      }
      rod(point(0,0,2),point(0,0,3.45),1.9,metal,.85);
    }
    if (q > 0) hand = grip;
  }
  const [a, b, h] = hand;
  if (["gun", "horsegun", "crossbow"].includes(style)) {
    rod([0, 4, chest], [10, 1, chest - 1], 1.4, hide, 0.9);
    rod([9, 1, chest - 1], [21, 0, chest - 1], 0.76, metal, 0.56);
    if (style === "crossbow") {
      rod([13,-6,chest],[13,8,chest],.8,hide);
      for (const q of [-1,1]) rod([13,1+q*7,chest],[6,2,chest],.16,0xab9572);
    } else {
      m.box(7,2,chest-1,6,1.6,1.2,metal);
      m.box(18,0,chest-.6,.6,.6,.8,metal);
      rod([3,3,chest-1],[7,2,chest-4],.24,hide);
      rod([7,2,chest-4],[15,.5,chest-1],.24,hide);
    }
  } else if (style.includes("bow")) {
    for (const s of [-1, 1]) {
      const tip = [9-2*pull,1,chest+s*(11-pull)];
      rod([12,1,chest-1],tip,.78,hide,.38);
      rod(tip,released ? [8,1,chest-1] : hand,.18,0xc6bda0);
    }
    if (!released) rod(hand,[20,1,chest],.42,timberTint);
  } else if (style === "guard" || style === "pike" || style === "horse") {
    const thrust = hit ? strike : 0;
    const reach = hit ? Math.hypot(hit[0]-x,(hit[1]-y)/.62) : 0;
    const pitch = .53 + thrust*(Math.atan2(17-h,Math.max(10,reach-a))-.53);
    // Slide the grip back for a close opponent. Keep the shaft rigid.
    const slide = thrust*clamp((reach-a-2)/Math.cos(pitch)-30,-17,5);
    const shaft = d => [a+(d+slide)*Math.cos(pitch),b,h+(d+slide)*Math.sin(pitch)];
    rod(shaft(-12),shaft(24),.82,hide);
    rod(shaft(22),shaft(24),.96,bronzeTint);
    rod(shaft(24),shaft(30),1.43,metal,.08);
  } else if (style === "blade" || style === "club" || style === "tool") {
    const swing = work ? 2.63 * strike - 0.5 : 0.3 + strike * 1.57;
    const tip = [a + 13 * Math.sin(swing), b, h + 13 * Math.cos(swing)];
    rod(hand, tip, 1, style === "blade" ? 0xced1cc : hide, style === "club" ? 2.6 : 0.7);
    if (style === "tool") {
      m.box(...tip, 5, 2, 3, k === "9" ? ironTint : 0x968164);
      if (u.load) {
        m.round(-5, 0, hip + 1, 3.8, 8, 0x946940, 1.16, 8);
        for (const j of [3, 7]) m.round(-5, 0, hip + j, 4.3, 0.75, 0x573d27);
        if (u.load.resource === "timber")
          for (const j of [-2, 0, 2]) rod([-6, j, hip + 6], [-8, j, hip + 14 + j], 1.3, timberTint);
      }
    }
  } else if (robe) rod([a, b, 0], [a, b, chest + 10], 0.9, 0x885830);
  else if (style === "medic") {
    m.box(-4, 0, hip, 5, 10, 8, 0xe2d6bd);
    m.box(-4, 5, hip + 3, 5, 1, 2, 0x365944);
    m.box(-4, 5, hip + 1, 2, 1, 6, 0x365944);
  } else rod(hand, [a + 3, b, h + 9], 0.64, hide);
}

// Rotate the rendered body about its feet along the incoming blow. The
// streamed skin, held equipment and shadow use the same hinge.
function hitBend(age,impact,heavy) {
  // Fast compression, slower recovery and a small counter-swing.
  const t=clamp(age/.32,0,1);
  const strength=clamp(.11+.006*(impact??9),.11,.24);
  return strength*(heavy?.22:1)*Math.sin(1.48*Math.PI*t)*(1-t)**2*2.06;
}

// The first ground contact drives both the body and the surface response.
function fallTiming(u,angle) {
  const form=troopFor(u.kind)?.form;
  const heavy=!!siegeForm(u.kind) || ["tank","car","rocket"].includes(form);
  const mounted=form?.startsWith("horse");
  return {
    heavy, mounted,
    duration:heavy ? .38 : (mounted ? .63 : .49)+.045*Math.sin(u.id*1.72),
    direction:angle+(heavy ? 0 : .38*Math.sin(u.id*2.4))
  };
}
function battlePose(m, stream, pose, t, mark) {
  const a = battleAge(mark), dead = mark.dead;
  const {heavy,mounted,duration,direction} = fallTiming(pose,mark.angle);
  const fall = dead ? clamp(a/duration, 0, 1) : 0;
  // Accelerate through the fall, then absorb contact with a short recoil.
  const settle=clamp((a-duration)/.18,0,1);
  const recoil=Math.sin(Math.PI*settle)*(1-settle);
  const bend = dead ? fall*fall*(1.6-.6*fall)*(heavy ? .38 : 1.51)-recoil*(heavy?.035:.095) :
    hitBend(a,mark.impact,heavy);
  const start = m.vertices.length, count = stream?.count;
  // Freeze breathing and idle cycles once the last pose hits the ground.
  const frozen = dead && a >= duration;
  if (frozen && pose.clip) {
    pose.tick = Math.floor((mark.at+duration)*10);
    pose.since = pose.tick;
  }
  if(dead) pose.drop=clamp((fall-.12)/.88,0,1)**2;
  actor(m, pose, frozen ? (mark.at+duration)*2 : t, false, stream);
  if (!bend) return;
  const bearing=dead ? direction : mark.angle;
  const dx = Math.cos(bearing), dy = Math.sin(bearing);
  const base = walkingHeight(pose.x,pose.y), co = Math.cos(bend), si = Math.sin(bend);
  function pivot(v, first, end) {
    for (let i=first;i<end;i+=stride) {
      if(v===m.vertices && pose.released && i>=pose.released[0] && i<pose.released[1]) continue;
      const dot = (v[i]-pose.x)*dx+(v[i+1]-pose.y)*dy/.62;
      const z = v[i+2]-base;
      if (!dead) {
        // Leave soles, wheels and hooves planted during a nonlethal hit.
        const weight=clamp((z-2)/12,0,1);
        const offset=weight*(dot*(co-1)+(z-2)*si);
        v[i]+=dx*offset;
        v[i+1]+=.62*dy*offset;
        v[i+2]+=weight*((z-2)*(co-1)-dot*si-4*Math.abs(si));
        continue;
      }
      const buckle = heavy ? 0 : clamp(z/(mounted?20:14),0,1)*Math.sin(Math.PI*fall)**2;
      const slide = (mounted ? 3 : heavy ? .6 : 1.5)*settle*(2-settle);
      const shift = dot*(co-1)+z*si*(heavy ? 1 : 1-.19*fall)-3*buckle+slide;
      v[i] += dx*shift;
      v[i+1] += dy*shift*.62;
      const height = z*co-dot*si+fall*2-4*buckle+recoil*(mounted?1.8:1);
      v[i+2] = base+Math.max(.1,heavy ? height*(1-.57*fall) : height*(1-.46*fall));
      if (dead) {
        const shade = 1 - fall*(heavy ? .67 : .31);
        for (let j=3;j<=5;j++) v[i+j] *= shade;
      }
    }
  }
  pivot(m.vertices,start,m.vertices.length);
  if (pose.emitter && !dead) pivot(pose.emitter,0,3);
  if (stream && stream.count>count)
    pivot(stream.data,count*stream.size*stride,stream.count*stream.size*stride);
}

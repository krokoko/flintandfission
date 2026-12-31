// Seeded monuments share a weathered foundation. Keep the plinth level, but bed the loose
// stones in the same terrain triangles the scout walks on.
function ruinMesh(ruin, flat = false) {
  const [x, y] = ruin.pos;
  const ground = flat ? () => 0 : fieldGround();
  const m = new Mesh(), random = siteRandom(x, y);
  m.place(flat ? 0 : x, flat ? 0 : y, -.39, 1, ground(x, y));
  const bed = (u, v) => {
    const [a, b] = m.point([u, v, 0]);
    return ground(a, b) - m.z;
  };
  // Level the steps above the high side of the slope.
  const lift = Math.max(0, bed(0,28)-.5, bed(15,28)-.5, bed(-15,28)-.5,
    bed(28,-12)-3, bed(-28,-12)-3, bed(28,12)-3, bed(-28,12)-3);
  m.z += lift;
  const limestone = [0xb7ae97, 0xc3b89e, 0x948f7e, 0xb8ab8e, 0xa09b88, 0xcac1ad];
  const stone = () => finish.rock + limestone[Math.floor(random() * limestone.length)];

  // Each course has chipped corners and a narrow bevel catching the sun.
  function block(u, v, z, width, depth, height, color = stone(), turn = 0) {
    const a = width / 2, b = depth / 2, r = Math.min(a, b, 2);
    const co = Math.cos(turn), si = Math.sin(turn);
    const notch = () => (.14 + random() * .8) * r;
    const corners = [[-a+notch(),-b], [a-notch(),-b], [a,-b+notch()], [a,b-notch()],
      [a-notch(),b], [-a+notch(),b], [-a,b-notch()], [-a,-b+notch()]];
    const lip = Math.min(.65, height * .22);
    const ring = (h, inset) => corners.map(([dx,dy]) => {
      const px = dx * (1-inset/a), py = dy * (1-inset/b);
      return [u + px*co - py*si, v + px*si + py*co, z + h - random() * lip * .42];
    });
    const base = ring(flat ? Math.max(-z, 0) : 0, 0), edge = ring(height-lip, 0), top = ring(height, lip);
    for (let i=0; i<8; i++) {
      const j = (i+1)%8;
      m.quad(base[i], base[j], edge[j], edge[i], color);
      m.quad(edge[i], edge[j], top[j], top[i], color);
      m.tri(top[i], top[j], [u,v,z+height], color);
    }
  }

  // Broken pavement and three worn steps up to the threshold.
  for (let row=-1; row<=1; row++)
    for (let col=-2; col<=2; col++) {
      if (row===1 && col===2) continue;
      const floor = Math.min(-7,bed(col*12,row*11)-2);
      block(col*12, row*11, floor, 11.8, 10.7, 3.8-floor+random()*.55);
    }
  for (let i=0; i<3; i++)
    for (const side of [-1,1]) {
      const floor = Math.min(-5,bed(side*7.8,19+i*5)-2);
      block(side*7.8, 19+i*5, floor, 15.3, 5, 3-floor-i*1.3);
    }

  const oak = finish.wood + 0x684028, gilt = finish.gold + 0xd7a64e;
  const jade = 0x37665d, shadow = 0x241f19;
  // Both halves of a pitched surface must face the sun on the same side.
  function upperFace(a,b,c,d,color) {
    if ((b[0]-a[0])*(c[1]-a[1]) < (b[1]-a[1])*(c[0]-a[0])) m.quad(d,c,b,a,color);
    else m.quad(a,b,c,d,color);
  }
  let ivy;
  if (ruin.kind === "Library") {
    // A surviving portico with a broken east return and fluted drums.
    for (const [u,v,n] of [[-23,-12,6],[0,-12,6],[23,-12,6],[-23,9,3],[23,9,1]]) {
      block(u,v,4,13,12,3);
      m.round(u,v,7,5.8,2,stone(),.8);
      for (let i=0; i<n; i++) {
        const z = 9+i*5, r = 4.2-i*.14;
        m.round(u,v,z,r,4.94,stone(),.97,14);
        for (let j=0; j<12; j++) {
          const a = j*Math.PI/6;
          m.round(u+(r-.12)*Math.cos(a),v+(r-.12)*Math.sin(a),z,.45,4.85,0xd0c3a8,1,5);
        }
      }
      if (n === 6) {
        m.round(u,v,39,4,3,stone(),1.55);
        block(u,v,42,13,11,2);
      }
    }
    for (let i=-2; i<=2; i++) block(i*12,-12,44,12,11,5);
    m.box(0,-5.9,45,58,1.6,2,jade);
    for (let i=-9; i<=9; i++) m.box(i*3,-5,45,.85,.8,2,gilt);
    block(0,-12,49,64,14,2);
    m.tri([-29,-7,51],[29,-7,51],[0,-7,62],jade);
    for (const d of [-1,1]) {
      upperFace([0,-18,62],[31*d,-18,50],[31*d,-6,50],[0,-6,62],stone());
      for(let i=1;i<6;i++)
        m.joint([5*d*i,-18,62-1.91*i],[5*d*i,-6,62-1.91*i],.55,stone());
      m.joint([0,-6,62],[31*d,-6,50],1.9,stone());
      for (let i=1;i<=3;i++) m.joint([0,-6,52+i],[d*(18-i*4),-6,52+i],.48,gilt);
    }
    // Bronze reading stand, with two pages falling away from the spine.
    block(0,8,4,16,11,2);
    block(0,8,6,10,7,8);
    m.box(0,8,14,19,11,1.5,oak);
    if (!ruin.claimed) for (const d of [-1,1]) {
      upperFace([0,13,16],[9*d,13,17],[9*d,3,21],[0,3,20],0xffe1a0);
      m.joint([d*9,13,17],[d*9,3,21],1,gilt);
      for (let i=0;i<4;i++) m.joint([d*2,6+i*1.6,19.25-i*.64],[d*7,6+i*1.6,19.8-i*.64],.22,oak);
    }
    ivy = [[-26,-4,51,18],[-19,-4,47,8],[22,-4,49,13],[-22,13,24,12],[0,-6,42,9]];
  } else if (ruin.kind === "Fortress") {
    // Offset keep and curtain wall. Break the parapet over the collapsed end.
    for (let i=0;i<7;i++) {
      const z=4+i*5;
      for (let j=0;j<4-(i>4?1:0);j++) block(-7+j*10,-8,z,10,13,5);
      for (let j=0;j<3;j++) block(-20,1-j*9,z,22,9,5);
    }
    for (const [u,v,w,d] of [[-20,-8,27,31],[4,-8,24,16]]) {
      block(u,v,39,w,d,3);
      block(u,v,42,w+2,d+2,2);
      m.box(u,v,44,w-4,d-4,.35,shadow);
      for (let j=-2;j<=2;j++) {
        if (j===1 && u<0) continue;
        m.box(u+j*4,v,44.4,3.85,d-5,.65,finish.wood+(j%2 ? 0x76553d : 0x583e30));
      }
      for (const dx of [-1,1]) block(u+dx*(w/2-2),v,44,5,6,6);
      for (const side of [-1,1]) {
        for (let j=-1;j<=1;j++) block(u+j*9,v+side*(d/2-2),44,6,5,5+random()*4);
      }
    }
    for (const z of [17,30]) {
      m.box(-20,5.6,z,2,.5,7,shadow);
      m.box(-20,5.7,z+4,5,.5,1.2,shadow);
      block(-20,6,z-2,6,2,2);
    }
    m.box(5,-.8,4,17,2,23,shadow);
    for (let i=-3;i<=3;i++) m.box(5+i*2,.4,5,1.8,1,19,oak);
    for (const h of [9,19]) m.box(5,1,h,14,1,1.5,0x37332b);
    block(5,0,26,20,5,3);
    m.round(-24,0,44,.74,19,oak);
    m.quad([-24,0,62],[-17,1,60],[-17,1,53],[-24,0,55],0x893c2d);
    for (const h of [54,58]) m.tri([-17,1,h-1],[-7,-2,h-2],[-17,1,h+2],0x983929);
    ivy = [[-30,7,45,26],[-25,8,44,17],[-11,7,46,11],[13,1,43,18],[22,-1,29,11]];
  } else if (ruin.kind === "Sanctuary") {
    // Tapered votive stone in a broken circle of standing stones.
    for (let i=0;i<=8;i++) {
      const a=i*Math.PI/8, u=28*Math.cos(a), v=7-21*Math.sin(a);
      const n=[3,1,5,6,4,3,2,5,2][i];
      block(u,v,4,10,8,4);
      for (let j=0;j<n;j++) block(u,v,8+5*j,7,6,5,stone(),-a);
      block(u,v,8+n*5,9,8,2);
    }
    for (let j=0;j<3;j++) block(0,-4,4+j*3,24-j*3,20-j*3,3);
    for (let j=0;j<6;j++) {
      const w=15-j*1.35;
      m.band(0,-4,13+j*7,w,w,6.95,finish.rock+(j%2?0x45615c:0x3e5752),(w-1.35)/w);
      m.band(0,-4,13+j*7,w+.4,w+.4,.7,gilt);
      const face=-4+w/2;
      for (const d of [-1,1]) m.joint([0,face-.14,16+j*7],[d*2,face,18+j*7],.48,gilt);
    }
    m.band(0,-4,55,7,7,8,gilt,0);
    // The sun disc is taken from its fork when the shrine is claimed.
    block(0,10,4,16,9,4);
    m.round(0,10,8,4,5,0x55483b,1.6);
    m.round(0,10,13,5.5,.8,shadow);
    if (!ruin.claimed) {
      const rim = i => [8*Math.cos(i*Math.PI/12),10,21+8*Math.sin(i*Math.PI/12)];
      for (let i=0;i<24;i++) {
        m.joint(rim(i),rim(i+1),1.25,gilt);
        if (i%3===0) m.joint([0,10,21],rim(i),.7,gilt);
      }
      m.round(0,10,18,3,5,gilt);
    }
    ivy = [[-21,-6,20,12],[-26,2,34,21],[20,-4,35,17],[27,9,25,12],[-4,4,20,9]];
  } else if (ruin.kind === "Settlement") {
    // Two cottages with exposed rafters, fired clay tiles and a cold hearth.
    for (const [u,v,high] of [[-15,-5,29],[15,-9,19]]) {
      for (let z=4;z<high;z+=5) {
        block(u,v-8,z,26,5,5);
        for (const d of [-1,1]) {
          block(u+d*10.5,v+1,z,5,14,5);
          block(u+d*8.5,v+9,z,9,5,5);
        }
      }
      m.box(u,v+7,4,9,1,high-4,shadow);
      m.box(u,v+10,high-2,27,4,2,oak);
      m.tri([u-12,v+9,high],[u+12,v+9,high],[u,v+9,high+12],0xbca584);
      m.joint([u,v+10,high],[u,v+10,high+12],1.2,oak);
      for (const d of [-1,1]) m.joint([u+d*10,v+10,high],[u,v+10,high+8],.75,oak);
      for (const d of [-1,1]) {
        for (let i=-2;i<=2;i++) m.joint([u,v+i*5,high+13],[u+d*15,v+i*5,high-1],1.15,oak);
        for (let j=0;j<6;j++) for (let i=-3;i<=3;i++) {
          if ((u>0 && d>0 && j<5) || (j>1 && i+j>5) || random()<.09) continue;
          const tile = (t,b) => [u+d*t*2.6,v+i*3.6+b,high+14.5-t*2.38];
          const clay = [0xa24e32,0xc16c45,0x843f29,0xa15a39][Math.floor(random()*4)];
          upperFace(tile(j,-1.8),tile(j,1.8),tile(j+1.16,1.8),tile(j+1.16,-1.8),clay);
          m.joint(tile(j,-1.8),tile(j+1.16,-1.8),.54,clay);
        }
      }
      m.joint([u,v-12,high+15],[u,v+13,high+15],1.4,0x97412c);
    }
    for (let i=0;i<6;i++) block(-23,-9,27+i*4,7,8,4);
    block(-23,-9,51,9,10,2);
    m.box(-23,-9,53,5,6,.25,shadow);
    for (const d of [-1,1]) {
      m.round(d*6,13,4,4,1,stone());
      if (!ruin.claimed) {
        m.round(d*6,13,5,3.6,6,0xa45131,1.24);
        m.round(d*6,13,11,4.45,4,0xba693f,.55);
        m.round(d*6,13,15,2.8,1.5,0xd19c64);
        m.round(d*6,13,16.5,2,1,shadow);
      }
    }
    ivy = [[-26,6,30,17],[-7,6,29,9],[7,2,20,12],[23,2,20,10],[-25,-5,43,9]];
  } else {
    const spring = 34, wall = -9;
    for (const side of [-1,1]) {
      const u = side*17;
      block(u, wall, 4, 15, 17, 3);
      block(u, wall, 7, 13, 15, 2);
      for (let i=0; i<4; i++)
        block(u, wall, 9+i*5, 10.8+random()*.5, 13, 5);
      block(u, wall, 29, 12, 14, 2);
      block(u, wall, 31, 14, 16, 3);
    }
    // Radial wedge stones, including a projecting keystone. The underside
    // is visible through the opening and needs its own intrados faces.
    for (let i=0; i<13; i++) {
      const key = i===6, color = stone();
      const radius = key ? 24 : 21+random()*1.6;
      const face = wall + (key ? 8.3 : 6.3+random()*.45);
      const point = (angle,r,v) => [r*Math.cos(angle),v,spring+r*Math.sin(angle)];
      const section = v => {
        const a = (i+.012)*Math.PI/13, b = (i+.988)*Math.PI/13;
        const inner = key ? 10 : 11.5;
        return [point(a,inner,v), point(a,radius,v), point(b,radius,v), point(b,inner,v)];
      };
      const back = section(wall-6.5), front = section(face);
      // The face is recessed between two raised bands of carved stone.
      for (const [inside,outside] of [[11.6,12.6],[18.7,20.3]]) {
        if (key) continue;
        const lo = (i+.024)*Math.PI/13, hi = (i+.976)*Math.PI/13;
        const A = point(lo,inside,face), B = point(hi,inside,face);
        const C = point(hi,outside,face), D = point(lo,outside,face);
        const a = point(lo,inside+.25,face+.65), b = point(hi,inside+.25,face+.65);
        const c = point(hi,outside-.25,face+.65), d = point(lo,outside-.25,face+.65);
        m.quad(a,b,c,d,finish.rock+0xd7c6a7);
        m.quad(A,B,b,a,color);
        m.quad(C,D,d,c,color);
      }
      m.quad(...back,color);
      m.quad(...front.slice().reverse(),color);
      for (let j=0; j<4; j++) {
        const k = (j+1)%4;
        m.quad(back[j],front[j],front[k],back[k],color);
      }
    }
    // A weathered lozenge cut into the keystone.
    for (const side of [-1,1]) {
      m.tri([0,-.5,47], [side*1.7,-.5,51], [0,.25,51], 0x736349);
      m.tri([0,.25,51], [side*1.7,-.5,51], [0,-.5,55], 0xcebb95);
    }
    // The west wall survives up to the springing. The opposite wall has
    // fallen outwards, leaving its foundation and a scatter of facing stones.
    for (const [u,v,count] of [[-28,-9,5],[-37,-9,3],[-36,2,2],[-36,13,1],[28,-9,2],[38,-9,1]]) {
      const floor = bed(u,v);
      for (let i=0; i<count; i++)
        block(u, v, i ? 4+i*5 : floor-5, 10, 11, i ? 5 : 14-floor, stone(), (random()-.5)*.13);
    }
    ivy = [[-27,-3,29,16],[-32,-3,24,12],[-19,-1,34,10],
    [20,-1,33,14],[28,-3,14,10],[-8,-2,54,7]];
  }
  for (let i=0; i<42; i++) {
    const side = i%3 ? 1 : -1;
    const u = side*(19+random()*25), v = random()*40-15;
    const z = bed(u,v);
    if (i<8) block(u,v,z-1,8+random()*5,6,4+random()*4,stone(),random()*3);
    else outcrop(m,u,v,1+random()*3.1,stone(),random,z);
  }
  // Ivy roots at open joints. Clusters follow the edges of the broken wall.
  for (const [u,v,z,length] of ivy) {
    for (let j=0; j<5; j++) {
      const start = u+(random()-.5)*6, drop = length*(.35+random()*.75);
      let last = [start,v,z];
      for (let h=0; h<drop; h+=.95) {
        const a = start+Math.sin(h*.48+j), b = v+.85+random()*.5;
        const r = .55+random()*.74, dir = random()<.5 ? -1 : 1;
        const root = [a,b,z-h], tip = [a+dir*r,b+.55,z-h-r*1.35];
        const shade = random()<.5 ? 0x4d5e2a : 0x6e8032;
        m.tri(last,root,[a+.19,b,z-h],0x594b30);
        m.tri(root,[a-r*.7,b+.15,z-h-.4*r],tip,shade);
        m.tri(root,tip,[a+r*.8,b+.15,z-h-.33*r],0x849445);
        last = root;
      }
    }
  }
  for (const [u,v] of [[-32,17],[-24,20],[27,13],[38,1],[16,24],[-42,-6]]) {
    const z = bed(u,v);
    for (let i=0; i<18; i++) {
      const a = random()*6.28, r = 3+random()*6;
      const dx = Math.cos(a), dy = Math.sin(a);
      m.tri([u-dy,v+dx,z], [u+dy,v-dx,z], [u+r*dx,v+r*dy,z+random()*7+2],
        i%2 ? 0x869545 : 0x546a32);
    }
  }

  if (ruin.kind && ruin.kind !== "Treasury") return m;

  // Bronze-bound wooden coffer. An open lid and empty well stay visible
  // after the reward has gone, regardless of which side collected it.
  const wood = finish.wood + 0x734429, bronze = finish.gold + 0xc69240;
  block(0,7,4,18,13,2);
  m.box(0,7,6,14,9,1,0x211b14);
  for (const side of [-1,1]) {
    m.box(0,7+side*4,6,14,1,6,wood);
    m.box(side*6.5,7,6,1,8,6,wood);
    m.box(side*5,11.6,6,1.2,.5,6,bronze);
    m.box(0,7+side*4,11.5,14,.95,.7,bronze);
  }
  for (const side of [-1,1]) {
    m.box(0,7+side*4,6,14.2,1.2,.7,bronze);
    m.box(side*7,7,9,.65,3,.95,bronze);
    for (const z of [7,10.6])
      m.box(side*5,12,z,.52,.34,.52,0xf3c369);
  }
  if (ruin.claimed) {
    m.box(0,2,12,14,1.5,8,wood);
    for (const side of [-1,1]) m.box(side*5,2,12,1.2,2,8,bronze);
  } else {
    for (let i=-2; i<=2; i++)
      m.box(0,7+i*1.94,12,14.5,1.91,3.1-i*i*.3,wood);
    m.box(0,11.97,12,14.65,.4,.52,bronze);
    for (const side of [-1,1]) m.box(side*5,7,12,1.25,10,3,bronze);
    m.box(0,12,10,3,.7,3.8,bronze);
    m.box(0,12.42,10.8,.5,.2,1.1,0x2c2518);
  }
  return m;
}

function visibleRuins(info) {
  return info.ruins || (info.ruin ? [info.ruin] : []);
}
const ruinStamps = new Map();
function paintRuin(ctx, ruin) {
  const key = ruin.pos + "/" + ruin.kind + "/" + !!ruin.claimed;
  if (!ruinStamps.has(key)) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 640;
    const brush = canvas.getContext("2d");
    brush.scale(6,6);
    brush.translate(64,68);
    const shade = brush.createRadialGradient(0,0,4,0,0,54);
    shade.addColorStop(0,"#161609bd");
    shade.addColorStop(1,"#16160900");
    brush.save();
    brush.scale(1,.59);
    brush.fillStyle = shade;
    brush.fillRect(-54,-54,108,108);
    brush.restore();
    projectRuin(brush,ruinMesh(ruin,true));
    if (ruinStamps.size>=20) ruinStamps.delete(ruinStamps.keys().next().value);
    ruinStamps.set(key,canvas);
  }
  ctx.drawImage(ruinStamps.get(key),-64,-68,128,640/6);
}

// Sorting whole triangles by their centres breaks intersecting stone courses.
// Resolve depth once per cached stamp, then use a single draw per frame.
function projectRuin(ctx, mesh, factor=6) {
  const {width, height} = ctx.canvas;
  const pixels = ctx.getImageData(0,0,width,height);
  const depth = new Float32Array(width*height).fill(-Infinity);
  const data = mesh.vertices, random = siteRandom(29, 73);
  const point = i => [(data[i]+64)*factor, (68+data[i+1]-.79*data[i+2])*factor, data[i+2]];
  for (let i=0; i<data.length; i+=3*stride) {
    const [ax,ay,az] = point(i), [bx,by,bz] = point(i+stride), [cx,cy,cz] = point(i+2*stride);
    const det = (bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if (Math.abs(det)<.001) continue;
    const right = Math.min(width-1,Math.max(ax,bx,cx)), bottom = Math.min(height-1,Math.max(ay,by,cy));
    const left = Math.max(0,Math.ceil(Math.min(ax,bx,cx))), top = Math.max(0,Math.ceil(Math.min(ay,by,cy)));
    for (let y=top; y<=bottom; y++) for (let x=left; x<=right; x++) {
      const b = ((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det;
      const c = ((y-ay)*(bx-ax)-(x-ax)*(by-ay))/det;
      if (b<0 || c<0 || b+c>1) continue;
      const index = y*width+x, z = az+b*(bz-az)+c*(cz-az);
      if (depth[index]>=z) continue;
      depth[index]=z;
      const grain = .92+random()*.16+.045*Math.sin(.15*x+.27*y);
      const light = grain*(.7+.3*clamp(z/6,0,1));
      for (let j=0; j<3; j++) pixels.data[index*4+j] = data[i+3+j]*light*255;
      pixels.data[index*4+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
}

// Keep clicks on the crown of the arch tied to the actual ground target.
function overRuin(ruin, x, y) {
  const [u, v] = ruin.pos;
  const height = renderer ? .79*relief(u,v) : 0;
  const dx = Math.abs(x-u), dy = y-v+height;
  return dy >= -62 && dy <= 23 && dx < (dy < -26 ? 33 : 43);
}
function restoredFortress(ruin) {
  return ruin.kind === "Fortress" && !!ruin.claimed;
}

// Name, reward preview, and the message after a successful claim.
function ruinDetails(ruin) {
  if(ruin.coin && ["Library","Sanctuary"].includes(ruin.kind))
    return [ruin.kind==="Library"?"Ancient Library":"Sacred Sanctuary",ruin.coin+" coins","You collected "+ruin.coin+" coins"];
  switch (ruin.kind) {
    case "Library": return ["Ancient Library", "Research 20% faster", "Research 20% faster"];
    case "Settlement": return ["Lost Settlement", "2 citizens", "2 citizens joined here"];
    case "Sanctuary": return ["Sacred Sanctuary", "Housing for 4", "Housing for 4"];
    case "Fortress": return ["Forgotten Fortress", "Tower at half health", "Tower claimed · Send workers to repair it"];
    default: return ["Abandoned Treasury", ruin.coin + " coins", "You collected " + ruin.coin + " coins"];
  }
}
function ruinCaption(ruin) {
  const [, reward, result] = ruinDetails(ruin);
  if (ruin.guard) return wardenNames[ruin.guard]+" · "+reward;
  if (!ruin.claimed) return "Send a Canine Scout · " + reward;
  if (ruin.claimed[0] !== 0) return "Claimed by another side";
  return (ruin.coin && !["Library","Sanctuary"].includes(ruin.kind) ? "Empty chest" : "Ruin claimed") + " · " + result;
}

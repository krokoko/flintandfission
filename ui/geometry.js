// Local meters are projected onto the original navigable map. Vertical faces
// keep their depth in the GPU pass. The same meshes supply command thumbnails.
const stoneTint = 0xb2a38b,
  timberTint = 0x765239,
  ironTint = 0x565b57,
  bronzeTint = 0xb1864b;
function regionDistance(r, x, y) {
  return Math.hypot((x - r.pos[0]) / 150, (y - r.pos[1]) / 105);
}
function relief(x, y) {
  let elevation = 0;
  for (const r of state?.info?.regions || []) {
    if (r.kind !== "Plateau" && r.kind !== "Volcano") continue;
    const d = regionDistance(r, x, y);
    if (d < 1)
      elevation =
        r.kind === "Plateau"
          ? 25 * Math.min(1, (1 - d) * 3)
          : 48 * Math.max(0, 1 - d * 1.7) - Math.max(0, 12 - 100 * d);
  }
  // Broad, uneven shoulders beneath the short ripples. All models and
  // ground samples use this same surface, including their contact shadows.
  const roll = Math.sin(.012*x + .016*y + .65*Math.cos(.021*y)) *
    Math.cos(.017*y - .006*x);
  return (
    elevation + 3.4*roll +
    (2.4 * Math.sin(x * 0.026 + y * 0.009) + 2 * Math.cos(0.037 * y) + 1.25 * Math.sin(0.071 * x - 0.05 * y))
  );
}
function groundGrid() {
  const interval=Math.max(22,W/210);
  return {cols:Math.ceil(W/interval),rows:Math.ceil(H/interval)};
}


// Use the same diagonal as groundMesh. Sampling relief directly here
// would put fields and deposits above or below the rendered triangle on slopes.
function fieldGround(){
  const {cols,rows}=groundGrid(), cache=new Map();
  function at(i,j){
    const key=j*(cols+1)+i;
    if(!cache.has(key)) cache.set(key,relief(leftEdge+W*i/cols,topEdge+H*j/rows));
    return cache.get(key);
  }
  return (px,py)=>{
    const x=(px-leftEdge)*cols/W,y=(py-topEdge)*rows/H;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,d=y-j;
    return a+d<=1?at(i+1,j)*a+at(i,j+1)*d+at(i,j)*(1-a-d):
      at(i+1,j)*(1-d)+at(i,j+1)*(1-a)+at(i+1,j+1)*(a+d-1);
  };
}

// Low 24 bits hold the thumbnail color. The high byte selects a GPU finish.
const finish = { copper: 0x28000000, steel: 0x20000000, glass: 0x21000000, cloth: 0x22000000, stone: 0x1000000, slate: 0x2000000, wood: 0x3000000, thatch: 0x4000000, foliage: 0x5000000, rock: 0x7000000, iron: 0x8000000, gold: 0x9000000, cliff: 0xa000000 };
const stride = 7;
class Mesh {
  constructor() {
    this.vertices = [];
    this.place(0, 0);
  }
  place(x, y, angle = 0, size = 1, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.co = size * Math.cos(angle);
    this.si = size * Math.sin(angle);
    this.s = size;
    this.pitch = 0;
    this.roll = 0;
  }
  // Fit a rigid carriage between its axles on the sloping approaches.
  // Release points and the rendered frame use this same transform.
  carriage(x,y,angle) {
    this.place(x,y,angle);
    const axle = 43*.35;
    // Fit the chassis to the four wheel contacts, including crossfall.
    const floor=(d,s)=>walkingHeight(x+d*this.co-s*this.si,y+.62*(d*this.si+s*this.co));
    const rl=floor(-axle,-10.5), rr=floor(-axle,10.5);
    const fl=floor(axle,-10.5), fr=floor(axle,10.5);
    const rear=(rl+rr)/2, front=(fl+fr)/2;
    this.z = (rear+front)*.5;
    const slope = (front-rear)/(2*axle);
    this.level = 1/Math.hypot(1,slope);
    this.pitch = slope*this.level;
    const cross=(rr+fr-rl-fl)*this.level/42;
    this.rollCos=1/Math.hypot(1,cross);
    this.roll=cross*this.rollCos;
  }
  point([x, y, z]) {
    if(this.roll){
      const across=y*this.rollCos-z*this.roll;
      z=z*this.rollCos+y*this.roll;
      y=across;
    }
    if (this.pitch) {
      const along = x*this.level-z*this.pitch;
      z = z*this.level+x*this.pitch;
      x = along;
    }
    return [
      this.x + x * this.co - y * this.si,
      this.y + 0.62 * (x * this.si + y * this.co),
      this.z + z * this.s,
    ];
  }
  face(a, b, d, color) {
    const x = b[0] - a[0],
      y = (b[1] - a[1]) * 1.61,
      z = b[2] - a[2],
      u = d[0] - a[0],
      v = (d[1] - a[1]) * 1.61,
      w = d[2] - a[2];
    const nx = y * w - z * v,
      ny = z * u - x * w,
      nz = x * v - y * u;
    const dot = (-0.55 * nx - 0.32 * ny + 0.77 * nz) / (Math.hypot(nx, ny, nz) || 1);
    // Reflective finishes retain their albedo. The shader lights the visible
    // face after deformation, including structures retained between frames.
    const kind = color >>> 24;
    const light = kind === 32 || kind === 33 ? 1 : .69 + .55 * dot;
    const r = (((color >> 16) & 255) * light) / 255,
      g = (((color >> 8) & 255) * light) / 255,
      bv = ((color & 255) * light) / 255;
    if (kind === 34) {
      // Unrotate to keep the workwear weave attached to the wearer.
      for (const p of [a,b,d]) {
        const x = p[0]-this.x, y = (p[1]-this.y)/.62;
        const along = (x*(this.co-this.si)+y*(this.si+this.co))/(this.s*this.s);
        const u = clamp(Math.round(960+along*18),0,2047);
        const v = clamp(Math.round(420+(p[2]-this.z)*18/this.s),0,2047);
        this.vertices.push(...p,r,g,bv,-(4194304+u*2048+v));
      }
      return;
    }
    const surface = kind;
    this.vertices.push(...a, r, g, bv, surface, ...b, r, g, bv, surface, ...d, r, g, bv, surface);
  }
  tri(a, b, d, k) {
    this.face(this.point(a), this.point(b), this.point(d), k);
  }
  quad(a, b, d, e, k) {
    this.tri(a, b, d, k);
    this.tri(a, d, e, k);
  }
  // Two rings form a frustum, a column, or a hip roof.
  band(x, y, z, w, d, h, color, taper = 1, n = 4) {
    const ring = (s, H) =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) * 2 * Math.PI) / n,
          f = n === 4 ? 0.70710678 : 0.5;
        return [x + w * s * f * Math.cos(a), y + d * s * f * Math.sin(a), H];
      });
    const base = ring(1, z),
      top = ring(taper, z + h);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.quad(base[i], base[j], top[j], top[i], color);
      if (taper) this.tri(top[i], top[j], [x, y, z + h], color);
    }
  }
  box(x, y, z, w, d, h, color) {
    this.band(x, y, z, w, d, h, color);
  }
  round(x, y, z, r, h, color, taper = 1, n = 10) {
    this.band(x, y, z, r * 2, r * 2, h, color, taper, n);
  }
  joint(a, b, width, k, tip = width) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dy, dz) || 1,
      m = Math.hypot(dx, dy);
    const u = m ? [-dy / m, dx / m, 0] : [1, 0, 0],
      v = [(-dz * u[1]) / l, (dz * u[0]) / l, (dx * u[1] - dy * u[0]) / l];
    const ring = (p, r) =>
      [u, v, u.map((x) => -x), v.map((x) => -x)].map((q) => q.map((x, i) => p[i] + r * x));
    const low = ring(a, width),
      high = ring(b, tip);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(low[i], low[j], high[j], high[i], k);
    }
    this.quad(...high, k);
  }
  roof(x, y, z, w, d, h, k) {
    const a = [x - w / 2, y - d / 2, z],
      b = [x + w / 2, y - d / 2, z],
      e = [x - w / 2, y + d / 2, z],
      f = [x + w / 2, y + d / 2, z],
      l = [x - w * 0.41, y, z + h],
      r = [x + w * 0.41, y, z + h];
    this.quad(a, b, r, l, k);
    this.quad(f, e, l, r, k);
    this.tri(e, a, l, k);
    this.tri(b, f, r, k);
    this.joint(l, r, 1.2, 0x54483a);
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      this.joint(
        [x - w * (0.5 - 0.09 * t), y + d * 0.5 * (1 - t), z + h * t],
        [x + w * (0.5 - 0.09 * t), y + d * 0.5 * (1 - t), z + h * t],
        0.36,
        0x77604b,
      );
    }
  }
  paint(context) {
    const a = this.vertices,
      faces = [];
    for (let i = 0; i < a.length; i += stride * 3) faces.push(i);
    const depth = (i) =>
      a[i + 1] +
      a[i + stride + 1] +
      a[i + stride * 2 + 1] +
      0.55 * (a[i + 2] + a[i + stride + 2] + a[i + stride * 2 + 2]);
    faces.sort((i, j) => depth(i) - depth(j));
    for (const i of faces) {
      context.fillStyle = context.strokeStyle =
        "rgb(" + a[i + 3] * 255 + "," + a[i + 4] * 255 + "," + a[i + 5] * 255 + ")";
      context.beginPath();
      for (let j = i; j < i + 3 * stride; j += stride) context.lineTo(a[j], a[j + 1] - 0.79 * a[j + 2]);
      context.closePath();
      context.lineWidth = 0.44;
      context.stroke();
      context.fill();
    }
  }
}
function pigment(hex) {
  return parseInt(hex.slice(1), 16);
}
// Local variations must survive a deposit rebuild without consuming terrain RNG.
function siteRandom(x, y) {
  let seed = Math.imul(Math.round(x * 97), 73856093) ^ Math.imul(Math.round(y * 101), 19349663);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
// Bake four sprays into the spare upper-right quarter of the surface sheet.
// Red is coverage, green is light and blue marks exposed wood. Drawing onto
// black keeps the channels premultiplied when the GPU builds its mip chain.
function paintSprays(brush) {
  const random = siteRandom(71, 313);
  brush.save();
  brush.fillStyle = "#000";
  brush.fillRect(512, 0, 512, 512);
  brush.lineCap = "round";
  for (let tile = 0; tile < 4; tile++) {
    brush.save();
    brush.translate(520 + 256 * (tile % 2), 8 + 256 * Math.floor(tile / 2));
    brush.beginPath();
    brush.rect(0, 0, 240, 240);
    brush.clip();
    const oak = tile === 2, fern = tile === 3;
    const stroke = (x, y, a, b, width, value, bark = false) => {
      brush.strokeStyle = `rgb(255,${Math.round(value)},${bark ? 255 : 0})`;
      brush.lineWidth = width;
      brush.beginPath();
      brush.moveTo(x, y);
      brush.lineTo(a, b);
      brush.stroke();
    };
    stroke(0, 120, 219, 120, fern ? 3 : 7, 116, !fern);
    const pairs = fern ? 13 : oak ? 9 : 8;
    for (let i = 0; i < pairs; i++) {
      for (const side of [-1, 1]) {
        const t = (i + random() * .7) / pairs;
        const x = 5 + t * 198;
        const len = (1 - t * t) * (47 + random() * 61) + 4;
        const dx = Math.min(226 - x, len * (.45 + random() * .51));
        const dy = side * len;
        stroke(x, 120, x + dx, 120 + dy, fern ? 2 : 4, 110 + t * 55, !fern);
        for (let j = 0; j < (fern ? 16 : 15); j++) {
          const u = j / (fern ? 16 : 15), s = j % 2 ? 1 : -1;
          const a = x + dx * u, b = 120 + dy * u;
          const light = 54 + 60 * t + 36 * u + random() * 105;
          if (oak) {
            brush.fillStyle = `rgb(255,${Math.round(light)},0)`;
            brush.beginPath();
            brush.ellipse(a + 5, b + s * 6, 5 + random() * 8, 3 + random() * 6, side * u + s, 0, 7);
            brush.fill();
          } else {
            const l = (fern ? 9 : 13) * (.4 + random() * .7) * (1.3 - u * .63);
            const ex = a + l * (s + .43), ey = b + side * l * (1 - s * .69);
            stroke(a, b, ex, ey, fern ? 3 : 4, light);
            if (!fern) for (let n = 0; n < 5; n++) {
              const f = random();
              stroke(a + (ex - a) * f, b + (ey - b) * f, ex + random() * 18 - 9,
                ey + side * random() * 13, 1.7, light + 12);
            }
          }
        }
      }
    }
    brush.restore();
  }
  brush.restore();
}

// Surface values 16–31 encode a tile and two corner bits. Both passes use
// the same UVs, so the projected shadows have gaps between the leaflets.
function spray(m, tile, root, tip, width, angle, tint) {
  const dx = -width * Math.sin(angle), dy = width * Math.cos(angle);
  const edge = (p, side) => [p[0] + side * dx, p[1] + side * dy, p[2]];
  const start = m.vertices.length;
  m.quad(edge(root, -1), edge(tip, -1), edge(tip, 1), edge(root, 1), tint);
  for (const [i, corner] of [0, 1, 3, 0, 3, 2].entries()) {
    const index = start + i * stride;
    const gain = corner % 2 ? 1.03 : .68;
    for (let j = 3; j < 6; j++) m.vertices[index + j] *= gain;
    m.vertices[index + 6] = 16 + tile * 4 + corner;
  }
}

function woodlandTree(m, x, y, z, h, f, distant, oak = false) {
  const random = siteRandom(m.x + x, m.y + y);
  const birch=oak==="birch";
  const bark = finish.wood + (birch?0xbcb099:0x604630);
  const r = h * (birch ? .022 : oak ? .039 : .029);
  m.round(x, y, z - 2, r, h * (oak ? .68 : .98) + 2, bark, .22, 6);
  const start = random() * 6.28, skirt = .22 + random() * .16;
  const spread = h * (.27 + .095 * random());
  if (!distant) for (let i = 0; i < 5; i++) {
    const a = start + i * 1.26;
    m.tri([x + r * Math.cos(a - .6), y + r * Math.sin(a - .6), z - .8],
      [x + r * 2.6 * Math.cos(a), y + r * 2.6 * Math.sin(a), z - .2],
      [x + .45 * r * Math.cos(a), y + .45 * r * Math.sin(a), z + 1.84 * r], bark);
  }
  if (oak) {
    if(birch && !distant)for(let j=1;j<=4;j++)
      m.round(x,y,z+h*j*.091,r*(1.05-.1*j),.48,0x62554a,.98,6);
    for (let i = 0; i < 9; i++) {
      const a = start + i * 2.4, t = i / 9;
      const radius = h * (birch?.62:1) * (.27 - .19 * t) * (.84 + random() * .4);
      const fork = [x + radius * Math.cos(a), y + radius * Math.sin(a), z + h * (.46 + .46 * t)];
      m.joint([x, y, z + h * (.25 + .36 * t)], fork, r * .46, bark, r * .15);
      for (let j = 0; j < 9; j++) {
        const angle = a + j * 2.4 + random(), len = h * (.11 + .13 * random());
        const tip = [fork[0] + len * Math.cos(angle), fork[1] + len * Math.sin(angle),
          fork[2] + h * (.1 - j * .028 + random() * .1)];
        const light = Math.floor(4 * t + 5 - j * .55 + random() * 2);
        if (distant && j % 2) continue;
        spray(m, 2, fork, tip, len * (birch?.55:.71), angle, (birch?0x53602b:0x364629) + light * 0x070704);
      }
    }
    return;
  }
  for (let i = 0; i < 38; i++) {
    const t = i / 38, a = start + 2.4 * i + random() * .75;
    const reach = spread * (.63 + random() * .73) * (1 - .86 * t);
    const rise = skirt + .08 + t * (.94 - skirt);
    const root = [x, y, z + rise * h];
    const tip = [x + Math.cos(a) * reach, y + Math.sin(a) * reach,
      root[2] - reach * (.12 + .61 * random())];
    const tint = f - 0x171811 + Math.floor(6 * t + random() * 3) * 0x070705;
    if (distant && i % 4 === 2) continue;
    spray(m, i % 2, root, tip, reach * .49, a, tint);
  }
}

function understory(m, x, y, z, size, distant) {
  const random = siteRandom(m.x + x, m.y + y);
  for (let i = 0; i < (distant ? 3 : 7); i++) {
    const a = i * 2.4 + random(), len = size * (.5 + random() * .66);
    const tip = [x + len * Math.cos(a), y + len * Math.sin(a), z + size * (.28 + .48 * random())];
    spray(m, 3, [x, y, z - .4], tip, len * .38, a, i % 2 ? 0x829148 : 0x596d36);
  }
}
function outcrop(m, x, y, r, tint, random, z = 0) {
  const turn = random() * 6.28, tilt = (random() - 0.5) * 0.47;
  const height = r * (0.64 + random() * 0.51);
  const corners = [];
  for (let i = 0; i < 8; i++) {
    const a = turn + (i + random() * 0.48) * Math.PI / 4;
    const width = r * (0.81 + random() * 0.32);
    const dx = width * Math.cos(a), dy = width * Math.sin(a) * 0.85;
    const top = height + dx * tilt, inset = 0.42 + random() * 0.39;
    corners.push([[x + dx, y + dy, z - r * .22],
      [x + dx * 0.91, y + dy * 0.91, z + top * (0.49 + random() * 0.31)],
      [x + dx * inset + r * 0.09, y + dy * inset, z + top * (0.88 + random() * 0.13)]]);
  }
  for (const [i, a] of corners.entries()) {
    const b = corners[(i + 1) % corners.length];
    m.quad(a[0], b[0], b[1], a[1], tint - 0x171612);
    m.quad(a[1], b[1], b[2], a[2], tint);
    m.tri(a[2], b[2], [x + r * 0.08, y, z + height], tint + 0x0a0a08);
  }
}
// Match the six work positions in Worker::assign_site.
const berryTips=[[21,25],[-21,25],[21,-25],[-21,-25],[38,0],[-38,0]].map(([x,y])=>{
  const angle=Math.atan2(-y/.62,-x);
  return [x+13*Math.cos(angle)-2.2*Math.sin(angle), y/.62+13*Math.sin(angle)+2.2*Math.cos(angle)];
});
function bramble(m, random, distant, stage, season = 0) {
  // Seed each cane separately so thinning never relocates the outer shoots.
  const turn=random()*Math.PI*2;
  for (let i = 0; i < 23; i++) {
    const cane=siteRandom(m.x+i*23,m.y-31*i);
    const a = i * 2.4+turn, r = Math.sqrt(i) * 5.1;
    const low = i >= 17;
    // Keep both picking points reachable as outer branches are stripped.
    if (!low && i >= 1 + stage * 4) continue;
    // The gathering hand reaches 13 units forward and 2.2 to the side.
    const [px,py]=low?berryTips[i-17]:[0,0];
    const x = low ? px : Math.cos(a)*r, y = low ? py : Math.sin(a)*r;
    const z = (low ? 9.3 : 13-r*.32+cane()*5)+relief(m.x+x,m.y+y*.62)-m.z;
    const twig = [x, y, z];
    if (low) {
      // Arched canes run from the crown to the six picking points.
      const point=u=>[x*u+3*Math.sin(Math.PI*u+i),y*u,z*u+4*Math.sin(Math.PI*u)];
      let stem=point(.22);
      for(let j=1;j<=7;j++){
        const next=j===7?twig:point(.22+.11*j);
        m.joint(stem,next,.63-j*.046,0x60432d,.58-j*.046);
        for(const side of [-1,1]){
          const u=a+j*2.4+side,dx=Math.cos(u),dy=Math.sin(u);
          const [px,py,h]=stem;
          const tip=[px+dx*5,py+dy*5,h+1.2];
          const edge=[px+dx*2-dy*1.4,py+dy*2+dx*1.4,h+1.5];
          m.tri(stem,tip,edge,finish.foliage+0x546639);
          m.tri(stem,[px+dx*2+dy*1.5,py+dy*2-dx*1.5,h+.6],tip,finish.foliage+0x40512a);
        }
        stem=next;
      }
    }else m.joint([x*.54,y*.54,0],twig,.79,0x57412d,.24);
    for (let j = 0; j < (low?12:24); j++) {
      const angle = j * 2.4 + a, dx = Math.cos(angle), dy = Math.sin(angle);
      const len = (low ? 3.9 : 6.8) * (0.58 + cane() * 0.58);
      const h = z - j * 0.28, slope = cane() * 4 - 2;
      const leaf = (u, v, w) => [x + len * (u * dx - v * dy), y + len * (u * dy + v * dx), h + w];
      const stem = leaf(0, 0, 0), tip = leaf(1, 0, slope), mid = leaf(0.52, 0, slope / 2 + 0.68);
      const color = finish.foliage + (season < 0 ? 0x211206 : 0) + [0x526330, 0x475930, 0x3b512b, 0x334426][Math.floor(j / 6)]
        + (i % 4) * 0x040303;
      for (const s of [-1, 1]) {
        const edge = leaf(0.48, s * 0.32, slope / 2 - 0.32);
        if (distant) {
          m.tri(stem, s > 0 ? tip : edge, s > 0 ? edge : tip, color);
          continue;
        }
        m.tri(stem, s > 0 ? mid : edge, s > 0 ? edge : mid, color);
        m.tri(mid, s > 0 ? tip : edge, s > 0 ? edge : tip, color);
      }
    }
    const fruit = low ? 4 : 2+Math.floor(cane() * 5);
    for (let j = 0; j < fruit; j++) {
      const dx = Math.cos(a + j * 1.9), dy = Math.sin(a + j * 1.9);
      const height = z - cane() * 1.9, radius = .73 + cane() * .27;
      if (j * 4 >= fruit * stage || (season < 0 && j % 2)) continue;
      m.round(x + dx * 1.58, y + 1.9 + dy, height, radius, 1.42,
        season > 0 ? [0xad3024,0x8a2024,0xc65335][j%3] : j === 0 ? 0x702522 : 0x9b3828, 0.67, 5);
    }
  }
}
// Tapered bark with a cut face at the exposed end of each log.
function felledLog(m, x, y, z, end, dy, radius, rise=0) {
  const ring = (u, r, angle) => [x + (end - x) * u - r * Math.cos(angle) * dy / (end - x), y + dy * u + r * Math.cos(angle),
    z + u*rise + r * Math.sin(angle)];
  for (let j = 0; j < 9; j++) {
    const a = j * 2 * Math.PI / 9, b = a + 2 * Math.PI / 9;
    m.quad(ring(0, radius, a), ring(0, radius, b), ring(1, radius * .91, b), ring(1, radius * .91, a),
      finish.wood + [0x65432b, 0x816041, 0x513621][j % 3]);
    for (const u of [0, 1]) {
      const r = radius * (u ? .91 : 1);
      const first = u ? a : b, second = u ? b : a;
      m.tri(ring(u, 0, 0), ring(u, r, first), ring(u, r, second), j === 1 ? 0x937049 : 0xbe9360);
    }
  }
}

function boulder(m, x, y, z, r, tint) {
  outcrop(m, x, y, r, finish.rock + tint, siteRandom(m.x + x, m.y + y), z);
}
// The cut block stays on the edge of the grove as standing timber thins.
const cuttingBlock = [-12, -23];
function harvestStage(remaining, max) {
  return remaining == null ? 4 : clamp(Math.ceil(4 * remaining / max), 0, 4);
}
const timberStems=[[16,0,59],[22,-19,51],[-9,16,27],[-22,11,24],[4,12,31],[25,13,42]];

// The tree, falling trunk and eventual stump share a permanent location.
// Keep the northwest chopping lane open even on the densest plot.
function timberPlot(node,i){
  const [x,y,h]=timberStems[i], random=siteRandom(node.x+i*53,node.y-i*31);
  return [x+random()*8-4,y+random()*7-3.5,h*(.91+.18*random())];
}

function timberStem(m,node,i,distant){
  const [a,b,h]=timberPlot(node,i);
  const x=node.x+a,y=node.y+b*.62;
  m.place(x,y,0,1,relief(x,y));
  woodlandTree(m,0,0,0,h,i%2?0x526744:0x344937,distant,i===1 || i===3 || (i===2?"birch":false));
  return h;
}

function cutStool(m,x,y,z,r,distant){
  const bark=finish.wood+0x624533;
  m.round(x,y,z-1,r,4.5,bark,.8,8);
  m.round(x,y,z+3.5,r*.77,.28,0xd1a671,1,8);
  m.round(x,y,z+3.78,r*.49,.08,0xa57548,1,8);
  if(!distant){
    const rand=siteRandom(m.x+x,m.y+y);
    // Split heartwood and an uneven lip where the hinge broke away.
    m.round(x+.1,y,z+3.86,.32*r,.06,0xc59458,1,7);
    for(let j=0;j<4;j++){
      const u=x+(rand()-.5)*r;
      m.tri([u-.28,y-r*.46,z+3.8],[u+.34,y-r*.46,z+3.8],
        [u+.17,y-r*.5,z+4+rand()*1.14],0xd4b37d);
    }
    const side=x>0?1:-1, end=x+side*(5+rand()*5);
    const branch=[x+side*3,y-3,z+.68];
    m.joint(branch,[end,y-7,z+.39],.71,bark,.22);
    m.joint(branch,[end,y-2,z+.46],.48,bark,.14);
    for(let j=0;j<9;j++){
      const a=x+rand()*11-5.5,b=y+rand()*9-4.5;
      m.tri([a,b,z+.36],[a+1,b+.46,z+.43],[a+rand()*2,b+1,z+.55],j%3?0x926542:0xc59560);
    }
  }
  for(let i=0;i<3;i++){
    const a=i*2.094+x;
    m.joint([x,y,z+2],[x+2*r*Math.cos(a),y+2*r*Math.sin(a),z],r*.42,bark,.23);
  }
}

function timberCrowns(node) {
  return [0, 1, 3, 5, 6][harvestStage(node.remaining, node.max)];
}
// Keep each survivor in its own patch as the herd thins. The simulation
// owns the hunting ground, so grazing never shifts the command target.
// During each migration step the adults move first. Everyone reaches the
// simulated location at the same boundary, even when a hunt starts midway.
function herdLag(progress,index){
  return Math.min(1,index*.12)*4*progress*(1-progress)*.52;
}

// Cross sections from rump to brisket. Reuse the same rib cage when
// the hunter kneels beside the animal, rolling it onto its flank.
function deerBody(m,coat,belly,distant,fall=0,cx=0,cz=0){
  const rings=[[-7,10.5,.75,1.2],[-5.1,10.6,2.75,3.2],[-2.8,10.3,2.32,2.68],
    [1,10.1,2.68,3.15],[4,10.55,2.72,3.62],[6.5,10.7,1.18,2.06]];
  const count=distant?6:10;
  const roll=fall*Math.PI*.5,co=Math.cos(roll),si=Math.sin(roll);
  const point=(x,y,z)=>cx?[cx-y*co-(z-10)*si,x,cz-y*si+(z-10)*co]:[x,y,z];
  let last;
  for(const [x,z,r,h] of rings){
    const section=Array.from({length:count},(_,j)=>{
      const a=j*Math.PI*2/count;
      return point(x,r*Math.cos(a),z+h*Math.sin(a));
    });
    if(last)for(let j=0;j<count;j++){
      const k=(j+1)%count,shade=Math.sin((j+.5)*Math.PI*2/count);
      m.quad(last[j],last[k],section[k],section[j],shade<-.83?belly:shade>.8?coat-0x150d08:coat);
    }
    if(!last || x===6.5)for(let j=0;j<count;j++){
      const k=(j+1)%count;
      m.tri(point(x,0,z),section[last?j:k],section[last?k:j],coat);
    }
    last=section;
  }
}

// One stride covers a 12-unit trail step. During stance the foot moves
// backwards at the same speed as the body advances over the ground.
function deerStride(cycle,run,size){
  const p=cycle-Math.floor(cycle), stance=run?.32:.58;
  const swing=clamp((p-stance)/(1-stance),0,1);
  const plant=swing*swing*(3-2*swing);
  return [(stance*.5-p+plant)*12/size,(run?3.1:1.72)*Math.sin(Math.PI*swing)**2];
}

function deerLeg(m,ground,s,end,cycle,running,pace,air,coat,distant){
  const back=end<0;
  const [travel,raise]=deerStride(cycle,running,m.s);
  const x=end*4.85+s*.83*(1-pace)+travel*pace, y=s*1.78;
  const [px,py]=m.point([x,y,0]);
  const sole=(ground(px,py)-m.z)/m.s+raise*pace+air;
  const foot=[x,y,sole+.76], hip=[end*4.52,s*1.5,10.85];
  const knee=[(back?-3.58:4.79)+travel*.45*pace,s*1.64,6.36+raise*.54*pace];
  const hock=[(back?-5.35:4.26)+travel*.71*pace,y,3.96+raise*.73*pace];
  m.joint(hip,knee,back?2.43:1.72,coat,back?1.29:.95);
  if(distant)m.joint(knee,foot,.87,0x604635,.51);
  else{
    m.joint(knee,hock,back?1.21:.91,coat-0x140b06,.76);
    m.joint(hock,foot,.73,0x593e30,.43);
    m.joint([x-.12,y,sole+1.3],foot,.62,0xb28b60,.54);
  }
  if(distant)m.box(x+.16,y,sole,1.21,.82,.84,0x35261e);
  else for(const d of [-1,1])m.box(x+.16,y+d*.235,sole,1.26,.41,.81,0x35261e);
  if(pace && !raise && !air)return {x:px,y:py,side:s,co:m.co/m.s,si:m.si/m.s};
}

// Oval profiles narrow from shoulder to poll, then widen over the jaw.
// Follow the neck axis so a lowered head keeps the same throat thickness.
function deerNeck(m,h,z,coat,cream,winter){
  const a=Math.atan2(z-11,h-4),c=Math.cos(a),s=Math.sin(a);
  const section=(x,v,w,r,angle)=>Array.from({length:10},(_,j)=>{
    const u=j*Math.PI/5, d=Math.sin(u)*r;
    return [x-d*Math.sin(angle),w*Math.cos(u),v+d*Math.cos(angle)];
  });
  const skin=(first,last,belly)=>{
    for(let i=0;i<10;i++){
      const j=(i+1)%10;
      m.quad(first[i],first[j],last[j],last[i],i===7?belly:i===2?coat-0x160e08:coat);
    }
  };
  const shoulder=section(4,10.83,2.55,3.18,a);
  const mid=section(4+(h-4)*.51-.41*s,11+(z-11)*.51+.41*c,1.73,2.14+winter*.34,a);
  const poll=section(h, z,1.18,1.47,a);
  skin(shoulder,mid,cream);
  skin(mid,poll,cream);
  const brow=section(h-.68,z+.23,.95,1.14,-.51);
  const cheek=section(h+.64,z-.41,1.28,1.45,-.51);
  const nose=section(h+3.33,z-1.91,.7,.68,-.51);
  skin(brow,cheek,cream);
  skin(cheek,nose,cream);
  for(let j=0;j<10;j++){
    m.tri(brow[j],brow[(j+1)%10],[h-1.19,0,z+.53],coat);
    m.tri(nose[j],nose[(j+1)%10],[h+3.76,0,z-2.13],0x35261e);
  }
}

// A wolf belongs to a visible herd. Its approach ends at the pickup,
// when the simulation decides whether the hunter is still exposed.
function wolfEncounter(node,hunters,t,prior){
  if(!node.wolves || node.village || node.remaining===0)return null;
  const smooth=p=>{p=clamp(p,0,1);return p*p*(3-2*p)};
  const dt=prior?t-prior.time:0;
  if(dt<0 || dt>.35)prior=null;
  const protectedHerd=node.party || node.escort || !node.exposed;
  const prey=!protectedHerd && hunters.find(w=>!w.side && !w.load && w.huntProgress!=null);
  const day=t%120;
  const drive=protectedHerd?0:smooth(day-93)*smooth(97-day);
  const drift=(node.id??0)*2.4+t*.36;
  let phase=drift+(prior?.offset??0);
  const radius=protectedHerd?53:39-14*drive;
  const circleX=node.x+radius*Math.cos(phase),circleY=node.y+.62*radius*Math.sin(phase);
  let x=circleX,y=circleY,heading=phase+Math.PI/2+.31+.45*drive;
  let stalk=drive*.57, strike=0, retreat=0, origin=null, escape=null;
  if(prey){
    const p=clamp((prey.huntProgress+t*10-Math.floor(t*10+1e-6))/10,0,1);
    if(prior?.target===prey.id)origin=prior.origin;
    else{
      const startX=prior?.x??x,startY=prior?.y??y;
      const angle=Math.atan2((prey.y-startY)/.62,prey.x-startX);
      origin={x:startX,y:startY,angle,heading:prior?.heading??heading,start:prior?p:0};
    }
    const q=clamp((p-origin.start)/Math.max(.08,1-origin.start),0,1);
    const turn=origin.angle-origin.heading;
    heading=origin.heading+Math.atan2(Math.sin(turn),Math.cos(turn))*smooth(q*3);
    const approach=.52*smooth(q/.74)+.48*smooth((q-.66)/.31);
    stalk=Math.sin(q*Math.PI);
    strike=smooth((q-.68)/.27);
    x=origin.x+(prey.x-15.5*Math.cos(origin.angle)-origin.x)*approach;
    y=origin.y+(prey.y-15.5*.62*Math.sin(origin.angle)-origin.y)*approach;
  }else if(prior){
    // Keep the previous world position through a change of protection.
    // Turn outwards before accelerating back to the perimeter.
    escape=prior.escape;
    if(prior.target!=null || protectedHerd!==prior.safe){
      const away=Math.atan2((prior.y-node.y)/.62,prior.x-node.x);
      phase=away;
      escape={x:prior.x,y:prior.y,heading:prior.heading,away,start:t};
    }
    if(escape){
      const q=(t-escape.start)/1.65;
      if(q>=1)escape=null;
      else{
        const u=smooth(q/.55),v=smooth((q-.44)/.56);
        const r=protectedHerd?58:44;
        const edgeX=node.x+r*Math.cos(escape.away),edgeY=node.y+.62*r*Math.sin(escape.away);
        x=(escape.x+(edgeX-escape.x)*u)*(1-v)+(node.x+radius*Math.cos(phase))*v;
        y=(escape.y+(edgeY-escape.y)*u)*(1-v)+(node.y+.62*radius*Math.sin(phase))*v;
        const turn=escape.away-escape.heading;
        const out=escape.heading+Math.atan2(Math.sin(turn),Math.cos(turn))*smooth(q*6);
        const arc=heading-out;
        heading=out+Math.atan2(Math.sin(arc),Math.cos(arc))*v;
        retreat=1-v;
      }
    }
  }
  const travel=prior?Math.hypot(x-prior.x,(y-prior.y)/.62):0;
  const speed=prior && dt>0?travel/dt:prior?.speed??radius*.36;
  const trot=clamp((speed-15)/23,0,1);
  const cycle=(prior?.cycle??phase)+2*Math.PI*travel/scoutStride(trot);
  return {x,y,time:t,heading,cycle,speed,trot,offset:phase-drift,gait:clamp(speed/10,0,1),stalk,strike,retreat,
    safe:protectedHerd,target:prey?prey.id:null,origin,escape};
}

function deerHerd(m, node, t, alert, distant = false, step = 0, hunters = [], progress=1, previousStep=0, prints=null, wolf=wolfEncounter(node,hunters,t,null)) {
  const spots = [[-9, 1, -.25, 1], [13, 11, 3.5, .79], [11,-14, .48,.86], [-15,-17, 2.8,.68]];
  const ground=fieldGround();
  const count = harvestStage(node.remaining, node.max);
  if(count && wolf){
    const {x,y,heading,cycle,gait,trot}=wolf;
    m.place(x,y,heading,1.02,ground(x,y));
    canineScout(m,node.id,0,cycle,gait,trot,0,t,true,0,wolf);
  }
  const winter=fieldSeason(state?.time??t).frost;
  for (let i = count - 1 - hunters.length; i >= 0; i--) {
    const [dx, dy, angle, size] = spots[i];
    const lag=herdLag(progress,i);
    const distance=progress-lag;
    const pace=step ? (previousStep?1:clamp(distance*4,0,1)) :
      previousStep?clamp(1-distance*4,0,1):0;
    const x=node.x+dx-step*lag, y=node.y+dy;
    const phase=t*1.13+(node.id??0)*.32+i*1.87;
    const summer=[0x825032,0xb27949,0x99613b,0xba8451][i];
    const coat=summer-(Math.round(21*winter)<<16)+(Math.round(6*winter)<<8)+Math.round(17*winter);
    const cream=0xe1c79b, hoof=0x35261e;
    const fleeing=!!(pace && (alert || wolf && !wolf.safe));
    const cycle=(step?distance:1)+i*.23;
    const beat=cycle*2*Math.PI;
    // Leave the ground only between the last push and the first landing.
    const flightPhase=cycle-Math.floor(cycle);
    const bound=fleeing ? Math.sin(Math.PI*clamp((flightPhase-.374)/.112,0,1))**2*pace : 0;
    const air=bound<1e-6?0:bound*1.36;
    const from=previousStep?previousStep<0?Math.PI:0:angle;
    const to=step?step<0?Math.PI:0:angle;
    const turn=Math.atan2(Math.sin(to-from),Math.cos(to-from));
    const align=clamp((progress-lag)*4,0,1);
    m.place(x,y,from+turn*align*align*(3-2*align),size,ground(x,y)+size*(air+.19*pace*Math.sin(2*beat)));
    deerBody(m,coat,cream,distant);
    if(!distant){
      for(const s of [-1,1]){
        m.joint([-5.32,s*1.14,11.72],[-4.97,s*1.42,7.6],1.68,coat,1.16);
        m.joint([4.3,s*1.6,11.4],[4.7,s*1.53,7.8],1.85,coat,1.19);
        m.joint([-6.4,s*.82,11.2],[-6.5,s*.84,9.3],1.1,cream,.36);
      }
    }
    if(!distant && i===3 && winter<.5){
      // The smallest animal retains two broken rows of summer spots.
      for(const s of [-1,1])for(let j=0;j<7;j++){
        const u=j-3, v=s*(2.11+.24*(j%2));
        m.joint([u,v,11.39+j%2*.58],[u+.45,v*1.09,11.24+j%2*.58],.32,cream,.16);
      }
    }
    const alarm=fleeing || alert || wolf && !wolf.safe;
    m.joint([-6,0,12],[-7.5,.38*Math.sin(phase*4),alarm?15:10],1.85,cream,.55);
    for(const s of [-1,1])for(const end of [-1,1]){
      // Diagonal pairs walk together. In flight the hind legs push off
      // before the forefeet reach out to catch the next landing.
      const offset=fleeing?(end<0?.46:0)+s*.054:(s===end?0:.5);
      const contact=deerLeg(m,ground,s,end,cycle+offset,fleeing,pace,air,coat,distant);
      if(contact && prints && !i && step){
        // Sample two landings per trail step, alternating sides at a walk.
        const phase=Math.floor(progress*10+1e-6);
        if(fleeing ? (phase===1 && end===1 || phase===6 && end===-1) :
           end===1 && phase===(s===1?1:6))prints.push(contact);
      }
    }
    // Stagger browsing and listening. Keep the feet and harvest anchor fixed.
    const listen=clamp((Math.sin(phase*.57)-.18)*2,0,1);
    const lift = fleeing ? .67+.09*Math.cos(beat) : alarm || step ?
      .95+.05*Math.sin(phase*2.3) : listen*listen*(3-2*listen);
    const swivel=lift*.9*Math.sin(phase*1.4);
    const a = -1.1 + lift*2.22 + .061*Math.sin(phase*3);
    const h=5+7.7*Math.cos(a);
    const [mx,my]=m.point([h+3.32,0,0]);
    const browse=(ground(mx,my)-m.z)/size+2.76+.19*Math.sin(phase*6);
    const z=browse+(11+7.7*Math.sin(a)-browse)*Math.min(1,lift*3);
    if(distant){
      m.joint([4,0,11],[h,0,z],2.85,coat,1.46);
      m.joint([h-.8,0,z+.6],[h+3.3,0,z-1.9],1.68,coat,.75);
    }else{
      deerNeck(m,h,z,coat,cream,winter);
      m.joint([h+.52,0,z-.91],[h+2.94,0,z-2.45-(1-lift)*.19*Math.sin(phase*7)],.83,cream,.39);
    }
    m.round(h+3.32,0,z-2.4,.65,.87,hoof,.86,6);
    for (const s of [-1,1]) {
      m.joint([h,s*.64,z],[h-1.4+s*swivel,s*(1.94+.36*Math.sin(phase*3+s)),z+2.4+.25*Math.sin(phase*5+s)],1,coat,.15);
      if (!distant){
        const flick=Math.sin(phase*5+s)*.55+swivel;
        m.joint([h,s*.83,z+.4],[h-1.26+flick,s*2,z+2],.88,coat,.57);
        m.joint([h+.1,s*.96,z+.42],[h-.96+flick,s*2,z+1.92],.55,cream,.19);
        m.round(h+.85,s*1.21,z-.42,.27,.54,0x201c15,.78,6);
      }
      if (i) continue;
      const fork = [h-1,s*2.2,z+3.5];
      if(!distant){
        m.joint([h+.42,s*.53,z+.64],[h+1.78,s*1.43,z+2.91],.43,0xb99869,.05);
        m.joint([h-2,s*2.6,z+5],[h-1.28,s*3.4,z+6.69],.34,cream,.04);
        m.joint([h+.89,s*.89,z-.38],[h+2.14,s*.73,z-1.41],.44,cream,.11);
      }
      m.joint([h+.42,s*.53,z+.64],fork,.56,cream,.44);
      m.joint(fork,[h-3,s*3,z+6.5],.44,cream,.06);
      m.joint(fork,[h+.83,s*2.65,z+5.6],.37,cream,.05);
    }
  }
}
// Fractured strata. Each ledge owns its own random sequence so the surviving
// stone stays fixed when a row is removed or the camera changes detail level.
function rockLedge(m,x,y,z,w,h,kind,random,distant){
  const rock=kind==="gold"?finish.gold+0x766953:
    kind==="ore"?finish.iron+0x735849:finish.rock+0x97938b;
  const seam=kind==="gold"?0xd7ab55:kind==="ore"?0xab5733:0x645e54;
  const slope=random()*.28-.14;
  const corners=[[-.52,-3.3],[-.25,-5],[.39,-4.5],[.56,-1],[.46,4],
    [.08,5.4],[-.42,4.6],[-.56,1]].map(([a,b])=>{
    const u=a*w+random()-.5,v=b+random()-.5;
    const top=h+u*slope+random()*2.8, split=.54*top+random()*1.6;
    const p=(s,t)=>[x+s*u,y+s*v,z+t];
    return [p(1.21,-4),p(1.04,split-.38),p(1.05,split),p(.96,top-1.2),p(.72,top)];
  });
  for(let i=0;i<corners.length;i++){
    const a=corners[i],b=corners[(i+1)%corners.length];
    m.quad(a[0],b[0],b[1],a[1],rock-0x1c1916);
    m.quad(a[1],b[1],b[2],a[2],i===3 || i===6?rock-0x2b2821:seam);
    m.quad(a[2],b[2],b[3],a[3],rock);
    m.quad(a[3],b[3],b[4],a[4],rock+0x0b0c09);
    m.tri(a[4],b[4],[x+.6,y,z+h+1.6],rock+0x14130e);
  }
  if(distant)return;
  // Thin splinters remain along the broken lip.
  const chips=siteRandom(x,y);
  for(let i=0;i<3;i++){
    const a=x+w*(chips()-.5),b=y+5+chips()*2;
    m.tri([a-1,b,z],[a+1,b,z],[a+.6,b-.82,z+1+chips()*2],rock);
  }
}

function loggingGrass(m,node){
  const random=siteRandom(node.x,node.y);
  const floor=(u,v)=>relief(node.x+u,node.y+.62*v)-m.z;
  for(let i=0;i<12;i++){
    const a=random()*6.28,u=35*Math.cos(a),v=33*Math.sin(a);
    if(Math.hypot(u+12,v+23)<18 || v>19 && Math.abs(u)<21)continue;
    const h=2+random()*5;
    for(let j=-3;j<=3;j++){
      const x=u+j,y=v+random()*4,z=floor(x,y);
      m.tri([x-.65,y,z-.38],[x+.65,y,z-.38],
        [x+j*.91,y+1,z+h*(.5+random()*.6)],j%2?0x798049:0x5a652f);
    }
  }
}

function deposit(m, node, distant = false) {
  if (node.herd) return deerHerd(m, node, 0, false, distant);
  const { kind, x, y } = node;
  const stage = harvestStage(node.remaining, node.max);
  if (!stage) return;
  m.place(x, y, 0, 1, relief(x, y));
  if (node.wood) {
    const crowns = timberCrowns(node);
    if(!distant)loggingGrass(m,node);
    // Keep the tallest crowns beyond the work area. The camera sees the
    // cutting block over the shorter trees along the front of the stand.
    for(let i=0;i<crowns;i++)timberStem(m,node,i,distant);
    m.place(x,y,0,1,relief(x,y));
    for(let i=crowns;i<timberStems.length;i++){
      const [a,b,h]=timberPlot(node,i);
      cutStool(m,a,b,relief(x+a,y+b*.62)-m.z,1.2+h*.035,distant);
    }
    // Young trees fill gaps at the back without covering the chopping block.
    for(let i=0;i<stage;i++){
      const a=[-24,4,-3,-18][i], b=[-5,-24,0,-14][i];
      woodlandTree(m,a,b,relief(x+a,y+b*.62)-m.z,14+i*2,0x506134,true,i===2?"birch":false);
    }
    const rand=siteRandom(x,y);
    for(let i=0;i<stage;i++){
      const u=rand()*11-5,v=rand()*6-3;
      const a=[26,-26,7,30][i]+u,b=[-7,6,-15,15][i]+v;
      const z=relief(x+a,y+b*.62)-m.z;
      understory(m,a,b,z,8+rand()*6,distant);
      if(!distant && i%2)woodlandTree(m,a,b,z,10+rand()*6,0x51613c,true,true);
    }
    const [bx, by] = cuttingBlock;
    const base=m.z;
    m.z=relief(x+bx,y+by*.62);
    m.round(bx, by, -1, 4.3, 10, finish.wood + 0x63432b, 0.77, 9);
    m.round(bx, by, 9, 3.2, 0.45, 0xc49b66, 1, 9);
    if(!distant){
      m.round(bx,by,9.45,2.4,.09,0xa77a49,1,9);
      m.round(bx,by,9.54,1.86,.08,0xc79861,1,8);
      m.tri([bx-3,by,9.65],[bx-2.7,by+.64,9.65],[bx+.2,by+.2,9.65],0x624331);
    }
    for (let j = 1; j <= 12; j++) {
      const a = bx + Math.cos(j * 5) * (5 + j / 3);
      const b = by + Math.sin(j * 5) * (6 + j / 4);
      const chip=relief(x+a,y+b*.62)-m.z+.52;
      m.tri([a,b,chip],[a+1.8,b,chip],[a,b+1.4,chip+.2],0xc69967);
    }
    m.z=base;
    for (let j = 0; j < stage; j++) {
      const dy = 20 + (j % 3) * 5.6;
      const start=-20+j*2,end=12+j,run=4+j*.5;
      const low=relief(x+start,y+dy*.62),high=relief(x+end,y+(dy+run)*.62);
      felledLog(m,start,dy,low-base+(j===3?7.3:2.7),end,run,2.8,high-low);
    }
    for (const [a, b] of [[-29, 0], [25, -25], [14, 29], [-24, 23]])
      understory(m, a, b, relief(x + a, y + b * .62) - m.z, 9, distant);
  } else if (kind === "food") {
    bramble(m, siteRandom(x, y), distant, stage, node.berries);
    for (const [a, b] of [[17, 14], [9, -22], [-21, 6], [2, 22]])
      understory(m, a, b, relief(x + a, y + b * .62) - m.z, 8, distant);
  } else {
    const random = siteRandom(x, y);
    const ground=fieldGround();
    const height=(u,v)=>ground(x+u,y+v*.62)-m.z;
    const rock=finish.rock+(kind==="stone"?0x898783:kind==="gold"?0x807460:0x825d47);
    // Cut from the front, leaving the rear bench in place.
    for(let row=0;row<stage;row++){
      const width=[3,4,4,3][row];
      for(let col=0;col<width;col++){
        const edge=col===0 || col===width-1;
        const u=(col-(width-1)/2)*10+random()*4-2;
        const v=-14+row*8+random()*4+(edge?2:0);
        const h=6+row*1.7+random()*4+(edge?-2:3);
        rockLedge(m,u,v,height(u,v),11+random()*2,h,kind,random,distant);
      }
    }
    // Rubble fans out below the last worked bench.
    const floor=(i,r)=>{
      const a=i*Math.PI/18, reach=r*(1+.12*Math.sin(5*a+x+y)+.07*Math.sin(13*a-y));
      const u=25*reach*Math.cos(a), v=21*reach*Math.sin(a);
      return [u,v,height(u,v)+.52];
    };
    const center=[0,0,height(0,0)+.52];
    for(let i=0;i<36;i++){
      m.tri(center,floor(i,.58),floor(i+1,.58),0x2564594c);
      m.quad(floor(i,.58),floor(i,1),floor(i+1,1),floor(i+1,.58),0x25756a59);
      m.quad(floor(i,1),floor(i,1.14),floor(i+1,1.14),floor(i+1,1),0x25606040);
    }
    if(!distant){
      const grit=siteRandom(x-4,y+8);
      for(let i=0;i<130;i++){
        const [u,v]=floor(i,.32+grit()*.83);
        const z=height(u,v)+.68,r=.32+grit()*.96;
        const a=[u-r,v,z],b=[u+.55*r,v-r,z],c=[u+r,v+r,z],d=[u,v,z+r*.52];
        const gravel=i%3?0xb2a18a:0x887766;
        m.tri(a,b,d,gravel);
        m.tri(b,c,d,gravel-0x15120c);
        m.tri(c,a,d,gravel+0x11100e);
      }
    }
    const chips = siteRandom(x + 31, y - 11);
    for (let i = 0; i < 2 + stage * 5; i++) {
      const a = i * 2.4, radius = 22 + chips() * 10;
      const dx = Math.cos(a) * radius, dy = Math.sin(a) * radius;
      const z = height(dx,dy);
      outcrop(m, dx, dy, .8 + chips() * 2.5, rock, chips, z);
      if (i % 5 === 0) understory(m, dx, dy, z, 5 + i % 6, distant);
    }
  }
}

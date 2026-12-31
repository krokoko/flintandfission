// One exploration grid in world coordinates, independent of camera, zoom and display resolution.
let vision = null, shroudNoise;
const cellSize = 16;
function wallSensor(b) {
  return "23".includes(b.kind) && b.work === 100 && !b.offline ? sim.wall_sensor(b.level) : 0;
}
function inSight(x, y) {
  return !vision || vision.visible(x, y);
}
function explored(x, y) {
  return !vision || vision.explored(x, y);
}
class Exploration {
  constructor(bounds, saved) {
    const [left, top, w, h] = bounds;
    this.left = left;
    this.top = top;
    this.mask = document.createElement("canvas");
    this.cols = Math.ceil(w / cellSize);
    this.rows = Math.ceil(h / cellSize);
    this.mask.width = this.cols * 3;
    this.mask.height = this.rows * 3;
    this.ctx = this.mask.getContext("2d");
    this.image = this.ctx.createImageData(this.mask.width, this.mask.height);
    const size=this.mask.width*this.mask.height;
    this.charted=new Float32Array(size);
    this.scratch=new Float32Array(size);
    this.light=new Float32Array(size);
    this.discs=[];
    this.cover = new Uint8Array(this.cols * this.rows).fill(1);
    this.current = new Uint8Array(this.cols * this.rows);
    this.seen = new Uint8Array(Math.ceil(this.current.length / 8));
    this.reports = new Map();
    if (saved) {
      const bytes = atob(saved.cells);
      if (bytes.length !== this.seen.length) throw Error("Invalid exploration grid");
      for (let i = 0; i < bytes.length; i++) this.seen[i] = bytes.charCodeAt(i);
      for (const r of saved.reports) {
        if (
          !Number.isFinite(r.x) ||
          !Number.isFinite(r.y) ||
          !Number.isInteger(r.time) ||
          typeof r.name !== "string"
        )
          throw Error("Invalid scouting report");
        this.reports.set(r.id, r);
      }
    }
  }
  save() {
    let bytes = "";
    for (const byte of this.seen) bytes += String.fromCharCode(byte);
    return { cells: btoa(bytes), reports: [...this.reports.values()] };
  }
  cellIndex(x, y) {
    const col = Math.floor((x - this.left) / cellSize),
      row = Math.floor((y - this.top) / cellSize);
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows ? row * this.cols + col : -1;
  }
  visible(x, y) {
    return !!this.current[this.cellIndex(x, y)];
  }
  seesEntrance([x, y]) {
    // Include every cell that could contain a barricade within 90 units.
    const margin = 90 + cellSize;
    for (let dx = -margin; dx <= margin; dx += cellSize)
      for (let dy = -margin; dy <= margin; dy += cellSize)
        if (dx * dx + dy * dy <= margin * margin && !this.visible(x + dx, y + dy)) return false;
    return true;
  }
  explored(x, y) {
    const i = this.cellIndex(x, y);
    return i >= 0 && !!(this.seen[i >> 3] & (1 << (i & 7)));
  }
  reveal({ x, y }, radius) {
    this.discs.push(x,y,radius);
    const u = (x - this.left) / cellSize - 0.5,
      v = (y - this.top) / cellSize - 0.5,
      r = radius / cellSize;
    for (let row = Math.max(0, Math.ceil(v - r)); row <= Math.min(this.rows - 1, v + r); row++) {
      const half = Math.sqrt(Math.max(0, r * r - (row - v) ** 2));
      const start = Math.max(0, Math.ceil(u - half)),
        end = Math.min(this.cols - 1, Math.floor(u + half));
      this.current.fill(1, row * this.cols + start, row * this.cols + end + 1);
    }
  }
  observe(g) {
    const previous=this.discs;
    this.discs=[];
    this.current.fill(0);
    for (const {
      target: [x, y],
      radius,
    } of g.info.orbit?.passes || [])
      this.reveal({ x, y }, radius);
    for (const actors of [g.sites, g.workers, g.units])
      for (const u of actors) {
        if (u.side || u.inside || u.work < 100) continue;
        const perimeter = wallSensor(u);
        const high = g.info.regions?.some((r) => r.kind === "Plateau" && regionDistance(r, u.x, u.y) <= 1);
        this.reveal(
          u,
          (Math.max(perimeter, sim.sight_radius(u.kind.charCodeAt(0), u.range || 0, !!u.improved)) +
            (high ? 100 : 0)) *
            weatherSight(g.info.weather, u.x),
        );
      }
    let chartedChanged=this.cover[0]===1;
    for (let i = 0; i < this.current.length; i++) {
      const bit = 1 << (i & 7);
      if (this.current[i]) this.seen[i >> 3] |= bit;
      const cover = this.current[i] ? 0 : this.seen[i >> 3] & bit ? 142 : 255;
      if ((this.cover[i]===255)!==(cover===255)) chartedChanged=true;
      this.cover[i] = cover;
    }
    if(chartedChanged || previous.length!==this.discs.length || previous.some((v,i)=>v!==this.discs[i]))
      this.paintMask(chartedChanged);
    const seen = ({ x, y }) => this.visible(x, y);
    const known = (u) => !u.side || seen(u);
    for (const [id, r] of this.reports)
      if (seen(r) || (r.side && g.hp[r.side] === 0)) this.reports.delete(id);
    for (const b of g.sites)
      if (b.side && seen(b)) {
        const { id, x, y, name, side } = b;
        this.reports.set(id, { id, x, y, name, side, time: g.time });
      }
    for (const node of g.resources)
      if (seen(node)) {
        const { x, y, name } = node;
        const id = "deposit-" + node.id;
        this.reports.set(id, { id, x, y, name, resource: true, time: g.time });
      }
    // Remember the last observation, never a rival's subsequent claim in fog.
    for (const ruin of visibleRuins(g.info)) {
      const [x,y]=ruin.pos;
      const id=g.info.ruins ? "ruin-"+x+"-"+y : "ruin";
      if (ruin.claimed?.[0]===0 || restoredFortress(ruin)) this.reports.delete(id);
      else if (this.visible(x,y)) {
        const name=ruinDetails(ruin)[0]+" · "+ruinCaption(ruin);
        this.reports.set(id,{id,x,y,name,time:g.time});
      }
    }
    const project = g.pontoon.project;
    const hiddenDeck = project?.side && !atlas.river.decks[project.lane].some(([x, y]) => this.visible(x, y));
    const contacts = (units) => units.filter(known).map((u) => (u.side ? { ...u, route: [] } : u));
    // The simulation knows about both mouths. A commander cannot inspect
    // the far side through fog by hovering over the near entrance.
    const info = { ...g.info, salvage: g.info.salvage?.filter(seen) };
    if (info.raiders) info.raiders = info.raiders.filter(seen);
    if (info.surveyed === 3 && !info.regions.slice(0, 2).every((r) => this.seesEntrance(r.pos)))
      delete info.caveOpen;
    return {
      ...g,
      info,
      pontoon: hiddenDeck ? { ...g.pontoon, project: null, assembling: false } : g.pontoon,
      sites: g.sites
        .filter(known)
        .map((b) => (b.side ? { ...b, queue: [], rally: null, warning: false } : b)),
      workers: contacts(g.workers),
      units: contacts(g.units),
      resources: g.resources.filter(seen),
      strikes: g.strikes.filter(([a, b]) => this.visible(...a) && this.visible(...b)),
    };
  }
  // The saved cells decide what exists. Draw the live boundary from the
  // actual sensor discs, so moving within a cell also moves the soft edge.
  paintMask(chartedChanged) {
    const { width, height, data } = this.image;
    const { charted, scratch, light } = this;
    if(chartedChanged){
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const cell=Math.floor(y/3)*this.cols+Math.floor(x/3);
        charted[y*width+x]=this.cover[cell]===255?0:1;
      }
      // A separate low-pass filter rounds the edge of the remembered map.
      // This layer changes only as new ground is explored.
      const blur=(src,dst,rows,cols,rowStep,colStep)=>{
        for(let row=0;row<rows;row++){
          const start=row*rowStep;
          let sum=src[start]*5;
          for(let x=1;x<=4;x++)sum+=src[start+Math.min(x,cols-1)*colStep];
          for(let x=0;x<cols;x++){
            dst[start+x*colStep]=sum/9;
            sum+=src[start+Math.min(cols-1,x+5)*colStep]-src[start+Math.max(0,x-4)*colStep];
          }
        }
      };
      for(let i=0;i<3;i++){
        blur(charted,scratch,height,width,width,1);
        blur(scratch,charted,width,height,1,width);
      }
    }
    light.fill(0);
    const texel=cellSize/3;
    for(let k=0;k<this.discs.length;k+=3){
      const u=(this.discs[k]-this.left)/texel-.5, v=(this.discs[k+1]-this.top)/texel-.5;
      const radius=this.discs[k+2]/texel, outer=radius+3, inner=Math.max(0,radius-3);
      const span=outer*outer-inner*inner;
      for(let y=Math.max(0,Math.ceil(v-outer));y<=Math.min(height-1,v+outer);y++){
        const w=outer*outer-(y-v)**2, half=Math.sqrt(Math.max(0,w));
        for(let x=Math.max(0,Math.ceil(u-half));x<=Math.min(width-1,u+half);x++){
          const i=y*width+x;
          if(light[i]<1)light[i]=Math.max(light[i],Math.min(1,(w-(x-u)**2)/span));
        }
      }
    }
    cloudTile ??= cloudDensity();
    shroudNoise ??= cloudTile.getContext("2d").getImageData(0,0,256,256).data;
    const cloud=shroudNoise;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=y*width+x,o=i*4;
      const broad=cloud[((x&255)+(y&255)*256)*4+3]/255;
      const fine=cloud[((y*3&255)+(x*3&255)*256)*4+3]/255;
      const mist=broad*.71+fine*.29;
      const edge=clamp((charted[i]-.62)/.34,0,1);
      const fade=edge*edge*(3-2*edge);
      const fringe=4*fade*(1-fade);
      const shade=10+22.25*mist+fringe*(6+5*mist);
      data[o]=shade;
      data[o+1]=shade+7+mist*6;
      data[o+2]=shade+12+mist*10;
      // Protect every texel bilinear sampling could touch in an unknown
      // cell, including corners and single-cell holes inside explored land.
      const cell=Math.floor(y/3)*this.cols+Math.floor(x/3);
      const dx=x%3-1,dy=y%3-1;
      const a=x+dx<0||x+dx>=width?0:dx;
      const b=y+dy<0||y+dy>=height?0:dy*this.cols;
      const blocked=this.cover[cell]===255 || this.cover[cell+a]===255 ||
        this.cover[cell+b]===255 || this.cover[cell+a+b]===255;
      const clear=light[i]*light[i]*(3-2*light[i]);
      const memory=(140+20*mist)*(1-clear);
      data[o+3]=blocked?255:255+(memory-255)*fade;
    }
    this.ctx.putImageData(this.image,0,0);
  }
  draw(ctx, w, h) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.mask, 0, 0, (this.cols * cellSize * w) / W, (this.rows * cellSize * h) / H);
    ctx.restore();
  }
}

// A visible endpoint may lie beyond a gap between two scouting circles.
function visibleRoute(u, path = u.route) {
  if (!vision) return path;
  let x = u.x,
    y = u.y;
  for (let i = 0; i < path.length; i++) {
    const [a, b] = path[i],
      n = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / (cellSize / 2)));
    for (let j = 1; j <= n; j++)
      if (!inSight(x + ((a - x) * j) / n, y + ((b - y) * j) / n)) return path.slice(0, i);
    x = a;
    y = b;
  }
  return path;
}

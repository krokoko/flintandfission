// Saddle, tack and rider offsets share the horse’s distance-driven stride.
function saddleRise(cycle,gait) {
  return gait*.54*(1-Math.cos(2*cycle));
}

function seatedSample(baked,rise,cycle,gait,phase,bank) {
  const sway=gait*(Math.sin(cycle)*.05+bank*.39);
  const counter=rise*.039+gait*.043*Math.sin(2*cycle-.48);
  const settle=1-Math.sin(Math.PI*phase);
  return (channel,i)=>{
    const v=baked(channel,i), axis=i%3;
    if (axis===2) return v+64*rise;
    const upper=Math.max(0,baked(channel,i+2-axis)-64*25.1);
    return v+upper*(axis===0 ? counter : sway)*settle;
  };
}

// The trot alternates diagonal pairs. During stance the hoof retreats
// by the distance traveled, then the fetlock folds as the leg recovers.
function horseStep(cycle,gait,s,q) {
  const phase=cycle+(s*q>0 ? 0 : Math.PI);
  const u=phase/(2*Math.PI)-Math.floor(phase/(2*Math.PI));
  // Match the stance velocity at toe-off and landing. The squared
  // lift also brings vertical speed to zero at both contacts.
  const swing=Math.max(0,2*u-1);
  const lift=gait*Math.sin(Math.PI*swing)**2;
  const dx=gait*42*(.25-u+swing*swing*(3-2*swing))+(1-gait)*q*.75;
  return {lift,dx};
}

// Cross sections along the spine, neck and face preserve volume
// through the shoulder, poll and jaw as the head nods.
function animalLoft(m,rings,color,marking) {
  // Differentiate the loft along and around each section. Shared
  // vertex lighting carries the sheen over the back without hard seams.
  let previous;
  for (let i=0;i<rings.length;i++) {
    const [x,z,w,h]=rings[i];
    const before=rings[Math.max(0,i-1)], after=rings[Math.min(i+1,rings.length-1)];
    const dx=after[0]-before[0], dz=after[1]-before[1];
    const ring=Array.from({length:10},(_,j)=>{
      const c=Math.cos(j*Math.PI/5), s=Math.sin(j*Math.PI/5);
      const ny=c*Math.max(.1,h), nz=s*Math.max(.1,w);
      const nx=-(ny*c*(after[2]-before[2])+nz*(dz+s*(after[3]-before[3])))/dx;
      const a=(nx*m.co-ny*m.si)/m.s, b=(nx*m.si+ny*m.co)/m.s;
      const length=Math.hypot(a,b,nz);
      const sun=(-.55*a-.32*b+.77*nz)/length;
      const gloss=Math.max(0,(-.33*a+.21*b+.92*nz)/length)**12;
      const light=(.71+.39*sun+.16*gloss)/255;
      const tint=marking ? marking(x,s) : color;
      return [...m.point([x,w*c,z+h*s]),(tint>>16)*light,((tint>>8)&255)*light,(tint&255)*light,0];
    });
    if (previous) for (let j=0;j<10;j++) {
      const k=(j+1)%10;
      m.vertices.push(...previous[j],...previous[k],...ring[k],...previous[j],...ring[k],...ring[j]);
    }
    previous=ring;
  }
}

// A full stride is measured in map units. Remote scouts expose positions
// but no waypoints, so use the same visible track for either faction.
function scoutStride(trot) {
  return 15+10*trot;
}

// Only react to an observed hunt. Facing is cosmetic and never moves the unit.
function scoutWatch(u,herds) {
  if(u.side || u.route?.length)return null;
  let nearest=null,range=95;
  for(const n of herds){
    const distance=Math.hypot(u.x-n.x,u.y-n.y);
    if(distance<=range){
      range=distance;
      nearest=Math.atan2((n.y-u.y)/.62,n.x-u.x);
    }
  }
  return nearest;
}

function scoutPose(u,old,tick) {
  const dx=old ? u.x-old.x : 0, dy=old ? (u.y-old.y)/.62 : 0;
  const travel=Math.hypot(dx,dy);
  const delta=tick-(old?.motionTick ?? tick-1);
  if (old && delta===0 && !travel)
    return {...u,heading:old.heading,bank:old.bank,gait:old.gait,trot:old.trot,
      watch:old.watch,motionTick:tick,cycle:old.cycle,advance:old.advance};
  const fresh=!old || travel>=18 || delta<1 || delta>2;
  const heading=u.heading ?? (u.side ? -2.5 : .67);
  const cycle=(u.id??0)*.81;
  if (fresh) return {...u,heading,cycle,advance:0,bank:0,gait:0,trot:0,watch:0,motionTick:tick};
  const watching=!travel && u.watchAngle!=null;
  const watch=clamp((old.watch??0)+(watching ? .25:-.33)*delta,0,1);
  const aim=travel ? Math.atan2(dy,dx) : watching ? u.watchAngle : old.heading;
  const turn=Math.atan2(Math.sin(aim-old.heading),Math.cos(aim-old.heading));
  const limit=(travel ? 1.18 : .46)*delta;
  const bank=clamp(turn,-limit,limit);
  const pivot=travel ? 0 : Math.abs(bank);
  const gait=travel ? 1 : Math.max(pivot,old.gait-.4*delta);
  const trot=travel ? clamp((travel/delta-4.5)/3,0,1) : old.trot;
  const advance=2*Math.PI*(travel+5.6*pivot)/scoutStride(trot);
  return {...u,heading:old.heading+bank,bank:bank/delta,gait,trot,watch,
    cycle:old.cycle+advance,advance,motionTick:tick};
}

function scoutStep(cycle,gait,trot,front,side) {
  // A forepaw follows the hind paw on its side in a walk. At speed
  // opposite fore and hind paws land together, with a brief suspension.
  const phase=cycle/(2*Math.PI)+(side<0 ? .5 : 0)+(front ? .75-.25*trot : 0);
  const u=phase+1e-10-Math.floor(phase+1e-10);
  const stance=.63-.18*trot, span=scoutStride(trot);
  const swing=Math.max(0,(u-stance)/(1-stance));
  const lift=gait*Math.sin(Math.PI*swing)**2;
  // Retreat exactly as far as the body advances. Ease back into stance
  // with the same velocity at both ends of the airborne interval.
  const dx=gait*span*(stance/2-u+swing*swing*(3-2*swing));
  return {dx,lift};
}

// Intersect upper and lower leg arcs in the sagittal plane. The elbow
// folds back and the stifle folds forward, above the projecting hock.
function scoutJoint(root,end,upper,lower,bend) {
  const dx=end[0]-root[0], dz=end[2]-root[2], span=Math.hypot(dx,dz)||1;
  const along=(upper*upper-lower*lower+span*span)/(2*span);
  const offset=bend*Math.sqrt(Math.max(0,upper*upper-along*along));
  return [root[0]+(dx*along-dz*offset)/span,root[1],root[2]+(dz*along+dx*offset)/span];
}

function scoutLeg(cycle,gait,trot,front,side,height) {
  const {dx,lift}=scoutStep(cycle,gait,trot,front,side);
  const y=side*(front ? 1.93 : 2.12);
  const px=(front ? 5.68 : -5.81)+dx, pz=lift*(1.82+.62*trot);
  // The shoulder blade glides along the rib cage and the pelvis rolls
  // forward. A fixed socket would stretch the leg at full extension.
  const root=[(front ? 5.47 : -5.52)+.22*dx,y,height-.083*Math.abs(dx)];
  const joint=[px-(front ? .53 : 1.38)-lift*.61,y,pz+(front ? 1.94 : 3.18)];
  const knee=front ? scoutJoint(root,joint,4.57,5.29,-1) : scoutJoint(root,joint,4.89,4.68,1);
  return {root,knee,joint,px,y,pz};
}

function canineScout(m,id,team,cycle,gait,trot,bank,t,wild=false,age=0,encounter=null) {
  const {stalk=0,strike=0,retreat=0}=encounter??{};
  const terrain=wild ? fieldGround() : encounter?.icon ? null : walkingHeight;
  const floorAt=(x,y)=>terrain ? (terrain(...m.point([x,y,0]))-m.z)/m.s : 0;
  const frontGrade=wild ? 0 : floorAt(5.5,0);
  const rearGrade=wild ? 0 : floorAt(-5.5,0);
  const watch=encounter?.watch??0;
  const fur=wild ? 0x877f71 : [0x94633b,0x846043,0x74604b,0xa57548][id%4];
  const dark=0x362e29, cream=0xcfb58c, nose=0x211f1d, hide=0x473022;
  const brass=finish.steel+0xb7975e;
  const cloth=finish.cloth+((team&0xfcfcfc)>>>1)+0x282726;
  const rod=(a,b,r,c,end=r)=>m.joint(a,b,r,c,end);
  const sway=Math.sin(cycle)*gait;
  const rise=gait*(.19+.34*trot)*Math.cos(2*cycle+.24);
  const breath=.13*Math.sin(2.1*t+id)*(1-gait);
  const shoulder=10.2+frontGrade+rise+breath-stalk*1.43+strike*.72, rump=10.15+rearGrade+rise-.24*sway-stalk*.53;
  const poll=(wild ? 12.8-stalk*3.2+strike*1.18-retreat*.83 : 14.84+frontGrade+watch*1.32)+rise+.31*sway+breath-.65*gait;
  const muzzle=poll-.96+.18*Math.sin(t*1.46+id);
  const loft=(rings,color)=>animalLoft(m,rings,color);
  // Blend guard hair into the flanks on the same skin as the brisket.
  const coatColor=(x,s)=>{
    const shade=clamp((s+.15)*1.35,0,1)*clamp((7-Math.abs(x+.5))*.33,0,1);
    const channel=n=>Math.round(((fur>>n)&255)*(1-shade)+((dark>>n)&255)*shade);
    return (channel(16)<<16)|(channel(8)<<8)|channel(0);
  };
  animalLoft(m,[[-8,rump,0,0],[-7,rump,1.97,2.24],[-5.3,rump,2.67,2.82],
    [-2.6,rump+.24,2.22,2.32],[1,shoulder,2.73,3.17],[4,shoulder,3.04,3.64],
    [6.24,shoulder+.22,2.68,3.15],[8,shoulder+.85,0,0]],fur,coatColor);
  loft([[3.4,shoulder+1,0,0],[5.6,shoulder+1.56,2.74,3.09],
    [7.8,poll-1.58,2.23,2.84],[9.4,poll,1.74,1.72],[10,poll,0,0]],fur);
  rod([6.5,0,shoulder-1.24],[9.65,0,poll-.84],1.43,cream,.91);
  loft([[7.58,poll,0,0],[8.72,poll,1.96,2.03],[10.3,poll+.13,2.08,2.22],
    [11.74,poll-.15,1.71,1.72],[12.64,muzzle,1.25,1.19],[14.7,muzzle,1.04,.93],
    [15.1,muzzle,0,0]],fur);
  loft([[11.53,muzzle,0,0],[12.61,muzzle,1.37,1.15],
    [14.64,muzzle,1.07,.91],[15.07,muzzle,0,0]],dark);
  rod([11.66,0,muzzle-.87],[14.45,0,muzzle-.86-1.35*strike],.61,cream,.33);
  if(strike>.1){
    rod([12,0,muzzle-.66],[14.32,0,muzzle-.74-strike],.44,0x573a37,.29);
    for(const side of [-1,1])
      rod([13.84,side*.71,muzzle-.53],[13.91,side*.6,muzzle-.53-strike*.76],.22,0xd9cdb3,.04);
  }
  m.round(14.92,0,muzzle-.36,.74,.97,nose,.72,8);
  for (const side of [-1,1]) {
    const pin=Math.max(retreat,strike)-watch*.35;
    const ear=[8.3+.53*side*bank-pin*1.72,side*(1.98+.21*sway+pin*.28),poll+4.11+.28*side*Math.sin(t*2.1+id)-pin*2.19];
    rod([9.6,side*1.19,poll+1.21],ear,1.12,dark,.09);
    rod([10.03,side*1.42,poll+1.43],ear,.56,0x95664f,.04);
    rod([10.58,side*1.87,poll+1.05],[11.56,side*1.59,poll+.93],.31,cream,.12);
    m.round(11.23,side*1.78,poll+.21,.36,.53,nose,.82,7);
    m.round(11.36,side*2.01,poll+.47,.11,.13,cream);
    if (wild) {
      // A full winter ruff breaks the silhouette behind the ears.
      for (let i=0;i<5;i++) {
        const h=shoulder+2.95-i*.91;
        rod([6.8,side*2.1,h],[4.4-i*.26,side*3.23,h-1.6],.91,i<3 ? fur : cream,.08);
      }
    } else {
      // Dyed webbing across the withers stays visible from above.
      rod([2.42,0,shoulder+3.68],[2.42,side*2.24,shoulder+2.78],.91,finish.cloth+team,.78);
      rod([2.42,side*2.24,shoulder+2.78],[2.42,side*3.04,shoulder+.64],.78,finish.cloth+team,.68);
      // The scout carries messages on the harness. Keep both shoulders clear.
      if(age>=1){
        const x=-1.2,y=side*2.92,z=shoulder+.73;
        const cloth=finish.cloth+workwear[age][1];
        if(age<=3){
          if(age===3)rod([x+1,y,z+.46],[x+1,0,z+2.36],.54,0x585452);
          rod([x,y,z],[x+2.5,y,z+.8],.81,hide);
          m.round(x,y,z,.61,.83,age===1?0xac724c:brass);
        }else{
          m.band(x,y,z-1.94,4.3,1.52,3.6,cloth,.84,6);
          m.box(x,y,z+1.34,4.43,1.7,.46,hide);
          rod([x-1,y,z+1.43],[x-1,0,z+2.67],.4,hide);
          if(age>=9)m.box(x,y+side*.8,z-.6,3.6,.24,.57,0xd3bd85);
          if(age>=12 && side===1)rod([x,y,z+1.38],[x-1.38,y,z+4.2],.17,0x2a2928);
        }
      }
      // Breast strap meets a girth behind the shoulder, leaving the elbow free.
      const buckle=[2.42,side*3.02,shoulder+.61];
      const loop=[2.42,side*2.22,shoulder+2.72];
      rod(loop,[5.21,side*1.86,shoulder+3.25],.46,cloth);
      rod(buckle,[2.42,side*2.29,shoulder-2.54],.52,hide);
      rod([2.42,side*2.29,shoulder-2.54],[2.42,0,shoulder-3.44],.43,hide);
      rod(buckle,[6.41,side*2.65,shoulder+2.23],.78,cloth,.66);
      rod([6.41,side*2.65,shoulder+2.23],[8.55,0,shoulder+.43],.61,cloth);
      m.round(...buckle,.64,.54,brass,.83,7);
    }
    for (const front of [false,true]) {
      const {root,knee,joint,px,y,pz}=scoutLeg(cycle,gait,trot,front,side,front ? shoulder : rump);
      const floor=floorAt(px,y);
      if(floor){
        joint[2]+=floor;
        const bent=front?scoutJoint(root,joint,4.57,5.29,-1):scoutJoint(root,joint,4.89,4.68,1);
        knee[0]=bent[0];knee[2]=bent[2];
      }
      const muscle=root.map((r,i)=>r+.38*(knee[i]-r));
      rod(root,muscle,front ? 1.37 : 1.65,fur,front ? 1.51 : 1.86);
      rod(muscle,knee,front ? 1.51 : 1.86,fur,front ? .89 : 1.02);
      m.round(knee[0],y,knee[2]-.65,front ? .86 : 1.04,1.38,fur,.91,7);
      rod(knee,joint,front ? .91 : 1.14,fur,.53);
      rod(joint,[px,y,pz+floor+.64],.59,cream,.47);
      m.band(px+.32,y,pz+floor,2.15,1.36,1.06,dark,.69,8);
    }
  }
  let last=[-6.84,0,rump+1.02];
  for (let i=1;i<=6;i++) {
    const f=i/6;
    const tip=[-6.84-8.3*f,f*((1-.8*watch)*1.12*Math.sin(2*t+id)+1.8*sway-3*bank),
      rump+1-5.41*f+2.42*f**3+gait*3.36*f+watch*3.1*f-(retreat*4.38+stalk*1.77)*f];
    const width=j=>(wild ? 1.4 : 1)*(.78+.42*Math.sin(j*Math.PI/6)-.075*j);
    rod(last,tip,width(i-1),i>4 ? dark : fur,i===6 ? .08 : width(i));
    last=tip;
  }
}

// Follow an arc around the center of the turn. Outside legs cover more
// ground than inside legs. Use this same contact for dust and the hoof.
function hoofPosition(cycle,gait,s,q,curvature=0){
  const {lift,dx}=horseStep(cycle,gait,s,q);
  const root=s*10, side=q*(s>0?2.75:3.65);
  if(Math.abs(curvature)<.00001)return {x:root+dx,y:side,lift,dx};
  const angle=curvature*dx, co=Math.cos(angle), si=Math.sin(angle);
  const radius=1/curvature-side;
  return {x:root*co+radius*si,y:side+root*si+radius*(1-co),lift,dx};
}

function horseLeg(m,cycle,gait,s,q,bob,grounded,curvature) {
  const {lift,dx,x,y}=hoofPosition(cycle,gait,s,q,curvature);
  const front=s>0;
  const point=m.point([x,y,0]);
  // Keep the saddle level when individual hooves cross a bank or ramp.
  const floor=grounded ? clamp(walkingHeight(point[0],point[1])-point[2],-4,4) : 0;
  const hoof=[x,y,1.24+floor+lift*(front?4.8:4.2)];
  const ankle=[x-1.1+lift*1.4,y,hoof[2]+2.25-.48*lift];
  const root=[s*8.8+dx*.22,q*(front?2.75:3.65),18.6+bob-.08*Math.abs(dx)];
  // Forearms fold toward the chest. Hind legs have a forward stifle
  // above the hock, which projects back beyond the cannon bone.
  const elbow=[(front?7.6:-6.7)+dx*.38+lift*1.6,y,13.65+bob+.24*floor];
  const knee=scoutJoint(elbow,ankle,front?6.1:6.7,5.75,s);
  return {root,elbow,knee,ankle,hoof};
}

// The pad follows the ribs. Early riders use a strapped pad, later
// saddles carry a cantle roll and a pair of strapped travelling bags.
function saddlePad(m,age,q,bob,coat,cycle,gait) {
  const leather=0x513626, piping=age<5?0xc6a574:0x9c784b;
  const skirt=age===5?3:age===6?1.6:0;
  const cloth=finish.cloth+(age<5?0x976344:age<7?coat:age<9?0x534c43:0x505243);
  const edge=(i,v)=>{
    const x=-8+i*3.5;
    const loose=v*v*(1-i/4);
    const wave=Math.sin(2*cycle-.74*i+q*.32)*gait*loose;
    const fold=(i%2?.24:-.12)*v;
    return [x-.47*wave,q*(4.51+1.42*Math.sin(v*2.26)+fold+.58*wave),
      22.1+bob-v*(6.6+skirt*(1-i/4)-.34*Math.abs(i-2))+.86*wave];
  };
  for(let i=0;i<4;i++){
    for(const v of [0,.5]){
      const tint=cloth-(i%2?((cloth&0xf0f0f0)>>>4):0);
      m.quad(edge(i,v),edge(i+1,v),edge(i+1,v+.5),edge(i,v+.5),tint);
    }
    m.joint(edge(i,1),edge(i+1,1),.32,piping);
    m.joint(edge(i,.87),edge(i+1,.87),.34,coat);
  }
  if(age>=7){
    m.band(-6,q*5.9,16+bob,5.2,2.45,4.7,leather,.86,7);
    m.box(-6,q*5.9,20+bob,5.4,2.6,1.25,0x65452f);
    m.box(-6,q*7.18,17+bob,.7,.4,3.8,0x30231b);
    m.box(-6,q*7.42,18+bob,1,.23,.67,0xb09868);
  }
}

function charger(m,id,coat,cycle,gait,t,grip,rank=1,badge,age=5,grounded=false,curvature=0) {
  const bay=[0x623d29,0x938779,0x463932,0x955036][id%4];
  const mane=0x302520, leather=0x472e20, buckle=0xad8a54;
  const bob=saddleRise(cycle,gait);
  // A resting mount lowers its poll between short listening bouts. Phase
  // by mount so a waiting file never flicks its ears or tail in unison.
  const rest=grounded ? 1-gait : 0;
  const phase=t*(.91+.031*(id%7))+id*2.4;
  const listen=clamp((Math.cos(phase)-.4)/.6,0,1);
  const ease=listen*listen*(3-2*listen);
  const nod=.52*gait*Math.sin(2*cycle)+.24*Math.sin(t*1.6+id)-rest*(1-ease)*1.47;
  const neck=31+bob+nod, nose=26+bob+1.45*nod;
  const rod=(a,b,r,c,tip=r)=>m.joint(a,b,r,c,tip);
  const loft=(rings,color)=>animalLoft(m,rings,color);
  const breath=.16*(1-gait)*Math.sin(t*1.42+id);
  const shade=(x,s)=> {
    const n=Math.round(11*clamp(s+.4,0,1)-14*clamp(-s,0,1));
    return bay+n*0x010101;
  };
  animalLoft(m,[[-15.3,18+bob,0,0],[-14,18+bob,3.9,4.7],[-11.3,18+bob,5.8,6.4],
    [-8,17.9+bob,5.64,6.15],[-5,17.6+bob,5.27,5.54],[-1,16.9+bob,5.52+breath,6.17],
    [4,16.9+bob,5.95+breath,6.8],[7.8,17.5+bob,5.68,7.28],
    [11.1,17.8+bob,4.9,5.93],[13.4,18+bob,3,4.17],[14.6,19+bob,0,0]],bay,shade);
  for (const q of [-1,1]) {
    for (const s of [-1,1]) {
      const {root,elbow,knee,ankle,hoof}=horseLeg(m,cycle,gait,s,q,bob,grounded,curvature);
      const y=hoof[1];
      rod(root,elbow,s>0?3.2:3.38,bay,2.37);
      rod(elbow,knee,2.12,bay,1.04);
      m.round(knee[0],y,knee[2]-.67,1.16,1.44,bay,.95,7);
      rod(knee,ankle,.98,mane,.69);
      m.round(ankle[0],y,ankle[2]-.61,.97,1.18,mane,1,7);
      rod(ankle,hoof,.86,(id+q+s)%3 ? mane : 0xbda88b,1.14);
      m.band(hoof[0]+.27,y,hoof[2]-1.24,3.32,2.55,1.47,0x302b26,.73,7);
    }
    const flick=rest*(.48*(1-ease)+Math.max(0,Math.cos(phase*2+q*.86))**10);
    rod([14.6,q*1.74,neck+2.1],[14.9-flick,q*(2.36+.68*flick),neck+5.12-.52*flick],.94,bay,.12);
    rod([15.28,q*1.79,neck+2.42],[15.14-.81*flick,q*(2.26+.55*flick),neck+4.48-.41*flick],.41,mane,.06);
    rod([15,q*3.19,neck+.35],[14,q*1.3,neck+3.77],.37,leather);
    m.round(16.8,q*2.96,neck-.58,.48,.84,0x171312,.84,6);
    m.round(17,q*3.29,neck-.21,.14,.2,0xb7afa2,.83,5);
    m.round(22.28,q*2.24,nose,.42,.7,0x171312,.7,6);
    rod([21.1,q*2.05,nose-.78],[23.54,q*1.63,nose-1.15],.22,mane,.11);
    const bit=[20,q*2.62,nose+.5];
    const hand=grip ?? [4,q*4,30+bob];
    const rein=f=>{
      const slack=4*f*(1-f);
      return [20+(hand[0]-20)*f,bit[1]*(1-f)+hand[1]*f+q*slack*3.19,
        bit[2]*(1-f)+hand[2]*f-slack*(1.8-.74*gait+.23*gait*Math.sin(2*cycle))];
    };
    for(let i=0;i<4;i++)rod(rein(i/4),rein((i+1)/4),.21,leather);
    m.round(...bit,.61,.8,buckle);
    rod([14.2,q*2.9,neck+1.7],[16.6,q*3.04,neck+.55],.31,leather);
    rod([16.6,q*3.04,neck+.55],bit,.3,leather);
    // Layer the saddle cloth, girth, stirrup leather and iron tread.
    saddlePad(m,age,q,bob,coat,cycle,gait);
    if(age>=6){
      rod([-7,q*5.46,21.45+bob],[-3,q*5.46,21.45+bob],1.39,leather);
      for(const x of [-6,-4])rod([x,q*6.8,20.6+bob],[x,q*6.8,22.3+bob],.27,buckle);
    }
    for (let i=1;i<rank;i++) {
      const z=15+bob+i;
      for (const d of [-1,1]) rod([-5.2,q*(age>=7?7.54:6.1),z],[-5.2+d*1.6,q*(age>=7?7.54:6.1),z+.7],.3,badge);
    }
    rod([3,q*5.25,22+bob],[3,q*4.4,12+bob],.82,leather);
    if(age<5)continue;
    rod([0,q*5.58,23+bob],[1,q*6.65,14.6+bob],.49,leather);
    for (const d of [-1,1]) rod([1,q*6.65,14.6+bob],[1+d*1.95,q*6.65,12+bob],.26,ironTint);
    m.box(1,q*6.65,11.59+bob,4.3,1.68,.45,ironTint);
  }
  loft([[6,21+bob,1,2],[9,23+bob,4.73,5.4],[12,neck-4,3.92,5.2],
    [14,neck-2,3.12,4.65],[16,neck-1,2.17,3.3]],bay);
  rod([7,0,23+bob],[13,0,neck+1.6],2.3,mane,1.5);
  for (let i=0;i<6;i++) {
    const root=[8+i,0,25+bob+i*1.53+nod*i/5];
    rod(root,[root[0]-2.4,1.2,root[2]-1.5+.3*Math.sin(i+cycle)],1.14,mane,.24);
  }
  loft([[13,neck,1.5,1.6],[15,neck,3.3,3.57],[17,neck-.88,3,3.25],
    [20,nose+1.35,2.38,2.61],[22,nose,2.49,2.14],[23.5,nose-.6,1.7,1.38],
    [24,nose-.6,0,0]],bay);
  rod([20,-2.66,nose+1],[20,2.66,nose+1],.57,leather);
  if (id%3!==1) rod([20,0,nose+3.92],[16,0,neck+2.93],.59,0xcdb99a,.92);
  for (const q of [-1,1]) {
    rod([20,q*2.66,nose+1],[20,0,nose+4.16],.47,leather);
    rod([16,q*3,neck+.58],[16,0,neck+3.52],.4,leather);
  }
  const swish=Math.max(0,Math.cos(phase*.87))**6*Math.sin(phase*9);
  const sweep=.64*Math.sin(t*1.36+id)+rest*4.2*swish+gait*1.6*Math.sin(cycle-.55);
  const dock=[-16.4-gait,0,16+bob];
  rod([-12,0,21+bob],dock,2.2,mane,1.79);
  for (const s of [-1,0,1]){
    const bend=[-17.1-2*gait,s+.45*sweep,10.2+bob*.5];
    rod(dock,bend,1.31,mane,1.06);
    rod(bend,[-17.6+s-4.1*gait,s+sweep,4.5+s+1.55*gait],1.12,mane,.12);
  }
  if(age<5){
    m.band(-1,0,21+bob,12,11,2.7,0x865738,.87,8);
    return bob;
  }
  m.band(-1,0,21+bob,11,11,2.4,leather,.84,8);
  m.band(-5,0,22+bob,3,9,3,leather,.74,8);
  m.round(3,0,22+bob,1.37,4.3,leather,.69,7);
  return bob;
}

// Both the lock and muzzle follow the line between the baked palms.
const carbineLength=20.5;
function carbineAxis(left,right) {
  const delta=left.map((v,i)=>v-right[i]);
  const span=Math.hypot(...delta);
  return d=>right.map((v,i)=>v+d*delta[i]/span);
}

function dragoonKit(m,left,right,brass,steel) {
  const along=carbineAxis(left,right);
  const walnut=0x643b26;
  const butt=along(-4.7);
  butt[2]-=1.18;
  m.joint(butt,along(-.6),1.22,walnut,.68);
  m.joint(along(-.6),along(10),.81,walnut,.53);
  m.joint(along(1),along(carbineLength),.48,steel,.39);
  for (const d of [3,8,10,carbineLength-.5]) m.joint(along(d),along(d+.43),d>10 ? .49 : .79,brass);
  const [a,b,h]=along(1);
  m.joint([a,b+.52,h],[a-.6,b+.52,h+1.32],.35,steel);
  m.round(a,b+.54,h,.53,.74,brass);
}

// Retained cavalry keeps its weapon. Fit headdress and service gear to
// the current period without changing the weapon or its release sockets.
function serviceHeadgear(m,age,[x,y,z],coat,brass,archer){
  const dark=0x342d26, leather=0x5c3925;
  const cloth=finish.cloth+coat;
  const helmet=age===4 ? finish.copper+0x977345 : age<9 ? finish.steel+0x767977 :
    [0x706248,0x545441,0x424b39,0x404a48,0x343e46][age-9];
  if(age===7){
    // Three turned-up edges around a low felt crown.
    m.round(x,y,z+3.7,2.9,2.9,dark,.76,10);
    const ends=[[x+4.6,y,z+4.8],[x-3,y+4.4,z+4.8],[x-3,y-4.4,z+4.8]];
    for(let i=0;i<3;i++){
      const a=ends[i], b=ends[(i+1)%3];
      m.tri(a,b,[x,y,z+3],dark);
      m.joint(a,b,.33,brass);
    }
    m.round(x-1,y+3.1,z+4.5,.82,1.33,coat);
  }else if(age===8){
    m.band(x+.92,y,z+3.7,6.4,5.3,.43,dark,.97,12);
    m.band(x+.22,y,z+4,5.2,5,3.7,dark,1.09,12);
    m.band(x+.22,y,z+7.4,5.82,5.52,.36,brass,1,12);
    m.round(x+2.93,y,z+5.84,.85,1.76,coat);
  }else if(age===9){
    m.band(x,y,z+3.58,8.35,7.92,.53,helmet,1,12);
    m.band(x,y,z+4,5.3,5.1,2.73,helmet,.8,12);
    m.band(x,y,z+4,5.56,5.22,.7,leather,1,12);
  }else{
    const brim=age===6 ? 7 : age===10 ? 7.6 : 5.9;
    m.band(x+.27,y,z+3.64,brim,brim-.2,.57,age<7?brass:helmet,1,12);
    m.band(x+.14,y,z+4,5.67,5.37,1.64,helmet,.84,12);
    m.band(x+.14,y,z+5.64,4.76,4.5,1.29,helmet,.34,12);
    if(age<=6){
      for(const q of [-1,1])m.joint([x+.63,y+q*2.21,z+4],[x+1.23,y+q*1.92,z+1.54],.69,helmet,.41);
      if(age===4)m.joint([x-1.9,y,z+6],[x+2,y,z+6],.86,brass);
      if(age===6)m.joint([x-2.35,y,z+4],[x-3.21,y,z+2.2],1.5,helmet,1.12);
      if(!archer)m.joint([x,y,z+6.54],[x-5.2,y,z+age+2],1.12,cloth,.24);
    }else{
      m.band(x,y,z+4,5.84,5.55,.58,cloth,1,12);
      if(age>=11)for(const q of [-1,1])
        m.box(x-.3,y+q*2.39,z+1.98,2.54,.99,2.5,helmet);
      if(age>=12){
        m.box(x+2.67,y,z+2.44,1.18,4.55,1.42,finish.glass+0x273739);
        m.box(x-2.6,y,z+3,1.12,3,2,helmet);
        if(age===13)m.box(x+3.29,y,z+3.38,.29,3.52,.31,0x88adaf);
      }
    }
  }
  return helmet;
}

function riderDress(m,age,[x,y,z],hip,coat,brass,archer){
  const helmet=serviceHeadgear(m,age,[x,y,z],coat,brass,archer);
  const leather=0x5c3925;
  // Crossbelt joins the moving shoulder to the opposite side of the waist.
  const strap=age<9 ? leather : 0x494538;
  m.joint([x+1.4,y-3.4,z],[x+3.73,y,z-4.7],.61,strap);
  m.joint([x+3.73,y,z-4.7],[hip[0]+2.3,hip[1]+3.2,hip[2]+1.4],.58,strap);
  if(age>=7)for(const q of [-1,1]){
    m.band(hip[0]+1,hip[1]+q*3.8,hip[2]+1.5,3.51,2,3,strap,.95,6);
    m.box(hip[0]+1,hip[1]+q*4.8,hip[2]+3.1,3.67,.43,1.37,age<9?leather:helmet);
  }
}

function heroMantle(m,neck,hip,cycle,gait,knight) {
  const [x,y,z]=neck;
  const gold=0xd2a452, cloth=knight ? 0x802e24 : 0x603144;
  const fold=(j,t)=>[x-2.6+(hip[0]-x-8-2*gait)*t,
    y*(1-t)+j*(1.03+.44*t),z-1-(z-hip[2]+1.8)*t+
    t*(.52*Math.cos(j*2.4)+gait*Math.sin(cycle*2+j*.43))];
  for (let j=-4;j<4;j++) {
    for (const t of [0,.5]) m.quad(fold(j,t),fold(j+1,t),fold(j+1,t+.5),fold(j,t+.5),finish.cloth+cloth);
    m.joint(fold(j,1),fold(j+1,1),.29,gold);
  }
  for (const s of [-1,1]) {
    m.joint(fold(4*s,0),[x+1,y+s*3.5,z-1],.86,gold,.58);
    m.round(x+1,y+s*3.5,z-1,.94,1.5,gold);
  }
}

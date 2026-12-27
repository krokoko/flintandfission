// The hide lodges slope away from an off-centre crown. Pull a patch of
// darker hide over the weather side, tied beneath the projecting poles.
function earlyArchitecture(m,b,age) {
  if(age!==0)return;
  const high=b.improved || b.level>0;
  function rainCap(x,y,r,rise){
    const h=r*rise, pole=finish.wood+0x705037;
    const crown=[x-2,y-1,h+.82];
    const skirt=i=>{
      const a=i*Math.PI/6, f=.31+.054*Math.sin(i*2.2+x);
      const width=r*f*(1+.24*(1-f))+.48;
      return [x-2+2*f+width*Math.sin(a),y-1+f+width*Math.cos(a),h*(1-f)];
    };
    // An open wedge above the door leaves a smoke gap.
    for(let i=1;i<11;i++){
      const a=skirt(i), end=skirt(i+1);
      m.tri(end,a,crown,finish.cloth+(i%3 ? 0x73442e : 0x784c37));
      m.joint(a,end,.2,0xb0895a);
    }
    for(const side of [-1,1])
      m.joint([x-2+side*.78,y-1,h-1],[x-2-side*2.64,y-1.74,h+3.6],.48,pole,.31);
    m.round(x-2,y-1,h+.73,1.25,.96,0xb19262,.86,6);
  }
  if(b.kind==="v" && !high){
    rainCap(-22,-7,16,1.29);
    rainCap(17,-11,20,1.54);
  }else if(b.kind==="h" && !high){
    const plot=housePlot(m);
    rainCap(-5,-4,17+plot,1.48-.11*plot);
  }else if("ZYAblw4FGP".includes(b.kind))rainCap(-9,-5,high?17:14,1.5);
}

// Short woven cheeks support the projecting porch, leaving the centre
// open. Match the 16-sided shell and the existing porch lintel.
function roundhouseDetails(m,x,y,radius,height) {
  const door=radius*Math.sin(Math.PI/8), front=y+radius*Math.cos(Math.PI/8);
  const wood=finish.wood+0x684531;
  for(const s of [-1,1]){
    const u=x+s*door;
    m.joint([u,front+7,-1],[u,front+7,12.7],.72,wood,.57);
    m.joint([u,front+7,8],[u,front+3,14],.48,wood);
    m.round(u,front+7,10.46,.84,1,0xc19b68,1,6);
    if(radius<12)continue;
    m.box(u,front+3.5,0,.59,6.6,6.7,finish.thatch+0x9a7349);
    for(let j=1;j<=4;j++){
      const shift=s*(j%2 ? .41 : -.41);
      m.joint([u+shift,front,1.52*j],[u+shift,front+7,1.52*j],.37,wood);
    }
  }
  // Longer bundles are pinned by forked spars across the ridge plug.
  if(height>=15)for(const s of [-1,1])
    m.joint([x+s*4,y,14+radius*.16+height-3],[x-s*2.1,y,14+radius*.16+height+3],.54,wood,.36);
}

function bronzeHallDetails(m,x,y,z,w,d,h) {
  if(w<18 || d<12)return;
  const stone=finish.stone+0x82684f;
  // Projecting returns protect the base of each sun-dried wall. Leave
  // space at midspan for the ladder on the west side.
  for(const s of [-1,1])for(const edge of [-1,1]){
    const u=x+s*w*.5,v=y+edge*d*.35;
    m.box(u,v,z,5,4.6,3,stone);
    m.band(u,v,z+3,4.6,4,h-5,0xb38257,.6);
    m.box(u,v,z+h-2,3.26,3,.74,0xd2ad81);
  }
  // The broad lower terrace carries an upper storey on later upgrades.
  if(w>=48 || w<24 || d<17)return;
  const top=z+h+2.08, u=x+w*.17,v=y-d*.16;
  const width=w*.43,depth=d*.4,wood=finish.wood+0x795438;
  for(const s of [-1,1]){
    const a=u+s*width/2;
    for(const edge of [-1,1])m.box(a,v+edge*depth/2,top,.93,.93,9+s,wood);
    m.box(a,v,top+8+s,1.23,depth+3,1,wood);
  }
  // Bundled reeds with a shallow pitch shade part of the work terrace.
  for(let i=0;i<5;i++){
    const p=(s,j)=>[u+s*(width/2+1),v-depth/2-1+j*(depth+2)/5,top+9+s];
    m.quad(p(-1,i),p(1,i),p(1,i+1),p(-1,i+1),finish.thatch+(i%2?0xb49159:0xc19f68));
    if(i%2===0)m.joint(p(-1,i),p(1,i),.33,wood);
  }
}

// Bent spars pin the thatch over the ridge. Crossed ends project above
// the hips on large halls. Preserve the front porch of ceremonial halls.
function ironHallDetails(m,x,y,z,w,d,h) {
  if(w<20 || d<12)return;
  const ridge=z+h+d*.56,wood=finish.wood+0x62432b;
  for(const s of [-1,1]){
    const u=x+s*(w+4)*.38;
    for(const face of [-1,1]){
      const length=w>=30?2.7:1;
      const a=[u,y+face*(d/2+2),z+h+.38];
      const end=[u,y-face*length,ridge+.38+length*d*.56/(d/2+2)];
      m.joint(a,end,.68,wood,.46);
      m.joint(a,[u,y+face*(d/2+.7),z+h+1.38],.78,0xb29663);
    }
    m.round(u,y,ridge+.2,1.16,1.16,0xc49c67,.86,6);
  }
}

// The working face of each utility stays open. Do not add catch crates,
// log piles or signals here, as those are driven by the simulation.
function watersideArchitecture(m,b,age){
  const wood=finish.wood+0x765037, steel=finish.steel+0x576365;
  const frame=age>=8?steel:wood;
  const high=b.improved || b.level>0;
  if(b.kind==="F"){
    if(!age)return; // The hide camp dries its catch on a separate rack.
    // Rig the existing pole at the starboard edge as a lifting derrick.
    const head=[23,7,31],anchor=[12,-16,4];
    m.joint(head,anchor,age<8 ? .41 : .57,age<8?0x997549:steel);
    m.box(12,-16,4,4,4,2,frame);
    if(age>=2){
      const end=[high?32:29,7,29];
      m.joint([17,8,16],end,1,frame);
      m.joint(head,end,.64,frame);
      m.joint(end,[end[0],7,15],.33,0x4c4034);
      m.round(end[0],7,13,1.12,2.4,frame,.68,6);
    }
    if(age>=3)m.joint([11,9,4],[23,-5,4],1.2,wood);
    if(age>=4)m.joint([23,-5,4],head,.95,frame);
    if(age>=6){
      // The windlass sits behind the mast, clear of the catch counter.
      for(const x of [16,25])m.box(x,-7,4,2,5,9,frame);
      m.joint([14,-7,11],[27,-7,11],1.32,frame);
      m.joint([18,-7,11],[23,-7,11],3,age===6?wood:steel);
      if(age>=7)m.joint([20,-7,14],head,.38,0x594d3f);
    }
    if(age>=8){
      // Cold storage on the left half of the quay.
      const h=(high?14:11)+(age>=10?3:0);
      m.box(-16,17,4,20,14,h,age<10?0x99614a:0xadb5ae);
      m.box(-16,17,4+h,22,16,1.5,steel);
      m.box(-16,24,4,9,1,h-1,0x465451);
      for(const x of [-18,-14])m.box(x,24.7,7,1,.6,5,0xb4b8ab);
      if(age>=9){
        m.box(-20,17,h+5.5,8,10,5,steel);
        for(let i=0;i<4;i++)m.box(-20,14+i*2,h+10.5,7,1,.6,0x869591);
      }
      if(age>=11)for(const x of [-13,-9])
        m.box(x,17,h+5.5,3.7,12,1,finish.glass+0x36506c);
      if(age>=12){
        m.box(20,-7,13,14,7,5,0xced0be);
        m.box(20,-3.4,14,11,.6,2,0x334954);
      }
      if(age===13)m.round(23,7,31,3.4,6,0xcbd0c6,.54,8);
    }
  }else if(b.kind==="G" && age){
    if(age<8){
      // Braced feet and an outboard float line beside the scale.
      for(const s of [-1,1]){
        m.joint([s*11,0,18],[s*11,-10,0],1.21,wood);
        if(age>=2)m.joint([s*11,0,28],[s*11,10,0],1.04,wood);
      }
      if(age>=3){
        m.box(20,7,48,9,2,2,wood);
        m.joint([24,7,49],[24,7,2],.31,0x85613c);
        m.round(24,7,1,2.6,4,age>=6?steel:wood,.57,8);
      }
      if(age===4)m.roof(16,7,54,10,9,4,finish.slate+0x9e5d3e);
      if(age>=6){
        m.box(0,10,42,15,3,5,wood);
        m.box(0,10,47,17,4,1,0xbaa27e);
        if(age===7)for(const x of [-5,5])m.box(x,5.7,44,6,1,4,0x423f38);
      }
    }else{
      // The stilling pipe feeds a recorder on the raised platform.
      m.round(-11,8,0,3.4,26,steel,.94,8);
      m.joint([-11,8,25],[-6,4,31],1.32,steel);
      if(age>=9)for(const z of [5,20])m.round(-11,8,z,3.7,1.45,0xaa814a,1,8);
      if(age>=10){
        m.round(-11,0,high?47:43,.5,age>=12?13:8,steel);
        if(age>=12)m.round(-11,0,high?60:56,2.24,3.6,0xd3cbc1,.47,8);
      }
    }
  }else if(b.kind==="X"){
    // Shelter the seasoning stack between its four existing uprights.
    const top=(high?13:8)+6;
    for(const x of [-24,-8]){
      if(age>=1)m.joint([x,8,3],[x,24,7],.69,frame);
      if(age>=2)m.joint([x,24,3],[x,8,7],.69,frame);
      if(age<4)continue;
      for(const y of [8,24])m.box(x,y,top-6,1.35,1.35,6,frame);
      m.box(x,16,top-1,1.65,20,1.3,frame);
    }
    if(age<4)return;
    if(age<8){
      m.roof(-16,16,top,23,21,age===4?7:5,age<6?finish.thatch+0x967645:finish.slate+0x885e42);
      if(age>=6)for(const z of [top-5,top-3])m.box(-16,8,z,17,1,1.42,wood);
    }else{
      m.box(-16,16,top,23,21,1.2,steel);
      for(let i=0;i<6;i++)m.box(-26+i*4,16,top+1,1,21,.84,0x798583);
      if(age>=10)m.box(-16,8,top-6,16,1.5,6,0x737d71);
      if(age>=11)for(const x of [-21,-11])
        m.box(x,16,top+1.88,9.5,18,.84,finish.glass+0x334e67);
    }
  }
}

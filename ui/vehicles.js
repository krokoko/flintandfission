// The chassis follows travel. A separate bearing keeps the emitter on
// the target while the legs complete the stride or the weapon folds.
function machineFoot(cycle,gait,side) {
  const phase=cycle/(2*Math.PI)+(side<0 ? .5 : 0);
  const u=phase-Math.floor(phase);
  const swing=Math.max(0,(u-.54)/.46);
  return [23*gait*(.27-u+swing*swing*(3-2*swing)),3.1*gait*Math.sin(Math.PI*swing)**2];
}

function machineBody(m,u,angle,cycle,gait,coat,rank,badge,shot,clock) {
  const lancer=u.kind==="_", weaver=u.kind==="ÿ", locked=!!u.locked;
  const braced=weaver && u.hp*2<u.max;
  const live=shot && !locked && !quietFire();
  const release=weaponRelease(u.kind), dt=clock-release;
  const aim=live ? clamp(clock/release,0,1)*(1-clamp((dt-ballistics.laser[0])/.34,0,1)) : 0;
  const pulse=live && dt>=-1e-9 && dt<=ballistics.laser[0];
  const repair=weaver && u.repairing && !locked;
  const steel=finish.steel+0x616c70, piston=finish.steel+0xb6b6a6, rubber=0x28292a;
  const shell=weaver ? 0xc4c8bc : finish.steel+0x475353;
  const edge=weaver ? finish.steel+0x96a6a7 : 0x77735c;
  const paint=((coat&0xfcfcfc)>>>1)+0x242727;
  const lamp=locked ? 0xf59839 : pulse ? 0xf1ffff : weaver ? 0x50ded1 : 0x7fcbe8;
  const rod=(a,b,r,c,end=r)=>m.joint(a,b,r,c,end);
  const bob=.69*gait*Math.cos(2*cycle);
  const hip=(lancer ? 16 : weaver ? 15.6 : 13.7)+bob-(braced ? 1.4 : 0);
  const width=lancer ? 2.76 : weaver ? 3.46 : 4.22;
  for (const s of [-1,1]) {
    const [x,z]=machineFoot(cycle,gait,s), y=s*width;
    const ankle=[x,y,z+2.46], socket=[0,y,hip];
    // Mirrored linkage layouts give the sentry a reverse knee and
    // the Weaver a forward guard. The return piston slides in its sleeve.
    const dx=x, dz=ankle[2]-hip;
    const length=Math.hypot(dx,dz);
    const bend=(lancer || weaver ? 1 : -1)*Math.sqrt(Math.max(0,8.25**2-length**2/4))/length;
    const knee=[x/2-dz*bend,y,hip+dz/2+dx*bend];
    m.box(x+.28,y,z,weaver ? 5.4 : 6.5,3.65,.78,rubber);
    m.band(x,y,z+.74,5.24,3.48,1.49,steel,.68);
    for (const d of [-1,1]) m.box(x+2.36,y+d*.87,z+.62,1.64,1.35,.82,edge);
    rod(socket,knee,lancer ? 1.37 : 2.08,lancer ? 0xc1ccce : shell,1.27);
    if(lancer) rod([-1.75,y,hip], [knee[0]-1.64,y,knee[2]],.63,piston);
    rod(knee,ankle,1.34,steel,.97);
    const slide=f=>knee.map((v,i)=>v+f*(ankle[i]-v)+(i===1 ? 1.26*s : 0));
    rod(slide(.04),slide(.95),.43,piston);
    rod(slide(.09),slide(.54),.69,rubber);
    for (const [p,r] of [[socket,2.02],[knee,1.69],[ankle,1.11]]) {
      const pin=d=>[p[0],y+s*d,p[2]];
      rod(pin(-1.48),pin(1.63),r,steel);
      rod(pin(1.63),pin(1.97),r*.69,edge);
      rod(pin(1.97),pin(2.12),r*.31,rubber);
    }
  }
  m.band(0,0,hip-1.91,8.6,11,3.59,steel,.79,8);
  if(!lancer && !weaver && (u.era ?? state?.ages?.[u.side])===13){
    for(const s of [-1,1]){
      m.band(0,s*5,hip-2,6,4,4,0x95aaa9,.81,6);
      m.box(1,s*6.92,hip,2.34,.34,.46,0x314240);
    }
  }
  m.round(0,0,hip+1.54,3.33,2.32,rubber);
  m.round(0,0,hip+2.17,3.57,.62,edge);
  let pitch=locked ? -.93 : -.19*(1-aim);
  const height=hip+(lancer ? 11 : weaver ? 7.54 : 8.6);
  if (live) {
    const [tx,ty]=shot[1], dx=tx-u.x, dy=(ty-u.y)/.62;
    const turn=Math.atan2(dy,dx)-angle;
    const yaw=angle+aim*Math.atan2(Math.sin(turn),Math.cos(turn));
    const dz=(shot[2]?.impact ?? 9)+walkingHeight(tx,ty)-m.z-height;
    pitch+=aim*clamp(Math.atan2(dz,Math.hypot(dx,dy)),-.86,.75);
    m.place(u.x,u.y,yaw,1,m.z);
  }
  const axis=(d,y=0,z=0)=>[d*Math.cos(pitch)-z*Math.sin(pitch),y,height+d*Math.sin(pitch)+z*Math.cos(pitch)];
  if(lancer){
    // An open truss between the hip bearing and shoulder yoke.
    const chrome=0xc5cfd0, iron=0x404c55, red=locked ? 0x71331f : 0xff321e;
    rod([0,0,hip+2],[0,0,hip+13],1.27,iron);
    for(let i=0;i<5;i++) m.round(0,0,hip+2.6+i*1.23,1.55,.54,chrome);
    for(const s of [-1,1]){
      rod([0,2*s,hip+1],[.5,4*s,hip+10],.58,chrome);
      rod([-2,1*s,hip+2],[-2,5*s,hip+12],.73,steel);
      for(let i=0;i<3;i++){
        rod([2,0,hip+7+i*1.75],[-1,s*(4+i),hip+9+i*1.55],.72,chrome);
      }
      const shoulder=[0,s*6.3,hip+12], elbow=[1.4+s,s*7,hip+5.2];
      rod([0,0,hip+12],shoulder,1.35,iron);
      rod([0,s*5,hip+12],[0,s*7.5,hip+12],2,chrome);
      m.band(0,s*6.4,hip+13,4.7,3.7,1.34,paint,.8);
      rod(shoulder,elbow,1.14,steel,.87);
      rod([1.44,s*6.3,hip+12],[elbow[0]+1.24,s*7,hip+5.2],.53,chrome);
      const hand=axis(s>0 ? 11 : 4,-2,-1);
      rod(elbow,hand,1.17,chrome,.82);
      rod([elbow[0],s*7,hip+4],axis(s>0 ? 11 : 4,-2,-2),.48,iron);
      rod(hand,axis(s>0 ? 11 : 4,-2),1.35,iron);
    }
    // Split optical mast and an offset rifle cradled in both hands.
    m.round(0,0,hip+12,1.25,3,steel);
    m.band(.35,0,hip+14.7,5,5.6,4.1,iron,.63,6);
    for(const s of [-1,1])m.band(0,s*1.93,hip+15,4.7,1.38,4,chrome,.65);
    m.box(2.61,0,hip+15.4,.48,1.25,2.46,red);
    for(let i=1;i<rank;i++)m.box(-1+i,0,hip+18.8,.55,2,.35,badge);
    const end=19-(pulse ? 1 : 0);
    rod(axis(0,-2),axis(end,-2),1.22,iron,.81);
    rod(axis(2,-2),axis(10,-2),1.76,rubber);
    rod(axis(4,-2,1.4),axis(11,-2,1.4),.56,chrome);
    for(let i=11;i<16;i+=1.5)rod(axis(i,-2),axis(i+.68,-2),1.29,chrome);
    rod(axis(end-1,-2),axis(end,-2),1.13,red);
    if(live) u.emitter=m.point(axis(end,-2));
    return;
  }
  const reach=locked ? 6 : (weaver ? 9+4*aim : 16);
  m.band(-.5,0,hip+3.14,10.4,13.56,5.7,shell,.77,8);
  m.band(-.5,0,hip+7.19,9,11.93,.79,paint,.98,8);
  for (const s of [-1,1]) {
    if (weaver) {
      // Overlapping ceramic scales close around the thorax below half HP.
      for (let j=0;j<4;j++) {
        const f=j/3, y=s*(6.58-f*.83);
        const shift=braced ? 2.23 : 0;
        const a=[-4.75+shift,y,hip+5.76+j*1.58];
        const b=[3.75+shift,y,hip+3.52+j*1.68];
        rod(a,b,1.44,j%2 ? edge : shell,.84);
        if (repair) {
          const sweep=quietFire() ? .5 : clamp((clock-.08*j)*1.41,0,1);
          const at=t=>a.map((v,i)=>v+t*(b[i]-v)+(i===1 ? s*1.04 : .48));
          rod(at(Math.max(0,sweep-.23)),at(Math.min(1,sweep+.08)),.51,0x83f5cf);
        }
      }
      // Folded vanes clear the chest when the projector extends.
      const elbow=axis(1,s*7,-2);
      rod([-1,s*5.6,height+1],elbow,1.72,steel);
      rod(elbow,axis(reach-3,s*3,-.42),1.54,shell,.85);
      rod(axis(reach-3,s*3,-.42),axis(reach,s*1.43),.92,edge,.24);
      rod(axis(reach-3,s*2.37),axis(reach-.31,s*1.18),.32,locked ? rubber : lamp);
    } else {
      // Armoured capacitor banks and recessed cooling fins.
      m.band(-2.39,s*5.72,hip+3,8.12,4.12,7.52,shell,.83);
      m.box(-2.28,s*5.72,hip+8.07,7.52,3.96,1.03,paint);
      for (let j=0;j<4;j++) m.box(-4.7+j*1.52,s*7.61,hip+4.3,.84,.47,2.82,rubber);
      rod(axis(1,s*2.52),axis(reach-2,s*1.42),.89,steel,.49);
      rod([-4,s*4,height+1],[-5,s*4,height+7.3+s],.17,rubber);
    }
  }
  // The release socket is also the face of the visible lens.
  rod(axis(0),axis(reach),1.88,rubber,.79);
  rod(axis(2),axis(reach*.61),1.96,shell,1.33);
  for (const d of [.66,.77,.9]) rod(axis(reach*d),axis(reach*d+.61),1.28,steel);
  rod(axis(reach-.46),axis(reach),.89,locked ? rubber : lamp);
  if (live) u.emitter=m.point(axis(reach));
  const top=hip+(weaver ? 10.2 : 10.8);
  m.band(-.92,0,top-2.4,7.9,9.1,2.52,steel,.74,8);
  m.band(.13,0,top,6.4,7.4,3.07,shell,.79,weaver ? 10 : 6);
  m.box(3,0,top+.68,.72,5.43,1.61,rubber);
  m.box(3.4,0,top+1,.22,locked ? .84 : 3.75,.69,lamp);
  if (locked) for (const s of [-1,1]) m.box(-.42,s*3.5,top+.18,3.27,.73,1.09,lamp);
  for (let i=1;i<rank;i++) m.box(-1.6+i*1.1,0,top+3.1,.6,3,.22,badge);
}

// Wheel phase is accumulated distance, including when a rival's route is hidden.
function vehiclePose(u,old,tick) {
  if (old?.motionTick===tick) {
    const {heading,cycle,advance,bank,gait,motionTick}=old;
    return {...u,heading,cycle,advance,bank,gait,motionTick};
  }
  const dx=old ? u.x-old.x : 0, dy=old ? (u.y-old.y)/.62 : 0;
  const distance=Math.hypot(dx,dy), advance=distance<18 ? distance : 0;
  const heading=old?.heading ?? u.heading ?? (u.side ? -2.5 : .67);
  const delta=Math.atan2(dy,dx)-heading;
  const turn=advance ? Math.atan2(Math.sin(delta),Math.cos(delta)) : 0;
  return {...u,heading:heading+turn,cycle:(old?.cycle ?? 0)+advance,advance,
    bank:Math.max(-.46,Math.min(.46,turn)),gait:advance ? 1 : 0,motionTick:tick};
}

function reconWheel(m,x,side,z,r,travel,steer,alloy) {
  const c=Math.cos(steer),s=Math.sin(steer);
  function rim(i,d,radius) {
    const a=i*Math.PI/8-travel/r, along=radius*Math.cos(a);
    return [x+along*c-side*d*s,side*9.6+along*s+side*d*c,z+radius*Math.sin(a)];
  }
  const hub=rim(0,2.45,0);
  for (let i=0;i<16;i++) {
    const j=i+1;
    m.quad(rim(i,2,r),rim(j,2,r),rim(j,-2,r),rim(i,-2,r),i%2 ? 0x292a27 : 0x363631);
    if (!(i%2)) m.quad(rim(i,2,r+.07),rim(i+.45,2,r+.07),rim(i+.75,-2,r+.07),rim(i+.3,-2,r+.07),0x484741);
    m.quad(rim(i,2,r),rim(j,2,r),rim(j,2.4,r*.56),rim(i,2.4,r*.56),0x212321);
    m.tri(hub,rim(i,2.4,r*.56),rim(j,2.4,r*.56),i%4 ? alloy : 0x414542);
    m.tri(rim(0,-2,0),rim(i,-2,r),rim(j,-2,r),0x242522);
    if (!(i%2)) m.joint(rim(i,2.4,r*.39),rim(i,2.66,r*.39),.23,finish.steel+0x98988a);
  }
  m.joint(hub,rim(0,2.94,0),r*.22,alloy);
}

// Rear fittings stay on the pitched hull while the weapon turns independently.
function chassisFittings(m,u,rear,width,z){
  const age=u.era ?? state?.ages?.[u.side] ?? 0;
  const steel=finish.steel+0x454b47, strap=0x37372e;
  const plate=finish.steel+(age>=12?0x738486:0x626447);
  for(const q of [-1,1]){
    const y=q*(width-3);
    m.joint([-rear+3,y,z-2],[-rear-1,y,z-2],.9,steel);
    m.box(-rear,y,z-1,1.25,3.2,1.87,steel);
    m.box(-rear-.7,y,z-.72,.31,2.6,.93,0x8f412d);
    if(age===10){
      m.band(-rear+1,y,z+1,4,3.3,4.37,plate,.9,6);
      m.box(-rear+1,y,z+5.36,2,1,.68,strap);
    }else if(age===11){
      m.joint([-rear,y-2.6,z+2],[-rear,y+2.6,z+2],2.2,0x777351);
      for(const d of [-1,1])m.joint([-rear,y+d,z+2],[-rear,y+d+.49,z+2],2.26,strap);
    }else if(age>=12){
      m.band(-rear+1,y,z+.8,5,4.6,3.71,plate,.76,8);
      for(const dz of [1.6,2.6,3.6])m.box(-rear-1.19,y,z+dz,.54,3.13,.38,steel);
      if(age===13){
        m.band(-rear+1,y,z+4.5,4.2,3.62,2.66,0xadbbb9,.62,6);
        m.box(-rear-.7,y,z+5.3,.51,2.4,.8,finish.glass+0x365660);
      }
    }
  }
}

function reconVehicle(m,u,angle,icon,coat,rank,badge,shot) {
  const rover=u.kind==="Ò", span=rover ? 12 : 10, r=rover ? 4.8 : 5.6;
  const plate=finish.steel+(rover ? 0x7c898b : 0x756e50);
  const edge=finish.steel+(rover ? 0x899695 : 0x827855);
  const dark=finish.steel+0x343b39, glass=finish.glass+0x28444e;
  m.place(u.x,u.y,angle);
  const floors=[];
  for (const x of rover ? [-span,0,span] : [-span,span]) {
    let mean=0;
    for (const side of [-1,1]) {
      const [wx,wy]=m.point([x,side*9.6,0]);
      const floor=icon ? 0 : walkingHeight(wx,wy);
      mean+=floor/2;
      const steer=(u.bank || 0)*(x>0 ? 1 : rover && x<0 ? -.55 : 0);
      reconWheel(m,x,side,floor+r,r,u.cycle ?? 0,steer,plate);
      m.joint([x,side*9,floor+r],[x-2,side*5,floor+8],1.2,dark);
    }
    floors.push(mean);
  }
  // Keep the hull rigid as individual axles pass the crest.
  const slope=(floors.at(-1)-floors[0])/(2*span);
  m.level=1/Math.hypot(1,slope);
  m.pitch=slope*m.level;
  m.z=floors.reduce((a,b)=>a+b,0)/floors.length;
  m.band(0,0,5.5,30,13,5,dark,1.12,8);
  m.band(0,0,9,rover ? 36 : 32,17,rover ? 5 : 4,plate,.86,8);
  for (const side of [-1,1]) {
    const y=side*9.8;
    m.box(0,y,r*2+.6,32,4,.65,edge);
    m.box(0,side*11.8,r*2+.48,32,.35,.73,plate);
    m.box(0,y,r*2+1.25,2,3,.35,dark);
    for (const end of [-1,1]) {
      const x=end*15.9, z=r*2+.9;
      m.joint([x,y-1.8,z],[x+end*1.5,y-1.8,z-2],.45,plate);
      m.quad([x,y-2,z],[x,y+2,z],[x+end*1.5,y+2,z-2],[x+end*1.5,y-2,z-2],plate);
    }
    m.box(-6,y,2*r+1.25,5,4,.18,coat);
    for (let j=1;j<rank;j++) m.box(8-j*2,y,2*r+1.25,1,3,.2,badge);
    m.box(15,side*6,10,2,2.6,1.6,dark);
    m.box(16,side*6,10.3,.45,2,1,finish.glass+0xf1deb0);
    if (rover) {
      for (const x of [-12,0,12]) m.band(x,side*8,11,9,4,2.5,edge,.68,8);
      m.box(9,side*4,13.6,5,3,.7,glass);
    } else {
      m.box(-12,side*6,13,4,3,3,0x544f3a);
      m.box(-12,side*6,16,1,3,.3,dark);
      m.joint([-10,side*6,15],[-12,side*6,27],.19,dark,.09);
    }
  }
  if (rover) {
    for (let i=0;i<6;i++) m.box(-13+i*1.3,0,14,.7,8,.25,dark);
    m.band(0,0,14,14,13,1.7,coat,.86,8);
  } else {
    m.band(-3,0,13,18,15,5,plate,.69,8);
    for (const side of [-1,1]) {
      m.box(4.1,side*2.5,15,1.2,4,1.7,glass);
      m.box(-2,side*6.25,14.5,6,1,2,glass);
      m.box(-5,side*7.3,13,3,1,2,coat);
    }
    m.box(10,0,13,9,10,.5,edge);
    m.box(10,0,13.5,9,.42,.22,plate);
    for (const side of [-1,1]) {
      for (let i=0;i<5;i++) m.box(7+i,side*3,13.5,.48,2.4,.25,dark);
      m.joint([14,side*5,12],[14,side*5,13.9],.31,dark);
    }
    for (let i=-4;i<=4;i++) m.box(15.7,i,9,.8,.55,3.4,dark);
    m.box(16,0,7,2,18,1.5,dark);
  }
  chassisFittings(m,u,rover?17:15,8,12);
  const pivot=m.point([rover ? 0 : -3,0,rover ? 15.7 : 18]);
  reconWeapon(m,u,pivot,angle,rover,plate,dark,coat,shot);
}

function vehicleBearing(m,u,pivot,angle,shot,height,duration) {
  const live=shot && !quietFire(), release=weaponRelease(u.kind);
  const dt=live ? volleyTime()-release : -1;
  let yaw=angle, pitch=.04;
  if (live) {
    const [x,y]=shot[1], dx=x-pivot[0],dy=(y-pivot[1])/.62;
    const turn=Math.atan2(dy,dx)-angle;
    const recovery=u.kind==="Ñ" || u.kind==="Õ" ? 1-release-duration : .35;
    const f=Math.max(0,Math.min(1,1+dt/release,1+(duration-dt)/recovery));
    const aim=f*f*(3-2*f);
    yaw+=aim*Math.atan2(Math.sin(turn),Math.cos(turn));
    const rise=walkingHeight(x,y)+(shot[2]?.impact ?? 9)-pivot[2]-height;
    const elevation=u.kind==="Ï" ? .14 : 0;
    const direct=Math.atan2(rise,Math.hypot(dx,dy));
    const elevationAngle=u.kind==="Ñ" ? clamp(.82+direct,.4,.88) :
      u.kind==="Õ" ? clamp(.16+direct,-.08,.26) : direct+elevation;
    pitch+=aim*(elevationAngle-pitch);
  }
  m.place(pivot[0],pivot[1],yaw,1,pivot[2]);
  return {dt,pitch,live};
}

function reconWeapon(m,u,pivot,angle,rover,plate,dark,coat,shot) {
  const duration=rover ? ballistics.laser[0] : burstSpacing*(burstRounds-1)+.1;
  const {dt,pitch,live}=vehicleBearing(m,u,pivot,angle,shot,3,duration);
  m.round(0,0,0,5,1,dark);
  m.band(-1,0,1,10,9,4,plate,.76,8);
  m.box(-2,0,5,2,6,.3,coat);
  if (rover) {
    m.round(-3,0,5,1,3,dark);
    m.band(-3,0,8,4,7,2,plate,.85,8);
    for (const s of [-1,1]) m.box(-1,s*1.5,8.4,.4,1.7,1,finish.glass+0x60a6ae);
  } else {
    m.box(-1,5,2,5,2.5,3,0x484935);
    m.round(-1,0,5.3,2.2,.45,dark);
    m.round(-1,0,5.75,1.9,.25,plate);
    m.box(1,-2.4,5,2,1.3,.9,dark);
  }
  const recoil=!rover && dt>=0 && dt<duration ? Math.max(0,1-(dt%burstSpacing)/.07) : 0;
  const reach=rover ? 10 : 16-recoil*1.6;
  const axis=d=>[d*Math.cos(pitch),0,3+d*Math.sin(pitch)];
  m.joint(axis(0),axis(reach),rover ? 1.5 : .55,dark);
  m.joint(axis(2),axis(7-recoil),rover ? 2 : 1.1,plate);
  m.joint(axis(reach-1.5),axis(reach),rover ? 1.25 : .78,rover ? finish.glass+0x74cfde : dark);
  if (live) u.emitter=m.point(axis(reach));
}

// Arc length around two 5-unit end wheels. The lower run travels
// backwards at road speed, keeping each shoe planted until it lifts.
const beltLength=64+10*Math.PI;
function trackPoint(distance,travel) {
  let t=((distance-travel)%beltLength+beltLength)%beltLength;
  const sign=t<beltLength/2 ? 1 : -1;
  if (sign<0) t-=beltLength/2;
  if (t<=32) return [sign*(t-16),sign===1 ? 0 : 10];
  const a=(t-32)/5;
  return [sign*(16+5*Math.sin(a)),5-sign*5*Math.cos(a)];
}

function tankBelt(m,side,travel,floor,plate) {
  const y=side*10;
  const at=(d,w,h)=>{
    const [x,z]=trackPoint(d,travel);
    return [x,y+side*w,floor(x)+z+h];
  };
  const step=beltLength/34;
  for (let i=0;i<34;i++) {
    const a=step*i,b=a+step;
    const color=i%3 ? 0x44433b : 0x524f43;
    m.quad(at(a,-3,0),at(a,3,0),at(b,3,0),at(b,-3,0),color);
    const inward=trackPoint(a+step/2,travel)[1]<5 ? .95 : -.95;
    m.quad(at(a,3,0),at(b,3,0),at(b,3,inward),at(a,3,inward),color);
    m.joint(at(a,-3,0),at(a,3,0),.26,finish.steel+0x797668);
  }
  for (const x of [-16,-8,0,8,16]) {
    const z=floor(x)+5;
    m.joint([x,y-side*2,z],[x+3,y-side*4,z+3],1.3,0x343733);
    const rim=(i,r,w)=>{
      const a=i*Math.PI/6-travel/4.45;
      return [x+r*Math.cos(a),y+side*w,z+r*Math.sin(a)];
    };
    for (let i=0;i<12;i++) {
      const j=i+1;
      m.quad(rim(i,4.45,2.6),rim(j,4.45,2.6),rim(j,4.45,-2.6),rim(i,4.45,-2.6),0x252723);
      m.quad(rim(i,4.45,2.6),rim(j,4.45,2.6),rim(j,3.4,2.75),rim(i,3.4,2.75),0x30312b);
      m.tri(rim(0,0,2.8),rim(i,3.4,2.75),rim(j,3.4,2.75),i%3 ? plate : 0x41433b);
    }
    m.joint(rim(0,0,2.7),rim(0,0,3.15),1.4,plate);
  }
}

function tankBody(m,u,angle,icon,coat,rank,badge,shot) {
  const rail=u.kind==="Ó" || u.kind==="Õ", plate=finish.steel+(rail ? 0x5c7078 : 0x616449);
  const edge=finish.steel+(rail ? 0x8b9997 : 0x87866a), dark=finish.steel+0x303633;
  m.place(u.x,u.y,angle);
  let rear=0,front=0;
  for (const side of [-1,1]) {
    const floor=x=>{
      const [wx,wy]=m.point([x,side*10,0]);
      return icon ? 0 : walkingHeight(wx,wy);
    };
    rear+=floor(-16)/2;
    front+=floor(16)/2;
    // The outer belt covers a longer arc in a turn.
    tankBelt(m,side,(u.cycle ?? 0)-side*10*angle,floor,plate);
  }
  const slope=(front-rear)/32;
  m.z=(front+rear)/2;
  m.level=1/Math.hypot(1,slope);
  m.pitch=slope*m.level;
  m.box(0,0,4,37,15,7,dark);
  m.band(0,0,9,46,24,7,plate,.79,8);
  for (const s of [-1,1]) {
    m.box(0,s*10,11,42,7,.8,edge);
    for (let i=-2;i<=2;i++) {
      m.band(i*8,s*12,rail ? 6 : 7,8.3,3.6,rail ? 6 : 5,plate,.93,8);
      m.box(i*8,s*13.7,10,5,.4,.7,i===-1 ? coat : edge);
    }
    for (let i=1;i<rank;i++) m.box(8-i*2,s*13.8,8,.9,.4,2,badge);
    m.box(18,s*7,12,3,3,1.8,dark);
    m.box(19.6,s*7,12.3,.4,2,1,finish.glass+0xe5d6b6);
    m.joint([12,s*6,15],[20,s*6,10],.46,edge);
    m.box(-15,s*9,12,9,4,3,plate);
    m.box(-15,s*9,15,1.5,4,.3,dark);
    m.round(-19,s*6,12,1.3,4,dark);
  }
  for (let i=0;i<6;i++) m.box(-16+i*1.35,0,16,.76,9,.4,dark);
  m.band(13,0,16,6,9,1.4,edge,.82,8);
  m.box(14,0,17.4,1,5,.5,finish.glass+0x20353c);
  chassisFittings(m,u,22,11,12);
  if(u.kind==="Ñ" || u.kind==="Õ") return artilleryMount(m,u,angle,shot,plate,edge,dark,coat);
  const pivot=m.point([0,0,16]);
  const {dt,pitch,live}=vehicleBearing(m,u,pivot,angle,shot,5,rail ? .2 : .48);
  m.round(0,0,0,8,1.6,dark);
  m.band(-2,0,1,23,19,7,plate,.75,8);
  for (const s of [-1,1]) {
    m.band(-3,s*7,2,rail ? 19 : 13,5,6,plate,.81,8);
    m.box(-4,s*9.3,4,8,.5,1.7,coat);
    if (rail) for (let i=0;i<6;i++) m.box(-9+i*2,s*7,8,1,3,.4,dark);
    else m.joint([-10,s*5,6],[-12,s*5,17],.23,dark,.1);
  }
  m.round(-4,2,8,3.6,1,edge,.9);
  m.round(-4,2,9,2.9,.35,plate);
  m.box(-4,2,9.35,.6,3,.35,dark);
  m.box(1,-4,8,4,3,1.8,dark);
  m.box(3,-4,8.4,.4,2,1,finish.glass+0x5c878b);
  const recovery=rail ? .22 : .49;
  const kick=dt<0 ? 0 : (rail ? 2 : 5)*Math.min(1,dt/.055)*Math.max(0,1-dt/recovery)**2;
  const axis=(d,y=0)=>[d*Math.cos(pitch),y,5+d*Math.sin(pitch)];
  m.joint(axis(4),axis(11),4,edge,3);
  if (rail) {
    for (const s of [-1,1]) {
      m.joint(axis(9,s*2),axis(36-kick,s*2),1.8,dark,1.3);
      m.joint(axis(11,s*1.4),axis(36-kick,s*1.4),.58,finish.glass+(dt>-.16 && dt<.11 ? 0xc3eaff : 0x6e919e));
    }
    for (const d of [13,17,21,29]) m.joint(axis(d-kick,-3.6),axis(d-kick,3.6),1.2,plate);
  } else {
    m.joint(axis(8),axis(33-kick),2,dark,1.32);
    m.joint(axis(10),axis(19-kick),2.3,plate,2);
    m.joint(axis(29-kick),axis(33-kick),1.95,edge);
    m.joint(axis(33-kick),axis(33.1-kick),1.3,0x171916);
  }
  // The shell has already left the barrel when the recoil stroke begins.
  if (live) u.emitter=m.point(axis(rail ? 36 : 33));
}

// Four hydraulic feet carry the firing load. Sample each foot on the bridge
// independently, before changing from the pitched chassis to the level swivel.
function artilleryMount(m,u,angle,shot,plate,edge,dark,coat) {
  const driver=u.kind==="Õ", live=shot && !quietFire();
  const release=weaponRelease(u.kind), time=live ? volleyTime() : 0;
  const dt=time-release, flight=ballistics[driver ? "plasma" : "rocket"][0];
  const smooth=x=>{const f=clamp(x,0,1); return f*f*(3-2*f);};
  const brace=smooth(time/(release*.7))*smooth((1-time)/.15);
  for(const s of [-1,1]) for(const d of [-1,1]) {
    const x=d*16, y=s*(13+5*brace);
    const foot=m.point([x,y,7]);
    const drop=brace ? brace*(foot[2]-walkingHeight(foot[0],foot[1])) : 0;
    // Invert the hull pitch for vertical extension in world space.
    const pad=x-drop*m.pitch, z=7-drop*m.level;
    m.box(pad,y,z,5,3.6,1.3,dark);
    m.joint([pad,y,z+1],[x,y,10],1.1,edge);
    m.joint([d*14,s*12,11],[x,y,10],1.6,plate);
  }
  const pivot=m.point([0,0,16]);
  const {pitch}=vehicleBearing(m,u,pivot,angle,shot,10,flight);
  m.round(0,0,0,9,2,dark,1,12);
  m.round(0,0,2,8,1.4,edge,1,12);
  for(const s of [-1,1]) {
    m.band(0,s*7,3,13,3,8,plate,.64);
    m.joint([0,s*6,10],[0,s*9,10],2.4,edge);
    m.box(0,s*8.6,5,7,.6,1.4,coat);
  }
  const kick=dt<0 ? 0 : (driver ? 5 : 1.4)*smooth(dt/.055)*(1-smooth(dt/(driver ? .32 : .19)));
  const axis=(x,y=0,h=0)=>[x*Math.cos(pitch)-h*Math.sin(pitch),y,10+x*Math.sin(pitch)+h*Math.cos(pitch)];
  if(driver) {
    m.box(-8,0,4,11,14,9,plate);
    for(const s of [-1,1]) {
      for(let i=0;i<5;i++) m.box(-12+i*2,s*5,13,1,4,1,dark);
      m.joint(axis(-5,s*3),axis(37-kick,s*3),2.4,edge,1.5);
      m.joint(axis(5,s*2),axis(37-kick,s*2),.85,dark);
      for(let i=0;i<6;i++) {
        const x=7+i*4-kick;
        const hot=live && dt>-.3+i*.045 && dt<.11+i*.018;
        m.joint(axis(x,s*3,1.7),axis(x+3,s*3,1.7),.7,hot ? 0xb2f5ff : 0x35515a);
      }
    }
    for(const x of [4,13,22,31]) for(const h of [-1.8,1.8])
      m.joint(axis(x-kick,-4,h),axis(x-kick,4,h),1,plate);
  } else {
    for(const y of [-5,0,5]) for(const h of [-2.4,2.4]) {
      m.joint(axis(-5,y,h),axis(24-kick,y,h),3.2,plate);
      m.joint(axis(23-kick,y,h),axis(25-kick,y,h),2.8,edge);
      m.joint(axis(25-kick,y,h),axis(25.3-kick,y,h),2.2,0x212520);
      if(y!==0 || h<0 || dt<0 || dt>.67)
        m.joint(axis(25.3-kick,y,h),axis(26.5-kick,y,h),1.75,0xb48149,.5);
    }
    for(const x of [-3,9,21]) for(const h of [-5,5])
      m.joint(axis(x-kick,-8,h),axis(x-kick,8,h),.87,dark);
    for(const s of [-1,1]) m.joint([5,s*7,4],axis(16-kick,s*7,-4),.86,edge);
  }
  // Recoil moves the hardware, never the flight origin of an airborne round.
  if(live) u.emitter=m.point(driver ? axis(37) : axis(26.5,0,2.4));
}

// A swept, cranked trailing edge keeps the flying wing legible at map scale.
function flyingWing(m, age, coat, rank, badge) {
  const orbital = age >= 13,
    skin = orbital ? 0x465663 : 0x303840,
    edge = 0x75808a;
  for (const s of [-1, 1]) {
    const nose = [18, 0, 0],
      tip = [-13, 35 * s, 0],
      ridge = [1, 6 * s, 4],
      root = [-11, 0, 0];
    m.tri(nose, tip, ridge, skin);
    m.tri(nose, ridge, [2, 0, 5], 0x515d68);
    m.tri([2, 0, 5], ridge, root, skin);
    const trailing = [tip, [-17, 34 * s, 0], [-9, 21 * s, 0], [-14, 16 * s, 0], [-7, 9 * s, 0], root];
    for (let i = 1; i < trailing.length; i++)
      m.tri(ridge, trailing[i - 1], trailing[i], i % 2 ? skin : 0x414b55);
    m.joint(nose, tip, 0.45, edge);
    m.joint([-10, s * 7, 2], [2, s * 7, 3], 1.8, 0x192129, 1.4);
    m.joint([-11, s * 7, 2], [-9, s * 7, 2], 1.2, orbital ? 0x79e7ff : 0xcc8748);
    m.tri([-10, 27 * s, 0.8], [-14, 32 * s, 0.8], [-8, 29 * s, 0.8], coat);
    if (orbital) m.tri(tip, [-18, s * 33, 8], [-8, 29 * s, 1], edge);
    for (let i = 1; i < rank; i++) m.box(-3 - i * 2, s * 11, 3, 1, 4, 0.45, badge);
  }
  m.joint([5, 0, 4], [11, 0, 3], 2.3, 0x89abb6, 1);
}
function patrolShip(m, age, heavy, coat, metal, moving, t) {
  const steam = age < 10,
    stealth = age >= 12,
    hull = steam ? 0x434543 : stealth ? 0x445563 : 0x687782;
  const deck = steam ? 0x97724c : 0x858d8b;
  for (const s of [-1, 1]) {
    const a = [-28, 7 * s, 7],
      b = [15, 8 * s, 8],
      bow = [33, 0, 10];
    m.quad(a, b, [13, 6 * s, 0], [-26, 5 * s, 0], hull);
    m.quad(b, bow, [28, 0, 0], [13, 6 * s, 0], hull);
    m.quad(a, b, [15, 0, 8], [-28, 0, 7], deck);
    m.tri(b, bow, [15, 0, 8], deck);
    m.joint(a, b, 0.55, coat);
    m.joint([5, 8 * s, 6], [10, 8 * s, 6], 0.95, metal);
    if (moving) {
      if(s===1) sternWake(m,t,26,8);
      m.joint([29, 0, 0.6], [11, 10 * s, 0.5], 0.55, 0xe6f7f3, 1);
    }
    if (heavy) for (let i = 0; i < 4; i++) m.box(-21 + 3 * i, s * 4, 8, 2, 5, 1, 0x323e47);
    if (age === 13) m.joint([-24, 10 * s, 2], [19, 10 * s, 3], 2.5, 0x527481, 1);
  }
  m.box(-26, 0, 0, 4, 12, 7, hull);
  m.box(0, 0, 8, 15, 11, 5, hull);
  if (steam) {
    for (const a of age === 8 ? [-6] : [-8, -2]) {
      m.round(a, 0, 12, 2.5, 12, hull);
      m.round(a, 0, 21, 2.7, 3, 0x262c2a);
    }
  } else {
    m.round(-3, 0, 12, 5, stealth ? 13 : 9, hull, stealth ? 0.2 : 0.57, 4);
    for (const z of [19, 23]) m.box(-3, 0, z, 1, 10, 0.7, metal);
    m.round(-3, 0, 19, 0.64, 11, metal);
    if (age >= 11) {
      m.round(-3, 0, 26, 2, 3, 0xd7dedb, 0.65);
      m.joint([-3, 0, 30], [-3 + 4 * Math.cos(t), 4 * Math.sin(t), 30], 0.85, metal);
    }
  }
  m.box(5, 0, 13, 6, 10, 3, 0xb1bab9);
  m.box(6, 0, 16, 5, 11, 1.8, 0x1c3846);
  m.box(5, 0, 18, 7, 11, 1, hull);
  for (let y=-5;y<=5;y+=2.5) m.box(8.52,y,16,.4,.4,2,hull);
  for (const q of [-1,1]) {
    m.joint([-24,q*8,10],[16,q*8,10],.22,metal);
    for (let x=-24;x<=16;x+=8) m.box(x,q*8,8,.36,.36,2,metal);
  }
  for (const a of heavy ? [16] : [16, -19]) {
    m.round(a, 0, 8, heavy ? 5 : 4, 4, hull, 0.68);
    for (const d of heavy ? [-2, 2] : [0])
      m.joint([a, d, 11], [a + Math.sign(a) * (heavy ? 12 : 9), d, heavy ? 16 : 13], 1.2, metal, 0.8);
  }
}

// Tandem rotors keep the cargo bay clear. The gunship trades the second
// rotor for a narrow cockpit, stabilizer and two external weapon pylons.
function fleetAircraft(m, k, t, coat, metal, loaded,age) {
  const crane = k === "û",
    armed = k === "ý",
    skin = armed ? 0x444c42 : crane ? 0xcf882e : 0x657550;
  m.joint([-16, 0, 0], [13, 0, 0], crane ? 3 : armed ? 3 : 6, skin, armed ? 4 : 6);
  m.joint([13, 0, 0], [21, 0, -1], armed ? 4 : 6, 0x27404c, 2);
  for (const q of [-1,1]) {
    m.joint([13,q*4,3],[18,q*2,-2],.44,metal);
    m.joint([13,q*4,3],[9,q*3,4],.46,metal);
  }
  if (armed) {
    m.joint([-12, 0, 0], [-30, 0, 5], 3, skin, 1);
    m.tri([-30, 0, 4], [-31, 0, 12], [-24, 0, 4], coat);
    m.joint([14, 0, -4], [26, 0, -4], 1, metal, 0.65);
  }
  for(const side of [-1,1]){
    // Intake screens, exhaust surrounds and the access seam behind the cockpit.
    const y=side*(armed||crane?3.32:5.37);
    m.joint([-10,y,2],[-2,y,2],1.75,skin,2.23);
    m.joint([-12,y,2],[-9,y,2],1.28,0x373938,1.64);
    for(let i=0;i<4;i++)m.box(-5+i,y+side*1.84,1.4,.41,.38,2.02,0x353932);
    if(age>=12){
      m.band(9,y,0,5.73,3,3,finish.steel+0x565f5d,.68,8);
      m.box(11.42,y,.5,.8,1.94,1.65,finish.glass+0x303e46);
    }
    if(age>=13){
      m.joint([-8,y,3.25],[2,y,4.51],1.12,0x9eafa9,.39);
      m.tri([-10,y,3],[-13,y,7],[-6,y,4],0x899896);
    }
  }
  if (crane && loaded) m.box(-2, 0, -12, 20, 10, 9, 0xae643a);
  for (const s of [-1, 1]) {
    m.box(0, s * 5, 0, 19, 1.5, 2, coat);
    if (!crane) for (let j = -10; j <= 6; j += 5) m.box(j, 6 * s, 1, 3, 0.8, 2, 0x27353e);
    if (armed) {
      m.box(1, s * 9, -1, 6, 14, 1, skin);
      for (const i of [10, 14]) m.joint([-5, i * s, -2], [7, i * s, -2], 1.7, metal, 1.4);
    } else
      for (const j of [-12, 11]) {
        m.joint([j, s * 3, 0], [j, s * 7, -10], 0.8, metal);
        m.round(j, s * 7, -11, 1.8, 2, 0x1b2125);
      }
  }
  for (const x of armed ? [0] : [-15, 12]) {
    const h = x < 0 ? 13 : 10;
    m.round(x, 0, 4, 2, h - 4, metal);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + (x < 0 ? -1 : 1) * t * 14;
      const r = armed ? 22 : 14;
      m.joint([x, 0, h], [x + r * Math.cos(a), r * Math.sin(a), h], 0.94, metal, 0.58);
    }
  }
}
function cargoShip(m, k, coat, metal, moving, loaded,t,age) {
  const landing = k === "ù";
  const timber=finish.wood+0x805536, rail=age<9?timber:metal;
  m.box(0,0,0,55,20,5,age<9?timber:0x48535e);
  if(age===7){
    m.box(-19,0,5,12,15,2,timber);
    m.round(-12,0,5,1,30,timber);
    m.joint([-22,0,19],[5,0,41],.83,timber);
    m.tri([-22,0,19],[5,0,41],[10,2,13],finish.cloth+0xd5bd90);
    for(const q of [-1,1])m.joint([-12,0,34],[-24,q*9,7],.29,timber);
  }else{
    m.box(-19,0,5,11,16,10,age<10?timber:0x869194);
    m.box(-17,0,12,9,17,3,0x283d46);
    for(let y=-8;y<=8;y+=4)m.box(-12.5,y,12,.55,.55,3,rail);
    m.box(-19,0,15,13,17,1,coat);
    if(age<10){
      for(const y of age===8?[0]:[-4,4]){
        m.round(-22,y,16,2,10,metal);
        m.round(-22,y,24,2.3,2,0x282622);
      }
    }else{
      m.round(-20,0,15,.7,10,metal);
      if(age>=11)m.box(-20,0,24,2,9,1.4,0xd5dace);
      if(age>=12)for(const q of [-1,1])m.box(-17,q*5,16,6,6,1,finish.glass+0x274556);
      if(age===13)m.round(-20,0,25,3,4,0xc6d0cd,.52);
    }
  }
  for (const s of [-1, 1]) {
    m.box(2, 9 * s, 5, 52, 2, 4, rail);
    m.box(3, 10 * s, 7, 44, 1, 1, coat);
    if (moving && s===1) sternWake(m,t,27,10);
    if (loaded)
      for (let i = 0; i < 4; i++)
        m.box(-8 + i * 9, s * 4, 5, 7, 7, landing ? 5 : 9, landing ? 0x656e4d : i % 2 ? 0x995737 : 0xba8c3b);
  }
  if (landing) m.box(26, 0, 5, 3, 18, 8, age===7?timber:0x666e66);
  else {
    m.round(14, 0, 5, 1.7, 19, 0xd29a4e);
    m.joint([14, 0, 21], [-3, 0, 27], 1.3, 0xd29a4e);
    m.joint([-3, 0, 27], [-3, 0, 17], 0.4, metal);
  }
}

// Broken crests trail the stern. Project each strip onto the water surface
// independently so a rolling hull never lifts its wake into the air.
function sternWake(m,t,stern,beam){
  const foam=0xb2cfca;
  for(const s of [-1,1]){
    const edge=(i,w)=>{
      const d=i/14, x=-stern-d*beam*3.8;
      const y=s*(beam*(.62+.98*d)+w+.55*Math.sin(t*4-d*11+s));
      const [a,b]=m.point([x,y,0]);
      return [x,y,(relief(a,b)-m.z+.62)/m.s];
    };
    for(let i=0;i<14;i++){
      const width=(1.8+.8*Math.cos(i*2-t*5))*(1-i/16);
      if(i>5 && Math.sin(i*4+s)<-.4) continue;
      m.quad(edge(i,0),edge(i+1,0),edge(i+1,width*.5),edge(i,width),i%3?foam:0x759c9a);
      if(i%2===0) m.tri(edge(i,-2),edge(i+1,-2.5),edge(i,-3.2),0x89aba9);
    }
  }
}

function fishSchool(m,x,y,t){
  for(let i=0;i<8;i++){
    const a=i*2.4+t*.49, r=6+i*1.75;
    const u=x+r*Math.cos(a), v=y+.62*r*Math.sin(a);
    m.place(u,v,a+1.57,1,relief(u,v)+.56);
    const flick=Math.sin(8*t+i);
    m.quad([-3,0,0],[0,-1,0],[3.3,0,0],[0,1,0],0x244e50);
    m.tri([-2,0,0],[-4,flick-1,0],[-4,flick+1,0],0x305355);
    if(i%3===0) m.joint([0,0,.18],[2,0,.18],.42,0xbee0cb);
    if(i>1) continue;
    const f=(t*.61+i*.5)%1;
    for(let j=0;j<12;j++){
      const p=k=>[7*f*Math.cos(k*.524),7*f*Math.sin(k*.524),.21];
      if(j%4) m.joint(p(j),p(j+1),.48*(1-f)+.08,0x9abab4);
    }
  }
}

function fishingBoat(m,u,t,age,coat,moving){
  const wood=finish.wood+0x775237, metal=finish.steel+0x59615f;
  const powered=age>=9, hull=powered?0x3b5656:wood;
  if(moving) sternWake(m,t,16,6);
  m.band(-2,0,-1,32,12,6,hull,1.08);
  m.box(-2,0,5,34,12,.6,finish.wood+0xaa8259);
  for(const s of [-1,1]){
    m.quad([15,s*6,5],[22,0,7],[19,0,0],[14,s*5,0],hull);
    m.tri([15,s*6,5],[15,0,5],[22,0,7],wood);
    m.joint([-19,s*6,6],[15,s*6,6],1,coat);
    m.joint([15,s*6,6],[22,0,7],1,coat);
    m.joint([-13,s*5,5],[-12,s*7,16],.8,powered?metal:wood);
  }
  m.joint([-12,-7,16],[-12,7,16],.9,wood);
  if(age===8)m.joint([-12,-5,9],[-12,5,9],2.25,metal);
  if(powered){
    if(age>=10)for(const y of [-4,0,4])m.box(11.26,y,10,.54,.49,2.5,metal);
    if(age>=12)for(const y of [-3,3])m.box(8,y,13.4,5,4,.52,finish.glass+0x253f50);
    if(age===13)m.round(5,0,17,1.9,3,0xcbd6dc,.58);
    m.box(6,0,5,10,9,7,0xccc6ae);
    m.box(6,0,10,10.4,9.4,2.4,finish.glass+0x36525c);
    m.box(6,0,12.4,12,11,1,coat);
    m.round(1,2,12,1,6,metal);
    if(age>=11){
      m.round(5,0,13,.75,3.5,metal);
      m.box(5,0,16,2,8,1.2,0xded9c8);
    }
  }else{
    m.joint([6,0,5],[6,0,27],1,wood);
    m.tri([6,0,26],[5,0,10],[-8,1,11],finish.cloth+0xd2c09a);
    m.joint([6,0,26],[20,0,7],.25,wood);
  }
  m.round(-5,0,5,2.7,5,0x494b3a,.9,8);
  m.round(-5,0,10,1.8,4,0xae794f,.85,8);
  m.round(-5,0,13,2,1.3,0xc49437,.76,8);
  for(const s of [-1,1]) m.joint([-5,1.7*s,9],[-9,2*s,7],1.2,coat);
  if(!moving && u.fishing){
    const reach=7+9*Math.sin(Math.PI*u.fishing/80);
    for(let i=-4;i<=4;i++){
      const p=[-12-reach,i*2,.7];
      m.joint([-12,i*1.65,16],p,.24,0x998769);
      m.round(...p,.68,.8,i%2?0xe29443:0xe4d3af);
      if(i<4) m.joint(p,[p[0],p[1]+2,.7],.35,wood);
    }
  }
}

// Sample the flight path rather than banking toward an attack target.
// Touch-and-go refueling lasts one tick. Climb out from the last deck height.
function flightPose(u,old,tick){
  if(old?.motionTick===tick) return {...u,heading:old.heading,bank:old.bank,
    altitude:old.altitude,motionTick:tick};
  const dx=old?u.x-old.x:0, dy=old?(u.y-old.y)/.62:0;
  const bearing=dx || dy ? Math.atan2(dy,dx) : u.heading ?? old?.heading ?? 0;
  const last=old?.heading ?? bearing;
  const turn=Math.atan2(Math.sin(bearing-last),Math.cos(bearing-last));
  let altitude=Math.min(30,(old?.altitude??30)+2.8);
  const goal=u.route?.[0];
  if(u.flight?.status==="Refueling run" && goal){
    const carrier=state.units.find(v=>v.kind==="÷" && v.side===u.side &&
      Math.hypot(v.x-goal[0],v.y-goal[1])<18);
    if(carrier){
      const d=Math.hypot(carrier.x-u.x,carrier.y-u.y);
      const deck=relief(carrier.x,carrier.y)+13;
      altitude=deck+(30-deck)*clamp(d/155,0,1);
    }
  }
  const bank=clamp((old?.bank??0)*.72-turn*.88,-.55,.55)*clamp((altitude-16)/10,0,1);
  return {...u,heading:last+turn,bank,altitude,motionTick:tick};
}

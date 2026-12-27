// Open stone-lined settling cells feed a lower clear-water basin.
// The raised timber channel ends inside the rim of each cell.
function settlingBasins(m,age,high,wood){
  const stone=age===1?wood:finish.stone+(age===7?0x995e47:0x918878);
  const args=[-17,-9,0,23,20,high?19:15,wood];
  if(age===1)roundhouse(m,-17,-10,9,10,17);
  else if(age===2)earthHall(m,...args,stone);
  else if(age<5)ancientHall(m,age,...args);
  else if(age===5)feudalLodge(m,...args);
  else merchantHall(m,age,...args);
  for(const [x,y,w,d,z,tint] of [[14,-9,27,22,6,0x736e50],[6,14,high?46:32,17,4,0x465f59]]){
    m.band(x,y,-3,w+4,d+4,z+2,finish.stone+0x575348,.95);
    m.box(x,y,z-1,w,d,1,tint);
    for(const q of [-1,1]){
      m.box(x+q*w/2,y,z-1,2,d+2,2,stone);
      for(let i=0;i<6;i++)m.box(x+(i-2.5)*w/6,y+q*d/2,z-1,w/6-.12,2,2,stone-i%3*0x060504);
      m.box(x+q*(w/2-2),y,z,.75,d-3,.12,0x344f43);
    }
    for(let i=0;i<4;i++)m.box(x+Math.sin(i*3)*6,y-4+i*2,z,2+i,.38,.12,0x889283);
  }
  if(high)for(const x of [-11,-5,1]){
    m.box(x,14,4,1,16,1.2,wood);
    for(let i=0;i<6;i++)m.round(x+2.5,8+i*2.3,4,1.26,.74,0x998969-i%3*0x10100b,.6,6);
  }
  for(const x of [9,15])m.box(x,3,0,1.6,10,9,wood);
  m.box(12,3,7,5,10,.32,0x607672);
  m.box(12,8,4,5,.42,3,0x82908a);
  m.box(12,1,10,10,1,1,wood);
  for(const x of [9,15])m.box(x,1,9,1.6,1.6,5,wood);
  m.box(12,1,14,9,1,1,wood);
  m.box(12,1,8,1,1,9,wood);
}

function feudalJetty(m,wood,high,harvest){
  const wet=finish.wood+0x504435;
  for(const x of [-28,0,28])for(const y of [-24,23]){
    m.round(x,y,-9,2,17,wet,.87,8);
    m.round(x,y,8,1.75,.62,0xa88760,1,8);
    for(const z of [5,6])m.round(x,y,z,2,.65,0x9e8158,1,8);
  }
  feudalLodge(m,-12,-7,4,25,21,high?18:14,wood);
  // Hang a slack net from the drying poles, behind the catch barrels.
  const net=(i,j)=>[5+i*3,-11+j*.46,18-j*2.1-3*Math.sin(i*Math.PI/7)];
  for(const x of [5,26])m.box(x,-11,4,1.5,1.5,16,wood);
  for(let i=0;i<=7;i++)for(let j=0;j<=5;j++){
    if(i<7)m.joint(net(i,j),net(i+1,j),j?.21:.44,0xb59b71);
    if(j<5)m.joint(net(i,j),net(i,j+1),.21,0x827150);
  }
  if(high){
    // Rope enclosure beneath the extended end of the landing.
    for(const y of [-20,0,20]){
      m.round(39,y,-8,1.4,15,wet,1,7);
      m.joint([28,y,4],[39,y,5],.45,wood);
      if(y<20)for(let i=0;i<5;i++)m.box(39,y+10,i,1,20,.55,wet);
    }
    for(let j=0;j<8;j++)m.round(39,-17.5+j*5,5,.91,1.45,0xb89a65,1,6);
  }
  m.joint([23,7,31],[26,7,9],.35,0xab9064);
  m.round(26,7,5,2,4,wet,1.35,8);
  for(const x of [-22,-12]){
    m.box(x,16,4,8,11,1,wet);
    for(const q of [-1,1])m.box(x+q*4,16,4,1,11,3,wood);
    for(let i=0;i<harvest;i++)m.joint([x-3,12+i*2.4,6],[x+3,13+i*2.4,6],1.02,0x899591,.21);
  }
}

// Equipment is modeled in local foundation coordinates, including for
// thumbnails and damaged buildings. The parent owns placement and banners.
function productionSite(m,b,house,high,wood,wall,roof) {
  const k=b.kind;
  if (k === "4" || k === "5") {
    for (let i = -2; i <= 2; i++) boulder(m, i * 10, 15, 0, 10, k === "4" ? 0xb6ae93 : 0x895d45);
    for (const j of [-12, 12]) for (const a of [-16, 16]) m.joint([a, j, 0], [0, j, 42], 2, wood);
    m.box(0, 0, 38, 33, 29, 3, wood);
    for (const j of [-12,12]) {
      m.box(0,j,18,20,2,2,wood);
      m.joint([-10,j,20],[2,j,38],1.1,wood);
    }
    m.joint([-9,0,45],[9,0,45],4,wood);
    for (const a of [-7,7]) {
      m.box(a,0,41,2,6,6,wood);
      m.joint([a-1,0,45],[a+1,0,45],5,ironTint);
    }
    m.joint([0,4,45],[0,4,14],.54,0x49362a);
    if (k==="4") {
      for (let i=0;i<3;i++) m.box(18-i,22,i*5,14,9,4.9,finish.stone+0xbfb59c);
      m.box(0,4,9,14,8,6,finish.stone+0xa39e8f);
    } else {
      m.round(0,4,8,5,7,wood,1.2,8);
      for (const z of [9,14]) m.round(0,4,z,6,1,ironTint);
      for (const a of [-5,5]) m.box(a,18,1,1,28,1,ironTint);
    }
    return;
  }
  if (k === "W") {
    if (high) m.round(0, 0, -2, 36, 6, 0x414954);
    if (b.level >= 1) {
      m.box(-14, 12, 3, 28, 13, 14, 0x75818d);
      m.box(-14, 18, 12, 24, 1, 3, 0x65e2ed);
    }
    if (b.level >= 2) {
      m.round(14, 3, 4, 18, 13, 0x565f65, 1, 12);
      m.round(14, 3, 17, 16, 1, 0xd7a74a, 1, 12);
      m.round(14, 3, 18, 13, 1, 0x1b242b, 1, 12);
      for (const d of [-1, 1]) m.box(14 + d * 15, 3, 19, 7, 24, 3, ironTint);
    }
    house(-14, -5, 24, 25, 36);
    for (const a of [-9,-2]) m.box(a,6,0,1.4,2,65,ironTint);
    for (let z=0;z<60;z+=10) {
      m.joint([-9,6,z],[-2,6,z+10],.74,ironTint);
      m.box(-5,6,z+9,11,5,1,ironTint);
    }
    for (const z of [42,59]) m.box(2,6,z,12,3,2,ironTint);
    m.round(13,6,0,8,59,finish.steel+0xd2cdc0);
    for (const z of [11,39,55]) m.round(13,6,z,8.12,2,0x454b4d);
    m.round(13, 6, 59, 8, 17, roof, 0.04);
    for (const a of [3, 23]) m.round(a, 6, 0, 4, 39, ironTint, 0.68);
    return;
  }
  if (k === "P" || k === "T" || k === "V") {
    house(-17, -7, 24, 24, 20);
    const steel=finish.steel+0x606a70;
    if (k==="V") {
      m.box(13,2,0,33,39,4,steel);
      for (const q of [-1,1]) {
        const a=12+q*11;
        m.round(a,0,4,6,6,steel,.85);
        const elbow=[a+q*3,-4,q<0 ? 32 : 24];
        const wrist=[12+q*5,10,q<0 ? 25 : 18];
        m.joint([a,0,9],elbow,4,0xb87332,3);
        m.joint(elbow,wrist,3.3,0xc78337,2.1);
        for (const [x,y,z] of [elbow,wrist]) m.joint([x,y-3,z],[x,y+3,z],3,steel);
        for (const d of [-1,1])
          m.joint(wrist,[wrist[0]+d*2,10,wrist[2]-6],1.25,ironTint,.53);
      }
      for (let i=0;i<6;i++) m.box(12,7+2*i,4,13,1.6,2,0x323a41);
    } else {
      for (const i of [2,22]) {
        m.round(i,9,0,9,21,steel,1,12);
        for (const z of [3,14,20]) m.round(i,9,z,9.4,1,0x98a198,1,12);
        m.round(i,9,21,9,5,wall,.4,12);
        m.round(i,9,26,3,1,steel);
      }
      m.joint([2,9,18],[22,9,18],1.6,steel);
    }
    if (k==="T") {
      m.round(0,0,0,5,41,steel,.48);
      // Tilt the reflector and its feed together toward the southern sky.
      const dish=(i,r)=>{
        const a=i*Math.PI/10, y=r*Math.sin(a), z=r*r/43;
        return [r*Math.cos(a),.8*y+.6*z,41-.6*y+.8*z];
      };
      for (let i=0;i<20;i++) {
        m.tri([0,0,41],dish(i,9),dish(i+1,9),0x899292);
        m.quad(dish(i,9),dish(i,17),dish(i+1,17),dish(i+1,9),0xb1b6ad);
        m.joint(dish(i,17),dish(i+1,17),.68,steel);
        if (i%5===0) m.joint(dish(i,17),[0,9,53],.44,ironTint);
      }
      m.round(0,9,52,1.6,3,ironTint);
    }
    return;
  }
}

function productionYard(m,k,wood,house) {
  const industrial = "wCJNOQ".includes(k);
  if (industrial) {
    const stack = (a,h) => {
      const first=m.vertices.length;
      m.round(a,-9,18,5,h,0xd89523b,.72,12);
      encodeMasonry(m,first);
      for (const f of [.53,.78,.96]) m.round(a,-9,18+h*f,5.35-1.4*f,1.2,ironTint,1,12);
      m.round(a,-9,18+h,4.3,1.6,0x54443c,1,12);
      m.round(a,-9,19.6+h,3.4,.1,0x211f1e,1,12);
    };
    stack(-16,k==="w" ? 22 : 37);
    if (k==="N") {
      m.joint([-19,18,9],[20,18,9],8,finish.steel+0x586064);
      for (const a of [-18,-8,8,18]) {
        m.box(a,18,0,2,11,6,ironTint);
        m.joint([a,18,9],[a+1,18,9],8.7,0x977352);
      }
      m.joint([-16,-9,41],[-16,18,41],1.7,ironTint);
      m.joint([-16,18,41],[-16,18,11],1.7,ironTint);
    } else if (k!=="Q") {
      for (let i=0;i<3;i++) {
        const a=7+i*7;
        m.round(a,17,0,3.5,12,ironTint);
        for (const z of [2,10]) m.round(a,17,z,3.8,.85,0x89816f);
        m.round(a,17,12,3.6,1.6,ironTint,.63);
      }
    }
    if (k === "N" || k === "O") stack(-3,48);
  }
  if (k==="l") {
    for (const a of [-21,21]) m.box(a,24,0,1.5,1.5,15,wood);
    m.quad([-23,11,20],[23,11,20],[23,25,15],[-23,25,15],finish.cloth+0xb79d76);
    for (let i=0;i<5;i++) {
      const a=i*8-16;
      m.box(a,20,0,7.8,8,7,finish.wood+0x976b41);
      m.joint([a-3,24,1],[a+3,24,6],.72,wood);
    }
  }
  if ("bK".includes(k)) {
    house(15, 16, 23, 17, 12);
    for (let i = -26; i < 5; i += 6) m.box(i, 22, 0, 2, 2, 12, wood);
    m.box(-11, 22, 8, 33, 2, 2, wood);
    if (k==="b") for (let a=-23;a<2;a+=4) {
      m.joint([a,24,0],[a+2,21,20],.52,wood);
      m.joint([a+2,21,20],[a+2.4,20.4,24],1.25,finish.steel+0xa09c92,.08);
    }
  }
  if (k === "K") {
    m.joint([-18, 15, 1], [-18, 15, 56], 1.4, wood);
    m.box(-18, 15, 43, 32, 2, 2, wood);
    m.quad([-33, 15, 43], [-4, 15, 43], [-7, 20, 25], [-30, 20, 25], 0xe2d5ae);
  }
  if (k === "Q") {
    m.box(2, 11, 1, 34, 2, 19, ironTint);
    for (let j = 1; j < 20; j += 3) m.box(2, 12, j, 34, 1, 1, 0x393c39);
  }
}

// Keep the passage between the flanks open as the fort gets lower and wider.
function fortifiedPost(m,age,high,flag,wood){
  const first=m.vertices.length, steel=finish.steel+0x424c4a;
  const ashlar=0x0ca7957b, brick=0x0d884737, concrete=0x0e898b80;
  const face=age===6?ashlar:age<=8?brick:age===9?0x0e77786b:age<12?concrete:0x0eb3bab6;
  const cap=age<=8?0x0cc0ad8e:steel;
  const h=(high?6:0)+[22,18,16,13,15,17,18,20][age-6];
  m.band(0,-6,-2,55,33,h+2,face,.88);
  m.box(0,-6,h,50,30,2,cap);
  for(const s of [-1,1]){
    const x=s*20;
    // Splayed bastions with an open parapet, then enclosed casemates.
    const z=age<=7?h-3:h-5;
    m.band(x,11,-2,29,31,z+2,face,.72,8);
    m.band(x,11,z,22,24,1.5,cap,1,8);
    if(age<=7){
      m.band(x,11,z+1.5,21,23,4,face,1,8);
      m.band(x,11,z+5.5,17,18,.4,0x655849,1,8);
      for(const dx of [-4,4])m.box(x+dx,21.5,z+3,3,1,2,0x342d26);
    }else{
      m.band(x,11,z+1.5,17,19,3,0x242c29,1,8);
      m.band(x,11,z+4.5,22,24,3,age<=9?0x696c49:face,.81,8);
      for(const dx of [-5,5])m.box(x+dx,19,z+1,1,2,4,cap);
    }
    m.box(s*6,11,0,3,9,14,cap);
  }
  m.box(0,10,0,10,2,12,age<=7?wood:steel);
  m.box(0,12,12,16,9,2,cap);
  m.box(0,16.6,11,8,.6,2,flag);
  for(let i=-2;i<=2;i++)m.box(i*1.8,11.2,0,.45,.6,11,0x222724);
  if(age<=7){
    const top=h+(age===6?17:11);
    m.box(0,-7,h+2,31,19,top-h-2,face);
    for(let x=-12;x<=12;x+=6)m.box(x,2.6,top-8,2,1,6,0x332c24);
    m.roof(0,-7,top,35,23,age===6?12:7,age===6?0x06964b34:0x064b5560);
    if(high) for(const x of [-13,13])m.round(x,-8,top,2,11,face);
  }else if(age<=10){
    m.band(0,-6,h+2,46,25,4,age===8?0x797348:0x64694a,.78);
    for(const x of high?[-12,12]:[0]){
      m.round(x,-6,h+6,8,3,steel,.95,12);
      m.round(x,-6,h+9,7.7,2,0x1e2827,1,12);
      m.round(x,-6,h+11,8.5,age===8?5:3,age===10?concrete:steel,.64,12);
    }
    if(age>=9)for(const x of [-21,21]){
      m.box(x,-14,h+2,4,5,7,face);
      m.box(x,-14,h+9,5,6,1,steel);
    }
  }else{
    const top=h+(high?18:12);
    m.band(0,-7,h+2,34,18,top-h-2,face,.84);
    m.box(0,-7,top,33,17,6,finish.glass+0x243b46);
    for(let x=-16;x<=16;x+=8)m.box(x,1.7,top,1,1,6,steel);
    m.box(0,-7,top+6,37,21,2,face);
    if(age>=12){
      m.round(9,-7,top+8,5,3,steel);
      m.round(9,-7,top+11,5,4,0xd4dad1,.74);
      m.round(9,-7,top+15,3.7,2,0xd4dad1,.18);
    }
    if(age===13)for(const x of [-19,19]){
      m.joint([x,4,h+2],[x,-11,top+15],1.7,face);
      m.joint([x,-16,h+2],[x,-11,top+15],1.7,face);
      m.box(x,-11,top+15,3,8,1,finish.glass+0x548d99);
    }
  }
  encodeMasonry(m,first);
}

// The rear of the lot is left growing. Keep the cutting floor visible
// from the road and use short multiple shoots on the recently cut stools.
function coppiceYard(m,b,age,high,t,wood,detail){
  const steel=finish.steel+0x4b5351, frame=age>=9?steel:wood;
  const random=siteRandom(b.id??0,47), paint=age<10?0x87472b:age<12?0x667044:0xb68a3e;
  m.band(0,2,-1.6,62,49,2,0x255f513b,.92,8);
  for(let j=0;j<2;j++)for(let i=0;i<6;i++){
    const x=-26+i*10+j*3+random()*3, y=-20+j*10+random()*4;
    const h=(j?16:24)+random()*12+(high?4:0);
    if(detail)woodlandTree(m,x,y,0,h,0x42593b,true,(i+j)%3===1);
    else m.round(x,y,0,h*.22,h,0x43563b,.07,7);
  }
  for(const x of [-24,-15,-6]){
    cutStool(m,x,2,0,2.9);
    for(const s of [-1,1]){
      const h=7+random()*7;
      m.joint([x,2,2],[x+s*3,2,h],.79,wood,.24);
      for(let i=0;i<4;i++){
        const a=i*1.62+x;
        spray(m,2,[x+s*2,2,h-3],[x+s*3+4*Math.cos(a),2+4*Math.sin(a),h+i*.6],2.6,a,0x607c3e);
      }
    }
  }
  for(const x of [-24,-8]){
    m.box(x,16,0,2,16,2,wood);
    for(const y of [8,24])m.box(x,y,0,1.4,1.5,high?13:8,frame);
  }
  for(let row=0;row<(high?3:1);row++)for(let i=0;i<3-row;i++)
    felledLog(m,-29+random()*2,11+5*i+row*2.5,4.4+4.2*row,-3-random()*2,0,2.4);
  if(age<8){
    for(const x of [6,24]){
      for(const y of [7,17])m.joint([x,y,0],[x,12,9],1,wood);
      m.box(x,12,7,2,12,1.6,wood);
    }
    felledLog(m,1,12,11,29,0,3);
    if(age>=3){
      const stroke=3*Math.sin(t*2.7);
      m.box(16,12+stroke,13,1,20,2,age===3?0x997350:steel);
      for(const y of [2,22])m.box(16,y+stroke,12,1.5,1.5,6,wood);
    }
    if(age>=4)for(const x of [6,23])m.box(x,0,0,2,2,21,wood);
    if(age>=5){
      for(const x of [6,23])m.joint([x,0,13],[x,9,20],1,wood);
      m.roof(15,4,20,26,14,age===5?7:4,age===5?finish.thatch+0x8d713f:0x06535a58);
    }
    if(age>=6)for(const x of [6,23])m.box(x,10,0,1.5,1.5,20,wood);
    if(age===5){
      // Split boards stacked on bearers. Leave the saw's stroke clear.
      for(const x of [20,27])m.box(x,22,0,1.5,9,1.6,wood);
      for(let layer=0;layer<(high?5:3);layer++)for(const y of [20,24])
        m.box(23+random(),y,1.6+layer*1.32,11,3.8,1.24,finish.wood+0xac8150-layer*0x040303);
      for(let i=0;i<15;i++)m.band(13+random()*5,10+random()*12,.45,1+random(),.71,.41,0xb59667,.7);
    }
    if(age===7)for(let i=0;i<4;i++)m.box(15,22,1+i*1.4,26,5,1,0xb58957);
    return;
  }
  // Rollers feed a log into a reciprocating frame saw.
  for(const y of [7,17])m.box(15,y,0,30,2,7,frame);
  for(let x=2;x<30;x+=4)m.joint([x,7,7],[x,17,7],1.15,steel);
  felledLog(m,3+2*Math.sin(t),12,11,28+2*Math.sin(t),0,2.8);
  for(const y of [5,19])m.box(16,y,0,2,2,23,frame);
  m.box(16,12,22,4,17,3,paint);
  const lift=3*Math.sin(t*5);
  for(const y of [7,17])m.box(16,y,5+lift,1,1,13,steel);
  m.box(16,12,18+lift,2,11,1.2,paint);
  for(const x of high?[14,16,18]:[16])m.box(x,12,6+lift,.51,1,12,0xbec0b6);
  if(age<=9){
    const r=age===8?7:9;
    m.joint([16,19,10],[16,23,10],1.5,steel);
    for(let i=0;i<12;i++){
      const rim=j=>[16+r*Math.cos(j*Math.PI/6+t*5),23,10+r*Math.sin(j*Math.PI/6+t*5)];
      m.joint(rim(i),rim(i+1),.83,steel);
      if(i%2===0)m.joint([16,23,10],rim(i),.48,paint);
    }
  }else{
    m.box(22,3,0,10,8,15,paint);
    for(let j=0;j<4;j++)m.box(22,7,6+j*2,7,1,.8,steel);
    if(age>=11)m.box(16,12,25,9,19,2,0xbdb7a1);
    if(age>=12){
      for(const x of [4,28])m.box(x,6,1,1,1,18,steel);
      m.box(16,6,19,26,2,1.6,paint);
      if(age===13)for(const y of [6,13,20])m.box(16,y,27,13,6,1,finish.glass+0x355368);
    }
  }
}

// Turn the same smooth cheek and poll sections used in the field toward
// the yard. The stall doors are half-height and the lintel is at 21.
function stallHorse(m,x,h,bay,blaze,motion=0){
  const head=Object.create(m);
  const [a,b,z]=m.point([x,0,h-.88*motion]);
  head.place(a,b,Math.atan2(m.si,m.co)+Math.PI/2+.11*motion,m.s,z);
  const mane=0x31241e, hide=0x68482e;
  animalLoft(head,[[-15,-6,0,0],[-11,-5,4.6,5],[-6,-4,4.2,4.6],
    [-2,-1,3.25,3.8],[1,0,2.6,2.7],[2,0,0,0]],bay);
  animalLoft(head,[[-1,0,0,0],[1,0,2.75,2.79],[3,-.5,2.54,2.51],
    [5.8,-2.7,1.86,2.1],[7.5,-3.7,1.96,1.68],[8.8,-4,0,0]],bay);
  head.joint([-8,0,0],[0,0,2.25],1.32,mane,.89);
  if(blaze)head.joint([2,0,2.39],[6.7,0,-1.29],.72,0xc9b592,.39);
  for(const q of [-1,1]){
    head.joint([.2,q*1.32,1.4],[-.45-.55*motion,q*2.07,3.94],.81,bay,.09);
    head.round(3.25,q*2.43,-.81,.37,.64,0x231b17,.85,6);
    head.round(7.63,q*1.74,-4,.36,.71,mane,.83,6);
    head.joint([1,q*2.6,1.1],[6,q*2.04,-2.6],.26,hide);
    head.joint([6,q*2.04,-2.6],[6,0,-.44],.32,hide);
    head.round(6,q*2.06,-2.87,.4,.61,0xb48e53);
  }
}

function stableYard(m,wood,roof,high,age,beat=null) {
  // Vented hay lofts give way to paired roof extractors.
  if(age>=5 && age<=7){
    const z=age===7?36:32;
    for(const x of high?[-15,15]:[0]){
      m.box(x,-9,z-6,9,9,11,wood);
      for(let i=0;i<3;i++)m.box(x,-9,z+i*1.6,9.5,9.5,.86,0x302921);
      m.roof(x,-9,z+5,13,13,age===5?5:8,age===7?finish.copper+0x50736b:roof);
    }
  }else if(age>=10 && age<13){
    for(const x of high?[-20,20]:[-20]){
      m.round(x,-14,25,4,5,wood);
      m.round(x,-14,30,4,2,0x272e2d);
      m.round(x,-14,32,5,2,wood,.62);
    }
  }
  // The loft spans open bays. Leave the yard gate clear on the right.
  m.box(0,-9,-2,55,25,4,finish.stone+0x857967);
  m.box(0,-20,2,54,2,21,wood);
  m.box(0,-9,21,55,26,2,wood);
  if(age>=8) {
    const facing=age===8 ? 0x0d934e3a : age===9 ? 0x0d794332 : 0x0eb2b2a9;
    for(const x of [-26,26]) {
      m.box(x,-10,1,3,24,22,facing);
      if(age>=10) m.box(x,-10,15,3.6,18,5,finish.glass+0x344954);
    }
    if(age===8 || age===9) {
      // Ridge lantern over the carriage shed.
      m.box(0,-10,25,48,10,age===9 ? 7 : 4,finish.glass+0x435459);
      m.roof(0,-10,age===9 ? 32 : 29,52,14,5,roof);
    }
    if(age>=10) {
      const reach=age>=12 ? 15 : 10;
      for(const x of [-25,25]) {
        m.joint([x,3,13],[x,reach,22],1.2,wood);
        if(age===13) m.joint([x,reach,22],[x,-5,35],1.4,0xd1d8cf);
      }
      m.box(0,(reach+3)/2,22,55,reach-2,1.2,0x8d9798);
      if(age===13) {
        for(const x of [-25,25]) m.box(x,-5,24,2,2,11,0xc5c9c4);
        m.box(0,-5,34,53,8,1.4,0xdce1d9);
        for(const x of [-19,-6,6,19]) m.box(x,-5,35.4,12,7,.75,finish.glass+0x30475f);
      }
    }
    m.box(0,-9,23,59,30,2,ironTint);
    if(age>=11) {
      for(const x of [-25,25]) m.box(x,6,0,1.4,1.4,24,ironTint);
      m.box(0,6,23,55,5,1.5,0xb9c2bb);
      for(const x of [-19,-6,6,19]) m.box(x,6,22,8,1,1,0xe4dcba);
    }
    for(let x=-24;x<=24;x+=8) {
      m.box(x,-9,25,6,21,1,finish.glass+0x42555b);
      if(age>=12) m.box(x,-9,26,5,18,.6,0x2c4661);
    }
  } else {
    m.roof(0,-9,23,59,30,age===7 ? 13 : 9,roof);
    if(age===6) {
      m.roof(0,4,17,57,10,5,roof);
      for(const x of [-26,-13,0,13,26]) m.round(x,8,0,1,17,0x0cc2ae88,1,8);
    }
    if(age===5) for(const x of [-26,26]) {
      m.joint([x,-20,2],[x,2,22],1.2,wood);
      m.joint([x,2,2],[x,-20,22],1.2,wood);
    }
    if(age===4) for(const x of [-26,-13,0,13,26]) m.round(x,2,1,1.7,21,0x0cb3a48c,.78,8);
    if(age>=6) for(const x of [-26,26]) m.box(x,-9,0,3,26,23,age===7 ? 0x0d974e37 : 0x0ecab599);
  }
  for (let x=-26;x<=26;x+=13) {
    m.box(x,-9,2,1.6,23,12,wood);
    m.box(x,2,2,1.9,2,20,wood);
    if (x===26) continue;
    m.joint([x,2,16],[x+5,2,21],1,wood);
    m.box(x+6.5,2,2,11.5,1,8,age>=11 ? 0x718581 : finish.wood+0x95683e);
    m.joint([x+1,3,3],[x+12,3,9],.71,wood);
    if(age===5){
      for(const z of [4,9])m.box(x+2,3,z,3,.65,.67,ironTint);
    }
    if (x===0 && !high) continue;
    const bay=x===-13 ? 0x49332a : x===0 ? 0x988470 : 0x75452d;
    stallHorse(m,x+6.5,x===-26 ? 16 : 16.83,bay,x===-13,beat===null?0:.5+.5*Math.sin(beat+x*.34));
  }
  for (const a of [-26,-14,-2,10,26]) m.box(a,22,0,1.8,2,12,wood);
  for (const h of [4,9]) {
    m.box(-8,22,h,36,1,1.5,wood);
    for (const a of [-26,26]) m.box(a,12,h,1,21,1.5,wood);
  }
  if(age===5){
    // Separate hay crib and water trough, away from the open gate.
    for(const x of [1,9])m.box(x,16,0,1.3,8,8,wood);
    m.band(5,16,1,8,7,6,finish.thatch+0xad874a,1.18);
    for(let i=0;i<5;i++)m.joint([2+i*1.5,19,1],[2+i*1.5,21,8],.45,wood);
    for(let i=0;i<9;i++)m.joint([2+i*.74,17,6],[1+i,15+i%4,8+i%3],.43,0xc49f59);
  }
  m.band(-12,17,0,17,6,5,wood,1.1);
  m.box(-12,17,5,16,5,.17,0x506461);
  if(high && age>=8 && age<10) {
    m.box(18,-10,29,7,7,10,0x0d814936);
    m.box(18,-10,39,9,9,1.5,ironTint);
  } else if(high && age>=10) {
    m.box(12,-9,25,10,11,5,ironTint);
    m.round(12,-9,30,4,1,0x30383a);
  } else if (high && age<8) {
    m.box(12,-9,30,9,9,7,wood);
    m.roof(12,-9,37,12,12,5,roof);
  }
}

// A teaching court grows around the original bell house. Keep the gate
// and the axis of the cloister open as the side ranges are added.
function campus(m,tier,wood,flag,age) {
  const first=m.vertices.length;
  const tile=finish.slate+(tier>1 ? 0x526370 : 0x9e533a);
  const plaster=0xbd6c3a0, trim=finish.stone+0xb6a082;
  m.box(0,0,-2,65,49,4,finish.stone+0x988974);
  function wing(x,y,w,d,h) {
    if(age===5){
      feudalLodge(m,x,y,2,w,d,h,wood,true);
      return;
    }
    if(age>=8) {
      millHall(m,x,y,2,w,d,h,age,true);
      return;
    }
    m.box(x,y,2,w,d,h,age===7 ? 0x0d8d503e : plaster);
    m.box(x,y,2,w+1,d+1,2,trim);
    for (let i=4;i<w;i+=7) {
      const a=x-w/2+i, front=y+d/2;
      m.box(a,front,7,3.7,1,h-7,finish.glass+0x253639);
      m.box(a,front+.6,7,.48,.48,h-7,wood);
      m.box(a,front,6,5.2,2,1,trim);
    }
    m.box(x,y,h+2,w+2,d+2,1.5,wood);
    m.roof(x,y,h+3,w+4,d+4,8,tile);
  }
  const h=16+3*tier+(age-5)*2;
  wing(0,-12,53,19,h);
  m.box(0,-2,2,8,2,12,wood);
  for (const x of [-16,-8,8,16]) {
    m.round(x,6,2,1.24,12,trim,.84,8);
    for (const q of [-1,1]) m.joint([x,6,11],[x+q*3.8,6,14],.65,wood);
  }
  m.box(0,6,14,37,2,1.6,wood);
  m.quad([-19,-3,18],[19,-3,18],[19,8,15],[-19,8,15],tile);
  for (const q of [-1,1]) {
    if (tier) wing(24*q,8,13,28,15+tier*2);
    if(age===5){
      m.box(10*q,11,2,1.5,3,5,wood);
      m.box(10*q,11,7,8,4,1,wood);
      for(const side of [-1,1])m.box(10*q+side*1.3,11,8,2.5,3,.4,0xd4c297);
    }
    m.box(10*q,15,4,8,3,1,wood);
    for (const a of [-3,3]) m.box(10*q+a,15,2,1,2,2,trim);
  }
  if(age>=8) m.box(0,-12,h,12,12,8,trim);
  m.box(0,-12,h+7,12,12,4,trim);
  for (const a of [-4,4]) for (const d of [-16,-8])
    m.box(a,d,h+11,1.35,1.35,8,wood);
  m.round(0,-12,h+12,3,5,0xa9864f,.45);
  m.round(0,-12,h+11,1,1.5,ironTint);
  m.band(0,-12,h+19,14,14,9,tile,.12);
  m.box(0,-12,h+27,.7,.7,6,wood);
  m.tri([0,-12,h+33],[0,-12,h+29],[7,-12,h+31],flag);
  if (tier>=2) for (const q of [-1,1]) {
    const x=q*24;
    m.box(x,7,24,7,18,6,finish.glass+0x304654);
    for (const y of [0,5,10,15]) m.box(x,y,29,8,.65,2,ironTint);
    if (tier===3) {
      m.round(x,-12,25,6.5,9,trim,.94,12);
      m.round(x,-12,34,7,5,finish.steel+0x547572,.5,12);
    }
  }
  encodeMasonry(m,first);
}

function scopeAngle(m,b,time,contacts){
  if(!contacts || scale<1.55 || !researchActive(b)) return 0;
  return .38*Math.sin(trainingBeat(m,b,time)*.16);
}

function observatory(m,house,wood,banner,age,bearing=0) {
  house(-15,-2,34,34,21);
  const first=m.vertices.length;
  const copper=age<10?finish.copper+0x50736b:finish.steel+
    [0x797e75,0x959d9a,0xc0c7c3,0xe0e6e3][age-10];
  m.round(16,0,-2,17,7,finish.stone+0x796b5b,.94,16);
  m.round(16,0,5,15,26,0xeab9c81,1,16);
  encodeMasonry(m,first);
  for (const z of [6,22,30]) m.round(16,0,z,15.6,1.6,finish.stone+0xd0bda1,1,16);
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    m.round(16+14.5*Math.cos(a),14.5*Math.sin(a),12,1.4,8,finish.glass+0x1d292c,1,6);
  }
  m.round(16,0,31,17,2,ironTint,1,20);
  // Open a slot through the gores on the telescope's bearing.
  const point=(i,j)=>{
    const az=i*Math.PI/10+bearing, el=j*Math.PI/10;
    return [16+16*Math.cos(el)*Math.cos(az),16*Math.cos(el)*Math.sin(az),33+16*Math.sin(el)];
  };
  for (let i=0;i<20;i++) {
    if (i===2 || i===3) continue;
    for (let j=0;j<5;j++) {
      m.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),copper);
      if (!(i%2)) m.joint(point(i,j),point(i,j+1),.39,0x334743);
    }
  }
  // The telescope opening faces forward. Leave its sweep clear of
  // the maintenance walk and the rear instrument cabinets.
  if(age>=9){
    m.round(16,0,28,18,1.24,ironTint,1,16);
    const rail=i=>[16+17.4*Math.cos(i*Math.PI/8),17.4*Math.sin(i*Math.PI/8),33];
    for(let i=5;i<16;i++){
      const a=rail(i);
      m.joint(a,rail(i+1),.38,ironTint);
      if(i%2)m.box(a[0],a[1],29,.58,.58,4,ironTint);
    }
  }
  if(age>=11)for(const x of [10,22]){
    m.box(x,-16,0,9,7,age===11?12:17,0x0e909896);
    for(const z of [4,6,8,10])m.box(x,-19.5,z,7,.6,.71,ironTint);
    if(age>=12)m.box(x,-16,17,10,8,1.16,finish.glass+0x375563);
  }
  const axis=d=>[16+Math.cos(.3*Math.PI+bearing)*d,Math.sin(.3*Math.PI+bearing)*d,33+.63*d];
  m.joint(axis(0),axis(26),2.4,age<10?0x44382c:0x444f57,3.4);
  if(age>=12){
    for(const d of [11,21])m.joint(axis(d),axis(d+1.5),4.19,copper);
    if(age===13)m.joint(axis(19),axis(25),4.68,copper);
  }
  for (const d of [14,21,25]) m.joint(axis(d),axis(d+1),3.63,0xc09b56);
  m.joint(axis(26),axis(26.25),2.9,0x192e36);
  for (const a of [-28,-3]) m.box(a,22,1,1.5,1.5,14,wood);
  m.quad([-29,15,19],[-2,15,19],[-2,23,15],[-29,23,15],copper);
  banner(-30,-18,42);
}

function heroesHall(m,age,wood,flag,banner) {
  const first=m.vertices.length;
  const stone=finish.stone+0xc7b697, bronze=finish.steel+0x937040;
  const tile=finish.slate+(age<8 ? 0x844139 : 0x414957);
  for (let i=0;i<4;i++) m.box(0,0,i*1.5,72-i*3,61-i*3,1.5,finish.stone+0x988a73);
  m.box(0,-7,6,51,30,26,0xec6b799);
  encodeMasonry(m,first);
  m.box(0,8,6,13,2,21,wood);
  for (const q of [-1,1]) {
    m.box(6.6*q,9,6,1.4,2,22,bronze);
    m.box(15*q,9,13,6,1,16,flag);
    m.box(15*q,9,13,6,1.2,.7,bronze);
    banner(30*q,18,41);
  }
  for (const x of [-25,-17,-9,9,17,25]) {
    m.box(x,19,6,6,6,2,stone);
    m.round(x,19,8,2.37,21,stone,.79,10);
    m.round(x,19,29,2,2,stone,1.46,10);
    m.box(x,19,31,6,6,1,stone);
  }
  m.box(0,0,32,60,49,3,stone);
  m.box(0,0,34,62,50,1,bronze);
  for (const y of [-24,24]) m.tri([30,y,35],[-30,y,35],[0,y,49],stone);
  for (const q of [-1,1]) {
    m.quad([0,-26*q,50],[q*32,-26*q,35],[q*32,26*q,35],[0,26*q,50],tile);
    m.joint([0,26,50],[q*32,26,35],1.17,stone);
    for (let i=1;i<=4;i++) m.joint([q*i*6,-26,50-i*2.81],[q*i*6,26,50-i*2.81],.42,0x613d31);
  }
  m.joint([0,-26,50],[0,26,50],1.15,bronze);
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    m.joint([0,25,41],[7*Math.cos(a),25,41+4.7*Math.sin(a)],1.4,bronze,.13);
  }
}

// The covered bay and the central approach stay in place as beds move
// into a larger hospital. The rooftop landing pad opens with air rescue.
function medicalWard(m,tier,wood,house,banner,age) {
  const stone=finish.stone+0xb6aa94, green=0x225947;
  const enamel=0xe2ddc5, frame=tier<2 ? wood : finish.steel+0x707e79;
  function sign(x,y,z) {
    m.box(x,y,z,11,1,11,enamel);
    m.box(x,y+.6,z+4,9,.55,3,green);
    m.box(x,y+.6,z+1,3,.55,9,green);
  }
  if (tier<2) {
    house(0,-12,51,20,19+tier*5);
    // Carry the marker on a lintel beyond the projected eaves.
    for (const x of [-5,5]) {
      m.box(x,2,2,1,1,14,wood);
      m.joint([x,-2,17],[x,2,14],.71,wood);
    }
    m.box(0,2,15,13,1.6,1.25,wood);
    sign(0,2.2,16);
    if(age===5){
      // Washing bench with a shallow bowl, water jug and folded cloth.
      for(const x of [1,8])m.box(x,17,0,1.4,5,5,wood);
      m.box(4.5,17,5,10,5,1,wood);
      m.round(3,17,6,1.6,1.7,0x91563d,1.5,10);
      m.round(3,17,7.71,2,.16,0x678383);
      m.round(8,17,6,1.37,2.6,0x76432c,.55,8);
      for(let i=0;i<3;i++)m.box(5.9,17,i*.7+6,1.8,3,.67,0xd7ccb1);
    }
    if (tier) {
      house(20,10,18,24,17);
      // A transom and side shutters distinguish the second ward.
      m.box(20,23.7,15.6,11,1,2.6,green);
      for (const x of [13,27]) m.box(x,22.7,7,2.2,1.4,8,wood);
    } else {
      // Apothecary beds with stone edging and uneven herb clumps.
      for (const x of [14,24]) {
        m.box(x,12,0,8,19,2,stone);
        m.box(x,12,2,6,17,.5,0x644832);
        for (let j=0;j<5;j++) {
          const y=5+j*3.5;
          m.round(x+Math.sin(j*4),y,2.5,2.57,2+j%3,x===14 ? 0x616733 : 0x69774d,.41,6);
        }
      }
    }
  } else if (age<10) {
    // Ward pavilions face an open court. The medical sign stays on the entrance.
    const h=age===7 ? 17 : age===8 ? 21 : 26;
    if (age===7) merchantHall(m,age,0,-12,0,54,18,h,wood);
    else millHall(m,0,-12,0,54,18,h,age);
    for(const side of [-1,1]) {
      // The left wing ends before the covered cots and washstand.
      const x=side*21, front=side<0?10:21.5;
      m.box(x,(front-3.5)/2,0,13,front+3.5,h-3,stone);
      for(const y of side<0?[1,7]:[2,9,16]) {
        m.box(x-side*6.6,y,5,.5,3,h-10,0x383936);
        m.box(x-side*7,y,4,1.2,4,1,enamel);
      }
      for(const d of [-1,1]){
        const a=d<0?front+1.5:-5, b=d<0?-5:front+1.5;
        m.quad([x+d*8,a,h-3],[x+d*8,b,h-3],[x,b,h+2],[x,a,h+2],age===7 ? 0x814d38 : 0x494b4b);
      }
      m.tri([x-7,front,h-3],[x+7,front,h-3],[x,front,h+2],stone);
      m.box(x,front+.1,5,4,.5,h-10,0x394241);
      if(age>=8) for(const y of age===8 || side<0 ? [5] : [3,14]) {
        m.round(x,y,h,1.6,6,ironTint);
        m.round(x,y,h+6,2.4,1,ironTint,.4);
      }
      m.box(side*10,15,0,1.5,1.5,13,wood);
    }
    m.box(0,15,12,28,7,1.3,green);
    sign(0,18.6,9);
  } else {
    const height=tier===4 ? 52 : age===10 ? 34 : 37, first=m.vertices.length;
    if(age>=12) for(const x of [-30,-19,-9,11]) {
      m.box(x,14,0,1.5,4,height+2,enamel);
      if(age===13) m.joint([x,18,0],[x,14,height+3],1.25,frame);
    }
    m.box(-9,-6,-2,44,36,height+2,0xec4c3b3);
    m.box(21,-2,0,17,42,22,0xe9baca5);
    encodeMasonry(m,first);
    for (let z=6;z<height-4;z+=9) {
      m.box(-9,12,z,42,1,5,finish.glass+0x284454);
      m.box(-31,-6,z,1,33,5,finish.glass+0x2d4954);
      for (let x=-27;x<13;x+=6) m.box(x,12.7,z,.8,.7,5,enamel);
      for (let y=-19;y<12;y+=6) m.box(-31.65,y,z,.7,.8,5,enamel);
      m.box(-9,-6,z+5,46,38,.85,stone);
    }
    m.box(0,13,1,10,2,12,finish.glass+0x1b3136);
    m.box(0,14,1,.52,1,12,enamel);
    m.box(0,17,13,14,11,1.4,green);
    m.box(0,18,0,13,10,1,stone);
    for (const x of [-6,6]) m.box(x,21,1,.75,.75,12,frame);
    for (const y of [-16,-5,6]) m.box(29.5,y,6,1,8,11,finish.glass+0x274658);
    sign(0,13.5,15);
    sign(21,19,7);
    m.box(21,-2,22,19,44,1.7,frame);
    for (const y of [-13,-2,9]) {
      m.box(21,y,23.7,12,9,3,enamel);
      m.round(21,y,26.7,3.5,.4,ironTint,1,10);
      for (const d of [-2,0,2]) m.box(21,y+d,27.1,6,.42,.3,frame);
    }
    m.box(-9,-6,height,46,38,2,stone);
    if (tier===2) {
      // North-lit operating rooms before the flight deck is added.
      for (const x of [-22,-9,4]) {
        m.band(x,-6,height+2,10,28,4,finish.glass+0x3a545c,.69);
        for (let y=-15;y<=3;y+=6) m.box(x,y,height+6,7,.56,.45,frame);
      }
    } else {
      const pad=height+4;
      m.round(-9,-6,height+2,18,2,0x394740,1,24);
      for (let i=0;i<24;i++) {
        const rim=j=>[-9+14.5*Math.cos(j*Math.PI/12),-6+14.5*Math.sin(j*Math.PI/12),pad+.16];
        m.joint(rim(i),rim(i+1),.44,enamel);
        if (i%3===0) m.round(-9+17*Math.cos(i*Math.PI/12),-6+17*Math.sin(i*Math.PI/12),pad,.64,1,0xe5a04c);
      }
      for (const x of [-14,-4]) m.box(x,-6,pad,2.7,16,.45,0xe3cc83);
      m.box(-9,-6,pad,10,2.7,.45,0xe3cc83);
      if (tier===4) {
        for (const z of [15,33,51]) {
          m.box(-31,-6,z,3.7,34,1.3,green);
          for (let y=-20;y<10;y+=5) m.round(-32,y,z+1,2.36,2,0x526a3e,.68,6);
        }
      }
    }
  }
  const back=tier<2 ? -1 : 13;
  for (const x of [-28,-8]) {
    m.box(x,21,0,1.2,1.2,15,frame);
    m.joint([x,21,11],[x,16,16],.66,frame);
  }
  m.box(-18,21,14,22,1.25,1.1,frame);
  for (const x of [-28,-8]) m.joint([x,back,19],[x,21,15],.62,frame);
  // A washstand and a pair of linen rolls sit between the headboards.
  m.box(-18,15,0,3.2,4.2,5.7,frame);
  m.round(-18,14.4,5.7,1.25,.9,enamel,1.17,8);
  m.round(-18,14.4,6.6,1.12,.08,0x516965,1,8);
  for (const x of [-18.7,-17.3]) m.round(x,16.2,5.7,.61,1.4,enamel,1,6);
  // Hang a shallow canvas canopy above the cots. Leave the foot ends
  // visible beyond the eave when seen from the game camera.
  for (let i=0;i<5;i++) {
    const x=-29+4.4*i;
    const tint=finish.cloth+(i===0 || i===4 ? 0x59735c : 0xd4c6a3);
    m.quad([x,back,19],[x+4.4,back,19],[x+4.4,21,15],[x,21,15],tint);
    m.quad([x,21,15],[x+4.4,21,15],[x+4.4,21,13.5],[x,21,13.5],tint);
  }
  for (const x of [-23,-13]) {
    for (const d of [-3,3]) {
      for (const y of [15,26]) m.box(x+d,y,0,.75,.75,5,frame);
      m.box(x+d,20,3,.8,16,1,frame);
    }
    m.band(x,20,3.6,6,14,1.4,enamel,.93,8);
    m.band(x,15,5,5,3,1.1,0xe5d6b6,.83,8);
    m.box(x,23,5,6.2,6,.64,finish.cloth+0x708576);
  }
  banner(29,16,tier<2 ? 34 : 41);
}

// Two illustrative cots share the ward's real treatment count. They never
// remove a unit from the field or limit how many allies receive care.
function wardCare(m,b,age,time){
  const visits=state.info.care?.visits?.[b.id] || 0;
  if(!visits || b.side || b.offline || b.work!==100 || b.hp<=0 || damageStage(b) ||
     classicBuildings || !inSight(b.x,b.y)) return;
  placeBuilding(m,b);
  const t=m.stillBanners || quietFire() ? 0:time;
  const linen=finish.cloth+0xe3d9bb, skin=0xb57955;
  const wool=finish.cloth+(age<7?0x98653e:age<11?0x657962:0x538083);
  const rod=(a,d,r,c,end=r)=>m.joint(a,d,r,c,end);
  for(const x of visits>1?[-13,-23]:[-13]){
    const breath=.18*Math.sin(t*2.1+x);
    m.band(x,15,6,3.1,3.3,2.2,0x43322a,.87,8);
    m.band(x,15.3,7,2.6,2.8,1.72,skin,.69,8);
    m.band(x,14.6,7.7,3.05,1.5,1.14,linen,.91,8);
    rod([x,17.8,6.75+breath],[x,21,6.4],2.3,linen,1.66);
    for(const s of [-1,1]){
      rod([x+s*1.9,17.3,7],[x+s*2.26,20,6.7],.87,linen,.68);
      rod([x+s*2.26,20,6.7],[x+s*.58,20.4,7.93],.66,skin,.5);
      rod([x+s,21,6.9],[x+s,26,6.3],1.59,wool,1.13);
    }
    m.band(x,23.5,5.5,6.2,6.3,1.5,wool,.9,8);
    m.box(x,21.4,7.75,5.4,.85,.36,linen);
  }
  // Kneel in the aisle and wind a dressing around the patient's forearm.
  const stroke=.5+.5*Math.sin(t*3.1+b.id), lean=.55*stroke;
  const gown=finish.cloth+(age<5?0xab8964:age<10?0xd0c5a9:0x52817d);
  const neck=[-17.4+lean,22.9-lean,10.1-.48*stroke];
  for(const s of [-1,1]){
    const knee=[-17.5+s*.83,23.8,1.45];
    rod([-18,25,4.1],knee,1.23,gown);
    rod(knee,[-18+s,27,.83],1.1,0x55473a,.77);
  }
  rod([-18,25,3.4],neck,2.06,gown,1.68);
  m.round(neck[0]+.5,neck[1]-.65,neck[2],1.54,2.94,skin,.94,9);
  m.round(neck[0]+.42,neck[1]-.55,neck[2]+2,1.87,1.64,age<5?0x443129:linen,.68,9);
  for(const s of [-1,1]){
    const elbow=[-16.9+s*1.44,22.4+s*.85,7.3+lean];
    const hand=[-14.75+s*.53,20.2+s*.36,7.7+(s>0?stroke:0)];
    rod([neck[0]+s,neck[1]+s*.7,neck[2]-.65],elbow,1.02,gown,.8);
    rod(elbow,hand,.78,skin,.57);
    if(s>0)m.round(...hand,.72,1.25,linen,1,7);
  }
}

function drillYard(m,age,academy,wood,flag,house,banner) {
  const modern=age>=9;
  const straw=finish.thatch+0xb49056, trim=finish.wood+0x94673e;
  const posts=modern ? finish.steel+0x515c52 : wood;
  // A gap between the rails keeps the gate aligned with the worn approach.
  for (const q of [-1,1]) {
    for (const x of [8,19,30]) m.box(q*x,23,0,1.6,1.6,9,posts);
    for (const y of [-18,-4,10]) m.box(q*30,y,0,1.6,1.6,9,posts);
    for (const z of [3,7]) {
      m.box(q*19,23,z,22,1,1.1,modern ? posts : trim);
      m.box(q*30,2,z,1,42,1.1,modern ? posts : trim);
    }
  }
  if(academy && age>=8) {
    const top=age===8 ? 23 : age===9 ? 28 : age===10 ? 24 : age===11 ? 33 : 38;
    // The range control room overlooks the lanes from the rear of the yard.
    merchantHall(m,age,-7,-17,0,38,15,top,wood,true);
    const frame=finish.steel+0x485459;
    const face=age<10 ? 0x0d864631 : age<12 ? 0x0eb4b4a9 : 0x0ed1d8d5;
    m.box(19,-17,0,13,14,top+3,face);
    m.box(19,-17,top+3,15,16,5,finish.glass+0x293f49);
    m.box(19,-17,top+8,17,18,1.7,frame);
    m.box(19,-10,top-1,11,1,2,flag);
    if(age>=10) {
      for(const x of [-29,29]) {
        m.box(x,18,0,1.3,1.3,22,frame);
        m.box(x,18,22,6,3,3,frame);
        m.box(x,16.5,22,5,.5,2,0xf2deab);
      }
      if(age>=12) {
        m.box(19,-17,top+10,8,7,2,frame);
        for(const x of [-28,28]) m.box(x,1,0,2,38,5,face);
      }
    }
    if(age>=11) {
      for(const x of [-24,-7,10]) m.box(x,-7,0,1,1,15,frame);
      m.box(-7,-8,15,39,5,1.2,face);
      if(age>=12) m.joint([19,-17,top+9],[19,-17,top+19],.72,frame);
      if(age===13) {
        for(const x of [-17,3]) {
          m.box(x,-17,top+1,3,6,5,frame);
          m.box(x,-17,top+6,16,12,1,finish.glass+0x364e62);
        }
        for(const x of [-28,28]) {
          m.joint([x,15,4],[x,-6,27],1.7,face);
          m.box(x,-6,0,2,2,27,face);
        }
        m.box(0,-6,27,59,6,1.6,face);
      }
    }
  } else if (academy) {
    house(0,-17,52,15,19);
    if(age===4) for(const x of [-24,-14,14,24]) m.round(x,-7,0,1.4,19,0x0cc5b193,.8,8);
    if(age===5) {
      m.box(0,-16,15,12,14,16,0x0c968679);
      m.roof(0,-16,31,15,17,10,0x06525b65);
    }
    if(age>=6) {
      m.box(0,-9,0,14,5,23,0x0ec6b79e);
      m.box(0,-6,0,8,1,14,wood);
      // The central stair rises through the hall ridge to a signal pavilion.
      const top=age===6?34:39;
      m.box(0,-14,17,14,15,top-17,age===6?0x0ec6b79e:0x0d974c34);
      m.box(0,-14,top-9,15,16,1,0x0ccbb698);
      for(const x of [-4,0,4])m.box(x,-6.4,top-7,2,1,5,0x312d27);
      m.box(0,-14,top,16,17,1.4,0x0ccbb698);
      if(age===6)m.roof(0,-14,top+1.4,18,19,8,0x06944931);
      else{
        m.round(0,-14,top+1.4,7,5,0x453b34,1,8);
        m.round(0,-14,top+6.4,9,10,finish.copper+0x41665a,.16,8);
        m.round(0,-14,top+16.4,1,3,0xc49953,.25);
      }
    }
    for (const x of [-19,19]) {
      m.box(x,-8,9,6,1,13,flag);
      m.box(x,-7.4,10,6,.44,1,0xb09153);
    }
  } else if(age>=6) {
    merchantHall(m,age,0,-17,0,52,14,14,wood);
  } else {
    // Open equipment shed with an exposed timber frame.
    for (const x of [-25,0,25]) {
      for (const y of [-22,-11]) m.box(x,y,0,1.5,1.5,13,wood);
      m.joint([x,-22,13],[x,-11,13],.81,wood);
    }
    m.box(0,-22,0,51,1,12,wood);
    m.roof(0,-16,13,56,16,age===5 ? 8 : age===3 ? 9 : age===4 ? 4 : 6,age===5 ? 0x065b6672 : age===4 ? finish.slate+0x88462f : straw);
  }
  // The range officer watches from a raised gallery above the equipment shed.
  if(!academy && age>=4 && age<=7){
    const deck=age===4?12:15;
    for(const x of [-24,-12,0,12,24]){
      m.box(x,-6,0,1.4,1.4,deck+4,wood);
      m.joint([x,-6,deck-5],[x,-11,deck],.8,wood);
    }
    m.box(0,-8,deck,52,6,1,wood);
    m.box(0,-6,deck+4,52,1,1,wood);
    if(age>=6){
      for(const x of [-24,0,24])m.box(x,-6,deck+4,1.4,1.4,4,wood);
      m.roof(0,-9,deck+8,54,10,4,age===6?0x06924a32:0x06415661);
    }
  }
  if(age===5){
    for(const x of [-23,-10]){
      m.box(x,18,.3,10,1,.5,0xb8a282);
      for(const dx of [-2,1]){
        m.joint([x+dx,-.8,11+dx],[x+dx*1.4,7,11],.29,trim);
        m.joint([x+dx*1.4,6,11],[x+dx*1.4,7,11],.53,0xd2c7a4);
      }
    }
    // Stacked straw catches shots that pass between the butts.
    for(let i=0;i<3;i++)m.band(-16,-5,1+i*4,23-i*2,5,4,straw,.94);
  }
  // Replace archery butts with steel silhouettes and covered firing points.
  if(age>=9) {
    const plate=age>=12 ? 0x283c46 : 0xb9b4a3;
    for(const x of [-22,-9]) {
      m.box(x,-2,0,10,4,2,posts);
      m.box(x,-2,2,2,2,8,posts);
      m.box(x,-2,9,7,1,9,plate);
      m.box(x,-2,18,3,1,3,plate);
      m.round(x,-1,12,1.35,2,0xb45939);
      m.box(x,15,.25,10,1,.6,0xd6cbaa);
    }
    if(age>=11) {
      for(const x of [-28,-3]) m.box(x,13,0,1,1,20,posts);
      m.box(-15.5,13,20,27,6,1.1,posts);
      if(age>=12) m.box(-15.5,16,18,23,.7,2,0x579897);
    }
  } else for (const x of [-23,-10]) {
    for (const q of [-1,1]) m.joint([x+q*5,0,0],[x,-3,16],.87,wood);
    m.joint([x,-9,0],[x,-3,16],.8,wood);
    const rim=(j,r,y)=>[x+r*Math.cos(j*Math.PI/7),y,11+r*Math.sin(j*Math.PI/7)];
    for (let j=0;j<14;j++) {
      m.quad(rim(j,6,-4),rim(j+1,6,-4),rim(j+1,6,-1),rim(j,6,-1),straw);
      for (const [outer,inner,tint] of [[6,4.8,straw],[4.8,3,0xe2d5b7],[3,1.6,0x753a28],[1.6,0,0xd4ad57]])
        if (inner) m.quad(rim(j,inner,-1),rim(j,outer,-1),rim(j+1,outer,-1),rim(j+1,inner,-1),tint);
        else m.tri(rim(j,0,-1),rim(j,outer,-1),rim(j+1,outer,-1),tint);
    }
    if (!modern) {
      m.joint([x,-1,12],[x+1,6,10],.24,wood);
      m.joint([x-1,-1,9],[x-2,5,7],.21,wood);
    }
    m.box(x,16,.25,10,.8,.5,0xb2a184);
  }
  if (modern) {
    // A climbing frame, knotted ropes and hurdle lane replace the pells.
    for (const x of [8,25]) {
      m.box(x,-2,0,1.6,1.6,23,posts);
      m.joint([x,-2,11],[x,4,0],.85,posts);
    }
    m.box(16.5,-2,22,19,2,1.8,posts);
    for (const x of [11,16]) {
      m.joint([x,-2,22],[x,-2,2],.44,0xb69461);
      for (const z of [4,9,14,19]) m.round(x,-2,z,.77,.86,0x987349,1,6);
    }
    for (let z=2;z<22;z+=3) m.box(22,-2,z,6,.85,.91,trim);
    m.box(19,-2,0,1,1,22,posts);
    for (const y of academy ? [9,17] : [14]) {
      for (const x of [10,23]) {
        m.box(x,y,0,1.15,1.15,7,posts);
        m.box(x,y,0,2,4,1,posts);
      }
      m.box(16.5,y,6,15,1.5,1.4,0xe0c99c);
      for (const x of [12,17,22]) m.box(x,y,6,2,1.65,1.5,0x9e5134);
    }
  } else {
    // Straw pell and a row of practice spears on the opposite side.
    for (const x of academy ? [9,21] : [15]) {
      m.round(x,9,0,1.25,17,wood);
      m.joint([x-5,9,14],[x+5,9,14],1.15,trim);
      m.band(x,9,9,6,4,7,straw,1.13,8);
      for (const z of [10,14]) m.band(x,9,z,7,4.8,.78,wood,1,8);
      m.round(x,9,16,2.38,4.6,straw,.72,8);
    }
    for (const x of [8,24]) m.box(x,-2,0,1.35,1.35,10,wood);
    m.box(16,-2,8,18,1.25,1.25,wood);
    for (let x=10;x<=22;x+=3) {
      m.joint([x,0,0],[x,-4,18],.48,trim);
      m.joint([x,-4,18],[x,-4.6,21],1,ironTint,.08);
    }
  }
  banner(29,19,academy ? 42 : 30);
}
// Coordinates are local to the work yard. The artisan is scenery, so use
// the same clock as the roof and banner and never issue worker orders.
function benchWorker(m,x,y,beat,job,age) {
  const skin=0xad724a, hair=0x32251e, wrap=finish.cloth+[0x805338,0x9c724c,0xb59a6b][age];
  const scraping=job==="hide", shaving=job==="wood";
  const press=1-Math.abs(Math.sin(beat/2))**1.25;
  const pull=.5+.5*Math.cos(beat);
  const lean=shaving || scraping ? pull : press;
  const p=(u,v,z)=>[x+u,y+(scraping ? -v : v),z];
  const rod=(a,b,r,c,s)=>m.joint(a,b,r,c,s);
  rod(p(-4,0,1.4),p(4,0,1.4),1.58,finish.wood+0x64412c);
  for (const s of [-1,1]) {
    rod(p(1.7*s,0,4),p(3*s,4.4,4.7),1.77,wrap,1.36);
    rod(p(3*s,4.4,4.7),p(3.4*s,4.2,1),1.2,skin,.85);
    rod(p(3.4*s,4.2,1),p(3.4*s,6.2,.68),.84,0x483225,1);
  }
  const shoulder=1.2+lean*1.45, h=11.9-.89*lean;
  rod(p(0,0,3.6),p(0,shoulder,h),3.35,wrap,3.74);
  m.band(x,p(0,shoulder,0)[1],h-1.9,8.5,6,2.55,age ? 0x714630 : 0x614731,.87,9);
  const head=p(0,shoulder+1.1,h+.6);
  m.round(...head,1.91,3.25,skin,1.1,8);
  m.round(x,head[1]-.38,h+2.93,2.33,2.01,hair,.68,8);
  rod(p(0,shoulder-.34,h+3.6),p(0,shoulder-1,h+.55),1.67,hair,1.18);
  rod(p(0,shoulder+2.79,h+2.1),p(0,shoulder+3.31,h+1.63),.49,skin,.3);
  const grip = scraping ? p(1,7.3,12.5-5.6*pull) : shaving ?
    p(3.7-6.9*pull,7.2,7.72) : p(2.6-1.5*press,6+1.55*press,14.7-6.56*press);
  for (const s of [-1,1]) {
    const elbow=p(4.26*s,4.2,h-2.57+(s>0 ? (grip[2]-8)*.53 : 0));
    const hand=s>0 ? grip : scraping ? p(-3.5,7,11.6) : p(shaving ? -4.7 : -1.95,7.1,7.5);
    rod(p(3*s,shoulder,h),elbow,1.29,wrap,.98);
    rod(elbow,hand,1.02,skin,.69);
    m.round(...hand,.89,1.31,skin,.8,6);
  }
  if (scraping || shaving) {
    const [u,v,z]=grip;
    rod([u-1,v,z+.2],[u+1,v+.84,z-.7],.74,0x544e46,.28);
  } else {
    m.round(grip[0]-.26,grip[1]+.63,grip[2]-.87,1.32,2.17,0x625950,.75,7);
    // Spalls travel only after contact. The arc finishes before the next blow.
    const f=(beat/(2*Math.PI))%1;
    if (!age && f<.36) for (const s of [-1,1]) {
      const d=f/.36;
      m.tri(p(s*5*d,8+5*d,7+3*d-10*d*d),p(s*5*d+.68,8+5*d,7+3*d-10*d*d),
        p(s*5*d+.38,8.6+5*d,7.38+3*d-10*d*d),0xb5a98c);
    }
  }
}

function hideFrame(m,wood,worked) {
  for(const x of [5,23]) {
    m.joint([x,15,0],[x,15,19],.86,wood,.62);
    m.joint([x,19,0],[x,15,11],.61,wood,.42);
  }
  for(const z of [3,17]) m.joint([4,15,z],[24,15,z],.73,wood);
  const outline=[[7,15],[11,14],[13,16],[16,16],[18,14],[21,15],[20,11],[21,6],[17,7],[15,4],[12,5],[10,7],[7,6],[8,11]];
  for(let i=0;i<outline.length;i++) {
    const [x,z]=outline[i], [a,h]=outline[(i+1)%outline.length];
    m.tri([x,15,z],[a,15,h],[14,15.6,10],finish.cloth+(worked ? 0xd8b47f : 0xc49862)+(i%3)*0x050403);
    m.joint([x,15,z],[x<10 ? 5 : x>18 ? 23 : x,15,z>12 ? 17 : z<9 ? 3 : z],.19,0xb19369);
  }
}

function toolBench(m,b,age,t,wood,detail) {
  const gear=b.craft, blade=age>=3 ? finish.steel+0x848487 : age===2 ? finish.steel+0xc1974e : age ? finish.steel+0xb56d46 :
    gear?.flint ? 0x49494b : 0x887862;
  const beat=t*3.28+(b.id??0)*1.37;
  if (!age) {
    // Open-sided hide windbreak. A shallow shelf runs along the back.
    for(const x of [5,23]) {
      m.joint([x,0,0],[x,0,19],.87,wood,.62);
      m.joint([x,-12,0],[x,-12,14],.85,wood,.61);
      m.joint([x,-12,13],[x,0,18],.62,wood);
    }
    m.joint([4,0,18],[24,0,18],.71,wood);
    for(const x of [4,11,18])
      m.quad([x,-13,13],[x+7,-13,13],[x+7,1,18],[x,1,18],finish.cloth+(x===11 ? 0x875233 : 0x966444));
    m.quad([5,0,3],[23,0,3],[23,0,17],[5,0,17],finish.cloth+0x694329);
    m.box(14,1,9,18,3,.68,wood);
    if(gear?.flint) for (let i=0;i<5;i++)
      m.band(7+3*i,1.5,9.68,2.5,1.9,2+i%2,0x393c40,.41,5);
    if(gear?.trained) for(const x of [19,22])
      m.joint([x,2,9.68],[x,2,17],.55,0xcba467);
  }
  const shaving=!age && Math.floor(beat/(Math.PI*6))%2===1;
  // Low trestles and a split slab leave the hand contact visible.
  for(const x of [6,20]) m.joint([x,11,1.3],[x,18,1.3],1.54,wood);
  m.box(13,15,2.6,21,6,2.36,wood);
  m.box(13,15,4.96,20.7,5.76,.52,0xa87748);
  if (shaving) {
    m.joint([5,15,6.32],[21,15,6.32],.94,0xc0965c,.62);
    for(let i=0;i<5;i++) m.joint([7+3*i,18,.34],[9+3*i,19,.54],.39,0xc8a476,.08);
  } else {
    m.band(13,15,5.5,5.5,4.27,1.33,0x544b42,.81,7);
    m.joint([11,15,7.1],[15,15,7.1],1.12,blade,.23);
  }
  if(detail) benchWorker(m,13,7,beat,shaving ? "wood" : "stone",age);
  for(let i=0;i<6;i++) {
    const x=4+i*3.1;
    m.band(x,20+i%2,.18,2.54,1.58,1+(i%3)*.31,i%2 ? blade : 0x786454,.4,5);
  }
  // The optional flint purchase and required training are independent.
  if(gear?.flint && !age) for(let i=0;i<4;i++) {
    const x=18+i*1.45;
    m.joint([x,13,5.8],[x,16.6,5.8],.75,0x434448,.07);
    m.joint([x,13,6.23],[x,15,6.16],.21,0xa6aca2,.05);
  }
  if (gear?.trained) {
    for (const x of [-22,-6]) m.joint([x,13,0],[x,13,13],.77,wood);
    m.joint([-23,13,10],[-5,13,10],.76,wood);
    for(let i=0;i<4;i++) {
      const x=-20+i*4;
      m.joint([x,16,.43],[x+1,13,13],.56,0xb28451);
      m.joint([x,13,11.62],[x+3.67,13,11.62],.75,blade,1.48);
      m.round(x+.88,13,10.7,.87,1.87,0xc4a16c,1,6);
    }
  } else {
    for(let i=0;i<4;i++) m.joint([-21,12+2*i,1],[-7+i,12+2*i,1],1.04,wood,.75);
  }
}

// Sun-dried walls, timber lintels and a roof of packed earth on beams.
// Keep the entrance on the same side as the earlier shelters.
function earthHall(m,x,y,z,w,d,h,wood,trim) {
  if(!classicBuildings) bronzeHallDetails(m,x,y,z,w,d,h);
  const clay=0xb4845c, plaster=0xd2aa76;
  const front=y+d/2;
  if(w>=22 && d>=12){
    // Bronze courtyard roofs are reached by a timber ladder.
    const u=x-w/2;
    for(const q of [-1,1])m.joint([u-5,y+q*2,z],[u-.9,y+q*2,z+h+6],.54,wood);
    for(let j=2;j<h+6;j+=2.5)m.box(u-5+4.1*j/(h+6),y,z+j,1,5,.53,wood);
    for(const q of [-1,1])m.box(x+q*w*.3,front+1,z+h+2,1.85,4,1.31,0x875638);
  }
  m.box(x,y,z-1,w+1.8,d+1.8,3.5,finish.stone+0x84674c);
  m.box(x,y,z+2,w,d,h-2,clay);
  for(const s of [-1,1]) {
    m.box(x+s*(w*.5-1),y,z+1,3.1,d+1.3,h,0x996b49);
    m.box(x+s*4.5,front+.8,z+2,1.3,1.66,12,wood);
    if(w>24) {
      m.box(x+s*w*.32,front,z+h-6,3.5,1,2.67,0x32251d);
      m.box(x+s*w*.32,front+.7,z+h-6.6,5,1.2,.94,plaster);
    }
  }
  m.box(x,front,z+2,8,1.3,11.6,0x342119);
  m.box(x,front+.6,z+13.4,11,2,1.51,wood);
  m.box(x,front+2,z+.7,11,4,1.28,finish.stone+0x9e7850);
  m.box(x,y,z+h-2,w+.61,d+.6,1.27,trim);
  for(let a=-w/2+2;a<w/2;a+=4.7) m.joint([x+a,front,z+h],[x+a,front+2.17,z+h],.77,wood);
  m.box(x,y,z+h+.56,w+1.87,d+1.87,1.52,plaster);
  for(const s of [-1,1]) {
    m.box(x+s*w*.49,y,z+h+2,1.44,d+1.52,2.65,clay);
    m.box(x,y+s*d*.49,z+h+2,w,1.45,2.65,clay);
  }
}

function earlyCenter(m,b,age,wood,flag,banner) {
  const seat=b.level>1, ochre=0x87492f;
  if(age===1) {
    roundhouse(m,-21,-8,15,17,2);
    if (seat) earthHall(m,15,-8,0,32,31,23,wood,ochre);
    else roundhouse(m,16,-8,18,23,1);
    roundhouse(m,-9,19,11,12,5);
    for (const x of [11,17,23]) {
      m.round(x,18,0,2.35,5.6,0xac603c,1.42,8);
      m.round(x,18,5.6,3.32,2,0xc87d48,.45,8);
      m.round(x,18,7.5,1.77,.84,0x783b22,1,8);
    }
    banner(31,14,seat ? 48 : 37);
    return;
  }
  for(let i=0;i<3;i++) m.box(0,-2,i*2,69-i*3,51-i*3,2.1,finish.stone+0xa68059);
  for(let i=0;i<5;i++) m.box(0,28-i*2,0,17,2.3,1.22*(i+1),0xc9a376);
  earthHall(m,0,-6,6,56,29,seat ? 24 : b.level ? 22 : 18,wood,ochre);
  if (seat) earthHall(m,0,-9,32,28,18,15,wood,0x784032);
  for (const x of [-23,-10,10,23]) {
    m.round(x,18,6,1.38,15,wood,.86,8);
    m.round(x,18,6,1.91,2.22,finish.stone+0x75624f,.8,8);
    m.round(x,18,19,1.72,1.65,finish.steel+bronzeTint,1,8);
  }
  m.box(0,18,20.5,54,2,1.61,wood);
  for(let i=0;i<9;i++) {
    const x=-27+i*6;
    m.quad([x,9,24],[x,20,22],[x+6,20,22],[x+6,9,24],finish.thatch+(i%2 ? 0xae854e : 0xc09b63));
  }
  // A stepped parapet and projecting drain spouts break up the flat roof.
  const roof=seat?30:24;
  for(const side of [-1,1]){
    for(let i=0;i<4;i++) m.box(side*(14+i*4),8,roof+4.4,3.8,1.7,4-i*.83,0xa87553);
    for(const y of [-14,-6,2]) m.joint([side*27,y,roof+2.4],[side*31,y,roof+2],.75,0x834c39);
  }
  for (const x of [-16,16]) m.box(x,19,12,5,.5,8,flag);
  banner(29,10,52);
}

function metalYard(m,b,age,t,wood,detail) {
  const bronze=age===2, cooperative=b.craft?.cooperative;
  const hot=b.improved && !cooperative;
  if(age>=3) ancientHall(m,age,-10,-9,0,31,24,19,wood);
  else if (bronze) earthHall(m,-9,-9,0,32,25,19,wood,0x783e2a);
  else roundhouse(m,-11,-7,14,15,b.id??2);
  if(age===1) {
    for(const x of [-14,-5]) {
      m.joint([x,12,0],[x,12,6],.7,wood);
      m.joint([x,18,0],[x,18,6],.7,wood);
    }
    for(let y=12;y<=18;y+=2) m.joint([-15,y,5],[-4,y,5],.67,wood);
  } else if(bronze) {
    // A reed shade over the casting moulds, tied to the terrace wall.
    for(const x of [-21,-1]){
      m.joint([x,19,0],[x,19,15],.81,wood);
      m.joint([x,19,10],[x,13,15],.54,wood);
      m.joint([x,2,18],[x,21,14],.72,wood);
    }
    m.joint([-23,19,14.5],[1,19,14.5],.88,wood);
    for(let i=0;i<6;i++){
      const x=-23+4*i;
      const end=21-(i%3)*.45;
      m.quad([x,2,18.6],[x+4,2,18.6],[x+4,end,14.8],[x,end,14.8],
        finish.thatch+(i%2?0xb18a51:0xc6a266));
      m.joint([x,2,18.8],[x,end,15],.24,0x765337);
    }
    for(const x of [-18,-11,-4]) {
      m.box(x,14,0,6,11,2,0x806048);
      m.box(x,14,2,3,8,.6,finish.steel+0xb2773d);
    }
  } else if(age===3) {
    // A timber gable leaves the charcoal store open at the front.
    for(const x of [-21,-2]){
      m.joint([x,19,0],[x,19,13],.98,wood);
      m.joint([x,19,13],[-11.5,19,22],.91,wood);
    }
    m.joint([-22,19,13],[-1,19,13],1,wood);
    m.joint([-11.5,19,13],[-11.5,19,22],.71,wood);
    m.joint([-11.5,0,22],[-11.5,22,22],.89,wood);
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const y=i*5.5,x=-11.5+side*11.5;
      m.quad([-11.5,y,22],[x,y,12],[x,y+5.5,12],[-11.5,y+5.5,22],
        finish.wood+(i%2?0x574436:0x664e38));
    }
    for(let i=0;i<8;i++) m.round(-17+i%4*3,12+4*Math.floor(i/4),0,2.7,3+i%3,0x39332c,.48);
  }
  if (cooperative) {
    for(const x of [8,24]) m.joint([x,-2,0],[x,-2,16],.91,wood);
    m.quad([5,-14,20],[7,-1,16],[25,-1,16],[24,-14,20],finish.cloth+0xa57345);
  }
  const h=age>=3 ? (hot ? 21 : 15) : hot ? 12 : bronze ? 8 : 4;
  m.round(15,-7,-.4,8.2,h,0x8f5033,.79,12);
  m.round(15,-7,h-.4,6.7,1.2,0xc08051,.91,12);
  m.round(15,-7,h+.8,5.37,.3,0x35251e,1,10);
  m.round(15,-7,h+1.1,4.5,.26,b.producing && !b.offline?0xd66323:0x372d2a,.95,9);
  for(let i=0;i<6;i++) {
    const a=i*2.4;
    m.round(15+3*Math.sin(a),-7+3*Math.cos(a),h+1.3,.94,1.4+.74*Math.sin(t*4+i),i%2 || !b.producing || b.offline ? 0x542a1f : 0xffb647,.41,5);
  }
  if (!b.offline && detail) m.vents?.push([...m.point([15,-7,h+2]),b.x,b.y,"smoker"]);
  m.joint([18,-2,h*.54],[24,1,1.6],1,0xae7d4c,1.34);
  m.band(25,2,.2,6,7,3+.7*Math.sin(t*3),finish.cloth+0x613e28,.61,8);
  toolBench(m,b,age,t,wood,detail);
  if(age>=3) {
    for(let i=0;i<4;i++) m.box(-3+i*4,22,0,3,7,2.5,finish.steel+0x575457);
    m.round(23,8,0,3.6,6,wood,.95,8);
    m.box(23,8,6,7,4,2,finish.steel+0x424143);
    return;
  }
  if (b.craft?.alloy) {
    // Clay casting tray and cooling ingots beside the hearth.
    m.box(19,24,.1,14,7,1.5,0x854a34);
    for(let i=0;i<4;i++) {
      m.box(14.5+3*i,24,1.6,2.6,5.8,.4,0x392d23);
      m.box(14.5+3*i,24,2,1.92,5,1.05,finish.steel+(i===0?0xb95d2e:0xc08a4e));
    }
  }
  if(bronze && b.craft?.charcoal) {
    // Earth-covered charcoal mound. A narrow vent exposes the charred wood.
    m.round(-17,24,0,7,3.7,0x544539,.84,11);
    m.round(-17,24,3.7,5.9,3,0x605045,.48,11);
    m.round(-17,24,6.7,2.6,.24,0x211d1a,1,9);
    for(let j=0;j<6;j++)m.joint([-11+j,26,.7],[-9+j,29,1.2],.82,j%2?0x272322:0x383332,.64);
  }
  if (!bronze) {
    for(let i=0;i<5;i++) m.band(-24+i*2,20+i%2,0,3.8,4,3+i%3,i%2 ? 0x4b7763 : 0x855138,.58,6);
    return;
  }
  // A small crucible tips into a row of open molds beside the bench.
  const pour=b.craft?.trained && !b.offline ? clamp(2*Math.sin(t*1.33)-.3,0,1) : 0;
  for (let i=0;i<3;i++) {
    const x=-3+i*4.5;
    m.box(x,22,0,4,8,2,0x694737);
    m.box(x,22,2,2.84,6,.25,i===1 && pour>.25 ? 0xf18a36 : 0x38271e);
  }
  // The vessel rests on a forked cradle at the edge of the mold bed.
  for (const y of [17.5,21.5]) m.joint([-2,y,0],[-1.6,y,5.1],.8,wood,.65);
  m.joint([-1.6,17,4.9],[-1.6,22,4.9],.6,0x413b30);
  m.joint([-5,17.4,3+2*pour],[-1.6,19,5],.71,wood,.49);
  m.joint([-3,19,4+1.3*pour],[-.3,20,6-pour],2,0x51382c,2.65);
  m.joint([-.3,20,6-pour],[1.5,22,7-2*pour],1.6,0x994526,.64);
  if (pour>.12) m.joint([1.5,22,7-2*pour],[1.5,22,2.27],.44*pour,0xffac36,.24);
}

// Shared local building materials, with a different working frontage for
// each occupation. Keep the central path clear for arriving Citizens.
// The barracks entrance faces the drill court. Retain the left weapon rack
// and right training lane as the entrance evolves.
function musterEntrance(m,age,high,wood,flag){
  const x=-9,h=high?22:17,first=m.vertices.length;
  const steel=finish.steel+0x3b4446;
  if(age<=7){
    const slate=0x06525b64;
    for(const u of [-6,6]){
      m.box(x+u,7,0,3.3,7.7,16,0x0c82776b);
      m.box(x+u,10.8,1,1.4,1.2,15,wood);
    }
    m.box(x,7,15,15,9,2.4,wood);
    m.box(x,6,17,14,10,h-3,0x0eb9966a);
    for(const u of [-6,0,6])m.box(x+u,11,17,1,1,h-3,wood);
    m.box(x,11.6,h+12,15,1,1,wood);
    for(const u of [-3,3]) m.box(x+u,11.2,h+4,2.2,.8,5,0x332922);
    m.roof(x,6,h+14,18,14,7,slate);
    m.box(x,6,h+21,19,1.5,.9,wood);
    for(const s of [-1,1])m.joint([x+s*6,11.8,17],[x,11.8,h+3],.55,wood);
    m.quad([x-3,12,21],[x+3,12,21],[x+3,12,15],[x-3,12,15],flag);
    m.tri([x-3,12,15],[x+3,12,15],[x,12,12],flag);
  }else if(age<=10){
    const brick=age<10?0x0d884735:0x0eadab99,trim=0x0ec5b391;
    // Stepped recruiting hall with limestone coping, recessed double doors
    // and a glazed transom over the central span.
    for(const u of [-7,7]){
      m.box(x+u,6,-1,4,9,h+12,brick);
      for(const z of [3,h-1,h+10])m.box(x+u,6,z,5,10,1.5,trim);
    }
    m.box(x,5,0,11,4,h+11,brick);
    for(const s of [-1,1])m.box(x+s*2.4,7,1,4.6,1,10,finish.wood+0x42352b);
    m.box(x,9,0,11,7,1.4,trim);
    m.box(x,8,11,12,5,1.5,trim);
    m.box(x,7.2,13,9,1,3.5,finish.glass+0x4c5c5c);
    for(let u=-4;u<=4;u+=2)m.box(x+u,7.8,13,.5,.5,3.5,steel);
    for(let i=0;i<3;i++){
      m.box(x,6,h+10+2*i,12-3*i,6,2,brick);
      m.box(x,6,h+12+2*i,13-3*i,7,.6,trim);
    }
    m.joint([x,7,h+5],[x,8,h+5],3.4,trim);
    m.joint([x,8,h+5],[x,8.4,h+5],2.65,flag);
  }else{
    const concrete=0x0e878b80;
    // Raise the existing stair block into an enclosed observation gallery.
    m.box(15,-8,h+6,11,17,8,concrete);
    m.box(15,-8,h+14,15,20,1.5,steel);
    m.box(15,-8,h+15,13,18,5,finish.glass+0x34484d);
    for(const a of [-6,0,6])m.box(15+a,1,h+15,.7,.7,5,steel);
    m.box(15,-8,h+20,16,21,1.3,concrete);
    m.joint([18,-9,h+21],[18,-9,h+32],.4,steel,.19);
    m.box(-9,10.1,h-3,15,1.2,2.5,flag);
    for(const u of [-17,-1])m.box(u,9,0,1.1,2,9,0xad9c52);
  }
  encodeMasonry(m,first);
}

// Cover the equipment bay on the right. Keep the muster lane and the
// weapons rack on the opposite side visible from the field camera.
function drillShelter(m,b,age,wood){
  const plot=publicPlot(b), industrial=age>=8;
  const post=industrial ? finish.steel+0x525752 : wood;
  const top=industrial ? 19 : 17, rise=industrial ? 2 : 4+plot;
  const left=b.level || b.improved ? 3 : 8-plot, right=26;
  for(const x of [left,right]){
    for(const y of [3,16]){
      const h=top+(y===3?rise:0);
      m.box(x,y,-1,1.2,1.2,h+1,post);
      m.box(x,y,0,2.2,2.2,2.5,finish.stone+0x847b69);
    }
    m.joint([x,3,top+rise],[x,16,top],1.2,post);
    m.joint([x,16,top-4],[x,12,top+rise*.3],.78,post);
  }
  m.box((left+right)/2,16,top-1,right-left+2,1.2,1.3,post);
  const roof=industrial ? finish.steel+0x697371 : age===4?0x0686543f:0x06595549;
  m.quad([left-1,2,top+rise+.4],[right+1,2,top+rise+.4],
    [right+1,17,top],[left-1,17,top],roof);
  for(let x=left+3;x<right;x+=4) m.joint([x,2,top+rise+.6],[x,17,top+.2],.4,post);
}

// Drum, clerestory and roof share the same spring line. The drum starts
// inside the roof so its windward side never floats above the pitch.
function sanctuaryRoof(m,b,age,top){
  const stone=0x0ec7bca6, iron=finish.steel+0x394348;
  const first=m.vertices.length;
  const rim=top+[0,0,0,0,0,0,12,17,14,15,7,6,5,5][age];
  const r=age>=11?12:10;
  const point=(a,r,z)=>[r*Math.cos(a),-8+r*Math.sin(a),z];
  const patina=age>=11?iron:finish.copper+(age===7?0x488179:age===9?0x577c73:0x6c7361);
  m.round(0,-8,top-1,r,rim-top+1,age>=11?0x0e979e99:stone,1,16);
  m.round(0,-8,rim-1,r+.92,1.24,patina,1,16);
  const lights=age>=11?16:8;
  for(let i=0;i<lights;i++){
    const a=i*2*Math.PI/lights, h=age>=10?3:5;
    const p=(s,u)=>point(a+s, r+.09, rim-1.5-h+u);
    const w=age>=11?.158:.14;
    m.quad(p(-w,0),p(w,0),p(w,h),p(-w,h),age>=8?finish.glass+0x37545a:0x332f29);
    m.joint(p(0,0),p(0,h),.23,patina);
    if(age<11) m.joint(p(-w,0),p(w,0),.48,stone);
  }
  if(age>=11){
    // Curved concrete fins, then a folded glass lantern and an open
    // tension ring. Each rib terminates on a joint in the glazing.
    const profile=age===11?[[12,0],[8,7],[6,14],[7,21],[10,27]]:
      age===12?[[12,0],[13,5],[8,13],[3,22]]:[[12,0],[14,7],[11,13],[7,17]];
    const n=age===11?12:16;
    for(let i=0;i<n;i++){
      const panel=(index,j)=>point(index*Math.PI*2/n,profile[j][0],rim+profile[j][1]);
      for(let j=1;j<profile.length;j++){
        const a=panel(i,j-1), c=panel(i+1,j);
        m.tri(a,panel(i+1,j-1),c,finish.glass+(i%2?0x356171:0x294956));
        m.tri(a,c,panel(i,j),finish.glass+0x52717a);
        m.joint(a,panel(i,j),age===11?1.13:.56,age===11?0x0ed6cebc:finish.steel+0xb7c5c1,.52);
        if(age===13) m.joint(a,c,.31,iron);
      }
      const end=profile.length-1;
      m.joint(panel(i,end),panel(i+1,end),.68,iron);
      if(age===13){
        const a=i*Math.PI*2/n, ring=u=>point(u,15,rim+22);
        m.joint(ring(a),ring(a+Math.PI*2/n),1.06,finish.steel+0xd0d6cb);
        if(i%2===0) m.joint(panel(i,end),ring(a),.44,iron);
      }
    }
    const [radius,height]=profile.at(-1);
    m.round(0,-8,rim+height-.64,radius,.45,finish.glass+0x233e49,1,n);
  }else{
    const height=age===10?6:age===6?14:age===8?9:12;
    const panels=age===8?12:16;
    const cap=age===6?0x06955738:age===8?0x0650565b:age===10?0x0eb9b8aa:patina;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/12, end=(i+1)*Math.PI/12;
      m.round(0,-8,rim+height*Math.sin(a),11*Math.cos(a),height*(Math.sin(end)-Math.sin(a)),
        cap,Math.cos(end)/Math.cos(a),panels);
    }
    const ribs=age===8?12:8+publicPlot(b)*2;
    for(let i=0;i<ribs;i++){
      const p=j=>point(i*2*Math.PI/ribs,11.14*Math.cos(j*Math.PI/12),rim+height*Math.sin(j*Math.PI/12));
      for(let j=0;j<6;j++) m.joint(p(j),p(j+1),.36,iron);
    }
    if(age===10) m.round(0,-8,rim+5,4,1.5,finish.glass+0x446267,.87,12);
    else{
      m.round(0,-8,rim+height-.55,2.53,4,0x344142,1,8);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        m.joint(point(a,2.58,rim+height),point(a,2.58,rim+height+3.5),.44,stone);
      }
      m.round(0,-8,rim+height+3.5,3.3,age===7?7:3,patina,.1,8);
    }
  }
  encodeMasonry(m,first);
}

function earlyDistrict(m,b,age,t,wood,flag,banner) {
  const bronze=age===2, high=b.improved || b.level>0;
  const metal=finish.steel+(age>=3 ? 0x8c8780 : bronze ? 0xb28a46 : 0xb66c43);
  const reed=finish.thatch+0xb08b56, clay=0xb76d44, stone=finish.stone+0x947962;
  const madder=finish.cloth+0x873e31, linen=finish.cloth+0xd6bd8c;
  function jar(x,y,z,r,color=clay) {
    m.round(x,y,z,r*.72,r*1.65,color,1.47,8);
    m.round(x,y,z+r*1.65,r*1.06,r*.64,color,.44,8);
    m.round(x,y,z+r*2.29,r*.55,r*.29,0x86472c,1,8);
    m.round(x,y,z+r*2.59,r*.38,.12,0x412d20,1,8);
  }
  function shelter(x,y,w,h) {
    if(age===9 && b.kind==="h" && !high) millHall(m,x,y,0,w,23,h,age,true,housePlot(m));
    else if(age>=6) merchantHall(m,age,x,y,0,w,23,h,wood,"hAYb".includes(b.kind));
    else if(age===5) feudalLodge(m,x,y,0,w,23,h,wood,b.kind==="Y" || b.kind==="b" && high);
    else if(age>=3) ancientHall(m,age,x,y,0,w,23,h,wood,b.kind==="Y" || b.kind==="A" && high);
    else if (bronze) earthHall(m,x,y,0,w,23,h,wood,0x87472f);
    else roundhouse(m,x,y,w*.41,h*.84,b.id??1);
  }
  function awning(x,y,w,d,h,tint) {
    for(const s of [-1,1]) {
      const u=x+s*(w/2-1);
      m.joint([u,y,0],[u,y,h+1],.82,wood);
      m.joint([u,y+d,0],[u,y+d,h-2],.75,wood);
      m.joint([u,y,h],[u,y+d,h-3],.6,wood);
    }
    for(let i=0;i<6;i++) {
      const a=x-w/2+w*i/6, c=a+w/6;
      const hem=u=>[u,y+d+1+.58*Math.sin(t*1.7+u*.29),h-6];
      const color=age<3 ? finish.thatch+(age===1?0x907246:0xb28e5b) :
        i%3===0 ? linen : age===3 ? finish.cloth+0x9b7056 : tint;
      if(age<3){
        m.joint([a,y,h+.71],[a,y+d+1,h-2.6],.38,wood);
        m.quad([a,y,h+.7],[c,y,h+.7],[c,y+d+1,h-2.6],[a,y+d+1,h-2.6],color);
        continue;
      }
      if((age===5 || age===6 || age===7) && b.kind==="y"){
        // The canvas dips between the back rail and the front rope.
        const fold=u=>[u,y+d*.53,h-1.9+.19*Math.cos(u*1.7)];
        m.quad([a,y,h+.7],[c,y,h+.7],fold(c),fold(a),color);
        m.quad(fold(a),fold(c),[c,y+d+1,h-2.6],[a,y+d+1,h-2.6],color);
        m.quad([a,y+d+1,h-2.6],hem(a),hem(c),[c,y+d+1,h-2.6],color);
        m.tri(hem(a),hem((a+c)/2).map((v,j)=>j===2?v-.85:v),hem(c),color);
        continue;
      }
      m.quad([a,y,h+.7],[c,y,h+.7],[c,y+d+1,h-2.6],[a,y+d+1,h-2.6],color);
      m.quad([a,y+d+1,h-2.6],hem(a),hem(c),[c,y+d+1,h-2.6],color);
    }
  }
  function shield(x,y,z,r) {
    if(age===5) {
      const outline=[[-.91,.91],[.91,.91],[.86,.03],[.6,-.59],[0,-1.24],[-.6,-.59],[-.86,.03]];
      const point=(i,f)=>[x+r*f*outline[i][0],y+1.35*(1-f),z+r*f*outline[i][1]];
      for(let i=0;i<outline.length;i++) {
        const j=(i+1)%outline.length;
        m.quad(point(i,1),point(j,1),point(j,.85),point(i,.85),metal);
        m.tri(point(i,.85),point(j,.85),point(i,0),i===0 ? linen : flag);
      }
      return;
    }
    const rim=(i,f)=>[x+r*f*Math.cos(i*Math.PI/6),y+(1-f)*1.26,z+r*f*Math.sin(i*Math.PI/6)];
    for(let i=0;i<12;i++) {
      m.quad(rim(i,1),rim(i,.81),rim(i+1,.81),rim(i+1,1),metal);
      m.tri(rim(i,.81),rim(i,0),rim(i+1,.81),i%6<3 ? flag : 0x6f4130);
    }
    m.joint([x,y+1,z],[x,y+2.16,z],r*.22,metal,.43);
  }
  switch(b.kind) {
    case "h":
      // Single-storey roof heights vary within the same housing tier.
      shelter(high ? -8 : -3,-5,high ? 35 : 29+housePlot(m)*2,high ? 21 : 15+housePlot(m)*1.5);
      if(high) {
        shelter(16,-3,20,15);
        m.joint([5,9,12],[20,9,12],.81,wood);
        for(const x of [6,19]) m.joint([x,9,0],[x,9,12],.72,wood);
      }
      if(!high && age>=3 && housePlot(m)===2) {
        // A covered side passage carries the eave out over a workbench.
        const frame=age>=10?metal:wood;
        for(const y of [-15,-5,5]){
          m.box(-28,y,0,1.3,1.3,11,frame);
          m.joint([-28,y,11],[-18,y,15],.75,frame);
          m.joint([-28,y,8],[-25,y,12],.52,frame);
        }
        m.box(-28,-5,10,1.4,22,1.3,frame);
        m.quad([-29,-17,11.3],[-18,-17,15.7],[-18,7,15.7],[-29,7,11.3],
          age>=10?0x566366:age===3?reed:age===4?0x068a4934:0x06535960);
        m.box(-24,-5,0,4,12,4,wood);
      }
      if(!high && age===9){
        if(housePlot(m)!==0){
          for(const side of [-1,1]) m.joint([-3+side*4,7,10],[-3+side*4,10,13],.49,wood);
          m.quad([-8,7,14],[2,7,14],[2,11,13],[-8,11,13],0x06445458);
        }
      }
      if(!high && age>=11 && housePlot(m)===0){
        // A shallow, glazed stair head set back from the street elevation.
        m.box(-5,-13,16.7,13,5,3.8,finish.steel+0x677174);
        m.box(-5,-10.4,17.6,11,.5,2,finish.glass+0x4a626b);
        m.box(-5,-13,20.5,14,6,.68,0x0ec7c4ae);
        for(const x of [-8,-5,-2]) m.box(x,-10,17.6,.45,.5,2,metal);
      }
      if(!high && age>=11 && housePlot(m)===1){
        // A roof terrace occupies the strip in front of the service housing.
        for(const x of [-14,-4,6]) m.box(x,4,18,1,1,6,metal);
        for(const z of [21,23]) m.box(-4,4,z,21,.6,.6,metal);
        m.box(-4,1,18,19,3,2.4,0xaaa99e);
        for(const x of [-11,-7,-3,1,4]) m.round(x,1,20,2,3,0x516641,.66,7);
      }
      if(age<9 && housePlot(m)!==2 && localMaterial(b.x,b.y)!=="timber")
        for(let i=0;i<3;i++) jar(8+i*4.7,15+i%2,0,1.7+.32*i);
      banner(age>=11 ? 27 : 23,age>=11 ? 15 : 8,28);
      return;
    case "b":
      if(age===5){
        const first=m.vertices.length;
        settlementShell(m,"barracks",(x,y,z)=>[-9+(x+9)*(high?1.08:.91),y,z+(high?5:0)*clamp((z-2)/8,0,1)],
          c=>high && c===0x0bd8c6a9?0x0cb3a692:c);
        encodeMasonry(m,first);
      }else shelter(-9,-8,age>=11 ? 42 : high ? 39 : 32,high ? 22 : 17);
      if(age>=5 && age<=9){
        const z=(high?22:17)+(age===5?23:15);
        for(const x of high?[-22,4]:[-21]){
          m.box(x,-10,16,4,5,z-16,age<=6?finish.stone+0x897969:0x0d844633);
          m.box(x,-10,z,5,6,1.4,finish.stone+0xb3a488);
          for(const y of [-11,-9])m.round(x,y,z+1.4,1,3,0x703924);
        }
      }
      if(age>=5)musterEntrance(m,age,high,wood,flag);
      if(age>=4) drillShelter(m,b,age,wood);
      if(age>=11) {
        // A recessed muster court separates the dormitory from the drill line.
        m.box(-2,13,-.6,52,19,1,finish.stone+0x807d72);
        for (const y of [10,15,20]) m.box(-5,y,.42,18,.48,.17,0xcac1aa);
        // Covered muster gallery with a projecting end stair.
        const top=high ? 22 : 17;
        for(const x of [-23,-10,3]) m.box(x,8,0,1,1,top-3,metal);
        m.box(-10,6,top-3,30,7,1.3,0x858a7e);
        m.box(15,-8,0,10,16,top+6,0x0e797f76);
        for(let z=6;z<top+5;z+=6) m.box(15,0,z,7,1,2,0x263334);
      }
      if(age>=9) {
        for(const x of [-25,-14]) m.box(x,14,0,1.3,3,10,metal);
        m.box(-19.5,14,8,13,1.4,1.3,metal);
        for(let i=0;i<5;i++) {
          const x=-24+i*2.2;
          const stock=age>=11?finish.steel+0x364040:wood;
          m.joint([x,17,0],[x,14,8],1.1,stock,.61);
          m.joint([x,14,8],[x,11,age>=11?13:16],.49,metal);
          if(age>=11) m.box(x,14,6,1.36,2.46,3.5,stock);
        }
        for(const x of high ? [8,16,24] : [12,21]) {
          m.box(x,10,0,1.2,2,14,age>=11?metal:wood);
          if(age>=11 && !b.marksmen){
            m.band(x,11,6,5,2,7,0x394341,1.24,6);
            m.round(x,11,13,1.63,3,0x394341,1,7);
            m.box(x,12.2,9,2.6,.33,2,0xd0c7ad);
          }else if(b.marksmen) {
            m.box(x,11,6,7,1,9,0xd7ceae);
            m.box(x,11.6,8,4,.5,5,0x38372d);
            m.box(x,12,10,1.6,.5,1.5,madder);
          } else {
            m.joint([x-3,11,12],[x+3,11,12],1.6,reed);
            m.round(x,11,6,2.4,8,reed,.86,8);
            m.round(x,11,14,1.53,3,reed,.9,8);
          }
        }
        if(high) awning(17,-13,19,14,20,finish.cloth+0x646448);
        banner(-25,8,38);
        return;
      }
      if(high) awning(15,-17,19,19,20,madder);
      for(const x of [-26,-14]) m.joint([x,14,0],[x,14,11],.94,wood);
      m.joint([-27,14,9],[-13,14,9],.86,wood);
      for(let i=0;i<6;i++) {
        const x=-26+i*2.1;
        if(high && b.marksmen) {
          m.joint([x,14,9],[x+1,15,4],.25,linen);
          m.joint([x+2,14,9],[x+1,15,4],.25,linen);
          m.round(x+1,15,3.5,.89,1.4,0x65412e,.78,6);
          boulder(m,x,18+i%2,0,1.6,0x756c58);
          continue;
        }
        m.joint([x,17,0],[x+2,13,19],.55,wood);
        m.joint([x+2,13,19],[x+2.34,12.4,23],1.15,metal,.08);
      }
      for(const x of high ? [7,16,25] : [11,21]) {
        m.joint([x,10,0],[x,10,15],1.03,wood);
        if(high && b.marksmen) {
          m.joint([x,10,10],[x,12,10],4.4,reed);
          m.joint([x,12,10],[x,12.4,10],2.6,madder);
          m.joint([x,12.4,10],[x,12.7,10],1,linen);
        } else shield(x,11,8,4.7);
      }
      banner(-25,age>=5 ? 8 : 4,high ? 42 : 33);
      return;
    case "m": {
      // An axial staircase leads to the sanctuary between two offering stands.
      const first=m.vertices.length;
      const steps=age>=3 ? (high ? 4 : 2) : bronze ? (high ? 6 : 4) : (high ? 3 : 1);
      for(let i=0;i<steps;i++)
        m.box(0,-5,i*2.4,55-i*3,40-i*2,2.46,age>=5 ? (i%2 ? 0x0ca29987 : 0x0c857c6e) : i%2 ? 0xb5875e : stone);
      const z=steps*2.4;
      for(let i=0;i<steps*2;i++) m.box(0,16-steps+(2*steps-i-.5)*1.65,0,13,1.88,1.2*(i+1),age>=5 ? 0x0ebbb09e : 0xc19e73);
      if(age>=6) {
        encodeMasonry(m,first);
        const h=high ? 27 : 20;
        merchantHall(m,age,0,-8,z,high ? 40 : 34,23,h,wood,true);
        sanctuaryRoof(m,b,age,z+h);
      } else if(age===5) {
        encodeMasonry(m,first);
        const towerStart=m.vertices.length, rise=high?5:0;
        const tip=publicPlot(b)*2+(high?5:0);
        settlementShell(m,"temple",(x,y,h)=>[x,y,z+h+rise*clamp((h-6)/14,0,1)+tip*clamp((h-42)/20,0,1)]);
        encodeMasonry(m,towerStart);
        const top=z+rise, bell=finish.steel+0x9c7845;
        m.round(-16,-4,top+33,3.5,1,bell,.85,10);
        m.round(-16,-4,top+34,3,5,bell,.48,10);
        m.round(-16,-4,top+31.5,.85,2,metal);
        m.round(-16,-4,top+61+tip,.8,4,bell,.14,7);
        if(high) for(const x of [-6,6,18])
          m.band(x,4,top+21,3,4,6,0x0ecdbfa4,.1,4);
      } else if(age>=3) ancientHall(m,age,0,-10,z,high ? 39 : 31,21,high ? 28 : 21,wood,true);
      else if(bronze) earthHall(m,0,-7,z,high ? 37 : 32,22,high ? 25 : 19,wood,0x8c3e29);
      else {
        m.box(0,-7,z,32,21,14,0x9d714d);
        m.box(0,3.6,z,9,1,12,0x35221b);
        m.roof(0,-7,z+14,39,27,high ? 16 : 11,reed);
      }
      for(const s of [-1,1]) {
        if(age===1){
          m.joint([s*12,4,z],[s*12,4,z+14],1.14,wood);
          m.joint([s*12,4,z+10],[s*7,4,z+14],.7,wood);
          m.box(s*9,4,z+12,3,.56,3,madder);
        }else if(age===3){
          const eave=z+(high?28:21);
          m.joint([s*6,8.52,eave+3],[0,8.52,eave+10.7],.62,wood);
          m.joint([s*14,8.52,eave+3],[s*6,8.52,eave+7],.52,wood);
        }else if(age===4){
          const top=z+(high?28:21);
          for(let i=0;i<4;i++){
            const u=s*(2.2+4.2*i);
            m.box(u,8.52,top+.3,1.55,.62,1.94,0x0cb8a588);
          }
          m.round(s*17,8,top+3,1.05,2,0xb4733d,.34,7);
        }
        if(bronze) {
          const h=high ? 25 : 19;
          m.round(s*7,6,z,1.48,h,0x944029,.79,8);
          for(const u of [0,h-3]) m.round(s*7,6,z+u,1.76,2,metal,1,8);
          m.box(s*5,6,z+h-1,10,4,2,madder);
        }
        const x=s*16;
        m.band(x,17,0,7,7,7,stone,.68,6);
        m.round(x,17,7,3.48,2,metal,1.27,8);
        if(!b.offline) for(let i=0;i<3;i++) m.round(x+1.61*Math.sin(i*2),17+1.61*Math.cos(i*2),9,1.27,
          3.74+1.06*Math.sin(5*t+i+s),0xff9d32,.05,6);
        if(high && !b.offline) m.vents?.push([...m.point([x,17,12]),b.x,b.y,"hearth"]);
      }
      banner(age>=3 ? 23 : -24,14,z+40);
      return;
    }
    case "A":
    case "Y": {
      const heroes=b.kind==="Y";
      if(age===5){
        if(heroes){
          // Recessed processional stair between the two standards.
          for(let i=0;i<4;i++)m.box(0,20-i*2,0,15,2,1+i,stone);
          for(const x of [-10,10]){
            m.box(x,4,0,3,3,17,wood);
            m.joint([x,4,11],[x*.4,4,17],.9,wood);
          }
          m.box(0,4,17,24,3,2,wood);
          m.roof(0,2,19,26,12,8,finish.slate+0x494f5b);
          shield(0,6,17,4);
        }else{
          // Open-sided council canopy with clear approaches at either end.
          for(const x of [-9,9])for(const y of [6,21]){
            m.box(x,y,0,1.3,1.3,15,wood);
            m.joint([x,y,10],[x*.48,y,15],.64,wood);
          }
          for(const y of [6,21])m.box(0,y,14,20,1.4,1,wood);
          for(const q of [-1,1]){
            const x=q*11;
            m.quad([0,4,19],[x,4,15],[x,23,15],[0,23,19],q<0?0x907749:0xb39968);
            for(const y of [6,21])m.joint([0,y,19],[x,y,15],.57,wood);
          }
          m.box(0,13.5,19,1,20,1,wood);
        }
      }
      shelter(0,-11,heroes ? 36 : high ? 40 : 29,heroes ? 23 : 18);
      if(age>=11) {
        if(heroes) {
          // Memorial fins flank the honor court.
          for(const s of [-1,1]) {
            m.band(22*s,-9,0,6,12,34,0x0ec2bca9,.52);
            m.box(22*s,-5,23,1,2,9,0xb18853);
          }
        } else {
          m.round(0,-11,19,10,8,0x45575b,.76,12);
          m.round(0,-11,27,8,2,0xb9bfbc,1,12);
        }
      }
      for(const s of [-1,1]) {
        if(heroes) {
          const x=21*s;
          m.band(x,11,0,9,10,4,stone,.77);
          m.band(x,11,4,5,6,21,age>=2 ? stone : wood,.79);
          m.box(x,14,10,5,.7,12,flag);
          shield(x,15,16,4);
          m.joint([x,11,25],[x,11,31],2.26,metal,.08);
        } else {
          for(let i=0;i<(high ? 3 : 2);i++) {
            const x=(10+6*i)*s;
            m.joint([x,7,2],[x,21,2],2.17,wood);
          }
        }
      }
      if(heroes) {
        m.box(0,14,0,16,8,4,stone);
        for(const x of [-4,4]) jar(x,14,4,2.35,metal);
      } else {
        m.round(0,14,0,5,4,wood,1,10);
        m.round(0,14,4,7,1.4,0xb78a59,1,10);
        for(let i=0;i<3;i++) m.box(-4+i*3.5,14,5.4,2.8,4,.65,clay);
      }
      if(age>=5) banner(24,3,41);
      else banner(-24,-6,35);
      return;
    }
    case "l":
      if(age===5){
        const first=m.vertices.length;
        settlementShell(m,"depot",(x,y,z)=>[x,y,z+(high?5:0)*clamp((z-2)/8,0,1)]);
        encodeMasonry(m,first);
        m.joint([-11,16,high?24:19],[-11,16,8],.32,0xb89a69);
        m.round(-11,16,4,2.1,4,linen,.55,8);
        m.round(-11,16,3,1.6,1,linen,1.31,8);
      }else shelter(-11,-7,high ? 35 : 29,high ? 23 : 17);
      if(age>=9) {
        for(const x of high ? [10,23] : [15]) {
          m.round(x,-6,0,6.3,23,metal,1,12);
          m.round(x,-6,23,6.8,4,0x474e4f,.15,12);
          for(const z of [3,12,21]) m.round(x,-6,z,6.5,.7,0x43443c,1,12);
          // A ladder clings to the silo. The discharge pipe turns toward the loading bays.
          for(const q of [-1,1])m.box(x+q*1.6,.68,1,.48,.6,23,metal);
          for(let z=2;z<24;z+=3)m.box(x,.83,z,3.53,.56,.47,metal);
          m.joint([x+4,-2,16],[x+4,5,11],1.32,metal);
          m.joint([x+4,5,11],[x+4,5,8],1.29,metal,1.83);
        }
        if(age>=10){
          const h=age===10?13:16;
          for(const x of [0,28]){
            m.box(x,9,0,1,1,h,metal);
            m.joint([x,9,h-5],[x,16,h],.62,metal);
          }
          m.box(14,12,h,31,14,1.4,metal);
          if(age>=12)for(let i=0;i<4;i++)m.box(3.5+7*i,12,h+1.4,6.72,12,.6,finish.glass+0x344f5d);
        }
        for(const x of [-22,4,14,24]) {
          m.box(x,14,0,8,8,7,wood);
          for(const u of [-2,2]) m.box(x+u,14,0,.6,8.3,7.3,metal);
        }
        banner(-24,7,36);
        return;
      }
      for(const x of high ? [8,21] : [14]) {
        m.round(x,-6,0,6.5,14,0xc59462,.92,10);
        m.round(x,-6,14,7.47,7,reed,.17,10);
        for(const z of [4,11]) m.round(x,-6,z,6.52,.71,wood,1,10);
      }
      if(high) awning(11,6,28,12,17,linen);
      for(const x of [-21,-2,6,14,22]) jar(x,14,0,3.32,x<0 ? 0x99643d : clay);
      if(age===5) banner(-26,7,high?39:34);
      else banner(-23,7,32);
      return;
    case "y":
      if(age>=6) merchantHall(m,age,0,-17,0,high ? 51 : 39,15,high ? 26 : 18,wood);
      else if(age===5){
        const first=m.vertices.length;
        settlementShell(m,"market",(x,y,z)=>[x*(high?1.2:1),y,z+(high?5:0)*clamp((z-2)/8,0,1)]);
        encodeMasonry(m,first);
      }
      else if(age>=3) ancientHall(m,age,0,-17,0,high ? 46 : 35,13,high ? 22 : 16,wood);
      else if(bronze) earthHall(m,0,-17,0,high ? 43 : 31,13,16,wood,0x834630);
      else if(high) roundhouse(m,0,-14,10,10,b.id??2);
      for(const s of [-1,1]) {
        const x=19*s;
        if(age===8 || age===9){
          // Cast-iron market sheds with a continuous glazed ridge light.
          const h=high?21:17;
          for(const u of [x-10,x+10]){
            for(const v of [-4,15])m.round(u,v,0,.7,h,metal,1,6);
            m.joint([u,15,h-5],[x,15,h+2],.54,metal);
          }
          m.roof(x,5,h,23,22,age===9?6:4,age===9?0x06535f64:0x0674503b);
          if(age===9){
            m.box(x,5,h+4,19,5,4,finish.glass+0x537375);
            for(let j=-2;j<=2;j++)m.box(x+j*4.5,5,h+4,.62,5.5,4,metal);
            m.box(x,5,h+8,21,6,.87,metal);
          }
          m.box(x,16,h-1,22,1,2,flag);
        }else if(age>=10) {
          const top=high ? 21 : 17;
          for(const u of [x-9,x+9]) m.box(u,1,0,1,9,top,metal);
          m.box(x,5,top,23,22,1.4,0xc7d1cc);
          m.box(x,16,top-2,23,1.2,2,flag);
          if(age>=12){
            for(let j=-1;j<=1;j++)m.box(x+j*7,5,top+1.4,6.5,17,.5,finish.glass+0x314553);
            for(const q of [-1,1])m.joint([x+q*9,4,top-7],[x+q*9,15,top],.71,metal);
            if(age===13)for(let i=0;i<4;i++)m.box(x,-3+i*5,top+2,24,.68,1.65,0xc6cecb);
          }else if(age===11)m.box(x,5,top+1.4,18,6,2,0x849393);
        } else awning(x,-5,22,18,high ? 23 : 19,s<0 ? madder : finish.cloth+0x466a68);
        m.box(x,12,0,19,7,5,age>=10?metal:wood);
        for(let i=-1;i<=1;i++) {
          const u=x+i*6, produce=[0x953e24,0xd5ab53,0x63773d][i+1];
          if(age>=9){
            m.box(u,12,5,5.6,5.8,2.8,age>=11?0x496163:wood);
            m.box(u,12,7.8,4.8,4.9,.5,produce);
            m.box(u,15,6,2.7,.25,.54,0x362e24);
            if(age>=11) m.box(u,15.2,4,4.6,.46,1.4,finish.glass+0x427276);
          }else{
            m.round(u,12,5,2.32,3,0x986032,1.19,8);
            if(age>=3){
              m.round(u,12,7.5,2.84,.58,wood,1,8);
              for(const a of [0,2.1,4.2]) m.round(u+1.28*Math.cos(a),12+1.28*Math.sin(a),8,1.14,1.36,produce,.65,5);
              m.round(u,12,9,1.05,1.14,produce,.56,5);
            }else m.round(u,12,8,2.64,2,produce,.42,7);
          }
        }
      }
      if(age>=4 && age<11){
        // A covered cross aisle joins the stalls behind the scales.
        const h=(high?23:19)+publicPlot(b);
        const frame=age>=8?metal:wood;
        for(const x of [-8,8]){
          m.box(x,3,0,1.35,1.35,h,frame);
          m.joint([x,3,h-5],[x*.46,3,h],.83,frame);
        }
        m.box(0,3,h-1,19,1.4,1.4,frame);
        m.roof(0,-2,h,20,13,age>=8?3:6,age>=8?finish.steel+0x5b686c:0x066c5745);
      }
      if(age>=10){
        // A platform scale replaces the hanging balance.
        m.box(0,10,0,11,9,1.2,metal);
        m.box(0,10,1.2,10,8,.6,0x85867a);
        m.box(-4,7,1.8,1,1,10,metal);
        m.box(-4,7,11,6,2,4,metal);
        m.box(-4,8.1,12,4.6,.35,2,b.offline?0x273436:age<11?0xded3b4:0x83b8ad);
        // A parcel rolls from the back counter onto the platform and pauses
        // for weighing. The gauge follows the load and freezes with the yard.
        for(let j=0;j<6;j++) m.joint([-3,5-j*1.4,1.3],[3,5-j*1.4,1.3],.83,metal);
        for(const x of [-3,3]) m.box(x,1.7,0,.55,9,1.5,metal);
        const load=clamp(.5-.72*Math.cos(t*1.32+b.id*.47),0,1);
        const travel=load*load*(3-2*load), v=.6+9.4*travel;
        m.box(0,v,1.8,5.4,4.8,3.6,0xa4794e);
        m.box(0,v,5.4,5.5,.66,.13,0xddc7a0);
        if(!b.offline) m.box(-6+4*travel,8.38,12.15,.37,.21,1.7,0x502b20);
      }else{
        m.joint([0,9,0],[0,9,14],.94,wood);
        for(const s of [-1,1]) {
          const z=13+s*.67*Math.sin(t*1.4);
          m.joint([0,9,13],[s*5,9,z],.52,metal);
          for(const d of [-1,1]) m.joint([s*5,9,z],[s*5+d*2,9,z-5],.18,0xaa804f);
          m.round(s*5,9,z-6,1.15,1,metal,2,8);
        }
      }
      if(high) for(const x of [-7,0,7]) {
        if(age>=11) m.box(x,21,0,6,5,4,0x977045);
        else jar(x,21,0,2.6);
      }
      banner(-29,0,34);
      return;
    case "4":
    case "5": {
      shelter(-14,-9,24,14);
      extractionYard(m,b,age,high,t,wood);
      banner(-24,5,30);
    }
  }
}

// Iron halls carry a steep roof on visible posts over a rubble plinth.
// Classical halls use a shallower tiled roof and a dressed stone porch.
function ancientHall(m,age,x,y,z,w,d,h,wood,monument=false) {
  if(!classicBuildings && age===3) ironHallDetails(m,x,y,z,w,d,h);
  if(!classicBuildings && age===4) middleRoof(m,4,x,y,z,w,d,h,monument);
  const marble=age===4, stone=finish.stone+(marble ? 0xd6c5a6 : 0x857668);
  const plaster=marble ? 0xdec69a : 0xb69772, front=y+d/2, top=z+h;
  if(w>=22 && d>=13){
    for(const q of [-1,1]){
      const u=x+q*(w/2+.82);
      if(marble){
        m.box(u,y,z+3,1.36,d+1,1.42,stone);
        for(let v=-d*.41;v<d*.46;v+=4)m.box(u,y+v,top-2,1.84,1.5,1.6,stone);
      }else{
        for(const edge of [-1,1])m.joint([u,y+edge*d*.41,z+3],[u,y-edge*d*.41,top-1],.65,wood);
      }
    }
  }
  const rise=marble ? d*.31 : d*.56;
  const roof=marble ? finish.slate+0x894630 : finish.thatch+0x90714c;
  m.box(x,y,z-.8,w+2,d+2,4.8,stone);
  m.box(x,y,z+4,w,d,h-4,plaster);
  for(const s of [-1,1]) {
    const edge=x+s*(w/2-.84);
    m.box(edge,y,z+3,1.9,d+1,h-3,marble ? stone : wood);
    m.box(x+s*4,front+.6,z+1,1.22,1.74,11,wood);
    if(w>=26) {
      const u=x+s*w*.32;
      m.box(u,front,z+7,3.7,1,5,0x332820);
      m.box(u,front+.7,z+6,5,2,1,stone);
      if(!marble) m.joint([edge,front+1,top],[edge-s*5,front+1,top-5],.69,wood);
    }
    if(!marble) m.joint([x-w/2-1,y+s*d*.42,z+4],[x-w/2-1,y+s*d*.42,top],.9,wood);
  }
  m.box(x,front,z+1,7,1.5,10,0x32241c);
  m.box(x,front+1,z+11,10,2,1.5,wood);
  m.box(x,front+2,z,10,4,1.1,stone);
  m.box(x,y,top-1.5,w+2,d+2,1.6,marble ? 0x944635 : wood);
  if(marble && monument) {
    // One continuous gable from the porch to the rear wall.
    const frontEdge=front+8.5, rear=y-d/2-2, eave=top+3;
    const ridge=[x,frontEdge,eave+rise], back=[x,rear,eave+rise];
    for(const s of [-1,1]) {
      const u=x+s*(w/2+3), a=[u,frontEdge,eave], b=[u,rear,eave];
      if(s<0) m.quad(ridge,a,b,back,roof);
      else m.quad(a,ridge,back,b,roof);
      m.box(u-s*2,y,top-1,2,d+2,4,stone);
      for(let i=0;i<9;i++) {
        const t=i/9, edge=p=>[p[0],p[1],p[2]+.2];
        m.joint(edge([u,frontEdge-t*(frontEdge-rear),eave]),
          edge([x,frontEdge-t*(frontEdge-rear),eave+rise]),.38,0xbc714d);
      }
    }
    m.tri([x-w/2-3,rear,eave],[x+w/2+3,rear,eave],back,plaster);
    m.box(x,y,top,w,d,3,stone);
  } else {
    m.roof(x,y,top,w+4,d+4,rise,roof);
    m.joint([x-w*.43,y,top+rise],[x+w*.43,y,top+rise],.93,marble ? 0xb0603a : wood);
  }
  if(!monument) return;
  const span=w/2+1, depth=front+6;
  m.box(x,front+3,z,w+5,8,1.3,stone);
  for(const s of [-1,1]) for(const offset of [6,span-2]) {
    const u=x+s*offset;
    m.box(u,depth,z+1,4.4,4.4,2,stone);
    m.round(u,depth,z+3,1.68,h-5,marble ? stone : wood,.77,10);
    m.box(u,depth,top-2,4,4,2,stone);
  }
  m.box(x,depth,top,w+6,5,2.2,marble ? stone : wood);
  m.box(x,depth,top+2,w+6,5,1.2,0x863527);
  const peak=[x,depth+2.5,top+3+rise*(marble ? 1 : .68)];
  const left=[x-span-2,depth+2.5,top+3], right=[x+span+2,depth+2.5,top+3];
  m.tri(right,left,peak,plaster);
  for(const end of [left,right]) {
    const back=p=>[p[0],p[1]-9,p[2]];
    if(!marble) {
      if(end===left) m.quad(peak,back(peak),back(end),end,roof);
      else m.quad(end,back(end),back(peak),peak,roof);
    }
    m.joint(end,peak,1,marble ? stone : wood);
  }
}

function ancientCenter(m,b,age,wood,flag,banner) {
  const high=b.level>1, marble=age===4;
  const stone=finish.stone+(marble ? 0xc9b493 : 0x877463);
  const h=high ? 26 : b.level ? 23 : 20;
  ancientHall(m,age,0,-12,0,40,22,h,wood,true);
  for(const s of [-1,1]) {
    const x=25*s;
    if(marble) {
      for(const y of [-6,3,12,21]) {
        m.box(x,y,0,5,5,2,stone);
        m.round(x,y,2,1.86,13,stone,.79,10);
        m.box(x,y,15,4.5,4.5,2,stone);
      }
      m.box(x,7,17,9,34,2,stone);
      m.roof(x,7,19,11,36,4,finish.slate+0x88462f);
    } else {
      for(let i=0;i<12;i++) {
        const y=-7+2.6*i, height=10+i%3;
        m.round(x,y,0,1.44,height,wood,1,6);
        m.round(x,y,height,1.44,3,wood,.08,6);
      }
      m.box(x,7,6,3.6,31,1.34,wood);
    }
    if(high) {
      m.band(x,18,0,13,13,19,stone,.87);
      m.box(x,18,19,13,13,2,wood);
      for(const a of [-4,4]) for(const d of [-4,4]) m.box(x+a,18+d,21,1.6,1.6,8,wood);
      m.roof(x,18,29,16,16,7,marble ? finish.slate+0x88462f : finish.thatch+0x997a52);
      m.box(x,24,10,5,1,10,flag);
    }
    m.box(s*15,21,0,10,4,6,stone);
    if(marble){
      m.box(s*15,21,6,11,5,1.2,stone);
      m.round(s*15,21,7.2,2.5,4,0x996145,.71,8);
      m.round(s*15,21,11.2,2.1,1.1,finish.copper+0x547969,1.3,8);
    }else{
      for(const z of [4,9]) m.joint([x,-7,z],[x,21,z],.55,wood);
      m.joint([x,21,0],[x,21,13],1.3,wood);
      m.joint([x,21,12],[s*15,21,6],.92,wood);
    }
  }
  banner(17,23,high ? 45 : 35);
}

// Framed bays and slate gables share the keep's material scale.
function feudalLodge(m,x,y,z,w,d,h,wood,stoneWall=false) {
  if(!classicBuildings) middleRoof(m,5,x,y,z,w,d,h);
  const first=m.vertices.length, front=y+d/2, top=z+h;
  const base=0x0c897d6e, trim=0x0ecdc0a6, slate=0x065a6571;
  const rise=d*.64, left=x-w/2, right=x+w/2;
  m.box(x,y,z-2,w+2,d+2,6,base);
  m.box(x,y,z+4,w,d,h-4,stoneWall ? 0x0ca69e8e : 0x0ebda989);
  m.box(x,y,z+3,w+1.3,d+1.3,1.3,stoneWall ? trim : wood);
  for(const s of [-1,1]) {
    const u=x+s*(w/2-.6);
    for(const v of [y-d/2,y+d/2]) m.box(u,v,z+2,2,2,h-2,stoneWall ? base : wood);
    if(!stoneWall) {
      m.box(u,y,top-1,2,d,1.3,wood);
      for(const sign of [-1,1])
        m.joint([x+s*w/2,y+sign*d*.43,top-1],[x+s*w/2,y+sign*2,z+4],.72,wood);
    }
    m.box(x+s*4.2,front+.7,z+1,1.4,2,11,stoneWall ? trim : wood);
    if(w>24) {
      const a=x+s*w*.31;
      m.box(a,front,z+7,4,1.3,5,0x28231d);
      m.box(a,front+1,z+6,5.6,2,1,trim);
      m.box(a,front+.8,z+7,.44,.8,5,wood);
      if(!stoneWall) m.joint([u,front+.7,top],[u-s*5,front+.7,top-5],.71,wood);
    }
    const edge=x+s*w/2;
    m.tri([edge,y+s*d/2,top],[edge,y-s*d/2,top],[edge,y,top+rise],0xb6a184);
    m.box(edge,y,top,1.4,1.4,rise,wood);
    m.box(edge,y,z+6,1,4,5,0x372d23);
    m.box(edge,y,z+5,2,5,1,trim);
    const a=y+s*(d/2+2);
    const ridge=u=>[u,y,top+rise], eave=u=>[u,a,top];
    const l=left-2,r=right+2;
    if(s>0) m.quad(eave(r),eave(l),ridge(l),ridge(r),slate);
    else m.quad(eave(l),eave(r),ridge(r),ridge(l),slate);
    for(const u of [l,r]) m.joint(eave(u),ridge(u),.89,wood);
    m.box(x,a,top-1,w+4,1.2,1.2,wood);
  }
  m.box(x,y,top+rise-.5,w+5,1.6,1.3,wood);
  m.box(x,front,z+1,8,1.6,10,0x42291b);
  m.box(x,front+.9,z+11,10,2,1.6,stoneWall ? trim : wood);
  for(const u of [3,9]) m.box(x,front+1,z+u,7,.6,.65,0x292728);
  m.box(x,front+2,z,11,4,1.3,base);
  encodeMasonry(m,first);
}

// The Cooperative assembles goods under cover without a smelting hearth.
function assemblyBench(m,age,wood){
  const frame=age>=8?ironTint:wood;
  for(const x of [-25,-6])for(const y of [10,21])m.box(x,y,0,1.6,1.6,16,frame);
  m.box(-15.5,15,6,21,11,1.4,wood);
  for(let i=0;i<3;i++){
    const x=-22+i*6.5;
    m.box(x,15,7.4,5,7,4,0xb18b57);
    m.box(x,15,11.4,.83,7,.28,frame);
  }
  m.roof(-15.5,15,16,24,16,4,age>=8?finish.steel+0x527477:finish.cloth+0xb49969);
}

function feudalForge(m,b,t,wood) {
  const first=m.vertices.length, iron=finish.steel+0x464342;
  // Keep the workshop doorway and projecting side bench accessible.
  m.box(-17,17,0,15,10,5,0x0c847769);
  for(const s of [-1,1]) m.box(-17+s*6,17,5,3,10,8,0x0d955b43);
  m.box(-17,13,5,10,2,8,0x0d8e5840);
  m.band(-17,17,13,16,11,10,0x0d9b6046,.41);
  m.box(-17,17,23,6,5,12,0x0d945b42);
  m.box(-17,17,35,8,7,1.5,0x0ec8b99e);
  m.box(-17,17,36.5,5,4,.25,0x241d18);
  encodeMasonry(m,first);
  m.box(-17,18,5,9,6,.7,b.producing && !b.offline ? 0xb33316 : 0x302927);
  if(b.producing && !b.offline) {
    for(let i=0;i<4;i++) m.round(-20+2*i,19,5.7,1.36,3+1.6*Math.sin(t*6+i*2),0xff9429,.09,6);
    m.vents?.push([...m.point([-17,17,37]),b.x,b.y,"smoker"]);
  }
  m.round(12,20,0,3.8,6,wood,.91,9);
  m.band(12,20,6,6,4,2,iron,.68);
  m.box(12,20,8,8,4,1.8,iron);
  m.joint([8,20,9],[4,20,9],1.12,iron,.18);
  m.joint([11,19,10.5],[16,22,10.5],.52,wood);
  m.box(11,19,9.8,1.8,4,1.6,iron);
}

// Lime render and low tile roofs give way to brick warehouses with
// stepped gables. The same window and string courses tie the yards together.
function merchantHall(m,age,x,y,z,w,d,h,wood,domestic=false) {
  if(!classicBuildings && (age===6 || age===7)) middleRoof(m,age,x,y,z,w,d,h);
  if(age>=8) return millHall(m,x,y,z,w,d,h,age,domestic);
  const start=m.vertices.length, sail=age===7, front=y+d/2, top=z+h;
  const wall=sail ? 0x0d995b45 : 0x0ed5b987, trim=0x0ed7c9ac;
  const slate=0x06525d66, rise=d*(sail ? .58 : .34);
  if(w>=23 && d>=12){
    if(sail){
      // A loft hoist projects beyond the gable over the side lane.
      const u=x-w/2;
      m.box(u-2,y,top+3,9,1.15,1.14,wood);
      m.joint([u,y,top-1],[u-5,y,top+3],.62,wood);
      m.joint([u-6,y,top+3],[u-6,y,top-4],.27,0x63442d);
      m.joint([u-6,y-.67,top-4],[u-6,y+.67,top-4],1.09,wood);
    }else{
      for(const q of [-1,1]){
        const u=x+q*(w/2+.91);
        m.box(u,y,top-2,1.55,d+2,1.18,trim);
        for(let j=-1;j<=1;j++)m.box(u,y+d*j*.34,top-3.52,1.35,1.53,1.57,trim);
      }
    }
  }
  m.box(x,y,z-1,w+2,d+2,5,0x0c8b8272);
  m.box(x,y,z+4,w,d,h-4,wall);
  for(const a of [z+3,top-1]) m.box(x,y,a,w+2,d+2,1.3,trim);
  if(h>21) m.box(x,y,z+14,w+1,d+1,1,trim);
  for(const s of [-1,1]) {
    const u=x+s*(w/2-.6);
    for(const v of [y-d/2,front])
      for(let i=4;i<h-1;i+=3) m.box(u,v,z+i,i%2 ? 2.3 : 3,1.8,2.85,trim);
    m.box(x+s*4,front+.7,z+1,1.4,2,10,trim);
    if(sail) {
      for(let i=-3;i<=3;i++) {
        const a=y+i*d/7, height=rise*(4-Math.abs(i))/4;
        m.box(u,a,top,2,d/7+.1,height,wall);
        m.box(u,a,top+height,2.5,d/7+.4,1,trim);
      }
    }
  }
  m.box(x,front,z+1,7,1.4,10,0x423022);
  m.box(x,front+1,z+11,10,2,1.5,trim);
  m.box(x,front+2,z,10,4,1.2,0x0ca49882);
  for(const a of h>21 ? [7,16] : [6]) {
    const n=Math.max(1,Math.floor((w-10)/14));
    for(let i=-n;i<=n;i++) {
      if(!i && a<12) continue;
      const u=x+i*(w/2-5)/n;
      m.box(u,front,z+a,3.6,1.2,5,0x2d3334);
      m.box(u,front+.8,z+a,.46,.6,5,wood);
      m.box(u,front+.8,z+a-1,5,1.6,.92,trim);
      if(sail) m.box(u,front+.9,z+a+3,3.7,.46,.46,trim);
    }
    m.box(x-w/2,y,z+a,1.2,3.5,5,0x302b25);
    m.box(x-w/2,y,z+a-1,2,5,.92,trim);
  }
  if(sail) {
    for(const s of [-1,1]) {
      const edge=y+s*(d/2+1), a=x+s*(w/2-1), b=x-s*(w/2-1);
      m.quad([a,edge,top],[b,edge,top],[b,y,top+rise],[a,y,top+rise],slate);
    }
  } else m.roof(x,y,top,w+4,d+4,rise,0x06994932);
  m.box(x,y,top+rise-.55,sail ? w : w*.83,1.6,1.2,sail ? slate : 0x94472d);
  encodeMasonry(m,start);
}

function merchantCourt(m,b,age,wood,flag,banner) {
  const sail=age===7, seat=b.level>1, first=m.vertices.length;
  const trim=0x0ed8cbaf, stone=0x0caa9982;
  const h=seat ? 32 : b.level ? 28 : 24;
  m.box(0,10,0,60,19,2,stone);
  for(const x of [-25,-15,-5,5,15,25]) {
    m.box(x,15,2,3.5,4,11,stone);
    m.box(x,15,12,4.5,5,1.4,trim);
    if(x===25) continue;
    const arc=i=>[x+5-5*Math.cos(i*Math.PI/8),15,13+4*Math.sin(i*Math.PI/8)];
    for(let i=0;i<8;i++) m.joint(arc(i),arc(i+1),1.3,trim);
  }
  m.box(0,15,17,56,6,2,trim);
  for(const x of [-20,20]) m.box(x,18,9,5,.8,9,flag);
  // Lift the lowest clock tick above the ridge, including the taller
  // monitor roof of the steam hall. Keep the shaft embedded in the hall.
  const x=age===9 ? 15 : age>=8 ? 0 : sail ? 18 : -18;
  const tower=h+(age===7?10:age===8?9:age===9?7:age===10?3:7);
  m.box(x,-6,h-2,13,14,tower-h+3,stone);
  m.box(x,-6,tower,13,14,14,stone);
  for(const sign of [-1,1]){
    m.box(x+sign*6.3,-6,tower,1.35,15,14,trim);
    for(let j=0;j<3;j++) m.box(x-6.96,-6+sign*2.5,tower+5+j*2,1,3.45,1.4,0x353330);
  }
  m.box(x,-6,tower+13,15,16,2,trim);
  for(const s of [-1,1]) m.box(x+3*s,1,tower+6,3,1,6,0x2f2923);
  if(age>=8) {
    const dial=(i,r)=>[x+r*Math.sin(i*Math.PI/12),2,tower+9+r*Math.cos(i*Math.PI/12)];
    for(let i=0;i<24;i++) {
      m.tri(dial(i,5.2),dial(i+1,5.2),[x,2,tower+9],0xeee2be);
      m.quad(dial(i,5.8),dial(i+1,5.8),dial(i+1,5.2),dial(i,5.2),0x67462c);
    }
    for(let i=0;i<12;i++) {
      const tick=r=>[x+r*Math.sin(i*Math.PI/6),2.2,tower+9+r*Math.cos(i*Math.PI/6)];
      m.joint(tick(4),tick(5),.32,0x322d26);
    }
    m.joint([x,2.4,tower+9],[x-2,2.4,tower+11],.44,0x322d26);
    m.joint([x,2.4,tower+9],[x+3,2.4,tower+11.5],.32,0x322d26);
  }
  const base=tower+15;
  const copper=finish.copper+0x48665f;
  if(age===7 && !classicBuildings){
    // Harbor lookout, with a platform and a yard for signal pennants.
    m.box(x,-6,base,19,19,1.4,wood);
    for(const s of [-1,1]){
      for(const q of [-1,1])m.box(x+s*6,-6+q*6,base,1.4,1.4,9,trim);
      m.box(x,-6+s*9,base+4,19,.8,.8,wood);
      m.box(x+s*9,-6,base+4,.8,19,.8,wood);
      for(const q of [-1,0,1])m.box(x+s*9,-6+q*9,base+1,.7,.7,3,wood);
    }
    m.roof(x,-6,base+9,18,18,6,copper);
    m.joint([x,-6,base+14],[x,-6,base+30],.67,wood,.34);
    m.joint([x-10,-6,base+24],[x+10,-6,base+24],.52,wood);
    for(const s of [-1,1]){
      m.joint([x,-6,base+29],[x+10*s,-6,base+24],.23,0x644c37);
      m.tri([x+8*s,-6,base+24],[x+8*s,-6,base+18],[x+14*s,-6,base+21],s>0?0xad452b:trim);
    }
  }else if(age===9 && !classicBuildings){
    // Square clock tower with a setback lantern and a copper cap.
    m.box(x,-6,base,18,19,2,trim);
    m.box(x,-6,base+2,13,13,8,0x0d88432f);
    for(const side of [-1,1])for(const q of [-3,0,3]){
      m.box(x+q,-6+side*6.6,base+3,1.6,.5,6,0x343335);
      m.box(x+side*6.6,-6+q,base+3,.5,1.6,6,0x343335);
    }
    m.box(x,-6,base+10,16,16,1.6,trim);
    m.roof(x,-6,base+11.5,15,15,5,copper);
  }else if(age===10){
    for(let j=0;j<3;j++) m.box(x,-6,base+j*2,15-3*j,16-3*j,2,trim);
    m.joint([x,-6,base+6],[x,-6,base+16],.55,copper,.25);
  }else{
    const open=seat || age===8 || age===9;
    if(open){
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        m.round(x+5*Math.cos(a),-6+5*Math.sin(a),base,.78,7,trim,.84,7);
      }
      m.round(x,-6,base+1,3,5,finish.steel+0xa97d47,.52,10);
    }
    const roof=base+(open?7:0);
    m.round(x,-6,roof,8.4,1.4,copper,1,8);
    if(age===9){
      m.round(x,-6,roof+1.4,8,4,copper,.81,12);
      m.round(x,-6,roof+5.4,6.48,3.1,copper,.19,12);
    }else m.round(x,-6,roof+1.4,8.4,sail?16:9,0x06466560,.07,8);
    const tip=roof+(sail?17:age===9?8:10);
    m.joint([x,-6,tip],[x,-6,tip+5],.44,copper,.2);
    m.tri([x,-6,tip+4],[x+4,-6,tip+3],[x+4,-6,tip+5],0xae894b);
  }
  encodeMasonry(m,first);
  merchantHall(m,age,0,-3,0,55,27,h,wood,true);
  banner(-26,18,46);
}

// Cross-gabled lifting loft. The timber beam clears the forge below it.
function sailLoft(m,h,wood){
  const x=5, z=h+7, slate=finish.slate+0x44525e;
  m.box(x,-4,h,14,14,10,finish.wood+0x694333);
  m.box(x,3.2,h,9,.5,9,0x271e18);
  m.tri([x-7,3,z+3],[x+7,3,z+3],[x,3,z+13],wood);
  for(const side of [-1,1]){
    const edge=x+side*9;
    m.quad([edge,-13,z+2],[edge,5,z+2],[x,5,z+14],[x,-13,z+14],slate);
    m.joint([edge,5,z+2],[x,5,z+14],.74,wood);
    m.box(x+side*6,3.5,h,1,1,10,wood);
    m.joint([x+side*5,4,z+3],[x,10,z+7],.52,wood);
  }
  m.box(x,7,z+7,1.8,14,1.6,wood);
  m.joint([x-1.2,13,z+7],[x+1.2,13,z+7],1.54,0x373537);
  for(const u of [-.8,.8])m.joint([x+u,13,z+7],[x,13,z-6],.24,0xba965c);
  m.box(x,13,z-7,2.4,2,2,0x373537);
}

// A tapered brick stack with an iron collar and a separate boiler house.
function boilerHouse(m,h){
  const brick=0x0d914832,iron=finish.steel+0x393936;
  m.box(-19,-12,h,11,12,9,brick);
  m.box(-19,-12,h+9,12,13,1,0x0e9c9281);
  m.round(-19,-12,h+10,4.35,24,brick,.65,10);
  for(const i of [0,8,16,23])m.round(-19,-12,h+10+i,4.6-.062*i,1,iron,1,10);
  m.round(-19,-12,h+34,3.6,2,brick,1,10);
  m.round(-19,-12,h+36,2.5,.16,0x282524,1,10);
}

// The Orbital assembly bay spans all three shutters. The roof steps
// down into two radiator banks with a continuous daylight strip above.
function assemblyVault(m,h,skin,frame){
  const glass=finish.glass+0x28475a;
  for(const s of [-1,1]){
    const point=(i,y,lift=0)=>[s*[0,8,18,25][i],y,h+[15,15,10,0][i]+lift];
    for(let i=0;i<3;i++){
      const color=i===0?glass:i===1?skin:frame;
      m.quad(point(i,-21),point(i+1,-21),point(i+1,1),point(i,1),color);
      for(const y of [-21,1]){
        const a=point(i,y), b=point(i+1,y);
        if(i===2)m.tri([a[0],y,h],b,a,glass);
        else m.quad([a[0],y,h],[b[0],y,h],b,a,glass);
      }
      for(const y of [-21,-14,-7,1])
        m.joint(point(i,y,.35),point(i+1,y,.35),.69,skin);
    }
    for(let j=0;j<5;j++)
      m.joint([s*19,-19+j*4,h+10],[s*26,-19+j*4,h+1],.92,0x658096);
    m.box(8*s,-10,h+15,1.4,24,1,skin);
    m.box(17*s,1.3,h,1.4,1.4,10.4,skin);
  }
}

// Daylight enters through the steep glass faces of the sawtooth roof.
function machineShop(m,age,high){
  const h=high?25:18, frame=finish.steel+0x465354;
  const skin=age===11?0x878f86:age===12?0xabb6b5:0xd0d4cb;
  m.box(0,-10,-1,48,21,h+1,skin);
  for(const x of [-16,0,16]){
    m.box(x,.6,1,13,1,13,frame);
    for(let z=6;z<=13;z+=2)m.box(x,1,z,12,1,1.6,0x828d88);
    if(high)m.box(x,1,17,14,1,5,finish.glass+0x344853);
    if(age===13 && !classicBuildings)continue;
    const a=x-8,b=x+8;
    for(const y of [-21,1])m.tri([a,y,h],[b,y,h],[b,y,h+8],skin);
    m.quad([a,-21,h],[b,-21,h+8],[b,1,h+8],[a,1,h],frame);
    m.box(b,-10,h,.7,22,8,finish.glass+0x47707b);
    for(const y of [-21,-10,1])m.joint([a,y,h],[b,y,h+8],.55,skin);
    if(age===13)m.quad([a+2,-20,h+1.3],[b-2,-20,h+7.3],[b-2,-1,h+7.3],[a+2,-1,h+1.3],finish.glass+0x334960);
  }
  if(age>=12)m.box(0,3,14,52,7,1.5,skin);
  if(classicBuildings)return;
  if(age===13)assemblyVault(m,h,skin,frame);
  // Side extraction plant keeps the three loading shutters clear.
  if(age===11){
    for(const y of [-16,-7]){
      m.round(-26,y,0,3,h+5,frame,1,8);
      m.round(-26,y,h+5,3,5,0x777874,.58,8);
      m.round(-26,y,h+10,2,1,frame);
    }
  }else{
    m.box(-26,-10,0,5,19,h,frame);
    for(let i=0;i<4;i++)m.box(-28.5,-10,h-4-i*2,1.3,16,1,skin);
    if(age===13){
      for(const x of [-23,-7,9,23]){
        m.box(x,6,0,1.5,2,14,frame);
        m.joint([x,6,14],[x,0,h],.62,skin);
      }
      m.box(0,6,15,50,2,2,skin);
    }
  }
}

function ironWorks(m,age,high,wood,roof,lit=true){
  const iron=finish.steel+0x484745, first=m.vertices.length;
  m.box(0,0,-1,55,41,2,finish.stone+0x736757);
  if(age<8){
    if(age===5){
      for(const x of [7,25])for(const q of [-1,1])
        m.joint([x,4,11],[q<0?x:x+(16-x)*.56,q<0?-3:4,18],.8,wood);
      m.box(16,4,17,21,2,1.6,wood);
      for(const x of [9,23])m.box(x,13,1,2,11,4,wood);
      for(let i=0;i<5;i++)m.joint([8,10+i*1.6,6],[24,10+i*1.6,6],.8,iron);
      for(let i=0;i<3;i++)m.joint([9,12+i*1.6,7.5],[23,12+i*1.6,7.5],.77,iron);
    }
    // Low clay shafts and bellows precede taller, masonry-lined furnaces.
    const h=[15,19,24,30,36][age-3];
    for(const x of high?[-19,-3]:[-14]){
      const face=age<5?0x0eab704b:age<7?0x0c897566:0x0d904933;
      m.round(x,1,1,8,h,face,.52,age<5?9:8);
      m.round(x,1,h+1,4.4,1,0x594338);
      m.round(x,1,h+2,3.2,.2,0x251e17);
      m.box(x,8,1,6,2,6,0x34261e);
      if(age===5){
        // A stone arch over the tap hole, with a clay-lined runnel.
        for(const q of [-1,1]){
          m.box(x+q*3.5,9,1,1.6,3,5,finish.stone+0x685447);
          m.joint([x+q*1.6,9,1.8],[x+q*1.6,18,1.3],.7,0x674f41);
        }
        m.box(x,9,6,9,3,1.7,finish.stone+0x91806a);
        if(lit){
          m.box(x,9.4,1,4,1,3,0xb14e25);
          m.box(x,10,1,2.4,.4,1.65,0xffb447);
        }
      }else m.box(x,9,1,4,1,3,0xcf632a);
      m.joint([x,9,2],[x,18,1.5],1.2,0x433839);
      if(age>=5)for(const z of [9,16])m.round(x,1,z,8.5-3.8*z/h,1,iron);
      m.joint([x,-5,5],[x,-13,6],1.2,wood,4);
      m.box(x,-14,7,9,6,1,wood);
    }
    for(const x of [7,25])for(const y of [-17,4])m.box(x,y,0,2,2,18,wood);
    m.roof(16,-7,18,23,26,age===5?10:6,age===3?finish.thatch+0x957048:roof);
    for(let i=0;i<3;i++)m.box(16,-6,1+i*2,16-i*3,11,2,0x3d3530);
  }else{
    const h=high?50:41, x=-12, skin=age<10?0x0d874937:age<12?iron:finish.steel+0x7f918e;
    m.round(x,-3,1,9,12,skin,1.33,12);
    m.round(x,-3,13,12,h-19,skin,.54,12);
    m.round(x,-3,h-6,7,6,iron,.8);
    for(const z of [13,h-7]){
      m.round(x,-3,z,z===13?14:10,1.6,iron);
      for(let j=0;j<8;j++){
        const u=j*Math.PI/4,r=z===13?13:9;
        const p=a=>[x+r*Math.cos(a),-3+r*Math.sin(a),z+5];
        m.joint(p(u),p(u+Math.PI/4),.42,0xc08940);
        m.joint(p(u),[...p(u).slice(0,2),z],.4,iron);
      }
    }
    for(const u of high?[5,14,23]:[9,20]){
      m.round(u,-9,1,4.4,h-13,skin);
      if(age>=9)for(let z=5;z<h-12;z+=8)m.round(u,-9,z,4.7,1,iron);
      if(age>=10){
        m.joint([u,-9,6],[u,-18,6],1.4,iron);
        m.round(u,-18,6,1.4,h-13,iron);
        m.joint([u,-18,h-7],[u,-9,h-7],1.4,iron);
      }
      m.round(u,-9,h-12,4.4,4,iron,.46);
      m.joint([u,-9,h-9],[u,-9,h+3],1.6,iron);
      m.joint([u,-9,h+3],[x,-3,h+3],1.6,iron);
    }
    m.round(x,-3,h,3,5,iron);
    if(!classicBuildings && age>=9){
      // Skip hoist at the stack. An enclosed shaft replaces the open
      // incline on later plants. Leave the casting apron clear.
      if(age<11){
        for(const offset of [-2,2]){
          m.joint([x+offset,23,1],[x+offset,3,h-6],1.1,iron);
          if(age===10)m.box(x+offset,11,1,1.45,2,h*.53,iron);
        }
        m.band(x,17,1+(h-7)*.3,7,6,4,0x885f3c,1.17);
      }else{
        m.box(x-13,-4,0,6,10,h,age===11?iron:0x0eacb1aa);
        m.box(x-8,-4,h-1,16,8,4,iron);
        for(let j=5;j<h-3;j+=7)m.box(x-13,1,j,5,1,2,0x313e41);
        if(age===13)m.band(x-9,-4,h+3,19,12,5,0xbfc7c4,.72);
      }
    }
    for(const y of [9,15,21])for(let j=0;j<3;j++)m.box(14,y,1+j*2,21-j*2,4,2,iron);
    m.box(x,8,1,8,3,7,0x28241e);
    m.box(x,10,1,5,2,4,0xe97733);
    if(age>=11){
      for(const u of [2,26])m.box(u,6,0,2,2,h-6,iron);
      m.box(14,6,h-6,27,4,3,0xaa7335);
      if(age>=12){
        m.box(14,6,h-11,8,6,5,iron);
        for(const u of [12,16])m.joint([u,6,h-11],[u,6,15],.6,iron);
        m.box(14,6,13,14,4,2,iron);
      }
      if(age===13)m.box(14,4,h-3,29,11,2,0xbac5c5);
    }
  }
  encodeMasonry(m,first);
}

function gunYard(m,age,high,wood) {
  const iron=finish.steel+0x474544, bronze=finish.steel+0x947342;
  merchantHall(m,age,0,-11,0,high ? 54 : 45,20,high ? 25 : 18,wood);
  if(age>=8){
    // Machined barrels sit in cradles beneath a traversing hoist.
    const top=age<10?24:age<12?29:34;
    for(const x of [-26,26]){
      for(const y of [3,21])m.joint([x,y,0],[x,12,top],1.5,iron);
      m.box(x,12,0,4,21,2,iron);
    }
    for(const y of [9,15])m.box(0,y,top,55,2,3,age<10?iron:0xba863c);
    for(const x of high?[-13,13]:[-12]){
      m.box(x,12,top-3,8,10,4,iron);
      for(const y of [7,17]){
        m.box(x,y,1,14,4,5,iron);
        m.joint([x,y,top-3],[x,y,11],.48,iron);
      }
      m.box(x,7,6,10,9,7,0x626654);
      m.joint([x,9,10],[x,24,10],3.4,iron,2.2);
      m.joint([x,24,10],[x,25,10],1.6,0x171b1b);
    }
    if(!high)for(const y of [6,15])m.box(13,y,0,17,8,6,age<10?wood:0x727961);
    if(age>=12)for(const x of [-23,23])m.box(x,12,top+3,8,14,2,0xbbc6bf);
    return;
  }
  if(age<=7) {
    for(const x of [-26,26]) m.joint([x,3,0],[x,3,19],1.1,wood);
    m.box(0,3,18,55,2,2,wood);
    for(const x of [-19,-12]) m.joint([x,3,18],[x,5,10],.4,0xa88c63);
  }
  for(const x of high ? [-16,15] : [-15]) {
    m.box(x,10,4,8,20,3,wood);
    m.joint([x-8,13,5],[x+8,13,5],1.1,iron);
    for(const s of [-1,1]) {
      const u=x+s*6, rim=i=>[u,13+5*Math.cos(i*Math.PI/6),5+5*Math.sin(i*Math.PI/6)];
      for(let j=0;j<12;j++) {
        m.joint(rim(j),rim(j+1),.66,iron);
        if(j%2===0) m.joint([u,13,5],rim(j),.46,wood);
      }
      m.box(x+s*3.5,12,6,1.4,13,4,wood);
    }
    const metal=age===6 ? bronze : iron;
    m.joint([x,4,9],[x,25,12],3,metal,2);
    for(const y of [5,9,23]) m.joint([x,y,9+(y-4)/7],[x,y+1,9+(y-3)/7],y===23 ? 2.6 : 3.4,metal);
    m.joint([x,25,12],[x,25.4,12.06],1.46,0x211e19);
  }
  for(let i=0;i<3;i++) for(let j=0;j<=i;j++) {
    const u=(high ? 26 : 13)+3*j-1.5*i, y=12+3*i;
    m.round(u,y,0,1.16,1.46,iron,1.29,8);
    m.round(u,y,1.46,1.5,1.35,iron,.42,8);
  }
}

function marineYard(m,age,high,t,wood) {
  m.box(0,12,-1,54,26,1.3,0x736352);
  for(const x of [-21,-11,10,20]) m.joint([x,1,1.9],[x,25,.6],.82,0x493a2b);
  for(const y of [6,13,20]) m.box(0,y,.3,53,1,.27,0x493f36);
  if(age<=8) for(let i=0;i<4;i++)
    m.joint([24+i%2*2,2,2+2*(i>>1)],[24+i%2*2,23,2+2*(i>>1)],1.1,wood,.84);
  merchantHall(m,age,0,-12,0,high ? 53 : 40,19,high ? 26 : 18,wood);
  if(age>=9) {
    const steel=finish.steel+0x475254;
    for(const x of [-25,25]) {
      for(const y of [5,19]) m.joint([x,y,0],[x,12,26],1.53,steel);
      m.box(x,12,2,2,16,2,steel);
    }
    m.box(0,12,25,54,4,3,high ? 0xb17b3d : steel);
    const u=10*Math.sin(t*.7), z=10+3*Math.cos(1.4*t);
    m.box(u,12,22,7,6,4,steel);
    for(const s of [-1,1]) m.joint([u+s*2,12,22],[u+s*4,12,z+2],.33,steel);
    m.box(u,12,z,12,7,2,0x737e7a);
    for(let x=-16;x<=16;x+=4) {
      for(const s of [-1,1]) m.joint([x,12,1],[x,12+s*7,6],.82,steel);
    }
    m.box(0,12,0,37,2,2,steel);
    return;
  }
  for(const x of high ? [-16,15] : [-16]) {
    m.round(x,12,0,1.42,39,wood,.6,9);
    m.joint([x-12,12,33],[x+12,12,33],.8,wood);
    for(const s of [-1,1]) {
      m.joint([x,12,38],[x+s*11,12,33],.23,0x57432d);
      m.joint([x,12,36],[x+s*10,16,1],.24,0x57432d);
    }
    const sail=(i,j)=>[x+(i-3)*(3.5-j*.11),12+j*(1.4+.58*Math.sin(t*1.4+x+i*.3))+Math.sin(j*Math.PI/3)*2,33-6*j];
    for(let i=0;i<6;i++) for(let j=0;j<3;j++)
      m.quad(sail(i,j),sail(i,j+1),sail(i+1,j+1),sail(i+1,j),finish.cloth+(i%2 ? 0xbfac86 : 0xcbb995));
  }
  for(let i=0;i<6;i++) {
    const y=4+i*3;
    m.joint([7,y,6],[14,y,1],.72,wood);
    m.joint([14,y,1],[21,y,6],.72,wood);
  }
  m.joint([14,1,1],[14,22,1],1,wood);
}

// Steam-era brick bays, cast iron glazing bars and a raised ridge ventilator.
function millHall(m,x,y,z,w,d,h,age,domestic=false,plot=null) {
  if(!classicBuildings && age===8) middleRoof(m,8,x,y,z,w,d,h,domestic);
  if(age>=11) {
    // Keep the entrance on the top step and the sanctuary drum on its roof.
    const ground=m.z;
    m.z+=z*m.s;
    modernBlock(m,age,x,y,w,d,h,!domestic,x,z>0);
    m.z=ground;
    return;
  }
  const first=m.vertices.length, front=y+d/2, top=z+h;
  if(!classicBuildings && (age===9 || age===10)) lateHall(m,age,x,y,z,w,d,h,domestic);
  const brick=age===10 ? 0x0e9f9e91 : age===9 ? 0x0d874733 : 0x0d915340, trim=0x0eb6aa91, slate=0x06556169, frame=0x373938;
  m.box(x,y,z-2,w+2,d+2,6,0x0c736e65);
  m.box(x,y,z+4,w,d,h-4,brick);
  for(const a of [z+3,top-1]) m.box(x,y,a,w+1.5,d+1.5,1.25,trim);
  if(w>=23 && d>=12){
    // Projecting brick piers break up long bays. Drain the eaves at the
    // exposed ends rather than carrying a pipe through a window.
    for(const q of [-1,1]){
      const u=x+q*(w*.5-1.42);
      if(age===9){
        m.box(u,front+.52,z+2,3.34,2,h-2,brick);
        for(let j=4;j<h-1;j+=5)m.box(u,front+1.56,z+j,3.58,.62,.7,0x0da46447);
        m.box(u,front+1,top-2,4.16,2.64,1.28,trim);
      }
      const pipe=x+q*(w/2+.78), foot=[pipe,front-.7,z+2];
      m.joint(foot,[pipe,front-.7,top],.59,frame);
      m.joint(foot,[pipe,front+1,z+1],.59,frame);
      m.box(pipe,front-.7,z+h*.43,1.5,1.43,.52,trim);
    }
    if(age===9 && !domestic){
      for(const q of [-1,1])m.joint([x+q*6,front,top-1],[x+q*6,front+6,z+13],.41,frame);
      m.box(x,front+3,z+12.68,15,7,.8,frame);
      for(const q of [-1,1])m.box(x+q*3.47,front+3,z+13.5,6.52,6,.36,finish.glass+0x507076);
    }
    if(age===10)m.box(x,front+1,top-2,w,1.8,.78,frame);
  }
  const stories=h>=23 ? 2 : 1, bay=(h-4)/stories;
  function windowBay(u,v,a,side) {
    const box=(w,d,z,h,color)=>m.box(u,v,z,side ? d : w,side ? w : d,h,color);
    box(4.6,1,a,bay-3,finish.glass+0x384e54);
    box(.52,1.4,a,bay-3,frame);
    box(4.6,1.4,a+(bay-3)*.56,.54,frame);
    box(5.7,1.8,a-1,1,trim);
    box(5.4,1.6,a+bay-3,1,0x0da46950);
  }
  for(let i=0;i<stories;i++) {
    const a=z+5+bay*i;
    if(i) m.box(x,y,a-1.8,w+1,d+1,.88,trim);
    for(let j=-Math.floor((w-9)/16);j<=Math.floor((w-9)/16);j++)
      if(j || i) windowBay(x+j*8,front,a,false);
    for(let j=-Math.floor((d-9)/16);j<=Math.floor((d-9)/16);j++)
      windowBay(x-w/2,y+j*8,a,true);
  }
  for(const s of [-1,1]) {
    m.box(x+s*(w/2-.7),y,z+3,1.8,d+2,h-3,brick);
    m.box(x+s*1.9,front,z+1,3.6,1.5,10,finish.wood+0x483a2b);
    m.box(x+s*4.35,front,z+1,1.2,2,10,trim);
  }
  m.box(x,front+1,z+11,11,2,1.35,trim);
  m.box(x,front+2,z,10,4,1.2,0x0c807567);
  if(age>=9 && domestic) {
    if(age===9) {
      m.roof(x,y,top,w+3,d+3,d*.38,slate);
      m.box(x,y,top+d*.38,w*.86,1.1,1,frame);
      const flue=x+w*(plot===1?.28:-.28), cap=top+d*.38+5;
      m.box(flue,y,top,3,4,d*.38+5,brick);
      m.box(flue,y,cap,4,5,1,trim);
      if(plot!==null) for(const side of [-1,1]){
        m.round(flue,y+side*1.1,cap+1,.85,2+plot*.5,0x9d5337,1,7);
        m.round(flue,y+side*1.1,cap+3+plot*.5,.93,.22,0x342c27,1,7);
      }
    } else {
      m.box(x,y,top,w+2,d+2,1.3,0x696962);
      for(const s of [-1,1]) {
        m.box(x+s*w/2,y,top,1.2,d+1,2.7,trim);
        m.box(x,y+s*d/2,top,w,1.2,2.7,trim);
      }
      m.box(x+w*.24,y,top+1,w*.32,d*.35,3.4,brick);
      m.box(x,front+1,z+12,12,5,1,frame);
    }
    encodeMasonry(m,first);
    return;
  }
  if(age>=9) {
    worksRoof(m,age,x,y,top,w,d);
    encodeMasonry(m,first);
    return;
  }
  m.roof(x,y,top,w+3,d+3,d*.24,slate);
  m.box(x,y,top+d*.17,w*.72,5,4.6,frame);
  m.box(x,y,top+d*.17+1,w*.7,5.3,2,finish.glass+0x627476);
  for(let i=-w*.32;i<w*.34;i+=5) m.box(x+i,y,top+d*.17,1,5.6,4,frame);
  m.box(x,y,top+d*.17+4,w*.76,7,1.1,slate);
  encodeMasonry(m,first);
}

// Insulated flues replace tapered brick stacks on enclosed late mills.
function millFlue(m,x,y,h,age){
  const steel=finish.steel+0x57605f;
  m.round(x,y,0,3.4,h,steel);
  for(const z of [h-10,h-3])m.round(x,y,z,3.9,1.6,0xbcc2bb);
  m.round(x,y,h,2.8,.16,0x1d2324);
  for(const s of [-1,1])m.box(x+s*1.6,y+3,20,.45,1,h-20,steel);
  for(let z=23;z<h;z+=3)m.box(x,y+3.4,z,3.6,.6,.55,0xb6aba0);
  if(age>=12){
    m.round(x,y,h-15,6,1,steel);
    m.joint([x,y,h-13],[x+5,y+3,h-13],1.6,steel);
    m.round(x+5,y+3,h-15,1.6,age===13?16:11,0xa4a9a3);
  }
}

function steamWorks(m,b,age,high,t) {
  const iron=finish.steel+0x484643, brass=finish.steel+0xb68a4c, red=0x813526;
  millHall(m,0,-11,0,48,19,high ? 31 : 24,age);
  for(const x of high ? [-20,18] : [-20]) {
    const first=m.vertices.length, h=x<0 ? 53 : 45;
    if(age>=11)millFlue(m,x,-12,h,age);
    else{
      m.round(x,-12,0,5,h,0x0d814737,.61,12);
      for(const z of [h-9,h-4,h-1]) m.round(x,-12,z,3.7,1.34,z===h-4 ? iron : 0x0cb9a184,1,12);
      m.round(x,-12,h+.4,2.7,.18,0x26211e,1,12);
      encodeMasonry(m,first);
    }
    if(!b.offline) m.vents?.push([...m.point([x,-12,h+1]),b.x,b.y,"coal"]);
  }
  m.box(0,12,-1,53,20,3,finish.stone+0x766d60);
  function cylinder(x,end,y,z,r,color) {
    const point=(u,i)=>[u,y+r*Math.cos(i*Math.PI/6),z+r*Math.sin(i*Math.PI/6)];
    for(let i=0;i<12;i++) {
      m.quad(point(x,i),point(x,i+1),point(end,i+1),point(end,i),color);
      m.tri([x,y,z],point(x,i+1),point(x,i),color);
      m.tri([end,y,z],point(end,i),point(end,i+1),color);
    }
  }
  cylinder(-23,1,6,9,6,iron);
  for(const x of [-22,-14,-6,0]) {
    cylinder(x,x+1,6,9,6.46,brass);
    m.box(x,6,2,2,9,3,iron);
  }
  m.joint([-13,6,14],[-13,6,23],1.2,brass);
  m.joint([-13,6,22],[-13,-4,22],1.2,brass);
  m.joint([-13,-4,22],[-13,-4,16],1.2,brass);
  m.round(-6,6,14,1,6,brass,1,8);
  m.round(-6,6,20,1.6,1,iron,1,8);
  if(!b.offline) m.vents?.push([...m.point([-6,6,21]),b.x,b.y,"steam"]);
  const a=t*2.4+(b.id??0)*.31, radius=high ? 12 : 9, height=radius+2;
  const point=i=>[13+radius*Math.cos(a+i*Math.PI/10),15,height+radius*Math.sin(a+i*Math.PI/10)];
  for(let i=0;i<20;i++) {
    m.joint(point(i),point(i+1),1.18,red);
    if(i%2===0) m.joint([13,15,height],point(i),.64,iron);
  }
  m.box(13,8,2,5,5,height-2,iron);
  m.joint([13,6,height],[13,18,height],2,brass);
  // A fixed-length rod connects the rotating crank pin to a horizontal slider.
  const dx=5*Math.cos(a), dz=5*Math.sin(a), slider=13+dx-Math.sqrt(17*17-dz*dz);
  const pin=[13+dx,18,height+dz];
  m.joint([13,18,height],pin,1.26,red);
  m.joint(pin,[slider,18,height],.86,brass);
  m.joint([-17,18,height],[slider,18,height],.87,iron);
  cylinder(-24,-15,18,height,3.6,red);
  for(const x of [-23,-16]) {
    m.box(x,18,2,2,6,height-2,iron);
    cylinder(x,x+.86,18,height,4,brass);
  }
}

// North-light bays over the mill floor. The Motor Age uses a concrete
// parapet and separate roof lights over the wider service bays.
function worksRoof(m,age,x,y,z,w,d) {
  const frame=finish.steel+0x414644, glass=finish.glass+0x667d81;
  if(age===10) {
    m.box(x,y,z,w+1,d+1,1.4,0x696962);
    for(const s of [-1,1]) {
      m.box(x+s*w/2,y,z,1,d+1,2.7,0xb2ad9c);
      m.box(x,y+s*d/2,z,w+1,1,2.7,0xb2ad9c);
    }
    for(const u of [-1,1]) {
      const a=x+u*w*.22;
      m.box(a,y,z+1.4,w*.3,d*.66,1,frame);
      m.box(a,y,z+2.4,w*.28,d*.62,.6,glass);
      for(let i=-1;i<=1;i++) m.box(a,y+i*d*.16,z+3,w*.3,.56,.4,frame);
    }
    return;
  }
  const n=Math.max(2,Math.round(d/8)), pitch=d/n;
  for(let i=0;i<n;i++) {
    const a=y-d/2+i*pitch, b=a+pitch, top=z+pitch*.68;
    const l=x-w/2, r=x+w/2;
    m.quad([l,a,z],[r,a,z],[r,b,top],[l,b,top],0x06556369);
    m.quad([l,b,z],[l,b,top],[r,b,top],[r,b,z],glass);
    m.tri([l,a,z],[l,b,top],[l,b,z],0x0d874833);
    m.tri([r,a,z],[r,b,z],[r,b,top],0x0d874833);
    for(let u=l;u<=r;u+=6) m.box(u,b,z,.63,.86,top-z,frame);
    m.box(x,b,top,w+1,1,.68,frame);
  }
}

function ordnanceMill(m,b,age,high,t) {
  const iron=finish.steel+0x454641, red=0x8c4231, brass=0xbb9554;
  millHall(m,0,-12,0,high ? 55 : 47,18,high ? 25 : 18,age);
  m.box(0,11,-1,54,24,1.5,finish.stone+0x797570);
  for(const x of [-5,5]) m.box(x,11,.5,.8,23,.35,iron);
  for(let y=2;y<=22;y+=4) m.box(0,y,.5,13,1,.24,0x463c35);
  const start=m.vertices.length;
  if(age>=11)millFlue(m,-19,-12,43,age);
  else{
    m.round(-19,-12,-1,4.4,44,0x0d754637,.66,12);
    for(const z of [36,41]) m.round(-19,-12,z,3.46,1.5,0x0cb4a389,1,12);
    m.round(-19,-12,43,2.5,.24,0x292520,1,12);
    encodeMasonry(m,start);
  }
  if(!b.offline) m.vents?.push([...m.point([-19,-12,43.3]),b.x,b.y,"coal"]);
  for(const x of high ? [-15,15] : [-15]) {
    m.box(x,12,0,18,13,3,0x807e72);
    for(const s of [-1,1]) {
      m.box(x+s*6,12,3,2.4,8,18,iron);
      m.box(x+s*5,16,4,1,1,15,brass);
    }
    m.box(x,12,20,16,9,4,red);
    m.round(x,12,24,3.2,3,iron,1,10);
    m.round(x,12,27,3.5,.65,brass,1,10);
    for(const s of [-1,1]) {
      m.joint([x+s*6,12,24],[x+s*6,12,26],.62,iron);
      m.joint([x+s*6,12,26],[x+s*3,12,26],.62,iron);
      for(const z of [5,18,22]) m.joint([x+s*6,16,z],[x+s*6,17,z],.54,brass);
    }
    m.box(x,12,3,11,9,3,iron);
    const a=t*2.2+x, bottom=9.5+3*Math.cos(a);
    m.round(x,12,bottom+2,2,19-bottom,iron,1,8);
    m.box(x,12,bottom,9,8,2,red);
    m.box(x,12,bottom-.3,6,6,.3,brass);
    for(const d of [-4,4]) m.box(x+d,21,0,1,10,5,iron);
    for(let i=0;i<5;i++) m.joint([x-4,17+i*2,5],[x+4,17+i*2,5],1.7,brass);
    const feed=clamp((Math.cos(a)-.1)*1.5,0,1);
    m.box(x,12+10*feed,6,6,5,.2,0xb67b48);
  }
  if(!high) for(const x of [10,20]) for(const y of [6,15]) {
    m.box(x,y,0,9,8,7,finish.wood+0x986d44);
    for(const s of [-1,1]) m.box(x+3*s,y,0,.7,8.4,7.3,iron);
  }
}

// Work from the exposed face toward the loading apron. The stockpile and
// rig belong to the building. Only the separate map deposit is exhaustible.
function extractionYard(m,b,age,high,t,wood){
  const mine=b.kind==="5", steel=finish.steel+0x475355;
  const frame=age>=9?steel:wood, cable=age>=8?0x353636:0x745332;
  const stone=finish.stone+0xa49b87, ore=finish.iron+0x72594c;
  const random=siteRandom(b.id??0,37);
  const top=(high?29:22)+(age>=8?6:0);
  const phase=t*.94+(b.id??0), lift=(top-14)*(.5+.5*Math.sin(phase));
  m.band(13,2,-1,32,38,1.6,0x584c3c,.94,8);
  if(mine){
    // Cut a dark opening between the shoulders of an ore-bearing ridge.
    for(const x of [4,24]){
      outcrop(m,x,-12,8,ore,random);
      outcrop(m,x,-16,8,finish.rock+0x77736d,random,5);
      m.box(x,-5,0,3,6,14,frame);
    }
    m.band(14,-15,-1,22,16,17,finish.rock+0x67625c,.79);
    for(const x of [7,14,21])outcrop(m,x,-15,5.6,ore,random,15);
    m.box(14,-7,0,16,2,13,0x211d19);
    m.box(14,-4,13,24,5,2.4,frame);
    for(const s of [-1,1]){
      m.joint([14+s*9,-1,7],[14+s*5,-1,13],1,frame);
      m.box(14+s*7,-3,0,1.4,3,13,frame);
      m.box(14+s*3,1,.7,.8,14,.55,frame);
    }
    for(const y of [-3,0,3])m.box(14,y,.54,11,1,.48,wood);
    if(age>=8)m.box(14,-1,12,4,1,1.2,0xe5c077);
  }else{
    // Offset joints and short drill marks break up the cut benches.
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const x=3+col*7.3+random(), y=-3-row*6;
      const h=4+row*(high?6:4)+random()*2;
      m.band(x,y,-1,7.5,8,h+1,stone-Math.floor(random()*4)*0x080706,.89);
      if(row===2)outcrop(m,x,y,3.8,finish.rock+0x8b877f,random,h-1);
      if(row===1 && age>=3)for(const dx of [-2,0,2])
        m.round(x+dx,y+2,h,.44,.18,0x504a41,1,5);
    }
    for(const x of [4,24])m.box(x,9,0,2,17,1.5,frame);
  }
  // On early works the poles lean together. Later structures use braced
  // uprights with a winding house above the shaft or a travelling crossbeam.
  for(const x of [3,24]){
    for(const y of [1,17])m.joint([x,y,0],[x,9,top],1.35,frame,.93);
    if(age>=8)for(const z of [6,12,18]){
      const span=8*(1-z/top);
      m.box(x,9,z,1.5,2*span,1,frame);
    }
  }
  m.joint([0,9,top],[27,9,top],1.52,frame);
  if(age>=9){
    const paint=age<11?0x915c3b:age<13?0xae7f3e:0xb0bcb7;
    m.box(13,9,top,27,6,2,paint);
    if(mine){
      m.box(13,9,top+2,19,11,6,age<11?0x804a37:steel);
      m.box(13,9,top+8,18,10,3,finish.glass+0x2e4249);
      m.box(13,9,top+11,22,14,1.5,paint);
      if(age>=12)m.box(13,9,top+12.5,17,10,1,finish.glass+0x374e63);
    }else{
      for(const x of [2,24])m.joint([x,9,top+2],[13,9,top+8],.86,frame);
      m.box(13,9,top+2,2,2,6,frame);
      if(age>=11)m.box(23,9,top-6,6,8,6,finish.glass+0x374b53);
    }
  }
  if(age>=5){
    const rim=i=>[0,9+5*Math.cos(i*Math.PI/6+lift/5),top+5*Math.sin(i*Math.PI/6+lift/5)];
    for(let i=0;i<12;i++){
      m.joint(rim(i),rim(i+1),.65,frame);
      if(!(i%2))m.joint([0,9,top],rim(i),.43,frame);
    }
  }
  const z=2+lift;
  m.joint([14,9,top],[14,9,z+9],.45,cable);
  if(mine){
    m.box(14,9,.62,12,12,.35,0x241f19);
    for(const s of [-1,1]){
      m.box(14+s*6,9,1,1,13,1,frame);
      m.joint([14,9,z+9],[14+s*4,9,z+5],.43,cable);
    }
    m.band(14,9,z,7,7,5,frame,1.26,8);
    for(const dx of [-2,2])outcrop(m,14+dx,9,2.2,ore,random,z+4.7);
  }else{
    m.box(14,9,z,11,7,5,stone);
    for(const x of [10,18])for(const s of [-1,1]){
      m.joint([14,9,z+9],[x,9+s*3.6,z+5],.4,cable);
      m.box(x,9+s*3.6,z,.8,.6,5.3,cable);
    }
  }
  for(const x of [-23,-14,-5]){
    if(mine)outcrop(m,x,12,5.1,ore,random);
    else m.box(x,12,0,8,8,4,stone);
    if(high){
      if(mine)outcrop(m,x,12,4,ore,random,4);
      else m.box(x,12,4.2,7.7,7.7,3,stone);
    }
  }
  if(age===5){
    // The loaded handcart stands clear of the descending sling.
    const x=-12, y=23;
    for(const side of [-1,1]){
      const rim=i=>[x+4.5*Math.cos(i*Math.PI/6),y+side*5,4.5+4.5*Math.sin(i*Math.PI/6)];
      for(let i=0;i<12;i++){
        m.joint(rim(i),rim(i+1),.64,frame);
        if(!(i%2))m.joint([x,y+side*5,4.5],rim(i),.36,wood);
      }
      m.joint([x-8,y+side*3,5],[x+17,y+side*3,3],.73,wood);
      for(let j=0;j<(mine?3:1);j++)m.box(x,y+side*3.7,6+j*1.45,16,.74,1.32,wood);
    }
    m.joint([x,y-6,4.5],[x,y+6,4.5],.93,frame);
    m.box(x,y,5,16,7,1,wood);
    if(mine){
      for(const dx of [-7,7])m.box(x+dx,y,6,1,7,4,wood);
      for(let i=-1;i<=1;i++)outcrop(m,x+i*4,y,3,ore,random,7);
    }else{
      m.band(x,y,6,13,6,5,stone,.95);
      for(const dx of [-4,4])m.box(x+dx,y,11,.72,6,.35,cable);
    }
  }else if(age>=9)haulTrack(m,mine,t,b.id??0,stone);
  else if(age>=3){
    for(const y of [20,25])m.box(-9,y,0,31,1.5,1,wood);
    for(let x=-20;x<=0;x+=5)m.joint([x,18,2],[x,27,2],1.1,wood);
    m.box(-13,22,3,13,8,2,wood);
  }
}

function haulTrack(m,mine,t,id,stone){
  const steel=finish.steel+0x565957;
  for(let x=-25;x<=25;x+=5) m.box(x,26,0,1.7,10,.62,finish.wood+0x5c4634);
  for(const y of [23,29]) m.box(0,y,.62,54,.82,.75,steel);
  // Pause at both ends, returning empty after the loaded run to the left.
  const phase=t*.94+id, x=16*clamp(1.2*Math.cos(phase),-1,1);
  const loaded=Math.sin(phase)>0;
  for(const d of [-4,4]) for(const y of [23,29]) serviceWheel(m,x+d,y,3,1.7,-x/1.7);
  m.box(x,26,4,14,9,1.5,steel);
  if(mine){
    m.band(x,26,5.5,10,7,4,0x874e34,1.32,4);
    m.box(x,26,9.5,13,9,.7,steel);
    m.box(x,26,10.2,11,7,.14,0x272520);
    for(const d of [-5,0,5])m.joint([x+d*.77,29.5,5.5],[x+d,30.6,9.5],.44,steel);
    if(loaded) for(const d of [-3,0,3]) m.round(x+d,26,10.3,2.8,d?2:4,finish.iron+(d?0x75482f:0x67554a),.38,6);
  }else if(loaded) m.box(x,26,5.5,10,7,6,stone);
}

// Wheel faces lie in the XZ plane, so the chassis aligns with its axle.
function serviceWheel(m,x,y,z,r,angle=0) {
  const point=(i,v,f)=>[x+r*f*Math.cos(i*Math.PI/6+angle),y+v,z+r*f*Math.sin(i*Math.PI/6+angle)];
  for(let i=0;i<12;i++) {
    m.quad(point(i,-1,1),point(i,1,1),point(i+1,1,1),point(i+1,-1,1),i%2 ? 0x292927 : 0x343532);
    m.quad(point(i,1,1),point(i,1.2,.58),point(i+1,1.2,.58),point(i+1,1,1),0x222420);
    m.tri(point(i,1.2,.58),[x,y+1.4,z],point(i+1,1.2,.58),0x898773);
  }
}

function motorPool(m,age,high,t) {
  const frame=finish.steel+0x494d48, ochre=0xad7734, olive=0x656642;
  millHall(m,0,-12,0,54,19,high ? 25 : 19,age);
  for(const x of [-13,13]) {
    m.box(x,-2,0,19,2,15,0x242624);
    for(const s of [-1,1]) m.box(x+s*10,-1,0,1.4,3,16,frame);
    for(let j=0;j<4;j++) m.box(x,-.6,11+j*1.3,19,1,1.15,0x747773);
    for(const s of [-1,1]) m.box(x+s*8,9,.42,.58,22,.12,0xd8c693);
  }
  m.box(0,10,-1,54,21,1.38,finish.stone+0x827f74);
  const lift=2.5+2.4*Math.sin(t*1.36);
  for(const x of [-24,5]) {
    m.box(x,11,0,2,4,25,ochre);
    m.box(x,11,0,5,7,1,frame);
    m.box(x,11,21,3,5,2,frame);
  }
  m.box(-9.5,11,24,33,4,2,ochre);
  m.box(-9,11,21,6,5,3,frame);
  for(const x of [-14,-4]) m.joint([-9,11,21],[x,11,10+lift],.36,frame);
  m.box(-9,11,6+lift,18,9,4,olive);
  for(const x of [-16,-2]) m.joint([x,6,5+lift],[x,16,5+lift],1.4,frame);
  m.box(-7,11,10+lift,8,7,1,frame);
  for(const s of [-1,1]) {
    const y=11+s*5;
    if(high) {
      m.box(-9,y,3+lift,22,2,5,0x272b28);
      for(let j=0;j<5;j++) serviceWheel(m,-17+4*j,y,5.4+lift,2.05);
      for(let j=0;j<10;j++) m.box(-18+2*j,y,2.5+lift,1.6,3,.7,frame);
    } else for(const x of [-16,-2]) serviceWheel(m,x,y,5+lift,3.5);
  }
  for(const x of [13,21]) {
    m.round(x,14,.5,3,8,0x864733,1,12);
    for(const z of [2,7]) m.round(x,14,z,3.2,.62,frame,1,12);
  }
  if(high) {
    m.box(17,5,1,14,9,3,frame);
    m.band(17,5,4,12,9,5,olive,.7);
    m.round(17,5,9,3,1,frame,1,10);
  }
}

// Postwar concrete frames and later curtain walls share a service core.
// Narrow return windows keep the shadowed side readable from the field.
function modernBlock(m,age,x,y,w,d,h,utility=false,door=x,podium=false) {
  const first=m.vertices.length, glazed=age>=12, front=y+d/2;
  if(!classicBuildings && !podium) lateHall(m,age,x,y,0,w,d,h,!utility);
  const wall=glazed ? 0x0eb7bcbc : 0x0ec7bea6, frame=finish.steel+0x4e585b;
  const glass=finish.glass+(glazed ? 0x386573 : 0x34474c);
  m.box(x,y,-2,w+1,d+1,5,0x0c777771);
  m.box(x,y,3,w,d,h-3,wall);
  const floors=Math.max(1,Math.floor(h/9)), pitch=(h-3)/floors;
  for(let i=0;i<floors;i++) {
    const z=3+i*pitch, light=pitch*(glazed ? .81 : .54);
    m.box(x,y,z,w+1,d+1,1,glazed ? frame : wall);
    m.box(x,front,z+1,w-3,1,light,glass);
    m.box(x-w/2,y,z+1,1,d-3,light,glass);
    // A few occupied bays on each floor. Fractional finishes use the
    // household lamp shader, leaving roof glass and the doorway dark.
    const random=siteRandom(m.x+x+i*19,m.y+y);
    const step=glazed?4:7;
    for(let u=x-w/2+2;u+step<=x+w/2-1;u+=step){
      const strength=random();
      if(strength<.49 || (i===0 && u<door+5 && u+step>door-5)) continue;
      const start=m.vertices.length, a=u+.38, b=u+step-.38, v=front+.61;
      const lo=z+1.2, hi=z+light+.8;
      if(i===0) windowLight(m,(a+b)/2,v,b-a,strength);
      m.quad([a,v,lo],[a,v,hi],[b,v,hi],[b,v,lo],0x344752);
      for(let j=start+6;j<m.vertices.length;j+=stride) m.vertices[j]=.12+.28*strength;
    }
    if(!glazed) m.box(x,front+.7,z+light+1,w,2.4,.75,wall);
    if(age===12 && w>=20 && (i || pitch>11)){
      // Sun shelves sit above the glazing and stop short of the corner.
      m.box(x,front+1.52,z+pitch-.44,w-.67,3.64,.51,0x9ea9a8);
      m.box(x-w/2-1.2,y,z+pitch-.45,2.55,d,.48,frame);
    }
  }
  for(let u=-w/2+2;u<=w/2-1;u+=glazed ? 4 : 7)
    m.box(x+u,front+.48,3,glazed ? .45 : 1.1,1.1,h-3,glazed ? frame : wall);
  for(let v=-d/2+2;v<=d/2-1;v+=5)
    m.box(x-w/2-.5,y+v,3,.8,.73,h-3,glazed ? frame : wall);
  if(w>=20 && d>=12){
    if(age===12){
      for(let v=-d/2+2;v<d/2;v+=5)
        m.box(x-w/2-1.46,y+v,3,2.57,.52,h-2,0xabb6b6);
      if(w>=26){
        for(const q of [-1,1]){
          m.box(door+q*5.4,front+3,1,.61,5,10,frame);
          m.box(door+q*4.97,front+3,1,.24,4.71,9.37,glass);
          m.joint([door+q*5,front+5,11],[door+q*5,front,14],.37,frame);
        }
        m.box(door,front+4,11,12,5,.85,glass);
      }
    }else if(age===11){
      for(const q of [-1,1])m.box(x+q*(w/2-1),front+1,2,2,2,h-1,wall);
    }
  }
  m.box(door,front+1,1,9,1.6,10,0x232f33);
  m.box(door,front+2,1,.48,.5,10,frame);
  m.box(door,front+2,11,12,5,.92,wall);
  m.box(door,front+2,0,11,4,1.2,0x8f918d);
  m.box(x,y,h,w+2,d+2,1.5,wall);
  m.box(x,y,h+1.5,w-1,d-1,.4,0x6c7475);
  if(utility) {
    for(const s of [-1,1]) {
      const u=x+s*w*.22;
      m.box(u,y,h+1.9,w*.33,d*.65,1.1,frame);
      m.box(u,y,h+3,w*.3,d*.6,.5,glass);
      for(const q of [-1,0,1]) m.box(u,y+q*d*.16,h+3.5,w*.32,.54,.4,frame);
    }
  } else if(!podium) {
    if(age===12 && w>=23 && d>=14){
      for(const q of [-1,1]){
        m.box(x+w*.19,y+q*d*.29,h+2,w*.43,.76,4.85,frame);
        for(let j=0;j<3;j++)m.box(x+w*.19,y+q*d*.29,h+3+j*1.35,w*.43,1.15,.46,0xb6bfbe);
      }
      m.joint([x-w*.21,y,h+2.57],[x+w*.12,y,h+2.57],.58,frame);
    }
    m.box(x+w*.19,y-1,h+1.9,w*.32,d*.42,3.5,wall);
    for(let i=0;i<3;i++) m.box(x+w*.19,y-1+d*.21,h+2.4+i*.9,w*.26,.55,.48,frame);
    m.round(x-w*.21,y,h+1.9,3,1.5,frame,1,12);
    m.round(x-w*.21,y,h+3.4,2.4,.25,0x232c30,1,12);
  }
  if(age===13) {
    // Recess the glass behind white external ribs and a projecting sunshade.
    for(const s of [-1,1]) {
      const u=x+s*(w/2-1);
      m.box(u,y,2,2,d+3,h,0xc8cfcd);
      m.joint([u,front+1,2],[u-s*3,front+1,h+2],.76,0xa4b6ba);
      if(podium && s<0) continue;
      for(const v of [-1,1]) m.box(x+s*w*.38,y+v*d*.3,h+1.9,.8,.8,3,frame);
      m.box(x+s*w*.26,y,h+4.9,w*.42,d*.82,.85,frame);
      for(let j=0;j<4;j++)
        m.box(x+s*w*.26,y+(j-1.5)*d*.19,h+5.8,w*.39,d*.17,.4,finish.glass+0x29445b);
    }
    m.box(x,front+1,h, w+3,4,1.65,0xd4d8cd);
  }
  encodeMasonry(m,first);
}

// Reflector, feed and stays rotate in one local frame about the pedestal.
function radarStation(m,age,high,t,flag) {
  const steel=finish.steel+0x6a7577, trim=0xcac9b8, digital=age>=12;
  modernBlock(m,age,-15,-5,28,29,high ? 25 : 17);
  const z=high ? 35 : 28, r=high ? 15 : 12;
  m.round(13,4,-1,12,4,0x81807a,.9,12);
  for(const s of [-1,1]) for(const q of [-1,1]) {
    const foot=[13+s*7,4+q*7,3], head=[13+s*3,4+q*3,z-5];
    m.joint(foot,head,1.23,steel);
    m.joint(foot,[13-s*3,4+q*3,z-5],.52,steel);
  }
  m.round(13,4,z-6,6,2,0x434c51,1,12);
  m.round(13,4,z-4,3.5,5,steel,.78,10);
  const a=.68*Math.sin(t*.91), c=Math.cos(a), s=Math.sin(a);
  const turn=(x,y,h)=>[13+x*c-y*s,4+x*s+y*c,z+h];
  const rim=(i,f)=>{
    const angle=i*Math.PI/10, v=r*f*Math.sin(angle), depth=r*f*f*.33;
    return turn(r*f*Math.cos(angle),.67*depth-.742*v,.742*depth+.67*v);
  };
  const feed=turn(0,r*.6,r*.665);
  for(let i=0;i<20;i++) {
    m.tri(turn(0,0,0),rim(i,.55),rim(i+1,.55),0x9fa8a4);
    m.quad(rim(i,.55),rim(i,1),rim(i+1,1),rim(i+1,.55),i%2 ? trim : 0xb5bcb6);
    m.joint(rim(i,1),rim(i+1,1),.48,steel);
    if(i%5===0) m.joint(rim(i,1),feed,.38,steel);
    if(i%2===0) m.joint(turn(0,0,-1),rim(i,1),.4,steel);
  }
  m.joint(feed,turn(0,r*.72,r*.797),1.32,0x454d51);
  if(high || digital) {
    m.joint([-24,-12,0],[-24,-12,44],.8,steel);
    for(const h of [33,39]) m.box(-24,-12,h,8,1,1,steel);
    m.round(-24,-12,44,.88,1.3,0xbd4031,1,8);
  }
  m.box(-15,8,12,9,2,1.3,flag);
}

function researchCampus(m,b,age,flag) {
  const tier=levelOfWard(b), h=16+tier*4;
  modernBlock(m,age,0,-12,53,19,h);
  if(tier) for(const s of [-1,1]) modernBlock(m,age,s*22,9,13,21,15+tier*2);
  for(const x of [-10,10]) {
    m.box(x,15,0,6,9,2,0x8c8b7e);
    m.box(x,15,2,5,8,2,finish.foliage+0x526137);
    m.box(x,3,0,1,1,12,0x657078);
  }
  m.box(0,2,12,23,5,1,flag);
  if(tier>=2) {
    m.box(0,-11,h+2,12,12,5,0x747b79);
    m.round(0,-11,h+7,6,4,0xb6bcc1,.86,12);
    m.round(0,-11,h+11,5.2,3,0xdcdedb,.36,12);
  }
  if(tier===3) {
    m.box(0,12,15,33,6,7,finish.glass+0x386573);
    for(const z of [14,22]) m.box(0,12,z,33,7,1,0xb5b9b8);
    for(let i=-12;i<=12;i+=4) m.box(i,15.2,15,.5,.5,7,0x414f52);
  }
}

function roboticsCell(m,age,high,t) {
  modernBlock(m,age,0,-13,54,17,high ? 26 : 18,true,-12);
  const steel=finish.steel+0x48545a, ochre=0xc77a32;
  // Inspection cameras hang above the full reach of the articulated arms.
  for(const x of [-26,26]){
    m.box(x,4,2,2,3,29,steel);
    m.joint([x,19,2],[x,4,27],1,steel);
  }
  m.box(0,4,31,55,4,2,0xb9c8ca);
  for(const x of high?[-10,10]:[0]){
    m.box(x,4,27,6,6,4,steel);
    m.round(x,4,25,2,2,finish.glass+0x275a61);
  }
  if(age===13)for(const x of [-19,19])m.box(x,4,33,13,8,1,finish.glass+0x36536a);
  m.box(0,11,-1,55,23,3,finish.stone+0x7a827f);
  for(const s of [-1,1]) {
    m.box(s*25,11,2,.54,21,.13,0xc8a34f);
    for(const y of [2,20]) {
      m.box(s*26,y,2,1.1,1.1,8,steel);
      m.box(s*26,y,8,1.3,1.3,1,ochre);
    }
    m.joint([s*26,2,9],[s*26,20,9],.53,ochre);
  }
  m.box(0,11,2,12,22,4,steel);
  for(let j=0;j<9;j++) m.box(0,1+j*2.5,6,11,1.8,.5,0x9da9a8);
  m.box(0,11,6.5,9,10,2,0x3f4546);
  m.box(0,11,8.5,6,7,1,0x758488);
  for(const side of high ? [-1,1] : [-1]) {
    const x=side*19, y=11+side*3;
    m.round(x,y,2,5,5,steel,.9,10);
    m.round(x,y,7,4,4,ochre,.75,10);
    // Solve the elbow for two fixed length links along the work plane.
    const phase=t*1.7+side, dx=side*(3+Math.sin(phase)*2)-x, dz=4+3*Math.cos(phase);
    const link=11, offset=Math.sqrt(link*link/(dx*dx+dz*dz)-.25);
    const shoulder=[x,y,11], elbow=[x+dx/2+side*dz*offset,y,11+dz/2-side*dx*offset];
    const wrist=[x+dx,y,11+dz];
    m.joint(shoulder,elbow,2.45,ochre,1.81);
    m.joint(elbow,wrist,1.95,ochre,1.25);
    for(const p of [shoulder,elbow,wrist]) m.joint([p[0],y-2.3,p[2]],[p[0],y+2.3,p[2]],2,steel);
    for(const s of [-1,1]) m.joint([wrist[0]+s,y,wrist[2]],[wrist[0]+s*1.6,y,wrist[2]-2.4],.43,steel);
  }
  if(!high) for(const y of [6,16]) {
    m.box(19,y,2,10,8,6,0x586264);
    m.box(19,y,8,9,7,1,0xbdc0b3);
  }
}

const siloHatch=[15,15,7];
// The lift runs inside the gantry. Readiness and launch orders stay in
// the simulation, independent of this repeating service animation.
function launchYard(m,b,t,flag) {
  const port=b.improved || b.level>0, steel=finish.steel+0x535f62;
  const white=0xd9dad0, paint=0xb35b35, gold=0xc59048;
  const x=13, y=-5, h=port ? 60 : 51;
  m.box(0,0,-2,61,50,4,0x747975);
  m.round(x,y,2,15,4,steel,.93,16);
  m.round(x,y,6,12,1,0x2e3438,1,16);
  for(const s of [-1,1]) {
    m.box(x+s*10,y,7,3,12,4,steel);
    m.box(x+s*10,y,11,3.4,13,.7,gold);
    m.box(s*29,0,2,.6,46,.14,white);
  }
  for(const u of [-6,1]) for(const v of [-11,-4]) m.box(u,v,2,1.2,1.2,h,steel);
  for(let i=0;i<Math.floor(h/8);i++) {
    const z=2+i*8;
    m.joint([-6,-4,z],[1,-4,z+8],.65,steel);
    m.joint([-6,-11,z+8],[-6,-4,z],.65,steel);
    m.box(-2.5,-7.5,z+7,9,9,.9,i%2 ? paint : steel);
  }
  for(const z of [h-17,h-3]) {
    m.box(3,-6,z,10,3,1.5,steel);
    m.joint([0,-6,z-6],[7,-6,z],.7,steel);
  }
  const lift=7+(h-12)*(.5+.5*Math.sin(t*.61));
  m.box(-2.5,-2,lift,7,3,5,gold);
  m.box(-2.5,-.4,lift+2,5,.4,2,0x273439);
  m.box(-2.5,-2,lift+5,7,4,.7,steel);
  if(b.level>=2){
    // Hardened service plant behind the buried launch tube. The civilian
    // port's exposed booster would read as a second, stationary missile.
    m.box(14,-9,2,23,23,8,0x696e69);
    m.band(14,-9,10,24,24,3,0x979a90,.91);
    for(const u of [9,19]){
      m.round(u,-10,13,4.3,17,0x8d938e,1,12);
      m.round(u,-10,30,4.3,2,0xaab0aa,.48,12);
      for(const z of [15,24,29])m.round(u,-10,z,4.49,.86,steel,1,12);
      m.joint([u,-10,32],[u,-10,34],.71,steel);
      m.joint([u,-10,34],[u,-2,34],.71,steel);
      m.joint([u,-2,34],[u,-2,12],.71,steel);
    }
    m.box(-2,-7,h,10,10,2,steel);
    m.round(-2,-7,h+2,1,11,steel);
    m.round(-2,-7,h+13,1.2,1.5,paint);
    for(const s of [-1,1]){
      m.box(15,15+9*s,2,28,1.25,2.5,steel);
      for(let i=0;i<5;i++)m.box(4+i*5.4,15+9*s,4.5,2,1.3,.28,gold);
    }
  } else {
    m.round(x,y,7,5.4,5,steel,.87,12);
    m.round(x,y,12,5.7,h-12,white,1,16);
    for(const z of [14,h-14,h-4]) m.round(x,y,z,5.85,1.7,z===14 ? paint : steel,1,16);
    m.round(x,y,h,5.7,5,white,.79,16);
    m.round(x,y,h+5,4.5,8,white,.08,16);
    if(port) for(const s of [-1,1]) {
      m.round(x+8*s,y,11,2.46,27,white,1,10);
      m.round(x+8*s,y,38,2.46,6,paint,.07,10);
      m.round(x+8*s,y,12,2.58,2,steel,1,10);
    }
  }
  modernBlock(m,13,-18,-9,18,21,port ? 24 : 16);
  if(b.level>=1) {
    m.box(-12,13,2,30,16,11,0x889392);
    m.box(-12,21,7,26,1,4,finish.glass+0x203745);
    m.box(-12,13,13,31,18,1.6,white);
    for(const u of [-23,-16,-9,-2]) m.box(u,21,6,1,1.6,6,steel);
    m.round(-17,12,14.6,4,5,0xadb5ae,.55,12);
    m.box(-12,21.6,4,24,.4,1,flag);
  } else for(const u of port ? [-21,-10] : [-21]) {
    m.round(u,14,2,4.5,10,white,1,12);
    m.round(u,14,12,4.5,2,steel,.45,12);
    m.round(u,14,7,4.6,1,paint,1,12);
  }
  if(b.level>=2) {
    const [hx,hy,hz]=siloHatch;
    m.round(hx,hy,hz-5,10,3,steel,.94,16);
    m.round(hx,hy,hz-2,8.5,.6,0x292d31,1,16);
    for(const s of [-1,1]) {
      m.box(hx+s*4,hy,hz-1.4,7.5,12,1.3,0xa4aaa5);
      m.box(hx+s*4,hy,hz,6,.8,.3,gold);
    }
  }
}

function gardenArcology(m,flag) {
  const frame=0xc2cbc8, glass=finish.glass+0x315968;
  m.box(0,0,-2,54,36,5,0x697370);
  for(let i=0;i<6;i++) {
    const w=50-i*5, d=32-2*i, z=3+i*10;
    m.box(0,0,z,w,d,1.5,frame);
    m.box(0,0,z+1.5,w-6,d-6,8.6,glass);
    for(let x=-w/2+3;x<w/2-2;x+=5) m.box(x,d/2-3,z+1.5,.61,1,8.6,frame);
    for(let y=-d/2+3;y<d/2-2;y+=5) m.box(-w/2+3,y,z+1.5,1,.61,8.6,frame);
    for(const s of [-1,1]) {
      for(let j=0;j<3;j++) {
        const x=s*(w/2-2-j*3);
        if(i===0 && Math.abs(x)<7) continue;
        m.round(x,d/2-1.6,z+1.5,1.65,2.4+j%2,finish.foliage+(j%2 ? 0x536b31 : 0x385739),.67,7);
      }
      m.box(s*(w/2-1.4),0,z+1.5,2.1,d-6,2,finish.foliage+0x456434);
    }
  }
  m.box(0,0,63,22,18,1.7,frame);
  m.band(0,0,64.7,18,14,5,glass,.68);
  m.box(0,13,3,9,2,8,0x1e2c32);
  m.box(0,15,11,12,6,1,flag);
  m.box(0,17,0,12,6,3,0x8c9593);
}

// A working bay in front of the permanent workshop. Keep the operator and
// tools in the dynamic mesh even when the building itself is cached.
// At impact the centre of the hammer face meets the hot bar at z=11.58.
// Rotate the handle and striking face together about the working hand.
function smithHammer(hand,lift){
  const angle=1.43*lift;
  const along=Math.cos(angle), up=Math.sin(angle);
  const point=(length,face)=>[
    hand[0]-.8*(length*along-face*up),
    hand[1]+.6*(length*along-face*up),
    hand[2]+length*up+face*along
  ];
  return {butt:point(-1,0), head:point(4,0), face:point(4,-1.02), peen:point(4,1.22)};
}

function workshopBay(m,b,age,t) {
  placeBuilding(m,b);
  const smith=age<8, digital=age>=11;
  const x=smith?-2:0,y=smith?25:21;
  const p=(u,v,z)=>[x+u,y+v,z];
  const box=(u,v,z,w,d,h,c)=>m.box(...p(u,v,z),w,d,h,c);
  const rod=(a,b,r,c,s=r)=>m.joint(p(...a),p(...b),r,c,s);
  const steel=finish.steel+0x555c5d, wood=finish.wood+0x785438;
  const live=b.producing && !b.offline && !b.reviewing, skin=0xa97050;
  const coat=finish.cloth+(digital?0x355d66:smith?0x936039:0x4b535c);
  const phase=live ? (t*(smith?1.14:.72)+b.id*.31)%1 : 0;
  const rise=smith ? phase<.64 ? phase/.64 : (1-phase)/.36 : phase*2;
  const lift=Math.sin(rise*Math.PI*.5)**2;
  const press=1-lift;
  const bench=smith?wood:steel;
  for(const i of [-1,1]) {
    box(6*i,7,0,1.5,4.6,8,bench);
    rod([6*i,5,2],[6*i,9,7],.55,bench);
  }
  box(0,7,7.9,15,5,1.2,smith?wood:0x9b9687);
  if(smith) {
    box(0,7,9.1,6,4,1.4,steel);
    rod([-3.4,7,11],[3,7,11],.58,live?0xe28537:steel);
  } else if(!digital) {
    // Upright belt drill with a feed lever and work clamp.
    rod([4,7,9],[4,7,23],1.3,steel);
    box(2,7,21,7,4,3,0x3b5147);
    for(const z of [24,25])m.round(...p(1,7,z),1.7,1,steel,.94,8);
    rod([0,7,21],[0,7,10+lift*4],.61,steel);
    box(0,7,9.1,4,3,1,0x494744);
    rod([4,6,19],[3,4,13+lift*4],.45,steel);
  } else {
    // Test console and a probe that follows a rail across the component.
    box(4,8,9,5,2,8,0x30393b);
    box(4,6.9,12,4.3,.4,4,live?0x77b6ac:0x243433);
    box(-2,7,9.1,6,3,.6,0x305b50);
    box(-2,8,14,8,1,1,steel);
    const probe=-4+lift*4;
    box(probe,7.5,12,1.8,2,3,0xa5a8a0);
    rod([probe,7,12],[probe,7,9.8],.28,steel);
  }
  if(!live)return;
  // Follow the tool cycle. Hot scale breaks away on impact, while a drill
  // leaves a coil of shavings and the test head illuminates a single contact.
  if(smith){
    m.vents?.push([...m.point(p(0,7,11)),b.x,b.y,"forge"]);
    if(!m.stillBanners && phase<.24) for(let i=0;i<7;i++){
      const a=phase/.24, dir=i*2.4+b.id;
      const fragment=(u)=>[.35+Math.cos(dir)*u*(6+i),7+Math.sin(dir)*u*5,
        11.5+(7+i)*u-18*u*u];
      rod(fragment(a),fragment(a+.046),.19,a<.34?0xffcf6b:0xd37533,.07);
    }
  } else if(!digital){
    const curl=(j)=>[.7+j*.28,6.1+.51*Math.cos(j*1.4),10+.51*Math.sin(j*1.4)];
    for(let j=0;j<10;j++) rod(curl(j),curl(j+1),.13,0xb8b4a7);
  } else {
    for(let j=0;j<5;j++)
      box(-4+j,6.3,9.72,.58,.68,.18,Math.abs(j-4*lift)<.5?0xa9e3bf:0xb88b54);
  }
  // The same hammer head that strikes the blank drives the wrist position.
  const lean=.55+press*.9;
  const shoulder=16.34-.58*press;
  for(const i of [-1,1]){
    rod([i*1.55,0,10],[i*2.1,.7,5.5],1.65,0x393a38,1.26);
    rod([i*2.1,.7,5.5],[i*2.5,-.5,1.4],1.27,0x393a38,.93);
    rod([i*2.5,-.5,1],[i*2.5,1.6,1],1.12,0x372c25);
  }
  // The ribs pitch toward the bench while the hips stay over the feet.
  const ring=(i,w,d,v,h)=>p(w*Math.cos(i*Math.PI/4),v+d*Math.sin(i*Math.PI/4),h);
  for(let i=0;i<8;i++){
    const hip=j=>ring(j,2.52,1.88,0,8.8);
    const waist=j=>ring(j,2.08,1.62,lean*.26,11.7);
    const chest=j=>ring(j,3.03,1.88,lean,shoulder-.4);
    const neck=j=>ring(j,1.17,1.07,lean+.26,shoulder+.72);
    m.quad(hip(i),hip(i+1),waist(i+1),waist(i),coat);
    m.quad(waist(i),waist(i+1),chest(i+1),chest(i),coat);
    m.quad(chest(i),chest(i+1),neck(i+1),neck(i),coat);
  }
  const hide=0x523727;
  m.band(...p(0,lean*.26,11),4.92,3.82,.74,hide,1,8);
  if(smith){
    m.quad(p(-2.8,2,7),p(2.8,2,7),p(1.97,lean+2,shoulder),p(-1.97,lean+2,shoulder),hide);
    for(const s of [-1,1]) rod([s*1.7,lean+2,shoulder],[s*1.2,lean,shoulder+.8],.25,hide);
  }
  const head=lean+.85+.46*press;
  rod([0,lean,shoulder],[0,head,shoulder+1.75],1.09,skin);
  m.band(...p(0,head,shoulder+1.15),2.51,2.75,2.44,skin,1.21,8);
  rod([0,head+1,shoulder+2.4],[0,head+1.79,shoulder+2.1],.49,skin,.21);
  m.round(...p(0,head-.37,shoulder+2.89),1.82,1.55,digital?0xe2d7b0:0x332b24,.68,9);
  if(!smith)box(0,head+.43,shoulder+3.11,3.84,4.22,.42,digital?0xc9bc95:0x392d26);
  const left=[-3,5.4,11.8+lift*.5];
  const hand=smith?[3.55,4.6-lift,12.6+lift*4]:digital?[2.5,5,11+lift]:[3,4,13+lift*4];
  for(const [i,grip] of [[-1,left],[1,hand]]){
    const elbow=[i*(3.52+(i>0?.65*lift:0)),lean+1.24,(grip[2]+shoulder)*.5-1.71];
    rod([i*2.46,lean,shoulder-.53],elbow,1.31,coat,.98);
    rod(elbow,grip,1.06,smith?skin:coat,.77);
    m.round(...p(...grip),.87,1.3,skin,.9,6);
  }
  if(smith){
    const hammer=smithHammer(hand,lift);
    rod(hammer.butt,hammer.head,.43,wood,.34);
    rod(hammer.face,hammer.head,.96,steel,.86);
    rod(hammer.head,hammer.peen,.86,steel,.48);
    rod(left,[-1,7,11.1],.36,steel);
  }
}

// Only the assigned depot responds. A load remains on the carrier until
// the simulation credits it, even if the worker changes direction.
function deliveryApproach(b,workers){
  if(b.side!==0 || b.work!==100 || b.hp<=0 || b.offline) return 0;
  let approach=0;
  for(const w of workers){
    if(w.side!==b.side || !w.load || w.destination?.site!==b.id || !w.route?.length) continue;
    const d=Math.hypot(w.x-b.x,w.y-b.y);
    approach=Math.max(approach,clamp((96-d)/50,0,1));
  }
  return approach*approach*(3-2*approach);
}

function receivingBay(m,b,age,t,approach){
  placeBuilding(m,b);
  const mill=age>=9, automatic=age>=11;
  const oak=finish.wood+0x846040, iron=finish.steel+0x535b5b;
  const post=mill?iron:oak, edge=mill?0xc89b4e:finish.wood+0xb08b55;
  // Skids, log ends and retaining pins alongside the open lane.
  for(const x of [-20,-9]){
    m.box(x,23,0,2,10,1.2,post);
    for(const y of [19,27]) m.box(x,y,0,1,1,6,post);
  }
  for(let i=0;i<5;i++){
    const y=20.6+(i%3)*2.4+(i>=3?1.2:0), z=i<3?2.4:4.45;
    const end=-5-i%2;
    felledLog(m,-24+i%3,y,z,end,i%2?.22:-.18,1.21);
    m.joint([end,y,z],[end+.15,y,z],1.23,0x96653d);
  }
  // Four timber courses and the upper lash reach about 18 above the apron.
  const lintel=24;
  for(const x of [-2,16]){
    m.box(x,23,0,1.7,2,lintel,post);
    m.box(x,23,0,2.3,2.4,2.4,iron);
    m.joint([x,23,lintel-5],[x+(x<0?4:-4),23,lintel],1.1,post);
  }
  m.box(7,23,lintel,21,2,1.5,post);
  const z=1+(lintel-5)*approach;
  for(const x of [-1,15]) m.joint([x,24,lintel+1],[x,24,z+3],.38,mill?iron:0xbca476);
  for(const dz of [0,2]) m.box(7,24,z+dz,17,1,1,edge);
  for(const x of [0,7,14]) m.box(x,24.6,z,1,.5,3,post);
  if(mill){
    m.box(7,23,0,15,11,.45,iron);
    for(const x of [1,13]) m.box(x,23,.45,.9,11,.24,edge);
    for(let y=19;y<=27;y+=2) m.box(7,y,.45,10,.42,.18,0x838379);
  }
  // The receiving counter stays staffed under a roll-out canvas or metal hood.
  const front=state.info.weather?.[0];
  if(front && (front.kind==="Rain" || front.kind==="Snow")){
    const ageInFront=weatherAge(front,b.x);
    const cover=clamp(Math.min(ageInFront,front.duration-ageInFront)/2,0,1);
    if(cover>0){
      const end=18+11*cover, height=18-3*cover;
      const cloth=mill?iron:finish.cloth+0xb59663;
      for(const x of [16,26]){
        m.box(x,18,0,1,1,18,post);
        m.joint([x,18,12],[x,end,height],.7,post);
      }
      m.quad([15,18,18],[27,18,18],[27,end,height],[15,end,height],cloth);
      m.box(21,end,height-1,12,.7,1,edge);
      if(front.kind==="Snow") m.quad([15,18,18.2],[27,18,18.2],[27,end,height+.2],[15,end,height+.2],0xc6cdd0);
    }
  }
  if(automatic){
    m.box(18,23,0,3,3,11,iron);
    m.box(18,24.6,8,2,.4,1,approach>.8?0x72c59b:0x975434);
    return;
  }
  // A yard hand works the winding drum from beside the upright.
  const skin=0xae7754, coat=finish.cloth+(mill?0x435865:0x90704b);
  const angle=approach*6.28;
  m.joint([16,23,7],[19,23,7],2.6,post);
  const grip=[19,23+1.6*Math.cos(angle),7+1.6*Math.sin(angle)];
  m.joint([19,23,7],grip,.58,iron);
  for(const s of [-1,1]){
    m.joint([22,23+s,5],[22+s,23+s,.4],1.64,0x4f4133);
    m.box(21.6+s,23+s,0,2,1.4,.86,0x382b21);
  }
  const lean=.22*Math.sin(t*2+b.id);
  m.band(22,23,5,3.1,4,4+lean,coat,1.08);
  m.round(21.6,23,9+lean,1.42,2.6,skin,.91,8);
  m.round(21.6,23,10.8+lean,1.62,1.28,mill?0xa27338:0x443020,.68,8);
  for(const s of [-1,1]){
    const elbow=[21,23+2*s,7+lean];
    m.joint([22,23+1.65*s,8.5+lean],elbow,1.26,coat);
    m.joint(elbow,s<0?grip:[20,24,5],.87,skin);
  }
}

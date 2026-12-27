// Recruitment identity stays with a commander across epoch changes.
const heroLooks=Object.create(null);
function equipHeroes({keys,weapons}) {
  const cloth=[0x826043,0x91573a,0x94683d,0x884239,0x604b43,0x656a6d,0x663b32,
    0x303e5a,0x48573d,0x635d42,0x484f42,0x454e47,0x394650,0x444b50];
  for (const [i,kind] of Array.from(keys).entries()) {
    const age=i>>1, war=i%2===0, weapon=weapons[i];
    heroLooks[kind]={age,war,weapon,cloth:war ? cloth[age] : age<6 ? 0xc3af87 : age<10 ? 0x827662 : 0x82918c};
    if (weapon==="musket") stockArms[kind]=stockArms["Æ"];
    if (weapon==="rifle") stockArms[kind]={...stockArms["Ê"],rapid:false};
    if (weapon==="burst") stockArms[kind]=stockArms[age===9 ? "Ì" : "Ð"];
    if (weapon==="laser") stockArms[kind]={clip:"carbineBurst",release:.18,length:age===12 ? 14 : 12,beam:true};
  }
}

function beamCarbine(m,arm,axis,war,charge) {
  const steel=finish.steel+0x41494d, ceramic=war ? 0x727a7c : 0xb7b8ac;
  const rod=(a,b,r,c,end=r)=>m.joint(a,b,r,c,end);
  rod(axis(-5,0,-1),axis(1),1.27,steel,.77);
  rod(axis(0),axis(1,0,-2.6),.61,steel);
  rod(axis(0,0,.5),axis(6,0,.5),1.38,ceramic,1.08);
  rod(axis(1,0,1.96),axis(4,0,1.96),.61,steel);
  rod(axis(5,0,.72),stockTip(axis,arm),.91,steel,.61);
  for (const s of [-1,1]) {
    rod(axis(5,s,.72),axis(arm.length-1-charge,s,.72),.54,ceramic,.37);
    for (let d=2;d<=4;d++)
      rod(axis(d,s*1.25,.5),axis(d+.53,s*1.25,.5),.32,charge>.5 ? 0xb5f6ff : 0x467888);
  }
}

// Early commanders use the infantry sockets. Keep the drawing cheek
// clear on archers and the rein hand free on both mounted commanders.
function earlyHeroKit(m,age,war,anchor,coat,phase,cycle,gait,reach,height) {
  const [x,y,z]=anchor(6), [a,b,h]=anchor(9);
  const leather=0x583823, bone=0xd6c3a1, bronze=finish.steel+0xb18248;
  const iron=finish.steel+0x616966, gold=finish.steel+0xc49c59, linen=finish.cloth+0xc9b995;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  const crown=(base,width,rise,c,taper)=>m.band(x+.36,y,z+base,width,width*.94,rise,c,taper,12);
  const mounted=war && (age===2 || age===5);
  const sway=gait*Math.sin(cycle);
  if (mounted) {
    // Overlapping bronze scales and a brass-edged gorget distinguish
    // the riders even where the lance obscures the front of the coat.
    for (const s of [-1,1]) {
      const early=age===2;
      for (let j=0;j<(early ? 3 : 2);j++) {
        const level=z-3.8+1.28*j;
        m.band(x,y+s*(4.04-.26*j),level,5.34,3.67,1.72,early ? bronze : iron,.84,8);
        m.band(x,y+s*(4.04-.26*j),level,5.42,3.78,.31,gold,.98,8);
      }
      if (!early) rod([x+1,y+s*2.6,z],[x+3.4,y,z-1.45],.63,gold);
    }
    return;
  }
  m.band(a,b,h,8.3,9.3,1.34,leather,.97,10);
  if (!war) {
    // Field implements hang from the hip below the quiver.
    const dye=[0x8b4227,0x465d51,0x394e66,0x6b4f3b,0x917d55,0x523953][age];
    const cloth=finish.cloth+dye;
    m.band(x,y,z-2.27,8.87,10.55,2.4,cloth,.66,10);
    m.band(a,b,h-3,9.22,10.14,3.14,cloth,.86,10);
    m.band(a,b,h-3,9.3,10.2,.36,linen,.98,10);
    const pouch=[a+1,b-4.4,h-1];
    m.band(...pouch,4.1,2.85,3.12,leather,.94,8);
    m.box(a+1,b-5.78,h+.37,.87,.41,.71,gold);
    if (age===0) {
      // Pigmented head wrap, bone pins and a covered ember pot.
      crown(3.46,5.92,2.74,cloth,.82);
      crown(3.55,6.08,.61,linen,.99);
      for (const s of [-1,1]) rod([x-1,y,z+5.1],[x-4,y+s*1.4,z+8.12],.42,bone,.16);
      m.band(a-1.4,b-4,h-1.54,2.94,3.2,3.6,0x8b492f,.85,8);
      m.band(a-1.4,b-4,h+1.95,2.76,2.93,.55,leather,.82,8);
    } else if (age===1) {
      crown(3.36,5.76,3.37,cloth,.6);
      crown(3.7,5.91,.71,bronze,.98);
      rod([a-1,b-4,h-2],[a+1,b-4,h+4.1],.37,leather);
      rod([a-.84,b-4,h+4.7],[a+3.1,b-4,h+3.5],.77,bronze,.2);
    } else if (age===2) {
      crown(3.68,5.73,4.1,cloth,.66);
      crown(6.87,4.44,.52,gold,.96);
      for (const j of [0,1]) rod([a-1+j,b-4.91,h-1],[a+.6+j,b-4.91,h+3.4+j],.67,bone);
    } else if (age===3) {
      crown(3.46,7.19,.63,iron,.87);
      crown(4,5.86,2.67,iron,.56);
      crown(4.25,5.86,.52,bronze,.94);
      rod([x-1,y-3.42,z-.2],[a+2,b-3,h],.69,leather);
      rod([a+1,b-5,h+2.25],[a+1,b-5,h+5.73],.44,0x9a6233);
      rod([a-.54,b-5,h+5.73],[a+2.54,b-5,h+5.73],.82,iron);
    } else if (age===4) {
      crown(3.62,8.26,.52,linen,.83);
      crown(4,5.86,2.44,linen,.76);
      crown(4.12,5.91,.52,cloth,.95);
      for (const s of [-1,1]) rod([a+1,b-5.6,h+3.77],[a+1+s*1.49,b-5.6,h-.37],.27,bronze,.09);
      m.round(a+1,b-5.6,h+3.73,.55,.65,gold);
    } else {
      crown(3.26,6.25,3.15,cloth,.82);
      rod([x,y,z+5.5],[x-4.63,y,z+5.31+sway*.51],1.81,cloth,.34);
      const book=[a-1,b-4.35,h-.9];
      m.box(...book,3.25,1.9,4.4,bone);
      for (const s of [-1,1]) m.box(a-1,b-4.35+s,h-.9,3.62,.32,4.68,0x703727);
      m.box(a-1,b-5.56,h+.91,3.74,.28,.64,gold);
    }
    return;
  }

  const metal=age===1 ? bronze : age===0 ? 0x6c685d : iron;
  if (age===0) {
    // Shaggy hide over one shoulder, tapering to a row of tooth toggles.
    crown(3.38,5.83,1.22,leather,.95);
    for (let j=-2;j<=2;j++) {
      rod([x+j,y-3.3,z],[x+j,y-4.54,z-3.7-Math.cos(j)],1.34,j%2 ? 0x80583c : 0x65452f,.34);
      rod([x+3.06,y+j*.86,z-1],[x+3.4,y+j*.86,z-2.48-.64*Math.cos(j)],.41,bone,.07);
    }
    rod([x-1,y-1.7,z+4],[x-4,y-2.15,z+9],.67,0xbfa278,.08);
  } else {
    const shell=age===4 ? bronze : metal;
    crown(3.5,6.34,.64,gold,.98);
    crown(4.1,5.98,2.67,shell,.6);
    crown(6.72,3.68,age===1 ? 1.82 : .68,shell,.22);
    for (const s of [-1,1]) {
      rod([x+.2,y+s*2.48,z+4],[x+1.3,y+s*2.06,z+1.37],.92,shell,.52);
      m.band(x,y+s*3.74,z-2.58,4.65,3.74,2.83,shell,.67,8);
    }
    if (age===3) {
      crown(3.6,8.45,.68,iron,.74);
      rod([x,y,z+6.8],[x-2.1,y,z+9.55],.75,gold,.38);
      rod([x-2.1,y,z+9.55],[x-6,y,z+6+sway],1.03,coat,.14);
    } else if (age===4) {
      for (let i=-4;i<=3;i++) {
        const top=z+10.11-.17*i*i;
        rod([x+i*.48,y,z+6],[x+i*.97,y,top],.72,0x7d2c20,.57);
      }
      rod([x+3,y,z+4.12],[x+3.3,y,z+2],.42,bronze,.26);
    }
    for (let j=0;j<3;j++)
      m.band(a,b,h-2+j*1.34,9.07,9.6,1.3,j%2 ? leather : shell,.89,10);
  }

  const left=anchor(0), right=anchor(3);
  // A timber backing and raised metal rim around the left-hand boss.
  const radius=[3.43,4.86,0,5.59,6.25][age];
  const face=(i,depth,size=1)=>{
    const angle=i*Math.PI/8;
    return [left[0]+depth,left[1]+radius*size*Math.cos(angle),left[2]+radius*size*Math.sin(angle)];
  };
  const boss=face(0,2.1,0);
  for (let i=0;i<16;i++) {
    m.tri(face(i,1),face(i+1,1),boss,age===0 ? leather : i%4===0 ? metal : coat);
    m.quad(face(i,1),face(i,1.02,1.08),face(i+1,1.02,1.08),face(i+1,1),age ? gold : bone);
    m.quad(face(i,1.02,1.08),face(i,.33,1.08),face(i+1,.33,1.08),face(i+1,1.02,1.08),leather);
  }
  rod(left,boss,1.08,leather);
  rod(boss,face(0,2.94,0),1.64,metal,.71);

  // Follow the wrist arc, letting the haft slide through the grip when
  // the opponent closes. The weapon keeps its length during the cut.
  const arc=[.81,1.4,1.83,1.08,0,-.34,-.45,.21,.81];
  const pos=phase*8,i=Math.min(7,Math.floor(pos)),drive=Math.sin(Math.PI*phase)**4;
  const forward=Math.max(.1,reach-right[0]), rise=height-right[2];
  const pitch=arc[i]+(arc[i+1]-arc[i])*(pos-i)+drive*Math.atan2(rise,Math.hypot(forward,right[1]));
  const yaw=-drive*Math.atan2(right[1],forward);
  const slide=drive*clamp(Math.hypot(forward,right[1],rise)-26,-21,4);
  const along=(d,w=0)=>{
    const v=(d+slide)*Math.cos(pitch)-w*Math.sin(pitch);
    return [right[0]+v*Math.cos(yaw),right[1]+v*Math.sin(yaw),right[2]+(d+slide)*Math.sin(pitch)+w*Math.cos(pitch)];
  };
  rod(along(-5),along(22),.64,0x88592e,.46);
  rod(along(-5),along(-3.86),.71,age ? metal : bone);
  rod(along(20),along(22),.78,leather);
  if (age===0) {
    rod(along(21),along(24),1.13,metal,2.07);
    rod(along(24),along(26),2.07,metal,.39);
    rod(along(22),along(22.6),1.79,bone);
  } else if (age===1 || age===3) {
    const blade=age===1 ? -4.1 : -2.75;
    rod(along(21,1.19),along(21,blade),1.14,metal,2.25);
    rod(along(21,blade),along(21,blade-.44),2.28,gold,.34);
    rod(along(22),along(26),.94,metal,.07);
  } else {
    rod(along(21),along(23),.62,bronze,1.21);
    rod(along(23),along(26),1.21,iron,.04);
  }
}

// Keep equipment on the back and belt. The right hand must be able to
// pass from the cartridge pouch to the muzzle without crossing a prop.
function lateHeroKit(m,age,war,anchor,coat,phase,cycle,gait) {
  const [x,y,z]=anchor(6),[a,b,h]=anchor(9);
  const graphite=finish.steel+0x343d42, steel=finish.steel+0x646e70, brass=finish.steel+0xbf9757;
  const hide=0x593724, rubber=0x292928, bone=0xd4c4a1, glass=finish.glass+0x344f57;
  const fabric=finish.cloth+coat, dark=finish.cloth+0x30383e;
  const rod=(p,q,r,c,end=r)=>m.joint(p,q,r,c,end);
  const hat=(height,w,d,t,c,taper=1)=>m.band(x+.3,y,z+height,w,d,t,c,taper,12);
  const back=(a+x)*.5-4.5;
  const pack=(width,height,color)=>{
    m.band(back,b,h+.65,4.7,width,height,color,.96,8);
    m.band(back,b,h+.59+height,4.9,width+.18,.93,color,.76,8);
    for (const s of [-1,1]) {
      const strap=[back,b+s*width*.28,h+height+1.33];
      rod([back-1.96,b+s*width*.28,h+1.54],strap,.39,rubber);
      rod(strap,[x,y+3.5*s,z-1],.48,rubber);
    }
  };
  const headset=()=>{
    for (const s of [-1,1]) {
      rod([x,y+2*s,z+2.35],[x,y+3.15*s,z+2.35],1.15,rubber);
      rod([x,y+2.81*s,z+2.65],[x,y+2.15*s,z+5.32],.36,steel);
    }
    rod([x,y+3,z+2.2],[x+2.8,y+1.64,z+1.54],.19,steel);
  };
  const goggles=(level,c)=>{
    for (const s of [-1,1]) {
      const q=y+1.14*s;
      rod([x+1.8,q,z+level],[x+2.8,q,z+level],1.07,c);
      rod([x+2.8,q,z+level],[x+3,q,z+level],.81,glass);
    }
  };
  const visor=(color)=>{
    m.band(x+1.91,y,z+2.22,4.1,5.99,2.56,color,.95,12);
    m.box(x+3.9,y-.3,z+4.05,.16,1.74,.18,0x92bcc1);
  };
  const peaked=(c)=>{
    m.band(x+1.47,y,z+3.67,7.1,5.35,.47,rubber,.9,10);
    hat(4,5.65,5.25,1.02,rubber);
    hat(5,5.8,5.45,1.68,c,1.29);
    m.round(x+3.12,y,z+4.49,.58,1.21,brass);
  };
  // Collar, waist belt and projecting shoulder seams carry team colour
  // in both the aiming and loading postures.
  m.band(a,b,h-.46,8.3,8.9,1.21,age<10 ? hide : rubber,.95,10);
  m.band(x,y,z-1.4,7.2,8.1,1.8,fabric,.78,10);
  for (const s of [-1,1]) {
    m.band(x,y+s*3.53,z-1.46,4.42,3.6,1.5,age>=11 ? steel : fabric,.74,8);
    const clasp=[x-1.12,y+s*3.23,z-.39];
    rod(clasp,[a-1.8,b+s*3.46,h+.23],.57,age<9 ? hide : rubber);
    if (war && age<10) rod(clasp,[x+.91,y+s*3.58,z-.32],.55,brass);
  }
  if (age<9) {
    // A split travelling coat drapes from the belt behind the legs.
    for (const s of [-1,1]) {
      const hem=h-6.24+gait*Math.sin(cycle)*s;
      const end=a-5.12-1.14*gait-.48*Math.sin(phase*Math.PI);
      const outer=[end,b+s*4.78,hem], inner=[end-.62,b+s*.52,hem+.62];
      m.quad([a-1,b+s*4.07,h],[a-3.48,b,h],inner,outer,war ? dark : fabric);
      rod(inner,outer,.24,war ? brass : bone);
    }
  }
  switch (age) {
    case 6:
      if (war) {
        // Slashed velvet cap with a swept pair of ostrich feathers.
        hat(3.62,9.2,8.6,.58,dark,.88);
        hat(4.17,6.14,5.9,2.19,0x73302b,1.23);
        for (const s of [-1,1]) {
          const plume=[x-2.48,y+s*.81+2,z+9.58+s*.68];
          rod([x+.58,y+2.48,z+5.01],plume,.54,bone,1.03);
          rod(plume,[x-6.53,y+2+s,z+8.7+s],1.03,bone,.07);
        }
        rod([a-1,b-4,h+1],[a-9,b-5,h-5],.56,hide,.34);
      } else {
        hat(3.76,6.24,6.03,2.44,0x63413c,1.35);
        hat(5.95,8.4,8.2,.73,dark,.68);
        pack(6.89,5.52,hide);
        // Leather-bound folios strapped across the satchel.
        for (const s of [-1,1]) {
          rod([back,b-4,h+5+s],[back,b+4,h+7+s],.94,bone);
          rod([back,b-.5,h+5.86+s],[back,b+.5,h+6.14+s],1.05,hide);
        }
      }
      break;
    case 7:
      if (war) {
        hat(3.52,6.27,5.81,2.69,dark);
        for (const s of [-1,1]) {
          const p=[x+.36,y+s*5.39,z+5.19];
          m.tri([x-2.62,y,z+3.51],[x+3.2,y,z+3.51],p,dark);
          m.tri([x+3.2,y,z+3.51],[x+.66,y,z+8.7],p,dark);
          rod(p,[x+.66,y,z+8.7],.33,brass);
        }
        rod([a-4,b+3,h],[x-3,y+4,z],1.07,brass,.64);
      } else {
        hat(3.54,9.34,9.41,.7,0xb69c65,.85);
        hat(4,5.84,5.8,2.66,0xb69c65,.77);
        hat(4.3,5.82,5.74,.63,hide);
        // Long waterproof chart case with polished end caps.
        const lo=[a-5,b-4,h-2], hi=[x-4,y+4,z+2];
        rod(lo,hi,1.43,hide);
        for (const p of [lo,hi]) m.round(...p,1.51,1.2,brass);
      }
      break;
    case 8:
      if (war) {
        peaked(0x34404a);
        pack(6.62,5.88,hide);
        rod([back,b-4,h+7.42],[back,b+4,h+7.42],1.36,0x847662);
        for (const s of [-1,1]) m.box(back,b+s*2,h+6,3,.52,2.89,hide);
      } else {
        hat(3.56,6.48,6.24,2.3,hide,.81);
        goggles(4.74,brass);
        pack(7.47,6.67,steel);
        for (const s of [-1,1]) {
          const p=[back,b+s*2.06,h+8.88];
          rod([back,b+s*2.06,h+1],p,1.52,0x965a34);
          m.round(...p,1.61,.87,brass);
          rod(p,[x-2,y+s*3,z],.41,brass);
        }
      }
      break;
    case 9:
      if (war) {
        peaked(0x656747);
        for (const s of [-1,1]) {
          m.box(a-1,b+s*4,h-1,3.76,2.4,3.6,hide);
          m.box(a-1,b+s*4,h+1.6,4,2.56,.39,brass);
        }
      } else {
        hat(3.71,8.33,7.87,.44,steel);
        hat(4.1,6.24,5.89,2.54,steel,.68);
        goggles(2.95,rubber);
        pack(6.48,6.18,0x6f5841);
        for (let j=0;j<3;j++) rod([back-2,b-2+j*2,h+5],[back-2,b-2+j*2,h+9+j],.46,steel);
      }
      break;
    case 10:
      headset();
      if (war) {
        hat(3.35,6.14,5.97,2.91,hide,.72);
        goggles(4.36,rubber);
        m.band(x,y,z-.72,8.21,8.26,1.53,bone,.77,10);
        pack(6.3,6.76,0x756044);
      } else {
        hat(3.56,7.7,7.34,.66,0x656a55);
        hat(4.18,6.46,6.23,2.18,0x656a55,.62);
        pack(8.33,9.13,0x454d39);
        rod([back,b-2,h+10],[back-2.43,b-2,h+21],.24,steel,.12);
        for (let j=0;j<3;j++) m.box(back-2.3,b,h+5+j,1,4.2,.36,rubber);
      }
      break;
    case 11:
      if (war) {
        hat(2.68,6.45,6.31,4.08,0xc1bda8,.79);
        visor(glass);
        headset();
        // Oxygen hose into a compact flight vest.
        const bend=[x+1,y+3.72,z-.32];
        rod([x+3,y,z+2.16],bend,.59,rubber);
        rod(bend,[a+1,b+3,h+2.14],.49,rubber);
      } else {
        hat(3.7,6.72,6.1,2.42,bone,.78);
        goggles(3.12,steel);
        pack(7.6,6.87,0xc4c0b4);
        rod([back,b-4.11,h+7.98],[back,b+4.11,h+7.98],1.09,steel);
        m.round(back,b,h+8.82,1.28,1.62,glass);
      }
      break;
    case 12:
      hat(2.6,6.57,6.19,3.95,graphite,.85);
      if (war) {
        visor(glass);
        for (const s of [-1,1]) {
          m.band(x,y+s*3.75,z-1.72,5.33,4.6,2.42,steel,.76,8);
          rod([x-1,y+s*2.82,z+4],[x+2,y+s*2.82,z+4],.42,steel);
        }
      } else {
        headset();
        goggles(3.24,rubber);
        pack(7.11,8.39,graphite);
        for (const s of [-1,1]) {
          m.box(back-2,b+s*2,h+3,1.46,1.9,4.67,steel);
          m.box(back-2.8,b+s*2,h+6,.28,1.38,.57,0x67b9aa);
        }
      }
      break;
    case 13:
      hat(1.17,7.52,7.34,4.41,0xc5c2b6,.96);
      hat(5.54,7.21,7.02,1.88,0xc5c2b6,.54);
      visor(war ? finish.glass+0x79522e : glass);
      pack(8.73,8.41,steel);
      for (const s of [-1,1]) {
        const p=[back,b+s*2.34,h+2];
        rod(p,[back,p[1],h+9.64],1.61,war ? graphite : bone);
        m.round(back,p[1],h+9.58,1.56,.84,war ? brass : 0x638f81);
        if (!war) m.round(back,p[1],h+10.39,1.17,2.27,finish.glass+0x456b4d);
        else m.band(x,y+s*3.94,z-2,5.7,4.81,2.83,0x9a9c98,.73,8);
      }
      break;
  }
}

// Fit to the actual bay dimensions. The same hall can be an annex on
// a hospital or the full width of a foundry. Keep the loading apron open.
function lateHall(m,age,x,y,z,w,d,h,domestic){
  if(age<9 || w<23 || d<12 || h<13)return;
  const steel=finish.steel+0x414d50, stone=0x0ec7c0aa;
  const left=x-w/2, face=y+d/2, top=z+h;
  if(age===9){
    if(domestic){
      // Pair of slate dormers set into the forward roof slope.
      for(const s of [-1,1]){
        const a=x+s*w*.23,b=y+d*.34;
        m.box(a,b-1.7,top+1,5.1,4.5,d*.2+2,0x0d894e39);
        m.box(a,b+.65,top+d*.14,3.6,.48,3.3,finish.glass+0x39494b);
        m.box(a,b+.93,top+d*.14,.45,.2,3.3,stone);
        m.roof(a,b-1.7,top+d*.2+3,6.6,6,2.4,0x064e585e);
      }
    }else{
      // The brick fire wall projects above the ends of the sawtooth roof.
      const rise=d/Math.max(2,Math.round(d/8))*.68;
      m.box(left,y,top,1.65,d+1,rise+1,0x0d804831);
      m.box(left,y,top+rise+1,2.4,d+2,.85,stone);
    }
    return;
  }
  if(age===10){
    // A stepped street parapet on civic halls. A high ventilator with
    // a rain cap fits between the paired skylights on production sheds.
    if(domestic){
      for(let j=0;j<3;j++)m.box(x,face,top+2+j*1.4,w*(.63-j*.15),1.8,1.5,stone);
      for(const s of [-1,1])m.box(x+s*5.5,face+1,z+11,1.1,1.3,h-6,0x0e97876c);
    }else{
      m.box(x,y,top+1.4,3,d*.7,4.7,steel);
      for(let i=0;i<3;i++)m.box(x,y,top+3+i*1.5,4,d*.74,.55,0x88908c);
      m.box(x,y,top+6.1,5,d*.8,.9,steel);
    }
    return;
  }
  if(age===11){
    // Projecting precast sun breakers on the exposed return elevation.
    for(let i=0;i<3;i++){
      const a=y+(i-1)*d*.34;
      m.box(left-1.3,a,z+3,3.3,1.1,h-2,stone);
    }
    m.box(left-1.45,y,top,3.6,d*.8,1.3,stone);
  }else if(domestic){
    // Floor-level shading extends around the corner of the glass skin.
    const floors=Math.max(1,Math.floor(h/9));
    for(let i=1;i<floors;i++){
      const level=z+3+i*(h-3)/floors;
      m.box(left-1.4,y,level,3.1,d+.8,.69,age===12?steel:0xcfd4c8);
    }
  }else{
    // Keep heat rejection and service access outside the glazed envelope.
    const rail=age===13?0xc0cec9:steel;
    for(const q of [-1,1]){
      const u=left-2.6,v=y+q*d*.34;
      m.box(u,v,z,1.6,1.7,h+3,rail);
      m.box(left-1.4,v,top,3.8,1.7,1.3,steel);
      if(age===13)m.joint([u,v,z+3],[u,y,top],.61,rail);
    }
    m.box(left-2.6,y,top+2,1.7,d*.8,1.3,rail);
    m.box(left-1.7,y,z+4,2.6,d*.54,h-6,steel);
    for(let i=0;i<4;i++)m.box(left-3.1,y,z+5+i*(h-7)/4,1.3,d*.53,.85,0x93a3a4);
  }
}

function lateArchitecture(m,b,age){
  gridArchitecture(m,b,age);
  const high=b.improved || b.level>0;
  if(b.kind==="h" && b.level>=3 && b.level<=5){
    const top=(b.level-1)*16;
    if(age===9){
      // Tank on a trestle at the rear of the tenement.
      for(const x of [-5,5])for(const y of [-13,-6])m.box(x,y,top+1,1,1,7,ironTint);
      m.box(0,-9.5,top+8,13,11,1,ironTint);
      m.round(0,-9.5,top+9,5,7,finish.wood+0x775238,1,10);
      for(const z of [10,15])m.round(0,-9.5,top+z,5.2,.65,ironTint,1,10);
      m.round(0,-9.5,top+16,6,3,0x06495757,.09,10);
    }else{
      // Stagger private loggias away from the shared entrance.
      for(let floor=1;floor<top/8;floor+=2){
        const side=floor%4===1?-1:1,a=side*14,z=floor*8+1;
        m.box(a,16.5,z,9,2.5,3.2,age===10?0x0eac9074:0x0e999e95);
        if(age>=12)for(let i=-1;i<=1;i++)
          m.round(a+i*2.6,16.8,z+3.2,1.51,1.9+.5*i,0x516843,.81,6);
      }
      if(age===13){
        for(const x of [-14,14])m.box(x,9,top+1,1.3,1.3,8,ironTint);
        m.box(0,9,top+9,34,10,1,0xc8cfc6);
        for(let i=-2;i<=2;i++)m.box(i*6.5,9,top+10,6.1,9,.54,finish.glass+0x345264);
      }
    }
  }
  if(b.kind==="E"){
    // The stable's high ventilation strip becomes a bank of opening
    // roof lights over the stall aisle, clear of the extractor stacks.
    if(age===9){
      for(let i=-3;i<=3;i++)m.box(i*6,-4.8,25,.88,1.1,7,ironTint);
    }else{
      const reach=high?30:20;
      m.box(0,-13,25,reach,7,2,ironTint);
      for(let i=0;i<reach;i+=5){
        const a=i-reach/2+.25;
        m.quad([a,-16,27.1],[a+4.5,-16,27.1],[a+4.5,-10,30],[a,-10,30],
          finish.glass+(age>=12?0x436879:0x5f7172));
        m.box(a,-10,27,.53,.56,3,ironTint);
      }
      m.box(0,-10,30,reach,.81,.59,ironTint);
    }
  }
}

// The plant footprint, rotor sweep and vent outlets belong to electricModel.
// Keep the moving equipment clear when retrofitting the older generating halls.
function gridArchitecture(m,b,age){
  const k=b.kind;
  if(!"¡¢£¤þ¥¦§¨©ª«®µ".includes(k))return;
  const n=levelOfWard(b), steel=finish.steel+0x4c5758;
  const pale=age===13?0xd8dcd3:0x0eb8b4a6, glass=finish.glass+0x394e56;
  const copper=0xa6673a, brick=0x0d904b36;
  if(k==="¡" || k==="«"){
    const top=n?25:19,rows=n?4:3,step=n?9:13;
    if(k==="¡"){
      // Separate stacks from the boiler shed. Each north light falls
      // behind the original strip of clerestory glass.
      for(let i=0;i<rows;i++){
        const y=-13+i*step;
        if(age===9){
          m.quad([-24,y-5,top],[12,y-5,top],[12,y+1,top+5],[-24,y+1,top+5],0x06546164);
          m.tri([-24,y-5,top],[-24,y+1,top+5],[-24,y+1,top],brick);
          m.box(-6,y+1,top+4.9,37,.8,.66,steel);
        }else{
          m.box(-6,y,top+3,37,6,.8,age===10?steel:pale);
          if(age>=12)m.box(-6,y,top+3.8,33,4,.48,glass);
        }
      }
      for(let i=0;i<=n;i++){
        const y=-10+i*21;
        if(age===9){
          m.band(21,y,2,15,15,14,brick,.89);
          m.band(21,y,16,15,15,1.4,pale);
        }else{
          const z=age===10?17:age===11?24:30;
          m.round(21,y,z,7.1,1.1,steel,1,10);
          for(const s of [-1,1])m.joint([21,y+s*5,11],[21,y+s*6.7,z],.65,steel);
          if(age>=12)m.box(16,y,14,4,8,z-14,pale);
        }
      }
      if(age<11)return;
    }
    // In the factory the exhaust trunk runs along the opposite edge
    // from the robots. Their arms reach across the east wall.
    const height=top+(age-10)*3+3;
    for(const y of [-14,14]){
      m.box(-25,y,2,3,4,height-2,steel);
      if(age===13)m.joint([-28,y,2],[-25,y,height],1.05,pale);
    }
    m.box(-25,0,height,5,33,2,pale);
    for(const y of [-9,0,9])m.box(-25,y,height+2,4,6,.65,steel);
  }else if(k==="¢"){
    // The gate hoist stands on the dam crest. The earlier turbine
    // keeps its entire wheel clear of the powerhouse.
    if(n){
      const high=age===10?41:age===11?44:47;
      for(const x of [-7,23])m.box(x,11,33,2,4,high-33,steel);
      m.box(8,11,high,36,4,2,age===10?copper:pale);
      for(const x of [-3,8,19]){
        m.box(x,11,high-3,4,4,3,steel);
        m.joint([x,11,high-3],[x,11,33],.53,steel);
      }
      if(age>=12)m.box(8,11,high+2,34,6,1,glass);
    }
    const roof=age<11?brick:pale;
    m.box(-19,-7,18,16,15,age<11?5:9,roof);
    m.box(-19,.7,19,14,.8,age<11?3:6,glass);
    m.box(-19,-7,age<11?23:27,18,17,1,steel);
    if(age===13)m.box(-19,-7,28,15,14,.64,glass);
  }else if(k==="£"){
    // Enclosed nacelle aft of the hub. The blade plane is nine units forward.
    for(const [x,y,h] of n?[[-21,-11,39],[14,-12,48],[3,16,33]]:[[0,0,49]]){
      const length=7+(age-10)*2;
      m.box(x,y-4,h-.45,6,length,5.9,age===10?steel:pale);
      m.box(x,y-5-length/2,h+.5,4.6,2,3.8,steel);
      if(age>=12){
        m.box(x,y-5,h+5.45,4.7,6,1.1,glass);
        m.joint([x,y-6,h+6],[x,y-6,h+10],.38,steel);
      }
      if(age===13)m.round(x,y,2,6.8,12,pale,.51,8);
    }
  }else if(k==="¤"){
    for(let i=0;i<=n;i++){
      const y=(i-n/2)*16;
      for(const s of [-1,1]){
        const x=s*27.9;
        m.joint([x,y-7,15],[x,y+7,7],.64,pale);
        if(age===13)m.joint([x,y-7,15],[s*19,y,3],.92,steel);
      }
      if(age===13)m.box(0,y-7,14.6,56,1,1.1,pale);
    }
  }else if(k==="þ"){
    // Shielded central control room between the two roof manifolds.
    const top=(b.improved?32:28)+(age-11)*2;
    m.box(0,15,19,17,13,top-19,pale);
    m.box(0,21.7,top-5,14,.83,3,glass);
    m.box(0,15,top,19,15,1.3,steel);
    if(age>=12)for(const s of [-1,1])m.box(s*8,16,19,2,14,top-17,steel);
    if(age===13)m.box(0,15,top+1.3,15,12,1,glass);
  }else if(k==="§"){
    // Raised vent caps over each independently stacked battery bank.
    for(let j=0;j<=n;j++)for(const x of [-15,15]){
      const y=(j-n/2)*15,top=15+j*3;
      if(age<11)m.roof(x,y,top,26,12,age===9?5:3,0x06596968);
      else{
        m.box(x,y,top,19,7,3,steel);
        for(const q of [-1,1])m.box(x+q*5,y,top+3,8,7,.9,age>=12?glass:pale);
        if(age===13)m.box(x,y,top+4,2,10,2,pale);
      }
    }
  }else if(k==="¨" || k==="ª"){
    // The switching bus sits above the existing insulator bank.
    for(const y of [-16,16]){
      m.box(25,y,2,2,2,24,steel);
      if(age>=11)m.joint([19,y,2],[25,y,24],1,steel);
    }
    if(age>=12)m.box(24,0,27,5,38,1.3,pale);
    if(age===13)m.box(24,0,28.3,4,34,.83,glass);
    if(k==="¨" && !n)m.roof(-13,0,17,29,39,age===9?9:5,age===9?0x06566668:steel);
  }else if(k==="©"){
    if(n===0 && age>=10){
      for(const s of [-1,1])m.joint([0,0,31],[s*13,0,43],.98,steel);
      if(age>=11)m.box(0,0,31,16,4,2,steel);
    }
    if(n===1 && age>=12)m.box(0,0,58,14,3,1.5,pale);
    if(n===2 && age===13)m.box(0,0,13,14,12,1.4,pale);
  }else if(k==="¥" || k==="¦"){
    // Containment ribs stay outside the swept rings.
    for(const s of [-1,1]){
      const z=k==="¦"?50:33;
      m.round(s*26,0,z,5.2,2,pale,.74,8);
      for(const q of [-1,1])m.joint([s*21,q*18,2],[s*26,q*3,z-2],1.5,pale);
      if(n || k==="¦")m.box(s*26,0,z+2,6,7,3,steel);
    }
  }else if(k==="®"){
    for(const s of [-1,1])m.joint([s*19,0,9],[s*6,0,32],2.1,age===13?pale:steel);
  }else if(k==="µ"){
    for(const x of [-14,14]){
      m.box(x,11,2,12,3,10,pale);
      m.box(x,13,7,10,1,3,glass);
    }
  }
}

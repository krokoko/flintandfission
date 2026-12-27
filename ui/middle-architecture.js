// Hall dimensions are local. Anchor details to the actual roof instead of
// assuming an upgraded building has the dimensions of its first tier.
function middleRoof(m,age,x,y,z,w,d,h,special=false){
  if(w<20 || d<12 || h<12 || classicBuildings)return;
  const top=z+h, timber=finish.wood+0x60402a;
  const left=housePlot(m)%2===0;
  const u=x+(left?-.24:.24)*w;
  if(age===4){
    // A Classical sanctuary has a ridge running front to back. Its crest
    // and corner ornaments sit on the projecting pediment.
    if(special){
      const face=y+d/2+8.5;
      for(const sign of [-1,0,1]){
        const a=x+sign*(w/2+2), bottom=top+3+(sign?0:d*.31), height=sign?2.6:4;
        m.box(a,face-.5,bottom-.4,3,2,1.2,0x9c4a2d);
        m.band(a,face-.5,bottom+.8,2.5,1.5,height,0xd4b986,.23);
      }
    }else{
      // A terracotta gutter with projecting mouths above the side lanes.
      const eave=y+d/2+2;
      m.box(x,eave,top-.38,w+4,1.3,1.25,0xab5739);
      for(const s of [-1,1])m.box(x+s*w*.42,eave+1,top-.44,1.7,3.7,.89,0xcf865f);
    }
    return;
  }
  if(age===5){
    // Graduated replacement courses follow the steep front plane.
    const slope=d*.64, span=d/2+2;
    const tile=(a,t)=>[a,y+t*span,top+slope*(1-t)+.23];
    for(let row=0;row<3;row++){
      const start=.29+.14*row, end=start+.139;
      const a=u-3+(row%2), b=u+3.5-row*.73;
      m.quad(tile(a,start),tile(b,start),tile(b,end),tile(a,end),
        finish.slate+(row===1?0x747c80:0x49565f));
    }
    // Short smoke louvre with an overhanging weather cap.
    if(w>29 && left){
      const ridge=top+slope;
      m.box(u,y,ridge-3,6,4,5,timber);
      m.box(u,y+2,ridge,4,.4,1.65,0x211c19);
      m.box(u,y,ridge+2,8,6,1,finish.slate+0x424d52);
    }
    return;
  }
  if(age===6){
    // Built-up flue with a flared clay pot and a limewashed shoulder.
    const cap=top+d*.34+4;
    m.box(u,y,top,3.5,4,cap-top,finish.stone+0xad8163);
    m.box(u,y,cap-1,4.4,5,1.3,0xd6bf9c);
    m.band(u,y,cap+.3,2.1,2.1,2.65,0x9e4e34,1.25,6);
    m.band(u,y,cap+2.95,1.86,1.86,.18,0x322521,1,6);
    return;
  }
  if(age===7){
    // Loft opening and projecting hood below the stepped gable ridge.
    const sill=top+d*.18, roof=sill+d*.28, face=y+d*.39;
    m.box(u,y+d*.21,sill,6,d*.36,roof-sill,timber);
    m.box(u,face,sill+.3,4.6,.45,roof-sill-.55,0x22201c);
    m.box(u,face,sill,.53,.75,roof-sill,0xa58b69);
    m.box(u,y+d*.2,roof,7.5,d*.51,.87,finish.slate+0x495358);
    return;
  }
  // Domestic Steam roofs use paired chimney pots. Taller industrial
  // monitors vent through louvres with independent overhanging caps.
  const crest=top+d*.17+5.1;
  if(special){
    m.box(u,y,top,4,4.8,crest-top+3,finish.stone+0x834533);
    for(const v of [-1,1])m.band(u,y+v,crest+3,1.8,1.8,2.75,0x64392a,1.12,6);
  }else if(w>=32 && h>=18){
    m.box(x,y,crest-.2,w*.38,5.5,3.7,0x2f3030);
    for(const j of [1,2.5])m.box(x,y,crest+j,w*.39,6.2,.47,0x646766);
    m.box(x,y,crest+3.5,w*.42,7.5,.87,finish.steel+0x424649);
  }
}

function middleArchitecture(m,b,age){
  const high=b.improved || b.level>0;
  if(b.kind==="J" && (age===6 || age===7)){
    // The arsenal's existing lifting beam supports an open work canopy.
    const edge=high?25:0;
    for(const x of [-26,edge]){
      m.box(x,15,0,1.45,1.45,16,finish.wood+0x513826);
      m.joint([x,3,19],[x,15,16],.85,finish.wood+0x66442d);
    }
    m.quad([-27,2,20],[edge+1,2,20],[edge+1,16,16.5],[-27,16,16.5],finish.cloth+0xa48a60);
  }
  if(b.kind==="K" && (age===7 || age===8)){
    // Water-darkened slip timbers end at the lip of the launch floor.
    for(const x of [-21,-11,10,20]){
      m.box(x,22,.36,3.7,6,.42,finish.wood+0x392f25);
      m.box(x,24,.78,3.9,.85,.32,finish.steel+0x48483e);
    }
  }
  if(age===8 && b.kind==="N"){
    for(const x of high?[-20,18]:[-20]){
      const top=x<0?53:45;
      m.round(x,-12,top-2.9,3.32,1.85,0x483934,1,12);
      m.round(x,-12,top+.38,3.65,.42,0x433931,1,12);
      m.round(x,-12,top+.8,2.65,.13,0x1e1b18,1,12);
    }
  }
}

// All fittings stay below the weapon turntable or the moving signal head.
function garrisonArchitecture(m,b,age){
  const k=b.kind;
  if(!["H","t","1"].includes(k) || age<3)return;
  const high=b.improved || b.level>0;
  const timber=finish.wood+0x644731, limestone=finish.stone+0xbca786;
  const iron=finish.steel+0x444b4a, zinc=finish.steel+0x848e88;
  const window=finish.glass+0x253c45, cream=0x0ed4d4c6, concrete=0x0e878d83;
  if(k==="H"){
    if(age<6)return;
    // Fit the existing blast wall, not the roof height of a different tier.
    const h=(high?6:0)+[22,18,16,13,15,17,18,20][age-6];
    if(age<=7){
      // Covered sentry boxes at the two projecting bastion corners.
      for(const sign of [-1,1]){
        const x=sign*24, z=h+2.5;
        m.band(x,16,z,7,7,7,age===6?limestone:0x0d92533a,1,8);
        m.box(x,19.2,z+3,2,.6,3,0x312b22);
        if(age===6)m.band(x,16,z+7,9,9,6,finish.slate+0x984730,.18,8);
        else m.roof(x,16,z+7,9,9,3,finish.slate+0x464949);
      }
    }else if(age<=10){
      // A recessed plotting room behind the observation cupolas grows
      // into a concrete rangefinder with separated optical ports.
      const span=age===8?16:age===9?24:34;
      m.box(0,-17,h+2,span,7,age===8?5:8,age===8?0x0d825840:concrete);
      m.box(0,-17,h+(age===8?7:10),span+3,9,2,iron);
      if(age>8)for(const side of [-1,1]){
        m.box(side*(span/2-1),-17,h+12,5,5,4,iron);
        m.box(side*(span/2-1),-14.4,h+13,4,.6,2,window);
      }
    }else{
      const roof=h+(high?18:12)+8;
      if(age===11){
        m.joint([-10,-8,roof],[-10,-8,roof+18],1.7,zinc,.6);
        for(const z of [8,15])m.box(-10,-8,roof+z,14,1,1,iron);
        for(const x of [-16,-4])m.joint([x,-8,roof],[-10,-8,roof+10],.5,iron);
      }else{
        // Sheltered entrance and projecting visor below the command room.
        m.box(0,3,h+2,18,9,4,iron);
        m.band(0,3,h+6,24,11,3,cream,.82);
        for(const s of [-1,1]){
          m.joint([s*13,1,h+2],[s*21,2,roof-3],1.7,zinc);
          if(age===13)m.box(s*20,10,h+2.45,13,9,2,window);
        }
      }
    }
    return;
  }
  const watch=k==="1";
  if(age<6){
    if(age===5)return;
    // Short projecting timber gallery on the early round shaft.
    const y=watch?11:16,z=watch?24:36;
    for(const x of [-5,5])m.joint([x,y-3,z-9],[x,y+6,z],1.12,timber);
    m.box(0,y+2,z,14,9,1.3,timber);
    m.box(0,y+6,z+1,14,1.3,4,age===4?limestone:timber);
    if(age===4)m.box(0,y+6,z+5,15,2,1,0x944d36);
    return;
  }
  const r=(watch?10:15)+Number([7,9,11].includes(age));
  const width=r*2+(high?5:1);
  if(watch){
    if(age<=7){
      // The lookout has a pitched weather hood behind the signalling mast.
      for(const side of [-1,1])m.box(side*8,-7,42,1.5,1.5,8,timber);
      m.roof(0,-8,50,width,8,age===6?5:3,finish.slate+(age===6?0x904936:0x49555a));
    }else if(age<=10){
      // Service gallery and framed observation slit between the upper posts.
      m.box(0,0,29,width+6,width+6,1.6,iron);
      m.box(0,0,38,width-6,width-6,5,window);
      for(const s of [-1,1]){
        m.joint([s*6,5,19],[s*(width/2+2),11,29],1,iron);
        if(age>=9)m.box(s*(width/2+1),0,30,2,13,age===9?3:8,zinc);
      }
      if(age===10)m.box(0,0,41,width+5,width+4,1.3,concrete);
    }else{
      const roof=[17,21,23][age-11];
      for(const s of [-1,1]){
        if(age===11){
          m.box(s*10,0,roof,4,13,5,iron);
          for(const i of [1,3])m.box(s*10,0,roof+i,5,14,.55,zinc);
        }else{
          const x=s*(age===12?12:15);
          m.joint([s*6,0,roof],[x,0,35],2.1,cream,1.2);
          m.joint([x,0,35],[s*4,0,41],1.2,zinc);
          m.box(x,0,34,3,age===12?8:14,3,window);
        }
      }
    }
    return;
  }
  if(age<=7){
    // Splayed masonry spurs carry the projecting upper works.
    for(const s of [-1,1]){
      m.band(s*15,0,0,12,24,age===6?26:34,age===6?limestone:0x0d955c44,.48);
      if(age===7)m.box(s*15,0,34,8,14,2,limestone);
    }
    m.box(0,0,42,width+5,width+5,2,limestone);
  }else if(age===8){
    for(const s of [-1,1]){
      m.box(s*14,0,4,6,18,35,0x0d854838);
      for(const z of [12,26,38])m.box(s*14,0,z,7,19,1.3,iron);
    }
    m.box(0,0,39,width+4,width+4,2,iron);
  }else if(age<=11){
    // The reinforced fighting compartment descends into a stepped bunker.
    for(const s of [-1,1]){
      const x=s*(age===9?15:17),z=age===9?33:age===10?33:23;
      m.band(x,0,z,10,23,age===11?8:5,concrete,.68);
      m.box(x,0,z-.7,11,24,1,iron);
      if(age===11)m.box(x,0,z+8,6,14,3,window);
    }
    if(age===10)m.band(0,0,38,width,width,3,iron,1.18);
  }else{
    // Canted external shields leave the narrower central shaft visible.
    for(const s of [-1,1]){
      const reach=age===12?19:23;
      m.joint([s*12,0,14],[s*reach,0,36],3.1,age===12?zinc:cream,1.8);
      m.joint([s*reach,0,36],[s*14,0,46],1.8,iron);
      m.band(s*reach,0,32,5,age===12?13:21,6,age===12?iron:cream,.74);
    }
  }
}

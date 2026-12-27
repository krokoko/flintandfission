// Matched, staged views of the same river road for the handbook.
const fs=require("node:fs");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {chromium}=require("playwright");

function riverRoad(){
  vision=null;
  elapsed=0;
  paused=true;
  scene(1);
  const base=state,images={};
  const [[bank,y],mid]=atlas.river.decks[0];
  const canvas=document.createElement("canvas");
  canvas.width=innerWidth;
  canvas.height=innerHeight-74;
  const ctx=canvas.getContext("2d");
  function capture(frame,weather,key){
      ctx.drawImage(frame,0,0,canvas.width,canvas.height);
      if(weather){
        const old=c;
        c=ctx;
        try{
          c.save();
          const screen=c.getTransform();
          c.translate(canvas.width/2,canvas.height/2);
          c.scale(scale,scale);
          c.translate(-cx,-cy);
          if(key.endsWith("-smolder")) battleSmoke();
          morningMist();
          drawWeather(screen);
        }finally{c.restore();c=old}
      }
      images[key]=canvas.toDataURL("image/webp",.42).split(",")[1];
  }
  for(const view of ["shelter","hearth","mist","birds"]){
    const time=view==="mist"?240:view==="birds"?9:76;
    const grove=base.groves.find(([x,y])=>groveRemnant(x,y)===view);
    const front={kind:"Wind",edge:river(330)-800,velocity:40,duration:26,wind:18,sight:95,speed:95};
    const weather=view==="mist"?[front,front]:null;
    state={...base,workers:[],sites:[],time,phase:0,units:[],resources:[],info:{...base.info,weather}};
    if(grove){
      cx=grove[0];cy=grove[1]+20;scale=7;
    }else{
      cx=river(330)+(view==="birds"?23:0);cy=view==="birds"?355:330;
      scale=view==="birds"?6:3;
    }
    capture(renderer.render(2.13),weather,"wild-"+view);
  }
  // Fixed world coordinates, simulation time and camera for visual regression review.
  for(const [age,time,kind] of [[0,240,"b"],[4,80,"f"],[5,120,"b"],[9,160,"w"],[12,200,"v"]]){
    const x=bank-180;
    const plots=[[kind,0,0],["h",-99,0],["l",-44,82],["h",84,-43]];
    if(age===4) plots.push(["f",-17,-88],["f",-112,-85]);
    if(age===5) for(let i=-2;i<=2;i++) plots.push([i?"2":"3",i*60,-79]);
    if(age>=9) plots.push(["w",-92,-84],["b",4,-95]);
    const sites=plots.map(([kind,u,v],i)=>({...base.sites[0],kind,id:701+i,x:x+u,y:y+v,
      side:0,level:0,improved:false,work:100,hp:100,max:100,producing:kind==="w",queue:[]}));
    const front={kind:age===5?"Rain":"Wind",edge:bank+450,velocity:40,duration:26,wind:18,sight:85,speed:90};
    const weather=[front,front];
    const workers=[0,1].map(i=>({...base.workers[0],id:601+i,era:age,x:x+37+i*19,y:y+32-i*9,route:[],job:"Idle"}));
    state={...base,workers,sites,time,phase:0,units:[],resources:[],ages:[age,age],info:{...base.info,weather}};
    cx=x;cy=y-10;
    for(const [mode,z] of [["wide",1.4],["field",2.65],["close",5.6]]){
      scale=z;
      capture(renderer.render(2.13),weather,age+"-"+mode);
      if(age===12){
        for(const [label,hour] of [["dawn",240],["noon",80],["sunset",160]]){
          // A new snapshot invalidates the renderer even with the pose clock frozen.
          state={...state,time:hour};
          const frame=renderer.render(2.13);
          const gl=frame.getContext("webgl"), shader=gl.getParameter(gl.CURRENT_PROGRAM);
          const readUniform=name=>gl.getUniform(shader,gl.getUniformLocation(shader,name));
          const [x,y,z]=readUniform("keyLight");
          if((x>0)!==(label==="sunset") || y>=0 || z<=0 || Math.abs(Math.hypot(x,y,z)-1)>.001 ||
             (readUniform("lamplight")===0)!==(label==="noon"))
            throw Error("Incorrect settlement lighting at "+label);
          capture(frame,weather,age+"-"+label+"-"+mode);
        }
        state={...state,time};
      }
    }
    if(age===4){
      scale=6.4;cx=x-23;cy=y;
      sites[0].remaining=240;
      state.info={...base.info,weather:null};
      for(const [label,day] of [["spring",14],["summer",45],["autumn",75],["winter",105]]){
        state={...state,time:day};
        capture(renderer.render(2.13),null,"farm-"+label);
      }
    }
  }
  // Keep the three plots, doors and camera fixed when comparing regions.
  cx=bank-180;cy=y-6;scale=4.9;
  const houses=[0,1,2].map(plot=>{
    let x=cx+(plot-1)*69-5;
    while(housePlot({x,y})!==plot && x<cx+(plot-1)*69+9) x++;
    if(housePlot({x,y})!==plot) throw Error("Missing house variant");
    return {...base.sites[0],kind:"h",x,y,id:801+plot,side:0,level:0,improved:false,
      hp:100,max:100,work:100,queue:[]};
  });
  if(!streetNeighbor(houses[0],houses) || streetNeighbor(houses[2],houses) ||
     [{side:1},{work:80},{hp:0},{x:cx+200},{y:y+100}].some(change=>
       streetNeighbor(houses[0],[{...houses[1],...change}]))) throw Error("Invalid side yard");
  // Regional finishing must leave team colors, glass, geometry and
  // lamp codes intact. Verify every period, including off-map previews.
  const before=seed;
  for(const [kind,material] of [["Floodplain","clay"],["Plateau","stone"],["Tundra","timber"]]){
    state={...state,info:{...state.info,regions:[{kind,pos:[cx,y]}]}};
    if(localMaterial(cx,y)!==material || localMaterial(cx+151,y)!=="plain" ||
       localMaterial(undefined,undefined)!=="plain") throw Error("Bad material boundary "+kind);
    for(let age=0;age<atlas.ages.length;age++){
      const a=new Mesh(), b=new Mesh();
      const house=houses[age%3];
      buildingModel(a,house,age,0,new Mesh(),[]);
      edifice(b,house,age,0,new Mesh(),[]);
      if(a.vertices.length!==b.vertices.length) throw Error("Regional geometry mismatch");
      for(let i=0;i<a.vertices.length;i+=stride){
        const code=a.vertices[i+6];
        for(let j=0;j<stride;j++){
          const value=b.vertices[i+j];
          if(j===6 && age>=4 && age<8 && [2,6,15].includes(code)){
            const expected=code+({stone:.125,clay:.25,timber:.375})[material];
            if(value!==expected) throw Error("Wrong roof finish "+[kind,age,code]);
            continue;
          }
          if(!Number.isFinite(value) || ((j<3 || j===6 || code<1 || code>=16) &&
            value!==a.vertices[i+j])) throw Error("Regional finish altered mesh "+[age,kind,i,j]);
        }
      }
    }
  }
  if(seed!==before) throw Error("House changed shared seed");
  for(const age of [4,5,9,12]){
    for(const kind of ["Plain","Floodplain","Cave","Tundra"]){
      const regions=kind==="Plain"?[]:[{kind,pos:[cx,y]}];
      state={...base,sites:houses,time:35,phase:0,units:[],resources:[],workers:[],
        ages:[age,age],info:{...base.info,regions,weather:null}};
      capture(renderer.render(2.13),null,age+"-"+kind);
    }
  }
  // The same four parcels face a shared court in every setting.
  cx=bank-198;cy=y-12;scale=2.98;
  const court=[["b",-68,-32],["m",60,-32],["y",-68,39],["v",60,39]].map(([kind,dx,dy],i)=>({
    ...base.sites[0],id:901+i,x:cx+dx,y:y+dy,kind,side:0,work:100,level:0,improved:false,hp:100,max:100,queue:[]
  }));
  for(const age of [4,5,9,12]) for(const kind of ["Plain","Floodplain","Cave","Tundra"]){
    const regions=kind==="Plain"?[]:[{kind,pos:[cx,y]}];
    state={...base,sites:court,time:35,phase:0,units:[],resources:[],workers:[],
      ages:[age,age],info:{...base.info,regions,weather:null}};
    for(const b of court){
      const model=new Mesh(), yard=new Mesh(), flags=[];
      edifice(model,b,age,2.13,yard,flags);
      if(!model.vertices.length || !yard.vertices.length || !model.vertices.every(Number.isFinite) ||
          !yard.vertices.every(Number.isFinite) || !flags.length)
        throw Error("Incomplete public building "+[age,kind,b.kind]);
    }
    if(seed!==before) throw Error("Public square changed shared seed");
    capture(renderer.render(2.13),null,"court-"+age+"-"+kind);
  }
  // Follow the counter and public notices at inspection zoom.
  for(const age of [4,5,9,12]) for(const kind of ["y","v"]){
    const site=court.find(b=>b.kind===kind);
    cx=site.x+5;cy=site.y+(kind==="v"?11:0);scale=7;
    state={...base,sites:[site],time:35,phase:0,units:[],resources:[],workers:[],
      ages:[age,age],info:{...base.info,weather:null}};
    function residents(time,options={},still=false){
      const m=new Mesh();
      m.stillBanners=still;
      m.vents=[];
      squareLife(m,{...site,...options},age,time);
      if(!m.vertices.every(Number.isFinite)) throw Error("Invalid square geometry");
      return m;
    }
    if(kind==="y"){
      const visitor=phase=>{
        const m=new Mesh();
        placeBuilding(m,site);
        const origin=m.point([0,0,0]);
        marketVisitor(m,site,age,phase);
        if(String(origin)!==String(m.point([0,0,0]))) throw Error("Shopper shifted the market");
        let along=0;
        for(let i=0;i<m.vertices.length;i+=stride)
          along+=(m.vertices[i]-site.x)*Math.sin(.53)+(m.vertices[i+1]-site.y)*Math.cos(.53)/.62;
        return along*stride/m.vertices.length;
      };
      if(!(visitor(6)>visitor(0)+7) || Math.abs(visitor(12)-visitor(0))>1) throw Error("Market walking route");
    }
    const live=residents(1);
    if(!live.vertices.length || live.vents.length!==Number(kind==="y") ||
      JSON.stringify(live.vertices)===JSON.stringify(residents(2).vertices) ||
      JSON.stringify(residents(1,{},true).vertices)!==JSON.stringify(residents(2,{},true).vertices))
      throw Error("Square activity "+[age,kind]);
    for(const options of [{work:75},{offline:true},{repairing:true},{hp:45}]){
      const closed=residents(1,options);
      if(closed.vertices.length || closed.vents.length) throw Error("Closed square");
    }
    const sight=vision;
    try{
      vision={visible:()=>false};
      if(residents(1).vertices.length) throw Error("Hidden residents");
    }finally{vision=sight}
    const weather={kind:"Rain",edge:site.x+400,velocity:40,duration:26};
    state.info.weather=[weather,weather];
    if(residents(1).vertices.length>=live.vertices.length) throw Error("Visitors ignored rain");
    state.time=200;
    const night=residents(1);
    if(night.vents.length || (kind==="y" && night.vertices.length)) throw Error("Night market");
    state={...state,time:35,info:{...state.info,weather:null}};
    if(before!==seed) throw Error("Square changed shared seed");
    capture(renderer.render(2.13),[],"life-"+age+"-"+kind);
  }
  // The same occupied plot should empty at night and during local storms.
  {
    const saved=state;
    const b={...base.sites[0],kind:"f",id:870,hp:100,max:100,work:100,offline:false,repairing:false};
    const flock=(t,options={},still=false)=>{
      const m=new Mesh();
      m.stillBanners=still;
      household(m,{...b,...options},4,t);
      if(!m.vertices.every(Number.isFinite)) throw Error("Invalid farm flock");
      return JSON.stringify(m.vertices);
    };
    state={...saved,time:0,phase:0,info:{...saved.info,weather:null,foodYear:null}};
    if(flock(1)==="[]" || flock(1)===flock(2) || flock(1,{},true)!==flock(2,{},true))
      throw Error("Farm flock motion");
    for(const options of [{offline:true},{repairing:true},{hp:25}])
      if(flock(1,options)!=="[]") throw Error("Occupied closed farm");
    const rain={kind:"Rain",edge:b.x+400,velocity:40,duration:26};
    state.info.weather=[rain,rain];
    if(flock(1)!=="[]") throw Error("Exposed flock in rain");
    state.time=200;
    state.info.weather=[{...rain,kind:"Wind"},rain];
    if(flock(1)!=="[]") throw Error("Exposed flock at night");
    state=saved;
  }
  for(let age=0;age<14;age++){
    cx=bank-225;cy=y-9;scale=3.92;
    const sites=["h","b","w"].map((kind,i)=>({...base.sites[0],kind,id:821+i,x:cx+(i-1)*92,y,
      side:0,level:0,improved:false,work:100,hp:100,max:100,queue:[]}));
    const front={kind:"Rain",edge:bank+220,velocity:40,duration:26,wind:12,sight:85,speed:90};
    for(const mode of ["dry","wet"]){
      const weather=mode==="wet"?[front,front]:null;
      state={...base,sites,units:[],workers:[],resources:[],time:0,phase:0,ages:[age,age],info:{...base.info,weather}};
      capture(renderer.render(2.13),weather,"front-"+mode+"-"+age);
    }
  }
  const crossing=[[0,36],[0,-36],[60,0],[-60,0]];
  if(wallHeading(crossing)!==wallHeading(crossing.reverse()) ||
      wallHeading([[60,0],[0,36],[0,-36]])!==Math.PI/2) throw Error("Unstable gate axis");
  for(const i of [0,1,2,3]){
    let prev=-1;
    for(let j=0;j<=100;j++){
      const p=j/100, distance=p-herdLag(p,i);
      if(distance<prev || ((j===0 || j===100) && distance!==p)) throw Error("Herd motion");
      prev=distance;
    }
  }
  for(const arm of Object.values(stockArms)){
    if(arm.burst || arm.beam) continue;
    if(loadingFrame(arm.release,arm.release,arm.rapid)!==2) throw Error("Shifted release key");
  }
  for(let i=0;i<=20;i++){
    const lift=i/20, hand=[3.55,4.6-lift,12.6+lift*4];
    const {head,face,butt}=smithHammer(hand,lift);
    const length=Math.hypot(...head.map((x,j)=>x-butt[j]));
    if(Math.abs(length-5)>1e-6 || face[2]<11.579 ||
       (!i && Math.hypot(face[0]-.35,face[1]-7,face[2]-11.58)>1e-6))
      throw Error("Hammer drift at "+lift);
  }
  // Feudal reference district. Keep the same plots and lens in each weather pair.
  {
    const age=5;
    const plots=[["h",-88,0],["b",0,-4],["w",88,0],["v",-48,-82],["m",52,-84],["y",2,75],["f",-178,-7],["f",-180,58],["h",-86,76],["h",-148,-82],["l",164,4],["h",146,-75],["h",94,80]];
    const sites=plots.map(([kind,dx,dy],i)=>({...base.sites[0],kind,id:821+i,x:bank-270+dx,y:y+55+dy,side:0,level:0,producing:kind==="w",improved:false,work:100,remaining:240,hp:100,max:100,queue:[]}));
    const resources=[[-230,-57],[-247,25],[-200,117],[207,-44],[179,88],[242,40],[108,-119]].map(([dx,dy],i)=>({
      ...base.resources.find(n=>n.wood),max:400,remaining:[400,200,300,400,100,300,200][i],id:980+i,x:bank-270+dx,y:y+55+dy
    }));
    const workers=[[-46,33],[44,43]].map(([dx,dy],i)=>({...base.workers[0],id:930+i,era:age,
      x:bank-270+dx,y:y+55+dy,route:[],job:"Idle"}));
    const front={kind:"Wind",edge:bank+220,velocity:40,duration:26,wind:12,sight:85,speed:90};
    for(const [mode,dx,dy,z,hour] of [["district",0,-30,1.84,0],["forge",88,-12,6.2,0],["home",-88,-9,6.45,0],["evening",0,-30,1.84,156],["rain",88,-12,6.2,0],["garden",-90,10,10,0]]){
      cx=bank-270+dx;cy=y+55+dy;scale=z;
      front.kind=mode==="rain"?"Rain":"Wind";
      const weather=[front,front];
      state={...base,sites,units:[],workers,resources,time:hour||80,phase:0,ages:[age,age],info:{...base.info,weather}};
      capture(renderer.render(2.13),weather,"ref-"+mode);
    }
    const atlasImage=document.getElementById("masonryMap");
    if(atlasImage.naturalWidth!==1024 || atlasImage.naturalHeight!==1024)
      throw Error("Missing normal and roughness map");
    for(const [mode,index,level,improved] of [["hall",3,0,false],["town",3,1,false],["upper",3,2,false],["cottage",0,0,false],["longhouse",0,0,true],["court",0,1,true]]){
      const site={...sites[index],level,improved};
      cx=site.x;cy=site.y-(index===3?24:10);scale=index===3?4.25:5.6;
      state={...base,sites:[site],units:[],workers:[],resources:[],time:0,phase:0,ages:[age,age],info:{...base.info,weather:null}};
      capture(renderer.render(2.13),null,"ref-"+mode);
    }
    for(const [mode,index,improved,marksmen] of [["barracks",1,false,false],["guard",1,true,false],["range",1,true,true],["temple",4,false,false],["sanctuary",4,true,false]]){
      const site={...sites[index],level:0,improved,marksmen};
      const model=new Mesh(),yard=new Mesh(),flags=[];
      edifice(model,site,age,2.13,yard,flags);
      if(!model.vertices.length || !model.vertices.every(Number.isFinite) ||
         !yard.vertices.every(Number.isFinite) || !flags.length)
        throw Error("Invalid Feudal building or missing standard "+mode);
      cx=site.x;cy=site.y-(index===1?12:21);scale=index===1?5.4:4.8;
      state={...base,sites:[site],units:[],workers:[],resources:[],time:0,phase:0,ages:[age,age],info:{...base.info,weather:null}};
      capture(renderer.render(2.13),null,"ref-"+mode);
    }
    for(const [mode,index,improved,repairing=false] of [
      ["market",5,false],["exchange",5,true],["depot",10,false],["freight",10,true],
      ["porch",0,true,true],["drill",1,false,true],["steps",4,true,true],["lift",3,false,true]
    ]){
      const site={...sites[index],improved,repairing,hp:repairing?84:100,builders:repairing?1:0};
      const frame=new Mesh();
      placeBuilding(frame,site);
      const [x,y]=frame.point([0,30,0]);
      const crew=repairing?[{...workers[0],x,y,job:"Repairing",workPoint:[site.x,site.y],load:null}]:[];
      cx=site.x;cy=site.y-(index===4?19:9);scale=index===3?4.25:index===4?4.8:6;
      state={...base,sites:[site],units:[],workers:crew,resources:[],time:0,phase:0,ages:[age,age],info:{...base.info,weather:null}};
      if(repairing){
        for(const side of [-1,1]){
          const [a,d]=frame.point([side*16,30,0]);
          state.workers=[{...crew[0],x:a,y:d}];
          const lift=new Mesh();
          buildingWorks(lift,site,age,2.13,true);
          for(let i=0;i<lift.vertices.length;i+=stride){
            const dx=lift.vertices[i]-frame.x,dy=(lift.vertices[i+1]-frame.y)/.62;
            const localX=(dx*frame.co+dy*frame.si)/(frame.s*frame.s);
            if(!(side*localX < -6)) throw Error("Blocked repair lane "+mode);
          }
        }
        state.workers=crew;
      }
      capture(renderer.render(2.13),null,"ref-"+mode);
    }
    // Revisit the first plot after the two-slot hall and house upgrades.
    // Neither a released slot nor the ground pass should retain old data.
    cx=sites[3].x;cy=sites[3].y-24;scale=4.25;
    state={...state,sites:[sites[3]],workers:[]};
    capture(renderer.render(2.13),null,"hall-repeat");
    if(images["hall-repeat"]!==images["ref-hall"]) throw Error("Stale Feudal geometry");
    delete images["hall-repeat"];
    // Use the same working position and camera for each weather comparison.
    const field={...sites[6],improved:true,remaining:180,harvesting:true};
    const store={...sites[10],x:field.x+96,y:field.y};
    const farmer={...workers[0],x:field.x-21,y:field.y+25,job:"Gathering food",
      workPoint:[field.x,field.y],load:null};
    for(const [mode,hour] of [["grain",33],["shower",33],["dusk",160]]){
      cx=field.x+44;cy=field.y-6;scale=5.1;
      const weather=[front,front].map(f=>({...f,kind:mode==="shower"?"Rain":"Wind",edge:field.x+275}));
      state={...base,sites:[field,store],workers:[farmer],units:[],resources:[],time:hour,
        phase:0,ages:[age,age],info:{...base.info,weather}};
      capture(renderer.render(2.13),weather,"ref-"+mode);
    }
    const gl=renderer.render(2.13).getContext("webgl");
    if(gl.getError()!==gl.NO_ERROR) throw Error("Invalid Feudal draw");
  }
  // Compare landmark silhouettes on a fixed footprint, independent of upgrades.
  for(let age=0;age<14;age++){
    cx=bank-207;cy=y-29;scale=3.4;
    const sites=(age?["v","m"]:["v"]).map((kind,i)=>({...base.sites[0],kind,id:861+i,x:cx+(age?i-.5:0)*114,y,
      side:0,level:0,improved:false,work:100,hp:100,max:100,queue:[]}));
    state={...base,sites,units:[],workers:[],resources:[],time:35,phase:0,ages:[age,age],info:{...base.info,weather:null}};
    for(const site of sites) for(const upgrade of [false,true]){
      const model=new Mesh();
      edifice(model,{...site,level:upgrade?2:0,improved:upgrade},age,2.13,new Mesh(),[]);
      if(!model.vertices.length || !model.vertices.every(Number.isFinite))
        throw Error("Invalid landmark "+[age,site.kind,upgrade]);
      if(!upgrade){
        for(let i=0;i<model.vertices.length;i+=stride){
          const py=canvas.height/2+(model.vertices[i+1]-cy-.79*model.vertices[i+2])*scale;
          if(py<0 || py>canvas.height) throw Error("Clipped landmark "+[age,site.kind,py]);
        }
      }
    }
    if(seed!==before) throw Error("Landmark changed shared seed");
    capture(renderer.render(2.13),null,"mark-"+age);
  }
  // Keep the camera fixed across production and training sites.
  for(const [key,roster,starts] of [
    ["pit","45",[0,1]],
    ["army","bDEH",[0,2,4,5]],
    ["forge","wCJN",[0,3,6,8]],
    ["mill","OQV«",[9,10,12,12]]
  ])
  for(let age=starts[0];age<14;age++){
    cx=bank-225;cy=y-20;scale=key==="pit"?4.7:2.9;
    const kinds=Array.from(roster).filter((_,i)=>age>=starts[i]);
    const sites=kinds.map((kind,i)=>({...base.sites[0],kind,id:871+i,x:cx+(i-(kinds.length-1)/2)*87,y,
      side:0,level:0,improved:false,work:100,hp:100,max:100,queue:[]}));
    state={...base,sites,units:[],workers:[],resources:[],time:35,phase:0,ages:[age,age],info:{...base.info,weather:null}};
    for(const site of sites) for(const upgrade of [false,true]){
      const model=new Mesh();
      edifice(model,{...site,level:upgrade?1:0,improved:upgrade},age,2.13,new Mesh(),[]);
      if(!model.vertices.length || !model.vertices.every(Number.isFinite))
        throw Error("Invalid building "+[age,site.kind,upgrade]);
      if(!upgrade){
        for(let i=0;i<model.vertices.length;i+=stride){
          const py=canvas.height/2+(model.vertices[i+1]-cy-.79*model.vertices[i+2])*scale;
          if(py<0 || py>canvas.height) throw Error("Clipped building "+[age,site.kind,py]);
        }
      }
    }
    if(seed!==before) throw Error("Building view changed shared seed");
    capture(renderer.render(2.13),null,key+"-"+age);
  }
  for(let age=2;age<14;age++){
    cx=bank-225;cy=y-13;scale=4.85;
    const sites=[false,true].map((improved,i)=>({...base.sites[0],kind:"X",id:922+i,x:cx+(i-.5)*101,y,
      side:0,level:0,improved,work:100,hp:100,max:100,queue:[]}));
    state={...base,sites,units:[],workers:[],resources:[],time:48,phase:0,ages:[age,age],info:{...base.info,weather:null}};
    capture(renderer.render(2.13),null,"coppice-"+age);
  }
  for(let age=0;age<14;age++){
    const [u,v]=trailPoint(0,42,0);
    cx=u;cy=v-9;scale=2.65;
    const sites=[[-92,-42],[12,-57],[96,32],[-35,66]].map(([dx,dy],i)=>({...base.sites[0],
      id:980+i,kind:i===1?"w":"h",x:u+dx,y:v+dy,side:0,level:0,improved:false,work:100,hp:100,max:100,queue:[]}));
    state={...base,sites,units:[],workers:[],resources:[],time:42,phase:0,ages:[age,age],info:{...base.info,weather:null}};
    capture(renderer.render(2.13),null,"lane-"+age);
  }
  // Compare both capacities on the same soil with the reel in its working position.
  for(let age=0;age<14;age++){
    cx=bank-210;cy=y-5;scale=4.9;
    const sites=[false,true].map((improved,i)=>({...base.sites[0],kind:"f",id:912+i,x:cx+(i-.5)*102,y,
      side:0,level:0,improved,work:100,hp:100,max:100,queue:[],remaining:improved?360:240,harvesting:true}));
    state={...base,sites,units:[],workers:[],resources:[],time:68,phase:0,ages:[age,age],info:{...base.info,weather:null}};
    for(const site of sites){
      const model=(time,changes={},still=false)=>{
        const mesh=new Mesh();
        mesh.stillBanners=still;
        edifice(mesh,{...site,...changes},age,time,new Mesh(),[]);
        if(!mesh.vertices.every(Number.isFinite))throw Error("Invalid field "+age);
        return mesh.vertices;
      };
      const same=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);
      const moving=age>=8 || age>=4 && site.improved;
      if(same(model(0),model(.41))===moving || !same(model(0,{},true),model(.41,{},true)))
        throw Error("Unexpected field motion "+age);
      for(const changes of [{offline:true},{harvesting:false},{remaining:0}])
        if(!same(model(0,changes),model(.41,changes)))throw Error("Idle field moving "+age);
      {
        const crop=model(0),height=fieldGround();
        let roots=0;
        // Each stalk starts with a pair of roots straddling its center.
        for(let i=0;i<crop.length;i+=stride){
          if(crop[i+6]!==35 || crop[i+stride+6]!==35) continue;
          const x=(crop[i]+crop[i+stride])/2,y=(crop[i+1]+crop[i+stride+1])/2;
          if(Math.abs(crop[i+2]-height(x,y)-1)>.001) throw Error("Floating grain in epoch "+age);
          roots++;
          i+=stride;
        }
        if(!roots) throw Error("Missing grain roots");
      }
      {
        let count=Infinity;
        for(const percent of [100,75,50,25,0]){
          const remaining=site.remaining*percent/100;
          const heads=n=>model(1,{remaining:n}).filter((v,i)=>i%stride===6 && v>=35 && v<35.5).length;
          const next=heads(remaining);
          if(next>=count || percent===0 && next || percent<100 && heads(remaining+1)!==count)
            throw Error("Bad harvest threshold "+[site.improved,percent]);
          count=next;
        }
      }
    }
    capture(renderer.render(2.13),null,"field-"+age);
    for(const percent of [75,50,25,0]){
      state={...state,sites:sites.map(site=>({...site,remaining:site.remaining*percent/100}))};
      capture(renderer.render(2.13),null,"stubble-"+age+"-"+percent);
    }
    const site=sites[0];
    const worker={...base.workers[0],x:site.x-34,y:site.y+11,era:age,id:2320,job:"Gathering food",
      side:0,workPoint:[site.x,site.y],load:null,route:[],huntProgress:null};
    state={...state,sites:[site],workers:[worker],phase:0};
    const farmer=citizenPose(worker,null,0);
    if(!farmer.farming || citizenPose({...worker,workPoint:null},null,0).farming ||
       citizenPose({...worker,route:[[site.x,site.y]]},null,0).farming)
      throw Error("Farm equipment outside the working pose");
    for(const rig of Object.values(citizenRig)){
      const m=new Mesh(), joints=[], rod=m.joint.bind(m);
      m.place(worker.x,worker.y,farmer.heading,1,walkingHeight(worker.x,worker.y));
      m.joint=(a,b,...args)=>{joints.push([a,b]);rod(a,b,...args)};
      const sample=citizenSample(rig,farmer,4.5);
      harvestTool(m,{...farmer,tick:4.5},age,sample,1);
      if(!m.vertices.every(Number.isFinite) || !joints.length)throw Error("Invalid harvest tool");
      const [[x,y,z],[u,v,h]]=joints[0];
      const t=(13.065625-x)/(u-x);
      // Right palm at full extension, measured from the original gather rig.
      if(t<0 || t>1 || Math.hypot(y+(v-y)*t-2.2,z+(h-z)*t-9.138125)>.55)
        throw Error("Farmer lost grip at full reach in epoch "+age);
    }
    cx=worker.x+8;cy=worker.y-12;scale=12;
    renderer.render(3);
    for(const phase of [2,4,6,8]){
      state={...state,phase};
      const frame=renderer.render(3+phase/10);
      if(phase===4 || phase===8)capture(frame,null,"reap-"+age+"-"+phase);
    }
  }
  {
    const age=5;
    const grove={...base.resources.find(n=>n.wood),x:bank-258,y,id:975,max:400,remaining:400};
    const depot={...base.sites[0],kind:"l",x:grove.x+111,y,id:976,work:100,level:0,improved:false,
      side:0,hp:100,max:100,offline:false,queue:[]};
    const worker={...base.workers[0],id:977,era:age,route:[],job:"Cutting timber",load:null,
      x:grove.x-21,y:y-25,workPoint:[grove.x,y]};
    const neighbor={...grove,x:grove.x+120};
    if(timberStems.every((_,i)=>timberPlot(grove,i).join()===timberPlot(neighbor,i).join()))
      throw Error("Repeated grove layout");
    let prior;
    for(const [mode,remaining] of [["stand",400],["thinning",300],["clearing",200],["last",100],["haul",100],["rack",100]]){
      const delivery=mode==="haul" || mode==="rack";
      const carrier={...worker,x:depot.x-44,y:y+23,workPoint:null,load:{resource:"timber",amount:16},
        route:[[depot.x-21,y+25]],destination:{site:depot.id}};
      state={...base,workers:delivery?[carrier]:[worker],sites:[depot],units:[],resources:[{...grove,remaining}],
        time:delivery?36:35,phase:0,ages:[age,age],info:{...base.info,weather:null}};
      cx=mode==="rack"?depot.x-10:grove.x+(delivery?55:0);cy=y-(delivery?9:18);
      scale=mode==="rack"?6.1:delivery?4.7:5.2;
      const node=state.resources[0], mesh=new Mesh();
      for(let i=0;i<timberCrowns(node);i++) timberStem(mesh,node,i,false);
      if(!mesh.vertices.every((v,i)=>Number.isFinite(v) && (!prior || prior[i]===v)))
        throw Error("Surviving timber moved at "+remaining);
      prior=mesh.vertices;
      capture(renderer.render(2.13),null,"logging-"+mode);
    }
  }
  {
    const age=5;
    for(const [kind,job] of [["stone","Quarrying stone"],["ore","Mining iron"],["gold","Mining gold"]]){
      const seam={...base.resources.find(n=>n.kind===kind),kind,id:987,x:bank-215,y,max:400};
      const miner={...base.workers[0],era:age,id:988,x:seam.x-21,y:y+25,job,route:[],load:null,workPoint:[seam.x,y]};
      cx=seam.x;cy=y-6;scale=7.1;
      for(const pct of [100,75,50,25]){
        state={...base,workers:[],units:[],sites:[],resources:[{...seam,remaining:4*pct}],ages:[age,age],time:36,phase:0,info:{...base.info,weather:null}};
        capture(renderer.render(2.13),null,"seam-"+kind+"-"+pct);
      }
      state={...state,workers:[miner]};
      renderer.render(2.13);
      for(let i=1;i<=6;i++){
        state={...state,phase:i};
        renderer.render(2.13+i*.1);
      }
      capture(renderer.render(2.73),null,"seam-"+kind+"-pick");
      const carrier={...miner,workPoint:null,route:[[seam.x+50,y+25]],load:{resource:kind,amount:16}};
      state={...state,time:37,phase:0,workers:[carrier]};
      capture(renderer.render(3.13),null,"seam-"+kind+"-load");
    }
  }
  {
    const age=5, x=bank-206;
    for(const [label,remaining,action] of [["ripe",300],["picked",75],["gather",150,"pick"],["basket",150,"carry"],["herd",300],["alert",300,"hunt"],["strike",300,4],["dress",300,8],["return",284,"carry"]]){
      const herd=["herd","alert","strike","dress","return"].includes(label),load=action==="carry";
      const node={...base.resources.find(n=>n.kind==="food" && !!n.herd===herd),kind:"food",id:981,herd,x,y,
        remaining,max:300,berries:herd?0:4,wolves:false};
      const worker={...base.workers[0],id:982,era:age,x:x-21,y:y+25,route:load?[[x+65,y+25]]:[],
        job:herd?"Hunting":"Gathering food",workPoint:load?null:[x,y],huntProgress:typeof action==="number"?action:null,
        load:load?{resource:"food",amount:herd?16:20}:null};
      cx=x;cy=y+1;scale=7.3;
      state={...base,workers:action?[worker]:[],units:[],sites:[],resources:[node],ages:[age,age],
        time:40,phase:0,info:{...base.info,weather:null}};
      renderer.render(2.13);
      for(let phase=1;phase<=4;phase++){
        state={...state,phase};
        renderer.render(2.13+phase*.1);
      }
      capture(renderer.render(2.53),null,"forage-"+label);
    }
  }
  // Follow one herd through the same 12-unit trail step at matching phases.
  {
    const x=bank-210;
    const deer={...base.resources.find(n=>n.herd),id:981,kind:"food",herd:true,x,y,remaining:300,max:300,wolves:false};
    const hunter={...base.workers[0],id:982,era:5,side:0,job:"Hunting",x:x-54,y:y+14,
      destination:{resource:981},route:[[x,y]],workPoint:null,load:null,huntProgress:null};
    const party=[0,1].map(i=>({...hunter,id:982+i,x:x-22+i*41,y:y+18,route:[],
      workPoint:[x,y],destination:null,huntProgress:i?1:7}));
    const target=(worker)=>visibleHunt(deer,[{...hunter,...worker}]).alert;
    if(!target({x,y:y+90}) || target({x,y:y+91}) || target({destination:{resource:982}}) ||
       target({load:{resource:"food"}}))throw Error("Incorrect herd alert");
    const last=visibleHunt({...deer,remaining:75},party);
    if(last.hunters.length!==1 || last.hunters[0].id!==982 || visibleHunt({...deer,remaining:0},party).hunters.length)
      throw Error("Duplicated hunt target");
    for(const size of [.68,.79,.86,1])for(const run of [false,true]){
      const start=deerStride(0,run,size)[0]*size;
      for(let j=1;j<=30;j++){
        const [along,rise]=deerStride(j/100,run,size);
        if(rise!==0 || Math.abs(along*size+12*j/100-start)>.0001)throw Error("Sliding deer hoof");
      }
    }
    for(const dir of [-12,12])for(const flight of [true,false]){
      const prints=[];
      for(let phase=0;phase<10;phase++){
        const m=new Mesh();
        deerHerd(m,deer,42+phase/10,flight,false,dir,[],phase/10,dir,prints);
        if(!m.vertices.every(Number.isFinite))throw Error("Invalid herd geometry");
      }
      if(prints.length!==(flight?4:2) || prints.some(p=>p.co!==Math.sign(dir)))throw Error("Missed herd contact");
    }
    for(const [label,time,step,phase] of [["browse",42,0,0],["look",42,0,4],["walk",84,12,4],
        ["bolt",42,12,4],["land",42,12,8],["frost",106,0,0],["party",42,0,3]]){
      const workers=label==="party"?party:["look","bolt","land"].includes(label)?[hunter]:[];
      const node=label==="party"?{...deer,remaining:75}:deer;
      state={...base,sites:[],units:[],workers,resources:[{...node,x:x-step}],ages:[5,5],time:time-1,
        phase:9,info:{...base.info,weather:null}};
      if(label==="browse")terrain=landscape(state);
      cx=x-3;cy=y-9;scale=label==="party"?7.6:9.1;
      renderer.render(2);
      state={...state,time,phase,resources:[node]};
      capture(renderer.render(2.1+phase/10),null,"forage-"+label);
    }
  }
  // Movement study. Keep the distance and framing fixed as the surface changes.
  {
    cx=bank-190;cy=y-9;scale=4.6;
    for(const kind of ["Dry","Rain","Snow"]){
      const front={kind,edge:cx+490,velocity:40,duration:26,wind:8,sight:85,speed:90};
      const weather=kind==="Dry"?null:[front,front];
      let frame;
      for(let tick=0;tick<=16;tick++){
        const units=["Ï","Î","S"].map((kind,i)=>({
          kind,id:841+i,x:cx-84+tick*9,y:y+(i-1)*29,side:0,heading:0,hp:40,max:40,route:[[cx+100,y+(i-1)*29]]
        }));
        state={...base,sites:[],workers:[],resources:[],units,ages:[12,12],time:40+Math.floor(tick/10),
          phase:tick%10,strikes:[],info:{...base.info,weather}};
        frame=renderer.render(2+tick*.2);
      }
      capture(frame,weather,"travel-"+kind);
    }
  }
  // Artillery study using the same ground and weapon clock on every frame.
  {
    cx=bank-183;cy=y-22;scale=5.4;
    const old=c, x=cx-60, target=[cx+53,y];
    try{
      c=ctx;
      for(const [key,kind,weapon,tick] of [["shell","Ï","shell",4],["wake","Ñ","rocket",6],["burst","Ñ","rocket",8.6],["scar","Ñ","rocket",28]]){
        const gun={kind,id:780,side:0,x,y,heading:0,hp:40,max:40,route:[]};
        const shot={id:gun.id,weapon,impact:9};
        state={...base,units:[gun],workers:[],resources:[],sites:[],ages:[12,12],
          info:{...base.info,weather:null},time:40+Math.floor(tick/10),phase:tick%10,
          strikes:tick<10?[[[x,y],target,shot]]:[]};
        shellMarks.length=0;
        recordShell(target,shot,40+weaponRelease(kind)+ballistics[weapon][0]);
        if(shellMarks.length!==1) throw Error("Missing ground impact");
        ctx.drawImage(renderer.render(2.13),0,0);
        ctx.save();
        ctx.translate(canvas.width/2,canvas.height/2);
        ctx.scale(scale,scale);
        ctx.translate(-cx,-cy);
        battleSmoke();
        drawStrikes();
        ctx.restore();
        images[key]=canvas.toDataURL("image/webp",.42).split(",")[1];
      }
    }finally{c=old;shellMarks.length=0}
  }
  // Impact study on the live overlay clock, including pause and expiry.
  {
    cx=bank-190; cy=y-154; scale=.91;
    state={...base,sites:[],units:[],workers:[],resources:[],ages:[12,12],time:35,phase:0,
      info:{...base.info,weather:null,launches:[{target:[cx,y],impact:35}]}};
    const frame=renderer.render(2.13), old=c, mode=$("weatherEffects"), saved=mode.value;
    function impact(tick){
      state.time=35+Math.floor(tick/10);
      state.phase=tick%10;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.save();
      ctx.translate(canvas.width/2,canvas.height/2);
      ctx.scale(scale,scale);
      ctx.translate(-cx,-cy);
      drawOperations();
      ctx.restore();
      return canvas.toDataURL();
    }
    try{
      c=ctx;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const blank=canvas.toDataURL();
      // Replay the doors, vertical exit, cruise and final descent.
      const flight=state.info.launches[0];
      flight.from=[cx-230,y];
      const frames=new Set();
      for(const tick of [0,7,16,22,60,117]){
        state.time=23+Math.floor(tick/10);
        state.phase=tick%10;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.save();
        ctx.translate(canvas.width/2,canvas.height/2);
        ctx.scale(.72,.72);
        ctx.translate(-cx,-y+195);
        // Exclude the changing countdown label from the motion check.
        missileFlight(flight,tick/10);
        ctx.restore();
        const image=canvas.toDataURL();
        if(image===blank) throw Error("Missing launch at tick "+tick);
        frames.add(image);
      }
      if(frames.size!==6) throw Error("Missing missile flight phase");
      if(impact(30)!==blank) throw Error("Cloud survived expiry");
      const visible=impact(16);
      vision={visible:()=>false,explored:()=>false};
      try{
        if(impact(16)!==visible) throw Error("Public impact missing under fog");
      }finally{vision=null}
      const before=seed;
      impact(16);
      const span=dy=>{
        const row=ctx.getImageData(0,Math.round(canvas.height/2+(y-cy-.79*relief(cx,y)-dy)*scale),canvas.width,1).data;
        let n=0;
        for(let i=3;i<row.length;i+=4) if(row[i]>100) n++;
        return n;
      };
      if(span(80)<15 || span(290)<Math.max(275,2*span(80)) || seed!==before) throw Error("Impact silhouette or seed");
      for(const tick of [1,6,16,26]){
        const snapshot=impact(tick);
        if(snapshot===blank || snapshot!==impact(tick)) throw Error("Missing or unstable impact");
        ctx.save();
        ctx.globalCompositeOperation="destination-over";
        ctx.drawImage(frame,0,0);
        ctx.restore();
        images["impact-"+tick]=canvas.toDataURL("image/webp",.42).split(",")[1];
      }
      const savedScene=state;
      const sx=cx-230;
      const pad={kind:"W",id:9024,side:0,x:sx,y,hp:340,max:340,work:100,level:2,improved:true,queue:[]};
      state={...state,ages:[13,13],sites:[pad]};
      const originalCamera=[cx,cy,scale];
      cx=sx+16;cy=y-75;scale=2.02;
      flight.target=[sx+640,y+70];
      const yard=renderer.render(2.13);
      for(const tick of [6,18,23]){
        state.time=23+Math.floor(tick/10);
        state.phase=tick%10;
        ctx.drawImage(yard,0,0,innerWidth,innerHeight);
        ctx.save();
        ctx.translate(canvas.width/2,canvas.height/2);
        ctx.scale(scale,scale);
        ctx.translate(-cx,-cy);
        drawOperations();
        ctx.restore();
        images["silo-"+tick]=canvas.toDataURL("image/webp",.86).split(",")[1];
      }
      [cx,cy,scale]=originalCamera;
      flight.target=[cx,y];
      state=savedScene;
      mode.value="reduced";
      if(impact(3)!==impact(24) || impact(3)===blank) throw Error("Reduced impact");
    }finally{c=old;mode.value=saved}
  }
  for(const [key,age,kinds] of [["haul",9,"45"],["works",9,"NOl"],["grid",12,"¡þ"]]){
    cx=bank-190; cy=y-15; scale=3.1;
    const sites=Array.from(kinds,(kind,i)=>({...base.sites[0],kind,id:920+i,level:0,
      x:cx+(i-(kinds.length-1)/2)*99,y,side:0,work:100,hp:100,max:100,queue:[],
      offline:false,producing:true,improved:false}));
    state={...base,sites,units:[],workers:[],resources:[],ages:[age,age],time:35,phase:0,
      info:{...base.info,weather:null}};
    if(key==="grid") for(const b of sites) for(const offline of [false,true]){
      const m=new Mesh();
      m.vents=[];
      edifice(m,{...b,offline},age,2.13);
      const source=b.kind==="¡"?"coal":"cooling";
      if(m.vents.filter(v=>v[5]===source).length!==(offline?0:b.kind==="¡"?1:2))
        throw Error("Station exhaust "+b.kind);
    }
    if(key==="haul") for(const b of sites){
      function equipment(t,offline){
        const m=new Mesh();
        edifice(m,{...b,offline},age,t,null,[]);
        return JSON.stringify(m.vertices);
      }
      if(equipment(0,true)!==equipment(2,true) || equipment(0,false)===equipment(2,false))
        throw Error("Haulage clock "+b.kind);
    }
    capture(renderer.render(2.13),[],key);
  }
  for(const age of [5,9,12]){
    for(const mode of ["road","rain","idle","work","frame","roof","damage","repair","finishing","collapse","smolder","ruins","closed","delivery","shore","shelter","gate","passage","garden","approach","runoff"]){
      const near=mode!=="road" && mode!=="rain";
      const active=!near || mode==="work";
      const sites=[["h",-263,-44],["b",-172,-45],["w",-80,-44],["l",-212,41]].map(([kind,dx,dy],i)=>({
        ...base.sites[0],kind,id:301+i,level:0,work:100,x:bank+dx,y:y+dy,hp:100,max:100,
        producing:active&&kind==="w",improved:false,queue:[],side:0
      }));
      const shop=sites[2];
      shop.work=mode==="frame"?25:mode==="roof"?75:100;
      shop.repairing=mode==="repair" || mode==="finishing";
      shop.builders=shop.repairing || shop.work<100 ? 1 : 0;
      if(shop.repairing || mode==="damage") shop.hp=mode==="finishing"?88:45;
      if(["collapse","smolder","ruins"].includes(mode)) shop.hp=0;
      const worker=base.workers[0];
      const workers=[
        {...worker,era:age,x:bank-145,y:y+23,route:[[bank-189,y+33]],load:{resource:"timber",amount:16}},
        {...worker,id:202,era:age,x:bank-10,y,engineer:true,job:"Maintaining bridge",workPoint:mid,route:[]}
      ];
      if(shop.builders) workers.push({...worker,id:203,era:age,x:shop.x+20,y:shop.y+23,
        job:shop.repairing?"Repairing":"Building",workPoint:[shop.x,shop.y],route:[],load:null});
      const depot=sites[3], yard=mode==="shelter" || mode==="closed" || mode==="delivery", shore=mode==="shore";
      const carrier=workers[0];
      carrier.destination={site:depot.id};
      if(yard){
        carrier.x=depot.x+34;carrier.y=depot.y+26;
        carrier.route=[[depot.x+22,depot.y+17]];
        if(mode==="closed") workers.shift();
      }
      const front={kind:"Rain",edge:bank+450,velocity:40,duration:26,wind:18,sight:85,speed:90};
      const weather=mode==="rain" || mode==="shelter" || mode==="runoff"?[front,front]:null;
      state={...base,workers,sites,time:42,phase:4,units:[],resources:[],ages:[age,age],crossings:[4,0],
        info:{...base.info,weather}};
      scale=near?8.2:2.55;
      cx=bank-(near?80:108);
      cy=y-(near?58:19);
      if(yard){cx=depot.x+5;cy=depot.y-6;scale=7}
      if(shore){
        cy=y+112;cx=bankEdge(cy,-1)-28;scale=7;
        state.resources=[{id:991,x:cx-16,y:cy+8,herd:true,remaining:120,max:120,kind:"food"}];
        workers[0]={...worker,x:cx-60,y:cy+17,era:age,route:[],job:"Idle"};
      }
      if(shop.hp===0){
        state.sites=sites.filter(b=>b!==shop);
        battleMarks.set(shop.id,{u:{...shop,hp:20},dead:true,site:true,age,life:60,
          at:state.time+volleyTime()-(mode==="collapse"?.57:mode==="smolder"?3:16)});
      }
      if(mode==="gate" || mode==="passage"){
        scale=5.3;cx=bank-180;cy=y-18;
        state.sites=[-1,0,1].map((i)=>({...depot,id:501+i,x:cx+i*60,y,
          kind:i?"2":"3",level:age,core:!i,improved:true}));
        state.workers=mode==="gate"?[]:[{...worker,era:age,x:cx,y:y+9,route:[[cx,y-65]]}];
      }
      if(mode==="approach" || mode==="runoff"){
        cx=sites[0].x+12;cy=sites[0].y+10;scale=6.5;
      }
      if(mode==="garden"){
        cx=sites[0].x;cy=sites[0].y;scale=8.2;
      }
      const frame=renderer.render(mode==="work" && age===5 ? 1.91 : 2.13);
      capture(frame,mode==="smolder"?[]:weather,age+"-"+mode);
      battleMarks.delete(shop.id);
    }
  }
  for(let age=0;age<atlas.ages.length;age++){
    state.ages=[age,age];
    for(const kind of "vhwblmy23"){
      const site={...base.sites[0],kind,level:0,improved:false,builders:1};
      const lift=(hp,t,still=false)=>{
        const m=new Mesh();
        m.stillBanners=still;
        buildingWorks(m,{...site,work:100,hp,max:100},age,t,true);
        if(!m.vertices.every(Number.isFinite)) throw Error("Invalid repair lift");
        return JSON.stringify(m.vertices);
      };
      if(lift(45,1)===lift(45,2) || lift(45,1)===lift(88,1) || lift(45,1,true)!==lift(45,2,true))
        throw Error("Repair hoist motion "+[age,kind]);
      const sizes=new Set();
      for(const work of [0,25,75,99]){
        const m=new Mesh();
        edifice(m,{...site,work},age,1);
        if(!m.vertices.length || m.vertices.length%(3*stride) || !m.vertices.every(Number.isFinite))
          throw Error("Invalid construction mesh "+[age,kind,work]);
        sizes.add(m.vertices.length);
      }
      if(sizes.size<2) throw Error("Static construction "+[age,kind]);
    }
  }
  // Exercise moving details independently of camera frames and building caches.
  scale=3.85;
  for(const age of [5,9,12]){
    const sample=(kind,t,options={},still=false)=>{
      const m=new Mesh();
      m.stillBanners=still;
      m.vents=[];
      const site={...base.sites[0],id:301,kind,level:0,improved:false,producing:true,offline:false,...options};
      if(kind==="h") household(m,site,age,t);
      else if(kind==="E") edifice(m,site,age,t,new Mesh(),[]);
      else if(kind==="b" || kind==="D") musterDrill(m,site,age,t);
      else workshopBay(m,site,age,t);
      if(!m.vertices.every(Number.isFinite)) throw Error("Invalid yard geometry");
      return m;
    };
    const same=(a,b)=>a.vertices.length===b.vertices.length && a.vertices.every((v,i)=>v===b.vertices[i]);
    for(const kind of ["h","w","b","D","E"]){
      if(same(sample(kind,1),sample(kind,2))) throw Error("Static yard "+[age,kind]);
    }
    for(const change of [{side:1},{producing:false},{offline:10},{reviewing:true},{work:90},{hp:0}])
      if(sample("b",2,change).vertices.length) throw Error("Unexpected drill "+JSON.stringify(change));
    if(sample("D",1,{improved:true}).vertices.length!==2*sample("D",1).vertices.length)
      throw Error("Missing second Academy lane");
    for(const kind of ["D","E"]){
      if(!same(sample(kind,1,{},true),sample(kind,2,{},true))) throw Error("Moving reduced pose "+kind);
      const idle=sample(kind,1,{producing:false});
      if(!same(idle,sample(kind,2,{producing:false}))) throw Error("Idle training "+kind);
      if(kind==="D" && sample(kind,2,{side:1}).vertices.length) throw Error("Rival drill");
    }
    const idle=sample("w",1,{producing:false});
    for(const change of [{offline:true},{reviewing:true},{producing:false}]){
      const stopped=sample("w",2,change);
      if(stopped.vents.length || !same(idle,stopped)) throw Error("Idle workshop still working");
    }
    if(sample("w",1).vents.length!==Number(age===5)) throw Error("Unexpected forge heat");
  }
  const depot={...base.sites[0],kind:"l",work:100,offline:0};
  const w={side:0,load:{resource:"timber"},route:[[0,0]],destination:{site:depot.id},x:depot.x+40,y:depot.y};
  if(deliveryApproach(depot,[w])!==1 || deliveryApproach({...depot,offline:1},[w]) ||
    [{destination:null},{destination:{site:0}},{side:1},{route:[]},{load:null},{x:depot.x+120}]
      .some(change=>deliveryApproach(depot,[{...w,...change}]))) throw Error("Depot approach");
  const gate={...depot,kind:"3",x:300,y:300,id:44};
  const neighbor=(x,y)=>({...gate,kind:"2",x,y,id:x+y});
  state.sites=[gate,neighbor(360,300),neighbor(300,336),neighbor(360,336)];
  if(wallSpans(gate).length!==2) throw Error("Spurious diagonal at corner");
  state.sites=state.sites.slice(-1);
  if(wallSpans(gate)[0][1]!==36) throw Error("Diagonal missing");
  if(wallSpans({x:300,y:300,side:0},[{kind:"2",x:300,y:336,side:0}])[0][1]!==36)
    throw Error("Unplaced vertical preview");
  const icon=new Mesh();
  edifice(icon,{kind:"3",side:0,work:100},5);
  if(!icon.vertices.every(Number.isFinite)) throw Error("Gate icon coordinates");
  state.workers=[{x:300,y:300,side:1}];
  if(gateClearance(gate)) throw Error("Enemy opened gate");
  state.workers[0].side=0;
  if(gateClearance(gate)!==1 || gateClearance({...gate,work:70})) throw Error("Friendly passage");
  // Keep neighbors and camera fixed while the three central plots change.
  const hillX=bank-270,hillY=y+50;
  const plateau={kind:"Plateau",pos:[hillX-58,hillY-68]};
  for(let age=0;age<14;age++)for(const built of [false,true]){
    const sites=[["v",0,0],["h",-94,0],["b",96,0],["h",-158,0],["h",165,0],
      ["h",-58,60],["h",65,60],["h",-70,-53],["h",83,-53]].map(([kind,x,y],i)=>({
        ...base.sites[0],id:1520+i,kind,x:hillX+x,y:hillY+y,side:0,work:100,hp:100,max:100,
        level:built && !i ? 1 : 0,improved:built && (i===1 || i===2),queue:[]}));
    state={...base,sites,units:[],workers:[],resources:[],time:42,phase:0,ages:[age,age],
      info:{...base.info,weather:null,regions:[plateau]}};
    if(!age && !built)terrain=landscape(state);
    cx=hillX;cy=hillY-21;scale=2.26;
    if(built){
      const model=new Mesh(), floor=fieldGround();
      edifice(model,sites[0],age,0,new Mesh());
      if(!model.vertices.every(Number.isFinite))throw Error("Invalid hillside geometry");
      const v=model.vertices;
      let supported=false;
      for(let i=0;i<v.length;i+=stride){
        if(v[i+2]<relief(hillX,hillY)-9 && v[i+2]<floor(v[i],v[i+1])-1)supported=true;
      }
      if(!supported)throw Error("Exposed Town Center foundation in epoch "+age);
    }
    capture(renderer.render(2.13),null,(built?"terrace-":"slope-")+age);
  }
  // Follow a bend in the northern cart track. Mirror the plateau across
  // the doorways while keeping all six plots and the camera fixed.
  const bend=34,[bx,by]=trailPoint(0,bend,0);
  for(const uphill of [false,true])for(let age=8;age<14;age++)for(const homes of [false,true]){
    const works=["N","O","Q","Q","«","«"][age-8];
    const sites=[homes?"h":works,homes?works:"h",age<10?"C":"O","w","h","J"].map((kind,i)=>{
      const [x,y]=trailPoint(0,bend+[0,-11,11,-22,22,-5][i],0);
      return {...base.sites[0],id:1820+i,kind,x,y:y+(i===5?54:-47),side:0,work:100,hp:100,max:100,
        level:kind==="h" && i!==4?[2,3,3,4,5,6][age-8]:0,improved:i!==4 && !(kind==="«" && age===12),queue:[]};
    });
    const ridge={kind:"Plateau",pos:[bx+(uphill?121:-121),by-88]};
    state={...base,sites,units:[],workers:[],resources:[],time:42,phase:0,ages:[age,age],
      info:{...base.info,weather:null,regions:[ridge]}};
    if(age===8 && !homes)terrain=landscape(state);
    cx=bx;cy=by-49;scale=1.98;
    const center=sites[0], model=new Mesh(), floor=fieldGround();
    const plan=entranceYard(center,age);
    if(!plan)throw Error("Missing production entrance "+works);
    edifice(model,center,age,0,new Mesh());
    if(!model.vertices.every(Number.isFinite))throw Error("Invalid industrial street");
    const [u,v,z]=model.point([0,24,0]);
    if(floor(u,v)>z+2)throw Error("Buried entrance "+[age,center.kind]);
    const length=approachLength(model,center,26,homes?11:16);
    for(const side of [-1,1]){
      const [px,py]=model.point([side*(homes?5.5:8),26+length,0]);
      const [[start],[end]]=atlas.river.camps;
      const index=(px-start)*200/(end-start);
      if(Math.abs(py-trailPoint(0,index,0)[1])<12)throw Error("Approach crosses the road");
    }
    capture(renderer.render(2.13),null,(homes?"homes-":"works-")+(uphill?"rise-":"fall-")+age);
  }
  // Use the same slope for workshops, residential towers and factories.
  const lotX=bank-260,lotY=y+36;
  const lotHill={kind:"Plateau",pos:[lotX-64,lotY-69]};
  const studyCanvas=document.createElement("canvas");
  studyCanvas.width=770;studyCanvas.height=336;
  const studyContext=studyCanvas.getContext("2d");
  for(let age=0;age<14;age++)for(const kind of age<11?["w"]:["w","h",age===11?"Q":"«"]){
    const shop=kind==="w";
    for(const mode of ["frame","roof","done","repair","fall","ruin"]){
      if(!shop && (mode==="frame" || mode==="roof"))continue;
      const work=mode==="frame"?25:mode==="roof"?75:100;
      const repair=mode==="repair", lost=mode==="fall" || mode==="ruin";
      const site={...base.sites[0],kind,id:2082,x:lotX,y:lotY,side:0,
        level:kind==="h"?age-7:0,improved:!shop && (kind!=="«" || age===13),
        work,hp:repair?45:lost?20:100,max:100,builders:work<100 || repair?1:0,repairing:repair,queue:[]};
      const crew={...base.workers[0],id:2083,era:age,x:lotX+29,y:lotY+12,route:[],load:null,
        job:repair?"Repairing":"Building",workPoint:[lotX,lotY]};
      state={...base,sites:lost?[]:[site],workers:site.builders?[crew]:[],resources:[],units:[],
        time:42,phase:0,ages:[age,age],info:{...base.info,weather:null,regions:[lotHill]}};
      if(!age && mode==="frame")terrain=landscape(state);
      cx=lotX;cy=lotY-(shop?31:38);scale=shop?5.1:3.78;
      if(repair){
        // The worker can change sides without blocking the central stairs.
        const frame=new Mesh();
        placeBuilding(frame,site);
        for(const side of [-1,1]){
          const [x,y]=frame.point([side*16,29,0]);
          state.workers=[{...crew,x,y}];
          const lift=new Mesh();
          buildingWorks(lift,site,age,2.13,true);
          for(let i=0;i<lift.vertices.length;i+=stride){
            const dx=lift.vertices[i]-frame.x,dy=(lift.vertices[i+1]-frame.y)/.62;
            if(side*(dx*frame.co+dy*frame.si)>-7)throw Error("Repair blocks entry "+age);
          }
        }
        state.workers=[crew];
      }
      if(mode==="ruin" && shop){
        // A completed terrace can sit well above the street. The destroyed
        // footing must reach the terrain even at the downhill corners.
        const floor=fieldGround();
        for(const [kind,level] of [["w",0],...(age>=11?[["h",age-7]]:[]),...(age>=12?[["«",0]]:[])]){
          const damaged={...site,kind,level,improved:level>0};
          const remains=new Mesh();
          wreckage(remains,damaged,age,3,1);
          const v=remains.vertices;
          if(!v.length || !v.every(Number.isFinite))throw Error("Invalid ruins "+[kind,age]);
          const ground=floor(v[0],v[1]);
          if(Math.abs(v[2]-ground+1)>.02)throw Error("Detached ruined footing "+[kind,age]);
          for(const fraction of [.17,.53,.91]){
            const mesh=new Mesh();
            brokenStructure(mesh,damaged,age,0,new Mesh(),3,fraction);
            if(!mesh.vertices.every(Number.isFinite))throw Error("Invalid collapse "+[kind,age,fraction]);
          }
        }
      }
      if(lost)battleMarks.set(site.id,{u:site,dead:true,site:true,age,life:60,
        at:state.time+volleyTime()-(mode==="fall"?.52:16)});
      studyContext.drawImage(renderer.render(2.13),0,0,770,336);
      images["build-"+(shop?"":kind)+age+"-"+mode]=studyCanvas.toDataURL("image/webp",.42).split(",")[1];
      battleMarks.delete(site.id);
    }
  }
  // Compare the same handoff on the worker's route, without changing stock.
  const dockX=bank-245,dockY=y+60;
  for(const age of [5,9,12])for(const mode of ["hand","bundle","fruit","light","ore","gate","hammer","screen"]){
    const dock={...base.sites[0],id:2170,kind:"l",x:dockX,y:dockY,work:100,level:0,improved:false,side:0,hp:100,max:100,queue:[]};
    const screen=mode==="screen", hammer=mode==="hammer", gate=mode==="gate";
    const resource=mode==="fruit"?"food":mode==="ore"?"ore":"timber";
    const carrier={...base.workers[0],id:2171,era:age,x:dockX-57,y:dockY+32,side:0,heading:.45,
      route:[[dockX-22,dockY+42]],workPoint:null,destination:{site:dock.id},
      job:resource==="food"?"Gathering food":resource==="ore"?"Mining iron":"Cutting timber",
      load:{resource,amount:mode==="light"?8:mode==="hand"?16:24,cart:mode!=="hand" && mode!=="ore"}};
    if(hammer)Object.assign(carrier,{job:"Building",load:null,route:[],workPoint:[carrier.x+36,carrier.y+11]});
    if(screen){
      Object.assign(dock,{kind:age===5?"H":"h",level:age===5?0:age===9?3:5,improved:age!==5});
      Object.assign(carrier,{x:dockX-4,y:dockY-24});
    }
    if(gate)Object.assign(carrier,{x:dockX+44,y:dockY+29,route:[[dockX+17,dockY+12]],heading:-2.32});
    state={...base,sites:[dock],workers:[carrier],units:[],resources:[],time:41,phase:0,ages:[age,age],info:{...base.info,weather:null}};
    if(age===5 && mode==="hand")terrain=landscape(state);
    cx=screen?dockX:gate?dockX+16:carrier.x+9;
    cy=screen?dockY-32:gate?dockY-1:carrier.y-12;
    scale=screen?4.6:gate?6.7:10;
    renderer.render(2.13);
    for(let phase=1;phase<=5;phase++){state={...state,phase};renderer.render(2.13+phase*.1);}
    capture(renderer.render(2.75),null,"haul-"+age+"-"+mode);
    if(screen){
      const bluePixels=()=>{
        const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let count=0;
        for(let i=0;i<rgba.length;i+=4)
          if(Math.abs(rgba[i]-173)<=1 && Math.abs(rgba[i+1]-214)<=1 && Math.abs(rgba[i+2]-242)<=1)count++;
        return count;
      };
      const friendly=bluePixels();
      for(const change of [{side:1},{inside:true}]){
        state={...state,workers:[{...carrier,...change}]};
        ctx.drawImage(renderer.render(2.76),0,0,canvas.width,canvas.height);
        if(bluePixels()+50>=friendly)throw Error("Worker silhouette in epoch "+age+" "+friendly+" vs "+bluePixels());
      }
    }
  }
  // The same working plot, with and without a Citizen assigned.
  for(const age of [0,5,9,13]){
    const site={...base.sites[0],x:bank-240,y:y+26,id:2400,kind:"f",side:0,hp:100,max:100,
      level:0,improved:false,goats:true,work:100,remaining:180,harvesting:false,queue:[]};
    const pen=new Mesh();
    placeBuilding(pen,site);
    const [u,v]=pen.point([0,34,0]);
    cx=u;cy=v-6;scale=15;
    for(const mode of ["idle","graze","milk"]){
      state={...base,sites:[{...site,milking:mode==="milk"}],ages:[age,age],workers:[],resources:[],units:[],
        time:68,phase:0,info:{...base.info,weather:null}};
      if(age===0 && mode==="idle")terrain=landscape(state);
      const t=mode==="idle"?4.2:mode==="graze"?1:4.6;
      capture(renderer.render(t),null,"pen-"+age+"-"+mode);
    }
  }
  // Keep the herd, hunter and camera fixed as protection changes.
  {
    const x=bank-214;
    const deer={...base.resources.find(n=>n.herd),id:1010,kind:"food",herd:true,x,y,
      remaining:300,max:300,wolves:true,exposed:true,party:false,escort:false,village:false};
    const hunter={...base.workers[0],id:2381,kind:"c",side:0,era:0,x:x-18,y:y+22,
      route:[],workPoint:[x,y],job:"Hunting",huntProgress:0,load:null};
    const partner={...hunter,id:2382,x:x+23,y:y+20};
    const scout={...hunter,id:2383,kind:"d",x:x-39,y:y+20,heading:-1.66,job:"Idle",workPoint:null,huntProgress:null};
    cx=x-12;cy=y;scale=7.7;
    if(wolfEncounter({...deer,wolves:false},[],100,null) ||
        wolfEncounter({...deer,village:true},[],100,null) ||
        wolfEncounter({...deer,remaining:0},[],100,null))throw Error("Wolf without winter risk");
    for(const mode of ["lone","party","escort"]){
      let prior=null;
      for(let k=0;k<=17;k++){
        const joined=k>=5 && mode!=="lone";
        const node={...deer,exposed:!joined,party:joined && mode==="party",escort:joined && mode==="escort"};
        const crew=node.party?[hunter,partner]:[hunter];
        const workers=crew.map((w,i)=>k<10?{...w,huntProgress:k}:
          {...w,workPoint:null,huntProgress:null,load:{resource:"food",amount:node.party?20:node.escort?16:8},
            x:w.x+(k-10)*.75,y:w.y+(k-10)*1.45,route:[[x+10,y+84]]});
        state={...base,time:100+Math.floor(k/10),phase:k%10,ages:[0,0],resources:[node],sites:[],
          units:node.escort?[scout]:[],workers,info:{...base.info,weather:null}};
        if(k===0 && mode==="lone")terrain=landscape(state);
        const wolf=wolfEncounter(node,workers,100+k/10,prior);
        if(joined && (wolf.target!=null || wolf.strike))throw Error("Wolf ignored help");
        if(k===5 && joined && (!wolf.retreat || wolf.x!==prior.x || wolf.y!==prior.y))
          throw Error("Wolf jumped on protection change");
        if(k===9 && !joined){
          const reach=Math.hypot(hunter.x-wolf.x,(hunter.y-wolf.y)/.62);
          if(wolf.strike<.8 || reach>18)throw Error("Wolf missed the pickup");
        }
        if(k===17 && joined && Math.hypot(wolf.x-x,(wolf.y-y)/.62)<45)
          throw Error("Wolf stayed inside protected herd");
        prior=wolf;
        const frame=renderer.render(3+k/10);
        const key=mode==="lone"?({0:"circle",4:"stalk",9:"strike",17:"retreat"})[k]:k===(mode==="escort"?9:12)?mode:null;
        if(key)capture(frame,null,"wolf-"+key);
      }
    }
  }
  // The same two heroes move after firing. Keep the clock and lens fixed.
  {
    const age=6, kinds=["Æ",...Array.from(atlas.heroes.keys).slice(age*2,age*2+2)];
    const shots=kinds.map((_,i)=>[[355+45*i,330],[480+45*i,330],{id:2801+i,weapon:"musket",impact:9}]);
    zoom=9;cx=415;cy=316;camera();
    for(let tick=0;tick<=9;tick++){
      const units=kinds.map((kind,i)=>({kind,id:2801+i,side:0,x:355+45*i+4*Math.max(0,tick-3),
        y:330,heading:0,route:[[510,330]],hp:20,max:20}));
      state={...base,units,sites:[],workers:[],resources:[],strikes:shots,ages:[age,age],
        time:10,phase:tick,info:{...base.info,weather:null}};
      const key=({1:"raise",3:"release",5:"step",9:"march"})[tick];
      if(!key){renderer.render(1+tick/10);continue}
      scene(1+tick/10);
      ctx.drawImage(world,0,0,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
      images["volley-"+key]=canvas.toDataURL("image/webp",.42).split(",")[1];
    }
  }
  vision=null;
  for(const age of [5,9,12]){
    cx=bank-225;cy=y-9;scale=3.65;
    for(const mode of ["idle","active","upgrade"]){
      const sites=["w","y","b"].map((kind,i)=>({...base.sites[0],kind,id:821+i,x:cx+(i-1)*92,y,
        side:0,level:0,improved:false,work:100,hp:100,max:100,queue:[],reviewing:false,
        offline:kind!=="y" && mode==="upgrade"?40:0,producing:kind!=="y" && mode==="active"}));
      state={...base,sites,units:[],workers:[],resources:[],time:0,phase:0,ages:[age,age],info:{...base.info,weather:null}};
      capture(renderer.render(2.13),null,"street-"+age+"-"+mode);
    }
  }
  for(const age of [5,9,12]){
    cx=bank-225;cy=y-5;scale=3.85;
    for(const mode of ["idle","active","stud"]){
      const sites=["E","D","D"].map((kind,i)=>({...base.sites[0],kind,id:850+i,x:cx+(i-1)*88,y,
        side:0,level:0,improved:i===2 || (i===0 && mode==="stud"),work:100,hp:100,max:100,
        queue:[],reviewing:false,offline:0,producing:mode!=="idle"}));
      state={...base,sites,units:[],workers:[],resources:[],time:0,phase:0,ages:[age,age],info:{...base.info,weather:null}};
      capture(renderer.render(mode==="stud"?3.6:2.13),null,"practice-"+age+"-"+mode);
    }
  }
  for(const age of [5,9,12]){
    cx=bank-225;cy=y-6;scale=3.85;
    const sites=["Z","¶","I"].map((kind,i)=>({...base.sites[0],kind,id:880+i,x:cx+(i-1)*88,y,
      side:0,level:0,improved:i!==0,work:100,hp:100,max:100,queue:[],offline:0}));
    for(const [i,mode] of ["center","campus","clinic","idle"].entries()){
      const project=sites[i]?{center:sites[i].id,remaining:40}:null;
      state={...base,sites,units:[],workers:[],resources:[],time:0,phase:0,ages:[age,age],
        info:{...base.info,program:{project},weather:null}};
      const sample=(site,t,still=false)=>{
        const m=new Mesh();m.stillBanners=still;
        researchDesk(m,site,age,t);
        if(!m.vertices.every(Number.isFinite)) throw Error("Invalid study desk");
        return JSON.stringify(m.vertices);
      };
      for(const site of sites){
        const pose=sample(site,1);
        if((pose!=="[]")!==(site.id===project?.center)) throw Error("Wrong project host");
        if(pose!=="[]" && (pose===sample(site,2) || sample(site,1,true)!==sample(site,2,true)))
          throw Error("Study motion");
        for(const change of [{side:1},{offline:5},{work:60},{hp:0}])
          if(sample({...site,...change},1)!=="[]") throw Error("Unavailable desk");
      }
      if(age>=9){
        const angle=t=>scopeAngle(new Mesh(),sites[0],t,true);
        if((angle(1)!==angle(2))!==(mode==="center")) throw Error("Telescope host");
      }
      vision={visible:()=>false};
      try{
        if(sites.some(site=>sample(site,1)!=="[]"))throw Error("Hidden research desk");
      }finally{vision=null}
      capture(renderer.render(2.13),null,"study-"+age+"-"+mode);
    }
  }
  for(const mode of ["waiting","desk","hall","both"]){
    cx=bank-225;cy=y-6;scale=5.1;
    const sites=["w","m"].map((kind,i)=>({...base.sites[0],kind,id:890+i,x:cx+(i-.5)*94,y,
      side:0,level:0,improved:false,work:100,hp:100,max:100,queue:[],offline:0,producing:false}));
    const study={stage:"Working",desk:890,total:200,remaining:45,working:["desk","both"].includes(mode),
      academy:{state:{hall:891,remaining:40},total:150,attending:["hall","both"].includes(mode)}};
    state={...base,sites,study,units:[],workers:[],resources:[],time:0,phase:0,ages:[5,5],info:{...base.info,weather:null}};
    if(researchActive(sites[0])!==study.working || researchActive(sites[1])!==study.academy.attending)
      throw Error("Unstaffed study");
    capture(renderer.render(2.13),null,"study-field-"+mode);
  }
  // Compare the same treatment bay from the Infirmary to the Institute.
  for(const [tier,age] of [2,5,7,11,12].entries()){
    cx=bank-225;cy=y-(tier>=3?19:9);scale=tier>=3?4.55:6.35;
    const site={...base.sites[0],kind:"I",id:904,x:cx,y,side:0,level:Math.max(0,tier-1),
      improved:tier>0,work:100,hp:100,max:100,queue:[],offline:0};
    for(const [mode,count] of [["empty",0],["one",1],["two",2],["study",3]]){
      if(!tier && mode==="study") continue;
      const project=mode==="study"?{center:site.id,remaining:30}:null;
      state={...base,sites:[site],workers:[],units:[],resources:[],time:0,phase:0,ages:[age,age],
        info:{...base.info,weather:null,program:{project},care:{visits:{904:count}}}};
      const sample=(t,props={},still=false)=>{
        const m=new Mesh();m.stillBanners=still;
        wardCare(m,{...site,...props},age,t);
        if(!m.vertices.every(Number.isFinite))throw Error("Invalid ward");
        return JSON.stringify(m.vertices);
      };
      if((sample(1)!=="[]")!==!!count || (sample(1)!==sample(2))!==!!count ||
         sample(1,{},true)!==sample(2,{},true)) throw Error("Ward activity "+[tier,mode]);
      for(const props of [{side:1},{offline:3},{work:90},{hp:0}])
        if(sample(1,props)!=="[]")throw Error("Unavailable ward");
      vision={visible:()=>false};
      try{if(sample(1)!=="[]")throw Error("Hidden care")}finally{vision=null}
      capture(renderer.render(2.13),null,"ward-"+tier+"-"+mode);
    }
  }
  {
    const before={...base,time:41,sites:[],strikes:[],workers:[],units:[0,1,2,3].map(id=>({
      id:id+991,side:id===1?1:0,x:cx,y,kind:"S",hp:4,max:10
    }))};
    const after={...before,time:42,units:before.units.map((u,i)=>({...u,hp:i===2?3:8,max:i===3?14:10}))};
    observeBattle(null,before);
    observeBattle(before,after);
    if(recoveredHP.size!==1 || recoveredHP.get(991)!==4)throw Error("Recovery segment");
    observeBattle(after,{...after,time:43});
    if(recoveredHP.size)throw Error("Recovery persisted");
    observeBattle(null,base);
  }
  // Same ground before contact, during a visible approach and after withdrawal.
  {
    vision=new Exploration(base.bounds);
    const scout={...base.workers[0],id:2671,side:0,x:288,y:350,kind:"c",job:"Idle",workPoint:null,route:[],load:null};
    const invaders=["n","r"].map((kind,i)=>({id:2680+i,side:1,kind,x:502+i*22,y:316+i*42,
      hp:8,max:8,rank:1,era:0,attack:1,defense:0,route:[[288,350]]}));
    const raw={...base,sites:[],resources:[],strikes:[],ages:[0,0],info:{...base.info,weather:null}};
    cx=405;cy=320;zoom=6;camera();
    for(let tick=0;tick<=31;tick++){
      const workers=tick===31?[]:[scout];
      const units=invaders.map(u=>({...u,x:u.x-4*tick}));
      state=vision.observe({...raw,workers,units,time:45+Math.floor(tick/10),phase:tick%10});
      if(tick===0)terrain=landscape(state);
      const label=({0:"edge",24:"contact",31:"memory"})[tick];
      if(!label){renderer.render(4+tick/10);continue}
      if(state.units.length!==(tick===24?2:0) || state.units.some(u=>u.route.length))
        throw Error("Enemy route or position disclosed");
      scene(4+tick/10);
      ctx.drawImage(world,0,0,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
      images["sight-"+label]=canvas.toDataURL("image/webp",.42).split(",")[1];
    }
    vision=null;
  }
  return images;
}

function liveHarvest(){
  started=false;
  const tick=()=>{sim.command(0);read()};
  const workers=state.workers.filter(w=>!w.side).map(w=>w.id);
  const farm=()=>state.sites.find(b=>!b.side && b.kind==="f");
  input(sim,JSON.stringify(workers));
  if(!sim.plot(102,390,330,true))throw Error("Farm placement failed");
  for(let i=0;i<50 && farm()?.work!==100;i++)tick();
  if(farm()?.work!==100)throw Error("Farm unfinished");
  input(sim,JSON.stringify([workers[0]]));
  if(!sim.issue(farm().x,farm().y))throw Error("Farm assignment failed");
  let working=false;
  for(let i=0;i<80;i++){
    tick();
    const worker=state.workers.find(w=>w.id===workers[0]);
    if(farm().harvesting){
      const target=farm(),pose=citizenPose(worker,null,i);
      const angle=Math.atan2((target.y-worker.y)/.62,target.x-worker.x);
      if(worker.workPoint?.[0]!==target.x || worker.workPoint[1]!==target.y ||
         !pose.farming || pose.clip!=="gather" || Math.abs(pose.heading-angle)>.001)
        throw Error("Farmer facing the wrong plot");
      working=true;
    }
    if(working && worker.load && !farm().harvesting && farm().remaining<240)
      return !citizenPose(worker,null,i).farming;
  }
  throw Error("Farm did not switch from harvesting to delivery");
}

function liveRepair(){
  started=false;
  vision=null;
  const data=JSON.parse(output(sim,sim.save()));
  data.nations[0].keep-=16;
  data.nations[0].timber=0;
  data.truces=[2,1,0,0];
  sim=stage({version:saveVersion,game:JSON.stringify(data)});
  read();
  const hall=()=>state.sites.find(b=>!b.side && b.kind==="v");
  const start=hall().hp, age=state.ages[0];
  const [builder,carrier]=state.workers.filter(w=>!w.side && !w.engineer);
  const distance=p=>Math.hypot(p.x-hall().x,p.y-hall().y);
  const grove=state.resources.filter(n=>n.kind==="timber").sort((a,b)=>distance(a)-distance(b))[0];
  const order=(worker,goal)=>{
    input(sim,JSON.stringify([worker.id]));
    if(!sim.issue(goal.x,goal.y))throw Error("Rejected order "+[age,worker.id,goal.kind]);
  };
  order(builder,hall());
  const frames={};
  let prior,amount=0,steps=0;
  const canvas=document.createElement("canvas");
  canvas.width=1100;canvas.height=480;
  const draw=()=>{
    scale=3.3;cx=hall().x-9;cy=hall().y-32;elapsed=0;
    return renderer.render(state.time+state.phase/10);
  };
  const capture=key=>{
    canvas.getContext("2d").drawImage(draw(),0,0,canvas.width,canvas.height);
    frames[key]={hp:hall().hp,max:hall().max,timber:state.stocks[1],image:canvas.toDataURL("image/webp",.42).split(",")[1]};
  };
  for(let i=0;i<800;i++){
    sim.command(1);state=snapshotOf(sim);
    const b=hall(),w=state.workers.find(u=>u.id===builder.id),c=state.workers.find(u=>u.id===carrier.id);
    const pose=citizenPose(w,prior,i);prior=pose;
    if(!frames.wait && !w.route.length && w.job==="Repairing"){
      if(b.hp!==start || b.repairing || state.stocks[1] || pose.clip!=="idle" || pose.tool!=="Hammer")
        throw Error("Unfunded repair "+JSON.stringify([age,b.hp,start,b.repairing,state.stocks[1],pose.clip]));
      capture("wait");order(carrier,grove);
    }
    if(!frames.wait)continue;
    if(c.load && !frames.load){
      if(c.load.resource!=="timber")throw Error("Wrong delivery");
      amount=c.load.amount;
      if(distance(c)<65)capture("load");
    }
    if(b.hp===b.max){
      if(!frames.work || b.repairing || w.job==="Repairing" || b.builders || state.stocks[1]!==amount-8)
        throw Error("Repair did not release crew "+[age,w.job,b.builders,amount,state.stocks[1]]);
      for(let j=0;j<3;j++)sim.command(1);
      read();capture("done");
      return frames;
    }
    if(!b.repairing)continue;
    const aim=Math.atan2((b.y-w.y)/.62,b.x-w.x);
    if(!amount || w.workPoint?.[0]!==b.x || w.workPoint[1]!==b.y ||
       pose.tool!=="Hammer" || pose.clip!=="build" || Math.abs(pose.heading-aim)>.001 ||
       (b.hp-start)!==2*(amount-state.stocks[1]))throw Error("Repair contact "+[age,pose.clip,pose.heading,aim,b.hp,start,amount,state.stocks[1]]);
    // Keep the renderer history through the second hammer blow.
    if(++steps===13)capture("work");
    else if(steps<13)draw();
  }
  throw Error("Incomplete repair "+[age,Object.keys(frames),hall().hp,state.stocks[1]]);
}

function liveCare(){
  started=false;
  input(sim,JSON.stringify(state.workers.filter(w=>!w.side).map(w=>w.id)));
  if(!sim.plot(73,390,330,true)) throw Error("Infirmary placement");
  for(let i=0;i<20;i++)sim.command(0);
  read();
  const ward=()=>state.sites.find(b=>!b.side && b.kind==="I");
  const patients=state.workers.filter(w=>!w.side && Math.hypot(w.x-ward().x,w.y-ward().y)<110).slice(0,2);
  if(patients.length!==2)throw Error("Missing treatment pair");
  const save=JSON.parse(output(sim,sim.save()));
  patients.forEach((w,i)=>save.workers.find(u=>u.id===w.id).hp=w.max-1-i);
  sim=stage({version:saveVersion,game:JSON.stringify(save)});
  read();
  const sample=()=>{
    const m=new Mesh();
    wardCare(m,ward(),2,1.2);
    const count=state.info.care.visits?.[ward().id] || 0;
    if(!!m.vertices.length!==!!count)throw Error("Incorrect care geometry");
    const rows=new Map();
    describeCard({header(){},add(){},row:(name,value)=>rows.set(name,value)}, {...ward(),site:true});
    if(rows.get("Treated last second")!==count)throw Error("Stale treatment count");
    return [count,patients.filter(w=>recoveredHP.has(w.id)).length];
  };
  const frames=[sample()];
  for(let i=0;i<3;i++){sim.command(0);read();frames.push(sample())}
  return frames;
}

function liveFieldStudies(){
  started=false;
  const tick=n=>{for(let i=0;i<n;i++)sim.command(0);read()};
  const build=(kind,x,y)=>{
    input(sim,JSON.stringify(state.workers.filter(w=>!w.side).map(w=>w.id)));
    if(!sim.plot(kind.charCodeAt(0),x,y,true)) throw Error("Place "+kind);
    tick(17);
    return state.sites.find(u=>!u.side && u.kind===kind).id;
  };
  const workshop=build("w",390,330), hall=build("m",270,185);
  const study=(key,id)=>{
    if(!sim.study(key.charCodeAt(0),id)) throw Error("Study "+key);
    read();
  };
  const sample=()=>[workshop,hall].map(id=>!!researchActive(state.sites.find(b=>b.id===id)));
  study("h",hall);
  study("f",workshop);
  study("j",hall);
  const poses=[sample()];
  for(let i=0;i<12 && !sample().every(Boolean);i++)tick(1);
  poses.push(sample());
  study("x",workshop);
  poses.push(sample());
  study("q",hall);
  return [...poses,sample()];
}

function liveResearch(){
  started=false;
  input(sim,JSON.stringify(state.workers.filter(w=>!w.side).map(w=>w.id)));
  if(!sim.plot(90,390,330,true)) throw Error("Research Center placement");
  const sample=seconds=>{
    for(let i=0;i<seconds;i++)sim.command(0);
    read();
    const m=new Mesh();
    researchDesk(m,state.sites.find(b=>b.kind==="Z" && !b.side),0,2);
    return m.vertices.length>0;
  };
  const idle=sample(22), id=state.sites.find(b=>b.kind==="Z" && !b.side).id;
  const fund=()=>{
    if(!sim.invest(id,"n".charCodeAt(0))) throw Error("Fund research");
    return sample(1);
  };
  const active=fund();
  if(!sim.act(45,id)) throw Error("Cancel research");
  return [idle,active,sample(0),fund(),sample(30)];
}

function liveDrill(){
  started=false;
  input(sim,JSON.stringify(state.workers.filter(w=>!w.side).map(w=>w.id)));
  if(!sim.plot(98,390,330,true)) throw Error("Barracks placement");
  const barracks=()=>state.sites.find(u=>!u.side && u.kind==="b");
  const sample=seconds=>{
    for(let i=0;i<seconds;i++) sim.command(0);
    read();
    const m=new Mesh();
    musterDrill(m,barracks(),0,2);
    return m.vertices.length>0;
  };
  const idle=sample(18);
  if(!sim.act("n".charCodeAt(0),barracks().id)) throw Error("Clubman recruitment");
  const training=sample(1);
  if(!sim.act("0".charCodeAt(0),barracks().id)) throw Error("Guard school upgrade");
  return [idle,training,sample(1),sample(7),sample(4)];
}

function liveGate(){
  started=false;
  const select=()=>input(sim,JSON.stringify(state.workers.filter(w=>!w.side).map(w=>w.id)));
  const tick=n=>{for(let i=0;i<n;i++)sim.command(0);read()};
  select();
  const built=output(sim,sim.wall(390,294,390,366,true,false));
  tick(36);
  const wall=state.sites.find(o=>o.x===390 && o.y===330);
  if(built!=="true" || wall?.work!==100) throw Error("Vertical wall run failed");
  const preview=[294,330,366].map(y=>({x:390,y,kind:"2",side:0}));
  drawFortification({x:390,y:330,kind:"2",side:0},preview);
  drawFortification({x:390,y:330,kind:"3",side:0});
  select();
  const ok=sim.plot(51,390,330,true);
  tick(16);
  const gate=state.sites.find(b=>b.id===wall.id);
  const m=new Mesh();
  edifice(m,gate,state.ages[0]);
  if(!ok || gate.kind!=="3" || gate.work!==100 || !m.vertices.every(Number.isFinite))
    throw Error("Failed to convert middle section into a gate");
  return wallSpans(gate);
}

function liveFishing(){
  started=false;
  input(sim,JSON.stringify(state.workers.filter(w=>!w.side).map(w=>w.id)));
  const tick=n=>{for(let i=0;i<n;i++)sim.command(0);read()};
  if(!sim.plot(91,540,530,true)) throw Error("Dock placement");
  tick(26);
  const dock=state.sites.find(b=>!b.side && b.kind==="[");
  const card=dock.actions.find(a=>a.name==="Fishing Boat");
  selected=dock.id;group=[];update();
  order(state.ages[0]<10?"3":"4");
  read();
  if(state.sites.find(b=>b.id===dock.id).queue[0]?.key!==card.key)
    throw Error("Fishing boat hotkey failed");
  tick(11);
  const u=state.units.find(u=>u.kind===card.key);
  selected=u.id;group=[u.id];
  const [x,y]=state.shoals[1];
  send(x,y);
  tick(7);
  const boat=state.units.find(v=>v.id===u.id);
  if(!boat.fishing || boat.attack || boat.x!==x || boat.y!==y) throw Error("No catch in progress");
  return showSelection().includes("Fishing");
}

function liveDelivery(kind="timber"){
  started=false;
  const worker=state.workers.find(w=>!w.side);
  const site=state.sites[0];
  const node=state.resources.filter(n=>n.kind===kind).sort((a,b)=>Math.hypot(a.x-site.x,a.y-site.y)-Math.hypot(b.x-site.x,b.y-site.y))[0];
  if(!node) throw Error("Missing "+kind);
  const select=()=>input(sim,JSON.stringify([worker.id]));
  select();
  let built=false;
  for(let r=80;r<=140&&!built;r+=10)for(let j=0;j<16&&!built;j++){
    built=sim.plot(108,node.x+r*Math.cos(j*.393),node.y+r*Math.sin(j*.393),true);
  }
  for(let i=0;i<45;i++)sim.command(0);
  read();
  select();
  const issue=sim.issue(node.x,node.y);
  const depot=state.sites.find(b=>b.kind==="l"&&!b.side);
  if(!built || !issue || !depot || depot.work!==100) throw Error("No operating Depot");
  const seen=[];
  let worked=false;
  for(let i=0;i<55;i++){
    sim.command(0);read();
    const w=state.workers.find(u=>u.id===worker.id);
    if(w.gathering && !w.load && !w.route.length){
      if(w.workPoint?.[0]!==node.x || w.workPoint[1]!==node.y)
        throw Error("Lost resource assignment");
      // A closer deposit behind the worker must not redirect the tool.
      const resources=state.resources;
      const dx=node.x-w.x,dy=(node.y-w.y)/.62;
      state.resources=[{...node,x:w.x-dx*.4,y:w.y-dy*.4*.62},...resources];
      const pose=citizenPose(w,null,i);
      state.resources=resources;
      worked=true;
      const [x,y]=kind==="timber" && timberContact(dx,dy) || [dx,dy];
      if(Math.abs(pose.heading-Math.atan2(y,x))>.001) throw Error("Incorrect tool direction");
    }
    const a=deliveryApproach(depot,[w]);
    if(w.load && w.load.cart!==false)throw Error("Unexpected cart before research");
    if(w.load && !seen.length){
      // Replay the exact same trip with Carts researched, leaving the live match alone.
      const data=JSON.parse(output(sim,sim.save()));
      data.nations[0].ledger.carts=true;
      const live=sim;
      try{
        sim=stage({version:saveVersion,game:JSON.stringify(data)});
        read();
        const cargo=state.workers.find(u=>u.id===worker.id).load;
        if(cargo.cart!==(kind==="timber"))throw Error("Wrong equipment for "+kind);
      }finally{
        sim=live;
        read();
      }
    }
    if(w.load||seen.length)seen.push([w.destination,a,w.load?.resource]);
    if(seen.length&&!w.load)break;
  }
  return worked && seen.some(([dest,a,resource])=>dest?.site===depot.id && a>0 && resource===kind) &&
    seen.at(-1)[1]===0 && !seen.at(-1)[2];
}

async function capture(){
  const browser=await chromium.launch({args:["--single-process","--in-process-gpu","--enable-unsafe-swiftshader"]});
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1100,height:554}});
    p.setDefaultTimeout(18000);
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.goto(pathToFileURL("target/FlintAndFission.html").href);
    await p.click("#new");
    await p.selectOption("#mapSize","0");
    await p.selectOption("#startingAge","1");
    await p.fill("#mapSeed","34");
    await p.click("#replace");
    await p.waitForFunction(()=>!inMenu);
    const shots=await p.evaluate(riverRoad);
    const dir="target/manual/";
    fs.mkdirSync(dir,{recursive:true});
    assert.equal(new Set(Object.values(shots)).size,695);
    for(const [key,data] of Object.entries(shots))
      fs.writeFileSync(dir+key+".webp",Buffer.from(data,"base64"));
    await p.reload();
    await p.setViewportSize({width:1056,height:720});
    await p.click("#new");
    await p.selectOption("#mapSize","0");
    await p.selectOption("#startingAge","5");
    await p.fill("#mapSeed","4122077388");
    await p.click("#replace");
    await p.waitForFunction(()=>!inMenu);
    const outfits=await p.evaluate(require("./workwear.cjs"));
    assert.equal(outfits.frames.length,84);
    for(const [i,frame] of outfits.frames.entries())
      fs.writeFileSync(dir+"wear-"+i+".webp",Buffer.from(frame.image.split(",")[1],"base64"));
    await p.setViewportSize({width:1100,height:554});
    await p.reload();
    const repairs={};
    for(const age of [5,9,12]){
      await p.click("#new");
      await p.selectOption("#mapSize","0");
      await p.selectOption("#startingAge",String(age));
      await p.fill("#mapSeed","34");
      await p.click("#replace");
      await p.waitForFunction(()=>!inMenu);
      const frames=await p.evaluate(liveRepair);
      assert.deepEqual(Object.keys(frames),["wait","load","work","done"]);
      assert.equal(new Set(Object.values(frames).map(f=>f.image)).size,4);
      for(const [mode,{image,...stats}] of Object.entries(frames)){
        const key="mend-"+age+"-"+mode;
        repairs[key]=stats;
        fs.writeFileSync(dir+key+".webp",Buffer.from(image,"base64"));
      }
      await p.reload();
    }
    fs.writeFileSync(dir+"repairs.json",JSON.stringify(repairs));
    await p.setViewportSize({width:1280,height:840});
    await p.click("#new");
    await p.selectOption("#mapSize","0");
    await p.selectOption("#startingAge","1");
    await p.click("#replace");
    await p.waitForFunction(()=>!inMenu);
    await p.keyboard.press("z");
    await p.selectOption("#shelf","1");
    await p.click("#order-Z");
    const [x,y]=await p.evaluate(()=>[innerWidth/2+(180-cx)*scale,(innerHeight-74)/2+(480-cy)*scale]);
    await p.mouse.click(x,y);
    await p.evaluate(()=>{for(let i=0;i<24;i++)sim.command(0);read();started=false});
    await p.click("#studyButton");
    await p.click("#treeTab");
    await p.click('[data-study="±"]');
    assert.ok(await p.isEnabled("#fundStudy"));
    await p.locator("#studyPanel").screenshot({path:dir+"tree.jpg",quality:90});
    for(const [age,kind] of [[0],[5,"timber"],[5,"stone"],[5,"ore"],[5,"gold"],[7],[9,"timber"],[10],[12,"timber"]]){
      await p.reload();
      await p.click("#new");
      await p.selectOption("#mapSize","0");
      await p.selectOption("#startingAge",String(age));
      await p.fill("#mapSeed","34");
      await p.click("#replace");
      await p.waitForFunction(()=>!inMenu);
      if(age===0) assert.deepEqual(await p.evaluate(liveGate),[[0,-36],[0,36]]);
      else if(age===7 || age===10) assert.ok(await p.evaluate(liveFishing));
      else assert.ok(await p.evaluate(liveDelivery,kind),kind+" delivery in epoch "+age);
    }
    for(const [age,trial] of [[0,liveResearch],[0,liveDrill],[5,liveFieldStudies],[2,liveCare]]){
      await p.reload();
      await p.click("#new");
      await p.selectOption("#mapSize","0");
      await p.selectOption("#startingAge",String(age));
      await p.fill("#mapSeed","34");
      await p.click("#replace");
      await p.waitForFunction(()=>!inMenu);
      if(trial===liveCare) assert.deepEqual(await p.evaluate(trial),[[0,0],[2,2],[1,1],[0,0]]);
      else if(trial===liveFieldStudies)
        assert.deepEqual(await p.evaluate(trial),[[false,false],[true,true],[false,true],[false,false]]);
      else assert.deepEqual(await p.evaluate(trial),[false,true,false,true,false]);
    }
    // Start each harvest with a fresh map.
    for(const age of [5,10]){
      await p.reload();
      await p.click("#new");
      await p.selectOption("#mapSize","0");
      await p.selectOption("#startingAge",String(age));
      await p.fill("#mapSeed","34");
      await p.click("#replace");
      await p.waitForFunction(()=>!inMenu);
      assert.ok(await p.evaluate(liveHarvest));
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1});

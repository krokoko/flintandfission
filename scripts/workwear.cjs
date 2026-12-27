// Shared staged Citizen and Engineer poses for the gallery and player handbook.
module.exports = function workwearStudy() {
  reset(true);
  started=false;
  vision=null;
  const base=state, frames=[], canvas=document.createElement("canvas");
  canvas.width=600;
  canvas.height=400;
  const ctx=canvas.getContext("2d");
  const pair=[false,true].map((engineer,i)=>({...base.workers[0],id:870+i,
    engineer,kind:"c",side:0,x:389+42*i,y:330,heading:.55,idle:true,job:"Idle",route:[],load:null}));
  for (const [era,age] of atlas.ages.entries()) {
    for (const [clip,tool,offset,field] of [["idle","Axe"],["walk","Pick"],["carry","Basket"],
        ["build","Hammer",2],["build","Hammer",5],["idle","Axe",0,true]]) {
      const workers=pair.map((u,i)=>{
        if(clip==="build")return {...u,idle:false,job:"Repairing",workPoint:[u.x+30,u.y+12]};
        if (clip==="walk") return {...u,idle:false,route:[[480,350]],job:i ? "Building" : "Mining iron"};
        if (clip==="carry" && !i) return {...u,idle:false,route:[[480,350]],load:{resource:"food",amount:8}};
        return u;
      });
      const pose=citizenPose(workers[0],null,150);
      if (pose.clip!==clip || pose.tool!==tool) throw Error("Workwear pose "+age.name);
      const engineer=citizenPose(workers[1],null,150);
      if(engineer.clip!==(clip==="carry"?"idle":clip) || engineer.tool!=="Hammer")
        throw Error("Engineer pose "+age.name);
      state={...base,ages:[era,era],workers,sites:[],resources:[],units:[],strikes:[],
        time:15+frames.length,phase:0,info:{...base.info,weather:null}};
      zoom=field ? 5 : 15;
      cx=412;
      cy=317;
      elapsed=0;
      camera();
      // Seed the actual renderer history before sampling the lift and impact.
      for(let i=0;i<=(offset||0);i++){
        state={...state,phase:i};
        scene(i/10);
      }
      ctx.drawImage(world,-228,-123);
      frames.push({tick:frames.length,epoch:age.name,clip,tool:tool+" / "+engineer.tool,field,stroke:clip==="build"?(offset===2?"Lift":"Contact"):null,image:canvas.toDataURL("image/webp",.68)});
    }
  }
  return {job:"outfits",frames};
};

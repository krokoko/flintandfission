// Exercise actual pointer selection on two screen sizes.
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");

function town(){
  started=false;
  sim.godmode();
  input(sim,"[1]");
  if(!sim.plot("w".charCodeAt(0),390,330,true))throw Error("Workshop placement");
  for(let i=0;i<200;i++)sim.command(1);
  read();
  const id=state.sites.find(b=>!b.side && b.kind==="w").id;
  if(!sim.act("9".charCodeAt(0),id))throw Error("Engineer recruitment");
  for(let i=0;i<130;i++)sim.command(1);
  if(!sim.act("R".charCodeAt(0),id))throw Error("Workshop did not start");
  read();
  // Place the trained crew in two files and add an idle comparison shop.
  const team=state.workers.filter(w=>!w.side);
  for(const [i,w] of team.entries()){
    w.x=280+i%2*48;w.y=274+Math.floor(i/2)*55;w.route=[];
  }
  const shopModel=state.sites.find(b=>b.id===id);
  shopModel.y=390;
  state.sites.push({...shopModel,id:90001,y:255,producing:false,queue:[]});
  homeCamera(true);
  scene(1);
  const engineer=state.workers.find(w=>!w.side && w.engineer);
  const shop=state.sites.find(b=>b.id===id);
  if(!shop.producing || unitMark({...engineer,kind:"c"})!=="hammer")throw Error("Missing production or role cue");
  return [engineer,shop].map((u,i)=>({id:u.id,x:u.x,y:u.y-(i?20:13)}));
}
function project(points){
  scene(1);
  return points.map(({x,y})=>[
    innerWidth/2+(x-cx)*scale,(innerHeight-198)/2+(y-cy)*scale
  ]);
}
async function checkMovingTarget(page){
  const [x,y]=await page.evaluate(()=>{
    reset(true);
    started=false;
    const game=JSON.parse(output(sim,sim.save()));
    for(const [side,x] of [[0,390],[1,525]]) {
      game.units.push({side,kind:"n",max_hp:10,hp:10,id:game.next_id++,lane:0,
        walk:{pos:[x,200],route:side?[[525,350]]:[]}});
    }
    sim=stage({version:saveVersion,game:JSON.stringify(game)});
    read();
    selectSquads([state.units[0].id]);
    return [innerWidth/2+(525-cx)*scale,(innerHeight-74)/2+(188-cy)*scale];
  });
  await page.mouse.click(x,y,{button:"right"});
  const check=await page.evaluate(()=>{
    started=false;
    const first=displayRoute(state.units[0]).at(-1);
    sim=stage({version:saveVersion,game:output(sim,sim.save())});
    for(let i=0;i<5;i++)sim.command(1);
    read();
    const [unit,enemy]=state.units;
    const last=displayRoute(unit).at(-1);
    send(430,200);
    return {first,last,position:[enemy.x,enemy.y],locked:unit.attackTarget===enemy.id,
      cancelled:!state.units[0].attackTarget};
  });
  assert.ok(check.locked && check.cancelled);
  assert.notDeepEqual(check.first,check.position);
  assert.deepEqual(check.last,check.position);
  // Begin in melee range. A cancelled marker alone does not prove the
  // soldier actually stepped away from a live opponent.
  const points=await page.evaluate(()=>{
    const g=JSON.parse(output(sim,sim.save()));
    for(const [i,u] of g.units.entries()){
      u.walk.pos=[390+15*i,200];
      u.walk.route=[];
    }
    sim=stage({version:saveVersion,game:JSON.stringify(g)});
    read();
    selectSquads([state.units[0].id]);
    started=false;
    return [[405,188],[280,200]].map(([x,y])=>
      [innerWidth/2+(x-cx)*scale,(innerHeight-74)/2+(y-cy)*scale]);
  });
  await page.mouse.click(...points[0],{button:"right"});
  assert.ok(await page.evaluate(()=>state.units[0].attackTarget===state.units[1].id));
  await page.mouse.click(...points[1],{button:"right"});
  assert.ok(await page.evaluate(()=>{
    sim.command(1);
    read();
    return !state.units[0].attackTarget && state.units[0].x<390;
  }));
}
async function run(){
  const browser=await chromium.launch({args:["--enable-unsafe-swiftshader","--single-process","--in-process-gpu"]});
  try{
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    for(const [width,height] of [[1024,640],[1280,720]]){
      await page.setViewportSize({width,height});
      await page.goto(pathToFileURL("target/FlintAndFission.html").href);
      await page.click("#new");
      for(const [id,value] of Object.entries({mapSize:"0",startingAge:"5",visibility:"full"}))
        await page.selectOption("#"+id,value);
      await page.fill("#mapSeed","4122077388");
      await page.click("#replace");
      await page.waitForFunction(()=>!inMenu);
      const targets=await page.evaluate(town);
      const home=await page.evaluate(project,targets);
      for(const [i,[x,y]] of home.entries()){
        await page.mouse.click(x,y+62);
        assert.equal(await page.evaluate(()=>selected),targets[i].id);
      }
      await page.click("#fit");
      const bridges=await page.evaluate(()=>atlas.river.decks.slice(0,2).map(([, [x,y]])=>({x,y})));
      const fitView=await page.evaluate(project,bridges);
      for(const [x,y] of fitView)assert.ok(x>0 && x<width && y>0 && y<height-198);
      await page.keyboard.press("j");
      assert.deepEqual(await page.evaluate(project,targets),home);
      console.log(width,height,"Engineer, working Workshop, two crossings and return home passed");
      assert.deepEqual(errors,[]);
    }
    await checkMovingTarget(page);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
const fs=require("node:fs");
(async()=>{
  for(const book of ["docs/flint-and-fission.html","target/FlintAndFission-handbook.html"]){
  const browser=await chromium.launch({args:["--single-process","--in-process-gpu"]});
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1440,height:960}});
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.goto(pathToFileURL(book).href);
    await require("./test-repository-link.cjs")(p);
    assert.match(await p.innerText("main"),/single-player, real-time strategy game/);
    assert.match(await p.innerText("main"),/Opponents to 0 — Practice/);
    const audit=await p.evaluate(async()=>{
      if(new Set(catalog.map(x=>x.id)).size!==catalog.length) throw Error("Duplicate entry");
      if(items.size!==art.length||catalog.length!==art.length)throw Error("Missing views");
      for(const x of catalog){
        if(!x.name||x.name==="Unknown"||!art[x.art]||x.type==="World"&&!x.effect)throw Error(label(x));
      }
      const lastPlan=new Map();
      for(const [age,page] of D.pages.entries()){
        for(const group of page.buildings){
          const seen=new Map();
          for(const b of group){
            const view=art[b.art],key=planKey(b),last=lastPlan.get(key);
            if(last?.age===age || last?.view===view)throw Error(epoch[age].name+" repeated design "+b.name+" "+key);
            lastPlan.set(key,{age,view});
            if(seen.has(view))throw Error(epoch[age].name+" shares a picture for "+seen.get(view)+" and "+b.name);
            seen.set(view,b.name);
          }
        }
        const buildings=page.buildings.flat();
        const guide=epoch[age];
        for(const key of [guide.center,guide.needs,guide.host].filter(Boolean)){
          if(!buildings.some(b=>b.name===key))throw Error(guide.name+" missing "+key);
        }
        if(guide.technology&&!D.research.some(t=>t.name===guide.technology&&t.advance===epoch[age+1].name))
          throw Error(guide.name+" missing mandatory technology");
        for(const b of buildings)if(b.study&&!D.research.some(t=>t.name===b.study&&t.firstAge<=age))
          throw Error("Missing building discovery for "+b.name);
        if(guide.research&&!page.units.some(u=>u.researchable&&u.name===guide.research))
          throw Error(guide.name+" missing study "+guide.research);
        const fisher=page.units.find(u=>u.name==="Fishing Boat");
        if(!!fisher!==(age>=7) || fisher && (fisher.attack || fisher.researchable || fisher.producer!=="["))
          throw Error("Fishing boat roster or role");
        for(const u of page.units){
          if(!buildings.some(b=>b.kind===u.producer&&b.name===u.host))
            throw Error(guide.name+" missing producer for "+u.name);
          if(u.study&&!D.research.some(t=>t.name===u.study&&(t.craft?t.firstAge<=age:t.requirement.includes(epoch[u.first].name))))
            throw Error("Missing prerequisite for "+u.name);
        }
      }
      for(const preview of D.previews){
        if(art[preview.art]===art[preview.base]) throw Error("No visible change for "+preview.study);
      }
      for(let i=0;i<art.length;i+=50)await Promise.all(art.slice(i,i+50).map(async s=>{
        const el=new Image();el.src="data:image/webp;base64,"+s;await el.decode();
        if(el.width!==256||el.height!==192)throw Error("Incorrect image size");
      }));
      return {epochs:epoch.length,buildings:families.size,units:new Set(catalog.filter(x=>x.type==="Units").map(x=>x.kind)).size,heroes:catalog.filter(x=>x.hero).length,images:art.length};
    });
    console.log(audit);
    assert.equal(audit.epochs,14);
    assert.equal(audit.heroes,28);
    const go=t=>p.click('[data-go="'+t+'"]');
    const check=async()=>{
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.doesNotMatch(await p.innerText("main"),/undefined|\bNaN\b|\bnull\b/);
    };
    await p.waitForFunction(()=>document.querySelector(".card img")?.naturalWidth>0);
    await p.screenshot({path:"target/manual/overview.png"});
    await p.selectOption('[aria-label="Column 5"]',"Buildingst");
    assert.deepEqual(await p.getByLabel("Building upgrades").locator("option").allTextContents(),["Base building","Fully upgraded"]);
    await p.selectOption("#stage",{label:"Fully upgraded"});
    assert.match(await p.innerText("#results"),/Flak Tower/);
    await p.click(".card");
    await p.fill("#comment","Test <note> & sample");
    await p.click("#close");
    await p.reload();
    await go("Notes");
    const [download]=await Promise.all([p.waitForEvent("download"),p.click("#export")]);
    assert.match(fs.readFileSync(await download.path(),"utf8"),/Test <note> & sample/);
    await go("Buildings");
    await p.selectOption("#family","t");
    await p.selectOption("#age","10");
    assert.match(await p.innerText("#results"),/Flak Tower/);
    await p.fill("#find","Flak");
    await p.click(".card");
    assert.match(await p.innerText("#inspect"),/Surface and air/);
    await p.screenshot({path:"target/manual/detail.png"});
    await p.keyboard.press("Escape");
    await go("How to play");
    for(const term of ["north ford closes", "earns 24 coins", "Ruin density", "Bronze scorpion", "Ash archivist", "Hollow sentries", "Stone colossus", "grey wolves", "Ancient Library", "20% faster", "Forgotten Fortress", "Sacred Sanctuary", "Lost Settlement", "The empty chest stays open", "日本語", "Choose Share", "1,000 energy, even in Godmode", "red ring follows the target", "shifting ice or flooding", "up to three fighters", "first four minutes", "Recovering after a raid","If a Depot falls","a Coppice costs 55 food","Defending against raids","a lone raider","Protecting a siege crew","Attack from opposite sides","How rivals respond to your army","every fourth wave","How rivals save for the next epoch","first minute of a two-minute cycle","Conquest","Next epoch race","20-minute challenge","founding Settlement","right-click the enemy gate"])
      assert.ok((await p.innerText("article")).includes(term));
    await p.getByRole("link",{name:"Combat and recovery"}).click();
    assert.match(await p.innerText("article"),/reacts to the first round/);
    assert.match(await p.innerText("article"),/stay within weapon range/);
    assert.match(await p.innerText("article"),/gap stays open when you reload/);
    assert.match(await p.innerText("article"),/pale cut ends of the logs/);
    for(const cue of ["marking stakes","casting molds","beside the stumps","flick their ears"])
      assert.ok((await p.innerText("article")).includes(cue),cue);
    const firstRanks=await p.getAttribute("#rankPhoto","src");
    await p.selectOption("#rankView","overview");
    await p.locator("#rankPhoto").evaluate(img=>img.decode());
    assert.notEqual(await p.getAttribute("#rankPhoto","src"),firstRanks);
    const streetViews=new Set();
    for(const age of [5,9,12]) for(const mode of ["active","idle","upgrade"]){
      await p.selectOption("#yardActivity","street-"+age+"-"+mode);
      streetViews.add(await p.locator("#yardActivityPhoto").evaluate(async el=>{await el.decode();return el.src}));
    }
    assert.equal(streetViews.size,9);
    const practiceViews=new Set();
    for(const age of [5,9,12]) for(const mode of ["active","idle","stud"]){
      await p.selectOption("#practiceView","practice-"+age+"-"+mode);
      practiceViews.add(await p.locator("#practiceViewPhoto").evaluate(async el=>{await el.decode();return el.src}));
    }
    assert.equal(practiceViews.size,9);
    for(const [age,max] of [[5,145],[9,165],[12,180]]){
      await p.selectOption("#mendAge",String(age));
      const photos=new Set();
      for(const [stage,missing,stock] of [["wait",16,0],["load",16,0],["work",12,14],["done",0,8]]){
        await p.selectOption("#mendStage",stage);
        photos.add(await p.locator("#mendPhoto").evaluate(async el=>{await el.decode();return el.src}));
        assert.ok((await p.innerText("#mendCaption")).startsWith((max-missing)+" / "+max+" HP · "+stock+" timber"));
      }
      assert.equal(photos.size,4);
    }
    for(let age=0;age<14;age++){
      await p.selectOption("#wearAge",String(age));
      const photos=new Set();
      for(let pose=0;pose<6;pose++){
        await p.selectOption("#wearPose",String(pose));
        photos.add(await p.locator("#wearPhoto").evaluate(async el=>{await el.decode();return el.src}));
      }
      assert.equal(photos.size,6);
    }
    const wardViews=new Set();
    for(const key of await p.locator("#wardView option").evaluateAll(opts=>opts.map(o=>o.value))){
      await p.selectOption("#wardView",key);
      wardViews.add(await p.locator("#wardViewPhoto").evaluate(async el=>{await el.decode();return el.src}));
    }
    assert.equal(wardViews.size,19);
    const researchViews=new Set();
    for(const id of ["projectHost","fieldStudies"]){
      for(const key of await p.locator("#"+id+" option").evaluateAll(opts=>opts.map(o=>o.value))){
        await p.selectOption("#"+id,key);
        researchViews.add(await p.locator("#"+id+"Photo").evaluate(async el=>{await el.decode();return el.src}));
      }
    }
    assert.equal(researchViews.size,16);
    const volleyViews=new Set();
    for(const phase of ["raise","release","step","march"]){
      await p.selectOption("#volley","volley-"+phase);
      volleyViews.add(await p.locator("#volleyPhoto").evaluate(async el=>{await el.decode();return el.src}));
    }
    assert.equal(volleyViews.size,4);
    await p.getByRole("link",{name:"Line of sight"}).click();
    assert.match(await p.innerText("#pathHelp"),/Show movement paths/);
    const sightViews=new Set();
    for(const stage of ["edge","contact","memory"]){
      await p.selectOption("#sightView",stage);
      sightViews.add(await p.locator("#sightPhoto").evaluate(async el=>{await el.decode();return el.src}));
      assert.ok((await p.innerText("#sightNote")).length>40);
    }
    assert.equal(sightViews.size,3);
    await p.getByRole("link",{name:"Controls"}).click();
    assert.match(await p.innerText("article"),/hammer above an Engineer and a star above a hero/);
    assert.match(await p.innerText("article"),/zoom toward the pointer/);
    await p.getByRole("link",{name:"Along the river"}).click();
    for(const view of ["shelter","hearth","mist","birds"]){
      await p.selectOption("#habitatView",view);
      await p.locator("#habitatPhoto").evaluate(el=>el.decode());
    }
    await p.getByRole("link",{name:"Landmarks through time"}).click();
    const landmarks=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#landmarkAge",String(i));
      landmarks.add(await p.locator("#landmarkPhoto").evaluate(async el=>{await el.decode();return el.src.slice(-160)}));
    }
    assert.equal(landmarks.size,14);
    await p.getByRole("link",{name:"Military buildings"}).click();
    const armyViews=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#armyAge",String(i));
      const row=["Hunting Camp","Barracks","Barracks, Drill Yard","Barracks, Drill Yard",
        "Barracks, Drill Yard, Stable"][i] || "Barracks, Drill Yard, Stable, Keep";
      assert.ok((await p.locator("#armyNote").textContent()).endsWith(row+"."));
      armyViews.add(await p.locator("#armyPhoto").evaluate(async el=>{await el.decode();return el.src.slice(-160)}));
    }
    assert.equal(armyViews.size,14);
    await p.getByRole("link",{name:"Food and deliveries"}).click();
    const forage=new Set();
    for(const view of ["ripe","picked","gather","basket","herd","browse","look","walk","bolt","land","frost","alert","strike","dress","party","return"]){
      await p.selectOption("#forageView",view);
      forage.add(await p.locator("#foragePhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
      assert.ok((await p.innerText("#forageNote")).length>40);
    }
    assert.equal(forage.size,16);
    await p.getByRole("link",{name:"Winter wolves"}).click();
    const wolves=new Set();
    for(const [mode,term] of Object.entries({circle:"Wolves",stalk:"before pickup",strike:"8 food",retreat:"deliver",party:"20 food",escort:"16 food"})){
      await p.selectOption("#wolfView",mode);
      wolves.add(await p.locator("#wolfPhoto").evaluate(async el=>{await el.decode();return el.src}));
      assert.ok((await p.innerText("#wolfNote")).includes(term));
    }
    assert.equal(wolves.size,6);
    assert.match(await p.innerText("#wolfNote"),/team-colored strap/);
    await p.getByRole("link",{name:"Timber and forestry"}).click();
    const logging=new Set();
    for(const view of ["stand","thinning","clearing","last","haul","rack"]){
      await p.selectOption("#logView",view);
      logging.add(await p.locator("#logPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
      assert.ok((await p.innerText("#logNote")).length>40);
    }
    assert.equal(logging.size,6);
    const woodlots=new Set();
    for(let i=2;i<14;i++){
      await p.selectOption("#woodAge",String(i));
      assert.ok((await p.locator("#woodNote").textContent()).endsWith("Coppice on the left, Managed forest on the right."));
      woodlots.add(await p.locator("#woodPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
    }
    assert.equal(woodlots.size,12);
    await p.getByRole("link",{name:"Quarries and mines"}).click();
    const seams=new Set();
    for(const kind of ["stone","ore","gold"])for(const step of ["100","75","50","25","pick","load"]){
      await p.selectOption("#seamKind",kind);
      await p.selectOption("#seamView",step);
      seams.add(await p.locator("#seamPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
      assert.ok((await p.innerText("#seamNote")).length>40);
    }
    assert.equal(seams.size,18);
    const pits=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#pitAge",String(i));
      assert.ok((await p.locator("#pitNote").textContent()).endsWith(i?"Quarry, Mine.":"Stone Pit."));
      pits.add(await p.locator("#pitPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
    }
    assert.equal(pits.size,14);
    await p.getByRole("link",{name:"Industry through time"}).click();
    const industrialViews=new Set();
    for(let i=13;i>=0;i--){
      await p.selectOption("#industryAge",String(i));
      assert.equal(await p.locator("#millRow").isVisible(),i>=9);
      for(const key of i>=9?["forge","mill"]:["forge"]){
        const photo=p.locator("#"+key+"Photo");
        industrialViews.add(await photo.evaluate(async el=>{await el.decode();return el.src.slice(-160)}));
        if(i===13)assert.ok((await photo.getAttribute("alt")).endsWith(key==="forge"?
          "Workshop, Ironworks, Arsenal, Engine house.":"Ordnance mill, Motor pool, Robotics lab, Automated Factory."));
      }
    }
    assert.equal(industrialViews.size,19);
    await p.getByRole("link",{name:"Public squares"}).click();
    const views=new Set(), lifeViews=new Set();
    for(const age of ["4","5","9","12"]){
      await p.selectOption("#courtAge",age);
      for(const kind of ["y","v"]){
        await p.selectOption("#lifeView",kind);
        lifeViews.add(await p.locator("#lifePhoto").evaluate(async el=>{await el.decode();return el.src.slice(-160)}));
      }
      for(const region of ["Plain","Floodplain","Cave","Tundra"]){
        await p.selectOption("#courtRegion",region);
        const key=await p.locator("#courtPhoto").evaluate(async el=>{
          await el.decode();
          return el.src.slice(-160);
        });
        views.add(key);
      }
    }
    assert.equal(lifeViews.size,8);
    assert.equal(views.size,16);
    await p.getByRole("link",{name:"Combat and recovery"}).click();
    for(const kind of ["Dry","Rain","Snow"]){
      await p.selectOption("#travel","travel-"+kind);
      await p.locator("#travelPhoto").evaluate(el=>el.decode());
    }
    const ordnance=new Set();
    for(const value of ["shell","wake","burst","scar"]){
      await p.selectOption("#ordnance",value);
      ordnance.add(await p.locator("#ordnancePhoto").evaluate(async el=>{await el.decode();return el.src.slice(-160)}));
    }
    assert.equal(ordnance.size,4);
    await p.getByRole("link",{name:"Power and expeditions"}).click();
    for(const id of ["industry","impact"]){
      for(const value of await p.locator("#"+id+" option").evaluateAll(rows=>rows.map(o=>o.value))){
        await p.selectOption("#"+id,value);
        await p.locator("#"+id+"Photo").evaluate(el=>el.decode());
      }
    }
    await p.getByRole("link",{name:"Residential streets"}).click();
    for(const age of ["4","5","9","12"]){
      await p.selectOption("#streetAge",age);
      for(const region of ["Plain","Floodplain","Cave","Tundra"]){
        await p.selectOption("#streetRegion",region);
        await p.locator("#streetPhoto").evaluate(el=>el.decode());
      }
    }
    await p.getByRole("link",{name:"The farming year"}).click();
    for(const season of ["spring","summer","autumn","winter"]){
      await p.selectOption("#farmSeason",season);
      await p.locator("#farmPhoto").evaluate(el=>el.decode());
      assert.ok((await p.getAttribute("#farmPhoto","alt")).endsWith(season));
    }
    await p.getByRole("link",{name:"Fields and harvests"}).click();
    const fields=new Set(), strokes=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#fieldAge",String(i));
      for(const phase of ["4","8"]){
        await p.selectOption("#reapPhase",phase);
        strokes.add(await p.locator("#reapPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
        assert.match(await p.innerText("#reapNote"),i<8?/sickle/:/hand rake/);
      }
      fields.add(await p.locator("#fieldPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
    }
    assert.equal(fields.size,14);
    assert.equal(strokes.size,28);
    for(let age=0;age<14;age++)for(const n of [100,75,50,25,0]){
      await p.selectOption("#cutAge",String(age));
      await p.selectOption("#fieldStock",String(n));
      fields.add(await p.locator("#cutPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
      const note=await p.locator("#cutNote").textContent();
      const names=age===0?["Garden Plot","Watered garden"]:["Farm","Irrigated field"];
      assert.ok(note.includes(names[0]+" with "+240*n/100+" food") &&
                note.includes(names[1]+" with "+360*n/100+" food"));
    }
    assert.equal(fields.size,70);
    await p.getByRole("link",{name:"Goats and milk"}).click();
    const pens=new Set();
    for(const age of [0,5,9,13])for(const [mode,term] of [["idle","empty"],["graze","no food"],["milk","milk rate"]]){
      await p.selectOption("#penAge",String(age));
      await p.selectOption("#penMode",mode);
      pens.add(await p.locator("#penPhoto").evaluate(async el=>{await el.decode();return el.src}));
      assert.ok((await p.innerText("#penNote")).includes(term));
    }
    assert.equal(pens.size,12);
    await p.getByRole("link",{name:"Settlement views"}).click();
    for(const age of ["0","4","5","9","12-dawn","12-noon","12-sunset","12"]){
      await p.selectOption("#studyAge",age);
      for(const mode of ["wide","field","close"]){
        await p.selectOption("#studyZoom",mode);
        await p.locator("#studyPhoto").evaluate(el=>el.decode());
      }
    }
    await p.getByRole("link",{name:"Equipment through the ages"}).click();
    assert.equal(await p.locator("#serviceAge option").count(),14);
    for(const [age,index,kind] of [[0,0,"n"],[0,3,null],[5,1,"M"],[7,4,"ù"],[8,6,"w"],[11,7,"P"],[13,8,"7"]]){
      await p.selectOption("#serviceAge",String(age));
      await p.selectOption("#serviceGroup",{index});
      const cards=await p.locator("#serviceCards .card").evaluateAll(list=>list.map(c=>items.get(+c.dataset.art)));
      assert.ok(cards.every(u=>u.age===age));
      assert.ok(kind ? cards.some(u=>u.kind===kind) : !cards.length);
      assert.equal(await p.locator("#serviceNote").isVisible(),!kind);
    }
    assert.deepEqual(await p.evaluate(()=>{
      const groups=Array.from(document.querySelectorAll("#serviceGroup option"),o=>o.value);
      const kinds=new Set(D.pages.flatMap(page=>page.units.filter(u=>!u.hero)
        .concat(page.buildings.map(row=>row[0])).map(u=>u.kind)));
      return [...kinds].filter(k=>groups.filter(g=>g.includes(k)).length!==1);
    }),[]);
    await p.selectOption("#serviceAge","5");
    await p.selectOption("#serviceGroup",{index:6});
    await p.check("#withUpgrades");
    for(const name of ["Foundry","Cooperative"])
      assert.equal(await p.locator("#serviceCards").getByText(name,{exact:true}).count(),1);
    await p.uncheck("#withUpgrades");
    await p.getByRole("link",{name:"Horses and riders"}).click();
    assert.equal(await p.locator("#riderAge option").count(),11);
    for(const age of [2,4,5,6,7,8,9,10,11,12,13]){
      await p.selectOption("#riderAge",String(age));
      const cards=await p.locator("#riderCards .card").evaluateAll(list=>list.map(c=>{
        const u=items.get(+c.dataset.art);
        return [u.age,u.kind];
      }));
      const expected=age===2?"Ú":age===5?"ÂÃàEE":age>=7?"ÂÃÉEE":"ÂÃEE";
      assert.deepEqual(cards,Array.from(expected,k=>[age,k]));
    }
    await p.getByRole("link",{name:"Architecture through time"}).click();
    await p.evaluate(()=>{
      const found=new Set();
      for(const kind of $("archKind").options){
        $("archKind").value=kind.value;
        $("archKind").onchange();
        for(const version of $("archVersion").options){
          $("archVersion").value=version.value;
          $("archVersion").onchange();
          for(const el of $("archCards").querySelectorAll(".card")){
            const x=items.get(+el.dataset.art);
            if(found.has(x.art)||planKey(x)!==version.value||x.kind!==kind.value)throw Error("Wrong plan "+x.name);
            found.add(x.art);
          }
        }
      }
      if(found.size!==catalog.filter(x=>x.type==="Buildings").length)throw Error("Missing architectural views");
    });
    await p.getByRole("link",{name:"Recognizing Feudal buildings"}).click();
    for(const tier of ["0","1"]){
      await p.selectOption("#yardTier",tier);
      const kinds=new Set();
      for(let i=0;i<5;i++){
        await p.selectOption("#yardGroup",{index:i});
        const rows=await p.locator("#yardCards .card").evaluateAll(cards=>cards.map(c=>{
          const entry=items.get(+c.dataset.art);
          return [entry.kind,entry.age,entry.type];
        }));
        for(const [kind,age,type] of rows){
          assert.equal(age,5);
          assert.equal(type,"Buildings");
          assert.ok(!kinds.has(kind));
          kinds.add(kind);
        }
      }
      assert.equal(kinds.size,20);
      assert.equal(await p.locator("#yardCards b").last().innerText(),tier==="0"?"Fishery":"Fish pens");
    }
    await p.getByRole("link",{name:"A Feudal settlement"}).click();
    const villageShots=new Set();
    for(const view of ["district","evening","forge","rain","home","garden","hall","town","upper","cottage","longhouse","court","barracks","guard","range","temple","sanctuary","market","exchange","depot","freight","porch","drill","steps","lift","grain","shower","dusk"]){
      await p.selectOption("#villageView",view);
      villageShots.add(await p.locator("#villagePhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
      assert.ok((await p.innerText("#villageNote")).length>40);
    }
    assert.equal(villageShots.size,28);
    await p.getByRole("link",{name:"Recognizing buildings"}).click();
    const entrances=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#frontAge",String(i));
      for(const mode of ["dry","wet"]){
        await p.selectOption("#frontSky",mode);
        entrances.add(await p.locator("#frontPhoto").evaluate(async el=>{await el.decode();return el.src.slice(-160)}));
      }
    }
    assert.equal(entrances.size,28);
    await p.getByRole("link",{name:"Workers and deliveries"}).click();
    const deliveries=new Set();
    for(const age of ["5","9","12"]){
      await p.selectOption("#haulAge",age);
      for(let index=0;index<8;index++){
        await p.selectOption("#haulView",{index});
        deliveries.add(await p.locator("#haulPhoto").evaluate(async el=>{await el.decode();return el.src}));
        assert.match(await p.innerText("#haulNote"),/^[A-Z].+\.$/);
      }
    }
    assert.equal(deliveries.size,24);
    await p.getByRole("link",{name:"From construction to rubble"}).click();
    const phases=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#buildAge",String(i));
      for(const stage of ["frame","roof","done","repair","fall","ruin"]){
        await p.selectOption("#buildView",stage);
        const img=p.locator("#buildPhoto");
        phases.add(await img.evaluate(async el=>{await el.decode();return el.src}));
        const name=i===0?"Toolmakers’ Camp":"Workshop";
        assert.ok((await img.getAttribute("alt")).includes(name));
        assert.ok((await p.locator("#buildNote").textContent()).startsWith(name+". "));
      }
    }
    assert.equal(phases.size,84);
    for(let i=11;i<14;i++){
      await p.selectOption("#buildAge",String(i));
      for(const index of [1,2]){
        await p.selectOption("#buildKind",{index});
        assert.equal(await p.locator("#buildView option:disabled").count(),2);
        for(const stage of ["done","repair","fall","ruin"]){
          await p.selectOption("#buildView",stage);
          phases.add(await p.locator("#buildPhoto").evaluate(async el=>{await el.decode();return el.src}));
        }
      }
    }
    assert.equal(phases.size,108);
    await p.selectOption("#buildAge","0");
    assert.equal(await p.locator("#buildView option:disabled").count(),0);
    await p.getByRole("link",{name:"Building on a hillside"}).click();
    const hills=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#hillAge",String(i));
      for(const stage of ["slope","terrace"]){
        await p.selectOption("#hillStage",stage);
        hills.add(await p.locator("#hillPhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
        const note=await p.locator("#hillNote").textContent();
        assert.ok(note.includes(stage==="slope"?"Settlement":"Town Center"));
        if(i===0)assert.ok(note.includes(stage==="slope"?"Hunting Camp":"Hunters’ lodge"));
      }
    }
    assert.equal(hills.size,28);
    await p.getByRole("link",{name:"Housing and industry at a bend"}).click();
    const bendViews=new Set();
    for(let i=8;i<14;i++){
      await p.selectOption("#bendAge",String(i));
      for(const plot of ["works","homes"])for(const side of ["fall","rise"]){
        await p.selectOption("#bendPlot",plot);
        await p.selectOption("#bendSide",side);
        const img=p.locator("#bendPhoto");
        bendViews.add(await img.evaluate(async el=>{await el.decode();return el.src.slice(-160)}));
        const note=await p.locator("#bendNote").textContent();
        assert.ok((await img.getAttribute("alt")).includes(side==="fall"?"left":"right"));
        if(i===13)assert.ok(note.startsWith(plot==="homes"?"Garden Arcology":"Robotic Factory"));
      }
    }
    assert.equal(bendViews.size,24);
    await p.getByRole("link",{name:"Roads through time"}).click();
    const lanes=new Set();
    for(let i=0;i<14;i++){
      await p.selectOption("#laneAge",String(i));
      lanes.add(await p.locator("#lanePhoto").evaluate(async img=>{await img.decode();return img.src.slice(-160)}));
      assert.ok(!(await p.locator("#laneNote").textContent()).includes("undefined"));
    }
    assert.equal(lanes.size,14);
    await p.getByRole("link",{name:"The river road"}).click();
    for(const age of ["5","9","12"]){
      await p.selectOption("#districtAge",age);
      for(const mode of ["road","rain","idle","work","frame","roof","damage","repair","finishing","collapse","smolder","ruins","closed","delivery","shore","shelter","gate","passage","garden","approach","runoff"]){
        await p.selectOption("#districtView",mode);
        await p.locator("#districtPhoto").evaluate(el=>el.decode());
      }
    }
    await go("Research");
    await p.locator("#treePicture").evaluate(el=>el.decode());
    for(const term of ["Teaching Hearth","Craft Circle","Scroll House","Scholars’ Hall","Research Center"])
      assert.ok((await p.innerText("article")).includes(term));
    assert.match(await p.innerText("article"),/Required for Bronze Age/);
    assert.match(await p.innerText("article"),/Optional · Unlocks Ballista/);
    assert.equal(await p.locator("article .card").count(),8);
    await p.getByRole("link",{name:"Early discoveries"}).click();
    await p.waitForFunction(()=>document.querySelector("article .card img")?.naturalWidth>0);
    await p.locator("article .card").nth(1).click();
    assert.match(await p.innerText("#inspect"),/Basket weaving/);
    await p.keyboard.press("Escape");
    await go("Epochs");
    const budgets=await p.locator(".epoch-budget").allTextContents();
    assert.equal(budgets.length,13);
    assert.match(budgets[0],/230 food .* 170 timber .* 57 seconds/);
    assert.match(budgets[1],/410 food .* 290 timber .* 99 seconds/);
    assert.match(budgets[2],/480 food .* 340 timber .* 114 seconds/);
    assert.match(budgets[12],/800 food .* 570 timber .* 152 seconds/);
    await p.click('[data-roster="12"]');
    assert.equal(await p.inputValue("#age"),"12");
    await p.selectOption("#family","Ó");
    await p.selectOption("#tier","all");
    assert.equal(await p.locator(".card").count(),4);
    await p.locator(".card").last().click();
    assert.match(await p.innerText("#inspect"),/70 food [ +]+50 timber · 20 s/);
    await p.keyboard.press("Escape");
    await p.selectOption("#family",{label:"Cinder Lancer"});
    assert.equal(await p.locator(".card").count(),0);
    await p.selectOption("#age","13");
    await p.locator(".card").first().click();
    assert.match(await p.innerText("#inspect"),/Synthetic muscles/);
    await p.keyboard.press("Escape");
    await p.selectOption("#family",{label:"Kestrel sentry"});
    await p.locator(".card").first().click();
    assert.match(await p.innerText("#inspect"),/Robotics/);
    await p.keyboard.press("Escape");
    for(const width of [1440,390]){
      await p.setViewportSize({width,height:820});
      for(const t of await p.evaluate(()=>tabs)){await go(t);await check()}
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});

// Reassemble the self-contained book after editing copy or layout.
const fs=require("node:fs");
const dir="target/manual/";
const count=Number(fs.readFileSync(dir+"count","utf8"));
const data=JSON.parse(fs.readFileSync(dir+"catalog.json","utf8"));
data.tree=fs.readFileSync(dir+"tree.jpg").toString("base64");
data.district={};
// Frame 30 from the paired 84-unit battle review.
for(const view of ["town","overview"])
  data.district["ranks-"+view]=fs.readFileSync("art/handbook/ranks-"+view+".webp").toString("base64");
data.repairs=JSON.parse(fs.readFileSync(dir+"repairs.json","utf8"));
for(const key of Object.keys(data.repairs))
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
for(let i=0;i<84;i++)
  data.district["wear-"+i]=fs.readFileSync(dir+"wear-"+i+".webp").toString("base64");
for(let tier=0;tier<5;tier++) for(const mode of ["empty","one","two","study"]){
  if(!tier && mode==="study")continue;
  const key="ward-"+tier+"-"+mode;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of [5,9,12]) for(const mode of ["active","idle","upgrade"]){
  const key="street-"+age+"-"+mode;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of [5,9,12]) for(const mode of ["active","idle","stud"]){
  const key="practice-"+age+"-"+mode;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of [5,9,12,"field"]){
  const modes=age==="field"?["waiting","desk","hall","both"]:["center","campus","clinic","idle"];
  for(const mode of modes){
    const key="study-"+age+"-"+mode;
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
  }
}
for(const stage of ["edge","contact","memory"]){
  const key="sight-"+stage;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const view of ["circle","stalk","strike","retreat","party","escort"]){
  const key="wolf-"+view;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const view of ["ripe","picked","gather","basket","herd","browse","look","walk","bolt","land","frost","alert","strike","dress","party","return"]){
  const key="forage-"+view;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const kind of ["stone","ore","gold"])for(const step of [100,75,50,25,"pick","load"]){
  const key="seam-"+kind+"-"+step;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const view of ["stand","thinning","clearing","last","haul","rack"]){
  const key="logging-"+view;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const view of ["district","evening","forge","rain","home","garden","hall","town","upper","cottage","longhouse","court","barracks","guard","range","temple","sanctuary","market","exchange","depot","freight","porch","drill","steps","lift","grain","shower","dusk"]){
  const key="ref-"+view;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(let age=0;age<data.pages.length;age++){
  if([5,9,12].includes(age))for(const stage of ["hand","bundle","light","fruit","ore","hammer","gate","screen"]){
    const key="haul-"+age+"-"+stage;
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
  }
  for(const key of age>=9?["forge-","mill-"]:["forge-"])
    data.district[key+age]=fs.readFileSync(dir+key+age+".webp").toString("base64");
  if(age>=2)data.district["coppice-"+age]=fs.readFileSync(dir+"coppice-"+age+".webp").toString("base64");
  for(const mode of ["dry","wet"]){
    const key="front-"+mode+"-"+age;
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
  }
  for(const stage of ["frame","roof","done","repair","fall","ruin"]){
    const key="build-"+age+"-"+stage;
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
  }
  if(age>=11)for(const kind of ["h",age===11?"Q":"«"])for(const stage of ["done","repair","fall","ruin"]){
    const key="build-"+kind+age+"-"+stage;
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
  }
  if(age>=8)for(const site of ["works","homes"])for(const side of ["fall","rise"]){
    const key=site+"-"+side+"-"+age;
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
  }
  for(const prefix of ["slope-","terrace-"]){
    const key=prefix+age;
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
  }
  data.district["lane-"+age]=fs.readFileSync(dir+"lane-"+age+".webp").toString("base64");
  data.district["pit-"+age]=fs.readFileSync(dir+"pit-"+age+".webp").toString("base64");
  data.district["army-"+age]=fs.readFileSync(dir+"army-"+age+".webp").toString("base64");
  const key="mark-"+age;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const key of ["volley-raise","volley-release","volley-step","volley-march","travel-Dry","travel-Rain","travel-Snow","shell","wake","burst","scar","haul","works","grid","impact-1","impact-6","impact-16","impact-26","silo-6","silo-18","silo-23"])
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
for(const view of ["shelter","hearth","mist","birds"]){
  const key="wild-"+view;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of [4,5,9,12]) for(const kind of ["y","v"]){
  const key="life-"+age+"-"+kind;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of [4,5,9,12])for(const region of ["Plain","Floodplain","Cave","Tundra"]){
  const key=age+"-"+region;
  data.district["court-"+key]=fs.readFileSync(dir+"court-"+key+".webp").toString("base64");
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of data.pages.keys())
  for(const key of ["field-"+age,"reap-"+age+"-4","reap-"+age+"-8",...[75,50,25,0].map(n=>"stubble-"+age+"-"+n)])
    data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
for(const age of [0,5,9,13])for(const mode of ["idle","graze","milk"]){
  const key="pen-"+age+"-"+mode;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const season of ["spring","summer","autumn","winter"]){
  const key="farm-"+season;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of [0,4,5,9,12,"12-dawn","12-noon","12-sunset"])for(const view of ["wide","field","close"]){
  const key=age+"-"+view;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
for(const age of [5,9,12])for(const view of ["road","rain","idle","work","frame","roof","damage","repair","finishing","collapse","smolder","ruins","closed","delivery","shore","shelter","gate","passage","garden","approach","runoff"]){
  const key=age+"-"+view;
  data.district[key]=fs.readFileSync(dir+key+".webp").toString("base64");
}
const assets=Array.from({length:count},(_,i)=>JSON.stringify(fs.readFileSync(dir+i+".webp").toString("base64")));
const template=fs.readFileSync("scripts/handbook.html","utf8").replace("GITHUB_MARK",fs.readFileSync("site/github.svg","base64"));
const catalog=d=>JSON.stringify(d).replaceAll("<","\\u003c");
const portable=template
  .replace("/* CATALOG */null",()=>catalog(data))
  .replace("/* ART */[]",()=>"[\n"+assets.join(",\n")+"\n]");
fs.writeFileSync("target/FlintAndFission-handbook.html",portable);

// Local scripts also work on file:// where fetching JSON can be blocked.
// Keep stable groups so an updated picture only changes one bundle.
const folder="handbook-art";
fs.mkdirSync("docs/"+folder,{recursive:true});
const bundles=new Set();
const scripts=['<script>const pictures=[],scenes={};</script>'];
function bundle(name,source){
  bundles.add(name+".js");
  const file=folder+"/"+name+".js";
  fs.writeFileSync("docs/"+file,source+"\n");
  scripts.push('<script src="'+file+'"></script>');
}
for(let i=0;i<count;i+=200)
  bundle("catalog-"+i,"pictures.push("+assets.slice(i,i+200).join(",\n")+");");
const scenes=Object.entries(data.district);
for(let i=0;i<scenes.length;i+=40)
  bundle("scenes-"+i,"Object.assign(scenes,"+catalog(Object.fromEntries(scenes.slice(i,i+40)))+");");
const book=template.replace("<script>",()=>scripts.join("\n")+"\n<script>")
  .replace("/* CATALOG */null",()=>"Object.assign("+catalog({...data,district:{}})+",{district:scenes})")
  .replace("/* ART */[]","pictures");
fs.writeFileSync("docs/flint-and-fission.html",book);
// Retire only obsolete numbered outputs when the catalog shrinks.
for(const file of fs.readdirSync("docs/"+folder)){
  if(/^(catalog|scenes)-[0-9]+\.js$/.test(file) && !bundles.has(file))
    fs.unlinkSync("docs/"+folder+"/"+file);
}
console.log("docs/flint-and-fission.html",count,"pictures");

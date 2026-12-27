// Compare the same subject on the same plot at two adjacent epochs.
// A byte match detects repeats. A difference can be as small as a shadow.
const fs=require("node:fs");
const dir="target/art/epoch-audit/";
const {pages,ages}=JSON.parse(fs.readFileSync(dir+"catalog.json","utf8"));
const images=[], unique=new Map(), rows=[];
function picture(art){
  const bytes=fs.readFileSync(dir+art+".webp","base64");
  if(!unique.has(bytes)){
    unique.set(bytes,images.length);
    images.push(bytes);
  }
  return unique.get(bytes);
}
let prev=new Map();
for(const [i,page] of pages.entries()){
  const current=new Map(), unitImages=new Map();
  for(const [type,list] of [["Buildings",page.buildings.flat()],["Units",page.units.filter(u=>!u.hero)]]){
    for(const u of list){
      const key=type==="Buildings" ? JSON.stringify([u.kind,u.level,u.improved,u.marksmen,u.cooperative,u.core]) : type+u.kind;
      if(current.has(key))throw Error("Duplicate variant "+key);
      const before=prev.get(key);
      const entry={type,name:u.core?u.name+" · "+u.core:u.name,age:ages[i].name,image:picture(u.art)};
      // A stale pose can leave a patch of bare grass in multiple slots.
      if(type==="Units"){
        if(unitImages.has(entry.image))
          throw Error(entry.age+" shares a capture for "+entry.name+" and "+unitImages.get(entry.image));
        unitImages.set(entry.image,entry.name);
      }
      if(before)rows.push({...entry,before,same:before.image===entry.image});
      current.set(key,entry);
    }
  }
  prev=current;
}
const count=rows.filter(r=>r.same).length;
const html=fs.readFileSync("art/epoch-audit.html","utf8").replace("/* DATA */null",()=>
  JSON.stringify({rows,images}).replaceAll("<","\\u003c"));
fs.writeFileSync("target/art/epoch-audit.html",html);
console.log(count,"identical views in",rows.length,"adjacent comparisons");
for(const type of ["Buildings","Units"]){
  const group=rows.filter(r=>r.type===type);
  const repeats=group.filter(r=>r.same);
  console.log(type,repeats.length,group.length,[...new Set(repeats.map(r=>r.name))].join(", "));
}

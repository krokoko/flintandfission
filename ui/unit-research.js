// The board follows live production. Hover previews a card, clicking pins it.
// Only the separate funding button spends supplies.
let discipline = "units",
  pinned = "",
  previewStudy = "",
  tileKey = "",
  sheet;
const categories = ["tree", "journal", "units", "medical", "supply", "energy", "technology", "humanities"];
for (const tab of categories) $(tab + "Tab").onclick = () => openLibrary(tab);
function openLibrary(tab) {
  studyTab(false);
  $("floodPage").hidden = true;
  $("floodTab").setAttribute("aria-pressed", "false");
  $(tab + "Tab").setAttribute("aria-pressed", "true");
  $("library").hidden = false;
  discipline = tab;
  pinned = previewStudy = tileKey = "";
  $("tiles").scrollTop = $("studyTree").scrollTop = 0;
  drawLibrary();
}
function supplyCards(done) {
  return [
    [
      "o",
      "Armour",
      "b",
      "n",
      "24 ore",
      "New Clubmen and Rock Throwers gain 2 HP. Existing troops keep their current HP.",
    ],
    ["g", "Specialists", "y", "9", "20 coin", "Workers carry 24 stone, ore or gold per trip instead of 16."],
    ["u", "Carts", "y", "c", "30 coin", "Workers carry a base 24 food or timber per trip. Hunting, tool and seasonal effects stack."],
  ].map(([kind, name, site, icon, price, effect], i) => {
    const b = state.sites.find((b) => !b.side && b.kind === site && b.actions.some((a) => a.key === kind));
    const requirement = state.build.find(a=>a.key===site)?.name || "Market";
    return {
      kind,
      name,
      icon,
      effect,
      requirement,
      price,
      complete: done[i],
      host: b?.id,
      locked: b ? b.actions.find((a) => a.key === kind).reason : requirement,
    };
  });
}
function tileArt(card) {
  const canvas = document.createElement("canvas");
  canvas.width = 184;
  canvas.height = 112;
  const ctx = canvas.getContext("2d"),
    m = new Mesh();
  ctx.translate(92, 85);
  if(card.craft){
    ctx.scale(1.6,1.6);
    edifice(m,{kind:card.craft,side:0,work:100,level:0},Math.max(card.firstAge,state.ages[0]));
    m.paint(ctx);
    return canvas;
  }
  if (card.subsistence) {
    if (card.subsistence === "goat") {
      ctx.scale(4, 4);
      goat(m, 0, () => 0, true, false);
    } else {
      ctx.scale(1.65, 1.65);
      edifice(m, {kind:card.subsistence === "seed" ? "f" : "Z",side:0,work:100,level:0}, 0);
    }
    m.paint(ctx);
    return canvas;
  }
  if (card.field) {
    const icon = { "¹": "«", º: "¿", "»": "ÿ", "¼": "¶", "½": "m", "¾": "Z", "?": "_" }[card.kind];
    if ("¿ÿ_".includes(icon)) {
      ctx.scale(2.3, 2.3);
      actor(m, { kind: icon, rank: 2, side: 0, x: 0, y: 0 }, 0, true);
    } else {
      ctx.scale(1.32, 1.32);
      edifice(m, { kind: icon, side: 0, level: 0, work: 100, improved: true }, Math.max(card.firstAge,state.ages[0]));
    }
    m.paint(ctx);
    return canvas;
  }
  const kind = card.icon || ["", "M", "I", "ö", "I"][card.medical] || card.kind;
  const size = card.energy ? 1.25 : kind === "I" ? 1.38 : "òóôõö÷".includes(kind) ? 2 : 2.35;
  ctx.scale(size, size);
  if (card.energy) edifice(m, { kind, side: 0, work: 100, level: 0 }, 11);
  else if (kind === "I")
    edifice(m, { kind, side: 0, work: 100, level: card.medical - 1, improved: true }, Math.max(card.firstAge, state.ages[0]));
  else actor(m, { kind, rank: card.next || 1, side: 0, x: 0, y: 0 }, 0, true);
  m.paint(ctx);
  return canvas;
}
// A named technique still belongs to the unit whose combat stats it changes.
// Keep the campus catalog gated when food studies open Technology early.
function researchCards(board, tab, age) {
  if (tab === "supply") return supplyCards(board.supply);
  if (tab === "energy") return [board.energy];
  if (tab === "units") return board.choices.filter(t => t.from && t.to);
  if (tab === "medical") return board.choices.filter(t => t.medical);
  if (tab === "technology") {
    const campus = age >= 11 ? board.choices.filter(t => t.field === tab) : [];
    return [...campus, ...board.subsistence, ...board.crafts.filter(t=>t.firstAge<=age)];
  }
  return board.choices.filter(t => t.field === tab);
}

// Both studies can be completed in either order. Jump to a card without paying.
function drawResearchPath(board){
  const path=$("researchPath"), age=state.ages[0], era=atlas.ages[age];
  path.hidden=age===state.info.rules?.final_age || !era.research || discipline==="tree" || discipline==="journal";
  if(path.hidden)return;
  const unit=board.choices.find(t=>t.name===era.research);
  const tech=board.crafts.find(t=>t.name===era.technology);
  const steps=[unit,tech].filter(Boolean);
  const key=age+"/"+steps.map(t=>t.level).join("/");
  if(path.dataset.key===key)return;
  path.dataset.key=key;
  const title=document.createElement("strong");
  title.textContent="Studies for "+atlas.ages[age+1].name;
  path.replaceChildren(title);
  for(const study of steps){
    const button=document.createElement("button");
    button.classList.toggle("done",study.level>1);
    button.textContent=(study.level>1?"✓ ":"★ ")+(study.craft?"Technology · "+study.name:"Units · "+study.name+" Lv 2");
    button.onclick=()=>{
      openLibrary(study.craft?"technology":"units");
      const target=[...$("tiles").children].find(b=>b.dataset.topic===study.kind);
      target.click();
      target.scrollIntoView({block:"nearest"});
    };
    path.append(button);
  }
}
// Every node refers to a study on the live board. Prerequisite links only
// change selection. The same funding and cancellation paths serve both views.
function studyBranches(board) {
  const byKind=new Map([...board.choices,...board.crafts,...board.subsistence,board.energy].map(t=>[t.kind,t]));
  const age=state.ages[0], era=atlas.ages[age];
  const mandatory=age===state.info.rules?.final_age ? [] : [...byKind.values()].filter(t=>t.name===era.research || t.name===era.technology);
  const groups=[];
  function group(title,topics){
    if(topics.length)groups.push({title,topics});
  }
  if(mandatory.length)group("To "+atlas.ages[age+1].name,mandatory);
  const optional=t=>!mandatory.includes(t);
  for (const branch of new Set(board.crafts.map(t=>t.branch).filter(Boolean))) {
    group(branch+" · Choose one", board.crafts.filter(t=>t.branch===branch));
  }
  group("Food and materials",[...board.subsistence,...board.crafts.filter(t=>!t.branch&&!t.unlock&&optional(t))]);
  group("Specialist orders",board.crafts.filter(t=>t.unlock));
  group("Campus",board.choices.filter(t=>t.field));
  group("Medicine",board.choices.filter(t=>t.medical));
  group("Energy",[board.energy]);
  group("Combat training",board.choices.filter(t=>t.from&&optional(t)));
  return {groups,byKind,mandatory};
}

function treeNode(tag,text,style){
  const element=document.createElement(tag);
  element.textContent=text;
  if(style)element.className=style;
  return element;
}

function drawTree(board,groups,byKind,mandatory){
  const tree=$("studyTree"),log=discipline==="journal";
  const focus=tree.contains(document.activeElement)?document.activeElement.dataset.study:null;
  const scroll=tree.scrollTop;
  tree.replaceChildren();
  const select=kind=>{
    const button=[...tree.querySelectorAll("[data-study]")].find(b=>b.dataset.study===kind);
    if(!button)return;
    pinned=kind;
    button.focus({preventScroll:true});
    button.scrollIntoView({block:"nearest"});
    studyDetails();
  };
  for(const {title,topics} of groups){
    const shown=topics.filter(t=>!log||t.level>1);
    if(!shown.length)continue;
    const section=treeNode("section","");
    if(topics===mandatory)section.className="studyGoals";
    section.append(treeNode("h4",title));
    for(const t of shown){
      const needed=mandatory.includes(t),done=t.level>1;
      const row=treeNode("div","","studyBranch");
      const source=treeNode("div","","studyOrigins");
      const level=t.from&&t.level<4&&!log?" · Lv "+t.next:"";
      const condition=log?(t.from?"Level "+t.level:"Completed"):t.requirement;
      const prereqs=(t.depends||"").length;
      source.append(treeNode("span",!log&&prereqs?condition.split(" · ").slice(0,-prereqs).join(" · "):condition));
      if(!log)for(const key of t.depends||[]){
        const parent=byKind.get(key);
        const jump=treeNode("button",(parent.level>1?"✓ ":"")+parent.name);
        jump.onclick=()=>select(key);
        source.append(jump);
      }
      const node=treeNode("button","","studyNode");
      node.dataset.study=t.kind;
      const status=t.kind===board.project?.kind&&!log?"In progress":
        log||t.complete?"✓ Complete":needed&&done?"✓ Epoch study done":
        t.firstAge>state.ages[0]?atlas.ages[t.firstAge].name:t.locked?"Locked":needed?"★ Required":"Available";
      node.append(treeNode("b",t.name+level),treeNode("span",status));
      node.classList.toggle("done",log||t.complete||needed&&done);
      node.onclick=()=>select(t.kind);
      const stats=log||t.complete?t.from:t.to;
      const result=t.unlock || (stats?stats[0]+" attack · "+stats[1]+" defense":"");
      const outcome=needed?(done?"Requirement met":atlas.ages[state.ages[0]+1].name):
        result||t.effect.split(". ")[0];
      row.append(source,node,treeNode("div",outcome,"studyOutcome"));
      section.append(row);
    }
    if(topics===mandatory&&!log){
      const destination=atlas.ages[state.ages[0]+1];
      section.append(treeNode("div",mandatory.every(t=>t.level>1)?
        "Studies complete · Check buildings and supplies at your settlement":
        (mandatory.length>1?"Finish both studies in either order":"Finish the starred study")+" to reach "+destination.name,"studySummary"));
    }
    tree.append(section);
  }
  if(!tree.childElementCount)tree.append(treeNode("p","No completed studies yet. Finish a study to record it here."));
  tree.scrollTop=scroll;
  if(focus)select(focus);
}

function journalDetails(t){
  $("studyType").textContent="Completed research";
  $("studyTitle").textContent=t.name;
  $("studyEffect").textContent=t.from?
    "Level "+t.level+" · "+t.from[0]+" attack · "+t.from[1]+" defense\nThese values include completed unit studies.":t.effect;
  $("studyGate").textContent=t.unlock?"Unlocked · "+t.unlock:"This discovery stays with your civilization.";
  $("studyPrice").textContent="";
  $("fundStudy").disabled=true;
}

function drawLibrary() {
  sheet = JSON.parse(output(sim, sim.research_board()));
  drawResearchPath(sheet);
  const p = sheet.project;
  const tree=discipline==="tree"||discipline==="journal";
  const branches=tree?studyBranches(sheet):null;
  const cards=tree?branches.groups.flatMap(group=>group.topics).filter(t=>discipline!=="journal"||t.level>1):
    researchCards(sheet,discipline,state.ages[0]);
  $("tiles").hidden=tree;
  $("studyTree").hidden=!tree;
  $("studyDetail").hidden=!cards.length;
  $("fundStudy").hidden=discipline==="journal";
  for (const t of cards) if (!t.price) t.complete = t.medical ? t.level > 1 : t.level === t.next;
  cards.sort((a, b) => Number(!!b.required) - Number(!!a.required));
  sheet.cards = cards;
  if (cards.length && !cards.some((t) => t.kind === pinned))
    pinned = (cards.find((t) => t.kind === p?.kind) || cards.find((t) => t.required) || cards[0]).kind;
  const key =
    discipline +
    (p?.kind || "") +
    state.ages[0] +
    JSON.stringify(cards.map((t) => [t.kind, t.level, t.locked, t.required, t.complete]));
  if (key !== tileKey) {
    previewStudy = "";
    tileKey = key;
    if(tree)drawTree(sheet,branches.groups,branches.byKind,branches.mandatory);
    else drawTiles(cards,p);
  }
  $("researchQueue").hidden = !p;
  if (p) {
    const topic = [...sheet.crafts, ...sheet.subsistence, sheet.energy, ...sheet.choices].find((t) => t.kind === p.kind);
    const refund = state.sites.find((b) => b.id === p.center)?.actions.find((a) => a.cancel);
    $("projectText").textContent = topic.name + " · " + researchSeconds(p.remaining).toFixed(1) + "s left";
    $("projectBar").max = topic.steps;
    $("projectBar").value = topic.steps - p.remaining;
    $("stopStudy").disabled = paused || !!state.result || !refund;
    $("stopStudy").textContent = "Cancel · " + (refund?.payment || "");
  }
  studyDetails();
}
function drawTiles(cards,p){
    const focus=$("tiles").contains(document.activeElement)?document.activeElement.dataset.topic:null;
    const scroll = $("tiles").scrollTop;
    $("tiles").replaceChildren(
      ...cards.map((t) => {
        const btn = document.createElement("button");
        btn.dataset.topic = t.kind;
        const label = document.createElement("b"),
          meta = document.createElement("span");
        label.textContent = (t.required ? "★ " : "") + t.name;
        meta.textContent =
          t.kind === p?.kind
            ? "In progress"
            : t.complete
              ? "✓ Complete"
              : t.locked
                ? t.branch && t.locked.startsWith("Already chose") ? "Other path taken" : "Locked"
                : t.branch ? "Choose one"
                : t.required
                  ? "Next epoch"
                  : t.subsistence || t.field || t.energy || t.medical || t.price
                    ? "Available"
                    : "Level " + t.level + " → " + t.next;
        btn.classList.toggle("locked", !!t.locked && !t.complete);
        btn.classList.toggle("earned", !!t.complete);
        btn.append(tileArt(t), label, meta);
        btn.onmouseenter = btn.onfocus = () => {
          previewStudy = t.kind;
          studyDetails();
        };
        btn.onclick = () => {
          pinned = t.kind;
          previewStudy = "";
          studyDetails();
        };
        btn.onmouseleave = btn.onblur = () => {
          previewStudy = "";
          studyDetails();
        };
        return btn;
      }),
    );
    $("tiles").scrollTop = scroll;
    if(focus)[...$("tiles").children].find(b=>b.dataset.topic===focus)?.focus({preventScroll:true});
}
function studyDetails() {
  const t = sheet.cards.find((t) => t.kind === (previewStudy || pinned)) || sheet.cards[0];
  if(!t)return;
  const art=$("treeArt");
  const tree=!$("studyTree").hidden;
  art.hidden=!tree;
  if(tree){
    for(const b of $("studyTree").querySelectorAll("[data-study]"))
      b.setAttribute("aria-pressed",String(b.dataset.study===pinned));
    const key=[state.ages[0],discipline,t.kind,t.level].join("/");
    if(key!==art.dataset.key){
      art.dataset.key=key;
      art.replaceChildren(tileArt(discipline==="journal"?{...t,next:t.level}:t));
    }
    if(discipline==="journal")return journalDetails(t);
  }
  for (const b of $("tiles").children) b.setAttribute("aria-pressed", String(b.dataset.topic === pinned));
  $("studyType").textContent = tree && t.firstAge>state.ages[0] ? "From "+atlas.ages[t.firstAge].name : t.branch ? t.branch+" · Choose one for this match" : t.craft ? (t.unlock?"Optional · Unlocks "+t.unlock:t.advance?"Study for "+t.advance:"Optional · Gathering") : t.subsistence ? "Food & farming" : t.field
    ? "Machine control risk · " + sheet.risk + "% per minute"
    : t.energy
      ? "Energy research"
      : t.medical
        ? "Medical research"
        : t.price
          ? "Equipment"
          : t.required
            ? "★ Required for " + atlas.ages[state.ages[0] + 1].name
            : "Unit research";
  $("studyTitle").textContent = t.technique ? t.name+" · "+t.technique : t.name;
  $("studyEffect").textContent =
    t.effect ||
    "Level " +
      t.level +
      (t.complete ? "" : " → " + t.next) +
      "\nAttack   " +
      t.from[0] +
      " → " +
      t.to[0] +
      "    ·    Defense   " +
      t.from[1] +
      " → " +
      t.to[1] +
      "\nApplies to deployed units and future recruits.";
  $("studyGate").textContent = t.complete
    ? "Permanently unlocked"
    : t.branch && t.locked?.startsWith("Already chose") ? t.locked
    : (t.locked ? "Requires · " : "✓ ") + t.requirement;
  $("studyPrice").textContent = t.complete
    ? ""
    : t.price
      ? t.price + " · Instant"
      : t.cost[0] + " food · " + t.cost[1] + " timber · " + researchSeconds(t.steps) + "s";
  const btn = $("fundStudy");
  const reason = tree && t.firstAge>state.ages[0] ? atlas.ages[t.firstAge].name : t.complete
    ? "Completed"
    : paused
      ? "Paused"
      : state.result
        ? "Match over"
        : t.locked
          ? atlas.ages.some(a => a.name === t.locked) || t.subsistence || t.energy || t.field || t.locked === "University" || t.locked === "Insufficient resources"
            ? t.locked
            : "Building required"
          : !t.price && sheet.project
            ? "Research in progress"
            : !t.price && (state.food < t.cost[0] || state.timber < t.cost[1])
              ? "Gather supplies"
              : null;
  btn.textContent = reason || (t.price ? "Purchase" : "Start research");
  btn.disabled = !!reason || t.kind !== pinned;
}
$("fundStudy").onclick = () => {
  const t = sheet.cards.find((t) => t.kind === pinned);
  if (!t || $("fundStudy").disabled || discipline==="journal" || paused || state.result) return;
  const code = t.kind.charCodeAt(0);
  if (t.price ? sim.act(code, t.host) : sim.invest(t.host, code)) {
    started = true;
    read();
  }
};
$("stopStudy").onclick = () => {
  if (!paused && !state.result && sheet.project && sim.act(45, sheet.project.center)) read();
};

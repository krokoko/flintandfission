// Epoch descriptions are read from the same tables that price and resolve combat.
let atlas,
  chapter = 0;
const troopFor = (k) => k==="·" ? atlas?.fisher : atlas?.machines[k] || atlas?.troops[k?.charCodeAt(0) - 192];
function heroPair(age) {
  return atlas.heroes.keys.slice(age * 2, age * 2 + 2);
}
// Titles are the simulation identifiers shown on compact recruitment cards.
const heroNames = [
  "Taru",
  "Nemi",
  "Varek",
  "Isha",
  "Saren",
  "Amuri",
  "Doran",
  "Tessa",
  "Kyros",
  "Thea",
  "Avel",
  "Lineth",
  "Rian",
  "Savia",
  "Maren",
  "Teo",
  "Ansel",
  "Cora",
  "Idris",
  "Nell",
  "Jun",
  "Mira",
  "Lev",
  "Yara",
  "Ravi",
  "Ada",
  "Sola",
  "Kian",
];
function heroPower(kind) {
  const h = atlas?.heroes;
  const i = kind && h ? h.keys.indexOf(kind) : -1;
  if (i < 0) return null;
  return i % 2 === 0
    ? {
        person: heroNames[i],
        role: "War",
        name: "Battle Cry",
        icon: "⚔",
        effect: "Gain +" + h.boost + " attack for " + h.duration + " seconds.",
      }
    : {
        person: heroNames[i],
        role: "Research",
        name: "Insight",
        icon: "✦",
        effect:
          "Save up to " +
          h.seconds +
          " seconds on a staffed Workshop study, then the active research project or epoch advancement, in that order of priority.",
      };
}
const hallFor = (k) =>
  k === "Y"
    ? { recruits: heroPair(state.ages[0]) }
    : atlas?.halls.find((h) => h.key === k) || atlas?.bases.find((h) => h.key === k);
const recruits = (h) => [...h.recruits].map(troopFor);
const eraHalls = (i) =>
  [
    atlas.halls[i - 3],
    i === 7 ? { ...atlas.bases[0], recruits: "òó·" } : i === 10 ? atlas.bases[1] : null,
    i === 10 ? { ...atlas.bases[0], recruits: "÷" } : null,
    i === 12
      ? { name: "Robotics", benefit: "Technology · Robotics lab", recruits: "¿" }
      : i === 13
        ? {
            name: "Programmable matter",
            benefit: "Technology · Autonomous foundry",
            recruits: "ÿ",
            rate: atlas.upgradedRate,
          }
        : null,
    ...(i===13 ? [{name:"Synthetic muscles",benefit:"Technology · Robotics lab",recruits:"_"}] : []),
    ...atlas.ages[i].refits,
    ...Object.entries(atlas.electric).flatMap(([k, path]) =>
      path.flatMap((t, j) =>
        t.age === i && (k !== "þ" || j) ? [{ ...t, previous: path[j - 1]?.name, recruits: "" }] : [],
      ),
    ),
    i === atlas.fissionAge
      ? {
          name: "Nuclear Fission",
          benefit: "University + Research Center → Energy · Unlocks Fission Reactors (+1 energy/s each)",
          recruits: "",
        }
      : null,
    i === atlas.gateAge
      ? { name: "Rift Gate", benefit: "Send expeditions · One per civilization", recruits: "" }
      : null,
  ].filter(Boolean);
function unlocks(i) {
  const age=atlas.ages[i];
  const names=new Set([...age.buildings,...age.wards,...age.discoveries]);
  for(const d of age.crafts) names.add(d.name+(d.unlock?" → "+(d.unlock==="k"?"Prophet":"Ballista"):""));
  if (i && age.host!==atlas.ages[i-1].host) names.add(age.host);
  if (!i) names.add("Hunting parties").add("Flint tools").add("Firekeeping & smoking").add("Seed saving").add("Goat herding");
  if (i===1) names.add("Barracks").add("Workshop").add("Hall of Heroes")
    .add("Signal tower").add("Foundry").add("Gatehouse").add("Armour");
  if (i===5) names.add("Research Academy");
  if (i===11) names.add("Medic flight");
  for (const t of atlas.towerTiers) if (t.age===age.name) names.add(t.name);
  for (const h of eraHalls(i)) {
    names.add(h.name);
    for (const t of recruits(h)) names.add(t.name);
  }
  return [...names].join(" · ");
}
function readAtlas() {
  atlas = JSON.parse(output(sim, sim.atlas()));
  equipHeroes(atlas.heroes);
  const tradition = $("tradition");
  if (tradition.options.length === 1) {
    atlas.charters.forEach(({name}, i) => $("charterPick").add(new Option(name, i)));
    atlas.heritages.forEach(([name], i) => tradition.add(new Option(name, i)));
    tradition.onchange = () => {
      $("traditionHint").textContent = tradition.value === ""
        ? "All sides start without a special ability."
        : atlas.heritages[+tradition.value][1] + " Choose a charter in Iron, a landmark in Feudal and a reform in Steam through Economy. Computer players choose by doctrine.";
    };
    tradition.onchange();
  }
  const picker = $("startingAge");
  if (!picker.options.length) atlas.ages.forEach((age, i) => picker.add(new Option(age.name, i)));
  const end = $("finalAge");
  if (!end.options.length) {
    atlas.ages.forEach((age, i) => end.add(new Option(age.name, i)));
    end.value = atlas.ages.length - 1;
  }
  for (const h of [...atlas.halls, ...atlas.bases])
    details[h.key] =
      "Trains " +
      recruits(h)
        .map((u) => u.name)
        .join(" and ");
  details["¶"] =
    "Educate citizens and unlock advanced research. Select the School and upgrade it to a University.";
  for (const [k, t] of Object.entries(atlas.machines)) {
    details[k] = t.name + " · " + t.power + " every " + t.interval + "s";
    unitRoles[k] = roleText(t);
  }
  details["·"]=unitRoles["·"]=roleText(atlas.fisher);
  details.Z = "Study food preservation or improve current and future fighters. Complete all starred studies in Units and Technology to advance.";
  details.Y = "Train one war hero and one research hero per epoch. Mounted heroes need two population slots.";
  atlas.troops.forEach((t, i) => {
    const k = String.fromCharCode(i + 192);
    details[k] =
      k === "ö"
        ? "Right-click clear land to deliver one Medic"
        : t.name + " · " + t.power + " every " + t.interval + "s";
    const hero = heroPower(k);
    unitRoles[k] = hero
      ? hero.person +
        " · " +
        hero.role +
        " hero · " +
        hero.name +
        " · " +
        hero.effect +
        " One living or queued copy per nation."
      : roleText(t);
  });
}
function roleText(t) {
  return {
    sentry:
      "Laser sentry. Research Robotics and train at the Robotics lab. Weapons shut down during loss of control.",
    lancer: "Red laser rifle. Research Synthetic muscles and train at the Robotics lab. Keep behind close combat units during machine lockouts.",
    weaver:
      "Requires Programmable matter and an Autonomous foundry. Repairs 2 HP/s while under control and gains 3 armor below half health.",
    airlift: "Move up to 6 passengers by air. Load and unload while hovering. Requires Airlift Wing.",
    landing: "Carry 12 passengers between coasts. Requires Landing Wharf.",
    barge:
      "Collect up to 180 resources near shore and deliver to a friendly port, depot or settlement. Requires Freight Terminal.",
    skycrane: "Lift 100 resources to a friendly base. Requires Logistics Hub.",
    destroyer: "Missile escort against enemy ships, aircraft and land forces. Requires Fleet Arsenal.",
    gunship: "Hovering attack helicopter. Requires Combat Air Station.",
    rotor: "Single sortie. Right-click clear land to deploy one Medic. Can be intercepted. No attack.",
    fisher: "Stop over a school of fish to gather 8 food every 8 seconds. Keep a working dock on the same water. One boat per school per faction.",
    frigate: "Sails connected water. Engages ships, aircraft and targets ashore.",
    ketch: "Siege vessel. Bombards coastal buildings only. Protect it with a frigate.",
    carrier:
      "Refuels aircraft and fires at ships, troops ashore and aircraft. Trained at Naval Docks from the Motor Age.",
    fighter: "Intercepts aircraft first and can strafe ships. Patrols continuously and returns for fuel.",
    bomber: "Circles its target and bombs surface units and buildings. Refuels at airports and carriers.",
    pike: "Long formation spear. +6 against mounted troops.",
    horse: "Fast shock cavalry. +4 against gunners and crossbows. Avoid pikes.",
    blade: "Close assault. +4 against gunners and crossbows.",
    horsebow: "Mobile archery. Weak against pikes.",
    horsegun: "Fast mounted fire. Keep clear of pikes.",
    crossbow: "Ranged volley. Protect the flanks.",
    gun: "Line infantry. Vulnerable to close assault.",
    cannon: "Slow artillery. Fires only on buildings. Escort it with Guards.",
    thrower: "Counterweight siege engine. Buildings only.",
    rocket: "Long-range siege. Buildings only. Vulnerable to raiders.",
    car: "Fast reconnaissance. Sight 360. Vulnerable to tanks.",
    tank: "Armored direct fire. +6 against scout vehicles.",
  }[t.form];
}
function epochPortrait(kind,age) {
  const portrait = document.createElement("canvas");
  portrait.width = 160;
  portrait.height = 136;
  const context = portrait.getContext("2d");
  const early="cdnr9ikSBLM".includes(kind);
  context.translate(early ? 77 : 70,early ? 115 : 100);
  const scale=early ? 3.55 : 1.8;
  context.scale(scale,scale);
  const model = new Mesh();
  actor(model, { kind, x: 0, y: 0, side: 0, era: age }, 0, true);
  model.paint(context);
  return portrait;
}

function showAtlas(i) {
  readAtlas();
  chapter = i;
  const now = state.ages[0],
    target = atlas.ages[i],
    prev = atlas.ages[i - 1];
  const act = state.sites[0].actions.find((a) => a.key === "e");
  $("periods").replaceChildren(
    ...atlas.ages.map((a, index) => {
      const b = document.createElement("button");
      b.textContent = (index < now ? "✓ " : String(index + 1).padStart(2, "0") + "  ") + a.name;
      b.setAttribute("aria-current", String(i === index));
      b.onclick = () => showAtlas(index);
      return b;
    }),
  );
  const end = state.info.rules?.final_age ?? atlas.ages.length - 1;
  const next = i === now + 1 && i <= end;
  const status =
    i < now
      ? "Completed"
      : i === now
        ? "Current epoch"
        : next
          ? state.advancement
            ? "Advancing"
            : act.reason || "Ready to advance"
          : "Later epoch";
  $("eraName").textContent = target.name;
  $("eraStatus").textContent = i > end ? "Outside this match" :
    i === end && end < atlas.ages.length - 1 ? status + " · Final epoch" : status;
  $("eraPeriod").textContent = target.period;
  const context = {
    0: "Mobile camps give way to farming villages. Build a Palisade for 8 timber per section, then spend 20 timber to face a finished section with stone.",
    8: "Riflemen can engage aircraft. Early towers still cover only land and water.",
    10: "Early warning radar was in use by 1939. Flak Towers engage aircraft.",
    11: "Integrated radar networks extend perimeter warnings. Radar Masts can engage aircraft.",
    12: "The Railgun carrier and Photon Spire are speculative deployments.",
  };
  $("eraContext").textContent = [target.context+".",context[i],i===13 ? "" : "Dates are approximate and vary by region."].filter(Boolean).join(" ");
  $("eraStudy").textContent = target.research
    ? target.study+" · "+target.host+" · "+target.research+" Lv 2 (+1 attack)"+(target.technology?" · Technology: "+target.technology:"")
    : "Programmable matter · Institute of Advanced Studies · Unlock the Argent Weaver";
  $("eraUnlocks").textContent = unlocks(i);
  $("eraCost").textContent = !prev
    ? "The opening settlement"
    : prev.cost[0] + " food   ·   " + prev.cost[1] + " timber   ·   " + prev.seconds + " seconds";
  $("eraNeeds").textContent = prev
    ? [
        [prev.name, i <= now + 1],
        [prev.center, prev.met],
        [prev.needs, prev.ready],
        [prev.host + " · " + prev.research + " Lv 2", prev.studied],
        ...(prev.technology?[["Technology · "+prev.technology,prev.learned]]:[]),
      ]
        .map(([item, ok]) => (i <= now || ok ? "✓ " : "○ ") + item)
        .join("    ")
    : "Five Citizens · One Settlement";
  $("eraRoster").replaceChildren();
  $("eraRoster").closest("section").scrollTop=0;
  if (target.recruits.length) {
    const row=document.createElement("div");
    row.className="earlyRoster";
    for (const t of target.recruits) {
      const card=document.createElement("article");
      const title=document.createElement("strong");
      title.textContent=t.name;
      const cost=document.createElement("small");
      cost.textContent=[t.food && t.food+" food",t.timber && t.timber+" timber",t.seconds+"s"].filter(Boolean).join(" · ");
      card.append(epochPortrait(t.kind,i),title,cost,t.host);
      row.append(card);
    }
    $("eraRoster").append(row);
  }
  for (const h of eraHalls(i)) {
    const card = document.createElement("p");
    card.textContent = h.key
      ? h.name + " → " + h.upgrade + "   ·   Double production speed"
      : h.previous
        ? h.previous + " → " + h.name + " · " + h.timber + " timber · " + h.benefit
        : h.name + " · " + h.benefit;
    $("eraRoster").append(card);
    for (const kind of h.recruits) {
      const t = troopFor(kind);
      const portrait = epochPortrait(kind,i);
      const block = document.createElement("article");
      const title = document.createElement("strong");
      title.textContent = t.name + (kind==="Ó" ? " · Experimental" : "");
      const stats = document.createElement("small");
      stats.textContent =
        t.food +
        " food · " +
        t.wood +
        " timber · " +
        atlas.population[kind.charCodeAt(0)] +
        " pop · " +
        t.seconds / (h.rate || 1) +
        "s · " +
        (t.hp + Math.max(now, i)) +
        " HP · " +
        (kind==="·" ? "Fishing · " : t.power +
        " attack / " +
        t.interval +
        "s · " +
        t.range +
        " range · ") +
        t.armor +
        " armor";
      block.append(portrait, title, stats, document.createTextNode(roleText(t)));
      $("eraRoster").append(block);
    }
  }
  const legend = document.createElement("p");
  legend.textContent =
    (i ? "Hall of Heroes · " : "Story Circle · ") +
    [...heroPair(i)]
      .map((k) => heroPower(k).person + ", " + troopFor(k).name + " (" + heroPower(k).name + ")")
      .join(" · ");
  $("eraRoster").append(legend);
  const cancel = state.sites[0].actions.find((a) => a.cancel);
  $("cancelEpoch").hidden = !next || !cancel;
  $("cancelEpoch").disabled = paused || !!state.result;
  if (cancel) $("cancelEpoch").textContent = "Cancel epoch · " + cancel.payment;
  const go = $("advanceEra");
  go.hidden = !next;
  go.disabled = !!act.reason || paused || !!state.result;
  go.textContent = paused
    ? "Resume to advance"
    : state.advancement
      ? "Paid · " + time(Math.ceil(state.advancement / 10)) + " remaining"
      : act.reason || "Advance to " + target.name;
  if (!$("atlas").open) {
    $("atlas").showModal();
    $("periods").children[i].scrollIntoView({ block: "nearest" });
  }
}
$("eraButton").onclick = () => showAtlas(Math.min(state.ages[0] + 1, state.info.rules?.final_age ?? atlas.ages.length - 1));
$("advanceEra").onclick = () => {
  if (!sim.act(101, state.sites[0].id)) return showAtlas(chapter);
  started = true;
  $("atlas").close();
  read();
};
$("cancelEpoch").onclick = () => {
  if (!paused && state.advancement && sim.act(45, state.sites[0].id)) {
    read();
    showAtlas(chapter);
  }
};
$("closeAtlas").onclick = () => $("atlas").close();
$("atlas").onclose = () => {
  last = undefined;
};

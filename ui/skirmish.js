// Public setup choices. Scouting still controls whether a camp or unit is drawn.
const crests = ["⚜", "♜", "☀", "✦", "⚓", "♞", "☾"];
const crestNames = ["Lily", "Tower", "Sun", "Star", "Anchor", "Knight", "Moon"];
const levels = ["Relaxed", "Normal", "Hard"];
const waves = ["Measured", "Standard", "Relentless"];
function factionLabel(side) {
  const mark = state.info.rules?.rivals[side - 1]?.crest ?? side;
  const team = state.info.rules?.teams?.[side];
  return crests[mark] + " " + factionNames[side] + (team === undefined ? "" : " · Team " + (team + 1));
}
function optionField(side, name, entries, initial) {
  const label = document.createElement("label"),
    select = document.createElement("select");
  label.textContent = name;
  select.id = "rival" + side + name;
  select.setAttribute("aria-label", factionNames[side] + " " + name);
  entries.forEach(([value, text]) => select.add(new Option(text, value)));
  select.value = initial;
  label.append(select);
  return label;
}
function rivalPanel(side) {
  const panel = document.createElement("fieldset"),
    legend = document.createElement("legend");
  panel.id = "rival" + side;
  const shield = document.createElement("span");
  shield.className = "shield";
  shield.style.backgroundColor = teams[side];
  legend.append(shield, factionNames[side]);
  panel.append(
    legend,
    optionField(
      side,
      "Team",
      [0, 1, 2, 3].map((n) => [n, "Team " + (n + 1)]),
      side === 2 ? 0 : 1,
    ),
    optionField(side, "Difficulty", [["", "Match default"], ...levels.map((v, i) => [i, v])], ""),
    optionField(
      side,
      "Pace",
      waves.map((v, i) => [v, v + " · " + [16, 8, 4][i] + "s"]),
      "Standard",
    ),
    optionField(
      side,
      "Crest",
      crestNames.slice(1).map((v, i) => [i + 1, crests[i + 1] + " " + v]),
      side,
    ),
  );
  panel.querySelector("#rival" + side + "Team").onchange = describeRules;
  const picker = panel.querySelector("#rival" + side + "Crest");
  picker.onchange = () => {
    shield.textContent = crests[picker.value];
  };
  picker.onchange();
  return panel;
}
function teamList() {
  return [
    0,
    ...Array.from({ length: +$("opponents").value }, (_, i) => +$("rival" + (i + 1) + "Team").value),
  ];
}
function practiceSelected() {
  return $("opponents").value === "0";
}
function describeRules() {
  const practice = practiceSelected();
  for (const id of ["teamMode", "matchLevel", "objective"]) $(id).closest("label").hidden = practice;
  $("rivalOptions").hidden = practice;
  const fixed = !practice && $("teamMode").value === "fixed";
  const invalid = fixed && teamList().every((team) => team === 0);
  if (invalid) $("rivalOptions").open = true;
  for (let i = 1; i <= 3; i++) $("rival" + i + "Team").parentElement.hidden = !fixed;
  $("replace").disabled = invalid;
  for (let i = 1; i <= 3; i++) $("rival" + i).hidden = i > +$("opponents").value;
  const opening = +$("startingAge").value;
  const race = $("objective").querySelector('[value="Race"]');
  const end = $("finalAge");
  for (const option of end.options) option.disabled = +option.value < opening;
  if (+end.value < opening) end.value = opening;
  race.disabled = opening === +end.value;
  if (race.disabled && $("objective").value === "Race") $("objective").value = "Conquest";
  $("goalHint").textContent = practice
    ? practiceText($("matchStyle").value === "empire") + limitText(+end.value)
    : invalid
    ? "Assign at least one opponent to another team."
    : (fixed ? "Azure · Team 1. " : "") + objectiveText(matchObjective()) + limitText(+end.value) + styleText($("matchStyle").value === "empire");
}
function practiceText(empire) {
  return "Build and explore without opponents or a time limit." +
    (empire ? " Empire Building doubles harvested food and timber on delivery." : "");
}
function matchObjective() {
  if (practiceSelected()) return "Conquest";
  return $("objective").value === "Race" ? { Race: +$("startingAge").value + 1 } : $("objective").value;
}
function objectiveText(goal) {
  if (goal === "Timed") return "Highest epoch at 20 minutes wins. Equal leaders draw.";
  if (goal?.Race) return "First to " + atlas.ages[goal.Race].name + " wins. Simultaneous leaders draw.";
  return "Destroy all enemy founding settlements.";
}
function styleText(empire) {
  return empire
    ? " Empire Building doubles harvested food and timber on delivery for everyone. Rivals favor home defense. Raids can start immediately."
    : "";
}
function limitText(end) {
  return end != null && end < atlas.ages.length - 1
    ? " Advancement stops at " + atlas.ages[end].name + " for everyone."
    : "";
}
function chosenRules() {
  return {
    ...(!practiceSelected() && $("teamMode").value === "fixed" ? { teams: teamList() } : {}),
    objective: matchObjective(),
    ...($("matchStyle").value === "empire" ? { empire: true } : {}),
    ...(+$("finalAge").value < atlas.ages.length - 1 ? { final_age: +$("finalAge").value } : {}),
    rivals: Array.from({ length: +$("opponents").value }, (_, i) => {
      const field = (name) => $("rival" + (i + 1) + name).value;
      return {
        difficulty: Number(field("Difficulty") || $("matchLevel").value),
        pace: field("Pace"),
        crest: +field("Crest"),
      };
    }),
  };
}
$("rivalOptions").append(...[1, 2, 3].map(rivalPanel));
$("matchStyle").onchange = $("finalAge").onchange = $("startingAge").onchange = $("objective").onchange = describeRules;

// A challenge contains only the public setup. Never load a stranger's live save.
function scenarioFields() {
  return [...$("confirm").querySelectorAll("select, input[type=checkbox]")];
}
function scenarioCode() {
  if (!$("mapSeed").value) $("mapSeed").value = crypto.getRandomValues(new Uint32Array(1))[0];
  if ($("replace").disabled || !$("mapSeed").checkValidity()) throw Error("Check the seed and teams.");
  const setup = Object.fromEntries(scenarioFields().map(f=>[f.id,f.type==="checkbox" ? f.checked : f.value]));
  if (practiceSelected()) {
    setup.teamMode = "solo";
    setup.objective = "Conquest";
  }
  return JSON.stringify({flintAndFission:1, seed:+$("mapSeed").value, forces:"5 citizens, 1 settlement per side", setup});
}
function applyScenario(text) {
  if (text.length > 8192) throw Error("Scenario too long.");
  let data;
  try { data=JSON.parse(text); } catch { throw Error("Paste a complete Flint & Fission scenario."); }
  if ((data?.flintAndFission ?? data?.riverbound) !== 1) throw Error("Unsupported Flint & Fission scenario version.");
  const {setup,seed,forces} = data, fields = scenarioFields();
  if (setup && typeof setup==="object" && !("ruinDensity" in setup)) setup.ruinDensity="2";
  if (!Number.isInteger(seed) || seed<0 || seed>4294967295 || forces!=="5 citizens, 1 settlement per side" ||
      !setup || Object.keys(setup).length!==fields.length ||
      fields.some(f=>f.type==="checkbox" ? typeof setup[f.id]!=="boolean" :
        !Array.from(f.options).some(o=>o.value===setup[f.id])) ||
      (+setup.mapSize===0 && +setup.opponents>1) ||
      (!+setup.opponents && setup.objective!=="Conquest") ||
      (+setup.islands && !+setup.ocean) ||
      +setup.startingAge > +setup.finalAge ||
      (setup.objective==="Race" && setup.startingAge===setup.finalAge) ||
      (setup.teamMode==="fixed" && Array.from({length:+setup.opponents},(_,i)=>setup["rival"+(i+1)+"Team"]).every(t=>+t===0)))
    throw Error("Invalid seed, forces or skirmish rules.");
  for (const f of fields) {
    if (f.type==="checkbox") f.checked=setup[f.id];
    else f.value=setup[f.id];
  }
  $("mapSeed").value=seed;
  $("tradition").onchange();
  for (let i=1;i<=3;i++) $("rival"+i+"Crest").onchange();
  describeMap();
}
$("makeScenario").onclick = () => {
  try {
    $("scenario").value = scenarioCode();
    $("scenario").select();
    $("scenarioStatus").textContent = "Copy the selected code. Share it with someone using the same build.";
  } catch (e) { $("scenarioStatus").textContent = e.message; }
};
$("useScenario").onclick = () => {
  try {
    applyScenario($("scenario").value);
    $("scenarioStatus").textContent = "Loaded seed " + $("mapSeed").value + ". Review the setup before starting.";
  } catch (e) { $("scenarioStatus").textContent = e.message; }
};

// Keep help outside the scrolling form so even the last row has room.
function setupSettingHelp() {
  const help = {
    opponents: "Choose how many computer players to face. Pick 0 to practice without rival towns, a time limit or a victory goal.",
    mapSize: "Larger maps take longer to cross. Twin Fords is a fixed river map with two crossings. Choose Small, Medium or Large to customize the terrain.",
    ruinDensity: "Standard places 3 ruins on Twin Fords, 5 on Small, 8 on Medium and 12 on Large. Sparse halves that number. Abundant adds half again. Round up each time. Some ruins have guards, even in practice.",
    matchWeather: "With Dynamic fronts, fog can roll in and hide approaching troops. Choose Clear skies to turn off weather events.",
    visibility: "On an unexplored map, send scouts to see what lies beyond your town. Fully revealed lets you see the whole map from the start.",
    tradition: "Choose a tradition to give each side a specialty and unlock permanent choices in the Iron, Feudal and Steam ages. Choose Shared rules to play without specialties or milestones.",
    matchStyle: "In Standard, a worker carrying 16 food delivers 16. In Empire Building, they deliver 32. Everyone gets this bonus for food and timber. Rivals also focus more on defense.",
    startingAge: "Everyone starts in this age. Pick a later one to try its troops and buildings without researching the earlier ages first.",
    finalAge: "Nobody can advance past this age. Set it to the starting age to keep the whole match in one era.",
    matchLevel: "Relaxed rivals try to recruit every 8 seconds, Normal every 7 and Hard every 6. You can change this for individual rivals below.",
    teamMode: "In Free-for-all, everyone fights alone. In Fixed teams, assign allies under Customize rivals. You’re on Team 1.",
    objective: "In Conquest, destroy every enemy’s founding settlement. Win the race by reaching the next age first. In the timed challenge, reach the highest age by 20 minutes.",
    mapSeed: "Leave this blank for a random map. To play the same layout again, reuse the number and keep the map settings and player count the same.",
    Team: "Choose Team 1 to make this player your ally. Give rivals the same team number to make them allies.",
    Difficulty: "Match default uses the difficulty above. Override it to change how often this player tries to recruit troops. Relaxed is every 8 seconds, Normal 7 and Hard 6.",
    Pace: "How often this rival can send idle troops on a raid. Measured allows a new order every 16 seconds, Standard every 8 and Relentless every 4.",
    Crest: "Pick the symbol that identifies this player. It has no effect on their troops.",
    mountains: "Mountains block travel. Scattered peaks leave gaps. Ranges force troops to take longer routes around them.",
    ocean: "Add open water along the edge of the map. Deep coast adds a wider strip of water than Coast. Choosing None removes islands too.",
    islands: "Add islands linked to the mainland by narrow strips of land. Choosing islands also adds a coast.",
    trees: "Sparse woods leave more room to move. Dense woods give you more timber but block more paths.",
    sand: "Grassland keeps the ground green. Dunes add patches of sand and Desert covers more ground with sand.",
    lakes: "Choose Few for more direct routes. With Many, troops have to take more detours around the water.",
    floodplains: "Farms yield 8 extra food per trip. Floods halve the harvest unless you adopt Irrigation. A stone levee protects people, but crops still flood.",
    swamps: "Heavy troops slow down off the wooden paths. Leave a citizen idle here to heal people in the marsh.",
    volcanoes: "Mine rich deposits near a volcano. Move workers away when the ashfall warning appears.",
    tundra: "Cold cuts farm deliveries in half. A nearby house protects your people but uses timber and food.",
    plateaus: "High ground lets troops see farther. Guard the ramps to block the way up.",
    caves: "Survey both entrances to open a shortcut through the cave.",
  };
  for (const [id, message] of Object.entries(help)) {
    japaneseLabels[message] = japaneseHelp[id];
    if (languagePicker.value === "ja") dictionary.set(message, japaneseHelp[id]);
  }
  let current, anchor, anchorTop;
  function hide() {
    if (current) current.hidden = true;
    current = null;
  }
  for (const label of $("confirm").querySelectorAll("label")) {
    const field = label.control;
    const message = help[field.id.replace(/^rival[1-3]/, "")];
    if (!message) continue;
    const text = [...label.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
    const title = document.createElement("span");
    title.className = "settingTitle";
    text.replaceWith(title);
    title.append(text);
    const tip = document.createElement("div");
    tip.className = "settingTip";
    tip.id = field.id + "Help";
    tip.hidden = true;
    tip.setAttribute("role", "tooltip");
    tip.textContent = message;
    document.body.append(tip);
    const prior = field.getAttribute("aria-describedby");
    field.setAttribute("aria-describedby", prior ? prior + " " + tip.id : tip.id);

    function show() {
      hide();
      current = tip;
      tip.hidden = false;
      const box = title.getBoundingClientRect();
      anchor = title;
      anchorTop = box.top;
      tip.style.left = Math.max(8, Math.min(box.left, innerWidth - tip.offsetWidth - 8)) + "px";
      tip.style.top = (box.top >= tip.offsetHeight + 8 ? box.top - tip.offsetHeight : box.bottom) + "px";
    }
    title.onpointerenter = e => { if (e.pointerType === "mouse") show(); };
    title.onpointerleave = e => {
      if (e.pointerType === "mouse" && current === tip && e.relatedTarget !== tip) hide();
    };
    tip.onpointerleave = e => { if (e.relatedTarget !== title && current === tip) hide(); };
    title.onclick = e => {
      e.preventDefault();
      show();
    };
    field.addEventListener("focus", () => {
      if (field.matches(":focus-visible")) {
        field.scrollIntoView({block: "nearest"});
        show();
      }
    });
    field.addEventListener("blur", () => { if (current === tip) hide(); });
    field.addEventListener("change", hide);
  }
  document.addEventListener("pointerdown", hide, true);
  document.addEventListener("keydown", e => {
    if (current && e.key === "Escape") {
      hide();
      e.stopPropagation();
    }
  }, true);
  $("confirm").addEventListener("submit", hide);
  $("confirm").addEventListener("scroll", () => {
    // Tab can queue a scroll event before the new bubble is drawn.
    if (current && anchor.getBoundingClientRect().top !== anchorTop) hide();
  });
  window.addEventListener("resize", hide);
}
setupSettingHelp();

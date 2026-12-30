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

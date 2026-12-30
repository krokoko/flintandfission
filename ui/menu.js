let inMenu = true;
function panel(name) {
  for (const id of ["home", "settings", "confirm"]) $(id).hidden = id !== name;
}
function openMenu() {
  hideUpgradeTip();
  saveMatch();
  inMenu = true;
  stopCamera();
  $("battle").inert = true;
  $("landing").hidden = false;
  refreshResume();
  panel("home");
}
function enter(fresh) {
  live = true;
  if (fresh) reset();
  last = undefined;
  inMenu = false;
  $("battle").inert = false;
  $("landing").hidden = true;
}
function setupBattle() {
  $("matchLevel").value = $("difficulty").value;
  $("mapSeed").value = "";
  $("replaceNotice").hidden = !started || !!state.result;
  panel("confirm");
  describeMap();
}
function describeMap() {
  const size = Number($("mapSize").value);
  $("terrainOptions").hidden = !size;
  const opponents = $("opponents");
  for (const option of opponents.options) option.disabled = !size && +option.value > 1;
  if (!size && +opponents.value > 1) opponents.value = "1";
  $("summary").textContent =
    [
      "2,880 × 1,320 · Classic river and crossings",
      "2,880 × 1,320 · Random frontier",
      "5,760 × 2,640 · Random frontier",
      "10,080 × 4,620 · Random frontier",
    ][size] +
    (size && +$("ocean").value ? " · +" + [0, 420, 720][+$("ocean").value] + " coast" : "") +
    (practiceSelected()
      ? " · Practice"
      : $("teamMode").value === "fixed"
      ? " · Fixed teams"
      : +$("opponents").value > 1
        ? " · Free-for-all · Rivals fight each other too"
        : " · Duel");
  describeRules();
}
$("opponents").onchange = describeMap;
$("mapSize").onchange = describeMap;
$("ocean").onchange = () => {
  if (!+$("ocean").value) $("islands").value = "0";
  describeMap();
};
$("islands").onchange = () => {
  if (+$("islands").value && !+$("ocean").value) $("ocean").value = "1";
  describeMap();
};
$("new").onclick = setupBattle;
$("confirm").onsubmit = (e) => {
  e.preventDefault();
  if (!$("replace").disabled) enter(true);
};
$("loadGame").onclick = () => {
  settingsTab("saves");
  panel("settings");
};
$("resume").onclick = resumeLatest;
$("menu").onclick = openMenu;
$("manual").onclick = () => window.open("../docs/flint-and-fission.html", "_blank", "noopener");
$("options").onclick = () => {
  settingsTab("gameplay");
  panel("settings");
};
$("cancel").onclick = $("back").onclick = () => panel("home");
for (const id of [
  "difficulty",
  "speed",
  "sensitivity",
  "panSpeed",
  "edgeScroll",
  "routes",
  "weatherEffects",
]) {
  const input = $(id),
    key = "riverbound." + id;
  try {
    let saved = localStorage.getItem(key);
    if (input.type === "checkbox") input.checked = saved !== "false";
    else if ([...input.options].some((o) => o.value === saved)) input.value = saved;
  } catch {}
  input.onchange = () => {
    try {
      localStorage.setItem(key, input.type === "checkbox" ? input.checked : input.value);
    } catch {}
  };
}

// The quick controls and Settings share one persisted simulation speed.
const rates = document.querySelectorAll("#rates button");
function showRate() {
  const speed = $("speed").value;
  for (const button of rates) button.setAttribute("aria-pressed", String(button.dataset.rate === speed));
  $("customRate").hidden = !!$("rates").querySelector('[aria-pressed="true"]');
  $("customRate").textContent = speed + "×";
}
for (const button of rates)
  button.onclick = () => {
    $("speed").value = button.dataset.rate;
    $("speed").dispatchEvent(new Event("change"));
  };
$("speed").addEventListener("change", showRate);
showRate();

function settingsTab(section) {
  for (const name of ["gameplay", "audio", "controls", "saves"]) {
    $(name==="audio"?"audioPanel":name).hidden = name !== section;
    $(name + "Tab").setAttribute("aria-pressed", String(name === section));
  }
  if (section === "saves") showSlots();
}
for (const name of ["gameplay", "audio", "controls", "saves"]) $(name + "Tab").onclick = () => settingsTab(name);

function cap(key) {
  const parts = {
    Left: "M3 13V10Q3 3 10 3V13Z",
    Right: "M12 3Q19 3 19 10V13H12Z",
    Middle: "M9 6H13V14H9Z",
    Wheel: "M9 6H13V14H9Z",
  };
  if (!parts[key]) return "<kbd>" + key + "</kbd>";
  return `<svg role="img" aria-label="${key} mouse" width="22" height="29" viewBox="0 0 22 29">
    <title>${key === "Wheel" ? "Scroll wheel" : key + " mouse button"}</title>
    <rect x="2" y="2" width="18" height="25" rx="8" fill="#253e47" stroke="#d5ccab" stroke-width="1.5"/>
    <path d="${parts[key]}" fill="#ffdc88"/><path d="M11 2V6M2 14H20" stroke="#a69265"/>
    <rect x="9" y="6" width="4" height="8" rx="2" fill="${key === "Wheel" ? "#ffdc88" : "#122733"}" stroke="#b7b49a"/>
  </svg>`;
}
for (const [title, rows] of [
  [
    "Army",
    [
      ["Select or inspect", "Left"],
      ["Tower range", "Left"],
      ["Toggle citizen or unit", "Shift", "Left"],
      ["Box select / add", "Shift", "Left", "Drag"],
      ["Select army", "A"],
      ["Next idle citizen", "."],
      ["Shelter / return", "G", "/", "X"],
      ["Depot / market", "L", "/", "Y"],
      ["Move or attack", "Right"],
      ["Gather or join site", "Right"],
    ],
  ],
  [
    "Settlement",
    [
      ["Select all citizens", "Z"],
      ["Select settlement", "J"],
      ["House / Settlement", "H", "/", "V"],
      ["Barracks / Farm", "B", "/", "F"],
      ["Temple / Tower", "M", "/", "T"],
      ["Cycle building lists", "Tab"],
      ["River buildings", "Shift", "F", "G", "P", "A"],
      ["Workshop / Engineer", "W", "/", "9"],
      ["New epoch buildings", "Shift", "Letter"],
      ["Recruit at epoch building", "1", "/", "2"],
      ["Teaching site", "Shift", "Z"],
      ["Fund unit research", "U"],
      ["Cancel work", "−"],
      ["Hall of Heroes", "Shift", "Y"],
      ["War / Research hero", "1", "/", "2"],
      ["Cast selected hero’s power", "V"],
      ["Bronze Infirmary", "Shift", "I"],
      ["Bronze Drill Yard", "Shift", "D"],
      ["Bow Crew / Raider / Medic", "B", "/", "L", "/", "M"],
      ["Guard / Ram Crew", "S", "/", "R"],
      ["Retrain Clubman near Yard", "U"],
      ["Drag Wall / Cut Gate", "2", "/", "3"],
      ["Demolish selected structure", "Delete"],
      ["Retrofit / Cancel site", "0", "/", "-"],
      ["Repair / Rally", "Right"],
      ["Lodge / Confirm", "6", "/", "8"],
      ["Clear rally", "/"],
      ["Citizen / Scout", "C", "/", "D"],
      ["Clubman", "N"],
      ["Rock Thrower", "R"],
      ["Priest / Prophet", "I", "/", "K"],
      ["Upgrade / Advance", "U", "/", "E"],
    ],
  ],
  [
    "Camera",
    [
      ["Pan", "←", "↑", "↓", "→"],
      ["Pan", "Middle", "Drag"],
      ["Pan", "Left", "Drag"],
      ["Move cursor to screen edge"],
      ["Zoom", "Wheel"],
      ["Drag minimap", "Left", "Drag"],
      ["Zoom buttons", "−", "/", "+"],
      ["Reset view", "Fit"],
    ],
  ],
  [
    "Battle",
    [
      ["Attack-move / Patrol / Escort", "F", "/", "T", "/", "E", "Right"],
      ["Hold / Retreat", "H", "/", "R"],
      ["Queue waypoint", "Shift", "Right"],
      ["Assign / recall army group", "Ctrl", "1–9", "/", "1–9"],
      ["Visit hero events", "Y"],
      ["Pause or resume", "P"],
      ["Clear or cancel", "Esc"],
      ["Menu when clear", "Esc"],
      ["Resume from menu", "Esc"],
    ],
  ],
]) {
  const section = document.createElement("section");
  section.innerHTML =
    "<h3>" +
    title +
    "</h3>" +
    rows
      .map(
        ([action, ...keys]) =>
          '<div class="binding">' +
          action +
          "<div>" +
          keys.map((k) => (k === "Drag" || k === "/" ? k : cap(k))).join(" ") +
          "</div></div>",
      )
      .join("");
  $("controls").append(section);
}

$("teamMode").onchange = () => {
  if ($("teamMode").value === "fixed") {
    $("rivalOptions").open = true;
  }
  describeMap();
};

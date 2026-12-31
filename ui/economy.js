// Economy views read Rust snapshots. Orders are always checked by the simulation.
const supplies = ["Food", "Timber", "Stone", "Ore", "Coin"];
const mineralColors = { stone: "#d2dae0", ore: "#f08751", gold: "#ffcf48" };
const ledgerRows = supplies.map((name, i) => {
  const row = $("accounts").insertRow();
  for (const text of [name, 0, 0, 0]) row.insertCell().textContent = text;
  if (i < 4) {
    const tradeRow = $("exchange").insertRow();
    tradeRow.insertCell().textContent = name;
    for (const buy of [false, true]) {
      const button = document.createElement("button");
      button.textContent = buy ? "Buy 16" : "Sell 16";
      button.onclick = () => {
        if (paused || !sim.trade(selected, i, buy)) return;
        started = true;
        read();
      };
      tradeRow.insertCell().append(button);
    }
  }
  return row;
});
function toggleLedger(open) {
  $("ledger").hidden = !open;
  $("ledgerButton").setAttribute("aria-expanded", String(open));
  if (open) {
    toggleStudy(false);
    togglePower(false);
  }
}
$("ledgerButton").onclick = () => toggleLedger($("ledger").hidden);
let lastCrew = [], crewGame;
function crewOrder(preview) {
  if (paused || state.result) return;
  const index = $("crewSupply").selectedIndex, reserve = +$("foodFloor").value;
  const report = $("crewReport");
  if (index && state.stocks[0] < reserve) {
    report.textContent = "Below food reserve · Gather food first";
    return;
  }
  const api = preview ? stage({version:saveVersion, game:output(sim,sim.save())}) : sim;
  const sent = api.dispatch_idle(index, +$("crewLimit").value, +$("crewStore").value, reserve);
  if (!sent) {
    report.textContent = state.idle.length ? "No eligible citizen has a visible, reachable deposit within 340" : "No idle citizens";
    return;
  }
  const crew = snapshotOf(api).workers.filter(w => !w.side && state.idle.includes(w.id) && w.gathering);
  report.textContent = (preview ? "Would send " : "Sent ") + crew.map(w => "#" + w.id).join(", ") + " · " + supplies[index];
  if (!preview) {
    lastCrew = crew.map(w => [w.id,w.order]);
    started = true;
    read();
  }
}
$("sendCrew").onclick = () => crewOrder(false);
$("previewCrew").onclick = () => crewOrder(true);
$("recallCrew").onclick = () => {
  if (paused || state.result || crewGame !== sim) return;
  input(sim, JSON.stringify(lastCrew));
  const count = sim.recall_crew();
  lastCrew = [];
  $("crewReport").textContent = count + " recalled · Loaded citizens finish delivery";
  read();
};
function crewPanel(g) {
  const store = $("crewStore");
  if (crewGame !== sim) {
    crewGame = sim;
    lastCrew = [];
    store.value = "0";
    $("crewReport").textContent = "One order · Visible deposits within 340";
  }
  const stores = g.sites.filter(b => !b.side && ["v","l"].includes(b.kind) && b.work === 100 && !b.offline);
  const key = stores.map(b => b.id).join(",");
  if (store.dataset.list !== key) {
    const old = store.value;
    store.replaceChildren(new Option("Nearest deposit","0"),...stores.map(b =>
      new Option((b.kind === "l" ? "Depot" : "Settlement") + " #" + b.id + " · " + b.x + ", " + b.y,b.id)));
    store.dataset.list = key;
    if (stores.some(b=>b.id === +old)) store.value = old;
  }
  $("recallCrew").disabled = !lastCrew.some(([id,order]) =>
    g.workers.some(w=>w.id===id && w.order===order && w.gathering));
}
function passagePanel(g) {
  const p = g.info.passage, rival = p?.rival;
  const label = rival ? factionNames[rival] + " · " + time(p.until - g.time) : "";
  const ledger = $("ledgerButton");
  ledger.title = "Economy";
  if (rival) {
    ledger.dataset.pact = "⚑ " + time(p.until - g.time);
    ledger.title += " · Safe passage with " + label;
  } else delete ledger.dataset.pact;
  const options = $("passageOptions");
  options.closest("details").hidden = g.hp.length === 1;
  const key = [rival,p?.used,p?.broken,g.info.truceMask,...g.hp.map(h=>h>0)].join("/");
  if (options.dataset.key === key) return;
  options.dataset.key = key;
  options.replaceChildren();
  if (p?.broken) {
    options.textContent = "You broke a pact. No further agreements.";
    return;
  }
  for (let side=1; side<g.hp.length; side++) {
    if (rival ? side !== rival : g.hp[side]<=0 || ((g.info.truceMask | p?.used) & (1<<side))) continue;
    const button = document.createElement("button");
    button.textContent = (rival ? "Break pact with " : "Safe passage with ") + factionNames[side];
    button.onclick = () => {
      if (paused || state.result || !sim.safe_passage(rival ? 0 : side)) return;
      started = true;
      read();
    };
    options.append(button);
  }
  if (!options.childElementCount) options.textContent = "No eligible rivals";
}
function nextIdle() {
  const ids = state.idle;
  if (!ids.length) {
    hint("No idle citizens");
    return;
  }
  selectSquads([ids[(ids.indexOf(selected) + 1) % ids.length]]);
  const w = inspect();
  zoom = Math.max(zoom, (1.7 * W) / 2880);
  cancelTravel();
  cx = w.x;
  cy = w.y;
  camera();
}
function staffOrder(shelter) {
  if (paused || state.result) return;
  const u = inspect();
  const ids =
    u?.kind === "v" && !u.side ? state.workers.filter((w) => w.refuge === u.id).map((w) => w.id) : group;
  input(sim, JSON.stringify(ids));
  const count = sim.staff(shelter);
  if (!count) {
    hint(shelter ? "Select citizens with a reachable settlement" : "No previous job is available");
    return;
  }
  placing = false;
  started = true;
  hint(count + " · " + (shelter ? "Seeking shelter" : "Released or returning to work"));
  read();
}
$("idleButton").onclick = nextIdle;
$("shelter").onclick = () => staffOrder(true);
$("resumeWork").onclick = () => staffOrder(false);
function charterEffect(loads) {
  return loads.map((amount, i) => {
    if (!amount) return "";
    return (amount > 0 ? "+" : "−") + Math.abs(amount) + " " + supplies[i].toLowerCase();
  }).filter(Boolean).join(", ") + " per worker trip, within carrying limits.";
}
function charterPanel(g) {
  const c = g.info.charter, pick = $("charterPick");
  const open = c?.available && !g.result;
  const panel = $("charter");
  const key = [open, c?.chosen, c?.ore, pick.selectedIndex, paused].join("/");
  if (panel.dataset.key === key) return;
  panel.dataset.key = key;
  panel.hidden = !open && c?.chosen == null;
  if (panel.hidden) return;
  $("charterOffer").hidden = !open;
  const index = c.chosen ?? pick.selectedIndex;
  const {name, loads, ore} = atlas.charters[index];
  const effect = charterEffect(loads);
  if (!open) {
    $("charterHistory").textContent = name + " · " + effect +
      (ore ? " Unlocked by receiving " + ore + " ore." : "");
    return;
  }
  const gated = atlas.charters.find(choice => choice.ore);
  $("charterHistory").textContent = c.ore < gated.ore
    ? gated.name + " unlocks after receiving ore · " + c.ore + "/" + gated.ore
    : gated.name + " unlocked · Received at least " + gated.ore + " ore";
  $("charterPreview").textContent = effect;
  $("charterAdopt").textContent = paused ? "Resume to adopt" : "Adopt " + name;
  $("charterAdopt").disabled = paused || c.ore < ore;
}
$("charterPick").onchange = () => charterPanel(state);
$("charterAdopt").onclick = () => {
  if (paused || !sim.choose_charter($("charterPick").selectedIndex)) return;
  started = true;
  read();
};
function civicTerms([cost, duration, interval]) {
  return cost + " timber · " + duration + "s active · " + interval + "s between starts";
}
function civicPreview() {
  const civic = state.info.civic;
  const choice = civic.choices[$("civicPick").value];
  const canvas = $("civicModel");
  $("civicChoose").disabled = !choice || paused || civic.wait;
  if (!choice) {
    canvas.hidden = true;
    $("civicPreview").textContent = "Preview a reform before adopting it. Your current cycle keeps its timing.";
    $("civicChoose").textContent = "Choose a reform";
    return;
  }
  const [name, effect, terms, hall] = choice;
  canvas.hidden = !hall;
  if (hall) {
    const mesh = new Mesh(), brush = canvas.getContext("2d");
    mesh.place(0, 0, -.53);
    landmark(mesh, hall, state.ages[0], pigment(teams[0]));
    brush.resetTransform();
    brush.clearRect(0, 0, canvas.width, canvas.height);
    brush.translate(117, 105);
    brush.scale(3, 3);
    mesh.paint(brush);
  }
  $("civicPreview").textContent = (effect || "Future activations") + " · " + civicTerms(terms);
  $("civicChoose").textContent = paused ? "Resume to adopt" :
    civic.wait ? "Available next second" : "Adopt " + name;
}
$("civicPick").onchange = civicPreview;
function civicOrder(action) {
  if (paused || state.result || !action()) return;
  started = true;
  read();
}
$("civicChoose").onclick = () => {
  const value = $("civicPick").value;
  if (value !== "") civicOrder(() => sim.choose_civic(state.info.civic.stage, Number(value)));
};
$("civicUse").onclick = () => civicOrder(() => sim.activate_civic());
function resetCivicPanel() {
  $("ledger").scrollTop = 0;
  $("civicTimeline").open = false;
  $("civicPick").selectedIndex = 0;
  $("charterPick").selectedIndex = 0;
  delete $("civic").dataset.key;
  delete $("charter").dataset.key;
}
function civicPanel(g) {
  const c = g.info.civic, panel = $("civic");
  panel.hidden = !c;
  $("ledgerButton").toggleAttribute("data-charter",
    !!(!g.result && (c?.stage || g.info.charter?.available)));
  if (!c) return;
  const key = JSON.stringify([c, paused, g.result, g.info.rules?.final_age, g.ages[0]]);
  if (panel.dataset.key === key) return;
  panel.dataset.key = key;
  const [active, cooldown] = c.clock;
  const canPick = c.stage && !g.result;
  $("civicOffer").hidden = !canPick;
  if (canPick) {
    const pick = $("civicPick");
    const title = c.stage === 5 ? "Feudal landmark" : "Steam reform";
    $("civicTitle").textContent = title;
    $("civicLand").textContent = c.stage === 5
      ? c.geography + " · " + c.transport + " available"
      : "Choose how to run your landmark.";
    const names = c.choices.map(([name]) => name);
    if (pick.dataset.names !== names.join("/")) {
      const options = names.map((name, i) => new Option(name, i));
      // A second click after adopting a landmark must not also pick a reform.
      if (c.stage === 8) options.unshift(new Option("Select a reform…", ""));
      pick.replaceChildren(...options);
      pick.dataset.names = names.join("/");
    }
    civicPreview();
  }
  $("civicPower").hidden = !c.effect;
  if (c.effect) {
    $("civicName").textContent = c.history.slice(2).map(([,name]) => name).join(" · ");
    const next = cooldown ? " · Next activation · " : " · ";
    $("civicEffect").textContent = c.effect + next + civicTerms(c.terms);
    $("civicUse").disabled = !!(paused || g.result || cooldown || !c.affordable);
    $("civicUse").textContent = cooldown ? "Ready in " + cooldown + "s" :
      !c.affordable ? "Gather timber" : paused ? "Resume to activate" : "Activate";
    $("civicStatus").textContent = (active ? "Active · " + active + "s left · " : "") +
      "Uses " + c.uses;
  }
  const events = $("civicEvents"), history = JSON.stringify([c.history, c.geography]);
  if (events.dataset.history !== history) {
    events.dataset.history = history;
    events.replaceChildren(...c.history.map(([at, name], i) => {
      const li = document.createElement("li"), stamp = document.createElement("time");
      stamp.textContent = at == null ? "Earlier save" : time(at);
      const ore = atlas.charters.find(choice => choice.name === name)?.ore;
      const reason = ore ? " · Received " + ore + " ore" :
        i === 2 && name === c.transport ? " · " + c.geography : "";
      li.append(stamp, " · " + ["Founding","Iron","Feudal","Steam"][i] + " · " + name + reason);
      return li;
    }));
  }
  const next = [0, 3, 5, 8][c.history.length];
  $("civicNext").textContent = next > g.info.rules?.final_age ? "No more milestones in this match" :
    ["", "Iron · Choose a charter", "Feudal · Build a landmark",
      "Steam · Choose a reform", "All milestones reached"][c.history.length];
}
function economyPanel(g) {
  civicPanel(g);
  charterPanel(g);
  crewPanel(g);
  const founding = atlas.heritages[g.info.heritages?.[0]];
  const report = $("heritageReport");
  report.hidden = !founding;
  if (founding) {
    const text = founding.join(" · ");
    if (report.textContent !== text) report.textContent = text;
  }
  updatePower(g.info.energy);
  passagePanel(g);
  const year = g.info.foodYear;
  const harvest = year.berries > 0 ? "Ripe berries · +4 per trip" :
    year.berries < 0 ? "Sparse berries · −4 per trip" : "Normal berry harvest";
  const outlook = year.season === "Autumn" ? "Deer move to winter grazing" :
    year.season === "Winter" ? "Deer return before spring" :
    year.seed ? "Spring sowing · +60 per plot, +120 near towns" : "Save seed to renew plots in spring";
  $("foodYear").textContent = year.season + " · " + year.remaining + "s left · " + harvest + " · " + outlook;
  if (year.season === "Winter" && g.ages[0] < 2)
    $("foodYear").textContent += " · Wolves cost lone hunters 1 HP and half a load. Hunt in pairs or station a scout or fighter within 95.";
  if (year.flint) $("foodYear").textContent += " · Flint tools +4 deer and timber";
  for (const [i, id] of ["food", "timber", "stone", "ore", "coin"].entries()) {
    const amount = g.godmode ? "∞" : g.stocks[i];
    $(id).textContent = amount;
    $(id).parentElement.title =
      g.pending[i] + " in transit · " + g.income[i] + " delivered in the last minute";
    if (i < 2 && g.info.rules?.empire)
      $(id).parentElement.title += "\nEmpire Building · Each harvested load earns its base amount again on delivery.";
    if (id === "food") $(id).parentElement.title += "\n" + $("foodYear").textContent;
    if (id === "timber" && !g.godmode && amount < 20 && g.stocks[0] < 20) {
      $(id).parentElement.title +=
        "\nEmergency timber: if both home woods are empty and you have no farm or coppice, keep an idle citizen near a settlement. After a minute without timber deliveries, they can reclaim up to 20 timber in total stock.";
    }
    const cells = ledgerRows[i].cells;
    [amount, g.pending[i], g.income[i]].forEach((n, j) => (cells[j + 1].textContent = n));
  }
  $("idleCount").textContent = g.idle.length;
  $("idleButton").classList.toggle("available", !!g.idle.length);
  const u = inspect();
  $("reserved").textContent =
    "Training queues · " + g.reserved[0] + " food · " + g.reserved[1] + " timber reserved";
  const market = u && !u.side && u.kind === "y" && u.work === 100 && !u.offline;
  $("sale").textContent = u?.improved ? "Earn 8" : "Earn 6";
  const info = $("engineering");
  info.hidden = !u?.site || !!u.side || (!u.upgrade && !u.offline);
  info.textContent = u?.offline
    ? "Upgrading · " + (u.offline / 10).toFixed(1) + "s · Send engineers to speed up work"
    : u?.upgrade || "";
  if (u?.kind === "I" && u.upgrade && !u.offline && !u.side) {
    const next = JSON.parse(output(sim, sim.upgrade_preview(u.id, 48)));
    if (next) info.textContent = next.name + " · " + next.benefit + " · " + next.seconds + "s offline";
  }
  if (u?.kind === "w" && u.upgrade) info.textContent += " · Co-op adds 5 beds without pollution";
  if (u?.kind === "G" && !u.side && u.work === 100) {
    info.hidden = false;
    info.textContent =
      "Pollution " +
      g.pollution +
      " · " +
      (g.waterWarning
        ? "Half catch in " + g.waterWarning + "s"
        : g.pollution >= 6
          ? "Fish catch halved"
          : "Full catch") +
      " · " +
      info.textContent;
  }
  $("trading").hidden = !market;
  if (market)
    Array.from($("exchange").rows).forEach((row, i) => {
      const [sell, buy] = row.querySelectorAll("button");
      sell.disabled = paused || g.stocks[i] < 16;
      buy.disabled = paused || g.stocks[4] < 10;
    });
  const workers = g.workers.filter((w) => !w.side && group.includes(w.id));
  const guests = u?.kind === "v" && !u.side ? g.workers.filter((w) => w.refuge === u.id).length : 0;
  $("shelf").hidden = u?.kind !== "c";
  if ($("shelf").options.length !== availableShelves())
    $("shelf").replaceChildren(
      ...catalogNames.slice(0, availableShelves()).map((name, i) => new Option(name, i)),
    );
  $("shelf").value = String(palette);
  $("staff").hidden = (!guests && !workers.length) || !!placing;
  $("shelter").hidden = !!guests;
  $("shelter").disabled = paused || workers.every((w) => w.refuge);
  $("resumeWork").disabled = paused;
  $("resumeWork").textContent = guests ? "Release " + guests + " · X" : "Return to work · X";
}
function mineralDeposit(x, y, kind) {
  at(x, y, 1, () => {
    for (const [dx, dy, size] of [
      [-13, -10, 1],
      [7, -14, 1.25],
      [18, 0, 0.8],
      [-5, 1, 1.18],
    ]) {
      stone(dx, dy, size);
      poly(mineralColors[kind], dx - 10, dy - 9, dx - 3, dy - 14, dx + 3, dy - 11, dx - 1, dy - 7);
    }
    line("#553522", 4, -21, 1, -21, -35, 19, -35, 19, 1);
    for (const i of [-1, 1]) line("#b58347", 3, i * 20, -20, i * 6, -35);
    line(mineralColors[kind], 5, -8, -34, 6, -34);
  });
}

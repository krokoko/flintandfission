// The simulation releases other nations' ledgers only after play has stopped.
function resultLabel(g) {
  return g.hp.length === 1 && g.result === "Surrendered" ? "Practice ended" : g.result;
}
function showScore(g, goal) {
  const { sides, ages, since } = JSON.parse(output(sim, sim.report()));
  const timeline = [];
  const rows = sides
    .map(({ record: r, age, godmode, doctrine, history }, i) => {
      function log(t, event) {
        if (t != null) timeline.push({ t, i, event });
      }
      for (const [t, a] of r.epochs) log(t, ages[a]);
      for (const [t, event] of history) log(t, event);
      const tradition = atlas.heritages[g.info.heritages?.[i]]?.[0];
      const earlier = history.filter(([t]) => t == null).map(([, name]) => name + " (earlier save)");
      const identity = [tradition, ...earlier].filter(Boolean).map(name => "<br>" + name).join("");
      log(r.siege, "Founding settlement attacked");
      log(r.first_loss, "First casualty");
      log(r.fall, "Founding settlement fell");
      for (const choice of [r.discovery, r.school]) if (choice) log(...choice);
      return `<tr><th style="border-left:3px solid ${teams[i]}">${factionLabel(i)}${identity}${godmode ? " · Godmode" : ""}${doctrine ? `<br><small class="doctrine">${doctrine}</small>` : ""}</th><td>${age}</td><td>${
        [r.discovery, r.school]
          .filter(Boolean)
          .map((c) => c[1])
          .join(" · ") || "—"
      }</td><td>${r.citizens}</td><td>${r.troops}</td><td>${r.buildings}</td></tr>`;
    })
    .join("");
  timeline.sort((a, b) => a.t - b.t);
  const dialog = $("dialog");
  dialog.innerHTML = `<small>${g.hp.length === 1 ? "Practice" : "Skirmish"} · ${time(g.time)}${since ? " · Records from " + time(since) : ""}</small>
 <h2>${resultLabel(g)}</h2><p>${(g.hp.length === 1 ? practiceText(g.info.rules?.empire) : objectiveText(goal) + styleText(g.info.rules?.empire)) + limitText(g.info.rules?.final_age)}</p>
 <div class="reportBody">
 <h3>Battle losses</h3>
 <table><thead><tr><th>Nation</th><th>Final epoch</th><th>Discoveries</th><th>Citizens</th><th>Units</th><th>Buildings</th></tr></thead><tbody>${rows}</tbody></table>
 <h3><label>Resource flows <select id="ledgerSide">${sides.map((_, i) => `<option value="${i}">${factionLabel(i)}</option>`).join("")}</select></label></h3>
 <table><thead><tr><th>Stores</th><th>Food</th><th>Timber</th><th>Stone</th><th>Ore</th><th>Coin</th></tr></thead><tbody id="flows"></tbody></table>
 <h3>Turning points</h3>
 <ol>${timeline.map(({ t, i, event }) => `<li><time>${time(t)}</time> ${factionLabel(i)} · ${event}</li>`).join("")}<li><time>${time(g.time)}</time> ${resultLabel(g)}</li></ol></div>
 <div class="resultActions"><button class="primary">Retry</button><button>New skirmish</button>
 <button id="shareResult" aria-expanded="false" aria-controls="sharePanel">Share</button></div>
 <section id="sharePanel" hidden>
 <textarea id="resultText" aria-label="Match result" rows="2" readonly></textarea>
 <div class="resultActions"><button id="copyResult">Copy result</button>
 <button id="systemShare" hidden>Share via…</button>
 <a id="blueskyResult" target="_blank" rel="noopener noreferrer">Bluesky</a>
 <a id="xResult" target="_blank" rel="noopener noreferrer">X</a>
 <span id="shareStatus" role="status"></span></div></section>`;
  const picker = $("ledgerSide");
  picker.onchange = () => {
    const { record, stock, godmode } = sides[+picker.value];
    $("flows").innerHTML = [
      ["Received", record.credits],
      ["Spent", record.debits],
      ["Remaining", godmode ? stock.map(() => "∞") : stock],
    ]
      .map(([name, values]) => `<tr><th>${name}</th>${values.map((v) => `<td>${v}</td>`).join("")}</tr>`)
      .join("");
  };
  picker.onchange();
  const [retry, fresh] = dialog.querySelectorAll("button");
  prepareResultShare(g,sides[0]);
  retry.onclick = () => reset(true);
  fresh.onclick = () => {
    openMenu();
    setupBattle();
  };
}
$("surrender").onclick = () => {
  if (
    paused &&
    !state.result &&
    confirm(state.hp.length === 1
      ? translated("End practice? The autosave will be removed. Named saves will remain.")
      : "Surrender and end this skirmish? The autosave will be removed. Named saves will remain.") &&
    sim.surrender()
  ) {
    clearCheat();
    paused = false;
    read();
  }
};

// Share only the visible summary. Never include a file URL or save data.
function prepareResultShare(g,player) {
  const panel = $("sharePanel"), button = $("shareResult"), preview = $("resultText");
  const status = $("shareStatus"), system = $("systemShare");
  const text = [ "Flint & Fission", resultLabel(g), player.age, time(g.time),
    ...(player.godmode ? ["Godmode"] : []) ].map(translated).join(" · ");
  preview.value = text;
  $("blueskyResult").href = "https://bsky.app/intent/compose?text=" + encodeURIComponent(text);
  $("xResult").href = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(text);
  button.onclick = () => {
    panel.hidden = !panel.hidden;
    button.setAttribute("aria-expanded",String(!panel.hidden));
    status.textContent = "";
    if (!panel.hidden) panel.scrollIntoView({block:"nearest"});
  };
  $("copyResult").onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = translated("Copied");
    } catch {
      preview.focus();
      preview.select();
      status.textContent = translated("Copy the selected text");
    }
  };
  system.hidden = typeof navigator.share !== "function";
  system.onclick = async () => {
    try {
      await navigator.share({text});
    } catch (error) {
      if (error.name !== "AbortError") status.textContent = translated("Use Copy result");
    }
  };
}

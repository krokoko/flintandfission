// Only numeric allocations and one of two host IDs cross into the simulation.
let advising;
function allocation(raw) {
  const p = JSON.parse(raw);
  if (
    !p ||
    Object.keys(p).sort().join(",") !== "host,speed,stone" ||
    ![2, 4, 6].includes(p.stone) ||
    p.speed !== 20 - (5 * p.stone) / 2 ||
    !["m", "h"].includes(p.host)
  )
    return 0;
  return p.stone | (p.speed << 8) | (p.host.charCodeAt(0) << 16);
}
async function proposalFor(model, evidence, signal) {
  if ((await model?.availability()) !== "available" || signal.aborted) return 0;
  const session = await model.create({ signal });
  try {
    if (signal.aborted) return 0;
    const answer = await session.prompt(
      "Recommend an RTS logistics discipline. Committed deliveries: " +
        JSON.stringify(evidence) +
        ". Return only JSON with stone (2,4,6), scout speed percent speed (15,10,5 respectively), host (m for Study Hall or h for Trail Camp). Example: " +
        '{"stone":4,"speed":10,"host":"m"}',
      { signal },
    );
    return allocation(answer);
  } finally {
    session.destroy();
  }
}
async function consultAdvisor() {
  if (paused || state.result || advising === sim) return;
  const api = sim;
  advising = api;
  drawStudy();
  const controller = new AbortController();
  let timer;
  try {
    const code = await Promise.race([
      proposalFor(
        globalThis.LanguageModel,
        {
          ...studyState.evidence,
          surveyed: studyState.academy.state.surveyed,
          raided: studyState.academy.state.raided,
        },
        controller.signal,
      ).catch(() => 0),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(0), 2500);
      }),
    ]);
    if (
      api === sim &&
      !inMenu &&
      !$("studyPanel").hidden &&
      !$("hallPage").hidden &&
      !studyState.academy.state.proposal
    )
      sendStudy("a", code);
  } finally {
    clearTimeout(timer);
    controller.abort();
    if (advising === api) {
      advising = undefined;
      if (api === sim) drawStudy();
    }
  }
}

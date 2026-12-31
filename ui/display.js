// Only presentation strings cross this boundary. Orders and saves use the original values.
const languagePicker = $("language");
const languageKey = "riverbound.language";
const supportedLanguages = [...languagePicker.options].map((o) => o.value);
const originals = new WeakMap();
let dictionary = new Map();
function initialLanguage() {
  try {
    const saved = localStorage.getItem(languageKey);
    if (supportedLanguages.includes(saved)) return saved;
  } catch {}
  return (
    navigator.languages.map((tag) => tag.split("-")[0]).find((code) => supportedLanguages.includes(code)) ||
    "en"
  );
}
function translated(text) {
  if (!dictionary.size || !text || !/[a-z]/i.test(text)) return text;
  const key = text.trim();
  if (dictionary.has(key)) return text.replace(key, dictionary.get(key));
  if (languagePicker.value === "ja") {
    const advice = key.indexOf(" Choose a charter in Iron");
    if (advice > 0) return translated(key.slice(0, advice)) + translated(key.slice(advice + 1));
  }
  const race = key.match(/^First to (.+) wins\. Simultaneous leaders draw\.$/);
  if (race)
    return dictionary
      .get("First to {age} wins. Simultaneous leaders draw.")
      .replace("{age}", translated(race[1]));
  if (key.startsWith("Azure · Team 1. "))
    return "Azure · " + dictionary.get("Team") + " 1. " + translated(key.slice(16));
  return text
    .split(/( · |\n| \/ | \+ | \()/)
    .map((part) => {
      const label = part.trim();
      if (dictionary.has(label)) return part.replace(label, dictionary.get(label));
      if (languagePicker.value === "ja") {
        if (/^\d+ coins$/.test(label)) return "硬貨" + parseInt(label,10) + "枚";
        if (/^You collected \d+ coins$/.test(label)) return "硬貨" + label.split(" ")[2] + "枚を獲得済み";
        const rate = label.match(/^(Energy production|Demand) (\+?[\d.]+)\/s$/);
        if (rate) return dictionary.get(rate[1]) + " " + rate[2] + "/秒";
        if (/^[\d.]+ energy\/s$/.test(label)) return label.split(" ")[0] + " 電力/秒";
        if (/^\d+s of reserves$/.test(label)) return "蓄電残量はあと" + parseInt(label, 10) + "秒分";
        if (/^Last seen \d+:\d+$/.test(label)) return "最終確認 " + label.slice(10);
        if (/^\d+ timber needed$/.test(label)) return "木材が" + parseInt(label, 10) + "必要です";
        if (/^in \d+s$/.test(label)) return "あと" + label.slice(3, -1) + "秒で発生";
        if (/^\d+s left$/.test(label)) return "残り" + label.slice(0, -6) + "秒";
        if (/^\+\d+ coin$/.test(label)) return "硬貨" + label.slice(0, -5);
      }
      const weather = label.match(/^(.+) in (\d+)s$/);
      if (weather && dictionary.has(weather[1]))
        return dictionary
          .get("{weather} in {seconds}s")
          .replace("{weather}", dictionary.get(weather[1]))
          .replace("{seconds}", weather[2]);
      return part.replace(
        /^(Ⅱ\s+|▶ |✓ |⛶ |⤢ |[0-9]+ )?([^0-9]+?)( [0-9]+)?$/,
        (_, prefix = "", word, suffix = "") => prefix + (dictionary.get(word) || word) + suffix,
      );
    })
    .join("");
}
function localizeNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.data.trim() || node.parentElement?.closest("script,style,[translate=no],kbd")) return;
    const old = originals.get(node);
    if (!old && !/[a-z]/i.test(node.data)) return;
    const source = old?.rendered === node.data ? old.source : node.data;
    const rendered = translated(source);
    originals.set(node, { source, rendered });
    if (node.data !== rendered) node.data = rendered;
  } else if (node.nodeType === Node.ELEMENT_NODE && !node.closest("[translate=no]")) {
    for (const attr of ["title", "aria-label", "placeholder"]) {
      const a = node.getAttributeNode(attr);
      if (!a) continue;
      const old = originals.get(a);
      const source = old?.rendered === a.value ? old.source : a.value;
      const rendered = translated(source);
      originals.set(a, { source, rendered });
      if (a.value !== rendered) a.value = rendered;
    }
  }
}
function localizeTree(root) {
  localizeNode(root);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) localizeNode(walk.currentNode);
}
const languageUpdates = new MutationObserver((records) => {
  for (const r of records) {
    if (r.type === "childList") r.addedNodes.forEach(localizeTree);
    else localizeNode(r.target);
  }
});
function chooseLanguage(code) {
  languageUpdates.disconnect();
  languagePicker.value = code;
  document.documentElement.lang = code === "zh" ? "zh-Hans" : code;
  document.documentElement.dir = code === "ar" ? "rtl" : "ltr";
  const column = supportedLanguages.indexOf(code);
  dictionary = new Map();
  if (column > 0) {
    for (const row of languageRows) dictionary.set(row[0], row[column] || row[0]);
    if (code === "ja") {
      for (const [key, value] of Object.entries(japaneseLabels)) dictionary.set(key, value);
    }
    for (const key of ["Food", "Timber", "Stone", "Ore", "Coin", "Citizens", "Units"])
      dictionary.set(key.toLowerCase(), dictionary.get(key));
    dictionary.set("wood", dictionary.get("Timber"));
  }
  localizeTree(document.body);
  if (code !== "en")
    languageUpdates.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ["title", "aria-label", "placeholder"],
    });
}
languagePicker.onchange = () => {
  chooseLanguage(languagePicker.value);
  try {
    localStorage.setItem(languageKey, languagePicker.value);
  } catch {}
};
let screenNoticeTimer;
function refreshScreen() {
  const active = !!document.fullscreenElement;
  const label = active ? "Exit fullscreen" : "Fullscreen";
  for (const button of document.querySelectorAll("[data-screen]")) {
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(active));
    const icon = active ? "⤢" : "⛶";
    button.textContent = button.id === "homeScreen" ? icon + " " + label : icon;
  }
}
async function toggleScreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    $("screenNotice").hidden = true;
  } catch {
    $("screenNotice").textContent = "Fullscreen unavailable. Use your browser’s fullscreen command.";
    $("screenNotice").hidden = false;
    clearTimeout(screenNoticeTimer);
    screenNoticeTimer = setTimeout(() => ($("screenNotice").hidden = true), 4500);
  }
  refreshScreen();
}
document.addEventListener("fullscreenchange", refreshScreen);
for (const button of document.querySelectorAll("[data-screen]")) button.onclick = toggleScreen;
refreshScreen();
chooseLanguage(initialLanguage());

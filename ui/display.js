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

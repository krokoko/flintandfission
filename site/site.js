if (location.hostname === "www.flintandfission.com") {
  const canonical = new URL(location.href);
  canonical.hostname = "flintandfission.com";
  location.replace(canonical);
}

const epochs = /* epochs */ [];
const el = (id) => document.getElementById(id);
const selector = el("epoch");
epochs.forEach(({ name }, i) => selector.add(new Option(name, i)));
function show(i) {
  selector.value = String(i);
  const age = epochs[i];
  el("later").src = "/lane-" + i + ".webp";
  el("later").alt = age.name + " settlement along the road";
  el("count").textContent = "Epoch " + String(i + 1).padStart(2, "0") + " / 14";
  el("name").textContent = age.name;
  el("period").textContent = age.period;
  el("detail").textContent = age.context + ".";
  el("prev").disabled = i === 0;
  el("next").disabled = i === epochs.length - 1;
  el("split").disabled = !i;
  el("split").parentElement.classList.toggle("first", !i);
}
el("prev").onclick = () => show(+selector.value - 1);
el("next").onclick = () => show(+selector.value + 1);
selector.onchange = () => show(+selector.value);
el("split").oninput = (e) =>
  e.target.parentElement.style.setProperty("--cut", e.target.value + "%");
show(13);

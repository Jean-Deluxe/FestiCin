const nav = document.querySelector("#poles");
if (!nav.children.length)
  await new Promise((ok) =>
    new MutationObserver((m, o) => {
      o.disconnect();
      ok();
    }).observe(nav, { childList: true }),
  );
const solo = {};
document
  .querySelectorAll(".cluster")
  .forEach((el) => (solo[el.__data__.code] = el.__data__.items.length));
const codes = {
  "Court métrage": "C",
  Documentaire: "D",
  "Fiction longue": "F",
  Animation: "A",
};
const info = [...nav.children]
  .map((b) => {
    const [name, n, pct] = b.textContent.split(" · ");
    return { name, n: +n, pct, b, c: b.style.getPropertyValue("--c") };
  })
  .sort((a, b) => a.n - b.n);
const max = Math.max(...info.map((d) => d.n)),
  box = document.createElement("div");
box.id = "cyl";
info.forEach((d, i) => {
  const el = document.createElement("button");
  el.type = "button";
  el.style.setProperty("--c", d.c);
  el.style.setProperty("--h", (290 * d.n) / max + "px");
  el.style.setProperty("--i", i);
  el.setAttribute("aria-pressed", "false");
  el.innerHTML = `<span class="card"><b>${d.pct}</b><p>${d.n} festivals le programment, dont ${solo[codes[d.name]] ?? 0} uniquement ce genre.</p></span>
  <span class="tube"><span class="rim"></span><span class="hole"></span><span class="core"><i>0${i + 1}</i></span><span class="name">${d.name}<strong>${d.n}</strong></span></span>`;
  el.onclick = () => d.b.click();
  new MutationObserver(() =>
    el.setAttribute("aria-pressed", d.b.getAttribute("aria-pressed")),
  ).observe(d.b, { attributes: true, attributeFilter: ["aria-pressed"] });
  box.append(el);
});
nav.before(box);
nav.style.display = "none";

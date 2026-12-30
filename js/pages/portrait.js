import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm";
const URL_DATA = window.FESTIVAL_DATA_URL;
async function loadFestivals() {
  let rows,
    fallback = false;
  const get = async (u) => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(r.status);
    return r.json();
  };
  try {
    rows = await get(URL_DATA);
  } catch {
    rows = await get("../data/festivals_cinema_684.json");
    fallback = true;
  }
  return { fallback, rows: rows.map((r, key) => ({ ...r, key })) };
}

const GENRES = [
  {
    id: "court_metrage",
    code: "C",
    name: "Court métrage",
    short: "CM",
    color: "#FFB547",
  },
  {
    id: "documentaire",
    code: "D",
    name: "Documentaire",
    short: "Doc",
    color: "#46C9B5",
  },
  {
    id: "fiction_long",
    code: "F",
    name: "Fiction longue",
    short: "Fiction",
    color: "#FF6F7D",
  },
  {
    id: "animation",
    code: "A",
    name: "Animation",
    short: "Anim",
    color: "#A98BFF",
  },
];
function group(rows) {
  const known = rows.filter((r) => GENRES.some((g) => r[g.id] !== null));
  const unknown = rows.filter((r) => !known.includes(r));
  const other = known.filter((r) => !GENRES.some((g) => r[g.id]));
  const map = new Map();
  for (const r of known) {
    const code = GENRES.filter((g) => r[g.id])
      .map((g) => g.code)
      .join("");
    if (!code) continue;
    if (!map.has(code))
      map.set(code, {
        code,
        genres: GENRES.filter((g) => code.includes(g.code)),
        items: [],
      });
    map.get(code).items.push(r);
  }
  return { known, unknown, other, combos: [...map.values()] };
}

const POS = {
  C: [110, 90],
  D: [890, 90],
  F: [110, 600],
  A: [890, 600],
  CD: [500, 75],
  FA: [500, 620],
  CF: [95, 345],
  DA: [905, 345],
  CDF: [300, 215],
  CDA: [700, 215],
  CFA: [300, 475],
  DFA: [700, 475],
  DF: [500, 205],
  CA: [500, 495],
  CDFA: [500, 350],
};
const R = (n) => 5.2 * Math.sqrt(n) + 10;
function draw(combos, total, onPick) {
  const svg = d3.select("#genres svg"),
    links = svg.append("g");
  const node = svg
    .selectAll(".cluster")
    .data(combos)
    .join("g")
    .attr("class", "cluster")
    .attr("transform", (d) => `translate(${POS[d.code]})`)
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr(
      "aria-label",
      (d) =>
        `${d.genres.map((g) => g.name).join(", ")} : ${d.items.length} festivals`,
    )
    .on("click", (e, d) => onPick(d))
    .on("keydown", (e, d) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onPick(d);
      }
    })
    .on("pointerenter focus", (e, d) =>
      links
        .selectAll("line")
        .data(d.genres)
        .join("line")
        .attr("class", "link")
        .attr("x1", POS[d.code][0])
        .attr("y1", POS[d.code][1])
        .attr("x2", (g) => POS[g.code][0])
        .attr("y2", (g) => POS[g.code][1])
        .attr("stroke", (g) => g.color),
    )
    .on("pointerleave blur", () => links.selectAll("line").remove());
  node
    .append("title")
    .text(
      (d) =>
        `${d.genres.map((g) => g.name).join(" + ")} : ${d.items.length} (${((100 * d.items.length) / total).toFixed(1).replace(".", ",")} %)`,
    );
  node
    .append("circle")
    .attr("class", "hit")
    .attr("r", (d) => R(d.items.length))
    .attr("fill", "#14183A");
  node.each(function (d) {
    const g = d3.select(this),
      step = (2 * Math.PI) / d.genres.length;
    d.genres.forEach((x, i) =>
      g
        .append("path")
        .attr("fill", x.color)
        .attr(
          "d",
          d3.arc()({
            innerRadius: R(d.items.length) - 3,
            outerRadius: R(d.items.length),
            startAngle: i * step,
            endAngle: (i + 1) * step - (d.genres.length > 1 ? 0.12 : 0),
          }),
        ),
    );
    d.items.forEach((_, i) => {
      const r = 5.2 * Math.sqrt(i + 0.5),
        a = i * 2.39996;
      g.append("circle")
        .attr("cx", r * Math.cos(a))
        .attr("cy", r * Math.sin(a))
        .attr("r", 2.6)
        .attr("fill", d.genres.length === 1 ? d.genres[0].color : "#EEF0FF");
    });
  });
  node
    .append("text")
    .attr("y", (d) => R(d.items.length) + 18)
    .text(
      (d) =>
        `${d.genres.map((g) => g.short).join(" + ")}${d.genres.length === 1 ? " seul" : ""} - ${d.items.length}`,
    );
  return {
    highlight: (test) =>
      node.classed("dim", (d) => !test(d)).attr("aria-pressed", (d) => test(d)),
  };
}

const $ = (s) => document.querySelector(s);
const fr = (n) => n.toFixed(1).replace(".", ",") + " %";
try {
  const { rows, fallback } = await loadFestivals();
  const { known, unknown, other, combos } = group(rows);
  $("#status").textContent =
    `${fallback ? "Source en ligne inaccessible : copie locale affichée. " : ""}Genres renseignés pour ${known.length} festivals sur ${rows.length}.`;
  let current = null,
    view;
  const buttons = [];
  function show(id, title, items, test) {
    current = current === id ? null : id;
    buttons.forEach(([i, b]) => b.setAttribute("aria-pressed", i === current));
    $("#back").hidden = !current;
    view.highlight(current ? test : () => true);
    $("#title").textContent = current
      ? `${title} : ${items.length} festivals`
      : "Choisis un genre ou un groupe";
    $("#list").replaceChildren(
      ...(current ? items : []).map((r) => {
        const li = document.createElement("li"),
          name = document.createElement("strong");
        name.textContent = r.nom;
        li.append(
          name,
          document.createElement("br"),
          [
            r.commune ?? "Commune non renseignée",
            r.annee_creation ?? "année non renseignée",
            r.genres_texte_brut ?? "genres non renseignés",
          ].join(", "),
        );
        if (r.doublon_possible) li.append(" (doublon possible)");
        if (r.site_web) {
          const a = document.createElement("a");
          a.href = /^https?:\/\//i.test(r.site_web)
            ? r.site_web
            : "https://" + r.site_web;
          a.textContent = "Site web";
          a.target = "_blank";
          a.rel = "noopener";
          li.append(document.createElement("br"), a);
        }
        return li;
      }),
    );
  }
  function button(parent, id, label, color, items, test) {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.setProperty("--c", color);
    b.setAttribute("aria-pressed", false);
    b.onclick = () => show(id, label.split(" - ")[0], items, test);
    buttons.push([id, b]);
    $(parent).append(b);
  }
  view = draw(combos, known.length, (d) =>
    show(
      d.code + "*",
      d.genres.map((g) => g.name).join(" + "),
      d.items,
      (x) => x === d,
    ),
  );
  for (const g of GENRES) {
    const items = known.filter((r) => r[g.id]);
    button(
      "#poles",
      g.id,
      `${g.name} - ${items.length} - ${fr((100 * items.length) / known.length)}`,
      g.color,
      items,
      (d) => d.code.includes(g.code),
    );
  }
  button(
    "#others",
    "other",
    `Autre - ${other.length}`,
    "#6B7099",
    other,
    () => false,
  );
  button(
    "#others",
    "unknown",
    `Non renseigné - ${unknown.length}`,
    "#6B7099",
    unknown,
    () => false,
  );
  const reset = () => {
    current && show(current, "", [], () => true);
  };
  $("#back").onclick = reset;
  addEventListener("keydown", (e) => e.key === "Escape" && reset());
  show(null, "", [], () => true);
} catch (err) {
  console.error(err);
  $("#status").textContent =
    "Impossible de charger les données. Vérifie ta connexion.";
}

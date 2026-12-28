const DATASET_URL = window.FESTIVAL_DATA_URL;
const NEON_PALETTE = [
  "#00f3ff",
  "#ff007f",
  "#00ff88",
  "#ffcc00",
  "#ab47bc",
  "#ff5722",
  "#00e5ff",
  "#ff1744",
  "#76ff03",
  "#ffd600",
  "#d500f9",
  "#1de9b6",
  "#ff9100",
  "#3d5aff",
  "#f44336",
];

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const BASEMAPS = {
  dark: {
    label: "Néon sombre",
    sub: "Esri Dark Gray",
    sw: "linear-gradient(135deg,#1c1c24,#3a3a4a)",
    url: `${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    o: { maxNativeZoom: 16, maxZoom: 18, attribution: "Tiles &copy; Esri" },
  },
  light: {
    label: "Clair épuré",
    sub: "Esri Light Gray",
    sw: "linear-gradient(135deg,#f1f1f1,#cfd6dc)",
    url: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    o: { maxNativeZoom: 16, maxZoom: 18, attribution: "Tiles &copy; Esri" },
  },
  streets: {
    label: "Rues colorées",
    sub: "Esri World Street",
    sw: "linear-gradient(135deg,#f3ecd9,#9fc5e8)",
    url: `${ESRI}/World_Street_Map/MapServer/tile/{z}/{y}/{x}`,
    o: { maxZoom: 19, attribution: "Tiles &copy; Esri" },
  },
  topo: {
    label: "Relief",
    sub: "Esri World Topo",
    sw: "linear-gradient(135deg,#d8e6c3,#a9c4a0)",
    url: `${ESRI}/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`,
    o: { maxZoom: 19, attribution: "Tiles &copy; Esri" },
  },
  sat: {
    label: "Satellite",
    sub: "Esri World Imagery",
    sw: "linear-gradient(135deg,#1f3d2b,#3b6b8a)",
    url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
    o: { maxNativeZoom: 18, maxZoom: 18, attribution: "Tiles &copy; Esri" },
  },
};

let map, clusters, baseLayer;
let labelLayer = null;
let all = [];
let genreColorMap = {};
let genreStats = {};
let selected = null;
let hovered = null;
let activeGenre = null;
let maxConnections = 20;
let canvasRenderer;
let networkLines = [];

function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

function initMap() {
  map = L.map("map", {
    center: [46.603354, 1.888334],
    zoom: 6,
    minZoom: 5,
    maxZoom: 18,
    zoomControl: false,
  });
  L.control.zoom({ position: "bottomright" }).addTo(map);
  canvasRenderer = L.canvas({ padding: 0.5 });
  let savedBase = "dark";
  try {
    savedBase = localStorage.getItem("basemap") || "dark";
  } catch (error) {
    console.warn("Le fond choisi ne peut pas être mémorisé.", error);
  }
  setBase(savedBase);

  clusters = L.markerClusterGroup({
    chunkedLoading: true,
    maxClusterRadius: 50,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
    iconCreateFunction(cluster) {
      const count = cluster.getChildCount();
      const size = count > 50 ? 48 : count > 20 ? 42 : count > 10 ? 38 : 34;
      return L.divIcon({
        html: `<div class="cyber-cluster"><span>${count}</span></div>`,
        className: "custom-cluster-icon",
        iconSize: L.point(size, size),
      });
    },
  });
  map.addLayer(clusters);
  map.on("zoomend", updateZoomIndicator);
  map.on("click", () => unlock());
}

function setBase(key) {
  if (!BASEMAPS[key]) key = "dark";
  if (baseLayer) map.removeLayer(baseLayer);
  if (labelLayer) {
    map.removeLayer(labelLayer);
    labelLayer = null;
  }
  const base = BASEMAPS[key];
  baseLayer = L.tileLayer(base.url, base.o).addTo(map);
  if (base.labels)
    labelLayer = L.tileLayer(base.labels, {
      maxNativeZoom: 16,
      maxZoom: 18,
      zIndex: 2,
    }).addTo(map);
  try {
    localStorage.setItem("basemap", key);
  } catch (error) {
    console.warn("Le fond choisi ne peut pas être mémorisé.", error);
  }
  document
    .querySelectorAll(".base-card")
    .forEach((card) =>
      card.classList.toggle("active", card.dataset.base === key),
    );
}

function buildBaseList() {
  const grid = document.getElementById("base-grid");
  grid.innerHTML = "";
  Object.entries(BASEMAPS).forEach(([key, base]) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "base-card";
    card.dataset.base = key;
    let savedBase = "dark";
    try {
      savedBase = localStorage.getItem("basemap") || "dark";
    } catch (error) {
      console.warn("Le fond choisi ne peut pas être mémorisé.", error);
    }
    if (!BASEMAPS[savedBase]) savedBase = "dark";
    if (key === savedBase) card.classList.add("active");
    card.innerHTML = `<div class="base-thumb"></div><div class="base-name"><span>${esc(base.label)}</span><small>${esc(base.sub)}</small></div>`;
    card.querySelector(".base-thumb").style.background = base.sw;
    card.addEventListener("click", () => setBase(key));
    grid.appendChild(card);
  });
}

async function loadData() {
  try {
    const response = await fetch(DATASET_URL);
    if (!response.ok) throw new Error("Erreur de chargement des données");
    const raw = await response.json();
    process(raw);
    populateGenres();
    buildBaseList();
    render(all);
    document.getElementById("stat-count").textContent = all.length;
  } catch (error) {
    console.error(error);
    document.getElementById("festival-list").innerHTML =
      '<div class="empty-state">Impossible de charger les festivals</div>';
  }
}

function stringHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++)
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return Math.abs(hash);
}

function process(raw) {
  const genreSet = new Set();
  all = raw
    .map((item, idx) => {
      const lat = parseFloat(item.Lat || item.latitude || item.lat || 0);
      const lon = parseFloat(
        item.Lon || item.longitude || item.lon || item.lng || 0,
      );
      const genres = String(item.genres_texte_brut || item.genre || "Cinema")
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean);
      genres.forEach((g) => {
        genreSet.add(g);
        genreStats[g] = (genreStats[g] || 0) + 1;
      });
      const name = item.nom_du_festival || item.nom || "Festival Sans Nom";
      return {
        id: idx,
        name,
        commune:
          item.commune_principale ||
          item.commune ||
          item.ville ||
          "Commune non specifiee",
        dep: item.departement || item.dep || "",
        region: item.region || item.reg || "France",
        mois: item.mois_habituel_de_deroulement || item.mois || "Non precise",
        web: item.site_web || item.url || null,
        desc: item.texte_presentation || item.description || null,
        lat,
        lon,
        genres: genres.length ? genres : ["Cinema"],
        primary: genres[0] || "Cinema",
        color: NEON_PALETTE[stringHash(name) % NEON_PALETTE.length],
      };
    })
    .filter(
      (f) =>
        Number.isFinite(f.lat) &&
        Number.isFinite(f.lon) &&
        f.lat !== 0 &&
        f.lon !== 0,
    );
  [...genreSet]
    .sort()
    .forEach(
      (genre, idx) =>
        (genreColorMap[genre] = NEON_PALETTE[idx % NEON_PALETTE.length]),
    );
}

function dist(lat1, lon1, lat2, lon2) {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.asin(Math.sqrt(a));
  return 6371 * c;
}

function populateGenres() {
  const select = document.getElementById("genre-select");
  Object.keys(genreStats)
    .sort()
    .forEach((genre) => {
      const option = document.createElement("option");
      option.value = genre;
      option.textContent = `${genre} (${genreStats[genre]})`;
      select.appendChild(option);
    });
}

function render(list) {
  clusters.clearLayers();
  clearLines();
  list.forEach((fest) => {
    const markerContent = document.createElement("div");
    markerContent.className = "fm";
    markerContent.style.setProperty("--c", fest.color);
    const icon = L.divIcon({
      html: markerContent,
      className: "fest-marker-icon",
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    const marker = L.marker([fest.lat, fest.lon], { icon });
    marker.festivalData = fest;
    marker.bindTooltip(
      `<strong>${esc(fest.name)}</strong><br>${esc(fest.commune)}<br><em>${esc(fest.primary)}</em>`,
      { direction: "top", offset: [0, -10], opacity: 0.96 },
    );
    marker.on("mouseover", () => {
      hovered = fest;
      if (!selected) {
        activeGenre = fest.primary;
        drawLines(fest, fest.primary);
      }
    });
    marker.on("mouseout", () => {
      hovered = null;
      if (!selected) clearLines();
    });
    marker.on("click", (event) => {
      L.DomEvent.stopPropagation(event);
      select(fest);
    });
    clusters.addLayer(marker);
  });

  const container = document.getElementById("festival-list");
  container.innerHTML = "";
  document.getElementById("visible-list-count").textContent =
    `${list.length} resultat${list.length > 1 ? "s" : ""}`;
  if (!list.length) {
    container.innerHTML =
      '<div class="empty-state">Aucun festival trouve</div>';
  } else {
    list.slice(0, 100).forEach((fest) => {
      const item = document.createElement("div");
      item.className = "festival-item";
      const details = document.createElement("div");
      details.innerHTML = `<div class="festival-name">${esc(fest.name)}</div><div class="festival-meta">${esc(fest.commune)} • ${esc(fest.primary)}</div>`;
      const dot = document.createElement("span");
      dot.className = "festival-dot";
      dot.style.background = fest.color;
      item.append(details, dot);
      item.addEventListener("click", () => select(fest));
      container.appendChild(item);
    });
  }
}

function drawLines(target, genre) {
  clearLines();
  if (!target || !genre) return;
  let matches = all.filter(
    (f) => f.id !== target.id && f.genres.includes(genre),
  );
  matches.sort(
    (a, b) =>
      dist(target.lat, target.lon, a.lat, a.lon) -
      dist(target.lat, target.lon, b.lat, b.lon),
  );
  if (maxConnections < 999) matches = matches.slice(0, maxConnections);
  const color = genreColorMap[genre] || "#00f3ff";
  matches.forEach((other) => {
    const line = L.polyline(
      [
        [target.lat, target.lon],
        [other.lat, other.lon],
      ],
      {
        color,
        weight: 2,
        opacity: 0.75,
        dashArray: "6,6",
        renderer: canvasRenderer,
      },
    ).addTo(map);
    networkLines.push(line);
  });
  document.getElementById("linked-count").textContent =
    `${matches.length} lie${matches.length > 1 ? "s" : ""}`;
}

function clearLines() {
  networkLines.forEach((line) => map.removeLayer(line));
  networkLines = [];
}

function select(fest, genreOverride = null) {
  closeDrawer();
  selected = fest;
  activeGenre = genreOverride || fest.primary;
  document.getElementById("right-panel").classList.add("open");
  document.getElementById("detail-title").textContent = fest.name;
  document.getElementById("detail-commune").innerHTML =
    `<i class="fa-solid fa-location-dot location-icon"></i>${esc(fest.commune)}${fest.dep ? " (" + esc(fest.dep) + ")" : ""}`;

  document.getElementById("detail-chips").innerHTML =
    `<span class="chip"><i class="fa-solid fa-earth-europe"></i>${esc(fest.region)}</span>` +
    `<span class="chip"><i class="fa-solid fa-calendar-days"></i>${esc(fest.mois)}</span>`;

  const web = safeWebUrl(fest.web);
  const websiteContainer = document.getElementById("website-container");
  if (web) {
    document.getElementById("detail-website").href = web;
    websiteContainer.classList.remove("hidden");
  } else websiteContainer.classList.add("hidden");

  if (fest.desc) {
    document.getElementById("detail-description").textContent = fest.desc;
    document.getElementById("description-container").classList.remove("hidden");
  } else
    document.getElementById("description-container").classList.add("hidden");

  const genreContainer = document.getElementById("detail-genres-container");
  genreContainer.innerHTML = "";
  fest.genres.forEach((genre) => {
    const badge = document.createElement("button");
    badge.className = genre === activeGenre ? "chip on" : "";
    const dot = document.createElement("span");
    dot.className = "genre-dot";
    dot.style.background = genreColorMap[genre] || "#00f3ff";
    badge.append(dot, document.createTextNode(genre));
    badge.addEventListener("click", () => select(fest, genre));
    genreContainer.appendChild(badge);
  });
  drawLines(fest, activeGenre);
  map.flyTo([fest.lat, fest.lon], Math.max(map.getZoom(), 9), {
    duration: 1.2,
  });
}

function safeWebUrl(value) {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  let url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(url).protocol === "http:" ||
      new URL(url).protocol === "https:"
      ? url
      : null;
  } catch {
    return null;
  }
}

function unlock() {
  selected = null;
  activeGenre = null;
  clearLines();
  document.getElementById("right-panel").classList.remove("open");
  document.getElementById("linked-count").textContent = "0 lie";
}

function applyFilters() {
  const query = document
    .getElementById("search-input")
    .value.toLowerCase()
    .trim();
  const genre = document.getElementById("genre-select").value;
  const filtered = all.filter((f) => {
    const matchesSearch =
      !query ||
      [f.name, f.commune, f.region, f.dep].some((value) =>
        String(value).toLowerCase().includes(query),
      );
    return matchesSearch && (!genre || f.genres.includes(genre));
  });
  document.getElementById("filter-dot").classList.toggle("hidden", !genre);
  document.getElementById("clear-search").classList.toggle("hidden", !query);
  render(filtered);
}

function openPanel(name) {
  const drawer = document.getElementById("drawer");
  const samePanel =
    drawer.classList.contains("open") &&
    document.querySelector(".tool-btn.active")?.dataset.panel === name;
  if (selected) unlock();
  document
    .querySelectorAll(".tool-btn")
    .forEach((btn) =>
      btn.classList.toggle("active", !samePanel && btn.dataset.panel === name),
    );
  document
    .querySelectorAll(".drawer-pane")
    .forEach((pane) => pane.classList.remove("open"));
  document.getElementById("drawer").classList.toggle("open", !samePanel);
  if (!samePanel) {
    document.getElementById(`pane-${name}`).classList.add("open");
    document.getElementById("drawer-title").textContent =
      name === "filters"
        ? "Filtres"
        : name === "list"
          ? "Liste des festivals"
          : "Fond de carte";
  }
}

function closeDrawer() {
  document.getElementById("drawer").classList.remove("open");
  document
    .querySelectorAll(".tool-btn")
    .forEach((btn) => btn.classList.remove("active"));
}

function updateZoomIndicator() {
  const zoom = map.getZoom();
  let text = "Vue Nationale";
  if (zoom > 6 && zoom <= 8) text = "Echelle Regionale";
  else if (zoom > 8 && zoom <= 11) text = "Echelle Departementale";
  else if (zoom > 11) text = "Echelle Locale";
  document.getElementById("zoom-level-text").textContent = text;
}

function bind() {
  document
    .querySelectorAll(".tool-btn")
    .forEach((btn) =>
      btn.addEventListener("click", () => openPanel(btn.dataset.panel)),
    );
  document
    .getElementById("drawer-close")
    .addEventListener("click", closeDrawer);
  document
    .getElementById("search-input")
    .addEventListener("input", applyFilters);
  document.getElementById("clear-search").addEventListener("click", () => {
    document.getElementById("search-input").value = "";
    applyFilters();
    document.getElementById("search-input").focus();
  });
  document
    .getElementById("genre-select")
    .addEventListener("change", applyFilters);
  document.querySelectorAll("#limit-seg button").forEach((button) => {
    button.addEventListener("click", () => {
      document
        .querySelectorAll("#limit-seg button")
        .forEach((btn) => btn.classList.remove("active"));
      button.classList.add("active");
      maxConnections = parseInt(button.dataset.limit, 10);
      if (selected && activeGenre) drawLines(selected, activeGenre);
    });
  });
  document.getElementById("reset-btn").addEventListener("click", () => {
    document.getElementById("search-input").value = "";
    document.getElementById("genre-select").value = "";
    applyFilters();
  });
  document.getElementById("close-panel-btn").addEventListener("click", unlock);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      unlock();
      closeDrawer();
    }
  });
}

window.onload = () => {
  initMap();
  loadData();
  bind();
};

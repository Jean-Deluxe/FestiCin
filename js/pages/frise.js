// ------------------------------------------------------------------
// Données & état
// ------------------------------------------------------------------
const DATA_URL = window.FESTIVAL_DATA_URL;

let rawFestivalsData = [];
let circles = [];
let leavingCircles = []; // bulles de la période précédente qui s'estompent
let timelineScale = "year";
let timelinePeriods = [];
let selectedPeriodIndex = 0;
let selectedPeriod = null;
let activeYear = 2000;

// Position CONTINUE sur la frise (0 = 1re période). Le roulement = pos fractionnaire.
let pos = 0,
  posTarget = 0,
  posVel = 0;
let lastLaidPos = NaN;
let layoutDirty = true;
let timelineDrag = null;
let timelineWasDraggedUntil = 0;
let periodEls = [];
let lastWheelAt = 0;

const circleParticlesById = new Map();
const festivalFrequenciesByData = new Map();
let draggedCircle = null;
let modalTrigger = null;
let mouseVelocity = { x: 0, y: 0 };
let prevMousePos = { x: 0, y: 0 };

// Zone réservée aux bulles (entre les rubans de gauche et ceux de droite)
let bounds = { l: 40, r: 600, t: 100, b: 600 };
// Mesures de la frise (lues dans le CSS : une seule source de vérité)
const L = {
  W: 0,
  left: 0,
  top: 0,
  bottom: 0,
  step: 40,
  gap: 2,
  arrowW: 92,
  rightK: 4,
  leftK: 2,
};
const BOUNDS_MARGIN = 30;

let audioCtx = null;
let isSoundEnabled = false;
let lastSoundAt = 0;
let frameCollisionFrequencies = new Set();
let frameBoundaryFrequencies = new Set();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function stringToColor(str) {
  if (!str) return "#6366f1";
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsl(${h}, 88%, 64%)`;
}

// ------------------------------------------------------------------
// p5.js
// ------------------------------------------------------------------
function setup() {
  createCanvas(windowWidth, windowHeight);
  ellipseMode(CENTER);
  bindTimelineControls();
  measureLayout();
  fetchFestivalData();
}

async function fetchFestivalData() {
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    rawFestivalsData = await res.json();
    if (!Array.isArray(rawFestivalsData)) {
      throw new Error(
        "Le fichier JSON ne contient pas une liste de festivals.",
      );
    }
    assignFestivalFrequencies(rawFestivalsData);
    buildTimelinePeriods();
    renderTimeline();
    initCircles();
  } catch (err) {
    console.error("Erreur de chargement des données:", err);
    document.getElementById("active-period-count").innerText =
      "Données indisponibles";
  }
}

class CircleParticle {
  constructor(data, index) {
    this.data = data;
    this.index = index;

    let year = Number(data.annee_creation) || 0;
    this.year = year;
    this.r = map(year, 1900, 2025, 22, 9, true);

    this.x = random(bounds.l + this.r, bounds.r - this.r);
    this.y = random(bounds.t + this.r, bounds.b - this.r);
    this.vx = random(-1.5, 1.5);
    this.vy = random(-1.5, 1.5);

    this.colorStr = stringToColor(data.nom || `Fest_${index}`);
    this.frequency = festivalFrequenciesByData.get(data);
    this.mass = this.r * 0.1;
    this.isHovered = false;
    this.burst = 0;

    this.fade = 0; // opacité d'apparition / disparition
    this.target = 1; // 1 = visible, 0 = en sortie

    this.region = data.region || "Non renseigné";
    this.genre = data.genres_texte_brut || "Autre";
    this.season = getSeasonFromData(data);
  }

  // Les nouvelles bulles éclatent depuis le centre, puis leur inertie les disperse.
  spawn() {
    const angle = random(TWO_PI);
    const offset = random(0, 7);
    const centerX = (bounds.l + bounds.r) / 2;
    const centerY = (bounds.t + bounds.b) / 2;
    const speed = random(8, 13);
    this.x = clamp(
      centerX + Math.cos(angle) * offset,
      bounds.l + this.r,
      bounds.r - this.r,
    );
    this.y = clamp(
      centerY + Math.sin(angle) * offset,
      bounds.t + this.r,
      bounds.b - this.r,
    );
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.burst = 1;
  }

  update(dt) {
    const fadeStep = 1 - Math.pow(0.93, dt * 60);
    this.fade += (this.target - this.fade) * fadeStep;
    this.burst = Math.max(0, this.burst - dt * 1.7);

    if (this === draggedCircle) {
      this.x = clamp(mouseX, bounds.l + this.r, bounds.r - this.r);
      this.y = clamp(mouseY, bounds.t + this.r, bounds.b - this.r);
      this.vx = mouseVelocity.x * 0.5;
      this.vy = mouseVelocity.y * 0.5;
      return;
    }

    if (this.target === 0) {
      this.vx -= 0.12; // les bulles sortantes sont entraînées vers la gauche
    } else {
      this.vx += random(-0.05, 0.05);
      this.vy += random(-0.05, 0.05);
    }

    this.vx *= 0.96;
    this.vy *= 0.96;

    const maxSpeed = 16;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > maxSpeed) {
      this.vx = (this.vx / speed) * maxSpeed;
      this.vy = (this.vy / speed) * maxSpeed;
    }

    this.x += this.vx;
    this.y += this.vy;

    // Parois = limites de la zone de visualisation
    const bounce = 0.75;
    let hitBoundary = false;
    if (this.x - this.r < bounds.l) {
      this.x = bounds.l + this.r;
      this.vx = -this.vx * bounce;
      hitBoundary = true;
    } else if (this.x + this.r > bounds.r) {
      this.x = bounds.r - this.r;
      this.vx = -this.vx * bounce;
      hitBoundary = true;
    }
    if (this.y - this.r < bounds.t) {
      this.y = bounds.t + this.r;
      this.vy = -this.vy * bounce;
      hitBoundary = true;
    } else if (this.y + this.r > bounds.b) {
      this.y = bounds.b - this.r;
      this.vy = -this.vy * bounce;
      hitBoundary = true;
    }
    if (hitBoundary && this.target === 1)
      frameBoundaryFrequencies.add(this.frequency);
  }

  draw() {
    if (this.fade < 0.01) return;
    push();
    translate(this.x, this.y);

    const isHighlighted = this.isHovered || this === draggedCircle;
    const pulse = 1 + Math.sin(frameCount * 0.045 + this.index) * 0.035;
    const rr =
      this.r * (0.6 + 0.4 * this.fade) * pulse * (1 + this.burst * 0.3);
    drawingContext.shadowBlur = isHighlighted ? 30 : 20 + this.burst * 14;
    drawingContext.shadowColor = this.colorStr;
    drawingContext.globalAlpha = (isHighlighted ? 1 : 0.9) * this.fade;
    stroke(255, 255, 255, (isHighlighted ? 235 : 115) * this.fade);
    strokeWeight(isHighlighted ? 2.5 : 1.2);
    fill(this.colorStr);
    circle(0, 0, rr * 2);

    drawingContext.shadowBlur = 0;
    noStroke();
    drawingContext.globalAlpha = 0.48 * this.fade;
    fill(255, 255, 255, 60);
    circle(-rr * 0.3, -rr * 0.3, rr * 0.4);
    drawingContext.globalAlpha = 1;

    pop();
  }
}

function getSeasonFromData(d) {
  return d.saison || "Non renseignée";
}

// Remplace le contenu de la zone centrale SANS coupure : les anciennes bulles s'estompent,
// les nouvelles arrivent par la droite.
function initCircles() {
  const visibleFestivals = selectedPeriod ? selectedPeriod.festivals : [];
  const previous = new Set(circles);

  const next = visibleFestivals.map((item, idx) => {
    const key = item.id || `${item.nom}-${item.annee_creation}-${idx}`;
    let particle = circleParticlesById.get(key);
    if (!particle) {
      particle = new CircleParticle(item, idx);
      circleParticlesById.set(key, particle);
    }
    return particle;
  });
  const nextSet = new Set(next);

  circles.forEach((c) => {
    if (!nextSet.has(c)) {
      c.target = 0;
      if (!leavingCircles.includes(c)) leavingCircles.push(c);
    }
  });
  next.forEach((c) => {
    const li = leavingCircles.indexOf(c);
    if (li >= 0) leavingCircles.splice(li, 1);
    c.target = 1;
    if (!previous.has(c)) c.spawn();
  });

  circles = next;
  if (draggedCircle && !nextSet.has(draggedCircle)) draggedCircle = null;
}

function assignFestivalFrequencies(data) {
  const orderedFestivals = [...data].sort((first, second) => {
    const firstIdentity = String(first.id || first.nom || "");
    const secondIdentity = String(second.id || second.nom || "");
    return firstIdentity < secondIdentity
      ? -1
      : firstIdentity > secondIdentity
        ? 1
        : 0;
  });
  const steps = Math.max(orderedFestivals.length - 1, 1);
  orderedFestivals.forEach((festival, index) => {
    festivalFrequenciesByData.set(festival, 220 + (index / steps) * 660);
  });
}

// ------------------------------------------------------------------
// Périodes
// ------------------------------------------------------------------
function buildTimelinePeriods() {
  const ranges = [];
  if (timelineScale === "year") {
    for (let year = 2000; year <= 2025; year++) {
      ranges.push({ start: year, end: year, label: String(year) });
    }
  } else if (timelineScale === "five") {
    for (let year = 2000; year <= 2025; year += 5) {
      const end = Math.min(year + 4, 2025);
      ranges.push({
        start: year,
        end,
        label: year === end ? String(year) : `${year}–${end}`,
      });
    }
  } else {
    for (let year = 2000; year <= 2025; year += 10) {
      const end = Math.min(year + 9, 2025);
      ranges.push({ start: year, end, label: `${year}–${end}` });
    }
  }

  timelinePeriods = ranges.map((period) => ({
    ...period,
    festivals: rawFestivalsData.filter((festival) => {
      const year = Number(festival.annee_creation);
      return (
        Number.isInteger(year) && year >= period.start && year <= period.end
      );
    }),
  }));

  selectedPeriodIndex = Math.max(
    0,
    timelinePeriods.findIndex(
      (period) => activeYear >= period.start && activeYear <= period.end,
    ),
  );
  selectedPeriod = timelinePeriods[selectedPeriodIndex] || null;
  if (selectedPeriod) activeYear = selectedPeriod.start;
  pos = posTarget = selectedPeriodIndex;
  posVel = 0;
}

function renderTimeline() {
  const track = document.getElementById("timeline-track");
  const arrow = document.getElementById("timeline-arrow");
  periodEls.forEach((el) => el.remove());
  periodEls = [];

  timelinePeriods.forEach((period, index) => {
    const wrap = document.createElement("div");
    wrap.className = "period";
    wrap.style.setProperty("--period-hue", String((index * 47 + 188) % 360));

    const fold = document.createElement("span");
    fold.className = "fold";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "ribbon";
    const label = document.createElement("span");
    label.textContent =
      period.start === period.end
        ? period.label
        : `${period.start}–${String(period.end).slice(-2)}`;
    button.appendChild(label);
    button.setAttribute(
      "aria-label",
      `${period.label}, ${period.festivals.length} festivals`,
    );

    wrap.append(fold, button);
    track.insertBefore(wrap, arrow);
    periodEls.push(wrap);
  });

  updateTimelineSelection();
  measureLayout();
}

function updateTimelineSelection() {
  if (!selectedPeriod) return;
  const count = selectedPeriod.festivals.length;
  document.getElementById("active-period-label").textContent =
    selectedPeriod.label;
  document.getElementById("active-period-count").textContent =
    `${count.toLocaleString("fr-FR")} festival${count > 1 ? "s" : ""}`;
  document.getElementById("period-previous").disabled =
    selectedPeriodIndex === 0;
  document.getElementById("period-next").disabled =
    selectedPeriodIndex === timelinePeriods.length - 1;
  periodEls.forEach((el, index) => {
    el.querySelector(".ribbon").setAttribute(
      "aria-current",
      index === selectedPeriodIndex ? "true" : "false",
    );
  });
  document.querySelectorAll(".timeline-scale").forEach((button) => {
    const active = button.dataset.scale === timelineScale;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function setTimelineScale(scale) {
  if (!["year", "five", "decade"].includes(scale) || scale === timelineScale)
    return;
  timelineScale = scale;
  buildTimelinePeriods();
  renderTimeline();
  initCircles();
}

function goToPeriod(index) {
  if (!timelinePeriods.length) return;
  posTarget = clamp(index, 0, timelinePeriods.length - 1);
}

// Met à jour la période active quand la position continue passe à l'index voisin
function syncSelection() {
  if (!timelinePeriods.length) return;
  const idx = clamp(Math.round(pos), 0, timelinePeriods.length - 1);
  if (idx === selectedPeriodIndex) return;
  selectedPeriodIndex = idx;
  selectedPeriod = timelinePeriods[idx];
  activeYear = selectedPeriod.start;
  updateTimelineSelection();
  initCircles();
}

// ------------------------------------------------------------------
// Mise en page de la frise (rubans à droite, aperçu des voisins à gauche)
// ------------------------------------------------------------------
function measureLayout() {
  const track = document.getElementById("timeline-track");
  const cs = getComputedStyle(document.documentElement);
  const num = (name) => parseFloat(cs.getPropertyValue(name)) || 0;
  const rect = track.getBoundingClientRect();
  L.W = rect.width;
  L.left = rect.left;
  L.top = rect.top;
  L.bottom = rect.bottom;
  L.gap = num("--rib-gap");
  L.step = num("--rib-w") + L.gap;
  L.arrowW = num("--arrow-w");
  const narrow = window.innerWidth < 640;
  L.rightK = narrow ? 2 : 4; // années suivantes visibles à droite
  L.leftK = narrow ? 1 : 2; // années précédentes visibles à gauche
  layoutDirty = true;
}

// Chaque ruban est placé d'après d = index - pos (continu) : c'est ce qui crée le roulement.
// Le ruban de l'année qui quitte la zone traverse la page sans jamais être visible au-dessus des bulles.
function layoutRibbons() {
  const N = periodEls.length;
  lastLaidPos = pos;
  layoutDirty = false;

  if (!N) {
    bounds.l = L.left + BOUNDS_MARGIN;
    bounds.r = L.left + L.W - L.arrowW - BOUNDS_MARGIN;
    bounds.t = L.top + 14;
    bounds.b = L.bottom - 14;
    return;
  }

  const arrowLeft = L.W - L.arrowW;
  const rightCount = Math.max(1, Math.min(L.rightK + 1, N - pos));
  const rightStart = arrowLeft - rightCount * L.step;
  const leftCount = Math.min(L.leftK, pos);
  const leftEnd = leftCount * L.step;

  for (let i = 0; i < N; i++) {
    const d = i - pos;
    let x, o;
    if (d >= 0) {
      x = rightStart + d * L.step;
      o = d <= L.rightK ? 1 : Math.max(0, 1 - (d - L.rightK));
    } else if (d > -1) {
      const t = -d;
      const xl = leftEnd - L.step;
      x = rightStart + (xl - rightStart) * t;
      o = Math.max(1 - smooth(0, 0.3, t), smooth(0.7, 1, t));
    } else {
      x = leftEnd + d * L.step;
      o = d >= -L.leftK ? 1 : Math.max(0, 1 - (-d - L.leftK));
    }
    const el = periodEls[i];
    el.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o < 0.01 ? "hidden" : "visible";
    el.style.zIndex = String(100 - Math.round(Math.abs(d) * 3));
    el.style.setProperty("--act", Math.max(0, 1 - Math.abs(d)).toFixed(3));
    el.classList.toggle("is-inert", o < 0.6);
  }

  // Zone des bulles = espace libre entre les deux piles de rubans
  bounds.l = L.left + leftEnd + BOUNDS_MARGIN;
  bounds.r = L.left + rightStart - BOUNDS_MARGIN;
  if (bounds.r - bounds.l < 160) {
    const c = (bounds.l + bounds.r) / 2;
    bounds.l = c - 80;
    bounds.r = c + 80;
  }
  bounds.t = L.top + 14;
  bounds.b = L.bottom - 14;
}

// Déformation de la page pendant le roulement : cylindre lumineux, léger étirement, ombres
function updateRoll() {
  const frac = pos - Math.floor(pos);
  const roll = Math.sin(Math.PI * frac);
  const page = document.getElementById("page");
  const rollEl = document.getElementById("page-roll");
  page.style.setProperty("--roll", roll.toFixed(3));
  page.style.transform = `scaleX(${(1 - roll * 0.018).toFixed(4)}) scaleY(${(1 - roll * 0.006).toFixed(4)})`;
  rollEl.style.opacity = roll.toFixed(3);
  rollEl.style.left = `${((1 - frac) * 130 - 20).toFixed(2)}%`;

  const dir = Math.sign(posVel) || 1;
  const b1 = document.querySelector(".sheet-back.b1");
  const b2 = document.querySelector(".sheet-back.b2");
  b1.style.transform = `translateX(${(-dir * roll * 9).toFixed(2)}px)`;
  b2.style.transform = `translateX(${(-dir * roll * 16).toFixed(2)}px)`;
}

// Ressort : le roulement s'amorce, dépasse très légèrement, puis se pose
function stepTimeline(dt) {
  const N = timelinePeriods.length;
  if (!N) return;

  if (!timelineDrag) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pos = posTarget;
      posVel = 0;
    } else {
      const acc = (posTarget - pos) * 90 - posVel * 19;
      posVel += acc * dt;
      pos += posVel * dt;
      if (Math.abs(posTarget - pos) < 0.0006 && Math.abs(posVel) < 0.004) {
        pos = posTarget;
        posVel = 0;
      }
    }
  }
  const clamped = clamp(pos, 0, N - 1);
  if (clamped !== pos) {
    pos = clamped;
    posVel = 0;
  }

  syncSelection();
  if (layoutDirty || Math.abs(pos - lastLaidPos) > 1e-5) {
    layoutRibbons();
    updateRoll();
  }
}

// ------------------------------------------------------------------
// Interactions de la frise
// ------------------------------------------------------------------
function isModalOpen() {
  return !document.getElementById("modal").classList.contains("opacity-0");
}

function bindTimelineControls() {
  document.getElementById("period-previous").addEventListener("click", () => {
    goToPeriod(Math.round(posTarget) - 1);
  });
  document.getElementById("period-next").addEventListener("click", () => {
    goToPeriod(Math.round(posTarget) + 1);
  });
  document.querySelectorAll(".timeline-scale").forEach((button) => {
    button.addEventListener("click", () =>
      setTimelineScale(button.dataset.scale),
    );
  });
  document
    .getElementById("sound-toggle")
    .addEventListener("click", toggleCollisionSound);

  const track = document.getElementById("timeline-track");
  const modal = document.getElementById("modal");
  document.getElementById("modal-close").addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  const periodIndexOf = (target) => {
    const wrap = target.closest && target.closest(".period");
    return wrap ? periodEls.indexOf(wrap) : -1;
  };

  // Clic clavier (Entrée / Espace) sur un ruban
  track.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    const index = periodIndexOf(event.target);
    if (index >= 0) goToPeriod(index);
  });

  track.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || !timelinePeriods.length)
      return;
    timelineDrag = {
      pointerId: event.pointerId,
      startIndex: periodIndexOf(event.target),
      startX: event.clientX,
      startPos: pos,
      lastX: event.clientX,
      lastTime: performance.now(),
      velocity: 0, // en périodes / seconde
      moved: false,
    };
    posVel = 0;
    track.setPointerCapture(event.pointerId);
  });

  track.addEventListener("pointermove", (event) => {
    if (!timelineDrag || event.pointerId !== timelineDrag.pointerId) return;
    const delta = event.clientX - timelineDrag.startX;
    if (!timelineDrag.moved && Math.abs(delta) < 4) return;
    timelineDrag.moved = true;
    event.preventDefault();
    track.classList.add("is-dragging");

    const pxPerPeriod = L.step * 1.1;
    pos = clamp(
      timelineDrag.startPos - delta / pxPerPeriod,
      0,
      Math.max(0, timelinePeriods.length - 1),
    );
    posTarget = pos;

    const now = performance.now();
    const elapsed = Math.max(now - timelineDrag.lastTime, 1);
    const instant =
      -(event.clientX - timelineDrag.lastX) / pxPerPeriod / (elapsed / 1000);
    timelineDrag.velocity = 0.6 * instant + 0.4 * timelineDrag.velocity;
    timelineDrag.lastX = event.clientX;
    timelineDrag.lastTime = now;
  });

  const endDrag = (event, cancelled) => {
    if (!timelineDrag || event.pointerId !== timelineDrag.pointerId) return;
    const drag = timelineDrag;
    timelineDrag = null;
    track.classList.remove("is-dragging");
    if (track.hasPointerCapture(event.pointerId))
      track.releasePointerCapture(event.pointerId);

    if (drag.moved) {
      timelineWasDraggedUntil = performance.now() + 180;
      const idle = performance.now() - drag.lastTime;
      const v = cancelled || idle > 140 ? 0 : clamp(drag.velocity, -10, 10);
      posVel = v;
      goToPeriod(Math.round(pos + v * 0.18));
    } else if (
      !cancelled &&
      drag.startIndex >= 0 &&
      performance.now() >= timelineWasDraggedUntil
    ) {
      goToPeriod(drag.startIndex);
    } else {
      goToPeriod(Math.round(pos));
    }
  };
  track.addEventListener("pointerup", (e) => endDrag(e, false));
  track.addEventListener("pointercancel", (e) => endDrag(e, true));

  // Molette : une période par geste
  window.addEventListener(
    "wheel",
    (event) => {
      if (isModalOpen()) return;
      const now = performance.now();
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (Math.abs(delta) < 12 || now - lastWheelAt < 260) return;
      lastWheelAt = now;
      goToPeriod(Math.round(posTarget) + (delta > 0 ? 1 : -1));
    },
    { passive: true },
  );

  window.addEventListener("keydown", (event) => {
    if (isModalOpen()) {
      if (event.key === "Escape") closeModal();
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      goToPeriod(Math.round(posTarget) + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
}

// ------------------------------------------------------------------
// Boucle principale
// ------------------------------------------------------------------
function draw() {
  const dt = Math.min((deltaTime || 16) / 1000, 0.05);
  stepTimeline(dt);

  clear(); // fond transparent : pages, plis et bande restent visibles derrière les bulles
  frameCollisionFrequencies = new Set();
  frameBoundaryFrequencies = new Set();

  mouseVelocity.x = mouseX - prevMousePos.x;
  mouseVelocity.y = mouseY - prevMousePos.y;
  prevMousePos.x = mouseX;
  prevMousePos.y = mouseY;

  let hoveredFound = false;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        resolveCollision(circles[i], circles[j]);
      }
    }
  }

  // Bulles de la période précédente : elles s'estompent en glissant vers la gauche
  for (let k = leavingCircles.length - 1; k >= 0; k--) {
    const c = leavingCircles[k];
    c.isHovered = false;
    c.update(dt);
    c.draw();
    if (c.fade < 0.02) leavingCircles.splice(k, 1);
  }

  for (let c of circles) {
    c.isHovered = false;
    const d = dist(mouseX, mouseY, c.x, c.y);
    if (!hoveredFound && c.fade > 0.5 && d <= c.r) {
      c.isHovered = true;
      hoveredFound = true;
      cursor(HAND);
    }
    c.update(dt);
    c.draw();
  }

  if (frameCollisionFrequencies.size) {
    playCollisionSound(Array.from(frameCollisionFrequencies));
  } else if (frameBoundaryFrequencies.size) {
    playCollisionSound(Array.from(frameBoundaryFrequencies));
  }

  if (circles.length === 0 && timelinePeriods.length) {
    push();
    noStroke();
    fill(148, 163, 184, 190);
    textAlign(CENTER, CENTER);
    textSize(15);
    text(
      "Aucun festival référencé pour cette période",
      (bounds.l + bounds.r) / 2,
      height / 2 - 30,
    );
    pop();
  }

  if (!hoveredFound && !draggedCircle) {
    cursor(ARROW);
  }
}

function resolveCollision(c1, c2) {
  let dx = c2.x - c1.x;
  let dy = c2.y - c1.y;
  let distance = Math.hypot(dx, dy);
  let minDistance = c1.r + c2.r;

  if (distance < minDistance) {
    const nx = distance > 0 ? dx / distance : 1;
    const ny = distance > 0 ? dy / distance : 0;
    const relativeVelocity = (c1.vx - c2.vx) * nx + (c1.vy - c2.vy) * ny;
    const isImpact = relativeVelocity > 0;

    let overlap = 0.5 * (minDistance - distance);

    if (c1 !== draggedCircle) {
      c1.x -= nx * overlap;
      c1.y -= ny * overlap;
    }
    if (c2 !== draggedCircle) {
      c2.x += nx * overlap;
      c2.y += ny * overlap;
    }

    let kx = c1.vx - c2.vx;
    let ky = c1.vy - c2.vy;
    let p = (2 * (nx * kx + ny * ky)) / (c1.mass + c2.mass);

    if (c1 !== draggedCircle) {
      c1.vx -= p * c2.mass * nx;
      c1.vy -= p * c2.mass * ny;
    }
    if (c2 !== draggedCircle) {
      c2.vx += p * c1.mass * nx;
      c2.vy += p * c1.mass * ny;
    }
    if (isImpact) {
      frameCollisionFrequencies.add(c1.frequency);
      frameCollisionFrequencies.add(c2.frequency);
    }
  }
}

function mousePressed(event) {
  if (event && event.target !== document.querySelector("canvas")) return;
  for (let c of circles) {
    if (c.fade > 0.5 && dist(mouseX, mouseY, c.x, c.y) <= c.r) {
      draggedCircle = c;
      return;
    }
  }
}

function mouseReleased() {
  if (draggedCircle) draggedCircle = null;
}

function doubleClicked(event) {
  if (event && event.target !== document.querySelector("canvas")) return;
  for (let c of circles) {
    if (c.fade > 0.5 && dist(mouseX, mouseY, c.x, c.y) <= c.r) {
      openModal(c.data, c.colorStr);
      break;
    }
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  requestAnimationFrame(measureLayout);
}

// ------------------------------------------------------------------
// Modal
// ------------------------------------------------------------------
function openModal(d, color) {
  const modal = document.getElementById("modal");
  const content = document.getElementById("modal-content");
  modalTrigger = document.activeElement;

  document.getElementById("modal-title").innerText =
    d.nom || "Festival de Cinéma";
  document.getElementById("modal-commune-region").innerText =
    `${d.commune || "Lieu non spécifié"} • ${d.region || "France"}`;
  document.getElementById("modal-year").innerText =
    d.annee_creation || "Inconnue";
  document.getElementById("modal-season").innerText = getSeasonFromData(d);
  document.getElementById("modal-genre").innerText =
    d.genres_texte_brut || "Non renseigné";
  document.getElementById("modal-dept").innerText =
    d.departement || "Non renseigné";

  document.getElementById("modal-color-badge").style.backgroundColor = color;

  const linkBtn = document.getElementById("modal-link");
  if (d.site_web) {
    let url = d.site_web.startsWith("http")
      ? d.site_web
      : `https://${d.site_web}`;
    linkBtn.href = url;
    linkBtn.classList.remove("hidden");
  } else {
    linkBtn.classList.add("hidden");
  }

  modal.classList.remove("opacity-0", "pointer-events-none");
  modal.setAttribute("aria-hidden", "false");
  content.classList.remove("scale-95");
  content.classList.add("scale-100");
  modal.querySelector("button").focus();
}

function closeModal() {
  const modal = document.getElementById("modal");
  const content = document.getElementById("modal-content");
  modal.classList.add("opacity-0", "pointer-events-none");
  modal.setAttribute("aria-hidden", "true");
  content.classList.remove("scale-100");
  content.classList.add("scale-95");
  if (modalTrigger instanceof HTMLElement && modalTrigger.isConnected)
    modalTrigger.focus();
  modalTrigger = null;
}

// ------------------------------------------------------------------
// Son
// ------------------------------------------------------------------
function toggleCollisionSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (isSoundEnabled) {
    isSoundEnabled = false;
    updateSoundToggle();
    return;
  }
  if (!AudioContext) {
    console.error(
      "La génération sonore n'est pas prise en charge par ce navigateur.",
    );
    document.getElementById("sound-toggle").title =
      "Audio indisponible dans ce navigateur";
    return;
  }

  try {
    if (!audioCtx) audioCtx = new AudioContext();
    isSoundEnabled = true;
    updateSoundToggle();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch((error) => {
        console.error("Impossible d'activer le contexte audio:", error);
        isSoundEnabled = false;
        updateSoundToggle();
      });
    }
  } catch (error) {
    console.error("Impossible d'initialiser le son:", error);
    document.getElementById("sound-toggle").title =
      "Impossible d'activer le son";
  }
}

function updateSoundToggle() {
  const button = document.getElementById("sound-toggle");
  const icon = button.querySelector("i");
  icon.className = isSoundEnabled
    ? "fa-solid fa-volume-high"
    : "fa-solid fa-volume-xmark";
  button.classList.toggle("text-cyan-300", isSoundEnabled);
  button.classList.toggle("text-slate-400", !isSoundEnabled);
  button.setAttribute("aria-pressed", String(isSoundEnabled));
  button.setAttribute(
    "aria-label",
    isSoundEnabled
      ? "Désactiver les sons de collision"
      : "Activer les sons de collision",
  );
  button.title = isSoundEnabled
    ? "Sons activés pour la période sélectionnée"
    : "Sons désactivés";
}

function playCollisionSound(frequencies) {
  if (
    !isSoundEnabled ||
    !audioCtx ||
    audioCtx.state !== "running" ||
    frequencies.length === 0
  )
    return;

  const now = performance.now();
  if (now - lastSoundAt < 110) return;
  lastSoundAt = now;
  const frequency =
    frequencies.reduce((sum, value) => sum + value, 0) / frequencies.length;
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const start = audioCtx.currentTime;

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.045, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(start + 0.125);
}

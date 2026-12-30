// Quatre cylindres percés en 3D : au survol, le texte jaillit du trou
const CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0";
const nav = document.querySelector("#poles");
if (!nav.children.length)
  await new Promise((ok) =>
    new MutationObserver((m, o) => { o.disconnect(); ok(); }).observe(nav, { childList: true }),
  );

// 1. Les données viennent des boutons créés par portrait.js
const solo = {};
document.querySelectorAll(".cluster").forEach((el) => (solo[el.__data__.code] = el.__data__.items.length));
const codes = { "Court métrage": "C", Documentaire: "D", "Fiction longue": "F", Animation: "A" };
const info = [...nav.children].map((b) => {
  const [name, n, pct] = b.textContent.split(" · ");
  return { name, n: +n, pct, b, c: b.style.getPropertyValue("--c") };
});

try {
  const THREE = await import(`${CDN}/+esm`);
  const { RoomEnvironment } = await import(`${CDN}/examples/jsm/environments/RoomEnvironment.js/+esm`);
  document.head.insertAdjacentHTML("beforeend",
    `<link rel="stylesheet" href="${new URL("../../css/pages/portrait-cylinders.css", import.meta.url)}">`);

  const box = document.createElement("div");
  box.id = "cyl3d";
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  box.append(renderer.domElement);
  nav.before(box);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.8;
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-5, 9, 7);
  scene.add(sun);

  const glossy = (opts) =>
    new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, ...opts });
  const mesh = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; return m; };

  // Bandes en spirale : elles rendent la rotation visible
  function stripes(color) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    g.fillStyle = color;
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "#ffffff38";
    g.lineWidth = 46;
    for (let x = -512; x <= 512; x += 256) {
      g.beginPath(); g.moveTo(x, 512); g.lineTo(x + 512, 0); g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // 2. Un cylindre percé et son socle pour chaque genre
  const R = 0.58, hole = 0.2, max = Math.max(...info.map((d) => d.n));
  const columns = info.map((d, i) => {
    const H = (4.2 * d.n) / max, x = (i - 1.5) * 2.6;
    const map = stripes(d.c);
    const side = glossy({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 });
    const top = glossy({ color: d.c, emissive: d.c, emissiveIntensity: 0 });
    const inside = glossy({ color: new THREE.Color(d.c).multiplyScalar(0.25), side: THREE.DoubleSide });

    const spin = new THREE.Group();
    spin.add(
      mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), side, H / 2),
      mesh(new THREE.TorusGeometry(R - 0.08, 0.08, 24, 96).rotateX(Math.PI / 2), top, H),
      mesh(new THREE.RingGeometry(hole, R - 0.08, 96).rotateX(-Math.PI / 2), top, H + 0.08),
      mesh(new THREE.CylinderGeometry(hole, hole, 0.4, 48, 1, true), inside, H - 0.12),
      mesh(new THREE.CircleGeometry(hole, 48).rotateX(-Math.PI / 2), inside, H - 0.3),
    );
    const base = mesh(new THREE.CylinderGeometry(1, 1, 0.14, 96),
      glossy({ color: 0x262028, roughness: 0.4 }), -0.07);
    base.position.x = spin.position.x = x;
    scene.add(base, spin);
    return { d, i, H, x, spin, side, top, inside, glow: 0 };
  });

  // 3. Les textes placés au-dessus des cylindres
  let hovered = null;
  const letters = (text) => {
    let k = 0; // retard croissant : les caractères sortent un à un
    return text.split(" ")
      .map((word) => `<span class="word">${[...word].map((l) => `<span class="ch" style="--d:${k++ * 14}ms">${l}</span>`).join("")}</span>`)
      .join(" ");
  };
  columns.forEach((c) => {
    const only = solo[codes[c.d.name]] ?? 0;
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "tag";
    tag.setAttribute("aria-label", `${c.d.name} : ${c.d.n} festivals, ${c.d.pct}, dont ${only} uniquement ce genre`);
    tag.innerHTML = `<span class="text" aria-hidden="true">
      <b>${letters(c.d.name)}</b><span>${letters(`${c.d.n} festivals · ${c.d.pct}`)}</span>
      <span>${letters(`dont ${only} uniquement ce genre`)}</span></span>`;
    const label = document.createElement("div");
    label.className = "label";
    label.innerHTML = `<b>${c.d.name}</b><span>${c.d.pct}</span>`;
    for (const el of [tag, label]) el.style.setProperty("--c", c.d.c);
    tag.onclick = () => c.d.b.click();
    tag.onpointerenter = tag.onfocus = () => (hovered = c);
    tag.onpointerleave = tag.onblur = () => (hovered = null);
    c.tag = tag;
    c.label = label;
    box.append(tag, label);
  });
  nav.style.display = "none";

  // 4. Caméra, mise en place et souris
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 200);
  const tan = Math.tan((11 * Math.PI) / 180), look = 3.2, v = new THREE.Vector3();
  let width = 0, height = 0;
  const toScreen = (x, y, z = 0) => {
    v.set(x, y, z).project(camera);
    return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height];
  };
  function place() {
    width = box.clientWidth;
    height = Math.min(660, Math.max(500, width * 0.62));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const distance = Math.max(10.8 / (2 * tan * camera.aspect), 9 / (2 * tan));
    camera.position.set(0, look + distance * 0.2, distance);
    camera.lookAt(0, look, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const c of columns) {
      const [hx, hy] = toScreen(c.x, c.H + 0.1);
      const [, by] = toScreen(c.x, -0.15, 1);
      c.tag.style.left = c.label.style.left = `${hx}px`;
      c.tag.style.bottom = `${height - hy + 16}px`;
      c.label.style.top = `${by + 6}px`;
      // Point de départ de chaque caractère : le trou du cylindre
      const w = c.tag.offsetWidth, h = c.tag.offsetHeight;
      c.tag.querySelectorAll(".ch").forEach((ch) => {
        ch.style.setProperty("--dx", `${w / 2 - ch.offsetLeft - ch.offsetWidth / 2}px`);
        ch.style.setProperty("--dy", `${h + 16 - ch.offsetTop - ch.offsetHeight / 2}px`);
      });
    }
  }
  new ResizeObserver(place).observe(box);
  document.fonts.ready.then(place);

  const canvas = renderer.domElement, ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera);
    return columns.find((c) => ray.intersectObject(c.spin, true).length) ?? null;
  }
  canvas.onpointermove = (e) => { hovered = pick(e); canvas.style.cursor = hovered ? "pointer" : "default"; };
  canvas.onpointerleave = () => (hovered = null);
  canvas.onclick = (e) => pick(e)?.d.b.click();

  // 5. Animation
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  let time = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    const selected = columns.find((c) => c.d.b.getAttribute("aria-pressed") === "true");
    for (const c of columns) {
      const on = c === hovered || c === selected;
      c.glow += ((on ? 1 : 0) - c.glow) * 0.1;
      // Les cylindres poussent à l'arrivée, l'un après l'autre
      const k = calm ? 1 : Math.min(Math.max((time - c.i * 0.15) / 1.1, 0.001), 1);
      c.spin.scale.y = 1 - (1 - k) ** 3;
      if (!calm) c.spin.rotation.y += dt * (0.35 + c.glow * 2.6);
      c.side.emissiveIntensity = c.glow * 0.3;
      c.top.emissiveIntensity = c.glow * 0.7;
      const opacity = selected && !on ? 0.35 : 1;
      for (const m of [c.side, c.top, c.inside]) m.opacity += (opacity - m.opacity) * 0.12;
      c.tag.classList.toggle("on", on);
      c.tag.setAttribute("aria-pressed", c === selected);
    }
    renderer.render(scene, camera);
  }
  // L'animation s'arrête quand le graphique n'est plus à l'écran
  new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null)).observe(box);
} catch (error) {
  console.error(error);
  document.querySelector("#cyl3d")?.remove();
  nav.style.display = ""; // sans 3D, les boutons simples restent disponibles
}

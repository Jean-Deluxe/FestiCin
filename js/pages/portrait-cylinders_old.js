// Quatre cylindres en 3D (Three.js) : ils tournent, la partie blanche rebondit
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
const info = [...nav.children]
  .map((b) => {
    const [name, n, pct] = b.textContent.split(" - ");
    return { name, n: +n, pct, b, c: b.style.getPropertyValue("--c") };
  })
  .sort((a, b) => a.n - b.n);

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

  // 2. Lumières : un environnement de studio donne les reflets
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-6, 10, 7);
  const rimLight = new THREE.DirectionalLight(0xff9a80, 1.2);
  rimLight.position.set(8, 4, -6);
  scene.add(key, rimLight);

  const glossy = (opts) =>
    new THREE.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, ...opts });

  function texture(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  const mesh = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; return m; };

  // 3. Une colonne par genre
  const R = 0.95, max = Math.max(...info.map((d) => d.n));
  const columns = info.map((d, i) => {
    const H = (5 * d.n) / max, x = (i - 1.5) * 3;
    const color = new THREE.Color(d.c);
    // Texte enroulé autour du cylindre, répété deux fois
    const texH = Math.round((1024 * H) / (2 * Math.PI * R));
    const label = texture(1024, texH, (g) => {
      g.fillStyle = d.c; g.fillRect(0, 0, 1024, texH);
      g.fillStyle = "#fff"; g.textAlign = "center"; g.shadowColor = "#0007"; g.shadowBlur = 8;
      const words = d.name.toUpperCase().split(" ");
      for (const cx of [256, 768]) {
        g.font = "700 46px Inter, sans-serif";
        words.forEach((w, k) => g.fillText(w, cx, texH - 190 - (words.length - 1 - k) * 52, 320));
        g.font = "700 104px Inter, sans-serif";
        g.fillText(d.n, cx, texH - 70);
      }
    });
    const numero = texture(768, 164, (g) => {
      g.fillStyle = "#F7EDDE"; g.fillRect(0, 0, 768, 164);
      g.fillStyle = `#${color.clone().multiplyScalar(0.55).getHexString()}`;
      g.font = "700 96px Lora, serif"; g.textAlign = "center"; g.textBaseline = "middle";
      for (const cx of [128, 384, 640]) g.fillText(`0${i + 1}`, cx, 86);
    });

    const body = glossy({ map: label });
    const plain = glossy({ color });
    const dark = glossy({ color: color.clone().multiplyScalar(0.35), side: THREE.DoubleSide });
    const white = glossy({ color: 0xf7edde });

    const spin = new THREE.Group();
    const torus = new THREE.TorusGeometry(R - 0.07, 0.07, 24, 96).rotateX(Math.PI / 2);
    spin.add(
      mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), body, H / 2),
      mesh(torus, plain, H), mesh(torus, plain, 0.03),
      mesh(new THREE.RingGeometry(0.7, R - 0.05, 96).rotateX(-Math.PI / 2), plain, H),
      mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.35, 96, 1, true), dark, H - 0.175),
      mesh(new THREE.CircleGeometry(0.7, 96).rotateX(-Math.PI / 2), dark, H - 0.35),
    );
    // Partie blanche aux bords arrondis
    const core = new THREE.Group();
    core.add(
      mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.7, 96, 1, true), glossy({ map: numero }), 0.35),
      mesh(new THREE.TorusGeometry(0.5, 0.06, 24, 96).rotateX(Math.PI / 2), white, 0.7),
      mesh(new THREE.CircleGeometry(0.5, 96).rotateX(-Math.PI / 2), white, 0.76),
    );
    const col = new THREE.Group();
    col.add(spin, core);
    col.position.x = x;
    const mirror = col.clone(); // reflet au sol
    mirror.scale.y = -1;
    col.traverse((o) => (o.renderOrder = 2));
    mirror.traverse((o) => (o.renderOrder = 0));
    const glass = mesh(new THREE.CylinderGeometry(R + 0.12, R + 0.12, 6.2, 96, 1, true),
      new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.07, roughness: 0.03, clearcoat: 1, depthWrite: false }), 3.1);
    glass.position.x = x;
    const glassLayer = new THREE.Group(); // dessiné après les colonnes
    glassLayer.renderOrder = 3;
    glassLayer.add(glass);
    scene.add(col, mirror, glassLayer);
    const materials = [body, plain, dark, white, core.children[0].material];
    return { d, i, H, col, mirror, materials, hover: 0, angle: -Math.PI / 2 };
  });

  const floor = mesh(new THREE.PlaneGeometry(40, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x1a161c, transparent: true, opacity: 0.82, depthWrite: false }));
  floor.renderOrder = 1;
  scene.add(floor);

  // 4. Légendes toujours lisibles (et utilisables au clavier)
  const captions = document.createElement("div");
  captions.className = "captions";
  columns.forEach((c) => {
    const el = document.createElement("button");
    el.type = "button";
    el.style.setProperty("--c", c.d.c);
    el.setAttribute("aria-pressed", "false");
    el.innerHTML = `<b>${c.d.pct}</b><strong>${c.d.name}</strong><p>${c.d.n} festivals, dont ${solo[codes[c.d.name]] ?? 0} uniquement ce genre.</p>`;
    el.onclick = () => c.d.b.click();
    el.onpointerenter = el.onfocus = () => (hovered = c);
    el.onpointerleave = el.onblur = () => (hovered = null);
    c.button = el;
    captions.append(el);
  });
  box.append(renderer.domElement, captions);
  nav.before(box);
  nav.style.display = "none";

  // 5. Caméra, souris et animation
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 200);
  const tan = Math.tan((11 * Math.PI) / 180);
  let distance = 30, hovered = null, mouseX = 0;

  new ResizeObserver(() => {
    const w = box.clientWidth, h = Math.min(640, Math.max(380, w * 0.65));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    distance = Math.max(12.4 / (2 * tan * camera.aspect), 8.8 / (2 * tan));
    camera.updateProjectionMatrix();
    captions.style.width = `${Math.min(100, (12 / (2 * distance * tan * camera.aspect)) * 100)}%`;
  }).observe(box);

  const canvas = renderer.domElement, ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.set(mouseX, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera);
    return columns.find((c) => ray.intersectObject(c.col, true).length) ?? null;
  }
  canvas.onpointermove = (e) => { hovered = pick(e); canvas.style.cursor = hovered ? "pointer" : "default"; };
  canvas.onpointerleave = () => { hovered = null; mouseX = 0; };
  canvas.onclick = (e) => pick(e)?.d.b.click();

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  let time = 0, camX = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    const selected = columns.find((c) => c.d.b.getAttribute("aria-pressed") === "true");
    for (const c of columns) {
      const active = c === hovered || c === selected;
      c.hover += ((active ? 1 : 0) - c.hover) * 0.1;
      if (!calm) c.angle += dt * (0.45 + c.hover * 1.1);
      c.col.position.y = c.hover * 0.3;

      // Rebond : la pièce blanche s'écrase un peu en retombant
      const wave = calm ? 0 : Math.abs(Math.sin(time * 2.6 + c.i * 0.7));
      const squash = calm ? 0 : Math.max(0, 1 - wave / 0.25) * 0.16;
      const [spin, core] = c.col.children;
      spin.rotation.y = c.angle;
      core.rotation.y = -c.angle;
      core.position.y = c.H - 0.3 + wave * (0.55 + c.hover * 0.35);
      core.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);

      const [mSpin, mCore] = c.mirror.children;
      mSpin.rotation.copy(spin.rotation);
      mCore.rotation.copy(core.rotation);
      mCore.position.copy(core.position);
      mCore.scale.copy(core.scale);
      c.mirror.position.y = -c.col.position.y;

      const opacity = selected && !active ? 0.3 : 1;
      c.materials.forEach((m) => (m.opacity += (opacity - m.opacity) * 0.12));
      c.button.setAttribute("aria-pressed", c === selected);
    }
    camX += ((calm ? 0 : mouseX * 2.2) - camX) * 0.05;
    camera.position.set(camX, 2.9 + distance * 0.2, distance);
    camera.lookAt(0, 2.9, 0);
    renderer.render(scene, camera);
  }
  // L'animation s'arrête quand le graphique n'est plus à l'écran
  new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null)).observe(box);
} catch (error) {
  console.error(error);
  nav.style.display = ""; // sans 3D, les boutons simples restent disponibles
}
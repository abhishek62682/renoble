/**
 * index-v3 copy of showcase.js (smaller, centred ribbon).
 * "Design in Motion": a scroll-driven scene in three acts.
 *   1. the two headline words slide in from opposite sides and cross over
 *   2. a ribbon of project cards spirals up around them
 *   3. the cards fly in again and settle into a grid
 * Everything is a function of one number, the timeline position t (0 to 14), so it
 * plays forwards and backwards with the scroll bar.
 */
/* like significo.com: the section is white and flips to black (timed, not tied to the scroll bar) once its top touches the top of the screen, and flips back to white when it leaves */
const wrap = document.querySelector(".sc-embed");
function tint() {
  if (!wrap) return;
  const box = wrap.getBoundingClientRect();
  const mid = window.innerHeight / 2;
  wrap.classList.toggle("is-dark", box.top <= 0 && box.bottom > mid);
}
window.addEventListener("scroll", tint, { passive: true });
window.addEventListener("resize", tint);
tint();

const DURATION = 14;
const RATIO = 1.45; // card width / height
const root = document.documentElement;
const links = Array.from(document.querySelectorAll(".sc-links a"));

function showStatic() {
  root.classList.add("sc-static");
  links.forEach((a) => {
    if (a.dataset.image) a.style.backgroundImage = `url(${a.dataset.image})`;
  });
}

/* ---------- smooth curves through key positions ---------- */
function curve(points) {
  const slope = points.map((p, i) => {
    const a = points[Math.max(i - 1, 0)];
    const b = points[Math.min(i + 1, points.length - 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    const last = points[points.length - 1];
    if (t >= last[0]) return last[1];
    const i = points.findIndex((p) => p[0] > t) - 1;
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const h = x1 - x0;
    const s = (t - x0) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * slope[i] + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * h * slope[i + 1];
  };
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, s) => a + (b - a) * s;
const easeOut = (s) => 1 - Math.pow(1 - s, 3);
const range = (t, a, b) => clamp((t - a) / (b - a));

// headline: horizontal centre of the first word (the second mirrors it) and its height, as screen fractions
const wordX = curve([[0, -0.09], [1, 0], [1.5, 0.11], [2, 0.23], [2.5, 0.35], [3, 0.48], [4, 0.68], [4.75, 0.84], [5.5, 0.87], [6, 0.92], [6.75, 1.06], [7.6, 1.35]]);
const wordY = curve([[0, 0.78], [0.5, 0.72], [1, 0.55], [1.5, 0.43], [2, 0.425]]);
// ribbon: angle of the first card around the spiral
const spin = curve([[1.5, -5.1], [2.25, -4.05], [3, -3.1], [3.5, -2.1], [4.25, 0.2], [4.75, 1.75], [5.25, 3.05], [6, 4.5], [6.75, 5.85], [7.5, 7.3], [8.25, 9], [8.8, 10.4]]);

// final grid: card index, slot (column, row), where it flies in from (screen fractions), start and end time
const LANDING = [
  { card: 0, col: 0, row: 0, from: [0.02, -0.2], at: [7.2, 10.4] },
  { card: 1, col: 1, row: 0, from: [0.45, -0.3], at: [7.6, 10.7] },
  { card: 4, col: 2, row: 0, from: [1.15, -0.08], at: [8.1, 11] },
  { card: 2, col: 0, row: 1, from: [-0.18, 0.98], at: [8.8, 11.4] },
  { card: 7, col: 1, row: 1, from: [0.42, 1.28], at: [9.1, 11.7] },
  { card: 6, col: 2, row: 1, from: [1.16, 1.14], at: [9.6, 12.1] },
];

/* ---------- card pictures ---------- */
// The hero designs, in the order they travel round the ribbon: assets/images/hero/hero-01.jpg to hero-09.jpg
const CARDS = Array.from({ length: 9 }, (_, i) => `assets/images/hero/hero-0${i + 1}.jpg`);

function paint(src) {
  const canvas = document.createElement("canvas");
  canvas.width = 1160;
  canvas.height = Math.round(1160 / RATIO);
  const g = canvas.getContext("2d");
  const { width: w, height: h } = canvas;
  g.beginPath();
  g.roundRect ? g.roundRect(0, 0, w, h, 22) : g.rect(0, 0, w, h);
  g.clip();
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      // fill the card, keeping the top of the design (its menu and headline)
      const scale = Math.max(w / img.width, h / img.height);
      g.drawImage(img, (w - img.width * scale) / 2, 0, img.width * scale, img.height * scale);
      resolve(canvas);
    };
    img.onerror = () => {
      g.fillStyle = "#777";
      g.fillRect(0, 0, w, h);
      resolve(canvas);
    };
    img.src = src;
  });
}

/* ---------- the 3D scene ---------- */
// Each card is a thin sheet. "uHelix" bends it along the spiral; otherwise it is a nearly flat tile.
const VERTEX = `
  uniform float uHelix, uTheta, uSpan, uRx, uRz, uRise, uHeight, uScale;
  uniform vec2 uSize, uCenter;
  uniform float uBend, uTilt;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p;
    if (uHelix > 0.5) {
      float a = uTheta + (0.5 - uv.x) * uSpan;
      p = vec3(-uRx * sin(a), uRise * a + (uv.y - 0.5) * uHeight, uRz * cos(a)) * vec3(uScale, uScale, uScale);
    } else {
      vec2 q = (uv - 0.5) * uSize;
      float c = cos(uTilt), s = sin(uTilt);
      float wave = sin(uv.x * 3.14159) - 0.64;
      p = vec3(uCenter + mat2(c, s, -s, c) * q, wave * uBend);
      p.y += (uv.x - 0.5) * uBend * 0.12;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const FRAGMENT = `
  uniform sampler2D uMap;
  varying vec2 vUv;
  void main() {
    // seen from behind, mirror the picture back so text still reads correctly
    vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
    vec4 color = texture2D(uMap, uv);
    if (color.a < 0.5) discard;
    gl_FragColor = color;
  }
`;

async function start() {
  const THREE = await import("https://unpkg.com/three@0.160.0/build/three.module.js");
  const canvas = document.querySelector(".sc-canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const scene = new THREE.Scene();
  const CAMERA = 14; // distance to the middle of the spiral
  const HEIGHT = 10; // world units visible from top to bottom at that distance
  const camera = new THREE.PerspectiveCamera((2 * Math.atan(HEIGHT / 2 / CAMERA) * 180) / Math.PI, 1, 0.1, 100);
  camera.position.z = CAMERA;

  const pictures = await Promise.all(CARDS.map(paint));

  const geometry = new THREE.PlaneGeometry(1, 1, 48, 1);
  const meshes = pictures.map((picture) => {
    const map = new THREE.CanvasTexture(picture);
    map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: map }, uHelix: { value: 1 }, uTheta: { value: 0 }, uSpan: { value: 0.45 },
        uRx: { value: 6.4 }, uRz: { value: 8.4 }, uRise: { value: 1.2 }, uHeight: { value: 2 }, uScale: { value: 1 },
        uSize: { value: new THREE.Vector2(4, 4 / RATIO) }, uCenter: { value: new THREE.Vector2() },
        uBend: { value: 0 }, uTilt: { value: 0 },
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; // positions are computed in the shader
    scene.add(mesh);
    return mesh;
  });

  const stage = document.querySelector(".sc-stage");
  const section = document.querySelector(".sc-scroll");
  const [wordA, wordB] = document.querySelectorAll(".sc-word");
  const sub = document.querySelector(".sc-sub");
  const note = document.querySelector(".sc-note");
  const more = document.querySelector(".sc-more");
  const hint = document.querySelector(".sc-hint");
  const list = document.querySelector(".sc-links");

  let W = 1, H = 1, grid = null, sizes = [0, 0];

  function layout() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    sizes = [wordA.offsetWidth, wordB.offsetWidth, wordA.offsetHeight];

    // grid slots in screen fractions: 3 x 2 on wide screens, 2 x 3 on tall ones
    const tall = W / H < 0.9;
    const cols = tall ? 2 : 3;
    const rows = tall ? 3 : 2;
    const gap = tall ? 10 : W * 0.012;
    const cw = Math.min(W * (tall ? 0.44 : 0.25), H * (tall ? 0.2 : 0.29) * RATIO);
    const ch = cw / RATIO;
    const slots = LANDING.map((l, i) => {
      const col = tall ? i % 2 : l.col;
      const row = tall ? Math.floor(i / 2) : l.row;
      return {
        x: 0.5 + ((col - (cols - 1) / 2) * (cw + gap)) / W,
        y: 0.502 + ((row - (rows - 1) / 2) * (ch + gap)) / H,
      };
    });
    grid = { cw, ch, slots };
    // the links are listed in grid order: top row, then bottom row
    links.forEach((a, i) => {
      Object.assign(a.style, {
        width: `${cw}px`, height: `${ch}px`,
        left: `${slots[i].x * W - cw / 2}px`, top: `${slots[i].y * H - ch / 2}px`,
      });
    });
  }

  function draw(t) {
    const worldW = HEIGHT * (W / H);
    const x = wordX(t);
    const y = wordY(t);
    wordA.style.transform = `translate3d(${x * W - sizes[0] / 2}px, ${y * H - sizes[2] / 2}px, 0)`;
    wordB.style.transform = `translate3d(${(1 - x) * W - sizes[1] / 2}px, ${(y + 0.147) * H - sizes[2] / 2}px, 0)`;
    sub.style.transform = `translate3d(-50%, ${(y + 0.052) * H}px, 0)`;
    sub.style.opacity = 1 - range(t, 7, 7.8);
    const extras = range(t, 0.9, 1.5);
    note.style.opacity = extras;
    more.style.opacity = extras;
    hint.style.opacity = 1 - range(t, 0.05, 0.6);

    // narrower screens see a smaller spiral
    // v3: on wide screens the whole spiral is 25% smaller, so the reel stays in the middle instead of stretching across
    const scale = clamp(W / H / 1.6, 0.42, 1.15) * lerp(1, 0.75, range(W / H, 0.7, 1.4));
    const head = spin(t);
    const flying = t >= LANDING[0].at[0];

    meshes.forEach((mesh, i) => {
      const u = mesh.material.uniforms;
      const landing = LANDING.findIndex((l) => l.card === i);
      const plan = LANDING[landing];

      if (plan && t >= plan.at[0]) {
        const s = easeOut(range(t, plan.at[0], plan.at[1]));
        const to = grid.slots[landing];
        // a gentle arc on the way in
        const fx = lerp(plan.from[0], to.x, s);
        const fy = lerp(plan.from[1], to.y, easeOut(s));
        const grow = lerp(1.08, 1, s);
        u.uHelix.value = 0;
        u.uCenter.value.set((fx - 0.5) * worldW, (0.5 - fy) * HEIGHT);
        u.uSize.value.set((grid.cw / W) * worldW * grow, (grid.ch / H) * HEIGHT * grow);
        u.uBend.value = (1 - s) * (landing % 2 ? 1.4 : -1.4);
        u.uTilt.value = (1 - s) * (landing % 3 === 0 ? 0.22 : landing % 3 === 1 ? -0.12 : -0.2);
        mesh.renderOrder = landing;
        mesh.visible = true;
      } else {
        u.uHelix.value = 1;
        u.uScale.value = scale;
        u.uTheta.value = head - i * 0.475;
        // the ribbon has left the top of the screen by the time the grid is full
        mesh.visible = t > 1.5 && t < 8.8 && !(flying && u.uTheta.value < 2);
      }
    });

    list.classList.toggle("is-ready", t > 12.2);
    renderer.render(scene, camera);
  }

  /* ---------- scrolling ---------- */
  const target = () => {
    const box = section.getBoundingClientRect();
    return clamp(-box.top / Math.max(box.height - H, 1)) * DURATION;
  };
  let current = 0, shown = -1, last = performance.now(), running = false;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.12);
    last = now;
    const goal = target();
    // ease towards the scroll position so wheel steps feel continuous
    current += (goal - current) * (1 - Math.exp(-dt * 7));
    if (Math.abs(goal - current) < 0.001) current = goal;
    if (current !== shown) {
      shown = current;
      draw(current);
    }
    if (running) requestAnimationFrame(frame);
  }
  const play = (on) => {
    if (on === running) return;
    running = on;
    if (on) {
      last = performance.now();
      requestAnimationFrame(frame);
    }
  };

  layout();
  current = target();
  draw(current);
  window.addEventListener("resize", () => {
    layout();
    draw(current);
  });
  // only animate while the section is on screen
  new IntersectionObserver(([entry]) => play(entry.isIntersecting)).observe(section);
}

if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  showStatic();
} else {
  start().catch((error) => {
    console.error(error);
    showStatic();
  });
}

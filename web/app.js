import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";

const SPECIES = [
  { key: "e+", label: "陽電子 e+", color: "#ff3b3b", group: "em" },
  { key: "e-", label: "電子 e−", color: "#ffe14a", group: "em" },
  { key: "mu", label: "ミューオン μ", color: "#4da3ff", group: "mu" },
  { key: "piK", label: "π / K", color: "#3dde7a", group: "h" },
  { key: "N", label: "核子", color: "#ff4dff", group: "h" },
  { key: "A", label: "原子核", color: "#f4f4f4", group: "a" },
];

const SPECIES_BY_KEY = Object.fromEntries(SPECIES.map((s) => [s.key, s]));

const SLIDER_MAX = { em: 20, mu: 100, h: 100 };

const canvas = document.getElementById("stage");
const overlay = document.getElementById("overlay");
const overlayText = document.getElementById("overlay-text");
const overlayBar = document.getElementById("overlay-bar");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  logarithmicDepthBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x07080c, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 1, 2_000_000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN,
};
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
controls.addEventListener("start", () => {
  for (const button of document.querySelectorAll("[data-view]")) {
    button.classList.remove("is-on");
  }
});

const decor = new THREE.Group();
scene.add(decor);
const trackRoot = new THREE.Group();
scene.add(trackRoot);

const state = {
  model: null,
  shown: Object.fromEntries(SPECIES.map((s) => [s.key, true])),
  cuts: { em: 0.05, mu: 2, h: 0.3 },
  floors: { em: 0.05, mu: 0.3, h: 0.1 },
  view: "iso",
};

const speciesBox = document.getElementById("species");
for (const spec of SPECIES) {
  const label = document.createElement("label");
  label.dataset.key = spec.key;
  label.innerHTML = `
    <input type="checkbox" checked />
    <i class="swatch" style="background:${spec.color}"></i>
    <span>${spec.label}</span>
    <span class="count">—</span>`;
  label.querySelector("input").addEventListener("change", (event) => {
    state.shown[spec.key] = event.target.checked;
    label.classList.toggle("off", !event.target.checked);
    const mesh = trackRoot.getObjectByName(spec.key);
    if (mesh) mesh.visible = event.target.checked;
  });
  speciesBox.appendChild(label);
}

function setOverlay(text, ratio) {
  overlay.hidden = false;
  overlayText.textContent = text;
  overlayBar.style.width = `${Math.max(0, Math.min(1, ratio || 0)) * 100}%`;
}

function hideOverlay() {
  overlay.hidden = true;
}

function fmtGeV(value) {
  if (value >= 10) return `${value.toFixed(1)} GeV`;
  if (value >= 1) return `${value.toFixed(2)} GeV`;
  if (value >= 0.01) return `${(value * 1000).toFixed(0)} MeV`;
  return `${value.toExponential(1)} GeV`;
}

function fmtKm(metres) {
  const km = metres / 1000;
  const digits = Math.abs(km) >= 10 ? 1 : 2;
  return `${km.toFixed(digits)} km`;
}

function energyFromSlider(slider, floor, maxEnergy) {
  const t = Number(slider.value) / 1000;
  if (t <= 0) return floor;
  const lo = Math.log10(Math.max(floor, 1e-6));
  const hi = Math.log10(Math.max(maxEnergy, floor * 1.01));
  return 10 ** (lo + t * (hi - lo));
}

function sliderFromEnergy(energy, floor, maxEnergy) {
  if (energy <= floor * 1.0000001) return 0;
  const lo = Math.log10(Math.max(floor, 1e-6));
  const hi = Math.log10(Math.max(maxEnergy, floor * 1.01));
  const t = (Math.log10(energy) - lo) / (hi - lo);
  return Math.round(Math.min(1, Math.max(0, t)) * 1000);
}

function readCutsFromSliders() {
  state.cuts.em = energyFromSlider(document.getElementById("cut-em"), state.floors.em, SLIDER_MAX.em);
  state.cuts.mu = energyFromSlider(document.getElementById("cut-mu"), state.floors.mu, SLIDER_MAX.mu);
  state.cuts.h = energyFromSlider(document.getElementById("cut-h"), state.floors.h, SLIDER_MAX.h);
  document.getElementById("read-em").textContent = `≥ ${fmtGeV(state.cuts.em)}`;
  document.getElementById("read-mu").textContent = `≥ ${fmtGeV(state.cuts.mu)}`;
  document.getElementById("read-h").textContent = `≥ ${fmtGeV(state.cuts.h)}`;
}

function syncSliders() {
  const { floors, cuts } = state;
  document.getElementById("cut-em").value = String(sliderFromEnergy(cuts.em, floors.em, SLIDER_MAX.em));
  document.getElementById("cut-mu").value = String(sliderFromEnergy(cuts.mu, floors.mu, SLIDER_MAX.mu));
  document.getElementById("cut-h").value = String(sliderFromEnergy(cuts.h, floors.h, SLIDER_MAX.h));
  readCutsFromSliders();
}

function keepTrack(group, ke) {
  if (group === "a") return true;
  return ke >= state.cuts[group];
}

function parseCxs(buffer) {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== "CXS1") throw new Error("CXS1 形式ではありません");
  let offset = 4;
  const version = view.getUint32(offset, true);
  offset += 4;
  if (version !== 1) throw new Error(`未対応の版です (${version})`);
  const metaLen = view.getUint32(offset, true);
  offset += 4;
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, offset, metaLen)));
  offset += metaLen;
  const bounds = [];
  for (let i = 0; i < 6; i += 1) {
    bounds.push(view.getFloat32(offset, true));
    offset += 4;
  }
  const nSpecies = view.getUint32(offset, true);
  offset += 4;
  const species = [];
  for (let s = 0; s < nSpecies; s += 1) {
    const readString = () => {
      const n = view.getUint8(offset);
      offset += 1;
      const text = new TextDecoder().decode(new Uint8Array(buffer, offset, n));
      offset += n;
      return text;
    };
    const key = readString();
    const label = readString();
    const color = readString();
    const nTracks = view.getUint32(offset, true);
    offset += 4;
    const lengths = new Uint16Array(nTracks);
    const ke = new Float32Array(nTracks);
    let nPoints = 0;
    const start = offset;
    for (let i = 0; i < nTracks; i += 1) {
      const npts = view.getUint16(offset, true);
      offset += 2 + 4 + 2;
      offset += npts * 12;
      nPoints += npts;
    }
    offset = start;
    const xyz = new Float32Array(nPoints * 3);
    let point = 0;
    for (let i = 0; i < nTracks; i += 1) {
      const npts = view.getUint16(offset, true);
      offset += 2;
      lengths[i] = npts;
      ke[i] = view.getFloat32(offset, true);
      offset += 4;
      offset += 2;
      for (let k = 0; k < npts * 3; k += 1) {
        xyz[point] = view.getFloat32(offset, true);
        point += 1;
        offset += 4;
      }
    }
    species.push({ key, label, color, lengths, ke, xyz });
  }
  return { meta, bounds, species };
}

function classify(pid, charge) {
  if (pid === 2) return charge > 0 ? "e+" : "e-";
  if (pid === 3) return "mu";
  if (pid === 4 || pid === 5) return "piK";
  if (pid === 6 && charge !== 0) return "N";
  if (pid === 9) return "A";
  return null;
}

function passBake(pid, ke, cuts) {
  if (pid === 1 || pid === 2) return ke > cuts.eth_em;
  if (pid === 3) return ke > cuts.eth_mu;
  if (pid === 4 || pid === 5 || pid === 6) return ke > cuts.eth_h;
  if (pid === 9) return true;
  return false;
}

class Bag {
  constructor() {
    this.xyz = new Float32Array(4096);
    this.used = 0;
    this.lengths = [];
    this.kes = [];
  }

  add(points, ke) {
    const need = this.used + points.length;
    if (need > this.xyz.length) {
      let cap = this.xyz.length;
      while (cap < need) cap *= 2;
      const next = new Float32Array(cap);
      next.set(this.xyz.subarray(0, this.used));
      this.xyz = next;
    }
    this.xyz.set(points, this.used);
    this.used += points.length;
    this.lengths.push(points.length / 3);
    this.kes.push(ke);
  }

  freeze() {
    return {
      xyz: this.xyz.slice(0, this.used),
      lengths: Uint16Array.from(this.lengths),
      ke: Float32Array.from(this.kes),
    };
  }
}

function downsample(xyz, count, maxPts) {
  if (count <= maxPts) return xyz.slice(0, count * 3);
  const out = new Float32Array(maxPts * 3);
  let previous = -1;
  let written = 0;
  for (let i = 0; i < maxPts; i += 1) {
    let j = Math.round((i * (count - 1)) / (maxPts - 1));
    if (i === 0) j = 0;
    if (i === maxPts - 1) j = count - 1;
    if (j === previous) continue;
    previous = j;
    out[written * 3] = xyz[j * 3];
    out[written * 3 + 1] = xyz[j * 3 + 1];
    out[written * 3 + 2] = xyz[j * 3 + 2];
    written += 1;
  }
  return out.slice(0, written * 3);
}

async function parseTrace(file, cuts, onProgress) {
  const reader = file.stream().getReader();
  const decoder = new TextDecoder();
  let carry = "";
  let got = 0;
  const bags = Object.fromEntries(SPECIES.map((s) => [s.key, new Bag()]));
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  let first = null;
  const track = { xyz: new Float32Array(1024 * 3), n: 0, pid: 0, ke: 0, q: 0, on: false };

  const grow = () => {
    const next = new Float32Array(track.xyz.length * 2);
    next.set(track.xyz);
    track.xyz = next;
  };

  const thin = () => {
    const n = track.n;
    const src = track.xyz;
    let w = 1;
    for (let i = 1; i < n - 1; i += 2) {
      src[w * 3] = src[i * 3];
      src[w * 3 + 1] = src[i * 3 + 1];
      src[w * 3 + 2] = src[i * 3 + 2];
      w += 1;
    }
    src[w * 3] = src[(n - 1) * 3];
    src[w * 3 + 1] = src[(n - 1) * 3 + 1];
    src[w * 3 + 2] = src[(n - 1) * 3 + 2];
    track.n = w + 1;
  };

  const expand = (x, y, z) => {
    if (x < bounds[0]) bounds[0] = x;
    if (y < bounds[1]) bounds[1] = y;
    if (z < bounds[2]) bounds[2] = z;
    if (x > bounds[3]) bounds[3] = x;
    if (y > bounds[4]) bounds[4] = y;
    if (z > bounds[5]) bounds[5] = z;
  };

  const flush = () => {
    if (track.n >= 2 && passBake(track.pid, track.ke, cuts)) {
      const key = classify(track.pid, track.q);
      if (key) {
        const pts = downsample(track.xyz, track.n, cuts.max_pts);
        bags[key].add(pts, track.ke);
        for (let i = 0; i < pts.length; i += 3) expand(pts[i], pts[i + 1], pts[i + 2]);
      }
    }
    track.n = 0;
    track.on = false;
  };

  const takeLine = (line) => {
    if (!line.trim()) {
      flush();
      return;
    }
    const w = line.trim().split(/\s+/);
    if (w.length < 7) return;
    const x = Number(w[0]);
    const y = Number(w[1]);
    const z = Number(w[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    if (!track.on) {
      track.pid = Number.parseInt(w[3], 10);
      track.ke = Number(w[4]);
      track.q = Number.parseInt(w[5], 10);
      track.on = true;
      if (!first) {
        first = { pid: track.pid, charge: track.q, ke: track.ke, x, y, z };
      }
    }
    if (track.n >= 80_000) thin();
    if ((track.n + 1) * 3 > track.xyz.length) grow();
    const i = track.n * 3;
    track.xyz[i] = x;
    track.xyz[i + 1] = y;
    track.xyz[i + 2] = z;
    track.n += 1;
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.byteLength;
    onProgress(got, file.size);
    carry += decoder.decode(value, { stream: true });
    const lines = carry.split("\n");
    carry = lines.pop() || "";
    for (const line of lines) takeLine(line);
  }
  carry += decoder.decode();
  if (carry) takeLine(carry);
  flush();

  const counts = {};
  const species = SPECIES.map((spec) => {
    const frozen = bags[spec.key].freeze();
    counts[spec.key] = frozen.lengths.length;
    return { key: spec.key, label: spec.label, color: spec.color, ...frozen };
  });
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  if (!total) throw new Error("描けるトラックがありません。エネルギーの下限を下げてみてください。");
  const finite = bounds.every(Number.isFinite);
  return {
    meta: {
      source: file.name,
      bake: {
        eth_em: cuts.eth_em,
        eth_mu: cuts.eth_mu,
        eth_h: cuts.eth_h,
        max_pts: cuts.max_pts,
      },
      display: {
        eth_em: Math.max(cuts.eth_em, 0.05),
        eth_mu: Math.max(cuts.eth_mu, 2),
        eth_h: Math.max(cuts.eth_h, 0.3),
      },
      counts,
      first,
      notes: "ブラウザでテキスト trace を読みました。",
    },
    bounds: finite ? bounds : [0, 0, 0, 1, 1, 1],
    species,
  };
}

function disposeObject(object) {
  object.traverse((node) => {
    if (node.geometry) node.geometry.dispose();
    if (node.material) {
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (material.map) material.map.dispose();
        material.dispose();
      }
    }
  });
}

function clearGroup(group) {
  for (const child of [...group.children]) {
    group.remove(child);
    disposeObject(child);
  }
}

function rebuildTracks() {
  clearGroup(trackRoot);
  const model = state.model;
  if (!model) return;
  for (const spec of model.species) {
    const info = SPECIES_BY_KEY[spec.key] || { group: "a", color: spec.color };
    let segments = 0;
    for (let t = 0; t < spec.lengths.length; t += 1) {
      if (!keepTrack(info.group, spec.ke[t])) continue;
      if (spec.lengths[t] >= 2) segments += spec.lengths[t] - 1;
    }
    const row = speciesBox.querySelector(`[data-key="${spec.key}"] .count`);
    const total = spec.lengths.length.toLocaleString("ja-JP");
    if (row) row.textContent = `${countKept(spec, info.group)} / ${total}`;
    if (!segments) continue;
    const pos = new Float32Array(segments * 2 * 3);
    let out = 0;
    let base = 0;
    for (let t = 0; t < spec.lengths.length; t += 1) {
      const npts = spec.lengths[t];
      if (keepTrack(info.group, spec.ke[t]) && npts >= 2) {
        for (let i = 0; i < npts - 1; i += 1) {
          const a = (base + i) * 3;
          const b = (base + i + 1) * 3;
          pos[out] = spec.xyz[a];
          pos[out + 1] = spec.xyz[a + 2];
          pos[out + 2] = spec.xyz[a + 1];
          pos[out + 3] = spec.xyz[b];
          pos[out + 4] = spec.xyz[b + 2];
          pos[out + 5] = spec.xyz[b + 1];
          out += 6;
        }
      }
      base += npts;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const material = new THREE.LineBasicMaterial({ color: spec.color || info.color });
    const lines = new THREE.LineSegments(geometry, material);
    lines.name = spec.key;
    lines.visible = state.shown[spec.key] !== false;
    trackRoot.add(lines);
  }
  for (const spec of SPECIES) {
    if (model.species.some((item) => item.key === spec.key)) continue;
    const row = speciesBox.querySelector(`[data-key="${spec.key}"] .count`);
    if (row) row.textContent = "0 / 0";
  }
}

function countKept(spec, group) {
  let n = 0;
  for (let t = 0; t < spec.lengths.length; t += 1) {
    if (spec.lengths[t] >= 2 && keepTrack(group, spec.ke[t])) n += 1;
  }
  return n.toLocaleString("ja-JP");
}

function makeSprite(text, color) {
  const board = document.createElement("canvas");
  board.width = 256;
  board.height = 128;
  const ctx = board.getContext("2d");
  ctx.clearRect(0, 0, 256, 128);
  ctx.font = "64px sans-serif";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 64);
  const texture = new THREE.CanvasTexture(board);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  return sprite;
}

function setDecor(bounds) {
  clearGroup(decor);
  const [xmin, ymin, zmin, xmax, ymax, zmax] = bounds;
  const cx = (xmin + xmax) / 2;
  const cy = (ymin + ymax) / 2;
  const span = Math.max(xmax - xmin, ymax - ymin, 1000);
  const groundY = zmin <= 0 && zmax >= 0 ? 0 : zmin;
  const grid = new THREE.GridHelper(span * 1.35, 10, 0x415064, 0x243041);
  grid.position.set(cx, groundY, cy);
  decor.add(grid);

  const origin = new THREE.Group();
  origin.position.set(cx, groundY, cy);
  const length = span * 0.28;
  const axes = [
    { dir: new THREE.Vector3(1, 0, 0), color: "#f07178", text: "x" },
    { dir: new THREE.Vector3(0, 0, 1), color: "#7fd99a", text: "y" },
    { dir: new THREE.Vector3(0, 1, 0), color: "#8ecbff", text: "z" },
  ];
  for (const axis of axes) {
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      axis.dir.clone().multiplyScalar(length),
    ]);
    origin.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: axis.color })));
    const sprite = makeSprite(axis.text, axis.color);
    sprite.position.copy(axis.dir).multiplyScalar(length * 1.12);
    sprite.scale.set(length * 0.42, length * 0.21, 1);
    origin.add(sprite);
  }
  decor.add(origin);

  const cell = (span * 1.35) / 10;
  document.getElementById("grid-note").textContent = `地面の格子間隔は約 ${fmtKm(cell)}。z を鉛直上向きに置いています。`;
  document.getElementById("bounds").textContent =
    `x ${fmtKm(xmin)} … ${fmtKm(xmax)}\n` +
    `y ${fmtKm(ymin)} … ${fmtKm(ymax)}\n` +
    `z ${fmtKm(zmin)} … ${fmtKm(zmax)}\n` +
    "端の飛跡は画面の外まで伸びます。ホイールで引けます。";
}

function quantile(values, p) {
  const copy = values.slice().sort((a, b) => a - b);
  return copy[Math.round((copy.length - 1) * p)];
}

function frameBox(model) {
  const xs = [];
  const ys = [];
  const zs = [];
  for (const spec of model.species) {
    let base = 0;
    for (let t = 0; t < spec.lengths.length; t += 1) {
      const npts = spec.lengths[t];
      if (npts >= 1) {
        const a = base * 3;
        const b = (base + npts - 1) * 3;
        xs.push(spec.xyz[a], spec.xyz[b]);
        ys.push(spec.xyz[a + 1], spec.xyz[b + 1]);
        zs.push(spec.xyz[a + 2], spec.xyz[b + 2]);
      }
      base += npts;
    }
  }
  let xmin = quantile(xs, 0.02);
  let xmax = quantile(xs, 0.98);
  let ymin = quantile(ys, 0.02);
  let ymax = quantile(ys, 0.98);
  const zmin = Math.min(0, quantile(zs, 0.01));
  const zTop = Math.max(quantile(zs, 0.98) * 1.2, zmin + 1000);
  const padX = Math.max((xmax - xmin) * 0.2, 600);
  const padY = Math.max((ymax - ymin) * 0.2, 600);
  model.focus = [quantile(xs, 0.5), quantile(ys, 0.5), quantile(zs, 0.4)];
  return [xmin - padX, ymin - padY, zmin, xmax + padX, ymax + padY, zTop];
}

function frame(mode) {
  const model = state.model;
  if (!model) return;
  state.view = mode;
  const box = model.frame || model.bounds;
  const [xmin, ymin, zmin, xmax, ymax, zmax] = box;
  const focus = model.focus
    ? new THREE.Vector3(model.focus[0], model.focus[2], model.focus[1])
    : new THREE.Vector3((xmin + xmax) / 2, (zmin + zmax) / 2, (ymin + ymax) / 2);
  const center = focus;
  const size = new THREE.Vector3(xmax - xmin, zmax - zmin, ymax - ymin);
  const radius = Math.max(size.x, size.y, size.z, 1000) * 0.85;
  const positions = {
    iso: new THREE.Vector3(center.x + radius, center.y + radius * 0.28, center.z + radius),
    top: new THREE.Vector3(center.x, center.y + radius * 2.3, center.z + radius * 0.04),
    xz: new THREE.Vector3(center.x, center.y + radius * 0.08, center.z + radius * 2.15),
    yz: new THREE.Vector3(center.x + radius * 2.15, center.y + radius * 0.08, center.z),
  };
  camera.position.copy(positions[mode] || positions.iso);
  controls.target.copy(center);
  const full = model.bounds;
  const fullRadius = Math.max(full[3] - full[0], full[5] - full[2], full[4] - full[1], radius);
  camera.near = Math.max(radius / 4000, 0.5);
  camera.far = fullRadius * 40;
  controls.maxDistance = fullRadius * 8;
  camera.updateProjectionMatrix();
  controls.update();
  for (const button of document.querySelectorAll("[data-view]")) {
    button.classList.toggle("is-on", button.dataset.view === mode);
  }
}

function describe(model) {
  const source = document.getElementById("source");
  const path = model.meta.source || "trace";
  source.replaceChildren();
  path.split("/").forEach((part, index, all) => {
    source.append(part);
    if (index < all.length - 1) {
      source.append("/");
      source.append(document.createElement("wbr"));
    }
  });
  const first = model.meta.first;
  const names = { 1: "γ", 2: "e±", 3: "μ", 4: "π", 5: "K", 6: "核子", 9: "原子核" };
  if (!first) {
    document.getElementById("first").textContent = model.meta.notes || "";
    return;
  }
  const who = names[first.pid] || `id ${first.pid}`;
  document.getElementById("first").textContent =
    `先頭の粒子: ${who}、電荷 ${first.charge}、${fmtGeV(first.ke)}、高さ ${fmtKm(first.z)}。 ${model.meta.notes || ""}`;
}

function useModel(model) {
  state.model = model;
  const bake = model.meta.bake || {};
  const display = model.meta.display || {};
  state.floors = {
    em: Number(bake.eth_em ?? 0.05),
    mu: Number(bake.eth_mu ?? 0.3),
    h: Number(bake.eth_h ?? 0.1),
  };
  state.cuts = {
    em: Number(display.eth_em ?? state.floors.em),
    mu: Number(display.eth_mu ?? state.floors.mu),
    h: Number(display.eth_h ?? state.floors.h),
  };
  syncSliders();
  describe(model);
  model.frame = frameBox(model);
  setDecor(model.frame);
  rebuildTracks();
  frame(state.view || "iso");
  hideOverlay();
}

let rebuildTimer = 0;
function scheduleRebuild() {
  readCutsFromSliders();
  window.clearTimeout(rebuildTimer);
  rebuildTimer = window.setTimeout(rebuildTracks, 60);
}

for (const id of ["cut-em", "cut-mu", "cut-h"]) {
  document.getElementById(id).addEventListener("input", scheduleRebuild);
}

document.getElementById("cut-showtrace").addEventListener("click", () => {
  state.cuts = {
    em: Math.max(state.floors.em, 0.01),
    mu: Math.max(state.floors.mu, 2),
    h: Math.max(state.floors.h, 0.3),
  };
  syncSliders();
  rebuildTracks();
});

document.getElementById("cut-all").addEventListener("click", () => {
  state.cuts = { ...state.floors };
  syncSliders();
  rebuildTracks();
});

for (const button of document.querySelectorAll("[data-view]")) {
  button.addEventListener("click", () => frame(button.dataset.view));
}

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const views = { Digit0: "iso", Digit1: "top", Digit2: "xz", Digit3: "yz" };
  const mode = views[event.code];
  if (mode) frame(mode);
});

function bakeCutsFromForm() {
  return {
    eth_em: Number(document.getElementById("bake-em").value),
    eth_mu: Number(document.getElementById("bake-mu").value),
    eth_h: Number(document.getElementById("bake-h").value),
    max_pts: Math.max(2, Math.min(64, Number(document.getElementById("bake-pts").value) || 12)),
  };
}

async function openFile(file) {
  setOverlay(`${file.name} を読み込んでいます`, 0);
  try {
    const head = new TextDecoder().decode(await file.slice(0, 4).arrayBuffer());
    if (head === "CXS1") {
      useModel(parseCxs(await file.arrayBuffer()));
      return;
    }
    const model = await parseTrace(file, bakeCutsFromForm(), (got, total) => {
      setOverlay(`${file.name} を読んでいます`, total ? got / total : 0);
    });
    useModel(model);
  } catch (error) {
    setOverlay(error.message || String(error), 0);
  }
}

document.getElementById("file").addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  if (file) openFile(file);
  event.target.value = "";
});

window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => {
  event.preventDefault();
  const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
  if (file) openFile(file);
});

function resize() {
  const view = canvas.parentElement;
  const width = view.clientWidth;
  const height = view.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}

new ResizeObserver(resize).observe(canvas.parentElement);
resize();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();

async function loadSample() {
  setOverlay("FirstKiss の trace を読み込んでいます", 0.05);
  try {
    const response = await fetch("./data/firstkiss.cxs");
    if (!response.ok) throw new Error("web/data/firstkiss.cxs がありません。変換コマンドを実行してください。");
    const length = Number(response.headers.get("content-length")) || 0;
    const reader = response.body.getReader();
    const chunks = [];
    let got = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.byteLength;
      setOverlay("FirstKiss の trace を読み込んでいます", length ? got / length : 0);
    }
    const buffer = new Uint8Array(got);
    let offset = 0;
    for (const chunk of chunks) {
      buffer.set(chunk, offset);
      offset += chunk.byteLength;
    }
    useModel(parseCxs(buffer.buffer));
  } catch (error) {
    setOverlay(`${error.message} テキスト trace をドロップしても表示できます。`, 0);
  }
}

loadSample();

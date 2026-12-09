import * as THREE from "three";
import { OrbitControls } from "orbit-controls";
import { applyStaticI18n, getLang, localizedField, setLang, t } from "./i18n.js?v=20261209h";

/** Bump together with ?v= in index.html when shipping UI/JS changes (Safari cache). */
const ASSET_V = "20261209h";

const DEFAULT_VIEW = {
  mode: "iso",
  lookHeight: 0.42,
  distance: 0.9,
  elevation: 0.34,
  azimuthDeg: 45,
};

const SPECIES = [
  { key: "g", color: "#4deeea", group: "em" },
  { key: "e+", color: "#ff3b3b", group: "em" },
  { key: "e-", color: "#ffe14a", group: "em" },
  { key: "mu", color: "#4da3ff", group: "mu" },
  { key: "piK", color: "#3dde7a", group: "h" },
  { key: "N", color: "#ff4dff", group: "h" },
  { key: "n", color: "#9eb0c4", group: "h" },
  { key: "A", color: "#f4f4f4", group: "a" },
  { key: "nu", color: "#d4c4ff", group: "nu" },
];

function speciesLabel(key) {
  return t(`species.${key}.label`);
}

function speciesBlurb(key) {
  return t(`species.${key}.blurb`);
}

const GUIDE_STEPS = [
  {
    id: "shape",
    enter() {
      setSpeciesVisibility((spec) => !DEFAULT_HIDDEN.has(spec.key));
      frame("iso");
    },
  },
  {
    id: "species",
    enter() {
      frame("xz");
    },
  },
  {
    id: "energy",
    enter() {
      frame("iso");
    },
  },
  {
    id: "cosmic",
    enter() {
      setSpeciesVisibility((spec) => !DEFAULT_HIDDEN.has(spec.key));
      frame(datasetView().mode || "iso");
      document.querySelector(".dataset")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    },
  },
];

const SPECIES_BY_KEY = Object.fromEntries(SPECIES.map((s) => [s.key, s]));

const SLIDER_MAX = { em: 20, mu: 100, h: 100, nu: 100 };
const DEFAULT_HIDDEN = new Set(["g", "nu"]);
const DEFAULT_CUTS = { em: 0.01, mu: 0.01, h: 0.01, nu: 1.0 };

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
  shown: Object.fromEntries(SPECIES.map((s) => [s.key, !DEFAULT_HIDDEN.has(s.key)])),
  cuts: { ...DEFAULT_CUTS },
  floors: { em: 0.01, mu: 0.01, h: 0.01, nu: 0.01 },
  view: "iso",
  panMode: false,
  guideIndex: 0,
  guideDone: false,
  datasets: [],
  datasetId: null,
  tipKey: null,
  lastBounds: null,
};

const speciesBox = document.getElementById("species");
for (const spec of SPECIES) {
  const label = document.createElement("label");
  label.dataset.key = spec.key;
  const initiallyOn = !DEFAULT_HIDDEN.has(spec.key);
  label.classList.toggle("off", !initiallyOn);
  label.innerHTML = `
    <input type="checkbox" ${initiallyOn ? "checked" : ""} />
    <i class="swatch" style="background:${spec.color}"></i>
    <span class="name"><strong></strong><small></small></span>
    <span class="count">—</span>`;
  label.querySelector("input").addEventListener("change", (event) => {
    state.shown[spec.key] = event.target.checked;
    label.classList.toggle("off", !event.target.checked);
    const mesh = trackRoot.getObjectByName(spec.key);
    if (mesh) mesh.visible = event.target.checked;
  });
  speciesBox.appendChild(label);
}

function refreshSpeciesLabels() {
  for (const spec of SPECIES) {
    const row = speciesBox.querySelector(`[data-key="${spec.key}"]`);
    if (!row) continue;
    row.querySelector("strong").textContent = speciesLabel(spec.key);
    row.querySelector("small").textContent = speciesBlurb(spec.key);
  }
}

function setSpeciesVisibility(predicate) {
  for (const spec of SPECIES) {
    const on = Boolean(predicate(spec));
    state.shown[spec.key] = on;
    const row = speciesBox.querySelector(`[data-key="${spec.key}"]`);
    if (!row) continue;
    row.querySelector("input").checked = on;
    row.classList.toggle("off", !on);
    const mesh = trackRoot.getObjectByName(spec.key);
    if (mesh) mesh.visible = on;
  }
}

function hideSpeciesTip() {
  state.tipKey = null;
  const tip = document.getElementById("species-tip");
  tip.hidden = true;
  tip.textContent = "";
}

function showGuidePresetTip(tipKey) {
  const pop = document.getElementById("species-tip");
  if (state.guideDone || !tipKey) {
    hideSpeciesTip();
    return;
  }
  state.tipKey = tipKey;
  pop.hidden = false;
  pop.textContent = t(`tip.${tipKey}`);
  // re-trigger enter animation when tip text changes
  pop.style.animation = "none";
  void pop.offsetWidth;
  pop.style.animation = "";
  pop.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function applySpeciesPreset(predicate, tipKey) {
  setSpeciesVisibility(predicate);
  showGuidePresetTip(tipKey);
}

function setPanMode(on) {
  state.panMode = on;
  const button = document.getElementById("btn-pan");
  button.classList.toggle("is-on", on);
  button.setAttribute("aria-pressed", on ? "true" : "false");
  controls.mouseButtons.LEFT = on ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
  controls.touches.ONE = on ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
  const hud = document.getElementById("hud");
  hud.textContent = on ? t("hud.pan") : t("hud.default");
}

function zoomBy(factor) {
  const offset = camera.position.clone().sub(controls.target);
  offset.multiplyScalar(factor);
  const next = controls.target.clone().add(offset);
  const distance = next.distanceTo(controls.target);
  if (distance < 200 || distance > controls.maxDistance) return;
  camera.position.copy(next);
  controls.update();
}

function renderGuide() {
  const box = document.getElementById("guide");
  const chip = document.getElementById("guide-chip");
  if (state.guideDone) {
    box.hidden = true;
    chip.hidden = true;
    hideSpeciesTip();
    return;
  }
  const step = GUIDE_STEPS[state.guideIndex];
  document.getElementById("guide-step").textContent = `${state.guideIndex + 1} / ${GUIDE_STEPS.length}`;
  document.getElementById("guide-text").textContent = t(`guide.${step.id}.text`);
  chip.hidden = false;
  chip.textContent = t(`guide.${step.id}.chip`);
  if (step.id !== "species") hideSpeciesTip();
  document.getElementById("guide-back").disabled = state.guideIndex === 0;
  document.getElementById("guide-next").textContent =
    state.guideIndex === GUIDE_STEPS.length - 1 ? t("guide.done") : t("guide.next");
}

function goGuide(index) {
  state.guideIndex = Math.max(0, Math.min(GUIDE_STEPS.length - 1, index));
  GUIDE_STEPS[state.guideIndex].enter();
  renderGuide();
}

function applyDefaultViewSettings() {
  setSpeciesVisibility((spec) => !DEFAULT_HIDDEN.has(spec.key));
  state.cuts = {
    em: Math.max(state.floors.em, DEFAULT_CUTS.em),
    mu: Math.max(state.floors.mu, DEFAULT_CUTS.mu),
    h: Math.max(state.floors.h, DEFAULT_CUTS.h),
    nu: Math.max(state.floors.nu, DEFAULT_CUTS.nu),
  };
  syncSliders();
  rebuildTracks();
}

function finishGuide() {
  state.guideDone = true;
  renderGuide();
  applyDefaultViewSettings();
  frame("iso");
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
  state.cuts.nu = energyFromSlider(document.getElementById("cut-nu"), state.floors.nu, SLIDER_MAX.nu);
  document.getElementById("read-em").textContent = `≥ ${fmtGeV(state.cuts.em)}`;
  document.getElementById("read-mu").textContent = `≥ ${fmtGeV(state.cuts.mu)}`;
  document.getElementById("read-h").textContent = `≥ ${fmtGeV(state.cuts.h)}`;
  document.getElementById("read-nu").textContent = `≥ ${fmtGeV(state.cuts.nu)}`;
}

function syncSliders() {
  const { floors, cuts } = state;
  document.getElementById("cut-em").value = String(sliderFromEnergy(cuts.em, floors.em, SLIDER_MAX.em));
  document.getElementById("cut-mu").value = String(sliderFromEnergy(cuts.mu, floors.mu, SLIDER_MAX.mu));
  document.getElementById("cut-h").value = String(sliderFromEnergy(cuts.h, floors.h, SLIDER_MAX.h));
  document.getElementById("cut-nu").value = String(sliderFromEnergy(cuts.nu, floors.nu, SLIDER_MAX.nu));
  readCutsFromSliders();
}

function keepTrack(group, ke) {
  if (group === "a") return true;
  return ke >= state.cuts[group];
}

function parseCxs(buffer) {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== "CXS1") throw new Error(t("error.notCxs"));
  let offset = 4;
  const version = view.getUint32(offset, true);
  offset += 4;
  if (version !== 1) throw new Error(t("error.badVersion", { version }));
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
    species.push({
      key,
      label: SPECIES_BY_KEY[key] ? speciesLabel(key) : label,
      color,
      lengths,
      ke,
      xyz,
    });
  }
  return { meta, bounds, species };
}

function classify(pid, charge) {
  if (pid === 1) return "g";
  if (pid === 2) return charge > 0 ? "e+" : "e-";
  if (pid === 3) return "mu";
  if (pid === 4 || pid === 5) return "piK";
  if (pid === 6) return charge !== 0 ? "N" : "n";
  if (pid === 7 || pid === 8 || pid === 34) return "nu";
  if (pid === 9) return "A";
  return null;
}

function passBake(pid, ke, cuts) {
  if (pid === 1 || pid === 2) return ke > cuts.eth_em;
  if (pid === 3) return ke > cuts.eth_mu;
  if (pid === 4 || pid === 5 || pid === 6) return ke > cuts.eth_h;
  if (pid === 7 || pid === 8 || pid === 34) return ke > cuts.eth_em;
  if (pid === 9) return ke > cuts.eth_h;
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
    return { key: spec.key, label: speciesLabel(spec.key), color: spec.color, ...frozen };
  });
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  if (!total) throw new Error(t("error.noTracks"));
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
        eth_em: Math.max(cuts.eth_em, 0.01),
        eth_mu: Math.max(cuts.eth_mu, 0.01),
        eth_h: Math.max(cuts.eth_h, 0.01),
        eth_nu: Math.max(cuts.eth_em ?? 0.01, 1.0),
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
    const rare = spec.key === "g" || spec.key === "n" || spec.key === "nu";
    const material = new THREE.LineBasicMaterial({
      color: info.color || spec.color,
      linewidth: rare ? 2 : 1,
    });
    const lines = new THREE.LineSegments(geometry, material);
    lines.name = spec.key;
    lines.renderOrder = rare ? 2 : 0;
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

function makeSprite(text, color, options = {}) {
  const fontSize = options.fontSize || 56;
  const font = `${fontSize}px "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif`;
  const probe = document.createElement("canvas").getContext("2d");
  probe.font = font;
  const textWidth = Math.ceil(probe.measureText(text).width);
  const board = document.createElement("canvas");
  board.width = options.width || Math.min(1024, Math.max(256, textWidth + 48));
  board.height = options.height || Math.max(128, fontSize + 40);
  const ctx = board.getContext("2d");
  ctx.clearRect(0, 0, board.width, board.height);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (options.shadow) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillText(text, board.width / 2 + 2, board.height / 2 + 2);
    ctx.fillStyle = color;
  }
  ctx.fillText(text, board.width / 2, board.height / 2);
  const texture = new THREE.CanvasTexture(board);
  texture.needsUpdate = true;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, opacity: options.opacity ?? 0.92 }),
  );
  return sprite;
}

function setSpriteScale(sprite, worldHeight) {
  const image = sprite.material.map.image;
  sprite.scale.set(worldHeight * (image.width / image.height), worldHeight, 1);
}

const VIEW_CEILING_M = 50_000;

function addMountain(group, x, z, groundY, height, radius, color) {
  const mesh = new THREE.Mesh(
    new THREE.ConeGeometry(radius, height, 5),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35 }),
  );
  mesh.position.set(x, groundY + height / 2, z);
  group.add(mesh);
}

function addScaleLine(points, color, opacity = 0.75) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  decor.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity })));
}

function addAxisMarks({ origin, axis, marks, labelPrefix, color, labelSide }) {
  const start = origin.clone().add(axis.clone().multiplyScalar(marks[0]));
  const end = origin.clone().add(axis.clone().multiplyScalar(marks[marks.length - 1]));
  addScaleLine([start, end], color, 0.85);
  for (const metres of marks) {
    const point = origin.clone().add(axis.clone().multiplyScalar(metres));
    const side = labelSide.clone().normalize().multiplyScalar(700);
    addScaleLine([point.clone().sub(side), point.clone().add(side)], color, 0.8);
    const km = metres / 1000;
    const text = metres === 0 ? `${labelPrefix} 0 km` : `${labelPrefix} ${km >= 0 ? "+" : ""}${km.toFixed(0)} km`;
    const label = makeSprite(text, "#d7e1ef", { fontSize: 48, shadow: true, opacity: 0.95 });
    label.position.copy(point).add(side.clone().multiplyScalar(2.8));
    label.position.y += 120;
    setSpriteScale(label, 1700);
    decor.add(label);
  }
}

function setDecor(bounds) {
  clearGroup(decor);
  const [xmin, ymin, zmin, xmax, ymax, zmax] = bounds;
  const cx = (xmin + xmax) / 2;
  const cy = (ymin + ymax) / 2;
  const spanXY = Math.max(xmax - xmin, ymax - ymin, 4000);
  const heightSpan = Math.max(zmax - zmin, 5000);
  const groundY = zmin <= 0 && zmax >= 0 ? 0 : zmin;
  const gridSpan = Math.max(spanXY * 1.5, 12000);
  const grid = new THREE.GridHelper(gridSpan, 12, 0x415064, 0x243041);
  grid.position.set(cx, groundY, cy);
  decor.add(grid);

  const scaleGroup = new THREE.Group();
  const fuji = 3776;
  const ridgeX = xmax + Math.max(spanXY * 0.18, 2500);
  addMountain(scaleGroup, ridgeX, cy - spanXY * 0.08, groundY, fuji, fuji * 0.55, 0x6d7f92);
  addMountain(scaleGroup, ridgeX + fuji * 0.7, cy + spanXY * 0.05, groundY, fuji * 0.62, fuji * 0.4, 0x5a6b7c);
  addMountain(scaleGroup, ridgeX - fuji * 0.55, cy + spanXY * 0.12, groundY, fuji * 0.48, fuji * 0.32, 0x7a8898);
  const fujiLabel = makeSprite(t("scale.fuji"), "#e8eef6", { fontSize: 46, shadow: true });
  fujiLabel.position.set(ridgeX, groundY + fuji + 900, cy);
  setSpriteScale(fujiLabel, 1800);
  scaleGroup.add(fujiLabel);
  decor.add(scaleGroup);

  const heightMarks = [0, 5000, 10000, 20000, 30000, 40000, 50000].filter((h) => h <= zmax + 500);
  const poleX = xmin - Math.max(spanXY * 0.1, 1800);
  addScaleLine(
    [new THREE.Vector3(poleX, groundY, cy), new THREE.Vector3(poleX, Math.max(zmax, groundY + 1000), cy)],
    0xb7c8de,
    0.95,
  );
  const heightTitle = makeSprite(t("scale.altitude"), "#f0f5fc", { fontSize: 52, shadow: true });
  heightTitle.position.set(poleX - 2800, groundY + Math.min(zmax, VIEW_CEILING_M) * 0.55, cy);
  setSpriteScale(heightTitle, 1500);
  decor.add(heightTitle);
  for (const h of heightMarks) {
    const y = groundY + h;
    addScaleLine(
      [new THREE.Vector3(poleX - 900, y, cy), new THREE.Vector3(cx, y, cy)],
      0x9eb4d0,
      h === 0 || h === 50000 ? 0.55 : 0.28,
    );
    addScaleLine(
      [new THREE.Vector3(poleX - 1100, y, cy), new THREE.Vector3(poleX + 1100, y, cy)],
      0xd5e3f5,
      0.95,
    );
    const label = makeSprite(
      h === 0 ? t("scale.ground") : t("scale.altKm", { km: (h / 1000).toFixed(0) }),
      "#f2f7ff",
      {
        fontSize: 50,
        shadow: true,
        opacity: 0.98,
      },
    );
    label.position.set(poleX - 3200, y, cy);
    setSpriteScale(label, 1900);
    decor.add(label);
  }

  const half = Math.min(Math.max(spanXY * 0.45, 8000), 20000);
  const step = half >= 15000 ? 10000 : 5000;
  const marks = [];
  for (let m = -half; m <= half + 1; m += step) marks.push(Math.round(m));
  if (!marks.includes(0)) marks.push(0);
  marks.sort((a, b) => a - b);
  addAxisMarks({
    origin: new THREE.Vector3(cx, groundY + 40, cy),
    axis: new THREE.Vector3(1, 0, 0),
    marks,
    labelPrefix: "x",
    color: 0xf07178,
    labelSide: new THREE.Vector3(0, 0, 1),
  });
  addAxisMarks({
    origin: new THREE.Vector3(cx, groundY + 40, cy),
    axis: new THREE.Vector3(0, 0, 1),
    marks,
    labelPrefix: "y",
    color: 0x7fd99a,
    labelSide: new THREE.Vector3(1, 0, 0),
  });

  state.lastBounds = { xmax, xmin, ymax, ymin, heightSpan, gridSpan };
  document.getElementById("grid-note").textContent = t("scale.gridNote", {
    cell: fmtKm(gridSpan / 12),
  });
  document.getElementById("bounds").textContent = t("scale.bounds", {
    width: fmtKm(xmax - xmin),
    depth: fmtKm(ymax - ymin),
    height: fmtKm(heightSpan),
  });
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
  const belowCeiling = { xs: [], ys: [], zs: [] };
  for (let i = 0; i < zs.length; i += 1) {
    if (zs[i] <= VIEW_CEILING_M * 1.05) {
      belowCeiling.xs.push(xs[i]);
      belowCeiling.ys.push(ys[i]);
      belowCeiling.zs.push(zs[i]);
    }
  }
  const useX = belowCeiling.xs.length >= 8 ? belowCeiling.xs : xs;
  const useY = belowCeiling.ys.length >= 8 ? belowCeiling.ys : ys;
  const useZ = belowCeiling.zs.length >= 8 ? belowCeiling.zs : zs;
  let xmin = quantile(useX, 0.01);
  let xmax = quantile(useX, 0.99);
  let ymin = quantile(useY, 0.01);
  let ymax = quantile(useY, 0.99);
  const zmin = Math.min(0, quantile(useZ, 0.01), model.bounds[2]);
  const zTop = VIEW_CEILING_M;
  const padX = Math.max((xmax - xmin) * 0.3, 3500);
  const padY = Math.max((ymax - ymin) * 0.3, 3500);
  const box = [xmin - padX, ymin - padY, zmin, xmax + padX, ymax + padY, zTop];
  model.focus = [(box[0] + box[3]) / 2, (box[1] + box[4]) / 2, (box[2] + box[5]) / 2];
  return box;
}

function datasetView() {
  const raw = currentDataset()?.view;
  if (!raw || typeof raw !== "object") return { ...DEFAULT_VIEW };
  return {
    mode: raw.mode || DEFAULT_VIEW.mode,
    lookHeight: Number(raw.lookHeight ?? DEFAULT_VIEW.lookHeight),
    distance: Number(raw.distance ?? DEFAULT_VIEW.distance),
    elevation: Number(raw.elevation ?? DEFAULT_VIEW.elevation),
    azimuthDeg: Number(raw.azimuthDeg ?? DEFAULT_VIEW.azimuthDeg),
  };
}

function frame(mode) {
  const model = state.model;
  if (!model) return;
  const view = datasetView();
  const resolved = mode || view.mode || "iso";
  state.view = resolved;
  const box = model.frame || model.bounds;
  const [xmin, ymin, zmin, xmax, ymax, zmax] = box;
  const center = model.focus
    ? new THREE.Vector3(model.focus[0], model.focus[2], model.focus[1])
    : new THREE.Vector3((xmin + xmax) / 2, (zmin + zmax) / 2, (ymin + ymax) / 2);
  const size = new THREE.Vector3(xmax - xmin, zmax - zmin, ymax - ymin);
  const radius = Math.max(size.x, size.y, size.z, 5000) * 1.05;
  // iso: elevated three-quarter view; catalog `view` tweaks framing per dataset
  const look = center.clone();
  if (resolved === "iso") look.y = zmin + size.y * view.lookHeight;
  const horiz = radius * view.distance * Math.SQRT2;
  const az = (view.azimuthDeg * Math.PI) / 180;
  const positions = {
    iso: new THREE.Vector3(
      look.x + horiz * Math.sin(az),
      look.y + radius * view.elevation,
      look.z + horiz * Math.cos(az),
    ),
    top: new THREE.Vector3(center.x, center.y + radius * 2.1, center.z + radius * 0.05),
    xz: new THREE.Vector3(center.x, center.y + radius * 0.05, center.z + radius * 1.85),
    yz: new THREE.Vector3(center.x + radius * 1.85, center.y + radius * 0.05, center.z),
  };
  camera.position.copy(positions[resolved] || positions.iso);
  controls.target.copy(resolved === "iso" ? look : center);
  const full = model.bounds;
  const fullRadius = Math.max(full[3] - full[0], full[5] - full[2], full[4] - full[1], radius);
  camera.near = Math.max(radius / 5000, 1);
  camera.far = Math.max(fullRadius, radius) * 40;
  controls.maxDistance = Math.max(fullRadius, radius) * 10;
  camera.updateProjectionMatrix();
  controls.update();
  for (const button of document.querySelectorAll("[data-view]")) {
    button.classList.toggle("is-on", button.dataset.view === resolved);
  }
}

function currentDataset() {
  return state.datasets.find((item) => item.id === state.datasetId) || null;
}

function describe(model) {
  const source = document.getElementById("source");
  const path = model.meta.source || "sample";
  source.replaceChildren();
  source.append(t("advanced.source"));
  path.split("/").forEach((part, index, all) => {
    source.append(part);
    if (index < all.length - 1) {
      source.append("/");
      source.append(document.createElement("wbr"));
    }
  });

  const dataset = currentDataset();
  const first = model.meta.first;
  document.getElementById("event").textContent =
    localizedField(dataset, "summary") || t("event.fallback");
  refreshAbout();
  if (!first) {
    document.getElementById("first").textContent = localizedField(dataset, "title") || "";
    return;
  }
  const title = localizedField(dataset, "title");
  document.getElementById("first").textContent = t("first.line", {
    title: title ? `${title} · ` : "",
    who: firstParticleName(first),
    charge: first.charge,
    energy: fmtGeV(first.ke),
    height: fmtKm(first.z),
  });
}

function refreshAbout() {
  const about = document.getElementById("about-tech");
  about.replaceChildren(
    t("advanced.aboutBefore"),
    Object.assign(document.createElement("a"), {
      href: "https://www.icrr.u-tokyo.ac.jp/cosmos/",
      target: "_blank",
      rel: "noopener noreferrer",
      textContent: "CosmosX",
    }),
    t("advanced.aboutAfter"),
  );
}

function firstParticleName(first) {
  // Cosmos id 6 = nucleon: q>0 mostly proton, q<0 antiproton, q=0 neutron
  if (first.pid === 6) {
    if (first.charge > 0) return t("particle.proton");
    if (first.charge < 0) return t("particle.antiproton");
    return t("particle.neutron");
  }
  const names = {
    1: "particle.gamma",
    2: "particle.electron",
    3: "particle.muon",
    4: "particle.pion",
    5: "particle.kaon",
    9: "particle.nucleus",
  };
  return t(names[first.pid] || "particle.generic");
}

function useModel(model, options = {}) {
  state.model = model;
  for (const spec of model.species) {
    if (state.shown[spec.key] === undefined) state.shown[spec.key] = true;
  }
  const bake = model.meta.bake || {};
  const display = model.meta.display || {};
  state.floors = {
    em: Number(bake.eth_em ?? 0.01),
    mu: Number(bake.eth_mu ?? 0.01),
    h: Number(bake.eth_h ?? 0.01),
    nu: Number(bake.eth_nu ?? bake.eth_em ?? 0.01),
  };
  state.cuts = {
    em: Number(display.eth_em ?? state.floors.em),
    mu: Number(display.eth_mu ?? state.floors.mu),
    h: Number(display.eth_h ?? state.floors.h),
    nu: Number(display.eth_nu ?? Math.max(state.floors.nu, DEFAULT_CUTS.nu)),
  };
  setSpeciesVisibility((spec) => !DEFAULT_HIDDEN.has(spec.key));
  syncSliders();
  describe(model);
  model.frame = frameBox(model);
  setDecor(model.frame);
  rebuildTracks();
  if (!state.guideDone) {
    const step = options.preserveGuideStep ? state.guideIndex : 0;
    state.guideIndex = step;
    goGuide(step);
  } else {
    frame(datasetView().mode || "iso");
  }
  hideOverlay();
}

let rebuildTimer = 0;
function scheduleRebuild() {
  readCutsFromSliders();
  window.clearTimeout(rebuildTimer);
  rebuildTimer = window.setTimeout(rebuildTracks, 60);
}

for (const id of ["cut-em", "cut-mu", "cut-h", "cut-nu"]) {
  document.getElementById(id).addEventListener("input", scheduleRebuild);
}

document.getElementById("cut-showtrace").addEventListener("click", () => {
  state.cuts = {
    em: Math.max(state.floors.em, 0.01),
    mu: Math.max(state.floors.mu, 2),
    h: Math.max(state.floors.h, 0.3),
    nu: Math.max(state.floors.nu, 1.0),
  };
  syncSliders();
  rebuildTracks();
});

document.getElementById("cut-all").addEventListener("click", () => {
  applyDefaultViewSettings();
});

document.getElementById("species-all").addEventListener("click", () => {
  applySpeciesPreset(() => true, null);
});

document.getElementById("species-mu-only").addEventListener("click", () => {
  applySpeciesPreset((spec) => spec.key === "mu", "mu");
});

document.getElementById("species-e-only").addEventListener("click", () => {
  applySpeciesPreset((spec) => spec.key === "e+" || spec.key === "e-", "e");
});

document.getElementById("species-g-only").addEventListener("click", () => {
  applySpeciesPreset((spec) => spec.key === "g", "g");
});

document.getElementById("species-nu-only").addEventListener("click", () => {
  applySpeciesPreset((spec) => spec.key === "nu", "nu");
});

document.getElementById("btn-reset").addEventListener("click", () => {
  setPanMode(false);
  applyDefaultViewSettings();
  frame("iso");
});

document.getElementById("btn-pan").addEventListener("click", () => {
  setPanMode(!state.panMode);
});

document.getElementById("btn-zoom-in").addEventListener("click", () => zoomBy(0.8));
document.getElementById("btn-zoom-out").addEventListener("click", () => zoomBy(1.25));

document.getElementById("guide-next").addEventListener("click", () => {
  if (state.guideIndex >= GUIDE_STEPS.length - 1) {
    finishGuide();
    return;
  }
  goGuide(state.guideIndex + 1);
});

document.getElementById("guide-back").addEventListener("click", () => {
  goGuide(state.guideIndex - 1);
});

document.getElementById("guide-skip").addEventListener("click", finishGuide);

document.getElementById("panel-toggle").addEventListener("click", () => {
  const collapsed = document.body.classList.toggle("panel-collapsed");
  const button = document.getElementById("panel-toggle");
  button.setAttribute("aria-expanded", collapsed ? "false" : "true");
  button.textContent = collapsed ? t("menu.open") : t("menu.close");
  resize();
});

for (const button of document.querySelectorAll("[data-view]")) {
  button.addEventListener("click", () => frame(button.dataset.view));
}

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const views = { Digit0: "iso", Digit1: "top", Digit2: "xz", Digit3: "yz" };
  const mode = views[event.code];
  if (mode) frame(mode);
  if (event.code === "KeyR") document.getElementById("btn-reset").click();
  if (event.code === "Equal" || event.code === "NumpadAdd") zoomBy(0.8);
  if (event.code === "Minus" || event.code === "NumpadSubtract") zoomBy(1.25);
});

setPanMode(false);

function bakeCutsFromForm() {
  return {
    eth_em: Number(document.getElementById("bake-em").value),
    eth_mu: Number(document.getElementById("bake-mu").value),
    eth_h: Number(document.getElementById("bake-h").value),
    max_pts: Math.max(2, Math.min(64, Number(document.getElementById("bake-pts").value) || 12)),
  };
}

async function openFile(file) {
  setOverlay(t("overlay.loadingFile", { name: file.name }), 0);
  try {
    const head = new TextDecoder().decode(await file.slice(0, 4).arrayBuffer());
    if (head === "CXS1") {
      useModel(parseCxs(await file.arrayBuffer()));
      return;
    }
    const model = await parseTrace(file, bakeCutsFromForm(), (got, total) => {
      setOverlay(t("overlay.readingFile", { name: file.name }), total ? got / total : 0);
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

function fillDatasetSelect() {
  const select = document.getElementById("dataset-select");
  select.replaceChildren();
  for (const item of state.datasets) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = localizedField(item, "title");
    select.appendChild(option);
  }
  if (state.datasetId) select.value = state.datasetId;
}

async function fetchBinary(url, label) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(t("error.missingFile", { label }));
  const length = Number(response.headers.get("content-length")) || 0;
  const reader = response.body.getReader();
  const chunks = [];
  let got = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.byteLength;
    setOverlay(label, length ? got / length : 0);
  }
  const buffer = new Uint8Array(got);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return buffer.buffer;
}

async function loadDataset(id, options = {}) {
  const dataset = state.datasets.find((item) => item.id === id);
  if (!dataset) throw new Error(t("error.noDataset"));
  state.datasetId = dataset.id;
  fillDatasetSelect();
  const title = localizedField(dataset, "title");
  setOverlay(t("overlay.loadingDataset", { title }), 0.05);
  const buffer = await fetchBinary(`./data/${dataset.file}`, t("overlay.loadingDataset", { title }));
  if (!options.keepGuide) {
    state.guideDone = false;
    state.guideIndex = 0;
  }
  useModel(parseCxs(buffer), { preserveGuideStep: Boolean(options.keepGuide) });
}

function syncLangButtons() {
  const current = getLang();
  for (const button of document.querySelectorAll(".lang [data-lang]")) {
    const on = button.dataset.lang === current;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function refreshLanguage() {
  applyStaticI18n();
  syncLangButtons();
  refreshSpeciesLabels();
  refreshAbout();
  fillDatasetSelect();
  const toggle = document.getElementById("panel-toggle");
  const collapsed = document.body.classList.contains("panel-collapsed");
  toggle.textContent = collapsed ? t("menu.open") : t("menu.close");
  setPanMode(state.panMode);
  if (!state.guideDone) {
    renderGuide();
    if (state.tipKey && GUIDE_STEPS[state.guideIndex]?.id === "species") {
      showGuidePresetTip(state.tipKey);
    }
  } else {
    document.getElementById("guide-chip").hidden = true;
    hideSpeciesTip();
  }
  if (state.model?.frame) setDecor(state.model.frame);
  if (state.model) describe(state.model);
}

for (const button of document.querySelectorAll(".lang [data-lang]")) {
  button.addEventListener("click", () => {
    if (button.dataset.lang === getLang()) return;
    setLang(button.dataset.lang);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", getLang());
      history.replaceState(null, "", url);
    } catch {
      // ignore
    }
    refreshLanguage();
  });
}

async function boot() {
  applyStaticI18n();
  syncLangButtons();
  refreshSpeciesLabels();
  refreshAbout();
  document.title = t("app.title");
  try {
    const response = await fetch(`./data/catalog.json?v=${ASSET_V}`);
    if (!response.ok) throw new Error(t("error.noCatalog"));
    const catalog = await response.json();
    state.datasets = Array.isArray(catalog.datasets) ? catalog.datasets : [];
    if (!state.datasets.length) throw new Error(t("error.emptyCatalog"));
    fillDatasetSelect();
    document.getElementById("dataset-select").addEventListener("change", async (event) => {
      try {
        // Keep the 10-minute guide step so step 4 can switch cosmic rays mid-tour.
        await loadDataset(event.target.value, { keepGuide: true });
      } catch (error) {
        setOverlay(error.message || String(error), 0);
      }
    });
    await loadDataset(state.datasets[0].id);
  } catch (error) {
    setOverlay(t("error.bootHint", { message: error.message || String(error) }), 0);
  }
}

boot();

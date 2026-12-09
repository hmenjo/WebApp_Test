const STORAGE_KEY = "air-shower-viewer-lang";

const STRINGS = {
  ja: {
    "app.title": "空気シャワービューアー",
    "app.lead":
      "宇宙から飛来した高エネルギー粒子（宇宙線）が大気中で反応してシャワーとなって降り注ぐ様子を見てみよう。",
    "app.canvas": "空気シャワーの3次元表示",
    "menu.open": "メニューを開く",
    "menu.close": "メニュー",
    "lang.label": "言語",
    "dataset.heading": "到来した宇宙線を選択",
    "dataset.hint": "表示するシミュレーションを選べます。今後サンプルを増やしていきます。",
    "dataset.select": "到来した宇宙線を選択",
    "event.loading": "読み込み前",
    "event.fallback":
      "サンプル事象: 飛来した高エネルギーの宇宙線が、大気中で多くの粒子に分かれました。",
    "first.line":
      "{title}記録の先頭は {who}（電荷 {charge}）、エネルギー {energy}、高さおよそ {height}。",
    "guide.heading": "10分ガイド",
    "guide.aria": "10分ガイド",
    "guide.back": "戻る",
    "guide.next": "次へ",
    "guide.done": "完了",
    "guide.skip": "スキップ",
    "guide.shape.text":
      "「斜め」「横から」「上から」を押して、シャワーの形を確かめてください。指やマウスで画面をドラッグすると回せます。",
    "guide.shape.chip": "視点ボタンで、シャワーの形をいろいろな方向から見てみよう",
    "guide.species.text":
      "色は粒子の種類です。ガンマ線とニュートリノは最初オフです。「ミューオンだけ」「電子・陽電子だけ」「ガンマ線だけ」「ニュートリノだけ」を押して、色と性質の対応を見てみましょう。",
    "guide.species.chip": "プリセットを押すと、その粒子のポイントが表示されます",
    "guide.energy.text":
      "「エネルギーの目安」を右へ動かすと、エネルギーの大きい飛跡だけが残ります。講義で聞いた種類と、画面の色を対応させてみましょう。",
    "guide.energy.chip": "スライダーを動かすと、残る線の本数が変わるよ",
    "guide.cosmic.text":
      "上の「到来した宇宙線を選択」から別の宇宙線を選んでみましょう。陽子と鉄原子核など、粒子の種類やエネルギーが違うと、シャワーの広がり方も変わります。",
    "guide.cosmic.chip": "到来した宇宙線を切り替えて、シャワーの違いを比べてみよう",
    "view.heading": "視点",
    "view.hint": "まずは形をいろいろ見てみましょう。",
    "view.aria": "視点",
    "view.iso": "斜め",
    "view.xz": "横から",
    "view.top": "上から",
    "view.yz": "横（別方向）",
    "view.reset": "最初の見方に戻す",
    "view.pan": "移動モード",
    "view.zoomIn": "拡大",
    "view.zoomOut": "縮小",
    "view.ops1": "1本指／左ドラッグで回転",
    "view.ops2": "ピンチまたは ± で拡大",
    "view.ops3": "2本指、または「移動モード」で平行移動",
    "species.heading": "粒子の種類",
    "species.hint":
      "色ごとに種類が違います。ガンマ線・中性子・ニュートリノも表示できます。チェックを外すとその種類だけ消えます。",
    "species.all": "すべて表示",
    "species.muOnly": "ミューオンだけ",
    "species.eOnly": "電子・陽電子だけ",
    "species.gOnly": "ガンマ線だけ",
    "species.nuOnly": "ニュートリノだけ",
    "species.g.label": "ガンマ線",
    "species.g.blurb": "光の仲間。電場・磁場のない電磁波の粒子",
    "species.e+.label": "陽電子",
    "species.e+.blurb": "電子の反粒子。対消滅なども起こす",
    "species.e-.label": "電子",
    "species.e-.blurb": "軽い電荷を持つ粒子。負の電荷を持つ",
    "species.mu.label": "ミューオン",
    "species.mu.blurb": "物質をよく通り抜ける重い電子の仲間",
    "species.piK.label": "パイオン／ケイオン",
    "species.piK.blurb": "衝突で生まれやすい中間子",
    "species.N.label": "陽子",
    "species.N.blurb": "水素原子核。正電荷を持つ核子",
    "species.n.label": "中性子",
    "species.n.blurb": "電荷のない核子。物質中でよく散乱する",
    "species.A.label": "原子核",
    "species.A.blurb": "もとになる重い粒子（入射など）",
    "species.nu.label": "ニュートリノ",
    "species.nu.blurb": "ほとんど何とも反応しない、とても軽い粒子",
    "tip.mu": "ミューオンは物質をよく通り抜けるため、地上まで届きやすい",
    "tip.g": "ガンマ線は電磁波の粒子であり、空気シャワー中で最も粒子数が多い",
    "tip.e": "電子と陽電子はそれぞれ正と負の電荷を持っているため、地磁気によって曲げられる",
    "tip.nu": "生成されたニュートリノはほとんどが反応せず、地球の反対側まで貫通していく",
    "energy.heading": "エネルギーの目安",
    "energy.hint": "右に動かすと、よりエネルギーの大きい飛跡だけ残ります。",
    "energy.em": "電子・陽電子・ガンマ線",
    "energy.mu": "ミューオン",
    "energy.h": "パイオン／陽子・中性子",
    "energy.nu": "ニュートリノ",
    "energy.reset": "はじめの設定に戻す",
    "scale.heading": "大きさの目安",
    "scale.fuji": "富士山 3.8 km",
    "scale.altitude": "高度",
    "scale.ground": "地面 0 km",
    "scale.altKm": "高度 {km} km",
    "scale.gridNote":
      "高さ・x・y に km 目盛りがあります。右の山は富士山（約 3.8 km）の大きさの目安です。マス目の1辺はおよそ {cell}。",
    "scale.bounds":
      "左右の広がり おおよそ {width}\n奥行き おおよそ {depth}\n表示の高さ おおよそ {height}\n最初の視点は少し低めからシャワー全体を見下ろします。",
    "advanced.summary": "発展・この教材について",
    "advanced.hint": "研究向けの詳細や、手元のファイル読み込みはここにあります。",
    "advanced.aboutBefore": "空気シャワーシミュレーションコード ",
    "advanced.aboutAfter":
      " を用いて計算したシミュレーション結果を表示しています。自分でCosmosXを用いて計算したシミュレーション結果もこのビューアーで表示することができます。",
    "advanced.showtrace": "研究用のしきい値",
    "advanced.openFile": "別のデータを開く",
    "advanced.bakeSummary": "テキストデータの取り込み下限",
    "advanced.bakeH": "ハドロン",
    "advanced.bakePts": "点数",
    "advanced.source": "データ: ",
    "hud.default": "ドラッグで回転 · ピンチまたは ± で拡大 · 2本指で移動",
    "hud.pan": "移動モード中 · ドラッグで平行移動 · もう一度押すと回転に戻る",
    "overlay.loading": "シャワーを読み込んでいます",
    "overlay.readingFile": "{name} を読んでいます",
    "overlay.loadingFile": "{name} を読み込んでいます",
    "overlay.loadingDataset": "{title} を読み込んでいます",
    "error.notCxs": "CXS1 形式ではありません",
    "error.badVersion": "未対応の版です ({version})",
    "error.noTracks": "描けるトラックがありません。エネルギーの下限を下げてみてください。",
    "error.missingFile": "{label}が見つかりません。",
    "error.noDataset": "到来した宇宙線のデータが見つかりません。",
    "error.noCatalog": "catalog.json がありません。",
    "error.emptyCatalog": "到来した宇宙線が登録されていません。",
    "error.bootHint": "{message} 「発展」から別のデータを開くこともできます。",
    "particle.proton": "陽子",
    "particle.antiproton": "反陽子",
    "particle.neutron": "中性子",
    "particle.gamma": "ガンマ線",
    "particle.electron": "電子または陽電子",
    "particle.muon": "ミューオン",
    "particle.pion": "パイオン",
    "particle.kaon": "ケイオン",
    "particle.nucleus": "原子核",
    "particle.generic": "粒子",
  },
  en: {
    "app.title": "Air Shower Viewer",
    "app.lead":
      "Watch high-energy cosmic rays from space react in the atmosphere and cascade into air showers.",
    "app.canvas": "3D view of an air shower",
    "menu.open": "Open menu",
    "menu.close": "Menu",
    "lang.label": "Language",
    "dataset.heading": "Choose an incoming cosmic ray",
    "dataset.hint": "Pick which simulation to display. More samples will be added over time.",
    "dataset.select": "Choose an incoming cosmic ray",
    "event.loading": "Not loaded yet",
    "event.fallback":
      "Sample event: a high-energy cosmic ray splits into many particles in the atmosphere.",
    "first.line":
      "{title}First recorded track: {who} (charge {charge}), energy {energy}, height about {height}.",
    "guide.heading": "10-minute guide",
    "guide.aria": "10-minute guide",
    "guide.back": "Back",
    "guide.next": "Next",
    "guide.done": "Done",
    "guide.skip": "Skip",
    "guide.shape.text":
      "Try Oblique, Side, and Top to check the shower shape. Drag with a finger or mouse to rotate.",
    "guide.shape.chip": "Use the view buttons to look at the shower from different angles",
    "guide.species.text":
      "Colors show particle types. Gamma rays and neutrinos start off. Try Muons only, Electrons & positrons only, Gamma rays only, and Neutrinos only.",
    "guide.species.chip": "Preset buttons show a key fact about that particle",
    "guide.energy.text":
      "Move Energy cuts to the right to keep only higher-energy tracks. Match the lecture particle types with the colors on screen.",
    "guide.energy.chip": "Moving the sliders changes how many tracks remain",
    "guide.cosmic.text":
      "Use Choose an incoming cosmic ray above to try another primary. Protons and iron nuclei, or different energies, change how the shower spreads.",
    "guide.cosmic.chip": "Switch cosmic rays and compare the showers",
    "view.heading": "Viewpoint",
    "view.hint": "Start by looking at the shape from several angles.",
    "view.aria": "Viewpoint",
    "view.iso": "Oblique",
    "view.xz": "Side",
    "view.top": "Top",
    "view.yz": "Side (other)",
    "view.reset": "Reset view",
    "view.pan": "Pan mode",
    "view.zoomIn": "Zoom in",
    "view.zoomOut": "Zoom out",
    "view.ops1": "One finger / left-drag to rotate",
    "view.ops2": "Pinch or ± to zoom",
    "view.ops3": "Two fingers, or Pan mode, to move",
    "species.heading": "Particle types",
    "species.hint":
      "Each color is a different particle. Gamma rays, neutrons, and neutrinos can be shown too. Uncheck a type to hide it.",
    "species.all": "Show all",
    "species.muOnly": "Muons only",
    "species.eOnly": "Electrons & positrons only",
    "species.gOnly": "Gamma rays only",
    "species.nuOnly": "Neutrinos only",
    "species.g.label": "Gamma ray",
    "species.g.blurb": "A photon; an electromagnetic wave with no charge",
    "species.e+.label": "Positron",
    "species.e+.blurb": "The electron's antiparticle; can annihilate",
    "species.e-.label": "Electron",
    "species.e-.blurb": "A light charged particle with negative charge",
    "species.mu.label": "Muon",
    "species.mu.blurb": "A heavy electron-like particle that penetrates matter easily",
    "species.piK.label": "Pion / kaon",
    "species.piK.blurb": "Mesons often produced in collisions",
    "species.N.label": "Proton",
    "species.N.blurb": "Hydrogen nucleus; a positively charged nucleon",
    "species.n.label": "Neutron",
    "species.n.blurb": "An uncharged nucleon; scatters often in matter",
    "species.A.label": "Nucleus",
    "species.A.blurb": "A heavy nucleus (for example the primary)",
    "species.nu.label": "Neutrino",
    "species.nu.blurb": "A very light particle that almost never interacts",
    "tip.mu": "Muons penetrate matter easily, so many reach the ground",
    "tip.g": "Gamma rays are electromagnetic particles and are the most numerous in an air shower",
    "tip.e": "Electrons and positrons have opposite charges, so Earth's magnetic field bends them",
    "tip.nu": "Most neutrinos barely interact and can travel through to the other side of Earth",
    "energy.heading": "Energy cuts",
    "energy.hint": "Moving a slider right keeps only higher-energy tracks.",
    "energy.em": "Electrons, positrons, gamma rays",
    "energy.mu": "Muons",
    "energy.h": "Pions / protons / neutrons",
    "energy.nu": "Neutrinos",
    "energy.reset": "Reset cuts",
    "scale.heading": "Scale",
    "scale.fuji": "Mt. Fuji 3.8 km",
    "scale.altitude": "Altitude",
    "scale.ground": "Ground 0 km",
    "scale.altKm": "Altitude {km} km",
    "scale.gridNote":
      "Height, x, and y are marked in km. The mountain on the right is about the size of Mt. Fuji (~3.8 km). One grid cell is about {cell}.",
    "scale.bounds":
      "Horizontal span about {width}\nDepth about {depth}\nDisplayed height about {height}\nThe first view looks down on the whole shower from a bit lower.",
    "advanced.summary": "Advanced · about this material",
    "advanced.hint": "Research options and local file loading are here.",
    "advanced.aboutBefore": "These displays are simulation results computed with the air-shower code ",
    "advanced.aboutAfter":
      ". You can also open simulation results you compute yourself with CosmosX in this viewer.",
    "advanced.showtrace": "Research thresholds",
    "advanced.openFile": "Open another file",
    "advanced.bakeSummary": "Import thresholds for text traces",
    "advanced.bakeH": "Hadrons",
    "advanced.bakePts": "Points",
    "advanced.source": "Data: ",
    "hud.default": "Drag to rotate · pinch or ± to zoom · two fingers to pan",
    "hud.pan": "Pan mode · drag to move · press again to rotate",
    "overlay.loading": "Loading shower",
    "overlay.readingFile": "Reading {name}",
    "overlay.loadingFile": "Loading {name}",
    "overlay.loadingDataset": "Loading {title}",
    "error.notCxs": "Not a CXS1 file",
    "error.badVersion": "Unsupported version ({version})",
    "error.noTracks": "No drawable tracks. Try lowering the energy cuts.",
    "error.missingFile": "{label} was not found.",
    "error.noDataset": "That cosmic-ray dataset was not found.",
    "error.noCatalog": "catalog.json is missing.",
    "error.emptyCatalog": "No cosmic-ray datasets are registered.",
    "error.bootHint": "{message} You can also open a file from Advanced.",
    "particle.proton": "proton",
    "particle.antiproton": "antiproton",
    "particle.neutron": "neutron",
    "particle.gamma": "gamma ray",
    "particle.electron": "electron or positron",
    "particle.muon": "muon",
    "particle.pion": "pion",
    "particle.kaon": "kaon",
    "particle.nucleus": "nucleus",
    "particle.generic": "particle",
  },
};

let lang = "ja";

function langFromQuery() {
  try {
    const value = new URLSearchParams(window.location.search).get("lang");
    if (value === "ja" || value === "en") return value;
  } catch {
    // ignore
  }
  return null;
}

try {
  // URL ?lang=en|ja wins so external sites can deep-link a language.
  const fromQuery = langFromQuery();
  if (fromQuery) {
    lang = fromQuery;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  } else {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "ja" || saved === "en") lang = saved;
  }
} catch {
  // ignore storage errors
}

export function getLang() {
  return lang;
}

export function t(key, vars = {}) {
  const table = STRINGS[lang] || STRINGS.ja;
  let text = table[key] ?? STRINGS.ja[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function setLang(next) {
  if (next !== "ja" && next !== "en") return lang;
  lang = next;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
  document.documentElement.lang = lang === "ja" ? "ja" : "en";
  document.title = t("app.title");
  return lang;
}

export function applyStaticI18n() {
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.getAttribute("data-i18n");
    if (key) node.textContent = t(key);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria");
    if (key) node.setAttribute("aria-label", t(key));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    const key = node.getAttribute("data-i18n-placeholder");
    if (key) node.setAttribute("placeholder", t(key));
  });
}

export function localizedField(item, field) {
  if (!item) return "";
  if (lang === "en") {
    const en = item[`${field}_en`] ?? item[`${field}En`];
    if (en) return en;
  }
  return item[field] || "";
}

// Initialize document language on first import.
document.documentElement.lang = lang === "ja" ? "ja" : "en";

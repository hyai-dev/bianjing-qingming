/**
 * 《汴京 · 清明》 — Museum-Grade Song-Dynasty Silk-Scroll UI Overlay
 * File: demos/bianjing3d/src/ui-overlay.js
 *
 * Strictly implements MODULE_CONTRACT.md Section 5:
 *   createUIOverlay({ landmarks, timePresets, attribution, callbacks })
 *   -> { setLoadProgress, setReady, hideStart, updateState,
 *        updateBridgeMetrics, updatePins, showToast, dispose }
 */

import "./ui-overlay.css";

const CN_NUMERALS = ["壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖", "拾"];

const DEFAULT_TIME_PRESETS = [
  { id: "dawn", label: "卯时 · 晨雾", value: 0.08 },
  { id: "noon", label: "午时 · 晴光", value: 0.52 },
  { id: "dusk", label: "酉时 · 暮色", value: 0.92 },
];

const DEFAULT_ATTRIBUTION = {
  title: "画卷说明 · AI 创作与历史考据",
  subtitle: "北宋张择端《清明上河图》（北京故宫博物院藏 · 公有领域）三维水墨交互致敬",
  sections: [
    {
      heading: "历史文献与考据边界",
      bullets: [
        "致敬原作《清明上河图》空间推进与叙事视角，未使用原画图像纹理。",
        "北宋汴河漕运、无柱木拱虹桥、彩楼欢门与河岸说书等风貌参考《东京梦华录》与公开研究。",
        "全卷尺度经过艺术压缩，属于空间示意图与数字再创作，并非考古级逐寸复原。",
      ],
    },
    {
      heading: "AI 创作与人工工程核查",
      bullets: [
        "场景中 22 件宋代三维模型由文生 3D 模型生成并经人工筛选与压缩入景。",
        "程序通过射线实测桥拱净空、船体龙骨与桥面高度，并经逐帧碰撞审计与水墨着色器调校。",
      ],
    },
  ],
  limitations: "城门洞目前为实心结构；人物模型共 8 类，近景密集区可见重复；环境声与古琴泛音由浏览器程序实时合成。",
  licenseNote: "本作品为开源非商业文化探索演示，不含外部商业链接或推广内容。",
};

const MODE_LABELS = {
  tour: "导览",
  walk: "漫游",
  scroll: "长卷",
};

const PROVENANCE_TYPES = {
  original: {
    id: "original",
    label: "原卷实绘",
    desc: "直接见于北京故宫博物院藏北宋张择端《清明上河图》原卷图像细节",
  },
  literature: {
    id: "literature",
    label: "史料补绘",
    desc: "据《东京梦华录》《宋史》等宋代文献互证补充或场景风俗演绎",
  },
  debated: {
    id: "debated",
    label: "学界存疑",
    desc: "学界对图像释义、建筑定名或历史寓意尚存多说，并列呈现以明边界",
  },
};

const ICONS = {
  play: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2l7.2 4.8L5 12.8z"/></svg>`,
  pause: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5v9M10.5 3.5v9"/></svg>`,
  soundOn: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6.2h2.6L9 3.4v9.2L5.6 9.8H3z"/><path d="M11.2 5.6a3.2 3.2 0 0 1 0 4.8M12.8 4a5.4 5.4 0 0 1 0 8"/></svg>`,
  soundOff: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6.2h2.6L9 3.4v9.2L5.6 9.8H3z"/><path d="M11.2 6.2l3.2 3.6M14.4 6.2l-3.2 3.6"/></svg>`,
  workshop: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5h11M2.5 11h11"/><circle cx="6" cy="5" r="1.5" fill="currentColor"/><circle cx="10.5" cy="11" r="1.5" fill="currentColor"/></svg>`,
  chevron: `<svg class="bj-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 6.2L8 10l3.8-3.8"/></svg>`,
  close: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`,
  arrow: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5l4.5 4.5L6 12.5"/></svg>`,
  split: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.8 4.4L2.6 8l3.2 3.6M10.2 4.4L13.4 8l-3.2 3.6"/></svg>`,
  reset: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 7.8a4.8 4.8 0 1 1 1.4 3.4"/><path d="M3.2 4.6v3.2h3.2"/></svg>`,
  replay: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8a4.8 4.8 0 1 0 1.4-3.4L3 6.2"/><path d="M3 3.2v3h3"/></svg>`,
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function compactPresetLabel(label) {
  return String(label || "").replace(/\s*[·・•]\s*/g, "").trim();
}

function formatShichenFromUnit(val) {
  if (val == null || !Number.isFinite(Number(val))) {
    return "随卷自动";
  }
  const u = clamp(val, 0, 1);
  // 0.00 -> 06:00 (卯时), 0.50 -> 12:00 (午时), 1.00 -> 18:00 (酉时)
  const totalMin = Math.round(360 + u * 720);
  const hh = String(Math.floor(totalMin / 60)).padStart(2, "0");
  const mm = String(totalMin % 60).padStart(2, "0");
  let shichen = "午时";
  if (u < 0.16) shichen = "卯时";
  else if (u < 0.34) shichen = "辰时";
  else if (u < 0.45) shichen = "巳时";
  else if (u < 0.62) shichen = "午时";
  else if (u < 0.75) shichen = "未时";
  else if (u < 0.86) shichen = "申时";
  else shichen = "酉时";
  return `${shichen} · ${hh}:${mm}`;
}

function formatSignedMeters(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "0.00 m";
  const sign = n > 0.0005 ? "+" : "";
  return `${sign}${n.toFixed(2)} m`;
}

function formatMeters(v) {
  const n = Number(v);
  return Number.isFinite(n) ? `${n.toFixed(2)} m` : "—";
}

function formatClearanceCm(cm) {
  const n = Number(cm);
  if (!Number.isFinite(n)) return "—";
  const rounded = Math.round(n);
  return `${rounded > 0 ? "+" : ""}${rounded} cm`;
}

function stopCanvasLeak(el) {
  if (!el) return;
  for (const evt of ["pointerdown", "pointerup", "wheel", "dblclick"]) {
    el.addEventListener(evt, (e) => e.stopPropagation(), { passive: evt === "wheel" });
  }
}

export function createUIOverlay({
  landmarks = [],
  timePresets = DEFAULT_TIME_PRESETS,
  attribution = DEFAULT_ATTRIBUTION,
  callbacks = {},
} = {}) {
  const safeLandmarks = Array.isArray(landmarks) ? landmarks : [];
  const safePresets = Array.isArray(timePresets) && timePresets.length ? timePresets : DEFAULT_TIME_PRESETS;
  const safeAttribution = attribution && typeof attribution === "object" ? attribution : DEFAULT_ATTRIBUTION;

  const cb = {
    onEnterMode: typeof callbacks.onEnterMode === "function" ? callbacks.onEnterMode : () => {},
    onSetMode: typeof callbacks.onSetMode === "function" ? callbacks.onSetMode : () => {},
    onTogglePlay: typeof callbacks.onTogglePlay === "function" ? callbacks.onTogglePlay : () => {},
    onScrubTour: typeof callbacks.onScrubTour === "function" ? callbacks.onScrubTour : () => {},
    onToggleMute: typeof callbacks.onToggleMute === "function" ? callbacks.onToggleMute : () => {},
    onSelectLandmark: typeof callbacks.onSelectLandmark === "function" ? callbacks.onSelectLandmark : () => {},
    onSetSplitCompare: typeof callbacks.onSetSplitCompare === "function" ? callbacks.onSetSplitCompare : () => {},
    onSetTimeOfDay: typeof callbacks.onSetTimeOfDay === "function" ? callbacks.onSetTimeOfDay : () => {},
    onTogglePins: typeof callbacks.onTogglePins === "function" ? callbacks.onTogglePins : () => {},
    onBridgeLabToggle: typeof callbacks.onBridgeLabToggle === "function" ? callbacks.onBridgeLabToggle : () => {},
    onBridgeLabParams: typeof callbacks.onBridgeLabParams === "function" ? callbacks.onBridgeLabParams : () => {},
    onBridgeLabReplay: typeof callbacks.onBridgeLabReplay === "function" ? callbacks.onBridgeLabReplay : () => {},
    onResetView: typeof callbacks.onResetView === "function" ? callbacks.onResetView : () => {},
  };

  // Respect ?noui=1 / ?det=1 capture flags
  const searchParams = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  if (searchParams.has("noui")) document.body.classList.add("bj-noui");

  const isTouchOnly =
    typeof matchMedia === "function" &&
    matchMedia("(pointer: coarse)").matches &&
    !matchMedia("(pointer: fine)").matches;

  const landmarkMap = new Map(safeLandmarks.map((lm) => [lm.id, lm]));
  const bridgeLandmark = safeLandmarks.find((lm) => lm.hasBridgeLab || lm.id === "bridge") || null;

  const state = {
    started: false,
    ready: false,
    loadDone: 0,
    loadTotal: 22,
    mode: "tour",
    playing: true,
    muted: false,
    tourTime: 0,
    totalTime: 90,
    activeLandmarkId: null,
    cardLandmarkId: bridgeLandmark?.id ?? safeLandmarks[0]?.id ?? null,
    splitEnabled: false,
    splitX: 0.5,
    timeOverride: null,
    pinsVisible: true,
    bridgeLabActive: false,
    drawerOpen: false,
    cardOpen: false,
    modalOpen: false,
    deltaWater: 0,
    mastFoldDeg: 0,
    replayActive: false,
    hookDismissed: false,
    provenanceFilter: "all",
  };

  // Bridge Lab rescue conclusion tracker (starts in collision at default 0m / 0°)
  let bridgeWasCollision = true;
  let bridgeConclusionShown = false;

  // Interactive drag guards so frame-loop updates never fight user pointers
  let draggingSplit = false;
  let draggingScrub = false;
  let draggingTime = false;
  let draggingWater = false;
  let draggingMast = false;
  let toastTimer = null;
  let hideStartTimer = null;
  let disposed = false;

  document.body.classList.add("bj-ui-mounted");

  /* ---------- Build Attribution Modal HTML ---------- */
  function buildAttributionHtml(attr) {
    const sections = Array.isArray(attr.sections) ? attr.sections : [];
    const sectionsHtml = sections
      .map((sec) => {
        const bullets = Array.isArray(sec.bullets) ? sec.bullets : [];
        return `
          <section class="bj-attr-section">
            <h3 class="bj-attr-heading">${esc(sec.heading)}</h3>
            <ul class="bj-attr-list">
              ${bullets.map((b) => `<li>${esc(b)}</li>`).join("")}
            </ul>
          </section>`;
      })
      .join("");

    const limitsRaw = attr.limitations;
    const limitsHtml = limitsRaw
      ? `<div class="bj-attr-limits">
           <h3 class="bj-attr-limits-title">已知局限</h3>
           <p>${esc(Array.isArray(limitsRaw) ? limitsRaw.join("\n") : limitsRaw)}</p>
         </div>`
      : "";

    const licenseHtml = attr.licenseNote
      ? `<p class="bj-attr-license">${esc(attr.licenseNote)}</p>`
      : "";

    const legendHtml = `
      <section class="bj-attr-section bj-attr-legend">
        <h3 class="bj-attr-heading">考据溯源标签图例</h3>
        <div class="bj-attr-legend-grid">
          ${Object.values(PROVENANCE_TYPES)
            .map(
              (p) => `
            <div class="bj-attr-legend-row">
              <span class="bj-prov-badge is-${esc(p.id)}">${esc(p.label)}</span>
              <span>${esc(p.desc)}</span>
            </div>`
            )
            .join("")}
        </div>
      </section>`;

    return `${legendHtml}${sectionsHtml}${limitsHtml}${licenseHtml}`;
  }

  /* ---------- Build Root DOM ---------- */
  const root = document.createElement("div");
  root.className = "bj-ui";
  root.setAttribute("data-bj-ui", "1");

  root.innerHTML = `
    <!-- 3D Projected 朱印 Pins Layer (z: 10) -->
    <div class="bj-pin-layer is-hidden" id="bj-pin-layer" aria-label="地标朱印标注">
      ${safeLandmarks
        .map(
          (lm) => `
        <button type="button" class="bj-pin" data-pin-id="${esc(lm.id)}" aria-label="${esc(lm.name || lm.shortName)}">
          <span class="bj-pin-stamp" aria-hidden="true">${esc(lm.seal || (lm.shortName || "").slice(0, 2))}</span>
          <span class="bj-pin-label">${esc(lm.shortName || lm.name)}</span>
        </button>`
        )
        .join("")}
    </div>

    <!-- Water-Ink <-> 3D Split-Screen Draggable Ink-Brush Divider (z: 18) -->
    <div class="bj-split-overlay" id="bj-split-overlay" aria-hidden="true" hidden>
      <div class="bj-split-line"></div>
      <span class="bj-split-badge bj-split-badge--left">宋画水墨</span>
      <span class="bj-split-badge bj-split-badge--right">3D 原材</span>
      <button
        type="button"
        class="bj-split-handle"
        id="bj-split-handle"
        role="slider"
        aria-label="拖动对比宋画水墨与三维原材"
        aria-valuemin="8"
        aria-valuemax="92"
        aria-valuenow="50"
      >
        <span class="bj-split-handle-seal" aria-hidden="true"></span>
        ${ICONS.split}
      </button>
    </div>

    <!-- Persistent Unobtrusive Floating HUD (z: 24) -->
    <div class="bj-hud" id="bj-hud">
      <header class="bj-topbar">
        <!-- Top-Left: Seal title + 3-mode pills + Play/Pause + Mute -->
        <div class="bj-topbar-left bj-bar-surface">
          <button type="button" class="bj-seal-chop" id="bj-seal-reset" title="复位视角" aria-label="汴京印章 · 复位视角">汴京</button>
          <span class="bj-brand-text">清明上河图</span>
          <span class="bj-divider-v bj-topbar-sep-brand" aria-hidden="true"></span>
          <div class="bj-mode-group" role="group" aria-label="画卷游览模式">
            ${["tour", "walk", "scroll"]
              .map(
                (m) => `
              <button type="button" class="bj-mode-pill" data-mode="${m}" aria-pressed="${m === state.mode}">${MODE_LABELS[m]}</button>`
              )
              .join("")}
          </div>
          <span class="bj-divider-v" aria-hidden="true"></span>
          <button type="button" class="bj-icon-btn" id="bj-play-btn" aria-label="播放或暂停导览" aria-pressed="true" title="播放 / 暂停（空格）">
            ${ICONS.pause}
          </button>
          <button type="button" class="bj-icon-btn" id="bj-mute-btn" aria-label="静音或开启声音" aria-pressed="false" title="静音 / 开启声音（M）">
            ${ICONS.soundOn}
          </button>
        </div>

        <!-- Top-Right: Collapsible 画境工坊 Drawer Trigger (closed by default) -->
        <div class="bj-topbar-right bj-bar-surface">
          <button type="button" class="bj-workshop-btn" id="bj-workshop-btn" aria-expanded="false" aria-controls="bj-workshop-drawer">
            ${ICONS.workshop}
            <span>画境工坊</span>
            <span class="bj-workshop-dot" aria-hidden="true"></span>
            ${ICONS.chevron}
          </button>
        </div>
      </header>

      <!-- First-Screen 5s Rainbow Bridge Emergency Hook Banner -->
      <aside class="bj-hook-banner bj-bar-surface" id="bj-hook-banner" role="region" aria-label="虹桥紧急救船任务" aria-hidden="true">
        <div class="bj-hook-msg">
          <span class="bj-hook-seal" aria-hidden="true">急报</span>
          <span class="bj-hook-text">北宋虹桥急报：东来高桅客船距木拱仅数丈，实测净空 <strong class="bj-hook-cm" id="bj-hook-cm">-217 cm</strong> 必撞桥</span>
        </div>
        <div class="bj-hook-actions">
          <button type="button" class="bj-hook-btn bj-hook-btn--primary" id="bj-hook-rescue">立刻救船 · 进入净空实验</button>
          <button type="button" class="bj-hook-btn bj-hook-btn--ghost" id="bj-hook-roam">先自由漫游</button>
        </div>
      </aside>

      <!-- Subtle Desktop Walk Hint -->
      <aside class="bj-walk-hint bj-bar-surface" id="bj-walk-hint" aria-label="自由漫游键位">
        <span class="bj-kbd">W</span><span class="bj-kbd">A</span><span class="bj-kbd">S</span><span class="bj-kbd">D</span>
        <span>行走</span>
        <span class="bj-kbd">R</span>
        <span>复位</span>
      </aside>

      <!-- Bottom Slim 六境卷轴 Bar -->
      <nav class="bj-scroll-dock bj-bar-surface" id="bj-scroll-dock" aria-label="六境卷轴地标导航">
        <div
          class="bj-scrubber"
          id="bj-scrubber"
          role="slider"
          aria-label="画卷导览进度"
          aria-valuemin="0"
          aria-valuemax="90"
          aria-valuenow="0"
          tabindex="0"
        >
          <div class="bj-scrubber-track">
            <div class="bj-scrubber-fill" id="bj-scrubber-fill"></div>
          </div>
        </div>
        <div class="bj-scroll-rail" id="bj-scroll-rail">
          ${safeLandmarks
            .map((lm, i) => {
              const num = CN_NUMERALS[(lm.index ? lm.index - 1 : i)] || String(i + 1);
              return `
                ${i > 0 ? '<span class="bj-pill-sep" aria-hidden="true"></span>' : ""}
                <button type="button" class="bj-landmark-pill" data-landmark-id="${esc(lm.id)}" aria-current="false">
                  <span class="bj-pill-num" aria-hidden="true">${esc(num)}</span>
                  <span>${esc(lm.shortName || lm.name)}</span>
                </button>`;
            })
            .join("")}
        </div>
      </nav>
    </div>

    <!-- Landmark Knowledge Card (+ Embedded Bridge Lab when bridge / active, z: 32) -->
    <div class="bj-card-scrim" id="bj-card-scrim"></div>
    <article class="bj-card" id="bj-card" role="region" aria-label="地标考据卡" aria-hidden="true">
      <div class="bj-sheet-grab" aria-hidden="true"></div>
      <div class="bj-card-head">
        <div class="bj-card-id-group">
          <span class="bj-card-seal" id="bj-card-seal" aria-hidden="true">虹桥</span>
          <div>
            <h3 class="bj-card-title" id="bj-card-title"></h3>
            <p class="bj-card-sub" id="bj-card-sub"></p>
          </div>
        </div>
        <button type="button" class="bj-icon-btn" id="bj-card-close" aria-label="关闭考据卡">${ICONS.close}</button>
      </div>

      <div class="bj-card-scroll" id="bj-card-scroll">
        <!-- Provenance Filter & Legend Strip -->
        <div class="bj-prov-bar" role="group" aria-label="考据溯源筛选">
          <span class="bj-prov-bar-title">溯源</span>
          <button type="button" class="bj-prov-filter" data-prov="all" aria-pressed="true">全部</button>
          <button type="button" class="bj-prov-filter is-original" data-prov="original" aria-pressed="false" title="${esc(PROVENANCE_TYPES.original.desc)}">原卷实绘</button>
          <button type="button" class="bj-prov-filter is-literature" data-prov="literature" aria-pressed="false" title="${esc(PROVENANCE_TYPES.literature.desc)}">史料补绘</button>
          <button type="button" class="bj-prov-filter is-debated" data-prov="debated" aria-pressed="false" title="${esc(PROVENANCE_TYPES.debated.desc)}">学界存疑</button>
        </div>
        <p class="bj-prov-empty" id="bj-prov-empty" hidden>本境无此溯源类别条目，可切换“全部”或浏览其余五境。</p>

        <ul class="bj-facts" id="bj-card-facts"></ul>

        <div class="bj-hidden-detail" id="bj-hidden-detail">
          <div class="bj-hidden-kicker">
            <span>画中隐秘细节</span>
            <span class="bj-prov-badge is-original" id="bj-hidden-prov">原卷实绘</span>
          </div>
          <p class="bj-hidden-text" id="bj-hidden-text"></p>
        </div>

        <!-- Embedded Interactive 虹桥过船净空实验 Panel -->
        <section class="bj-bridge-lab" id="bj-bridge-lab" aria-label="虹桥过船净空实验">
          <div class="bj-lab-head">
            <h4 class="bj-lab-title">虹桥过船净空实验</h4>
            <button type="button" class="bj-lab-gauge-btn" id="bj-lab-gauge-btn" aria-pressed="false">3D 净空标尺</button>
          </div>

          <div class="bj-lab-readout">
            <div class="bj-lab-clearance-block">
              <span class="bj-lab-clearance-k">拱底实时净空</span>
              <strong class="bj-lab-clearance-val" id="bj-lab-clearance">—</strong>
            </div>
            <span class="bj-lab-status" id="bj-lab-status">待测</span>
          </div>

          <div class="bj-lab-submetrics">
            <div class="bj-lab-metric">
              <span class="bj-lab-metric-k">拱底高程</span>
              <span class="bj-lab-metric-v" id="bj-lab-arch-y">—</span>
            </div>
            <div class="bj-lab-metric">
              <span class="bj-lab-metric-k">桅顶高程</span>
              <span class="bj-lab-metric-v" id="bj-lab-mast-y">—</span>
            </div>
            <div class="bj-lab-metric">
              <span class="bj-lab-metric-k">汴河水面</span>
              <span class="bj-lab-metric-v" id="bj-lab-water-y">—</span>
            </div>
          </div>

          <div class="bj-lab-ctrl">
            <div class="bj-lab-ctrl-head">
              <label for="bj-lab-water-range">汴河水位涨落</label>
              <span class="bj-lab-ctrl-val" id="bj-lab-water-val">0.00 m</span>
            </div>
            <input type="range" class="bj-range bj-range--water" id="bj-lab-water-range" min="-0.8" max="1.0" step="0.05" value="0" />
            <div class="bj-lab-ticks"><span>枯水 -0.8m</span><span>常水 0m</span><span>汛期 +1.0m</span></div>
          </div>

          <div class="bj-lab-ctrl">
            <div class="bj-lab-ctrl-head">
              <label for="bj-lab-mast-range">船桅放倒角度</label>
              <span class="bj-lab-ctrl-val" id="bj-lab-mast-val">0°</span>
            </div>
            <input type="range" class="bj-range bj-range--mast" id="bj-lab-mast-range" min="0" max="75" step="1" value="0" />
            <div class="bj-lab-ticks"><span>直立 0°</span><span>半倾 35°</span><span>急放 75°</span></div>
          </div>

          <p class="bj-lab-explain" id="bj-lab-explain">调节汴河水位与船桅放倒角度，实测主漕船能否安全穿过木拱虹桥。</p>

          <!-- Rescue Success Conclusion Card (auto-expands when clearance > 0 after collision) -->
          <div class="bj-lab-conclusion" id="bj-lab-conclusion" aria-live="polite" hidden>
            <div class="bj-lab-conc-head">
              <span class="bj-lab-conc-badge">救船成功</span>
              <h5 class="bj-lab-conc-title">汴河过桥实测结论卡</h5>
              <span class="bj-lab-conc-tag" id="bj-lab-conc-tag">安全通行</span>
            </div>
            <div class="bj-lab-conc-grid">
              <div class="bj-lab-conc-cell">
                <span class="bj-lab-conc-k">中轴板底高程</span>
                <strong class="bj-lab-conc-v" id="bj-lab-conc-crown">—</strong>
              </div>
              <div class="bj-lab-conc-cell">
                <span class="bj-lab-conc-k">控高木肋底</span>
                <strong class="bj-lab-conc-v" id="bj-lab-conc-rib">—</strong>
              </div>
              <div class="bj-lab-conc-cell">
                <span class="bj-lab-conc-k">水位 / 落桅角</span>
                <strong class="bj-lab-conc-v" id="bj-lab-conc-params">—</strong>
              </div>
              <div class="bj-lab-conc-cell">
                <span class="bj-lab-conc-k">实测净空余量</span>
                <strong class="bj-lab-conc-v is-accent" id="bj-lab-conc-margin">—</strong>
              </div>
            </div>
            <p class="bj-lab-conc-body"><strong>贯木拱桥力学</strong>：北宋虹桥以三节、五节圆木编织相贯，将桥面荷载沿拱弧导向两岸石墩，无需河中立柱即可腾出大跨度航道。</p>
            <p class="bj-lab-conc-note"><strong>史料与边界</strong>：据《东京梦华录》《宋史·陈希亮传》；以上数值基于本场景三维几何标高射线实测，不含水流流速与船体吃水惯性。</p>
          </div>

          <button type="button" class="bj-lab-replay-btn" id="bj-lab-replay-btn">
            ${ICONS.replay}
            <span id="bj-lab-replay-txt">重演过桥急刹</span>
          </button>
        </section>

        <footer class="bj-card-source" id="bj-card-source"></footer>
      </div>
    </article>

    <!-- Collapsible '画境工坊' Drawer (Closed by default, z: 40) -->
    <div class="bj-drawer-scrim" id="bj-drawer-scrim"></div>
    <aside class="bj-drawer" id="bj-workshop-drawer" role="dialog" aria-label="画境工坊" aria-hidden="true">
      <div class="bj-sheet-grab" aria-hidden="true"></div>
      <div class="bj-panel-head">
        <div class="bj-panel-title-wrap">
          <span class="bj-seal-chop bj-seal-chop--static" aria-hidden="true">工坊</span>
          <div>
            <span class="bj-panel-kicker">SONG WORKSHOP</span>
            <h2 class="bj-panel-title">画境工坊</h2>
          </div>
        </div>
        <button type="button" class="bj-icon-btn" id="bj-drawer-close" aria-label="关闭画境工坊">${ICONS.close}</button>
      </div>

      <!-- 1. 水墨 ↔ 3D 原模分屏对比 -->
      <section class="bj-section">
        <div class="bj-row">
          <div>
            <span class="bj-row-label">水墨 ↔ 3D 原模分屏对比</span>
            <span class="bj-row-sub">拖动画中墨线，直视宋画水墨与三维原材</span>
          </div>
          <button type="button" class="bj-switch" role="switch" id="bj-split-toggle" aria-checked="false" aria-label="开关水墨与三维原模分屏对比"></button>
        </div>
        <div class="bj-split-sub" id="bj-split-sub">
          <div class="bj-split-sub-labels">
            <span>宋画水墨</span>
            <span id="bj-split-pct-txt">50%</span>
            <span>3D 原材</span>
          </div>
          <input type="range" class="bj-range" id="bj-split-range" min="8" max="92" step="1" value="50" aria-label="分屏位置微调" />
        </div>
      </section>

      <!-- 2. 时辰光影 (自动 / 卯时晨雾 / 午时晴光 / 酉时暮色 + 连续滑块) -->
      <section class="bj-section">
        <div class="bj-row">
          <span class="bj-row-label">时辰光影</span>
          <span class="bj-time-readout" id="bj-time-readout">随卷自动</span>
        </div>
        <div class="bj-preset-grid" role="group" aria-label="时辰预设">
          <button type="button" class="bj-preset-btn" data-time-preset="auto" aria-pressed="true">自动</button>
          ${safePresets
            .map(
              (p) => `
            <button type="button" class="bj-preset-btn" data-time-preset="${esc(p.id)}" data-time-val="${esc(p.value)}" aria-pressed="false">${esc(compactPresetLabel(p.label))}</button>`
            )
            .join("")}
        </div>
        <div class="bj-range-wrap">
          <input type="range" class="bj-range" id="bj-time-range" min="0" max="1" step="0.01" value="0.52" aria-label="连续时辰光影滑块" />
        </div>
      </section>

      <!-- 3. 地标朱印开关 -->
      <section class="bj-section">
        <div class="bj-row">
          <div>
            <span class="bj-row-label">地标朱印</span>
            <span class="bj-row-sub">在画境中显示六处朱印标注，轻点展开考据</span>
          </div>
          <button type="button" class="bj-switch" role="switch" id="bj-pins-switch" aria-checked="true" aria-label="显示或隐藏地标朱印"></button>
        </div>
      </section>

      <!-- 4. 虹桥净空实验 & 画卷与考据说明 -->
      <section class="bj-section">
        <div class="bj-action-stack">
          <button type="button" class="bj-action-card is-accent" id="bj-drawer-bridge-btn">
            <div>
              <span class="bj-row-label">虹桥净空实验<span class="bj-drawer-lab-badge" id="bj-drawer-lab-badge" hidden></span></span>
              <span class="bj-row-sub">调水位与落桅角，实测木拱下的过桥净空</span>
            </div>
            ${ICONS.arrow}
          </button>

          <div class="bj-action-mini-row">
            <button type="button" class="bj-action-card" id="bj-about-btn">
              <div>
                <span class="bj-row-label">画卷与考据说明</span>
                <span class="bj-row-sub">原作文献 · AI 创作 · 已知局限</span>
              </div>
              ${ICONS.arrow}
            </button>
            <button type="button" class="bj-reset-btn" id="bj-reset-view-btn" title="复位视角">
              ${ICONS.reset}
              <span>复位</span>
            </button>
          </div>
        </div>
      </section>
    </aside>

    <!-- Start Screen — Song Scroll Opener (z: 50) -->
    <section class="bj-start" id="bj-start" role="dialog" aria-modal="true" aria-label="清明上河图 数字展卷">
      <div class="bj-start-scroll">
        <div class="bj-silk-grain" aria-hidden="true"></div>
        <div class="bj-start-frame" aria-hidden="true"></div>
        <div class="bj-start-eyebrow">
          <span class="bj-start-eyebrow-seal">北宋</span>
          <span>张择端 · 汴京三维长卷</span>
        </div>
        <h1 class="bj-start-title">清明上河图</h1>
        <div class="bj-start-rule" aria-hidden="true"><span></span></div>
        <p class="bj-start-intro">二十二件三维造物，化绢本烟火为可步入的汴京。</p>

        <div class="bj-load" id="bj-load" aria-live="polite">
          <div class="bj-load-meta">
            <span class="bj-load-label" id="bj-load-label">载入画卷 0/22</span>
            <span class="bj-load-count" id="bj-load-pct">0%</span>
          </div>
          <div class="bj-load-track" role="progressbar" aria-valuemin="0" aria-valuemax="22" aria-valuenow="0" id="bj-load-bar">
            <div class="bj-load-fill" id="bj-load-fill"></div>
          </div>
        </div>

        <div class="bj-start-actions">
          <button type="button" class="bj-btn bj-btn-primary" id="bj-start-tour" disabled>入画导览</button>
          <button type="button" class="bj-btn bj-btn-secondary" id="bj-start-walk" disabled>自由漫游</button>
        </div>
        <p class="bj-start-footnote">${
          isTouchOnly
            ? "触控摇杆漫游与净空实验 · 含实时合成汴河环境音"
            : "键鼠与触控皆可漫游 · 含实时合成古琴与汴河音"
        }</p>
      </div>
    </section>

    <!-- Centered Attribution & Research Modal (z: 60) -->
    <div class="bj-modal-scrim" id="bj-modal-scrim" role="presentation">
      <div class="bj-modal" id="bj-modal" role="dialog" aria-modal="true" aria-labelledby="bj-modal-title" tabindex="-1">
        <div class="bj-silk-grain" aria-hidden="true"></div>
        <div class="bj-modal-head">
          <div class="bj-panel-title-wrap">
            <span class="bj-seal-chop bj-seal-chop--static" aria-hidden="true">考据</span>
            <div>
              <h2 class="bj-panel-title" id="bj-modal-title">${esc(safeAttribution.title || "画卷与考据说明")}</h2>
              ${safeAttribution.subtitle ? `<p class="bj-modal-sub">${esc(safeAttribution.subtitle)}</p>` : ""}
            </div>
          </div>
          <button type="button" class="bj-icon-btn" id="bj-modal-close" aria-label="关闭说明弹窗">${ICONS.close}</button>
        </div>
        <div class="bj-modal-body" id="bj-modal-body">${buildAttributionHtml(safeAttribution)}</div>
      </div>
    </div>

    <!-- Whisper Toast (z: 70) -->
    <div class="bj-toast" id="bj-toast" role="status" aria-live="polite"></div>
  `;

  document.body.appendChild(root);

  /* ---------- DOM References ---------- */
  const $ = (sel) => root.querySelector(sel);
  const refs = {
    pinLayer: $("#bj-pin-layer"),
    splitOverlay: $("#bj-split-overlay"),
    splitHandle: $("#bj-split-handle"),
    hud: $("#bj-hud"),
    sealReset: $("#bj-seal-reset"),
    modePills: [...root.querySelectorAll(".bj-mode-pill")],
    playBtn: $("#bj-play-btn"),
    muteBtn: $("#bj-mute-btn"),
    workshopBtn: $("#bj-workshop-btn"),
    hookBanner: $("#bj-hook-banner"),
    hookCm: $("#bj-hook-cm"),
    hookRescueBtn: $("#bj-hook-rescue"),
    hookRoamBtn: $("#bj-hook-roam"),
    walkHint: $("#bj-walk-hint"),
    scrollDock: $("#bj-scroll-dock"),
    scrubber: $("#bj-scrubber"),
    scrollRail: $("#bj-scroll-rail"),
    landmarkPills: [...root.querySelectorAll(".bj-landmark-pill")],
    cardScrim: $("#bj-card-scrim"),
    card: $("#bj-card"),
    cardScroll: $("#bj-card-scroll"),
    cardSeal: $("#bj-card-seal"),
    cardTitle: $("#bj-card-title"),
    cardSub: $("#bj-card-sub"),
    cardClose: $("#bj-card-close"),
    provFilterBtns: [...root.querySelectorAll(".bj-prov-filter")],
    provEmpty: $("#bj-prov-empty"),
    cardFacts: $("#bj-card-facts"),
    hiddenDetail: $("#bj-hidden-detail"),
    hiddenProv: $("#bj-hidden-prov"),
    hiddenText: $("#bj-hidden-text"),
    bridgeLab: $("#bj-bridge-lab"),
    labGaugeBtn: $("#bj-lab-gauge-btn"),
    labClearance: $("#bj-lab-clearance"),
    labStatus: $("#bj-lab-status"),
    labArchY: $("#bj-lab-arch-y"),
    labMastY: $("#bj-lab-mast-y"),
    labWaterY: $("#bj-lab-water-y"),
    labWaterRange: $("#bj-lab-water-range"),
    labWaterVal: $("#bj-lab-water-val"),
    labMastRange: $("#bj-lab-mast-range"),
    labMastVal: $("#bj-lab-mast-val"),
    labExplain: $("#bj-lab-explain"),
    labConclusion: $("#bj-lab-conclusion"),
    labConcTag: $("#bj-lab-conc-tag"),
    labConcCrown: $("#bj-lab-conc-crown"),
    labConcRib: $("#bj-lab-conc-rib"),
    labConcParams: $("#bj-lab-conc-params"),
    labConcMargin: $("#bj-lab-conc-margin"),
    labReplayBtn: $("#bj-lab-replay-btn"),
    labReplayTxt: $("#bj-lab-replay-txt"),
    cardSource: $("#bj-card-source"),
    drawerScrim: $("#bj-drawer-scrim"),
    drawer: $("#bj-workshop-drawer"),
    drawerClose: $("#bj-drawer-close"),
    splitToggle: $("#bj-split-toggle"),
    splitSub: $("#bj-split-sub"),
    splitRange: $("#bj-split-range"),
    splitPctTxt: $("#bj-split-pct-txt"),
    timeReadout: $("#bj-time-readout"),
    timePresetBtns: [...root.querySelectorAll(".bj-preset-btn")],
    timeRange: $("#bj-time-range"),
    pinsSwitch: $("#bj-pins-switch"),
    drawerBridgeBtn: $("#bj-drawer-bridge-btn"),
    drawerLabBadge: $("#bj-drawer-lab-badge"),
    aboutBtn: $("#bj-about-btn"),
    resetViewBtn: $("#bj-reset-view-btn"),
    start: $("#bj-start"),
    loadBox: $("#bj-load"),
    loadLabel: $("#bj-load-label"),
    loadPct: $("#bj-load-pct"),
    loadBar: $("#bj-load-bar"),
    loadFill: $("#bj-load-fill"),
    startTourBtn: $("#bj-start-tour"),
    startWalkBtn: $("#bj-start-walk"),
    modalScrim: $("#bj-modal-scrim"),
    modal: $("#bj-modal"),
    modalClose: $("#bj-modal-close"),
    toast: $("#bj-toast"),
  };

  // Pin element registry indexed by landmark ID for zero-alloc frame updates
  const pinMap = new Map();
  root.querySelectorAll(".bj-pin").forEach((el) => {
    pinMap.set(el.dataset.pinId, {
      el,
      stamp: el.querySelector(".bj-pin-stamp"),
      label: el.querySelector(".bj-pin-label"),
      lastX: NaN,
      lastY: NaN,
      lastVisible: false,
      lastActive: false,
      lastSeal: el.querySelector(".bj-pin-stamp")?.textContent || "",
      lastShortName: el.querySelector(".bj-pin-label")?.textContent || "",
    });
  });

  // Prevent interactive UI elements from triggering 3D canvas drag / zoom / lock
  [
    root.querySelector(".bj-topbar-left"),
    root.querySelector(".bj-topbar-right"),
    refs.hookBanner,
    refs.scrollDock,
    refs.card,
    refs.drawer,
    refs.modal,
    refs.start,
    refs.splitHandle,
  ].forEach(stopCanvasLeak);

  /* ---------- UI State Synchronization Helpers ---------- */
  function syncHookBanner() {
    const show =
      state.started &&
      !state.hookDismissed &&
      !state.cardOpen &&
      !state.drawerOpen &&
      !state.modalOpen &&
      !state.bridgeLabActive;
    refs.hookBanner.classList.toggle("is-visible", show);
    refs.hookBanner.setAttribute("aria-hidden", String(!show));
  }

  function applyProvenanceFilter() {
    const filter = state.provenanceFilter || "all";
    refs.provFilterBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.prov === filter));
    });

    const items = [...refs.cardFacts.querySelectorAll(".bj-fact-item")];
    let matchCount = 0;

    items.forEach((item) => {
      const p = item.dataset.provenance || "original";
      const isMatch = filter === "all" || p === filter;
      item.classList.toggle("is-prov-match", filter !== "all" && isMatch);
      item.classList.toggle("is-prov-dim", filter !== "all" && !isMatch);
      if (isMatch) matchCount += 1;
    });

    if (!refs.hiddenDetail.hidden) {
      const hp = refs.hiddenDetail.dataset.provenance || "original";
      const isMatch = filter === "all" || hp === filter;
      refs.hiddenDetail.classList.toggle("is-prov-match", filter !== "all" && isMatch);
      refs.hiddenDetail.classList.toggle("is-prov-dim", filter !== "all" && !isMatch);
      if (isMatch) matchCount += 1;
    }

    refs.provEmpty.hidden = !(filter !== "all" && matchCount === 0);
  }
  function syncWorkshopDot() {
    const hasActive = state.splitEnabled || state.timeOverride !== null || state.bridgeLabActive;
    refs.workshopBtn.classList.toggle("has-active-tool", hasActive);
  }

  function syncPinsLayerVisibility() {
    const visible = state.started && state.pinsVisible && !state.modalOpen;
    refs.pinLayer.classList.toggle("is-hidden", !visible);
    refs.pinsSwitch.setAttribute("aria-checked", String(state.pinsVisible));
  }

  function syncSplitUI() {
    const pctVal = clamp(state.splitX, 0.08, 0.92);
    const pct = Math.round(pctVal * 100);
    const showSplit = state.started && state.splitEnabled;
    refs.splitToggle.setAttribute("aria-checked", String(state.splitEnabled));
    refs.splitSub.classList.toggle("is-visible", state.splitEnabled);
    refs.splitOverlay.hidden = !showSplit;
    refs.splitOverlay.classList.toggle("is-active", showSplit);
    refs.splitOverlay.setAttribute("aria-hidden", String(!showSplit));
    root.style.setProperty("--bj-split-pct", `${(pctVal * 100).toFixed(2)}%`);
    refs.splitHandle.setAttribute("aria-valuenow", String(pct));
    refs.splitRange.value = String(pct);
    refs.splitPctTxt.textContent = `${pct}%`;
    syncWorkshopDot();
  }

  function syncTimeUI() {
    const val = state.timeOverride;
    refs.timeReadout.textContent = formatShichenFromUnit(val);

    let activePreset = val === null ? "auto" : null;
    if (val !== null) {
      for (const p of safePresets) {
        if (Math.abs(Number(p.value) - val) < 0.025) {
          activePreset = p.id;
          break;
        }
      }
      if (!draggingTime) {
        refs.timeRange.value = clamp(val, 0, 1).toFixed(2);
      }
    }

    refs.timePresetBtns.forEach((btn) => {
      const isMatch = btn.dataset.timePreset === activePreset;
      btn.setAttribute("aria-pressed", String(isMatch));
    });
    syncWorkshopDot();
  }

  function syncModeUI() {
    refs.modePills.forEach((pill) => {
      pill.setAttribute("aria-pressed", String(pill.dataset.mode === state.mode));
    });
    refs.walkHint.classList.toggle("is-visible", state.started && state.mode === "walk" && !isTouchOnly);
  }

  function syncPlayUI() {
    refs.playBtn.innerHTML = state.playing ? ICONS.pause : ICONS.play;
    refs.playBtn.setAttribute("aria-pressed", String(state.playing));
  }

  function syncMuteUI() {
    refs.muteBtn.innerHTML = state.muted ? ICONS.soundOff : ICONS.soundOn;
    refs.muteBtn.setAttribute("aria-pressed", String(state.muted));
  }

  function syncProgressUI() {
    const total = Math.max(0.001, Number(state.totalTime) || 90);
    const ratio = clamp((Number(state.tourTime) || 0) / total, 0, 1);
    root.style.setProperty("--bj-scroll-progress", `${(ratio * 100).toFixed(2)}%`);
    refs.scrubber.setAttribute("aria-valuemax", String(Math.round(total)));
    refs.scrubber.setAttribute("aria-valuenow", String(Math.round(clamp(state.tourTime, 0, total))));
  }

  function syncBridgeLabVisibility() {
    const lm = landmarkMap.get(state.cardLandmarkId);
    const shouldShow = Boolean(lm?.hasBridgeLab) || state.bridgeLabActive;
    refs.bridgeLab.classList.toggle("is-visible", shouldShow);
    refs.labGaugeBtn.setAttribute("aria-pressed", String(state.bridgeLabActive));
    refs.labGaugeBtn.textContent = state.bridgeLabActive ? "3D 标尺 · 开" : "3D 净空标尺";
    if (state.bridgeLabActive) state.hookDismissed = true;
    syncHookBanner();
    syncWorkshopDot();
  }

  function renderLandmarkCard(lm) {
    if (!lm) return;
    state.cardLandmarkId = lm.id;
    refs.cardSeal.textContent = lm.seal || (lm.shortName || lm.name || "").slice(0, 2);
    refs.cardTitle.textContent = lm.name || lm.shortName || "";
    refs.cardSub.textContent = lm.subtitle || "";

    const facts = Array.isArray(lm.facts) ? lm.facts : [];
    refs.cardFacts.innerHTML = facts
      .map((f) => {
        const provKey = PROVENANCE_TYPES[f.provenance] ? f.provenance : "original";
        const provMeta = PROVENANCE_TYPES[provKey];
        return `
        <li class="bj-fact-item" data-provenance="${esc(provKey)}">
          <div class="bj-fact-tags">
            <span class="bj-fact-label">${esc(f.label)}</span>
            <span class="bj-prov-badge is-${esc(provKey)}" title="${esc(provMeta.desc)}">${esc(provMeta.label)}</span>
          </div>
          <span class="bj-fact-text">${esc(f.text)}</span>
        </li>`;
      })
      .join("");

    if (lm.hiddenDetail) {
      const hKey = PROVENANCE_TYPES[lm.hiddenProvenance] ? lm.hiddenProvenance : "original";
      const hMeta = PROVENANCE_TYPES[hKey];
      refs.hiddenDetail.hidden = false;
      refs.hiddenDetail.dataset.provenance = hKey;
      refs.hiddenProv.className = `bj-prov-badge is-${hKey}`;
      refs.hiddenProv.textContent = hMeta.label;
      refs.hiddenProv.title = hMeta.desc;
      refs.hiddenText.textContent = lm.hiddenDetail;
    } else {
      refs.hiddenDetail.hidden = true;
      refs.hiddenText.textContent = "";
    }

    if (lm.source) {
      refs.cardSource.hidden = false;
      refs.cardSource.textContent = `考据来源 · ${lm.source}`;
    } else {
      refs.cardSource.hidden = true;
      refs.cardSource.textContent = "";
    }

    applyProvenanceFilter();
    syncBridgeLabVisibility();
  }

  function syncActiveLandmarkPills(scrollIntoView = false) {
    const currentId = state.cardOpen ? state.cardLandmarkId : state.activeLandmarkId;
    refs.landmarkPills.forEach((pill) => {
      const isCurrent = pill.dataset.landmarkId === currentId;
      pill.setAttribute("aria-current", String(isCurrent));
      if (scrollIntoView && isCurrent && typeof pill.scrollIntoView === "function") {
        pill.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
  }

  function setDrawerOpen(open) {
    state.drawerOpen = Boolean(open);
    if (state.drawerOpen && state.cardOpen) setCardOpen(false);
    refs.drawer.classList.toggle("is-open", state.drawerOpen);
    refs.drawerScrim.classList.toggle("is-open", state.drawerOpen);
    refs.splitOverlay.classList.toggle("is-drawer-open", state.drawerOpen);
    refs.drawer.setAttribute("aria-hidden", String(!state.drawerOpen));
    refs.workshopBtn.setAttribute("aria-expanded", String(state.drawerOpen));
    syncHookBanner();
  }

  function setCardOpen(open) {
    state.cardOpen = Boolean(open);
    if (state.cardOpen && state.drawerOpen) setDrawerOpen(false);
    refs.card.classList.toggle("is-open", state.cardOpen);
    refs.cardScrim.classList.toggle("is-open", state.cardOpen);
    refs.splitOverlay.classList.toggle("is-card-open", state.cardOpen);
    refs.card.setAttribute("aria-hidden", String(!state.cardOpen));
    syncActiveLandmarkPills(false);
    syncHookBanner();
  }

  function setModalOpen(open) {
    state.modalOpen = Boolean(open);
    refs.modalScrim.classList.toggle("is-open", state.modalOpen);
    if (state.modalOpen) {
      setDrawerOpen(false);
      setCardOpen(false);
      refs.modal.focus();
    }
    syncPinsLayerVisibility();
    syncHookBanner();
  }

  function openLandmark(id, { toggleIfSame = true, forceBridgeLab = false } = {}) {
    const lm = landmarkMap.get(id);
    if (!lm) return;

    if (toggleIfSame && state.cardOpen && state.cardLandmarkId === id && !forceBridgeLab) {
      setCardOpen(false);
      return;
    }

    state.activeLandmarkId = id;
    renderLandmarkCard(lm);
    setCardOpen(true);
    syncActiveLandmarkPills(true);
    cb.onSelectLandmark(id);

    if (forceBridgeLab) {
      if (!state.bridgeLabActive) {
        state.bridgeLabActive = true;
        syncBridgeLabVisibility();
        cb.onBridgeLabToggle(true);
      }
      requestAnimationFrame(() => {
        refs.bridgeLab.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
      });
    } else if (refs.cardScroll) {
      refs.cardScroll.scrollTop = 0;
    }
  }

  /* ---------- Public Controller Methods ---------- */
  function setLoadProgress(done, total) {
    if (disposed) return;
    const t = Math.max(1, Number(total) || state.loadTotal || 22);
    const d = clamp(done, 0, t);
    state.loadDone = d;
    state.loadTotal = t;
    const pct = Math.round((d / t) * 100);
    refs.loadLabel.textContent = d >= t ? `画卷已展 ${d}/${t}` : `载入画卷 ${d}/${t}`;
    refs.loadPct.textContent = `${pct}%`;
    refs.loadFill.style.width = `${pct}%`;
    refs.loadBar.setAttribute("aria-valuemax", String(t));
    refs.loadBar.setAttribute("aria-valuenow", String(d));
    if (d >= t) setReady();
  }

  function setReady() {
    if (disposed || state.ready) return;
    state.ready = true;
    refs.loadBox.classList.add("is-ready");
    refs.loadLabel.textContent = `画卷已展 ${state.loadTotal}/${state.loadTotal}`;
    refs.loadPct.textContent = "100%";
    refs.loadFill.style.width = "100%";
    refs.startTourBtn.disabled = false;
    refs.startWalkBtn.disabled = false;
  }

  function openCard(landmarkId) {
    if (disposed) return;
    const lm =
      (landmarkId != null ? landmarkMap.get(landmarkId) : landmarkMap.get(state.cardLandmarkId)) ||
      bridgeLandmark ||
      safeLandmarks[0];
    if (!lm) return;

    state.activeLandmarkId = lm.id;
    renderLandmarkCard(lm);
    setCardOpen(true);
    syncActiveLandmarkPills(false);

    if (state.bridgeLabActive && (lm.hasBridgeLab || lm.id === "bridge") && refs.cardScroll && refs.bridgeLab) {
      refs.cardScroll.scrollTop = Math.max(0, refs.bridgeLab.offsetTop - 8);
    } else if (refs.cardScroll) {
      refs.cardScroll.scrollTop = 0;
    }
  }

  function closeCard() {
    if (disposed) return;
    setCardOpen(false);
  }

  function hideStart() {
    if (disposed) return;
    const alreadyStarted = state.started;
    state.started = true;
    refs.start.classList.add("is-hidden");
    refs.hud.classList.add("is-visible");
    const legacyStart = document.getElementById("start");
    if (legacyStart) legacyStart.style.display = "none";

    const immediate =
      alreadyStarted ||
      searchParams.has("auto") ||
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

    clearTimeout(hideStartTimer);
    if (immediate) {
      refs.start.hidden = true;
    } else {
      hideStartTimer = setTimeout(() => {
        if (!disposed && state.started) refs.start.hidden = true;
      }, 300);
    }

    syncModeUI();
    syncSplitUI();
    syncPinsLayerVisibility();
    syncHookBanner();
  }

  function updateState(next = {}) {
    if (disposed || !next || typeof next !== "object") return;

    if (next.mode !== undefined && MODE_LABELS[next.mode] && next.mode !== state.mode) {
      state.mode = next.mode;
      syncModeUI();
    }

    if (next.playing !== undefined && Boolean(next.playing) !== state.playing) {
      state.playing = Boolean(next.playing);
      syncPlayUI();
    }

    if (next.muted !== undefined && Boolean(next.muted) !== state.muted) {
      state.muted = Boolean(next.muted);
      syncMuteUI();
    }

    let progressDirty = false;
    if (next.totalTime !== undefined && Number.isFinite(Number(next.totalTime)) && Number(next.totalTime) !== state.totalTime) {
      state.totalTime = Math.max(1, Number(next.totalTime));
      progressDirty = true;
    }
    if (next.tourTime !== undefined && Number.isFinite(Number(next.tourTime)) && !draggingScrub) {
      const nt = Number(next.tourTime);
      if (Math.abs(nt - state.tourTime) > 0.02) {
        state.tourTime = nt;
        progressDirty = true;
      }
    }
    if (progressDirty) syncProgressUI();

    if (next.activeLandmarkId !== undefined && next.activeLandmarkId !== state.activeLandmarkId) {
      state.activeLandmarkId = next.activeLandmarkId;
      syncActiveLandmarkPills(false);
    }

    let splitDirty = false;
    const hasSplitEnabled = next.splitEnabled !== undefined;
    if (hasSplitEnabled && Boolean(next.splitEnabled) !== state.splitEnabled) {
      state.splitEnabled = Boolean(next.splitEnabled);
      splitDirty = true;
    }
    if (next.splitX !== undefined && Number.isFinite(Number(next.splitX)) && !draggingSplit) {
      const effectiveSplit = hasSplitEnabled ? Boolean(next.splitEnabled) : state.splitEnabled;
      if (effectiveSplit) {
        const sx = clamp(next.splitX, 0.08, 0.92);
        if (Math.abs(sx - state.splitX) > 0.001) {
          state.splitX = sx;
          splitDirty = true;
        }
      }
    }
    if (splitDirty || hasSplitEnabled) syncSplitUI();

    if (next.timeOverride !== undefined && !draggingTime) {
      const tv = next.timeOverride === null ? null : clamp(next.timeOverride, 0, 1);
      if (tv !== state.timeOverride && (tv === null || state.timeOverride === null || Math.abs(tv - state.timeOverride) > 0.002)) {
        state.timeOverride = tv;
        syncTimeUI();
      }
    }

    if (next.pinsVisible !== undefined && Boolean(next.pinsVisible) !== state.pinsVisible) {
      state.pinsVisible = Boolean(next.pinsVisible);
      syncPinsLayerVisibility();
    }

    if (next.bridgeLabActive !== undefined) {
      const wasActive = state.bridgeLabActive;
      const nowActive = Boolean(next.bridgeLabActive);
      if (nowActive !== wasActive) {
        state.bridgeLabActive = nowActive;
        if (!wasActive && nowActive) {
          const targetLm = bridgeLandmark || landmarkMap.get(state.cardLandmarkId) || safeLandmarks[0];
          if (targetLm) {
            state.activeLandmarkId = targetLm.id;
            renderLandmarkCard(targetLm);
          }
          setCardOpen(true);
          syncBridgeLabVisibility();
          syncActiveLandmarkPills(false);
          if (refs.cardScroll && refs.bridgeLab) {
            refs.cardScroll.scrollTop = Math.max(0, refs.bridgeLab.offsetTop - 8);
          }
        } else {
          syncBridgeLabVisibility();
        }
      }
    }
  }

  function updateBridgeMetrics(metrics) {
    if (disposed || !metrics || typeof metrics !== "object") return;

    const status = metrics.status === "safe" || metrics.status === "tight" || metrics.status === "collision"
      ? metrics.status
      : "safe";
    const statusCls = `is-${status}`;

    const cmText = formatClearanceCm(metrics.clearanceCm);
    refs.labClearance.textContent = cmText;
    refs.labClearance.className = `bj-lab-clearance-val ${statusCls}`;

    const defaultLabel = status === "safe" ? "安全通行" : status === "tight" ? "惊险贴拱" : "撞拱预警";
    const labelText = metrics.statusLabel || defaultLabel;
    refs.labStatus.textContent = labelText;
    refs.labStatus.className = `bj-lab-status ${statusCls}`;

    // Update mini status badge inside 画境工坊 drawer
    refs.drawerLabBadge.hidden = false;
    refs.drawerLabBadge.textContent = `${labelText} ${cmText}`;
    refs.drawerLabBadge.className = `bj-drawer-lab-badge ${statusCls}`;

    refs.labArchY.textContent = formatMeters(metrics.archClearanceY);
    refs.labMastY.textContent = formatMeters(metrics.mastTipY);
    refs.labWaterY.textContent = formatMeters(metrics.waterLevelY);

    if (metrics.explanation) {
      refs.labExplain.textContent = metrics.explanation;
    }

    // Keep first-screen hook banner synced with live raycasted clearance
    if (refs.hookCm && Number.isFinite(Number(metrics.clearanceCm))) {
      refs.hookCm.textContent = cmText;
    }

    // Rescue success conclusion card: expands & highlights once user clears the bridge (> 0 cm) from collision
    const clearanceNum = Number(metrics.clearanceCm);
    if (Number.isFinite(clearanceNum) && clearanceNum <= 0) {
      bridgeWasCollision = true;
      bridgeConclusionShown = false;
      refs.labConclusion.hidden = true;
      refs.labConclusion.classList.remove("is-visible");
    } else if (Number.isFinite(clearanceNum) && clearanceNum > 0 && bridgeWasCollision) {
      refs.labConcCrown.textContent = formatMeters(metrics.archCrownY);
      refs.labConcRib.textContent = formatMeters(metrics.archClearanceY);
      const dwVal = Number.isFinite(Number(metrics.deltaWater)) ? metrics.deltaWater : state.deltaWater;
      const mfVal = Number.isFinite(Number(metrics.mastFoldDeg)) ? metrics.mastFoldDeg : state.mastFoldDeg;
      refs.labConcParams.textContent = `${formatSignedMeters(dwVal)} · ${Math.round(mfVal)}°`;
      const critTxt = Number.isFinite(Number(metrics.criticalFoldDeg))
        ? `（临界 ${Number(metrics.criticalFoldDeg).toFixed(1)}°）`
        : "";
      refs.labConcMargin.textContent = `${cmText}${critTxt}`;
      refs.labConcTag.textContent = status === "safe" ? "安全通行" : "贴拱险过";
      refs.labConcTag.className = `bj-lab-conc-tag ${statusCls}`;
      refs.labConclusion.hidden = false;
      refs.labConclusion.classList.add("is-visible");

      if (!bridgeConclusionShown) {
        bridgeConclusionShown = true;
        if (state.bridgeLabActive && state.cardOpen) {
          showToast("救船成功！已生成汴河过桥实测结论卡", 2600);
        }
      }
    }

    if (Number.isFinite(Number(metrics.deltaWater)) && !draggingWater) {
      state.deltaWater = clamp(metrics.deltaWater, -0.8, 1.0);
      refs.labWaterRange.value = state.deltaWater.toFixed(2);
      refs.labWaterVal.textContent = formatSignedMeters(state.deltaWater);
    }

    if (Number.isFinite(Number(metrics.mastFoldDeg)) && !draggingMast) {
      state.mastFoldDeg = Math.round(clamp(metrics.mastFoldDeg, 0, 75));
      refs.labMastRange.value = String(state.mastFoldDeg);
      refs.labMastVal.textContent = `${state.mastFoldDeg}°`;
    }

    if (metrics.active !== undefined && Boolean(metrics.active) !== state.bridgeLabActive) {
      state.bridgeLabActive = Boolean(metrics.active);
      syncBridgeLabVisibility();
    }

    const replaying = Boolean(metrics.replayActive);
    if (replaying !== state.replayActive) {
      state.replayActive = replaying;
      refs.labReplayBtn.classList.toggle("is-replaying", replaying);
      refs.labReplayTxt.textContent = replaying ? "正在重演过桥急刹…" : "重演过桥急刹";
    }
  }

  function ensurePinEntry(pinData) {
    let entry = pinMap.get(pinData.id);
    if (entry) return entry;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bj-pin";
    btn.dataset.pinId = pinData.id;
    btn.setAttribute("aria-label", pinData.shortName || pinData.id);
    btn.innerHTML = `
      <span class="bj-pin-stamp" aria-hidden="true">${esc(pinData.seal || (pinData.shortName || "").slice(0, 2))}</span>
      <span class="bj-pin-label">${esc(pinData.shortName || pinData.id)}</span>
    `;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openLandmark(pinData.id, { toggleIfSame: true });
    });
    stopCanvasLeak(btn);
    refs.pinLayer.appendChild(btn);
    entry = {
      el: btn,
      stamp: btn.querySelector(".bj-pin-stamp"),
      label: btn.querySelector(".bj-pin-label"),
      lastX: NaN,
      lastY: NaN,
      lastVisible: false,
      lastActive: false,
      lastSeal: pinData.seal || "",
      lastShortName: pinData.shortName || "",
    };
    pinMap.set(pinData.id, entry);
    return entry;
  }

  function updatePins(projectedPins) {
    if (disposed || !Array.isArray(projectedPins)) return;
    if (!state.started || !state.pinsVisible || state.modalOpen) return;

    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const padX = 24;
    const padTop = 58;
    const padBottom = 68;

    const seenIds = new Set();

    for (let i = 0; i < projectedPins.length; i++) {
      const p = projectedPins[i];
      if (!p || !p.id) continue;
      seenIds.add(p.id);

      const entry = ensurePinEntry(p);
      if (p.seal && p.seal !== entry.lastSeal) {
        entry.stamp.textContent = p.seal;
        entry.lastSeal = p.seal;
      }
      if (p.shortName && p.shortName !== entry.lastShortName) {
        entry.label.textContent = p.shortName;
        entry.lastShortName = p.shortName;
      }

      const sx = Number(p.x);
      const sy = Number(p.y);
      const inBounds =
        Boolean(p.visible) &&
        Number.isFinite(sx) &&
        Number.isFinite(sy) &&
        sx >= padX &&
        sx <= vw - padX &&
        sy >= padTop &&
        sy <= vh - padBottom;

      const isActive = Boolean(p.active) || (state.cardOpen && state.cardLandmarkId === p.id);
      if (isActive !== entry.lastActive) {
        entry.el.classList.toggle("is-active", isActive);
        entry.lastActive = isActive;
      }

      if (!inBounds) {
        if (entry.lastVisible) {
          entry.el.style.opacity = "0";
          entry.el.style.pointerEvents = "none";
          entry.el.style.transform = "translate3d(-9999px, -9999px, 0)";
          entry.lastVisible = false;
          entry.lastX = NaN;
          entry.lastY = NaN;
        }
      } else {
        const halfStamp = vw <= 640 ? 13 : 14;
        const stemOffset = vw <= 640 ? 38 : 40;
        const splitPx = state.splitEnabled ? clamp(state.splitX, 0.08, 0.92) * vw : -9999;
        const flipLeft =
          sx > vw - 110 ||
          (state.splitEnabled && sx <= splitPx + 14 && sx >= splitPx - 112);
        if (flipLeft !== Boolean(entry.lastFlipLeft)) {
          entry.el.classList.toggle("is-label-left", flipLeft);
          entry.lastFlipLeft = flipLeft;
        }

        const rx = Math.round(sx - halfStamp);
        const ry = Math.round(sy - stemOffset);
        if (!entry.lastVisible) {
          entry.el.style.opacity = "1";
          entry.el.style.pointerEvents = "auto";
          entry.lastVisible = true;
        }
        if (rx !== entry.lastX || ry !== entry.lastY) {
          entry.el.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
          entry.lastX = rx;
          entry.lastY = ry;
        }
      }
    }

    // Hide pins omitted from the current projection frame
    for (const [id, entry] of pinMap) {
      if (!seenIds.has(id) && entry.lastVisible) {
        entry.el.style.opacity = "0";
        entry.el.style.pointerEvents = "none";
        entry.el.style.transform = "translate3d(-9999px, -9999px, 0)";
        entry.lastVisible = false;
      }
    }
  }

  function showToast(msg, ms = 2200) {
    if (disposed || !msg) return;
    refs.toast.textContent = String(msg);
    refs.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (!disposed) refs.toast.classList.remove("is-visible");
    }, ms);
  }

  /* ---------- Interactive Wiring ---------- */
  // Start screen CTAs (desktop + mobile)
  refs.startTourBtn.addEventListener("click", () => {
    if (!state.ready) return;
    state.mode = "tour";
    state.playing = true;
    hideStart();
    syncPlayUI();
    cb.onEnterMode("tour");
  });

  refs.startWalkBtn.addEventListener("click", () => {
    if (!state.ready) return;
    state.mode = "walk";
    state.playing = false;
    hideStart();
    syncPlayUI();
    cb.onEnterMode("walk");
  });

  // Top-left bar controls
  refs.sealReset.addEventListener("click", () => {
    cb.onResetView();
    showToast("已复位视角");
  });

  refs.modePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const m = pill.dataset.mode;
      if (!MODE_LABELS[m]) return;
      state.mode = m;
      syncModeUI();
      cb.onSetMode(m);
    });
  });

  refs.playBtn.addEventListener("click", () => {
    state.playing = !state.playing;
    syncPlayUI();
    cb.onTogglePlay();
  });

  refs.muteBtn.addEventListener("click", () => {
    state.muted = !state.muted;
    syncMuteUI();
    cb.onToggleMute();
  });

  // Top-right 画境工坊 drawer
  refs.workshopBtn.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
  refs.drawerClose.addEventListener("click", () => setDrawerOpen(false));
  refs.drawerScrim.addEventListener("click", () => setDrawerOpen(false));

  // First-screen Rainbow Bridge emergency hook banner
  refs.hookRescueBtn.addEventListener("click", () => {
    state.hookDismissed = true;
    syncHookBanner();
    if (bridgeLandmark) {
      openLandmark(bridgeLandmark.id, { toggleIfSame: false, forceBridgeLab: true });
    } else {
      state.bridgeLabActive = true;
      syncBridgeLabVisibility();
      setCardOpen(true);
      cb.onBridgeLabToggle(true);
    }
  });

  refs.hookRoamBtn.addEventListener("click", () => {
    state.hookDismissed = true;
    syncHookBanner();
    showToast("可随时点击底部「虹桥」进入净空实验");
  });

  // Provenance filter pills inside landmark knowledge card
  refs.provFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.provenanceFilter = btn.dataset.prov || "all";
      applyProvenanceFilter();
    });
  });

  // Split compare toggle & sliders & viewport ink-brush handle drag
  refs.splitToggle.addEventListener("click", () => {
    state.splitEnabled = !state.splitEnabled;
    syncSplitUI();
    cb.onSetSplitCompare(state.splitEnabled, state.splitX);
    if (state.splitEnabled && window.innerWidth <= 640) {
      setDrawerOpen(false);
    }
    showToast(state.splitEnabled ? "已开启 宋画水墨 ↔ 3D 原材 分屏对比" : "已关闭分屏对比");
  });

  refs.splitRange.addEventListener("input", () => {
    state.splitX = clamp(Number(refs.splitRange.value) / 100, 0.08, 0.92);
    if (!state.splitEnabled) state.splitEnabled = true;
    syncSplitUI();
    cb.onSetSplitCompare(true, state.splitX);
  });

  refs.splitHandle.addEventListener("pointerdown", (e) => {
    draggingSplit = true;
    refs.splitHandle.classList.add("is-dragging");
    refs.splitHandle.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
  });

  refs.splitHandle.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const delta = e.key === "ArrowLeft" ? -0.02 : 0.02;
      state.splitX = clamp(state.splitX + delta, 0.08, 0.92);
      syncSplitUI();
      cb.onSetSplitCompare(true, state.splitX);
    }
  });

  // Bottom 六境卷轴 tour scrubber
  function scrubFromClientX(clientX) {
    const rect = refs.scrollDock.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    const t = ratio * state.totalTime;
    state.tourTime = t;
    syncProgressUI();
    cb.onScrubTour(t);
  }

  refs.scrubber.addEventListener("pointerdown", (e) => {
    draggingScrub = true;
    refs.scrubber.classList.add("is-dragging");
    refs.scrubber.setPointerCapture?.(e.pointerId);
    scrubFromClientX(e.clientX);
    e.preventDefault();
    e.stopPropagation();
  });

  refs.scrubber.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const step = state.totalTime / 30;
      const t = clamp(state.tourTime + (e.key === "ArrowLeft" ? -step : step), 0, state.totalTime);
      state.tourTime = t;
      syncProgressUI();
      cb.onScrubTour(t);
    }
  });

  const onWindowPointerMove = (e) => {
    if (draggingSplit) {
      const vw = Math.max(1, window.innerWidth || 1440);
      state.splitX = clamp(e.clientX / vw, 0.08, 0.92);
      syncSplitUI();
      cb.onSetSplitCompare(true, state.splitX);
    } else if (draggingScrub) {
      scrubFromClientX(e.clientX);
    }
  };

  const onWindowPointerUp = () => {
    if (draggingSplit) {
      draggingSplit = false;
      refs.splitHandle.classList.remove("is-dragging");
    }
    if (draggingScrub) {
      draggingScrub = false;
      refs.scrubber.classList.remove("is-dragging");
    }
  };

  window.addEventListener("pointermove", onWindowPointerMove);
  window.addEventListener("pointerup", onWindowPointerUp);
  window.addEventListener("pointercancel", onWindowPointerUp);

  // Time-of-day presets & continuous slider
  refs.timePresetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.timePreset === "auto") {
        state.timeOverride = null;
        syncTimeUI();
        cb.onSetTimeOfDay(null);
        showToast("时辰光影已恢复随卷自动");
      } else {
        const val = clamp(Number(btn.dataset.timeVal), 0, 1);
        state.timeOverride = val;
        syncTimeUI();
        cb.onSetTimeOfDay(val);
      }
    });
  });

  refs.timeRange.addEventListener("pointerdown", () => { draggingTime = true; });
  refs.timeRange.addEventListener("change", () => { draggingTime = false; });
  refs.timeRange.addEventListener("input", () => {
    const val = clamp(Number(refs.timeRange.value), 0, 1);
    state.timeOverride = val;
    syncTimeUI();
    cb.onSetTimeOfDay(val);
  });

  // Pins toggle in drawer
  refs.pinsSwitch.addEventListener("click", () => {
    state.pinsVisible = !state.pinsVisible;
    syncPinsLayerVisibility();
    cb.onTogglePins(state.pinsVisible);
    showToast(state.pinsVisible ? "已开启地标朱印" : "已隐藏地标朱印");
  });

  // Bridge Lab button in drawer
  refs.drawerBridgeBtn.addEventListener("click", () => {
    setDrawerOpen(false);
    if (bridgeLandmark) {
      openLandmark(bridgeLandmark.id, { toggleIfSame: false, forceBridgeLab: true });
    } else {
      state.bridgeLabActive = true;
      syncBridgeLabVisibility();
      setCardOpen(true);
      cb.onBridgeLabToggle(true);
    }
  });

  // Attribution modal & Reset view in drawer
  refs.aboutBtn.addEventListener("click", () => setModalOpen(true));
  refs.modalClose.addEventListener("click", () => setModalOpen(false));
  refs.modalScrim.addEventListener("click", (e) => {
    if (e.target === refs.modalScrim) setModalOpen(false);
  });

  refs.resetViewBtn.addEventListener("click", () => {
    setDrawerOpen(false);
    cb.onResetView();
    showToast("已复位视角");
  });

  // Bottom 六境卷轴 pills & pre-rendered pins
  refs.landmarkPills.forEach((pill) => {
    pill.addEventListener("click", () => openLandmark(pill.dataset.landmarkId, { toggleIfSame: true }));
  });

  pinMap.forEach((entry, id) => {
    stopCanvasLeak(entry.el);
    entry.el.addEventListener("click", (e) => {
      e.stopPropagation();
      openLandmark(id, { toggleIfSame: true });
    });
  });

  // Landmark Card close
  refs.cardClose.addEventListener("click", () => setCardOpen(false));
  refs.cardScrim.addEventListener("click", () => setCardOpen(false));

  // Embedded Bridge Lab controls
  function ensureBridgeLabEngaged() {
    if (!state.bridgeLabActive) {
      state.bridgeLabActive = true;
      syncBridgeLabVisibility();
      cb.onBridgeLabToggle(true);
    }
  }

  refs.labGaugeBtn.addEventListener("click", () => {
    state.bridgeLabActive = !state.bridgeLabActive;
    syncBridgeLabVisibility();
    cb.onBridgeLabToggle(state.bridgeLabActive);
  });

  refs.labWaterRange.addEventListener("pointerdown", () => { draggingWater = true; });
  refs.labWaterRange.addEventListener("change", () => { draggingWater = false; });
  refs.labWaterRange.addEventListener("input", () => {
    state.deltaWater = clamp(Number(refs.labWaterRange.value), -0.8, 1.0);
    refs.labWaterVal.textContent = formatSignedMeters(state.deltaWater);
    ensureBridgeLabEngaged();
    cb.onBridgeLabParams({ deltaWater: state.deltaWater, mastFoldDeg: state.mastFoldDeg });
  });

  refs.labMastRange.addEventListener("pointerdown", () => { draggingMast = true; });
  refs.labMastRange.addEventListener("change", () => { draggingMast = false; });
  refs.labMastRange.addEventListener("input", () => {
    state.mastFoldDeg = Math.round(clamp(Number(refs.labMastRange.value), 0, 75));
    refs.labMastVal.textContent = `${state.mastFoldDeg}°`;
    ensureBridgeLabEngaged();
    cb.onBridgeLabParams({ deltaWater: state.deltaWater, mastFoldDeg: state.mastFoldDeg });
  });

  refs.labReplayBtn.addEventListener("click", () => {
    ensureBridgeLabEngaged();
    cb.onBridgeLabReplay();
  });

  // Mobile swipe-down to dismiss bottom sheets (Card & Drawer)
  function attachSheetSwipe(sheetEl, scrollEl, onDismiss) {
    let startY = null;
    sheetEl.addEventListener(
      "touchstart",
      (e) => {
        if (window.innerWidth > 640 || (scrollEl && scrollEl.scrollTop > 2)) return;
        const tag = e.target?.tagName;
        if (tag === "INPUT") return;
        startY = e.touches[0].clientY;
      },
      { passive: true }
    );
    sheetEl.addEventListener(
      "touchmove",
      (e) => {
        if (startY == null) return;
        const dy = e.touches[0].clientY - startY;
        if (dy > 0) sheetEl.style.transform = `translateY(${dy}px)`;
      },
      { passive: true }
    );
    sheetEl.addEventListener("touchend", (e) => {
      if (startY == null) return;
      const dy = e.changedTouches[0].clientY - startY;
      sheetEl.style.transform = "";
      startY = null;
      if (dy > 76) onDismiss();
    });
  }
  attachSheetSwipe(refs.card, refs.cardScroll, () => setCardOpen(false));
  attachSheetSwipe(refs.drawer, refs.drawer, () => setDrawerOpen(false));

  // Unobtrusive Escape stack (never intercepts WASD / R walk controls)
  const onKeyDown = (e) => {
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "Escape") {
      if (state.modalOpen) setModalOpen(false);
      else if (state.drawerOpen) setDrawerOpen(false);
      else if (state.cardOpen) setCardOpen(false);
      return;
    }
    if (!state.started || state.modalOpen) return;
    if (e.key === "m" || e.key === "M") {
      state.muted = !state.muted;
      syncMuteUI();
      cb.onToggleMute();
    } else if (e.key === " " && state.mode === "tour" && tag !== "BUTTON") {
      e.preventDefault();
      state.playing = !state.playing;
      syncPlayUI();
      cb.onTogglePlay();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  // Initialize initial visuals
  if (bridgeLandmark) renderLandmarkCard(bridgeLandmark);
  else if (safeLandmarks[0]) renderLandmarkCard(safeLandmarks[0]);
  syncModeUI();
  syncPlayUI();
  syncMuteUI();
  syncSplitUI();
  syncTimeUI();
  syncProgressUI();
  setLoadProgress(0, 22);

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(toastTimer);
    clearTimeout(hideStartTimer);
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", onWindowPointerUp);
    window.removeEventListener("pointercancel", onWindowPointerUp);
    window.removeEventListener("keydown", onKeyDown);
    document.body.classList.remove("bj-ui-mounted");
    root.remove();
  }

  return {
    setLoadProgress,
    setReady,
    hideStart,
    openCard,
    closeCard,
    updateState,
    updateBridgeMetrics,
    updatePins,
    showToast,
    dispose,
  };
}

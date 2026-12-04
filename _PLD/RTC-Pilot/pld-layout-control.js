/**
 * PLD document layout: width + typography (offline, no dependencies).
 */
(function () {
  const WIDTH_MIN = 500;
  const WIDTH_MAX = 1400;
  const WIDTH_STEP = 50;
  const WIDTH_PRESETS = [700, 1000, 1200];

  const FONT_MIN = 12;
  const FONT_MAX = 24;
  const FONT_STEP = 1;
  const FONT_PRESETS = [
    { label: "Small", px: 14 },
    { label: "Normal", px: 16 },
    { label: "Large", px: 18 },
    { label: "XL", px: 20 },
  ];

  const STORAGE_LEGACY_WIDTH = "pld-document-body-width";
  const STORAGE_LAYOUT = "pld-document-layout-settings";

  /** @type {number} */
  let defaultWidth = 1000;
  /** @type {number} */
  let defaultFontPx = 16;
  /** @type {number} */
  let currentWidth = defaultWidth;
  /** @type {number} */
  let currentFontPx = defaultFontPx;

  function detectConfiguredWidth() {
    try {
      for (const sheet of document.styleSheets) {
        let rules;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        if (!rules) continue;
        for (const rule of rules) {
          const text = rule.cssText || "";
          const m = text.match(/calc\((\d+)px\s*-\s*3rem\)/);
          if (m) return parseInt(m[1], 10);
        }
      }
    } catch {
      /* ignore */
    }
    return 1000;
  }

  function detectConfiguredFontPx() {
    const body = document.body;
    if (body) {
      const bodyPx = parseFloat(getComputedStyle(body).fontSize);
      if (Number.isFinite(bodyPx) && bodyPx > 0) {
        return Math.round(bodyPx / 1.05);
      }
    }
    const px = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return Number.isFinite(px) ? Math.round(px) : 16;
  }

  function clampWidth(px) {
    const stepped = Math.round(px / WIDTH_STEP) * WIDTH_STEP;
    const clamped = Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, stepped));
    const viewportCap = Math.max(WIDTH_MIN, document.documentElement.clientWidth - 40);
    return Math.min(clamped, viewportCap);
  }

  function clampFont(px) {
    const stepped = Math.round(px / FONT_STEP) * FONT_STEP;
    return Math.min(FONT_MAX, Math.max(FONT_MIN, stepped));
  }

  function applyWidth(px) {
    currentWidth = clampWidth(px);
    document.documentElement.style.setProperty("--pld-body-width-px", String(currentWidth));
    const el = document.getElementById("pld-layout-width-display");
    const slider = document.getElementById("pld-layout-slider");
    if (el) el.textContent = String(currentWidth);
    if (slider && Number(slider.value) !== currentWidth) slider.value = String(currentWidth);
    dispatchLayoutEvent();
  }

  function applyFont(px) {
    currentFontPx = clampFont(px);
    const root = document.documentElement;
    root.classList.add("pld-layout-typography-on");
    root.style.setProperty("--pld-font-size-px", String(currentFontPx));
    const el = document.getElementById("pld-layout-font-display");
    const slider = document.getElementById("pld-layout-font-slider");
    if (el) el.textContent = String(currentFontPx);
    if (slider && Number(slider.value) !== currentFontPx) slider.value = String(currentFontPx);
    dispatchLayoutEvent();
  }

  function dispatchLayoutEvent() {
    window.dispatchEvent(
      new CustomEvent("pld-layout-width", {
        detail: {
          bodyWidthPx: currentWidth,
          fontSizePx: currentFontPx,
          configuredDefaultWidth: defaultWidth,
          configuredDefaultFontPx: defaultFontPx,
        },
      })
    );
    window.dispatchEvent(new Event("resize"));
  }

  /** @returns {{ width: number | null, fontSize: number | null }} */
  function loadStored() {
    try {
      const raw = localStorage.getItem(STORAGE_LAYOUT);
      if (raw) {
        const o = JSON.parse(raw);
        return {
          width: Number.isFinite(o.width) ? o.width : null,
          fontSize: Number.isFinite(o.fontSize) ? o.fontSize : null,
        };
      }
      const legacy = localStorage.getItem(STORAGE_LEGACY_WIDTH);
      if (legacy != null) {
        const w = parseInt(legacy, 10);
        return { width: Number.isFinite(w) ? w : null, fontSize: null };
      }
    } catch {
      /* ignore */
    }
    return { width: null, fontSize: null };
  }

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_LAYOUT,
        JSON.stringify({ width: currentWidth, fontSize: currentFontPx })
      );
    } catch {
      /* file:// may block */
    }
  }

  function buildYaml() {
    return (
      "format:\n" +
      "  html:\n" +
      `    fontsize: ${currentFontPx}px\n` +
      "    grid:\n" +
      `      body-width: ${currentWidth}px\n`
    );
  }

  function copyLayoutSettings() {
    const yaml = buildYaml();
    const fallback = document.getElementById("pld-layout-yaml-fallback");
    if (fallback) {
      fallback.value = yaml;
      fallback.hidden = false;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(yaml).then(
        () => showCopyStatus("Copied to clipboard"),
        () => showCopyStatus("Select the YAML below and copy manually")
      );
    } else {
      if (fallback) {
        fallback.focus();
        fallback.select();
      }
      showCopyStatus("Select the YAML below and copy manually");
    }
  }

  function showCopyStatus(msg) {
    const el = document.getElementById("pld-layout-copy-status");
    if (el) {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  function buildUi() {
    const anchor =
      document.querySelector("#title-block-header .quarto-title-block") ||
      document.getElementById("title-block-header") ||
      document.querySelector("main.content");

    const root = document.createElement("div");
    root.id = "pld-layout-control";
    root.className = "pld-layout-control";
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Document layout");

    root.innerHTML =
      '<button type="button" class="pld-layout-toggle" aria-expanded="false" aria-controls="pld-layout-panel" title="Document layout">' +
      '<span class="pld-layout-toggle-icon" aria-hidden="true"></span>' +
      '<span class="visually-hidden">Document layout</span>' +
      "</button>" +
      '<div id="pld-layout-panel" class="pld-layout-panel" hidden>' +
      '<p class="pld-layout-heading">Document layout</p>' +
      '<button type="button" id="pld-layout-reset-all" class="pld-layout-reset pld-layout-reset-all">Reset all</button>' +
      '<div class="pld-layout-section">' +
      '<p class="pld-layout-subheading">Content width</p>' +
      '<p class="pld-layout-value"><span id="pld-layout-width-display">1000</span> px</p>' +
      `<input type="range" id="pld-layout-slider" min="${WIDTH_MIN}" max="${WIDTH_MAX}" step="${WIDTH_STEP}" aria-label="Content width" />` +
      '<div class="pld-layout-presets" role="group" aria-label="Width presets">' +
      WIDTH_PRESETS.map((w) => `<button type="button" class="pld-layout-preset" data-width="${w}">${w} px</button>`).join("") +
      '</div><button type="button" id="pld-layout-reset-width" class="pld-layout-reset">Reset width</button>' +
      "</div>" +
      '<div class="pld-layout-section">' +
      '<p class="pld-layout-subheading">Font size</p>' +
      '<p class="pld-layout-value"><span id="pld-layout-font-display">16</span> px</p>' +
      `<input type="range" id="pld-layout-font-slider" min="${FONT_MIN}" max="${FONT_MAX}" step="${FONT_STEP}" aria-label="Font size" />` +
      '<div class="pld-layout-presets" role="group" aria-label="Font size presets">' +
      FONT_PRESETS.map((p) =>
        `<button type="button" class="pld-layout-font-preset" data-font="${p.px}">${p.label}</button>`
      ).join("") +
      '</div><button type="button" id="pld-layout-reset-font" class="pld-layout-reset">Reset font size</button>' +
      "</div>" +
      '<button type="button" id="pld-layout-copy" class="pld-layout-copy">Copy layout settings</button>' +
      '<p id="pld-layout-copy-status" class="pld-layout-copy-status" hidden></p>' +
      '<textarea id="pld-layout-yaml-fallback" class="pld-layout-yaml-fallback" readonly hidden aria-label="Layout YAML"></textarea>' +
      "</div>";

    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(root, anchor.nextSibling);
    } else {
      document.body.appendChild(root);
    }

    const toggle = root.querySelector(".pld-layout-toggle");
    const panel = root.querySelector("#pld-layout-panel");

    toggle.addEventListener("click", () => {
      const open = panel.hasAttribute("hidden");
      if (open) {
        panel.removeAttribute("hidden");
        toggle.setAttribute("aria-expanded", "true");
      } else {
        panel.setAttribute("hidden", "");
        toggle.setAttribute("aria-expanded", "false");
      }
    });

    document.getElementById("pld-layout-slider").addEventListener("input", (ev) => {
      applyWidth(Number(/** @type {HTMLInputElement} */ (ev.target).value));
      persist();
    });

    root.querySelectorAll(".pld-layout-preset").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyWidth(Number(btn.getAttribute("data-width")));
        persist();
      });
    });

    document.getElementById("pld-layout-font-slider").addEventListener("input", (ev) => {
      applyFont(Number(/** @type {HTMLInputElement} */ (ev.target).value));
      persist();
    });

    root.querySelectorAll(".pld-layout-font-preset").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyFont(Number(btn.getAttribute("data-font")));
        persist();
      });
    });

    document.getElementById("pld-layout-reset-width").addEventListener("click", () => {
      applyWidth(defaultWidth);
      persist();
    });

    document.getElementById("pld-layout-reset-font").addEventListener("click", () => {
      applyFont(defaultFontPx);
      persist();
    });

    document.getElementById("pld-layout-reset-all").addEventListener("click", () => {
      applyWidth(defaultWidth);
      applyFont(defaultFontPx);
      try {
        localStorage.removeItem(STORAGE_LAYOUT);
        localStorage.removeItem(STORAGE_LEGACY_WIDTH);
      } catch {
        /* ignore */
      }
      const fb = document.getElementById("pld-layout-yaml-fallback");
      if (fb) fb.hidden = true;
      const st = document.getElementById("pld-layout-copy-status");
      if (st) st.hidden = true;
    });

    document.getElementById("pld-layout-copy").addEventListener("click", copyLayoutSettings);

    document.addEventListener("click", (ev) => {
      if (!root.contains(/** @type {Node} */ (ev.target))) {
        panel.setAttribute("hidden", "");
        toggle.setAttribute("aria-expanded", "false");
      }
    });

    window.addEventListener("resize", () => {
      applyWidth(currentWidth);
    });
  }

  function init() {
    defaultWidth = detectConfiguredWidth();
    defaultFontPx = detectConfiguredFontPx();
    currentWidth = defaultWidth;
    currentFontPx = defaultFontPx;

    const stored = loadStored();
    buildUi();
    applyWidth(stored.width != null ? stored.width : defaultWidth);
    applyFont(stored.fontSize != null ? stored.fontSize : defaultFontPx);
    document.documentElement.classList.add("pld-layout-typography-on");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
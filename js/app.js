/* =========================================================
   SUNWAI v2.0 — Shared UI Utilities & Security Helpers
   Theme toggle (Light/Dark), Accessibility, Debounce,
   WebP Converter, XSS Escaping, Skeletons & Empty States.
   ========================================================= */

// XSS-safe HTML escaping for every dynamic value inserted into markup
function sunwaiEscapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sunwaiSafeUrl(urlStr) {
  if (!urlStr || typeof urlStr !== "string") return "";
  if (urlStr.startsWith("/uploads/") && !urlStr.includes("..")) return urlStr;
  if (urlStr.startsWith("data:image/webp;base64,")) return urlStr;
  try {
    const parsed = new URL(urlStr, window.location.origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.href;
  } catch {}
  return "";
}

// Debounce helper for search inputs (default 280ms)
function sunwaiDebounce(fn, delayMs = 280) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delayMs);
  };
}

// Generate cryptographically random idempotency key for safe retries
function sunwaiIdempotencyKey() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Client-side Canvas WebP converter (resizes to max 1280px, exports WebP q=0.80)
function sunwaiConvertToWebP(file, { maxDim = 1280, quality = 0.8 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      return reject(new Error("Please select a valid image file."));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        let webpUrl = canvas.toDataURL("image/webp", quality);
        let format = "webp";
        if (!webpUrl.startsWith("data:image/webp")) {
          // Graceful fallback if browser lacks WebP encoder
          webpUrl = canvas.toDataURL("image/jpeg", quality);
          format = "jpeg";
        }
        const approxBytes = Math.round((webpUrl.length * 3) / 4);
        resolve({
          dataUrl: webpUrl,
          format,
          width,
          height,
          originalBytes: file.size,
          compressedBytes: approxBytes,
          savedPercent: file.size > 0 ? Math.max(0, Math.round((1 - approxBytes / file.size) * 100)) : 0,
        });
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Persistent Light / Dark Theme Switcher (respects active language!)
function sunwaiApplyTheme(theme) {
  const safe = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", safe);
  localStorage.setItem("sunwai_theme", safe);
  const label = typeof sunwaiT === "function"
    ? (safe === "dark" ? `☀ ${sunwaiT("theme_light")}` : `☾ ${sunwaiT("theme_dark")}`)
    : (safe === "dark" ? "☀ Light" : "☾ Dark");
  document.querySelectorAll(".theme-toggle-btn").forEach(btn => {
    btn.textContent = label;
    btn.setAttribute("aria-label", safe === "dark" ? "Switch to light theme" : "Switch to dark theme");
  });
}

function sunwaiInitTheme() {
  const saved = localStorage.getItem("sunwai_theme");
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  sunwaiApplyTheme(saved || (prefersDark ? "dark" : "light"));

  document.querySelectorAll(".theme-toggle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      sunwaiApplyTheme(next);
    });
  });
}

// Accessibility Controls
function sunwaiInitAccessibility() {
  const hcBtn = document.getElementById("toggle-contrast");
  if (hcBtn) {
    if (localStorage.getItem("sunwai_hc") === "1") {
      document.body.classList.add("high-contrast");
      hcBtn.textContent = typeof sunwaiT === "function" ? sunwaiT("accessibility_normal") : "Normal Contrast";
    }
    hcBtn.addEventListener("click", () => {
      document.body.classList.toggle("high-contrast");
      const active = document.body.classList.contains("high-contrast");
      localStorage.setItem("sunwai_hc", active ? "1" : "0");
      hcBtn.textContent = typeof sunwaiT === "function"
        ? sunwaiT(active ? "accessibility_normal" : "accessibility_high_contrast")
        : (active ? "Normal Contrast" : "High Contrast");
    });
  }

  const setFont = (size) => {
    document.body.classList.remove("font-sm", "font-md", "font-lg");
    document.body.classList.add(`font-${size}`);
    localStorage.setItem("sunwai_fs", size);
  };
  const sm = document.getElementById("font-sm");
  const md = document.getElementById("font-md");
  const lg = document.getElementById("font-lg");
  if (sm) sm.addEventListener("click", () => setFont("sm"));
  if (md) md.addEventListener("click", () => setFont("md"));
  if (lg) lg.addEventListener("click", () => setFont("lg"));
  const savedFs = localStorage.getItem("sunwai_fs");
  if (savedFs) document.body.classList.add(`font-${savedFs}`);
}

// Mobile navigation drawer
function sunwaiInitMobileNav() {
  document.querySelectorAll(".nav-toggle").forEach(btn => {
    btn.addEventListener("click", () => {
      const nav = btn.closest(".site-header")?.querySelector(".main-nav");
      if (nav) {
        const isOpen = nav.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(isOpen));
      }
    });
  });
}

// Global Header Search
function sunwaiInitHeaderSearch() {
  const form = document.getElementById("header-search-form");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("header-search-input");
    const q = input ? input.value.trim() : "";
    if (q) window.location.href = `track.html?search=${encodeURIComponent(q)}`;
  });
}

function sunwaiStatusBadge(status, breach = false, verified = false) {
  let cls = "badge-reported";
  let label = typeof sunwaiT === "function" ? sunwaiT(`status_${status}`) : status;
  if (status === "in_progress") cls = "badge-in-progress";
  else if (status === "resolved" && verified) {
    cls = "badge-resolved";
    label = typeof sunwaiT === "function" ? sunwaiT("status_verified") : "Verified & Closed";
  } else if (status === "resolved") {
    cls = "badge-awaiting";
    label = typeof sunwaiT === "function" ? sunwaiT("status_resolved") : "Awaiting Sign-Off";
  }
  let html = `<span class="badge ${cls}">${sunwaiEscapeHtml(label)}</span>`;
  if (breach) {
    const bLabel = typeof sunwaiT === "function" ? sunwaiT("status_overdue") : "Past Deadline";
    html += ` <span class="badge badge-sla-breach">${sunwaiEscapeHtml(bLabel)}</span>`;
  }
  return html;
}

function sunwaiFormatDate(isoString) {
  if (!isoString) return "N/A";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function sunwaiSkeletonCards(count = 6) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-card" aria-hidden="true">
      <div class="skeleton" style="width:100%; aspect-ratio:16/9;"></div>
      <div class="skeleton sk-title"></div>
      <div class="skeleton sk-line w-60"></div>
      <div class="skeleton sk-line w-80"></div>
    </div>
  `).join("");
}

function sunwaiRenderEmptyState(title, message, actionHtml = "") {
  return `
    <div class="empty-state" style="grid-column:1/-1;">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <h4>${sunwaiEscapeHtml(title)}</h4>
      <p>${sunwaiEscapeHtml(message)}</p>
      ${actionHtml}
    </div>
  `;
}

let _toastTimer = null;
function sunwaiToast(msg, type = "info") {
  let toast = document.getElementById("sunwai-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "sunwai-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.style.background = type === "success" ? "#1F6E52" : type === "error" ? "#A12633" : "#1E262F";
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => toast.classList.remove("show"), 3800);
}

// Early theme application to prevent flash of wrong theme (FOUC)
(function () {
  const saved = localStorage.getItem("sunwai_theme");
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.setAttribute("data-theme", saved || (prefersDark ? "dark" : "light"));
})();

// Scroll-progress ribbon at top of viewport
function sunwaiInitScrollProgress() {
  if (document.getElementById("scroll-progress")) return;
  const bar = document.createElement("div");
  bar.id = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.prepend(bar);
  let ticking = false;
  const update = () => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
    bar.style.width = `${pct.toFixed(1)}%`;
    ticking = false;
  };
  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
}

// Smooth scroll-reveal choreography via IntersectionObserver
function sunwaiInitScrollReveal() {
  const els = document.querySelectorAll(".reveal");
  if (!els.length) return;
  if (!("IntersectionObserver" in window)) {
    els.forEach(el => el.classList.add("visible"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -32px 0px" });
  els.forEach(el => io.observe(el));
}

// Subtle teal cursor-tracking spotlight glow on cards
function sunwaiInitCardSpotlights() {
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return;
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest && e.target.closest(".pillar-card, .kpi-card");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${((e.clientX - rect.left) / rect.width) * 100}%`);
    card.style.setProperty("--my", `${((e.clientY - rect.top) / rect.height) * 100}%`);
  }, { passive: true });
}

// Smooth eased count-up animation for KPI numbers
function sunwaiAnimateNumber(el, target, { suffix = "", decimals = 0, durationMs = 750 } = {}) {
  if (!el || !Number.isFinite(Number(target))) return;
  const end = Number(target);
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    el.textContent = `${decimals ? end.toFixed(decimals) : Math.round(end).toLocaleString()}${suffix}`;
    return;
  }
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
    const val = end * eased;
    el.textContent = `${decimals ? val.toFixed(decimals) : Math.round(val).toLocaleString()}${suffix}`;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Upgrade every header brand-mark <img> into the original Sunwai S-wave civic seal
// Dual-role system: Deep Slate seal (Citizen) vs Regal Burgundy seal (Ward/Staff Desk)
function sunwaiInitInteractiveLogo() {
  const isStaffPage = /admin-dashboard|dispatch|fieldworker|login/i.test(window.location.pathname);
  const sealBg = isStaffPage ? "#6A1F30" : "#182128";
  const sealBorder = isStaffPage ? "#CEB178" : "#B08D50";
  const upperArc = isStaffPage ? "#5AA29D" : "#B84B62";
  const lowerArc = isStaffPage ? "#CEB178" : "#5AA29D";
  const echoArc = isStaffPage ? "#FAF6EE" : "#CEB178";

  const inlineSvg = `
    <svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect class="sw-seal" x="6" y="6" width="116" height="116" rx="26" fill="${sealBg}" stroke="${sealBorder}" stroke-width="2.4"/>
      <rect x="16" y="16" width="96" height="96" rx="18" fill="none" stroke="#FAF6EE" stroke-width="0.9" opacity="0.14"/>
      <path class="sw-echo sw-echo-top" d="M 30 50 A 36 36 0 0 1 64 26" fill="none" stroke="${echoArc}" stroke-width="3.6" stroke-linecap="round"/>
      <path class="sw-echo sw-echo-bot" d="M 98 78 A 36 36 0 0 1 64 102" fill="none" stroke="${echoArc}" stroke-width="3.6" stroke-linecap="round"/>
      <path class="sw-arc sw-arc-top" d="M 86 42 C 74 28, 44 28, 42 47 C 40 60, 56 62, 64 64" fill="none" stroke="${upperArc}" stroke-width="11" stroke-linecap="round"/>
      <path class="sw-arc sw-arc-bot" d="M 42 86 C 54 100, 84 100, 86 81 C 88 68, 72 66, 64 64" fill="none" stroke="${lowerArc}" stroke-width="11" stroke-linecap="round"/>
      <g class="sw-core">
        <circle cx="64" cy="64" r="9.5" fill="${sealBg}" stroke="${sealBorder}" stroke-width="2.6"/>
        <path class="sw-check" d="M 59.5 64.2 L 62.7 67.4 L 69 60.8" fill="none" stroke="#FAF6EE" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>
  `;

  document.querySelectorAll("img.brand-mark").forEach(img => {
    const wrap = document.createElement("span");
    wrap.className = "sunwai-interactive-mark";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = inlineSvg;
    img.replaceWith(wrap);

    const triggerPulse = () => {
      wrap.classList.remove("is-pulsing");
      void wrap.offsetWidth;
      wrap.classList.add("is-pulsing");
    };
    const parentBrand = wrap.closest(".brand");
    if (parentBrand) {
      parentBrand.addEventListener("pointerenter", triggerPulse);
      parentBrand.addEventListener("click", triggerPulse);
    } else {
      wrap.addEventListener("pointerenter", triggerPulse);
      wrap.addEventListener("click", triggerPulse);
    }
  });
}

// Interactive Brand Ad Showcase (3D tilt, click-to-pulse waves, kinetic phrases)
function sunwaiInitBrandAd() {
  const card = document.getElementById("sunwai-brand-ad");
  if (!card) return;
  const svg = card.querySelector(".brand-ad-svg");
  const phraseEl = document.getElementById("ad-phrase");
  const dots = card.querySelectorAll(".brand-ad-dot");
  const phrases = [
    typeof sunwaiT === "function" ? sunwaiT("story_phrase_1") : "You speak. The ward listens.",
    typeof sunwaiT === "function" ? sunwaiT("story_phrase_2") : "Every stage stays on the public record.",
    typeof sunwaiT === "function" ? sunwaiT("story_phrase_3") : "No ticket closes without citizen proof.",
  ];
  document.addEventListener("sunwai:langchange", () => {
    phrases[0] = sunwaiT("story_phrase_1");
    phrases[1] = sunwaiT("story_phrase_2");
    phrases[2] = sunwaiT("story_phrase_3");
    if (phraseEl) phraseEl.textContent = phrases[idx];
  });
  let idx = 0;
  let pulseTimeout = null;

  const firePulse = () => {
    card.classList.remove("pulsing");
    void card.offsetWidth;
    card.classList.add("pulsing");
    clearTimeout(pulseTimeout);
    pulseTimeout = setTimeout(() => card.classList.remove("pulsing"), 1900);
  };

  const setPhrase = (next) => {
    idx = next % phrases.length;
    if (phraseEl) {
      phraseEl.style.animation = "none";
      void phraseEl.offsetWidth;
      phraseEl.textContent = phrases[idx];
      phraseEl.style.animation = "phraseSlide 0.55s var(--ease) both";
    }
    dots.forEach((d, i) => d.classList.toggle("active", i === idx));
  };

  // Gentle cursor parallax tilt on the emblem
  card.addEventListener("pointermove", (e) => {
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return;
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    card.style.setProperty("--ax", `${px * 100}%`);
    card.style.setProperty("--ay", `${py * 100}%`);
    if (svg) {
      svg.style.setProperty("--ry", `${(px - 0.5) * 16}deg`);
      svg.style.setProperty("--rx", `${(0.5 - py) * 14}deg`);
    }
  }, { passive: true });

  card.addEventListener("pointerleave", () => {
    if (svg) {
      svg.style.setProperty("--rx", "0deg");
      svg.style.setProperty("--ry", "0deg");
    }
  });

  // Click anywhere on card (except action link) to send a hearing pulse + advance tagline
  card.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    firePulse();
    setPhrase(idx + 1);
  });

  const pulseBtn = document.getElementById("ad-pulse-btn");
  if (pulseBtn) {
    pulseBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      firePulse();
      setPhrase(idx + 1);
    });
  }

  // Soft auto-cycle when motion is allowed
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced) {
    setTimeout(firePulse, 700);
    setInterval(() => {
      setPhrase(idx + 1);
      firePulse();
    }, 5200);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  sunwaiInitTheme();
  sunwaiInitAccessibility();
  sunwaiInitMobileNav();
  sunwaiInitHeaderSearch();
  sunwaiInitScrollProgress();
  sunwaiInitScrollReveal();
  sunwaiInitCardSpotlights();
  sunwaiInitInteractiveLogo();
  sunwaiInitBrandAd();
});

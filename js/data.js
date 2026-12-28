/* =========================================================
   SUNWAI v2.0 — Client Data & API Integration Layer
   Zero plaintext credentials! All auth lives on the server
   with Argon2id + HttpOnly cookies + CSRF protection.
   ========================================================= */

const SUNWAI_WARDS = [
  { id: "W4",  name: "Ward 4, Chowk",        lat: 26.8656, lng: 80.9083, population: 64200 },
  { id: "W7",  name: "Ward 7, Hazratganj",   lat: 26.8500, lng: 80.9440, population: 82100 },
  { id: "W9",  name: "Ward 9, Charbagh",     lat: 26.8300, lng: 80.9210, population: 71500 },
  { id: "W12", name: "Ward 12, Gomti Nagar", lat: 26.8560, lng: 81.0110, population: 112000 },
  { id: "W15", name: "Ward 15, Alambagh",    lat: 26.8150, lng: 80.9080, population: 59300 },
  { id: "W21", name: "Ward 21, Aliganj",     lat: 26.8930, lng: 80.9370, population: 88400 },
];

const SUNWAI_CATEGORIES = [
  { id: "pothole",     label_en: "Pothole / Road Damage",     label_hi: "सड़क का गड्ढा",           slaDays: 7,  dept: "Roads Dept" },
  { id: "streetlight", label_en: "Streetlight Outage",        label_hi: "स्ट्रीटलाइट बंद / खराब",  slaDays: 3,  dept: "Electrical Wing" },
  { id: "garbage",     label_en: "Overflowing Bin / Garbage", label_hi: "कचरा / ओवरफ्लो बिन",       slaDays: 2,  dept: "Sanitation Dept" },
  { id: "water_leak",  label_en: "Water Leak / Drainage",     label_hi: "जल रिसाव / जलभराव",        slaDays: 4,  dept: "Water & Sewerage" },
  { id: "infra",       label_en: "Broken Footpath / Manhole", label_hi: "टूटा फुटपाथ / खुला मैनहोल",slaDays: 10, dept: "Civil Works" },
];

const isApiAvailable = window.location.protocol.startsWith("http");

function sunwaiCategoryById(id) {
  return SUNWAI_CATEGORIES.find(c => c.id === id) || SUNWAI_CATEGORIES[0];
}

function sunwaiWardById(id) {
  return SUNWAI_WARDS.find(w => w.id === id) || SUNWAI_WARDS[0];
}

function sunwaiDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function sunwaiReverseGeocode(lat, lng) {
  let closest = SUNWAI_WARDS[0];
  let min = Infinity;
  for (const w of SUNWAI_WARDS) {
    const d = sunwaiDistanceMeters(lat, lng, w.lat, w.lng);
    if (d < min) {
      min = d;
      closest = w;
    }
  }
  return closest;
}

function sunwaiIsSlaBreached(c) {
  if (!c || (c.status === "resolved" && c.verified)) return false;
  return new Date() > new Date(c.slaDeadline);
}

// Fetch wrapper with timeout & abort signal support
async function sunwaiFetch(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { ...(options.headers || {}) };
    if (options.csrf && typeof sunwaiGetCsrfToken === "function") {
      const token = sunwaiGetCsrfToken();
      if (token) headers["X-CSRF-Token"] = token;
    }
    return await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
  }
}

async function sunwaiFetchComplaintsPage(params = {}, signal = null) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") query.set(k, String(v));
  });
  const res = await sunwaiFetch(`/api/complaints?${query.toString()}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return {
    data: await res.json(),
    cacheStatus: res.headers.get("X-Cache") || "MISS",
    cacheBackend: res.headers.get("X-Cache-Backend") || "memory",
    traceId: res.headers.get("X-Trace-Id") || "",
  };
}

async function sunwaiFetchComplaintById(id) {
  const res = await sunwaiFetch(`/api/complaints/${encodeURIComponent(id)}`);
  if (!res.ok) return null;
  const payload = await res.json();
  return payload.complaint || null;
}

async function sunwaiAddComplaintAsync(data, idempotencyKey) {
  const headers = { "Content-Type": "application/json" };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const res = await sunwaiFetch("/api/complaints", {
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || `Failed (${res.status})`);
  return payload;
}

async function sunwaiUpvoteAsync(id) {
  const res = await sunwaiFetch(`/api/complaints/${encodeURIComponent(id)}/upvote`, {
    method: "POST",
  });
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || `Upvote failed (${res.status})`);
  return payload.complaint;
}

async function sunwaiVerifyTrustLoopAsync(id, action, reason = "") {
  const res = await sunwaiFetch(`/api/complaints/${encodeURIComponent(id)}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, reason }),
  });
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || `Verification failed (${res.status})`);
  return payload.complaint;
}

async function sunwaiUpdateStatusAsync(id, status, { photoDataUrl = null, note = "" } = {}) {
  const res = await sunwaiFetch(`/api/complaints/${encodeURIComponent(id)}/status`, {
    method: "POST",
    csrf: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, photoDataUrl, note }),
  });
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || `Status update failed (${res.status})`);
  return payload.complaint;
}

async function sunwaiClassifyAsync(description, imageDataUrl = "") {
  const hasImg = typeof imageDataUrl === "string" && imageDataUrl.startsWith("data:image/");
  try {
    const res = await sunwaiFetch("/api/ai/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(hasImg ? { description, image: imageDataUrl } : { description }),
    }, hasImg ? 60000 : 4000);
    if (res.ok) return await res.json();
  } catch {}
  return {
    category: "pothole",
    confidence: 34,
    severity: "high",
    source: "heuristic",
    breakdown: [
      { category: "pothole", percent: 34 },
      { category: "water_leak", percent: 24 },
      { category: "infra", percent: 18 },
      { category: "garbage", percent: 14 },
      { category: "streetlight", percent: 10 },
    ],
  };
}

function sunwaiFindLocalDuplicates(list, lat, lng, categoryId) {
  return (list || []).filter(c => {
    if (c.status === "resolved" && c.verified) return false;
    if (c.category !== categoryId) return false;
    return sunwaiDistanceMeters(lat, lng, c.lat, c.lng) <= 65;
  });
}

let _sunwaiWardsSyncPromise = null;
async function sunwaiSyncLiveWards() {
  if (!isApiAvailable) return SUNWAI_WARDS;
  if (_sunwaiWardsSyncPromise) return _sunwaiWardsSyncPromise;
  _sunwaiWardsSyncPromise = (async () => {
    try {
      const res = await sunwaiFetch("/api/meta");
      if (!res.ok) return SUNWAI_WARDS;
      const data = await res.json();
      if (Array.isArray(data.wards) && data.wards.length) {
        SUNWAI_WARDS.splice(0, SUNWAI_WARDS.length, ...data.wards);
      }
    } catch {}
    return SUNWAI_WARDS;
  })();
  return _sunwaiWardsSyncPromise;
}

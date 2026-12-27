/* =========================================================
   SUNWAI v2.0 — Secure Server-Backed Auth & RBAC Client
   Uses HttpOnly SameSite=Lax cookies + X-CSRF-Token header.
   Zero passwords or secrets ever stored in browser JS!
   ========================================================= */

let _sunwaiCachedUser = null;

function sunwaiReadCookie(name) {
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try { return decodeURIComponent(trimmed.slice(prefix.length)); }
      catch { return trimmed.slice(prefix.length); }
    }
  }
  return "";
}

function sunwaiGetCsrfToken() {
  return (_sunwaiCachedUser && _sunwaiCachedUser.csrfToken) || sunwaiReadCookie("sunwai_csrf");
}

async function sunwaiFetchMe() {
  try {
    const res = await sunwaiFetch("/api/auth/me");
    if (!res.ok) return null;
    const data = await res.json();
    _sunwaiCachedUser = data.authenticated ? data.user : null;
    return _sunwaiCachedUser;
  } catch {
    return null;
  }
}

async function sunwaiLogin(username, password) {
  const res = await sunwaiFetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Sign-in failed.");
  }
  _sunwaiCachedUser = data.user;
  return data.user;
}

async function sunwaiLogout() {
  try {
    await sunwaiFetch("/api/auth/logout", { method: "POST", csrf: true });
  } catch {}
  _sunwaiCachedUser = null;
  window.location.href = "login.html";
}

function sunwaiDashboardUrl(user) {
  if (!user || !user.role) return "login.html";
  if (user.role === "commissioner") return "admin-dashboard.html";
  if (user.role === "ward_admin") return "ward-dashboard.html";
  if (user.role === "field_worker") return "fieldworker.html";
  return "index.html";
}

function sunwaiRoleTitle(role) {
  if (role === "commissioner") return "Municipal Head";
  if (role === "ward_admin") return "Ward Officer";
  if (role === "field_worker") return "Field Crew";
  return role || "Staff";
}

function sunwaiHasRole(user, roles) {
  if (!user || !user.role) return false;
  const hierarchy = {
    citizen: ["citizen"],
    field_worker: ["field_worker"],
    ward_admin: ["ward_admin", "field_worker"],
    commissioner: ["commissioner", "ward_admin", "field_worker"],
  };
  const granted = hierarchy[user.role] || [];
  return roles.some(r => granted.includes(r));
}

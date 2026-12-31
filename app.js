/* NISHLAB LMS v3 — app logic (student, trainer, admin) */
(function () {
"use strict";
var B = window.LMS_BACKEND, DB = B.db;
/* Clean addresses: /courses, /b/<batch>/d/3. The page sets <base>, so links in this file are relative to the site root. */
var ROOT = new URL(".", document.baseURI).href, ROUTES = /^(app|b|c|ansys|certs|profile|courses|batches|people|portfolio|work|quizzes|challenge)(\/|$)/;
function here() { return location.href.split(/[?#]/)[0].slice(ROOT.length).replace(/^app(\.html)?$/, "").replace(/\/+$/, "") || "app"; }
function go(p) { history.pushState(null, "", ROOT + p); route(); }
var CERT_START = 2053; // NLC-2026-2051 and 2052 were issued before the LMS

/* ---------------- helpers ---------------- */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function fmtDate(s) {
  if (!s) return "";
  if (s.toDate) s = s.toDate();
  var d = s instanceof Date ? s : new Date(s + (String(s).length === 10 ? "T00:00:00" : ""));
  if (isNaN(d)) return esc(s);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function toast(t, err) {
  $$(".toast").forEach(function (t) { t.remove(); });
  var el = document.createElement("div"); el.className = "toast" + (err ? " err" : ""); el.textContent = t; el.setAttribute("role", "status");
  document.body.appendChild(el); setTimeout(function () { el.remove(); }, err ? 5200 : 2600);
}
function fail(e) { console.error(e); toast(friendly(e), true); }
function friendly(e) {
  var c = (e && (e.code || e.message)) || "";
  if (/permission/i.test(c)) return "You don't have permission for that. If you think you should, ask the admin.";
  if (/unavailable|network|offline/i.test(c)) return "No connection to the server. Check your internet and try again.";
  return "Something went wrong: " + ((e && e.message) || c);
}
function isUrl(u) { return /^https?:\/\/\S+$/i.test(String(u || "").trim()); }
function pubStu(s) { return { uid: s.uid, name: s.name || "" }; }
function cleanUrl(u) { u = String(u || "").trim(); return u && !/^https?:\/\//i.test(u) ? "https://" + u : u; }
function driveEmbed(u) {
  if (!u) return null;
  var m = String(u).match(/drive\.google\.com\/file\/d\/([\w-]+)/) || String(u).match(/drive\.google\.com\/open\?id=([\w-]+)/) || String(u).match(/[?&]id=([\w-]+)/);
  if (m && /drive\.google\.com/.test(u)) return "https://drive.google.com/file/d/" + m[1] + "/preview";
  var y = String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|live\/))([\w-]{11})/);
  if (y) return "https://www.youtube-nocookie.com/embed/" + y[1];
  return null;
}
function link(u, label, cls) { return isUrl(u) ? '<a class="' + (cls || "btn line sm") + '" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(label) + "</a>" : ""; }
var NLF = window.NLFILES;
var SECTIONS = [["software", "Software and installation"], ["notes", "Notes"], ["exam", "Exams"], ["quiz", "Quizzes"], ["project", "Final project"], ["apdl", "ANSYS APDL assignments"], ["workbench", "ANSYS Workbench"], ["lecture", "Workbench lectures"], ["cfd", "ANSYS CFD"]];
function isChKey(k) { return /^ch\d+$/.test(k || ""); } // weekly challenge model file
function isDayKey(k) { return /^d\d+$/.test(k || ""); }
function keyLabel(k, lmap, rmap) {
  if (k === "capstone") return "Industry capstone";
  if (isChKey(k)) return "Weekly challenge " + k.slice(2);
  if (isDayKey(k)) return "Day " + k.slice(1) + (lmap && lmap[k] ? ": " + lmap[k] : "");
  var id = String(k || "").replace(/^r_/, "");
  return (rmap && rmap[id]) || "Assignment";
}
function isStepName(n) { return /\.(stp|step|igs|iges)$/i.test(n || ""); }
function fileBtns(fileId, docPath, name, size) {
  if (!fileId) return "";
  var a = ' data-dl="' + esc(fileId) + '" data-doc="' + esc(docPath) + '" data-name="' + esc(name || "file") + '"';
  return '<span class="filebar"><span class="chip">' + esc(name || "file") + (size ? ", " + NLF.human(size) : "") + "</span>" +
    (isStepName(name) ? '<button type="button" class="btn line sm"' + a + ' data-mode="3d">View 3D</button>' : "") +
    '<button type="button" class="btn sm"' + a + ">Download</button></span>";
}
async function onFileClick(e) {
  var b = e.target.closest("[data-dl]"); if (!b) return;
  var id = b.getAttribute("data-dl"), doc = b.getAttribute("data-doc"), name = b.getAttribute("data-name");
  if (b.getAttribute("data-mode") === "3d") {
    NLF.view3d(name, async function () { var r = await NLF.download(id, doc, B.auth.getToken); return { buf: await r.blob.arrayBuffer(), name: name }; });
    return;
  }
  var old = b.textContent; b.disabled = true; b.textContent = "Downloading…";
  try { var r = await NLF.download(id, doc, B.auth.getToken); NLF.saveBlob(r.blob, name || r.name); } catch (er) { fail(er); }
  b.disabled = false; b.textContent = old;
}
function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
function byDay(a, b) { return (a.day || 0) - (b.day || 0); }
function byDate(a, b) { return String(a.date || "").localeCompare(String(b.date || "")) || (a.day || 0) - (b.day || 0); }
function chip(text, kind) { return '<span class="chip ' + (kind || "") + '">' + esc(text) + "</span>"; }
function statusChip(s) {
  if (!s) return "";
  if (s.status === "reviewed") return chip(isChKey(s.key) ? (s.grade || 0) + " points" : s.grade ? "Grade " + s.grade : "Reviewed", "ok");
  if (s.status === "redo") return chip("Send again", "bad");
  return chip(ME && ME.role === "student" ? "In review" : "To check", "blue");
}
function spinner() { return '<div class="spinner" role="status" aria-label="Loading"></div>'; }
/* Fire-and-forget notification mail through the Apps Script file service. Never blocks the screen. */
function notifyMail(body) {
  try {
    if (!NLF.enabled()) return;
    B.auth.getToken().then(function (t) { body.action = "notify"; body.token = t; return NLF.api(body); }).catch(function () {});
  } catch (e) {}
}
function verifyUrl(id) { return (ROOT + "verify?id=" + encodeURIComponent(id)); }

/* ---------------- state ---------------- */
var ME = null; // {uid, email, name, role, isApproved, phone}
var view = $("#view");
view.addEventListener("click", onFileClick);

/* ---------------- data ---------------- */
var data = {
  courses: async function () {
    var all = await DB.list("courses");
    return all.filter(function (c) { return c.code; }).sort(function (a, b) { return (a.order || 9) - (b.order || 9); });
  },
  lessons: async function (cid) { return (await DB.list("courses/" + cid + "/lessons")).sort(byDay); },
  assignments: async function (cid) { return (await DB.list("courses/" + cid + "/assignments")).sort(byDay); },
  myBatches: async function () {
    if (ME.role === "admin") return DB.list("batches");
    if (ME.role === "trainer") return DB.list("batches", [["trainerId", "==", ME.uid]]);
    return DB.list("batches", [["studentIds", "array-contains", ME.uid]]);
  },
  sessions: async function (bid) { return (await DB.list("batches/" + bid + "/sessions")).sort(byDate); },
  submissions: async function (bid) {
    if (ME.role === "admin") return DB.list("submissions", [["batchId", "==", bid]]);
    if (ME.role === "trainer") return DB.list("submissions", [["trainerId", "==", ME.uid], ["batchId", "==", bid]]);
    return DB.list("submissions", [["batchId", "==", bid], ["studentId", "==", ME.uid]]);
  },
  progress: async function (bid) {
    if (ME.role === "student") { var p = await DB.get("progress/" + bid + "_" + ME.uid); return p ? [p] : []; }
    if (ME.role === "trainer") return DB.list("progress", [["trainerId", "==", ME.uid], ["batchId", "==", bid]]);
    return DB.list("progress", [["batchId", "==", bid]]);
  },
  certsForBatch: async function (bid) { return ME.role === "admin" ? DB.list("certificates", [["batchId", "==", bid]]) : []; },
  myCerts: async function () { return DB.list("certificates", [["studentId", "==", ME.uid]]); },
  users: async function () { return DB.list("users"); }
};
function attendance(uid, sessions) {
  var held = sessions.filter(function (s) { return (s.date || "") <= today(); });
  var present = held.filter(function (s) { return (s.present || []).indexOf(uid) >= 0; }).length;
  return { held: held.length, present: present, pct: held.length ? pct(present, held.length) : null };
}
function nextSession(sessions) {
  var t = today();
  return sessions.filter(function (s) { return (s.date || "") >= t; }).sort(byDate)[0] || null;
}

/* ---------------- boot ---------------- */
B.auth.onChange(async function (u) {
  if (!u) { location.href = ROOT; return; }
  try {
    var p = await DB.get("users/" + u.uid);
    if (!p) {
      view.innerHTML = '<div class="card" style="max-width:520px"><h2>Profile not found</h2><p class="muted" style="margin-top:8px">Your login works, but there is no LMS profile for ' + esc(u.email) + '. Ask the admin to set it up, or sign out and create the account again.</p></div>';
      showWho({ name: u.email, role: "?" }); return;
    }
    ME = Object.assign({ uid: u.uid, email: u.email }, p);
    if (ME.role === "counsellor") { location.href = "https://crm.nishlabcreations.online/today"; return; }
    showWho(ME);
    if (ME.role === "trainer" && !ME.isApproved) {
      view.innerHTML = '<div class="card" style="max-width:560px"><span class="chip warn">Waiting for approval</span><h2 style="margin-top:12px">Your trainer account is almost ready</h2><p class="muted" style="margin-top:8px">The admin needs to approve trainer accounts before you can see batches. You will have access as soon as that is done. Refresh this page later.</p></div>';
      return;
    }
    buildNav(); route();
    courseMenu();
  } catch (e) { view.innerHTML = '<div class="err-box">' + esc(friendly(e)) + "</div>"; }
});
function showWho(p) {
  $("#who").hidden = false;
  $("#userName").textContent = p.name || p.email || "";
  $("#avatar").textContent = $("#avatar2").textContent = initials(p.name || p.email);
  $("#roleChip").textContent = p.role === "admin" ? "Admin" : p.role === "trainer" ? "Trainer" : "Student";
  $("#signOut").onclick = signOut;
}
function signOut() { B.auth.signOut().then(function () { location.href = ROOT; }); }
function initials(n) { var p = String(n || "?").trim().split(/[\s@.]+/).filter(Boolean); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }
function firstName(n) { var f = String(n || "").trim().split(/\s+/)[0] || ""; return f.charAt(0).toUpperCase() + f.slice(1).toLowerCase(); }
var IC = {
  dash: '<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
  batch: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M8 7h8M8 11h6"/>',
  people: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.2 13.8-1.7 7.7L12 19l5.5 2.5-1.7-7.7"/>',
  user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  work: '<path d="M8 4h8v3H8zM8 5H5v15h14V5h-3M8.5 13l2.500 2.500 4.500-5"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.100.9-1.100 1.800M12 16.800v.1"/>',
  flag: '<path d="M6 21V4h11l-2.500 4L17 12H6"/>',
  box: '<path d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"/>',
  play: '<path d="M4 5h16v14H4zM10 9.200v5.600l5-2.800z"/>',
  video: '<path d="M3 6h12v12H3zM15 10.500l6-3.500v10l-6-3.500"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m5 19 1-4L16 5l3 3L9 18z"/>',
  eye: '<path d="M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z"/><circle cx="12" cy="12" r="2.500"/>',
  link: '<path d="m10 14 4-4M8.500 11.500 6 14a3 3 0 0 0 4.200 4.200l2.500-2.500M15.500 12.500 18 10a3 3 0 0 0-4.200-4.200l-2.500 2.500"/>',
  cam: '<path d="M4 8h4l1.500-2.500h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'
};
function ico(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || "") + "</svg>"; }
/* [address, icon, name, badge, phone bar] */
var NAV = {
  student: [["app", "home", "Home", "", 1], ["work", "work", "My work", "work", 1], ["quizzes", "quiz", "Quizzes", "", 0], ["challenge", "flag", "Weekly challenge", "", 0], ["profile", "user", "Portfolio", "", 1], ["certs", "award", "Certificates", "", 0]],
  trainer: [["app", "home", "Home", "", 1], ["work", "work", "Check work", "work", 1], ["challenge", "flag", "Weekly challenge", "", 1], ["courses", "book", "Course content", "", 1], ["profile", "user", "Profile", "", 0]],
  admin: [["app", "home", "Overview", "", 1], ["batches", "box", "Batches", "", 1], ["work", "work", "Check work", "work", 1], ["people", "people", "People", "people", 1], ["challenge", "flag", "Weekly challenge", "", 0], ["courses", "book", "Courses", "", 0], ["certs", "award", "Certificates", "", 1], ["profile", "user", "Profile", "", 0]]
};
function navLink(n, label) { return '<a href="' + esc(n[0]) + '">' + ico(n[1]) + "<span>" + esc(label || n[2]) + "</span>" + (n[3] ? '<em data-badge="' + n[3] + '" hidden></em>' : "") + "</a>"; }
function buildNav() {
  var N = NAV[ME.role] || NAV.student;
  $("#side").innerHTML = N.map(function (n) { return navLink(n); }).join("");
  var P = N.filter(function (n) { return n[4]; });
  if (ME.role === "student") { P.splice(1, 0, ["courses", "book", "Lessons"]); P.splice(3, 0, ["quizzes", "quiz", "Practice"]); }
  $("#tabbar").innerHTML = P.slice(0, 5).map(function (n) { return navLink(n, n[2] === "Weekly challenge" ? "Challenge" : n[2] === "Course content" ? "Content" : n[2]); }).join("");
}
function setBadge(k, n) { $$('[data-badge="' + k + '"]').forEach(function (e) { e.hidden = !n; e.textContent = n > 99 ? "99+" : n; }); }
function markNav(h) {
  var top = h.split("/")[0], stu = ME.role === "student";
  $$("#side a, #tabbar a").forEach(function (a) {
    var href = a.getAttribute("href"), bar = a.parentNode.id === "tabbar", on;
    if (href.indexOf("b/") === 0) on = h === href || h.indexOf(href + "/") === 0;
    else if (href === "app") on = h === "app";
    else on = top === href || (bar && stu && ((href === "courses" && (top === "b" || top === "c" || top === "ansys")) || (href === "quizzes" && top === "challenge") || (href === "profile" && top === "certs"))) || (!stu && ((href === "batches" && bar && top === "b") || (href === "courses" && (top === "c" || top === "ansys"))));
    a.classList.toggle("on", !!on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.body.classList.remove("menu");
}
window.addEventListener("popstate", function () { if (ME) route(); });
/* old #/ links (bookmarks, sent emails) keep working */
if (/^#\//.test(location.hash)) history.replaceState(null, "", ROOT + (location.hash.slice(2) || "app"));
window.addEventListener("hashchange", function () { if (ME && /^#\//.test(location.hash)) { history.replaceState(null, "", ROOT + (location.hash.slice(2) || "app")); route(); } });
document.addEventListener("click", function (e) {
  if (!ME || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  var a = e.target.closest("a[href]"); if (!a || a.target || a.href.indexOf(ROOT) !== 0) return;
  var p = a.href.slice(ROOT.length); if (!ROUTES.test(p)) return;
  e.preventDefault(); if (p === here()) { window.scrollTo(0, 0); return route(); } go(p);
});
var routeToken = 0;
async function route() {
  var h = here(), parts = h === "app" ? [] : h.split("/").filter(Boolean).map(decodeURIComponent);
  markNav(h);
  var tok = ++routeToken;
  view.innerHTML = spinner(); $("#nextbar").innerHTML = "";
  window.scrollTo(0, 0);
  var r = ME.role, fn;
  try {
    if (!parts.length) fn = r === "admin" ? adminHome : r === "trainer" ? trainerHome : studentHome;
    else if (parts[0] === "b" && parts[1]) {
      if (r === "student") fn = parts[2] === "d" ? function () { return studentDay(parts[1], +parts[3], parts[4]); } : parts[2] === "about" ? function () { return studentAbout(parts[1]); } : parts[2] === "res" ? function () { return studentResources(parts[1]); } : parts[2] === "rec" ? function () { return studentRecordings(parts[1]); } : function () { return studentBatch(parts[1]); };
      else fn = function () { return manageBatch(parts[1], parts[2] || "classes"); };
    }
    else if (parts[0] === "portfolio" && parts[1] && r !== "student") fn = function () { return portfolioOf(parts[1], parts[2]); };
    else if (parts[0] === "ansys" && AP) fn = function () { return ansysRoute(parts); };
    else if (parts[0] === "work") fn = r === "student" ? studentWork : function () { return checkWork(parts[1]); };
    else if (parts[0] === "quizzes") fn = r === "student" ? function () { return studentQuizzes(parts[1]); } : ansysQuizzes;
    else if (parts[0] === "challenge") fn = function () { return r === "student" ? studentChallenge(parts[1], parts[2]) : trainerChallenge(parts[1], parts[2]); };
    else if (parts[0] === "certs") fn = r === "admin" ? adminCerts : studentCerts;
    else if (parts[0] === "profile") fn = r === "student" ? function () { return myPortfolio(parts[1], parts[2]); } : profileView;
    else if (parts[0] === "courses") fn = r === "student" ? studentCourses : coursesView;
    else if (parts[0] === "c" && parts[1]) fn = function () { return r === "student" ? courseOutline(parts[1]) : courseEditor(parts[1]); };
    else if (parts[0] === "batches" && r === "admin") fn = adminBatches;
    else if (parts[0] === "people" && r === "admin") fn = function () { return adminPeople(parts[1] || "students"); };
    else fn = function () { view.innerHTML = '<div class="empty">Page not found. <a href="app">Go to the start</a>.</div>'; };
    var html = await fn();
    if (tok !== routeToken) return;
    if (typeof html === "string") view.innerHTML = html;
    if (fn.after) fn.after();
    setTop(); refreshRail(false);
  } catch (e) {
    if (tok !== routeToken) return;
    view.innerHTML = '<div class="err-box">' + esc(friendly(e)) + '</div><p><a class="btn line sm" href="app">Back</a></p>';
    console.error(e);
  }
}
function setTop() { var h = view.querySelector("h1"); $("#topTitle").textContent = h ? h.textContent : "NISHLAB LMS"; document.title = (h ? h.textContent + " | " : "") + "NISHLAB LMS"; }
function render(html, after) {
  view.innerHTML = html; if (after) after(); setTop();
  var on = view.querySelector(".tabs .on"); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 16; // keep the open tab in sight on phones
}

/* ======================================================================
   DASHBOARD (home screens, right rail, next-class countdown)
   ====================================================================== */
var DASH = null, CD_TIMER = null;

function parseTiming(t) {
  var m = String(t || "").match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?)?/i);
  if (!m) return { h: 19, m: 0, mins: 60, known: false };
  function hr(h, ap) { h = +h; ap = (ap || "").toLowerCase(); if (ap === "pm" && h < 12) h += 12; else if (ap === "am" && h === 12) h = 0; else if (!ap && h < 8) h += 12; return h; }
  var h1 = hr(m[1], m[3] || m[6]), m1 = +(m[2] || 0), mins = 60;
  if (m[4]) { var h2 = hr(m[4], m[6] || m[3]), e = h2 * 60 + +(m[5] || 0) - (h1 * 60 + m1); if (e > 0 && e <= 300) mins = e; }
  return { h: h1, m: m1, mins: mins, known: true };
}
function eventOf(s, x) {
  var t = parseTiming(x.b.timing), d = new Date((s.date || today()) + "T00:00:00");
  d.setHours(t.h, t.m, 0, 0);
  return { s: s, b: x.b, c: x.c, start: d, end: new Date(d.getTime() + t.mins * 60000), mins: t.mins, known: t.known };
}
function hm(d) { return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).replace(" ", " "); }
function durTxt(m) { return m >= 60 ? (m % 60 ? (m / 60).toFixed(1).replace(".0", "") : m / 60) + (m === 60 ? " hour" : " hours") : m + " mins"; }
function tsDate(v) { if (!v) return null; if (v.toDate) return v.toDate(); if (v.seconds) return new Date(v.seconds * 1000); var d = new Date(v); return isNaN(d) ? null : d; }

async function loadDash(force) {
  if (DASH && !force && Date.now() - DASH.t < 60000) return DASH;
  var r = await Promise.all([data.myBatches(), data.courses()]);
  var cmap = {}; r[1].forEach(function (c) { cmap[c.id] = c; });
  var admin = ME.role === "admin", student = ME.role === "student";
  var list = r[0].slice().sort(function (a, b) { return (a.status === "completed") - (b.status === "completed"); }).slice(0, 20);
  var per = await Promise.all(list.map(async function (b) {
    var x = await Promise.all([
      data.sessions(b.id).catch(function () { return []; }),
      admin ? Promise.resolve([]) : data.submissions(b.id).catch(function () { return []; }),
      student ? data.progress(b.id).catch(function () { return []; }) : Promise.resolve([])
    ]);
    return { b: b, c: cmap[b.courseId] || { title: b.courseTitle || "Course", days: 0 }, ses: x[0], subs: x[1], prog: x[2][0] || null };
  }));
  var D = { t: Date.now(), list: per, courses: r[1], cmap: cmap, users: [], certs: [] };
  if (admin) {
    var a = await Promise.all([data.users(), DB.list("certificates"), DB.list("submissions").catch(function () { return []; })]);
    D.users = a[0]; D.certs = a[1];
    per.forEach(function (x) { x.subs = a[2].filter(function (s) { return s.batchId === x.b.id; }); });
  } else if (student) {
    D.certs = await data.myCerts().catch(function () { return []; });
  }
  D.events = [];
  per.forEach(function (x) { x.ses.forEach(function (s) { if (s.date) D.events.push(eventOf(s, x)); }); });
  D.events.sort(function (p, q) { return p.start - q.start; });
  D.tasks = buildTasks(D);
  DASH = D; return D;
}

function buildTasks(D) {
  var T = [], t = today();
  if (ME.role === "student") {
    if (!D.list.length) T.push({ title: "Get added to your batch", tag: "Enrolment", note: "WhatsApp us", href: "https://wa.me/918424099617" });
    D.list.forEach(function (x) {
      var subs = {}; x.subs.forEach(function (s) { subs[s.key] = s; });
      x.subs.filter(function (s) { return s.status === "redo"; }).forEach(function (s) {
        T.push({ title: "Send again: " + (s.key === "capstone" ? "capstone" : isDayKey(s.key) ? "Day " + s.key.slice(1) : isChKey(s.key) ? "weekly challenge" : "assignment"), k: "redo", tag: x.c.title || "Course", note: "Trainer asked", href: "b/" + x.b.id + (s.key === "capstone" ? "" : isDayKey(s.key) ? "/d/" + s.key.slice(1) + "/work" : "/res") });
      });
      var held = x.ses.filter(function (s) { return (s.date || "") <= t; }).slice().reverse();
      var seen = {};
      held.forEach(function (s) {
        var d = +s.day; if (!d || seen[d] || subs["d" + d]) return; seen[d] = 1;
        T.push({ title: "Day " + d + " assignment", tag: x.c.title || "Course", note: s.date === t ? "New" : "To do", k: "todo", href: "b/" + x.b.id + "/d/" + d + "/work" });
      });
    });
  } else {
    if (ME.role === "admin") {
      var pend = D.users.filter(function (u) { return u.role === "trainer" && !u.isApproved; }).length;
      if (pend) T.push({ title: "Approve " + pend + " trainer" + (pend > 1 ? "s" : ""), tag: "People", note: "Waiting", href: "people/trainers" });
      var inAny = {}; D.list.forEach(function (x) { (x.b.studentIds || []).forEach(function (u) { inAny[u] = 1; }); });
      var loose = D.users.filter(function (u) { return u.role === "student" && !inAny[u.id]; }).length;
      if (loose) T.push({ title: loose + " student" + (loose > 1 ? "s" : "") + " not in a batch", tag: "Batches", note: "Add them", href: "people/students" });
      if (!D.courses.length) T.push({ title: "Load the course syllabus", tag: "Courses", note: "One click", href: "courses" });
    }
    D.list.forEach(function (x) {
      if (x.b.status === "completed") return;
      var code = x.b.name;
      var due = x.subs.filter(function (s) { return s.status === "submitted"; }).length;
      if (due) T.push({ title: "Check " + due + " file" + (due > 1 ? "s" : ""), tag: code, note: "", href: "b/" + x.b.id + "/work" });
      var n = (x.b.studentIds || []).length;
      x.ses.filter(function (s) { return (s.date || "") <= t && n && !(s.present || []).length; }).slice(-2).forEach(function (s) {
        T.push({ title: "Mark attendance: day " + s.day, tag: code, note: fmtDate(s.date), href: "b/" + x.b.id + "/classes" });
      });
      if (ME.role === "admin" && !x.b.trainerId) T.push({ title: "Assign a trainer", tag: code, note: "", href: "b/" + x.b.id + "/settings" });
      if (!x.ses.some(function (s) { return (s.date || "") >= t; })) T.push({ title: "Schedule next class", tag: code, note: "", href: "b/" + x.b.id + "/classes" });
    });
  }
  return T;
}

/* ---------- badges, next-class card ---------- */
async function refreshRail(force) {
  try { var D = await loadDash(force); renderRail(D); renderSideCard(D); } catch (e) { console.error(e); }
}
function renderRail(D) {
  setBadge("work", ME.role === "student" ? D.tasks.filter(function (t) { return t.k; }).length : D.list.reduce(function (n, x) { return n + x.subs.filter(function (s) { return s.status === "submitted"; }).length; }, 0));
  if (ME.role === "admin") setBadge("people", D.users.filter(function (u) { return u.role === "trainer" && !u.isApproved; }).length);
}
function renderSideCard(D) {
  var el = $("#sideCard"), now = new Date();
  var nx = D.events.filter(function (e) { return e.end > now; })[0];
  if (CD_TIMER) { clearInterval(CD_TIMER); CD_TIMER = null; }
  el.hidden = false;
  if (!nx) { el.innerHTML = "<p>No upcoming class yet.</p>" + (ME.role !== "student" && D.list[0] ? '<a class="btn sm block" href="b/' + esc(D.list[0].b.id) + '/classes">Add a class</a>' : '<p class="small" style="opacity:.85;margin-top:6px;font-weight:400">You will see a countdown here once it is scheduled.</p>'); return; }
  var meet = nx.s.meetLink || nx.b.meetLink;
  if (!nx.known) {
    el.innerHTML = "<p>Next class: " + esc(nx.c.code || "") + " Day " + esc(nx.s.day) + '</p><p class="small" style="font-weight:400;margin-top:6px;opacity:.9">' + (nx.s.date === today() ? "Today" : nx.start.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })) + (ME.role === "student" ? "" : ". Add a timing like 8 to 10 PM in batch Settings to show a countdown.") + "</p>" + (isUrl(meet) ? '<a class="btn sm block" href="' + esc(meet) + '" target="_blank" rel="noopener">Join class</a>' : "");
    return;
  }
  function draw() {
    var ms = nx.start - new Date();
    if (ms <= 0) { el.innerHTML = "<p>" + esc(nx.c.code || "") + " Day " + esc(nx.s.day) + " is live now</p>" + (isUrl(meet) ? '<a class="btn sm block" href="' + esc(meet) + '" target="_blank" rel="noopener">Join class</a>' : ""); return; }
    var m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    function u(v, l) { var s = String(Math.min(v, 99)).padStart(2, "0"); return '<div class="u"><div><i>' + s[0] + "</i><i>" + s[1] + "</i></div><span>" + l + "</span></div>"; }
    el.innerHTML = "<p>Next class: " + esc(nx.c.code || "") + " Day " + esc(nx.s.day) + "</p>" + '<div class="cd" aria-label="Starts in ' + d + " days " + h + " hours " + mm + ' minutes">' + u(d, "days") + "<b>:</b>" + u(h, "hours") + "<b>:</b>" + u(mm, "min") + "</div>";
  }
  draw(); CD_TIMER = setInterval(draw, 30000);
}

/* ---------- home building blocks ---------- */
function weekBuckets(n) {
  var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  var out = []; for (var i = n - 1; i >= 0; i--) { var s = new Date(d); s.setDate(s.getDate() - i * 7); out.push(s); } return out;
}
function bucketIdx(weeks, dt) { if (!dt) return -1; for (var i = weeks.length - 1; i >= 0; i--) if (dt >= weeks[i]) return (i === weeks.length - 1 || dt < weeks[i + 1]) ? i : -1; return -1; }
function progressChart(D, title) {
  var weeks = weekBuckets(8), A = weeks.map(function () { return 0; }), Bv = A.slice(), now = new Date();
  var student = ME.role === "student";
  D.events.forEach(function (e) {
    if (e.start > now) return;
    if (student && (e.s.present || []).indexOf(ME.uid) < 0) return;
    var i = bucketIdx(weeks, e.start); if (i >= 0) A[i]++;
  });
  D.list.forEach(function (x) { x.subs.forEach(function (s) { var i = bucketIdx(weeks, tsDate(s.submittedAt)); if (i >= 0) Bv[i]++; }); });
  var max = Math.max(4, Math.max.apply(null, A.concat(Bv)));
  var lab = student ? ["Classes attended", "Assignments sent"] : ["Classes held", "Submissions"];
  var total = A.reduce(function (s, v) { return s + v; }, 0) + Bv.reduce(function (s, v) { return s + v; }, 0);
  var bar = function (v, k) { return '<i class="' + k + '" style="height:' + (v / max * 100).toFixed(1) + '%">' + (v ? "<b>" + v + "</b>" : "") + "</i>"; };
  return '<section class="panel"><div class="panel-h"><h2>' + esc(title) + '<small>last 8 weeks</small></h2><div class="legend"><span><i class="a"></i>' + lab[0] + '</span><span><i class="b"></i>' + lab[1] + "</span></div></div>" +
    '<div class="weeks" role="img" aria-label="' + esc(lab[0] + ": " + A.join(", ") + ". " + lab[1] + ": " + Bv.join(", ")) + '">' +
    weeks.map(function (w, i) { return '<div><div class="cols">' + bar(A[i], "a") + bar(Bv[i], "b") + "</div><span>" + w.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + "</span></div>"; }).join("") + "</div>" +
    (total ? "" : '<p class="small muted" style="margin-top:6px">Your chart fills up as classes are held and work is submitted.</p>') + "</section>";
}
/* ---------- home building blocks ---------- */
function head(title, sub, right) { return '<div class="page-head"><div><h1>' + title + "</h1>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" + (right || "") + "</div>"; }
function sec(title, body, more) { return '<section class="sec"><div class="sec-h"><h2>' + title + "</h2>" + (more || "") + "</div>" + body + "</section>"; }
function rows(a, none) { return '<div class="list">' + (a.length ? a.join("") : '<p class="none">' + none + "</p>") + "</div>"; }
function dot(k) {
  if (k === "done") return '<svg class="dot" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="var(--ok)"/><path d="M4.600 8.300l2.300 2.300 4.500-4.800" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var c = { now: "var(--hot)", bad: "var(--bad)", blue: "var(--blue)" }[k];
  return '<svg class="dot" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="' + (c || "var(--edge)") + '" stroke-width="1.600"/>' + (c ? '<path d="M8 8V4a4 4 0 0 1 0 8z" fill="' + c + '"/>' : "") + "</svg>";
}
function item(href, icon, title, sub, end) { var ext = /^https?:/.test(href); return '<a class="item" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" + (icon || "") + '<span class="grow"><b>' + esc(title) + "</b>" + (sub ? '<br><span class="muted small">' + esc(sub) + "</span>" : "") + '</span><span class="end">' + (end || "") + "</span></a>"; }
function av(n) { return '<span class="avatar sm" aria-hidden="true">' + esc(initials(n)) + "</span>"; }
function pbar(p) { return '<div class="bar" role="img" aria-label="' + p + ' percent"><i style="width:' + p + '%"></i></div>'; }
function shortDate(s) { return s ? new Date(s + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""; }
function plain(t) { return String(t || "").replace(/^(APDL|Workbench|CFD|Capstone): /, "").replace(/^./, function (c) { return c.toUpperCase(); }); }
function hello(sub) { return head("Hi, " + (esc(firstName(ME.name)) || "there"), sub || new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })); }
/* The next class. The plot on the right is a cantilever with its bending stress, computed below. */
function nextCard(when, title, sub, btns) { return '<section class="nextc"><div><p class="when">' + when + "</p><h2>" + title + "</h2><p class=\"muted\">" + sub + '</p><div class="row">' + btns + '</div></div><div class="pic">' + beamPlot() + "</div></section>"; }
function beamPlot() {
  var R = [[43, 83, 190], [52, 160, 200], [84, 178, 106], [240, 200, 60], [226, 88, 34]], q = "", nx = 26, ny = 6;
  function hue(v) { var p = Math.max(0, Math.min(.999, v)) * 4, i = p | 0, f = p - i; return "rgb(" + R[i].map(function (c, k) { return Math.round(c + (R[i + 1][k] - c) * f); }) + ")"; }
  function P(u, v) { var w = 46 * u * u * (3 - u) / 2, sl = 46 * (6 * u - 3 * u * u) / 620; return (48 + 310 * u + (v - .5) * 36 * -sl).toFixed(1) + "," + (58 + w + (v - .5) * 36).toFixed(1); }
  for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++) q += '<path d="M' + P(i / nx, j / ny) + "L" + P((i + 1) / nx, j / ny) + "L" + P((i + 1) / nx, (j + 1) / ny) + "L" + P(i / nx, (j + 1) / ny) + 'Z" fill="' + hue((1 - (i + .5) / nx) * Math.abs(2 * (j + .5) / ny - 1)) + '"/>';
  var h = ""; for (var k = 0; k < 6; k++) h += '<path d="M45 ' + (32 + k * 10) + 'l-9 8" stroke="#1b1c20" stroke-width="1.200"/>';
  return '<svg viewBox="0 12 400 134" aria-hidden="true"><g stroke="#fff" stroke-opacity=".45" stroke-width=".6">' + q + '</g><path d="M46 28V88" stroke="#1b1c20" stroke-width="3"/>' + h + "</svg>";
}
function taskRows(T) { return T.map(function (k) { return item(k.href, dot(k.k === "redo" ? "bad" : ""), k.title, k.tag, k.k === "redo" ? chip("Send again", "bad") : k.note ? chip(k.note, "") : ""); }); }
function doneOf(x) { return x.prog ? (x.prog.completedDays || []).length : 0; }
function heldDays(ses) { var m = {}; ses.forEach(function (s) { if ((s.date || "") <= today() && +s.day) m[s.day] = 1; }); return m; }
function curOf(D) { return D.list.filter(function (x) { return x.b.status !== "completed"; })[0] || D.list[0]; }
function batchRow(x) {
  var held = Object.keys(heldDays(x.ses)).length, due = x.subs.filter(function (s) { return s.status === "submitted"; }).length, n = (x.b.studentIds || []).length;
  return item("b/" + x.b.id, code(x.c), x.b.name, (x.b.trainerName || "No trainer") + ", " + n + (n === 1 ? " student" : " students") + ", " + held + " of " + (x.c.days || 0) + " days held", due ? chip(due + " to check", "hot") : x.b.trainerId ? "" : chip("Needs a trainer", "bad"));
}
function code(c) { return '<span class="ccode" aria-hidden="true">' + esc(String((c && c.code) || "?").slice(0, 2)) + "</span>"; }

/* ---------- the three home screens ---------- */
async function studentHome() {
  var D = await loadDash(true), cur = curOf(D), now = new Date(), nx = D.events.filter(function (e) { return e.end > now; })[0], h = hello(), S = null;
  if (!cur) return render(h + nextCard("Welcome", "Your course is not added yet", "Once your fee is confirmed, the admin adds you to your batch and your course appears here.", '<a class="btn" href="https://wa.me/918424099617" target="_blank" rel="noopener">WhatsApp us</a>') + (D.certs.length ? '<p><a class="hot" href="certs">My certificates</a></p>' : ""));
  try { S = await loadStudentBatch(cur.b.id); } catch (e) { console.error(e); }
  if (nx) {
    var meet = nx.s.meetLink || nx.b.meetLink, isToday = nx.s.date === today();
    h += nextCard(isToday ? "Class today" : "Next class, " + nx.start.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }), esc(plain(nx.s.topic) || "Day " + nx.s.day), esc(nx.c.title || "") + ", day " + esc(nx.s.day) + (nx.c.days ? " of " + nx.c.days : "") + (nx.b.trainerName ? ", with " + esc(nx.b.trainerName) : ""),
      (isUrl(meet) ? '<a class="btn" href="' + esc(meet) + '" target="_blank" rel="noopener">' + ico("video") + "Join class</a>" : "") + '<a class="btn line" href="b/' + esc(nx.b.id) + "/d/" + esc(nx.s.day) + '">Open day ' + esc(nx.s.day) + "</a>");
  } else {
    var dn = cur.prog ? (cur.prog.completedDays || []) : [], nd = 1; while (dn.indexOf(nd) >= 0) nd++; nd = Math.min(nd, cur.c.days || nd);
    h += nextCard("Continue", "Day " + nd, esc(cur.c.title) + ". The next class is not scheduled yet.", '<a class="btn" href="b/' + esc(cur.b.id) + "/d/" + nd + '">Continue day ' + nd + "</a>");
  }
  var T = taskRows(D.tasks.slice(0, 4));
  if (S) quizDue(S).slice(-2).forEach(function (q) { T.push(item("b/" + cur.b.id + "/d/" + q.day + "/quiz", dot(""), "Quiz: " + q.q.title, "Day " + q.day + ", " + q.q.qs.length + " questions", chip("To do", ""))); });
  var ch = S && chalNow(S), left = "", right = "";
  left += sec("To do", rows(T, "Nothing pending. Well done."), '<a href="work">All work</a>');
  if (ch) { var me = myChal(S, ch.w); left += sec("Weekly challenge", rows([item("challenge/" + cur.b.id + "/" + ch.w, dot(me.ok ? "done" : "now"), ch.title, "Week " + ch.w, me.ok ? chip(chPoints(S.prog, S.subs, ch) + " points", "ok") : chip("100 points", "hot"))])); }
  var up = D.events.filter(function (e) { return e.start > now && e !== nx; }).slice(0, 3);
  if (up.length) left += sec("Next classes", rows(up.map(function (e) { return item("b/" + e.b.id + "/d/" + e.s.day, "", plain(e.s.topic) || "Day " + e.s.day, (e.c.title || "") + ", day " + e.s.day, shortDate(e.s.date)); })), '<a href="b/' + esc(cur.b.id) + '">All lessons</a>');
  right += sec("My courses", '<div class="card mini">' + D.list.map(function (x) { var p = pct(doneOf(x), x.c.days || 0), a = attendance(ME.uid, x.ses); return '<a href="b/' + esc(x.b.id) + '"><span class="row nowrap">' + code(x.c) + '<span class="grow"><b>' + esc(x.c.title) + '</b><br><span class="muted small">' + doneOf(x) + " of " + (x.c.days || 0) + " days done" + (a.pct == null ? "" : ", " + a.pct + "% attendance") + "</span></span></span>" + pbar(p) + "</a>"; }).join("") + "</div>");
  var fb = []; D.list.forEach(function (x) { x.subs.forEach(function (s) { if (s.feedback) fb.push([s, x]); }); });
  fb.sort(function (a, b) { return (tsDate(b[0].reviewedAt) || 0) - (tsDate(a[0].reviewedAt) || 0); });
  if (fb.length) right += sec("Latest feedback", rows(fb.slice(0, 3).map(function (f) { return item("b/" + f[1].b.id + (isDayKey(f[0].key) ? "/d/" + f[0].key.slice(1) + "/work" : ""), "", keyLabel(f[0].key), f[0].feedback, f[0].grade && !isChKey(f[0].key) ? "<b>" + esc(f[0].grade) + "</b>" : ""); })));
  if (D.certs.length) right += sec("Certificates", rows(D.certs.map(function (c) { return item("certs", dot("done"), c.courseTitle, c.id); })));
  return render(h + '<div class="two"><div class="col">' + left + '</div><div class="col">' + right + "</div></div>" + progressChart(D, "Your progress"));
}

async function trainerHome() {
  var D = await loadDash(true), now = new Date(), nx = D.events.filter(function (e) { return e.end > now; })[0], run = D.list.filter(function (x) { return x.b.status !== "completed"; });
  var h = hello(run.length + (run.length === 1 ? " batch" : " batches") + " running");
  if (!D.list.length) return render(h + '<div class="empty">No batch is assigned to you yet. The admin assigns trainers to batches.</div>');
  if (nx) {
    var meet = nx.s.meetLink || nx.b.meetLink;
    h += nextCard((nx.s.date === today() ? "Today" : nx.start.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })) + (nx.known ? " at " + hm(nx.start) : ""), esc(plain(nx.s.topic) || "Day " + nx.s.day), esc(nx.b.name) + ", day " + esc(nx.s.day) + (nx.c.days ? " of " + nx.c.days : ""),
      (isUrl(meet) ? '<a class="btn" href="' + esc(meet) + '" target="_blank" rel="noopener">' + ico("video") + "Start class</a>" : "") + '<a class="btn line" href="b/' + esc(nx.b.id) + '/attendance">Mark attendance</a><a class="btn line" href="b/' + esc(nx.b.id) + '/classes">Class checklist</a>');
  } else h += nextCard("No class planned", "Add the next class", "Students see it on their home page as soon as you add it.", '<a class="btn" href="b/' + esc(curOf(D).b.id) + '/classes">Add a class</a>');
  var due = dueWork(D), other = D.tasks.filter(function (t) { return !/^Check /.test(t.title); });
  return render(h + '<div class="two"><div class="col">' + sec("Work to check", rows(due.slice(0, 6).map(dueRow), "All work is checked."), due.length ? '<a href="work">Check all</a>' : "") + (other.length ? sec("To do", rows(taskRows(other.slice(0, 6)))) : "") + '</div><div class="col">' + sec("My batches", rows(D.list.map(batchRow))) + behind(D) + "</div></div>" + progressChart(D, "Batch activity"));
}
function dueWork(D) {
  var o = []; D.list.forEach(function (x) { x.subs.forEach(function (s) { if (s.status === "submitted") o.push([s, x]); }); });
  return o.sort(function (a, b) { return (tsDate(a[0].submittedAt) || 0) - (tsDate(b[0].submittedAt) || 0); });
}
function dueRow(w) { return item("work/" + encodeURIComponent(w[0].id), av(w[0].studentName), w[0].studentName, keyLabel(w[0].key) + ", " + (w[1].c.code || w[1].b.name), w[0].submittedAt ? esc(fmtDate(w[0].submittedAt)).replace(/ \d{4}$/, "") : ""); }
function behind(D) {
  var o = []; D.list.forEach(function (x) { if (x.b.status !== "completed") (x.b.students || []).forEach(function (s) { var a = attendance(s.uid, x.ses); if (a.held > 1 && a.pct < 75) o.push(item("b/" + x.b.id + "/students", av(s.name), s.name, x.b.name, chip(a.pct + "% attendance", "bad"))); }); });
  return o.length ? sec("Students falling behind", rows(o.slice(0, 6))) : "";
}
async function adminHome() {
  var D = await loadDash(true), st = D.users.filter(function (u) { return u.role === "student"; }).length, tr = D.users.filter(function (u) { return u.role === "trainer" && u.isApproved; }).length;
  var run = D.list.filter(function (x) { return x.b.status !== "completed"; });
  function fig(href, n, t) { return '<a href="' + href + '"><b>' + n + "</b><span>" + t + "</span></a>"; }
  return render(head("Overview", "", '<a class="btn" href="batches">' + ico("plus") + "New batch</a>") + '<div class="figs">' + fig("batches", run.length, "Running batches") + fig("people/students", st, "Students") + fig("people/trainers", tr, "Trainers") + fig("certs", D.certs.length, "Certificates issued") + "</div>" +
    '<div class="two"><div class="col">' + sec("Needs you", rows(taskRows(D.tasks.slice(0, 8)), "Nothing is waiting for you.")) + sec("Running batches", rows(run.map(batchRow), 'No running batch. <a href="batches">Create one</a>.'), '<a href="batches">All batches</a>') + '</div><div class="col">' + sec("Upcoming classes", rows(D.events.filter(function (e) { return e.end > new Date(); }).slice(0, 5).map(function (e) { return item("b/" + e.b.id + "/classes", "", plain(e.s.topic) || "Day " + e.s.day, e.b.name + ", day " + e.s.day, shortDate(e.s.date)); }), "No class is planned.")) + behind(D) + "</div></div>" + progressChart(D, "Institute activity"));
}

/* ---------- check work: every waiting file of all batches in one place ---------- */
async function checkWork(id) {
  var D = await loadDash(true), W = dueWork(D), pick = W.filter(function (w) { return w[0].id === id; })[0] || W[0];
  if (!pick) return render(head("Check work", "") + '<div class="empty">All work is checked. Older work is inside each batch, under Submissions.</div>');
  var s = pick[0], x = pick[1], a = isDayKey(s.key) ? await DB.get("courses/" + x.b.courseId + "/assignments/" + s.key).catch(function () { return null; }) : null;
  render(head("Check work", W.length + " waiting") + '<div class="split' + (id ? " open" : "") + '"><div class="l">' + W.map(function (w) { return dueRow(w).replace('class="item"', 'class="item' + (w === pick ? " cur" : "") + '"'); }).join("") + '</div><div class="r"><a class="btn line sm only-m" href="work">All work</a>' + subForm(s, keyLabel(s.key) + ", " + x.b.name) +
    (a && a.instructions ? '<details class="edit"><summary><span class="t">' + esc(a.title) + '</span></summary><div class="body"><p style="white-space:pre-line">' + esc(a.instructions) + "</p></div></details>" : "") + "</div></div>", function () { bindSubForms(function () { DASH = null; go("work"); }); });
}
/* ======================================================================
   STUDENT
   ====================================================================== */
async function loadStudentBatch(bid) {
  var b = await DB.get("batches/" + bid);
  if (!b) throw new Error("This batch was not found or you are not in it.");
  var r = await Promise.all([DB.get("courses/" + b.courseId), data.lessons(b.courseId), data.assignments(b.courseId), data.sessions(bid), data.submissions(bid), data.progress(bid), data.myCerts().catch(function () { return []; }), DB.list("courses/" + b.courseId + "/resources").catch(function () { return []; }), DB.list("batches/" + bid + "/recordings").catch(function () { return []; })]);
  var subs = {}; r[4].forEach(function (s) { subs[s.key] = s; });
  return { b: b, c: r[0] || { title: b.courseTitle, days: 0 }, lessons: r[1].length ? r[1] : Array.from({ length: (r[0] && r[0].days) || 0 }, function (_, i) { return { day: i + 1, title: "Day " + (i + 1) }; }), asg: r[2], ses: r[3], subs: subs, prog: r[5][0] || null, cert: r[6].filter(function (x) { return x.batchId === bid; })[0], res: r[7], recs: r[8] };
}
async function saveProgress(b, days) {
  await DB.set("progress/" + b.id + "_" + ME.uid, { batchId: b.id, studentId: ME.uid, trainerId: b.trainerId || "", completedDays: days, updatedAt: DB.now() }, true);
}
async function submitWork(b, key, linkV, note, file) {
  linkV = String(linkV || "").trim(); if (linkV) linkV = cleanUrl(linkV);
  if (!file && !isUrl(linkV)) { toast("Attach a file or paste a Google Drive link.", true); return false; }
  if (linkV && !isUrl(linkV)) { toast("That link doesn't look right.", true); return false; }
  var f = {};
  if (file) {
    if (!NLF.enabled()) { toast("File upload is not switched on yet. Paste a Drive link for now.", true); return false; }
    var bad = NLF.check(file); if (bad) { toast(bad, true); return false; }
    toast("Uploading " + file.name + "…");
    f = await NLF.upload(file, B.auth.getToken, ME.uid);
  }
  var id = b.id + "_" + key + "_" + ME.uid;
  await DB.set("submissions/" + id, {
    batchId: b.id, courseId: b.courseId, key: key, studentId: ME.uid, studentName: ME.name || ME.email,
    trainerId: b.trainerId || "", link: linkV, fileId: f.fileId || "", fileName: f.fileName || "", fileSize: f.fileSize || 0,
    note: note || "", status: "submitted", submittedAt: DB.now()
  }, true);
  toast("Submitted. Your trainer will review it.");
  return true;
}

/* ---------- quizzes: ANSYS ones come from ansys-days.js and practice.js, a trainer can write one for any day ---------- */
var OWN_SECTIONS = ["dayquiz", "challenge", "board"]; // our own records in courses/<id>/resources, never listed as resources
function quizMap(cid, res) {
  var m = {};
  if (cid === "ansys" && AP) quizIds().forEach(function (id, i) { var Q = AP.quiz[id]; m[i + 1] = { title: Q.title, src: Q.src, qs: Q.qs.map(function (q) { return { q: q[0], o: q[1], a: q[2], why: q[3] }; }) }; });
  res.forEach(function (x) { if (x.section === "dayquiz" && (x.qs || []).length) m[x.day] = { title: x.title, qs: x.qs }; });
  return m;
}
function myQuiz(S, n) { return (S.prog && S.prog.quiz && S.prog.quiz["d" + n]) || null; }
function dayOpen(S, n) { var h = heldDays(S.ses); return h[n] || !S.ses.length || S.b.status === "completed" || ((S.prog && S.prog.completedDays) || []).indexOf(n) >= 0 || Object.keys(h).some(function (d) { return +d > n; }); }
function quizDue(S) { var m = quizMap(S.b.courseId, S.res); return Object.keys(m).map(Number).filter(function (n) { return heldDays(S.ses)[n] && !myQuiz(S, n); }).map(function (n) { return { day: n, q: m[n] }; }); }
function quizAvg(prog) { var q = (prog && prog.quiz) || {}, r = 0, t = 0; Object.keys(q).forEach(function (k) { r += q[k].s || 0; t += q[k].n || 0; }); return t ? pct(r, t) : null; }
/* adds to the student's own progress record; everything already in it stays */
function saveMore(b, more) { return DB.set("progress/" + b.id + "_" + ME.uid, Object.assign({ batchId: b.id, studentId: ME.uid, trainerId: b.trainerId || "", updatedAt: DB.now() }, more), true); }

function quizHtml(Q, done, tried) {
  return '<form id="qz">' + (done ? '<p class="score"><b>' + done.s + " of " + done.n + "</b> right</p>" : '<p class="muted">' + Q.qs.length + " questions. Pick one answer for each.</p>") + Q.qs.map(function (q, i) {
    return '<fieldset class="q"><legend>' + (i + 1) + ". " + esc(q.q) + "</legend>" + q.o.map(function (o, j) {
      var mine = done && done.a && done.a[i] === j;
      return '<label class="opt' + (done ? (j === q.a ? " right" : mine ? " wrong" : "") : "") + '"><input type="radio" name="q' + i + '" value="' + j + '"' + (mine ? " checked" : "") + (done ? " disabled" : "") + "><span>" + esc(o) + "</span></label>";
    }).join("") + (done && q.why ? '<p class="muted small">' + esc(q.why) + "</p>" : "") + "</fieldset>";
  }).join("") + (done && Q.src ? '<p class="small">Read more: <a class="hot" href="' + esc(Q.src[1]) + '" target="_blank" rel="noopener">' + esc(Q.src[0]) + "</a></p>" : "") + (done ? '<p style="margin-top:14px"><button class="btn line" type="button" id="qAgain">Try again</button></p>' : '<button class="btn" type="submit" id="qGo" style="margin-top:16px">Check my answers</button>') + "</form>";
}

/* ---------- student: course pages ---------- */
function courseHead(b, c, sub, right) { return head(esc(c.title || b.courseTitle || "Course"), sub, right); }
function courseTabs(bid, on) { return '<nav class="tabs" aria-label="Course sections">' + [["", "Lessons"], ["rec", "Recordings"], ["res", "Resources"], ["about", "About"]].map(function (t) { return '<a href="b/' + esc(bid) + (t[0] ? "/" + t[0] : "") + '" class="' + (t[0] === on ? "on" : "") + '">' + t[1] + "</a>"; }).join("") + "</nav>"; }
async function studentCourses() {
  var D = await loadDash(false); if (D.list.length === 1) { history.replaceState(null, "", ROOT + "b/" + D.list[0].b.id); return route(); }
  return render(head("Lessons", "") + rows(D.list.map(function (x) { return item("b/" + x.b.id, code(x.c), x.c.title, doneOf(x) + " of " + (x.c.days || 0) + " days done", ""); }), "No course has been allotted to you yet. The admin adds you to a batch."));
}
async function studentBatch(bid) {
  var S = await loadStudentBatch(bid), b = S.b, c = S.c, done = (S.prog && S.prog.completedDays) || [], att = attendance(ME.uid, S.ses), nx = nextSession(S.ses), held = heldDays(S.ses), quiz = quizMap(b.courseId, S.res), cap = S.subs.capstone;
  var nd = S.lessons.map(function (l) { return l.day; }).filter(function (n) { return done.indexOf(n) < 0; })[0], meet = (nx && nx.meetLink) || b.meetLink, mod = "", p = pct(done.length, S.lessons.length);
  var html = courseHead(b, c, done.length + " of " + S.lessons.length + " days done" + (att.pct == null ? "" : ", " + att.pct + "% attendance (" + att.present + " of " + att.held + " classes)") + (b.trainerName ? ", with " + esc(b.trainerName) : ""), (isUrl(meet) ? '<a class="btn line" href="' + esc(meet) + '" target="_blank" rel="noopener">' + ico("video") + "Join class</a>" : "") + (nd ? '<a class="btn" href="b/' + esc(bid) + "/d/" + nd + '">Continue day ' + nd + "</a>" : "")) +
    '<div style="margin:-8px 0 18px">' + pbar(p) + "</div>" + courseTabs(bid, "") +
    (S.cert ? '<div class="card next" style="margin-bottom:18px"><div><h3>Your certificate is ready</h3><p class="muted small">' + esc(S.cert.id) + ", issued " + fmtDate(S.cert.issuedOn || S.cert.issuedAt) + '</p></div><a class="btn sm" href="' + esc(verifyUrl(S.cert.id)) + '" target="_blank" rel="noopener">Open certificate page</a></div>' : "") +
    '<div class="list">' + S.lessons.map(function (l) {
      var sub = S.subs["d" + l.day], sess = S.ses.filter(function (s) { return +s.day === +l.day; })[0], isDone = done.indexOf(l.day) >= 0, m = b.courseId === "ansys" && aFits(l) ? aDay(l.day).mod : "", g = m && m !== mod ? '<div class="grp">' + esc(mod = m) + "</div>" : "", end = "";
      if (sess && sess.date === today()) end = chip("Today", "hot"); else if (sub) end = statusChip(sub); else if (held[l.day] && !isDone) end = chip("Pending", "warn"); else if (sess && !held[l.day]) end = shortDate(sess.date);
      return g + '<a class="item" href="b/' + esc(bid) + "/d/" + l.day + '">' + dot(isDone ? "done" : held[l.day] ? "now" : "") + '<span class="dayn">' + l.day + '</span><span class="grow"><b>' + esc(plain(l.title)) + '</b></span><span class="end">' + (myQuiz(S, l.day) ? '<span class="muted small hide-m">Quiz ' + myQuiz(S, l.day).s + "/" + myQuiz(S, l.day).n + "</span>" : "") + end + "</span></a>";
    }).join("") + "</div>" +
    sec("Final project", '<div class="card"><p>' + esc(c.capstone || "Your trainer will share the project brief.") + "</p>" + (b.courseId === "ansys" && AP ? '<p style="margin-top:8px"><a class="hot" href="ansys/project">Read the full project brief</a></p>' : "") + workBox(cap, "capstone") + "</div>");
  render(html, function () { bindWork(b, "capstone"); });
}
async function studentAbout(bid) {
  var b = await DB.get("batches/" + bid); if (!b) throw new Error("This batch was not found or you are not in it.");
  var c = (await DB.get("courses/" + b.courseId)) || { title: b.courseTitle };
  return render(courseHead(b, c, (c.days || 0) + " days" + (c.hours ? ", " + c.hours + " hours" : "")) + courseTabs(bid, "about") + '<div class="doc">' + (c.summary ? "<p>" + esc(c.summary) + "</p>" : "") + (c.learn && c.learn.length ? "<h2>What you learn</h2><ol>" + c.learn.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>" : "") + (c.tools ? "<h2>Software</h2><p>" + esc(c.tools) + "</p>" : "") + (c.capstone ? "<h2>Final project</h2><p>" + esc(c.capstone) + "</p>" : "") + (b.courseId === "ansys" && AP ? '<p><a class="btn line" href="ansys/project">Full project brief</a> <a class="btn line" href="ansys">Day-wise plan</a></p>' : "") + "</div>");
}
/* every assignment of the student's courses */
async function studentWork() {
  var D = await loadDash(true), A = await Promise.all(D.list.map(function (x) { return data.assignments(x.b.courseId).catch(function () { return []; }); })), G = { need: [], review: [], done: [], later: [] };
  D.list.forEach(function (x, i) {
    var subs = {}, held = heldDays(x.ses), days = {}; x.subs.forEach(function (s) { subs[s.key] = s; });
    A[i].forEach(function (a) { days[a.day] = 1; });
    A[i].forEach(function (a) {
      var s = subs["d" + a.day], row = item("b/" + x.b.id + "/d/" + a.day + "/work", dot(!s ? "" : s.status === "reviewed" ? "done" : s.status === "redo" ? "bad" : "blue"), a.title || "Day " + a.day + " practice", (D.list.length > 1 ? x.c.title + ", day " : "Day ") + a.day, s ? statusChip(s) : held[a.day] ? chip("To do", "") : "");
      G[s ? (s.status === "reviewed" ? "done" : s.status === "redo" ? "need" : "review") : held[a.day] ? "need" : "later"].push(row);
    });
    x.subs.forEach(function (s) { if (isDayKey(s.key) && days[+s.key.slice(1)]) return; G[s.status === "reviewed" ? "done" : s.status === "redo" ? "need" : "review"].push(item(s.key === "capstone" ? "b/" + x.b.id : isChKey(s.key) ? "challenge/" + x.b.id + "/" + s.key.slice(2) : "b/" + x.b.id + "/res", dot(s.status === "reviewed" ? "done" : s.status === "redo" ? "bad" : "blue"), keyLabel(s.key), x.c.title, statusChip(s))); });
  });
  var any = false, body = [["need", "Needs you"], ["review", "In review"], ["done", "Checked"], ["later", "Coming later"]].map(function (g) { if (!G[g[0]].length) return ""; any = true; return '<div class="grp">' + g[1] + '<span class="muted">' + G[g[0]].length + "</span></div>" + G[g[0]].join(""); }).join("");
  return render(head("My work", "Every assignment in one place") + (any ? '<div class="list">' + body + "</div>" : '<div class="empty">No assignments yet.</div>'));
}
/* picks the batch for the quizzes and challenge pages, with a switch when there is more than one */
async function pickBatch(bid) { var bs = (await data.myBatches()).sort(function (a, b) { return (a.status === "completed") - (b.status === "completed"); }); return { all: bs, b: bs.filter(function (b) { return b.id === bid; })[0] || bs[0] }; }
function batchSwitch(P, base) { return P.all.length < 2 ? "" : '<nav class="tabs" aria-label="Batch">' + P.all.map(function (b) { return '<a href="' + base + "/" + esc(b.id) + '" class="' + (b === P.b ? "on" : "") + '">' + esc(ME.role === "student" ? b.courseTitle || b.name : b.name) + "</a>"; }).join("") + "</nav>"; }
function practiceTabs(on) { return '<nav class="tabs only-m">' + [["quizzes", "Quizzes"], ["challenge", "Weekly challenge"]].map(function (t) { return '<a href="' + t[0] + '" class="' + (t[0] === on ? "on" : "") + '">' + t[1] + "</a>"; }).join("") + "</nav>"; }
async function studentQuizzes(bid) {
  var P = await pickBatch(bid), top = head("Quizzes", "One quiz after every lecture") + practiceTabs("quizzes"); if (!P.b) return render(top + '<div class="empty">Quizzes appear when you are in a batch.</div>');
  var S = await loadStudentBatch(P.b.id), m = quizMap(P.b.courseId, S.res), days = Object.keys(m).map(Number), taken = days.filter(function (n) { return myQuiz(S, n); }).length, av_ = quizAvg(S.prog), lm = {}; S.lessons.forEach(function (l) { lm[l.day] = l.title; });
  return render(top + batchSwitch(P, "quizzes") + (days.length ? '<p class="facts"><span><b>' + taken + " of " + days.length + "</b> taken</span>" + (av_ == null ? "" : "<span><b>" + av_ + "%</b> average score</span>") + "</p>" + rows(days.map(function (n) {
    var q = myQuiz(S, n), o = dayOpen(S, n), ses = S.ses.filter(function (s) { return +s.day === n; })[0];
    return item("b/" + P.b.id + "/d/" + n + "/quiz", dot(q ? "done" : o ? "now" : ""), m[n].title, "Day " + n + (lm[n] ? ", " + plain(lm[n]) : ""), q ? '<span class="pips" aria-hidden="true">' + m[n].qs.slice(0, 10).map(function (_, i) { return '<i class="' + (i < q.s ? "y" : "") + '"></i>'; }).join("") + "</span><b>" + q.s + "/" + q.n + "</b>" : o ? chip("Take quiz", "hot") : ses ? "After class, " + shortDate(ses.date) : "After class");
  })) : '<div class="empty">Your trainer has not added quizzes for this course yet.</div>'));
}

/* ---------- weekly challenge: a new one opens after every 3 classes ---------- */
function chalList(cid, res) {
  var m = {}; if (cid === "ansys") (window.NL_CHALLENGES || []).forEach(function (c) { m[c.w] = c; });
  res.forEach(function (x) { if (x.section === "challenge" && x.title) m[x.week] = { w: x.week, title: x.title, given: x.given, ask: "", ans: x.ans, unit: x.unit || "", tol: x.tol || .03, how: x.how || "", own: true }; });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a.w - b.w; });
}
function weekNow(b, c, ses) { if (b.status === "completed") return 99; var h = Object.keys(heldDays(ses)).map(Number); return Math.max(1, Math.ceil((h.length ? Math.max.apply(null, h) : 1) / 3)); }
function chalNow(S) { var w = weekNow(S.b, S.c, S.ses), L = chalList(S.b.courseId, S.res).filter(function (c) { return c.w <= w; }); return L[L.length - 1] || null; }
function chalRight(c, v) { return v != null && Math.abs(v - c.ans) <= Math.abs(c.ans) * c.tol; }
function chalOf(prog, w) { return (prog && prog.challenge && prog.challenge["w" + w]) || {}; }
function myChal(S, w) { return chalOf(S.prog, w); }
function chPoints(prog, subs, c) { var e = chalOf(prog, c.w), s = subs["ch" + c.w]; return (chalRight(c, e.ans) ? 50 : 0) + (s && s.status === "reviewed" ? +s.grade || 0 : 0); }
async function studentChallenge(bid, w) {
  var P = await pickBatch(bid), top = head("Weekly challenge", "A new problem after every 3 classes") + practiceTabs("challenge"); if (!P.b) return render(top + '<div class="empty">Challenges appear when you are in a batch.</div>');
  var S = await loadStudentBatch(P.b.id), wk = weekNow(P.b, S.c, S.ses), L = chalList(P.b.courseId, S.res).filter(function (c) { return c.w <= wk; }), c = L.filter(function (x) { return x.w === +w; })[0] || L[L.length - 1];
  if (!c) return render(top + batchSwitch(P, "challenge") + '<div class="empty">Your trainer has not added a challenge for this course yet.</div>');
  var me = myChal(S, c.w), tries = me.tries || 0, right = chalRight(c, me.ans), over = right || tries >= 3, key = "ch" + c.w, sub = S.subs[key], brd = S.res.filter(function (x) { return x.id === "board_" + P.b.id; })[0], total = L.reduce(function (n, x) { return n + chPoints(S.prog, S.subs, x); }, 0);
  var ans = over ? '<div class="' + (right ? "ok-box" : "err-box") + '"><b>' + (right ? "Right, " + esc(me.ans) + " " + esc(c.unit) + ". You got 50 points." : "Three tries are used. The answer is " + esc(c.ans) + " " + esc(c.unit) + ".") + "</b>" + (c.how ? '<p style="margin-top:6px">' + esc(c.how) + "</p>" : "") + (c.src ? '<p class="small" style="margin-top:6px">Formula: <a href="' + esc(c.src[1]) + '" target="_blank" rel="noopener">' + esc(c.src[0]) + "</a></p>" : "") + "</div>" :
    '<form id="chf" class="ansf"><div><label class="lbl" for="cha">Your answer' + (c.unit ? " in " + esc(c.unit) : "") + '</label><input id="cha" inputmode="decimal" autocomplete="off" required></div><button class="btn" type="submit">Check answer</button></form><p class="muted small">' + (tries ? "Not right yet. " : "") + (3 - tries) + (tries === 2 ? " try" : " tries") + " left. An error up to " + Math.round(c.tol * 100) + "% is accepted.</p>";
  var rows_ = brd ? brd.rows.map(function (r) { return r.u === ME.uid ? { u: r.u, n: "You", p: Math.max(r.p, total) } : r; }) : []; if (brd && !rows_.some(function (r) { return r.u === ME.uid; })) rows_.push({ u: ME.uid, n: "You", p: total });
  rows_.sort(function (a, b) { return b.p - a.p; });
  render(top + batchSwitch(P, "challenge") + '<div class="two"><div class="col"><div class="card chal"><p class="when">Week ' + c.w + "</p><h2>" + esc(c.title) + '</h2><p style="white-space:pre-line">' + esc(c.given) + "</p>" + (c.ask ? '<p class="ask">' + esc(c.ask) + "</p>" : "") + ans + (over ? '<div class="part2"><h3>Part 2: prove it with your model <span class="muted">(up to 50 points)</span></h3><p class="muted small">Send your model file. The trainer checks the setup and the result.</p>' + workBox(sub, key) + "</div>" : "") + "</div>" +
    (L.length > 1 ? sec("All weeks", rows(L.slice().reverse().map(function (x) { var p = chPoints(S.prog, S.subs, x), t = myChal(S, x.w).tries; return item("challenge/" + P.b.id + "/" + x.w, dot(chalRight(x, myChal(S, x.w).ans) ? "done" : t ? "bad" : "now"), x.title, "Week " + x.w, p + " of 100"); }))) : "") + '</div><div class="col">' +
    (rows_.length ? sec("Batch table", boardHtml(rows_)) : sec("Your points", '<div class="card"><b class="bigp">' + total + '</b><p class="muted small">50 for the right answer, up to 50 for the model. The batch table shows here when your trainer shares it.</p></div>')) + "</div></div>", function () {
    bindWork(P.b, key);
    var f = $("#chf"); if (f) f.onsubmit = async function (e) {
      e.preventDefault(); var v = parseFloat($("#cha").value.replace(",", ".")); if (!isFinite(v)) return toast("Write a number.", true);
      var o = {}, ok = chalRight(c, v); o["w" + c.w] = { ans: v, ok: ok, tries: tries + 1, at: new Date().toISOString() };
      try { await saveMore(P.b, { challenge: o }); toast(ok ? "Right! 50 points." : "Not right. Check your formula."); route(); } catch (er) { fail(er); }
    };
  });
}
function boardHtml(R) { return '<ol class="board">' + R.map(function (r) { var pos = R.filter(function (x) { return x.p > r.p; }).length + 1; return '<li class="' + (r.u === ME.uid ? "me" : "") + '"><span class="muted">' + pos + "</span>" + av(r.n) + '<b class="grow">' + esc(r.n) + "</b><b>" + r.p + "</b></li>"; }).join("") + "</ol>"; }

/* trainer: answers, model points, points table and the text of any week */
async function trainerChallenge(bid, w) {
  var P = await pickBatch(bid); if (!P.b) return render(head("Weekly challenge", "") + '<div class="empty">No batch yet.</div>');
  var b = P.b, r = await Promise.all([DB.get("courses/" + b.courseId), data.sessions(b.id), data.submissions(b.id), data.progress(b.id), DB.list("courses/" + b.courseId + "/resources").catch(function () { return []; })]);
  var c0 = r[0] || {}, wk = Math.min(weekNow(b, c0, r[1]), Math.max(1, Math.ceil((c0.days || 3) / 3))), L = chalList(b.courseId, r[4]), W = +w || wk, c = L.filter(function (x) { return x.w === W; })[0], weeks = Math.max(1, Math.ceil((c0.days || 3) / 3)), st = b.students || [], brd = r[4].filter(function (x) { return x.id === "board_" + b.id; })[0];
  function pr(u) { return r[3].filter(function (p) { return p.studentId === u; })[0]; }
  function sb(u) { var m = {}; r[2].forEach(function (s) { if (s.studentId === u) m[s.key] = s; }); return m; }
  function table() { return st.map(function (s) { return { u: s.uid, n: firstName(s.name), p: L.reduce(function (n, x) { return n + chPoints(pr(s.uid), sb(s.uid), x); }, 0) }; }).sort(function (a, z) { return z.p - a.p; }); }
  async function share() { var T = table(); await DB.set("courses/" + b.courseId + "/resources/board_" + b.id, { section: "board", title: "Points table", batchId: b.id, rows: T, order: 9999, updatedAt: DB.now() }); }
  var opts = ""; for (var i = 1; i <= weeks; i++) { var x = L.filter(function (z) { return z.w === i; })[0]; opts += '<option value="' + i + '"' + (i === W ? " selected" : "") + ">Week " + i + (x ? ": " + esc(x.title) : ": empty") + (i === wk ? " (now)" : i > wk ? " (not open yet)" : "") + "</option>"; }
  render(head("Weekly challenge", "A new week opens for students after every 3 classes") + batchSwitch(P, "challenge") + '<div class="field" style="max-width:420px"><label class="lbl" for="wsel">Week</label><select id="wsel">' + opts + '</select></div><div class="two"><div class="col">' +
    sec("Answers", c ? '<p class="muted" style="margin-bottom:10px;white-space:pre-line">' + esc(c.given + " " + (c.ask || "")) + " Answer: " + esc(c.ans) + " " + esc(c.unit) + ".</p>" + rows(st.map(function (s) {
      var e = chalOf(pr(s.uid), c.w), m = sb(s.uid)["ch" + c.w];
      return '<div class="item wrap">' + av(s.name) + '<span class="grow"><b>' + esc(s.name) + '</b><br><span class="muted small">' + (e.tries ? "Answered " + esc(e.ans) + " " + esc(c.unit) + ", " + e.tries + (e.tries === 1 ? " try" : " tries") : "Not tried yet") + (m && m.note ? ". " + esc(m.note) : "") + "</span></span>" + (e.tries ? (chalRight(c, e.ans) ? chip("Right", "ok") : chip("Wrong", "bad")) : "") +
        (m ? '<span class="give">' + fileBtns(m.fileId, "submissions/" + m.id, m.fileName, m.fileSize) + link(m.link, "Open link") + '<span class="row"><span class="muted small">Model points</span>' + [0, 25, 50].map(function (p) { return '<button type="button" class="btn sm ' + (m.status === "reviewed" && +m.grade === p ? "" : "line") + '" data-give="' + esc(m.id) + '" data-p="' + p + '">' + p + "</button>"; }).join("") + "</span></span>" : "") + "</div>";
    }), "No students in this batch yet.") : '<div class="empty">No challenge for this week yet. Write one in the form.</div>') +
    sec("Points table", (st.length ? boardHtml(table()) : "") + '<p style="margin-top:12px"><button type="button" class="btn line" id="share">' + (brd ? "Update the table students see" : "Share this table with students") + '</button></p><p class="muted small" style="margin-top:6px">Students see first names and points.</p>') + '</div><div class="col"><form class="card" id="chw"><h3>Week ' + W + ' challenge</h3><p class="muted small" style="margin:4px 0 12px">All batches of ' + esc(c0.title || "this course") + ' use this text.</p><div class="field"><label class="lbl" for="ct">Title</label><input id="ct" required maxlength="80" value="' + esc(c ? c.title : "") + '"></div><div class="field"><label class="lbl" for="cg">Problem</label><textarea id="cg" rows="6" required maxlength="900">' + esc(c ? (c.given + " " + (c.ask || "")).trim() : "") + '</textarea></div><div class="grid2"><div class="field"><label class="lbl" for="cn">Right answer</label><input id="cn" inputmode="decimal" required value="' + esc(c ? c.ans : "") + '"></div><div class="field"><label class="lbl" for="cu">Unit</label><input id="cu" maxlength="20" value="' + esc(c ? c.unit : "") + '"></div></div><div class="field"><label class="lbl" for="ch">Solution, shown after the answer</label><textarea id="ch" rows="3" maxlength="900">' + esc(c ? c.how : "") + '</textarea></div><button class="btn" type="submit">Save week ' + W + "</button></form></div></div>", function () {
    $("#wsel").onchange = function () { go("challenge/" + b.id + "/" + this.value); };
    $("#share").onclick = async function () { try { await share(); toast("Students can see the table now."); route(); } catch (er) { fail(er); } };
    $$("[data-give]").forEach(function (x) { x.onclick = async function () {
      var id = this.getAttribute("data-give"), p = this.getAttribute("data-p");
      try { await DB.update("submissions/" + id, { grade: p, feedback: "", status: "reviewed", reviewedAt: DB.now(), reviewedBy: ME.name || ME.email }); var m = r[2].filter(function (s) { return s.id === id; })[0]; m.grade = p; m.status = "reviewed"; if (brd) await share(); DASH = null; toast(p + " points given."); route(); } catch (er) { fail(er); }
    }; });
    $("#chw").onsubmit = async function (e) {
      e.preventDefault(); var n = parseFloat($("#cn").value.replace(",", ".")); if (!isFinite(n) || !n) return toast("The right answer must be a number other than 0.", true);
      try { await DB.set("courses/" + b.courseId + "/resources/challenge_w" + W, { section: "challenge", week: W, title: $("#ct").value.trim(), given: $("#cg").value.trim(), ans: n, unit: $("#cu").value.trim(), tol: .03, how: $("#ch").value.trim(), order: 9000 + W, updatedAt: DB.now() }, true); toast("Week " + W + " saved."); route(); } catch (er) { fail(er); }
    };
  });
}

/* trainer: quiz marks of the batch */
function tabQuizzes(M) {
  var m = quizMap(M.b.courseId, M.res), held = heldDays(M.ses), days = Object.keys(m).map(Number), st = M.b.students || [];
  var show = days.filter(function (n) { return held[n] || M.prog.some(function (p) { return p.quiz && p.quiz["d" + n]; }); });
  if (!days.length) return { html: '<div class="empty">No quizzes for this course yet. Open <a class="hot" href="c/' + esc(M.b.courseId) + '">Course content</a>, open a day and write its quiz.</div>' };
  if (!st.length || !show.length) return { html: '<div class="empty">Marks appear here after the first class.</div>' };
  var P = {}; M.prog.forEach(function (p) { P[p.studentId] = p; });
  var low = show.map(function (n) { var r = 0, t = 0; st.forEach(function (s) { var q = P[s.uid] && P[s.uid].quiz && P[s.uid].quiz["d" + n]; if (q) { r += q.s; t += q.n; } }); return [n, t ? r / t : 2]; }).sort(function (a, b) { return a[1] - b[1]; })[0];
  return { html: (low[1] < 1 ? "<p style=\"margin-bottom:12px\">Lowest marks: <b>" + esc(m[low[0]].title) + "</b> (day " + low[0] + "), " + Math.round(low[1] * 100) + "% right.</p>" : "") + '<div class="table-wrap"><table class="atable"><thead><tr><th>Student</th>' + show.map(function (n) { return '<th class="ac" title="' + esc(m[n].title) + '">Day ' + n + "</th>"; }).join("") + "<th>Average</th></tr></thead><tbody>" + st.map(function (s) { var p = P[s.uid], a = quizAvg(p); return "<tr><td><b>" + esc(s.name) + "</b></td>" + show.map(function (n) { var q = p && p.quiz && p.quiz["d" + n]; return '<td class="ac">' + (q ? q.s + "/" + q.n : '<span class="muted">None</span>') + "</td>"; }).join("") + "<td><b>" + (a == null ? "" : a + "%") + "</b></td></tr>"; }).join("") + "</tbody></table></div>" };
}
/* trainer: write a quiz for any day of any course */
function quizEditor(cid, day, doc) {
  var own = doc && (doc.qs || []).length, base = quizMap(cid, doc ? [doc] : [])[day], qs = base ? base.qs : [], n = Math.max(5, qs.length), h = "";
  for (var i = 0; i < n; i++) { var q = qs[i] || { q: "", o: ["", "", "", ""], a: 0, why: "" }; h += '<fieldset class="qe"><legend>Question ' + (i + 1) + '</legend><input name="q" maxlength="200" aria-label="Question" value="' + esc(q.q) + '" placeholder="Question">' + [0, 1, 2, 3].map(function (j) { return '<label class="row nowrap"><input type="radio" name="a' + i + '" value="' + j + '"' + (q.a === j ? " checked" : "") + ' aria-label="Option ' + (j + 1) + ' is right"><input name="o" maxlength="140" value="' + esc(q.o[j] || "") + '" placeholder="Option ' + (j + 1) + '"></label>'; }).join("") + '<input name="why" maxlength="240" value="' + esc(q.why || "") + '" placeholder="Why this is right (shown after the quiz)"></fieldset>'; }
  return '<details class="edit" style="margin-top:16px"><summary><span class="t">Quiz for day ' + day + "</span>" + chip(own ? "Your quiz" : base ? "Ready quiz" : "No quiz", own || base ? "ok" : "warn") + '</summary><div class="body"><form data-quiz="' + day + '"><p class="muted small" style="margin-bottom:12px">Tick the circle next to the right option. Leave a question empty to skip it.</p><div class="field"><label class="lbl">Quiz title</label><input name="title" required maxlength="80" value="' + esc(base ? base.title : "") + '"></div>' + h + '<button class="btn sm" type="submit">Save quiz</button></form></div></details>';
}
function bindQuizEditors(cid) {
  $$("form[data-quiz]").forEach(function (f) { f.onsubmit = async function (e) {
    e.preventDefault(); var day = +f.getAttribute("data-quiz"), qs = [], bad = 0;
    $$("fieldset", f).forEach(function (fs, i) { var t = fs.querySelector("[name=q]").value.trim(); if (!t) return; var o = $$("[name=o]", fs).map(function (x) { return x.value.trim(); }), a = +(fs.querySelector("[name=a" + i + "]:checked") || { value: 0 }).value; if (o.some(function (x) { return !x; })) bad = bad || i + 1; qs.push({ q: t, o: o, a: a, why: fs.querySelector("[name=why]").value.trim() }); });
    if (bad) return toast("Question " + bad + " needs all 4 options.", true); if (!qs.length) return toast("Write at least one question.", true);
    try { await DB.set("courses/" + cid + "/resources/quiz_d" + day, { section: "dayquiz", day: day, title: f.querySelector("[name=title]").value.trim(), qs: qs, order: 8000 + day, updatedAt: DB.now() }); f.closest("details").querySelector("summary .chip").textContent = "Your quiz"; toast("Quiz for day " + day + " saved."); } catch (er) { fail(er); }
  }; });
}
function workBox(sub, key, closed) {
  var up = NLF.enabled();
  return '<div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--line)">' +
    (sub ? '<div class="row" style="margin-bottom:12px">' + statusChip(sub) + link(sub.link, "Open my link") + fileBtns(sub.fileId, "submissions/" + sub.id, sub.fileName, sub.fileSize) + "</div>" +
      (sub.feedback ? '<div class="ok-box" style="color:var(--text)"><b>Trainer feedback:</b> ' + esc(sub.feedback) + "</div>" : "") : "") +
    (closed ? '<p class="small muted">Submissions are closed for this assignment.</p>' : sub && sub.status === "reviewed" ? "" :
      '<form data-work="' + key + '">' +
      (up ? '<div class="field"><label class="lbl" for="x-' + key + '">' + (sub ? "Upload a new file" : "Upload your file") + ' (STEP, PDF, image, ZIP, up to 20 MB)</label><input id="x-' + key + '" type="file" accept=".stp,.step,.igs,.iges,.pdf,.png,.jpg,.jpeg,.zip,.7z,.rar,.wbpz,.dwg,.dxf,.sldprt,.sldasm,.slddrw,.txt"></div>' : "") +
      '<div class="field"><label class="lbl" for="w-' + key + '">' + (up ? "Or paste a Google Drive link" : sub ? "Send a new link" : "Your Google Drive link") + '</label><input id="w-' + key + '" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://drive.google.com/..." value="' + esc(sub && sub.status === "redo" ? "" : (sub && sub.link) || "") + '"></div>' +
      '<div class="field"><label class="lbl" for="n-' + key + '">Note for your trainer (optional)</label><input id="n-' + key + '" maxlength="300"></div>' +
      '<button class="btn sm" type="submit">' + (sub ? "Update submission" : "Submit") + '</button><p class="small muted" style="margin-top:8px">' + (up ? "Upload a file, or share a Drive link set to \"Anyone with the link can view\"." : 'Set the Drive file or folder to "Anyone with the link can view".') + "</p></form>") + "</div>";
}
function bindWork(b, key, after) {
  var f = $('form[data-work="' + key + '"]'); if (!f) return;
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var btn = f.querySelector("button"); btn.disabled = true;
    var fi = $("#x-" + key), file = fi && fi.files && fi.files[0];
    try { if (await submitWork(b, key, $("#w-" + key).value, $("#n-" + key).value, file)) (after || route)(); else btn.disabled = false; }
    catch (er) { fail(er); btn.disabled = false; }
  });
}

/* One day = four steps: class, recording, quiz, assignment. The button at the bottom always says what comes next. */
async function studentDay(bid, n, step) {
  var S = await loadStudentBatch(bid), b = S.b, c = S.c, base = "b/" + bid + "/d/" + n;
  var l = S.lessons.filter(function (x) { return +x.day === n; })[0] || { day: n, title: "Day " + n }, a = S.asg.filter(function (x) { return +x.day === n; })[0] || {};
  var sess = S.ses.filter(function (s) { return +s.day === n; }), held = sess.filter(function (s) { return (s.date || "") <= today(); }), next = sess.filter(function (s) { return (s.date || "") >= today(); })[0], open = dayOpen(S, n);
  var done = ((S.prog && S.prog.completedDays) || []).indexOf(n) >= 0, total = S.lessons.length || c.days || n, sub = S.subs["d" + n], Q = quizMap(b.courseId, S.res)[n], mq = myQuiz(S, n), seen = !!(S.prog && S.prog.seen && S.prog.seen["d" + n]);
  var marked = held.filter(function (s) { return (s.present || []).length; }), here_ = held.some(function (s) { return (s.present || []).indexOf(ME.uid) >= 0; }), urls = {}, recs = [];
  sess.forEach(function (s) { if (isUrl(s.recordingUrl)) { urls[s.recordingUrl] = 1; recs.push({ url: s.recordingUrl, date: s.date, topic: "Class recording" }); } });
  S.recs.forEach(function (x) { if (isUrl(x.url) && !urls[x.url] && sess.some(function (s) { return s.date === x.date; })) recs.push({ url: x.url, date: x.date, topic: x.topic || "Class recording" }); });
  var st = [{ k: "class", t: "Class", ok: here_ || (done && held.length > 0), s: here_ ? "Attended" : marked.length ? "Missed" : held.length && !next ? "Held " + shortDate(held[0].date) : next ? (next.date === today() ? "Today" : shortDate(next.date)) : "Not planned yet" }, { k: "watch", t: "Recording", ok: seen || done, s: seen ? "Watched" : recs.length || l.videoUrl ? "Ready" : "Not added yet" }];
  if (Q) st.push({ k: "quiz", t: "Quiz", ok: !!mq, s: mq ? mq.s + " of " + mq.n + " right" : Q.qs.length + " questions" });
  st.push({ k: "work", t: "Assignment", ok: !!sub && sub.status !== "redo", s: !sub ? "To do" : sub.status === "reviewed" ? (sub.grade ? "Grade " + sub.grade : "Checked") : sub.status === "redo" ? "Send again" : "In review" });
  var cur = st.filter(function (x) { return x.k === step; })[0] || (open && st.filter(function (x) { return !x.ok; })[0]) || st[0], i = st.indexOf(cur), aft = st[i + 1], body = "", nx = "";
  var fwd = aft ? '<a class="btn" href="' + esc(base + "/" + aft.k) + '">Next: ' + aft.t.toLowerCase() + ico("next") + "</a>" : !done && open ? '<button class="btn" type="button" data-finish>Finish day ' + n + "</button>" : n < total ? '<a class="btn" href="b/' + esc(bid) + "/d/" + (n + 1) + '">Next: day ' + (n + 1) + ico("next") + "</a>" : "";
  if (cur.k === "class") {
    var meet = (next && next.meetLink) || b.meetLink, plan = !l.notes && b.courseId === "ansys" && aFits(l) ? aDay(n).topics : null;
    body = '<div class="card row" style="margin-bottom:22px">' + av(b.trainerName || "NISHLAB") + '<span class="grow"><b>' + (next ? (next.date === today() ? "Today" : fmtDate(next.date)) : held.length ? "Held on " + fmtDate(held[held.length - 1].date) : "Date not fixed yet") + '</b><br><span class="muted small">' + esc(b.trainerName || "NISHLAB mentor") + "</span></span>" + (here_ ? chip("You attended", "ok") : marked.length ? chip("You missed this class", "bad") : "") + "</div>" +
      (l.notes ? '<div class="doc"><h2>Notes for this class</h2><p style="white-space:pre-line">' + esc(l.notes) + "</p></div>" : plan ? '<h2>What we do in this class</h2><ul class="agenda">' + plan.map(function (t) { return "<li><span>" + esc(t[0]) + "</span><span>" + esc(t[1]) + "</span></li>"; }).join("") + "</ul>" : '<p class="muted">Your trainer adds the notes for this class here.</p>');
    nx = next && isUrl(meet) && !here_ ? '<a class="btn" href="' + esc(meet) + '" target="_blank" rel="noopener">' + ico("video") + "Join class</a>" : open ? fwd : "";
  } else if (cur.k === "watch") {
    var emb = driveEmbed(l.videoUrl), main = emb ? { e: emb, t: "Lesson video" } : recs.length && driveEmbed(recs[0].url) ? { e: driveEmbed(recs[0].url), t: "Class recording" } : null;
    body = (main ? '<div class="video"><iframe src="' + esc(main.e) + '" title="' + main.t + ": " + esc(l.title) + '" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe></div>' : recs.length || isUrl(l.videoUrl) ? "" : '<div class="empty">The recording comes here after the class.</div>') +
      (recs.length || isUrl(l.videoUrl) || isUrl(l.resourceUrl) ? sec("Files", rows([].concat(isUrl(l.videoUrl) ? [item(l.videoUrl, ico("play"), "Lesson video", "", "Open")] : [], recs.map(function (x) { return item(x.url, ico("play"), x.topic, fmtDate(x.date), "Open"); }), isUrl(l.resourceUrl) ? [item(l.resourceUrl, ico("box"), "Practice files", "", "Open")] : []))) : "");
    nx = cur.ok || !(recs.length || l.videoUrl) ? (open ? fwd : "") : '<button class="btn" type="button" id="seenBtn">' + ico("check") + "I have watched it</button>";
  } else if (cur.k === "quiz") {
    body = !open ? '<div class="empty">This quiz opens after the class' + (sess[0] ? " on " + fmtDate(sess[0].date) : "") + ".</div>" : '<h2 style="margin-bottom:4px">' + esc(Q.title) + '</h2><div id="qbox">' + quizHtml(Q, mq) + "</div>";
    nx = mq ? fwd : "";
  } else {
    body = '<div class="doc"><h2 style="font-size:1.2rem">' + esc(a.title || "Day " + n + " practice") + '</h2><p style="white-space:pre-line">' + esc(a.instructions || "Practise today's commands on your own and send your file.") + "</p></div>" + (sub && sub.status === "reviewed" ? '<p style="margin-top:14px"><button class="btn line" type="button" id="toFolio">' + ico("plus") + "Add to portfolio</button></p>" : "") + workBox(sub, "d" + n);
    nx = cur.ok ? fwd : "";
  }
  var mod = b.courseId === "ansys" && aFits(l) ? aDay(n).mod : "", near = S.lessons.filter(function (x) { return mod ? aFits(x) && aDay(x.day).mod === mod : Math.abs(x.day - n) < 4; }), dn = (S.prog && S.prog.completedDays) || [];
  render(head("Day " + n + ": " + esc(plain(l.title)), '<a href="b/' + esc(bid) + '">' + esc(c.title) + "</a>" + (mod && mod !== "Workbench" ? ", " + esc(mod) + " module" : ""), '<button class="btn line" id="doneBtn" type="button" data-finish>' + (done ? ico("check") + "Day done" : "Mark day as done") + "</button>") +
    '<nav class="steps" aria-label="Steps for this day">' + st.map(function (x) { return '<a href="' + esc(base + "/" + x.k) + '"' + (x === cur ? ' aria-current="step"' : "") + ">" + dot(x.ok ? "done" : x === cur ? "now" : "") + "<span><b>" + x.t + "</b><small>" + x.s + "</small></span></a>"; }).join("") + "</nav>" +
    '<div class="two"><div class="col">' + body + '<div class="nextin"><span class="muted">Step ' + (i + 1) + " of " + st.length + "</span>" + nx + '</div></div><div class="col hide-m">' + sec(mod || "Lessons", rows(near.map(function (x) { return item("b/" + bid + "/d/" + x.day, dot(dn.indexOf(x.day) >= 0 ? "done" : heldDays(S.ses)[x.day] ? "now" : ""), x.day + ". " + plain(x.title)).replace('class="item"', 'class="item' + (x.day === n ? " cur" : "") + '"'); })), '<a href="b/' + esc(bid) + '">All lessons</a>') + "</div></div>", function () {
    if (nx) $("#nextbar").innerHTML = nx.replace('id="seenBtn"', "data-seen");
    bindWork(b, "d" + n);
    var fin = async function () {
      var d = dn.slice(), k = d.indexOf(n); if (k >= 0) d.splice(k, 1); else d.push(n); d.sort(function (x, y) { return x - y; });
      try { await saveProgress(b, d); DASH = null; toast(k >= 0 ? "Day " + n + " is open again." : "Day " + n + " done."); if (k < 0 && this.id !== "doneBtn" && n < total) go("b/" + bid + "/d/" + (n + 1)); else route(); } catch (e) { fail(e); }
    };
    $$("[data-finish]").forEach(function (x) { x.onclick = fin; });
    $$("#seenBtn, [data-seen]").forEach(function (x) { x.onclick = async function () { var o = {}; o["d" + n] = true; try { await saveMore(b, { seen: o }); go(base + "/" + (aft ? aft.k : "work")); } catch (e) { fail(e); } }; });
    var tf = $("#toFolio"); if (tf) tf.onclick = function () { addFromWork(sub, a.title || "Day " + n + " practice", c, tf); };
    var qf = $("#qz"); if (!qf) return;
    var ag = $("#qAgain"); if (ag) ag.onclick = function () { $("#qbox").innerHTML = quizHtml(Q, null); bindQuiz(); };
    bindQuiz();
    function bindQuiz() { var f = $("#qz"); f.onsubmit = async function (e) {
      e.preventDefault(); var A = Q.qs.map(function (_, i) { var x = f.querySelector("[name=q" + i + "]:checked"); return x ? +x.value : -1; }), left = A.filter(function (x) { return x < 0; }).length;
      if (left) return toast(left + (left === 1 ? " question is" : " questions are") + " left.", true);
      var s = Q.qs.filter(function (q, i) { return q.a === A[i]; }).length, o = {}; o["d" + n] = { s: s, n: Q.qs.length, a: A, tries: ((mq && mq.tries) || 0) + 1, at: new Date().toISOString() };
      try { await saveMore(b, { quiz: o }); toast(s + " of " + Q.qs.length + " right."); go(base + "/quiz"); } catch (er) { fail(er); }
    }; }
  });
}
function byOrder(a, b) { return (a.order || 999) - (b.order || 999); }
function resLinks(x) {
  var out = "";
  if (isUrl(x.url)) out += link(x.url, x.section === "quiz" ? "Take quiz" : /youtube|youtu\.be/.test(x.url) ? "Watch video" : /drive\.google\.com\/drive\/folders/.test(x.url) ? "Open folder" : "Open", "btn sm");
  if (isUrl(x.refUrl)) out += link(x.refUrl, "Reference", "btn line sm");
  return out;
}
async function studentResources(bid) {
  var b = await DB.get("batches/" + bid); if (!b) throw new Error("This batch was not found or you are not in it.");
  var r = await Promise.all([DB.get("courses/" + b.courseId), DB.list("courses/" + b.courseId + "/resources"), data.submissions(bid)]);
  var c = r[0] || { title: b.courseTitle }, res = r[1].sort(byOrder), subs = {}; r[2].forEach(function (x) { subs[x.key] = x; });
  var asg = [];
  var body = SECTIONS.map(function (sec) {
    var items = res.filter(function (x) { return x.section === sec[0]; }); if (!items.length) return "";
    return '<h2 style="margin:26px 0 12px">' + esc(sec[1]) + '</h2><div class="stack">' + items.map(function (x) {
      var key = "r_" + x.id, sub = subs[key], closed = x.status === "closed";
      if (x.kind === "assignment") asg.push(key);
      return '<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div style="flex:1;min-width:200px"><h3>' + esc(x.title) + "</h3>" + (x.desc ? '<p class="small muted" style="margin-top:4px;white-space:pre-line">' + esc(x.desc) + "</p>" : "") + '</div><div class="row">' +
        resLinks(x) + fileBtns(x.fileId, "courses/" + b.courseId + "/resources/" + x.id, x.fileName, x.fileSize) + (!isUrl(x.url) && !x.fileId && x.kind !== "assignment" ? chip("Link coming soon", "warn") : "") + (x.kind === "assignment" ? (closed ? chip("Closed", "bad") : sub ? statusChip(sub) : chip("Open", "hot")) : "") + "</div></div>" +
        (x.kind === "assignment" ? workBox(sub, key, closed && !sub) : "") + "</div>";
    }).join("") + "</div>" + (sec[0] === "apdl" && b.courseId === "ansys" ? dofCard() : "");
  }).join("");
  render(courseHead(b, c, "Software, notes, exams and assignments in one place.") + courseTabs(bid, "res") +
    (body || '<div class="empty">Your trainer has not added resources for this course yet.</div>'), function () { asg.forEach(function (k) { bindWork(b, k); }); });
}
function dofCard() {
  var H = ["Support", "UX", "UY", "UZ", "ROTX", "ROTY", "ROTZ"];
  return '<div class="card" style="margin-top:14px"><h3>APDL supports: DOF constraints</h3><p class="small muted" style="margin:4px 0 12px">0 means the degree of freedom is constrained. Free means it can move.</p><div class="table-wrap"><table><thead><tr>' + H.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
    (window.NL_DOF || []).map(function (r) { return "<tr>" + r.map(function (v, i) { return i ? "<td>" + esc(v) + "</td>" : "<td><b>" + esc(v) + "</b></td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div></div>";
}

/* ---------- portfolio ----------
   Projects are the records that were already in "portfolio". The profile (photo, about, links) is one more
   record there: me_<uid>. Each project, and the profile, is public only when the student says so. */
function publicUrl(uid) { return (ROOT + "portfolio?u=" + encodeURIComponent(uid)); }
function secs(p) { return (p.createdAt && (p.createdAt.seconds || +p.createdAt / 1000)) || 0; }
async function folioData(uid, name) {
  var all = await DB.list("portfolio", [["studentId", "==", uid]]), me = all.filter(function (p) { return p.id === "me_" + uid; })[0], items = all.filter(function (p) { return p.kind !== "profile"; }).sort(function (a, b) { return secs(b) - secs(a); });
  return { me: me || null, items: items, name: name || (me && me.studentName) || (items[0] && items[0].studentName) || "Student" };
}
/* certificates, solved challenges and class record, copied into the profile record so that the public page can show them */
async function folioFacts() {
  var D = await loadDash(false), solved = [], q = [0, 0], held = 0, pres = 0;
  for (var i = 0; i < D.list.length; i++) {
    var x = D.list[i], pr = x.prog, a = attendance(ME.uid, x.ses); held += a.held; pres += a.present;
    if (pr && pr.quiz) Object.keys(pr.quiz).forEach(function (k) { q[0] += pr.quiz[k].s || 0; q[1] += pr.quiz[k].n || 0; });
    if (pr && pr.challenge) { var L = chalList(x.b.courseId, await DB.list("courses/" + x.b.courseId + "/resources").catch(function () { return []; })); L.forEach(function (c) { if (chalRight(c, chalOf(pr, c.w).ans)) solved.push({ w: c.w, t: c.title }); }); }
  }
  return { certs: D.certs.filter(function (c) { return c.status !== "revoked"; }).map(function (c) { return { id: c.id, title: c.courseTitle }; }), solved: solved, rec: { quiz: q[1] ? pct(q[0], q[1]) : null, att: held ? pct(pres, held) : null } };
}
function folioP(F, facts, showRec) { var m = F.me || {}; return { name: F.name, photo: m.photo, headline: m.headline, city: m.city, edu: m.edu, about: m.about, linkedin: m.linkedin, open: m.open, items: F.items, certs: facts.certs || [], solved: facts.solved || [], rec: showRec ? facts.rec : null }; }
function saveMe(v) { return DB.set("portfolio/me_" + ME.uid, Object.assign({ studentId: ME.uid, studentName: ME.name || ME.email, kind: "profile", title: "Profile" }, v), true); }
async function myPortfolio(a, id) {
  var F = await folioData(ME.uid, ME.name || ME.email), m = F.me || {};
  if (a === "edit") return editPortfolio(m);
  if (a === "add") return addProject();
  if (a === "p" && id) {
    var p = F.items.filter(function (x) { return x.id === id; })[0]; if (!p) throw new Error("This project was not found.");
    return render(window.NL_FOLIO.project(p, { files: fileBtns(p.fileId, "portfolio/" + p.id, p.fileName, p.fileSize), actions: '<div class="row"><button class="btn ' + (p.public ? "line" : "") + '" type="button" data-pub="' + esc(p.id) + '">' + (p.public ? "Hide from public page" : "Show on public page") + '</button><button class="btn danger" type="button" data-pdel="' + esc(p.id) + '">Delete</button></div>' }), function () {
      $("[data-pub]").onclick = async function () { try { await DB.update("portfolio/" + p.id, { public: !p.public }); toast(p.public ? "Hidden from your public page." : "Shown on your public page."); route(); } catch (er) { fail(er); } };
      $("[data-pdel]").onclick = async function () { if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap to confirm"; return; } try { await DB.del("portfolio/" + p.id); toast("Project deleted."); go("profile"); } catch (er) { fail(er); } };
    });
  }
  var facts = await folioFacts(), pub = m.public === true, any = pub || F.items.some(function (p) { return p.public === true; }), P = folioP(F, facts, true);
  if (pub && JSON.stringify(m.facts || {}) !== JSON.stringify(facts)) saveMe({ facts: facts }).catch(function () {});
  render(window.NL_FOLIO.page(P, { own: true, href: function (i) { return "profile/p/" + i; }, photo: '<label class="cam">' + ico("cam") + '<span class="sr">Change photo</span><input type="file" accept="image/*" id="photo" class="sr"></label>', add: '<a class="btn line sm" href="profile/add">' + ico("plus") + "Add project</a>",
    actions: '<div class="fbtns"><a class="btn line" href="profile/edit">' + ico("edit") + "Edit</a>" + (any ? '<a class="btn line" href="' + esc(publicUrl(ME.uid)) + '" target="_blank" rel="noopener">' + ico("eye") + 'Public page</a><button class="btn" type="button" id="copyPub">' + ico("link") + "Copy link</button>" : "") + "</div>",
    notice: pub ? "" : '<div class="card next" style="margin-bottom:24px"><div><h3>Your profile is private</h3><p class="muted small">Companies can open only the projects that you made public. Make the profile public to send one link to companies. Only your photo, about, certificates, solved challenges and the projects you choose are shown. Your phone and email are not.</p></div><button class="btn" type="button" id="goPub">Make it public</button></div>' }), function () {
    var g = $("#goPub"); if (g) g.onclick = async function () { try { await saveMe({ public: true, facts: facts, createdAt: m.createdAt || DB.now() }); toast("Public now. Copy your link."); route(); } catch (er) { fail(er); } };
    var cp = $("#copyPub"); if (cp) cp.onclick = function () { var u = publicUrl(ME.uid); navigator.clipboard.writeText(u).then(function () { toast("Link copied."); }, function () { toast(u); }); };
    $("#photo").onchange = function () { shrink(this.files[0], 360, async function (u) { try { await saveMe({ photo: u, createdAt: m.createdAt || DB.now(), public: pub }); toast("Photo changed."); route(); } catch (er) { fail(er); } }); };
  });
}
/* a picture becomes a small JPEG inside the record, so it needs no file service */
function shrink(file, max, cb) {
  if (!file) return; var im = new Image(), u = URL.createObjectURL(file);
  im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"), q = .82, out; c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); do { out = c.toDataURL("image/jpeg", q); q -= .15; } while (out.length > 240000 && q > .2); URL.revokeObjectURL(u); cb(out); };
  im.onerror = function () { URL.revokeObjectURL(u); toast("This picture cannot be opened. Try a JPG or PNG.", true); };
  im.src = u;
}
function fld(id, label, v, extra) { return '<div class="field"><label class="lbl" for="' + id + '">' + label + '</label><input id="' + id + '" value="' + esc(v || "") + '" ' + (extra || "") + "></div>"; }
function editPortfolio(m) {
  render(head("Edit portfolio", "") + '<form class="form" id="pf0">' + fld("ph", "One line about you", m.headline, 'maxlength="80" placeholder="Mechanical engineer, FEA and 3D design"') + '<div class="grid2">' + fld("pc", "City", m.city, 'maxlength="40"') + fld("pe", "Education", m.edu, 'maxlength="80" placeholder="B.E. Mechanical, 2025"') + '</div><div class="field"><label class="lbl" for="pa">About</label><textarea id="pa" rows="4" maxlength="500">' + esc(m.about || "") + "</textarea></div>" + fld("pl", "LinkedIn link", m.linkedin, 'type="url" placeholder="https://www.linkedin.com/in/..."') +
    '<label class="row"><input type="checkbox" id="po"' + (m.open ? " checked" : "") + '> Show that I am open to work</label><label class="row"><input type="checkbox" id="pub"' + (m.public ? " checked" : "") + '> My portfolio is public</label><label class="row"><input type="checkbox" id="prec"' + (m.showRec ? " checked" : "") + "> Show my quiz average and attendance on the public page</label>" +
    '<h2 style="margin:26px 0 10px">Account</h2><p class="muted small" style="margin-bottom:12px">This name is printed on your certificate. Phone and email stay private.</p>' + fld("pn", "Full name", ME.name, "required") + '<div class="grid2">' + fld("pp", "WhatsApp number", ME.phone, 'type="tel"') + fld("pm", "Email", ME.email, "disabled") + '</div><div class="row"><button class="btn" type="submit">Save</button><a class="btn line" href="profile">Cancel</a></div></form><p style="margin-top:28px"><button class="btn line" type="button" data-out>Log out</button></p>', function () {
    $("[data-out]").onclick = signOut;
    $("#pf0").onsubmit = async function (e) {
      e.preventDefault(); var v = function (i) { return $("#" + i).value.trim(); }, name = v("pn"), li = v("pl"); if (!name) return toast("Enter your name.", true);
      if (li && !/^https:\/\/([\w-]+\.)?linkedin\.com\//i.test(li)) return toast("The LinkedIn link should start with https://www.linkedin.com/", true);
      try {
        if (name !== ME.name || v("pp") !== (ME.phone || "")) { await DB.update("users/" + ME.uid, { name: name, phone: v("pp") }); ME.name = name; ME.phone = v("pp"); showWho(ME); }
        await saveMe({ headline: v("ph"), city: v("pc"), edu: v("pe"), about: v("pa"), linkedin: li, open: $("#po").checked, public: $("#pub").checked, showRec: $("#prec").checked, facts: await folioFacts(), createdAt: m.createdAt || DB.now() });
        toast("Portfolio saved."); go("profile");
      } catch (er) { fail(er); }
    };
  });
}
function addProject() {
  var img = "", up = NLF.enabled();
  render(head("Add project", "") + '<form class="form" id="pform">' + fld("pt", "Title", "", 'required maxlength="80" placeholder="Rear shock absorber assembly"') + '<div class="field"><label class="lbl" for="ps">Software</label><select id="ps">' + ["SolidWorks", "ANSYS", "AutoCAD", "Fusion 360", "CATIA V5", "Revit", "Other"].map(function (x) { return "<option>" + x + "</option>"; }).join("") + '</select></div><div class="field"><label class="lbl" for="pd">What you did</label><textarea id="pd" rows="4" maxlength="800" placeholder="The problem, your steps and the result"></textarea></div>' +
    '<div class="field"><label class="lbl" for="pi">Picture</label><div id="pv"></div><input id="pi" type="file" accept="image/*"></div>' + (up ? '<div class="field"><label class="lbl" for="pf">Model file, optional (STEP, PDF or ZIP, up to 20 MB)</label><input id="pf" type="file" accept=".stp,.step,.igs,.iges,.pdf,.png,.jpg,.jpeg,.zip,.wbpz,.sldprt,.sldasm"></div>' : "") + '<label class="row" style="margin-bottom:16px"><input type="checkbox" id="pp"> Show on my public page</label><div class="row"><button class="btn" type="submit">Add project</button><a class="btn line" href="profile">Cancel</a></div></form>', function () {
    $("#pi").onchange = function () { shrink(this.files[0], 1000, function (u) { img = u; $("#pv").innerHTML = '<div class="im big"><img src="' + u + '" alt="Your picture"></div>'; }); };
    $("#pform").onsubmit = async function (e) {
      e.preventDefault(); var btn = this.querySelector("button"), file = up && $("#pf").files[0]; if (!img && !file) return toast("Add a picture or a model file.", true);
      btn.disabled = true; btn.textContent = file ? "Uploading…" : "Saving…";
      try {
        var f = file ? await NLF.upload(file, B.auth.getToken, ME.uid) : {};
        await DB.add("portfolio", { studentId: ME.uid, studentName: ME.name || ME.email, title: $("#pt").value.trim(), desc: $("#pd").value.trim(), sw: $("#ps").value === "Other" ? "" : $("#ps").value, img: img, fileId: f.fileId || "", fileName: f.fileName || "", fileSize: f.fileSize || 0, public: $("#pp").checked, createdAt: DB.now() });
        toast("Project added."); go("profile");
      } catch (er) { fail(er); btn.disabled = false; btn.textContent = "Add project"; }
    };
  });
}
async function addFromWork(s, title, c, btn) {
  btn.disabled = true;
  try {
    var ref = s.id, have = (await DB.list("portfolio", [["studentId", "==", ME.uid]])).some(function (p) { return p.ref === ref; });
    if (have) { toast("It is already in your portfolio."); return go("profile"); }
    var id = await DB.add("portfolio", { studentId: ME.uid, studentName: ME.name || ME.email, title: title.replace(/^Day \d+ practice: /, "").slice(0, 80), desc: "", sw: { ansys: "ANSYS", solidworks: "SolidWorks", autocad: "AutoCAD", spm: "SolidWorks" }[s.courseId || c.id] || "", grade: s.grade || "", ref: ref, img: "", fileId: s.fileId || "", fileName: s.fileName || "", fileSize: s.fileSize || 0, public: false, createdAt: DB.now() });
    toast("Added. It is private until you show it."); go("profile/p/" + id);
  } catch (er) { fail(er); btn.disabled = false; }
}
async function portfolioOf(uid, id) {
  var F = await folioData(uid), m = F.me || {}, p = id && F.items.filter(function (x) { return x.id === id; })[0];
  return render(p ? window.NL_FOLIO.project(p, { files: fileBtns(p.fileId, "portfolio/" + p.id, p.fileName, p.fileSize) }) : window.NL_FOLIO.page(folioP(F, m.facts || {}, true), { href: function (i) { return "portfolio/" + uid + "/" + i; } }));
}
async function studentCerts() {
  var certs = await data.myCerts();
  return render('<div class="page-head"><div><h1>My certificates</h1><p>Each certificate has an ID and a public page employers can open to check it.</p></div></div>' +
    (certs.length ? '<div class="cards">' + certs.map(certCard).join("") + "</div>" :
      '<div class="empty">No certificate yet. You get one after you finish your course with at least 75% attendance and your capstone is reviewed.</div>'));
}
function certCard(x) {
  return '<div class="card cert"><p class="mono">Certificate of completion</p><h3 style="margin-top:6px">' + esc(x.courseTitle) + '</h3><p class="hot" style="margin-top:6px;font-family:var(--mono)">' + esc(x.id) + "</p>" +
    '<div class="kv" style="margin-top:10px"><span>Issued</span><span>' + fmtDate(x.issuedOn || x.issuedAt) + "</span></div>" +
    '<div class="kv"><span>Training</span><span>' + fmtDate(x.trainingFrom) + " – " + fmtDate(x.trainingTo) + "</span></div>" +
    (x.score ? '<div class="kv"><span>Final test</span><span>' + esc(x.score) + "%</span></div>" : "") +
    '<p style="margin-top:12px"><a class="btn sm" href="' + esc(verifyUrl(x.id)) + '" target="_blank" rel="noopener">Verification page</a></p></div>';
}

async function profileView() {
  return render(head("Profile", "") + '<form class="form" id="pf0">' + fld("pn", "Full name", ME.name, "required") + '<div class="grid2">' + fld("pp", "WhatsApp number", ME.phone, 'type="tel"') + fld("pm", "Email", ME.email, "disabled") + '</div><button class="btn" type="submit">Save</button></form><p style="margin-top:28px"><button class="btn line" type="button" data-out>Log out</button></p>', function () {
    $("[data-out]").onclick = signOut;
    $("#pf0").onsubmit = async function (e) {
      e.preventDefault(); var name = $("#pn").value.trim(); if (!name) return toast("Enter your name.", true);
      try { await DB.update("users/" + ME.uid, { name: name, phone: $("#pp").value.trim() }); ME.name = name; ME.phone = $("#pp").value.trim(); showWho(ME); toast("Profile saved."); } catch (er) { fail(er); }
    };
  });
}

/* ======================================================================
   TRAINER + ADMIN
   ====================================================================== */
function batchCard(b, c) {
  c = c || {};
  return '<a class="card course-card" href="b/' + esc(b.id) + '"><div class="row" style="justify-content:space-between"><span class="code">' + esc(c.code || "") + "</span>" + (b.status === "completed" ? chip("Completed", "ok") : chip("Running", "hot")) + "</div>" +
    "<div><h3>" + esc(b.name) + '</h3><p class="small muted" style="margin-top:4px">' + esc(c.title || b.courseTitle || "") + "</p></div>" +
    '<div class="kv"><span>Students</span><span>' + (b.studentIds || []).length + "</span></div>" +
    '<div class="kv"><span>Trainer</span><span>' + esc(b.trainerName || "Not assigned") + "</span></div>" +
    '<div class="kv"><span>Timing</span><span>' + esc(b.timing || "–") + "</span></div></a>";
}

/* ---------- batch management ---------- */
async function manageBatch(bid, tab) {
  var b = await DB.get("batches/" + bid);
  if (!b) throw new Error("Batch not found.");
  var r = await Promise.all([DB.get("courses/" + b.courseId), data.lessons(b.courseId), data.sessions(bid), data.submissions(bid), data.progress(bid), data.certsForBatch(bid), data.assignments(b.courseId), DB.list("courses/" + b.courseId + "/resources").catch(function () { return []; }), DB.list("batches/" + bid + "/recordings").catch(function () { return []; }), DB.list("batches/" + bid + "/roster").catch(function () { return []; })]);
  var rost = {}; (r[9] || []).forEach(function (x) { rost[x.id] = x; });
  b.students = (b.students || []).map(function (s) { var x = rost[s.uid]; return x ? Object.assign({}, s, { email: x.email || s.email || "", phone: x.phone || s.phone || "" }) : s; });
  var M = { b: b, c: r[0] || { title: b.courseTitle, days: 0 }, lessons: r[1], ses: r[2], subs: r[3], prog: r[4], certs: r[5], asg: r[6], res: r[7], recs: r[8] };
  var pendingWork = M.subs.filter(function (s) { return s.status === "submitted"; }).length;
  var tabs = [["classes", "Classes"], ["attendance", "Attendance"], ["recordings", "Recordings"], ["students", "Students"], ["quizzes", "Quizzes"], ["work", "Submissions" + (pendingWork ? " (" + pendingWork + ")" : "")], ["settings", "Settings"]];
  var head = '<p><a class="btn line sm" href="' + (ME.role === "admin" ? "batches" : "app") + '">Batches</a></p>' +
    '<div class="page-head" style="margin-top:14px"><div><p class="mono">' + esc(M.c.code || "") + ", " + esc(M.c.title) + "</p><h1>" + esc(b.name) + "</h1><p>" + esc(b.trainerName || "No trainer") + (b.timing ? ", " + esc(b.timing) : "") + ", " + (b.studentIds || []).length + ((b.studentIds || []).length === 1 ? " student" : " students") + "</p></div>" +
    link(b.meetLink, "Open meeting link", "btn line") + '<a class="btn line" href="c/' + esc(b.courseId) + '">Course content</a>' + "</div>" +
    '<nav class="tabs" aria-label="Batch sections">' + tabs.map(function (t) { return '<a href="b/' + esc(bid) + "/" + t[0] + '" class="' + (t[0] === tab ? "on" : "") + '">' + esc(t[1]) + "</a>"; }).join("") + "</nav>";
  var body = tab === "students" ? tabStudents(M) : tab === "work" ? tabWork(M) : tab === "settings" ? await tabSettings(M) : tab === "attendance" ? tabAttendance(M) : tab === "recordings" ? tabRecordings(M) : tab === "quizzes" ? tabQuizzes(M) : tabClasses(M);
  render(head + body.html, body.bind);
}

function tabClasses(M) {
  var b = M.b, students = b.students || [];
  var lessonOpts = (M.lessons.length ? M.lessons : Array.from({ length: M.c.days || 0 }, function (_, i) { return { day: i + 1, title: "Day " + (i + 1) }; }));
  var nextDay = M.ses.length ? Math.min(lessonOpts.length || 99, Math.max.apply(null, M.ses.map(function (s) { return +s.day || 0; })) + 1) : 1;
  var html = '<form class="card" id="addClass"><h3>Add a class</h3><div class="grid3" style="margin-top:14px">' +
    '<div class="field"><label class="lbl" for="sd">Date</label><input id="sd" type="date" value="' + today() + '" required></div>' +
    '<div class="field"><label class="lbl" for="sday">Syllabus day</label><select id="sday">' + lessonOpts.map(function (l) { return '<option value="' + l.day + '"' + (l.day === nextDay ? " selected" : "") + ">Day " + l.day + ", " + esc(l.title) + "</option>"; }).join("") + "</select></div>" +
    '<div class="field"><label class="lbl">Meeting link</label><p class="small" style="padding:10px 0">' + (isUrl(b.meetLink) ? "Same link for the whole course. Change it in Settings." : '<span class="hot">Not set yet.</span> Add the one course meeting link in Settings.') + "</p></div></div>" +
    '<button class="btn" type="submit">Add class</button></form>' +
    '<h2 style="margin:24px 0 12px">Classes (' + M.ses.length + ")</h2>" +
    (M.ses.length ? M.ses.slice().reverse().map(function (s) {
      var pres = s.present || [];
      return '<details class="edit"><summary><span class="n">Day ' + String(s.day).padStart(2, "0") + '</span><span class="t">' + esc(s.topic || "") + '<br><span class="small muted">' + fmtDate(s.date) + "</span></span>" +
        ((s.date || "") > today() ? chip("Upcoming", "") : chip(pres.length + "/" + students.length + " present", pres.length ? "ok" : "warn")) + (s.recordingUrl ? chip("Recording", "") : "") + "</summary>" +
        '<div class="body"><form data-ses="' + esc(s.id) + '">' + checklistHtml(M, s) + '<p class="mono">Attendance</p>' +
        (students.length ? '<div class="att">' + students.map(function (st) {
          return '<label><input type="checkbox" value="' + esc(st.uid) + '"' + (pres.indexOf(st.uid) >= 0 ? " checked" : "") + "> <span>" + esc(st.name) + "</span></label>";
        }).join("") + '</div><p class="row" style="margin-bottom:14px"><button type="button" class="btn line sm" data-all>Mark all present</button><button type="button" class="btn line sm" data-none>Clear all</button></p>' : '<p class="muted small" style="margin:8px 0 14px">No students in this batch yet.</p>') +
        '<div class="row"><button class="btn sm" type="submit">Save class</button><button class="btn danger sm" type="button" data-del>Delete class</button></div></form></div></details>';
    }).join("") : '<div class="empty">No classes yet. Add the first one above; students see it as their next class.</div>');
  return { html: html, bind: function () {
    $("#addClass").onsubmit = async function (e) {
      e.preventDefault(); var day = +$("#sday").value, l = lessonOpts.filter(function (x) { return x.day === day; })[0];
      try { await DB.add("batches/" + b.id + "/sessions", { date: $("#sd").value || today(), day: day, topic: l ? l.title : "", meetLink: "", recordingUrl: "", present: [], createdAt: DB.now() }); toast("Class added."); route(); } catch (er) { fail(er); }
    };
    $$("form[data-ses]").forEach(function (f) {
      var sid = f.getAttribute("data-ses");
      $$('input[data-chk]', f).forEach(function (x) { x.onchange = function () { var t = f.querySelector("[data-tcount]"), n = $$('input[data-chk]:checked', f).length; t.textContent = "(" + n + "/" + $$('input[data-chk]', f).length + ")"; }; });
      var all = f.querySelector("[data-all]"); if (all) all.onclick = function () { $$('.att input[type=checkbox]', f).forEach(function (x) { x.checked = true; }); };
      var none = f.querySelector("[data-none]"); if (none) none.onclick = function () { $$('.att input[type=checkbox]', f).forEach(function (x) { x.checked = false; }); };
      f.querySelector("[data-del]").onclick = async function () {
        if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap again to delete"; return; }
        try { await DB.del("batches/" + b.id + "/sessions/" + sid); toast("Class deleted."); route(); } catch (er) { fail(er); }
      };
      f.onsubmit = async function (e) {
        e.preventDefault();
        var present = $$('.att input[type=checkbox]:checked', f).map(function (x) { return x.value; });
        var checks = $$('input[data-chk]:checked', f).map(function (x) { return x.getAttribute("data-chk"); });
        try { await DB.update("batches/" + b.id + "/sessions/" + sid, { present: present, checks: checks }); toast("Saved: " + present.length + " present, " + checks.length + " checklist items ticked."); route(); } catch (er) { fail(er); }
      };
    });
  } };
}

function studentStats(M, uid) {
  var att = attendance(uid, M.ses);
  var p = M.prog.filter(function (x) { return x.studentId === uid; })[0];
  var subs = M.subs.filter(function (s) { return s.studentId === uid; });
  var cap = subs.filter(function (s) { return s.key === "capstone"; })[0];
  var cert = M.certs.filter(function (x) { return x.studentId === uid; })[0];
  return { att: att, done: p ? (p.completedDays || []).length : 0, sent: subs.filter(function (s) { return isDayKey(s.key); }).length, cap: cap, cert: cert,
    eligible: att.pct != null && att.pct >= 75 && cap && cap.status === "reviewed" };
}
function tabStudents(M) {
  var b = M.b, students = b.students || [], admin = ME.role === "admin";
  var html = (admin ? '<form class="card" id="addStu" style="margin-bottom:14px"><h3>Add a student</h3><p class="small muted" style="margin:4px 0 12px">The student must first create an account on the LMS sign-in page.</p><div class="row"><select id="stuSel" style="flex:1;min-width:220px"><option value="">Loading students…</option></select><button class="btn" type="submit">Add to batch</button></div></form>' : "") +
    (students.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Attendance</th><th>Lessons</th><th>Assignments</th><th>Capstone</th><th>Certificate</th>' + (admin ? "<th></th>" : "") + "</tr></thead><tbody>" +
      students.map(function (st) {
        var x = studentStats(M, st.uid);
        var certCell = x.cert ? '<a class="hot" href="' + esc(verifyUrl(x.cert.id)) + '" target="_blank" rel="noopener">' + esc(x.cert.id) + "</a>" :
          admin ? '<button class="btn sm ' + (x.eligible ? "" : "line") + '" type="button" data-issue="' + esc(st.uid) + '">Issue</button>' : x.eligible ? chip("Eligible", "ok") : chip("Not yet", "");
        return "<tr><td><b>" + esc(st.name) + '</b> <a class="small hot" href="portfolio/' + esc(st.uid) + '">Portfolio</a><br><span class="small muted">' + esc(st.email || "") + (st.phone ? ", " + esc(st.phone) : "") + "</span></td>" +
          "<td>" + (x.att.pct == null ? "–" : '<span class="' + (x.att.pct < 75 ? "hot" : "") + '">' + x.att.pct + "%</span> <span class=\"small muted\">(" + x.att.present + "/" + x.att.held + ")</span>") + "</td>" +
          "<td>" + x.done + "/" + (M.lessons.length || M.c.days || 0) + "</td><td>" + x.sent + "/" + M.asg.length + "</td><td>" + (x.cap ? statusChip(x.cap) : chip("Not sent", "")) + "</td><td>" + certCell + "</td>" +
          (admin ? '<td><button class="btn danger sm" type="button" data-rm="' + esc(st.uid) + '">Remove</button></td>' : "") + "</tr>" +
          (admin && !x.cert ? '<tr data-issue-row="' + esc(st.uid) + '" hidden><td colspan="7">' + issueForm(M, st, x) + "</td></tr>" : "");
      }).join("") + "</tbody></table></div>" : '<div class="empty">No students in this batch yet.</div>');
  return { html: html, bind: function () {
    if (!admin) return;
    (async function () {
      try {
        var users = await data.users(), inB = b.studentIds || [];
        var opts = users.filter(function (u) { return u.role === "student" && inB.indexOf(u.id) < 0; }).sort(function (x, y) { return String(x.name).localeCompare(y.name); });
        $("#stuSel").innerHTML = opts.length ? '<option value="">Choose a student</option>' + opts.map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(u.name) + ", " + esc(u.email) + "</option>"; }).join("") : '<option value="">No other students have signed up</option>';
        $("#addStu").onsubmit = async function (e) {
          e.preventDefault(); var id = $("#stuSel").value; if (!id) return toast("Choose a student first.", true);
          var u = opts.filter(function (x) { return x.id === id; })[0];
          try { await DB.set("batches/" + b.id + "/roster/" + id, { uid: id, name: u.name || u.email, email: u.email || "", phone: u.phone || "" }); await DB.update("batches/" + b.id, { studentIds: DB.arrayUnion(id), students: (b.students || []).map(pubStu).concat([{ uid: id, name: u.name || u.email }]) }); notifyMail({ type: "batchAdded", batchId: b.id, uid: id }); toast(u.name + " added. A batch email is on its way."); route(); } catch (er) { fail(er); }
        };
      } catch (er) { fail(er); }
    })();
    $$("[data-rm]").forEach(function (btn) {
      btn.onclick = async function () {
        if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap to confirm"; return; }
        var uid = this.getAttribute("data-rm");
        try { await DB.update("batches/" + b.id, { studentIds: DB.arrayRemove(uid), students: (b.students || []).filter(function (s) { return s.uid !== uid; }).map(pubStu) }); await DB.del("batches/" + b.id + "/roster/" + uid).catch(function () {}); toast("Student removed from batch."); route(); } catch (er) { fail(er); }
      };
    });
    $$("[data-issue]").forEach(function (btn) {
      btn.onclick = function () { var row = $('[data-issue-row="' + this.getAttribute("data-issue") + '"]'); row.hidden = !row.hidden; };
    });
    $$("form[data-issue-form]").forEach(function (f) {
      f.onsubmit = async function (e) {
        e.preventDefault(); var uid = f.getAttribute("data-issue-form"), st = students.filter(function (s) { return s.uid === uid; })[0], x = studentStats(M, uid);
        if (!x.eligible && !f.querySelector("[name=override]").checked) return toast("Not eligible yet. Tick 'Issue anyway' to override.", true);
        var btn = f.querySelector("button"); btn.disabled = true;
        try {
          var n = await DB.nextCounter("certificates", CERT_START), id = "NLC-" + new Date().getFullYear() + "-" + n;
          await DB.set("certificates/" + id, { certId: id, studentId: uid, studentName: f.querySelector("[name=sname]").value.trim() || st.name, courseId: M.b.courseId, courseTitle: M.c.title,
            batchId: M.b.id, batchName: M.b.name, trainingFrom: f.querySelector("[name=from]").value, trainingTo: f.querySelector("[name=to]").value,
            attendancePct: x.att.pct, score: f.querySelector("[name=score]").value, issuedOn: today(), issuedAt: DB.now(), issuedBy: ME.name || ME.email, status: "valid" });
          toast("Certificate " + id + " issued."); route();
        } catch (er) { fail(er); btn.disabled = false; }
      };
    });
  } };
}
function issueForm(M, st, x) {
  return '<form data-issue-form="' + esc(st.uid) + '" style="padding:8px 0"><p class="small" style="margin-bottom:12px">' +
    (x.eligible ? '<span class="chip ok">Eligible</span> ' : '<span class="chip warn">Not eligible yet</span> ') +
    "Attendance " + (x.att.pct == null ? "–" : x.att.pct + "%") + " (needs 75%), capstone " + (x.cap ? esc(x.cap.status) : "not sent") + " (needs reviewed)</p>" +
    '<div class="grid3"><div class="field"><label class="lbl">Name on certificate</label><input name="sname" value="' + esc(st.name) + '"></div>' +
    '<div class="field"><label class="lbl">Training from</label><input name="from" type="date" value="' + esc(M.b.startDate || "") + '"></div>' +
    '<div class="field"><label class="lbl">Training to</label><input name="to" type="date" value="' + today() + '"></div>' +
    '<div class="field"><label class="lbl">Final test score %</label><input name="score" type="number" min="0" max="100" inputmode="numeric"></div></div>' +
    '<label class="row small" style="margin-bottom:12px"><input type="checkbox" name="override"> Issue anyway</label><button class="btn sm" type="submit">Issue certificate</button></form>';
}

/* one submission with its review form: used in a batch and on the Check work page */
function subForm(s, label) {
  return '<form class="card" data-sub="' + esc(s.id) + '" data-key="' + esc(s.key) + '"><div class="row" style="justify-content:space-between"><div><p class="mono">' + esc(label) + '</p><h3 style="margin-top:4px">' + esc(s.studentName) + "</h3></div>" + statusChip(s) + "</div>" +
      '<div class="row" style="margin:12px 0">' + fileBtns(s.fileId, "submissions/" + s.id, s.fileName, s.fileSize) + link(s.link, "Open link", "btn line sm") + (s.submittedAt ? '<span class="small muted">Sent ' + fmtDate(s.submittedAt) + "</span>" : "") + "</div>" +
      (s.note ? '<p class="small" style="margin-bottom:12px">Student note: ' + esc(s.note) + "</p>" : "") +
      '<div class="grid2"><div class="field"><label class="lbl" for="g-' + esc(s.id) + '">Grade</label><select id="g-' + esc(s.id) + '">' + (isChKey(s.key) ? ["", "0", "25", "50"] : ["", "A+", "A", "B", "C", "D"]).map(function (g) { return '<option value="' + g + '"' + (s.grade === g ? " selected" : "") + ">" + (g ? g + (isChKey(s.key) ? " points" : "") : isChKey(s.key) ? "No points" : "No grade") + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label class="lbl" for="f-' + esc(s.id) + '">Feedback</label><input id="f-' + esc(s.id) + '" value="' + esc(s.feedback || "") + '" maxlength="500"></div></div>' +
      '<div class="row"><button class="btn sm" type="submit" value="reviewed">Save review</button><button class="btn line sm" type="submit" value="redo">Ask to send again</button></div></form>';
}
function bindSubForms(after) {
    $$("form[data-sub]").forEach(function (f) {
      f.onsubmit = async function (e) {
        e.preventDefault(); var id = f.getAttribute("data-sub"), st = (e.submitter && e.submitter.value) || "reviewed";
        try { await DB.update("submissions/" + id, { grade: $("#g-" + id).value, feedback: $("#f-" + id).value.trim(), status: st, reviewedAt: DB.now(), reviewedBy: ME.name || ME.email }); toast(st === "redo" ? "Sent back to the student." : "Saved. The student can see it now."); (after || route)(); } catch (er) { fail(er); }
      };
    });
}
function tabWork(M) {
  var lmap = {}, rmap = {}; M.lessons.forEach(function (l) { lmap["d" + l.day] = l.title; }); M.res.forEach(function (x) { rmap[x.id] = x.title; });
  var list = M.subs.slice().sort(function (a, b) {
    var w = function (s) { return s.status === "submitted" ? 0 : s.status === "redo" ? 1 : 2; };
    return w(a) - w(b) || ((b.submittedAt && b.submittedAt.seconds) || 0) - ((a.submittedAt && a.submittedAt.seconds) || 0);
  });
  var seen = {}, opts = [];
  M.subs.forEach(function (s) { if (!seen[s.key]) { seen[s.key] = 1; opts.push(s.key); } });
  opts.sort(function (a, b) { var n = function (k) { return isDayKey(k) ? +k.slice(1) : 1000; }; return n(a) - n(b) || String(a).localeCompare(b); });
  var nfiles = M.subs.filter(function (s) { return s.fileId; }).length;
  var bar = list.length ? '<div class="card row" style="margin-bottom:14px;justify-content:space-between"><div class="row"><label class="lbl" for="wk" style="margin:0">Show</label><select id="wk" style="width:auto;min-width:220px"><option value="">All assignments</option>' + opts.map(function (k) { return '<option value="' + esc(k) + '">' + esc(keyLabel(k, lmap, rmap)) + "</option>"; }).join("") + '</select></div>' +
    (nfiles ? '<button class="btn sm" type="button" id="zipAll">Download all files (ZIP)</button>' : '<span class="small muted">No uploaded files yet.</span>') + "</div>" : "";
  var html = list.length ? bar + '<div class="stack" id="wlist">' + list.map(function (s) {
    return subForm(s, keyLabel(s.key, lmap, rmap));
  }).join("") + "</div>" : '<div class="empty">No submissions yet. They appear here when students upload a file or send a Drive link.</div>';
  return { html: html, bind: function () {
    bindSubForms();
    var sel = $("#wk"); if (!sel) return;
    sel.onchange = function () { var k = sel.value; $$("form[data-sub]").forEach(function (f) { f.hidden = !!k && f.getAttribute("data-key") !== k; }); };
    var zb = $("#zipAll"); if (zb) zb.onclick = async function () {
      var k = sel.value, pick = M.subs.filter(function (x) { return x.fileId && (!k || x.key === k); });
      if (!pick.length) return toast("No uploaded files for this selection.", true);
      zb.disabled = true; var files = [];
      try {
        for (var i = 0; i < pick.length; i++) {
          zb.textContent = "Downloading " + (i + 1) + " of " + pick.length + "…";
          var r = await NLF.download(pick[i].fileId, "submissions/" + pick[i].id, B.auth.getToken);
          files.push({ name: pick[i].studentName + "_" + pick[i].key + "_" + (pick[i].fileName || r.name), blob: r.blob });
        }
        zb.textContent = "Making ZIP…";
        NLF.saveBlob(await NLF.zip(files), (M.b.name + (k ? "_" + k : "") + "_submissions.zip").replace(/\s+/g, "_"));
        toast(files.length + " files downloaded.");
      } catch (er) { fail(er); }
      zb.disabled = false; zb.textContent = "Download all files (ZIP)";
    };
  } };
}

/* ---------- attendance sheet ---------- */
function tabAttendance(M) {
  var b = M.b, students = b.students || [], ses = M.ses.slice().sort(byDate);
  if (!students.length || !ses.length) return { html: '<div class="empty">' + (!students.length ? "No students in this batch yet." : "Add a class first. Then you can tick who attended here.") + "</div>", bind: function () {} };
  var t = today();
  var head = "<tr><th>Student</th>" + ses.map(function (s) { return '<th class="ac" title="' + esc(s.topic || "") + '">Day ' + esc(s.day) + '<br><span class="small muted">' + esc(fmtDate(s.date).replace(/ \d{4}$/, "")) + "</span></th>"; }).join("") + "<th>%</th></tr>";
  var rows = students.map(function (st) {
    return "<tr><td><b>" + esc(st.name) + "</b></td>" + ses.map(function (s) {
      var on = (s.present || []).indexOf(st.uid) >= 0;
      return '<td class="ac"><button type="button" class="acell' + (on ? " on" : "") + '" data-s="' + esc(s.id) + '" data-u="' + esc(st.uid) + '" aria-pressed="' + on + '" aria-label="' + esc(st.name + ", day " + s.day) + '">' + (on ? "P" : (s.date || "") > t ? "·" : "A") + "</button></td>";
    }).join("") + '<td class="apct" data-p="' + esc(st.uid) + '"></td></tr>';
  }).join("");
  var html = '<div class="card row" style="margin-bottom:14px;justify-content:space-between"><p class="small muted" style="max-width:520px">Tap a box to switch between Present (P) and Absent (A). It saves at once. Future classes show a dot.</p><button class="btn line sm" type="button" id="csv">Download CSV</button></div>' +
    '<div class="table-wrap"><table class="atable"><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></div>";
  function pcts() { students.forEach(function (st) { var a = attendance(st.uid, M.ses), el = $('[data-p="' + st.uid + '"]'); if (el) el.innerHTML = a.pct == null ? "–" : '<span class="' + (a.pct < 75 ? "hot" : "") + '">' + a.pct + "%</span>"; }); }
  return { html: html, bind: function () {
    pcts();
    $$(".acell").forEach(function (btn) {
      btn.onclick = async function () {
        var sid = this.getAttribute("data-s"), uid = this.getAttribute("data-u"), s = M.ses.filter(function (x) { return x.id === sid; })[0], on = (s.present || []).indexOf(uid) >= 0, me = this;
        me.disabled = true;
        try {
          await DB.update("batches/" + b.id + "/sessions/" + sid, { present: on ? DB.arrayRemove(uid) : DB.arrayUnion(uid) });
          s.present = on ? (s.present || []).filter(function (x) { return x !== uid; }) : (s.present || []).concat([uid]);
          me.classList.toggle("on", !on); me.setAttribute("aria-pressed", String(!on)); me.textContent = !on ? "P" : (s.date || "") > t ? "·" : "A"; pcts();
        } catch (er) { fail(er); }
        me.disabled = false;
      };
    });
    $("#csv").onclick = function () {
      var q = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
      var lines = [["Student", "Email"].concat(ses.map(function (s) { return "Day " + s.day + " " + s.date; })).concat(["Present", "Held", "Percent"]).map(q).join(",")];
      students.forEach(function (st) {
        var a = attendance(st.uid, M.ses);
        lines.push([st.name, st.email || ""].concat(ses.map(function (s) { return (s.present || []).indexOf(st.uid) >= 0 ? "P" : (s.date || "") > t ? "" : "A"; })).concat([a.present, a.held, a.pct == null ? "" : a.pct]).map(q).join(","));
      });
      NLF.saveBlob(new Blob(["﻿" + lines.join("\n")], { type: "text/csv" }), (b.name + "_attendance.csv").replace(/\s+/g, "_"));
    };
  } };
}

/* ---------- recordings ---------- */
function allRecordings(ses, recs) {
  var out = recs.map(function (r) { return { id: r.id, date: r.date, topic: r.topic, url: r.url, own: true }; }), seen = {};
  out.forEach(function (r) { seen[r.url] = 1; });
  ses.forEach(function (s) { if (isUrl(s.recordingUrl) && !seen[s.recordingUrl]) out.push({ id: "", date: s.date, topic: "Day " + s.day + (s.topic ? ": " + s.topic : ""), url: s.recordingUrl, own: false }); });
  return out.sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });
}
function recCard(r, canEdit) {
  var emb = driveEmbed(r.url);
  return '<div class="card"><div class="row" style="justify-content:space-between"><div><p class="mono">' + fmtDate(r.date) + '</p><h3 style="margin-top:4px">' + esc(r.topic || "Class recording") + '</h3></div><div class="row">' + link(r.url, "Watch recording", "btn sm") +
    (canEdit && r.id ? '<button class="btn danger sm" type="button" data-recdel="' + esc(r.id) + '">Delete</button>' : "") + "</div></div>" +
    (emb ? '<details style="margin-top:10px"><summary class="small hot" style="cursor:pointer">Play here</summary><div class="video" style="margin-top:10px"><iframe src="' + esc(emb) + '" title="' + esc(r.topic || "Recording") + '" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe></div></details>' : "") + "</div>";
}
async function studentRecordings(bid) {
  var b = await DB.get("batches/" + bid); if (!b) throw new Error("This batch was not found or you are not in it.");
  var r = await Promise.all([DB.get("courses/" + b.courseId), data.sessions(bid), DB.list("batches/" + bid + "/recordings").catch(function () { return []; })]);
  var list = allRecordings(r[1], r[2]), c = r[0] || { title: b.courseTitle };
  return render(courseHead(b, c, "Missed a class or want to revise? If Google asks for access, tell your trainer.") + courseTabs(bid, "rec") +
    (list.length ? '<div class="stack">' + list.map(function (x) { return recCard(x, false); }).join("") + "</div>" : '<div class="empty">No recordings yet. Your trainer adds them after each class.</div>'));
}
function tabRecordings(M) {
  var b = M.b, list = allRecordings(M.ses, M.recs), canSeed = M.b.courseId === "ansys" && window.NL_ANSYS_RECS && !M.recs.length;
  var html = '<form class="card" id="addRec"><h3>Add a class recording</h3><p class="small muted" style="margin:4px 0 12px">Paste the Google Drive or Zoom link. Students see it under Class recordings. In Drive, set sharing to <b>Anyone with the link: Viewer</b>, otherwise students will see a Request access page.</p><div class="grid3">' +
    '<div class="field"><label class="lbl" for="rd">Class date</label><input id="rd" type="date" value="' + today() + '" required></div>' +
    '<div class="field"><label class="lbl" for="rt">Topic</label><input id="rt" required maxlength="140" placeholder="APDL 2D Plane"></div>' +
    '<div class="field"><label class="lbl" for="ru">Recording link</label><input id="ru" type="text" inputmode="url" autocapitalize="off" spellcheck="false" required placeholder="https://drive.google.com/file/d/..."></div></div>' +
    '<label class="row small" style="margin-bottom:12px"><input type="checkbox" id="rmail"' + (NLF.enabled() ? " checked" : " disabled") + '> Email this recording to all ' + (b.studentIds || []).length + ' students</label><button class="btn" type="submit">Add recording</button></form>' +
    (canSeed ? '<div class="card next" style="margin-top:14px"><div><h3>Import the ANSYS recordings from your sheet</h3><p class="small muted" style="margin-top:4px">Adds the 9 recordings (18 Aug to 8 Sep). No email is sent.</p></div><button class="btn" type="button" id="seedRec">Import 9 recordings</button></div>' : "") +
    '<h2 style="margin:24px 0 12px">Recordings (' + list.length + ")</h2>" + (list.length ? '<div class="stack">' + list.map(function (x) { return recCard(x, true); }).join("") + "</div>" : '<div class="empty">No recordings yet.</div>');
  return { html: html, bind: function () {
    $("#addRec").onsubmit = async function (e) {
      e.preventDefault(); var u = cleanUrl($("#ru").value); if (!isUrl(u)) return toast("The recording link doesn't look right.", true);
      var rec = { date: $("#rd").value, topic: $("#rt").value.trim(), url: u, createdAt: DB.now(), createdBy: ME.name || ME.email }, btn = this.querySelector("button[type=submit]"); btn.disabled = true;
      try {
        await DB.add("batches/" + b.id + "/recordings", rec);
        var msg = "Recording added.";
        if ($("#rmail").checked) {
          try { var j = await NLF.api({ action: "mailRecording", token: await B.auth.getToken(), batchId: b.id, topic: rec.topic, url: u, date: rec.date }); msg += " Emailed " + j.sent + " student" + (j.sent === 1 ? "" : "s") + "."; }
          catch (er) { msg += " The email could not be sent: " + er.message; }
        }
        toast(msg); route();
      } catch (er) { fail(er); btn.disabled = false; }
    };
    var sd = $("#seedRec"); if (sd) sd.onclick = async function () {
      sd.disabled = true;
      try { await DB.batchWrite(window.NL_ANSYS_RECS.map(function (r, i) { return { type: "set", path: "batches/" + b.id + "/recordings/ansys" + (i + 1), data: { date: r.date, topic: r.topic, url: r.url, createdAt: DB.now(), createdBy: ME.name || ME.email } }; })); toast("9 recordings imported."); route(); }
      catch (er) { fail(er); sd.disabled = false; }
    };
    $$("[data-recdel]").forEach(function (x) { x.onclick = async function () {
      if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap to confirm"; return; }
      try { await DB.del("batches/" + b.id + "/recordings/" + this.getAttribute("data-recdel")); toast("Recording deleted."); route(); } catch (er) { fail(er); }
    }; });
  } };
}

async function tabSettings(M) {
  var b = M.b, admin = ME.role === "admin", trainers = [];
  if (admin) trainers = (await data.users()).filter(function (u) { return (u.role === "trainer" && u.isApproved) || u.role === "admin"; });
  var html = '<form class="card" id="bset" style="max-width:720px"><div class="grid2">' +
    (admin ? '<div class="field"><label class="lbl" for="bn">Batch name</label><input id="bn" value="' + esc(b.name) + '" required></div>' +
      '<div class="field"><label class="lbl" for="bt">Trainer</label><select id="bt"><option value="">Not assigned</option>' + trainers.map(function (t) { return '<option value="' + esc(t.id) + '"' + (t.id === b.trainerId ? " selected" : "") + ">" + esc(t.name) + (t.role === "admin" ? " (admin)" : "") + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label class="lbl" for="bs">Start date</label><input id="bs" type="date" value="' + esc(b.startDate || "") + '"></div>' : "") +
    '<div class="field"><label class="lbl" for="bti">Timing</label><input id="bti" value="' + esc(b.timing || "") + '" placeholder="Mon–Fri · 8–10 PM IST"></div>' +
    '<div class="field"><label class="lbl" for="bm">Meeting link (same for the whole course)</label><input id="bm" type="text" inputmode="url" autocapitalize="off" spellcheck="false" value="' + esc(b.meetLink || "") + '" placeholder="https://meet.google.com/..."></div>' +
    '<div class="field"><label class="lbl" for="bst">Status</label><select id="bst"><option value="running"' + (b.status !== "completed" ? " selected" : "") + '>Running</option><option value="completed"' + (b.status === "completed" ? " selected" : "") + ">Completed</option></select></div></div>" +
    '<div class="row"><button class="btn" type="submit">Save settings</button>' + (admin ? '<button class="btn danger" type="button" id="bdel">Delete batch</button>' : "") + "</div></form>";
  return { html: html, bind: function () {
    $("#bset").onsubmit = async function (e) {
      e.preventDefault(); var meet = cleanUrl($("#bm").value);
      if (meet && !isUrl(meet)) return toast("The Meet link doesn't look right.", true);
      var upd = { timing: $("#bti").value.trim(), meetLink: meet || "", status: $("#bst").value };
      if (admin) {
        var tid = $("#bt").value, t = trainers.filter(function (x) { return x.id === tid; })[0];
        upd.name = $("#bn").value.trim() || b.name; upd.trainerId = tid; upd.trainerName = t ? t.name : ""; upd.startDate = $("#bs").value;
      }
      try {
        await DB.update("batches/" + b.id, upd);
        if (admin && upd.trainerId !== (b.trainerId || "")) await retagTrainer(b.id, upd.trainerId);
        toast("Settings saved."); route();
      } catch (er) { fail(er); }
    };
    var del = $("#bdel"); if (del) del.onclick = async function () {
      if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap again: delete batch and its classes"; return; }
      try {
        var ops = M.ses.map(function (s) { return { type: "delete", path: "batches/" + b.id + "/sessions/" + s.id }; });
        ops.push({ type: "delete", path: "batches/" + b.id });
        await DB.batchWrite(ops); toast("Batch deleted."); go("batches");
      } catch (er) { fail(er); }
    };
  } };
}
// when the trainer changes, move existing work and progress to the new trainer so they can see it
async function retagTrainer(bid, tid) {
  var r = await Promise.all([DB.list("submissions", [["batchId", "==", bid]]), DB.list("progress", [["batchId", "==", bid]])]);
  var ops = r[0].map(function (s) { return { type: "update", path: "submissions/" + s.id, data: { trainerId: tid } }; })
    .concat(r[1].map(function (p) { return { type: "update", path: "progress/" + p.id, data: { trainerId: tid } }; }));
  if (ops.length) await DB.batchWrite(ops);
}

/* ---------- admin: batches ---------- */
async function adminBatches() {
  var res = await Promise.all([DB.list("batches"), data.courses(), data.users()]);
  var batches = res[0], courses = res[1], users = res[2], cmap = {};
  courses.forEach(function (c) { cmap[c.id] = c; });
  var trainers = users.filter(function (u) { return (u.role === "trainer" && u.isApproved) || u.role === "admin"; });
  var mon = new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  var html = '<div class="page-head"><div><h1>Batches</h1><p>Create a batch, then add students and classes inside it.</p></div></div>' +
    (courses.length ? '<form class="card" id="nb"><h3>New batch</h3><div class="grid3" style="margin-top:14px">' +
      '<div class="field"><label class="lbl" for="nbc">Course</label><select id="nbc">' + courses.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.title) + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label class="lbl" for="nbn">Batch name</label><input id="nbn" required></div>' +
      '<div class="field"><label class="lbl" for="nbt">Trainer</label><select id="nbt"><option value="">Assign later</option>' + trainers.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + (t.role === "admin" ? " (admin)" : "") + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label class="lbl" for="nbs">Start date</label><input id="nbs" type="date" value="' + today() + '"></div>' +
      '<div class="field"><label class="lbl" for="nbti">Timing</label><input id="nbti" placeholder="Mon–Fri · 8–10 PM IST"></div>' +
      '<div class="field"><label class="lbl" for="nbm">Google Meet link</label><input id="nbm" type="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://meet.google.com/..."></div></div>' +
      '<button class="btn" type="submit">Create batch</button></form>' : '<div class="card next"><div><h3>Load the course syllabus first</h3><p class="small muted">Batches need a course.</p></div><a class="btn" href="courses">Go to Courses</a></div>') +
    '<h2 style="margin:24px 0 12px">All batches (' + batches.length + ")</h2>" +
    (batches.length ? '<div class="cards">' + batches.sort(function (a, b) { return (a.status === "completed") - (b.status === "completed") || String(b.startDate).localeCompare(a.startDate); }).map(function (b) { return batchCard(b, cmap[b.courseId]); }).join("") + "</div>" : '<div class="empty">No batches yet.</div>');
  render(html, function () {
    var f = $("#nb"); if (!f) return;
    var setName = function () { var c = cmap[$("#nbc").value]; if (c && !$("#nbn").dataset.touched) $("#nbn").value = c.title.replace(" Professional", "") + " · " + mon; };
    $("#nbc").onchange = setName; $("#nbn").oninput = function () { this.dataset.touched = "1"; }; setName();
    f.onsubmit = async function (e) {
      e.preventDefault(); var cid = $("#nbc").value, c = cmap[cid], tid = $("#nbt").value, t = trainers.filter(function (x) { return x.id === tid; })[0];
      var meet = cleanUrl($("#nbm").value); if (meet && !isUrl(meet)) return toast("The Meet link doesn't look right.", true);
      try {
        var id = await DB.add("batches", { courseId: cid, courseTitle: c.title, name: $("#nbn").value.trim(), trainerId: tid, trainerName: t ? t.name : "", startDate: $("#nbs").value, timing: $("#nbti").value.trim(), meetLink: meet || "", status: "running", studentIds: [], students: [], createdAt: DB.now() });
        toast("Batch created. Now add students."); go("b/" + id + "/students");
      } catch (er) { fail(er); }
    };
  });
}

/* ---------- course plans + trainer lecture checklist ---------- */
function planDay(cid, n) {
  var P = window.NL_COURSE_PLANS && window.NL_COURSE_PLANS[cid]; if (!P) return null;
  return P.days.filter(function (d) { return d.n === +n; })[0] || null;
}
/* Trainer-only. Items are ticked per class and saved on the class (session) record. */
function checklistItems(cid, day) {
  var pd = planDay(cid, day), items = [];
  items.push(["Before class", [["b1", "Meeting link works and the room is open"], ["b2", "Previous day's assignments reviewed"], ["b3", "Slides and demo files for this day are ready"]]]);
  if (pd) items.push(["Topics to cover", pd.topics.map(function (t, i) { return ["t" + i, t]; })]);
  items.push(["During class", [["d1", "Recap and questions done"], ["d2", "Hands-on demo done on screen"], ["d3", "Students followed along and asked doubts"]]]);
  items.push(["After class", [["a1", "Attendance saved"], ["a2", "Recording link added"], ["a3", pd ? "Take-home task shared: " + pd.task : "Today's assignment shared with students"], ["a4", "Marked ready for next class"]]]);
  return { groups: items, plan: pd };
}
function checklistHtml(M, s) {
  var cl = checklistItems(M.b.courseId, s.day), have = s.checks || [], total = 0, done = 0;
  cl.groups.forEach(function (g) { g[1].forEach(function (it) { total++; if (have.indexOf(it[0]) >= 0) done++; }); });
  return '<div class="tcheck" data-tcheck="' + esc(s.id) + '" style="margin:6px 0 16px;padding:14px;border:1px solid var(--line);border-radius:12px">' +
    '<p class="mono">Trainer checklist <span class="small muted" data-tcount>(' + done + "/" + total + ')</span></p>' +
    (cl.plan ? '<p class="small muted" style="margin:6px 0 10px">Only you and the admin see this. ' + esc(cl.plan.flow.map(function (f) { return f[0] + " " + f[1]; }).join(", ")) + "</p>" : '<p class="small muted" style="margin:6px 0 10px">Only you and the admin see this.</p>') +
    cl.groups.map(function (g) {
      return '<p class="small" style="margin:10px 0 4px"><b>' + esc(g[0]) + "</b></p>" + g[1].map(function (it) {
        return '<label class="row small" style="align-items:flex-start;gap:8px;margin:3px 0"><input type="checkbox" data-chk="' + esc(it[0]) + '"' + (have.indexOf(it[0]) >= 0 ? " checked" : "") + '> <span>' + esc(it[1]) + "</span></label>";
      }).join("");
    }).join("") + "</div>";
}

/* ---------- courses ---------- */
async function coursesView() {
  var courses = await allottedCourses(), have = {}, admin = ME.role === "admin";
  courses.forEach(function (c) { have[c.id] = c; });
  var syl = window.NL_SYLLABUS || [];
  var missing = syl.filter(function (s) { return !have[s.id]; });
  var html = '<div class="page-head"><div><h1>' + (admin || ME.role === "trainer" ? "Course content" : "Courses") + '</h1><p>' + (admin || ME.role === "trainer" ? "Each course has a lesson and an assignment for every day. Add your Google Drive video links here." : "Your courses, with all days from Day 1 to the last day.") + '</p></div></div>' +
    (admin && missing.length ? '<div class="card next" style="margin-bottom:14px"><div><h3>Load syllabus for ' + missing.map(function (s) { return esc(s.title.replace(" Professional", "").replace(" Workbench", "")); }).join(", ") + '</h3><p class="small muted" style="margin-top:4px">Creates the course with every day from your website syllabus. Existing courses are not touched.</p></div><button class="btn" type="button" id="seed">Load syllabus</button></div>' : "") +
    (courses.length ? '<div class="cards">' + courses.map(function (c) {
      return '<a class="card course-card" href="c/' + esc(c.id) + '"><span class="code" style="align-self:flex-start">' + esc(c.code) + "</span><div><h3>" + esc(c.title) + '</h3><p class="small muted" style="margin-top:4px">' + esc(c.summary || "") + "</p></div>" +
        '<div class="kv"><span>Days</span><span>' + esc(c.days) + '</span></div><div class="kv"><span>Live hours</span><span>' + esc(c.hours) + "</span></div></a>";
    }).join("") + "</div>" : '<div class="empty">' + (admin ? "No courses yet. Use Load syllabus above." : "No course has been allotted to you yet. The admin adds you to a batch.") + "</div>");
  render(html, function () {
    var s = $("#seed"); if (!s) return;
    s.onclick = async function () {
      s.disabled = true; s.textContent = "Loading…";
      try {
        var ops = [];
        missing.forEach(function (c, i) {
          ops.push({ type: "set", path: "courses/" + c.id, data: { code: c.code, title: c.title, summary: c.summary, days: c.days, hours: c.hours, learn: c.learn, tools: c.tools, capstone: c.capstone, submitHint: c.submitHint, order: syl.indexOf(c) + 1, published: true, createdAt: DB.now() } });
          c.lessons.forEach(function (l) {
            var pd = planDay(c.id, l.day);
            ops.push({ type: "set", path: "courses/" + c.id + "/lessons/d" + l.day, data: { day: l.day, title: l.title, notes: pd ? "What we cover today:\n- " + pd.topics.join("\n- ") : "", videoUrl: "", resourceUrl: "" } });
            ops.push({ type: "set", path: "courses/" + c.id + "/assignments/d" + l.day, data: { day: l.day, title: "Day " + l.day + " practice: " + l.title,
              instructions: pd ? "Take-home task:\n" + pd.task + "\n\nSave your work and share it as a Google Drive link.\nWhat to upload: " + c.submitHint + "." :
                "Practise today's topic (" + l.title + ") on your own.\nSave your work and share it as a Google Drive link.\nWhat to upload: " + c.submitHint + "." } });
          });
        });
        await DB.batchWrite(ops); toast("Syllabus loaded."); route();
      } catch (er) { fail(er); s.disabled = false; s.textContent = "Load syllabus"; }
    };
  });
}

function secOpts(sel) { return SECTIONS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === sel ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join(""); }
function resPanel(cid, list) {
  var seed = cid === "ansys" && !list.length && window.NL_ANSYS_RES;
  return '<h2 style="margin:30px 0 8px">Course resources</h2><p class="muted small" style="max-width:640px">Links, quizzes, notes and assignments students see under Course resources. An item marked Assignment lets students upload their file.</p>' +
    (seed ? '<div class="card next" style="margin:14px 0"><div><h3>Load the ANSYS resources from your sheet</h3><p class="small muted" style="margin-top:4px">Software links, notes, 8 quizzes, exams, APDL / Workbench / CFD assignments and the final project (' + window.NL_ANSYS_RES.length + ' items).</p></div><button class="btn" type="button" id="seedRes">Load ' + window.NL_ANSYS_RES.length + " items</button></div>" : "") +
    '<form class="card" id="addRes" style="margin:14px 0"><h3>Add a resource</h3><div class="grid3" style="margin-top:12px"><div class="field"><label class="lbl">Section</label><select name="section">' + secOpts("notes") + '</select></div><div class="field"><label class="lbl">Title</label><input name="title" required maxlength="120"></div><div class="field"><label class="lbl">Link (optional)</label><input name="url" type="text" inputmode="url" autocapitalize="off" spellcheck="false"></div><div class="field"><label class="lbl">Or upload a file (PDF, ZIP, image up to 20 MB)</label><input name="file" type="file" accept=".pdf,.zip,.png,.jpg,.jpeg,.step,.stp,.txt"></div></div>' +
    '<label class="row small" style="margin-bottom:12px"><input type="checkbox" name="asg"> This is an assignment (students upload a file)</label><button class="btn sm" type="submit">Add</button></form>' +
    list.map(function (x) {
      return '<details class="edit"><summary><span class="n">' + esc((SECTIONS.filter(function (z) { return z[0] === x.section; })[0] || ["", x.section])[1].split(" ")[0].slice(0, 8)) + '</span><span class="t">' + esc(x.title) + "</span>" + (x.kind === "assignment" ? chip(x.status === "closed" ? "Closed" : "Assignment", x.status === "closed" ? "bad" : "hot") : "") + (isUrl(x.url) || x.fileId ? "" : chip("No link", "warn")) + "</summary>" +
        '<div class="body"><form data-res="' + esc(x.id) + '"><div class="grid2"><div class="field"><label class="lbl">Title</label><input name="title" value="' + esc(x.title) + '" required></div><div class="field"><label class="lbl">Section</label><select name="section">' + secOpts(x.section) + "</select></div>" +
        '<div class="field"><label class="lbl">Link</label><input name="url" type="text" inputmode="url" autocapitalize="off" spellcheck="false" value="' + esc(x.url || "") + '"></div><div class="field"><label class="lbl">Reference / model link</label><input name="refUrl" type="text" inputmode="url" autocapitalize="off" spellcheck="false" value="' + esc(x.refUrl || "") + '"></div>' +
        '<div class="field"><label class="lbl">Type</label><select name="kind"><option value="link"' + (x.kind !== "assignment" ? " selected" : "") + '>Link only</option><option value="assignment"' + (x.kind === "assignment" ? " selected" : "") + '>Assignment (students upload)</option></select></div><div class="field"><label class="lbl">Status</label><select name="status"><option value="open"' + (x.status !== "closed" ? " selected" : "") + '>Open</option><option value="closed"' + (x.status === "closed" ? " selected" : "") + ">Closed</option></select></div></div>" +
        '<div class="field"><label class="lbl">File' + (x.fileId ? " (now: " + esc(x.fileName || "file") + ", choose to replace)" : " (upload a PDF or ZIP)") + '</label><input name="file" type="file" accept=".pdf,.zip,.png,.jpg,.jpeg,.step,.stp,.txt"></div><div class="field"><label class="lbl">Note for students</label><textarea name="desc" rows="2">' + esc(x.desc || "") + '</textarea></div><div class="row"><button class="btn sm" type="submit">Save</button><button class="btn danger sm" type="button" data-resdel>Delete</button></div></form></div></details>';
    }).join("");
}
function bindRes(cid, list) {
  var sd = $("#seedRes"); if (sd) sd.onclick = async function () {
    sd.disabled = true;
    try { await DB.batchWrite(window.NL_ANSYS_RES.map(function (x) { var d = Object.assign({}, x); delete d.id; return { type: "set", path: "courses/" + cid + "/resources/" + x.id, data: d }; })); toast("ANSYS resources loaded."); route(); }
    catch (er) { fail(er); sd.disabled = false; }
  };
  var af = $("#addRes"); if (af) af.onsubmit = async function (e) {
    e.preventDefault(); var g = function (n) { return af.querySelector("[name=" + n + "]"); }, u = cleanUrl(g("url").value);
    if (u && !isUrl(u)) return toast("The link doesn't look right.", true);
    var fl = g("file") && g("file").files[0], btn = af.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      var rec = { section: g("section").value, title: g("title").value.trim(), url: u || "", refUrl: "", desc: "", kind: g("asg").checked ? "assignment" : "link", status: "open", order: 500 + list.length };
      if (fl) { btn.textContent = "Uploading…"; var up = await NLF.upload(fl, B.auth.getToken, ME.uid); rec.fileId = up.fileId; rec.fileName = up.fileName; rec.fileSize = up.fileSize; }
      await DB.add("courses/" + cid + "/resources", rec); toast(fl ? "Uploaded and added." : "Added."); route();
    } catch (er) { fail(er); btn.disabled = false; btn.textContent = "Add"; }
  };
  $$("form[data-res]").forEach(function (f) {
    var id = f.getAttribute("data-res"), g = function (n) { return f.querySelector("[name=" + n + "]"); };
    f.onsubmit = async function (e) {
      e.preventDefault(); var u = cleanUrl(g("url").value), ru = cleanUrl(g("refUrl").value);
      if ((u && !isUrl(u)) || (ru && !isUrl(ru))) return toast("One of the links doesn't look right.", true);
      var fl = g("file") && g("file").files[0], sb = f.querySelector("button[type=submit]"); sb.disabled = true;
      try {
        var upd = { title: g("title").value.trim(), section: g("section").value, url: u || "", refUrl: ru || "", kind: g("kind").value, status: g("status").value, desc: g("desc").value.trim() };
        if (fl) { sb.textContent = "Uploading…"; var up = await NLF.upload(fl, B.auth.getToken, ME.uid); upd.fileId = up.fileId; upd.fileName = up.fileName; upd.fileSize = up.fileSize; }
        await DB.update("courses/" + cid + "/resources/" + id, upd); toast("Saved."); route();
      } catch (er) { fail(er); sb.disabled = false; sb.textContent = "Save"; }
    };
    f.querySelector("[data-resdel]").onclick = async function () {
      if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap to confirm"; return; }
      try { await DB.del("courses/" + cid + "/resources/" + id); toast("Deleted."); route(); } catch (er) { fail(er); }
    };
  });
}
/* Read-only course outline: every day, Day 1 to the last day, for any signed-in user. */
async function courseOutline(cid) {
  var r = await Promise.all([DB.get("courses/" + cid), data.lessons(cid)]);
  var c = r[0]; if (!c) throw new Error("Course not found.");
  if (ME.role !== "admin" && !(await allottedCourses()).some(function (x) { return x.id === cid; })) throw new Error("This course has not been allotted to you. Ask the admin.");
  var lessons = r[1].length ? r[1] : Array.from({ length: c.days || 0 }, function (_, i) { return { day: i + 1, title: "Day " + (i + 1) }; });
  return '<p><a class="btn line sm" href="courses">Courses</a></p><div class="page-head" style="margin-top:14px"><div><p class="mono">' + esc(c.code) + ", " + esc(c.days) + " days, " + esc(c.hours) + " hrs</p><h1>" + esc(c.title) + "</h1><p>" + esc(c.summary || "") + "</p></div></div>" +
    (c.learn && c.learn.length ? '<div class="card" style="margin-bottom:18px"><h3>What you will learn</h3><ul style="margin:10px 0 0 18px">' + c.learn.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : "") +
    '<h2 style="margin:22px 0 12px">Day-by-day</h2><div class="timeline">' + lessons.map(function (l) {
      return '<div class="day"><span class="n">Day ' + String(l.day).padStart(2, "0") + '</span><span class="t">' + esc(l.title) + "</span></div>";
    }).join("") + "</div>" +
    (c.capstone ? '<h2 style="margin:26px 0 12px">Industry capstone</h2><div class="card"><p>' + esc(c.capstone) + "</p></div>" : "");
}
async function courseEditor(cid) {
  var r = await Promise.all([DB.get("courses/" + cid), data.lessons(cid), data.assignments(cid), DB.list("courses/" + cid + "/resources").catch(function () { return []; })]);
  var c = r[0]; if (!c) throw new Error("Course not found.");
  if (ME.role !== "admin" && !(await allottedCourses()).some(function (x) { return x.id === cid; })) throw new Error("This course has not been allotted to you. Ask the admin.");
  var quizDocs = {}; r[3].forEach(function (x) { if (x.section === "dayquiz") quizDocs[x.day] = x; });
  var resList = r[3].filter(function (x) { return OWN_SECTIONS.indexOf(x.section) < 0; }).sort(byOrder);
  var amap = {}; r[2].forEach(function (a) { amap[a.day] = a; });
  var admin = ME.role === "admin";
  var html = '<p><a class="btn line sm" href="courses">Courses</a></p><div class="page-head" style="margin-top:14px"><div><p class="mono">' + esc(c.code) + ", " + esc(c.days) + " days, " + esc(c.hours) + " hrs</p><h1>" + esc(c.title) + "</h1><p>Open a day to add its video, notes, files and assignment. Students see changes at once.</p></div></div>" +
    '<form class="card" id="capf" style="margin-bottom:18px"><label class="lbl" for="capt">Industry capstone brief</label><textarea id="capt" rows="3"' + (admin ? "" : " disabled") + ">" + esc(c.capstone || "") + "</textarea>" + (admin ? '<button class="btn sm" type="submit" style="margin-top:10px">Save capstone</button>' : '<p class="small muted" style="margin-top:6px">Only the admin can change the capstone.</p>') + "</form>" +
    (cid === "ansys" && AP ? '<div class="row" style="margin-bottom:18px"><a class="btn line sm" href="ansys">Day-wise plan</a><a class="btn line sm" href="ansys/quizzes">Quizzes</a><a class="btn line sm" href="ansys/keys">Answer keys</a><a class="btn line sm" href="ansys/rubric">Marking and rubrics</a><a class="btn line sm" href="ansys/project">Final project</a></div>' + ansysSeedCard() : "") +
    r[1].map(function (l) {
      var a = amap[l.day] || {};
      return '<details class="edit"><summary><span class="n">Day ' + String(l.day).padStart(2, "0") + '</span><span class="t">' + esc(l.title) + "</span>" + (l.videoUrl ? chip("Video", "ok") : chip("No video", "warn")) + "</summary>" +
        '<div class="body"><form data-day="' + l.day + '"><div class="field"><label class="lbl">Lesson title</label><input name="title" value="' + esc(l.title) + '" required></div>' +
        '<div class="grid2"><div class="field"><label class="lbl">Video link (Google Drive or YouTube)</label><input name="videoUrl" type="text" inputmode="url" autocapitalize="off" spellcheck="false" value="' + esc(l.videoUrl || "") + '" placeholder="https://drive.google.com/file/d/..."></div>' +
        '<div class="field"><label class="lbl">Practice files (Drive file or folder)</label><input name="resourceUrl" type="text" inputmode="url" autocapitalize="off" spellcheck="false" value="' + esc(l.resourceUrl || "") + '"></div></div>' +
        '<div class="field"><label class="lbl">Notes for students</label><textarea name="notes" rows="3">' + esc(l.notes || "") + "</textarea></div>" +
        '<div class="field"><label class="lbl">Assignment title</label><input name="atitle" value="' + esc(a.title || "Day " + l.day + " practice") + '"></div>' +
        '<div class="field"><label class="lbl">Assignment instructions</label><textarea name="ainst" rows="3">' + esc(a.instructions || "") + "</textarea></div>" +
        '<button class="btn sm" type="submit">Save day ' + l.day + "</button></form>" + quizEditor(cid, l.day, quizDocs[l.day]) + "</div></details>";
    }).join("") + resPanel(cid, resList);
  render(html, function () {
    bindRes(cid, resList); bindAnsysSeed(cid); bindQuizEditors(cid);
    if (admin) $("#capf").onsubmit = async function (e) { e.preventDefault(); try { await DB.update("courses/" + cid, { capstone: $("#capt").value.trim() }); toast("Capstone saved."); } catch (er) { fail(er); } };
    else $("#capf").onsubmit = function (e) { e.preventDefault(); };
    $$("form[data-day]").forEach(function (f) {
      f.onsubmit = async function (e) {
        e.preventDefault(); var d = +f.getAttribute("data-day"), g = function (n) { return f.querySelector("[name=" + n + "]").value.trim(); };
        var v = cleanUrl(g("videoUrl")), rs = cleanUrl(g("resourceUrl"));
        if ((v && !isUrl(v)) || (rs && !isUrl(rs))) return toast("One of the links doesn't look right.", true);
        try {
          await DB.batchWrite([
            { type: "set", merge: true, path: "courses/" + cid + "/lessons/d" + d, data: { day: d, title: g("title"), videoUrl: v || "", resourceUrl: rs || "", notes: g("notes") } },
            { type: "set", merge: true, path: "courses/" + cid + "/assignments/d" + d, data: { day: d, title: g("atitle"), instructions: g("ainst") } }
          ]);
          var sum = f.closest("details").querySelector("summary"); sum.querySelector(".t").textContent = g("title");
          var ch = sum.querySelector(".chip"); ch.textContent = v ? "Video" : "No video"; ch.className = "chip " + (v ? "ok" : "warn");
          toast("Day " + d + " saved.");
        } catch (er) { fail(er); }
      };
    });
  });
}

/* ---------- admin: people ---------- */
async function adminPeople(tab) {
  var users = await data.users();
  var groups = { students: users.filter(function (u) { return u.role === "student"; }), trainers: users.filter(function (u) { return u.role === "trainer" || u.role === "admin"; }) };
  var pend = users.filter(function (u) { return u.role === "trainer" && !u.isApproved; }).length;
  var list = (groups[tab] || groups.students).sort(function (a, b) { return (a.isApproved === false ? -1 : 0) - (b.isApproved === false ? -1 : 0) || String(a.name).localeCompare(b.name); });
  var signup = ROOT;
  var html = '<div class="page-head"><div><h1>People</h1><p>Students and trainers create their own accounts here: <a class="hot" href="' + esc(signup) + '" target="_blank" rel="noopener">' + esc(signup) + "</a></p></div>" +
    '<button class="btn line sm" type="button" id="copyLink">Copy sign-up link</button></div>' +
    '<nav class="tabs"><a href="people/students" class="' + (tab !== "trainers" ? "on" : "") + '">Students (' + groups.students.length + ')</a><a href="people/trainers" class="' + (tab === "trainers" ? "on" : "") + '">Trainers & admins (' + groups.trainers.length + ")" + (pend ? ", " + pend + " waiting" : "") + "</a></nav>" +
    (list.length ? '<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>WhatsApp</th><th>Role</th><th></th></tr></thead><tbody>' + list.map(function (u) {
      var act = u.role === "trainer" && !u.isApproved ? '<button class="btn sm" type="button" data-approve="' + esc(u.id) + '">Approve</button>' : "";
      if (u.id !== ME.uid && u.role !== "admin") act += ' <button class="btn danger sm" type="button" data-delu="' + esc(u.id) + '">Remove</button>';
      return "<tr><td><b>" + esc(u.name) + "</b></td><td>" + esc(u.email) + "</td><td>" + esc(u.phone || "–") + "</td><td>" + chip(u.role === "trainer" && !u.isApproved ? "trainer , waiting" : u.role, u.role === "admin" ? "hot" : u.isApproved === false ? "warn" : "") + '</td><td style="text-align:right;white-space:nowrap">' + act + "</td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="empty">Nobody here yet.</div>');
  render(html, function () {
    $("#copyLink").onclick = function () { navigator.clipboard.writeText(signup).then(function () { toast("Sign-up link copied."); }, function () { toast(signup); }); };
    $$("[data-approve]").forEach(function (b) { b.onclick = async function () { try { var tid = this.getAttribute("data-approve"); await DB.update("users/" + tid, { isApproved: true }); notifyMail({ type: "approved", uid: tid }); toast("Trainer approved. An email is on its way to them."); route(); } catch (er) { fail(er); } }; });
    $$("[data-delu]").forEach(function (b) { b.onclick = async function () {
      if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap to confirm"; return; }
      try { await DB.del("users/" + this.getAttribute("data-delu")); toast("Profile removed. Their login still exists in Firebase Authentication."); route(); } catch (er) { fail(er); }
    }; });
  });
}

/* ---------- admin: certificates ---------- */
async function adminCerts() {
  var certs = (await DB.list("certificates")).sort(function (a, b) { return String(b.id).localeCompare(String(a.id)); });
  var html = '<div class="page-head"><div><h1>Certificates</h1><p>Issue new certificates from a batch\'s Students tab. Each ID has a public verification page.</p></div></div>' +
    '<details class="edit" style="margin-bottom:18px"><summary><span class="t">Add a certificate issued before the LMS (e.g. NLC-2026-2051)</span></summary><div class="body"><form id="oldc"><div class="grid3">' +
    '<div class="field"><label class="lbl">Certificate ID</label><input name="id" required placeholder="NLC-2026-2051"></div>' +
    '<div class="field"><label class="lbl">Student name</label><input name="name" required></div>' +
    '<div class="field"><label class="lbl">Course</label><input name="course" required placeholder="SolidWorks Professional"></div>' +
    '<div class="field"><label class="lbl">Training from</label><input name="from" type="date"></div>' +
    '<div class="field"><label class="lbl">Training to</label><input name="to" type="date"></div>' +
    '<div class="field"><label class="lbl">Issued on</label><input name="on" type="date" value="' + today() + '"></div>' +
    '<div class="field"><label class="lbl">Final test score %</label><input name="score" type="number" min="0" max="100"></div></div><button class="btn sm" type="submit">Add certificate</button></form></div></details>' +
    (certs.length ? '<div class="table-wrap"><table><thead><tr><th>ID</th><th>Student</th><th>Course</th><th>Issued</th><th>Status</th><th></th></tr></thead><tbody>' + certs.map(function (x) {
      return '<tr><td><a class="hot" href="' + esc(verifyUrl(x.id)) + '" target="_blank" rel="noopener" style="font-family:var(--mono)">' + esc(x.id) + "</a></td><td>" + esc(x.studentName) + "</td><td>" + esc(x.courseTitle) + "</td><td>" + fmtDate(x.issuedOn || x.issuedAt) + "</td><td>" + (x.status === "revoked" ? chip("Revoked", "bad") : chip("Valid", "ok")) +
        '</td><td style="text-align:right"><button class="btn line sm" type="button" data-rev="' + esc(x.id) + '" data-st="' + esc(x.status) + '">' + (x.status === "revoked" ? "Restore" : "Revoke") + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="empty">No certificates yet.</div>');
  render(html, function () {
    $("#oldc").onsubmit = async function (e) {
      e.preventDefault(); var f = this, g = function (n) { return f.querySelector("[name=" + n + "]").value.trim(); }, id = g("id").toUpperCase();
      if (!/^[A-Z0-9-]{4,40}$/.test(id)) return toast("Use letters, numbers and dashes only, like NLC-2026-2051.", true);
      try {
        if (await DB.get("certificates/" + id)) return toast(id + " already exists.", true);
        await DB.set("certificates/" + id, { certId: id, studentId: "", studentName: g("name"), courseTitle: g("course"), trainingFrom: g("from"), trainingTo: g("to"), issuedOn: g("on"), score: g("score"), status: "valid", issuedAt: DB.now(), issuedBy: ME.name || ME.email, imported: true });
        toast(id + " added."); route();
      } catch (er) { fail(er); }
    };
    $$("[data-rev]").forEach(function (b) { b.onclick = async function () {
      var id = this.getAttribute("data-rev"), st = this.getAttribute("data-st") === "revoked" ? "valid" : "revoked";
      try { await DB.update("certificates/" + id, { status: st }); toast(id + (st === "revoked" ? " revoked." : " restored.")); route(); } catch (er) { fail(er); }
    }; });
  });
}

/* ======================================================================
   ANSYS DAY-WISE PLAN (menu, day pages, quizzes, trainer tools)
   Content lives in ansys-days.js (window.NL_ANSYS_PLAN).
   ====================================================================== */
var AP = window.NL_ANSYS_PLAN, ANS = { bid: null };
function quizIds() { return AP.days.map(function (d) { return d.tasks.filter(function (t) { return t.t === "quiz"; })[0].ref; }); }
function quizName(id) { return "Quiz, day " + (quizIds().indexOf(id) + 1); }
var A_TAG = { asg: "Assignment", quiz: "Quiz", prj: "Project" };
function aDay(n) { return AP.days[n - 1]; }
/* the lesson still carries the title of the ANSYS day-wise plan, so its module and topics are right for it */
function aFits(l) { var d = AP && aDay(l.day); return !!d && d.title === l.title; }
function aTaskHref(t, n) { return t.t === "quiz" ? "ansys/quiz/" + t.id : t.t === "prj" ? "ansys/project" : "ansys/" + n; }
function aAsgOf(n) { var d = aDay(n), t = d && d.tasks.filter(function (x) { return x.t !== "quiz"; })[0]; return t || null; }
function aList(a) { return a.map(function (s, i) { return (i + 1) + ". " + s; }).join("\n"); }
function aInstr(id) {
  var a = AP.asg[id];
  return "Goal: " + a.goal + "\nGiven: " + a.given + "\n\nSTEPS\n" + aList(a.steps) +
    "\n\nCHECK VALUES (match your result)\n" + a.check.map(function (c) { return "- " + c[0] + ": " + c[1]; }).join("\n") +
    "\n\n5 CASE CONDITIONS (run all)\n" + a.cases.map(function (c, i) { return (i + 1) + ". " + c[0] + " -> " + c[1]; }).join("\n") +
    "\n\n5 SUBMISSION RULES\n" + aList(a.rules);
}
function aDaySeed(n) {
  var d = aDay(n), t = aAsgOf(n), P = AP.project, title, ins;
  if (!t) { title = "Day " + n + " practice"; ins = "Hand-solve a one-element bar (A = 100 mm2, L = 500 mm, E = 200 000 MPa, F = 10 000 N), then solve it in APDL and compare. Share your file as a Google Drive link."; }
  else if (t.t === "prj" && t.id === "P1") { title = "Final project: proposal and model setup"; ins = "Goal: " + P.goal + "\n\nSTEPS TO FINISH BY TODAY\n" + aList(P.steps.slice(0, 6)) + "\n\n5 CONDITIONS (all required)\n" + aList(P.conditions); }
  else if (t.t === "prj") { title = "Final project: report and viva"; ins = "STEPS\n" + aList(P.steps.slice(6)) + "\n\n5 SUBMISSION RULES\n" + aList(P.rules) + "\n\nMARKING (100)\n" + P.marking.map(function (m) { return "- " + m[0] + ": " + m[1]; }).join("\n"); }
  else if (t.id === "W1a") { var a = AP.asg.W1; title = "Workbench Assignment 1 (start): static structural"; ins = "Goal: " + a.goal + "\nGiven: " + a.given + "\n\nTODAY: do the static part only\n" + aList(a.steps.slice(0, 8)) + "\n\nThe transient part is done on Day 7."; }
  else { title = AP.asg[t.ref].grp + " Assignment: " + AP.asg[t.ref].title; ins = aInstr(t.ref); }
  var notes = d.mod + " module\nLecture plan (2 hours)\n" + d.topics.map(function (x) { return "- " + x[0] + ": " + x[1]; }).join("\n") + "\n\nToday's tasks\n" + d.tasks.map(function (x) { return "- " + A_TAG[x.t] + ": " + x.label; }).join("\n");
  return { title: d.title, notes: notes, atitle: title, ainst: ins };
}
function myBatchFor(bs, cid) {
  return bs.filter(function (b) { return b.courseId === cid; }).sort(function (a, b) { return (a.status === "completed") - (b.status === "completed"); })[0] || null;
}
/* Courses the admin has allotted: every course for admin, otherwise only the courses of the user's batches. */
async function allottedCourses() {
  var r = await Promise.all([data.courses(), ME.role === "admin" ? Promise.resolve([]) : data.myBatches().catch(function () { return []; })]);
  if (ME.role === "admin") return r[0];
  return r[0].filter(function (c) { return r[1].some(function (b) { return b.courseId === c.id; }); });
}
/* the user's courses (student) or batches (trainer, admin) in the side menu, and the list that Search looks through */
var FIND = [];
async function courseMenu() {
  if (!ME) return;
  var bs = [], mine = [];
  try { bs = (await data.myBatches()).sort(function (a, b) { return (a.status === "completed") - (b.status === "completed") || String(b.startDate || "").localeCompare(a.startDate || ""); }); mine = await allottedCourses(); } catch (e) { console.error(e); }
  var ab = myBatchFor(bs, "ansys"); ANS.bid = ab ? ab.id : null;
  var stu = ME.role === "student", show = stu ? bs : bs.filter(function (b) { return b.status !== "completed"; }).slice(0, 10);
  if (show.length) { $("#side").insertAdjacentHTML("beforeend", '<p class="side-h">' + (stu ? "My courses" : "Batches") + "</p>" + show.map(function (b) { return navLink(["b/" + b.id, stu ? "book" : "box", stu ? b.courseTitle || b.name : b.name, ""]); }).join("")); markNav(here()); }
  (NAV[ME.role] || []).forEach(function (n) { FIND.push([n[2], "Page", n[0]]); });
  bs.forEach(function (b) { FIND.push([stu ? b.courseTitle || b.name : b.name, stu ? "Course" : "Batch", "b/" + b.id]); });
  mine.forEach(function (c) {
    var b = myBatchFor(bs, c.id); if (!stu) FIND.push([c.title, "Course content", "c/" + c.id]);
    if (stu && b) data.lessons(c.id).then(function (L) { L.forEach(function (l) { FIND.push([plain(l.title), c.title + ", day " + l.day, "b/" + b.id + "/d/" + l.day]); }); }).catch(function () {});
  });
}
function openFind() {
  $("#over").innerHTML = '<div class="find" role="dialog" aria-label="Search"><input id="fq" type="search" placeholder="Search" aria-label="Search" autocomplete="off"><div id="fr"></div></div>';
  function hits() { var t = $("#fq").value.toLowerCase(), H = FIND.filter(function (x) { return (x[0] + " " + x[1]).toLowerCase().indexOf(t) >= 0; }).slice(0, 9); $("#fr").innerHTML = H.map(function (x) { return item(x[2], "", x[0], x[1]); }).join("") || '<p class="none">Nothing found.</p>'; }
  $("#fq").oninput = hits; $("#fq").onkeydown = function (e) { if (e.key === "Enter") { var a = $("#fr a"); if (a) a.click(); } }; hits(); $("#fq").focus();
}
document.addEventListener("click", function (e) {
  if (e.target.closest("[data-find]")) return openFind();
  if (e.target.id === "over" || e.target.closest("#over a")) $("#over").innerHTML = "";
  if (e.target.closest("[data-menu]")) document.body.classList.toggle("menu"); else if (document.body.classList.contains("menu") && !e.target.closest(".side-wrap")) document.body.classList.remove("menu");
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape") { $("#over").innerHTML = ""; document.body.classList.remove("menu"); } if ((e.ctrlKey || e.metaKey) && e.key === "k" && ME) { e.preventDefault(); openFind(); } });
function aBack(t, h) { return '<p><a class="btn line sm" href="' + h + '">' + esc(t) + "</a></p>"; }
function aOl(a) { return "<ol>" + a.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>"; }
function aTbl(head, rows) { return '<div class="table-wrap"><table><thead><tr>' + head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? "<td>" + esc(c) + "</td>" : "<td><b>" + esc(c) + "</b></td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>"; }
function aTaskChips(d) { return d.tasks.map(function (t) { return '<a class="chip ' + (t.t === "quiz" ? "warn" : t.t === "prj" ? "hot" : "") + '" href="' + aTaskHref(t, d.n) + '" title="' + esc(t.label) + '">' + esc(t.t === "quiz" ? "Quiz" : t.id.replace("W1a", "W1")) + "</a>"; }).join(" "); }

async function ansysOverview() {
  var done = [], subs = {};
  if (ANS.bid) {
    try { var p = await data.progress(ANS.bid); done = (p[0] && p[0].completedDays) || []; } catch (e) {}
    try { (await data.submissions(ANS.bid)).forEach(function (s) { if (ME.role === "student" || true) subs[s.key] = subs[s.key] || s; }); } catch (e) {}
  }
  var stu = ME.role === "student";
  render('<div class="page-head"><div><p class="mono">ANSYS, 18 days, 36 hours</p><h1>Day-wise plan</h1><p>Every lecture, assignment, quiz and the final project, day by day. Open a day to see the steps, case conditions and how to submit.</p></div></div>' +
    '<div class="stats"><div class="stat"><b>18</b><span>class days</span></div><div class="stat"><b>14</b><span>assignments</span></div><div class="stat"><b>18</b><span>quizzes</span></div><div class="stat"><b>1</b><span>final project</span></div></div>' +
    '<div class="table-wrap"><table><thead><tr><th>Day</th><th>Module</th><th>Topic</th><th>Tasks</th>' + (stu && ANS.bid ? "<th>Status</th>" : "") + "</tr></thead><tbody>" +
    AP.days.map(function (d) {
      var sub = stu ? subs["d" + d.n] : null, dn = done.indexOf(d.n) >= 0;
      return '<tr><td><a class="hot" href="ansys/' + d.n + '"><b>' + (dn ? "✓ " : "") + "Day " + d.n + "</b></a></td><td>" + esc(d.mod) + '</td><td><a href="ansys/' + d.n + '">' + esc(d.title) + "</a></td><td>" + aTaskChips(d) + "</td>" +
        (stu && ANS.bid ? "<td>" + (sub ? statusChip(sub) : "") + "</td>" : "") + "</tr>";
    }).join("") + "</tbody></table></div>");
}
async function ansysDay(n) {
  var d = aDay(n); if (!d) return render('<div class="empty">Day not found. <a href="ansys">Day-wise plan</a></div>');
  var bid = ANS.bid, stu = ME.role === "student", sub = null;
  if (bid && stu) { try { (await data.submissions(bid)).forEach(function (s) { if (s.key === "d" + n) sub = s; }); } catch (e) {} }
  var h = aBack("Day-wise plan", "ansys") + '<div class="page-head" style="margin-top:14px"><div><p class="mono">Day ' + String(n).padStart(2, "0") + " of 18, " + esc(d.mod) + "</p><h1>" + esc(d.title) + "</h1><p>" + (ME.role === "student" ? "" : "9:00 to 11:00 PM, ") + "2 hours</p></div>" +
    (bid && stu ? '<a class="btn" href="b/' + esc(bid) + "/d/" + n + '">Submit / my work</a>' : bid ? '<a class="btn" href="b/' + esc(bid) + '/work">Review submissions</a>' : "") + "</div>" +
    '<div class="stack"><div class="card"><h3>Lecture plan</h3><div style="margin-top:10px">' + d.topics.map(function (t) { return '<div class="row" style="padding:7px 0;border-bottom:1px solid var(--line)"><b class="mono" style="min-width:64px">' + esc(t[0]) + "</b><span>" + esc(t[1]) + "</span></div>"; }).join("") + "</div></div>" +
    '<div class="card"><h3>Tasks for this day</h3><div style="margin-top:10px">' + d.tasks.map(function (t) {
      return '<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span>' + chip(A_TAG[t.t], t.t === "quiz" ? "warn" : t.t === "prj" ? "hot" : "") + " <b>" + esc(t.label) + "</b>" + (t.note ? ' <span class="small muted">· ' + esc(t.note) + "</span>" : "") + "</span>" +
        (t.t === "quiz" ? '<a class="btn sm" href="ansys/quiz/' + t.id + '">' + (stu ? "Take quiz" : "Open quiz") + "</a>" : t.t === "prj" ? '<a class="btn sm" href="ansys/project">Project brief</a>' : '<a class="btn line sm" href="#a-' + t.ref + '" data-jump="a-' + t.ref + '">Steps below</a>') + "</div>";
    }).join("") + (sub ? '<p style="margin-top:10px">Your submission: ' + statusChip(sub) + "</p>" : "") + "</div></div>";
  d.tasks.forEach(function (t) {
    if (t.t !== "asg") return;
    var a = AP.asg[t.ref], steps = t.id === "W1a" ? a.steps.slice(0, 8) : a.steps;
    h += '<div class="card" id="a-' + t.ref + '"><p class="mono">' + esc(a.grp) + " assignment" + (t.id === "W1a" ? ", start today, submit on Day 7" : "") + "</p><h3 style=\"margin-top:4px\">" + esc(a.title) + "</h3><p style=\"margin-top:8px\"><b>Goal:</b> " + esc(a.goal) + "</p><p style=\"margin-top:6px\"><b>Given:</b> " + esc(a.given) + "</p>" +
      '<h4 class="dm-sub">Complete steps</h4>' + aOl(steps) +
      '<h4 class="dm-sub">Check values: your result should match</h4>' + aTbl(["Quantity", "Expected"], a.check) +
      '<h4 class="dm-sub">5 case conditions: run all</h4>' + aTbl(["Condition", "Expected result"], a.cases) +
      '<h4 class="dm-sub">5 submission rules</h4>' + aOl(a.rules) + "</div>";
  });
  h += '<div class="row" style="justify-content:space-between">' + (n > 1 ? '<a class="btn line sm" href="ansys/' + (n - 1) + '">Day ' + (n - 1) + "</a>" : "<span></span>") + (n < 18 ? '<a class="btn line sm" href="ansys/' + (n + 1) + '">Day ' + (n + 1) + "</a>" : "") + "</div></div>";
  render(h, function () { $$("[data-jump]").forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var el = document.getElementById(this.getAttribute("data-jump")); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }; }); });
}
function ansysQuizzes() {
  var rows = [];
  AP.days.forEach(function (d) { d.tasks.forEach(function (t) { if (t.t === "quiz") rows.push('<tr><td><a class="hot" href="ansys/quiz/' + t.id + '"><b>' + esc(quizName(t.id)) + "</b></a></td><td>" + esc(AP.quiz[t.id].title) + '</td><td><a href="ansys/' + d.n + '">Day ' + d.n + '</a></td><td><a class="btn sm" href="ansys/quiz/' + t.id + '">Open</a></td></tr>'); }); });
  render('<div class="page-head"><div><p class="mono">18 quizzes, 5 questions each</p><h1>ANSYS quizzes</h1><p>One quiz after every lecture. Student marks are in each batch, under Quizzes.</p></div></div><div class="table-wrap"><table><thead><tr><th>Quiz</th><th>Topic</th><th>Day</th><th></th></tr></thead><tbody>' + rows.join("") + "</tbody></table></div>");
}
function ansysQuiz(id) {
  var Q = AP.quiz[id]; if (!Q) return ansysQuizzes();
  var day = 0; AP.days.forEach(function (d) { d.tasks.forEach(function (t) { if (t.id === id) day = d.n; }); });
  var key = ME.role !== "student", L = "ABCD";
  render(aBack("All quizzes", "ansys/quizzes") + '<div class="page-head" style="margin-top:14px"><div><p class="mono">' + esc(quizName(id)) + ", day " + day + "</p><h1>" + esc(Q.title) + "</h1><p>" + (key ? "Trainer view: correct answers are shown." : "Pick one answer for each question, then check your score.") + "</p></div></div>" +
    '<div class="stack" id="qz">' + Q.qs.map(function (q, i) {
      return '<div class="card" data-q="' + i + '"><h3>' + (i + 1) + ". " + esc(q[0]) + '</h3><div style="margin-top:10px;display:grid;gap:6px">' + q[1].map(function (c, j) { return '<label class="row small" style="gap:10px;align-items:flex-start"><input type="radio" name="q' + i + '" value="' + j + '"' + (key && j === q[2] ? " checked" : "") + "> <span>" + L[j] + ". " + esc(c) + "</span></label>"; }).join("") + "</div>" +
        '<p class="small ans" style="margin-top:10px;' + (key ? "" : "display:none") + '"><b class="hot">Answer ' + L[q[2]] + ": " + esc(q[1][q[2]]) + ".</b> " + esc(q[3]) + "</p></div>";
    }).join("") + (key ? "" : '<div class="row"><button class="btn" type="button" id="qsub">Check my score</button><b id="qres"></b></div>') + "</div>",
    function () {
      var b = $("#qsub"); if (!b) return;
      b.onclick = function () {
        var sc = 0; Q.qs.forEach(function (q, i) {
          var c = $('[data-q="' + i + '"]'), s = c.querySelector("input:checked"), ok = s && +s.value === q[2]; if (ok) sc++;
          c.style.outline = "1px solid " + (ok ? "var(--ok)" : "var(--bad)"); c.querySelector(".ans").style.display = "block";
        });
        $("#qres").textContent = "Score: " + sc + " / " + Q.qs.length; b.textContent = "Check again";
      };
    });
}
function ansysKeys() {
  if (ME.role === "student") return render('<div class="empty">Answer keys are for trainers.</div>');
  render('<div class="page-head"><div><p class="mono">Trainer only</p><h1>Quiz answer keys</h1><p>All quizzes with correct answers and reasons.</p></div></div><div class="stack">' + quizIds().map(function (id) {
    var Q = AP.quiz[id];
    return '<div class="card"><h3>' + esc(quizName(id)) + ", " + esc(Q.title) + '</h3><ol style="margin-top:8px">' + Q.qs.map(function (q) { return "<li>" + esc(q[0]) + '<div class="small muted">Answer ' + "ABCD"[q[2]] + ": " + esc(q[1][q[2]]) + ". " + esc(q[3]) + "</div></li>"; }).join("") + "</ol></div>";
  }).join("") + "</div>");
}
function ansysRubric() {
  if (ME.role === "student") return render('<div class="empty">Rubrics are for trainers.</div>');
  render('<div class="page-head"><div><p class="mono">Trainer only</p><h1>Marking and rubrics</h1></div></div><div class="stack">' +
    '<div class="card"><h3>Every assignment (100 marks)</h3>' + aTbl(["Item", "Marks"], [["Result matches the hand calculation (within 5%, CFD 10%)", "30"], ["All 5 case conditions run and tabulated", "30"], ["Model setup quality (units, mesh, supports, loads)", "20"], ["Report: screenshots, tables, explanations", "10"], ["Submission rules followed (file names, links, on time)", "10"]]) + "</div>" +
    '<div class="card"><h3>Final project (100 marks)</h3>' + aTbl(["Part", "Marks"], AP.project.marking.map(function (m) { return [m[0], String(m[1])]; })) + "</div>" +
    '<div class="card"><h3>Where to mark</h3><p class="small muted" style="margin-top:6px">Open the batch, then Review submissions to give a grade and feedback or send work back for redo.' + (ANS.bid ? ' <a class="hot" href="b/' + esc(ANS.bid) + '/work">Review submissions</a>' : "") + "</p></div></div>");
}
function ansysProject() {
  var P = AP.project;
  render(aBack("Day-wise plan", "ansys") + '<div class="page-head" style="margin-top:14px"><div><p class="mono">Individual, days 17 and 18</p><h1>' + esc(P.title) + "</h1><p>" + esc(P.goal) + '</p></div></div><div class="stack">' +
    '<div class="card"><h3>Choose one track</h3>' + aTbl(["Track", "Example topics", "Main tool"], P.tracks) + "</div>" +
    '<div class="card"><h3>Complete steps</h3>' + aOl(P.steps) + "</div>" +
    '<div class="card"><h3>5 conditions: all required</h3>' + aOl(P.conditions) + "</div>" +
    '<div class="card"><h3>5 submission rules</h3>' + aOl(P.rules) + "</div>" +
    '<div class="card"><h3>Marking (100)</h3>' + aTbl(["Part", "Marks"], P.marking.map(function (m) { return [m[0], String(m[1])]; })) + "</div>" +
    (ANS.bid && ME.role === "student" ? '<div class="row"><a class="btn" href="b/' + esc(ANS.bid) + '">Submit your project (capstone box)</a></div>' : "") + "</div>");
}
async function ansysRoute(parts) {
  var p1 = parts[1];
  if (!p1) return ansysOverview();
  if (/^\d+$/.test(p1)) return ansysDay(+p1);
  if (p1 === "quiz" && ME.role === "student") { var qb = myBatchFor(await data.myBatches(), "ansys"), qd = quizIds().indexOf(parts[2]) + 1; if (qb && qd) { history.replaceState(null, "", ROOT + "b/" + qb.id + "/d/" + qd + "/quiz"); return route(); } }
  if (p1 === "quizzes" && ME.role === "student") { history.replaceState(null, "", ROOT + "quizzes"); return route(); }
  if (p1 === "quiz") return ansysQuiz(parts[2]);
  if (p1 === "quizzes") return ansysQuizzes();
  if (p1 === "keys") return ansysKeys();
  if (p1 === "rubric") return ansysRubric();
  if (p1 === "project") return ansysProject();
  return ansysOverview();
}
function ansysSeedCard() {
  return '<div class="card next" style="margin-bottom:18px"><div><h3>Apply the ANSYS day-wise plan</h3><p class="small muted" style="margin-top:4px">Fills all 18 days with the lecture plan and gives each day its assignment (APDL 1–4, Workbench 1–5, CFD 1–5, final project) with steps, case conditions and submission rules. Your video and file links are kept. Day titles and notes are replaced.</p></div><button class="btn" type="button" id="ansysSeed">Apply to 18 days</button></div>';
}
function bindAnsysSeed(cid) {
  var b = $("#ansysSeed"); if (!b) return;
  b.onclick = async function () {
    if (this.dataset.confirm !== "1") { this.dataset.confirm = "1"; this.textContent = "Tap again to confirm"; return; }
    this.disabled = true;
    try {
      var ops = []; for (var n = 1; n <= 18; n++) { var s = aDaySeed(n); ops.push({ type: "set", merge: true, path: "courses/" + cid + "/lessons/d" + n, data: { day: n, title: s.title, notes: s.notes } }); ops.push({ type: "set", merge: true, path: "courses/" + cid + "/assignments/d" + n, data: { day: n, title: s.atitle, instructions: s.ainst } }); }
      await DB.batchWrite(ops); toast("ANSYS day-wise plan applied to 18 days."); route();
    } catch (er) { fail(er); this.disabled = false; }
  };
}

})();

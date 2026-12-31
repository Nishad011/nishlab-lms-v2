/* Student portfolio layout. Shared by the portal (app.js) and the public page (portfolio.html). */
(function () {
"use strict";
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function initials(n) { var p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }
function safeImg(u) { return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(u || "") ? u : ""; }
function sec(t, body, more) { return '<section class="sec"><div class="sec-h"><h2>' + t + "</h2>" + (more || "") + "</div>" + body + "</section>"; }
function pic(p) {
  var u = safeImg(p.img); if (u) return '<img src="' + u + '" alt="' + esc(p.title) + '">';
  var ext = String(p.fileName || "").split(".").pop().toUpperCase().slice(0, 6);
  return '<span class="noimg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"/></svg>' + (ext ? "<b>" + esc(ext) + " file</b>" : "") + "</span>";
}
function list(rows, none) { return '<div class="list">' + (rows.length ? rows.join("") : '<p class="none">' + none + "</p>") + "</div>"; }
/* P: name, photo, headline, city, edu, about, open, items, certs, solved, rec. o: own, href(id), actions */
function page(P, o) {
  var L = P.items, sw = {}; L.forEach(function (p) { if (p.sw) sw[p.sw] = (sw[p.sw] || 0) + 1; });
  var skills = Object.keys(sw), ph = safeImg(P.photo);
  return '<div class="folio"><header class="fh"><div class="ph">' + (ph ? '<img src="' + ph + '" alt="' + esc(P.name) + '">' : esc(initials(P.name))) + (o.photo || "") + '</div><div class="grow"><h1>' + esc(P.name) + "</h1>" + (P.headline ? '<p class="fl">' + esc(P.headline) + "</p>" : "") + (P.city || P.edu ? '<p class="muted">' + [P.city, P.edu].filter(Boolean).map(esc).join(", ") + "</p>" : "") + (P.open ? '<p style="margin-top:8px"><span class="chip ok">Open to work</span></p>' : "") + "</div>" + (o.actions || "") + "</header>" + (o.notice || "") +
    '<div class="two"><div class="col">' + (P.about ? '<p class="about">' + esc(P.about) + "</p>" : "") +
    sec("Projects", L.length ? '<div class="projects">' + L.map(function (p) { return '<a class="proj" href="' + esc(o.href(p.id)) + '"><span class="im">' + pic(p) + '</span><b>' + esc(p.title) + '</b><span class="muted small">' + [p.sw, p.grade ? "grade " + p.grade : ""].filter(Boolean).map(esc).join(", ") + (o.own ? (p.public ? " (public)" : " (only you)") : "") + "</span></a>"; }).join("") + "</div>" : '<div class="list"><p class="none">' + (o.own ? "Add your first project. A picture and two lines are enough." : "No projects here yet.") + "</p></div>", o.add) + '</div><div class="col">' +
    (skills.length ? sec("Skills", list(skills.map(function (x) { return '<div class="item"><b class="grow">' + esc(x) + '</b><span class="muted small">' + sw[x] + (sw[x] === 1 ? " project" : " projects") + "</span></div>"; }))) : "") +
    (o.own || (P.certs || []).length ? sec("Certificates", list((P.certs || []).map(function (c) { return '<a class="item" href="' + esc("verify?id=" + encodeURIComponent(c.id)) + '" target="_blank" rel="noopener"><span class="grow"><b>' + esc(c.title) + '</b><br><span class="muted small">' + esc(c.id) + "</span></span></a>"; }), "You get one when your course is complete.")) : "") +
    (o.own || (P.solved || []).length ? sec("Weekly challenges solved", list((P.solved || []).map(function (w) { return '<div class="item"><span class="wk">W' + esc(w.w) + '</span><b class="grow">' + esc(w.t) + "</b></div>"; }), "None yet.")) : "") +
    (P.rec ? sec("Class record", '<div class="facts2">' + (P.rec.quiz == null ? "" : "<span><b>" + esc(P.rec.quiz) + "%</b>quiz average</span>") + (P.rec.att == null ? "" : "<span><b>" + esc(P.rec.att) + "%</b>attendance</span>") + "</div>") : "") + "</div></div></div>";
}
function project(p, o) {
  return '<div class="folio pjt"><div class="page-head"><div><h1>' + esc(p.title) + "</h1><p>" + [p.sw, p.grade ? "grade " + p.grade + " from the trainer" : ""].filter(Boolean).map(esc).join(", ") + "</p></div>" + (o.actions || "") + '</div><div class="im big">' + pic(p) + "</div>" + (p.desc ? '<div class="doc"><h2>What I did</h2><p>' + esc(p.desc) + "</p></div>" : "") + (o.files ? '<div class="row" style="margin-top:20px">' + o.files + "</div>" : "") + "</div>";
}
window.NL_FOLIO = { page: page, project: project };
})();

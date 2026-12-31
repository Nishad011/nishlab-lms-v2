// NISHLAB LMS demo. Course content is real (from the files one folder up); people, dates and grades are samples.
// Nothing is sent anywhere: the state lives in this browser and "Reset demo" clears it.
const AP = window.NL_ANSYS_PLAN, SYL = window.NL_SYLLABUS, SPM = window.NL_COURSE_PLANS.spm;
const COURSE = Object.fromEntries(SYL.map((c) => [c.id, c]));
const NOW = 7, KEY = 'nishlab-demo-5';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (q) => document.querySelector(q);
const ini = (n) => n.split(' ').map((x) => x[0]).slice(0, 2).join('');
const dateOf = (d, now = NOW) => { const t = new Date(); t.setDate(t.getDate() + (d - now) * 2); return t; };
const short = (t) => t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const name = (t) => t.replace(/^(APDL|Workbench|CFD|Capstone): /, '').replace(/^./, (c) => c.toUpperCase());

/* ---------- data ---------- */
const ME = 'Aarav Shah';
const ANSYS = [ME, 'Priya Nair', 'Rohan Patil', 'Sneha Kulkarni', 'Farhan Sheikh', 'Kavya Iyer', 'Nikhil Joshi', 'Meera Desai'];
const MISS = { 'Aarav Shah': [3], 'Rohan Patil': [2, 5], 'Sneha Kulkarni': [3, 4, 6], 'Kavya Iyer': [5], 'Meera Desai': [1] };
const LATE = { 'Sneha Kulkarni': 4, 'Rohan Patil': 5, 'Kavya Iyer': 6 };
const seedEntries = () => [
  { who: 'Priya Nair', ans: 250, ok: true, file: 'plate_priya.wbpz', model: null }, { who: 'Farhan Sheikh', ans: 251.2, ok: true, file: 'plate_farhan.wbpz', model: null },
  { who: 'Nikhil Joshi', ans: 300, ok: false, file: '', model: null }, { who: 'Meera Desai', ans: 251, ok: true, file: '', model: null }];
const BEFORE = { 'Priya Nair': 200, 'Farhan Sheikh': 150, 'Nikhil Joshi': 150, 'Meera Desai': 100, 'Kavya Iyer': 100, 'Rohan Patil': 50, 'Sneha Kulkarni': 0 };
const fresh = () => ({
  seen: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, joined: false, quiz: { Q1: 5, Q2: 4, Q3: 4, Q4: 5, L5: 4, Q5: 4 }, pick: {},
  chal: { 1: { ans: 126, ok: true, model: 50 }, 2: { ans: 268, ok: true, model: 0 } }, entries: seedEntries(), next: {}, prof: seedProfile(),
  work: {
    A1: { st: 'graded', grade: 'A', fb: 'Deflection matches the formula. Good, clean mesh.', file: 'beam_aarav.pdf' },
    A2: { st: 'graded', grade: 'B', fb: 'Member forces are right. Label the supports next time.', file: 'truss_aarav.pdf' },
    A3: { st: 'graded', grade: 'A', fb: 'Convergence study is very good.', file: 'plate_aarav.pdf' },
    A4: { st: 'redo', fb: 'The contact between the two walls is missing. Add it and send again.', file: 'wall_aarav.pdf' },
    W1a: { st: 'review', file: 'bracket_static.wbpz' }
  },
  queue: [
    { id: 'q1', who: 'Priya Nair', ref: 'A4', file: 'wall_priya.pdf', note: 'I used 3 layers. Please check the film coefficient.' },
    { id: 'q2', who: 'Farhan Sheikh', ref: 'W1a', file: 'bracket_farhan.wbpz', note: '' },
    { id: 'q3', who: ME, ref: 'W1a', file: 'bracket_static.wbpz', note: 'Factor of safety is 2.1.' }
  ],
  away: MISS, today: {}, saved: false,
  batches: [
    { id: 'ansys', c: 'ansys', t: 'Farida Khan', day: NOW, n: 8, time: '9:00 PM', on: 'Alternate days' },
    { id: 'spm', c: 'spm', t: 'Farida Khan', day: 4, n: 5, time: '8:00 AM', on: 'Sat and Sun' },
    { id: 'autocad', c: 'autocad', t: '', day: 0, n: 4, time: '7:00 PM', on: 'Mon to Fri' }
  ],
  waiting: [{ n: 'Ishaan Mehta', c: 'autocad' }, { n: 'Zoya Ansari', c: 'autocad' }, { n: 'Dev Rao', c: 'solidworks' }],
  trainers: [{ n: 'Farida Khan', s: 'ANSYS, SPM Design', ok: true }, { n: 'Vikram Sethi', s: 'AutoCAD, SolidWorks', ok: false }],
  certs: [{ id: 'NLC-DEMO-001', n: ME, c: 'solidworks' }], ready: [{ n: 'Tanvi More', c: 'solidworks' }, { n: 'Yusuf Qureshi', c: 'solidworks' }]
});
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch {} S = S || fresh();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

const dayPlan = (n) => AP.days[n - 1];
const asgOf = (n) => dayPlan(n).tasks.find((t) => t.t === 'asg');
const quizOf = (n) => dayPlan(n).tasks.find((t) => t.t === 'quiz');
const dayOf = (id) => AP.days.find((d) => d.tasks.some((t) => t.id === id)).n;
const asgName = (id) => { if (id === 'W1a') return 'Static structural, first part'; const t = AP.days.flatMap((d) => d.tasks).find((x) => x.id === id), a = AP.asg[t.ref]; return a ? a.title.replace(/^./, (c) => c.toUpperCase()) : t.label; };
const asgData = (id) => AP.asg[AP.days.flatMap((d) => d.tasks).find((x) => x.id === id).ref] || AP.asg.W1;
const ST = { todo: ['To do', ''], redo: ['Send again', 'bad'], review: ['In review', 'blue'], graded: ['Graded', 'ok'] };
const wst = (id) => S.work[id]?.st || 'todo';
const stepsOf = (n) => {
  const q = quizOf(n), a = asgOf(n), out = [{ k: 'class', t: 'Class', s: n === NOW ? 'Today, 9 PM' : n < NOW ? 'Attended' : short(dateOf(n)), ok: n < NOW || (n === NOW && S.joined) }, { k: 'watch', t: 'Recording', s: '1 hr 52 min', ok: !!S.seen[n] }];
  if (n < NOW && MISS[ME].includes(n)) out[0].s = 'Missed';
  if (q) out.push({ k: 'quiz', t: 'Quiz', s: S.quiz[q.id] != null ? S.quiz[q.id] + ' of ' + AP.quiz[q.ref].qs.length + ' right' : AP.quiz[q.ref].qs.length + ' questions', ok: S.quiz[q.id] != null });
  if (a) out.push({ k: 'work', t: 'Assignment', s: ST[wst(a.id)][0], ok: ['review', 'graded'].includes(wst(a.id)) });
  return out;
};
const dayDone = (n) => n <= NOW && stepsOf(n).every((s) => s.ok);
const doneDays = () => AP.days.filter((d) => dayDone(d.n)).length;
const attPct = (w) => Math.round((NOW - 1 - (S.away[w] || []).length) / (NOW - 1) * 100);
const allWork = () => AP.days.filter((d) => asgOf(d.n)).map((d) => ({ id: asgOf(d.n).id, day: d.n, st: wst(asgOf(d.n).id) }));

/* ---------- drawing: a small finite element plot for each kind of lesson ---------- */
const hue = (v) => { const s = [[43, 83, 190], [52, 160, 200], [84, 178, 106], [240, 200, 60], [226, 88, 34]], p = Math.max(0, Math.min(.999, v)) * 4, i = p | 0, f = p - i; return 'rgb(' + s[i].map((c, k) => Math.round(c + (s[i + 1][k] - c) * f)) + ')'; };
function fea(kind) {
  if (kind === 'truss') return '<svg class="fea" viewBox="0 0 400 180" role="img" aria-label="Truss result plot"><g fill="none" stroke-width="7" stroke-linecap="round"><path d="M90 140L200 40L310 140" stroke="#2b53be"/><path d="M90 140H310" stroke="#e25822"/></g><g fill="#fff" stroke="#1b1c20" stroke-width="2"><circle cx="90" cy="140" r="6"/><circle cx="310" cy="140" r="6"/><circle cx="200" cy="40" r="6"/></g><path d="M200 6v24M194 22l6 8 6-8M90 147l-10 16h20zM76 165h28M296 165h28" fill="none" stroke="#1b1c20" stroke-width="1.8"/><circle cx="310" cy="155" r="7" fill="none" stroke="#1b1c20" stroke-width="1.8"/></svg>';
  const nx = kind === 'plate' ? 32 : 26, ny = kind === 'plate' ? 7 : 6; let P, V, extra = '';
  if (kind === 'plate') { P = (u, v) => { const t = u * 4, k = Math.min(3, t | 0), f = k % 2 ? 1 - (t - k) : t - k, z = .4478, h = f < .5 ? 2 * f * z : z + (2 * f - 1) * (Math.PI / 2 - z), a = [h, Math.PI - h, Math.PI + h, -h][k], c = Math.cos(a), s = Math.sin(a), R = Math.min(150 / Math.max(.001, Math.abs(c)), 72 / Math.max(.001, Math.abs(s))), r = 24 + (R - 24) * v * v; return [200 + r * c, 90 + r * s]; }; V = (u, v) => { const [x, y] = P(u, v), r = Math.hypot(x - 200, y - 90), t = Math.atan2(y - 90, x - 200), k = (24 / r) ** 2; return ((1 + k) / 2 - (1 + 3 * k * k) / 2 * Math.cos(2 * t)) / 3; }; }
  else if (kind === 'wall') { P = (u, v) => [70 + 260 * u, 25 + 130 * v]; V = (u) => u < .3 ? 1 - u * .5 : u < .7 ? .85 - (u - .3) * 1.7 : .17 - (u - .7) * .5; }
  else if (kind === 'pipe') { P = (u, v) => [30 + 340 * u, 45 + 90 * v]; V = (u, v) => { const d = Math.min(1, .15 + u * 1.4), y = Math.abs(2 * v - 1); return Math.min(1, (1 - y ** (2 + 10 * (1 - d))) * (.55 + .45 * d)); }; }
  else { const m = kind === 'mode'; P = (u, v) => { const w = m ? 34 * (Math.sin(4.69 * u) - Math.sinh(4.69 * u) - 1.018 * (Math.cos(4.69 * u) - Math.cosh(4.69 * u))) / 2 : 46 * u * u * (3 - u) / 2, sl = m ? 0 : 46 * (6 * u - 3 * u * u) / 2 / 310; return [48 + 310 * u - (v - .5) * 36 * -sl, (m ? 92 : 58) + w + (v - .5) * 36]; }; V = m ? (u, v) => Math.abs(P(u, .5)[1] - 92) / 36 : (u, v) => (1 - u) * Math.abs(2 * v - 1); extra = '<path d="M46 ' + (m ? '62V122' : '28V88') + '" stroke="#1b1c20" stroke-width="3"/>' + [0, 1, 2, 3, 4, 5].map((i) => { const y = (m ? 66 : 32) + i * 10; return '<path d="M45 ' + y + 'l-9 8" stroke="#1b1c20" stroke-width="1.2"/>'; }).join(''); }
  let q = ''; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => P(a / nx, b / ny).map((z) => z.toFixed(1)).join()); q += '<path d="M' + c.join('L') + 'Z" fill="' + hue(V((i + .5) / nx, (j + .5) / ny)) + '"/>'; }
  return '<svg class="fea" viewBox="' + (kind === 'beam' ? '0 12 400 134' : '0 0 400 180') + '" role="img" aria-label="Analysis result plot"><g stroke="#fff" stroke-opacity=".45" stroke-width=".6">' + q + '</g>' + extra + '</svg>';
}
const kindOf = (n) => ({ 1: 'plate', 3: 'truss', 4: 'plate', 5: 'wall', 8: 'wall', 9: 'mode', 14: 'wall' }[n] || (n > 11 && n < 17 ? 'pipe' : 'beam'));

/* ---------- small parts ---------- */
const PATH = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', work: 'M8 4h8v3H8zM8 5H5v15h14V5h-3M8.5 13l2.5 2.5 4.5-5', play: 'M4 5h16v14H4zM10 9.2v5.6l5-2.8z', cert: 'M12 14a5 5 0 100-10 5 5 0 000 10zM9 13l-1.5 7 4.5-2.5 4.5 2.5L15 13', book: 'M5 4h13v16H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h11', find: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l4 4', group: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 010 6.300M18 14.500c2.200.8 3.500 2.600 3.500 5.500', box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10', file: 'M6 3h8l4 4v14H6zM14 3v4h4', next: 'M9 5l7 7-7 7', quiz: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 113.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.8v.1', flag: 'M6 21V4h11l-2.5 4L17 12H6', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20c.6-3.8 3.5-5.5 7.5-5.5s6.9 1.7 7.5 5.5', link: 'M10 14l4-4M8.5 11.5L6 14a3 3 0 004.2 4.200l2.5-2.500M15.5 12.5L18 10a3 3 0 00-4.200-4.200l-2.5 2.5', edit: 'M5 19l1-4L16 5l3 3L9 18z', eye: 'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.500 6-9.500 6-9.500-6-9.500-6zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', cam: 'M4 8h4l1.5-2.500h5L16 8h4v11H4zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z', check: 'M5 12.500l4.500 4.500L19 7.500', plus: 'M12 5v14M5 12h14', video: 'M3 6h12v12H3zM15 10.500l6-3.500v10l-6-3.500', back: 'M15 5l-7 7 7 7'
};
const ico = (k) => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + PATH[k] + '"/></svg>';
const mark = (st) => { const c = { graded: '#19754a', done: '#19754a', review: '#2b5cc7', redo: '#b92f28', now: '#cc4a06' }[st]; if (st === 'graded' || st === 'done') return '<svg class="dot" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="' + c + '"/><path d="M4.600 8.300l2.300 2.300 4.500-4.800" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></svg>'; if (!c) return '<svg class="dot" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="#9a9da6" stroke-width="1.500"/></svg>'; return '<svg class="dot" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="' + c + '" stroke-width="1.700"/><path d="M8 8V4a4 4 0 010 8z" fill="' + c + '"/></svg>'; };
const tag = (t, c) => '<span class="tag ' + (c || '') + '">' + esc(t) + '</span>';
const bar = (p) => '<div class="bar" role="img" aria-label="' + p + ' percent"><i style="width:' + p + '%"></i></div>';
const btn = (t, attr, cls) => '<button type="button" class="btn ' + (cls || '') + '" ' + attr + '>' + t + '</button>';
const go = (p) => 'data-go="' + p + '"', act = (a, v) => 'data-act="' + a + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '');
const sec = (t, body, more) => '<section class="sec"><div class="st"><h2>' + t + '</h2>' + (more || '') + '</div>' + body + '</section>';
const more = (t, p) => '<button type="button" class="more" ' + go(p) + '>' + t + '</button>';
const av = (n) => '<span class="av" aria-hidden="true">' + ini(n) + '</span>';
const code = (c) => '<span class="code" aria-hidden="true">' + COURSE[c].code.replace('ANSYS', 'AN').replace('ACAD', 'AC').replace('SPM', 'SP') + '</span>';
const cname = (c) => ({ ansys: 'ANSYS Workbench', solidworks: 'SolidWorks', autocad: 'AutoCAD', spm: 'SPM Design' }[c]);
const head = (t, s, right) => '<div class="head"><div><h1>' + t + '</h1>' + (s ? '<p>' + s + '</p>' : '') + '</div>' + (right || '') + '</div>';
const tabs = (list, on, base) => '<div class="tabs" role="tablist">' + list.map(([k, t]) => '<button type="button" role="tab" aria-selected="' + (k === on) + '" ' + go(base + '/' + k) + '>' + t + '</button>').join('') + '</div>';
const list = (rows, none) => '<div class="list">' + (rows.length ? rows.join('') : '<div class="empty">' + none + '</div>') + '</div>';

/* ---------- student ---------- */
const workRow = (w) => '<button type="button" class="item" ' + go('day/' + w.day + '/work') + '>' + mark(w.st) + '<span class="grow"><span class="b">' + esc(asgName(w.id)) + '</span><br><span class="mut sm">Day ' + w.day + (w.st === 'todo' ? w.day > NOW ? ', class on ' + short(dateOf(w.day)) : ', due ' + short(dateOf(w.day + 1)) : '') + '</span></span><span class="end">' + (w.st === 'graded' ? '<b class="b" style="color:var(--ink)">Grade ' + S.work[w.id].grade + '</b>' : w.day > NOW ? '' : tag(...ST[w.st])) + '</span></button>';
const openWork = () => allWork().filter((w) => w.day <= NOW && (w.st === 'todo' || w.st === 'redo')).sort((a, b) => (a.st === 'redo' ? -1 : 1));
const student = {
  home() {
    const next = stepsOf(NOW).find((s) => !s.ok), d = dayPlan(NOW), todo = openWork().map(workRow), q = quizOf(NOW);
    if (S.quiz[q.id] == null) todo.push('<button type="button" class="item" ' + go('day/' + NOW + '/quiz') + '>' + mark('todo') + '<span class="grow"><span class="b">Quiz: ' + esc(AP.quiz[q.ref].title) + '</span><br><span class="mut sm">Day ' + NOW + ', ' + AP.quiz[q.ref].qs.length + ' questions</span></span><span class="end">' + tag('To do') + '</span></button>');
    const fb = allWork().filter((w) => S.work[w.id]?.fb).slice(-3).reverse(), p = Math.round(doneDays() / 18 * 100);
    return head('Hi, ' + ME.split(' ')[0], new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })) +
      '<section class="next"><div><p class="when">' + (S.joined ? 'Day 7, continue' : 'Class today at 9:00 PM') + '</p><h2>' + esc(name(d.title)) + '</h2><p class="mut">ANSYS Workbench, day 7 of 18, with Farida Khan</p><div class="row">' + (S.joined ? (next ? btn('Continue: ' + next.t.toLowerCase(), go('day/7/' + next.k), 'go big') : btn('Day 7 is complete, see all lessons', go('course/ansys'), 'big')) : btn(ico('video') + 'Join class', act('join'), 'go big')) + btn('See the plan', go('day/7/class'), 'big hide-m') + '</div></div><div class="pic">' + fea('beam') + '</div></section>' +
      '<div class="two"><div class="stack">' + sec('To do', list(todo, 'Nothing pending. Your next class is day 8.'), more('All work', 'work')) + sec('Weekly challenge', '<div class="list">' + challengeCard() + '</div>') +
      sec('Next classes', list([8, 9, 10].map((n) => '<button type="button" class="item" ' + go('day/' + n + '/class') + '><span class="grow"><span class="b">' + esc(name(dayPlan(n).title)) + '</span><br><span class="mut sm">Day ' + n + ', ' + dayPlan(n).mod + '</span></span><span class="end">' + short(dateOf(n)) + ', 9 PM</span></button>')), more('All lessons', 'course/ansys')) + '</div>' +
      '<div class="stack">' + sec('My courses', '<div class="panel" style="display:grid;gap:16px">' + [['ansys', doneDays() + ' of 18 days done', p], ['solidworks', 'Completed', 100]].map(([c, t, x]) => '<button type="button" ' + go('course/' + c) + ' style="display:grid;gap:8px"><span class="row">' + code(c) + '<span class="grow"><span class="b">' + cname(c) + '</span><br><span class="mut sm">' + t + '</span></span></span>' + bar(x) + '</button>').join('') + '<div class="row sm" style="border-top:1px solid var(--line);padding-top:12px;justify-content:space-between"><span class="mut">Attendance</span><span class="b num">' + attPct(ME) + '%</span></div></div>') +
      sec('Latest feedback', '<div class="list">' + fb.map((w) => '<button type="button" class="item" ' + go('day/' + w.day + '/work') + '><span class="grow"><span class="b">' + esc(asgName(w.id)) + '</span><br><span class="mut sm">' + esc(S.work[w.id].fb) + '</span></span></button>').join('') + '</div>') + '</div></div>';
  },
  course(c, tab) {
    tab = tab || 'lessons'; const C = COURSE[c], an = c === 'ansys', done = an ? doneDays() : C.lessons.length, p = Math.round(done / C.lessons.length * 100);
    const T = [['lessons', 'Lessons'], ['recordings', 'Recordings'], ['about', 'About']];
    let body;
    if (tab === 'about') body = '<div class="doc"><p>' + esc(C.summary) + '</p><div><h2>What you learn</h2><ol>' + C.learn.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol></div><div><h2>Software</h2><p>' + esc(C.tools) + '</p></div><div><h2>Final project</h2><p>' + esc(C.capstone) + '</p></div></div>';
    else if (tab === 'recordings') body = list(C.lessons.filter((l) => !an || l.day < NOW || (l.day === NOW && S.joined)).map((l) => '<button type="button" class="item" ' + (an ? go('day/' + l.day + '/watch') : act('say', 'This demo has full lessons for ANSYS only')) + '>' + ico('play') + '<span class="grow b">' + esc(an ? name(dayPlan(l.day).title) : l.title) + '</span><span class="end">Day ' + l.day + '</span></button>').reverse());
    else if (!an) body = list(C.lessons.map((l) => '<button type="button" class="item" ' + act('say', 'This demo has full lessons for ANSYS only') + '>' + mark('done') + '<span class="day num">' + l.day + '</span><span class="grow b">' + esc(l.title) + '</span></button>'));
    else { let m = ''; body = '<div class="list">' + AP.days.map((d) => { const st = dayDone(d.n) ? 'done' : d.n <= NOW ? 'now' : '', left = d.n <= NOW ? stepsOf(d.n).filter((s) => !s.ok).map((s) => s.t.toLowerCase()) : []; const g = d.mod !== m ? '<div class="grp">' + (m = d.mod) + '<span class="mut">' + AP.days.filter((x) => x.mod === m).length + '</span></div>' : ''; return g + '<button type="button" class="item" ' + go('day/' + d.n) + '>' + mark(st) + '<span class="day num">' + d.n + '</span><span class="grow b">' + esc(name(d.title)) + '</span><span class="end">' + (d.n === NOW ? tag('Today', 'or') : left.length ? '<span class="hide-m">' + left.join(', ') + ' left</span>' + tag('Pending', 'bad') : d.n > NOW ? short(dateOf(d.n)) : '') + '</span></button>'; }).join('') + '</div>'; }
    return head(cname(c), done + ' of ' + C.lessons.length + ' days done', an ? btn('Continue day 7', go('day/7'), 'go hide-m') : btn('See certificate', go('certificates'), 'hide-m')) + '<div style="margin:-6px 0 18px">' + bar(p) + '</div>' + tabs(T, tab, 'course/' + c) + body;
  },
  day(n, k) {
    n = +n || NOW; const d = dayPlan(n), st = stepsOf(n), cur = st.find((s) => s.k === k) || (n <= NOW && st.find((s) => !s.ok)) || st[0], i = st.indexOf(cur), after = st[i + 1];
    let body = '', nx = '';
    const cont = after ? btn('Next: ' + after.t.toLowerCase() + ico('next'), go('day/' + n + '/' + after.k), 'go big') : n < 18 ? btn('Next: day ' + (n + 1) + ico('next'), go('day/' + (n + 1)), 'big') : '';
    if (cur.k === 'class') {
      body = '<div class="row panel" style="margin-bottom:20px;flex-wrap:wrap">' + av('Farida Khan') + '<span class="grow"><span class="b">' + (n === NOW ? 'Today' : short(dateOf(n))) + ', 9:00 to 11:00 PM</span><br><span class="mut sm">Farida Khan, on Google Meet</span></span>' + (n === NOW && S.joined ? tag('You are marked present', 'ok') : n < NOW ? (MISS[ME].includes(n) ? tag('You missed this class', 'bad') : tag('Attended', 'ok')) : '') + '</div><h2>What we do in this class</h2><ul class="agenda">' + d.topics.map((t) => '<li><span class="num">' + t[0] + '</span><span>' + esc(t[1]) + '</span></li>').join('') + '</ul>';
      nx = n === NOW && !S.joined ? btn(ico('video') + 'Join class', act('join'), 'go big') : n > NOW ? '<p class="mut" style="display:block">This class opens on ' + short(dateOf(n)) + '.</p>' : cont;
    } else if (cur.k === 'watch') {
      const can = n < NOW || (n === NOW && S.joined);
      body = can ? '<div class="player">' + fea(kindOf(n)) + (playing === n ? '' : '<button type="button" class="play" aria-label="Play recording" ' + act('play', n) + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button>') + '<div class="ctl"><span>' + (playing === n ? 'Playing' : 'Day ' + n) + '</span><div class="bar"><i class="' + (playing === n ? 'run' : '') + '" style="width:' + (S.seen[n] || playing === n ? 100 : 0) + '%"></i></div><span class="num">1:52:10</span></div></div><div style="margin-top:20px"><h2>Files for practice</h2><div class="list" style="margin-top:6px">' + ['Class notes.pdf', 'Practice model.stp'].map((f) => '<button type="button" class="item" ' + act('say', 'Files open in the real LMS') + '>' + ico('file') + '<span class="grow">' + f + '</span><span class="end">Open</span></button>').join('') + '</div></div>' : '<div class="empty">The recording comes here after the class.' + btn('See the class plan', go('day/' + n + '/class')) + '</div>';
      nx = !can ? '' : S.seen[n] ? cont : btn(ico('check') + 'I have watched it', act('seen', n), 'go big');
    } else if (cur.k === 'quiz') {
      const t = quizOf(n), Q = AP.quiz[t.ref], sc = S.quiz[t.id], pk = S.pick[t.id] || {}, res = sc != null && Object.keys(pk).length === Q.qs.length, ans = Object.keys(pk).length;
      if (n > NOW) body = '<div class="empty">This quiz opens after class on ' + short(dateOf(n)) + '.</div>';
      else if (sc != null && !res) { body = '<div class="empty"><h1>' + sc + ' of ' + Q.qs.length + ' right</h1>' + esc(Q.title) + btn('Try the quiz again', act('requiz', t.id)) + '</div>'; nx = cont; }
      else { body = '<p class="mut">' + esc(Q.title) + (res ? '. You got <b style="color:var(--ink)">' + sc + ' of ' + Q.qs.length + '</b> right.' : '. ' + ans + ' of ' + Q.qs.length + ' answered.') + '</p>' + Q.qs.map((q, a) => '<div class="q" role="radiogroup" aria-label="Question ' + (a + 1) + '"><h3>' + (a + 1) + '. ' + esc(q[0]) + '</h3>' + q[1].map((o, b) => '<button type="button" role="radio" aria-checked="' + (pk[a] === b) + '" class="opt ' + (res ? (b === q[2] ? 'right' : pk[a] === b ? 'wrong' : '') : '') + '" ' + (res ? 'disabled' : act('pick', t.id + '|' + a + '|' + b)) + '><span class="ring"></span>' + esc(o) + '</button>').join('') + (res ? '<p class="mut sm">' + esc(q[3]) + '</p>' : '') + '</div>').join('') + (res && Q.src ? '<p class="sm" style="margin-top:14px">Read more: <a href="' + Q.src[1] + '" target="_blank" rel="noopener">' + esc(Q.src[0]) + '</a></p>' : ''); nx = res ? cont : btn(ans < Q.qs.length ? (Q.qs.length - ans) + ' questions left' : 'Check my answers', act('score', t.id) + (ans < Q.qs.length ? ' disabled' : ''), 'go big'); }
    } else {
      const t = asgOf(n), a = asgData(t.id), w = S.work[t.id], s = wst(t.id), can = n <= NOW && (s === 'todo' || s === 'redo');
      body = (w?.fb ? '<div class="panel" style="margin-bottom:20px"><div class="row" style="margin-bottom:6px">' + av('Farida Khan') + '<span class="b grow">Farida Khan</span>' + (s === 'graded' ? tag('Grade ' + w.grade, 'ok') : tag(...ST[s])) + '</div><p>' + esc(w.fb) + '</p>' + (s === 'graded' ? '<div style="margin-top:12px">' + (S.prof.projects.some((p) => p.ref === t.id) ? btn(ico('check') + 'In your portfolio', go('profile')) : btn(ico('plus') + 'Add to portfolio', act('addRef', t.id))) + '</div>' : '') + '</div>' : '') +
        '<div class="doc"><div><h1 style="font-size:20px">' + esc(asgName(t.id)) + '</h1><p style="margin-top:6px">' + esc(a.goal) + '</p></div><div><h2>Given</h2><p>' + esc(a.given) + '</p></div><details><summary class="b" style="cursor:pointer;min-height:32px">Steps (' + a.steps.length + ')</summary><ol style="margin-top:8px">' + a.steps.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol></details>' +
        '<div><h2>Check your result</h2><div class="tw"><table><tbody>' + a.check.map((x) => '<tr><td style="white-space:normal">' + esc(x[0]) + '</td><td class="b" style="white-space:normal">' + esc(x[1]) + '</td></tr>').join('') + '</tbody></table></div></div>' +
        '<div><h2>Your file</h2>' + (n > NOW ? '<p class="mut">You can send this after class on ' + short(dateOf(n)) + '.</p>' : draft[t.id] || (w && !can) ? '<div class="file">' + ico('file') + '<span class="grow cut b">' + esc(draft[t.id] || w.file) + '</span>' + (can ? '<button type="button" class="mut" ' + act('unfile', t.id) + '>Remove</button>' : tag(...ST[s])) + '</div>' : '<div class="drop"><p class="b">Add your result file</p><p class="mut sm">PDF, STEP, WBPZ, image or ZIP, up to 20 MB</p><div class="row"><label class="btn" style="cursor:pointer">Choose file<input type="file" hidden data-file="' + t.id + '"></label>' + btn('Use a sample file', act('sample', t.id)) + '</div></div>') + '</div></div>';
      nx = can ? btn('Send to trainer', act('send', t.id) + (draft[t.id] ? '' : ' disabled'), 'go big') : n <= NOW ? cont : '';
    }
    return head('Day ' + n + ': ' + esc(name(d.title)), d.mod === 'Workbench' ? 'ANSYS Workbench' : 'ANSYS Workbench, ' + d.mod + ' module') + '<div class="steps" aria-label="Steps for this day">' + st.map((s) => '<button type="button" ' + (s === cur ? 'aria-current="step" ' : '') + go('day/' + n + '/' + s.k) + '>' + mark(s.ok ? 'done' : s === cur ? 'now' : '') + '<span><b>' + s.t + '</b><small>' + s.s + '</small></span></button>').join('') + '</div>' +
      '<div class="two ' + (nx ? 'hasnext' : '') + '"><div>' + body + (nx ? '<div class="nextbar"><span class="mut">Step ' + (i + 1) + ' of ' + st.length + '</span>' + nx + '</div>' : '') + '</div><aside class="hide-m">' + sec(d.mod, list(AP.days.filter((x) => x.mod === d.mod).map((x) => '<button type="button" class="item" ' + (x.n === n ? 'style="background:var(--or-s)" ' : '') + go('day/' + x.n) + '>' + mark(dayDone(x.n) ? 'done' : x.n <= NOW ? 'now' : '') + '<span class="grow sm">' + x.n + '. ' + esc(name(x.title)) + '</span></button>')), more('All lessons', 'course/ansys')) + '</aside></div>';
  },
  work() {
    const all = allWork(), G = [['Needs you', openWork()], ['In review', all.filter((w) => w.st === 'review')], ['Graded', all.filter((w) => w.st === 'graded')], ['Coming later', all.filter((w) => w.day > NOW)]];
    return head('My work', 'Every assignment in one place') + '<div class="list">' + G.filter((g) => g[1].length).map((g) => '<div class="grp">' + g[0] + '<span class="mut">' + g[1].length + '</span></div>' + g[1].map(workRow).join('')).join('') + '</div>';
  },
  quizzes: () => quizPage(), challenge: () => challengePage(), profile: (a) => profilePage(a),
  certificates() {
    const mine = S.certs.filter((c) => c.n === ME), an = mine.some((c) => c.c === 'ansys');
    return head('Certificates', '') + '<div class="two"><div class="stack">' + mine.map(certCard).join('') + '</div>' + (an ? '' : sec('ANSYS Workbench', '<div class="panel" style="display:grid;gap:14px"><p class="mut">You get this certificate when all three are done.</p>' + [['Attendance 75% or more', attPct(ME) + '%', attPct(ME) >= 75], ['All 18 days finished', doneDays() + ' of 18', false], ['Final project reviewed', 'Day 18', false]].map((x) => '<div class="row">' + mark(x[2] ? 'done' : '') + '<span class="grow">' + x[0] + '</span><span class="mut num">' + x[1] + '</span></div>').join('') + '</div>')) + '</div>';
  }
};
const certCard = (c) => '<div class="cert"><img src="../logo.png" alt=""><p class="b">NISHLAB CREATIONS</p><p class="mut">Certificate of completion</p><p class="name">' + esc(c.n) + '</p><p>has completed <b class="b">' + esc(COURSE[c.c].title) + '</b></p><p class="mut sm">' + COURSE[c.c].days + ' days, ' + COURSE[c.c].hours + ' hours</p><p class="mut sm num" style="margin-top:10px">Sample certificate, ID ' + esc(c.id) + '</p></div>';

/* ---------- trainer ---------- */
const qrow = (q, on) => '<button type="button" class="item" ' + (on ? 'aria-current="true" ' : '') + go('review/' + q.id) + '>' + av(q.who) + '<span class="grow"><span class="b">' + q.who + '</span><br><span class="mut sm">' + esc(asgName(q.ref)) + ', day ' + dayOf(q.ref) + '</span></span></button>';
const trainer = {
  challenge: () => trainerChallenge(), student: (w) => folio(personOf(w), false),
  home() {
    return head('Hi, Farida', '2 batches running') + '<section class="next"><div><p class="when">Today at 9:00 PM</p><h2>' + esc(name(dayPlan(NOW).title)) + '</h2><p class="mut">ANSYS Workbench, day 7 of 18, 8 students</p><div class="row">' + (S.saved ? btn(ico('check') + 'Attendance saved', go('batch/ansys/attendance'), 'big') : btn(ico('video') + 'Start class', act('start'), 'go big')) + btn('Mark attendance', go('batch/ansys/attendance'), 'big') + '</div></div><div class="pic">' + fea('beam') + '</div></section><div class="two"><div class="stack">' + sec('Work to check', list(S.queue.map((q) => qrow(q)), 'All work is checked.'), S.queue.length ? more('Check all', 'review') : '') +
      sec('Class plan for today', '<ul class="agenda" style="border-top:1px solid var(--line)">' + dayPlan(NOW).topics.map((t) => '<li><span>' + t[0] + '</span><span>' + esc(t[1]) + '</span></li>').join('') + '</ul>') + '</div><div class="stack">' + sec('My batches', '<div class="panel" style="display:grid;gap:16px">' + S.batches.filter((b) => b.t === 'Farida Khan').map((b) => '<button type="button" ' + go('batch/' + b.id) + ' style="display:grid;gap:8px"><span class="row">' + code(b.c) + '<span class="grow"><span class="b">' + cname(b.c) + '</span><br><span class="mut sm">Day ' + b.day + ' of ' + COURSE[b.c].days + ', ' + b.n + ' students</span></span></span>' + bar(Math.round(b.day / COURSE[b.c].days * 100)) + '</button>').join('') + '</div>') +
      sec('Students falling behind', list(ANSYS.filter((w) => attPct(w) < 75).map((w) => '<button type="button" class="item" ' + go('batch/ansys/students') + '>' + av(w) + '<span class="grow b">' + w + '</span><span class="end">' + tag(attPct(w) + '% attendance', 'bad') + '</span></button>'), 'Everyone is on track.')) + '</div></div>';
  },
  batch(id, tab) {
    tab = tab || 'students'; const b = S.batches.find((x) => x.id === id) || S.batches[0], an = b.id === 'ansys', H = head(cname(b.c) + ' batch', (b.day ? 'Day ' + b.day + ' of ' + COURSE[b.c].days : 'Not started') + ', ' + b.on.toLowerCase() + ' at ' + b.time + (b.t ? ', ' + b.t : ', no trainer yet'));
    if (!an) return H + list(b.c === 'spm' ? SPM.days.map((d) => '<div class="item">' + mark(d.n < b.day ? 'done' : d.n === b.day ? 'now' : '') + '<span class="day num">' + d.n + '</span><span class="grow b">' + esc(d.title) + '</span><span class="end">' + (d.n === b.day ? tag('Next class', 'or') : '') + '</span></div>') : COURSE[b.c].lessons.map((d) => '<div class="item">' + mark('') + '<span class="day num">' + d.day + '</span><span class="grow b">' + esc(d.title) + '</span></div>'));
    let body;
    if (tab === 'attendance') body = '<p class="mut" style="margin-bottom:12px">Tap today\'s letter to change it. P is present, A is absent.</p><div class="tw"><table class="att"><thead><tr><th>Student</th>' + [7, 6, 5, 4, 3, 2, 1].map((n) => '<th>' + (n === 7 ? 'Today' : 'D' + n) + '</th>').join('') + '<th>Total</th></tr></thead><tbody>' + ANSYS.map((w) => '<tr><td class="b">' + w + '</td><td><button type="button" class="pa now ' + (S.today[w] ? 'a' : '') + '" aria-label="' + w + ' ' + (S.today[w] ? 'absent' : 'present') + '" ' + act('mark', w) + '>' + (S.today[w] ? 'A' : 'P') + '</button></td>' + [6, 5, 4, 3, 2, 1].map((n) => { const a = (S.away[w] || []).includes(n); return '<td><span class="pa ' + (a ? 'a' : '') + '">' + (a ? 'A' : 'P') + '</span></td>'; }).join('') + '<td class="num">' + attPct(w) + '%</td></tr>').join('') + '</tbody></table></div><div class="nextbar"><span class="mut">Day 7</span>' + btn('Save attendance: ' + (8 - Object.values(S.today).filter(Boolean).length) + ' present', act('saveAtt'), 'go big') + '</div>';
    else if (tab === 'quizzes') body = quizTable();
    else if (tab === 'lessons') body = list(AP.days.map((d) => '<div class="item">' + mark(d.n < NOW ? 'done' : d.n === NOW ? 'now' : '') + '<span class="day num">' + d.n + '</span><span class="grow b">' + esc(name(d.title)) + '</span><span class="end">' + (d.n === NOW ? tag('Today', 'or') : short(dateOf(d.n))) + '</span></div>'));
    else body = '<div class="tw"><table><thead><tr><th>Student</th><th>Attendance</th><th>Is on</th><th>Work</th><th></th></tr></thead><tbody>' + ANSYS.map((w) => { const q = S.queue.find((x) => x.who === w); return '<tr ' + go('student/' + slug(w)) + '><td><span class="row">' + av(w) + '<span class="b">' + w + '</span></span></td><td><span class="row num">' + bar(attPct(w)) + attPct(w) + '%</span></td><td>Day ' + (LATE[w] || 7) + '</td><td>' + (q ? tag('1 to check', 'or') : 'Nothing to check') + '</td><td>' + (attPct(w) < 75 ? tag('Low attendance', 'bad') : LATE[w] ? tag('Behind') : '') + '</td></tr>'; }).join('') + '</tbody></table></div><p class="mut sm" style="margin-top:10px">Tap a student to see the portfolio.</p>';
    return H + tabs([['students', 'Students'], ['attendance', 'Attendance'], ['quizzes', 'Quizzes'], ['lessons', 'Lessons']], tab, 'batch/ansys') + body;
  },
  review(id) {
    const q = S.queue.find((x) => x.id === id) || S.queue[0]; if (!q) return head('Check work', '') + '<div class="list"><div class="empty">All work is checked.' + btn('Back to home', go('home')) + '</div></div>';
    const a = asgData(q.ref);
    return head('Check work', S.queue.length + ' waiting') + '<div class="split ' + (id ? 'open' : '') + '"><div class="l"><div class="list">' + S.queue.map((x) => qrow(x, x === q)).join('') + '</div></div><div class="r"><button type="button" class="btn only-m" style="margin-bottom:14px" ' + go('review') + '>' + ico('back') + 'All work</button><div class="stack"><div><h2 style="font-size:18px">' + esc(asgName(q.ref)) + '</h2><p class="mut">' + q.who + ', day ' + dayOf(q.ref) + '</p></div><div class="player">' + fea(kindOf(dayOf(q.ref))) + '<div class="ctl">' + ico('file') + '<span class="grow cut b">' + esc(q.file) + '</span><button type="button" class="b" ' + act('say', 'Files open in the real LMS') + '>Open file</button></div></div>' + (q.note ? '<p>' + q.who.split(' ')[0] + ' wrote: ' + esc(q.note) + '</p>' : '') + '<div><h2 style="margin-bottom:6px">Correct values</h2><div class="tw"><table><tbody>' + a.check.map((x) => '<tr><td style="white-space:normal">' + esc(x[0]) + '</td><td class="b" style="white-space:normal">' + esc(x[1]) + '</td></tr>').join('') + '</tbody></table></div></div><label class="fld">Feedback<textarea id="fb" placeholder="What is right, and what to fix">' + esc(fbText) + '</textarea></label><div><p class="b" style="margin-bottom:6px">Grade</p><div class="grades">' + ['A+', 'A', 'B', 'C', 'Redo'].map((g) => '<button type="button" aria-pressed="' + (gr === g) + '" ' + act('grade', g) + '>' + g + '</button>').join('') + '</div></div>' + btn(gr === 'Redo' ? 'Ask to send again' : 'Send grade', act('sendGrade', q.id) + (gr ? '' : ' disabled'), 'go big') + '</div></div></div>';
  }
};

/* ---------- admin ---------- */
const bstat = (b) => !b.t ? tag('Needs a trainer', 'bad') : b.day ? tag('Running', 'ok') : tag('Starts soon', 'blue');
const btable = () => '<div class="list only-m">' + S.batches.map((b) => '<button type="button" class="item" ' + go('batch/' + b.id) + '>' + code(b.c) + '<span class="grow"><span class="b">' + cname(b.c) + '</span><br><span class="mut sm">' + (b.t || 'No trainer') + ', ' + b.n + ' students, ' + (b.day ? 'day ' + b.day + ' of ' + COURSE[b.c].days : 'not started') + '</span></span>' + bstat(b) + '</button>').join('') + '</div><div class="tw hide-m"><table><thead><tr><th>Batch</th><th>Trainer</th><th>Progress</th><th>Students</th><th>Time</th><th>Status</th></tr></thead><tbody>' + S.batches.map((b) => '<tr ' + go('batch/' + b.id) + '><td><span class="row">' + code(b.c) + '<span class="b">' + cname(b.c) + '</span></span></td><td>' + (b.t || btn('Choose trainer', act('assign', b.id))) + '</td><td><span class="row num">' + bar(Math.round(b.day / COURSE[b.c].days * 100)) + b.day + ' of ' + COURSE[b.c].days + '</span></td><td class="num">' + b.n + '</td><td>' + b.on + ', ' + b.time + '</td><td>' + bstat(b) + '</td></tr>').join('') + '</tbody></table></div>';
const need = () => [...S.batches.filter((b) => !b.t).map((b) => [code(b.c), cname(b.c) + ' batch has no trainer', btn('Choose trainer', act('assign', b.id))]), ...S.trainers.filter((t) => !t.ok).map((t) => [av(t.n), t.n + ' wants to teach ' + t.s, btn('Approve', act('approve', t.n))]), ...(S.waiting.length ? [[av(S.waiting[0].n), S.waiting.length + ' new students are not in a batch', btn('Make batch', go('new'))]] : []), ...(S.ready.length ? [[av(S.ready[0].n), S.ready.length + ' students are ready for certificates', btn('Issue', go('certificates'))]] : [])];
const admin = {
  home() {
    const n = need(), f = [[S.batches.length, 'Batches', 'batches'], [S.batches.reduce((a, b) => a + b.n, 0), 'Students in batches', 'people'], [S.waiting.length, 'New students waiting', 'people'], [S.ready.length, 'Certificates to issue', 'certificates']];
    return head('Overview', '', btn(ico('plus') + 'New batch', go('new'), 'go')) + '<div class="figs">' + f.map((x) => '<button type="button" ' + go(x[2]) + '><b class="num">' + x[0] + '</b><span>' + x[1] + '</span></button>').join('') + '</div><div class="stack">' + sec('Needs you', list(n.map((x) => '<div class="item">' + x[0] + '<span class="grow b">' + x[1] + '</span>' + x[2] + '</div>'), 'Nothing is waiting for you.')) + sec('Batches', btable()) + '</div>';
  },
  batches: () => head('Batches', '', btn(ico('plus') + 'New batch', go('new'), 'go')) + btable(),
  batch: (a, b) => trainer.batch(a, b), student: (w) => folio(personOf(w), false),
  new() {
    const f = form, wait = S.waiting.filter((w) => w.c === f.c);
    return head('New batch', 'Students and the trainer get a mail when you create it') + '<div class="two"><div class="form"><label class="fld">Course<select data-f="c">' + SYL.map((c) => '<option value="' + c.id + '"' + (c.id === f.c ? ' selected' : '') + '>' + esc(c.title) + '</option>').join('') + '</select></label><label class="fld">Trainer<select data-f="t"><option value="">Choose later</option>' + S.trainers.filter((t) => t.ok).map((t) => '<option' + (t.n === f.t ? ' selected' : '') + '>' + t.n + '</option>').join('') + '</select></label><div class="pair"><label class="fld">Days<select data-f="on">' + ['Mon to Fri', 'Alternate days', 'Sat and Sun'].map((x) => '<option' + (x === f.on ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label><label class="fld">Time<select data-f="time">' + ['8:00 AM', '7:00 PM', '9:00 PM'].map((x) => '<option' + (x === f.time ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label></div><div><p class="b">New students for this course</p>' + (wait.length ? wait.map((w) => '<button type="button" role="checkbox" class="check" aria-checked="' + !f.no[w.n] + '" ' + act('tick', w.n) + '><span class="box">' + ico('check') + '</span>' + av(w.n) + w.n + '</button>').join('') : '<p class="mut" style="padding:8px 0">No new students for this course. You can add them later.</p>') + '</div><div>' + btn('Create batch', act('create'), 'go big') + '</div></div>' + sec('Course plan', '<div class="panel"><p class="b">' + esc(COURSE[f.c].title) + '</p><p class="mut sm" style="margin-bottom:8px">' + COURSE[f.c].days + ' days, ' + COURSE[f.c].hours + ' hours</p><ul class="agenda sm">' + COURSE[f.c].lessons.slice(0, 6).map((l) => '<li><span>Day ' + l.day + '</span><span>' + esc(l.title) + '</span></li>').join('') + '</ul></div>') + '</div>';
  },
  people(tab) {
    tab = tab || 'students'; return head('People', '') + tabs([['students', 'Students'], ['trainers', 'Trainers']], tab, 'people') + (tab === 'trainers' ? list(S.trainers.map((t) => '<div class="item">' + av(t.n) + '<span class="grow"><span class="b">' + t.n + '</span><br><span class="mut sm">' + t.s + '</span></span>' + (t.ok ? tag('Active', 'ok') : btn('Approve', act('approve', t.n), 'go')) + '</div>')) : '<div class="list">' + (S.waiting.length ? '<div class="grp">Not in a batch<span class="mut">' + S.waiting.length + '</span></div>' + S.waiting.map((w) => '<div class="item">' + av(w.n) + '<span class="grow"><span class="b">' + w.n + '</span><br><span class="mut sm">Wants ' + cname(w.c) + '</span></span>' + btn('Make batch', act('batchFor', w.c)) + '</div>').join('') : '') + '<div class="grp">ANSYS Workbench batch<span class="mut">8</span></div>' + ANSYS.map((w) => '<button type="button" class="item" ' + go('student/' + slug(w)) + '>' + av(w) + '<span class="grow b">' + w + '</span><span class="end num">' + attPct(w) + '% attendance</span></button>').join('') + '</div>');
  },
  courses: (id) => { const c = COURSE[id]; return c ? head(esc(c.title), c.days + ' days, ' + c.hours + ' hours', btn('Make a batch', act('batchFor', c.id), 'go')) + list(c.lessons.map((l) => '<div class="item"><span class="day num">' + l.day + '</span><span class="grow b">' + esc(l.title) + '</span></div>')) : head('Courses', SYL.length + ' courses') + list(SYL.map((x) => '<button type="button" class="item" style="padding-block:14px" ' + go('courses/' + x.id) + '>' + code(x.id) + '<span class="grow"><span class="b">' + esc(x.title) + '</span><br><span class="mut sm">' + esc(x.summary) + '</span></span><span class="end hide-m">' + x.days + ' days</span></button>')); },
  certificates: () => head('Certificates', '') + '<div class="stack">' + sec('Ready to issue', list(S.ready.map((r) => '<div class="item">' + av(r.n) + '<span class="grow"><span class="b">' + r.n + '</span><br><span class="mut sm">' + cname(r.c) + ', project reviewed</span></span>' + btn('Issue certificate', act('issue', r.n), 'go') + '</div>'), 'No one is waiting.')) + sec('Issued', list(S.certs.map((c) => '<div class="item">' + mark('done') + '<span class="grow"><span class="b">' + c.n + '</span><br><span class="mut sm">' + cname(c.c) + '</span></span><span class="end num">' + c.id + '</span></div>'))) + '</div>'
};

/* ---------- shell ---------- */
const VIEW = { student, trainer, admin };
// 4th value: 1 = phone only, 2 = computer only
const NAV = {
  student: () => [['home', 'Home', 'home'], ['course/ansys', 'Lessons', 'book', 1], ['work', 'My work', 'work', 0, openWork().length], ['quizzes', 'Quizzes', 'quiz', 2, quizLeft()], ['challenge', 'Weekly challenge', 'flag', 2, S.chal[3]?.ok ? 0 : 1], ['challenge', 'Practice', 'flag', 1, quizLeft() + (S.chal[3]?.ok ? 0 : 1)], ['profile', 'Portfolio', 'user'], ['certificates', 'Certificates', 'cert', 2]],
  trainer: () => [['home', 'Home', 'home'], ['review', 'Check work', 'work', 0, S.queue.length], ['challenge', 'Challenge', 'flag', 0, toAward().length], ['batch/ansys/students', 'Batch', 'group', 1], ['batch/ansys/attendance', 'Attendance', 'check', 1]],
  admin: () => [['home', 'Overview', 'home'], ['batches', 'Batches', 'box'], ['people', 'People', 'group', 0, S.waiting.length], ['courses', 'Courses', 'book'], ['certificates', 'Certificates', 'cert', 0, S.ready.length]]
};
const WHO = { student: [ME, 'Student'], trainer: ['Farida Khan', 'Trainer'], admin: ['Nishad Saifi', 'Admin'] };
let role = 'student', path = 'home', playing = 0, draft = {}, gr = '', fbText = '', form = { c: 'autocad', t: '', on: 'Mon to Fri', time: '7:00 PM', no: {} };
let pub = '';
function read() { const p = decodeURIComponent(location.search.slice(1)).split('/'); pub = p[0] === 'p' ? p.slice(1).join('/') : ''; if (pub) return; role = VIEW[p[0]] ? p[0] : 'student'; path = p.slice(1).join('/') || 'home'; if (!VIEW[role][path.split('/')[0]]) path = 'home'; }
function openPub(p) { history.pushState(null, '', '?p/' + p); read(); draw(); scrollTo(0, 0); }
function open(r, p) { if (pub || r !== role || p !== path) { history.pushState(null, '', '?' + r + '/' + p); playing = 0; gr = ''; fbText = ''; } read(); draw(); scrollTo(0, 0); }
function draw() {
  if (pub) { const [w, id] = pub.split('/'); $('#app').innerHTML = publicPage(personOf(w), id); document.title = personOf(w).name + ' | NISHLAB CREATIONS'; return; }
  const [v, a, b] = path.split('/'), nav = NAV[role](), w = WHO[role], on = (n) => path === n[0] || (n[0] !== 'home' && n[3] !== 1 && v === n[0]) || (n[1] === 'Practice' && v === 'quizzes') || (role === 'student' && n[0] === 'course/ansys' && (v === 'day' || path.startsWith('course/ansys'))) || (role === 'trainer' && n[0] === 'batch/ansys/students' && v === 'batch' && a === 'ansys' && b !== 'attendance');
  const title = v === 'day' ? 'Day ' + a : v === 'course' ? cname(a) : v === 'batch' ? cname((S.batches.find((x) => x.id === a) || S.batches[0]).c) + ' batch' : { home: role === 'admin' ? 'Overview' : 'Home', work: 'My work', certificates: 'Certificates', review: 'Check work', batches: 'Batches', people: 'People', courses: 'Courses', new: 'New batch', quizzes: 'Quizzes', challenge: 'Weekly challenge', profile: a === 'edit' ? 'Edit' : a === 'add' ? 'Add project' : a ? S.prof.projects.find((p) => p.id === a)?.title || 'Portfolio' : 'Portfolio', student: 'Student' }[v];
  const up = v === 'day' ? ['course/ansys', 'ANSYS Workbench'] : v === 'new' || (v === 'batch' && role === 'admin') ? ['batches', 'Batches'] : v === 'courses' && a ? ['courses', 'Courses'] : v === 'profile' && a ? ['profile', 'Portfolio'] : v === 'student' ? (role === 'trainer' ? ['batch/ansys/students', 'ANSYS Workbench batch'] : ['people', 'People']) : null;
  const side = (n) => '<button type="button" class="nav" ' + (on(n) ? 'aria-current="page" ' : '') + go(n[0]) + '>' + ico(n[2]) + n[1] + (n[4] ? '<span class="n hot">' + n[4] + '</span>' : '') + '</button>';
  const groups = role === 'student' ? '<h2>My courses</h2>' + [['ansys', Math.round(doneDays() / 18 * 100) + '%'], ['solidworks', 'Done']].map(([c, t]) => '<button type="button" class="nav" ' + (path.startsWith('course/' + c) ? 'aria-current="page" ' : '') + go('course/' + c) + '>' + ico('box') + cname(c) + '<span class="n">' + t + '</span></button>').join('') : role === 'trainer' ? '<h2>My batches</h2>' + S.batches.filter((x) => x.t === 'Farida Khan').map((x) => '<button type="button" class="nav" ' + (v === 'batch' && a === x.id ? 'aria-current="page" ' : '') + go('batch/' + x.id) + '>' + ico('box') + cname(x.c) + '<span class="n">Day ' + x.day + '</span></button>').join('') : '';
  const f = document.activeElement?.id === 'fb' ? [document.activeElement.selectionStart] : null, open = [...document.querySelectorAll('details[open]')].length;
  $('#app').innerHTML = '<div class="shell"><nav class="side" aria-label="Main"><div class="brand"><img src="../logo.png" alt="">NISHLAB LMS</div><button type="button" class="nav find" ' + act('find') + '>' + ico('find') + 'Search</button>' + nav.filter((n) => n[3] !== 1).map(side).join('') + groups + '<div class="me">' + av(w[0]) + '<span class="grow"><span class="b">' + w[0] + '</span><br><button type="button" class="mut sm" ' + act('reset') + '>Reset demo</button></span></div></nav><div><header class="top"><div class="crumb">' + (up ? '<button type="button" ' + go(up[0]) + '>' + up[1] + '</button><span>/</span>' : '') + '<b>' + esc(title) + '</b></div><div class="roles" role="group" aria-label="View the demo as">' + Object.keys(VIEW).map((r) => '<button type="button" aria-pressed="' + (r === role) + '" ' + act('role', r) + '>' + WHO[r][1] + '</button>').join('') + '</div><button type="button" class="only-m" style="padding:10px 2px" aria-label="Search" ' + act('find') + '>' + ico('find') + '</button></header><main class="page">' + (VIEW[role][v] || VIEW[role].home)(a, b) + '</main></div></div><nav class="tabbar" aria-label="Main">' + nav.filter((n) => n[3] !== 2).map((n) => '<button type="button" ' + (on(n) ? 'aria-current="page" ' : '') + go(n[0]) + '>' + ico(n[2]) + n[1] + (n[4] ? '<em>' + n[4] + '</em>' : '') + '</button>').join('') + '</nav>';
  if (open) document.querySelectorAll('details').forEach((d) => { d.open = true; });
  if (f) { $('#fb')?.focus(); }
  document.title = title + ' | NISHLAB LMS demo';
}
let tm; const say = (t) => { $('#toast').textContent = t; clearTimeout(tm); tm = setTimeout(() => { $('#toast').textContent = ''; }, 2600); };
const ACT = {
  ...MORE,
  role: (r) => open(r, 'home'), say, reset: () => { S = fresh(); draft = {}; save(); open(role, 'home'); say('Demo reset'); },
  join: () => { S.joined = true; open('student', 'day/7/watch'); say('Class attended, you are marked present'); },
  start: () => { open('trainer', 'batch/ansys/attendance'); say('Class started. Mark attendance here.'); },
  play: (n) => { playing = +n; }, seen: (n) => { S.seen[n] = 1; const s = stepsOf(+n)[2]; open('student', s ? 'day/' + n + '/' + s.k : 'course/ansys'); },
  pick: (v) => { const [q, a, b] = v.split('|'); (S.pick[q] = S.pick[q] || {})[a] = +b; }, requiz: (q) => { delete S.quiz[q]; delete S.pick[q]; },
  score: (q) => { const Q = AP.quiz[q].qs; S.quiz[q] = Q.filter((x, i) => S.pick[q][i] === x[2]).length; scrollTo(0, 0); say(S.quiz[q] + ' of ' + Q.length + ' right'); },
  sample: (t) => { draft[t] = 'my_result_' + t + '.pdf'; }, unfile: (t) => { delete draft[t]; },
  send: (t) => { S.work[t] = { st: 'review', file: draft[t] }; S.queue = S.queue.filter((q) => !(q.who === ME && q.ref === t)); S.queue.unshift({ id: 'me' + t, who: ME, ref: t, file: draft[t], note: '' }); delete draft[t]; say('Sent to Farida Khan'); },
  grade: (g) => { gr = g; }, sendGrade: (id) => { const q = S.queue.find((x) => x.id === id), fb = fbText.trim(); if (gr === 'Redo' && !fb) { say('Write what to fix first'); $('#fb').focus(); return; } S.queue = S.queue.filter((x) => x !== q); if (q.who === ME) S.work[q.ref] = { st: gr === 'Redo' ? 'redo' : 'graded', grade: gr, fb: fb || 'Good work.', file: q.file }; say((gr === 'Redo' ? 'Sent back to ' : 'Grade sent to ') + q.who); open('trainer', 'review'); gr = ''; fbText = ''; },
  mark: (w) => { S.today[w] = !S.today[w]; }, saveAtt: () => { S.saved = true; say('Attendance saved'); open('trainer', 'home'); },
  approve: (n) => { S.trainers.find((t) => t.n === n).ok = true; say(n + ' approved'); },
  assign: (id) => { const t = S.trainers.filter((x) => x.ok); $('#over').innerHTML = '<div class="find-box" role="dialog" aria-label="Choose trainer"><p class="b" style="padding:14px 16px 8px">Choose a trainer</p><div>' + t.map((x) => '<button type="button" class="item" style="padding-inline:16px" ' + act('setT', id + '|' + x.n) + '>' + av(x.n) + '<span class="grow"><span class="b">' + x.n + '</span><br><span class="mut sm">' + x.s + '</span></span></button>').join('') + '</div></div>'; $('#over button').focus(); return 'stay'; },
  setT: (v) => { const [id, n] = v.split('|'); S.batches.find((b) => b.id === id).t = n; $('#over').innerHTML = ''; say(n + ' will teach this batch'); },
  tick: (n) => { form.no[n] = !form.no[n]; }, batchFor: (c) => { form.c = c; open('admin', 'new'); },
  create: () => { const add = S.waiting.filter((w) => w.c === form.c && !form.no[w.n]); S.batches.unshift({ id: 'b' + Date.now(), c: form.c, t: form.t, day: 0, n: add.length, time: form.time, on: form.on }); S.waiting = S.waiting.filter((w) => !add.includes(w)); open('admin', 'batches'); say('Batch created'); },
  issue: (n) => { const r = S.ready.find((x) => x.n === n); S.ready = S.ready.filter((x) => x !== r); S.certs.unshift({ id: 'NLC-DEMO-00' + (S.certs.length + 1), n, c: r.c }); say('Certificate issued to ' + n); },
  find: () => { $('#over').innerHTML = '<div class="find-box" role="dialog" aria-label="Search"><input id="fq" placeholder="Search lessons, work, people" aria-label="Search"><div id="fr"></div></div>'; hits(''); $('#fq').focus(); return 'stay'; }
};
function hits(t) {
  const L = role === 'student' ? [...AP.days.map((d) => [name(d.title), 'Day ' + d.n, 'day/' + d.n]), ...AP.days.map((d) => [AP.quiz[quizOf(d.n).ref].title, 'Quiz', 'day/' + d.n + '/quiz']), ['Weekly challenge', 'Practice', 'challenge'], ['Portfolio', 'Profile', 'profile'], ...allWork().map((w) => [asgName(w.id), 'Assignment', 'day/' + w.day + '/work'])] : role === 'trainer' ? [...S.queue.map((q) => [q.who + ', ' + asgName(q.ref), 'Work to check', 'review/' + q.id]), ...ANSYS.map((w) => [w, 'Student', 'batch/ansys/students'])] : [...SYL.map((c) => [c.title, 'Course', 'courses/' + c.id]), ...S.batches.map((b) => [cname(b.c) + ' batch', 'Batch', 'batch/' + b.id]), ...[...ANSYS, ...S.waiting.map((w) => w.n)].map((w) => [w, 'Student', 'people'])];
  const r = L.filter((x) => (x[0] + x[1]).toLowerCase().includes(t.toLowerCase())).slice(0, 8);
  $('#fr').innerHTML = r.map((x) => '<button type="button" class="item" style="padding-inline:16px" ' + go(x[2]) + '><span class="grow b">' + esc(x[0]) + '</span><span class="end">' + x[1] + '</span></button>').join('') || '<div class="empty">Nothing found.</div>';
}
document.addEventListener('click', (e) => {
  if (e.target.id === 'over') { e.target.innerHTML = ''; return; }
  const a = e.target.closest('[data-act]'), g = e.target.closest('[data-go]');
  if (a && !(g && a.contains(g) && a !== g)) { if (a.dataset.act === 'say') return say(a.dataset.v); if (ACT[a.dataset.act](a.dataset.v) !== 'stay') { save(); draw(); } }
  else if (g) { $('#over').innerHTML = ''; open(role, g.dataset.go); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'fq') hits(e.target.value); if (e.target.id === 'fb') fbText = e.target.value; if (e.target.dataset.keep) keep[e.target.dataset.keep] = e.target.value; });
document.addEventListener('change', (e) => { if (moreChange(e)) return; const d = e.target.dataset; if (d.file && e.target.files[0]) { draft[d.file] = e.target.files[0].name; draw(); } if (d.f) { form[d.f] = e.target.value; draw(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#over').innerHTML = ''; if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); ACT.find(); } });
addEventListener('popstate', () => { read(); draw(); });
read(); draw();

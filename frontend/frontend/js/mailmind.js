/* MailMind frontend — talks ONLY to the existing HackIgnite API (/api/emails, /api/tickets, /api/dashboard, /api/sla, /api/health). */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const API = (window.MAILMIND_API_URL || (location.port === '5000' ? location.origin : 'http://localhost:5000')) + '/api';
const RISK_MS = 2 * 3600e3;                       // "at risk" when < 2h left
const RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };
const COLS = [['Open', 'New'], ['In Progress', 'In progress'], ['Pending', 'Waiting'], ['Resolved', 'Resolved']];
const URG = ['Critical', 'High', 'Medium', 'Low'], UCOL = { Critical: '#ff6b8b', High: '#ffb454', Medium: '#6aa8ff', Low: '#5fe3a1' };
const VIEWS = {
  overview: ['Overview', 'Your support queue at a glance.'], ingest: ['Add emails', 'Paste, upload or load a sample inbox — the AI does the triage.'],
  tickets: ['Tickets', 'Find a ticket, read the thread, reply and resolve.'], board: ['Action board', 'Drag tickets between columns as work progresses.'],
  sla: ['SLA monitor', 'Live countdowns and the deadline rules behind them.']
};
const IC = { grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', mail: 'M4 6h16v12H4zM4 7l8 6 8-6', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  board: 'M4 4h5v16H4zM10 4h5v10h-5zM16 4h4v13h-4z', clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2', help: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 115 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01', logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9' };
const S = { user: null, tickets: [], stats: {}, rules: [], view: 'overview', sel: null, f: { q: '', urg: '', cat: '', st: '' }, results: [], online: false, nlp: false };

/* ------------------------------------------------------------------ utils */
function toast(msg, type = '') { const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 4200); }
const initials = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const titleCase = s => s.replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const ago = iso => { const m = Math.max(0, (Date.now() - new Date(iso.includes('T') || iso.includes('Z') ? iso : iso.replace(' ', 'T') + 'Z')) / 6e4 | 0); return m < 1 ? 'just now' : m < 60 ? m + 'm ago' : m < 1440 ? (m / 60 | 0) + 'h ago' : (m / 1440 | 0) + 'd ago'; };
function dur(ms) { ms = Math.abs(ms); const s = ms / 1e3 | 0, d = s / 86400 | 0, h = s % 86400 / 3600 | 0, m = s % 3600 / 60 | 0, x = s % 60; return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${String(x).padStart(2, '0')}s` : `${x}s`; }
function sla(t) {
  if (t.status === 'Resolved' || t.status === 'Closed') return { k: 'done', cls: 's-done', txt: 'Resolved' };
  if (!t.sla_deadline) return { k: 'none', cls: 's-done', txt: 'No SLA' };
  const left = new Date(t.sla_deadline) - Date.now();
  return left <= 0 ? { k: 'over', cls: 's-over', txt: 'Overdue ' + dur(left) } : left < RISK_MS ? { k: 'risk', cls: 's-risk', txt: dur(left) + ' left' } : { k: 'ok', cls: 's-ok', txt: dur(left) + ' left' };
}
const slaChip = t => { const s = sla(t); return `<span class="b ${s.cls}" data-sla="${t.id}">◷ ${esc(s.txt)}</span>`; };
const urgB = u => `<span class="b u-${esc(u)}">${esc(u)}</span>`;
const norm = t => ({ ...t, ref: 'TKT-' + (100 + t.id), name: titleCase((t.customer_email || 'customer').split('@')[0]), col: t.status === 'Closed' ? 'Resolved' : t.status });
const isOpen = t => t.col !== 'Resolved';
const byId = id => S.tickets.find(t => t.id === +id);
const prio = (a, b) => (isOpen(b) - isOpen(a)) || ((sla(a).k === 'over') - (sla(b).k === 'over')) * -1 || (RANK[b.urgency] - RANK[a.urgency]) || (new Date(a.sla_deadline || 9e15) - new Date(b.sla_deadline || 9e15));

/* ------------------------------------------------------------------ api */
async function api(path, o = {}) {
  const init = { method: o.method || 'GET', headers: {} };
  if (o.body instanceof FormData) init.body = o.body; else if (o.body) { init.body = JSON.stringify(o.body); init.headers['Content-Type'] = 'application/json'; }
  const r = await fetch(API + path, init); let d = null; try { d = await r.json(); } catch { }
  if (!r.ok) throw Object.assign(new Error(d?.message || d?.error || `Request failed (${r.status})`), { status: r.status });
  return d;
}
async function health() {
  try { const r = await fetch(API + '/health'); const d = await r.json(); S.online = true; S.nlp = !!d.nlp?.online; } catch { S.online = false; S.nlp = false; }
  $('#pApi').className = 'pill ' + (S.online ? 'on' : ''); $('#pApi').innerHTML = `<i class="dot ${S.online ? 'ok' : 'bad'}"></i>API ${S.online ? 'online' : 'offline'}`;
  $('#pMl').className = 'pill ' + (S.nlp ? 'on' : ''); $('#pMl').innerHTML = `<i class="dot ${S.nlp ? 'ok' : 'bad'}"></i>AI engine ${S.nlp ? 'online' : 'offline'}`;
  $('#offline').hidden = S.online;
}
async function refresh(soft) {
  try {
    const [t, s] = await Promise.all([api('/tickets'), api('/dashboard/stats')]);
    S.tickets = t.data.map(norm); S.stats = s.data || {};
  } catch { /* keep last data */ }
  await health(); counts(); render(soft);
}

/* ------------------------------------------------------------------ cinematic background */
function stage() {
  const c = $('#stage'), x = c.getContext && c.getContext('2d'); if (!x) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; let w, h, mx = 0, my = 0;
  const R = Math.random, stars = Array.from({ length: 150 }, () => ({ x: R(), y: R() * .75, r: R() * 1.3 + .2, p: R() * 6.28, s: R() * .002 + .0006 }));
  const dust = Array.from({ length: 50 }, () => ({ x: R(), y: R(), r: R() * 2.2 + .6, vx: (R() - .5) * 4e-5, vy: -R() * 9e-5 - 2e-5, a: R() * .5 + .25 }));
  const blobs = [['124,108,240', .2, .28, .6, 1.7e-4], ['233,196,106', .82, .68, .5, 2.1e-4], ['61,214,198', .55, .08, .42, 1.3e-4]];
  const size = () => { const d = Math.min(devicePixelRatio || 1, 1.5); w = c.width = innerWidth * d; h = c.height = innerHeight * d; };
  addEventListener('resize', size); addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }); size();
  function ridge(t, y0, amp, f, sp, col, rim, par) {
    x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= w; i += 14) x.lineTo(i, h * y0 + Math.sin(i * f + t * sp) * amp + Math.sin(i * f * 2.3 + 1.7) * amp * .5 + mx * par);
    x.lineTo(w, h); x.closePath(); x.fillStyle = col; x.fill(); x.strokeStyle = rim; x.lineWidth = 1.2; x.stroke();
  }
  function frame(t) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#03041a'); g.addColorStop(.55, '#0a0f35'); g.addColorStop(1, '#170d2b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    blobs.forEach(([c1, bx, by, br, sp], i) => { const cx = (bx + Math.sin(t * sp + i) * .09 + mx * .03) * w, cy = (by + Math.cos(t * sp * 1.2 + i) * .08 + my * .03) * h, r = br * Math.max(w, h);
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, `rgba(${c1},.22)`); rg.addColorStop(1, `rgba(${c1},0)`); x.fillStyle = rg; x.fillRect(0, 0, w, h); });
    x.save(); x.translate(w * .5 + mx * 40, -h * .12); x.rotate(Math.sin(t * 8e-5) * .12);
    for (let i = -3; i <= 3; i++) { const a = x.createLinearGradient(0, 0, 0, h * 1.2); a.addColorStop(0, 'rgba(233,196,106,.09)'); a.addColorStop(1, 'rgba(233,196,106,0)');
      x.fillStyle = a; x.beginPath(); x.moveTo(-8, 0); x.lineTo(8, 0); x.lineTo(i * w * .2 + 90, h * 1.2); x.lineTo(i * w * .2 - 90, h * 1.2); x.fill(); }
    x.restore();
    stars.forEach(s => { x.globalAlpha = .35 + .65 * Math.abs(Math.sin(t * s.s + s.p)); x.fillStyle = '#fff6dc'; x.beginPath(); x.arc(s.x * w + mx * 12, s.y * h + my * 8, s.r * (w / 1400 + .6), 0, 6.3); x.fill(); });
    dust.forEach(d => { d.x += d.vx * 16; d.y += d.vy * 16; if (d.y < -.05) { d.y = 1.05; d.x = R(); } const px = d.x * w + mx * 30, py = d.y * h, rg = x.createRadialGradient(px, py, 0, px, py, d.r * 6);
      rg.addColorStop(0, `rgba(255,224,140,${d.a})`); rg.addColorStop(1, 'rgba(255,224,140,0)'); x.globalAlpha = 1; x.fillStyle = rg; x.fillRect(px - d.r * 6, py - d.r * 6, d.r * 12, d.r * 12); });
    x.globalAlpha = 1;
    ridge(t, .78, h * .035, .0016, 4e-4, 'rgba(20,16,52,.92)', 'rgba(233,196,106,.18)', 14); ridge(t, .86, h * .03, .0022, 6e-4, 'rgba(10,8,34,.96)', 'rgba(233,196,106,.1)', 28); ridge(t, .94, h * .02, .003, 8e-4, 'rgba(4,4,20,1)', 'rgba(233,196,106,.06)', 44);
    const v = x.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, Math.max(w, h) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ auth (browser-local demo accounts) */
const users = () => { try { return JSON.parse(localStorage.getItem('mm_users') || '[]'); } catch { return []; } };
const saveUsers = u => localStorage.setItem('mm_users', JSON.stringify(u));
async function hash(p) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mm|' + p)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { let h = 5381; for (const ch of 'mm|' + p) h = (h * 33) ^ ch.charCodeAt(0); return 'f' + (h >>> 0).toString(16); } }
let mode = 'in';
function authTab(v) {
  mode = v; $('#tabIn').setAttribute('aria-selected', v === 'in'); $('#tabUp').setAttribute('aria-selected', v === 'up');
  $('#fName').hidden = $('#fUp').hidden = v === 'in'; $('#aSubmit').textContent = v === 'in' ? 'Sign in' : 'Create account & enter';
  $('#authTitle').textContent = v === 'in' ? 'Welcome back' : 'Create your workspace'; $('#authSub').textContent = v === 'in' ? 'Sign in to enter your support command centre.' : 'It takes ten seconds. No credit card, no setup.';
  $('#aPass').autocomplete = v === 'in' ? 'current-password' : 'new-password'; $('#aErr').textContent = '';
}
async function submitAuth(e) {
  e.preventDefault(); const err = m => { $('#aErr').textContent = m; return false; };
  const email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Please enter a valid email address.');
  if (pass.length < 6) return err('Password must be at least 6 characters.');
  const all = users(), h = await hash(pass);
  if (mode === 'in') {
    const u = all.find(x => x.email === email);
    if (!u) return err('No account with this email yet — choose “Create account”.');
    if (u.h !== h) return err('That password is incorrect.');
    return enter(u);
  }
  const name = $('#aName').value.trim(); if (name.length < 2) return err('Please enter your full name.');
  if (all.some(x => x.email === email)) return err('An account with this email already exists — please sign in.');
  const u = { name, email, h, role: $('#aRole').value, org: $('#aOrg').value.trim() }; all.push(u); saveUsers(all); enter(u);
}
async function demo() { const all = users(); let u = all.find(x => x.email === 'demo@mailmind.ai'); if (!u) { u = { name: 'Demo Manager', email: 'demo@mailmind.ai', h: await hash('demo123'), role: 'Support Manager', org: 'MailMind Demo Desk' }; all.push(u); saveUsers(all); } enter(u); }

/* ------------------------------------------------------------------ royal entry */
let entryTimers = [];
function enter(u) {
  S.user = u; localStorage.setItem('mm_session', u.email); mountUser(); $('#auth').hidden = true; $('#app').hidden = false; boot();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, hr = new Date().getHours();
  $('#enGreet').textContent = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; $('#enName').textContent = u.name; $('#enRole').textContent = [u.role, u.org].filter(Boolean).join('  ·  ');
  const en = $('#entry'); en.classList.remove('open'); en.classList.add('on'); $('#app').classList.remove('reveal');
  const t = (fn, ms) => entryTimers.push(setTimeout(fn, ms)); entryTimers.forEach(clearTimeout); entryTimers = [];
  t(() => { en.classList.add('open'); $('#app').classList.add('reveal'); }, reduce ? 200 : 3300); t(finishEntry, reduce ? 500 : 5600);
}
function finishEntry() { entryTimers.forEach(clearTimeout); entryTimers = []; const en = $('#entry'); en.classList.add('open'); $('#app').classList.add('reveal'); setTimeout(() => en.classList.remove('on', 'open'), 300); }
function mountUser() { $('#meAv').textContent = initials(S.user.name); $('#meName').textContent = S.user.name; $('#meRole').textContent = S.user.role; }
function logout() { localStorage.removeItem('mm_session'); S.user = null; clearInterval(S.poll); $('#app').hidden = true; $('#auth').hidden = false; $('#aPass').value = ''; authTab('in'); }

/* ------------------------------------------------------------------ routing + render */
function go(v, opts = {}) {
  S.view = v; $$('.view').forEach(el => el.classList.toggle('on', el.id === 'v-' + v));
  $$('.nav button[data-v]').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#vTitle').textContent = VIEWS[v][0]; $('#vSub').textContent = VIEWS[v][1]; if (v === 'sla') loadRules(); if (!opts.keepScroll) scrollTo({ top: 0 }); render();
}
function render(soft) { const f = { overview, ingestV: () => { }, tickets, board, sla: slaView }[S.view === 'ingest' ? 'ingestV' : S.view]; f(soft); }
function counts() { const open = S.tickets.filter(isOpen).length, hot = S.tickets.filter(t => isOpen(t) && sla(t).k === 'over').length;
  $('#cTickets').textContent = open; $('#cSla').textContent = hot; $('#cSla').classList.toggle('hot', hot > 0); }

function overview() {
  const T = S.tickets, open = T.filter(isOpen), urgent = open.filter(t => RANK[t.urgency] >= 3), over = open.filter(t => sla(t).k === 'over'), risk = open.filter(t => sla(t).k === 'risk');
  const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const cats = Object.entries(T.reduce((a, t) => (a[t.category] = (a[t.category] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...cats.map(c => c[1]));
  const C = 2 * Math.PI * 54; let cum = 0; const seg = URG.map(u => { const n = open.filter(t => t.urgency === u).length, len = open.length ? n / open.length * C : 0, s = `<circle cx="70" cy="70" r="54" fill="none" stroke="${UCOL[u]}" stroke-width="16" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-cum}" transform="rotate(-90 70 70)"/>`; cum += len; return [u, n, s]; });
  const focus = [...open].sort(prio).slice(0, 6);
  $('#v-overview').innerHTML = `
  <div class="welcome"><h2>${greet}, ${esc(S.user.name.split(' ')[0])}.</h2><p>${T.length ? `You have <b>${open.length}</b> open ticket${open.length === 1 ? '' : 's'}${over.length ? ` — <b style="color:var(--rose)">${over.length} past their SLA</b>` : ' and nothing past its SLA'}.` : 'Your queue is empty. Three quick steps and you are triaging.'}</p>
  ${T.length ? '' : `<div class="steps"><div class="step"><i>1</i><b>Add emails</b><span>Paste one, upload a file, or load the sample inbox.</span></div><div class="step"><i>2</i><b>Review the AI triage</b><span>Category, urgency, sentiment and SLA — per ticket.</span></div><div class="step"><i>3</i><b>Work the board</b><span>Reply, drag to Resolved, watch the countdowns.</span></div></div><div style="margin-top:18px"><button class="btn primary" data-act="sample">⚡ Load sample inbox</button> <button class="btn" data-act="go" data-v="ingest">Add an email</button></div>`}</div>
  <div class="kpis">
   <div class="kpi" style="--c:rgba(124,108,240,.35)"><span>Open tickets</span><b>${open.length}</b><small>${T.length} in total</small></div>
   <div class="kpi" style="--c:rgba(255,107,139,.35)"><span>Critical &amp; high</span><b>${urgent.length}</b><small>need attention first</small></div>
   <div class="kpi" style="--c:rgba(255,180,84,.35)"><span>SLA at risk</span><b>${risk.length + over.length}</b><small>${over.length} overdue · ${risk.length} due soon</small></div>
   <div class="kpi" style="--c:rgba(61,214,198,.35)"><span>Follow-ups merged</span><b>${S.stats.followUps ?? 0}</b><small>kept in one thread</small></div>
   <div class="kpi"><span>Duplicates blocked</span><b>${S.stats.duplicatesSuppressed ?? 0}</b><small>no clutter created</small></div></div>
  <div class="grid g2"><div class="panel"><h3>Needs attention</h3><p class="sub">Most urgent first — overdue, then highest urgency, then nearest deadline.</p>
   ${focus.length ? focus.map(rowHtml).join('') : '<div class="empty"><b>All clear</b>No open tickets.</div>'}</div>
   <div class="grid"><div class="panel"><h3>Open by urgency</h3><div class="donut"><svg width="140" height="140" viewBox="0 0 140 140"><circle cx="70" cy="70" r="54" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="16"/>${seg.map(s => s[2]).join('')}<text x="70" y="76" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="34" fill="#f6f1e4">${open.length}</text></svg>
   <div class="legend" style="flex:1;min-width:130px">${seg.map(s => `<div><i style="background:${UCOL[s[0]]}"></i>${s[0]}<b>${s[1]}</b></div>`).join('')}</div></div></div>
   <div class="panel"><h3>By category</h3><p class="sub">Where your customers are hurting.</p>${cats.length ? cats.map(([k, n]) => `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:.88rem;margin-bottom:5px"><span>${esc(k)}</span><b>${n}</b></div><div class="bar"><i style="width:${n / mx * 100}%"></i></div></div>`).join('') : '<p class="sub">No data yet.</p>'}</div></div></div>`;
}
function rowHtml(t) { return `<button class="row ${S.sel === t.id && S.view === 'tickets' ? 'sel' : ''}" data-act="open" data-id="${t.id}"><div class="gr"><div class="t">${esc(t.summary || t.subject || t.ref)}</div><div class="m">${t.ref} · ${esc(t.customer_email)} · ${ago(t.created_at)}</div></div>${urgB(t.urgency)}${slaChip(t)}</button>`; }

function tickets(soft) {
  const cats = [...new Set(S.tickets.map(t => t.category))].sort();
  if (!soft || !$('#fCat').options.length) { $('#fCat').innerHTML = '<option value="">All categories</option>' + cats.map(c => `<option ${S.f.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join(''); $('#fUrg').value = S.f.urg; }
  $('#fSt').innerHTML = [['', 'All'], ...COLS.map(c => [c[0], c[1]])].map(([v, l]) => `<button aria-pressed="${S.f.st === v}" data-act="fst" data-v="${v}">${l}</button>`).join('');
  const q = S.f.q.toLowerCase(), list = S.tickets.filter(t => (!S.f.urg || t.urgency === S.f.urg) && (!S.f.cat || t.category === S.f.cat) && (!S.f.st || t.col === S.f.st) && (!q || `${t.ref} ${t.summary} ${t.customer_email} ${t.category} ${t.order_id || ''}`.toLowerCase().includes(q))).sort(prio);
  $('#tList').innerHTML = list.length ? list.map(rowHtml).join('') : `<div class="empty"><b>No tickets match</b>${S.tickets.length ? 'Try clearing a filter.' : 'Add some emails first.'}<br><br>${S.tickets.length ? '<button class="btn sm" data-act="clear">Clear filters</button>' : '<button class="btn primary sm" data-act="go" data-v="ingest">Add emails</button>'}</div>`;
  if (!S.sel && list[0]) S.sel = list[0].id; if (!soft || S.detailFor !== S.sel) detail();
}
async function detail() {
  const t = byId(S.sel), box = $('#tDetail'); S.detailFor = S.sel;
  if (!t) { box.innerHTML = '<div class="empty"><b>Select a ticket</b>Pick one on the left to read the thread and reply.</div>'; return; }
  let full = t, hist = [];
  try { const [a, b] = await Promise.all([api('/tickets/' + t.id), api('/tickets/' + t.id + '/history')]); full = { ...t, ...a.data }; hist = b.data; } catch { }
  if (S.sel !== t.id) return;
  const emails = full.emails || [], blob = emails.map(e => e.body).join(' '), amt = (blob.match(/(?:₹|\$|€|£)\s?\d[\d,]*(?:\.\d{1,2})?/) || [])[0];
  const hrs = t.sla_deadline ? Math.round((new Date(t.sla_deadline) - new Date(t.created_at.includes('T') ? t.created_at : t.created_at.replace(' ', 'T') + 'Z')) / 36e5) : null;
  box.innerHTML = `<div class="dh"><span class="b neu">${t.ref}</span>${urgB(t.urgency)}<span class="b cat">${esc(t.category)}${t.confidence ? ` · ${Math.round(t.confidence)}%` : ''}</span>${slaChip(t)}</div>
  <h3>${esc(t.summary || t.ref)}</h3>
  <div class="meta"><div><span>Customer</span><b>${esc(t.customer_email)}</b></div><div><span>Order / reference</span><b>${esc(t.order_id || '—')}</b></div><div><span>Amount</span><b>${esc(amt || '—')}</b></div><div><span>Sentiment</span><b>${esc(t.sentiment || '—')}</b></div><div><span>SLA window</span><b>${hrs ? hrs + ' hours' : '—'}</b></div><div><span>Suggested action</span><b>${esc(t.requested_action || '—')}</b></div></div>
  <div class="stepper" role="group" aria-label="Ticket status">${COLS.map(([v, l]) => `<button aria-pressed="${t.col === v}" data-act="status" data-id="${t.id}" data-v="${v}">${l}</button>`).join('')}</div>
  <div class="sec-t">Conversation (${emails.length || 1})</div>${emails.length ? emails.map(e => `<div class="msg"><small>${esc(e.sender)} · ${ago(e.received_at)}${e.thread_status === 'FOLLOW_UP' ? ' · follow-up' : e.thread_status === 'DUPLICATE' ? ' · duplicate' : ''}</small><b>${esc(e.subject)}</b><br>${esc(e.body)}</div>`).join('') : `<div class="msg">${esc(t.summary)}</div>`}
  <div class="sec-t">Reply draft</div><textarea class="in" id="draft" rows="8">${esc(full.reply_draft || draft(t, hrs))}</textarea>
  <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap"><button class="btn" data-act="save" data-id="${t.id}">Save draft</button><button class="btn primary" data-act="send" data-id="${t.id}">Send &amp; resolve</button><button class="btn" data-act="regen" data-id="${t.id}">↺ Regenerate</button></div>
  <div class="sec-t">Activity</div><div class="tl">${hist.length ? hist.slice(0, 8).map(h => `<div><b>${esc(h.action)}</b>${h.details ? `<small>${esc(h.details)}</small>` : ''}<small>${ago(h.changed_at)}</small></div>`).join('') : '<small>No activity yet.</small>'}</div>`;
}
function draft(t, hrs) {
  if (t.category === 'Spam') return 'Marked as spam — no reply required.';
  const first = t.name.split(' ')[0], ref = t.order_id ? ` regarding ${t.order_id.split(',')[0]}` : '';
  return `Hi ${first},\n\nThank you for contacting us${ref}. We have logged your ${t.category.toLowerCase()} as ${t.ref} and marked it ${t.urgency} priority.\n\n${t.requested_action ? 'Next step: ' + t.requested_action + '.\n\n' : ''}${hrs ? `You can expect an update within ${hrs} hours. ` : ''}We will keep you informed until this is fully resolved.\n\nWarm regards,\n${S.user.name}\nCustomer Support`;
}

function board() {
  $('#boardEl').innerHTML = COLS.map(([v, l], i) => { const items = S.tickets.filter(t => t.col === v).sort(prio);
    return `<div class="lane" data-col="${v}"><h4>${l}<span>${items.length}</span></h4>${items.map(t => `<div class="kc" draggable="true" data-id="${t.id}"><div class="f"><b style="font-size:.8rem;color:var(--gold)">${t.ref}</b>${urgB(t.urgency)}</div><div class="t" data-act="open" data-id="${t.id}">${esc(t.summary || t.ref)}</div><div class="m" style="font-size:.78rem;color:var(--mut)">${esc(t.customer_email)}</div><div class="f" style="margin-top:8px">${slaChip(t)}<span>${i ? `<button class="btn sm" data-act="status" data-id="${t.id}" data-v="${COLS[i - 1][0]}" aria-label="Move back">‹</button>` : ''}${i < 3 ? `<button class="btn sm" data-act="status" data-id="${t.id}" data-v="${COLS[i + 1][0]}" aria-label="Move forward">›</button>` : ''}</span></div></div>`).join('') || '<div class="empty" style="padding:22px;font-size:.84rem">Drop tickets here</div>'}</div>`; }).join('');
}

async function loadRules() { try { S.rules = (await api('/sla/rules')).data; slaView(); } catch { } }
function slaView() {
  const open = S.tickets.filter(isOpen), n = k => open.filter(t => sla(t).k === k).length, cats = [...new Set(S.rules.map(r => r.category))];
  const live = [...open].sort((a, b) => new Date(a.sla_deadline || 9e15) - new Date(b.sla_deadline || 9e15)).slice(0, 8);
  $('#v-sla').innerHTML = `<div class="kpis"><div class="kpi" style="--c:rgba(255,107,139,.35)"><span>Overdue</span><b>${n('over')}</b><small>escalate now</small></div><div class="kpi" style="--c:rgba(255,180,84,.35)"><span>Due within 2h</span><b>${n('risk')}</b><small>alert the owner</small></div><div class="kpi" style="--c:rgba(95,227,161,.3)"><span>On track</span><b>${n('ok')}</b><small>healthy</small></div><div class="kpi"><span>Resolved</span><b>${S.tickets.length - open.length}</b><small>SLA stopped</small></div></div>
  <div class="grid g2"><div class="panel"><h3>Live countdowns</h3><p class="sub">Closest deadlines first. Updates every second.</p>${live.length ? live.map(rowHtml).join('') : '<div class="empty"><b>Nothing to watch</b>No open tickets.</div>'}</div>
  <div class="panel"><h3>Deadline rules</h3><p class="sub">Hours allowed per category and urgency. Changes apply to <b>new</b> tickets.</p>${cats.length ? `<div style="overflow:auto"><table class="tbl"><tr><th>Category</th>${['Low', 'Medium', 'High', 'Critical'].map(u => `<th>${u}</th>`).join('')}</tr>${cats.map(c => `<tr><td>${esc(c)}</td>${['Low', 'Medium', 'High', 'Critical'].map(u => { const r = S.rules.find(x => x.category === c && x.urgency === u); return `<td>${r ? `<input class="in" type="number" min="1" value="${r.deadline_hours}" data-rule="${r.id}" aria-label="${esc(c)} ${u} hours">` : '—'}</td>`; }).join('')}</tr>`).join('')}</table></div>` : '<p class="sub">Rules unavailable — is the backend running?</p>'}</div></div>`;
}

/* ------------------------------------------------------------------ actions */
const OUT = { NEW_TICKET: ['New ticket created', 'good'], FOLLOW_UP: ['Follow-up merged into an existing ticket', ''], DUPLICATE: ['Duplicate suppressed — nothing new created', ''], FALLBACK_TICKET: ['Created as Unclassified — AI engine was offline', 'bad'] };
function addResult(label, d) { S.results.unshift({ label, d, at: Date.now() }); S.results = S.results.slice(0, 12); showResults(); }
function showResults() {
  $('#results').innerHTML = S.results.length ? S.results.map(({ label, d }) => `<div class="res out-${d.outcome}"><div class="h"><span class="b neu">${esc(OUT[d.outcome]?.[0] || d.outcome)}</span><b>${esc(label)}</b>${d.ticketId ? `<button class="btn sm" data-act="open" data-id="${d.ticketId}">Open TKT-${100 + d.ticketId}</button>` : ''}</div>
  ${d.category ? `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="b cat">${esc(d.category)}</span>${urgB(d.urgency)}<span class="b neu">${esc(d.sentiment || '')}</span><span class="b neu">SLA ${d.slaHours ?? '—'}h</span>${d.escalated ? '<span class="b u-High">Urgency escalated</span>' : ''}<div style="flex:1;min-width:140px"><div class="bar"><i style="width:${Math.round(d.confidence || 0)}%"></i></div><small style="color:var(--dim)">${Math.round(d.confidence || 0)}% confidence${d.threading?.match_reason ? ' · ' + esc(d.threading.match_reason) : ''}</small></div></div>` : ''}
  ${d.warning ? `<p class="err" style="margin-top:8px">${esc(d.warning)} <button class="btn sm" data-act="reprocess" data-id="${d.emailId}">Retry classification</button></p>` : ''}</div>`).join('') : '<div class="empty"><b>Nothing yet</b>Add an email above and the AI’s decision will appear here.</div>';
}
async function ingest(email, label) { const r = await api('/emails/ingest', { method: 'POST', body: email }); addResult(label || email.subject, r.data); return r.data; }
const SAMPLE = [['rohan.k@gmail.com', 'Payment deducted twice #ORD-9921', '₹2,499 deducted twice and account blocked. Resolve immediately!'], ['rohan.k@gmail.com', 'Follow-up #ORD-9921', 'Still waiting on ₹2,499 double payment refund. Unacceptable!'], ['rohan.k@gmail.com', 'Payment deducted twice #ORD-9921', '₹2,499 deducted twice and account blocked. Resolve immediately!'], ['meera@techcorp.in', 'Checkout Error 500 crash #ACC-4410', 'Error 500 on invoice #ACC-4410.'], ['kabir@outlook.com', 'Order #ORD-7740 delayed', 'Order #ORD-7740 worth ₹1,200 not arrived.'], ['priya@design.co', 'Product color inquiry', 'Is the desk mat available in ocean blue?'], ['arjun@finops.io', 'GST invoice #ORD-5532', 'Send GST invoice for ₹8,500.'], ['offers@win.biz', 'Win a prize! Free SEO', 'Crypto giveaway! Unsubscribe now.']].map(([sender, subject, body]) => ({ sender, subject, body }));
async function batch(list) {
  const p = $('#prog'); p.hidden = false; const tally = { NEW_TICKET: 0, FOLLOW_UP: 0, DUPLICATE: 0, FALLBACK_TICKET: 0 }, fails = [];
  for (let i = 0; i < list.length; i++) { try { const d = await ingest(list[i]); tally[d.outcome]++; } catch (e) { fails.push(e.message); } p.firstElementChild.style.width = ((i + 1) / list.length * 100) + '%'; }
  setTimeout(() => { p.hidden = true; p.firstElementChild.style.width = '0'; }, 600);
  toast(`${tally.NEW_TICKET} new · ${tally.FOLLOW_UP} follow-ups merged · ${tally.DUPLICATE} duplicates blocked${fails.length ? ` · ${fails.length} failed` : ''}`, fails.length ? 'bad' : 'good'); await refresh(); return tally;
}
async function loadSample() { if (!S.online) return toast('Backend is offline — start it first.', 'bad'); go('ingest'); await batch(SAMPLE); }
function parseCsv(txt) {
  const rows = []; let cur = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i]; if (q) { if (c === '"' && txt[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; } else if (c === '"') q = true; else if (c === ',') { cur.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; cur.push(f); f = ''; if (cur.some(x => x.trim())) rows.push(cur); cur = []; } else f += c; }
  cur.push(f); if (cur.some(x => x.trim())) rows.push(cur); const h = rows.shift().map(x => x.trim().toLowerCase());
  return rows.map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()])));
}
async function upload(file) {
  if (!file) return; if (file.size > 5 * 1024 * 1024) return toast('File is larger than 5 MB.', 'bad'); if (!S.online) return toast('Backend is offline — start it first.', 'bad');
  try {
    const txt = await file.text(); let list;
    if (/\.json$/i.test(file.name)) { const j = JSON.parse(txt); list = (Array.isArray(j) ? j : [j]).map(x => ({ sender: x.sender || x.senderEmail || x.email, subject: x.subject, body: x.body || x.message })); }
    else list = parseCsv(txt).map(x => ({ sender: x.sender || x.senderemail || x.email, subject: x.subject, body: x.body || x.message }));
    const ok = list.filter(x => x.sender && x.subject && x.body); if (!ok.length) throw new Error('No valid rows. Each needs sender, subject and body.');
    if (ok.length < list.length) toast(`${list.length - ok.length} row(s) skipped — missing sender, subject or body.`);
    await batch(ok);
  } catch (e) { toast('Upload failed: ' + e.message, 'bad'); }
  $('#file').value = '';
}
async function setStatus(id, status) {
  const t = byId(id); if (!t || t.col === status) return; const prev = t.status; t.status = status; t.col = status; counts(); render(true); if (S.view === 'tickets') detail();
  try { await api(`/tickets/${id}/status`, { method: 'PATCH', body: { status } }); toast(`${t.ref} → ${COLS.find(c => c[0] === status)[1]}`, 'good'); }
  catch (e) { t.status = prev; t.col = prev === 'Closed' ? 'Resolved' : prev; toast('Could not update: ' + e.message, 'bad'); counts(); render(true); }
}
async function saveDraft(id) { const v = $('#draft').value; await api('/tickets/' + id, { method: 'PATCH', body: { reply_draft: v } }); toast('Draft saved', 'good'); return v; }

/* ------------------------------------------------------------------ events */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act, id = +el.dataset.id;
  try {
    switch (a) {
      case 'authtab': return authTab(el.dataset.v);
      case 'demo': return demo();
      case 'skip': return finishEntry();
      case 'logout': return logout();
      case 'go': return go(el.dataset.v);
      case 'retry': return refresh();
      case 'help': return help();
      case 'open': S.sel = id; S.detailFor = null; return go('tickets');
      case 'status': return setStatus(id, el.dataset.v);
      case 'fst': S.f.st = el.dataset.v; return tickets();
      case 'clear': S.f = { q: '', urg: '', cat: '', st: '' }; $('#gSearch').value = ''; return tickets();
      case 'sample': return loadSample();
      case 'template': { const b = new Blob(['sender,subject,body\ncustomer@example.com,Refund for order #ORD-1001,I was charged twice and need a refund.\n'], { type: 'text/csv' }), l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = 'mailmind-template.csv'; l.click(); return; }
      case 'example': $('#mFrom').value = 'anita.rao@gmail.com'; $('#mSub').value = 'Refund not received for order #ORD-3302'; $('#mBody').value = 'I cancelled order #ORD-3302 five days ago and the ₹3,200 refund still has not reached my account. Please resolve this soon.'; return;
      case 'save': return void await saveDraft(id);
      case 'send': { const v = await saveDraft(id); if (!v.trim()) return toast('Reply cannot be empty.', 'bad'); await setStatus(id, 'Resolved'); return toast('Reply sent & ticket resolved', 'good'); }
      case 'regen': { const t = byId(id); $('#draft').value = draft(t, null); return toast('Draft regenerated — remember to save.'); }
      case 'reprocess': { const r = await api(`/emails/${id}/reprocess`, { method: 'POST' }); addResult('Reprocessed', r.data); return refresh(); }
      case 'closemodal': return $('#modal')?.remove();
    }
  } catch (err) { toast(err.message, 'bad'); }
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'authForm') return submitAuth(e);
  if (e.target.id === 'mailForm') {
    e.preventDefault(); const sender = $('#mFrom').value.trim(), subject = $('#mSub').value.trim(), body = $('#mBody').value.trim(), err = m => { $('#mErr').textContent = m; };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) return err('Enter a valid customer email.'); if (!subject) return err('Add a subject.'); if (body.length < 10) return err('The message needs at least 10 characters.'); err('');
    if (!S.online) return err('Backend is offline — start it and retry.');
    $('#mGo').disabled = true;
    try { const d = await ingest({ sender, subject, body }); e.target.reset(); toast(OUT[d.outcome]?.[0] || 'Done', OUT[d.outcome]?.[1]); await refresh(); } catch (x) { err(x.message); }
    $('#mGo').disabled = false;
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'fUrg') { S.f.urg = e.target.value; tickets(true); } else if (e.target.id === 'fCat') { S.f.cat = e.target.value; tickets(true); } else if (e.target.id === 'file') upload(e.target.files[0]);
  else if (e.target.dataset.rule) { const v = parseInt(e.target.value, 10); if (!(v >= 1)) return toast('Hours must be 1 or more.', 'bad'); api('/sla/rules/' + e.target.dataset.rule, { method: 'PATCH', body: { deadline_hours: v } }).then(() => toast('SLA rule updated — applies to new tickets', 'good')).catch(x => toast(x.message, 'bad')); }
});
$('#gSearch').addEventListener('input', e => { S.f.q = e.target.value; if (S.view !== 'tickets') go('tickets', { keepScroll: true }); else tickets(true); });
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (e.key === 'Escape') { if ($('#entry').classList.contains('on')) finishEntry(); $('#modal')?.remove(); }
  if (typing || !S.user || e.metaKey || e.ctrlKey) return;
  if (e.key === '/') { e.preventDefault(); $('#gSearch').focus(); } const v = Object.keys(VIEWS)[+e.key - 1]; if (v) go(v);
});
/* drag & drop on the board + file drop zone */
document.addEventListener('dragstart', e => { const k = e.target.closest?.('.kc'); if (k) e.dataTransfer.setData('text/plain', k.dataset.id); });
document.addEventListener('dragover', e => { const l = e.target.closest?.('.lane'); if (l) { e.preventDefault(); l.classList.add('over'); } else if (e.target.closest?.('#drop')) { e.preventDefault(); $('#drop').classList.add('over'); } });
document.addEventListener('dragleave', e => { e.target.closest?.('.lane')?.classList.remove('over'); $('#drop')?.classList.remove('over'); });
document.addEventListener('drop', e => { const l = e.target.closest?.('.lane'); if (l) { e.preventDefault(); l.classList.remove('over'); setStatus(+e.dataTransfer.getData('text/plain'), l.dataset.col); } else if (e.target.closest?.('#drop')) { e.preventDefault(); $('#drop').classList.remove('over'); upload(e.dataTransfer.files[0]); } });

function help() {
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div class="card" role="dialog" aria-label="Quick guide"><h2>Quick guide</h2><p class="sub">Four places, one flow.</p>
  <div class="steps" style="grid-template-columns:1fr"><div class="step"><i>1</i><b>Add emails</b><span>Paste an email, upload a CSV/JSON, or load the sample inbox. The AI shows its decision for each.</span></div><div class="step"><i>2</i><b>Tickets</b><span>Search and filter, read the whole thread, edit the AI reply draft, then “Send &amp; resolve”.</span></div><div class="step"><i>3</i><b>Action board</b><span>Drag cards (or use ‹ ›) between New, In progress, Waiting and Resolved.</span></div><div class="step"><i>4</i><b>SLA monitor</b><span>Watch live countdowns and edit the deadline rules.</span></div></div>
  <p class="note" style="text-align:left">Shortcuts: <b>/</b> search · <b>1–5</b> switch sections · <b>Esc</b> close</p><button class="btn primary" style="margin-top:14px" data-act="closemodal">Got it</button></div>`; document.body.append(m);
}

/* ------------------------------------------------------------------ boot */
function boot() { $$('[data-ic]').forEach(b => { if (!b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[b.dataset.ic]}"/></svg>`); });
  clearInterval(S.poll); go(S.view); refresh(); S.poll = setInterval(() => refresh(true), 20000); }
setInterval(() => { $$('[data-sla]').forEach(el => { const t = byId(el.dataset.sla); if (!t) return; const s = sla(t); el.className = 'b ' + s.cls; el.textContent = '◷ ' + s.txt; }); }, 1000);
stage(); authTab('in');
const remembered = users().find(u => u.email === localStorage.getItem('mm_session'));
if (remembered) { S.user = remembered; mountUser(); $('#auth').hidden = true; $('#app').hidden = false; boot(); }
})();
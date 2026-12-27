/* The platform's own reader for its PDF files: opens at a question, enlarges, searches, takes pen, highlighter, shapes and text,
   keeps what the student adds and gives the file back with it. Loaded only when a file is opened.
   Places inside a page are counted in the file's own points from the top left, so they hold at any size. */
const HERE = new URL('.', import.meta.url);
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked: only a convenience */ } } };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const touchy = matchMedia('(hover: none)'), still = matchMedia('(prefers-reduced-motion: reduce)');
const GAP = 14, W = 595, H = 842;

/* ---------- what the student adds, and how it is kept ---------- */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const pack = pts => {
  let x = 0, y = 0, out = '';
  const put = n => { let v = n < 0 ? -n * 2 + 1 : n * 2; do { let d = v & 31; v >>>= 5; if (v) d |= 32; out += B64[d]; } while (v); };
  for (const [a, b] of pts) { const X = Math.round(a * 4), Y = Math.round(b * 4); put(X - x); put(Y - y); x = X; y = Y; }
  return out;
};
const unpack = text => {
  const pts = []; let i = 0, x = 0, y = 0;
  const take = () => { let v = 0, s = 0, d; do { d = B64.indexOf(text[i++]); if (d < 0) throw new Error('bad ink'); v |= (d & 31) << s; s += 5; } while (d & 32); return v & 1 ? -(v >> 1) : v >> 1; };
  while (i < text.length) { x += take(); y += take(); pts.push([x / 4, y / 4]); }
  return pts;
};
const HEX = /^#[0-9a-f]{6}$/i;
const frozen = new WeakMap();
const freeze = it => { if (!frozen.has(it)) frozen.set(it, it.k === 't' ? ['t', it.c, it.w, Math.round(it.x), Math.round(it.y), it.v] : [it.k, it.c, it.w, pack(it.pts)]); return frozen.get(it); };
const thaw = row => {   // saved marks may come from another device or an older version, so nothing is taken on trust
  try {
    const [k, c, w, a, b, v] = row;
    if (!HEX.test(c) || !(w > 0 && w < 60)) return null;
    if (k === 't') return typeof v === 'string' && v.trim() && Number.isFinite(a) && Number.isFinite(b) ? { k, c, w, x: a, y: b, v: v.slice(0, 4000) } : null;
    if (!['i', 's', 'h'].includes(k) || typeof a !== 'string') return null;
    const pts = unpack(a); return pts.length ? { k, c, w, pts } : null;
  } catch { return null; }
};
/* Fewer points for the same line. */
const thin = (pts, near) => {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]]; keep[0] = keep[pts.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len = Math.hypot(dx, dy) || 1; let far = 0, at = 0;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len; if (d > far) { far = d; at = i; } }
    if (far > near) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
};
const rtl = text => { const m = /[A-Za-z\u0590-\u08ff]/.exec(text); return !m || m[0] > '\u058f'; };
const line = (g, it) => {
  const p = it.pts; g.beginPath(); g.moveTo(p[0][0], p[0][1]);
  if (p.length === 1) g.lineTo(p[0][0] + .01, p[0][1]);
  else if (it.k === 's' || p.length === 2) for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]);
  else { for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(p.at(-1)[0], p.at(-1)[1]); }
  g.stroke();
};
const FONT = 'Inter,Vazirmatn,"IBM Plex Sans Arabic",system-ui,sans-serif', ROW = 1.5;
const words = (g, it, wide) => {   // the same breaks the page shows
  const out = [];
  for (const part of it.v.split('\n')) { let row = ''; for (const w of part.split(/(?<=\s)/)) { if (row && g.measureText((row + w).trimEnd()).width > wide) { out.push(row.trimEnd()); row = w; } else row += w; } out.push(row.trimEnd()); }
  return out;
};
const draw = (g, items, { night = false, text = false, wide = W, glow = night ? .45 : .36 } = {}) => {
  g.lineCap = g.lineJoin = 'round';
  for (const it of items) {
    const c = night && it.c === INK ? '#f2f4ff' : it.c;
    if (it.k === 't') {
      if (!text) continue;
      const r = rtl(it.v); g.save(); g.globalAlpha = 1; g.fillStyle = c; g.font = `500 ${it.w}px ${FONT}`; g.direction = r ? 'rtl' : 'ltr'; g.textAlign = r ? 'right' : 'left'; g.textBaseline = 'alphabetic';
      words(g, it, r ? it.x - 6 : wide - it.x - 6).forEach((row, i) => g.fillText(row, it.x, it.y + it.w * (ROW * i + 1.1))); g.restore(); continue;
    }
    g.globalAlpha = it.k === 'h' ? glow : 1; g.strokeStyle = c; g.lineWidth = it.w; line(g, it);
  }
  g.globalAlpha = 1;
};

/* ---------- its looks ---------- */
const sign = (d, more = '') => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${more}</svg>`;
const SIGN = {
  close: sign('M6 6l12 12M18 6 6 18'), find: sign('M20 20l-4.2-4.2', '<circle cx="10.8" cy="10.8" r="6.3"/>'), index: sign('M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01'),
  mark: sign('M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z'), night: sign('M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z'), save: sign('M12 4v11M7.5 10.8 12 15.2l4.5-4.4M5 19.5h14'),
  full: sign('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'), small: sign('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'), more: sign('M12 5.5h.01M12 12h.01M12 18.5h.01').replace('1.8', '2.6'),
  hand: sign('M6 3.5 18.5 12l-5.6 1.2L10 18.6z'), pen: sign('M4 20l1-4.2L16.2 4.6a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8.2 19z', '<path d="M14.2 6.6l3.2 3.2"/>'),
  glow: sign('M9 14.5 5.5 18H10l1.6-1.6M9 14.5l7.8-9.2a1.6 1.6 0 0 1 2.3-.1l.7.7a1.6 1.6 0 0 1-.1 2.3l-9 8z', '<path d="M4 21h15"/>'), shape: sign('M4 14.5h7.5V20H4z', '<circle cx="16" cy="8" r="4.2"/>'),
  text: sign('M5 7V5h14v2M12 5v14M9.5 19h5'), rub: sign('M9 19.5 4.6 15a1.6 1.6 0 0 1 0-2.2l7.9-7.9a1.6 1.6 0 0 1 2.2 0l4.4 4.4a1.6 1.6 0 0 1 0 2.2l-8 8zM8.2 9.3l6.6 6.6M9 19.5h10'),
  undo: sign('M8 5 4 9l4 4M4 9h9.5a5.5 5.5 0 0 1 0 11H9'), redo: sign('M16 5l4 4-4 4M20 9h-9.5a5.5 5.5 0 0 0 0 11H15'), less: sign('M5 12h14'), plus: sign('M12 5v14M5 12h14'), fit: sign('M3.5 12h17M7 8.5 3.5 12 7 15.500M17 8.500l3.500 3.500-3.500 3.500'),
  line: sign('M5 19 19 5'), arrow: sign('M5 19 19 5M11 5h8v8'), box: sign('M5 6h14v12H5z'), ring: sign('M12 5.500a7.500 6.500 0 1 0 0 13 7.500 6.500 0 1 0 0-13z'), bin: sign('M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7'), done: sign('M5 12.500l4.500 4.500L19 7.500'), up: sign('M6 14.500l6-6 6 6'), down: sign('M6 9.500l6 6 6-6'), print: sign('M7 9V4h10v5M7 17H4.500v-7h15v7H17M7 14h10v6H7z'), image: sign('M4 5h16v14H4zM4 16l4.500-4.500 4 4L15 13l5 4.500', '<circle cx="15.500" cy="8.800" r="1.200"/>'), file: sign('M7 3.500h7l4 4V20.500H7zM13.500 3.500V8H18')
};
const INK = '#1b2145';
const TOOLS = [['hand', 'تصفّح', 'V'], ['pen', 'قلم', 'P'], ['glow', 'تظليل', 'H'], ['shape', 'أشكال', 'S'], ['text', 'كتابة', 'T'], ['rub', 'ممحاة', 'E']];
const COLORS = { pen: [INK, '#e0353f', '#2b62e3', '#178a5a', '#e98a15', '#8a43c9'], glow: ['#ffd52e', '#6fdc92', '#ff8fbd', '#7dbdff', '#ffb056'] };
COLORS.shape = COLORS.text = COLORS.pen;
const SIZES = { pen: [1.2, 2.2, 4], glow: [9, 14, 20], shape: [1.2, 2.2, 4], text: [11, 15, 21] };
const COLOR_NAMES = { [INK]: 'كحلي', '#e0353f': 'أحمر', '#2b62e3': 'أزرق', '#178a5a': 'أخضر', '#e98a15': 'برتقالي', '#8a43c9': 'بنفسجي', '#ffd52e': 'أصفر', '#6fdc92': 'أخضر فاتح', '#ff8fbd': 'وردي', '#7dbdff': 'أزرق فاتح', '#ffb056': 'برتقالي فاتح' };
const button = (act, icon, label, more = '') => `<button type="button" data-act="${act}" aria-label="${label}" title="${label}" ${more}>${SIGN[icon]}</button>`;
const safe = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fold = s => s.toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s/g, ' ');

let open = null;
export const isOpen = () => !!open;
export const closeReader = () => open?.shut();

export async function openReader(o) {
  if (open) open.shut(true);
  const count = o.pages, high = n => o.heights?.[n - 1] || H, sum = [0]; for (let n = 1; n <= count; n++) sum[n] = sum[n - 1] + high(n);
  const box = document.createElement('div'); box.className = 'reader'; box.dir = 'rtl'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', o.title);
  box.innerHTML = `
    <header class="reader-top">
      ${button('close', 'close', 'إغلاق')}
      <div class="reader-name"><strong>${safe(o.title)}</strong><span data-saved>${safe(o.badge || '')}</span></div>
      <div class="reader-group">${button('find', 'find', 'بحث في الملف')}${button('index', 'index', 'الفهرس')}<span class="reader-wide">${button('mark', 'mark', 'علامة على هذه الصفحة', 'aria-pressed="false"')}${button('night', 'night', 'ورق داكن', 'aria-pressed="false"')}${button('full', 'full', 'ملء الشاشة')}</span>
        <button type="button" class="reader-save reader-wide" data-act="menu" aria-haspopup="true" aria-expanded="false">${SIGN.save}<span>تحميل</span></button><span class="reader-narrow">${button('menu', 'more', 'المزيد', 'aria-haspopup="true" aria-expanded="false"')}</span></div>
    </header>
    <div class="reader-stage" tabindex="0" dir="ltr" aria-label="صفحات الملف"><div class="reader-board"></div></div>
    <div class="reader-wait" role="status"><span class="line-loader" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><p>جارٍ فتح الملف…</p></div>
    <p class="reader-told" role="status" aria-live="polite" hidden></p>
    <aside class="reader-side" hidden aria-label="الفهرس والبحث"></aside>
    <div class="reader-menu" role="menu" hidden></div>
    <div class="reader-foot">
      <div class="reader-options" hidden></div>
      <div class="reader-tools" role="toolbar" aria-label="أدوات الصفحة">${TOOLS.map(([id, label, key]) => `<button type="button" data-tool="${id}" aria-label="${label}" title="${label} (${key})" aria-pressed="false">${SIGN[id]}<small>${label}</small></button>`).join('')}<i></i><button type="button" data-act="undo" aria-label="تراجع" title="تراجع (Ctrl+Z)" disabled>${SIGN.undo}<small>تراجع</small></button><button type="button" data-act="redo" aria-label="إعادة" title="إعادة (Ctrl+Y)" disabled>${SIGN.redo}<small>إعادة</small></button></div>
    </div>
    <div class="reader-where" dir="ltr">${button('less', 'less', 'تصغير')}<button type="button" data-act="fit" class="reader-percent" aria-label="ملء العرض" title="ملء العرض">100%</button>${button('plus', 'plus', 'تكبير')}<i></i><label><input type="text" inputmode="numeric" autocomplete="off" aria-label="رقم الصفحة"><span>/ ${count}</span></label></div>`;
  const $ = q => box.querySelector(q), stage = $('.reader-stage'), board = $('.reader-board'), side = $('.reader-side'), menu = $('.reader-menu'), options = $('.reader-options'), wait = $('.reader-wait'), pageBox = $('.reader-where input'), saved = $('[data-saved]'), toldBox = $('.reader-told');
  const from = document.activeElement, hidden = [...document.body.children].filter(e => !e.inert && !e.matches('script,style,link'));
  document.body.append(box); hidden.forEach(e => { e.inert = true; }); document.documentElement.classList.add('reading');
  let shut = false, lib = null, pdf = null, task = null, scale = 1, page = clamp(o.page || 1, 1, count), night = !!store.get('step-pdf-night'), here = o.top != null ? { page, top: o.top, end: o.end || 0 } : null;
  const prefs = { pen: { c: 0, s: 1 }, glow: { c: 0, s: 1 }, shape: { c: 1, s: 1, f: 'ring' }, text: { c: 1, s: 1 }, ...store.get('step-pdf-tools') };
  const say = (text, ms = 2600) => { toldBox.textContent = text; toldBox.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { toldBox.hidden = true; }, ms); };

  /* ---------- where every page stands ---------- */
  const pad = () => ({ top: box.classList.contains('is-bare') ? 10 : $('.reader-top').offsetHeight + 12, foot: box.classList.contains('is-bare') ? 24 : 150, side: stage.clientWidth < 700 ? 6 : 24 });
  let edge = pad();
  const topOf = n => edge.top + sum[n - 1] * scale + GAP * (n - 1);
  const pageAt = y => { let a = 1, b = count; while (a < b) { const m = (a + b + 1) >> 1; if (topOf(m) <= y) a = m; else b = m - 1; } return a; };
  const fitWidth = () => Math.min((stage.clientWidth - edge.side * 2) / W, stage.clientWidth < 700 ? 9 : 1.55);
  const least = () => Math.min(fitWidth(), (stage.clientHeight - 40) / H) * .6, most = () => Math.max(5, fitWidth() * 4);
  const sheets = new Map();
  const place = () => {
    board.style.setProperty('--scale-factor', scale); board.style.setProperty('--z', scale);
    board.style.width = Math.max(stage.clientWidth, W * scale + edge.side * 2) + 'px'; board.style.height = topOf(count) + high(count) * scale + edge.foot + 'px';
    const left = Math.max(edge.side, (stage.clientWidth - W * scale) / 2);
    for (const [n, s] of sheets) { s.el.style.cssText = `left:${left}px;top:${topOf(n)}px;width:${W * scale}px;height:${high(n) * scale}px`; }
    $('.reader-percent').textContent = Math.round(scale / fitWidth() * 100) + '%';
  };
  let settleT = 0;
  const zoom = (to, fx = stage.clientWidth / 2, fy = stage.clientHeight / 2) => {
    const next = clamp(to, least(), most()); if (Math.abs(next - scale) < 1e-4) return;
    const n = pageAt(stage.scrollTop + fy), dy = (stage.scrollTop + fy - topOf(n)) / scale, left = Math.max(edge.side, (stage.clientWidth - W * scale) / 2), dx = (stage.scrollLeft + fx - left) / scale;
    scale = next; place();
    stage.scrollTop = topOf(n) + dy * scale - fy; stage.scrollLeft = Math.max(edge.side, (stage.clientWidth - W * scale) / 2) + dx * scale - fx;
    clearTimeout(settleT); settleT = setTimeout(settle, 130); look();
  };
  const settle = () => { if (shut) return; for (const s of sheets.values()) inkOn(s); look(); };
  const go = (n, y = 0, calm = false) => { stage.scrollTo({ top: Math.max(0, topOf(n) + y * scale - (y ? stage.clientHeight * .26 : edge.top - 2)), behavior: calm && !still.matches ? 'smooth' : 'instant' }); look(); };

  /* ---------- pages come and go with the scroll ---------- */
  const look = () => {
    if (shut) return;
    const t = stage.scrollTop, b = t + stage.clientHeight, a = Math.max(1, pageAt(t) - 1), z = Math.min(count, pageAt(b) + 1);
    for (const [n, s] of sheets) if (n < a - 1 || n > z + 1) drop(n, s);
    for (let n = a; n <= z; n++) if (!sheets.has(n)) make(n);
    const now = pageAt(t + stage.clientHeight * .4);
    if (now !== page || !pageBox.value) { page = now; if (document.activeElement !== pageBox) pageBox.value = page; $('[data-act=mark]').setAttribute('aria-pressed', marks.has(page)); }
    work();
  };
  const make = n => {
    const el = document.createElement('div'); el.className = 'reader-sheet'; el.dataset.page = n;
    el.innerHTML = `<canvas class="reader-paper"></canvas><div class="textLayer"></div><div class="reader-found"></div><canvas class="reader-ink"></canvas><div class="reader-links"></div><div class="reader-texts"></div>`;
    const s = { n, el, paper: el.children[0], words: el.children[1], found: el.children[2], ink: el.children[3], links: el.children[4], texts: el.children[5], done: 0 };
    sheets.set(n, s); board.append(el); const left = Math.max(edge.side, (stage.clientWidth - W * scale) / 2); el.style.cssText = `left:${left}px;top:${topOf(n)}px;width:${W * scale}px;height:${high(n) * scale}px`;
    if (here?.page === n) pointOut(s);
    inkOn(s); textsOn(s); return s;
  };
  const drop = (n, s) => { if (editing?.sheet === s) return; s.task?.cancel(); s.layer?.cancel(); s.gone = true; s.paper.width = s.ink.width = 0; s.page?.cleanup(); s.el.remove(); sheets.delete(n); };
  const pointOut = s => {
    const end = clamp(here.end ? here.end - 5 : here.top + 120, here.top + 26, Math.min(here.top + 250, high(s.n) - 24)), el = document.createElement('div'); el.className = 'reader-here';
    el.style.cssText = `top:${(here.top - 5) / high(s.n) * 100}%;height:${(end - here.top + 5) / high(s.n) * 100}%`; s.el.prepend(el);
  };
  const want = n => { const cap = touchy.matches ? 7e6 : 14e6; return Math.min((devicePixelRatio || 1) * scale, Math.sqrt(cap / (W * high(n)))); };
  let busy = null;
  const work = async () => {
    if (busy || !pdf || shut) return;
    const mid = stage.scrollTop + stage.clientHeight / 2, next = [...sheets.values()].filter(s => !s.bad && Math.abs(s.done - want(s.n)) > .01).sort((a, b) => Math.abs(topOf(a.n) + high(a.n) * scale / 2 - mid) - Math.abs(topOf(b.n) + high(b.n) * scale / 2 - mid))[0];
    if (!next) return; busy = next; const s = next, r = want(s.n);
    try {
      s.page ||= await pdf.getPage(s.n); if (s.gone || shut) return;
      const view = s.page.getViewport({ scale: r * W / s.page.getViewport({ scale: 1 }).width }), fresh = document.createElement('canvas'); fresh.width = Math.floor(view.width); fresh.height = Math.floor(view.height); fresh.className = 'reader-paper';
      s.task = s.page.render({ canvasContext: fresh.getContext('2d', { alpha: false }), viewport: view }); await s.task.promise;
      if (s.gone || shut) return;
      s.paper.replaceWith(fresh); s.paper.width = 0; s.paper = fresh; s.done = r; s.el.classList.add('is-ready');
      if (!s.layer) void wordsOn(s);
    } catch (e) { if (e?.name !== 'RenderingCancelledException' && !s.gone) { s.bad = true; console.warn('page', s.n, e); s.el.classList.add('is-bad'); } }
    finally { busy = null; if (!shut) work(); }
  };
  const wordsOn = async s => {
    try {
      s.layer = { cancel() {} };
      const view = s.page.getViewport({ scale }), content = await s.page.getTextContent(); if (s.gone || shut) return;
      s.layer = new lib.TextLayer({ textContentSource: content, container: s.words, viewport: view }); await s.layer.render(); s.spans = s.layer.textDivs; if (query) foundOn(s);
      for (const a of await s.page.getAnnotations()) {
        if (a.subtype !== 'Link' || s.gone) continue;
        const url = a.url && /^https?:/i.test(a.url) ? a.url : ''; if (!url && !a.dest) continue;
        const [x1, y1, x2, y2] = a.rect, el = document.createElement('a'); el.style.cssText = `left:${x1 / W * 100}%;top:${(high(s.n) - y2) / high(s.n) * 100}%;width:${(x2 - x1) / W * 100}%;height:${(y2 - y1) / high(s.n) * 100}%`;
        if (url) { el.href = url; el.target = '_blank'; el.rel = 'noopener noreferrer'; el.setAttribute('aria-label', url); } else { el.href = '#'; el.setAttribute('aria-label', 'انتقال داخل الملف'); el.onclick = async e => { e.preventDefault(); try { const d = typeof a.dest === 'string' ? await pdf.getDestination(a.dest) : a.dest; go(typeof d[0] === 'object' ? await pdf.getPageIndex(d[0]) + 1 : d[0] + 1, 0); } catch { say('هذا الرابط لا يعمل في الملف.'); } }; }
        s.links.append(el);
      }
    } catch (e) { if (!s.gone && e?.name !== 'AbortException') console.warn('words', s.n, e); }
  };

  /* ---------- marks: ink, shapes and text ---------- */
  const notes = new Map(), marks = new Set(), past = [], ahead = [];
  const listOf = n => notes.get(n) || [];
  const load = () => {
    const kept = o.keep.load() || {};
    for (const [n, rows] of Object.entries(kept.p || {})) { const list = Array.isArray(rows) ? rows.map(thaw).filter(Boolean) : []; if (+n >= 1 && +n <= count && list.length) notes.set(+n, list); }
    for (const n of Array.isArray(kept.b) ? kept.b : []) if (Number.isInteger(n) && n >= 1 && n <= count) marks.add(n);
  };
  load();
  let saveT = 0, dirty = false, saves = 0;
  const flush = () => {
    if (!dirty) return; dirty = false; clearTimeout(saveT);
    const p = {}; for (const [n, list] of notes) if (list.length) p[n] = list.map(freeze);
    const told = o.keep.save({ ...(Object.keys(p).length ? { p } : {}), ...(marks.size ? { b: [...marks].sort((a, b) => a - b) } : {}) });
    const show = t => { saved.textContent = t.text; saved.classList.toggle('is-wrong', !t.ok); if (!t.ok) say(t.text, 5200); }, turn = ++saves; show(told);
    void told.later?.then(t => { if (!shut && turn === saves && !dirty) show(t); });
  };
  const keep = () => { dirty = true; saved.textContent = 'جارٍ الحفظ…'; saved.classList.remove('is-wrong'); clearTimeout(saveT); saveT = setTimeout(flush, 700); };
  const put = (changes, way) => { for (const c of changes) { notes.set(c.n, way > 0 ? c.after : c.before); const s = sheets.get(c.n); if (s) { inkOn(s); textsOn(s); } } keep(); $('[data-act=undo]').disabled = !past.length; $('[data-act=redo]').disabled = !ahead.length; };
  const commit = changes => { past.push(changes); if (past.length > 200) past.shift(); ahead.length = 0; put(changes, 1); };
  const undo = () => { finishText(); const c = past.pop(); if (c) { ahead.push(c); put(c, -1); } }, redo = () => { finishText(); const c = ahead.pop(); if (c) { past.push(c); put(c, 1); } };
  const change = (n, after) => commit([{ n, before: listOf(n), after }]);

  const sharp = () => Math.min(devicePixelRatio || 1, 2);
  const inkOn = (s, live = null) => {
    const items = listOf(s.n), k = Math.min(scale * sharp(), Math.sqrt(9e6 / (W * high(s.n)))), wide = Math.round(W * k), tall = Math.round(high(s.n) * k), g = s.ink.getContext('2d');
    if (!live && !items.some(i => i.k !== 't')) { if (s.ink.width !== 1) s.ink.width = s.ink.height = 1; return; }
    if (live && s.base) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, wide, tall); g.drawImage(s.base, 0, 0); g.setTransform(k, 0, 0, k, 0, 0); draw(g, [live], { night }); return; }
    s.ink.width = wide; s.ink.height = tall; g.setTransform(k, 0, 0, k, 0, 0); draw(g, items, { night });
    if (live) { s.base = document.createElement('canvas'); s.base.width = wide; s.base.height = tall; s.base.getContext('2d').drawImage(s.ink, 0, 0); draw(g, [live], { night }); }
  };
  const dress = (el, it, n) => {
    const r = rtl(it.v || ''); el.dir = r ? 'rtl' : 'ltr'; const room = (r ? it.x - 6 : W - it.x - 6) * 16 / it.w;
    el.style.cssText = `${r ? 'right' : 'left'}:${(r ? W - it.x : it.x) / W * 100}%;top:${it.y / high(n) * 100}%;color:${night && it.c === INK ? '#f2f4ff' : it.c};max-width:${Math.max(24, room)}px;transform:scale(calc(var(--z)*${it.w / 16}));transform-origin:${r ? '100%' : '0'} 0`;
  };
  const textsOn = s => {
    s.texts.querySelectorAll('.reader-text').forEach(e => { if (e !== editing?.el) e.remove(); });
    for (const it of listOf(s.n)) if (it.k === 't' && it !== editing?.was) { const el = document.createElement('div'); el.className = 'reader-text'; el.textContent = it.v; dress(el, it, s.n); el.item = it; s.texts.append(el); }
  };

  /* ---------- writing ---------- */
  let editing = null;
  const startText = (s, it, was = null) => {
    finishText();
    let el = was && [...s.texts.children].find(e => e.item === was);
    if (!el) { el = document.createElement('div'); el.className = 'reader-text'; s.texts.append(el); }
    editing = { s, sheet: s, it: { ...it }, was, el }; el.textContent = it.v; dress(el, editing.it, s.n); el.classList.add('is-writing');
    el.contentEditable = 'plaintext-only'; if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.setAttribute('role', 'textbox'); el.setAttribute('aria-label', 'نص على الصفحة'); el.spellcheck = false; el.focus({ preventScroll: true });
    const range = document.createRange(); range.selectNodeContents(el); range.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
    const chip = document.createElement('div'); chip.className = 'reader-chip'; chip.dir = 'rtl'; chip.innerHTML = button('textdone', 'done', 'تم') + button('textgone', 'bin', 'حذف النص'); editing.chip = chip; s.texts.append(chip); beside();
    el.oninput = () => { editing.it.v = el.innerText; dress(el, editing.it, s.n); beside(); };
    el.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); };
    optionsOn();
  };
  const beside = () => {
    const { it, chip, s } = editing, r = rtl(it.v || ''), under = it.y * scale < 52; chip.classList.toggle('is-under', under);
    chip.style.cssText = `top:${it.y / high(s.n) * 100}%;${r ? `right:${Math.min((W - it.x) / W * 100, 100 - 9000 / (W * scale))}%` : `left:${Math.min(it.x / W * 100, 100 - 9000 / (W * scale))}%`}`;
  };
  const finishText = (away = false) => {
    if (!editing) return; const { s, it, was, el } = editing; const v = away ? '' : el.innerText.replace(/\u00a0/g, ' ').replace(/\s+$/, ''); editing.chip.remove(); editing = null; el.remove(); if (away && !was) { optionsOn(); textsOn(s); return; }
    const list = listOf(s.n), next = v.trim() ? { ...it, v: v.slice(0, 4000) } : null;
    if (was && next && ['v', 'c', 'w', 'x', 'y'].every(k => was[k] === next[k])) textsOn(s);
    else if (was) change(s.n, next ? list.map(i => i === was ? next : i) : list.filter(i => i !== was)); else if (next) change(s.n, [...list, next]); else textsOn(s);
    optionsOn();
  };

  /* ---------- tools ---------- */
  let tool = 'hand', stylus = false;
  const pick = id => {
    if (id !== 'text') finishText(); tool = id; box.dataset.tool = id;
    box.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === id)); optionsOn(); if (id !== 'hand') getSelection()?.removeAllRanges();
  };
  const optionsOn = () => {
    const p = prefs[tool]; options.hidden = !p; if (!p) return;
    const c = editing ? editing.it.c : COLORS[tool][p.c], w = editing ? editing.it.w : SIZES[tool][p.s];
    options.innerHTML = `${tool === 'shape' ? `<span role="group" aria-label="الشكل">${[['line', 'خط'], ['arrow', 'سهم'], ['box', 'مربع'], ['ring', 'دائرة']].map(([f, l]) => `<button type="button" data-form="${f}" aria-label="${l}" title="${l}" aria-pressed="${p.f === f}">${SIGN[f]}</button>`).join('')}</span><i></i>` : ''}
      <span role="group" aria-label="اللون">${COLORS[tool].map((h, i) => `<button type="button" class="reader-color" data-color="${i}" aria-label="${COLOR_NAMES[h]}" title="${COLOR_NAMES[h]}" aria-pressed="${h === c}"><b style="background:${h}"></b></button>`).join('')}</span><i></i>
      <span role="group" aria-label="الحجم">${SIZES[tool].map((h, i) => `<button type="button" class="reader-size" data-size="${i}" aria-label="${['صغير', 'وسط', 'كبير'][i]}" title="${['صغير', 'وسط', 'كبير'][i]}" aria-pressed="${h === w}">${tool === 'text' ? `<b style="font-size:${12 + i * 4}px">ع</b>` : `<b style="--d:${[5, 9, 14][i]}px"></b>`}</button>`).join('')}</span>`;
  };
  const shapeOf = (f, [x1, y1], [x2, y2], w) => {
    if (f === 'box') return { k: 's', pts: [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]] };
    if (f === 'ring') { const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = Math.abs(x2 - x1) / 2, ry = Math.abs(y2 - y1) / 2; return { k: 'i', pts: Array.from({ length: 37 }, (_, i) => [cx + rx * Math.cos(i / 36 * 2 * Math.PI), cy + ry * Math.sin(i / 36 * 2 * Math.PI)]) }; }
    if (f === 'arrow') { const a = Math.atan2(y2 - y1, x2 - x1), l = 7 + w * 2.5, h = t => [x2 - l * Math.cos(a + t), y2 - l * Math.sin(a + t)]; return { k: 's', pts: [[x1, y1], [x2, y2], h(.5), [x2, y2], h(-.5)] }; }
    return { k: 's', pts: [[x1, y1], [x2, y2]] };
  };
  const spot = (s, e) => { const r = s.el.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width * W, 0, W), clamp((e.clientY - r.top) / r.height * high(s.n), 0, high(s.n))]; };
  const sheetOf = e => sheets.get(+e.target.closest?.('.reader-sheet')?.dataset.page);
  const far = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const rub = (s, e) => {
    const p = spot(s, e), r = (touchy.matches ? 13 : 8) / scale, on = [...s.texts.children].filter(el => { const b = el.getBoundingClientRect(); return e.clientX >= b.left - 4 && e.clientX <= b.right + 4 && e.clientY >= b.top - 4 && e.clientY <= b.bottom + 4; }).map(el => el.item);
    const next = act.now.filter(it => it.k === 't' ? !on.includes(it) : !it.pts.some((q, i) => far(p, it.pts[Math.max(0, i - 1)], q) < r + it.w / 2));
    if (next.length !== act.now.length) { act.now = next; notes.set(s.n, next); inkOn(s); textsOn(s); }
  };

  /* One finger or the mouse draws; two fingers move and enlarge. Once a stylus has been used, fingers only move the page. */
  let act = null, hand = null; const fingers = new Map();
  const finish = away => {
    const a = act; act = null; if (!a) return; a.s.base = null;
    if (a.kind === 'rub') { const now = a.now; notes.set(a.s.n, a.was); if (!away && now.length !== a.was.length) change(a.s.n, now); else { inkOn(a.s); textsOn(a.s); } return; }
    if (a.kind === 'move') { if (a.moved && !away) change(a.s.n, listOf(a.s.n).map(i => i === a.item ? { ...a.item, x: a.to[0], y: a.to[1] } : i)); else { textsOn(a.s); if (!a.moved && !away) startText(a.s, a.item, a.item); } return; }
    const it = a.it; let good = !away && (it.pts.length > 1 || a.kind === 'pen');
    if (good && a.kind === 'shape' && Math.hypot(a.at[0] - a.start[0], a.at[1] - a.start[1]) < 4) good = false;
    if (good && a.kind === 'glow') { const ys = it.pts.map(p => p[1]), xs = it.pts.map(p => p[0]), x1 = Math.min(...xs), x2 = Math.max(...xs); if (x2 - x1 > 20 && Math.max(...ys) - Math.min(...ys) < it.w * .5 + 5) { const y = ys.reduce((p, q) => p + q) / ys.length; it.pts = [[x1, y], [x2, y]]; } }
    if (good) { if (a.kind !== 'shape') it.pts = thin(it.pts, .4 / Math.max(1, scale)); change(a.s.n, [...listOf(a.s.n), it]); } else inkOn(a.s);
  };
  stage.addEventListener('pointerdown', e => {
    closeMenu(); if (e.pointerType === 'pen') stylus = true;
    if (e.pointerType === 'touch') { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (tool !== 'hand' && tool !== 'text' && fingers.size === 2) { finish(!(act?.it?.pts.length > 24)); hand = null; pinch(); return; } }
    if (e.button || tool === 'hand' || fingers.size > 1) return;
    const s = sheetOf(e);
    if (tool === 'text') {
      if (e.target.closest('.reader-chip')) return; if (editing && !editing.el.contains(e.target)) { e.preventDefault(); finishText(); tapped = -1; return; }
      const el = e.target.closest('.reader-text'); if (el && el !== editing?.el && s) { e.preventDefault(); stage.setPointerCapture(e.pointerId); act = { kind: 'move', s, item: el.item, el, start: spot(s, e), to: [el.item.x, el.item.y], id: e.pointerId }; }
      return;
    }
    if (e.pointerType === 'touch' && stylus) { hand = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    if (!s) return; e.preventDefault(); stage.setPointerCapture(e.pointerId); const p = spot(s, e), pr = prefs[tool];
    if (tool === 'rub') { act = { kind: 'rub', s, id: e.pointerId, was: listOf(s.n), now: listOf(s.n) }; rub(s, e); return; }
    act = { kind: tool, s, id: e.pointerId, start: p, at: p, it: { k: tool === 'glow' ? 'h' : 'i', c: COLORS[tool][pr.c], w: SIZES[tool][pr.s], pts: [p] } }; if (tool === 'glow') s.base = null; inkOn(s, act.it);
  });
  let frame = 0;
  stage.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (span) { spread(); return; } }
    if (hand?.id === e.pointerId) { stage.scrollLeft -= e.clientX - hand.x; stage.scrollTop -= e.clientY - hand.y; hand.x = e.clientX; hand.y = e.clientY; return; }
    if (act?.id !== e.pointerId) return;
    if (act.kind === 'rub') { rub(act.s, e); return; }
    if (act.kind === 'move') { const p = spot(act.s, e), d = [p[0] - act.start[0], p[1] - act.start[1]]; if (!act.moved && Math.hypot(...d) * scale < 6) return; act.moved = true; act.to = [clamp(act.item.x + d[0], 8, W - 8), clamp(act.item.y + d[1], 0, high(act.s.n) - 10)]; dress(act.el, { ...act.item, x: act.to[0], y: act.to[1] }, act.s.n); return; }
    if (act.kind === 'shape') { act.at = spot(act.s, e); let to = act.at; if (e.shiftKey) { const dx = to[0] - act.start[0], dy = to[1] - act.start[1]; if (/line|arrow/.test(prefs.shape.f)) to = Math.abs(dx) > Math.abs(dy) ? [to[0], act.start[1]] : [act.start[0], to[1]]; else { const m = Math.max(Math.abs(dx), Math.abs(dy)); to = [act.start[0] + Math.sign(dx) * m, act.start[1] + Math.sign(dy) * m]; } } Object.assign(act.it, shapeOf(prefs.shape.f, act.start, to, act.it.w)); }
    else for (const m of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = spot(act.s, m), q = act.it.pts.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) * scale > 1.2) act.it.pts.push(p); }
    frame ||= requestAnimationFrame(() => { frame = 0; if (act?.it) inkOn(act.s, act.it); });
  });
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, e => { fingers.delete(e.pointerId); if (span && fingers.size < 2) { span = null; } if (hand?.id === e.pointerId) hand = null; if (act?.id === e.pointerId) finish(type === 'pointercancel'); });

  let span = null;   // two fingers while a drawing tool is chosen
  const both = () => { const [a, b] = [...fingers.values()], r = stage.getBoundingClientRect(); return { x: (a[0] + b[0]) / 2 - r.left, y: (a[1] + b[1]) / 2 - r.top, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
  const pinch = () => { span = both(); };
  const spread = () => { const was = span, now = both(); span = now; stage.scrollLeft -= now.x - was.x; stage.scrollTop -= now.y - was.y; zoom(scale * now.d / was.d, now.x, now.y); };
  let two = null;   // and while browsing, where one finger scrolls by itself
  const ends = e => { const [a, b] = e.touches, r = stage.getBoundingClientRect(); return { x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 }; };
  stage.addEventListener('touchstart', e => { if ((tool === 'hand' || tool === 'text') && e.touches.length === 2) { e.preventDefault(); two = ends(e); } }, { passive: false });
  stage.addEventListener('touchmove', e => { if (two && e.touches.length === 2) { if (e.cancelable) e.preventDefault(); const now = ends(e); stage.scrollLeft -= now.x - two.x; stage.scrollTop -= now.y - two.y; zoom(scale * now.d / two.d, now.x, now.y); two = now; } }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) stage.addEventListener(type, e => { if (e.touches.length < 2) two = null; });
  stage.addEventListener('gesturestart', e => e.preventDefault());
  stage.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = stage.getBoundingClientRect(); zoom(scale * Math.exp(-clamp(e.deltaY, -60, 60) * .01), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  let tapped = 0, tapAt = [0, 0], tapT = 0;
  stage.addEventListener('click', e => {
    const s = sheetOf(e);
    if (tool === 'text') { if (tapped === -1) { tapped = 0; return; } if (editing || !s || e.target.closest('.reader-text,.reader-chip')) return; const [x, y] = spot(s, e), p = prefs.text, w = SIZES.text[p.s]; startText(s, { k: 't', c: COLORS.text[p.c], w, x: clamp(x, 14, W - 14), y: clamp(y - w * .75, 0, high(s.n) - w * 1.5), v: '' }); return; }
    if (tool !== 'hand' || e.target.closest('a') || String(getSelection())) return;
    const near = Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 30, twice = e.timeStamp - tapped < 330 && near; tapAt = [e.clientX, e.clientY]; tapped = twice ? 0 : e.timeStamp; clearTimeout(tapT);
    if (twice && touchy.matches) { const r = stage.getBoundingClientRect(), f = fitWidth(); zoom(scale > f * 1.25 ? f : f * 2.2, e.clientX - r.left, e.clientY - r.top); }
    else if (touchy.matches && box.classList.contains('is-full')) tapT = setTimeout(() => bare(!box.classList.contains('is-bare')), 340);
  });
  let scrollF = 0; stage.addEventListener('scroll', () => { scrollF ||= requestAnimationFrame(() => { scrollF = 0; look(); }); }, { passive: true });

  /* ---------- index, search, menu ---------- */
  let tab = '', query = '', hits = [], hit = -1, texts = null;
  const showSide = id => {
    if (tab === id) { closeSide(); return; } tab = id; side.hidden = false; closeMenu(); toldBox.hidden = true; for (const t of ['find', 'index']) $(`[data-act=${t}]`).setAttribute('aria-pressed', t === id);
    if (id === 'index') {
      const own = [...new Set([...marks, ...[...notes].filter(([, l]) => l.length).map(([n]) => n)])].sort((a, b) => a - b); let on = -1; o.contents.forEach((c, i) => { if (c.page <= page) on = i; });
      side.innerHTML = `<header><h2>الفهرس</h2>${button('sideclose', 'close', 'إغلاق الفهرس')}</header><div class="reader-list">${own.length ? `<h3>صفحاتك</h3><div class="reader-own">${own.map(n => `<button type="button" data-go="${n}" title="${marks.has(n) ? 'عليها علامة' : 'فيها تعديلات'}">${marks.has(n) ? SIGN.mark : SIGN.pen}<span>${n}</span></button>`).join('')}</div>` : ''}${o.contents.length ? `<h3>المحتوى</h3>` : '<p>اكتب رقم الصفحة أسفل الشاشة للانتقال إليها.</p>'}${o.contents.map((c, i) => `<button type="button" data-go="${c.page}" ${i === on ? 'aria-current="true"' : ''}><span>${safe(c.title)}</span><small>${c.page}</small></button>`).join('')}</div>`;
      side.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
    } else {
      side.innerHTML = `<header><h2>بحث في الملف</h2>${button('sideclose', 'close', 'إغلاق البحث')}</header>${o.text ? `<form class="reader-find"><input type="search" dir="auto" enterkeyhint="search" autocomplete="off" placeholder="كلمة أو جملة" aria-label="نص البحث" value="${safe(query)}">${button('hitup', 'up', 'النتيجة السابقة')}${button('hitdown', 'down', 'النتيجة التالية')}</form><p class="reader-count" role="status"></p><div class="reader-list"></div>` : '<p class="reader-count">هذا الملف صور، فلا يمكن البحث داخله. استخدم الفهرس للوصول إلى القطعة.</p>'}`;
      const input = side.querySelector('input'); if (input) { input.focus(); input.select(); let t = 0; input.oninput = () => { clearTimeout(t); t = setTimeout(() => search(input.value), 260); }; side.querySelector('form').onsubmit = e => { e.preventDefault(); if (fold(input.value.trim().replace(/\s+/g, ' ')) === query && hits.length) step(1); else void search(input.value, true); }; if (query) listHits(); }
    }
  };
  const closeSide = () => { if (!tab) return; tab = ''; side.hidden = true; side.innerHTML = ''; for (const t of ['find', 'index']) $(`[data-act=${t}]`).setAttribute('aria-pressed', 'false'); };
  const search = async (raw, jump = false) => {
    const q = fold(raw.trim().replace(/\s+/g, ' ')), told = side.querySelector('.reader-count'); query = q; hits = []; hit = -1;
    if (q.length < 2) { query = ''; if (told) told.textContent = ''; side.querySelector('.reader-list')?.replaceChildren(); for (const s of sheets.values()) foundOn(s); return; }
    if (!texts) { told.textContent = 'جارٍ تجهيز البحث…'; try { const r = await fetch(o.text); if (!r.ok) throw new Error(r.status); texts = (await r.json()).map(t => ({ t, f: fold(t) })); } catch { told.textContent = 'تعذر تجهيز البحث. تحقق من اتصالك.'; return; } if (query !== q || shut) return; }
    texts.forEach(({ t, f }, i) => { for (let at = f.indexOf(q), k = 0; at >= 0 && hits.length < 500; at = f.indexOf(q, at + q.length), k++) hits.push({ n: i + 1, k, a: t.slice(Math.max(0, at - 34), at).replace(at > 34 ? /^\S*\s/ : /^$/, ''), b: t.slice(at, at + q.length), c: t.slice(at + q.length, at + q.length + 46) }); });
    listHits(); for (const s of sheets.values()) foundOn(s); if (jump && hits.length) step(1);
  };
  const listHits = () => {
    const told = side.querySelector('.reader-count'), list = side.querySelector('.reader-list'); if (!told || !list) return;
    told.textContent = hits.length ? `${hits.length === 500 ? 'أكثر من 500' : hits.length} نتيجة` : 'لا توجد نتائج. جرّب كلمة أقصر.';
    list.innerHTML = hits.slice(0, 200).map((h, i) => `<button type="button" data-hit="${i}" ${i === hit ? 'aria-current="true"' : ''}><span dir="auto">${safe(h.a)}<mark>${safe(h.b)}</mark>${safe(h.c)}</span><small>${h.n}</small></button>`).join('');
  };
  const step = (by, to = null) => { if (!hits.length) return; hit = to ?? (hit + by + hits.length) % hits.length; const h = hits[hit]; h.seen = false; if (!sheets.get(h.n)?.spans) go(h.n, 0); side.querySelectorAll('[data-hit]').forEach(b => { b.toggleAttribute('aria-current', +b.dataset.hit === hit); }); side.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); for (const s of sheets.values()) foundOn(s); if (touchy.matches || stage.clientWidth < 900) { if (to != null) closeSide(); } };
  const foundOn = s => {
    s.found.replaceChildren(); if (!query || !s.spans) return;
    let all = ''; const at = []; for (const el of s.spans) { const node = el.firstChild; if (!node?.data) continue; const t = fold(node.data).replace(/ +/g, m => m); if (all && !all.endsWith(' ')) all += ' '; at.push([all.length, node]); all += t; }
    const frameBox = s.el.getBoundingClientRect(); let k = 0, reach = 0;
    for (let i = all.indexOf(query); i >= 0 && k < 80; i = all.indexOf(query, i + query.length), k++) {
      for (let j = 0; j < at.length; j++) {
        const [start, node] = at[j], a = Math.max(0, i - start), b = Math.min(node.data.length, i + query.length - start); if (a >= b || a >= node.data.length) continue;
        const range = document.createRange(); range.setStart(node, a); range.setEnd(node, b); const r = range.getBoundingClientRect(), el = document.createElement('i'); if (hits[hit]?.n === s.n && hits[hit].k === k) { el.className = 'is-now'; if (!hits[hit].seen) { hits[hit].seen = true; reach = Math.max(1, (r.top - frameBox.top) / frameBox.height * high(s.n)); } }
        el.style.cssText = `left:${(r.left - frameBox.left) / frameBox.width * 100}%;top:${(r.top - frameBox.top) / frameBox.height * 100}%;width:${r.width / frameBox.width * 100}%;height:${r.height / frameBox.height * 100}%`; s.found.append(el);
      }
    }
    if (reach) go(s.n, reach);
  };
  const closeMenu = () => { if (menu.hidden) return; menu.hidden = true; box.querySelectorAll('[data-act=menu]').forEach(b => b.setAttribute('aria-expanded', 'false')); };
  const hasInk = () => [...notes.values()].some(l => l.length);
  const showMenu = () => {
    if (!menu.hidden) { closeMenu(); return; } finishText();
    const row = (act, icon, label, more = '', off = false) => `<button type="button" role="menuitem" data-act="${act}" ${off ? 'disabled' : ''}>${SIGN[icon]}<span>${label}</span>${more ? `<small>${more}</small>` : ''}</button>`;
    menu.innerHTML = `<div class="reader-narrow">${row('mark', 'mark', marks.has(page) ? 'إزالة علامة الصفحة' : 'علامة على هذه الصفحة')}${row('night', 'night', night ? 'ورق أبيض' : 'ورق داكن')}${row('full', box.classList.contains('is-full') ? 'small' : 'full', box.classList.contains('is-full') ? 'إظهار الأدوات' : 'ملء الشاشة')}<hr></div>
      <a role="menuitem" href="${safe(o.url)}" download="${safe(o.file)}">${SIGN.file}<span>تحميل الملف الأصلي</span><small>${o.mega} ميجا</small></a>${row('copy', 'save', 'تحميل نسخة بتعديلاتك', hasInk() ? '' : 'لا توجد تعديلات', !hasInk())}${row('shot', 'image', touchy.matches && navigator.canShare ? 'مشاركة هذه الصفحة صورة' : 'تحميل هذه الصفحة صورة')}${touchy.matches ? '' : row('print', 'print', 'طباعة هذه الصفحة')}<hr>${row('wipe', 'bin', 'مسح كل تعديلات هذا الملف', '', !hasInk())}`;
    menu.hidden = false; toldBox.hidden = true; box.querySelectorAll('[data-act=menu]').forEach(b => b.setAttribute('aria-expanded', 'true')); menu.querySelector('button:not(:disabled),a')?.focus({ preventScroll: true });
  };

  /* ---------- taking it away ---------- */
  const give = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.inert = false; a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  const base = o.file.replace(/\.pdf$/i, '');
  const picture = async n => {
    const p = await pdf.getPage(n), k = 2.4 * W / p.getViewport({ scale: 1 }).width, view = p.getViewport({ scale: k }), c = document.createElement('canvas'); c.width = Math.floor(view.width); c.height = Math.floor(view.height); const g = c.getContext('2d', { alpha: false });
    await p.render({ canvasContext: g, viewport: view }).promise; g.setTransform(2.4, 0, 0, 2.4, 0, 0); draw(g, listOf(n), { text: true }); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('picture')), 'image/png'));
  };
  const shot = async () => {
    say('جارٍ تجهيز الصورة…', 9000); const n = page, blob = await picture(n), name = `${base} - ${n}.png`, file = new File([blob], name, { type: 'image/png' }); toldBox.hidden = true;
    if (touchy.matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } } give(blob, name);
  };
  const print = async () => {
    say('جارٍ تجهيز الطباعة…', 9000); const url = URL.createObjectURL(await picture(page)), f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden'; toldBox.hidden = true;
    f.srcdoc = `<style>@page{margin:0}body{margin:0}img{width:100%;display:block}</style><img src="${url}">`; f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => { f.remove(); URL.revokeObjectURL(url); }, 60000); }; box.append(f);
  };
  /* Every page's marks go in as one see-through picture over that page, so any program shows them just as they are here, Arabic writing included. */
  const copy = async () => {
    say(`جارٍ تجهيز النسخة، حجم الملف ${o.mega} ميجا…`, 600000); const keys = []; saving = true;
    try {
      let i = 0;
      for (const [n, list] of notes) {
        if (!list.length) continue; const p = await pdf.getPage(n), view = p.getViewport({ scale: 1 }), q = view.width / W, k = 3, c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(high(n) * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); draw(g, list, { text: true, glow: .6 });   // the library lays the picture on white first, which pales anything see-through
        const px = g.getImageData(0, 0, c.width, c.height).data; let x1 = c.width, y1 = c.height, x2 = -1, y2 = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (px[(y * c.width + x) * 4 + 3]) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } if (x2 < 0) continue;
        const bitmap = await createImageBitmap(c, x1, y1, x2 - x1 + 1, y2 - y1 + 1), key = 'pdfjs_internal_editor_' + i, [vx, vy] = p.view; keys.push(key);
        pdf.annotationStorage.setValue(key, { annotationType: 13, bitmapId: 'marks_' + i++, bitmap, isSvg: false, pageIndex: n - 1, rotation: 0, rect: [vx + x1 / k * q, vy + (high(n) - (y2 + 1) / k) * q, vx + (x2 + 1) / k * q, vy + (high(n) - y1 / k) * q] });
      }
      const bytes = await pdf.saveDocument(); give(new Blob([bytes], { type: 'application/pdf' }), base + ' - بتعديلاتي.pdf'); say('تم تجهيز نسختك.');
    } finally { saving = false; keys.forEach(k => pdf.annotationStorage.remove(k)); }
  };
  let saving = false, sure = 0;

  /* ---------- full screen ---------- */
  const bare = on => { if (editing) return; const n = pageAt(stage.scrollTop + 90), y = (stage.scrollTop - topOf(n)); box.classList.toggle('is-bare', on); edge = pad(); place(); stage.scrollTop = topOf(n) + y; look(); };
  const full = async on => {
    box.classList.toggle('is-full', on); closeSide(); closeMenu(); const b = $('.reader-wide [data-act=full]'); b.innerHTML = on ? SIGN.small : SIGN.full; b.setAttribute('aria-label', on ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'); b.title = b.getAttribute('aria-label');
    if (on && box.requestFullscreen && !document.fullscreenElement) { try { await box.requestFullscreen({ navigationUI: 'hide' }); } catch { /* the bars still go away */ } } else if (!on && document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* already out */ } }
    if (touchy.matches) { bare(on); if (on) say('اضغط على الصفحة لإظهار الأدوات.'); }
  };
  const left = () => { if (!document.fullscreenElement && box.classList.contains('is-full')) { box.classList.remove('is-full', 'is-bare'); $('.reader-wide [data-act=full]').innerHTML = SIGN.full; refit(); } };
  document.addEventListener('fullscreenchange', left);

  /* ---------- buttons and keys ---------- */
  const acts = {
    close: () => o.close(), find: () => showSide('find'), index: () => showSide('index'), sideclose: closeSide, menu: showMenu, undo, redo, less: () => zoom(scale / 1.25), plus: () => zoom(scale * 1.25), fit: () => zoom(fitWidth()),
    hitup: () => step(-1), hitdown: () => step(1), textgone: () => finishText(true), textdone: () => finishText(),
    mark: () => { const on = !marks.has(page); if (on) marks.add(page); else marks.delete(page); $('[data-act=mark]').setAttribute('aria-pressed', on); keep(); closeMenu(); say(on ? `وضعت علامة على صفحة ${page}. تجدها في الفهرس.` : 'أُزيلت العلامة.'); },
    night: () => { night = !night; store.set('step-pdf-night', night); paper(); closeMenu(); }, full: () => full(!box.classList.contains('is-full')),
    copy: () => { closeMenu(); if (!saving) copy().catch(e => { console.error(e); say('تعذر تجهيز النسخة. تحقق من اتصالك ثم أعد المحاولة.', 5000); }); },
    shot: () => { closeMenu(); shot().catch(e => { console.error(e); say('تعذر تجهيز الصورة.'); }); }, print: () => { closeMenu(); print().catch(() => say('تعذرت الطباعة.')); },
    wipe: b => { if (Date.now() - sure > 4000) { sure = Date.now(); b.querySelector('span').textContent = 'اضغط مرة ثانية للمسح'; b.classList.add('is-sure'); return; } sure = 0; closeMenu(); commit([...notes].filter(([, l]) => l.length).map(([n, before]) => ({ n, before, after: [] }))); say('مُسحت التعديلات. زر «تراجع» يعيدها.', 4000); }
  };
  const paper = () => { box.classList.toggle('is-night', night); $('[data-act=night]').setAttribute('aria-pressed', night); for (const s of sheets.values()) { inkOn(s); textsOn(s); } };
  box.addEventListener('pointerdown', e => { if (e.target.closest('.reader-options,.reader-chip')) e.preventDefault(); });   // the keyboard stays up while a colour is chosen
  // Right after a quick stroke a phone swallows the next tap's click, so the tools answer the finger itself.
  let down = null, answered = null;
  box.addEventListener('pointerdown', e => { const b = e.pointerType === 'touch' && e.target.closest('.reader-foot button,.reader-chip button'); down = b ? { b, x: e.clientX, y: e.clientY } : null; }, true);
  box.addEventListener('pointerup', e => { const d = down; down = null; if (!d || d.b.disabled || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return; answered = d.b; setTimeout(() => { if (answered === d.b) answered = null; }, 450); press(d.b); }, true);
  box.addEventListener('click', e => { if (answered && e.isTrusted) { answered = null; e.stopPropagation(); e.preventDefault(); } }, true);   // its late click must not land on what stands there now
  box.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) { if (!menu.contains(e.target)) closeMenu(); return; } press(b);
  });
  const press = b => {
    if (b.dataset.act) { acts[b.dataset.act]?.(b); return; }
    if (b.dataset.tool) { pick(b.dataset.tool === tool && tool !== 'hand' ? 'hand' : b.dataset.tool); return; }
    if (b.dataset.go) { go(+b.dataset.go); if (stage.clientWidth < 900) closeSide(); else side.querySelectorAll('[data-go]').forEach(x => x.toggleAttribute('aria-current', x === b)); return; }
    if (b.dataset.hit) { step(0, +b.dataset.hit); return; } if (menu.contains(b)) { closeMenu(); return; }
    const p = prefs[tool]; if (!p) return;
    if (b.dataset.form) p.f = b.dataset.form; if (b.dataset.color) { p.c = +b.dataset.color; if (editing) editing.it.c = COLORS.text[p.c]; } if (b.dataset.size) { p.s = +b.dataset.size; if (editing) editing.it.w = SIZES.text[p.s]; }
    if (editing) { dress(editing.el, editing.it, editing.s.n); beside(); editing.el.focus({ preventScroll: true }); } store.set('step-pdf-tools', prefs); optionsOn();
  };
  pageBox.onfocus = () => pageBox.select(); pageBox.onkeydown = e => { if (e.key === 'Enter') { const n = parseInt(pageBox.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10); if (n) go(clamp(n, 1, count)); pageBox.blur(); } }; pageBox.onblur = () => { pageBox.value = page; };
  box.addEventListener('keydown', e => {
    e.stopPropagation(); const typing = e.target.matches('input,[contenteditable]'), ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === 'Escape') { e.preventDefault(); if (editing) finishText(); else if (!menu.hidden) closeMenu(); else if (tab) closeSide(); else if (tool !== 'hand') pick('hand'); else if (box.classList.contains('is-full')) full(false); else o.close(); return; }
    if (ctrl && k === 'f') { e.preventDefault(); if (tab !== 'find') showSide('find'); else side.querySelector('input')?.focus(); return; }
    if (e.key === 'Tab') { const all = [...box.querySelectorAll('button:not(:disabled),a[href],input,[tabindex="0"]')].filter(x => x.offsetWidth && !x.closest('.reader-sheet')), i = all.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); } return; }
    if (typing) return;
    if (ctrl && (k === 'z' || e.code === 'KeyZ')) { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (ctrl && (k === 'y' || e.code === 'KeyY')) { e.preventDefault(); redo(); }
    else if (/^[+=]$/.test(e.key)) { e.preventDefault(); zoom(scale * 1.25); } else if (e.key === '-') { e.preventDefault(); zoom(scale / 1.25); } else if (ctrl && e.key === '0') { e.preventDefault(); zoom(fitWidth()); }
    else if (e.key === 'PageDown' || e.key === 'ArrowLeft' && !ctrl) { e.preventDefault(); go(clamp(page + 1, 1, count)); } else if (e.key === 'PageUp' || e.key === 'ArrowRight' && !ctrl) { e.preventDefault(); go(clamp(page - 1, 1, count)); } else if (e.key === 'Home') { e.preventDefault(); go(1); } else if (e.key === 'End') { e.preventDefault(); go(count); }
    else if (!ctrl && !e.altKey && !e.target.matches('button,a')) { const t = TOOLS.find(x => e.code === 'Key' + x[2]); if (t) { e.preventDefault(); pick(t[0]); } else if (e.code === 'KeyF') full(!box.classList.contains('is-full')); }
  });
  box.addEventListener('keyup', e => e.stopPropagation());
  let wideWas = 0;
  const refit = () => { if (shut || editing && touchy.matches) return; const n = pageAt(stage.scrollTop + 90), y = (stage.scrollTop - topOf(n)) / scale, k = wideWas ? scale / wideWas : 1; edge = pad(); wideWas = fitWidth(); scale = clamp(wideWas * k, least(), most()); place(); stage.scrollTop = topOf(n) + y * scale; settle(); };
  const sized = new ResizeObserver(() => requestAnimationFrame(refit)), leave = () => { finishText(); flush(); }, away = () => { if (document.hidden) leave(); };
  addEventListener('pagehide', leave); document.addEventListener('visibilitychange', away);

  open = { shut: now => {
    if (shut) return; finishText(); flush(); shut = true; open = null; store.set('step-pdf-at', { ...store.get('step-pdf-at'), [o.key]: page });
    sized.disconnect(); document.removeEventListener('fullscreenchange', left); removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', away); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    hidden.forEach(e => { e.inert = false; }); document.documentElement.classList.remove('reading'); const end = () => { sheets.forEach((s, n) => drop(n, s)); box.remove(); void task?.destroy(); };
    if (now || still.matches) end(); else { box.classList.add('is-leaving'); setTimeout(end, 130); } if (from?.isConnected) from.focus({ preventScroll: true });
  } };

  /* The file arrives in pieces, only those a page needs. Its list of pages stands in a small ending of its own (made by pdf-tools/pages.py), read as if it closed the file;
     without it, or if the file was replaced since, the file is opened the ordinary way. A piece lost on the way is asked for again. */
  const pieces = async () => {
    if (!o.ending || !o.bytes) return null;
    let all = null, end; const size = o.bytes;
    const take = async (a, b) => {
      if (all) return all.subarray(a, b);
      const r = await fetch(o.url, { headers: { Range: `bytes=${a}-${b - 1}` } }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const whole = r.status === 200, total = whole ? 0 : +/\/(\d+)$/.exec(r.headers.get('content-range') || '')?.[1]; if (total && total !== size) throw new RangeError('another file');
      const wanted = whole ? size : b - a, out = new Uint8Array(wanted); let at = 0;
      for (const read = r.body.getReader(); ;) { const { done, value } = await read.read(); if (done) break; if (at + value.length > wanted) throw new RangeError('another file'); out.set(value, at); at += value.length; if (wanted > 3e6 && !shut) { const text = `${Math.round(at / wanted * 100)}%`; if (saving) say(`جارٍ تجهيز النسخة… ${text}`, 60000); else if (!pdf && wait.querySelector('p')) wait.querySelector('p').textContent = `جارٍ فتح الملف… ${text}`; } }
      if (at !== wanted) throw new Error('cut short'); if (whole) { all = out; return all.subarray(a, b); } return out;
    };
    try { const r = await fetch(o.ending); if (!r.ok) return null; end = new Uint8Array(await r.arrayBuffer()); await take(size - 1024, size); } catch (e) { if (e instanceof RangeError || !end) return null; throw e; }
    const range = new lib.PDFDataRangeTransport(size + end.length, null);
    range.requestDataRange = async (a, b) => {
      for (let turn = 1; !shut; turn++) try {
        const out = new Uint8Array(b - a); if (a < size) out.set(await take(a, Math.min(b, size))); if (b > size) out.set(end.subarray(Math.max(0, a - size), b - size), Math.max(0, size - a));
        if (!shut) range.onDataRange(a, out); return;
      } catch (e) { if (turn === 2) say('الاتصال ضعيف. تُستكمل الصفحة عند عودته.', 6000); await new Promise(r => setTimeout(r, Math.min(6000, 500 * turn))); }
    };
    return { range };
  };

  wideWas = fitWidth(); scale = wideWas; pick('hand'); paper(); place(); if (!o.page) page = clamp(store.get('step-pdf-at')?.[o.key] || 1, 1, count);
  go(page, o.top || 0); sized.observe(stage); stage.focus({ preventScroll: true }); if (hasInk() || marks.size) saved.textContent = o.badge ? o.badge + ' · فيه تعديلاتك' : 'فيه تعديلاتك'; if (o.note) say(o.note, 4200);
  try {
    lib = await import(new URL('pdfjs/pdf.min.js', HERE).href); if (shut) return; lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.js', HERE).href;
    const plain = { disableAutoFetch: true, disableStream: true, rangeChunkSize: 131072, isEvalSupported: false, enableXfa: false, verbosity: 0 };
    task = lib.getDocument({ ...plain, ...(await pieces(plain.rangeChunkSize) || { url: o.url }) }); if (shut) { void task.destroy(); return; }
    pdf = await task.promise; if (shut) return; wait.remove(); look();
  } catch (e) {
    if (shut) return; console.error('pdf', e);
    wait.innerHTML = `<p>تعذر فتح الملف. تحقق من اتصالك ثم أعد المحاولة.</p><div><button type="button" data-again>إعادة المحاولة</button><a href="${safe(o.url)}" target="_blank" rel="noopener">فتحه في صفحة جديدة</a></div>`; wait.querySelector('[data-again]').onclick = () => { shut || open.shut(true); void openReader(o); };
  }
}

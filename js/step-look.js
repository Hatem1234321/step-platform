/* STEP identity: clear glass over one large written sheet.
   Everything you touch answers at once and settles like a real thing; nothing crosses the screen,
   nothing comes in from a side, and no page fades.
   The background only draws while light is passing over it, then it rests completely. */
(() => {
  const html = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const small = () => innerWidth < 760;

  /* ---------- springs, written out as CSS easing curves: k pulls, c calms ---------- */
  const spring = (k, c) => {
    let x = 0, v = 0, t = 0; const at = [0];
    while (t < 1.6) { for (let i = 0; i < 4; i++) { v += (-k * (x - 1) - c * v) / 1000; x += v / 1000; t += .001; } at.push(x); if (Math.abs(x - 1) < .0015 && Math.abs(v) < .02) break; }
    const n = Math.min(48, at.length - 1), pts = Array.from({ length: n + 1 }, (_, i) => at[Math.round(i / n * (at.length - 1))]); pts[n] = 1;
    return { duration: Math.round(t * 1000), easing: CSS.supports('transition-timing-function', 'linear(0,1)') ? `linear(${pts.map(p => p.toFixed(4)).join(',')})` : 'cubic-bezier(.2,.88,.22,1)' };
  };
  const snap = spring(460, 34), soft = spring(250, 25), pop = spring(520, 21);
  html.style.setProperty('--snap', snap.easing); html.style.setProperty('--snap-t', snap.duration + 'ms');
  const move = (e, frames, how, more) => still.matches || !e ? null : e.animate(frames, { ...how, fill: 'backwards', ...more });
  // Words come up from behind the line they stand on: they move, its edge does not.
  const rise = (e, d = 0) => move(e, [{ transform: 'translateY(100%)', clipPath: 'inset(-20% -4% 100% -4%)' }, { transform: 'none', clipPath: 'inset(-20% -4% -14% -4%)' }], soft, { delay: d });
  // Words are uncovered in the direction they are read. Only the edge is soft, the letters never move.
  const uncover = (e, delay = 0, time = .42) => {
    if (!e || still.matches) return;
    e.classList.remove('wipe', 'rtl'); e.style.setProperty('--wd', delay + 's'); e.style.setProperty('--wt', time + 's');
    e.classList.add('wipe'); if (getComputedStyle(e).direction === 'rtl') e.classList.add('rtl');
    e.addEventListener('animationend', () => e.classList.remove('wipe', 'rtl'), { once: true });
  };
  // A number that changes rolls to its new value.
  const roll = (host, from, to, up) => {
    host.innerHTML = `<span class="odo"><span>${to}</span><i>${from}</i></span>`;
    const [a, b] = host.firstChild.children, k = up ? 1 : -1; move(a, [{ transform: `translateY(${95 * k}%)` }, { transform: 'none' }], snap);
    const off = move(b, [{ transform: 'none' }, { transform: `translateY(${-95 * k}%)` }], snap, { fill: 'both' }); off ? off.finished.then(() => b.remove(), () => {}) : b.remove();
  };

  /* ---------- glyphs: one per skill, made of lines ---------- */
  const line = (n, x, y, w, h = 7) => `<rect style="--n:${n}" x="${x}" y="${y}" width="${w}" height="${h}" rx="2.200"/>`;
  const glyph = {
    reading: line(0, 4, 7, 40) + line(1, 18, 20, 26) + line(2, 4, 20, 9) + line(3, 4, 33, 32),
    listening: line(0, 4, 18, 6, 12) + line(1, 13, 10, 6, 28) + line(2, 22, 3, 6, 42) + line(3, 31, 12, 6, 24) + line(4, 40, 19, 6, 10),
    grammar: line(0, 4, 6, 40) + line(1, 4, 21, 11) + line(2, 20, 17, 24, 15) + line(3, 4, 36, 24),
    plan: line(0, 4, 9, 7) + line(1, 16, 9, 28) + line(2, 4, 21, 7) + line(3, 16, 21, 20) + line(4, 4, 33, 7) + line(5, 16, 33, 25),
    mock: line(0, 4, 9, 40) + line(1, 4, 21, 24) + '<path class="tick" d="M25 35l6 6 13-14"/>',
    quick: line(0, 17, 7, 14) + line(1, 10.5, 20, 27) + line(2, 4, 33, 40),
    hassani: line(0, 14, 7, 20) + line(1, 8, 20, 32) + line(2, 4, 33, 40)
  };
  const icon = k => `<svg class="glyph" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${glyph[k]}</svg>`;
  const speech = n => Array.from({ length: n }, (_, i) => `<b style="--n:${i};--v:${(.3 + .7 * Math.abs(Math.sin(i * .92 + .5) * Math.cos(i * .37))).toFixed(2)}"></b>`).join('');

  /* ---------- welcome: three stages, and two lines of real practice between them ---------- */
  const route = $('.welcome-journey');
  if (route) {
    const aside = [`<span class="aside week" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<b style="--n:${i}"></b>`).join('')}</span>`, `<span class="aside" aria-hidden="true">${icon('listening')}${icon('grammar')}</span>`, '<span class="aside sheet" aria-hidden="true" lang="en" dir="ltr"><b>A</b><b class="hit">B</b><b>C</b><b>D</b></span>'];
    $$('li', route).forEach((li, i) => { li.insertAdjacentHTML('afterbegin', icon(['plan', 'reading', 'mock'][i])); li.insertAdjacentHTML('beforeend', aside[i]); });
    route.insertAdjacentHTML('beforeend', `<div class="drill drill-fill" aria-hidden="true" lang="en" dir="ltr"><span>Let’s meet</span><span class="gap"><b>at</b></span><span>9 a.m.</span></div><div class="drill drill-hear" aria-hidden="true" lang="en" dir="ltr"><span class="voice">${speech(9)}</span><span>Where’s the library?</span></div>`);
  }
  const scenes = {
    Reading: '<p>Most birds rest at night. <mark>Owls do the opposite: they hunt after dark.</mark> Their wide eyes gather every bit of light.</p>',
    Listening: `<div class="voice">${speech(36)}<i class="head"></i></div><p>“The library closes at nine tonight.”</p>`,
    Grammar: '<p>Our class starts <span class="gap"><b>at</b></span> nine o’clock.</p><div class="picks"><span style="--n:0">in</span><span class="right" style="--n:1">at</span><span style="--n:2">on</span></div>'
  };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); seen.unobserve(e.target); } }), { threshold: .5 });
  $$('.track-list > div').forEach(d => {
    const key = $('dd[lang]', d)?.textContent.trim();
    if (scenes[key]) d.insertAdjacentHTML('beforeend', `<dd class="scene" aria-hidden="true" lang="en" dir="ltr"><div>${scenes[key]}</div></dd>`);
  });
  $$('.scene').forEach(s => seen.observe(s));

  /* ---------- the subjects: each choice carries its glyph ---------- */
  const SUBJECTS = '.plan-tab-btn,.mistake-tab-btn,.full-sec-btn,.freq-sub-btn';
  const dressTabs = () => $$(SUBJECTS).forEach(b => {
    const k = b.dataset.sectionTab || b.dataset.mistakeTab || b.dataset.fullSec || b.dataset.freqSub;
    if (glyph[k] && !$('.glyph', b)) b.insertAdjacentHTML('afterbegin', icon(k));
  });
  const relabel = new MutationObserver(dressTabs);   // the page rewrites some of these labels with fresh counts
  // A closed model says how many questions it has; its credits wait inside.
  const dressModels = () => $$('#hassaniModelsList [data-hassani-trigger]>div:first-child>div>.text-xs:not([data-cut])').forEach(e => {
    e.dataset.cut = '';
    const cut = e.childElementCount ? -1 : e.textContent.search(/\. | · /);
    if (cut < 0) return;
    const more = document.createElement('span'); more.className = 'more'; more.textContent = e.textContent.slice(cut);
    e.textContent = e.textContent.slice(0, cut); e.append(more);
  });
  const shelve = new MutationObserver(dressModels);

  /* ---------- home ---------- */
  $$('[data-user-avatar-fallback]').forEach(f => { f.parentElement.dataset.look = 'face'; });
  // Progress is a paragraph being written.
  const bar = $('#overallProgressBar');
  if (bar) {
    const rows = [[9, 14, 7, 18, 11, 16, 8], [15, 8, 19, 10, 7, 14, 12], [7, 17, 12, 9, 16, 11]];
    const total = rows.flat().reduce((a, b) => a + b, 0);
    let at = 0, n = 0;
    const box = document.createElement('div');
    box.className = 'read-lines'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = rows.map(r => `<div>${r.map(w => { const a = at / total; at += w; return `<i style="flex:${w}"><b style="--n:${n++}" data-a="${a}" data-b="${at / total}"></b></i>`; }).join('')}</div>`).join('');
    bar.parentElement.after(box);
    bar.parentElement.classList.add('read-source');
    const words = $$('b', box);
    const fill = () => {
      const p = (parseFloat(bar.style.width) || 0) / 100;
      words.forEach(b => { b.toggleAttribute('data-on', p > +b.dataset.a); b.style.transform = `translateX(${101 * (1 - Math.max(0, Math.min(1, (p - b.dataset.a) / (b.dataset.b - b.dataset.a))))}%)`; });
    };
    new MutationObserver(fill).observe(bar, { attributes: true, attributeFilter: ['style'] });
    fill();
  }
  // Every day left is a line on the way up to the exam, gathered in weeks. Far dates count weeks, gathered in fours.
  const units = $('#examCountdownUnits'), left = units && $('.exam-countdown-days [data-countdown-value]', units);
  if (left) {
    const card = units.closest('.surface-card'), row = document.createElement('div');
    card.dataset.look = 'count'; card.parentElement.dataset.look = 'pair'; row.className = 'day-ticks'; row.setAttribute('aria-hidden', 'true'); card.append(row);
    let had = -1;
    const draw = () => {
      const days = units.hidden ? 0 : parseInt(left.textContent, 10) || 0;
      if (days === had) return; had = days;
      const far = days > 70, count = far ? Math.min(60, Math.ceil(days / 7)) : days, per = far ? 4 : 7;
      const rise = i => { const x = count > 2 ? i / (count - 2) : 1; return (x * x * (3 - 2 * x)).toFixed(3); };
      row.innerHTML = Array.from({ length: Math.ceil(count / per) }, (_, g) => {
        const n = Math.min(per, count - g * per);
        return `<span style="--n:${g};--c:${n}">${Array.from({ length: n }, (_, k) => { const i = g * per + k; return i === count - 1 ? '<i class="exam"></i>' : `<i style="--t:${rise(i)}"></i>`; }).join('')}</span>`;
      }).join('');
    };
    const look = new MutationObserver(draw);
    look.observe(units, { attributes: true, attributeFilter: ['hidden'] }); look.observe(left, { childList: true }); draw();
    units.animate = () => ({});   // the page's own entrance here is a fade
    // Hours, minutes and seconds roll instead of blinking.
    $$('.exam-countdown-unit:not(.exam-countdown-days) [data-countdown-value]', units).forEach(e => {
      let had = e.textContent.trim();
      new MutationObserver(() => { const now = e.textContent.trim(); if ($('.odo', e) || now === had) return; if (still.matches || !e.offsetParent || document.hidden) { had = now; return; } const was = had; had = now; roll(e, was, now, true); }).observe(e, { childList: true });
    });
  }
  // Each of today's tasks carries the glyph of its skill.
  const tasks = $('#todayTasksList');
  const kind = t => /Reading|الريدنق|القراءة/.test(t) ? 'reading' : /Listening|الاستماع/.test(t) ? 'listening' : /Grammar|القرامر/.test(t) ? 'grammar' : 'plan';
  const dress = () => $$(':scope > [data-completed-lesson]', tasks).forEach(row => {
    if (!$(':scope > .glyph-tile', row)) row.insertAdjacentHTML('afterbegin', `<span class="glyph-tile">${icon(kind($('.accent-badge', row)?.textContent || ''))}</span>`);
  });
  if (tasks) { new MutationObserver(dress).observe(tasks, { childList: true }); dress(); }

  /* ---------- motion: what was here before the click, and where it went ---------- */
  const TABS = '[data-units-view],.plan-tab-btn,.mistake-tab-btn,.full-sec-btn,.freq-sub-btn,[data-grammar-tab],[data-listening-units-tab],[data-hassani-mistake-section],[data-plan-day],[data-day-picker-cat],[data-day-lesson-sec],[data-day-model-group],[data-day-model-sub],#modeDarkBtn,#modeLightBtn,#emailTabLogin,#emailTabSignup';
  const GROUPS = '#fullModelsSelectorCard,#frequentMainSelectorCard';
  const LISTS = '#hassaniModelsList,#planSectionList,#mistakeSectionItems';
  $$('#modeDarkBtn,#emailTabLogin').forEach(b => { b.parentElement.dataset.look = 'tabs'; });
  const INK = '#modeDarkBtn,#modeLightBtn,.accent-swatch-btn,[onclick^="resetAccentColorToDefault"]';
  const view = () => $('#mainApp section[id^=view-]:not(.hidden)');
  const ROWS = '[data-hassani-card],[data-lesson-card],.step-faq-category,.listening-training-category,#importantLinksGrid>div,#todayTasksList>div';
  const TILES = '.glyph-tile,[data-hassani-trigger] .accent-badge:first-child,.accent-badge:has(>svg:only-child)';
  const parts = (e, out) => {
    if (!e.offsetHeight) return out;
    if (e.matches(`${ROWS},${GROUPS}`) || !$(`${ROWS},${GROUPS}`, e)) out.push(e);
    else if (e.matches('.surface-card')) { out.push(e); $$(ROWS, e).forEach(c => out.push(c)); }
    else [...e.children].forEach(c => parts(c, out));
    return out;
  };
  // A page arrives: its cards are already in place and give a little as they land, nearest first; tiles pop, the title comes up from its line.
  const land = (blocks, page) => {
    if (still.matches) return;
    const title = page && $('h1,h2', page); let k = 0;
    for (const e of blocks.reduce((o, b) => parts(b, o), [])) {
      const box = e.getBoundingClientRect(); if (box.bottom < 0) continue; if (box.top > innerHeight || k > 10) break;
      const d = k++ * 28, head = title && e.contains(title), inner = e.matches('#todayTasksList>div');
      if (!head || e.matches('.surface-card')) move(e, [{ transform: `translateY(${inner ? 10 : 20 + k * 2}px)` }, { transform: 'none' }], soft, { delay: d });
      if (head) { rise(title, 20); rise(title.nextElementSibling, 70); }
      const tile = $(TILES, e); if (tile && (e.matches(ROWS) || head)) move(tile, [{ scale: .55 }, { scale: 1 }], pop, { delay: d + 50 });
    }
  };
  const under = box => {
    const lists = $$(LISTS, view()).filter(e => e.offsetHeight);
    if (lists.length) return lists;
    let n = box; while (n && !n.nextElementSibling) n = n.parentElement;
    const out = []; while ((n = n?.nextElementSibling)) out.push(n);
    return out;
  };
  const spot = e => e && e.offsetWidth ? { e, x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight } : null;
  // The chosen body leaves the old button and springs onto the new one, under the words.
  const glide = (a, b) => {
    if (!a || !b || a.e === b.e) return;
    const dx = a.x - b.x, dy = a.y - b.y;
    if (dx || dy) move(b.e, [{ transform: `translate(${dx}px,${dy}px) scale(${a.w / b.w},${a.h / b.h})` }, { transform: 'none' }], Math.hypot(dx, dy) > 260 ? soft : snap, { pseudoElement: '::before' });
  };
  const place = () => $('.nav-item-active');
  // The page pins a thick frame on the chosen group. Here it stands in light instead, so the frame is set aside.
  const PINS = ['border', 'box-shadow', 'background-color'];
  const pinned = new Map();
  const unpin = () => {
    const groups = $$(GROUPS), g = html.classList.contains('look') && groups.find(g => g.style.boxShadow);
    if (!g) return;
    pinned.clear(); pinned.set(g, PINS.map(p => g.style.getPropertyValue(p)));
    PINS.forEach(p => g.style.removeProperty(p));
    groups.forEach(o => o.toggleAttribute('data-on', o === g));
  };
  const repin = () => pinned.forEach((v, g) => { PINS.forEach((p, i) => g.style.setProperty(p, v[i], 'important')); g.removeAttribute('data-on'); });
  const pins = new MutationObserver(unpin);
  const heed = () => {
    $$(GROUPS).forEach(g => pins.observe(g, { attributes: true, attributeFilter: ['style'] }));
    new Set($$(SUBJECTS).map(b => b.parentElement)).forEach(row => relabel.observe(row, { childList: true, subtree: true }));
    const list = $('#hassaniModelsList'); if (list) shelve.observe(list, { childList: true });
    dressTabs(); dressModels();
  };
  heed();
  if ($('#view-hassani')) new MutationObserver(() => { heed(); unpin(); }).observe($('#view-hassani'), { childList: true });
  const before = target => {
    finish?.();
    const tab = target?.closest(TABS), box = tab?.parentElement, kind = tab && TABS.split(',').find(k => tab.matches(k)), list = target?.closest('[aria-expanded]') && target.closest(LISTS);
    return { nav: spot(place()), box, kind, tab: box && spot($$(TABS, box).find(b => b.classList.contains('accent-btn'))),
      group: target?.closest(GROUPS), lit: spot($(`:is(${GROUPS})[data-on]`)), rows: list && [...list.children, ...below(list)].map(e => { const r = e.getBoundingClientRect(); return [e, r.top, r.height]; }) };
  };
  // Everything that comes after a list on the page, so it makes room together with the rows.
  function below(list) { const o = []; for (let n = list; n && n.tagName !== 'MAIN'; n = n.parentElement) for (let k = n.nextElementSibling; k; k = k.nextElementSibling) if (k.offsetHeight) o.push(k); return o; }
  // A card opens where it stands and closes the same way; what is under it moves with it.
  let finish = null;
  const unfold = rows => {
    if (still.matches) return;
    const old = rows.filter(([e]) => e.isConnected), box = ([e]) => e.getBoundingClientRect(), end = old.map(box);
    const shut = old.filter(([, , h], i) => h - end[i].height > 1).map(([e]) => e);
    shut.forEach(e => e.setAttribute('data-closing', ''));   // keeps its inside in place until the edge has passed over it
    const live = shut.length ? old.map(box) : end, moves = [];
    old.forEach(([e, y, h], i) => {
      const a = y - live[i].top, b = end[i].top - live[i].top, grown = end[i].height - h;
      if (Math.min(y, end[i].top) > innerHeight + 80 || Math.max(y, end[i].top) + live[i].height < -200) return;
      if (Math.abs(a) > .5 || Math.abs(b) > .5) moves.push(move(e, [{ transform: `translateY(${a}px)` }, { transform: `translateY(${b}px)` }], soft, { fill: 'both' }));
      if (Math.abs(grown) > 1 && e.parentElement.matches(LISTS)) {
        moves.push(move(e, [{ clipPath: `inset(0 0 ${Math.max(0, grown)}px 0 round 18px)` }, { clipPath: `inset(0 0 ${Math.max(0, -grown)}px 0 round 18px)` }], soft, { fill: 'both' }));
        if (grown > 1) $$('[data-hassani-drawer]>*,.accordion-inner>div>*', e).slice(0, 6).forEach((c, k) => move(c, [{ transform: `translateY(${14 + k * 6}px)` }, { transform: 'none' }], soft, { delay: 30 + k * 28 }));
      }
    });
    const mine = finish = () => { if (finish === mine) finish = null; shut.forEach(e => e.removeAttribute('data-closing')); moves.forEach(m => m.cancel()); };
    Promise.all(moves.map(m => m.finished)).then(mine, () => {});
  };
  const after = was => {
    const nav = spot(place());
    if (nav && nav.e !== was.nav?.e) {
      $$('#sidebar .nav-btn').forEach(b => b.getAnimations().forEach(a => a.finish()));   // the menu may still be settling
      glide(was.nav, nav); const v = view(); land([...v?.children || []], v);
      move($('svg', nav.e), [{ scale: .7 }, { scale: 1 }], pop);
    } else if (was.tab) {
      // Some rows are rebuilt by the page after a click, so look the row up again.
      const box = was.box.isConnected ? was.box : $(was.kind)?.parentElement, now = box && spot($$(TABS, box).find(b => b.classList.contains('accent-btn')));
      if (now && now.e !== was.tab.e) { glide(was.tab, now); move($('.glyph', now.e), [{ scale: .72 }, { scale: 1 }], pop); if (!now.e.matches(INK) && $('#mainApp main')?.contains(now.e)) land(under(box)); }
    } else if (was.group) {
      const now = spot($(`:is(${GROUPS})[data-on]`));
      if (now && now.e !== was.lit?.e) { move($(TILES, now.e), [{ scale: .7 }, { scale: 1 }], pop); land($$('#hassaniActiveGroupContent')); }
    }
    if (was.rows) unfold(was.rows);
    sync();
  };

  /* ---------- quiz: the site's own cards and tiles. One soft body follows you, takes the colour of the verdict, and leads you to the right answer ---------- */
  let desk, you, go, now = {}, press = null, shownQ = null, sizing = null, widening = null;
  const stage = () => $('#runnerQuestionStage'), answers = () => $$('.quiz-option', stage()), words = r => $('div>span:not(.chip)', r), foot = () => $('.practice footer');
  const setDesk = () => {
    const m = stage(); if (!m?.closest('.practice')) return false;
    if (!m.parentElement.matches('.desk')) {
      desk = document.createElement('div'); desk.className = 'desk'; m.before(desk); desk.append(m);
      desk.insertAdjacentHTML('afterbegin', '<i class="pill"><b></b></i><i class="pill go"><b></b></i>'); [you, go] = $$('.pill', desk); shownQ = null;
      $('.practice>header').insertAdjacentHTML('afterbegin', `<span class="glyph-tile" aria-hidden="true">${icon(kind($('#runnerSectionBadge').textContent + $('#runnerQuizTitle').textContent))}</span>`);
    }
    return true;
  };
  const put = (pill, row, jump) => {
    const a = desk.getBoundingClientRect(), b = row.getBoundingClientRect(), y = b.top - a.top - desk.clientTop;
    if (jump) pill.classList.add('now');
    pill.style.setProperty('--y', y + 'px'); pill.style.setProperty('--h', b.height + 'px');
    if (jump) { pill.offsetWidth; pill.classList.remove('now'); }
    return { y, h: b.height };
  };
  const point = row => { if (!row || row.disabled || !you) return; delete you.dataset.is; put(you, row, !you.classList.contains('on')); you.classList.add('on'); };
  addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || !you) return; const r = e.target.closest?.('.practice .quiz-option'); if (r) point(r); else if (you.classList.contains('on') && !you.dataset.is && !e.target.closest?.('.desk')) you.classList.remove('on'); });
  addEventListener('pointerdown', e => {
    // Windows grow from the point you touched.
    html.style.setProperty('--ox', `calc(50% + ${((e.clientX / innerWidth - .5) * 90).toFixed(0)}%)`); html.style.setProperty('--oy', `calc(50% + ${((e.clientY / innerHeight - .5) * 110).toFixed(0)}%)`);
    const r = e.target.closest?.('.practice .quiz-option'); if (r && !r.disabled) { press = { x: e.clientX, y: e.clientY }; point(r); you.classList.add('down'); }
  }, true);
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => you?.classList.remove('down'));

  // The letter's tile is covered by the verdict, from its middle outwards, and the sign is drawn on it.
  const mark = (row, ok, delay) => {
    const chip = $('.chip', row); if (!chip || $('.tone', chip)) return;
    chip.insertAdjacentHTML('beforeend', `<i class="tone"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${ok ? 'M6 12.6l4.1 4.1L18.2 8' : 'M8 8l8 8M16 8l-8 8'}"/></svg></i>`);
    if (delay === null) return;
    move($('.tone', chip), [{ clipPath: 'circle(0%)' }, { clipPath: 'circle(76%)' }], { duration: 220, easing: 'cubic-bezier(.3,.6,.3,1)' }, { delay });
    move(chip, [{ scale: .72, rotate: ok ? '0deg' : '-16deg' }, { scale: 1, rotate: '0deg' }], pop, { delay, fill: 'none' });
    move($('path', chip), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 240, easing: 'cubic-bezier(.3,.6,.3,1)' }, { delay: delay + 90 });
    rise($('.quiz-option-status', row), delay + 40);
    if (ok) { chip.insertAdjacentHTML('beforeend', '<i class="halo"></i>'); move($('.halo', chip), [{ scale: 1, boxShadow: '0 0 0 2px #7fd8b88c' }, { scale: 1.7, boxShadow: '0 0 0 1px #7fd8b800' }], { duration: 560, easing: 'cubic-bezier(.15,.6,.3,1)' }, { delay: delay + 40, fill: 'none' }); }
  };
  // The card always starts from the size it shows right now, even if it was still settling.
  const grow = from => {
    const to = desk.offsetHeight; if (!from || Math.abs(from - to) < 2) return;
    desk.style.overflow = 'clip'; const a = sizing = move(desk, [{ height: from + 'px' }, { height: to + 'px' }], soft);
    if (!a) desk.style.overflow = ''; else a.finished.then(() => { if (sizing === a) { desk.style.overflow = ''; sizing = null; } }, () => {});
  };
  const verdict = (live, from) => {
    const wrong = $('.quiz-option--wrong', stage()), right = $('.quiz-option--correct', stage()), mine = wrong || right;
    if (!mine) { grow(from); return; }
    you.dataset.is = wrong ? 'no' : 'ok'; const s = put(you, mine, !live || !you.classList.contains('on')); you.classList.add('on');
    if (!live) { mark(mine, !wrong, null); if (wrong && right) { go.dataset.is = 'ok'; put(go, right, true); go.classList.add('on'); mark(right, true, null); } return; }
    const box = you.getBoundingClientRect(), x = press ? press.x - box.left : 40, y = press ? press.y - box.top : s.h / 2, far = Math.hypot(Math.max(x, box.width - x), box.height);
    move($('b', you), [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${far}px at ${x}px ${y}px)` }], { duration: 340, easing: 'cubic-bezier(.25,.7,.25,1)' }); mark(mine, !wrong, 30);
    if (wrong && right) {   // a green half leaves yours and walks over to the right answer
      go.dataset.is = 'ok'; const t = put(go, right, true); go.classList.add('on'); go.style.transformOrigin = `${x}px 50%`;
      move(go, [{ transform: `translateY(${s.y - t.y}px) scale(.16,.6)` }, { transform: 'none' }], soft, { delay: 70 }); mark(right, true, 220);
    }
    const why = $(':scope>.rounded-xl.border', stage()); if (why) { move(why, [{ transform: 'translateY(26px)' }, { transform: 'none' }], soft, { delay: 60 }); [...why.children].forEach((e, i) => uncover(e, .1 + i * .06, .4)); }
    grow(from);
  };
  // Between questions the buttons stay where they are and the words in them turn over, like the numbers of the clock.
  const turn = (r, old, d) => {
    const e = words(r); if (!e || !old || still.matches) return;
    const by = (r.offsetHeight + Math.max(e.offsetHeight, old.h)) / 2, g = old.e;
    g.classList.add('ghost'); g.style.cssText = `left:${old.x}px;top:${old.y}px;width:${old.w + 1}px;color:${old.c}`; e.parentElement.append(g); r.classList.add('turning');
    move(g, [{ transform: 'none' }, { transform: `translateY(${-by}px)` }], soft, { delay: d, fill: 'both' });
    move(e, [{ transform: `translateY(${by}px)` }, { transform: 'none' }], soft, { delay: d }).finished.then(() => { g.remove(); r.classList.remove('turning'); }, () => {});
  };
  const ask = () => $('.study-question-text', stage());
  const copy = e => ({ e: e.cloneNode(true), x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight, c: getComputedStyle(e).color });
  const count = () => {
    const c = $('#runnerCounterText'), m = c?.textContent.match(/^(\D*)(\d+)(.*)$/); if (!m) return;
    const to = +m[2], from = now.n; now.n = to; if (from === undefined || from === to) return;
    c.innerHTML = `${m[1]}<span></span>${m[3]}`; roll(c.children[0], from, to, to > from);
  };
  const drawn = () => {
    if (!html.classList.contains('look') || !setDesk()) return;
    const m = stage(), rows = answers(), next = $('#runnerNextBtn'), q = ask();
    rows.forEach(r => { $('div>span', r).className = 'chip'; });
    // What it looks like this instant, then its true size without any motion on it.
    const from = sizing ? desk.offsetHeight : now.h, wide = widening ? next.offsetWidth : now.next;
    sizing?.cancel(); widening?.cancel(); sizing = widening = null; desk.style.overflow = '';
    const natural = desk.offsetHeight, tops = rows.map(r => r.offsetTop), id = $('#quizRunnerView').dataset.question, done = !!$('.quiz-option-status', m), same = id === shownQ;
    count(); next.toggleAttribute('data-ready', done);
    if (same && done && !now.done) verdict(true, from);
    else if (!same) {
      you.classList.remove('on'); go.classList.remove('on'); if (done) verdict(false);
      if (shownQ === null) {   // the quiz opens like any other page: its two cards land and the answers follow
        move($('.practice>header'), [{ transform: 'translateY(20px)' }, { transform: 'none' }], soft); move($('.practice>header>.glyph-tile'), [{ scale: .55 }, { scale: 1 }], pop, { delay: 50 }); rise($('#runnerQuizTitle'), 20);
        move(desk, [{ transform: 'translateY(30px)' }, { transform: 'none' }], soft, { delay: 40 }); rise(q, 80);
        rows.forEach((r, i) => { move(r, [{ transform: `translateY(${22 + i * 5}px)` }, { transform: 'none' }], soft, { delay: 90 + i * 34 }); move($('.chip', r), [{ scale: .55 }, { scale: 1 }], pop, { delay: 140 + i * 34 }); });
      } else {
        rows.forEach((r, i) => { const d = (now.tops?.[i] ?? tops[i]) - tops[i]; if (Math.abs(d) > 1) move(r, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], soft); turn(r, now.rows?.[i], 40 + i * 28); });
        if (q && now.ask && !still.matches) {
          const g = now.ask; g.e.classList.add('ghost'); g.e.style.cssText = `left:${g.x}px;top:${g.y}px;width:${g.w}px`; q.parentElement.style.position = 'relative'; q.parentElement.append(g.e);
          move(g.e, [{ transform: 'none', clipPath: 'inset(0 -2% 0 -2%)' }, { transform: 'translateY(-100%)', clipPath: 'inset(100% -2% 0 -2%)' }], soft, { fill: 'both' }).finished.then(() => g.e.remove(), () => {}); rise(q);
        }
        grow(from);
      }
      shownQ = id;
    }
    const fit = next.offsetWidth; if (wide && Math.abs(wide - fit) > 1) { const a = widening = move(next, [{ width: wide + 'px' }, { width: fit + 'px' }], snap); a?.finished.then(() => { if (widening === a) widening = null; }, () => {}); }
    now = { ...now, h: natural, next: fit, done, tops, ask: q && copy(q), rows: rows.map(r => words(r) && copy(words(r))) }; press = null;
  };
  const deskWatch = new MutationObserver(drawn); let desked = null, touched = null;
  addEventListener('resize', () => { if (desk?.isConnected && desk.offsetHeight) now = { ...now, h: desk.offsetHeight, tops: answers().map(r => r.offsetTop) }; }, { passive: true });
  // The report lights the mark as far as the score: five lines, a fifth of it each.
  const report = $('#quizReportModal');
  if (report) new MutationObserver(() => {
    const row = $('#reportScoreValue')?.closest('.grid'), pct = parseInt($('#reportScorePct')?.textContent.replace(/\D+/g, ''), 10);
    if (!row || report.classList.contains('hidden') || Number.isNaN(pct)) return;
    $('.score-mark', row)?.remove();
    row.insertAdjacentHTML('afterbegin', `<span class="score-mark" aria-hidden="true">${[0, 1, 2, 3, 4].map(k => `<i><b style="--n:${k};--f:${Math.max(0, Math.min(1, pct / 20 - k)).toFixed(3)}"></b></i>`).join('')}</span>`);
  }).observe(report, { attributes: true, attributeFilter: ['class'] });

  let inking = false;
  addEventListener('click', e => {
    const target = e.target.closest?.('button,a,[role=button]');
    if (!target || !html.classList.contains('look')) return;
    touched = { r: target.getBoundingClientRect(), t: performance.now() };
    // Night and day: the new light spreads out from the switch itself.
    if (!inking && !still.matches && document.startViewTransition && target.matches(INK)) {
      e.preventDefault(); e.stopImmediatePropagation();
      const r = touched.r, x = r.left + r.width / 2, y = r.top + r.height / 2, was = before(target);
      for (const [k, v] of [['--ix', x], ['--iy', y], ['--ir', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))]]) html.style.setProperty(k, v + 'px');
      html.classList.add('inking');
      document.startViewTransition(() => { inking = true; target.click(); inking = false; }).finished.finally(() => { html.classList.remove('inking'); after(was); });
      return;
    }
    // The phone menu's lines settle one after another as the drawer lands.
    if (target.id === 'mobileMenuBtn') $$('#sidebar .nav-btn').forEach((b, i) => move(b, [{ transform: `translateY(${-10 - i * 2}px)` }, { transform: 'none' }], soft, { delay: 30 + i * 10 }));
    const old = $('#runnerQuestionStage button.mock-selected'), was = before(target), pick = target.closest('#runnerQuestionStage button[aria-pressed]:not(.quiz-option)') && spot(old);
    requestAnimationFrame(() => { after(was); if (pick) glide(pick, spot($('#runnerQuestionStage button.mock-selected'))); });
  }, true);
  addEventListener('popstate', () => { const was = before(); requestAnimationFrame(() => after(was)); }, true);

  /* ---------- the sheet of written lines behind the page ---------- */
  const canvas = document.createElement('canvas');
  canvas.id = 'lineSheet'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.visibility = 'hidden';   // until its first picture is ready
  let gl, U, cells = 0, pass = 1, stir = 0, raf = 0, last = 0, time = 24, slow = 0, name = '', scene = '', themeKey = '', W = 0, H = 0, bg = [0, 0, 0], pose, goal;
  let quality = small() ? 1.250 : 1.500, frozen = (navigator.deviceMemory || 8) <= 2 || navigator.connection?.saveData === true;
  if (frozen || (navigator.deviceMemory || 8) <= 4) html.classList.add('lite');
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  const VS = `#version 300 es
  in vec2 p; uniform float t, amp; uniform mat4 M; uniform vec2 S;
  out vec2 uv; out vec3 nn;
  float h(vec2 q){return amp*(.46*sin(q.x*.95+t*.21+q.y*.5)+.2*sin(q.x*1.9-t*.16+q.y*1.25+1.3)+.085*sin(q.x*3.3+t*.26-q.y*2.));}
  void main(){
    vec2 q=(p-.5)*S; float e=.02, z=h(q);
    nn=normalize(vec3((z-h(q+vec2(e,0)))/e,(z-h(q+vec2(0,e)))/e,1.)); uv=p;
    gl_Position=M*vec4(q.x,q.y+.22*amp*sin(q.x*.8+t*.13),z,1.);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 uv; in vec3 nn; out vec4 o;
  uniform float t, k, s; uniform vec2 S, R, L; uniform vec4 V, Q;
  uniform vec3 cBg, cLo, cHi, lLo, lHi;
  float h1(float n){return fract(sin(n*127.1)*43758.5453);}
  float h2(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5453);}
  void main(){
    vec2 at=gl_FragCoord.xy/R;
    float ed=smoothstep(0.,.1,uv.x)*smoothstep(1.,.9,uv.x)*smoothstep(0.,.16,uv.y)*smoothstep(1.,.84,uv.y);
    // Quiet paper behind the heading, so words are only ever read on calm ground.
    float hush=1.-smoothstep(0.,.2,length(max(abs(at-Q.xy)-Q.zw,0.)*vec2(R.x/R.y,1.)));
    float vis=smoothstep(1.,.25,length((at-V.xy)/V.zw))*ed*k*(1.-.86*hush);
    float grain=(h2(gl_FragCoord.xy)-.5)/170.;
    if(vis<.004){o=vec4(cBg+grain,1.);return;}
    const float ROWS=60.;
    float row=uv.y*ROWS, ri=floor(row), rh=S.y/ROWS;
    float C=13.+h1(ri)*8., cw=S.x/C, x=uv.x*C+h1(ri+9.)*5., ci=floor(x);
    float a=.05+.1*h2(vec2(ci,ri)), b=.6+.34*h2(vec2(ri,ci+3.));
    float r=.215*rh, c0=r*.42;
    vec2 q=abs(vec2((x-ci-(a+b)*.5)*cw,(row-ri-.5)*rh))-vec2((b-a)*.5*cw,r)+c0;
    float d=length(max(q,0.))+min(max(q.x,q.y),0.)-c0;
    float aa=max(length(fwidth(uv*S)),1e-4)*.75;
    float word=smoothstep(aa,-aa,d)*step(.07,h2(vec2(ci+5.,ri)))*clamp(r*2.6/aa,0.,1.);
    vec3 n=normalize(nn), l=normalize(vec3(L.x-.35,L.y+.45,.8));
    float df=dot(n,l)*.5+.5; df*=df;
    float sp=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),14.);
    float read=exp(-pow(((1.-uv.x)*1.7+(1.-uv.y)*.45-s)/.24,2.));
    vec3 c=mix(cLo,cHi,df*.9)+lHi*sp*.07;
    c=mix(c,mix(lLo,lHi,clamp(.08+df*.84+sp*.5+read*.42,0.,1.)),word*(.5+.5*df+.2*read));
    o=vec4(mix(cBg,c,vis)+grain,1.);
  }`;

  /* rx ry rz | x y z | amp strength speed | visible ellipse: cx cy rx ry.
     All inner pages share one picture, so the ground under you never swings as you move around. */
  const wide = {
    welcome: [-.86, .1, .2, -.7, -.1, 0, 1.1, .9, 1, .27, .5, .7, .82],
    auth:    [-1.02, 0, -.14, 0, .1, 0, 1.15, .85, .8, .5, .5, .95, .95],
    inner:   [-1, .06, .14, -.45, .72, 0, 1.12, 1, .7, .36, .74, .95, .9],
    quiz:    [-1, .06, .14, -.45, .72, 0, 1.12, .55, .5, .36, .74, .95, .9]
  };
  const phone = {
    welcome: [-.95, .1, .3, .2, -.8, -1.4, 1, .85, .9, .5, .22, 1.2, .5],
    auth:    [-1, 0, -.2, 0, .3, -.5, 1, .75, .8, .5, .6, 1.3, .8],
    inner:   [-1, .06, .26, 0, 1.1, -1.4, 1, .85, .6, .4, .8, 1.3, .7],
    quiz:    [-1, .06, .26, 0, 1.1, -1.4, 1, .55, .5, .4, .8, 1.3, .7]
  };
  const sceneOf = n => ['welcome', 'auth', 'quiz'].includes(n) ? n : 'inner';
  const screenName = () => {
    if (document.body.classList.contains('quiz-running')) return 'quiz';
    if (!$('#platformLoading')?.hidden) return 'loading';
    const ob = $('#onboardingScreen');
    if (ob && !ob.classList.contains('hidden')) return $('#welcomeStep')?.classList.contains('hidden') ? 'auth' : 'welcome';
    return place()?.dataset.nav || 'dashboard';
  };
  const aim = () => {
    const p = (small() ? phone : wide)[sceneOf(name)], view = canvas.getBoundingClientRect();
    const head = name === 'welcome' ? $('.welcome-intro') : name === 'quiz' ? $('#quizRunnerView header') : name === 'auth' ? null : $(`#view-${name}>.step-welcome>div,#view-${name}>div:first-child:not(.surface-card),#view-${name}>.surface-card:first-child>:is(div,h1):not(.shrink-0),#view-${name}>section>div:first-child`);
    const r = head?.getBoundingClientRect();
    const q = r?.width && view.height ? [(r.left + r.width / 2 - view.left) / view.width, 1 - (r.top + r.height / 2 - view.top) / view.height, r.width / 2 / view.width, r.height / 2 / view.height] : pose ? pose.slice(13) : [.8, 1.6, .1, .1];
    goal = [...p, ...q];
  };

  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const boot = () => {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) { canvas.remove(); return; }
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    // Let the graphics driver compile on its own thread while the page stays responsive.
    const side = gl.getExtension('KHR_parallel_shader_compile');
    const ready = () => {
      if (gl.isContextLost()) return;
      if (side && !gl.getProgramParameter(prog, side.COMPLETION_STATUS_KHR)) { setTimeout(ready, 60); return; }
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('line sheet', gl.getProgramInfoLog(prog)); canvas.remove(); gl = null; return; }
      gl.useProgram(prog);
      const u = Object.fromEntries(['t', 'amp', 'M', 'S', 'k', 's', 'R', 'L', 'V', 'Q', 'cBg', 'cLo', 'cHi', 'lLo', 'lHi'].map(n => [n, gl.getUniformLocation(prog, n)]));
      const NX = small() ? 96 : 150, NY = small() ? 38 : 60, pts = new Float32Array((NX + 1) * (NY + 1) * 2), idx = new Uint16Array(NX * NY * 6);
      for (let j = 0, i = 0; j <= NY; j++) for (let x = 0; x <= NX; x++) { pts[i++] = x / NX; pts[i++] = j / NY; }
      for (let j = 0, i = 0; j < NY; j++) for (let x = 0; x < NX; x++) { const a = j * (NX + 1) + x, b = a + NX + 1; idx.set([a, a + 1, b, a + 1, b + 1, b], i); i += 6; }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.DEPTH_TEST); gl.uniform2f(u.S, 11, 5.4);
      cells = idx.length; U = u; themeKey = ''; W = 0; pose = null;
      sync();
    };
    ready();
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); U = null; });
  canvas.addEventListener('webglcontextrestored', boot);

  const probe = document.createElement('i'); probe.hidden = true;
  const rgb = v => { probe.style.color = `var(${v})`; const m = getComputedStyle(probe).color; const n = m.match(/[\d.]+/g).map(Number); return m.startsWith('color') ? n.slice(0, 3) : n.slice(0, 3).map(c => c / 255); };
  const paint = () => {
    const key = html.classList.contains('dark') + html.style.getPropertyValue('--wave-bright') + html.hasAttribute('data-reference-palette');
    if (key === themeKey) return false;
    themeKey = key; bg = rgb('--bg0');
    for (const [u, v] of [['cBg', '--bg0'], ['cLo', '--sheet-lo'], ['cHi', '--sheet-hi'], ['lLo', '--line-lo'], ['lHi', '--line-hi']]) gl.uniform3fv(U[u], rgb(v));
    return true;
  };
  const resize = () => {
    const d = Math.min(devicePixelRatio || 1, quality), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h || (w === W && h === H)) return;
    W = canvas.width = w; H = canvas.height = h; gl.viewport(0, 0, w, h);
  };

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) o[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i]; return o; };
  const rot = (ax, v) => { const c = Math.cos(v), s = Math.sin(v); return ax === 0 ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : ax === 1 ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const render = () => {
    const [rx, ry, rz, x, y, z, amp, k, , cx, cy, vx, vy, qx, qy, qw, qh] = pose, f = 1 / Math.tan(.36);
    const P = [f * H / W, 0, 0, 0, 0, f, 0, 0, 0, 0, -1.02, -1, 0, 0, -.202, 0], T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z - 6.4, 1];
    gl.uniformMatrix4fv(U.M, false, mul(P, mul(T, mul(rot(0, rx), mul(rot(1, ry), rot(2, rz))))));
    gl.uniform1f(U.t, time); gl.uniform1f(U.amp, amp); gl.uniform1f(U.k, k); gl.uniform2f(U.R, W, H); gl.uniform1f(U.s, -.6 + 3.4 * pass * pass * (3 - 2 * pass)); gl.uniform2f(U.L, ptr.x * 1.5, -ptr.y * 1.2); gl.uniform4f(U.V, cx, cy, vx, vy); gl.uniform4f(U.Q, qx, qy, qw, qh);
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, cells, gl.UNSIGNED_SHORT, 0);
    if (canvas.style.visibility) canvas.style.visibility = '';
  };
  const frame = now => {
    raf = 0;
    if (!U || canvas.hidden || document.hidden) { last = 0; return; }
    const raw = last ? now - last : 16;
    if (last && raw < (small() ? 30 : 14)) { raf = requestAnimationFrame(frame); return; }   // phones draw half as often
    last = now;
    const dt = Math.min(raw, 60) / 1000, e = 1 - Math.exp(-dt * 3.4), pe = 1 - Math.exp(-dt * 5);
    resize();
    if (still.matches || frozen) { pose = [...goal]; pass = 1; render(); last = 0; return; }
    // A device that cannot keep up gets a softer sheet, then a still one.
    slow = raw > 55 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 24) { slow = 0; html.classList.add('lite'); if (quality > .8) quality = .75; else frozen = true; }
    let far = 0;
    pose = pose.map((v, i) => { const d = goal[i] - v; far = Math.max(far, Math.abs(d)); return v + d * e; });
    ptr.x += (ptr.tx - ptr.x) * pe; ptr.y += (ptr.ty - ptr.y) * pe; stir *= Math.exp(-dt / .5);
    pass = Math.min(1, pass + dt / (scene === 'welcome' ? 2.6 : 1.7)); time += dt * pose[8] * Math.max(Math.sin(Math.PI * pass), stir * .5);
    render();
    if (pass < 1 || far > .004 || stir > .02) raf = requestAnimationFrame(frame); else last = 0;
  };
  const wake = light => { if (light) pass = 0; if (U && !raf && !document.hidden) raf = requestAnimationFrame(frame); };

  let asked = false, shown = false;
  function sync() {
    const next = screenName();
    if (next !== 'loading' && !asked) { asked = true; document.body.prepend(canvas); document.body.append(probe); (window.requestIdleCallback || (f => setTimeout(f, 200)))(boot, { timeout: 700 }); }
    if (!shown && $('#mainApp') && !$('#mainApp').classList.contains('hidden')) { shown = true; html.classList.add('fresh'); setTimeout(() => html.classList.remove('fresh'), 2200); land([...view()?.children || []], view()); }
    if (next === 'quiz') { if ($('#quizRunnerView') !== desked) { deskWatch.disconnect(); desked = $('#quizRunnerView'); deskWatch.observe(desked, { subtree: true, attributes: true, attributeFilter: ['data-question'] }); } if (name !== 'quiz') { shownQ = null; now = {}; drawn(); } }
    const off = html.hasAttribute('data-identity');
    if (off !== canvas.hidden || off === html.classList.contains('look')) { canvas.hidden = off; html.classList.toggle('look', !off); off ? repin() : unpin(); }
    if (!U || off) { name = next; return; }
    const fresh = paint();
    if (next !== name || !pose) {
      const was = scene; name = next; scene = sceneOf(next); aim();
      // The ground never moves: in a new place it lights up where it lies, and for a quiz the same ground dims.
      if (was !== scene || !pose) { const same = pose && was !== 'welcome' && was !== 'auth'; pose = goal.map((v, i) => i === 7 ? same ? pose[i] : 0 : v); }
      wake(scene !== 'quiz');
    } else if (fresh) wake();
  }
  const watch = new MutationObserver(sync);
  for (const s of ['#platformLoading', '#onboardingScreen', '#welcomeStep', '#mainApp']) if ($(s)) watch.observe($(s), { attributes: true, attributeFilter: ['class', 'hidden'] });
  watch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  watch.observe(html, { attributes: true, attributeFilter: ['class', 'style', 'data-identity', 'data-reference-palette'] });
  addEventListener('resize', () => { if (U && name) { aim(); wake(); } }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  if (fine.matches) addEventListener('pointermove', e => {
    if (name === 'quiz' || scrollY > innerHeight * .6) return;
    ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; stir = 1; wake();
  }, { passive: true });
  sync();
})();

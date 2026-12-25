/* STEP identity: clear glass over one large written sheet.
   Outside the quiz nothing travels: one picture melts into the next, and light and colour do the telling.
   The sheet rests completely behind the pages. Only the welcome screen keeps it flowing, under panes of the same glass, made liquid. */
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
  // Outside the quiz: an even pace with no bounce, and things that give way to each other where they stand.
  const calm = { duration: 320, easing: 'cubic-bezier(.3,.1,.2,1)' }, soften = { duration: 320, easing: 'ease' };
  const melted = (host, from, to) => {
    host.innerHTML = `<span class="odo"><span>${to}</span><i>${from}</i></span>`;
    const [a, b] = host.firstChild.children; move(a, [{ opacity: 0 }, { opacity: 1 }], soften);
    const off = move(b, [{ opacity: 1 }, { opacity: 0 }], soften, { fill: 'both' }); off ? off.finished.then(() => b.remove(), () => {}) : b.remove();
  };
  // In the quiz a number that changes rolls to its new value.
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

  /* ---------- welcome: three stages, and two lines of real practice between them. Each pane shows a little of the real thing,
     one pane at a time, by light alone ---------- */
  const route = $('.welcome-journey'), acts = [];
  if (route) {
    const FILL = [['Let’s meet', 'at', '9 a.m.'], ['Open', 'since', '2019.'], ['She’s good', 'at', 'chess.'], ['Call me', 'if', 'it rains.']];   // short enough for the narrowest phone
    const HEAR = ['Where’s the library?', 'Is this seat free?', 'It leaves at six.', 'I’d like some tea.'];
    const filled = ([a, b, c]) => `<div><span>${a}</span><span class="gap"><b>${b}</b></span><span>${c}</span></div>`, heard = t => `<div><span class="voice">${speech(9)}</span><span>${t}</span></div>`;
    const aside = [`<span class="aside week" aria-hidden="true">${'<b></b>'.repeat(7)}</span>`, `<span class="aside" aria-hidden="true">${icon('reading')}${icon('listening')}${icon('grammar')}</span>`, '<span class="aside sheet" aria-hidden="true" lang="en" dir="ltr"><b>A</b><b>B</b><b>C</b><b>D</b></span>'];
    $$('li', route).forEach((li, i) => { li.insertAdjacentHTML('afterbegin', `<span class="glyph-tile" aria-hidden="true">${icon(['plan', 'reading', 'mock'][i])}</span>`); li.insertAdjacentHTML('beforeend', aside[i]); });
    route.insertAdjacentHTML('beforeend', `<div class="drill drill-fill" aria-hidden="true" lang="en" dir="ltr">${filled(FILL[0])}</div><div class="drill drill-hear" aria-hidden="true" lang="en" dir="ltr">${heard(HEAR[0])}</div>`);
    route.classList.add('waiting');
    const week = $$('.week b', route), skills = $$('li:nth-child(2) .aside .glyph', route), sheet = $$('.sheet b', route), fill = $('.drill-fill', route), hear = $('.drill-hear', route);
    let days = 3, skill = 0, k = 0, f = 0, h = 0, checked = null;
    const dress = () => { week.forEach((b, i) => b.classList.toggle('on', i < days)); skills.forEach((g, i) => g.classList.toggle('on', i === skill)); };
    const choose = () => { clearTimeout(checked); sheet.forEach(b => b.classList.remove('hit', 'ok')); const b = sheet[[1, 2, 0][k++ % 3]]; b.classList.add('hit'); checked = setTimeout(() => { b.classList.remove('hit'); b.classList.add('ok'); }, 1500); };
    const next = (box, line, then) => {
      const put = () => { box.innerHTML = line; move(box.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease' }); then(); };
      const off = move(box.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: 'ease' }, { fill: 'both' }); off ? off.finished.then(put, () => {}) : put();
    };
    dress(); sheet[1].classList.add('hit');
    acts.push(
      () => next(fill, filled(FILL[f = (f + 1) % FILL.length]), () => move($('.gap b', fill), [{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: 'ease' }, { delay: 1000 })),
      () => { days = days % 7 + 1; dress(); },
      () => next(hear, heard(HEAR[h = (h + 1) % HEAR.length]), () => $('.voice', hear).classList.add('on')),
      choose,
      () => { skill = (skill + 1) % 3; dress(); }
    );
  }

  const scenes = {
    Reading: '<p>Most birds rest at night. <mark>Owls do the opposite: they hunt after dark.</mark> Their wide eyes gather every bit of light.</p>',
    Listening: `<div class="voice">${speech(36)}</div><p>“The library closes at nine tonight.”</p>`,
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
    // Hours, minutes and seconds melt into the next number instead of blinking.
    $$('.exam-countdown-unit:not(.exam-countdown-days) [data-countdown-value]', units).forEach(e => {
      let had = e.textContent.trim();
      new MutationObserver(() => { const now = e.textContent.trim(); if ($('.odo', e) || now === had) return; if (still.matches || !e.offsetParent || document.hidden) { had = now; return; } const was = had; had = now; melted(e, was, now); }).observe(e, { childList: true });
    });
  }
  // Each of today's tasks carries the glyph of its skill.
  const tasks = $('#todayTasksList');
  const kind = t => /Reading|الريدنق|القراءة/.test(t) ? 'reading' : /Listening|الاستماع/.test(t) ? 'listening' : /Grammar|القرامر/.test(t) ? 'grammar' : 'plan';
  const dress = () => $$(':scope > [data-completed-lesson]', tasks).forEach(row => {
    if (!$(':scope > .glyph-tile', row)) row.insertAdjacentHTML('afterbegin', `<span class="glyph-tile">${icon(kind($('.accent-badge', row)?.textContent || ''))}</span>`);
  });
  if (tasks) { new MutationObserver(dress).observe(tasks, { childList: true }); dress(); }

  /* ---------- a plan's days: a ruler shows them all, and its pane carries you to the ones off the edge ---------- */
  let railAt = null, railOf = 0;
  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
  const rail = () => {
    const strip = $('#view-plans [data-plan-day]')?.parentElement; if (!strip || strip.nextElementSibling?.matches('.rail')) return;
    const days = $$('[data-plan-day]', strip), on = days.findIndex(d => d.classList.contains('accent-btn'));
    let by = null; try { by = getPlanTaskProgress().byDay; } catch { /* the ruler works without the counts */ }
    days.forEach(d => { const n = by?.[d.dataset.planDay]; d.toggleAttribute('data-done', n?.totalItems > 0 && n.doneItems === n.totalItems); });
    strip.id = 'planDays';
    strip.insertAdjacentHTML('afterend', `<div class="rail" hidden><button type="button" aria-label="الأيام السابقة">${arrow('M9 5l7 7-7 7')}</button><span>1</span><div class="rail-track" role="scrollbar" tabindex="0" aria-controls="planDays" aria-orientation="horizontal" aria-label="التنقّل بين أيام الخطة" aria-valuemin="0" aria-valuemax="100"><b></b>${days.map((d, i) => `<i${d.childElementCount > 1 ? ' data-has' : ''}${d.hasAttribute('data-done') ? ' data-done' : ''}${i === on ? ' data-on' : ''}></i>`).join('')}</div><span>${days.length}</span><button type="button" aria-label="الأيام التالية">${arrow('M15 5l-7 7 7 7')}</button></div>`);
    const bar = strip.nextElementSibling, track = $('.rail-track', bar), [back, ahead] = $$('button', bar);
    const at = () => Math.abs(strip.scrollLeft), room = () => strip.scrollWidth - strip.clientWidth;
    const to = (x, soft) => strip.scrollTo({ left: -Math.max(0, Math.min(room(), x)), behavior: soft && !still.matches ? 'smooth' : 'instant' });
    const tell = () => {
      const r = room(), x = at(); bar.hidden = r < 4; if (bar.hidden || !strip.clientWidth) return;
      railAt = x; railOf = days.length;
      track.style.setProperty('--from', x / strip.scrollWidth); track.style.setProperty('--size', strip.clientWidth / strip.scrollWidth); track.setAttribute('aria-valuenow', Math.round(x / r * 100));
      back.disabled = x < 3; ahead.disabled = x > r - 3;
      strip.style.setProperty('--fade-r', Math.min(36, x) + 'px'); strip.style.setProperty('--fade-l', Math.min(36, r - x) + 'px');
    };
    // The place you had is kept when the page redraws itself, and the chosen day is always in sight.
    const settle = () => {
      if (!strip.clientWidth) return;
      if (railAt !== null && railOf === days.length) to(railAt);
      const a = strip.getBoundingClientRect(), b = days[on]?.getBoundingClientRect();
      if (b && (b.right > a.right - 24 || b.left < a.left + 24)) to(at() + a.left + a.width / 2 - b.left - b.width / 2);
      tell();
    };
    strip.addEventListener('scroll', tell, { passive: true });
    settle(); let wide = strip.clientWidth; new ResizeObserver(() => { if (strip.clientWidth !== wide) { wide = strip.clientWidth; settle(); } }).observe(strip);
    const step = () => strip.clientWidth * .8;
    back.onclick = () => to(at() - step(), true); ahead.onclick = () => to(at() + step(), true);
    let hold = null;
    const pull = e => { if (hold === null) return; const r = track.getBoundingClientRect(); to(((r.right - e.clientX) / r.width - hold) * strip.scrollWidth); };
    track.addEventListener('pointerdown', e => {
      if (e.button) return; const r = track.getBoundingClientRect(), p = (r.right - e.clientX) / r.width, from = at() / strip.scrollWidth, size = strip.clientWidth / strip.scrollWidth, inside = p > from && p < from + size;
      hold = inside ? p - from : size / 2; track.setPointerCapture(e.pointerId); if (!inside) pull(e);
    });
    track.addEventListener('pointermove', pull); for (const k of ['pointerup', 'pointercancel']) track.addEventListener(k, () => { hold = null; });
    track.addEventListener('keydown', e => {
      const day = days[0].offsetWidth + 8, go = { ArrowLeft: at() + day, ArrowRight: at() - day, PageDown: at() + step(), PageUp: at() - step(), Home: 0, End: room() }[e.key];
      if (go !== undefined) { e.preventDefault(); to(go); }
    });
  };

  /* ---------- done has a green edge: the site marks its cards itself, these are the ones it leaves plain ---------- */
  const dressPlans = () => {
    $$('#view-plans :is([data-day-lesson-done],[data-day-model-done])').forEach(b => b.closest('.elevated-box')?.toggleAttribute('data-done', b.textContent.trim() === 'إلغاء'));
    $$('#view-plans [data-toggle-task]').forEach(b => b.parentElement.toggleAttribute('data-done', !!$('.line-through', b)));
    rail();   // last, because it measures the page
  };
  const dressLessons = () => {
    $$('.listening-training-category').forEach(c => { const all = $$('[data-listen-done],[data-read-done]', c); c.toggleAttribute('data-done', all.length > 0 && all.every(b => b.getAttribute('aria-pressed') === 'true')); });
    $$('.rule-training-grid>article').forEach(a => a.toggleAttribute('data-done', /مكتمل/.test($('p', a)?.textContent || '')));
  };
  if ($('#view-plans')) { new MutationObserver(dressPlans).observe($('#view-plans'), { childList: true }); dressPlans(); }

  /* ---------- a lesson's video: from the moment you press play until your place is found, the mark writes itself over it ---------- */
  const clock = s => { const p = n => String(n).padStart(2, '0'), h = Math.floor(s / 3600); return (h ? h + ':' + p(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)) + ':' + p(Math.floor(s % 60)); };
  const playing = () => typeof activeLessonVideo === 'undefined' ? null : activeLessonVideo;
  const resume = panel => {
    const video = playing(), at = video?.restoreAt || 0, born = performance.now(); let long = 0;
    try { long = video?.player?.getDuration?.() || 0; } catch { /* the line under the time is left out */ }
    panel.className = 'resume'; panel.style.cssText = ''; panel.setAttribute('aria-label', 'نرجع تقدمك' + (at ? '، تكمل من ' + clock(at) : ''));
    panel.innerHTML = `<span class="line-loader" aria-hidden="true">${'<i></i>'.repeat(5)}</span><strong>نرجع تقدمك <i style="--n:0">.</i><i style="--n:1">.</i><i style="--n:2">.</i></strong>${at ? `<span>تكمل من <bdi>${clock(at)}</bdi></span>` : ''}<i${at && long ? ` style="--at:${Math.min(100, at / long * 100).toFixed(1)}%"` : ''}></i>`;
    // It stays long enough to be read, then gives way softly to the picture.
    let going = false;
    panel.remove = () => {
      if (going) return; going = true; panel.style.pointerEvents = 'none'; const gone = () => Element.prototype.remove.call(panel);
      if (still.matches || !panel.isConnected) { gone(); return; }
      panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: Math.max(0, 900 - (performance.now() - born)), easing: 'ease', fill: 'both' }).finished.then(gone, gone);
    };
  };
  const onPlay = (frame, tries = 0) => {
    const v = playing(); if (!v || v.frame !== frame || !frame.isConnected) return;
    if (!v.ready || !v.player?.addEventListener) { if (tries < 80) setTimeout(onPlay, 250, frame, tries + 1); return; }
    v.player.addEventListener('onStateChange', e => { if (e.data === 3 && v === playing() && v.restoreAt && !v.loadingPanel) showVideoPreparation(v); });
  };
  const lessons = $('#planSectionList');
  if (lessons) {
    new MutationObserver(all => {
      for (const m of all) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches('[role=status][aria-label="جار تحضير تقدمك"]')) resume(n); else if (n.matches('iframe[src*="youtube.com/embed"]')) onPlay(n); }
      dressLessons();
    }).observe(lessons, { childList: true, subtree: true });
    dressLessons();
  }

  /* ---------- outside the quiz: what you press takes its colour in place, and the page melts into the next one ---------- */
  const TABS = '[data-units-view],.plan-tab-btn,.mistake-tab-btn,.full-sec-btn,.freq-sub-btn,[data-grammar-tab],[data-listening-units-tab],[data-hassani-mistake-section],[data-plan-day],[data-day-picker-cat],[data-day-lesson-sec],[data-day-model-group],[data-day-model-sub],#emailTabLogin,#emailTabSignup';
  const GROUPS = '#fullModelsSelectorCard,#frequentMainSelectorCard';
  const LISTS = '#hassaniModelsList,#planSectionList,#mistakeSectionItems';
  $$('#modeDarkBtn,#emailTabLogin').forEach(b => { b.parentElement.dataset.look = 'tabs'; });
  const INK = '#modeDarkBtn,#modeLightBtn,.accent-swatch-btn,[onclick^="resetAccentColorToDefault"]';
  const GO = `${TABS},${GROUPS},.nav-btn,${['navigateTo', 'jumpToLesson', 'openWelcomeAuth', 'proceedToProfileSetup', 'showWelcome', 'backToAuthGate', 'setUnitsView'].map(f => `[onclick*="${f}("]`).join(',')}`;
  const DONE = `[data-hassani-complete-btn],[data-read-done],[data-listen-done],[data-day-lesson-done],[data-day-model-done],[data-toggle-task],${['toggleLessonComplete', 'confirmMarkLessonComplete', 'toggleDaySelectedLessonDone', 'toggleDaySelectedModelDone', 'toggleCustomTaskDone'].map(f => `[onclick*="${f}("]`).join(',')}`;
  const spot = e => e && e.offsetWidth ? { e, x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight } : null;
  // The mock exam's chosen body springs from the old answer onto the new one, under the words.
  const glide = (a, b) => {
    if (!a || !b || a.e === b.e) return;
    const dx = a.x - b.x, dy = a.y - b.y;
    if (dx || dy) move(b.e, [{ transform: `translate(${dx}px,${dy}px) scale(${a.w / b.w},${a.h / b.h})` }, { transform: 'none' }], Math.hypot(dx, dy) > 260 ? soft : snap, { pseudoElement: '::before' });
  };
  const place = () => $('.nav-item-active');
  // The page pins a thick frame on the chosen group. Here it takes a calm edge instead, so the frame is set aside.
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

  // The page is redrawn between two pictures of it, and the first melts into the second. What did not change does not even flicker.
  // Where the browser cannot do this, or less motion is asked for, every press simply takes its usual way.
  let passing = false, relayed = false, latest = 0, melting = null;
  const able = () => !passing && !still.matches && !document.hidden && !!document.startViewTransition && html.classList.contains('look');
  const melt = (run, time = 220) => {
    const go = () => { passing = true; try { run(); } finally { passing = false; } sync(true); };
    const mine = ++latest; html.style.setProperty('--melt', time + 'ms'); html.classList.add('melting');
    const over = () => { if (mine === latest) { html.classList.remove('melting'); melting = null; } };
    melting = document.startViewTransition(go); melting.ready.catch(() => {});
    return melting.finished.then(over, over);
  };

  // A card opens where it stands and closes the same way, at an even pace; what is under it makes room.
  function below(list) { const o = []; for (let n = list; n && n.tagName !== 'MAIN'; n = n.parentElement) for (let k = n.nextElementSibling; k; k = k.nextElementSibling) if (k.offsetHeight) o.push(k); return o; }
  let finish = null;
  const measured = target => {
    finish?.(); const list = target?.closest('[aria-expanded]') && target.closest(LISTS);
    return list && [...list.children, ...below(list)].map(e => { const r = e.getBoundingClientRect(); return [e, r.top, r.height]; });
  };
  const unfold = rows => {
    if (still.matches) return;
    const old = rows.filter(([e]) => e.isConnected), box = ([e]) => e.getBoundingClientRect(), end = old.map(box);
    const shut = old.filter(([, , h], i) => h - end[i].height > 1).map(([e]) => e);
    shut.forEach(e => e.setAttribute('data-closing', ''));   // keeps its inside in place until the edge has passed over it
    const live = shut.length ? old.map(box) : end, moves = [];
    old.forEach(([e, y, h], i) => {
      const a = y - live[i].top, b = end[i].top - live[i].top, grown = end[i].height - h;
      if (Math.min(y, end[i].top) > innerHeight + 80 || Math.max(y, end[i].top) + live[i].height < -200) return;
      if (Math.abs(a) > .5 || Math.abs(b) > .5) moves.push(move(e, [{ transform: `translateY(${a}px)` }, { transform: `translateY(${b}px)` }], calm, { fill: 'both' }));
      if (Math.abs(grown) > 1 && e.parentElement.matches(LISTS)) {
        moves.push(move(e, [{ clipPath: `inset(0 0 ${Math.max(0, grown)}px 0 round 18px)` }, { clipPath: `inset(0 0 ${Math.max(0, -grown)}px 0 round 18px)` }], calm, { fill: 'both' }));
        if (grown > 1) $$('[data-hassani-drawer]>*,.accordion-inner>div>*', e).slice(0, 6).forEach(c => move(c, [{ opacity: 0 }, { opacity: 1 }], soften, { delay: 50 }));
      }
    });
    const mine = finish = () => { if (finish === mine) finish = null; shut.forEach(e => e.removeAttribute('data-closing')); moves.forEach(m => m.cancel()); };
    Promise.all(moves.map(m => m.finished)).then(mine, () => {});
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
  const deskWatch = new MutationObserver(drawn); let desked = null;
  addEventListener('resize', () => { if (desk?.isConnected && desk.offsetHeight) now = { ...now, h: desk.offsetHeight, tops: answers().map(r => r.offsetTop) }; }, { passive: true });
  // The report lights the mark as far as the score: five lines, a fifth of it each.
  const report = $('#quizReportModal');
  if (report) new MutationObserver(() => {
    const row = $('#reportScoreValue')?.closest('.grid'), pct = parseInt($('#reportScorePct')?.textContent.replace(/\D+/g, ''), 10);
    if (!row || report.classList.contains('hidden') || Number.isNaN(pct)) return;
    $('.score-mark', row)?.remove();
    row.insertAdjacentHTML('afterbegin', `<span class="score-mark" aria-hidden="true">${[0, 1, 2, 3, 4].map(k => `<i><b style="--n:${k};--f:${Math.max(0, Math.min(1, pct / 20 - k)).toFixed(3)}"></b></i>`).join('')}</span>`);
  }).observe(report, { attributes: true, attributeFilter: ['class'] });

  const again = e => new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: e.detail, clientX: e.clientX, clientY: e.clientY });
  // While two pictures melt, the page under them cannot be touched. A press ends the melting at once and goes to what lies under it.
  addEventListener('pointerdown', e => { if (melting && e.target === html) melting.skipTransition(); }, true);
  addEventListener('click', e => {
    if (e.isTrusted && e.target === html && e.detail) {
      const under = document.elementFromPoint(e.clientX, e.clientY); if (!under || under === html) return;
      e.stopImmediatePropagation(); relayed = true; under.dispatchEvent(again(e)); relayed = false; return;
    }
    const target = e.target.closest?.('button,a,[role=button]');
    if (passing || !target || !html.classList.contains('look')) return;
    const ink = target.closest(INK), done = target.closest(DONE);
    if ((e.isTrusted || relayed) && able() && !document.body.classList.contains('quiz-running') && (ink || done || target.closest(GO))) {
      e.preventDefault(); e.stopImmediatePropagation(); if (ink) html.classList.add('inking');
      melt(() => e.target.dispatchEvent(again(e)), done ? 480 : ink ? 420 : 220).then(() => { if (ink) html.classList.remove('inking'); });
      return;
    }
    const rows = measured(target), pick = target.closest('#runnerQuestionStage button[aria-pressed]:not(.quiz-option)') && spot($('#runnerQuestionStage button.mock-selected'));
    requestAnimationFrame(() => { if (rows) unfold(rows); sync(); if (pick) glide(pick, spot($('#runnerQuestionStage button.mock-selected'))); });
  }, true);
  addEventListener('submit', e => {
    if (e.target.id !== 'onboardingForm' || !able()) return;
    e.preventDefault(); e.stopImmediatePropagation(); melt(() => e.target.requestSubmit(e.submitter), 420);
  }, true);
  addEventListener('popstate', e => {
    if (e.hasUAVisualTransition || !able() || document.body.classList.contains('quiz-running')) return;
    e.stopImmediatePropagation(); melt(() => dispatchEvent(new PopStateEvent('popstate', { state: e.state })));
  }, true);

  /* ---------- the sheet of written lines behind the page ---------- */
  const canvas = document.createElement('canvas');
  canvas.id = 'lineSheet'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.visibility = 'hidden';   // until its first picture is ready
  let gl, U, sheet, cells = 0, pass = 1, idle = 0, raf = 0, last = 0, time = 24, slow = 0, name = '', scene = '', themeKey = '', W = 0, H = 0, bg = [0, 0, 0], pose, goal;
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

  /* The panes of the welcome screen are the site's own cards, only liquid: the same dark indigo body and quiet edge,
     and at their lip the lines behind lean in, as they do through thick glass. */
  const LVS = `#version 300 es
  void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}`;
  const LFS = `#version 300 es
  precision highp float;
  uniform sampler2D T; uniform vec2 R,L; uniform float D,day; uniform vec4 B[5]; uniform float A[5]; uniform vec3 cBg,cIn,cHi;
  out vec4 o;
  float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
  void main(){
    vec2 p=gl_FragCoord.xy; vec3 c=texture(T,p/R).rgb; float rad=18.*D;
    for(int i=0;i<5;i++){
      float a=A[i]; vec2 b=B[i].zw,q=p-B[i].xy;
      if(a<=0.||abs(q.x)>b.x+90.*D||abs(q.y)>b.y+90.*D)continue;
      float s=max(box(q+vec2(0.,12.*D),b,rad),0.)/(40.*D);
      c=mix(c,cBg,a*mix(.62,.3,day)*exp(-s*s));
    }
    for(int i=0;i<5;i++){
      float a=A[i]; vec2 b=B[i].zw,q=p-B[i].xy;
      if(a<=0.||abs(q.x)>b.x+2.||abs(q.y)>b.y+2.)continue;
      float d=box(q,b,rad); if(d>1.)continue;
      vec2 e=vec2(D,0.),n=normalize(vec2(box(q+e.xy,b,rad)-box(q-e.xy,b,rad),box(q+e.yx,b,rad)-box(q-e.yx,b,rad))+1e-6);
      float w=26.*D,k=clamp(-d/w,0.,1.),x=1.-k,x3=x*x*x;
      vec2 off=-n*(x3*x3*16.+x*7.)*D*a;
      vec3 g=textureLod(T,(p+off)/R,mix(1.3,3.1,smoothstep(.05,.6,k))+log2(max(D,1.))).rgb;
      g=mix(g,cIn,mix(.5,mix(.76,.74,day),smoothstep(0.,.7,k)));
      // the edge catches a little light from above, no more than the site's cards do
      vec2 l=normalize(vec2(-.55+L.x*.9,.83+L.y*.5)); float to=dot(n,l),lip=smoothstep(1.7*D,.2*D,abs(d+1.*D));
      g+=cHi*lip*(.05+.13*pow(max(to,0.),2.))*mix(1.,1.6,day);
      c=mix(c,g,smoothstep(.75,-.75,d)*a);
    }
    o=vec4(c+(fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453)-.5)/200.,1.);
  }`;

  /* rx ry rz | x y z | amp strength speed | visible ellipse: cx cy rx ry.
     All inner pages share one picture, so the ground under you never swings as you move around. */
  const wide = {
    welcome: [-.84, .1, .2, -.7, .34, 0, 1.1, 1, 1, .3, .56, .74, .84],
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
  const hero = $('.welcome-hero');
  const aim = () => {
    // On the welcome screen the sheet belongs to its first part and leaves with it, so the glass can never slip off its words.
    const long = scene === 'welcome' && hero?.offsetHeight; canvas.classList.toggle('long', !!long);
    if (long) canvas.style.setProperty('--long', Math.round(hero.getBoundingClientRect().bottom + scrollY + (small() ? 120 : 60)) + 'px');
    const p = (small() ? phone : wide)[sceneOf(name)], view = canvas.getBoundingClientRect();
    const head = name === 'welcome' ? $('.welcome-intro') : name === 'quiz' ? $('#quizRunnerView header') : name === 'auth' ? null : $(`#view-${name}>.step-welcome>div,#view-${name}>div:first-child:not(.surface-card),#view-${name}>.surface-card:first-child>:is(div,h1):not(.shrink-0),#view-${name}>section>div:first-child`);
    const r = head?.getBoundingClientRect();
    const q = r?.width && view.height ? [(r.left + r.width / 2 - view.left) / view.width, 1 - (r.top + r.height / 2 - view.top) / view.height, r.width / 2 / view.width, r.height / 2 / view.height] : pose ? pose.slice(13) : [.8, 1.6, .1, .1];
    goal = [...p, ...q];
  };

  /* The panes of glass: where they are, and how far each has formed. */
  let lens = null, panes = [], litAt = 0, acting = 0, act = 0;
  const film = {};
  const locate = () => {
    if (scene !== 'welcome' || !route?.offsetWidth || !W) { panes = []; return; }
    const c = canvas.getBoundingClientRect(), k = W / c.width;
    panes = $$('li,.drill', route).map(e => { const r = e.getBoundingClientRect(); return { o: +getComputedStyle(e).getPropertyValue('--o') || 0, b: [(r.left + r.width / 2 - c.left) * k, H - (r.top + r.height / 2 - c.top) * k, r.width / 2 * k, r.height / 2 * k] }; });
  };
  const light = () => {   // the panes form one after another; if the canvas cannot draw them, the browser frosts them
    if (!route || litAt || scene !== 'welcome') return;
    litAt = performance.now(); route.classList.toggle('liquid', !!lens); route.classList.remove('waiting'); route.classList.add('lit');
  };
  const formed = (o, now) => { const x = Math.max(0, Math.min(1, (now - litAt - o * 170) / 1100)); return litAt ? x * x * (3 - 2 * x) : 0; };
  const perform = on => { clearInterval(acting); acting = on && acts.length && !still.matches ? setInterval(() => { if (litAt && performance.now() - litAt > 2600 && !document.hidden && scrollY < innerHeight * .8) acts[act++ % acts.length](); }, 1700) : 0; };

  const program = (vs, fs, names, then) => {
    const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; }, p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    // Let the graphics driver compile on its own thread while the page stays responsive.
    const side = gl.getExtension('KHR_parallel_shader_compile');
    const ready = () => {
      if (!gl || gl.isContextLost()) return;
      if (side && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) { setTimeout(ready, 40); return; }
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('line sheet', gl.getProgramInfoLog(p)); then(null); return; }
      then(p, Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)])));
    };
    ready();
  };
  const boot = () => {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) { canvas.remove(); light(); return; }
    program(VS, FS, ['t', 'amp', 'M', 'S', 'k', 's', 'R', 'L', 'V', 'Q', 'cBg', 'cLo', 'cHi', 'lLo', 'lHi'], (p, u) => {
      if (!p) { canvas.remove(); gl = null; light(); return; }
      gl.useProgram(p);
      const NX = small() ? 96 : 150, NY = small() ? 38 : 60, pts = new Float32Array((NX + 1) * (NY + 1) * 2), idx = new Uint16Array(NX * NY * 6);
      for (let j = 0, i = 0; j <= NY; j++) for (let x = 0; x <= NX; x++) { pts[i++] = x / NX; pts[i++] = j / NY; }
      for (let j = 0, i = 0; j < NY; j++) for (let x = 0; x < NX; x++) { const a = j * (NX + 1) + x, b = a + NX + 1; idx.set([a, a + 1, b, a + 1, b + 1, b], i); i += 6; }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.DEPTH_TEST); gl.uniform2f(u.S, 11, 5.4);
      cells = idx.length; sheet = p; U = u; themeKey = ''; W = 0; pose = null;
      sync();
    });
    if (route) program(LVS, LFS, ['T', 'R', 'L', 'D', 'day', 'B', 'A', 'cBg', 'cIn', 'cHi'], (p, u) => { lens = p && { p, u }; themeKey = ''; if (litAt) route.classList.toggle('liquid', !!p); sync(); light(); wake(); });
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); U = lens = null; film.w = 0; route?.classList.remove('liquid'); });
  canvas.addEventListener('webglcontextrestored', boot);

  const probe = document.createElement('i'); probe.hidden = true;
  const rgb = v => { probe.style.color = `var(${v})`; const m = getComputedStyle(probe).color; const n = m.match(/[\d.]+/g).map(Number); return m.startsWith('color') ? n.slice(0, 3) : n.slice(0, 3).map(c => c / 255); };
  const paint = () => {
    const key = html.classList.contains('dark') + html.style.getPropertyValue('--wave-bright') + html.hasAttribute('data-reference-palette');
    if (key === themeKey) return false;
    themeKey = key; bg = rgb('--bg0'); gl.useProgram(sheet);
    for (const [u, v] of [['cBg', '--bg0'], ['cLo', '--sheet-lo'], ['cHi', '--sheet-hi'], ['lLo', '--line-lo'], ['lHi', '--line-hi']]) gl.uniform3fv(U[u], rgb(v));
    if (lens) {
      const day = !html.classList.contains('dark'), pan = rgb('--pan'), hi = rgb('--sheet-hi'), body = day ? [1, 1, 1] : pan.map((c, i) => c * .86 + hi[i] * .14);
      gl.useProgram(lens.p); gl.uniform3fv(lens.u.cBg, bg); gl.uniform3fv(lens.u.cIn, body); gl.uniform3fv(lens.u.cHi, day ? [1, 1, 1] : [.93, .95, 1]); gl.uniform1f(lens.u.day, day ? 1 : 0);
    }
    return true;
  };
  const resize = () => {
    const d = Math.min(devicePixelRatio || 1, quality), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h || (w === W && h === H)) return;
    W = canvas.width = w; H = canvas.height = h; gl.viewport(0, 0, w, h); locate();
  };

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) o[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i]; return o; };
  const rot = (ax, v) => { const c = Math.cos(v), s = Math.sin(v); return ax === 0 ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : ax === 1 ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const render = () => {
    const [rx, ry, rz, x, y, z, amp, k, , cx, cy, vx, vy, qx, qy, qw, qh] = pose, f = 1 / Math.tan(.36), glass = lens && panes.length;
    const P = [f * H / W, 0, 0, 0, 0, f, 0, 0, 0, 0, -1.02, -1, 0, 0, -.202, 0], T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z - 6.4, 1];
    if (glass && (film.w !== W || film.h !== H)) {   // the sheet is drawn here first, so the panes can bend it
      gl.deleteTexture(film.t || null); gl.deleteRenderbuffer(film.d || null); gl.deleteFramebuffer(film.f || null);
      film.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, film.t); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, W, H);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      film.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, film.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, W, H);
      film.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, film.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, film.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, film.d);
      film.w = W; film.h = H;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, glass ? film.f : null); gl.useProgram(sheet); gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(U.M, false, mul(P, mul(T, mul(rot(0, rx), mul(rot(1, ry), rot(2, rz))))));
    gl.uniform1f(U.t, time); gl.uniform1f(U.amp, amp); gl.uniform1f(U.k, k); gl.uniform2f(U.R, W, H); gl.uniform1f(U.s, -.6 + 3.4 * pass * pass * (3 - 2 * pass)); gl.uniform2f(U.L, ptr.x * 1.5, -ptr.y * 1.2); gl.uniform4f(U.V, cx, cy, vx, vy); gl.uniform4f(U.Q, qx, qy, qw, qh);
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, cells, gl.UNSIGNED_SHORT, 0);
    if (glass) {
      const u = lens.u, now = performance.now();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.useProgram(lens.p); gl.bindTexture(gl.TEXTURE_2D, film.t); gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(u.T, 0); gl.uniform2f(u.R, W, H); gl.uniform1f(u.D, W / canvas.clientWidth); gl.uniform2f(u.L, ptr.x, -ptr.y);
      gl.uniform4fv(u.B, panes.flatMap(p => p.b)); gl.uniform1fv(u.A, panes.map(p => still.matches || frozen ? 1 : formed(p.o, now)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (canvas.style.visibility) canvas.style.visibility = '';
  };
  const frame = now => {
    raf = 0;
    const flow = scene === 'welcome';
    if (!U || canvas.hidden || document.hidden || (flow && scrollY > canvas.clientHeight)) { last = 0; return; }
    const raw = last ? now - last : 16;
    if (last && raw < (small() ? 30 : 14)) { raf = requestAnimationFrame(frame); return; }   // phones draw half as often
    last = now;
    const dt = Math.min(raw, 60) / 1000, e = 1 - Math.exp(-dt * 3.4), pe = 1 - Math.exp(-dt * 3);
    resize();
    if (still.matches || frozen) { pose = [...goal]; pass = 1; render(); last = 0; return; }
    // A device that cannot keep up gets a softer sheet, then a still one.
    slow = raw > 55 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 24) { slow = 0; html.classList.add('lite'); if (quality > .8) quality = .75; else frozen = true; }
    let far = 0;
    pose = pose.map((v, i) => { const d = goal[i] - v; far = Math.max(far, Math.abs(d)); return v + d * e; });
    ptr.x += (ptr.tx - ptr.x) * pe; ptr.y += (ptr.ty - ptr.y) * pe;
    pass = Math.min(1, pass + dt / (flow ? 3.6 : 2));
    if (flow) { time += dt * .4; idle = pass < 1 ? 0 : idle + dt; if (idle > 5) pass = 0; }   // it flows slowly, and now and then a light reads across it
    render();
    if (flow || pass < 1 || far > .004) raf = requestAnimationFrame(frame); else last = 0;
  };
  const wake = () => { if (U && !raf && !document.hidden) raf = requestAnimationFrame(frame); };

  let asked = false, shown = false;
  function sync(at) {
    const next = screenName();
    if (next !== 'loading' && !asked) { asked = true; document.body.prepend(canvas); document.body.append(probe); (window.requestIdleCallback || (f => setTimeout(f, 200)))(boot, { timeout: 700 }); setTimeout(light, 2200); }
    if (!shown && $('#mainApp') && !$('#mainApp').classList.contains('hidden')) { shown = true; html.classList.add('fresh'); setTimeout(() => html.classList.remove('fresh'), 2600); }
    if (next === 'quiz') { if ($('#quizRunnerView') !== desked) { deskWatch.disconnect(); desked = $('#quizRunnerView'); deskWatch.observe(desked, { subtree: true, attributes: true, attributeFilter: ['data-question'] }); } if (name !== 'quiz') { shownQ = null; now = {}; drawn(); } }
    const off = html.hasAttribute('data-identity');
    if (off !== canvas.hidden || off === html.classList.contains('look')) { canvas.hidden = off; html.classList.toggle('look', !off); off ? repin() : unpin(); }
    if (next !== name) perform(next === 'welcome' && !off);
    if (!U || off) { name = next; scene = sceneOf(next); return; }
    const fresh = paint();
    if (next !== name || !pose) {
      const was = pose ? scene : ''; name = next; scene = sceneOf(next); aim(); resize(); locate();
      if (!was) { pose = goal.map((v, i) => i === 7 ? 0 : v); pass = 0; }                                // the sheet comes up out of the dark
      else if (at === true || scene === 'welcome') { pose = [...goal]; if (was !== scene && scene !== 'quiz') pass = 0; render(); }   // it changes together with the page that melts
      else if (was === scene) { pose = [...goal]; render(); last = 0; return; }                          // the ground never moves from page to page
      wake();
    } else if (fresh) { render(); wake(); }
  }

  const watch = new MutationObserver(sync);
  for (const s of ['#platformLoading', '#onboardingScreen', '#welcomeStep', '#mainApp']) if ($(s)) watch.observe($(s), { attributes: true, attributeFilter: ['class', 'hidden'] });
  watch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  watch.observe(html, { attributes: true, attributeFilter: ['class', 'style', 'data-identity', 'data-reference-palette'] });
  const refit = () => { if (U && name) { aim(); resize(); locate(); if (scene !== 'welcome') pose = [...goal]; wake(); } };
  addEventListener('resize', refit, { passive: true }); addEventListener('scroll', () => { if (scene === 'welcome' && scrollY < canvas.clientHeight) wake(); }, { passive: true });
  if (hero) new ResizeObserver(refit).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  // On the welcome screen the light leans towards the pointer. Behind the pages nothing answers it.
  if (fine.matches) addEventListener('pointermove', e => { if (scene === 'welcome') { ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; } }, { passive: true });

  sync();
})();

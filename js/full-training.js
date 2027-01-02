/* The full training of a section: one quiz over all of its points, to the student's own measure. And the memory of what was asked, so that every
   new quiz brings questions the student has not met; when none is left, those that were asked longest ago come back first. */

/* ---------- what was asked ---------- */
// Six signs stand for a question, the latest at the end. The same question in two models is one, as in the quizzes.
const ASKED_MOST = 5000, askedSigns = new Map();
function askedSign(q) {
  const key = quizQuestionKey(q);
  let sign = askedSigns.get(key);
  if (!sign) {
    let h = 2166136261, g = 5381;
    for (let i = 0; i < key.length; i++) { h = Math.imul(h ^ key.charCodeAt(i), 16777619); g = Math.imul(g, 33) + key.charCodeAt(i) | 0; }
    sign = ((h >>> 0) * 1024 + ((g >>> 0) & 1023)).toString(36).padStart(9, '0').slice(-6);
    askedSigns.set(key, sign);
  }
  return sign;
}
const askedList = () => /^(?:[0-9a-z]{6})*$/.test(state.asked || '') ? (state.asked || '').match(/.{6}/g) || [] : [];
function noteAsked(q) {
  const sign = askedSign(q), list = askedList().filter(other => other !== sign);
  state.asked = [...list, sign].slice(-ASKED_MOST).join('');
}
// What was finished before the memory began: whole models, rules, parts of a skill, passages and recordings.
function askedBefore() {
  const signs = new Set(), add = questions => { for (const q of questions || []) signs.add(askedSign(q)); }, models = new Set(state.completedHassaniModels || []), done = new Set(state.completedQuizzes || []);
  for (const model of Object.values(window.HASSANI_MODELS_DATA || {}).flat()) if (models.has(model.id)) add(model.questions);
  for (const from of Object.keys(TRAINING_FROM)) {
    for (const topic of window.GRAMMAR_RULE_BANK || []) if (done.has(ruleKey(topic.id, from))) add(rulePool(topic, from));
    for (const skill of window.READING_SKILL_BANK || []) readingSkillParts(skill, from).forEach((part, i) => { if (done.has(readingPartKey(skill, i, from))) add(part); });
  }
  for (const passage of readingPassageTopics('mix').flatMap(topic => topic.passages)) if (done.has(readingPassageKey(passage))) add(passage.questions);
  for (const id of LISTENING_TRAINING.flatMap(kind => kind.ids)) if (done.has(listeningTrainingKey(id))) add(listeningTrainingQuestions(id));
  for (const saved of Object.values(state.runnerProgress || {})) if (saved?.mockQuestions) add(saved.mockQuestions.filter(q => saved.answers?.[q.id] !== undefined));
  return signs;
}
// -1 for a question the student has not met, and the higher the number the later it was asked.
function askedOrder() {
  const at = new Map(askedList().map((sign, i) => [sign, i + 1])), before = askedBefore();
  return q => { const sign = askedSign(q); return at.get(sign) ?? (before.has(sign) ? 0 : -1); };
}
const newFirst = (questions, asked = askedOrder()) => pickRandomSample(questions, questions.length).map(q => [asked(q), q]).sort((a, b) => a[0] - b[0]).map(([, q]) => q);
const passageOf = q => `${q.modelId || ''}::${q.passageId || q.pieceName || q.passage || q.id}`;
function byPassage(questions) {
  const groups = new Map();
  for (const q of questions) groups.set(passageOf(q), [...(groups.get(passageOf(q)) || []), q]);
  return [...groups.values()];
}
// The platform's part of an exam: first the passages kept for the simulator, then others the student has not met, then all.
function examReading(questions, count) {
  const asked = askedOrder(), unmet = byPassage(questions).filter(group => group.every(q => asked(q) < 0));
  for (const list of [unmet.filter(group => group[0].only === 'exam').flat(), unmet.flat()]) { const chosen = selectMockReading(list, count); if (chosen.length === count) return chosen; }
  return selectMockReading(questions, count);
}

/* ---------- the four sections ---------- */
const FULL_TRAINING = {
  words: { name: 'مترادفات ستيب', all: 'كل المجموعات', least: 20, most: 100, each: 20, start: 40 },
  reading: { name: 'القراءة', all: 'كل أنواع الأسئلة', least: 20, most: 60, each: 90, start: 20, from: TRAINING_FROM },
  grammar: { name: 'القرامر', all: 'كل القواعد', least: 25, most: 100, each: 60, start: 50, from: TRAINING_FROM },
  listening: { name: 'الاستماع', all: 'المحادثات والمحاضرات والإعلانات', least: 10, most: 30, each: 90, start: 10, from: { all: 'مقاطع المنصة', silent: 'النماذج، بدون صوت' } }
};
const fullKey = section => `${section === 'listening' ? 'listening-training' : 'full-training'}:full-${section}`;
function fullSetup(section) {
  const plan = FULL_TRAINING[section], kept = state.fullTraining?.[section] || {}, n = Math.round(Number(kept.count) / 5) * 5;
  return { count: n ? Math.max(plan.least, Math.min(plan.most, n)) : plan.start, late: Boolean(kept.late), timed: Boolean(kept.timed), from: plan.from ? Object.hasOwn(plan.from, kept.from || '') ? kept.from : section === 'listening' ? 'all' : 'mix' : '' };
}
const keepFull = (section, change) => { state.fullTraining = { ...state.fullTraining, [section]: { ...fullSetup(section), ...change } }; saveState(); };
const readingKindOf = () => {
  const known = new Map((window.READING_SKILL_BANK || []).flatMap(skill => skill.questions.map(q => [`${q.modelId || ''}::${q.id}`, skill.id])));
  return q => known.get(`${q.modelId || ''}::${q.id}`) || READING_KINDS.find(([, words]) => words.test(q.prompt))?.[0] || 'information';
};
// All the questions of a section, and the point that each of them trains.
function fullPool(section, from, every = false) {   // every: also the twins of a question, for a quiz that goes on
  if (section === 'words') return { questions: wordQuestions(WORDS), point: q => String(WORD_BY_KEY.get(q.synonym).group) };
  if (section === 'grammar') {
    const of = new Map(), questions = [];
    for (const topic of window.GRAMMAR_RULE_BANK || []) for (const q of every ? [...rulePool(topic, 'models'), ...rulePool(topic, 'own')] : rulePool(topic, from)) if (!of.has(`${q.modelId || ''}::${q.id}`)) { of.set(`${q.modelId || ''}::${q.id}`, topic.id); questions.push(q); }
    return { questions: every ? questions : uniqueQuizQuestions(questions), point: q => of.get(`${q.modelId || ''}::${q.id}`) };
  }
  if (section === 'reading') { const questions = readingPassageTopics(every ? 'mix' : from).flatMap(topic => topic.passages).flatMap(passage => passage.questions).filter(hasMockReadingPassage); return { questions: every ? questions : uniqueQuizQuestions(questions), point: readingKindOf() }; }
  if (from === 'silent') return { questions: uniqueQuizQuestions([...silentListening('frequent'), ...silentListening('basic')]), point: () => '' };
  const kinds = new Map(LISTENING_TRAINING.flatMap(kind => kind.ids.map(id => ['listen-' + id, kind.id])));
  return { questions: LISTENING_TRAINING.flatMap(kind => kind.ids).flatMap(listeningTrainingQuestions), point: q => kinds.get(q.passageId) };
}
function pointNames(section) {
  if (section === 'words') return new Map(WORD_GROUPS.map(group => [String(group), `المجموعة ${group}`]));
  if (section === 'grammar') return new Map((window.GRAMMAR_RULE_BANK || []).map(topic => [topic.id, topic.title]));
  if (section === 'reading') return new Map((window.READING_SKILL_BANK || []).map(skill => [skill.id, skill.title]));
  return new Map(LISTENING_TRAINING.map(kind => [kind.id, kind.title]));
}
// Whole passages or recordings with exactly so many questions. Every turn starts with those that bring the points still missing, and the set that covers most of them is taken.
function wholePieces(questions, point, count, asked) {
  const groups = pickRandomSample(byPassage(questions), questions.length).map(group => [Math.max(...group.map(asked)), group]).sort((a, b) => a[0] - b[0]), unmet = groups.filter(([at]) => at < 0).length;
  const spread = list => { const n = {}; for (const q of list) n[point(q)] = (n[point(q)] || 0) + 1; return Object.values(n).reduce((sum, k) => sum + Math.min(k, 1) * 100 + Math.min(k, count / 8), 0); };
  for (let few = Math.max(1, unmet); few <= groups.length; few++) {
    const open = groups.slice(0, few).map(([, group]) => group), list = open.flat();
    if (list.length < count || !selectMockReading(list, count).length) continue;
    let best = [], most = -1;
    for (let turn = 0; turn < 30; turn++) {
      const missing = new Set(list.map(point)), set = [], brings = group => new Set(group.map(point).filter(at => missing.has(at))).size;
      let rest = pickRandomSample(open, open.length);
      while (missing.size) {
        const next = rest.filter(group => set.length + group.length <= count).slice(0, 60).reduce((top, group) => brings(group) > (top ? brings(top) : 0) ? group : top, null);
        if (!next) break;
        set.push(...next); next.forEach(q => missing.delete(point(q))); rest = rest.filter(group => group !== next);
      }
      const more = set.length < count ? selectMockReading(rest.flat(), count - set.length) : [];
      const whole = set.length + more.length === count ? [...set, ...more] : selectMockReading(list, count), value = spread(whole);
      if (value > most) { best = whole; most = value; }
    }
    if (best.length) return byPassage(best).flat();
  }
  return [];
}
// One question of every point before a second of any, the ones not met first.
function acrossPoints(questions, point, count, asked) {
  const points = new Map();
  for (const q of newFirst(questions, asked)) points.set(point(q), [...(points.get(point(q)) || []), q]);
  const order = pickRandomSample([...points.values()], points.size), picked = [];
  for (let turn = 0; picked.length < count && order.some(list => list[turn]); turn++) picked.push(...order.map(list => list[turn]).filter(Boolean));
  return pickRandomSample(picked.slice(0, count), count);
}
function fullQuestions(section, { from, count }) {
  const { questions, point } = fullPool(section, from), asked = askedOrder();
  return section === 'reading' || section === 'listening' && from === 'all' ? wholePieces(questions, point, count, asked) : acrossPoints(questions, point, Math.min(count, questions.length), asked);
}

/* ---------- the card and the window of its settings ---------- */
const savedFull = section => { const saved = getSavedRunnerProgress(fullKey(section)); return saved && !saved.completed && Number(saved.answeredCount) > 0 ? saved : null; };
function fullTrainingCard(section) {
  const saved = savedFull(section);
  return `<article class="surface-card full-training"><div><h2>تدريب شامل</h2><p>${saved ? `أجبت عن ${Number(saved.answeredCount) || 0} من ${Number(saved.total) || 0}` : `اختبار واحد يشمل ${FULL_TRAINING[section].all}، بأسئلة جديدة عليك في كل مرة.`}</p></div>
    <button type="button" class="accent-btn" onclick="openFullTraining('${section}')" aria-label="${saved ? 'أكمل' : 'ابدأ'} التدريب الشامل">${saved ? 'أكمل' : 'ابدأ'}</button></article>`;
}
function startFull(section, saved) {
  const setup = fullSetup(section), { name, each } = FULL_TRAINING[section], from = saved && section === 'listening' ? saved.mode === 'listening_training' ? 'all' : 'silent' : setup.from;
  const config = { mode: section === 'listening' && from === 'all' ? 'listening_training' : 'full_training', kind: 'full', section, sectionLabel: name, title: 'تدريب شامل: ' + name, progressKey: fullKey(section) };
  if (saved) {
    const keys = new Set(saved.questionOrder || []), questions = fullPool(section, from, true).questions.filter(q => keys.has(`${q.modelId || ''}::${q.id}`));
    startRunner({ ...config, questions, limitSeconds: saved.limitSeconds || 0, resumeSession: saved });
    return true;
  }
  const questions = fullQuestions(section, setup);
  if (!questions.length) { showToast('لا تكفي الأسئلة لهذا العدد. قلّل العدد أو غيّر مصدرها.'); return false; }
  const fresh = { ...config, questions, late: setup.late, limitSeconds: setup.timed ? questions.length * each : 0,
    ...(section === 'words' ? { choiceOrders: Object.fromEntries(questions.map(q => [`::${q.id}`, pickRandomSample([0, 1, 2, 3], 4)])) } : {}) };
  const go = way => { clearRunnerProgress(config.progressKey); startRunner({ ...fresh, way }); };
  if (gameOffer(fresh)) askQuizWay(fresh, go); else go('quiz');
  return true;
}
function openFullTraining(section) {
  const plan = FULL_TRAINING[section];
  if (!plan) return;
  const asked = askedOrder(), unmet = {}, saved = savedFull(section);
  const left = from => unmet[from] ??= fullPool(section, from).questions.filter(q => asked(q) < 0).length;
  const row = (key, title, choices, now) => `<h3>${title}</h3><div class="exam-pair${choices.length === 3 ? ' is-three' : ''}">${choices.map(([value, label]) => `<button type="button" class="${now === value ? 'accent-btn' : 'subtle-box'}" data-set="${key}" data-value="${value}" aria-pressed="${now === value}">${label}</button>`).join('')}</div>`;
  const body = () => {
    const setup = fullSetup(section), { count, from, late, timed } = setup, fresh = left(from);
    return `${saved ? `<div class="exam-door"><button type="button" class="elevated-box" data-go="on">أكمل محاولتك السابقة (${Number(saved.answeredCount) || 0} من ${Number(saved.total) || 0})</button></div>` : ''}
      <h3>عدد الأسئلة</h3><div class="exam-count"><span>يشمل ${plan.all}</span><button type="button" class="elevated-box" data-by="-5" aria-label="أقل"${count > plan.least ? '' : ' disabled'}>−</button><b>${count}</b><button type="button" class="elevated-box" data-by="5" aria-label="أكثر"${count < plan.most ? '' : ' disabled'}>+</button></div>
      ${plan.from ? row('from', 'مصدر الأسئلة', Object.entries(plan.from), from) : ''}
      ${row('late', 'التصحيح', [[false, 'بعد كل سؤال'], [true, 'في النهاية']], late)}
      ${row('timed', 'الوقت', [[true, 'بوقت'], [false, 'بدون وقت']], timed)}
      <p class="exam-total">${arabicCount(count, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')}${timed ? '، ' + examTime(count * plan.each) : '، بدون وقت'}</p>
      <p class="full-fresh">${fresh ? `بقي لك ${arabicCount(fresh, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')} ما مرّت عليك، وتأتيك أولًا.` : 'مرّت عليك كل أسئلة هذا المصدر، فيأتيك أقدمها أولًا.'}</p>
      <div class="exam-door"><button type="button" class="accent-btn" data-go="new">بدء الاختبار</button></div>`;
  };
  planSheet('تدريب شامل: ' + plan.name, body(), (button, close, box) => {
    const { by, set, value, go } = button.dataset;
    if (go) { if (go === 'on') { startFull(section, saved); return; } return !startFull(section); }
    if (by) keepFull(section, { count: Math.max(plan.least, Math.min(plan.most, fullSetup(section).count + Number(by))) });
    else keepFull(section, { [set]: set === 'from' ? value : value === 'true' });
    const top = box.scrollTop;
    box.querySelector('.plan-sheet-body').innerHTML = body();
    box.scrollTop = top;
    const same = box.querySelector(by ? `[data-by="${by}"]` : `[data-set="${set}"][data-value="${value}"]`);
    (same?.disabled ? box.querySelector('[data-by]:not([disabled])') : same)?.focus({ preventScroll: true });
    return true;
  });
}
// From the home page a full training that was left goes on at once.
function continueFullTraining(section) { const saved = savedFull(section); openTrainingTab(section); if (saved) startFull(section, saved); else openFullTraining(section); }

/* ---------- after it: the points to go back to ---------- */
const POINT_GO = { grammar: id => TAB_STEPS.openRule(id), words: id => TAB_STEPS.openWordGroup(id), reading: id => { openTrainingTab('reading'); openReadingSkill(id); } };
function fullTrainingPoints(session) {
  if (session?.kind !== 'full') return '';
  const { section } = session, { point } = fullPool(section, section === 'listening' && session.mode !== 'listening_training' ? 'silent' : 'all', true), names = pointNames(section), points = new Map();
  for (const q of session.questions) { const at = point(q), row = points.get(at) || { right: 0, all: 0 }; row.all++; if (session.answers?.[q.id] === q.correctIndex) row.right++; points.set(at, row); }
  const weak = [...points].filter(([id, row]) => names.has(id) && row.right < row.all).sort((a, b) => a[1].right / a[1].all - b[1].right / b[1].all).slice(0, 6);
  return weak.length ? `<h4>نقاط تحتاج مراجعة</h4><ul>${weak.map(([id, { right, all }]) => `<li><span>${escapeHtml(names.get(id))}</span><small>${right} من ${all}</small>${POINT_GO[section] ? `<button type="button" class="elevated-box" data-point="${escapeHtml(id)}" aria-label="تدرّب على ${escapeHtml(names.get(id))}">تدرّب</button>` : ''}</li>`).join('')}</ul>` : '';
}
function showFullPoints(session, place) {
  document.getElementById('reportPoints')?.remove();
  const html = fullTrainingPoints(session);
  if (!html || !place) return;
  const box = document.createElement('div');
  box.id = 'reportPoints'; box.innerHTML = html;
  place.insertAdjacentElement('afterend', box);
  for (const button of box.querySelectorAll('[data-point]')) button.onclick = () => { if (runnerSession) void saveAndExitReadingQuiz(); document.getElementById('quizReportModal')?.classList.add('hidden'); POINT_GO[session.section](button.dataset.point); };
}

/* ---------- the synonyms in the plan that is in use ---------- */
const WORD_PACES = { 1: 'مجموعة كل يوم', 2: 'مجموعة كل يومين', 0.5: 'مجموعتان كل يوم' };
const isWordsItem = item => /^task:words:/.test(item.ref) || /^text:مترادفات ستيب:/.test(item.ref);
const planTakesWords = () => { const plan = state.customPlan; return Boolean(plan?.active && plan.days > 0 && planDayNow(plan) <= plan.days); };
const planHasWords = () => planToDays(state.customPlan).some(items => items.some(isWordsItem));
// A group is learnt on one day and seen again on the next, as a word settles on its second day; then all come once more, one a day.
function layWords(plan, { pace, from }) {
  const days = planToDays(plan).map(items => items.filter(item => !isWordsItem(item) || item.done)), open = days.map((_, i) => i).filter(i => i >= from - 1 && !isRestDay(plan, i + 1));
  const put = (at, group) => { const day = open[at], ref = 'task:words:' + group; if (day === undefined) return false; if (!days[day].some(item => item.ref === ref)) days[day].unshift({ ref, done: false }); return true; };
  let learnt = 0, last = 0;
  WORD_GROUPS.forEach((group, i) => { const at = Math.floor(i * pace); put(at + 1, group); if (put(at, group)) { learnt++; last = at; } });
  WORD_GROUPS.forEach((group, i) => put(last + 3 + i, group));
  return { days, learnt, end: open[last] + 1 };
}
function openWordsInPlan() {
  if (!planTakesWords()) return;
  const plan = state.customPlan, first = planDayToday(plan), had = planHasWords(), setup = { pace: 1, from: first };
  const dayName = day => plan.startDate ? `اليوم ${day}، ${new Date(dayAfter(plan.startDate, day - 1) + 'T12:00').toLocaleDateString(window.stepLang?.now === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })}` : `اليوم ${day}`;
  const body = () => {
    const { learnt, end } = layWords(plan, setup);
    return `<p>مهام خطتك تبقى كما هي، وتُضاف لها المجموعات العشر. كل مجموعة تتكرر في اليوم التالي حتى تثبت كلماتها.</p>
      <h3>كم تحفظ؟</h3><div class="plan-paces">${Object.entries(WORD_PACES).sort((a, b) => a[0] - b[0]).map(([value, label]) => `<button type="button" class="${setup.pace === Number(value) ? 'accent-btn' : 'subtle-box'}" data-pace="${value}" aria-pressed="${setup.pace === Number(value)}">${label}</button>`).join('')}</div>
      <label class="plan-field"><span>تبدأ من</span><select class="subtle-box" data-start>${Array.from({ length: plan.days - first + 1 }, (_, i) => first + i).map(day => `<option value="${day}"${setup.from === day ? ' selected' : ''}>${dayName(day)}</option>`).join('')}</select></label>
      <p class="exam-total">${learnt === WORD_GROUPS.length ? `تنتهي من حفظها في اليوم ${end}` : `تكفي أيام خطتك ${arabicCount(learnt, 'مجموعة واحدة', 'مجموعتين', 'مجموعات', 'مجموعة')} من ${WORD_GROUPS.length}`}</p>
      <div class="exam-door"><button type="button" class="accent-btn" data-go="add"${learnt ? '' : ' disabled'}>${had ? 'اعتمد التوزيع الجديد' : 'أضفها لخطتي'}</button></div>`;
  };
  const sheet = planSheet('المترادفات في خطتي', body(), (button, close, box) => {
    if (button.dataset.pace) { setup.pace = Number(button.dataset.pace); box.querySelector('.plan-sheet-body').innerHTML = body(); box.querySelector(`[data-pace="${button.dataset.pace}"]`)?.focus({ preventScroll: true }); return true; }
    if (!button.dataset.go) return true;
    state.customPlan = { ...state.customPlan, ...daysToPlan(layWords(state.customPlan, setup).days) };
    saveState(); renderAll();
    showToast('أُضيفت المترادفات إلى خطتك.');
  });
  sheet.addEventListener('change', event => { if (!event.target.matches('[data-start]')) return; setup.from = Number(event.target.value); sheet.querySelector('.plan-sheet-body').innerHTML = body(); sheet.querySelector('[data-start]')?.focus({ preventScroll: true }); });
}

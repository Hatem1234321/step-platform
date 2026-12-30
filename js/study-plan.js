/* The plan belongs to the student: they choose what to study, when, and how it is shared out over the days. The platform only does the sharing.
   It adds nothing of its own, moves nothing by itself, and saves nothing before the student accepts it. Studying without a plan is a choice of equal worth. */

/* ---------- days ---------- */
const PLAN_MOST_DAYS = 90;
const dayUtc = iso => { const [y, m, d] = String(iso).split('-').map(Number); return Date.UTC(y, m - 1, d); };
const dayAfter = (iso, n) => new Date(dayUtc(iso) + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((dayUtc(to) - dayUtc(from)) / 864e5);
const weekdayOf = iso => new Date(dayUtc(iso)).getUTCDay();
const isDay = value => /^\d{4}-\d\d-\d\d$/.test(value || '') && !Number.isNaN(dayUtc(value));
const planLocale = () => window.stepLang?.now === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn';
const planDate = (iso, long = true) => new Intl.DateTimeFormat(planLocale(), { timeZone: 'UTC', weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short' }).format(dayUtc(iso)).replace('،', '');
// Which day of the plan it is: 0 and less before it starts, more than its days after it ends.
const planDayNow = (plan = state.customPlan) => plan?.startDate ? 1 - calcDaysRemaining(plan.startDate) : 1;
const planDayToday = (plan = state.customPlan) => Math.max(1, Math.min(plan?.days || 1, planDayNow(plan)));
const isRestDay = (plan, day) => Boolean(plan?.startDate && plan.restDays?.includes(weekdayOf(dayAfter(plan.startDate, day - 1))));
const minutesText = (minutes, step = 5) => {
  const m = Math.max(step, Math.round(minutes / step) * step), hours = Math.floor(m / 60), rest = m % 60;
  const part = arabicCount(rest, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة');
  return !hours ? part : hours === 1 && !rest ? 'ساعة واحدة' : arabicCount(hours, 'ساعة', 'ساعتان', 'ساعات', 'ساعة') + (rest ? ' و' + part : '');
};
const inWords = text => window.stepI18n?.t(text) ?? text;   // what stands in a field is not translated on the page
const tasksText = (n, two = 'مهمتان') => arabicCount(n, 'مهمة واحدة', two, 'مهام', 'مهمة');

/* ---------- only what is understood is taken from a saved state or from somebody's code ---------- */
const plainList = list => Array.isArray(list) ? [...new Set(list.filter(id => typeof id === 'string' && /^[\w.:-]{1,80}$/.test(id)))] : [];
function cleanPlanDays(raw) {
  const daySelections = {}, dailyTasks = {};
  for (let day = 1; day <= PLAN_MOST_DAYS; day++) {
    const picked = raw?.daySelections?.[day], tasks = raw?.dailyTasks?.[day];
    if (picked && typeof picked === 'object') {
      const own = { lessonIds: plainList(picked.lessonIds), modelIds: plainList(picked.modelIds), completedLessonIds: plainList(picked.completedLessonIds), completedModelIds: plainList(picked.completedModelIds) };
      if (own.lessonIds.length || own.modelIds.length) daySelections[day] = own;
    }
    const kept = Array.isArray(tasks) ? tasks.filter(task => task && typeof task === 'object' && String(task.text || '').trim()).slice(0, 60)
      .map((task, k) => ({ id: String(task.id || `task-${day}-${k}`).slice(0, 80), text: String(task.text).slice(0, 200), done: Boolean(task.done), ...(planTaskLeads(task.go) ? { go: task.go } : {}) })) : [];
    if (kept.length) dailyTasks[day] = kept;
  }
  return { daySelections, dailyTasks };
}
function cleanPlanDraft(raw) {
  if (!raw || typeof raw !== 'object' || !Object.hasOwn(PLAN_STEPS, raw.step || '') || !isDay(raw.from) || raw.kind !== 'missed' && !isDay(raw.to)) return null;
  const items = list => (Array.isArray(list) ? list : []).filter(item => typeof item?.ref === 'string' && /^(?:lesson|model|task|text):/.test(item.ref)).map(item => ({ ref: item.ref.slice(0, 210), ...(item.done ? { done: true } : {}), ...(item.moved ? { moved: true } : {}), ...(item.id ? { id: String(item.id).slice(0, 80) } : {}) }));
  const days = list => (Array.isArray(list) ? list : []).slice(0, PLAN_MOST_DAYS).map(items), picks = {};
  for (const row of PLAN_ROWS) {
    const pick = raw.picks?.[row.key];
    if (row.times ? Number(pick) > 0 : Array.isArray(pick)) picks[row.key] = row.times ? Math.min(row.times, Math.floor(Number(pick))) : [Math.floor(Number(pick[0])) || 0, Math.floor(Number(pick[1])) || 0];
  }
  const laid = raw.laid ? { days: days(raw.laid.days), pool: items(raw.laid.pool) } : null;
  if (raw.step === 'look' && !laid?.days.length || raw.source === 'code' && raw.step !== 'what' && !Array.isArray(raw.shared)) return null;
  return { step: raw.step, source: ['own', 'ready', 'code', 'empty'].includes(raw.source) ? raw.source : 'own', picks, from: raw.from, to: isDay(raw.to) ? raw.to : raw.from, rest: (Array.isArray(raw.rest) ? raw.rest : []).map(Number).filter(day => day >= 0 && day < 7),
    order: ['mix', 'series', 'hand'].includes(raw.order) ? raw.order : 'mix', use: Math.max(0, Math.floor(Number(raw.use)) || 0), open: planRow(raw.open)?.key || '', title: String(raw.title || '').slice(0, 40),
    ...(raw.kind === 'missed' ? { kind: 'missed', of: String(raw.of || ''), again: Boolean(raw.again) } : {}), ...(laid ? { laid } : {}), ...(Array.isArray(raw.shared) ? { shared: days(raw.shared) } : {}) };
}

/* ---------- what can be studied ---------- */
const lessonMinutes = lesson => String(lesson.duration || '15:00').split(':').map(Number).reduce((sum, part) => sum * 60 + part, 0) / 60;
const PLAN_TASK_GO = {
  'mock-100': () => navigateTo('mocks'), 'mock-50': () => navigateTo('mocks'), mistakes: () => navigateTo('mistakes'), listening: () => openFAQDestination('plan:listening-training'),
  rule: id => TAB_STEPS.openRule(id), listen: id => TAB_STEPS.openListeningTraining(id), words: id => TAB_STEPS.openWordGroup(id)
};
// A plan may come from somebody else's code, so a task leads only to a place of this list.
const planTaskLeads = go => /^(?:mock-100|mock-50|mistakes|listening|(?:rule|listen):[a-z0-9-]+|words:(?:[1-9]|10))$/i.test(go || '');
function openPlanTask(go) { if (planTaskLeads(go)) { const [name, id] = go.split(':'); PLAN_TASK_GO[name](id); } }

const modelsOf = section => (window.HASSANI_MODELS_DATA?.[section] || []).map(model => ({ ref: 'model:' + model.id, n: model.number, minutes: (model.questions?.length || 30) * .8 }));
const frequentOf = section => (window.HASSANI_MODELS_DATA?.frequent || []).filter(model => model.targetSection === section).map(model => ({ ref: 'model:' + model.id, n: model.number, minutes: (model.questions?.length || 30) * .8 }));
const lessonsOf = section => (section === 'quick' ? getQuickFoundationLessons() : getSafeUnits()[section] || []).map((lesson, i) => ({ ref: 'lesson:' + lesson.id, n: i + 1, name: lesson.title, minutes: lessonMinutes(lesson) }));
const PLAN_ROWS = [
  { group: 'النماذج', key: 'm-reading', label: 'نماذج الريدنق', items: () => modelsOf('reading') },
  { group: 'النماذج', key: 'm-grammar', label: 'نماذج القرامر', items: () => modelsOf('grammar') },
  { group: 'النماذج', key: 'm-listening', label: 'نماذج الاستماع', items: () => modelsOf('listening') },
  { group: 'الأكثر تكرارًا', key: 'f-reading', label: 'القطع المكررة', part: true, items: () => frequentOf('reading') },
  { group: 'الأكثر تكرارًا', key: 'f-grammar', label: 'القرامر المكررة', part: true, items: () => frequentOf('grammar') },
  { group: 'الأكثر تكرارًا', key: 'f-listening', label: 'الاستماع المكرر', part: true, items: () => frequentOf('listening') },
  { group: 'الدروس', key: 'l-quick', label: 'التأسيس السريع', items: () => lessonsOf('quick') },
  { group: 'الدروس', key: 'l-grammar', label: 'دروس القرامر', items: () => lessonsOf('grammar') },
  { group: 'الدروس', key: 'l-reading', label: 'دروس القراءة', items: () => lessonsOf('reading') },
  { group: 'الدروس', key: 'l-listening', label: 'دروس الاستماع', items: () => lessonsOf('listening') },
  { group: 'التدريب', key: 't-words', label: 'مترادفات ستيب', items: () => wordGroups().map(n => ({ ref: 'task:words:' + n, n, name: `المجموعة ${n}`, minutes: 20 })) },
  { group: 'التدريب', key: 't-rules', label: 'كويزات القواعد', items: () => (window.GRAMMAR_RULE_BANK || []).filter(rule => rule.questions.length).map((rule, i) => ({ ref: 'task:rule:' + rule.id, n: i + 1, name: rule.title, minutes: rule.questions.length * .6 })) },
  { group: 'التدريب', key: 't-listen', label: 'تدريب الاستماع', items: () => LISTENING_TRAINING.flatMap(kind => kind.ids).filter(id => listeningTrainingQuestions(id).length).map((id, i) => ({ ref: 'task:listen:' + id, n: i + 1, name: listeningTrainingQuestions(id)[0].pieceName.replace(/^Lecture: /, ''), minutes: 7 })) },
  { group: 'التدريب', key: 't-mistakes', label: 'مراجعة بنك الأخطاء', times: 30, items: () => [{ ref: 'task:mistakes', minutes: 10 }] },
  { group: 'المحاكي', key: 'x-100', label: 'المحاكي الأساسي', times: 10, items: () => [{ ref: 'task:mock-100', minutes: 130 }] },
  { group: 'المحاكي', key: 'x-50', label: 'المحاكي الصغير', times: 10, items: () => [{ ref: 'task:mock-50', minutes: 65 }] }
];
const planRow = key => PLAN_ROWS.find(row => row.key === key);
let planItems = null;
function planItemsByRow() {
  if (planItems?.of !== window.HASSANI_MODELS_DATA) {
    planItems = { of: window.HASSANI_MODELS_DATA, rows: new Map(PLAN_ROWS.map(row => [row.key, row.items()])), all: new Map() };
    for (const row of PLAN_ROWS) for (const item of planItems.rows.get(row.key)) planItems.all.set(item.ref, { ...item, row });
  }
  return planItems;
}
// The name of a task as it stands in the plan.
function planItemName(ref) {
  const item = planItemsByRow().all.get(ref);
  if (!item) return { title: ref.startsWith('text:') ? ref.slice(5) : '', group: ref.startsWith('text:') ? 'مهمة منك' : '', minutes: 15 };
  const { row, n, name, minutes } = item;
  if (row.times) return { title: row.label, group: '', minutes };
  if (ref.startsWith('model:')) return { title: `${row.label}، ${row.part ? 'الجزء' : 'نموذج'} ${n}`, group: '', minutes };
  return { title: name, group: row.label, minutes };
}

/* ---------- the plan as days with tasks, and back ---------- */
const planDayItems = (plan, day) => {
  const picked = plan.daySelections?.[day] || {}, tasks = Array.isArray(plan.dailyTasks?.[day]) ? plan.dailyTasks[day].filter(Boolean) : [];
  const done = (kind, id) => (picked[kind] || []).includes(id);
  return [
    ...[...new Set(picked.lessonIds || [])].map(id => ({ ref: 'lesson:' + id, done: done('completedLessonIds', id) || !plan.ownMarks && state.completedLessons.includes(id) })),
    ...[...new Set(picked.modelIds || [])].map(id => ({ ref: 'model:' + id, done: done('completedModelIds', id) || !plan.ownMarks && (state.completedHassaniModels || []).includes(id) })),
    ...tasks.map(task => ({ ref: planTaskLeads(task.go) ? 'task:' + task.go : 'text:' + task.text, done: Boolean(task.done), id: task.id }))
  ].filter(item => !/^(?:lesson|model):/.test(item.ref) || planItemsByRow().all.has(item.ref));
};
const planToDays = plan => Array.from({ length: plan.days }, (_, i) => planDayItems(plan, i + 1));
function daysToPlan(days) {
  const daySelections = {}, dailyTasks = {};
  days.forEach((items, i) => {
    const day = i + 1, of = kind => items.filter(item => item.ref.startsWith(kind + ':')), ids = list => [...new Set(list.map(item => item.ref.slice(item.ref.indexOf(':') + 1)))];
    const lessons = of('lesson'), models = of('model'), tasks = items.filter(item => /^(?:task|text):/.test(item.ref));
    if (lessons.length || models.length) daySelections[day] = { lessonIds: ids(lessons), modelIds: ids(models), completedLessonIds: ids(lessons.filter(item => item.done)), completedModelIds: ids(models.filter(item => item.done)) };
    if (tasks.length) dailyTasks[day] = tasks.map((item, k) => ({ id: item.id || `task-${day}-${k}-${Math.random().toString(36).slice(2, 7)}`, text: planItemName(item.ref).title, done: Boolean(item.done), ...(item.ref.startsWith('task:') ? { go: item.ref.slice(5) } : {}) }));
  });
  return { daySelections, dailyTasks };
}
const planRepeats = item => /^(?:lesson|model):/.test(item.ref);   // the same lesson or model stands once in a day

/* Shares the tasks out in their order: every day takes about the same time, and no day stays empty between two others. */
function shareOut(groups, count, order) {
  const list = order === 'mix' ? groups.flatMap(group => group.map((ref, i) => ({ ref, at: (i + .5) / group.length }))).sort((a, b) => a.at - b.at).map(item => item.ref) : groups.flat();
  const weight = list.map(ref => planItemName(ref).minutes), days = Array.from({ length: count }, () => []);
  let next = 0, left = weight.reduce((sum, m) => sum + m, 0);
  for (let day = 0; day < count && next < list.length; day++) {
    const after = count - day - 1, share = left / (after + 1);
    let full = 0;
    while (next < list.length && (day === count - 1 || !full || list.length - next > after && full + weight[next] / 2 <= share)) {
      if (days[day].includes(list[next]) && planRepeats({ ref: list[next] })) break;
      days[day].push(list[next]); full += weight[next]; left -= weight[next]; next++;
    }
  }
  while (next < list.length) days[count - 1].push(list[next++]);
  return days;
}

/* ---------- the maker: five screens, one question on each ---------- */
const PLAN_STEPS = { what: 1, when: 2, share: 3, look: 4 };
const READY_PLANS = [
  { id: 'soon', title: 'اختباري خلال أيام', text: 'نماذج الريدنق من 20 للأخير، والمكرر من القطع والاستماع، ومراجعة القواعد، وتدريب الاستماع.', order: 'mix',
    picks: () => ({ 'm-reading': [20, 0], 'f-reading': [1, 0], 'f-listening': [1, 0], 'l-quick': [1, 0], 't-listen': [1, 0] }) },
  { id: 'start', title: 'أبدأ من التأسيس', text: 'دروس القرامر ثم نماذجها، ودروس القراءة ثم نماذجها، ثم الاستماع بالترتيب نفسه.', order: 'series',
    picks: () => ({ 'l-grammar': [1, 0], 'm-grammar': [1, 0], 'l-reading': [1, 0], 'm-reading': [1, 0], 'l-listening': [1, 0], 't-listen': [1, 0], 'm-listening': [1, 0] }) },
  { id: 'repeated', title: 'الأكثر تكرارًا فقط', text: 'كل أجزاء القطع والقرامر والاستماع المكررة.', order: 'mix',
    picks: () => ({ 'f-reading': [1, 0], 'f-grammar': [1, 0], 'f-listening': [1, 0] }) }
];
const draft = () => state.planDraft;
function keepDraft(change) { state.planDraft = { ...state.planDraft, ...change }; saveState(); }
function planDatesFrom(from) {
  const exam = state.profile?.examDate, left = isDay(exam) ? daysBetween(from, exam) : 0;
  return left > 0 && left < PLAN_MOST_DAYS ? dayAfter(exam, -1) < from ? from : dayAfter(exam, -1) : dayAfter(from, 13);
}
function openPlanMaker() {
  const from = formatFutureDateISO(0);
  state.planDraft = { step: 'what', source: 'own', picks: {}, from, to: planDatesFrom(from), rest: [], order: 'mix', use: 0, open: '' };
  saveState();
  if (activeNav !== 'plans') navigateTo('plans'); else renderPlansSection();
  scrollToPlanTop();
}
function closePlanMaker() { state.planDraft = null; saveState(); renderPlansSection(); renderDashboard(); }
const scrollToPlanTop = () => { const top = document.getElementById('view-plans')?.getBoundingClientRect().top; if (top < 0) window.scrollBy({ top: top - 90, behavior: 'instant' }); };
function goPlanStep(step) { keepDraft({ step, open: '' }); renderPlansSection(); scrollToPlanTop(); }
function chooseStudyMode(mode) {
  if (mode === 'plan') { openPlanMaker(); return; }
  state.studyMode = 'free'; state.planDraft = null;
  if (state.customPlan?.active) setPlanAside();
  saveState(); renderAll();
}

// The numbers that a row holds, in the order it is studied. A range of a plan that goes "to the last" follows the models that are added later.
function rowRange(key, picks = draft().picks) {
  const row = planRow(key), items = planItemsByRow().rows.get(key), pick = picks[key];
  if (!pick || !items.length) return null;
  if (row.times) return { count: Math.max(1, Math.min(row.times, Number(pick) || 1)) };
  const last = items.at(-1).n, from = Math.max(items[0].n, Math.min(last, pick[0])), to = Math.min(last, pick[1] || last);
  const list = items.filter(item => item.n >= Math.min(from, to) && item.n <= Math.max(from, to));
  return { from: list[0]?.n, to: list.at(-1)?.n, count: list.length, refs: list.map(item => item.ref) };
}
const pickedGroups = () => Object.keys(draft().picks).filter(key => planRow(key) && rowRange(key)).map(key => rowRange(key).refs || Array(rowRange(key).count).fill(planItemsByRow().rows.get(key)[0].ref));
const pickedRows = () => PLAN_ROWS.filter(row => rowRange(row.key));
const studyDates = d => Array.from({ length: Math.min(PLAN_MOST_DAYS, daysBetween(d.from, d.to) + 1) }, (_, i) => dayAfter(d.from, i)).filter(iso => !d.rest.includes(weekdayOf(iso)));

const planHead = (title, text = '') => `<div class="surface-card plan-head"><div><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div><button type="button" class="subtle-box" data-plan="close">إلغاء</button></div>`;
const planEnds = (next, label, { back = '', off = false } = {}) => `<div class="plan-ends"><button type="button" class="accent-btn" data-plan="${next}"${off ? ' disabled' : ''}>${label}</button>${back ? `<button type="button" class="subtle-box" data-plan="${back}">رجوع</button>` : ''}</div>`;
const planChoice = (act, value, label, on) => `<button type="button" class="${on ? 'accent-btn' : 'subtle-box'}" data-plan="${act}" data-value="${value}" aria-pressed="${on}">${label}</button>`;

function whatScreen(d) {
  const sources = `<div class="plan-choices">${[['own', 'أختار بنفسي'], ['ready', 'جدول جاهز'], ['code', 'كود من صديق'], ['empty', 'جدول فارغ']].map(([value, label]) => planChoice('source', value, label, d.source === value)).join('')}</div>`;
  if (d.source === 'ready') return sources + `<div class="plan-ready">${READY_PLANS.map(plan => `<button type="button" class="subtle-box" data-plan="ready" data-value="${plan.id}"><b>${plan.title}</b><span>${plan.text}</span></button>`).join('')}</div><p class="plan-note">اختر واحدًا ثم عدّل فيه ما تريد.</p>`;
  if (d.source === 'code') return sources + `<label class="plan-field"><span>الصق كود الجدول</span><textarea id="planCodeInput" rows="3" dir="ltr" class="subtle-box font-en" placeholder="PLAN-..."></textarea></label>${planEnds('code', 'عرض الجدول')}`;
  if (d.source === 'empty') return sources + `<p class="plan-note">يُفتح لك جدول بأيامه فقط، وتضيف المهام بنفسك يومًا بيوم.</p>${planEnds('when', 'التالي: الأيام')}`;
  let group = '';
  const rows = PLAN_ROWS.map(row => {
    const range = rowRange(row.key), items = planItemsByRow().rows.get(row.key), open = d.open === row.key;
    if (!items.length) return '';
    const head = row.group === group ? '' : `<h3>${group = row.group}</h3>`;
    const said = !range ? '' : row.times ? arabicCount(range.count, 'مرة واحدة', 'مرتان', 'مرات', 'مرة') : range.from === range.to ? `رقم ${range.from}` : `من ${range.from} إلى ${range.to}`;
    const numbers = at => items.map(item => `<option value="${item.n}"${item.n === at ? ' selected' : ''}>${item.name ? `${item.n}. ${escapeHtml(item.name)}` : item.n}</option>`).join('');
    return `${head}<div class="plan-row${range ? ' is-on' : ''}"><div class="plan-row-line"><span><b>${row.label}</b>${said ? `<small>${said}</small>` : ''}</span>
        ${range ? `<button type="button" class="plan-count" data-plan="open" data-value="${row.key}" aria-expanded="${open}" aria-label="تعديل ${row.label}">${range.count}</button>` : `<button type="button" class="elevated-box" data-plan="add" data-value="${row.key}" aria-label="أضف ${row.label}">أضف</button>`}</div>
      ${open && range ? `<div class="plan-row-edit">${row.times ? `<div class="plan-times"><button type="button" class="elevated-box" data-plan="less" data-value="${row.key}" aria-label="أقل">−</button><b>${range.count}</b><button type="button" class="elevated-box" data-plan="more" data-value="${row.key}" aria-label="أكثر">+</button></div>`
        : `<label>من رقم<select data-plan-from="${row.key}" class="elevated-box">${numbers(range.from)}</select></label><label>إلى رقم<select data-plan-to="${row.key}" class="elevated-box">${numbers(range.to)}</select></label>`}<button type="button" class="plan-link" data-plan="drop" data-value="${row.key}">حذف</button></div>` : ''}</div>`;
  }).join('');
  const total = pickedRows().reduce((sum, row) => sum + rowRange(row.key).count, 0);
  return sources + `<div class="plan-rows">${rows}</div><div class="plan-foot"><p>${total ? `اخترت <b>${tasksText(total, 'مهمتين')}</b>` : 'لم تختر شيئًا بعد'}</p>${planEnds('when', 'التالي: الأيام', { off: !total })}</div>`;
}

const WEEK = [6, 0, 1, 2, 3, 4, 5];
const weekdayName = day => new Intl.DateTimeFormat(planLocale(), { timeZone: 'UTC', weekday: 'long' }).format(Date.UTC(2026, 0, 4 + day));
function whenScreen(d) {
  const today = formatFutureDateISO(0), exam = state.profile?.examDate, days = studyDates(d).length, ahead = isDay(exam) && daysBetween(d.from, exam) > 0 && daysBetween(d.from, exam) <= PLAN_MOST_DAYS;
  return `<div class="plan-dates"><label class="plan-field"><span>من يوم</span><input type="date" class="subtle-box" data-plan-date-field="from" value="${d.from}" min="${today}" max="${dayAfter(today, 365)}"></label>
      <label class="plan-field"><span>إلى يوم</span><input type="date" class="subtle-box" data-plan-date-field="to" value="${d.to}" min="${d.from}" max="${dayAfter(d.from, PLAN_MOST_DAYS - 1)}"></label></div>
    ${ahead ? '<button type="button" class="elevated-box plan-wide" data-plan="exam">حتى موعد اختباري</button>' : ''}
    <h3>أيام الراحة</h3><div class="plan-week">${WEEK.map(day => planChoice('rest', day, weekdayName(day), d.rest.includes(day))).join('')}</div>
    <div class="plan-foot"><p>${days ? `عندك <b>${arabicCount(days, 'يوم واحد', 'يومان', 'أيام', 'يومًا')}</b> للمذاكرة` : 'كل الأيام راحة. اترك يومًا واحدًا على الأقل.'}</p>
    ${d.source === 'empty' ? planEnds('blank', 'اعتمد الجدول', { back: 'what', off: !days }) : d.source === 'code' ? planEnds('look', 'معاينة الجدول', { back: 'what', off: !days }) : planEnds('share', 'التالي: التوزيع', { back: 'what', off: !days })}</div>`;
}

const mostDays = d => Math.max(1, Math.min(studyDates(d).length, pickedGroups().flat().length));
const usedDays = d => Math.max(1, Math.min(mostDays(d), d.use || mostDays(d)));
function shareWords(d) {
  const all = pickedGroups().flat(), use = usedDays(d), minutes = all.reduce((sum, ref) => sum + planItemName(ref).minutes, 0) / use, each = Math.round(all.length / use);
  const dates = studyDates(d);
  return { each, words: `${tasksText(each)} في اليوم، ${minutesText(minutes)} تقريبًا`, last: `ينتهي الجدول يوم ${planDate(dates[use - 1])}` };
}
function shareScreen(d) {
  const most = mostDays(d), use = usedDays(d), { each, words, last } = shareWords(d);
  return `${d.order === 'hand' ? `<p class="plan-note">تظهر لك المهام في قائمة واحدة، وتضع كل واحدة في يومها.</p>` : `<div class="plan-share"><strong id="planEach">${each}</strong><span id="planEachWords">${words}</span><small id="planLast">${last}</small>
      ${most > 1 ? `<label><span>أيام أقل</span><input type="range" min="1" max="${most}" value="${use}" data-plan-use aria-label="عدد أيام المذاكرة" style="--at:${(use - 1) / (most - 1) * 100}%"><span>أيام أكثر</span></label>` : ''}</div>`}
    <h3>الترتيب</h3><div class="plan-order">${planChoice('order', 'mix', 'نوّع لي كل يوم', d.order === 'mix')}${planChoice('order', 'series', 'أنهِ كل مادة ثم التي بعدها', d.order === 'series')}${planChoice('order', 'hand', 'أوزّعها بيدي', d.order === 'hand')}</div>
    <p class="plan-note">الموقع يقسم اختياراتك فقط. لا يضيف شيئًا ولا يحذف.</p>${planEnds('look', 'معاينة الجدول', { back: 'when' })}`;
}

// The days of the draft as they will be saved, laid out when the preview is opened.
function layDraft() {
  const d = draft(), dates = Array.from({ length: Math.min(PLAN_MOST_DAYS, daysBetween(d.from, d.to) + 1) }, (_, i) => dayAfter(d.from, i));
  const open = dates.map((iso, i) => d.rest.includes(weekdayOf(iso)) ? -1 : i).filter(i => i >= 0), days = dates.map(() => []);
  let pool = [];
  if (d.source === 'code') d.shared.forEach((items, i) => items.forEach(item => (days[open[Math.min(i, open.length - 1)]]).push({ ref: item.ref })));
  else if (d.order === 'hand') pool = pickedGroups().flat().map(ref => ({ ref }));
  else shareOut(pickedGroups(), usedDays(d), d.order).forEach((refs, i) => { days[open[i]] = refs.map(ref => ({ ref })); });
  if (d.order !== 'hand' || d.source === 'code') while (days.length > 1 && !days.at(-1).length) days.pop();
  return { days, pool };
}
function lookScreen(d) {
  const { days, pool } = d.laid, moved = d.kind === 'missed';
  return `${moved ? '' : `<label class="plan-field"><span>اسم الجدول</span><input type="text" id="planTitleInput" class="subtle-box" maxlength="40" value="${escapeHtml(inWords(d.title || 'جدولي'))}"></label>`}
    ${pool.length ? `<section class="plan-pool" data-plan-drop="pool"><h3>بلا يوم <span>${pool.length}</span></h3><div>${pool.map((item, k) => planTaskHtml(item, 'pool', k)).join('')}</div></section>` : ''}
    <div class="plan-days">${days.map((items, i) => planDayHtml(items, i, { from: d.from, rest: d.rest, live: false })).join('')}</div>
    ${planEnds('save', moved ? 'اعتمد النقل' : 'اعتمد الجدول', { off: !days.some(items => items.length) })}
    <p class="plan-note">${pool.length ? 'المهام التي تبقى بلا يوم لا تُحفظ في الجدول.' : 'لن يُحفظ شيء قبل أن تعتمده.'}</p>`;
}

/* ---------- a day and its tasks, in the preview and in the plan itself ---------- */
const GRIP = '<svg aria-hidden="true" width="14" height="18" viewBox="0 0 14 18" fill="currentColor"><circle cx="4" cy="3" r="1.5"/><circle cx="10" cy="3" r="1.5"/><circle cx="4" cy="9" r="1.5"/><circle cx="10" cy="9" r="1.5"/><circle cx="4" cy="15" r="1.5"/><circle cx="10" cy="15" r="1.5"/></svg>';
const TICK = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
function planTaskHtml(item, day, place, live = false) {
  const { title, group } = planItemName(item.ref), leads = /^(?:lesson|model|task):/.test(item.ref), at = `data-day="${day}" data-place="${place}"`;
  return `<div class="plan-task subtle-box${item.moved ? ' is-moved' : ''}" ${at}${item.done ? ' data-done' : ''}>
    ${live ? `<button type="button" class="plan-tick" data-plan="tick" ${at} aria-pressed="${Boolean(item.done)}" aria-label="أنجزتها">${TICK}</button>` : `<span class="plan-grip" ${at}>${GRIP}</span>`}
    <button type="button" class="plan-name" data-plan="${live && leads ? 'go' : 'task'}" ${at}><bdi>${escapeHtml(title)}</bdi>${group ? `<small>${escapeHtml(group)}</small>` : ''}</button>
    ${live ? `<span class="plan-grip" ${at}>${GRIP}</span><button type="button" class="plan-more" data-plan="task" ${at} aria-label="نقل أو حذف">⋯</button>` : ''}</div>`;
}
function planDayHtml(items, i, { from, rest, live, now }) {
  const iso = dayAfter(from, i), off = rest.includes(weekdayOf(iso)), today = live && i + 1 === now;
  return `<section class="plan-day${off && !items.length ? ' is-rest' : ''}${today ? ' is-today' : ''}" data-plan-drop="${i}"${live ? ` data-plan-date="${i + 1}"` : ''}>
    <h3>${planDate(iso)}${today ? '<span class="accent-badge">اليوم</span>' : ''}</h3>
    <div>${items.map((item, k) => planTaskHtml(item, i, k, live)).join('') || `<p>${off ? 'راحة' : 'لا مهام'}</p>`}</div>
    <button type="button" class="plan-link" data-plan="fill" data-value="${i}" aria-label="أضف إلى ${planDate(iso)}">+ أضف</button></section>`;
}
// What the days on the screen belong to: the draft, or the plan in use.
function planBoard() {
  if (draft()?.step === 'look') return { days: draft().laid.days, pool: draft().laid.pool, from: draft().from, rest: draft().rest, keep: laid => keepDraft({ laid }) };
  const plan = state.customPlan;
  return { days: planToDays(plan), pool: [], from: plan.startDate, rest: plan.restDays || [], live: true, keep: ({ days }) => { state.customPlan = { ...plan, days: days.length, ...daysToPlan(days) }; saveState(); renderDashboard(); } };
}
function changeBoard(change) {
  const board = planBoard(), days = board.days.map(items => [...items]), pool = [...board.pool];
  if (change({ days, pool, list: day => day === 'pool' ? pool : days[day] }) === false) return false;
  board.keep({ days, pool });
  renderPlansSection();
  return true;
}
function movePlanTask(day, place, to) {
  if (String(day) === String(to)) return;
  return changeBoard(({ list }) => {
    const item = list(day)?.[place], there = list(to);
    if (!item || !there) return false;
    if (planRepeats(item) && there.some(other => other.ref === item.ref)) { showToast('هذه المهمة موجودة في ذلك اليوم.'); return false; }
    list(day).splice(place, 1); there.push(item);
  });
}

function planSheet(title, body, press) {
  const box = document.createElement('dialog');
  box.className = 'report-box plan-sheet'; box.dir = 'rtl'; box.setAttribute('aria-labelledby', 'planSheetTitle');
  box.innerHTML = `<h2 id="planSheetTitle">${title}</h2><div class="plan-sheet-body">${body}</div><button type="button" class="subtle-box plan-wide" data-close>إغلاق</button>`;
  const close = () => (window.stepMelt || (change => change()))(() => box.close());
  box.addEventListener('close', () => box.remove());
  box.addEventListener('click', event => {
    const r = box.getBoundingClientRect();
    if (event.target.closest('[data-close]') || event.target === box && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) { close(); return; }
    const button = event.target.closest('button');
    if (button && press(button, close, box) !== true) close();
  });
  document.body.append(box); box.showModal();
  return box;
}
function openTaskSheet(day, place) {
  const board = planBoard(), item = (day === 'pool' ? board.pool : board.days[day])?.[place];
  if (!item) return;
  const { title } = planItemName(item.ref), today = formatFutureDateISO(0);
  const targets = board.days.map((_, i) => i).filter(i => String(i) !== String(day) && dayAfter(board.from, i) >= today);
  planSheet(escapeHtml(title), `<h3>نقل إلى</h3><div class="plan-sheet-days">${targets.map(i => `<button type="button" class="subtle-box" data-to="${i}">${planDate(dayAfter(board.from, i), false)}${board.rest.includes(weekdayOf(dayAfter(board.from, i))) ? '<small>راحة</small>' : `<small>${tasksText(board.days[i].length).replace(/^0 مهمة$/, 'لا مهام')}</small>`}</button>`).join('') || '<p>لا يوجد يوم قادم في الجدول.</p>'}</div>
    <button type="button" class="plan-link plan-remove" data-remove>حذف من الجدول</button>`, button => {
    if (button.dataset.to !== undefined) movePlanTask(day, place, Number(button.dataset.to));
    else changeBoard(({ list }) => { list(day).splice(place, 1); });
  });
}
function openFillSheet(day) {
  let key = 'm-reading';
  const board = planBoard(), body = () => {
    const have = new Set(planBoard().days[day].map(item => item.ref)), row = planRow(key), items = planItemsByRow().rows.get(key);
    return `<label class="plan-field"><span>القسم</span><select class="subtle-box" data-fill-row>${PLAN_ROWS.filter(r => planItemsByRow().rows.get(r.key).length).map(r => `<option value="${r.key}"${r.key === key ? ' selected' : ''}>${r.label}</option>`).join('')}</select></label>
      <div class="${row.times || items[0].name ? 'plan-fill-names' : 'plan-fill-numbers'}">${items.map(item => `<button type="button" class="${have.has(item.ref) ? 'accent-btn' : 'subtle-box'}" data-ref="${item.ref}" aria-pressed="${have.has(item.ref)}">${row.times ? row.label : item.name ? `<bdi>${escapeHtml(item.name)}</bdi>` : item.n}</button>`).join('')}</div>
      <label class="plan-field"><span>أو اكتب مهمة منك</span><span class="plan-own"><input type="text" class="subtle-box" maxlength="120" data-own><button type="button" class="accent-btn" data-own-add>أضف</button></span></label>`;
  };
  const box = planSheet(planDate(dayAfter(board.from, day)), body(), (button, close, sheet) => {
    const paint = () => { sheet.querySelector('.plan-sheet-body').innerHTML = body(); };
    if (button.dataset.ref) {
      const ref = button.dataset.ref;
      changeBoard(({ days, pool }) => {
        const at = days[day].findIndex(item => item.ref === ref);
        if (at >= 0) days[day].splice(at, 1);
        else { const waiting = pool.findIndex(item => item.ref === ref); days[day].push(waiting >= 0 ? pool.splice(waiting, 1)[0] : { ref }); }
      });
      const scroll = sheet.querySelector('[class^=plan-fill]').scrollTop; paint(); sheet.querySelector('[class^=plan-fill]').scrollTop = scroll;
    } else if (button.hasAttribute('data-own-add')) {
      const text = sheet.querySelector('[data-own]').value.trim();
      if (!text) { showToast('اكتب المهمة أولًا.'); return true; }
      changeBoard(({ days }) => { days[day].push({ ref: 'text:' + text }); }); paint();
      showToast('أضيفت المهمة.');
    }
    return true;
  });
  box.addEventListener('change', event => { if (event.target.matches('[data-fill-row]')) { key = event.target.value; box.querySelector('.plan-sheet-body').innerHTML = body(); } });
  box.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.matches('[data-own]')) { event.preventDefault(); box.querySelector('[data-own-add]').click(); } });
}

/* ---------- taking a task to another day ---------- */
document.addEventListener('pointerdown', event => {
  const grip = event.target.closest?.('.plan-grip');
  if (!grip || event.button) return;
  event.preventDefault();
  const task = grip.closest('.plan-task'), box = task.getBoundingClientRect(), dx = event.clientX - box.left, dy = event.clientY - box.top;
  let ghost = null, over = null, x = event.clientX, y = event.clientY, frame = 0;
  const lift = () => {
    ghost = task.cloneNode(true); ghost.classList.add('is-lifted'); ghost.style.width = box.width + 'px';
    document.body.append(ghost); task.classList.add('is-leaving'); document.body.classList.add('plan-moving');
  };
  const draw = () => {
    ghost.style.transform = `translate(${x - dx}px,${y - dy}px)`;
    const now = document.elementFromPoint(x, y)?.closest('[data-plan-drop]') || null;
    if (now !== over) { over?.classList.remove('is-over'); over = now; over?.classList.add('is-over'); }
    // Near the edge of the window the page follows.
    const edge = 90, by = y < edge ? (y - edge) / 6 : y > innerHeight - edge ? (y - innerHeight + edge) / 6 : 0;
    if (by) window.scrollBy({ top: by, behavior: 'instant' });
    frame = requestAnimationFrame(draw);
  };
  const move = e => { if (e.pointerId !== event.pointerId) return; x = e.clientX; y = e.clientY; if (!ghost && Math.hypot(x - event.clientX, y - event.clientY) > 4) { lift(); draw(); } };
  const end = e => {
    if (e.pointerId !== event.pointerId) return;
    cancelAnimationFrame(frame); removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    ghost?.remove(); over?.classList.remove('is-over'); task.classList.remove('is-leaving'); document.body.classList.remove('plan-moving');
    const { day, place } = grip.dataset, to = over?.dataset.planDrop;
    if (!ghost) { if (e.type === 'pointerup') openTaskSheet(day === 'pool' ? day : Number(day), Number(place)); return; }
    if (e.type === 'pointerup' && to !== undefined) movePlanTask(day, Number(place), to === 'pool' ? to : Number(to));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});

/* ---------- saving, and what is kept of the plan before ---------- */
function setPlanAside() {
  const plan = sanitizeCustomPlanObject(state.customPlan, getDefaultState().customPlan);
  const full = Object.keys(plan.daySelections).length || Object.keys(plan.dailyTasks).length;
  if (full) state.savedCustomPlans = [{ id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, savedAt: new Date().toLocaleDateString(window.stepLang?.now === 'en' ? 'en-GB' : 'ar-SA'), plan: { ...structuredClone(plan), active: false } }, ...(state.savedCustomPlans || [])].slice(0, 12);
  state.customPlan = { ...getDefaultState().customPlan };
}
function usePlan(plan) {
  state.customPlan = { curriculumPerDay: ['grammar', 'reading', 'listening'], ownMarks: true, forExam: state.profile?.examDate || '', ...plan, active: true };
  state.studyMode = 'plan'; state.planDraft = null;
  selectedCustomPlanDay = planDayToday();
  saveState(); renderAll(); scrollToPlanTop();
}
function acceptDraft() {
  const d = draft(), { days } = d.laid;
  if (d.kind === 'missed') {
    const plan = state.customPlan;
    if (!plan?.active || !missedItems(plan).length) { closePlanMaker(); return; }
    if (d.of !== planMark(plan)) { openMissed(); showToast('تغيّر جدولك بعد المعاينة. هذا توزيعه الجديد.'); return; }
    if (d.again) { setPlanAside(); usePlan({ title: plan.title, days: days.length, startDate: d.from, restDays: d.rest, ...daysToPlan(days) }); showToast('نُقل ما فاتك إلى الأيام القادمة.'); return; }
    const start = daysBetween(plan.startDate, d.from), old = planToDays(plan).slice(0, start).map(items => items.filter(item => item.done));
    while (old.length < start) old.push([]);
    usePlan({ ...plan, days: start + days.length, ...daysToPlan([...old, ...days]) });
    showToast('نُقل ما فاتك إلى الأيام القادمة.');
    return;
  }
  const title = document.getElementById('planTitleInput')?.value.trim() || 'جدولي';
  if (state.customPlan?.active) setPlanAside();
  usePlan({ title, days: days.length, startDate: d.from, restDays: d.rest, ...daysToPlan(days) });
  showToast('اعتُمد جدولك.');
}
function acceptBlank() {
  const d = draft();
  if (state.customPlan?.active) setPlanAside();
  usePlan({ title: 'جدولي', days: daysBetween(d.from, d.to) + 1, startDate: d.from, restDays: d.rest, daySelections: {}, dailyTasks: {} });
  showToast('جدولك جاهز. أضف مهام كل يوم.');
}
function readPlanCode(code = document.getElementById('planCodeInput')?.value) {
  let shared = null;
  try { shared = parseShareablePlanCode(code); } catch { /* told below */ }
  const days = shared && planToDays({ ...shared, ownMarks: true }).filter(items => items.length);
  if (!days?.length) { showToast('الكود غير صحيح أو ناقص. انسخه كاملًا والصقه مرة ثانية.'); return false; }
  // The friend's days are kept as they are, and its ticks are not taken along.
  const from = formatFutureDateISO(0);
  keepDraft({ source: 'code', shared: days.map(items => items.map(({ ref }) => ({ ref }))), title: shared.title, from, to: dayAfter(from, days.length - 1) });
  goPlanStep('when');
  return true;
}

/* ---------- what was missed ---------- */
// The preview belongs to the plan as it was: if a task was ticked or moved meanwhile, or a day has passed, it is made again.
const planMark = plan => { let sum = 7; for (const sign of JSON.stringify([plan.startDate, plan.days, plan.daySelections, plan.dailyTasks, formatFutureDateISO(0)])) sum = Math.imul(sum, 31) + sign.charCodeAt(0) | 0; return String(sum); };
const missedItems = (plan = state.customPlan) => plan?.active && plan.startDate ? planToDays(plan).slice(0, Math.max(0, planDayNow(plan) - 1)).flatMap(items => items.filter(item => !item.done)) : [];
function openMissed() {
  const plan = state.customPlan, missed = missedItems(plan), now = Math.max(1, planDayNow(plan)), rest = plan.restDays || [], from = formatFutureDateISO(0);
  if (!missed.length) return;
  const days = planToDays(plan).slice(now - 1).map(items => items.map(item => ({ ...item })));
  const isOpen = i => !rest.includes(weekdayOf(dayAfter(from, i))), usual = Math.max(1, Math.round(planToDays(plan).flat().length / Math.max(1, planToDays(plan).filter(items => items.length).length)));
  const load = items => items.reduce((sum, item) => sum + (item.done ? 0 : planItemName(item.ref).minutes), 0), over = now > plan.days;
  // A plan that is over goes on for as many days as it needs; so does one with no other day for a model that stands on the last one already.
  while (days.length < 1 || !days.some((_, i) => isOpen(i)) || over && days.filter((_, i) => isOpen(i)).length < Math.ceil(missed.length / usual)) days.push([]);
  for (const item of missed) {
    const free = () => days.map((_, i) => i).filter(i => isOpen(i) && !(planRepeats(item) && days[i].some(other => other.ref === item.ref)));
    while (!free().length) days.push([]);
    const to = free().reduce((best, i) => load(days[i]) < load(days[best]) - .1 ? i : best);
    days[to].push({ ref: item.ref, id: item.id, moved: true });
  }
  // Beyond the longest plan the rest starts as a plan of its own, and the old one is kept among the earlier ones.
  state.planDraft = { kind: 'missed', step: 'look', from, to: from, rest, of: planMark(plan), again: now - 1 + days.length > PLAN_MOST_DAYS, laid: { days, pool: [] } };
  saveState();
  if (activeNav !== 'plans') navigateTo('plans'); else renderPlansSection();
  scrollToPlanTop();
}

/* ---------- a tick in the plan for what is finished elsewhere; every repetition has its own ---------- */
function noteInPlan(ref, done = true) {
  const plan = state.customPlan;
  if (!plan?.active || !plan.ownMarks || !plan.startDate) return;
  const days = planToDays(plan), order = days.flatMap((items, i) => items.map((item, k) => ({ item, i, k }))).filter(at => at.item.ref === ref && Boolean(at.item.done) !== done);
  const now = planDayNow(plan) - 1, at = done ? order.find(x => x.i === now) || order[0] : order.at(-1);
  if (!at) return;
  days[at.i][at.k] = { ...at.item, done };
  state.customPlan = { ...plan, ...daysToPlan(days) };
}
function noteQuizInPlan(session) {
  const id = String(session.progressKey || '').split(':').pop();
  if (session.mode === 'mock_quiz' && !session.kind) noteInPlan('task:mock-' + session.questions.length);
  else if (session.mode === 'grammar_training') noteInPlan('task:rule:' + id);
  else if (session.mode === 'listening_training') noteInPlan('task:listen:' + id);
  else if (session.mode === 'synonyms_training') noteInPlan('task:words:' + id);
  else if (session.mode === 'mistakes_review') noteInPlan('task:mistakes');
}

/* ---------- the plans page ---------- */
const modeCard = () => `<h2>كيف تفضّل المذاكرة؟</h2><p>تقدر تغيّر رأيك في أي وقت من صفحة الخطط.</p>
  <div class="plan-mode"><button type="button" class="accent-btn" onclick="chooseStudyMode('plan')">أبني جدولي</button><button type="button" class="subtle-box" onclick="chooseStudyMode('free')">أذاكر بدون جدول</button></div>`;
function makerPage(d) {
  if (d.kind === 'missed') return planHead('انقل ما فاتني', 'هذا التوزيع الجديد. المنقول محدد بلون.') + `<div class="surface-card plan-card">${lookScreen(d)}</div>`;
  const [title, text] = { what: ['ماذا ستذاكر؟'], when: ['متى ستذاكر؟'], share: ['كيف نوزّعها؟'], look: ['هذا جدولك', 'اسحب أي مهمة إلى يوم آخر، أو اضغطها لنقلها.'] }[d.step];
  return planHead(title, text || `الخطوة ${PLAN_STEPS[d.step]} من 4`) + `<div class="surface-card plan-card">${{ what: whatScreen, when: whenScreen, share: shareScreen, look: lookScreen }[d.step](d)}</div>`;
}
function savedPlansCard() {
  const saved = state.savedCustomPlans || [];
  return saved.length ? `<details class="surface-card plan-card plan-saved"><summary>جداولي السابقة (${saved.length})</summary>${saved.map(entry => `<div><span><b>${escapeHtml(entry.plan.title)}</b><small>${tasksText(planToDays(entry.plan).flat().length)}${entry.savedAt ? ' · ' + escapeHtml(entry.savedAt) : ''}</small></span>
    <button type="button" class="elevated-box" data-plan="reuse" data-value="${escapeHtml(entry.id)}">افتحه</button><button type="button" class="plan-link plan-remove" data-plan="forget" data-value="${escapeHtml(entry.id)}">حذف</button></div>`).join('')}</details>` : '';
}
function planPage() {
  const plan = state.customPlan;
  if (!plan?.active) return `<div class="surface-card plan-head"><div><h1>الخطط</h1><p>${state.studyMode === 'free' ? 'أنت تذاكر الآن بدون جدول.' : 'جدول تبنيه بنفسك، أو مذاكرة بدون جدول.'}</p></div></div>
    <div class="surface-card plan-card">${state.studyMode === 'free' ? '<h2>تريد جدولًا؟</h2><p>تختار ما تذاكره وأيامك، والموقع يقسمها عليك.</p><div class="plan-mode"><button type="button" class="accent-btn" onclick="chooseStudyMode(\'plan\')">أبني جدولي</button></div>' : modeCard()}</div>${savedPlansCard()}`;
  const days = planToDays(plan), all = days.flat(), done = all.filter(item => item.done).length, now = planDayNow(plan), missed = missedItems(plan).length, exam = state.profile?.examDate;
  const past = Math.max(0, Math.min(days.length, now - 1)), opts = { from: plan.startDate, rest: plan.restDays || [], live: true, now };
  const list = (from, to) => days.slice(from, to).map((items, k) => planDayHtml(items, from + k, opts)).join('');
  return `<div class="surface-card plan-head"><div><h1>${escapeHtml(plan.title)}</h1><p>${planDate(plan.startDate)} إلى ${planDate(dayAfter(plan.startDate, plan.days - 1))}</p></div><button type="button" class="subtle-box" onclick="chooseStudyMode('plan')">جدول جديد</button></div>
    ${missed ? `<div class="surface-card plan-notice"><p>${now > plan.days ? 'انتهت أيام جدولك، وبقيت' : 'بقيت من الأيام الماضية'} <b>${tasksText(missed)}</b></p><button type="button" class="accent-btn" data-plan="missed">انقل ما فاتني</button></div>` : now > plan.days && all.length ? '<div class="surface-card plan-notice"><p>أنهيت جدولك كاملًا.</p></div>' : ''}
    ${plan.forExam && isDay(exam) && exam !== plan.forExam ? `<div class="surface-card plan-notice"><p>تغيّر موعد اختبارك، وجدولك بقي كما هو. هل تريد جدولًا على الموعد الجديد؟</p><span><button type="button" class="accent-btn" onclick="chooseStudyMode('plan')">جدول جديد</button><button type="button" class="subtle-box" data-plan="keep">أبقِ جدولي</button></span></div>` : ''}
    <div class="surface-card plan-card"><div class="plan-progress"><span>${all.length ? `أنجزت <b>${done}</b> من ${tasksText(all.length, 'مهمتين')}` : 'أضف مهام كل يوم من زر «أضف» تحته.'}</span><div role="progressbar" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${done}" aria-label="ما أنجزته من الجدول"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div></div>
      ${past ? `<details class="plan-past"${now > plan.days ? ' open' : ''}><summary>الأيام الماضية (${past})</summary><div class="plan-days">${list(0, past)}</div></details>` : ''}
      <div class="plan-days">${list(past, days.length)}</div></div>
    <details class="surface-card plan-card plan-code"><summary>أرسل جدولك لصديق</summary><p>انسخ الكود وأرسله. يلصقه صديقك عند بناء جدوله، فيظهر له الجدول نفسه بلا علامات إنجازك.</p><textarea id="planShareCodeBox" rows="3" readonly dir="ltr" class="subtle-box font-en" aria-label="كود الجدول">${escapeHtml(buildShareablePlanCode())}</textarea><button type="button" class="accent-btn" data-plan="copy">نسخ الكود</button></details>
    ${savedPlansCard()}
    <div class="surface-card plan-card plan-leave"><p>جدولك يُحفظ في «جداولي السابقة» إذا تركته.</p><button type="button" class="subtle-box" onclick="chooseStudyMode('free')">أذاكر بدون جدول</button></div>`;
}
function renderPlansSection() {
  ensureExtraViewsExist();
  const page = document.getElementById('view-plans');
  if (!page) return;
  const shown = activeNav === 'plans';
  page.classList.toggle('hidden', !shown); page.style.display = shown ? '' : 'none';
  if (!shown) return;
  if (!page.dataset.bound) bindPlanPage(page);
  setPlanDates();
  const past = page.querySelector('.plan-past')?.open;
  page.innerHTML = `<div class="space-y-6 plan-page">${draft() ? makerPage(draft()) : planPage()}</div>`;
  if (past) page.querySelector('.plan-past')?.setAttribute('open', '');
}
// A plan from before the days had dates goes on from its first unfinished day, and what was finished in it gets ticks of its own.
function setPlanDates() {
  let plan = state.customPlan;
  if (!plan?.active || plan.startDate && plan.ownMarks) return;
  if (!plan.ownMarks) plan = { ...plan, ...daysToPlan(planToDays(plan)), ownMarks: true };
  if (!plan.startDate) plan.startDate = formatFutureDateISO(-Math.max(0, planToDays(plan).findIndex(items => items.some(item => !item.done))));
  state.customPlan = plan;
}
function bindPlanPage(page) {
  page.dataset.bound = '1';
  const pick = (key, value) => { const picks = { ...draft().picks }; if (value === null) delete picks[key]; else picks[key] = value; keepDraft({ picks, use: 0 }); renderPlansSection(); };
  const acts = {
    close: () => closePlanMaker(), what: () => goPlanStep('what'), when: () => goPlanStep('when'), share: () => goPlanStep('share'),
    look: () => { keepDraft({ laid: layDraft() }); goPlanStep('look'); }, save: () => acceptDraft(), blank: () => acceptBlank(), code: () => readPlanCode(),
    source: value => { keepDraft({ source: value, open: '' }); renderPlansSection(); },
    ready: value => { const plan = READY_PLANS.find(item => item.id === value); keepDraft({ source: 'own', picks: plan.picks(), order: plan.order, title: plan.title, use: 0 }); renderPlansSection(); },
    add: key => { keepDraft({ open: key }); pick(key, planRow(key).times ? 1 : [0, 0]); },
    open: key => { keepDraft({ open: draft().open === key ? '' : key }); renderPlansSection(); },
    drop: key => pick(key, null), less: key => { const n = rowRange(key).count - 1; pick(key, n < 1 ? null : n); }, more: key => pick(key, rowRange(key).count + 1),
    exam: () => { keepDraft({ to: planDatesFrom(draft().from), use: 0 }); renderPlansSection(); },
    rest: value => { const day = Number(value), rest = draft().rest; keepDraft({ rest: rest.includes(day) ? rest.filter(x => x !== day) : [...rest, day], use: 0 }); renderPlansSection(); },
    order: value => { keepDraft({ order: value }); renderPlansSection(); },
    fill: value => openFillSheet(Number(value)), missed: () => openMissed(), keep: () => { state.customPlan = { ...state.customPlan, forExam: state.profile.examDate }; saveState(); renderPlansSection(); },
    copy: async () => { const box = document.getElementById('planShareCodeBox'); try { await navigator.clipboard.writeText(box.value); } catch { box.select(); document.execCommand('copy'); } showToast('نُسخ كود الجدول.'); },
    reuse: id => { const entry = state.savedCustomPlans.find(item => item.id === id); if (!entry) return; const plan = { ...structuredClone(entry.plan), startDate: '', forExam: state.profile?.examDate || '' }; state.savedCustomPlans = state.savedCustomPlans.filter(item => item !== entry); if (state.customPlan?.active) setPlanAside(); usePlan(plan); showToast('فُتح الجدول.'); },
    forget: async id => { if (!await askInWindow('حذف الجدول؟', 'يُحذف هذا الجدول من جداولك السابقة، ولا يمكن استرجاعه.', 'حذف')) return; state.savedCustomPlans = state.savedCustomPlans.filter(item => item.id !== id); saveState(); renderPlansSection(); }
  };
  page.addEventListener('click', event => {
    const button = event.target.closest('[data-plan]');
    if (!button) return;
    const { plan: act, value, day, place } = button.dataset, at = day === 'pool' ? day : Number(day);
    if (act === 'task') openTaskSheet(at, Number(place));
    else if (act === 'go') { const [kind, ...id] = planBoard().days[at][place].ref.split(':'); if (kind === 'lesson') { const lesson = getAllLessonsFlat().find(item => item.id === id[0]); jumpToLesson(getQuickFoundationLessons().includes(lesson) ? 'quick' : lesson.section, lesson.id); } else if (kind === 'model') window.openPlanModel(id[0]); else openPlanTask(id.join(':')); }
    else if (act === 'tick') changeBoard(({ list }) => { const items = list(at); items[place] = { ...items[place], done: !items[place].done }; });
    else acts[act]?.(value);
  });
  page.addEventListener('change', event => {
    const { planFrom, planTo, planDateField } = event.target.dataset, value = event.target.value;
    if (planFrom) { const r = rowRange(planFrom); pick(planFrom, [Number(value), Math.max(Number(value), r.to)]); }
    else if (planTo) { const r = rowRange(planTo); pick(planTo, [Math.min(Number(value), r.from), Number(value)]); }
    else if (planDateField && isDay(value)) {
      const today = formatFutureDateISO(0), d = draft();
      const from = planDateField === 'from' ? value < today ? today : value : d.from, wished = planDateField === 'to' ? value : d.to;
      keepDraft({ from, to: wished < from ? from : daysBetween(from, wished) >= PLAN_MOST_DAYS ? dayAfter(from, PLAN_MOST_DAYS - 1) : wished, use: 0 });
      renderPlansSection();
    } else if (event.target.id === 'planTitleInput') keepDraft({ title: value.trim() });
  });
  page.addEventListener('input', event => {
    if (!event.target.matches('[data-plan-use]')) return;
    const use = Number(event.target.value);
    keepDraft({ use });
    event.target.style.setProperty('--at', (use - 1) / (event.target.max - 1) * 100 + '%');
    const { each, words, last } = shareWords(draft());
    document.getElementById('planEach').textContent = each; document.getElementById('planEachWords').textContent = words; document.getElementById('planLast').textContent = last;
  });
}

/* ---------- the home page: the question, the day of the plan, or what was left open ---------- */
// The way back to a quiz that was left before its end.
function resumeStepsOf(key, saved) {
  const id = key.split(':').pop(), named = value => /^[\w-]{1,80}$/.test(value || '');
  if (!named(id) && !named(saved.modelId)) return '';
  if (saved.kind === 'section') return Object.hasOwn(EXAM_PARTS, id) ? `openSectionMock('${id}')` : '';
  if (saved.kind === 'custom') return 'continueCustomMock()';
  if (saved.kind === 'full') return Object.hasOwn(FULL_TRAINING, saved.section) ? `continueFullTraining('${saved.section}')` : '';
  if (saved.mode === 'mock_quiz') return [50, 100].includes(saved.total) ? `launchMockExam(${saved.total})` : '';
  if (saved.mode === 'hassani_quiz' && named(saved.modelId)) return `continueModelQuiz('${saved.modelId}')`;
  if (saved.mode === 'lesson_quiz' && named(saved.lessonId)) return `openLessonQuiz('${/^q-/.test(saved.lessonId) || !['grammar', 'reading', 'listening'].includes(saved.section) ? 'quick' : saved.section}','${saved.lessonId}')`;
  if (saved.mode === 'grammar_training') return `continueRuleQuiz('${id}','${ruleFromKey(key)}')`;
  if (saved.mode === 'listening_training') return `openListeningTraining('${id}')`;
  if (saved.mode === 'synonyms_training' && wordGroups().some(group => wordQuizKey(group) === key)) return `continueWordQuiz('${id}')`;
  return '';
}
function continueModelQuiz(id) {
  const model = Object.values(window.HASSANI_MODELS_DATA || {}).flat().find(item => item.id === id);
  if (model) TAB_STEPS.openModels(model.isFrequent ? 'frequent' : 'full', model.targetSection || model.section, id, 'quiz');
}
const continueRuleQuiz = (id, from) => { if (from && Object.hasOwn(TRAINING_FROM, from)) keepTraining('grammar', { from }); TAB_STEPS.openRule(id); };
function openQuizzesLeft() {
  return Object.entries(state.runnerProgress || {}).filter(([key, saved]) => saved && !saved.completed && Number(saved.answeredCount) > 0 && resumeStepsOf(key, saved))
    .sort((a, b) => String(b[1].savedAt || '').localeCompare(String(a[1].savedAt || ''))).slice(0, 3);
}
function freeStudyCard() {
  const open = openQuizzesLeft();
  return open.length ? `<h2>أكمل من حيث توقفت</h2><div class="plan-left">${open.map(([key, saved]) => `<button type="button" class="subtle-box" onclick="${resumeStepsOf(key, saved)}"><b dir="auto">${escapeHtml(saved.title)}</b><small>أجبت عن ${Number(saved.answeredCount) || 0} من ${Number(saved.total) || 0}</small></button>`).join('')}</div>`
    : `<h2>من أين تبدأ؟</h2><div class="plan-left"><button type="button" class="subtle-box" onclick="navigateTo('hassani')"><b>نماذج الحساني</b><small>حل النماذج أو الأكثر تكرارًا</small></button><button type="button" class="subtle-box" onclick="navigateTo('plan')"><b>الدروس</b><small>شرح القواعد والقراءة والاستماع</small></button><button type="button" class="subtle-box" onclick="navigateTo('training')"><b>التدريب</b><small>مترادفات ستيب والقواعد والقطع والمقاطع</small></button><button type="button" class="subtle-box" onclick="navigateTo('mocks')"><b>الاختبارات المحاكية</b><small>كامل أو قسم واحد أو مخصص</small></button></div>`;
}
function missedNote() {
  const missed = missedItems().length;
  return missed ? `<div class="plan-notice subtle-box"><p>بقيت من الأيام الماضية <b>${tasksText(missed)}</b></p><button type="button" class="elevated-box" onclick="openMissed()">انقل ما فاتني</button></div>` : '';
}
/* Returns true when the card of today's tasks is filled here and has no day of a plan to show. */
function dressHomeForPlan() {
  const list = document.getElementById('todayTasksList'), card = list?.closest('.surface-card'), plan = state.customPlan, on = Boolean(plan?.active);
  if (!card) return false;
  setPlanDates();
  card.firstElementChild.hidden = !on;
  document.getElementById('overallProgressText').closest('.surface-card').hidden = !on;
  document.getElementById('activePlanSubtitle').closest('p').hidden = !on;
  if (!on) {
    list.innerHTML = `<div class="plan-home">${state.studyMode === 'free' ? freeStudyCard() : draft() ? '<h2>جدولك لم يكتمل بعد</h2><p>وقفت قبل أن تعتمده.</p><div class="plan-mode"><button type="button" class="accent-btn" onclick="navigateTo(\'plans\')">أكمل بناء الجدول</button><button type="button" class="subtle-box" onclick="chooseStudyMode(\'free\')">أذاكر بدون جدول</button></div>' : modeCard()}</div>`;
    return true;
  }
  selectedCustomPlanDay = planDayToday(plan);
  const now = planDayNow(plan);
  const empty = now < 1 ? `يبدأ جدولك ${planDate(plan.startDate)}` : now > plan.days ? 'انتهت أيام جدولك' : isRestDay(plan, now) && !planDayItems(plan, now).length ? 'اليوم راحة في جدولك' : !planDayItems(plan, now).length ? 'لا مهام لهذا اليوم' : '';
  if (!empty) return false;
  document.getElementById('todayTasksBadge')?.replaceChildren();
  list.innerHTML = missedNote() + `<div class="plan-home"><h3>${empty}</h3><button type="button" class="elevated-box" onclick="navigateTo('plans')">فتح الجدول</button></div>`;
  return true;
}

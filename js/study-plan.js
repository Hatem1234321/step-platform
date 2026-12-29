/* The plan that the platform lays out by itself, from today to the exam. It is an ordinary plan of the plans page, so the student can change it;
   once changed by hand it is the student's own and is not laid out again. Until then what was missed moves on to the days that are left,
   and a new exam date lays the rest out afresh. What is done stays in the day it was done. */
const EXAM_PLAN_TITLE = 'خطتي حتى الاختبار';
let planSeen = '';

// Which day of the plan it is today.
function planDayToday(plan = state.customPlan) {
  return plan?.startDate ? Math.max(1, Math.min(plan.days, 1 - calcDaysRemaining(plan.startDate))) : 1;
}

const braid = lists => Array.from({ length: Math.max(0, ...lists.map(list => list.length)) }, (_, i) => lists.map(list => list[i])).flat().filter(Boolean);

// A day is filled by time: the length of the video, and about fifty seconds a question.
const lessonMinutes = lesson => String(lesson.duration || '15:00').split(':').map(Number).reduce((sum, part) => sum * 60 + part, 0) / 60;
const PLAN_TASK_MINUTES = { 'mock-100': 130, 'mock-50': 65, mistakes: 10, listening: 8 };

// Everything that is still to be studied, the most useful first: the most repeated questions before the models, and the newest models before the old ones.
function examPlanQueues(span, done) {
  const units = getSafeUnits(), models = window.HASSANI_MODELS_DATA || {}, quick = getQuickFoundationLessons();
  const lessons = span <= 12 ? [...quick, ...braid([units.reading || [], units.listening || []])] : braid([units.grammar || [], units.reading || [], units.listening || []]);
  const sections = ['reading', 'grammar', 'listening'];
  const repeated = braid(sections.map(key => (models.frequent || []).filter(model => model.targetSection === key)));
  const basic = braid(sections.map(key => [...(models[key] || [])].sort((a, b) => b.number - a.number)));
  const open = (list, minutes) => list.filter(item => !done.has(item.id)).map(item => ({ id: item.id, minutes: minutes(item) }));
  return { lessons: open(lessons, lessonMinutes), models: open([...repeated, ...basic], model => (model.questions?.length || 30) * .8) };
}

function layExamPlan(plan, today) {
  const left = Math.max(1, calcDaysRemaining(state.profile.examDate));
  let start = plan?.startDate && plan.auto ? plan.startDate : today, now = 1 - calcDaysRemaining(start);
  if (now < 1 || now - 1 + left > 90) { start = today; now = 1; plan = null; }
  const span = Math.min(left, 90), days = now - 1 + span, daySelections = {}, dailyTasks = {};
  const lessonsDone = new Set(state.completedLessons), modelsDone = new Set(state.completedHassaniModels || []);
  const done = new Set([...lessonsDone, ...modelsDone]);
  for (let day = 1; plan && day <= now; day++) {
    const kept = plan.daySelections?.[day] || {}, tasks = (plan.dailyTasks?.[day] || []).filter(task => task?.done);
    const lessonIds = (kept.lessonIds || []).filter(id => lessonsDone.has(id) || kept.completedLessonIds?.includes(id));
    const modelIds = (kept.modelIds || []).filter(id => modelsDone.has(id) || kept.completedModelIds?.includes(id));
    [...lessonIds, ...modelIds].forEach(id => done.add(id));
    if (lessonIds.length || modelIds.length) daySelections[day] = { lessonIds, modelIds, completedLessonIds: lessonIds, completedModelIds: modelIds };
    if (tasks.length) dailyTasks[day] = tasks;
  }
  const { lessons, models } = examPlanQueues(span, done);
  const daily = span <= 12 ? 110 : span <= 30 ? 90 : 60;
  let lessonsLeft = span === 1 ? 0 : span <= 12 ? span * daily * .45 : Infinity;   // with little time left, solving comes before watching
  const small = new Set(span >= 4 ? [Math.round(span / 3), ...(span > 20 ? [Math.round(span * 2 / 3)] : [])] : []), full = span >= 5 ? span - 2 : 0;
  for (let step = 1; step <= span; step++) {
    const day = now - 1 + step, last = span > 1 && step === span, tasks = dailyTasks[day] ||= [];
    const add = (go, text) => { if (!tasks.some(task => task.go === go)) tasks.push({ id: `auto-${start}-${day}-${go}`, text, done: false, go }); };
    if (step === full) add('mock-100', 'المحاكي الأساسي: 100 سؤال');
    else if (small.has(step)) add('mock-50', 'المحاكي الصغير: 50 سؤالًا');
    if (last || step % 3 === 0 || span === 1) add('mistakes', last ? 'مراجعة خفيفة لبنك الأخطاء قبل الاختبار' : 'راجع بنك الأخطاء');
    if (!last && step % 2 === 0) add('listening', 'تدريب استماع: مقطعان');
    const day0 = daySelections[day] || { lessonIds: [], modelIds: [], completedLessonIds: [], completedModelIds: [] };
    let room = last || step === full ? 0 : (span === 1 ? 35 : daily) - tasks.reduce((sum, task) => sum + (PLAN_TASK_MINUTES[task.go] || 0), 0), watching = 0;
    const newLessons = [], newModels = [];
    while (lessons.length && newLessons.length < 2 && lessonsLeft > 0 && room > 20 && (small.has(step) ? lessons[0].minutes <= room : !watching || watching + lessons[0].minutes <= daily * .5)) {
      const { id, minutes } = lessons.shift();
      newLessons.push(id); watching += minutes; lessonsLeft -= minutes; room -= minutes;
    }
    while (models.length && (models[0].minutes <= room + 8 || !newLessons.length && !newModels.length && room > 0)) { const { id, minutes } = models.shift(); newModels.push(id); room -= minutes; }
    daySelections[day] = { ...day0, lessonIds: [...day0.lessonIds, ...newLessons], modelIds: [...day0.modelIds, ...newModels] };
  }
  return { active: true, title: EXAM_PLAN_TITLE, days, curriculumPerDay: ['grammar', 'reading', 'listening'], dailyTasks, daySelections,
    startDate: start, auto: true, builtOn: today, builtFor: state.profile.examDate };
}

function planHasMissed(plan) {
  const progress = getPlanTaskProgress(), now = planDayToday(plan);
  return Object.entries(progress.byDay || {}).some(([day, row]) => Number(day) < now && row.doneItems < row.totalItems);
}

// Called before the plan is shown anywhere. It changes something only on a new day, for a new exam date, or for a student without a plan.
function ensureExamPlan() {
  if (!state.onboarded || isSyncingFromCloud || currentUser && !canSync(currentUser.id) || runnerSession) return;
  const today = formatFutureDateISO(0), ahead = Boolean(state.profile?.examDate) && calcDaysRemaining(state.profile.examDate) >= 0;
  let plan = state.customPlan, changed = false;
  if (ahead && !plan?.active) {
    if (hasMeaningfulCustomPlanContent(plan)) state.savedCustomPlans = [{ id: `plan-${Date.now()}`, savedAt: '', plan: { ...structuredClone(plan), active: false } }, ...(state.savedCustomPlans || [])];
    plan = layExamPlan(null, today); changed = true;
  } else if (ahead && plan.auto && (plan.builtFor !== state.profile.examDate || plan.builtOn !== today)) {
    plan = plan.builtFor !== state.profile.examDate || planHasMissed(plan) ? layExamPlan(plan, today) : { ...plan, builtOn: today }; changed = true;
  } else if (plan?.active && !plan.startDate) {
    // A plan from before the days had dates: today is the first day in it that is not finished.
    const { byDay } = getPlanTaskProgress(), open = Object.keys(byDay).map(Number).find(day => byDay[day].doneItems < byDay[day].totalItems) || 1;
    plan = { ...plan, startDate: formatFutureDateISO(1 - open) }; changed = true;
  }
  if (changed) { state.customPlan = plan; generatedPlanShareCode = ''; saveState(); }
  const seen = [plan?.startDate, plan?.title, plan?.days, today, currentUser?.id].join('|');
  if (seen !== planSeen) { planSeen = seen; selectedCustomPlanDay = planDayToday(plan); }
}

// The places that a task of the plan leads to.
const PLAN_TASK_GO = {
  'mock-50': () => navigateTo('mocks'), 'mock-100': () => navigateTo('mocks'), mistakes: () => navigateTo('mistakes'),
  listening: () => openFAQDestination('plan:listening-training')
};
function openPlanTask(go) { PLAN_TASK_GO[go]?.(); }

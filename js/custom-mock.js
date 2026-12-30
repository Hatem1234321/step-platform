/* Two more ways to use the simulator: one section with its own questions and time, and an exam to the student's own measure.
   Their results are kept apart, so that the results of the full simulator stay comparable. */
const EXAM_PARTS = {
  listening: { name: 'الاستماع', questions: 20, minutes: 30, least: 10, most: 40, each: 90 },   // fewer cannot be made of whole recordings
  reading: { name: 'القراءة', questions: 40, minutes: 60, most: 60, each: 90 },
  grammar: { name: 'القرامر', questions: 40, minutes: 40, most: 80, each: 60 }
};
// Where the questions of a section come from. The models' listening questions were collected without their recordings.
const EXAM_SOURCES = {
  listening: { all: 'مقاطع المنصة', frequent: 'الأكثر تكرارًا، بدون صوت', basic: 'النماذج، بدون صوت' },
  reading: { all: 'منوّعة', frequent: 'الأكثر تكرارًا', basic: 'النماذج', own: 'محاكية من إعداد المنصة' },
  grammar: { all: 'منوّعة', frequent: 'الأكثر تكرارًا', basic: 'النماذج', own: 'محاكية من إعداد المنصة' }
};
const isSilent = (part, from) => part === 'listening' && from !== 'all';
const examSeconds = (part, from) => isSilent(part, from) ? 60 : EXAM_PARTS[part].each;
const leastOf = (part, from) => isSilent(part, from) ? 5 : EXAM_PARTS[part].least || 5;
const sectionExamKey = part => 'mock-section:' + part;
const CUSTOM_EXAM_KEY = 'mock-custom:custom';
const CUSTOM_EXAM_START = { listening: 0, reading: 20, grammar: 20, instant: false, timed: true };
function customExamSetup() {
  const kept = { ...CUSTOM_EXAM_START, ...state.customExam }, from = {}, setup = { from, instant: Boolean(kept.instant), timed: Boolean(kept.timed) };
  for (const [part, { most }] of Object.entries(EXAM_PARTS)) {
    const wished = kept.from?.[part] ?? (part === 'listening' ? 'all' : kept.source);   // one choice for every section, from before each had its own
    from[part] = Object.hasOwn(EXAM_SOURCES[part], wished || '') ? wished : 'all';
    const n = Math.round(Number(kept[part]) / 5) * 5 || 0;
    setup[part] = n < leastOf(part, from[part]) ? 0 : Math.min(most, n);
  }
  return setup;
}
// Five reading questions have seven minutes and a half, and that is what is written.
const examTime = seconds => minutesText(Math.floor(seconds / 60), 1) + (seconds % 60 ? ' ونصف' : '');

function examTag(questions, part, more) {
  return questions.map(q => ({ ...q, examSection: part, examPart: 1, sourceType: q.sourceType || 'unit', originalQuestionId: q.originalQuestionId || q.id, id: `${part}:${q.modelId || 'bank'}:${q.id}`, ...more }));
}
// Without a recording the question and its choices are all there is; one whose source gives only the answer gets the choices of the quizzes.
function silentListening(from) {
  const bank = window.HASSANI_MODELS_DATA || {}, models = from === 'basic' ? bank.listening || [] : (bank.frequent || []).filter(model => model.targetSection === 'listening');
  return models.flatMap(model => model.questions.map(q => withQuizChoices({ ...q, modelId: q.modelId || model.id }))).filter(q => !q.audio && q.options.length > 2 && isGradableQuizQuestion(q) && String(q.prompt || '').trim());
}
// Whole passages and recordings stay together. What the last attempt asked is left out as long as enough is left without it.
function customExamQuestions(setup, last = []) {
  const pools = getMockQuestionPools(), asked = new Set(last), out = [];
  for (const part of Object.keys(EXAM_PARTS)) {
    const count = Number(setup[part]) || 0;
    if (!count) continue;
    const source = setup.from[part], silent = isSilent(part, source), from = silent ? [source] : part === 'listening' ? ['own'] : source === 'all' ? ['own', 'basic', 'frequent'] : [source], seen = new Set();
    const bank = silent ? { [source]: { listening: silentListening(source) } } : pools;
    const choose = fresh => {
      seen.clear();
      const pool = Object.fromEntries(from.map(key => [key, uniqueQuizQuestions((bank[key][part] || []).filter(q => !fresh || !asked.has(quizQuestionKey(q))), seen)]));
      const pick = (list, n) => part === 'grammar' ? list.some(q => q.rule) ? pickAcrossRules(list, n) : pickRandomSample(list, n) : selectMockReading(list, n);
      if (from.length > 1) {
        const share = MOCK_SHARES[part], own = Math.round(count * share.own / 100), basic = Math.round(count * share.basic / 100);
        const mixed = [...(part === 'reading' ? examReading(pool.own, own) : pick(pool.own, own)), ...pick(pool.basic, basic), ...pick(pool.frequent, count - own - basic)];
        if (mixed.length === count) return mixed;
      }
      return part === 'reading' && source === 'own' ? examReading(pool.own, count) : pick(from.flatMap(key => pool[key]), count);
    };
    let chosen = asked.size ? choose(true) : [];
    if (chosen.length !== count) chosen = choose(false);
    if (chosen.length !== count) return [];
    if (part === 'grammar') chosen = pickRandomSample(chosen, chosen.length);
    out.push(...examTag(chosen, part, { examSeconds: setup.timed ? count * examSeconds(part, source) : 0 }));
  }
  return out;
}
const savedExam = key => { const saved = getSavedRunnerProgress(key); return saved && !saved.completed && saved.mockQuestions?.length ? saved : null; };
function runExam(config, saved) {
  if (config.questions.some(q => q.audio) && config.mode === 'mock_quiz') readyExamSound();   // while the press that opened the exam still counts
  if (saved) { startRunner({ ...config, resumeSession: saved }); return; }
  clearRunnerProgress(config.progressKey);
  startRunner(config);
  state.mockLastQuestionIds = { ...state.mockLastQuestionIds, [config.progressKey]: config.questions.map(quizQuestionKey) };
  saveState();
}

function openSectionMock(part) {
  const { name, questions, minutes } = EXAM_PARTS[part], key = sectionExamKey(part), saved = savedExam(key);
  const config = { mode: 'mock_quiz', kind: 'section', section: part, sectionLabel: 'محاكي قسم واحد', title: `محاكي قسم ${name}`, lessonId: null, progressKey: key };
  planSheet(config.title, `<p>${arabicCount(questions, 'سؤال', 'سؤالان', 'أسئلة', 'سؤالًا')} في ${arabicCount(minutes, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')}، مثل هذا القسم في المحاكي الأساسي. التصحيح بعد أن تنهيه.</p>
    <div class="exam-door">${saved ? `<button type="button" class="accent-btn" data-go="on">أكمل محاولتك (${Number(saved.answeredCount) || 0} من ${Number(saved.total) || 0})</button><button type="button" class="subtle-box" data-go="new">ابدأ محاولة جديدة</button>` : '<button type="button" class="accent-btn" data-go="new">بدء الاختبار</button>'}</div>`, button => {
    if (button.dataset.go === 'on') { runExam({ ...config, questions: restoreReadingContext(saved.mockQuestions) }, saved); return; }
    const made = generateFreshMockQuestions(100, state.mockLastQuestionIds?.[key] || []).filter(q => q.examSection === part);
    if (made.length !== questions) { showToast('تعذّر تكوين الاختبار. حدّث الصفحة وحاول مرة ثانية.'); return; }
    runExam({ ...config, questions: made });
  });
}

function customExamConfig(setup, questions) {
  const parts = Object.keys(EXAM_PARTS).filter(part => questions.some(q => q.examSection === part));
  return { mode: setup.instant ? 'custom_quiz' : 'mock_quiz', kind: 'custom', section: parts.length === 1 ? parts[0] : 'mixed', sectionLabel: parts.map(part => EXAM_PARTS[part].name).join(' · '), title: 'محاكي مخصص',
    lessonId: null, progressKey: CUSTOM_EXAM_KEY, questions, limitSeconds: setup.instant && setup.timed ? parts.reduce((sum, part) => sum + questions.filter(q => q.examSection === part).length * examSeconds(part, setup.from[part]), 0) : 0 };
}
function continueCustomMock() {
  const saved = savedExam(CUSTOM_EXAM_KEY);
  if (!saved) { openCustomMock(); return; }
  const questions = restoreReadingContext(saved.mockQuestions);
  runExam({ ...customExamConfig({ instant: saved.mode === 'custom_quiz' }, questions), limitSeconds: saved.limitSeconds || 0 }, saved);
}
function openCustomMock() {
  const saved = savedExam(CUSTOM_EXAM_KEY), body = () => {
    const setup = customExamSetup(), total = Object.keys(EXAM_PARTS).reduce((sum, part) => sum + setup[part], 0);
    const seconds = Object.keys(EXAM_PARTS).reduce((sum, part) => sum + setup[part] * examSeconds(part, setup.from[part]), 0);
    const pair = (key, on, off) => `<div class="exam-pair">${[[true, on], [false, off]].map(([value, label]) => `<button type="button" class="${setup[key] === value ? 'accent-btn' : 'subtle-box'}" data-set="${key}" data-value="${value ? 1 : ''}" aria-pressed="${setup[key] === value}">${label}</button>`).join('')}</div>`;
    return `${saved ? `<div class="exam-door"><button type="button" class="elevated-box" data-go="on">أكمل محاولتك السابقة (${Number(saved.answeredCount) || 0} من ${Number(saved.total) || 0})</button></div>` : ''}
      <h3>كم سؤالًا من كل قسم؟ ومن أين؟</h3>${Object.entries(EXAM_PARTS).map(([part, { name, most }]) => `<div class="exam-part"><div class="exam-count"><span>${name}</span><button type="button" class="elevated-box" data-part="${part}" data-by="-5" aria-label="أقل من ${name}"${setup[part] ? '' : ' disabled'}>−</button><b>${setup[part]}</b><button type="button" class="elevated-box" data-part="${part}" data-by="5" aria-label="أكثر من ${name}"${setup[part] < most ? '' : ' disabled'}>+</button></div>
        ${setup[part] ? `<select class="subtle-box" data-from="${part}" aria-label="مصدر أسئلة ${name}">${Object.entries(EXAM_SOURCES[part]).map(([value, label]) => `<option value="${value}"${setup.from[part] === value ? ' selected' : ''}>${label}</option>`).join('')}</select>${isSilent(part, setup.from[part]) ? '<p class="exam-silent">بلا صوت: يظهر لك السؤال وخياراته فقط.</p>' : ''}` : ''}</div>`).join('')}
      <h3>التصحيح</h3>${pair('instant', 'بعد كل سؤال', 'في النهاية')}
      <h3>الوقت</h3>${pair('timed', 'بوقت', 'بدون وقت')}
      <p class="exam-total">${total ? `${arabicCount(total, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')}${setup.timed ? '، ' + examTime(seconds) : '، بدون وقت'}` : 'اختر سؤالًا من قسم واحد على الأقل'}</p>
      <div class="exam-door"><button type="button" class="accent-btn" data-go="new"${total ? '' : ' disabled'}>بدء الاختبار</button></div>`;
  };
  const paint = (box, same) => { const top = box.scrollTop; box.querySelector('.plan-sheet-body').innerHTML = body(); box.scrollTop = top; box.querySelector(same)?.focus({ preventScroll: true }); };
  const keep = setup => { state.customExam = setup; saveState(); };
  const sheet = planSheet('محاكي مخصص', body(), (button, close, box) => {
    const { part, by, set, value, go } = button.dataset, setup = customExamSetup();
    if (go === 'on') { continueCustomMock(); return; }
    if (go === 'new') {
      const questions = customExamQuestions(setup, state.mockLastQuestionIds?.[CUSTOM_EXAM_KEY]);
      if (!questions.length) { showToast('لا تكفي الأسئلة لهذا العدد. قلّل العدد أو غيّر مصدرها.'); return true; }
      runExam(customExamConfig(setup, questions)); return;
    }
    if (part) { const n = setup[part] + Number(by), least = leastOf(part, setup.from[part]), { most } = EXAM_PARTS[part]; setup[part] = n < least ? Number(by) > 0 ? least : 0 : Math.min(most, n); }
    else if (set) setup[set] = Boolean(value);
    keep(setup);
    paint(box, part ? `[data-part="${part}"][data-by="${by}"]` : `[data-set="${set}"][data-value="${value}"]`);
    return true;
  });
  sheet.addEventListener('change', async event => {
    const part = event.target.dataset.from, value = event.target.value;
    if (!part) return;
    const agreed = !isSilent(part, value) || isSilent(part, customExamSetup().from[part]) || await askInWindow('استماع بدون صوت', 'أسئلة الاستماع في النماذج ليس لها مقاطع صوتية. يظهر لك السؤال وخياراته مكتوبة فقط. للتدرب بالصوت اختر «مقاطع المنصة».', 'أكمل بدون صوت', true);
    const setup = customExamSetup();
    if (agreed) { setup.from = { ...setup.from, [part]: value }; setup[part] = Math.max(setup[part], leastOf(part, value)); keep(setup); }
    if (sheet.isConnected) paint(sheet, `[data-from="${part}"]`);
  });
}
function moreMocks() {
  const custom = savedExam(CUSTOM_EXAM_KEY);
  return `<article class="subtle-box rounded-2xl p-5 space-y-4"><h2 class="font-bold text-lg">محاكي قسم واحد</h2><p class="text-sm leading-7" style="color:var(--text-secondary)">أسئلة قسم واحد ووقته كاملين.</p>
      <div class="exam-parts">${Object.entries(EXAM_PARTS).map(([part, { name, minutes }]) => `<button type="button" class="accent-btn" onclick="openSectionMock('${part}')">${name}<small>${savedExam(sectionExamKey(part)) ? 'لم يكتمل' : arabicCount(minutes, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')}</small></button>`).join('')}</div></article>
    <article class="subtle-box rounded-2xl p-5 space-y-4"><h2 class="font-bold text-lg">محاكي مخصص</h2><p class="text-sm leading-7" style="color:var(--text-secondary)">تختار الأقسام وعدد الأسئلة، والتصحيح الفوري، وبوقت أو بدونه.</p>
      <div class="flex flex-wrap items-center gap-3">${custom ? '<button type="button" onclick="continueCustomMock()" class="accent-btn rounded-xl px-6 py-3 text-sm font-bold">أكمل المحاكي المخصص</button><button type="button" onclick="openCustomMock()" class="subtle-box rounded-xl px-4 py-3 text-sm">اختبار جديد</button>' : '<button type="button" onclick="openCustomMock()" class="accent-btn rounded-xl px-6 py-3 text-sm font-bold">خصّص اختبارك</button>'}</div></article>`;
}

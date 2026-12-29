// ================= إعدادات Supabase والمصادقة =================
const SUPABASE_URL = 'https://tucbszsepxqcfpmhymnw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_5JWAuDLjBkpvsefbZxeR7A_8UqpsYeV';

const LOCAL_PROGRESS_KEY = 'step_platform_local_progress';
const GUEST_STORAGE_KEY = 'step_study_platform_guest_v1';
const USER_STORAGE_PREFIX = 'step_study_platform_user_';
const USER_ONBOARDED_PREFIX = 'step_study_platform_onboarded_';
const ACTIVE_VIEW_KEY = 'step_platform_active_view_v1';
const DEFAULT_ACCENT_COLOR = '#34395f';
const MOCK_EXAMS_ENABLED = true;

/* sets:start */
// The most repeated questions come in sets of 30, and the last set takes what is left. A passage is never cut in two and a set never asks the same thing twice.
// One character for each question, in the order of the file: the number of its set. The membership is fixed, so saved progress always finds its questions.
const FREQUENT_SETS = {
  grammar: '000000000000000000000000000000111111111111111111111111111111222222222222222222223222222222233333333333333333333333333333444444444444444444444444444444555555555555555555555555555555666766666666666666666766666666667777777877777777777777777777788888888888888888888888888888999999999999999999999999999aa999aaaaaaaaaaaaaaaaaaaaaaaaaaaabbbbbbbbbbbbbbbbbbbbbbbbbbbbbbccccccccccccccccccccccccccccccdddddddddddddddddddddddddddddedeeeeeeeeeeeeeeeeeeeeeeeeeeeeeffffffffffffffffffffffffffffffgggggggggggggggggggggggggggggghhhhhhhhhhhhhhhhhhhhhhhhhhhhhhiiiiiiiiiiiiiiiiiiijjjjjjjjjjjjjjjjjjjjjjjjjjjjjj',
  reading: '00000000000000000000000000001111111111111111111111111111122220022222222222222222222212333333333333322223333333333333333444444444444444444444444444455555555555555555555555555556666666666346666556666666666777777777777777777777777777766668888888888888888999999999999999999998888aaaaaaaaaaaa888888999999994668888aaaaaaaaaaaaaaaaaabbbbb77bbbbbbbbbb99bbbbbbbbbbbbcccccbbbccccccccccccccccccccccdddddddddddddddddddddcccddddddddeeeeeeeeeeeedeeeeeeeeeeeeeeeeefffffffffffffffefffffffffffffgggggggfggggggggggfgggggggggggghhhhhhhhhhhhhhhhhhhhhhhhhhhhhghhhhhiiiijjjjjjjjjjjjjjjjj',
  listening: '00000000000000000000000000011110111111100111111111111111112221122222222222222222222222222233333333333333333333333333333444444434'
};
const arabicCount = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : `${n} ${n % 100 > 2 && n % 100 < 11 ? few : many}`;
const FREQUENT_NAMES = { grammar: 'القرامر الأكثر تكرارًا', reading: 'القطع المكررة', listening: 'الاستماع الأكثر تكرارًا' };
const frequentSetId = (key, number) => `hassani-frequent-${key}-set-${number}`;
function frequentParts() {
  const source = window.STEP_FREQUENT || [], result = [];
  for (const key of ['grammar', 'reading', 'listening']) {
    const groups = source.filter(g => g.key === key), rows = groups.flatMap(g => g.questions.map(q => ({ q, group: g })));
    const plan = FREQUENT_SETS[key].length === rows.length ? [...FREQUENT_SETS[key]].map(c => parseInt(c, 36)) : rows.map((_, i) => Math.floor(i / 30));
    const sets = [];
    rows.forEach((row, i) => { (sets[plan[i]] ||= []).push(row); });
    // A later model brings its own file and its own credit: as a set of its own, or as questions added to a passage that was there.
    sets.forEach((set, i) => {
      const { group } = set[0], fileOf = r => r.q.pdf || r.group.pdf, credits = set.map(r => groups.find(g => g.pdf === fileOf(r))?.credit || r.group.credit);
      result.push({ ...group, title: `الجزء ${i + 1} · ${FREQUENT_NAMES[key]}${group.added ? ` · نموذج ${group.added}` : ''}`, number: i + 1, credit: [...new Set(credits)].join(' ومعه أسئلة من نموذج 52: '),
        page: Math.min(...set.filter(r => fileOf(r) === group.pdf).map(r => r.q.page)), questions: set.map(r => r.q), topics: key === 'grammar' ? [...new Set(set.map(r => r.group.title))] : [] });
    });
  }
  return result;
}

// The larger parts used until 2026-12-27, kept only to move saved progress into the sets.
function oldFrequentParts() {
  const old = {};
  for (const [key, parts] of [['grammar', 3], ['reading', 0], ['listening', 2]]) {
    const was = list => list.filter(q => !q.added), groups = (window.STEP_FREQUENT || []).filter(g => g.key === key && !g.added), rows = was(groups.flatMap(g => g.questions)), ids = list => was(list).map(q => q.id);
    if (!parts) { for (const g of groups) old[`hassani-frequent-${key}-pdf-${g.number}`] = { key, ids: ids(g.questions) }; continue; }
    old[key === 'grammar' ? 'hassani-frequent-grammar-mixed' : 'hassani-frequent-listening-pdf-1'] = { key, ids: ids(rows) };
    let start = 0;
    for (let i = 1; i <= parts; i++) {
      let end = Math.round(rows.length * i / parts);
      if (key === 'listening' && i < parts) {
        const cuts = [];
        for (let j = 1; j < rows.length; j++) if ((rows[j - 1].passageId || rows[j - 1].pieceName) !== (rows[j].passageId || rows[j].pieceName)) cuts.push(j);
        end = cuts.sort((a, b) => Math.abs(a - end) - Math.abs(b - end))[0] ?? rows.length;
      }
      old[`hassani-frequent-${key}-part-${i}`] = { key, ids: ids(rows.slice(start, end)) };
      start = end;
    }
  }
  return old;
}

// The quiz of a whole section is saved under the numbers of its sets. When model 52 brought set 20, an attempt at the first 19 moves on with it.
function growFrequentProgress(data) {
  const map = data.runnerProgress || {}, upTo = n => Array.from({ length: n }, (_, i) => i + 1).join('-');
  let moved = false;
  for (const section of ['grammar', 'reading']) for (const order of ['source', 'shuffle']) {
    const start = `hassani-pdf-v1:frequent:${section}:${order}:`, from = start + upTo(19), to = start + upTo(20), old = map[from];
    if (!old || typeof old !== 'object') continue;
    if (!map[to] || Date.parse(old.savedAt || 0) > Date.parse(map[to].savedAt || 0)) map[to] = { ...old, progressKey: to };
    delete map[from]; moved = true;
  }
  return moved;
}

// Moves saved plans, completions, attempts and mistakes from the old parts to the sets by question ID. Never infer answers from a position.
function migrateFrequentProgress(data) {
  const grown = growFrequentProgress(data);
  if (!/hassani-frequent-(?:grammar-(?:mixed|part)|listening-(?:pdf|part)|reading-pdf)|hassani-pdf-v1:frequent:\w+:(?:source|shuffle):(?:1|1-2|1-2-3)"/.test(JSON.stringify(data))) return grown;
  const models = (window.HASSANI_MODELS_DATA?.frequent || []), old = oldFrequentParts(), prefix = 'hassani-pdf-v1:';
  if (!models.length) return grown;
  const home = new Map(models.flatMap(m => m.questions.map(q => [q.id, m])));
  const setsOf = id => [...new Set(old[id].ids.map(q => home.get(q)).filter(Boolean))].filter(m => old[id].ids.includes(m.questions[0].id)).map(m => m.id);
  const wholly = ids => { const known = new Set(ids.filter(id => old[id]).flatMap(id => old[id].ids)); return models.filter(m => m.questions.some(q => known.has(q.id)) && m.questions.every(q => q.added || known.has(q.id))).map(m => m.id); };
  const expand = (list, how) => Array.isArray(list) && list.some(id => old[id]) ? [...new Set(list.flatMap(id => old[id] ? how(id, list) : [id]))] : list;
  data.completedHassaniModels = expand(data.completedHassaniModels, (id, list) => wholly(list));
  for (const plan of [data.customPlan, ...(data.savedCustomPlans || []).map(row => row.plan)]) {
    for (const day of Object.values(plan?.daySelections || {})) {
      const all = wholly(day.completedModelIds || []);
      day.modelIds = expand(day.modelIds, setsOf);
      day.completedModelIds = expand(day.completedModelIds, id => setsOf(id).filter(set => all.includes(set)));
    }
  }
  const map = data.runnerProgress || {}, parts = new Map(), questionOf = key => String(key).split('::').pop(), pick = (from, has) => Object.fromEntries(Object.entries(from || {}).filter(([id]) => has(id)));
  for (const [key, attempt] of Object.entries(map)) {
    if (!attempt || typeof attempt !== 'object') continue;
    const section = /^hassani-pdf-v1:frequent:(\w+):(source|shuffle):(?:1|1-2|1-2-3)$/.exec(key), single = key.startsWith(prefix) && old[key.slice(prefix.length)];
    if (!section && !single) continue;
    const order = (attempt.questionOrder || []).map(questionOf), rows = models.filter(m => m.targetSection === (section?.[1] || single.key)), every = rows.flatMap(m => m.questions);
    delete map[key];
    if (section && every.filter(q => order.includes(q.id)).length > every.length * .8) {   // the quiz of a whole section stays one attempt; it leaves out questions that repeat
      map[`${prefix}frequent:${section[1]}:${section[2]}:${rows.map(m => m.number).join('-')}`] ||= { ...attempt, progressKey: `${prefix}frequent:${section[1]}:${section[2]}:${rows.map(m => m.number).join('-')}`, total: every.length,
        questionOrder: order.filter(id => home.has(id)).map(id => home.get(id).id + '::' + id) };
      continue;
    }
    for (const model of new Set([...Object.keys(attempt.answers || {}), order[attempt.currentIndex]].map(id => home.get(id)).filter(Boolean))) {
      if (!parts.has(model)) parts.set(model, []);
      parts.get(model).push({ ...attempt, order });
    }
  }
  for (const [model, attempts] of parts) {   // a set may join the end of one old part with the start of the next
    const key = prefix + model.id, has = id => model.questions.some(q => q.id === id);
    if (map[key]) continue;
    attempts.sort((a, b) => Date.parse(a.savedAt || 0) - Date.parse(b.savedAt || 0));
    const last = attempts.at(-1), merged = name => Object.assign({}, ...attempts.map(a => pick(a[name], has))), answers = merged('answers');
    const ids = [...new Set([...attempts.flatMap(a => a.order.filter(has)), ...model.questions.map(q => q.id)])], open = ids.findIndex(id => answers[id] === undefined), focused = last.order[last.currentIndex];
    map[key] = { ...last, order: undefined, progressKey: key, modelId: model.id, title: model.title, total: model.questions.length, answers, answeredCount: Object.keys(answers).length,
      correctCount: model.questions.filter(q => answers[q.id] === q.correctIndex).length, selectedOptionText: merged('selectedOptionText'), editRevisions: merged('editRevisions'), questionOrder: ids.map(id => model.id + '::' + id),
      currentIndex: has(focused) ? ids.indexOf(focused) : Math.max(0, open), completed: open < 0 && attempts.every(a => a.completed), elapsedSeconds: has(focused) ? last.elapsedSeconds : 0 };
    delete map[key].order;
  }
  for (const item of data.mistakes?.hassani || []) {
    const model = old[item?.modelId] && home.get(item.originalQuestionId);
    if (!model) continue;
    if (item.id === item.modelId + ':' + item.originalQuestionId) item.id = model.id + ':' + item.originalQuestionId;
    if (item.source === item.modelTitle) item.source = model.title;
    item.modelId = model.id; item.modelTitle = model.title;
  }
  return true;
}
/* sets:end */
const SAFE_PLAN_LABELS = {
  quick: 'خطة مستعجلة (تأسيس سريع)',
  week: 'خطة 7 أيام',
  '15days': 'خطة 15 يوم',
  month: 'خطة 30 يوم'
};

let sbClient = null;
let currentUser = null;
let isSyncingFromCloud = false;
let accountLoadSequence = 0;
let cloudSyncTimer = null;
let hasPendingCloudWrite = false;
let cloudSaveQueue = Promise.resolve();
let guestEnteredSetup = false;
let authFormSelected = false;
let forceAuthGateScreen = false;
let guestModeTransitionPending = false;
let dataWipeTransitionPending = false;
let authMode = 'login'; // 'login' | 'signup'

const AUTH_STORAGE_KEY = 'step-auth-'+new URL(SUPABASE_URL).hostname.split('.')[0];
const ACCOUNT_DRAFT_PREFIX = 'step-pending-progress:';
let loadedAccountId=null, authWorking=false, cloudVersion=0;
let cloudError=false;
const ENDED_KEY='step-signed-out';
// Read before the library clears the address: the student came here from a link that lets them choose a new password.
const cameToReset=/[#&]type=recovery(?:&|$)/.test(location.hash);
let mailReady=false;
// Why the student is back at the door when it was not their own doing.
function doorNotice(hadSession){
  if(/(?:^|[?#&])error=/.test(location.search+location.hash)){
    const asked=location.search+location.hash;
    history.replaceState(history.state,'',location.pathname);
    if(/otp_expired|expired/.test(asked))return 'انتهت صلاحية الرابط أو استُخدم من قبل. سجّل الدخول، أو اطلب رمزاً جديداً.';
    return 'لم يكتمل تسجيل الدخول. أعد المحاولة.';
  }
  let ended=hadSession;
  try{ended=ended||sessionStorage.getItem(ENDED_KEY);sessionStorage.removeItem(ENDED_KEY)}catch{}
  return ended?'خرج حسابك من هذا الجهاز. سجّل الدخول للمتابعة من حيث توقفت.':'';
}
function removeOldData(id,withSession=false){
  if(window.stepPreview)return;
  const keys=[GUEST_STORAGE_KEY,LOCAL_PROGRESS_KEY,'step_hassani_completed_v1','runnerQuizProgressV1','hassaniReadingQuizProgress','step-feedback-receipts-v1'];
  if(id)keys.push(USER_STORAGE_PREFIX+id,USER_ONBOARDED_PREFIX+id,'runnerQuizProgressV1:user:'+id,'hassaniReadingQuizProgress:user:'+id);
  if(withSession){
    const legacy='sb-'+new URL(SUPABASE_URL).hostname.split('.')[0]+'-auth-token';
    for(const key of [legacy,AUTH_STORAGE_KEY])keys.push(key,key+'-code-verifier',key+'-user');
  }
  for(const key of keys.concat(ACTIVE_VIEW_KEY)){
    try{localStorage.removeItem(key)}catch{}
    try{sessionStorage.removeItem(key)}catch{}
  }
}
if(!window.stepPreview){
  removeOldData();
  try{
    const priorSession=sessionStorage.getItem(AUTH_STORAGE_KEY);
    if(priorSession&&!localStorage.getItem(AUTH_STORAGE_KEY))localStorage.setItem(AUTH_STORAGE_KEY,priorSession);
  }catch{}
  if(window.supabase?.createClient){
    try{
      // Keep the session available after the browser closes until the user signs out.
      sbClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{
        auth:{storage:window.localStorage,storageKey:AUTH_STORAGE_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
      });
      window.sbClient=sbClient;
    }catch{console.warn('تعذر تهيئة تسجيل الدخول في هذا المتصفح.')}
  }
}

let checkingInitialSession = Boolean(sbClient);

function getPlanDisplayName(planKey) {
  if (typeof PLAN_LABELS !== 'undefined' && PLAN_LABELS && PLAN_LABELS[planKey]) {
    return PLAN_LABELS[planKey];
  }
  return SAFE_PLAN_LABELS[planKey] || SAFE_PLAN_LABELS.month;
}

function translateAuthError(err, mode = 'login') {
  const raw = String(err?.message || err || '').toLowerCase();

  if (raw.includes('invalid login credentials') || raw.includes('invalid_credentials')) {
    if (mailReady) return 'البريد أو كلمة المرور غير صحيحة. إذا نسيتها اضغط «نسيت كلمة المرور؟».';
    return 'البريد أو كلمة المرور غير صحيحة. إذا نسيتها وبريدك من Google، ادخل بزر Google ثم غيّرها من الإعدادات.';
  }
  if (raw.includes('error sending') || raw.includes('not authorized')) {
    return 'تعذّر إرسال رسالة التأكيد الآن. حاول لاحقاً، أو ادخل بزر Google إن كان بريدك من Google.';
  }
  if (raw.includes('email not confirmed')) {
    return 'الحساب يحتاج لتأكيد البريد؛ افتح رسالة التحقق ثم ارجع إلى تبويب تسجيل الدخول.';
  }
  if (raw.includes('user already registered') || raw.includes('already exists')) {
    return 'هذا البريد له حساب من قبل. اختر «تسجيل دخول» واكتب كلمة مرورك.';
  }
  if (raw.includes('password should be at least') || raw.includes('weak_password') || err?.code==='weak_password') {
    return 'كلمة المرور ضعيفة أو قصيرة؛ استخدم 8 أحرف على الأقل.';
  }
  if (raw.includes('new password should be different')) {
    return 'كلمة المرور الجديدة يجب أن تختلف عن كلمة المرور الحالية.';
  }
  if (raw.includes('unable to validate email address') || raw.includes('invalid email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة؛ اكتب بريداً مثل name@example.com.';
  }
  if (raw.includes('rate limit') || raw.includes('too many requests')) {
    return 'محاولات كثيرة خلال وقت قصير؛ انتظر قليلاً ثم أعد المحاولة.';
  }
  if (raw.includes('network') || raw.includes('fetch')) {
    return 'تعذر الاتصال بالخادم؛ تحقق من اتصالك بالإنترنت.';
  }

  return mode === 'signup'
    ? 'تعذر إنشاء الحساب؛ تحقق من صحة البيانات وأعد المحاولة.'
    : 'تعذر تسجيل الدخول؛ تحقق من البريد الإلكتروني وكلمة المرور.';
}

function ensurePasswordHintAndErrorUi() {
  const form = document.getElementById('emailAuthForm');
  const passEl = document.getElementById('authPasswordInput');
  if (!form || !passEl) return;

  if (!document.getElementById('authPasswordRequirementHint')) {
    const hint = document.createElement('p');
    hint.id = 'authPasswordRequirementHint';
    hint.className = 'text-[11px] mt-1.5 leading-relaxed';
    hint.style.color = 'var(--text-muted)';
    hint.textContent = 'شروط كلمة المرور: 8 أحرف على الأقل (يُفضّل مزيج من أحرف وأرقام).';
    (passEl.closest('.auth-password-row')||passEl).insertAdjacentElement('afterend',hint);
  }

  if (!document.getElementById('authInlineErrorBox')) {
    const errBox = document.createElement('div');
    errBox.id = 'authInlineErrorBox';
    errBox.className = 'hidden rounded-xl px-3.5 py-2.5 text-xs font-semibold border border-rose-500/40 bg-rose-500/15 text-rose-200';
    form.appendChild(errBox);
  }
}

function setAuthInlineError(msg) {
  ensurePasswordHintAndErrorUi();
  const errBox = document.getElementById('authInlineErrorBox');
  if (!errBox) return;
  errBox.classList.remove('auth-notice');
  if (!msg) {
    errBox.textContent = '';
    errBox.classList.add('hidden');
  } else {
    errBox.textContent = msg;
    errBox.classList.remove('hidden');
  }
}

function sanitizeCustomPlanObject(rawPlan, fallbackPlan) {
  const base = fallbackPlan || {
    active: false,
    title: 'خطتي المخصصة',
    days: 15,
    curriculumPerDay: ['grammar', 'reading', 'listening'],
    dailyTasks: {},
    daySelections: {}
  };
  const parsed = rawPlan && typeof rawPlan === 'object' ? rawPlan : {};
  const daysNum = Math.max(1, Math.min(90, parseInt(parsed.days, 10) || parseInt(base.days, 10) || 15));

  return {
    active: Boolean(parsed.active),
    title: String(parsed.title || base.title || 'خطتي المخصصة').trim() || 'خطتي المخصصة',
    days: daysNum,
    curriculumPerDay: Array.isArray(parsed.curriculumPerDay) && parsed.curriculumPerDay.length
      ? parsed.curriculumPerDay
      : (Array.isArray(base.curriculumPerDay) && base.curriculumPerDay.length ? base.curriculumPerDay : ['grammar', 'reading', 'listening']),
    dailyTasks: parsed.dailyTasks && typeof parsed.dailyTasks === 'object'
      ? parsed.dailyTasks
      : {},
    daySelections: parsed.daySelections && typeof parsed.daySelections === 'object'
      ? parsed.daySelections
      : {},
    startDate: /^\d{4}-\d\d-\d\d$/.test(parsed.startDate || '') ? parsed.startDate : '',
    ...(parsed.auto ? { auto: true, builtOn: String(parsed.builtOn || ''), builtFor: String(parsed.builtFor || '') } : {})
  };
}

function sanitizeStateObject(rawState) {
  const def = getDefaultState();
  const parsed = rawState && typeof rawState === 'object' ? rawState : {};
  const rawMistakes = parsed.mistakes && typeof parsed.mistakes === 'object' ? parsed.mistakes : {};
  const hassaniMistakes = Array.isArray(rawMistakes.hassani) ? [...rawMistakes.hassani] : [];
  const curriculumMistakes = {};
  ['grammar', 'reading', 'listening'].forEach(section => {
    curriculumMistakes[section] = (Array.isArray(rawMistakes[section]) ? rawMistakes[section] : []).filter(item => {
      if (item?.sourceType === 'hassani_model') {
        if (!hassaniMistakes.some(saved => saved.id === item.id)) hassaniMistakes.push(item);
        return false;
      }
      return true;
    });
  });
  const mergedAppearance = { ...def.appearance, ...(parsed.appearance || {}) };

  const rawAccent = String(mergedAppearance.accent || '').trim();
  const isValidHex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rawAccent);
  mergedAppearance.accent = isValidHex ? rawAccent : DEFAULT_ACCENT_COLOR;

  const mergedCustomPlan = sanitizeCustomPlanObject(parsed.customPlan, def.customPlan);
  const rawSavedPlans = Array.isArray(parsed.savedCustomPlans) ? parsed.savedCustomPlans : [];
  const normalizedSavedPlans = rawSavedPlans
    .filter(p => p && typeof p === 'object')
    .map((p, idx) => ({
      id: String(p.id || `archived-plan-${idx + 1}`),
      savedAt: p.savedAt || '',
      plan: sanitizeCustomPlanObject(p.plan || p, def.customPlan)
    }));

  const mergedProfile = { ...def.profile, ...(parsed.profile || {}) };
  // The picture is kept inside the account; an address on somebody else's server is not taken.
  if (!/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(mergedProfile.avatar || '')) mergedProfile.avatar = '';
  if (!mergedProfile.examDate) {
    mergedProfile.examDate = def.profile.examDate;
  }

  return {
    ...def,
    ...parsed,
    onboarded: Boolean(parsed.onboarded),
    activePlanSection: ['quick', 'grammar', 'reading', 'listening'].includes(parsed.activePlanSection) ? parsed.activePlanSection : 'grammar',
    activeUnitsView: parsed.activeUnitsView === 'all' ? 'all' : 'plan',
    runnerProgress: parsed.runnerProgress && typeof parsed.runnerProgress === 'object' && !Array.isArray(parsed.runnerProgress) ? parsed.runnerProgress : {},
    videoPositions: Object.fromEntries(Object.entries(parsed.videoPositions || {}).filter(
      ([, seconds]) => Number.isSafeInteger(seconds) && seconds > 0
    )),
    mockLastQuestionIds: parsed.mockLastQuestionIds && typeof parsed.mockLastQuestionIds === 'object' && !Array.isArray(parsed.mockLastQuestionIds) ? parsed.mockLastQuestionIds : {},
    mockExamResults: Array.isArray(parsed.mockExamResults) ? parsed.mockExamResults.slice(0, 30) : [],
    profile: mergedProfile,
    appearance: mergedAppearance,
    customPlan: mergedCustomPlan,
    savedCustomPlans: normalizedSavedPlans,
    completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
    completedQuizzes: Array.isArray(parsed.completedQuizzes) ? parsed.completedQuizzes : [],
    listenedLessons: Array.isArray(parsed.listenedLessons) ? parsed.listenedLessons : [],
    completedHassaniModels: Array.isArray(parsed.completedHassaniModels) ? parsed.completedHassaniModels : [],
    mistakes: {
      ...curriculumMistakes,
      hassani: hassaniMistakes
    }
  };
}

function updateCloudSyncStatus(status) {
  const el = document.getElementById('cloudSyncStatus');
  if (!el) return;
  const states = {
    local: ['تقدّمك كزائر محفوظ على هذا الجهاز فقط. أنشئ حسابًا ليبقى معك على كل أجهزتك.', 'text-amber-300'],
    pending: ['جارٍ مزامنة التقدم سحابياً…', 'text-sky-300'],
    saved: ['التقدم محفوظ سحابياً لهذا الحساب', 'text-emerald-300'],
    error: ['لم يُحفظ آخر تغيير سحابيًا. أبقِ الصفحة مفتوحة وتحقق من الاتصال.', 'text-rose-300']
  };
  const [label, color] = states[status] || states.local;
  el.textContent = label;
  el.className = 'text-xs font-semibold ' + color;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
}

function canSync(id){
  return !!(id&&sbClient&&currentUser?.id===id&&loadedAccountId===id&&!isSyncingFromCloud&&!dataWipeTransitionPending);
}
function saveAccountDraft(id,progressData){
  if(!id)return;
  try{
    const draft=JSON.stringify({savedAt:new Date().toISOString(),data:sanitizeStateObject(progressData)});
    localStorage.setItem(ACCOUNT_DRAFT_PREFIX+id,draft);
    return draft;
  }
  catch(error){console.error('تعذر حفظ نسخة التقدم المحلية:',error)}
}
function saveProgressToCloud(progressData,id=currentUser?.id){
  if(!canSync(id))return Promise.resolve(false);
  clearTimeout(cloudSyncTimer);
  const version=++cloudVersion;
  const clean=structuredClone(sanitizeStateObject(progressData));
  const savedDraft=saveAccountDraft(id,clean);
  hasPendingCloudWrite=true;
  updateCloudSyncStatus('pending');
  cloudSaveQueue=cloudSaveQueue.catch(()=>false).then(async()=>{
    if(!canSync(id)||version!==cloudVersion)return false;
    try{
      const {error}=await sbClient.from('user_progress').upsert({
        user_id:id,data:clean,updated_at:new Date().toISOString()
      },{onConflict:'user_id'});
      if(error)throw error;
      if(canSync(id)&&version===cloudVersion){
        hasPendingCloudWrite=cloudError=false;
        if(localStorage.getItem(ACCOUNT_DRAFT_PREFIX+id)===savedDraft)localStorage.removeItem(ACCOUNT_DRAFT_PREFIX+id);
        updateCloudSyncStatus('saved');
      }
      return true;
    }catch{
      if(canSync(id)&&version===cloudVersion){
        hasPendingCloudWrite=cloudError=true;
        updateCloudSyncStatus('error');
        showToast('لم يكتمل الحفظ السحابي. تحقق من الاتصال قبل الخروج.');
      }
      return false;
    }
  });
  return cloudSaveQueue;
}

// Without an account the progress is kept in this browser alone, until the visitor wipes it or moves it to an account.
const GUEST_STORAGE='step-guest-progress-v1',GUEST_AWAY='step-guest-away';   // after leaving, this tab waits at the door until the visitor asks to come in
let guestSaveTimer=0;
function saveGuestNow(){
  clearTimeout(guestSaveTimer);guestSaveTimer=0;
  if(currentUser||!state.onboarded||!guestEnteredSetup||window.stepPreview||dataWipeTransitionPending)return false;
  try{localStorage.setItem(GUEST_STORAGE,JSON.stringify({id:guestTabId,savedAt:new Date().toISOString(),data:state}));return true}
  catch(error){console.error('تعذر حفظ تقدم الزائر:',error);return false}
}
function readGuest(){
  try{const kept=JSON.parse(localStorage.getItem(GUEST_STORAGE)||'null');return kept?.data?.onboarded?kept:null}catch{return null}
}
function restoreGuest(){
  const kept=readGuest();
  if(!kept||currentUser)return false;
  sessionStorage.removeItem(GUEST_AWAY);
  guestTabId=String(kept.id||guestTabId);state=sanitizeStateObject(kept.data);migrateFrequentProgress(state);activePlanSection=state.activePlanSection;
  guestEnteredSetup=true;forceAuthGateScreen=false;lastThemeKey='';applyAppearance();
  return true;
}
async function wipeGuest(){
  if(currentUser||!await askInWindow('مسح تقدم الزائر؟','يُمسح التقدم المحفوظ على هذا الجهاز كله: الدروس والأخطاء والنتائج والخطة. لا يمكن التراجع.','مسح'))return;
  clearTimeout(guestSaveTimer);guestSaveTimer=0;localStorage.removeItem(GUEST_STORAGE);guestModeTransitionPending=true;forgetSession();
}
function scheduleCloudSave(){
  tellTabs();
  const id=currentUser?.id;
  if(!id&&!guestSaveTimer)guestSaveTimer=setTimeout(saveGuestNow,250);
  if(!canSync(id))return;
  saveAccountDraft(id,state);
  ++cloudVersion;
  hasPendingCloudWrite=true;
  updateCloudSyncStatus('pending');
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer=setTimeout(()=>{if(canSync(id))saveProgressToCloud(state,id)},300);
}

function hideManualSyncButtons() {
  document.querySelectorAll('[onclick*="syncProgressNow"], #syncNowBtn, #manualSyncBtn').forEach(btn => {
    btn.classList.add('hidden');
    btn.style.display = 'none';
  });
}

async function syncProgressNow() {
  saveState();
  if (currentUser && sbClient) {
    clearTimeout(cloudSyncTimer);
    return saveProgressToCloud(state);
  }
  return false;
}

function flushPending(){
  if(hasPendingCloudWrite&&canSync(currentUser?.id))saveProgressToCloud(state);
}
window.addEventListener('online',flushPending);
function flushPageProgress() {
  saveLessonVideoPosition();
  if (guestSaveTimer) saveGuestNow();
  flushPending();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPageProgress()});
window.addEventListener('pagehide',flushPageProgress);

async function loadCloudProgress(userId) {
  if (!sbClient || !userId) return { progress: null, error: new Error('No active cloud account') };

  try {
    const { data, error } = await sbClient
      .from('user_progress')
      .select('data,updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    const progress = data?.data && typeof data.data === 'object' && Object.keys(data.data).length
      ? data.data
      : null;
    return { progress, updatedAt:data?.updated_at, error: null };
  } catch (error) {
    console.error('خطأ أثناء جلب التقدم السحابي:', error?.message || error);
    return { progress: null, error };
  }
}

function accountProfileName(user, savedName) {
  const google = user.identities?.find(identity => identity.provider === 'google')?.identity_data;
  const meta = user.user_metadata;
  return [savedName, meta?.full_name, meta?.name, google?.full_name, google?.name,
    meta?.given_name, google?.given_name].find(value => typeof value === 'string' && value.trim())?.trim() || '';
}

// The student has an account here but it cannot be opened just now: only trying again and leaving are offered, and it is tried again when the connection returns.
function holdAtDoor(on){
  document.getElementById('authGateStep').toggleAttribute('data-held',on);
  for(const key of ['retryCloud','retrySignOut'])document.getElementById(key).hidden=!on;
}
async function tryDoorAgain(){
  if(!document.getElementById('authGateStep').hasAttribute('data-held')||checkingInitialSession||isSyncingFromCloud||authWorking)return;
  if(currentUser)return applyCloudProgressToPlatform(currentUser);
  checkingInitialSession=true;syncScreens({scrollTop:false});
  const answer=await within(sbClient.auth.getSession(),9000).catch(()=>false);
  checkingInitialSession=false;
  const user=answer&&answer.data?.session?.user;
  if(currentUser)return;
  if(user){prepareAccountLoad(user);return applyCloudProgressToPlatform(user)}
  if(answer&&!answer.error){holdAtDoor(false);openWelcomeAuth('login')}
  syncScreens({scrollTop:false});
  if(answer&&!answer.error){setAuthInlineError(doorNotice(true));document.getElementById('authInlineErrorBox').classList.add('auth-notice')}
}
window.addEventListener('online',tryDoorAgain);
async function applyCloudProgressToPlatform(user){
  if(!user?.id||user.id!==currentUser?.id)return false;
  const sequence=++accountLoadSequence;
  isSyncingFromCloud=true;
  syncScreens({scrollTop:false});
  const result=await loadCloudProgress(user.id);
  if(sequence!==accountLoadSequence||currentUser?.id!==user.id)return false;
  isSyncingFromCloud=false;
  let draft;
  try{draft=JSON.parse(localStorage.getItem(ACCOUNT_DRAFT_PREFIX+user.id)||'null')}catch{}
  if(result.error){
    if(draft?.data){
      state=sanitizeStateObject(draft.data);
      loadedAccountId=user.id;
      hasPendingCloudWrite=true;
      forceAuthGateScreen=false;
      updateAuthUI(user);syncScreens({scrollTop:false});
      updateCloudSyncStatus('pending');
      return true;
    }
    loadedAccountId=null;
    forceAuthGateScreen=true;
    holdAtDoor(true);
    syncScreens();
    setAuthInlineError('تعذر تحميل تقدّم الحساب. تحقق من اتصالك ثم أعد المحاولة.');
    return false;
  }
  let legacy;
  // One-way import only of a previous version's record scoped to this authenticated UID.
  if(!result.progress)try{legacy=JSON.parse(localStorage.getItem(USER_STORAGE_PREFIX+user.id)||'null')}catch{}
  const pendingDraft=draft?.data && (!result.updatedAt || Date.parse(draft.savedAt)>Date.parse(result.updatedAt));
  state=sanitizeStateObject((pendingDraft ? draft.data : result.progress)||legacy||getDefaultState());
  let imported=false;
  try{
    const old=JSON.parse(localStorage.getItem('runnerQuizProgressV1:user:'+user.id)||'{}');
    for(const [key,attempt] of Object.entries(old||{})){
      if(!attempt?.savedAt||!Array.isArray(attempt.questionOrder)||['__proto__','constructor','prototype'].includes(key))continue;
      const saved=state.runnerProgress[key];
      if(saved&&attempt.savedAt>saved.savedAt||!saved&&!result.progress){state.runnerProgress[key]=attempt;imported=true}
    }
  }catch{}
  let guest=!result.progress&&!legacy&&!pendingDraft&&readGuest();
  if(guest&&!await askInWindow('نقل تقدم الزائر؟','على هذا الجهاز تقدّم محفوظ من وضع الزائر. إذا كان لك، ننقله إلى حسابك الجديد.','نقله إلى حسابي'))guest=null;
  if(sequence!==accountLoadSequence||currentUser?.id!==user.id)return false;
  if(guest)state=sanitizeStateObject(guest.data);
  const split=migrateFrequentProgress(state);
  const saved = result.progress || legacy;
  const name = accountProfileName(user, state.profile.name);
  const nameChanged = state.profile.name !== name;
  state.profile.name = name;
  state.onboarded = Boolean(name && (state.onboarded ||
    (saved && saved.onboarded == null && saved.profile?.name?.trim?.() && saved.profile?.examDate)));
  activePlanSection=state.activePlanSection||'grammar';
  loadedAccountId=user.id;
  holdAtDoor(false);
  hasPendingCloudWrite=cloudError=false;
  forceAuthGateScreen=false;guestEnteredSetup=!state.onboarded;
  setAuthInlineError('');
  lastThemeKey='';applyAppearance();updateAuthUI(user);syncScreens({scrollTop:false});
  if(pendingDraft||legacy||imported||split||nameChanged||guest){
    if(await saveProgressToCloud(state,user.id)){removeOldData(user.id);if(guest)localStorage.removeItem(GUEST_STORAGE)}
  }else {localStorage.removeItem(ACCOUNT_DRAFT_PREFIX+user.id);if(result.progress)removeOldData(user.id);updateCloudSyncStatus(result.progress?'saved':'pending')}
  return true;
}
function prepareAccountLoad(user) {
  if (!user?.id) return;
  const isNewAccount = currentUser?.id !== user.id;
  if (isNewAccount) {
    closeLessonVideo();
    clearTimeout(cloudSyncTimer);loadedAccountId=null;++cloudVersion;
    window.resetReportReceipts?.();
  }
  if (isNewAccount) accountLoadSequence += 1;
  currentUser = user;
  if (!isNewAccount) return;

  state = getDefaultState();
  activePlanSection = state.activePlanSection || 'grammar';
  state.onboarded = false;
  guestEnteredSetup = false;
  forceAuthGateScreen = true;
  hasPendingCloudWrite = false;
  updateAuthUI(user);
}
async function signInWithGoogle() {
  if (!sbClient) {
    showToast('خدمة الحساب غير متاحة حالياً.');
    return;
  }

  setAuthInlineError('');
  if(authWorking||isSyncingFromCloud)return;
  setLoginBusy(true, 'google');
  const { error } = await sbClient.auth.signInWithOAuth({
    provider: 'google',
    options: {
      queryParams: { prompt: 'select_account' },
      redirectTo: window.location.href.split('#')[0].split('?')[0]
    }
  }).catch(error=>({error}));

  if (error) {
    setLoginBusy(false);
    console.error('فشل تسجيل الدخول عبر Google:', error.message);
    const msg = translateAuthError(error, 'login');
    setAuthInlineError(msg);
    showToast(msg);
  }
}

function setLoginBusy(busy, way = '') {
  authWorking = busy;
  const submit = document.getElementById('emailAuthSubmitBtn'), google = document.querySelector('#google-login-btn span>span:last-child');
  if (submit) submit.textContent = busy && way === 'email' ? (authMode === 'signup' ? 'جارٍ إنشاء الحساب…' : 'جارٍ تسجيل الدخول…') : authMode === 'signup' ? 'إنشاء حساب جديد' : 'تسجيل الدخول';
  if (google) google.textContent = busy && way === 'google' ? 'جارٍ فتح Google…' : 'دخول عبر Google';
  document.querySelectorAll('#emailAuthForm button,#emailTabLogin,#emailTabSignup,#google-login-btn,#continueAsGuestBtn')
    .forEach(button => { button.disabled = busy });
}

window.addEventListener('pageshow', event => {
  if (event.persisted) setLoginBusy(false);
});

function showAuthPassword(show){
  const pass=document.getElementById('authPasswordInput');
  const button=document.getElementById('togglePassword');
  pass.type=show?'text':'password';
  button.textContent=show?'إخفاء':'إظهار';
  button.setAttribute('aria-pressed',String(show));
  button.setAttribute('aria-label',show?'إخفاء كلمة المرور':'إظهار كلمة المرور');
}
function setEmailAuthMode(mode) {
  showAuthPassword(false);
  authMode = mode === 'signup' ? 'signup' : 'login';
  ensurePasswordHintAndErrorUi();
  setAuthInlineError('');

  const signup=authMode==='signup';
  const password=document.getElementById('authPasswordInput');
  if(password){
    password.minLength=signup?8:1;
    password.autocomplete=signup?'new-password':'current-password';
  }
  const hint=document.getElementById('authPasswordRequirementHint');
  if(hint)hint.hidden=!signup;
  document.getElementById('forgotPassword')?.classList.toggle('hidden',signup||!mailReady);
  const loginTab = document.getElementById('emailTabLogin');
  const signupTab = document.getElementById('emailTabSignup');
  const submitBtn = document.getElementById('emailAuthSubmitBtn');

  if (loginTab) {
    loginTab.className = `flex-1 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition ${authMode === 'login' ? 'accent-btn' : 'subtle-box'}`;
  }
  if (signupTab) {
    signupTab.className = `flex-1 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition ${authMode === 'signup' ? 'accent-btn' : 'subtle-box'}`;
  }
  if (submitBtn) {
    submitBtn.textContent = authMode === 'signup' ? 'إنشاء حساب جديد' : 'تسجيل الدخول';
  }
  applySectionFade();
}

async function handleEmailPasswordSubmit(e) {
  if (e) e.preventDefault();
  ensurePasswordHintAndErrorUi();
  setAuthInlineError('');

  if (!sbClient) {
    const msg = 'خدمة الحساب غير متاحة حالياً.';
    setAuthInlineError(msg);
    showToast(msg);
    return;
  }

  const emailEl = document.getElementById('authEmailInput');
  const passEl = document.getElementById('authPasswordInput');
  const submitBtn = document.getElementById('emailAuthSubmitBtn');

  const email = (emailEl ? emailEl.value : '').trim().toLowerCase();
  const password = passEl ? passEl.value : '';

  if (!email) {
    const msg = 'اكتب البريد الإلكتروني أولاً.';
    setAuthInlineError(msg);
    emailEl?.focus();
    return;
  }

  if(authWorking||isSyncingFromCloud)return;
  const signup=authMode==='signup';
  if(!password||(signup&&password.length<8)){
    setAuthInlineError(signup?'استخدم كلمة مرور من 8 أحرف على الأقل.':'أدخل كلمة المرور.');
    passEl.focus();return;
  }
  setLoginBusy(true,'email');
  try{
    const result=signup
      ?await sbClient.auth.signUp({email,password,options:{emailRedirectTo:location.href.split('#')[0].split('?')[0]}})
      :await sbClient.auth.signInWithPassword({email,password});
    if(result.error)throw result.error;
    passEl.value='';showAuthPassword(false);
    const user=result.data?.session?.user;
    if(!user){
      if(signup){
        // The server answers an address that is already in use with an account that has no way in; everybody else has a code on its way.
        if(result.data?.user?.identities?.length===0)throw new Error('User already registered');
        openAuthCode('signup',{email,sent:true});
      }else setAuthInlineError('تعذّر بدء الجلسة. أعد المحاولة.');
      return;
    }
    prepareAccountLoad(user);
    if(await applyCloudProgressToPlatform(user))showToast(signup?'تم إنشاء الحساب.':'تم تسجيل الدخول.');
  }catch(err){
    if(!signup&&(err?.code==='email_not_confirmed'||/email not confirmed/i.test(err?.message||''))){
      setLoginBusy(false);openAuthCode('signup',{email});resendMailCode();return;
    }
    setAuthInlineError(translateAuthError(err,authMode));
    if(matchMedia('(pointer:fine)').matches){passEl.focus();passEl.select()}
  }
  finally{setLoginBusy(false)}
}

function forgetSession(id){
  try{sessionStorage.setItem(GUEST_AWAY,'1')}catch{}
  if(id)localStorage.removeItem(ACCOUNT_DRAFT_PREFIX+id);
  ++accountLoadSequence;++cloudVersion;
  clearTimeout(cloudSyncTimer);stopRunnerTimer();
  currentUser=null;loadedAccountId=null;runnerSession=runnerExitCheckpoint=null;
  hasPendingCloudWrite=cloudError=isSyncingFromCloud=guestEnteredSetup=false;
  forceAuthGateScreen=true;
  removeOldData(id,true);window.resetReportReceipts?.();
  state=getDefaultState();activePlanSection='grammar';activeNav='dashboard';
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  document.querySelectorAll('input:not([type=button],[type=submit]),textarea').forEach(el=>{
    if(['password','email','text','date','textarea','search'].includes(el.type))el.value='';
  });
  document.getElementById('quizRunnerView')?.classList.add('hidden');
  document.body.classList.remove('quiz-running');
  if(navigator.onLine===false){updateAuthUI(null);syncScreens();setOnboardingStep('auth');setEmailAuthMode('login');return}
  checkingInitialSession=true;syncScreens({scrollTop:false});
  // Discard hidden DOM, timers and any cached private in-memory data.
  location.replace(location.pathname);
}

// A question in the site's own window. Closing it in any other way than the second button means no.
function askInWindow(title,text,yes){
  return new Promise(done=>{
    const box=document.createElement('dialog');
    box.className='report-box report-remove';box.dir='rtl';box.setAttribute('aria-labelledby','askHeading');
    box.innerHTML=`<form method="dialog"><h2 id="askHeading">${escapeHtml(title)}</h2><p>${escapeHtml(text)}</p>
      <div><button class="subtle-box" value="cancel" autofocus>إلغاء</button><button class="remove-confirm" value="yes">${escapeHtml(yes)}</button></div></form>`;
    box.onclose=()=>{box.remove();done(box.returnValue==='yes')};
    document.body.append(box);box.showModal();
  });
}
// A silent server keeps nobody waiting: after a few seconds the answer counts as no.
const within=(task,ms)=>Promise.race([task,new Promise(done=>setTimeout(done,ms,false))]);

async function signOutUser(){
  if(authWorking||dataWipeTransitionPending||window.stepPreview)return;
  const id=currentUser?.id;
  const done=['completedLessons','completedQuizzes','completedHassaniModels','mockExamResults'].some(key=>state[key]?.length)||Object.keys(state.runnerProgress||{}).length;
  if(!id&&state.onboarded&&done&&!await askInWindow('الخروج من وضع الزائر؟','تقدّمك يبقى محفوظًا على هذا الجهاز. ترجع له من «الدخول كزائر».','خروج'))return;
  if(!id&&state.onboarded)saveGuestNow();
  authWorking=true;
  const buttons=['logout-btn','retrySignOut'].map(key=>document.getElementById(key)).filter(Boolean);
  for(const button of buttons){button.disabled=true;button.textContent='جارٍ الخروج…'}
  try{
    saveLessonVideoPosition();
    if(id&&hasPendingCloudWrite&&!(await within(saveProgressToCloud(state,id),6000))){
      if(!await askInWindow('آخر تعديل لم يُحفظ','تعذّر حفظ آخر تعديل. الخروج الآن يفقده.','خروج بدون حفظ'))return;
    }
    guestModeTransitionPending=true;
    if(id&&sbClient){
      try{await within(sbClient.auth.signOut({scope:'local'}),3000)}catch{}
    }
    forgetSession(id);
  }finally{
    authWorking=false;guestModeTransitionPending=false;
    for(const button of buttons){button.disabled=false;button.textContent='تسجيل خروج'}
  }
}
async function changeUserPassword(newPassword, confirmPassword) {
  if (!sbClient || !currentUser) {
    showToast('يجب تسجيل الدخول بحساب متصل لتغيير كلمة المرور.');
    return false;
  }

  const cleanPass = String(newPassword || '');
  const cleanConfirm = String(confirmPassword || '');

  if (cleanPass.length < 8) {
    showToast('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');
    return false;
  }

  if (cleanPass !== cleanConfirm) {
    showToast('تأكيد كلمة المرور غير مطابق لكلمة المرور الجديدة.');
    return false;
  }

  const { error } = await sbClient.auth.updateUser({ password: cleanPass });
  if (error) {
    showToast(translateAuthError(error, 'login'));
    return false;
  }

  // Whoever is still signed in with the old password, on any other device, is signed out.
  const others = await sbClient.auth.signOut({ scope: 'others' }).catch(error => ({ error }));
  showToast(others.error ? 'تم تغيير كلمة المرور بنجاح.' : 'تم تغيير كلمة المرور، وخرج حسابك من الأجهزة الأخرى.');
  return true;
}

/* mail:start */
/* A code sent by mail: a forgotten password, and the address of a new account.
   The code is typed here instead of a link being opened, because the mail of schools and companies opens every link to inspect it, and a link works only once. */
let mailStep = null;     // what the student is doing: {kind: 'recovery' | 'signup', stage: 'ask' | 'code', email, proven, until}
let mailTicker = null;

// Both steps need a service that sends mail. They appear by themselves once "Confirm email" is switched on in Supabase, which is done after that service works.
async function learnMail() {
  try {
    const answer = await fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_ANON_KEY } });
    mailReady = answer.ok && (await answer.json()).mailer_autoconfirm === false;
  } catch { /* without an answer the form stays as it is */ }
  if (mailReady) document.getElementById('forgotPassword')?.classList.toggle('hidden', authMode === 'signup');
}

const mailPart = id => document.getElementById(id);
const plainDigits = text => String(text)
  .replace(/[٠-٩]/g, digit => digit.charCodeAt(0) - 0x660)
  .replace(/[۰-۹]/g, digit => digit.charCodeAt(0) - 0x6F0)
  .replace(/\D/g, '');

function setMailMessage(text, notice = false) {
  const box = mailPart('authCodeMessage');
  box.textContent = text;
  box.classList.toggle('hidden', !text);
  box.classList.toggle('auth-notice', notice);
}

function translateMailError(error) {
  const raw = `${error?.code || ''} ${error?.message || error || ''}`.toLowerCase();
  if (raw.includes('otp_expired') || raw.includes('expired or is invalid')) {
    return 'الرمز غير صحيح أو انتهت صلاحيته. راجعه، أو اطلب رمزاً جديداً.';
  }
  if (raw.includes('rate_limit') || raw.includes('rate limit')) {
    return 'طلبات كثيرة خلال وقت قصير. انتظر قليلاً ثم أعد المحاولة.';
  }
  if (raw.includes('not_authorized') || raw.includes('not authorized') || raw.includes('error sending')) {
    return 'تعذّر إرسال الرسالة الآن. حاول لاحقاً، أو ادخل بزر Google إن كان بريدك من Google.';
  }
  if (raw.includes('email_address_invalid') || raw.includes('validate email') || raw.includes('invalid email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة؛ اكتب بريداً مثل name@example.com.';
  }
  if (/weak_password|at least|network|fetch|no answer/.test(raw)) {
    return translateAuthError(raw.includes('no answer') ? 'network' : error);
  }
  return 'تعذّر إكمال الطلب. أعد المحاولة.';
}

function drawMailWait() {
  const button = mailPart('authCodeResend');
  const left = mailStep ? Math.ceil((mailStep.until - Date.now()) / 1000) : 0;
  button.disabled = authWorking || left > 0;
  button.textContent = left > 0 ? `إعادة الإرسال بعد ${left} ث` : 'إعادة إرسال الرمز';
  if (left <= 0) clearInterval(mailTicker);
}

function waitBeforeResend(seconds) {
  mailStep.until = Date.now() + seconds * 1000;
  clearInterval(mailTicker);
  mailTicker = setInterval(drawMailWait, 1000);
}

function drawMailStep() {
  if (!mailStep) return;
  const { kind, stage, email, proven } = mailStep;
  const reset = kind === 'recovery', ask = stage === 'ask';
  const show = (id, on) => mailPart(id).classList.toggle('hidden', !on);
  mailPart('authCodeTitle').textContent = ask ? 'استعادة كلمة المرور' : proven ? 'كلمة مرور جديدة' : reset ? 'اكتب الرمز' : 'أكّد بريدك';
  mailPart('authCodeText').textContent = ask ? 'اكتب بريد حسابك، ونرسل لك رمزاً تغيّر به كلمة المرور.'
    : proven ? 'اكتب كلمة المرور الجديدة لحسابك.'
    : reset ? 'إن كان لهذا البريد حساب، تصله الآن رسالة فيها رمز. راجع أيضاً البريد غير المرغوب.'
    : 'أرسلنا لك رسالة فيها رمز. اكتبه هنا ليكتمل حسابك، وراجع أيضاً البريد غير المرغوب.';
  mailPart('authCodeSent').textContent = email;
  show('authCodeSent', !ask && Boolean(email));
  show('authCodeEmail', ask);
  show('authCodeInput', !ask && !proven);
  show('authCodePasswordRow', !ask && reset);
  show('authCodeHint', !ask && reset);
  show('authCodeResend', !ask && !proven);
  mailPart('authCodeSubmit').textContent = ask ? 'إرسال الرمز' : reset ? 'تغيير كلمة المرور' : 'تأكيد الحساب';
  drawMailWait();
}

function setMailBusy(label = '') {
  setLoginBusy(Boolean(label));
  mailPart('authCodeStep').querySelectorAll('button').forEach(button => { button.disabled = Boolean(label); });
  drawMailStep();
  if (label) mailPart('authCodeSubmit').textContent = label;
}

function showMailStep() {
  const step = mailStep;
  (window.stepMelt || (change => change()))(() => {
    if (mailStep !== step) return;
    setOnboardingStep('auth');
    drawMailStep();
    const first = [...mailPart('authCodeStep').querySelectorAll('input:not(.hidden)')].find(field => field.offsetWidth && !field.value);
    first?.focus();
  });
}

function openAuthCode(kind, { email = mailPart('authEmailInput').value.trim().toLowerCase(), sent = false, proven = false } = {}) {
  authFormSelected = true;
  mailStep = { kind, stage: kind === 'recovery' && !proven ? 'ask' : 'code', email, proven, until: 0 };
  for (const id of ['authCodeInput', 'authCodePassword']) mailPart(id).value = '';
  mailPart('authCodeEmail').value = email;
  showMailPassword(false);
  setMailMessage('');
  if (sent) waitBeforeResend(60);
  showMailStep();
}

function closeAuthCode() {
  const left = mailStep;
  if (authWorking) return;
  mailStep = null;
  clearInterval(mailTicker);
  // The code was right but no password was chosen: nobody stays signed in behind the form.
  if (left?.proven) sbClient?.auth.signOut({ scope: 'local' }).catch(() => {});
  const typed = left?.stage === 'ask' ? mailPart('authCodeEmail').value.trim() : left?.email;
  if (typed) mailPart('authEmailInput').value = typed;
  setOnboardingStep('auth');
  setEmailAuthMode(left?.kind === 'signup' ? 'signup' : 'login');
}

function showMailPassword(show = mailPart('authCodePassword').type === 'password') {
  const button = mailPart('authCodeToggle');
  mailPart('authCodePassword').type = show ? 'text' : 'password';
  button.textContent = show ? 'إخفاء' : 'إظهار';
  button.setAttribute('aria-pressed', String(show));
}

async function sendMailCode(step) {
  const back = location.href.split('#')[0].split('?')[0];
  const answer = await within(step.kind === 'recovery'
    ? sbClient.auth.resetPasswordForEmail(step.email, { redirectTo: back })
    : sbClient.auth.resend({ type: 'signup', email: step.email, options: { emailRedirectTo: back } }), 20000);
  if (!answer) throw new Error('no answer');
  // Asked again too soon: the code of a moment ago is still good, so the student goes on with that one.
  const early = /after (\d+) second/i.exec(answer.error?.message || '');
  if (answer.error && !early) throw answer.error;
  if (mailStep !== step) return;
  waitBeforeResend(early ? Number(early[1]) : 60);
  if (step.stage === 'ask') { step.stage = 'code'; showMailStep(); }
  return !early;
}

async function resendMailCode() {
  const step = mailStep;
  if (!step || authWorking) return;
  setMailMessage('');
  setMailBusy('جارٍ الإرسال…');
  try {
    const fresh = await sendMailCode(step);
    if (mailStep === step) setMailMessage(fresh ? 'أرسلنا رمزاً جديداً. استعمل آخر رمز وصلك.' : 'وصلك رمز قبل قليل وما زال صالحاً. استعمله.', true);
  } catch (error) {
    setMailMessage(translateMailError(error));
  } finally {
    setMailBusy();
  }
}

async function handleAuthCodeSubmit(event) {
  event.preventDefault();
  const step = mailStep;
  if (!step || authWorking) return;
  setMailMessage('');
  const stop = (id, text) => { setMailMessage(text); mailPart(id).focus(); };
  if (!sbClient) return setMailMessage('خدمة الحساب غير متاحة حالياً.');
  const reset = step.kind === 'recovery';
  const code = plainDigits(mailPart('authCodeInput').value), password = mailPart('authCodePassword').value;
  if (step.stage === 'ask') {
    const field = mailPart('authCodeEmail');
    step.email = field.value.trim().toLowerCase();
    if (!step.email || !field.checkValidity()) return stop('authCodeEmail', 'اكتب بريد حسابك، مثل name@example.com.');
  } else {
    if (!step.proven && code.length < 6) return stop('authCodeInput', 'اكتب الرمز كاملاً كما وصلك.');
    if (reset && password.length < 8) return stop('authCodePassword', 'استخدم كلمة مرور من 8 أحرف على الأقل.');
  }
  setMailBusy(step.stage === 'ask' ? 'جارٍ الإرسال…' : reset ? 'جارٍ تغيير كلمة المرور…' : 'جارٍ تأكيد الحساب…');
  try {
    if (step.stage === 'ask') { await sendMailCode(step); return; }
    if (!step.proven) {
      const { error } = await sbClient.auth.verifyOtp({ email: step.email, token: code, type: reset ? 'recovery' : 'email' });
      if (error) throw error;
      step.proven = true;
    }
    if (reset) {
      const { error } = await sbClient.auth.updateUser({ password });
      if (error && error.code !== 'same_password') throw error;
      await within(sbClient.auth.signOut({ scope: 'others' }), 4000).catch(() => false);
    }
    const { data: { session } } = await sbClient.auth.getSession();
    if (!session?.user) throw new Error('no session');
    mailStep = null;
    clearInterval(mailTicker);
    for (const id of ['authCodeInput', 'authCodePassword']) mailPart(id).value = '';
    prepareAccountLoad(session.user);
    if (await applyCloudProgressToPlatform(session.user)) showToast(reset ? 'تم تغيير كلمة المرور.' : 'تم تأكيد الحساب.');
  } catch (error) {
    setMailMessage(translateMailError(error));
  } finally {
    setMailBusy();
  }
}
/* mail:end */
function ensureChangePasswordUi() {
  const settingsView = document.getElementById('view-settings');
  if (!settingsView) return;

  let card = document.getElementById('changePasswordCard');
  if (!card) {
    card = document.createElement('div');
    card.id = 'changePasswordCard';
    card.className = 'surface-card rounded-2xl p-6 space-y-4';
    card.innerHTML = `
      <div class="space-y-1">
        <h3 class="text-base sm:text-lg font-bold">تغيير كلمة المرور</h3>
        <p class="text-xs" style="color: var(--text-muted);">
          تحديث كلمة المرور لحسابك الحالي (8 أحرف على الأقل).
        </p>
      </div>

      <form id="changePasswordForm" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="password"
          id="newPasswordInput"
          placeholder="كلمة المرور الجديدة"
          class="subtle-box rounded-xl px-4 py-2.5 text-xs sm:text-sm outline-none"
        />
        <input
          type="password"
          id="confirmNewPasswordInput"
          placeholder="تأكيد كلمة المرور الجديدة"
          class="subtle-box rounded-xl px-4 py-2.5 text-xs sm:text-sm outline-none"
        />
        <div class="sm:col-span-2 flex justify-end">
          <button
            type="submit"
            id="changePasswordSubmitBtn"
            class="accent-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
          >
            حفظ كلمة المرور الجديدة
          </button>
        </div>
      </form>
    `;

    settingsView.appendChild(card);
  }

  // The card may already be part of the page; its form is looked after either way.
  const form = card.querySelector('#changePasswordForm');
  if (form && !form.dataset.ready) {
    form.dataset.ready = '1';
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPassEl = document.getElementById('newPasswordInput');
      const confirmEl = document.getElementById('confirmNewPasswordInput');
      const btn = document.getElementById('changePasswordSubmitBtn');

      if (btn) btn.disabled = true;
      try {
        const ok = await changeUserPassword(newPassEl?.value, confirmEl?.value);
        if (ok) {
          if (newPassEl) newPassEl.value = '';
          if (confirmEl) confirmEl.value = '';
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  card.classList.toggle('hidden', !currentUser);
}

function openWelcomeAuth(mode) {
  authFormSelected = true;
  setOnboardingStep('auth');
  setEmailAuthMode(mode);
  document.getElementById('authEmailInput').focus();
}

function showWelcome() {
  authFormSelected = false;
  setOnboardingStep('auth');
  document.getElementById('welcomeTitle').focus();
}

function setOnboardingStep(stepName) {
  const authGate = document.getElementById('authGateStep');
  const profileSetup = document.getElementById('profileSetupStep');
  if (!authGate || !profileSetup) return;
  document.getElementById('authCodeStep').classList.toggle('hidden', !mailStep);
  if (mailStep) {
    for (const id of ['welcomeStep', 'authGateStep', 'profileSetupStep']) document.getElementById(id).classList.add('hidden');
    return;
  }

  if (stepName === 'auth' || forceAuthGateScreen) {
    const showForm = authFormSelected || Boolean(currentUser);
    const welcomeFooter = document.getElementById('welcomeFooter');
    if (!showForm && !welcomeFooter.firstElementChild) welcomeFooter.innerHTML = siteFooterHtml();
    document.getElementById('welcomeStep').classList.toggle('hidden', showForm);
    document.getElementById('backToWelcome').hidden = Boolean(currentUser);
    authGate.classList.toggle('hidden', !showForm);
    profileSetup.classList.add('hidden');
    ensurePasswordHintAndErrorUi();
    return;
  }

  const showProfile =
    stepName === 'profile' ||
    Boolean(currentUser) ||
    guestEnteredSetup;

  document.getElementById('welcomeStep').classList.add('hidden');
  authGate.classList.toggle('hidden', showProfile);
  profileSetup.classList.toggle('hidden', !showProfile);
}

async function proceedToProfileSetup(){
  if(currentUser||authWorking||isSyncingFromCloud)return;
  clearTimeout(cloudSyncTimer);++accountLoadSequence;
  hasPendingCloudWrite=false;forceAuthGateScreen=false;guestEnteredSetup=true;
  document.getElementById('emailAuthForm')?.reset();showAuthPassword(false);
  if(restoreGuest()){activeNav='dashboard';syncScreens();return}
  state=getDefaultState();activePlanSection='grammar';
  lastThemeKey='';applyAppearance();syncScreens({scrollTop:false});updateAuthUI(null);
  setOnboardingStep('profile');
}

function backToAuthGate() {
  forceAuthGateScreen = true;
  guestEnteredSetup = false;
  setOnboardingStep('auth');
}

function decodeBase64Url(value) {
  let base64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function decodeTransferPayload(raw) {
  if (raw.startsWith('STEP2-GZ-')) {
    if (typeof DecompressionStream === 'undefined') throw new Error('افتح الكود في متصفح حديث يدعم فك ضغط البيانات.');
    const compressed = decodeBase64Url(raw.slice('STEP2-GZ-'.length));
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  const clean = raw.startsWith('STEP2-') ? raw.slice(6) : raw.startsWith('STEP-') ? raw.slice(5) : raw;
  const bytes = decodeBase64Url(clean);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function showImportProgressConfirmation(onConfirm) {
  document.getElementById('importProgressConfirmDialog')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'importProgressConfirmDialog';
  overlay.className = 'fixed inset-0 z-[160] flex items-center justify-center p-4';
  overlay.style.cssText = 'background:rgba(3,7,18,.78);backdrop-filter:blur(7px)';
  overlay.innerHTML = '<section role="dialog" aria-modal="true" dir="rtl" class="surface-card w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl border" style="border-color:var(--border-color)"><div><h2 class="text-lg font-extrabold">استبدال التقدم الحالي؟</h2><p class="mt-2 text-sm leading-7" style="color:var(--text-secondary)">سيستبدل الكود بيانات التقدم المحفوظة لهذا الحساب، بما فيها الخطط وبنك الأخطاء وتقدم الكويزات. يمكنك إلغاء العملية الآن.</p></div><div class="flex flex-wrap gap-2"><button type="button" data-confirm-import class="accent-btn rounded-xl px-4 py-3 text-sm font-bold">استعادة الكود</button><button type="button" data-cancel-import class="elevated-box rounded-xl px-4 py-3 text-sm font-semibold">إلغاء</button></div></section>';
  document.body.appendChild(overlay);
  overlay.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target === overlay || target.closest('[data-cancel-import]')) {
      overlay.remove();
      return;
    }
    if (target.closest('[data-confirm-import]')) {
      overlay.remove();
      onConfirm();
    }
  });
}

async function importProgressFromInput(inputId) {
  const inp = document.getElementById(inputId);
  const raw = (inp?.value || '').trim();
  if (!raw) {
    showToast('الصق كود التقدم أولاً.');
    return;
  }

  try {
    if (raw.startsWith('PLAN-')) {
      const planData = parseShareablePlanCode(raw);
      if (!planData) throw new Error('كود الخطة غير صالح.');
      if (planData.planKey && SAFE_PLAN_LABELS[planData.planKey]) state.profile.plan = planData.planKey;
      state.customPlan = {
        ...(state.customPlan || getDefaultState().customPlan),
        active: planData.active,
        title: planData.title,
        days: planData.days,
        curriculumPerDay: planData.curriculumPerDay,
        dailyTasks: planData.dailyTasks,
        daySelections: planData.daySelections,
        startDate: formatFutureDateISO(0), auto: false
      };
      state.onboarded = !currentUser || Boolean(state.profile.name);
      saveState();
      syncScreens();
      navigateTo('dashboard');
      showToast('تم استيراد الخطة بنجاح.');
      return;
    }

    const parsed = await decodeTransferPayload(raw);
    const importedState = parsed?.appState || parsed;
    if (!importedState || typeof importedState !== 'object' || Array.isArray(importedState)) {
      throw new Error('كود التقدم غير صالح.');
    }
    const importedRunnerProgress = parsed?.runnerProgress || importedState.runnerProgress || {};

    showImportProgressConfirmation(() => {
      const previousName = state.profile.name, ownNotes = state.pdfNotes;
      state = sanitizeStateObject(importedState);
      if (ownNotes) state.pdfNotes = ownNotes; else delete state.pdfNotes;
      if (currentUser) state.profile.name = accountProfileName(currentUser, state.profile.name) || previousName;
      state.runnerProgress = importedRunnerProgress && typeof importedRunnerProgress === 'object'
        ? importedRunnerProgress
        : {};
      migrateFrequentProgress(state);
      state.onboarded = !currentUser || Boolean(state.profile.name);
      forceAuthGateScreen = false;
      guestEnteredSetup = !currentUser;

      saveState();
      applyAppearance();
      syncScreens();
      navigateTo('dashboard');
      showToast(currentUser
        ? 'تم استيراد التقدم إلى الحساب الحالي وسيتم رفعه للسحابة.'
        : 'تم استيراد التقدّم إلى هذا الجهاز.');
    });
  } catch (error) {
    console.error('تعذر استيراد التقدم:', error);
    showToast(error?.message || 'تعذر قراءة الكود؛ تأكد من نسخه كاملاً.');
  }
}
function updateAuthUI(user) {
  const topBadgeEl = document.getElementById('topbarAccountBadge');
  const loginBtn = document.getElementById('google-login-btn');
  const profileName = document.getElementById('profileDisplayName');
  const profileAccountBadge = document.getElementById('profileAccountTypeBadge');
  const topbarName = document.querySelector('[data-topbar-user-name]');
  const logoutBtn = document.getElementById('logout-btn');
  const danger=document.getElementById('accountDeleteCard');
  if(danger)danger.hidden=!user;
  const wipe=document.getElementById('wipeGuestBtn');
  if(wipe)wipe.hidden=Boolean(user);
  for (const id of ['userNameInput','profileNameInput','settingsNameInput']) {
    const input = document.getElementById(id);
    if (input) {
      input.required = Boolean(user);
      input.placeholder = user ? 'اكتب اسمك' : 'الاسم اختياري';
    }
  }
  const continueAsGuestBtn = document.getElementById('continueAsGuestBtn');
  if (continueAsGuestBtn) continueAsGuestBtn.classList.toggle('hidden', Boolean(user));

  if (user && !forceAuthGateScreen) guestEnteredSetup = true;
  if (topBadgeEl) topBadgeEl.textContent = user ? 'حساب مسجل' : 'وضع الزائر';
  if (profileName) {
    profileName.textContent = String(state.profile.name || '').trim();
  }
  if (profileAccountBadge) profileAccountBadge.textContent = user ? 'حساب مسجل' : 'زائر';
  if (topbarName) topbarName.textContent = String(state.profile.name || '').trim();

  if (loginBtn) {
    loginBtn.classList.toggle('hidden', Boolean(user));
    loginBtn.style.setProperty('display', user ? 'none' : 'flex', 'important');
    loginBtn.setAttribute('aria-hidden', String(Boolean(user)));
  }
  if (logoutBtn) {
    logoutBtn.style.setProperty('display', 'inline-flex', 'important');
    logoutBtn.textContent = 'تسجيل خروج';
    logoutBtn.style.setProperty('background-color', '#dc2626', 'important');
    logoutBtn.style.setProperty('color', '#ffffff', 'important');
    logoutBtn.style.setProperty('border', '1px solid #ef4444', 'important');
  }

  updateCloudSyncStatus(user ? (cloudError?'error':hasPendingCloudWrite||isSyncingFromCloud?'pending':'saved') : 'local');
  hideManualSyncButtons();
  ensureChangePasswordUi();

  if (!state.onboarded) {
    setOnboardingStep(forceAuthGateScreen ? 'auth' : (user || guestEnteredSetup ? 'profile' : 'auth'));
  }
}
async function initAuthAndCloudSync() {
  ensurePasswordHintAndErrorUi();
  document.getElementById('google-login-btn')?.addEventListener('click', signInWithGoogle);
  document.getElementById('logout-btn')?.addEventListener('click', signOutUser);
  document.getElementById('retrySignOut')?.addEventListener('click',signOutUser);
  document.getElementById('togglePassword')?.addEventListener('click',()=>{
    showAuthPassword(document.getElementById('authPasswordInput').type==='password');
  });
  document.getElementById('emailAuthForm')?.addEventListener('submit', handleEmailPasswordSubmit);
  document.getElementById('authPasswordInput')?.addEventListener('input', () => setAuthInlineError(''));
  setEmailAuthMode(authMode);
  hideManualSyncButtons();

  if (!sbClient) {
    if (restoreGuest()) syncScreens({ scrollTop: false });
    updateAuthUI(null);
    return;
  }

  document.getElementById('retryCloud')?.addEventListener('click',tryDoorAgain);
  // Do not await database calls while Supabase holds the auth callback lock.
  sbClient.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'){
      if(!dataWipeTransitionPending&&!guestModeTransitionPending&&currentUser){
        try{sessionStorage.setItem(ENDED_KEY,'1')}catch{}
        forgetSession(currentUser.id);
      }
      return;
    }
    if(!session?.user||mailStep||cameToReset&&!currentUser||authWorking||dataWipeTransitionPending||guestModeTransitionPending||currentUser?.id===session.user.id)return;
    const seq=accountLoadSequence;
    setTimeout(()=>{
      if(seq!==accountLoadSequence||authWorking||currentUser?.id===session.user.id)return;
      prepareAccountLoad(session.user);applyCloudProgressToPlatform(session.user);
    },0);
  });
  let session,hadSession=false;
  try{hadSession=!!localStorage.getItem(AUTH_STORAGE_KEY)}catch{}
  try{
    const answer=await within(sbClient.auth.getSession(),9000);
    if(!answer)throw new Error('no answer');
    const {data,error}=answer;
    if(error)throw error;
    session=data.session;
  }catch{
    authFormSelected=true;
    holdAtDoor(hadSession);hadSession=false;
    setAuthInlineError('تعذر الاتصال للتحقق من حسابك. تحقق من اتصالك ثم أعد المحاولة.');
  }
  checkingInitialSession=false;
  if(session?.user&&cameToReset&&!currentUser){
    openAuthCode('recovery',{email:session.user.email,proven:true});
    syncScreens({scrollTop:false});
  }else if(session?.user&&!currentUser&&!authWorking){
    prepareAccountLoad(session.user);
    await applyCloudProgressToPlatform(session.user);
  }else{
    learnMail();
    takeGuestTab();
    const notice=!session&&!currentUser&&!state.onboarded&&doorNotice(hadSession);
    // Not over a door that says why an account cannot be opened, and not in a tab that was opened to sign in.
    if(!notice&&!state.onboarded&&!cameToReset&&!document.getElementById('authGateStep').hasAttribute('data-held')&&!(tabTarget&&DOOR_STEPS.includes(tabTarget[0][0]))&&!sessionStorage.getItem(GUEST_AWAY))restoreGuest();
    if(notice)openWelcomeAuth('login');
    syncScreens({scrollTop:false});
    if(notice){setAuthInlineError(notice);document.getElementById('authInlineErrorBox').classList.add('auth-notice')}
  }
}

function getDefaultState() {
  const now = new Date();
  const future = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 25);
  const y = future.getFullYear();
  const m = String(future.getMonth() + 1).padStart(2, '0');
  const d = String(future.getDate()).padStart(2, '0');
  const defaultExam = `${y}-${m}-${d}`;

  return {
    onboarded: false,
    activePlanSection: 'grammar',
    activeUnitsView: 'plan',
    runnerProgress: {},
    videoPositions: {},
    mockLastQuestionIds: {},
    mockExamResults: [],
    profile: { name: '', examDate: defaultExam, examTime: '09:00', plan: 'month', avatar: '' },
    appearance: { mode: 'dark', accent: DEFAULT_ACCENT_COLOR },
    customPlan: {
      active: false,
      title: 'خطتي المخصصة',
      days: 15,
      curriculumPerDay: ['grammar', 'reading', 'listening'],
      dailyTasks: {},
      daySelections: {}
    },
    savedCustomPlans: [],
    completedLessons: [],
    completedQuizzes: [],
    listenedLessons: [],
    completedHassaniModels: [],
    mistakes: {
      grammar: [],
      reading: [],
      listening: [],
      hassani: []
    }
  };
}

let state = getDefaultState();
let activeNav = 'dashboard';
let activePlanSection = 'grammar';
state.activePlanSection = 'grammar';
let activeReadingTraining = false;
let activeGrammarTraining = false;
let activeListeningUnitsTab = 'strategies';
let expandedLessonId = null;
let activeLessonVideo = null;
let youtubeApiScript = null;
let activeMistakeTab = 'grammar';
let activeHassaniMistakeSection = 'reading';
let currentResetCode = '';
let pendingCompleteLessonId = null;

let runnerSession = null;
let runnerExitCheckpoint = null;
let runnerTimerInterval = null;
let runnerElapsedSeconds = 0;
let appearanceRafId = null;
let lastThemeKey = '';

function resetScrollToTop() {
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;

  const mainApp = document.getElementById('mainApp');
  if (mainApp) mainApp.scrollTop = 0;

  const viewsParent = getViewsParentContainer();
  if (viewsParent) viewsParent.scrollTop = 0;

  const sidebar = document.getElementById('sidebar') || document.querySelector('aside');
  if (sidebar) sidebar.scrollTop = 0;
}

function saveState() {
  try {
    if (state && ['quick', 'grammar', 'reading', 'listening'].includes(activePlanSection)) {
      state.activePlanSection = activePlanSection;
    }
    scheduleCloudSave();
    return true;
  } catch (error) {
    console.error('تعذر حفظ التقدم:', error);
    showToast('تعذّر تحديث التقدّم. تحقق من الاتصال.');
    return false;
  }
}
function generateVerificationCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(crypto.getRandomValues(new Uint32Array(1))[0] % chars.length);
  }
  return code;
}

/* =====================================================================
   تحديث تاريخ الاختبار والمؤقت والخطط والواجهة بشكل فوري وموحد
===================================================================== */
function syncAllExamDateInputs(dateStr) {
  ['examDateInput', 'profileExamDateInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el && dateStr) {
      el.value = dateStr;
    }
  });
}

function normalizeExamTime(time) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : '09:00';
}

function renderExamCountdown(dateStr, time = state.profile?.examTime) {
  const target = Date.parse(`${dateStr}T${normalizeExamTime(time)}:00+03:00`);
  const remainingMs = target - Date.now();
  let values = null;
  let label = 'حدد تاريخ الاختبار من الصفحة الشخصية';
  let badgeText = 'حدد موعد الاختبار';

  if (Number.isFinite(target)) {
    if (remainingMs > 0) {
      const totalSeconds = Math.ceil(remainingMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor(totalSeconds / 3600) % 24;
      const minutes = Math.floor(totalSeconds / 60) % 60;
      const seconds = totalSeconds % 60;
      const clock = [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':');

      values = [days, ...clock.split(':')];
      badgeText = `باقي ${days} يوم · \u2066${clock}\u2069`;
    } else {
      const daysPassed = Math.max(0, -calcDaysRemaining(dateStr));
      label = daysPassed ? 'يوم مضى على موعد الاختبار' : 'حان موعد الاختبار';
      badgeText = daysPassed ? `مضى ${daysPassed} يوم` : label;
    }
  }

  const countdown = document.getElementById('examCountdownUnits');
  const status = document.getElementById('daysRemainingLabel');
  if (countdown) {
    const wasHidden = countdown.hidden;
    countdown.hidden = !values;
    if (values) {
      countdown.querySelectorAll('[data-countdown-value]').forEach((element, index) => {
        const value = String(values[index]);
        if (element.textContent !== value) element.textContent = value;
      });
      if (wasHidden && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        countdown.animate?.([{ opacity: 0.75 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
    }
  }
  if (status) {
    status.hidden = Boolean(values);
    if (!values) status.textContent = label;
  }
  const mobBadge = document.getElementById('mobileDaysBadge');
  const topCountdownEl = document.getElementById('topbarExamCountdown') || document.getElementById('examCountdownBadge');
  if (mobBadge) mobBadge.textContent = badgeText;
  if (topCountdownEl) topCountdownEl.textContent = badgeText;
}

function refreshExamCountdownAndWidgets(dateStr) {
  const cleanDate = dateStr || state.profile?.examDate || '';
  const days = calcDaysRemaining(cleanDate);
  renderExamCountdown(cleanDate);

  document.querySelectorAll('[data-exam-date-display]').forEach(el => {
    el.textContent = cleanDate || 'غير محدد';
  });
  document.querySelectorAll('[data-exam-days-display]').forEach(el => {
    el.textContent = cleanDate ? String(Math.max(0, days)) : '—';
  });
}

function applyExamDateChange(newDateStr, options = {}) {
  const cleanDate = String(newDateStr || '').trim();
  if (!cleanDate && typeof options.name !== "string") return false;

  state.profile = {
    ...(state.profile || {}),
    examDate: cleanDate,
    examTime: normalizeExamTime(options.examTime ?? state.profile?.examTime)
  };

  if (options.planKey && options.planKey !== state.profile.plan) {
    state.profile.plan = options.planKey;
    applyPlanToUnitsAndSections(options.planKey);
  }
  if (typeof options.name === 'string') {
    state.profile.name = options.name.trim();
  }

  saveState();
  syncAllExamDateInputs(cleanDate);
  refreshExamCountdownAndWidgets(cleanDate);

  if (options.rerenderAll !== false) {
    renderAll();
  } else {
    renderDashboard();
    if (activeNav === 'plans' && typeof renderPlansSection === 'function') {
      renderPlansSection();
    } else if (activeNav === 'plan' && typeof renderPlanSection === 'function') {
      renderPlanSection();
    } else if (activeNav === 'profile' && typeof renderProfileSection === 'function') {
      renderProfileSection();
    }
  }

  return true;
}

/* =====================================================================
   الثيم: ألوان مبنية من اللون المختار (#4347b6 افتراضياً) + دعم الأبيض والأسود
===================================================================== */
function isDarkThemeActive() {
  return state.appearance.mode !== 'light';
}

function hexToRgb(hex) {
  const clean = String(hex || DEFAULT_ACCENT_COLOR).replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 67, g: 71, b: 182 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex(r, g, b) {
  const c = v => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [c(r), c(g), c(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex);
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const d = max - min;
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (d) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === R) h = (G - B) / d + (G < B ? 6 : 0);
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

function hsla(h, s, l, a) {
  const alpha = a === undefined ? 1 : a;
  return 'hsla(' + Math.round(h) + ', ' + s + '%, ' + l + '%, ' + alpha + ')';
}

function getPalette() {
  const dark = isDarkThemeActive();
  const rawHex = String(state.appearance.accent || DEFAULT_ACCENT_COLOR).trim();
  const hsl = hexToHsl(rawHex);
  const h = Math.round(hsl.h);
  const isNeutral = hsl.s < 8;

  if (isNeutral) {
    if (dark) {
      return {
        dark: true,
        h: 0,
        sat: 0,
        accent: '#e2e8f0',
        accentHover: '#f8fafc',
        text: '#f1f5f9',
        onAccent: '#090d16',
        textSecondary: '#cbd5e1',
        textMuted: '#94a3b8',
        border: 'rgba(148, 163, 184, 0.22)',
        bgSolid: '#090b0f',
        pageGlow:
          'radial-gradient(900px 520px at 85% -10%, rgba(255, 255, 255, 0.08), transparent 62%), ' +
          'linear-gradient(180deg, #111318 0%, #090b0f 100%)',
        sidebarBg: '#0c0e13',
        cardBg: '#13161d',
        subtleBg: '#191d26',
        priBg: '#e2e8f0',
        priHover: '#ffffff',
        secBg: 'rgba(255, 255, 255, 0.06)',
        secHover: 'rgba(255, 255, 255, 0.12)',
        secText: '#f1f5f9',
        soft: 'rgba(255, 255, 255, 0.10)',
        softBorder: 'rgba(255, 255, 255, 0.28)'
      };
    }

    return {
      dark: false,
      h: 0,
      sat: 0,
      accent: '#18181b',
      accentHover: '#27272a',
      text: '#18181b',
      onAccent: '#ffffff',
      textSecondary: '#3f3f46',
      textMuted: '#71717a',
      border: 'rgba(24, 24, 27, 0.16)',
      bgSolid: '#f4f4f5',
      pageGlow:
        'radial-gradient(900px 520px at 85% -10%, rgba(24, 24, 27, 0.08), transparent 62%), ' +
        'linear-gradient(180deg, #fafafa 0%, #f4f4f5 100%)',
      sidebarBg: '#ffffff',
      cardBg: '#ffffff',
      subtleBg: '#f4f4f5',
      priBg: '#18181b',
      priHover: '#27272a',
      secBg: 'rgba(24, 24, 27, 0.05)',
      secHover: 'rgba(24, 24, 27, 0.10)',
      secText: '#18181b',
      soft: 'rgba(24, 24, 27, 0.08)',
      softBorder: 'rgba(24, 24, 27, 0.25)'
    };
  }

  const sat = Math.max(32, Math.min(hsl.s, 72));
  const pickedL = Math.max(30, Math.min(hsl.l, 52));

  if (dark) {
    return {
      dark: true,
      h,
      sat,
      accent: hslToHex(h, sat, pickedL),
      accentHover: hslToHex(h, sat, Math.min(pickedL + 7, 70)),
      text: hslToHex(h, Math.min(sat + 10, 95), 76),
      onAccent: '#ffffff',
      textSecondary: hslToHex(h, 22, 82),
      textMuted: hslToHex(h, 16, 64),
      border: hsla(h, Math.min(sat, 55), 48, 0.28),
      bgSolid: hsla(h, Math.min(sat, 48), 7),
      pageGlow:
        'radial-gradient(960px 560px at 85% -10%, ' + hsla(h, sat, 40, 0.25) + ', transparent 64%), ' +
        'radial-gradient(760px 520px at 0% 10%, ' + hsla(h, sat, 32, 0.16) + ', transparent 62%), ' +
        'linear-gradient(180deg, ' + hsla(h, Math.min(sat, 45), 11) + ' 0%, ' + hsla(h, Math.min(sat, 45), 6) + ' 100%)',
      sidebarBg: hsla(h, Math.min(sat, 44), 8),
      cardBg: hsla(h, Math.min(sat, 36), 11),
      subtleBg: hsla(h, Math.min(sat, 34), 15),
      priBg: hslToHex(h, sat, pickedL),
      priHover: hslToHex(h, sat, Math.min(pickedL + 7, 70)),
      secBg: hsla(h, sat, 55, 0.11),
      secHover: hsla(h, sat, 55, 0.19),
      secText: hslToHex(h, 45, 92),
      soft: hsla(h, sat, 52, 0.22),
      softBorder: hsla(h, sat, 62, 0.45)
    };
  }

  return {
    dark: false,
    h,
    sat,
    accent: hslToHex(h, sat, Math.min(pickedL, 48)),
    accentHover: hslToHex(h, sat, Math.max(pickedL - 6, 28)),
    text: hslToHex(h, sat, 32),
    onAccent: '#ffffff',
    textSecondary: hslToHex(h, 24, 26),
    textMuted: hslToHex(h, 16, 44),
    border: hsla(h, Math.min(sat, 50), 42, 0.24),
    bgSolid: hsla(h, Math.min(sat, 45), 96),
    pageGlow:
      'radial-gradient(960px 560px at 85% -10%, ' + hsla(h, sat, 72, 0.42) + ', transparent 64%), ' +
      'radial-gradient(760px 520px at 0% 10%, ' + hsla(h, sat, 78, 0.30) + ', transparent 62%), ' +
      'linear-gradient(180deg, ' + hsla(h, Math.min(sat, 45), 98) + ' 0%, ' + hsla(h, Math.min(sat, 38), 94) + ' 100%)',
    sidebarBg: hsla(h, Math.min(sat, 40), 99),
    cardBg: '#ffffff',
    subtleBg: hsla(h, Math.min(sat, 42), 95),
    priBg: hslToHex(h, sat, Math.min(pickedL, 48)),
    priHover: hslToHex(h, sat, Math.max(pickedL - 6, 28)),
    secBg: hsla(h, sat, 45, 0.08),
    secHover: hsla(h, sat, 45, 0.15),
    secText: hslToHex(h, Math.min(sat, 55), 24),
    soft: hsla(h, sat, 48, 0.14),
    softBorder: hsla(h, sat, 45, 0.38)
  };
}

function injectThemeStyles() {
  if (document.getElementById('platformThemeStyles')) return;
  const style = document.createElement('style');
  style.id = 'platformThemeStyles';
  style.textContent = `
    @keyframes softSectionFadeIn {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .soft-section-fade {
      animation: softSectionFadeIn 0.2s ease-out both;
    }

    html, body { background-color: var(--bg-solid, #080d17) !important; background-image: none !important; max-width: 100%; overflow-x: hidden; }
    body::before {
      content: ''; position: fixed; inset: 0; z-index: 0;
      pointer-events: none; background: var(--page-glow);
    }
    #mainApp, #onboardingScreen { position: relative; z-index: 1; background: transparent !important; max-width: 100%; overflow-x: hidden; }

    header, #mobileHeader {
      position: relative;
      z-index: 40;
    }

    #openSidebarBtn, #mobileMenuBtn, [data-open-sidebar] {
      position: relative;
      z-index: 50;
      pointer-events: auto !important;
      touch-action: manipulation;
    }

    input, select, textarea {
      box-sizing: border-box !important;
      max-width: 100% !important;
      min-width: 0 !important;
    }
    input[type="date"] {
      display: block !important;
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      -webkit-appearance: none;
      appearance: none;
      text-align: right;
    }
    @media (max-width: 640px) {
      input[type="date"] {
        font-size: 13px !important;
        padding-left: 10px !important;
        padding-right: 10px !important;
      }
    }

    #sidebar, aside {
      background: var(--sidebar-bg) !important;
      border-color: var(--ui-border) !important;
      overflow-x: hidden !important;
    }
    @media (max-width: 1023px) {
      #sidebar, aside {
        position: fixed !important;
        top: 0;
        bottom: 0;
        right: 0;
        z-index: 9999 !important;
        transition: transform 0.25s ease;
      }
      #sidebarBackdrop {
        position: fixed !important;
        inset: 0;
        z-index: 9998 !important;
      }
    }
    #sidebar nav {
      display: flex !important;
      flex-direction: column !important;
      gap: 6px !important;
      width: 100% !important;
      max-width: 100% !important;
      overflow-x: hidden !important;
    }
    #sidebar .nav-btn {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      overflow: hidden !important;
      white-space: nowrap !important;
      flex-wrap: nowrap !important;
      box-sizing: border-box !important;
    }

    .surface-card:not([data-completed-lesson="1"]) {
      background: var(--card-bg) !important;
      border: 1px solid var(--ui-border) !important;
      box-shadow: none !important;
    }
    .subtle-box:not(button):not(a):not([data-completed-lesson="1"]) {
      background: var(--subtle-bg) !important;
      border: 1px solid var(--ui-border) !important;
    }

    .accent-btn, .nav-btn, button.subtle-box, a.subtle-box, .elevated-box,
    .plan-tab-btn, .mistake-tab-btn, .ob-plan-btn {
      background-image: none !important;
      box-shadow: none !important;
      text-shadow: none !important;
      border-radius: 12px;
      font-weight: 600;
      transition: background-color .15s ease, border-color .15s ease, color .15s ease;
    }

    .accent-btn {
      background-color: var(--pri-bg) !important;
      color: var(--on-accent, #ffffff) !important;
      border: 1px solid transparent !important;
    }
    .accent-btn:hover:not(:disabled) { background-color: var(--pri-hover) !important; }

    button.subtle-box, a.subtle-box, .elevated-box,
    .plan-tab-btn:not(.accent-btn), .mistake-tab-btn:not(.accent-btn), .ob-plan-btn:not(.accent-btn) {
      background-color: var(--sec-bg) !important;
      color: var(--sec-text) !important;
      border: 1px solid var(--ui-border) !important;
    }
    button.subtle-box:hover:not(:disabled), a.subtle-box:hover, .elevated-box:hover:not(:disabled),
    .plan-tab-btn:not(.accent-btn):hover, .mistake-tab-btn:not(.accent-btn):hover {
      background-color: var(--sec-hover) !important;
    }

    #sidebar button:not(.nav-btn),
    #closeSidebarBtn {
      position: relative;
      z-index: 10001 !important;
      pointer-events: auto !important;
      touch-action: manipulation;
    }

    .nav-btn {
      background-color: transparent !important;
      color: var(--text-secondary) !important;
      border: 1px solid transparent !important;
    }
    .nav-btn:hover { background-color: var(--sec-bg) !important; }
    .nav-btn.nav-item-active {
      background-color: var(--soft) !important;
      color: var(--accent-text) !important;
      border-color: var(--soft-border) !important;
    }

    #logout-btn {
      background-color: #dc2626 !important;
      color: #ffffff !important;
      border: 1px solid #ef4444 !important;
    }
    #logout-btn:hover {
      background-color: #b91c1c !important;
    }

    .accordion-drawer {
      display: grid;
      grid-template-rows: 0fr;
      transition: grid-template-rows 0.25s ease;
    }
    .accordion-drawer.is-open {
      grid-template-rows: 1fr;
    }
    .accordion-inner {
      overflow: hidden;
    }
    .chevron-icon {
      transition: transform 0.2s ease;
    }
    .chevron-icon.is-open-chevron {
      transform: rotate(180deg);
    }

    .accent-btn:active:not(:disabled) { transform: scale(.98); }
    button:focus-visible, a:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
  `;
  document.head.appendChild(style);
}

function triggerSoftFade(el) {
  if (!el) return;
  el.classList.remove('soft-section-fade');
  if (!document.documentElement.classList.contains('look')) void el.offsetWidth;
  el.classList.add('soft-section-fade');
}

function applySectionFade() {
  injectThemeStyles();

  const key = state.appearance.mode + '|' + state.appearance.accent;
  if (key === lastThemeKey) return;
  lastThemeKey = key;

  const p = getPalette();
  const root = document.documentElement.style;
  root.setProperty('--bg-solid', p.bgSolid);
  root.setProperty('--page-glow', p.pageGlow);
  root.setProperty('--sidebar-bg', p.sidebarBg);
  root.setProperty('--card-bg', p.cardBg);
  root.setProperty('--subtle-bg', p.subtleBg);
  root.setProperty('--ui-border', p.border);
  root.setProperty('--pri-bg', p.priBg);
  root.setProperty('--pri-hover', p.priHover);
  root.setProperty('--sec-bg', p.secBg);
  root.setProperty('--sec-hover', p.secHover);
  root.setProperty('--sec-text', p.secText);
  root.setProperty('--soft', p.soft);
  root.setProperty('--soft-border', p.softBorder);

  root.setProperty('--fade-card-bg', p.cardBg);
  root.setProperty('--fade-subtle-bg', p.subtleBg);
  root.setProperty('--fade-border', p.border);
}

function stabilizeSidebarSurface() {}

let lastWavePalette = '';
function applyWavePalette(accent, mode) {
  const key = accent + mode;
  if (key === lastWavePalette) return;
  lastWavePalette = key;
  const { h, s, l } = hexToHsl(accent);
  const chroma = Math.min(92, s * 1.65);
  const useReference = accent.toLowerCase() === DEFAULT_ACCENT_COLOR.toLowerCase();
  document.documentElement.toggleAttribute('data-reference-palette', useReference);
  const bright = useReference ? '#acafc0' : hslToHex(h, chroma, Math.min(85, 65 + l * .22));
  const deep = useReference ? '#414766' : hslToHex(h, chroma, 37);
  const ink = mode === 'dark' ? bright : deep;
  const root = document.documentElement.style;
  root.setProperty('--wave-ink', ink);
  root.setProperty('--wave-bright', bright);
  const shape = document.getElementById('step-wave-shape').outerHTML;
  const svgStart = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"';
  const symbol = svgStart+' color="'+ink+'">'+shape+'</svg>';
  root.setProperty('--study-symbol', 'url("data:image/svg+xml,'+encodeURIComponent(symbol)+'")');
}

function applyAppearance() {
  const mode = state.appearance.mode === 'light' ? 'light' : 'dark';
  const root = document.documentElement.style;
  document.documentElement.classList.toggle('dark', mode === 'dark');

  const p = getPalette();

  applyWavePalette(state.appearance.accent || DEFAULT_ACCENT_COLOR, mode);
  root.setProperty('--accent', p.accent);
  root.setProperty('--accent-hover', p.accentHover);
  root.setProperty('--accent-text', p.text);
  root.setProperty('--accent-soft', p.soft);
  root.setProperty('--accent-border', p.softBorder);
  root.setProperty('--on-accent', p.onAccent);
  root.setProperty('--text-secondary', p.textSecondary);
  root.setProperty('--text-muted', p.textMuted);
  root.setProperty('--border-color', p.border);

  let dynamicOverride = document.getElementById('dynamicAccentOverrideStyle');
  if (!dynamicOverride) {
    dynamicOverride = document.createElement('style');
    dynamicOverride.id = 'dynamicAccentOverrideStyle';
    document.head.appendChild(dynamicOverride);
  }
  dynamicOverride.textContent = `
    .accent-btn {
      background-color: ${p.priBg} !important;
      color: ${p.onAccent} !important;
    }
    .accent-btn:hover:not(:disabled) {
      background-color: ${p.priHover} !important;
    }
    .accent-badge {
      background-color: ${p.soft} !important;
      color: ${p.text} !important;
      border: 1px solid ${p.softBorder} !important;
    }
  `;

  lastThemeKey = '';
  applySectionFade();
  renderSettingsUI();
  if (activeNav === 'hassani' && typeof window.renderHassaniModelsSection === 'function') {
    window.renderHassaniModelsSection(false);
  }
}

function scheduleAppearanceUpdate() {
  if (appearanceRafId) {
    cancelAnimationFrame(appearanceRafId);
  }
  appearanceRafId = requestAnimationFrame(() => {
    appearanceRafId = null;
    applyAppearance();
  });
}

function setThemeMode(mode) {
  state.appearance.mode = mode;
  saveState();
  scheduleAppearanceUpdate();
}

function setAccentColor(hex) {
  if (!hex || typeof hex !== 'string') return;
  const clean = hex.trim();
  if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(clean)) return;

  state.appearance.accent = clean;
  lastThemeKey = '';
  saveState();
  applyAppearance();
}

function resetAccentColorToDefault() {
  state.appearance.accent = DEFAULT_ACCENT_COLOR;
  lastThemeKey = '';
  saveState();
  applyAppearance();
  showToast('تمت إعادة اللون الافتراضي للمنصة.');
}

/* =====================================================================
   بنية البيانات المركزية: النماذج + مصادر القنوات + المحاكاة + الإحصائيات
===================================================================== */
const CENTRAL_MODELS_BANK = {
  grammar: [],
  reading: [],
  listening: []
};

function registerCentralModelItem(item) {
  if (!item || !item.section) return;
  const sec = item.section;
  if (!CENTRAL_MODELS_BANK[sec]) CENTRAL_MODELS_BANK[sec] = [];
  if (!CENTRAL_MODELS_BANK[sec].some(existing => existing.id === item.id)) {
    CENTRAL_MODELS_BANK[sec].push({
      ...item,
      source: item.source || 'تجميعات ستيب الحساني',
      isFrequent: Boolean(item.isFrequent)
    });
  }
}

function getAllCentralQuestions(sectionFilter = null) {
  const sections = sectionFilter ? [sectionFilter] : ['grammar', 'reading', 'listening'];
  const collected = [];

  sections.forEach(sec => {
    const models = CENTRAL_MODELS_BANK[sec] || [];
    models.forEach(model => {
      const qs = Array.isArray(model.questions) ? model.questions : [];
      qs.forEach(q => {
        collected.push({
          ...q,
          section: q.section || sec,
          modelId: model.id,
          modelTitle: model.title,
          source: q.source || model.source || 'مصدر النموذج',
          isFrequent: Boolean(q.isFrequent ?? model.isFrequent)
        });
      });
    });
  });

  return collected;
}

function pickRandomSample(pool, count) {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(0, count));
}

function normalizeMockQuestionKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function quizQuestionKey(question) {
  const section = question.examSection || question.section || '';
  const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase()
    .replace(/['’‘`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const [firstLine, body] = String(question.prompt || '').trim().split(/\n(.*)/s);
  const prompt = normalize(question.prompt)
    .replace(/\bcapatalization\b/g, 'capitalization')
    .replace(/\bpunctiuation\b|\bpunctution\b/g, 'punctuation');
  // Short instructions can be identical across exercises whose sentences are all in the options.
  const instructionOnly = !body?.trim() && /^(?:(?:in )?which|choose|select|to which)\b/i.test(firstLine);
  const correctText = normalize(question.options?.[question.correctIndex]);
  if (section === 'grammar' && instructionOnly && correctText.split(' ').length >= 5) {
    const task = /\bcapitalization\b/.test(prompt) ? 'capitalization'
      : /\bpunctuation\b/.test(prompt) ? 'punctuation' : 'sentence';
    return JSON.stringify([section, task, correctText]);
  }
  const needsOptions = instructionOnly || section !== 'grammar' || /^(?:i don ?t know|i have no idea) where$/.test(prompt);
  const options = needsOptions ? (question.options || []).map(normalize).sort().join('|') : '';
  return JSON.stringify([section, prompt, options]);
}

function uniqueQuizQuestions(questions, seen = new Set()) {
  return questions.filter(question => {
    const key = quizQuestionKey(question);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getMockQuestionPools() {
  const bank = window.HASSANI_MODELS_DATA || {};
  const valid = q => Array.isArray(q.options) && q.options.length === 4 &&
    Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4 &&
    q.gradable !== false && String(q.prompt || '').trim() &&
    (!q.answer || q.options[q.correctIndex] === q.answer) &&
    !q.generatedDistractors && (q.section === 'reading' ||
      (q.answerSource === 'underlined' && (q.optionsSource === 'from_pdf' || /^copied/.test(String(q.optionsSource || '')))));
  const basic = {};
  const frequent = {};
  for (const section of ['listening', 'reading', 'grammar']) {
    basic[section] = (bank[section] || []).flatMap(model => model.questions || []).filter(valid)
      .map(q => ({ ...q, isFrequent: false }));
    frequent[section] = (bank.frequent || []).filter(model => model.targetSection === section)
      .flatMap(model => model.questions || []).filter(valid)
      .map(q => ({ ...q, isFrequent: true }));
  }
  // The listening questions of the models have no sound, so the simulator takes its own recordings.
  basic.listening = (window.LISTENING_BANK || []).filter(q => !LISTENING_TRAINING_IDS.has(q.passageId));   // those are for practice
  frequent.listening = [];
  // What was written for the simulator stands apart, so that an exam takes its share of it.
  const written = window.SIMULATOR_BANK || [], own = {
    listening: basic.listening,
    reading: written.filter(q => q.section === 'reading'),
    grammar: written.filter(q => q.section === 'grammar')
  };
  return { basic, frequent, own };
}

function hasMockReadingPassage(q) {
  return Boolean(q.passage?.trim() || q.passageImage);
}

function selectMockReading(questions, count) {
  const groups = new Map();
  for (const q of questions) {
    const piece = q.passageId || q.pieceName || q.passage || q.passageImage || q.id;
    const key = `${q.modelId || ''}::${normalizeMockQuestionKey(piece)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  }
  const ordered = [
    ...pickRandomSample([...groups.values()].filter(group => hasMockReadingPassage(group[0])), groups.size),
    ...pickRandomSample([...groups.values()].filter(group => !hasMockReadingPassage(group[0])), groups.size)
  ];
  const reachable = new Map([[0, []]]);
  for (const group of ordered) {
    if (group.length > count) continue;
    for (const [size, chosen] of [...reachable].sort((a,b) => b[0]-a[0])) {
      const next = size + group.length;
      if (next <= count && !reachable.has(next)) reachable.set(next, [...chosen, group]);
    }
    if (reachable.has(count)) break;
  }
  return (reachable.get(count) || []).flat();
}

// Questions of every hundred in a section, by where they come from. Listening is all from the platform's recordings.
const MOCK_SHARES = { reading: { own: 60, basic: 20, frequent: 20 }, grammar: { own: 50, basic: 30, frequent: 20 } };

// One question from every rule before a second from any.
function pickAcrossRules(questions, count) {
  const rules = new Map();
  for (const q of pickRandomSample(questions, questions.length)) rules.set(q.rule, [...(rules.get(q.rule) || []), q]);
  const order = pickRandomSample([...rules.values()], rules.size), picked = [];
  for (let turn = 0; picked.length < count && order.some(list => list[turn]); turn++) picked.push(...order.map(list => list[turn]).filter(Boolean));
  return picked.slice(0, count);
}

function generateBalancedMockQuestions(totalCount = 100, pools = getMockQuestionPools()) {
  const total = Math.max(1, Math.floor(Number(totalCount) || 100));
  const isSmall = total === 50;
  if ((!isSmall && total !== 100)) return [];
  const listeningCount = isSmall ? 10 : 20;
  const readingCount = isSmall ? 20 : 40;
  const grammarCount = isSmall ? 20 : 40;
  const share = (section, source) => (section === 'reading' ? readingCount : grammarCount) * MOCK_SHARES[section][source] / 100;
  // The most repeated come first: their pool is the smallest, and a question or a passage among them is not taken again from its own model.
  const frequentReading = selectMockReading(uniqueQuizQuestions(pools.frequent.reading), share('reading', 'frequent'));
  const readingKeys = new Set(frequentReading.map(quizQuestionKey));
  const reading = [
    ...frequentReading,
    ...selectMockReading(uniqueQuizQuestions(pools.basic.reading.filter(q => !frequentReading.some(f => f.ref === q.id || f.passage?.trim() && f.passage === q.passage)), readingKeys), share('reading', 'basic')),
    ...selectMockReading(uniqueQuizQuestions(pools.own.reading), share('reading', 'own'))
  ];
  const frequentGrammar = pickRandomSample(uniqueQuizQuestions(pools.frequent.grammar), share('grammar', 'frequent'));
  const grammarKeys = new Set(frequentGrammar.map(quizQuestionKey));
  const grammar = [
    ...frequentGrammar,
    ...pickRandomSample(uniqueQuizQuestions(pools.basic.grammar, grammarKeys), share('grammar', 'basic')),
    ...pickAcrossRules(uniqueQuizQuestions(pools.own.grammar, grammarKeys), share('grammar', 'own'))
  ];
  const listening = selectMockReading(uniqueQuizQuestions(pools.own.listening), listeningCount);   // whole recordings, with all of their questions
  if (listening.length !== listeningCount || reading.length !== readingCount || grammar.length !== grammarCount) return [];
  const shuffleQuestionGroups = (questions, section) => {
    if (section === 'grammar') return pickRandomSample(questions, questions.length);
    const groups = new Map();
    questions.forEach((q, index) => {
      const piece = q.passageId || q.pieceName || q.passage || q.modelId || `question-${index}`;
      const key = `${q.modelId || ''}::${normalizeMockQuestionKey(piece)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(q);
    });
    return pickRandomSample([...groups.values()], groups.size).flat();
  };
  const splitSection = (questions, sizes, section) => {
    const shuffled = shuffleQuestionGroups(questions, section);
    if (section === 'reading') {
      const grouped = new Map();
      for (const q of shuffled) {
        const piece = q.passageId || q.pieceName || q.passage || q.passageImage || q.id;
        const key = `${q.modelId || ''}::${normalizeMockQuestionKey(piece)}`;
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(q);
      }
      let part = 0;
      let inPart = 0;
      return [...grouped.values()].flatMap(group => {
        if (part < sizes.length - 1 && inPart > 0 && inPart + group.length > sizes[part]) {
          part += 1;
          inPart = 0;
        }
        inPart += group.length;
        return group.map(q => ({ ...q, examPart: part + 1, examTotal: total }));
      });
    }
    let offset = 0;
    return sizes.flatMap((size, idx) => shuffled.slice(offset, offset += size).map(q => ({ ...q, examPart: idx + 1, examTotal: total })));
  };
  const tag = (questions, section) => questions.map(q => ({
    ...q, examSection: section, sourceType: q.sourceType || 'unit', id: `${section}:${q.modelId || 'bank'}:${q.id}`,
    originalQuestionId: q.originalQuestionId || q.id
  }));
  return [
    ...tag(splitSection(listening, [listeningCount], 'listening'), 'listening'),
    ...tag(splitSection(reading, [readingCount], 'reading'), 'reading'),
    ...tag(splitSection(grammar, [grammarCount], 'grammar'), 'grammar')
  ];
}

function buildPublicStatsSummary(records = []) {
  return records.map(rec => ({
    displayName: rec.displayName || 'متدرب',
    plan: rec.plan || 'month',
    completedLessonsCount: Number(rec.completedLessonsCount) || 0,
    completedQuizzesCount: Number(rec.completedQuizzesCount) || 0,
    updatedAt: rec.updatedAt || null
  }));
}

/* =====================================================================
   التنقل والقوائم (الخطط فوق الإعدادات + إظهار اسم نماذج الحساني + فتح مباشر)
===================================================================== */
let isOrderingSidebar = false;

function showToast(msg) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMessage');
  if (!toast || !toastMsg) return;
  toastMsg.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(window.__toastTimeout);
  window.__toastTimeout = setTimeout(() => toast.classList.add('hidden'), 2800);
}

function findTopBrandTargets() {
  const targets = new Set();
  const titlePlaces = 'header *, nav *, aside *, #mainApp *';
  const allEls = Array.from(document.querySelectorAll('[data-brand-home], #brandTitle, #appTitle, #topBrandTitle'));
  const titleWords = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (titleWords.nextNode()) if (/منصة ستيب|STEP Platform/.test(titleWords.currentNode.data)) allEls.push(titleWords.currentNode.parentElement);

  allEls.forEach(el => {
    if (!el.matches(titlePlaces)) return;
    if (el.closest('#hatemBottomFooter')) return;
    if (el.closest('#closeSidebarBtn, #openSidebarBtn, #mobileMenuBtn, [data-close-sidebar], [data-open-sidebar]')) return;

    const directText = Array.from(el.childNodes)
      .filter(n => n.nodeType === Node.TEXT_NODE)
      .map(n => n.textContent || '')
      .join(' ')
      .trim();

    if (
      el.matches('[data-brand-home], #brandTitle, #appTitle, #topBrandTitle') ||
      /منصة ستيب|STEP Platform/.test(directText)
    ) {
      const clickable = el.matches('a, button') ? el : (el.closest('a, button') || el);
      if (!clickable.querySelector('#closeSidebarBtn, #openSidebarBtn, #mobileMenuBtn, button')) {
        targets.add(clickable);
      }
    }
  });

  return Array.from(targets);
}

document.addEventListener('click', (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;

  // 1. زر إغلاق القائمة الجانبية أو الخلفية المعتمة
  if (
    target.closest('#closeSidebarBtn, #sidebarBackdrop, [data-close-sidebar]') ||
    (target.closest('#sidebar') && target.closest('button') && !target.closest('nav') && target.id !== 'logout-btn')
  ) {
    e.preventDefault();
    e.stopPropagation();
    closeSidebar();
    return;
  }

  // 2. زر فتح القائمة في الجوال
  if (target.closest('#openSidebarBtn, #mobileMenuBtn, [data-open-sidebar], button[aria-label*="القائمة"], button[aria-label*="menu" i]')) {
    e.preventDefault();
    e.stopPropagation();
    openSidebar();
    return;
  }

  // 3. الضغط على عنوان "منصة ستيب" للعودة للرئيسية
  const brandMatch = findTopBrandTargets().find(t => t === target || t.contains(target));
  if (brandMatch) {
    e.preventDefault();
    navigateTo('dashboard');
  }
}, true);

function getTelegramIconSvg(sizeClass = 'w-4 h-4') {
  return `
    <svg class="${sizeClass} shrink-0 text-sky-400" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.944 4.668a1.5 1.5 0 0 0-1.63-.242L3.168 11.04a1.5 1.5 0 0 0 .113 2.83l4.39 1.463 1.664 5.202a1.5 1.5 0 0 0 2.548.59l2.448-2.515 4.46 3.274a1.5 1.5 0 0 0 2.365-.91l2.24-13.44a1.5 1.5 0 0 0-.4-1.556zM9.67 14.51l8.53-6.48-6.46 7.89-.25 3.1-1.82-4.51z"/>
    </svg>
  `;
}

function getTelegramMarkHtml() {
  return `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-400/35 shrink-0" title="تيليجرام">
      ${getTelegramIconSvg('w-3.5 h-3.5')}
      <span>تيليجرام</span>
    </span>
  `;
}

function applyBetaBadgeNextToPlatformName() {
  findTopBrandTargets().forEach(target => {
    const labelEl = target.matches('[data-brand-home], #brandTitle, #appTitle, #topBrandTitle')
      ? target
      : (target.querySelector('[data-brand-home], #brandTitle, #appTitle, #topBrandTitle') || target);

    if (!labelEl || labelEl.querySelector('[data-platform-beta="1"]')) return;
    const text = (labelEl.textContent || '').trim();
    if (!/منصة ستيب|STEP Platform/.test(text)) return;

    const betaSpan = document.createElement('span');
    betaSpan.dataset.platformBeta = '1';
    betaSpan.className = 'font-en text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full accent-badge align-middle mr-1.5';
    betaSpan.textContent = 'BETA';

    const textNode = Array.from(labelEl.childNodes).find(
      n => n.nodeType === Node.TEXT_NODE && /منصة ستيب|STEP Platform/.test(n.textContent || '')
    );

    if (textNode) {
      textNode.textContent = (textNode.textContent || '').replace(/\s*BETA\s*/gi, ' ').trim() + ' ';
      labelEl.insertBefore(betaSpan, textNode.nextSibling);
    } else if (!text.endsWith('BETA')) {
      labelEl.appendChild(betaSpan);
    }
  });
}

function bindTopTitleToDashboard() {
  applyBetaBadgeNextToPlatformName();
  findTopBrandTargets().forEach(target => {
    if (target.dataset.homeBound === '1') return;
    target.dataset.homeBound = '1';
    target.classList.add('cursor-pointer');
    target.setAttribute('title', 'العودة إلى الصفحة الرئيسية');
    target.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo('dashboard');
    }, true);
  });
}

function syncScreens(options = {}) {
  const shouldScrollTop = options.scrollTop !== false;
  const onboarding = document.getElementById('onboardingScreen');
  const mainApp = document.getElementById('mainApp');
  if (!onboarding || !mainApp) return;

  const loading = checkingInitialSession || isSyncingFromCloud;
  document.getElementById('platformLoading').hidden = !loading;
  if (loading) {
    onboarding.classList.add('hidden');
    mainApp.classList.add('hidden');
    return;
  }

  syncAllExamDateInputs(state.profile?.examDate || '');
  refreshExamCountdownAndWidgets(state.profile?.examDate || '');

  if (!state.onboarded || forceAuthGateScreen) {
    onboarding.classList.remove('hidden');
    mainApp.classList.add('hidden');
    const nameEl = document.getElementById('userNameInput');
    const dateEl = document.getElementById('examDateInput');
    if (nameEl) nameEl.value = state.profile.name || '';
    if (dateEl) dateEl.value = state.profile.examDate || '';
    setOnboardingStep(forceAuthGateScreen ? 'auth' : (currentUser || guestEnteredSetup ? 'profile' : 'auth'));
    applySectionFade();
    goToTabTarget(false);
  } else {
    onboarding.classList.add('hidden');
    mainApp.classList.remove('hidden');
    bindTopTitleToDashboard();
    mountCleanFooterInsideContentArea();
    renderAll();
    const restoredView = history.state?.stepView;
    if (restoredView && restoredView !== activeNav) navigateTo(restoredView, { recordHistory: false });
    goToTabTarget(true);
  }
  syncAllUserAvatarsEverywhere();
  updateAuthUI(currentUser);
  hideManualSyncButtons();
  if (shouldScrollTop) {
    resetScrollToTop();
  }
}

/* الأيقونات */
const HASSANI_STACK_ICON_SVG = `
  <svg data-hassani-stack-icon="1" class="w-4 h-4 shrink-0" style="color: var(--text-secondary);" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9.5 5h5l1.2 3.2H8.3L9.5 5z" />
    <path d="M7.2 9.5h9.6l1.3 3.4H5.9l1.3-3.4z" />
    <rect x="4" y="14" width="16" height="5.5" rx="1.6" />
  </svg>
`;

const HASSANI_HEADER_BADGE_ICON_SVG = `
  <span data-hassani-icon="1" class="inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0 accent-badge">
    <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9.5 5h5l1.2 3.2H8.3L9.5 5z" />
      <path d="M7.2 9.5h9.6l1.3 3.4H5.9l1.3-3.4z" />
      <rect x="4" y="14" width="16" height="5.5" rx="1.6" />
    </svg>
  </span>
`;

const CALENDAR_PLAN_ICON_SVG = `
  <svg data-plans-icon="1" class="w-4 h-4 shrink-0" style="color: var(--text-secondary);" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
`;

const LINK_SECTION_ICON_SVG = `
  <svg data-links-icon="1" class="w-4 h-4 shrink-0" style="color: var(--text-secondary);" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
`;

const MOCK_SECTION_ICON_SVG = `
  <svg data-mocks-icon="1" class="w-4 h-4 shrink-0" style="color: var(--text-secondary);" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
`;

const PDF_ACTION_ICON_SVG = `
  <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
  </svg>
`;

const QUIZ_ACTION_ICON_SVG = `
  <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
  </svg>
`;

const FULL_MODELS_ICON_SVG = `
  <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
  </svg>
`;

const FREQUENT_STAR_ICON_SVG = `
  <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
    <path stroke-linecap="round" stroke-linejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
  </svg>
`;

function getNavIconHtmlForKey(key) {
  if (key === 'faq') return '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-2l-3 3v-3"/><path d="M6 9h8a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H7l-4 3v-4.5A3 3 0 0 1 2 16V12a3 3 0 0 1 3-3h1Z"/><path d="M7 13h5m-5 3h3"/></svg>';
  if (key === 'feedback') return '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4h16v13H9l-5 4V4Z"/><path d="M8 9h8m-8 4h5"/></svg>';
  if (key === 'plans') return CALENDAR_PLAN_ICON_SVG;
  if (key === 'hassani') return HASSANI_STACK_ICON_SVG;
  if (key === 'mocks') return MOCK_SECTION_ICON_SVG;
  if (key === 'links') return LINK_SECTION_ICON_SVG;
  return '';
}

function getViewsParentContainer() {
  const dash = document.getElementById('view-dashboard');
  return dash ? dash.parentElement : null;
}

function getMockUnderConstructionMarkup() {
  return `
    <section class="surface-card rounded-2xl p-5 sm:p-8 space-y-5" aria-live="polite">
      <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div class="flex items-start gap-3.5">
          <div class="subtle-box p-3 rounded-xl shrink-0">${MOCK_SECTION_ICON_SVG}</div>
          <div class="space-y-2">
            <h2 class="text-xl sm:text-2xl font-extrabold">الاختبارات المحاكية</h2>
            <p class="text-sm leading-7" style="color:var(--text-secondary)">اختبار من ثلاثة أقسام بترتيب ثابت، وأسئلة عشوائية جديدة في كل محاولة.</p>
          </div>
        </div>
        <span class="accent-badge rounded-full px-3 py-1.5 text-xs font-bold shrink-0">Listening · Reading · Grammar</span>
      </div>
      <div class="subtle-box rounded-xl p-4 sm:p-5">
        <p class="text-sm leading-7" style="color:var(--text-secondary)">100 سؤال · 130 دقيقة. يتكوّن الاختبار من 20 استماع، و40 قراءة، و40 قرامر. ينقسم كل قسم إلى ثلاثة أجزاء كما في تعليماته.</p>
        <button type="button" onclick="startMockExam()" class="accent-btn rounded-xl px-5 py-3 text-sm font-bold">بدء اختبار محاكي جديد</button>
      </div>
    </section>`;
}

function ensureExtraViewsExist() {
  const parent = getViewsParentContainer();
  if (!parent) return;

  if (!document.getElementById('view-plans')) {
    const plansSection = document.createElement('section');
    plansSection.id = 'view-plans';
    plansSection.className = 'hidden space-y-6';
    parent.appendChild(plansSection);
  }

  if (!document.getElementById('view-hassani')) {
    const hassaniSection = document.createElement('section');
    hassaniSection.id = 'view-hassani';
    hassaniSection.className = 'hidden space-y-6';
    parent.appendChild(hassaniSection);
  }

  if (!document.getElementById('view-mocks')) {
    const mocksSection = document.createElement('section');
    mocksSection.id = 'view-mocks';
    mocksSection.className = 'hidden space-y-6';
    mocksSection.innerHTML = getMockUnderConstructionMarkup();
    parent.appendChild(mocksSection);
  }

  if (!document.getElementById('view-links')) {
    const linksSection = document.createElement('section');
    linksSection.id = 'view-links';
    linksSection.className = 'hidden space-y-6';
    linksSection.innerHTML = `
      <div class="surface-card rounded-2xl p-6 flex items-start gap-3.5">
        <div class="subtle-box p-2.5 rounded-xl shrink-0">
          ${LINK_SECTION_ICON_SVG}
        </div>
        <div class="space-y-1">
          <h2 class="text-xl font-bold">روابط تهمك</h2>
          <p class="text-xs sm:text-sm" style="color: var(--text-muted);">مجموعات وقنوات مفيدة لاختبار ستيب.</p>
        </div>
      </div>
      <div id="importantLinksGrid" class="grid grid-cols-1 md:grid-cols-2 gap-4"></div>
    `;
    parent.appendChild(linksSection);
  }

  if (!document.getElementById('view-faq')) {
    const faqSection = document.createElement('section');
    faqSection.id = 'view-faq';
    faqSection.className = 'hidden soft-section-fade';
    parent.appendChild(faqSection);
  }
  if (!document.getElementById('view-feedback')) {
    const section=document.createElement('section');
    section.id='view-feedback';section.className='hidden space-y-6 soft-section-fade';
    parent.appendChild(section);
  }
}

function openFAQDestination(destination) {
  const [view, section, lesson] = destination.split(':');
  if (view === 'plan' && section) {
    activePlanSection = state.activePlanSection = section.replace(/-training$/, '');
    state.activeUnitsView = 'all';
    expandedLessonId = lesson || null;
    activeReadingTraining = false;
    activeGrammarTraining = section === 'grammar-training';
    activeListeningUnitsTab = section === 'listening-training' ? 'training' : 'strategies';
    saveState();
    navigateTo('plan');
    if (lesson) document.querySelector('[data-lesson-card="' + CSS.escape(lesson) + '"]')?.scrollIntoView({block:'start'});
  } else if (view === 'hassani') {
    window.openHassaniGroup?.(section);
  } else {
    navigateTo(view);
  }
}

const HASSANI_PRACTICE_FILES = {
  grammar: 'القرامر غير محلول النماذج ال 44.pdf',
  reading: 'القطع غير محلول النماذج ال 49.pdf',
  listening: 'الاستماع غير محلول النماذج ال 25.pdf'
};
const HASSANI_PRACTICE_STARTS = {
  grammar: [3,9,15,20,26,32,38,44,48,52,57,63,69,73,80,86,92,98,104,110,116,122,128,134,141,147,153,159,165,171,178,183,189,196,202,207,214,222,230,237,244,251,258,264],
  reading: [4,15,24,36,48,64,75,88,104,114,128,138,148,157,161,172,186,196,216,230,250,263,278,291,304,318,332,341,353,368,382,391,404,419,433,449,463,480,495,511,526,540,555,570,585,601,616,630,647],
  listening: [3,6,9,12,15,18,21,23,27,29,33,36,40,44,47,52,55,59,63,65,70,71,73]
};

function getHassaniPracticePdf(section, modelNumber) {
  const later = PDF_OWN_MODELS[`${section}-${modelNumber}`];
  if (later) return `pdf/${encodeURIComponent(later.blank)}#page=${later.page}`;
  const file = HASSANI_PRACTICE_FILES[section];
  if (typeof file !== 'string') return '';
  const path = 'pdf/' + encodeURIComponent(file);
  if (modelNumber === undefined) return path;
  const page = HASSANI_PRACTICE_STARTS[section][modelNumber - 1];
  return page ? `${path}#page=${page}` : '';
}

/* pdf:start */
/* The model files open inside the platform (js/pdf-viewer.js), and every question of a model knows its place in them. */
const PDF_VIEWER = 'a7bddf64';
const PDF_FILES = {
  'grammar-models-44.pdf': { key: 'grammar', bytes: 6436314, title: 'نماذج القرامر', badge: 'محلول', pages: 270, mega: 6, text: 'grammar' },
  'reading-models-49.pdf': { key: 'reading', bytes: 21817791, title: 'نماذج الريدنق', badge: 'محلول', pages: 671, mega: 21, text: 'reading' },
  'listening-models-26.pdf': { key: 'listening', bytes: 6664244, title: 'نماذج الاستماع', badge: 'محلول', pages: 94, mega: 6, text: 'listening' },
  'القرامر غير محلول النماذج ال 44.pdf': { key: 'grammar-blank', bytes: 6392593, title: 'نماذج القرامر', badge: 'غير محلول', pages: 270, mega: 6, text: 'grammar' },
  'القطع غير محلول النماذج ال 49.pdf': { key: 'reading-blank', bytes: 21639391, title: 'نماذج الريدنق', badge: 'غير محلول', pages: 671, mega: 21, text: 'reading' },
  'الاستماع غير محلول النماذج ال 25.pdf': { key: 'listening-blank', bytes: 6133220, title: 'نماذج الاستماع', badge: 'غير محلول', pages: 76, mega: 6, text: 'listening-blank' },
  'قرامر_مكرر_النسخة_المحلولة_عمر_و_هيوكا.pdf': { key: 'frequent-grammar', bytes: 87211992, title: 'القرامر الأكثر تكرارًا', badge: 'محلول', pages: 183, mega: 83, text: 'frequent-grammar' },
  'القطع المكرره (2).pdf': { key: 'frequent-reading', bytes: 39538229, title: 'القطع المكررة', badge: 'محلول', pages: 214, mega: 38, text: 'frequent-reading',
    heights: 'cbabbaaaababbbbabbbbababaabaaaababbabbaaabaabaabbbbaaabbbbabbbbbaabaaaaabaabaaabbababbabbaaabbbbababaaaabbabbababbbbbbbaabbbaabbbbbbaabbabbbabaabaaaabbabababbababababbabbbabaaabbbaabaaababadaaaaaaaaaaaaaaaaaaaaaaef' },
  'استماع مكرر_ 04 _.pdf': { key: 'frequent-listening', bytes: 744714, title: 'الاستماع الأكثر تكرارًا', badge: 'محلول', pages: 19, mega: 1, text: 'frequent-listening' },
  'نموذج_52__angel_.pdf': { key: 'model-52', bytes: 716181, title: 'نموذج 52 · angel', badge: 'محلول', pages: 39, mega: 1, text: 'model-52' },
  'نموذج_52__angel__غير_محلول.pdf': { key: 'model-52-blank', bytes: 437664, title: 'نموذج 52 · angel', badge: 'غير محلول', pages: 39, mega: 1, text: 'model-52-blank' },
  'reading-practice.pdf': { key: 'practice', bytes: 420490, title: 'قطع محاكية من إعداد المنصة', badge: 'محلول', pages: 20, mega: 1, text: 'practice' },
  'reading-practice-blank.pdf': { key: 'practice-blank', bytes: 392781, title: 'قطع محاكية من إعداد المنصة', badge: 'غير محلول', pages: 20, mega: 1, text: 'practice' }
};
/* A model that came later as a file of its own, holding both sections. */
const PDF_OWN_MODELS = Object.fromEntries([['grammar-45', 27], ['reading-50', 1]].map(([model, page]) => [model, { solved: 'نموذج_52__angel_.pdf', blank: 'نموذج_52__angel__غير_محلول.pdf', page }]));
const PDF_HEIGHTS = { a: 842, b: 420, c: 894, d: 303, e: 832, f: 402 };
/* Where the unsolved listening file differs from the solved one, by the end of the question's id: another place, or not in it at all.
   Last, the height of the questions that stand only in the "most repeated" files. */
const PDF_PLACES = {
  moved: {"a41424f10a":[52,598],"78f9731444":[52,655],"8307de8c9f":[65,740],"2d72db5c2a":[66,309],"cc9a0cd210":[66,627],"57ea20ba65":[66,756],"b484b06139":[67,291],"ab7b9f2c2e":[67,394],"de69073283":[68,283],"b7db645bd3":[68,389],"d566cfe628":[68,495],"ff627088a3":[70,268],"4e62bb8573":[71,614],"22ec2d1869":[71,666],"9320179849":[72,350],"d1d5183e6c":[72,402],"7c99375a59":[73,173],"75d0b7dbb8":[73,264],"7db840bcef":[73,370],"93580e47e0":[73,494],"0c06f459f4":[73,600],"ac85b3d56c":[73,691],"ac51eff6dc":[74,118],"9f5321333e":[74,208],"7bc8592245":[74,346],"2052b12db0":[74,438],"e1ab68a98f":[74,560],"d9f648df69":[74,684],"5c89e01dc0":[75,101],"312e876b0e":[75,224],"c9c7725771":[75,315],"b482c575a7":[75,438],"32ff9f71a7":[75,546]},
  absent: "ddbd7589a0 29251bae00 2fdd20f287 d230fefec8 627b770fb4 43e82b0bde bfbc987b68 8911bf35cc 078da4d35b dfe87c88c3 8fbc9fdc50 bff65c9951 2e2f250ce5 05ef065899 0a71aa47df 6003752cba ce534a38d0 10909aa1c6 9329861ab7 2f7b40a469 88f322cda8 f8c5f65e6d fcda54d10f 3da00a4e7a 77830dbc29 576c490c72 3525659c3d 1419943be9 84c2986278 8fce346194 1c83a1c427 6b3e98ed30 1d5cb2bac0 ea7175dd60 ced2719097 8b00330597 679fc9204d a938cfc262 b1a5af061b b2b7cf0f7a 5e397dd43a 4d90f047ba 8718f1e66f 16c68d6098 888bd20ed5 beec6dda51 5d1ee2b143 61d87ad556 4fe2374b15 f091e07b19 a54fc68d62 ea340e28e7 abfafc21a3 3ea91126ed 5a9bd1a271 2387206514 36d1fdb593 ba09a12196 ce506f3d9b 8622091580 67f82b3164 7a7d12e0f2 9d599afd7c dd32926c5a 60124d572b a9859268ec fc715e8e54 940bbfbe35 0db22b1c4b 42704c5d3a c30f6b81e4 b2879cc3ac 6d751d0352 e9dc862826 efa296ef2f cb99c621dc 93930d860e 883bbd8480 fe4ee8debf eed35cc037 30e4d4a26c c569027303 6ed723f7a0 745931dadd 83bdb8d838 39867397b9 01248c17ba c1810010bf 05ef065899 a00c05dd89 5436e5093e 241d8962cc 33b192b6bb 00048dcf13 58263ebdf0 a7c93d9b96 208fd87dc2 024b2cd69d a32450a2cd 8b73c68d3f 95a3c29fbb 811489a2bd 9a5085ae5a 4b3586a936 07979bb334 32a2047d0e 889900dc1e ca273b397b 4518e82aa7 c9d5a61a6f 3dd42745fc",
  tops: {"53b2ab571e":234,"30be971227":571,"b4fd2ef61d":234,"bc5ad10665":554,"e19d9bb00e":570,"1b5b23386c":566,"37a53cefa0":72,"1d17f80b48":234,"1e99ca9ee0":554,"7f1ecd6d81":72,"429b4a7745":72,"e80b12f273":72,"a7466a833a":552,"02c7d3799e":72,"2ccbb901f1":234,"aaf828f2e3":72,"06d08b62e8":232,"98d3946fb2":555,"6658d54176":555,"17d277f6ce":233,"1652531fc3":72,"eb2187ab75":427,"430e959eb1":251,"54d198f5a0":250,"10576b2f16":88,"1c0fbca872":554,"c9885afc28":233,"f88e384072":72,"05efcc01fe":72,"e0ebb9529b":72,"8c61cc3b38":233,"46e50992f5":554,"9e7a426730":248,"0e4b99789a":408,"c71b6ea87d":554,"60f7d8287a":554,"5e6a0e73a1":394,"2dd2278f24":233,"7841a5d67f":554,"8de7fb437c":76,"641d24574c":72,"97f580db5f":234,"2ef2790927":395,"ba9459d1e4":72,"f013bd7c63":234,"c858f8f8c7":395,"332b8637fe":72,"15580a5be8":234,"73a7c2bc72":555,"1b9bd21310":394,"3f22738dde":72,"15c151c7eb":250,"67cb3d7486":572,"7fdf13d9a8":72,"705796292d":554,"8aab96257d":402,"dd61888346":72,"8e68fce2d1":250,"121bd48962":72,"c431e87a14":72,"226cff4a28":260,"bdc9ccc169":592,"4c20ff2698":276,"0f50d066a6":492,"a8144b51c6":118,"1b3cfb654c":539,"6aee15ff4f":382,"16cdaac8fd":144,"b8f7d5692b":240,"925eb10b22":346,"f89eddeac2":110,"80e56efd8d":317,"bb7fae6939":527,"86dfbe79ff":107,"dc7a888e3b":352,"6cab74537b":592,"7565847ac8":107,"30ec41e70c":317,"8edcd89392":527,"296d24ec89":107,"2558dc3d2c":281,"3e7e66d869":536,"4733e985b3":448,"663d411800":732,"8b1dcf1f64":305,"1e4b70a975":442,"cb8471364e":460,"7b7c5cd9dc":724,"62703e1f63":270,"5befd8ec00":444,"3d5eec32b3":164,"dcfb735d09":262,"ac63fa2bc4":360,"fc303bdf02":692,"0164445337":625,"06af7616bb":684,"7eff5b990c":742,"2abc804141":102,"5de1e84604":464,"0055a34ac6":130,"5b09e91c67":74,"1a907adff1":353,"bba24c856d":564,"2f41a1aa3d":678,"6ea1ae08e5":201,"8257d69350":440,"fb99be1bff":496,"5d38dabd90":607,"af2364322b":690,"2b7fd9daa9":74,"a36e8a61cd":172,"f23c49a924":226,"167bd533ba":352,"ec3b9519a8":460,"24eeb245c4":568,"92b3bbb43d":96,"6c445e50af":73,"e2ccc30194":75}
};
let pdfReader = null, pdfOpening = false;

const pdfFileOf = address => PDF_FILES[decodeURIComponent(address.pathname.split('/').pop()).normalize('NFC')];
const pdfPageOf = url => Number(/#page=(\d+)/.exec(url || '')?.[1]) || 0;

function pdfContents(key) {
  const data = window.HASSANI_MODELS_DATA || {}, blank = key.replace('-blank', '');
  if (blank === 'practice') return Object.values(READING_OWN_TEXTS).map((t, i) => ({ title: t.title, page: READING_OWN_STARTS[i] }));
  if (blank === 'model-52') {
    const starts = [...new Map((data.reading || []).find(m => m.number === 50)?.questions.map(q => [q.pieceName, { title: q.pieceName, page: Number(/^r-50-(\d+)/.exec(q.passageId)?.[1]) || q.page }])).values()];
    return [...starts, { title: 'القرامر', page: 27 }];
  }
  if (key.endsWith('-blank')) return HASSANI_PRACTICE_STARTS[blank].map((page, i) => ({ title: `نموذج ${i + 1}`, page }));
  const here = url => { const own = PDF_FILES[String(url || '').split('/').pop().split('#')[0]]; return !own || own.key === key; };   // a later model stands in another file
  if (data[key]) return data[key].filter(m => here(m.pdfUrl)).map(m => ({ title: /نموذج/.test(m.title) ? m.title.replace(/^.*?(نموذج)/, '$1') : m.title, page: pdfPageOf(m.pdfUrl) })).filter(m => m.page).sort((a, b) => a.page - b.page);
  const section = key.replace('frequent-', '');
  if (section === 'grammar') return (window.STEP_FREQUENT || []).filter(g => g.key === section && !g.added).map(g => ({ title: g.title, page: g.page }));
  const seen = new Set(), rows = [];
  for (const m of data.frequent || []) if (m.targetSection === section) for (const q of m.questions) if (q.pieceName && !q.added && !seen.has(q.pieceName)) { seen.add(q.pieceName); rows.push({ title: q.pieceName, page: q.sourcePage }); }
  return rows.sort((a, b) => a.page - b.page);
}

/* What a student adds is kept with the account, and for a visitor in this browser. */
const PDF_NOTES_LIMIT = 900000;
const pdfKeep = key => ({
  load() {
    if (currentUser) return state.pdfNotes?.[key];
    try { return JSON.parse(localStorage.getItem('step-guest-pdf:' + key)); } catch { return null; }
  },
  save(notes) {
    const empty = !notes.p && !notes.b;
    if (window.stepPreview) return { ok: true, text: 'هذه معاينة فقط' };
    if (currentUser) {
      const all = { ...(state.pdfNotes || {}) };
      if (empty) delete all[key]; else all[key] = notes;
      if (!empty && JSON.stringify(all).length > PDF_NOTES_LIMIT) return { ok: false, text: 'امتلأت مساحة تعديلاتك. حمّل نسخة من هذا الملف، ثم امسح تعديلات ملف لم تعد تحتاجه.' };
      state.pdfNotes = all;
      const lost = { ok: false, text: 'لم تُحفظ آخر التعديلات في حسابك. أبقِ الملف مفتوحًا وتحقق من اتصالك.' };
      if (!saveState()) return lost;
      // "Saved" is said only once the account really has it.
      return { ok: true, text: 'جارٍ الحفظ في حسابك…', later: new Promise(done => {
        const start = Date.now(), look = () => {
          if (!hasPendingCloudWrite) done({ ok: true, text: 'محفوظ في حسابك' });
          else if (cloudError || Date.now() - start > 25000) done(lost);
          else setTimeout(look, 250);
        };
        setTimeout(look, 350);
      }) };
    }
    try {
      if (empty) localStorage.removeItem('step-guest-pdf:' + key); else localStorage.setItem('step-guest-pdf:' + key, JSON.stringify(notes));
      return { ok: true, text: 'محفوظ على هذا المتصفح' };
    } catch { return { ok: false, text: 'لا توجد مساحة كافية في هذا المتصفح لحفظ التعديلات.' }; }
  }
});

function pdfStyles() {
  if (document.getElementById('pdfViewerStyles')) return Promise.resolve();
  return new Promise((ok, no) => {
    const link = document.createElement('link');
    link.id = 'pdfViewerStyles'; link.rel = 'stylesheet'; link.href = 'css/pdf-viewer.css?v=' + PDF_VIEWER;
    link.onload = ok; link.onerror = () => { link.remove(); no(new Error('pdf-viewer.css')); };
    document.head.append(link);
  });
}

async function openPdf(url, place = {}) {
  const address = new URL(url, document.baseURI), file = pdfFileOf(address);
  if (!file || location.protocol === 'file:') { window.open(address.href, '_blank', 'noopener,noreferrer'); return; }
  if (pdfOpening) return;
  pdfOpening = true;
  try {
    [pdfReader] = await Promise.all([import('./pdf-viewer.js?v=' + PDF_VIEWER), pdfStyles()]);
    if (!history.state?.stepPdf) history.pushState({ ...history.state, stepPdf: true }, '');
    address.hash = '';
    void pdfReader.openReader({
      ...file, ...place, url: address.href, file: decodeURIComponent(address.pathname.split('/').pop()),
      page: place.page || pdfPageOf(url), heights: file.heights && [...file.heights].map(c => PDF_HEIGHTS[c]),
      text: `pdf/search/${file.text}.js`, ending: `pdf/search/${file.key}-pages.bin`, contents: pdfContents(file.key), keep: pdfKeep(file.key), close: closePdf
    });
  } catch (error) {
    console.error('تعذر فتح المستعرض:', error);
    showToast('تعذر فتح المستعرض. تحقق من اتصالك ثم أعد المحاولة.');
  } finally { pdfOpening = false; }
}
// The phone's "back" closes the file, not the quiz behind it.
function closePdf() {
  if (!history.state?.stepPdf) { pdfReader?.closeReader(); return; }
  history.back();
  setTimeout(() => pdfReader?.closeReader(), 450);
}
function closePdfFromHistory() {
  if (!pdfReader?.isOpen()) return false;
  pdfReader.closeReader();
  return true;
}

const PDF_QUESTION = /^pdf-(grammar|reading|listening)-(\d+)-(\d+)-(\d+)-(\w+)$/;
/* Before the answer the unsolved copy opens, after it the solved one. Both are laid out alike. */
function questionPlace(q, answered) {
  const own = [q.ref, q.originalQuestionId, q.id].map(v => String(v || '').split(':').pop()), id = own.find(v => PDF_QUESTION.test(v));
  const kept = q.sourceUrl || '', page = Number(q.sourcePage || q.page) || pdfPageOf(kept);
  if (id) {
    const [, section, model, first, high, tail] = PDF_QUESTION.exec(id), later = PDF_OWN_MODELS[`${section}-${model}`], solved = later?.solved || `${section}-models-${{ grammar: 44, reading: 49, listening: 26 }[section]}.pdf`;
    const moved = section === 'listening' && PDF_PLACES.moved[tail], blank = !answered && !(section === 'listening' && PDF_PLACES.absent.includes(tail));
    const edited = !q.isFrequent && page && page !== Number(first);   // moved to another page from the developer's panel
    let top = Number(high) / 100, at = Number(first), end = 0;
    for (const m of window.HASSANI_MODELS_DATA?.[section] || []) {
      if (m.number !== Number(model)) continue;
      for (const other of m.questions) { const o = PDF_QUESTION.exec(String(other.originalQuestionId || other.id)); if (o && o[3] === first && o[4] / 100 > top + 8 && (!end || o[4] / 100 < end)) end = o[4] / 100; }
    }
    if (blank && moved) { const by = moved[1] - top; at = moved[0]; top = moved[1]; end = end && end + by; }
    if (edited) return { url: 'pdf/' + encodeURIComponent(solved), page };
    return { url: 'pdf/' + encodeURIComponent(blank ? later?.blank || HASSANI_PRACTICE_FILES[section] : solved), page: at, top, end, note: `نموذج ${model} · صفحة ${at}` };
  }
  const ours = READING_OWN_PLACES[own.find(v => Object.hasOwn(READING_OWN_PLACES, v))];   // written for the platform, in a file of their own
  if (ours) return { url: `pdf/reading-practice${answered ? '' : '-blank'}.pdf`, page: ours[0], top: ours[1], end: ours[2], note: `قطع المنصة · صفحة ${ours[0]}` };
  if (!kept.startsWith('pdf/') || !page) return null;
  const top = own.map(v => PDF_PLACES.tops[v.split('-').pop()]).find(Boolean);
  return { url: kept, page, top, note: answered || !q.isFrequent ? '' : 'هذا الملف محلول، والإجابة ظاهرة فيه.' };
}
function questionPlaceButton(q) {
  if (!questionPlace(q, true)) return '';
  const part = Object.fromEntries(['id', 'ref', 'originalQuestionId', 'sourceUrl', 'sourcePage', 'page', 'isFrequent'].filter(k => q[k] != null).map(k => [k, q[k]]));
  return `<button type="button" dir="rtl" class="step-place" data-question-place="${escapeHtml(JSON.stringify(part))}"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h7l4 4v13H7zM13.5 3.5V8H18M10 12.500h5M10 16h5"/></svg>فتح في النموذج</button>`;
}
document.addEventListener('click', event => {
  const own = event.target.closest?.('[data-question-place]');
  if (own) {
    const q = JSON.parse(own.dataset.questionPlace), running = own.closest('#runnerQuestionStage') && runnerSession;
    const { url, ...place } = questionPlace(q, !running || running.answers[q.id] !== undefined);
    void openPdf(url, place);
    return;
  }
  const link = event.target.closest?.('a[href]');
  if (!link || link.hasAttribute('download') || link.closest('.reader') || event.ctrlKey || event.metaKey || event.shiftKey || location.protocol === 'file:' || link.origin !== location.origin || !pdfFileOf(link)) return;
  event.preventDefault(); void openPdf(link.href);
});
/* pdf:end */
function renderFAQAnswer(answer) {
  answer = window.stepI18n?.t(answer) ?? answer;
  const internal = /^#(?:plan(?::(?:grammar(?::g-(?:17|18))?|grammar-training|reading|listening|listening-training))?|hassani(?::(?:listening|reading|reading-frequent))?|mocks|mistakes)$/;
  const tidy = line => /\]\(/.test(line) ? line : line.replace(/^\s*(?:(?:\p{Extended_Pictographic}|\ufe0f|\u200d)+\s*)+/u, '').replace(/^\s*[-–]\s*(?=\S)/, '• ')
    .replace(/(^|[.،:]\s*)([^()\n.،:]{2,60}?)\s*\((https:\/\/[^\s()]+)\)/g, '$1[$2]($3)').replace(/(^|[\s(])(https:\/\/[^\s()\]]+)(?=$|[\s)])/g, (all, before, url) => `${before}[${url}](${url})`);
  const inline = raw => {
    const line = tidy(raw);
    const pattern = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^\s()]+)\)/g;
    let html = '', offset = 0;
    for (const match of line.matchAll(pattern)) {
      html += escapeHtml(line.slice(offset, match.index));
      const [, bold, label, href] = match;
      if (bold) html += `<strong>${escapeHtml(bold)}</strong>`;
      else if (internal.test(href)) html += `<button type="button" class="step-faq-link accent-btn" data-faq-target="${escapeHtml(href.slice(1))}">${escapeHtml(label)}</button>`;
      else {
        const file = /^pdf:unsolved-(grammar|reading|listening)$/.exec(href);
        const frequentPdf = href === "pdf:frequent-reading" ? window.STEP_FREQUENT?.find(group => group.key === "reading")?.pdf : "";
        const url = frequentPdf || (file ? getHassaniPracticePdf(file[1]) : /^https:\/\/[^\s]+$/i.test(href) ? href : '');
        html += url
          ? `<a class="step-faq-link ${(file || frequentPdf) ? 'accent-btn' : ''}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
          : escapeHtml(label);
      }
      offset = match.index + match[0].length;
    }
    return html + escapeHtml(line.slice(offset));
  };
  return answer.split(/\r?\n\s*\r?\n/).map(block => {
    const image = /^!\[([^\]\n]+)\]\((assets\/faq\/[a-z0-9-]+\.(?:jpg|png))\)$/.exec(block);
    if (image) {
      const [, label, src] = image;
      return `<figure class="step-faq-image"><a href="${src}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(label)}، عرض بالحجم الكامل"><img loading="lazy" decoding="async" src="${src}" alt="${escapeHtml(label)}"></a></figure>`;
    }
    const lines = block.split(/\r?\n/);
    if (lines.every(line => line.startsWith('> '))) {
      return `<blockquote>${lines.map(line => inline(line.slice(2))).join('\n')}</blockquote>`;
    }
    return `<p>${lines.map(inline).join('\n')}</p>`;
  }).join('');
}

function renderFAQSection() {
  const host = document.getElementById('view-faq');
  if (!host) return;
  const entries = Array.isArray(window.STEP_FAQ) ? window.STEP_FAQ : [];
  const groups = new Map();
  for (const item of entries) {
    if (!item?.category || !item.question || !item.answer) continue;
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }
  const chevron = '<svg aria-hidden="true" class="chevron-icon w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const drawer = (title, body, id, count = 0) => {
    const category = count > 0;
    return `
    <${category ? 'section' : 'article'} class="${category ? 'step-faq-category' : 'step-faq-item'}">
      <${category ? 'h2' : 'h3'}><button type="button" class="step-faq-trigger" aria-expanded="false" aria-controls="${id}">
        <span>${escapeHtml(title)}</span>${category ? `<span class="step-faq-count">${count === 2 ? 'سؤالان' : count === 1 ? 'سؤال واحد' : count + ' أسئلة'}</span>` : ''}${chevron}
      </button></${category ? 'h2' : 'h3'}>
      <div class="accordion-drawer" id="${id}" inert aria-hidden="true">
        <div class="accordion-inner">${body}</div>
      </div>
    </${category ? 'section' : 'article'}>`;
  };
  host.innerHTML = `
    <div class="surface-card rounded-2xl p-5 sm:p-7 flex items-center gap-3">
      <span class="accent-badge p-3 rounded-xl">${getNavIconHtmlForKey('faq')}</span>
      <h1 class="text-2xl font-extrabold">${escapeHtml(stepLayout.text('copy','faqTitle'))}</h1>
    </div>
    ${[...groups].map(([category, items], group) => {
      const questions = items.map((item, index) => drawer(item.question,
        `<div class="step-faq-answer">${renderFAQAnswer(item.answer)}</div>`, `step-faq-${group}-${index}`)).join('');
      return drawer(category, `<div class="step-faq-list">${questions}</div>`, `step-faq-${group}`, items.length);
    }).join('')}`;
  host.onclick = event => {
    const target = event.target.closest('[data-faq-target]');
    if (target) {
      openFAQDestination(target.dataset.faqTarget);
      return;
    }
    const trigger = event.target.closest('.step-faq-trigger');
    if (!trigger) return;
    const setFaqOpen = (button, open) => {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      button.setAttribute('aria-expanded', String(open));
      panel.inert = !open;
      panel.setAttribute('aria-hidden', String(!open));
      panel.classList.toggle('is-open', open);
      button.querySelector('.chevron-icon').classList.toggle('is-open-chevron', open);
    };
    const open = trigger.getAttribute('aria-expanded') === 'false';
    // One answer at a time. The question that was pressed keeps its place while the one above it closes.
    if (open && trigger.closest('.step-faq-item')) {
      const place = trigger.getBoundingClientRect().top;
      const others = host.querySelectorAll('.step-faq-item .step-faq-trigger[aria-expanded="true"]');
      others.forEach(other => setFaqOpen(other, false));
      if (others.length) {
        let until = performance.now() + 420;
        for (const own of ['wheel', 'touchmove']) addEventListener(own, () => { until = 0; }, { once: true, passive: true });
        const hold = () => {
          if (performance.now() > until) return;
          const drift = trigger.getBoundingClientRect().top - place;
          if (Math.abs(drift) > 1) window.scrollBy({ top: drift, behavior: 'instant' });
          requestAnimationFrame(hold);
        };
        requestAnimationFrame(hold);
      }
    }
    setFaqOpen(trigger, open);
  };
}

function repairSidebarOnce() {
  if (isOrderingSidebar) return;
  const sidebar = document.getElementById('sidebar') || document.querySelector('aside');
  if (sidebar) {
    sidebar.style.overflowX = 'hidden';
    sidebar.style.maxWidth = '17rem';
  }

  const nav = document.querySelector('#sidebar nav') || document.querySelector('aside nav') || document.querySelector('.nav-btn')?.parentElement;
  if (!nav) return;

  isOrderingSidebar = true;
  try {
    nav.style.display = 'flex';
    nav.style.flexDirection = 'column';
    nav.style.gap = '6px';
    nav.style.width = '100%';
    nav.style.maxWidth = '100%';
    nav.style.overflowX = 'hidden';

    const requiredItems = [
      { key: 'dashboard', label: 'الرئيسية' },
      { key: 'plan', label: 'الخطة والوحدات' },
      { key: 'hassani', label: 'نماذج الحساني' },
      { key: 'mocks', label: 'اختبارات محاكية' },
      { key: 'links', label: 'روابط تهمك' },
      { key: 'faq', label: 'الأسئلة الشائعة' },
      { key: 'feedback', label: 'شكوى أو اقتراح' },
      { key: 'mistakes', label: 'بنك الأخطاء' },
      { key: 'profile', label: 'الصفحة الشخصية' },
      { key: 'plans', label: 'الخطط' },
      { key: 'settings', label: 'الإعدادات' }
    ];

    const allBtns = Array.from(nav.querySelectorAll('.nav-btn'));
    const keptByKey = new Map();

    allBtns.forEach(btn => {
      const rawText = (btn.textContent || '').replace(/\s+/g, ' ').trim();
      let key = btn.dataset.nav;

      if (!key) {
        if (rawText.includes('الرئيسية')) key = 'dashboard';
        else if (rawText.includes('الخطة والوحدات')) key = 'plan';
        else if (rawText === 'الخطط') key = 'plans';
        else if (rawText.includes('الحساني')) key = 'hassani';
        else if (rawText.includes('محاكية')) key = 'mocks';
        else if (rawText.includes('روابط')) key = 'links';
        else if (rawText.includes('الأخطاء')) key = 'mistakes';
        else if (rawText.includes('شكوى')||rawText.includes('اقتراح')) key = 'feedback';
        else if (rawText.includes('الشخصية')) key = 'profile';
        else if (rawText.includes('الإعدادات')) key = 'settings';
      }

      if (!key || keptByKey.has(key)) {
        btn.remove();
        return;
      }

      btn.dataset.nav = key;
      keptByKey.set(key, btn);
    });

    const sampleClass =
      keptByKey.get('dashboard')?.className.replace('nav-item-active', '').trim() ||
      'nav-btn w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm text-right cursor-pointer transition';

    const orderedElements = [];

    const order = stepLayout.order('nav');
    requiredItems.sort((a,b)=>order.indexOf(a.key)-order.indexOf(b.key));
    requiredItems.forEach(item => {
      let btn = keptByKey.get(item.key);
      const iconHtml = getNavIconHtmlForKey(item.key);

      if (!btn || item.key === 'hassani' || item.key === 'plans' || item.key === 'faq' || item.key === 'feedback') {
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.nav = item.key;
        }
        btn.className = sampleClass;
        btn.innerHTML = `
          <span class="inline-flex items-center justify-center shrink-0">${iconHtml}</span>
          <span class="truncate min-w-0">${item.label}</span>
        `;
      } else {
        if (iconHtml) {
          const hasIcon = btn.querySelector('[data-plans-icon], [data-hassani-stack-icon], [data-mocks-icon], [data-links-icon]');
          if (!hasIcon) {
            const iconSpan = document.createElement('span');
            iconSpan.className = 'inline-flex items-center justify-center shrink-0';
            iconSpan.innerHTML = iconHtml;
            btn.prepend(iconSpan);
          }
        }
      }

      btn.classList.toggle('nav-item-active', item.key === activeNav);
      btn.classList.remove('flex-wrap', 'w-max', 'w-fit', 'inline-flex');
      btn.classList.add('w-full', 'min-w-0', 'max-w-full', 'overflow-hidden', 'shrink-0');
      btn.style.width = '100%';
      btn.style.maxWidth = '100%';
      btn.style.minWidth = '0';
      btn.style.whiteSpace = 'nowrap';
      btn.style.overflow = 'hidden';

      btn.onclick = (e) => {
        e.preventDefault();
        navigateTo(item.key);
      };

      const label = [...btn.querySelectorAll('span')].find(el=>!el.children.length && el.id!=='sidebarMistakesTotal' && el.textContent.trim());
      if(label)label.textContent=stepLayout.text('nav',item.key);
      if(item.key==='dashboard'||!stepLayout.hidden(item.key))orderedElements.push(btn);
    });

    nav.replaceChildren(...orderedElements);
    updateMistakeCounts();
  } finally {
    isOrderingSidebar = false;
  }
}

function ensureExtraNavButtonsExist() {
  repairSidebarOnce();
}

function orderSidebarCleanly() {
  repairSidebarOnce();
}

function positionLinksAboveSettings() {
  repairSidebarOnce();
}

/* tabs:start */
/* The mouse wheel pressed on a button that leads somewhere opens that place in another tab, as it does on links.
   The address carries only named steps from the list below, never code. Open tabs tell each other what changed, so none saves over another. */
const tabCallText = /^(\w+)\(\s*((?:'[^'\\]*'|\d+)?(?:\s*,\s*(?:'[^'\\]*'|\d+))*)\s*\)$/;
const TAB_STEPS = {
  navigateTo: view => navigateTo(view), openPlanModel: id => window.openPlanModel(id), openPlanTask: go => openPlanTask(go),
  openListeningTraining: id => { openFAQDestination('plan:listening-training'); openListeningTraining(id); }, jumpToLesson: (section, id) => jumpToLesson(section, id), openLessonQuiz: (section, id) => openLessonQuiz(section, id),
  switchPlanSection: section => switchPlanSection(section), setUnitsView: view => setUnitsView(view), setListeningUnitsTab: tab => setListeningUnitsTab(tab),
  switchMistakeTab: tab => switchMistakeTab(tab), switchHassaniMistakeSection: section => switchHassaniMistakeSection(section), launchMistakeSectionQuiz: () => launchMistakeSectionQuiz(),
  launchMockExam: count => launchMockExam(count), startNewMockExam: count => startNewMockExam(count), openFAQDestination: place => openFAQDestination(place),
  openWelcomeAuth: mode => openWelcomeAuth(mode), proceedToProfileSetup: () => proceedToProfileSetup(),
  openFaqItem: id => {
    navigateTo('faq');
    for (const part of new Set([id.split('-').slice(0, 3).join('-'), id])) [...document.querySelectorAll('.step-faq-trigger')].find(b => b.getAttribute('aria-controls') === part)?.click();
  },
  openModels: (group, section, id = '', act = '') => {
    navigateTo('hassani');
    const press = (sel, key, value) => [...document.querySelectorAll(sel)].find(b => b.dataset[key] === value)?.click();
    document.getElementById(group === 'frequent' ? 'frequentMainSelectorCard' : 'fullModelsSelectorCard')?.click();
    if (section) press(group === 'frequent' ? '[data-freq-sub]' : '[data-full-sec]', group === 'frequent' ? 'freqSub' : 'fullSec', section);
    if (id) press('[data-hassani-trigger]', 'hassaniTrigger', id);
    if (act === 'section') document.getElementById('hassaniStartSectionQuizBtn')?.click();
    else if (act === 'quiz') press('[data-hassani-quiz-btn]', 'hassaniQuizBtn', id);
    else if (id) [...document.querySelectorAll('[data-hassani-card]')].find(c => c.dataset.hassaniCard === id)?.scrollIntoView({ block: 'center' });
  },
  // The windows that stand before a quiz: the new tab opens the same window, then presses the same button in it.
  pressStart: key => { if (START_KEYS.includes(key)) document.querySelector(`[data-${key}]`)?.click(); },
  openTraining: (section, tab) => { navigateTo('plan'); switchPlanSection(section); tabPress('[data-grammar-tab]', 'grammarTab', tab); },
  openRule: rule => { TAB_STEPS.openTraining('grammar', 'training'); tabPress('[data-rule]', 'rule', rule); },
  openSkill: skill => { TAB_STEPS.openReadingWay('skills'); tabPress('[data-skill]', 'skill', skill); },
  openReadingWay: way => { TAB_STEPS.openTraining('reading', 'training'); tabPress('[data-reading-way]', 'readingWay', way); },
  openPassage: key => { TAB_STEPS.openReadingWay('passages'); tabPress('[data-passage]', 'passage', key); },
  openPlanDay: (day, category = '') => { navigateTo('plans'); tabPress('[data-plan-day]', 'planDay', String(day)); if (category) tabPress('[data-day-picker-cat]', 'dayPickerCat', category); },
  openMockResult: index => { navigateTo('mocks'); if (state.mockExamResults[index]) showMockResult(state.mockExamResults[index]); },
  openReport: kind => { [...document.querySelectorAll('[data-report]')].find(b => { try { return JSON.parse(b.dataset.report).kind === kind; } catch { return false; } })?.click(); },
  openPdf: (url, page, top, end, note) => { if (/^pdf\/[^/\\]+$/.test(url)) void openPdf(url, { page: page || undefined, top: top || undefined, end: end || undefined, note: String(note || '') }); }
};
const START_KEYS = ['quiz-start', 'quiz-resume', 'quiz-restart', 'resume-quiz', 'restart-quiz', 'mock-instructions-start'];
const tabPress = (sel, key, value) => [...document.querySelectorAll(sel)].find(b => b.dataset[key] === value)?.click();
let tabLastSteps = null;   // what opened the window that is on the screen now
const DOOR_STEPS = ['openWelcomeAuth', 'proceedToProfileSetup'];

function tabStepsOf(target) {
  const el = target.closest?.('button,a[href],[role=button],[data-home-bound],[data-freq-sub],[data-full-sec],#frequentMainSelectorCard,#fullModelsSelectorCard');
  if (!el || el.disabled || el.closest('.reader')) return null;
  const data = el.dataset, pdf = (url, place = {}) => { const at = new URL(url, document.baseURI); return [['openPdf', 'pdf/' + at.pathname.split('/').pop(), place.page || pdfPageOf(url), place.top || 0, place.end || 0, place.note || '']]; };
  if (el.matches('a')) return !el.hasAttribute('download') && location.protocol !== 'file:' && el.origin === location.origin && pdfFileOf(el) ? pdf(el.href) : null;
  if (data.questionPlace) {
    const q = JSON.parse(data.questionPlace), running = el.closest('#runnerQuestionStage') && runnerSession, { url, ...place } = questionPlace(q, !running || running.answers[q.id] !== undefined);
    return pdf(url, place);
  }
  const start = START_KEYS.find(key => el.hasAttribute('data-' + key));
  if (start) return tabLastSteps ? [...tabLastSteps, ['pressStart', start]] : null;
  if (el.id === 'hassaniStartSectionQuizBtn') {
    const group = document.querySelector('[data-freq-sub].accent-btn') ? 'frequent' : 'full', on = document.querySelector(group === 'frequent' ? '[data-freq-sub].accent-btn' : '[data-full-sec].accent-btn');
    return [['openModels', group, on?.dataset.freqSub || on?.dataset.fullSec || '', '', 'section']];
  }
  if (data.grammarTab) return [['openTraining', activePlanSection, data.grammarTab]];
  if (data.rule) return [['openRule', data.rule]];
  if (data.listenTrain) return [['openListeningTraining', data.listenTrain]];
  if (data.skill) return [['openSkill', data.skill]];
  if (data.readingWay) return [['openReadingWay', data.readingWay]];
  if (data.passage) return [['openPassage', data.passage]];
  if (data.planDay) return [['openPlanDay', data.planDay]];
  if (data.dayPickerCat) return [['openPlanDay', String(selectedCustomPlanDay), data.dayPickerCat]];
  if (data.report && !document.body.classList.contains('quiz-running')) { const { kind } = JSON.parse(data.report); return kind === 'question' ? null : [['navigateTo', activeNav], ['openReport', kind]]; }
  if (data.nav) return [['navigateTo', data.nav]];
  if (data.faqTarget) return [['openFAQDestination', data.faqTarget]];
  if (el.matches('.step-faq-trigger')) return [['openFaqItem', el.getAttribute('aria-controls')]];
  if (el.id === 'frequentMainSelectorCard') return [['openModels', 'frequent', '']];
  if (el.id === 'fullModelsSelectorCard') return [['openModels', 'full', '']];
  if (data.freqSub) return [['openModels', 'frequent', data.freqSub]];
  if (data.fullSec) return [['openModels', 'full', data.fullSec]];
  const id = data.hassaniTrigger || data.hassaniQuizBtn || data.hassaniPdfBtn;
  if (id) {
    const model = Object.values(window.HASSANI_MODELS_DATA || {}).flat().find(m => m.id === id);
    if (!model) return null;
    if (data.hassaniPdfBtn) return model.pdfUrl ? pdf(model.pdfUrl) : null;
    return [['openModels', model.isFrequent ? 'frequent' : 'full', model.targetSection || model.section, id, data.hassaniQuizBtn ? 'quiz' : '']];
  }
  const result = /^showMockResult\(state\.mockExamResults\[(\d+)\]\)$/.exec(el.getAttribute('onclick') || '');
  if (result) return [['openMockResult', Number(result[1])]];
  const said = tabCallText.exec((el.getAttribute('onclick') || '').trim().replace(/;$/, ''));
  if (said) {
    const [, name, list] = said, args = [...list.matchAll(/'([^']*)'|(\d+)/g)].map(m => m[2] === undefined ? m[1] : Number(m[2]));
    if (name === 'toggleLessonAccordion') return [['jumpToLesson', activePlanSection, args[0]]];
    if (!Object.hasOwn(TAB_STEPS, name)) return null;
    const before = { switchPlanSection: [['navigateTo', 'plan']], setUnitsView: [['navigateTo', 'plan'], ['switchPlanSection', activePlanSection]], setListeningUnitsTab: [['navigateTo', 'plan'], ['switchPlanSection', 'listening']],
      switchMistakeTab: [['navigateTo', 'mistakes']], switchHassaniMistakeSection: [['navigateTo', 'mistakes'], ['switchMistakeTab', 'hassani']],
      launchMockExam: [['navigateTo', 'mocks']], startNewMockExam: [['navigateTo', 'mocks']] }[name] || [];
    if (name === 'launchMistakeSectionQuiz') before.push(['navigateTo', 'mistakes'], ['switchMistakeTab', activeMistakeTab], ...(activeMistakeTab === 'hassani' ? [['switchHassaniMistakeSection', activeHassaniMistakeSection]] : []));
    return [...before, [name, ...args]];
  }
  if (el.id === 'reviewMistakesBtn') return [['navigateTo', 'mistakes'], ['switchMistakeTab', activeMistakeTab], ...(activeMistakeTab === 'hassani' ? [['switchHassaniMistakeSection', activeHassaniMistakeSection]] : []), ['launchMistakeSectionQuiz']];
  return el.hasAttribute('data-home-bound') ? [['navigateTo', 'dashboard']] : null;
}

const TAB_GUEST = 'step-tab-guest';
let guestTabId = crypto.randomUUID?.() || String(Math.random());
const pressedWheel = event => { if (event.button !== 1 || window.stepPreview) return null; try { return tabStepsOf(event.target); } catch { return null; } };
// Without this the browser starts its own wheel scrolling instead.
let wheelDown = null;
document.addEventListener('mousedown', event => {
  const steps = pressedWheel(event);
  wheelDown = steps && { steps, x: event.clientX, y: event.clientY };
  if (steps) event.preventDefault();
}, true);
// The place is remembered from the press, so a page that redraws itself under the pointer cannot lose it.
document.addEventListener('mouseup', event => {
  if (event.button !== 1 || !wheelDown) return;
  const { steps, x, y } = wheelDown;
  if (Math.hypot(event.clientX - x, event.clientY - y) > 24) { wheelDown = null; return; }
  event.preventDefault();
  openInTab(steps);
}, true);
document.addEventListener('auxclick', event => { if (event.button === 1 && wheelDown) { event.preventDefault(); event.stopPropagation(); wheelDown = null; } }, true);
document.addEventListener('click', event => { if (!event.target.closest?.('dialog,[role=dialog],.start-model-dialog,.fixed.inset-0')) try { tabLastSteps = tabStepsOf(event.target) || tabLastSteps; } catch { /* not a button that leads somewhere */ } }, true);
function openInTab(steps) {
  // A visitor's progress lives only in the page, so the new tab is handed a copy.
  const visitor = !currentUser && state.onboarded;
  try { if (visitor) sessionStorage.setItem(TAB_GUEST, JSON.stringify({ id: guestTabId, state })); } catch { /* the tab opens at the welcome screen */ }
  const opened = window.open(location.pathname + '#go=' + encodeURIComponent(JSON.stringify(steps)), '_blank');
  try { sessionStorage.removeItem(TAB_GUEST); } catch { /* nothing was kept */ }
  if (!opened) showToast('منع المتصفح فتح التبويب. اسمح بالنوافذ المنبثقة للمنصة.');
}

let tabTarget = null;
if (location.hash.startsWith('#go=')) {
  try {
    const steps = JSON.parse(decodeURIComponent(location.hash.slice(4)));
    if (Array.isArray(steps) && steps.length < 8 && steps.every(s => Array.isArray(s) && Object.hasOwn(TAB_STEPS, s[0]) && s.slice(1).every(v => typeof v === 'string' || Number.isFinite(v)))) tabTarget = steps;
  } catch { /* a broken address opens the platform as usual */ }
  history.replaceState(history.state, '', location.pathname + location.search);
}
function takeGuestTab() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(TAB_GUEST) || 'null');
    sessionStorage.removeItem(TAB_GUEST);
    if (!kept?.state || currentUser) return;
    guestTabId = String(kept.id); state = sanitizeStateObject(kept.state); activePlanSection = state.activePlanSection;
    guestEnteredSetup = true; forceAuthGateScreen = false; applyAppearance();
  } catch { /* the welcome screen is shown */ }
}
function goToTabTarget(inside) {
  if (!tabTarget || !inside && !DOOR_STEPS.includes(tabTarget[0][0])) return;
  const steps = tabTarget; tabTarget = null;
  if (inside && DOOR_STEPS.includes(steps[0][0])) return;
  setTimeout(() => { try { for (const [name, ...args] of steps) TAB_STEPS[name](...args); } catch (error) { console.error('new tab', error); } }, 0);
}

const otherTabs = typeof BroadcastChannel === 'function' && !window.stepPreview ? new BroadcastChannel('step-platform-tabs') : null;
let tabsTimer = 0, tabsStale = false;
const tabOwner = () => currentUser ? loadedAccountId === currentUser.id && 'user:' + currentUser.id : state.onboarded && 'guest:' + guestTabId;
function tellTabs() {
  if (!otherTabs || tabsTimer) return;
  tabsTimer = setTimeout(() => { tabsTimer = 0; const owner = tabOwner(); if (owner) try { otherTabs.postMessage({ owner, state: JSON.stringify(state) }); } catch { /* the other tabs keep what they have */ } }, 60);
}
function showTabsChange() {
  if (!tabsStale || document.hidden || runnerSession || activeLessonVideo || pdfReader?.isOpen()) return;
  tabsStale = false; applyAppearance(); renderAll();
}
if (otherTabs) {
  otherTabs.onmessage = ({ data }) => {
    if (!data?.state || data.owner !== tabOwner()) return;
    const fresh = sanitizeStateObject(JSON.parse(data.state));
    // Same object, new contents: an open lesson video goes on saving its place into it.
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh);
    if (runnerSession && runnerExitCheckpoint) {   // leaving a quiz without saving takes back that quiz alone
      const key = runnerSession.progressKey || getRunnerProgressKey(runnerSession), before = runnerExitCheckpoint.state.runnerProgress?.[key], next = structuredClone(fresh);
      if (before) next.runnerProgress[key] = before; else delete next.runnerProgress[key];
      runnerExitCheckpoint.state = next;
    }
    tabsStale = true; showTabsChange();
  };
  document.addEventListener('visibilitychange', showTabsChange);
}
/* tabs:end */
function navigateTo(view, { recordHistory = true, keepModels = false } = {}) {
  const allViews = ['dashboard', 'plan', 'plans', 'mistakes', 'mocks', 'links', 'faq', 'feedback', 'profile', 'settings', 'hassani'];
  if (!allViews.includes(view)) return;
  const previousView = activeNav;
  if (view === 'hassani' && view !== previousView && recordHistory && !keepModels) window.startHassaniAtGrammar?.();
  if (view !== 'plan') closeLessonVideo();
  const mainApp = document.getElementById('mainApp');
  if (recordHistory && !window.stepPreview && mainApp && !mainApp.classList.contains('hidden') && view !== previousView) {
    const currentState = history.state && typeof history.state === 'object' ? history.state : {};
    const currentIndex = Number.isInteger(currentState.stepIndex) ? currentState.stepIndex : 0;
    if (currentState.stepView !== previousView) history.replaceState({ ...currentState, stepView: previousView, stepIndex: currentIndex }, '');
    history.pushState({ ...currentState, stepView: view, stepIndex: currentIndex + 1 }, '');
  }
  ensureExtraViewsExist();
  ensureExtraNavButtonsExist();
  bindTopTitleToDashboard();
  activeNav = view;
  document.querySelectorAll('[data-app-back]').forEach(button => {
    button.classList.toggle('hidden', view === 'dashboard');
  });

  allViews.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (el) {
      const isTarget = v === view;
      el.classList.toggle('hidden', !isTarget);
      el.style.display = isTarget ? '' : 'none';
      if (isTarget) {
        triggerSoftFade(el);
      }
    }
  });

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('nav-item-active', btn.dataset.nav === view);
  });

  closeSidebar();
  mountCleanFooterInsideContentArea();

  if (view === 'dashboard') renderDashboard();
  else if (view === 'plan') renderPlanSection();
  else if (view === 'plans') renderPlansSection();
  else if (view === 'mistakes') renderMistakesSection();
  else if (view === 'mocks') renderMocksSection();
  else if (view === 'links') renderLinksSection();
  else if (view === 'faq') renderFAQSection();
  else if (view === 'feedback') window.renderStepFeedback?.();
  else if (view === 'profile') renderProfileSection();
  else if (view === 'settings') renderSettingsUI();
  else if (view === 'hassani' && typeof window.renderHassaniModelsSection === 'function') {
    window.renderHassaniModelsSection(true);
  }

  syncAllUserAvatarsEverywhere();
  applySectionFade();
  resetScrollToTop();
}

function goBackInApp() {
  if (runnerSession) {
    void saveAndExitReadingQuiz();
    return;
  }
  const currentIndex = history.state?.stepIndex;
  if (Number.isInteger(currentIndex) && currentIndex > 0) {
    history.back();
  } else if (activeNav !== 'dashboard') {
    navigateTo('dashboard');
  }
}

window.addEventListener('popstate', event => {
  if (closePdfFromHistory()) return;
  if (runnerSession) {
    void saveAndExitReadingQuiz({ fromHistory: true });
    return;
  }
  const view = event.state?.stepView;
  if (view && !document.getElementById('mainApp')?.classList.contains('hidden')) {
    navigateTo(view, { recordHistory: false });
  }
});

function openSidebar() {
  orderSidebarCleanly();
  stabilizeSidebarSurface();

  const sb = document.getElementById('sidebar') || document.querySelector('aside');
  const bd = document.getElementById('sidebarBackdrop');

  if (bd) {
    bd.classList.remove('hidden');
    bd.style.display = 'block';
    bd.style.zIndex = '9998';
  }
  if (sb) {
    sb.classList.remove('translate-x-full', 'hidden');
    sb.style.transform = 'translateX(0)';
    sb.style.zIndex = '9999';
  }
  applySectionFade();
}

function closeSidebar() {
  const sb = document.getElementById('sidebar') || document.querySelector('aside');
  const bd = document.getElementById('sidebarBackdrop');

  if (sb) {
    sb.classList.add('translate-x-full');
    sb.style.removeProperty('transform');
  }
  if (bd) {
    bd.classList.add('hidden');
    bd.style.display = 'none';
  }
}

/* =====================================================================
   تذييل واحد نظيف في نهاية الصفحة + حقوق النماذج والشروحات
===================================================================== */
function hideLegacyCreditCardsSafely() {
  const mainApp = document.getElementById('mainApp');
  if (!mainApp) return;

  mainApp.querySelectorAll('.surface-card, .subtle-box, footer').forEach(el => {
    if (el.id === 'hatemBottomFooter' || el.closest('#hatemBottomFooter')) return;
    if (el.id === 'importantLinksGrid' || el.closest('#importantLinksGrid')) return;
    if (el.matches('section[id^="view-"]') || el.querySelector('section[id^="view-"]')) return;

    const txt = (el.textContent || '').trim();
    if (
      txt.includes('تم برمجة وتطوير هذه المنصة بمساعدة الذكاء الاصطناعي') ||
      txt.includes('في حال وجود اي خطا برمجي')
    ) {
      el.classList.add('hidden');
    }
  });
}

function mountCleanFooterInsideContentArea() {
  hideLegacyCreditCardsSafely();

  const viewsParent = getViewsParentContainer();
  if (!viewsParent) return;




  let footer = document.getElementById('hatemBottomFooter');
  if (!footer) {
    footer = document.createElement('footer');
    footer.id = 'hatemBottomFooter';
    footer.className = 'mt-8 pt-2';
    viewsParent.appendChild(footer);
  } else if (footer.parentElement !== viewsParent || viewsParent.lastElementChild !== footer) {
    viewsParent.appendChild(footer);
  }

  footer.innerHTML = siteFooterHtml();
  applySectionFade();
}

function siteFooterHtml() {
  const tgIcon = getTelegramIconSvg('w-4 h-4');
  return `
    <div class="surface-card rounded-2xl p-5 sm:p-6 space-y-4 text-center">
      <div class="flex flex-wrap items-center justify-center gap-3">
        <a
          href="https://t.me/STEP_5117"
          target="_blank"
          rel="noopener noreferrer"
          class="subtle-box px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 transition"
        >
          ${tgIcon}
          <span>قروب مناقشة ومساعدة STEP (@STEP_5117)</span>
        </a>

        <a
          href="https://t.me/iihatem49"
          target="_blank"
          rel="noopener noreferrer"
          class="subtle-box px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 transition"
        >
          ${tgIcon}
          <span>تيليجرام: @iihatem49</span>
        </a>

        
      </div>

      <div class="subtle-box rounded-xl px-4 py-3 text-xs leading-relaxed" style="color: var(--text-secondary);">
        نماذج القراءة والقرامر والاستماع من ملفات الحساني: إعداد وترجمة عبدالله الحساني، بإشراف الأستاذة فاطم، وتأسيس الأكاديمية للمهندس أنور. النموذج 52 (قرامر 45 وريدنق 50): جمع وترتيب angel (@Real_MaL4Kx9)، قناة t.me/STEP_5117، وحقوقه لـ angel. حقوق المواد لأصحابها.
      </div>

      <div class="subtle-box rounded-xl px-4 py-3 text-xs leading-relaxed" style="color: var(--text-secondary);">
        ${stepSupport()}
      </div>

      <div class="subtle-box rounded-xl px-4 py-3 text-xs font-semibold leading-relaxed space-y-1" style="color: var(--text-secondary);">
        <div>حقوق النماذج محفوظة لقناة تجميعات ستيب الحساني</div>
        <div>وحقوق الشروحات محفوظة لقناة اختبار ستيب بدون تعقيد</div>
      </div>
    </div>
  `;
}

/* =====================================================================
   لون أخضر أخف وعصري لإنجاز الدرس + زر تحديد كمكتمل
===================================================================== */
function getCompletedLessonVisuals(isCompleted) {
  if (!isCompleted) {
    return {
      cardStyle: '',
      badgeHtml: '',
      titleClass: '',
      completeBtnStyle: ''
    };
  }

  const dark = isDarkThemeActive();
  return {
    cardStyle: dark
      ? 'border: 1px solid rgba(52, 211, 153, 0.30); background: linear-gradient(125deg, rgba(16, 185, 129, 0.09) 0%, rgba(15, 23, 42, 0.85) 70%);'
      : 'border: 1px solid rgba(5, 150, 105, 0.26); background: linear-gradient(125deg, rgba(16, 185, 129, 0.06) 0%, rgba(240, 253, 250, 0.96) 72%);',
    badgeHtml: dark
      ? '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 inline-flex items-center gap-1"><span>منجز</span></span>'
      : '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-600/25 bg-emerald-50 text-emerald-800 inline-flex items-center gap-1"><span>منجز</span></span>',
    titleClass: dark ? 'text-emerald-200' : 'text-emerald-900',
    completeBtnStyle: dark
      ? 'background-color: rgba(148, 163, 184, 0.12); color: #a7f3d0; border: 1px solid rgba(52, 211, 153, 0.28);'
      : 'background-color: rgba(15, 23, 42, 0.04); color: #065f46; border: 1px solid rgba(5, 150, 105, 0.24);'
  };
}

function getUncompletedActionBtnStyle() {
  const dark = isDarkThemeActive();
  return dark
    ? 'background-color: rgba(148, 163, 184, 0.09); color: var(--text-secondary); border: 1px solid rgba(148, 163, 184, 0.22);'
    : 'background-color: rgba(15, 23, 42, 0.03); color: var(--text-secondary); border: 1px solid rgba(15, 23, 42, 0.14);';
}

/* =====================================================================
   نافذة تأكيد الإنجاز لمن لم يحل الكويز
===================================================================== */
function ensureUnfinishedQuizModal() {
  if (document.getElementById('unsolvedQuizConfirmModal')) return;
  const dark = isDarkThemeActive();
  const modal = document.createElement('div');
  modal.id = 'unsolvedQuizConfirmModal';
  modal.className = 'hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75';
  modal.innerHTML = `
    <div id="unsolvedQuizConfirmBox" style="background-color: ${dark ? '#111827' : '#ffffff'}; color: ${dark ? '#f8fafc' : '#0f172a'}; border: 1px solid rgba(251, 191, 36, 0.45);" class="w-full max-w-md rounded-2xl p-6 space-y-5 shadow-2xl">
      <div class="space-y-2">
        <span class="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35">تنبيه قبل الإنجاز</span>
        <h3 class="text-lg font-bold">أنت لم تحل الكويز بعد</h3>
        <p class="text-sm leading-relaxed" style="color: ${dark ? '#cbd5e1' : '#334155'};">
          أنت لم تحل الكويز بعد، هل متأكد تبي تحطه كمنجز؟
        </p>
      </div>
      <div class="flex items-center justify-end gap-2.5">
        <button
          type="button"
          onclick="cancelMarkLessonComplete()"
          class="elevated-box px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
        >
          إلغاء
        </button>
        <button
          type="button"
          onclick="confirmMarkLessonComplete()"
          class="accent-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
        >
          نعم، حطه كمنجز
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function syncUnfinishedQuizModalTheme() {
  const box = document.getElementById('unsolvedQuizConfirmBox');
  if (!box) return;
  const dark = isDarkThemeActive();
  box.style.backgroundColor = dark ? '#111827' : '#ffffff';
  box.style.color = dark ? '#f8fafc' : '#0f172a';
  const desc = box.querySelector('p');
  if (desc) desc.style.color = dark ? '#cbd5e1' : '#334155';
}

function findLessonById(lessonId) {
  return getAllLessonsFlat().find(u => u.id === lessonId) || null;
}

function openUnfinishedQuizModal(lessonId) {
  ensureUnfinishedQuizModal();
  syncUnfinishedQuizModalTheme();
  pendingCompleteLessonId = lessonId;
  const modal = document.getElementById('unsolvedQuizConfirmModal');
  if (modal) modal.classList.remove('hidden');
}

function cancelMarkLessonComplete() {
  pendingCompleteLessonId = null;
  const modal = document.getElementById('unsolvedQuizConfirmModal');
  if (modal) modal.classList.add('hidden');
}

function confirmMarkLessonComplete() {
  const id = pendingCompleteLessonId;
  cancelMarkLessonComplete();
  if (id) {
    commitLessonCompleteToggle(id);
  }
}

/* =====================================================================
   نافذة تقرير الكويز بعد الانتهاء
===================================================================== */
function ensureQuizReportModal() {
  if (document.getElementById('quizReportModal')) return;
  const dark = isDarkThemeActive();
  const modal = document.createElement('div');
  modal.id = 'quizReportModal';
  modal.className = 'hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75';
  modal.innerHTML = `
    <div id="quizReportModalBox" style="background-color: ${dark ? '#111827' : '#ffffff'}; color: ${dark ? '#f8fafc' : '#0f172a'}; border: 1px solid var(--fade-border);" class="w-full max-w-lg rounded-2xl p-6 space-y-5 shadow-2xl">
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-1">
          <span id="reportSectionBadge" class="accent-badge inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full"></span>
          <h3 id="reportQuizTitle" class="text-lg sm:text-xl font-bold">تقرير الكويز</h3>
        </div>
        <button
          type="button"
          onclick="closeQuizReportModal()"
          class="elevated-box px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
        >
          إغلاق
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="subtle-box rounded-xl p-4 space-y-1">
          <div class="text-xs" style="color: var(--text-muted);">الدرجة</div>
          <div id="reportScoreValue" class="text-xl sm:text-2xl font-extrabold" style="color: var(--accent-text);"></div>
          <div id="reportScorePct" class="text-xs font-semibold" style="color: var(--text-secondary);"></div>
        </div>

        <div class="subtle-box rounded-xl p-4 space-y-1">
          <div class="text-xs" style="color: var(--text-muted);">الوقت المستغرق</div>
          <div id="reportTimeClock" class="text-xl sm:text-2xl font-extrabold font-en"></div>
          <div id="reportTimeText" class="text-xs" style="color: var(--text-secondary);"></div>
        </div>
      </div>

      <div id="reportMessageBox" class="rounded-xl p-4 space-y-1.5 border">
        <div id="reportMessageHeading" class="text-sm font-bold"></div>
        <p id="reportMessageBody" class="text-xs sm:text-sm leading-relaxed"></p>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        <button
          type="button"
          id="reportGoMistakesBtn"
          onclick="goToMistakesFromReport()"
          class="hidden elevated-box px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
        >
          مراجعة بنك الأخطاء
        </button>
        <button
          type="button"
          onclick="closeQuizReportModal()"
          class="accent-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
        >
          إغلاق التقرير
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function formatElapsedClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor(safe / 60) % 60;
  const parts = hours ? [hours, mins, safe % 60] : [mins, safe % 60];
  return parts.map(part => String(part).padStart(2, '0')).join(':');
}

function formatDurationArabic(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor(safe / 60) % 60;
  const secs = safe % 60;
  const clock = formatElapsedClock(safe);

  let readable = '';
  if (hours > 0) {
    const hourText = hours === 1 ? 'ساعة واحدة' : hours === 2 ? 'ساعتان' : `${hours} ${hours <= 10 ? 'ساعات' : 'ساعة'}`;
    readable = safe % 3600 ? `${hourText} و${formatDurationArabic(safe % 3600).readable}` : hourText;
  } else if (mins > 0 && secs > 0) {
    readable = `${mins} ${mins === 1 ? 'دقيقة' : 'دقائق'} و${secs} ${secs === 1 ? 'ثانية' : 'ثوانٍ'}`;
  } else if (mins > 0) {
    readable = `${mins} ${mins === 1 ? 'دقيقة' : 'دقائق'}`;
  } else {
    readable = `${secs} ${secs === 1 ? 'ثانية' : 'ثوانٍ'}`;
  }

  return { clock, readable };
}

function buildQuizReportCommentary(correctCount, totalCount, pct, elapsedSeconds) {
  const name = (state.profile.name || '').trim();
  const wrongCount = Math.max(0, totalCount - correctCount);
  const timeText = formatDurationArabic(elapsedSeconds).readable;

  if (correctCount === totalCount && totalCount > 0) {
    return {
      heading: `ممتاز يا ${name}، درجة كاملة!`,
      body: `أنهيت الكويز بدون أي خطأ خلال ${timeText}. تركيزك ممتاز وتطبيقك للقاعدة واضح، كمل بنفس الأسلوب.`,
      boxClass: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
    };
  }

  if (pct >= 70) {
    return {
      heading: `أداء جيد جداً يا ${name}`,
      body: `حققت ${correctCount} من ${totalCount} في ${timeText}. باقي لك ${wrongCount} ${wrongCount === 1 ? 'سؤال' : 'أسئلة'} فقط؛ راجعها في بنك الأخطاء لتثبيت الفكرة بالكامل.`,
      boxClass: 'border-teal-400/35 bg-teal-500/15 text-teal-200'
    };
  }

  if (pct >= 50) {
    return {
      heading: `بداية طيبة وتحتاج تثبيت بسيط يا ${name}`,
      body: `أنهيت الكويز خلال ${timeText} بدرجة ${correctCount} من ${totalCount}. تم حفظ الأخطاء في بنك الأخطاء لتراجعها وتفهم سببها بهدوء.`,
      boxClass: 'border-amber-400/35 bg-amber-500/15 text-amber-200'
    };
  }

  return {
    heading: `فرصة ممتازة للتطوير يا ${name}`,
    body: `الدرجة ${correctCount} من ${totalCount} في ${timeText}. راجع الشرح والأمثلة ثم عد للأسئلة في بنك الأخطاء وستلاحظ تحسناً سريعاً.`,
    boxClass: 'border-rose-400/35 bg-rose-500/15 text-rose-200'
  };
}

function isGradableQuizQuestion(question) {
  return question?.gradable !== false && Number.isInteger(question?.correctIndex) && question.correctIndex >= 0;
}

function openQuizReportModal(session, elapsedSeconds) {
  ensureQuizReportModal();
  const dark = isDarkThemeActive();
  const box = document.getElementById('quizReportModalBox');
  if (box) {
    box.style.backgroundColor = dark ? '#111827' : '#ffffff';
    box.style.color = dark ? '#f8fafc' : '#0f172a';
  }

  const questions = session?.questions || [];
  const gradedQuestions = questions.filter(isGradableQuizQuestion);
  const totalCount = gradedQuestions.length;
  const correctCount = gradedQuestions.reduce((acc, q) => {
    return acc + (session.answers?.[q.id] === q.correctIndex ? 1 : 0);
  }, 0);
  const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const duration = formatDurationArabic(elapsedSeconds);
  const comment = buildQuizReportCommentary(correctCount, totalCount, pct, elapsedSeconds);

  const badgeEl = document.getElementById('reportSectionBadge');
  const titleEl = document.getElementById('reportQuizTitle');
  const scoreValEl = document.getElementById('reportScoreValue');
  const scorePctEl = document.getElementById('reportScorePct');
  const timeClockEl = document.getElementById('reportTimeClock');
  const timeTextEl = document.getElementById('reportTimeText');
  const msgBoxEl = document.getElementById('reportMessageBox');
  const msgHeadEl = document.getElementById('reportMessageHeading');
  const msgBodyEl = document.getElementById('reportMessageBody');
  const mistakesBtnEl = document.getElementById('reportGoMistakesBtn');

  if (badgeEl) badgeEl.textContent = session?.sectionLabel || 'تقرير الكويز';
  if (titleEl) titleEl.textContent = session?.title || 'تقرير الكويز';
  if (scoreValEl) scoreValEl.textContent = `${correctCount} / ${totalCount}`;
  if (scorePctEl) scorePctEl.textContent = `النسبة: ${pct}%`;
  if (timeClockEl) timeClockEl.textContent = duration.clock;
  if (timeTextEl) timeTextEl.textContent = duration.readable;

  if (msgBoxEl) {
    msgBoxEl.className = `rounded-xl p-4 space-y-1.5 border ${comment.boxClass}`;
  }
  if (msgHeadEl) msgHeadEl.textContent = comment.heading;
  if (msgBodyEl) msgBodyEl.textContent = comment.body;

  if (mistakesBtnEl) {
    const sessionQuestions = Array.isArray(session?.questions) ? session.questions : [];
    const wrong = sessionQuestions.filter(q => isGradableQuizQuestion(q) && session?.answers?.[q.id] !== undefined && session.answers[q.id] !== q.correctIndex)
      .map(q => ({ part: q.section, bucket: q.mistakeBucket || (session?.mode === 'hassani_quiz' || q.sourceType === 'hassani_model' ? 'hassani' : q.section || session?.section) }))
      .find(({ bucket }) => (state.mistakes?.[bucket] || []).length);
    const destination = wrong?.bucket || '';
    mistakesBtnEl.dataset.mistakeSection = destination;
    mistakesBtnEl.dataset.mistakePart = wrong?.part || '';
    mistakesBtnEl.classList.toggle('hidden', !destination);
  }

  const modal = document.getElementById('quizReportModal');
  if (modal) modal.classList.remove('hidden');
}

function closeQuizReportModal() {
  const modal = document.getElementById('quizReportModal');
  if (modal) modal.classList.add('hidden');
  renderAll();
}

function goToMistakesFromReport() {
  const modal = document.getElementById('quizReportModal');
  const section = modal?.querySelector('#reportGoMistakesBtn')?.dataset.mistakeSection;
  if (['grammar', 'reading', 'listening', 'hassani'].includes(section)) activeMistakeTab = section;
  const part = modal?.querySelector('#reportGoMistakesBtn')?.dataset.mistakePart;
  if (section === 'hassani' && ['grammar', 'reading', 'listening'].includes(part)) activeHassaniMistakeSection = part;
  if (modal) modal.classList.add('hidden');
  navigateTo('mistakes');
}

/* =====================================================================
   حساب الأيام المتبقية والتقدم والخطط
===================================================================== */
function getSafeUnits() {
  return typeof UNITS_BY_SECTION !== 'undefined' && UNITS_BY_SECTION
    ? UNITS_BY_SECTION
    : { quick: [], grammar: [], reading: [], listening: [] };
}

function getQuickFoundationLessons() {
  const units = getSafeUnits();
  if (Array.isArray(units.quick) && units.quick.length) {
    return units.quick;
  }
  if (typeof QUICK_FOUNDATION_UNITS !== 'undefined' && Array.isArray(QUICK_FOUNDATION_UNITS)) {
    return QUICK_FOUNDATION_UNITS;
  }
  return [];
}

function getAllLessonsFlat() {
  const units = getSafeUnits();
  return [
    ...getQuickFoundationLessons(),
    ...(units.grammar || []),
    ...(units.reading || []),
    ...(units.listening || [])
  ];
}

function getCoreCurriculumLessons() {
  const units = getSafeUnits();
  return [
    ...(units.grammar || []),
    ...(units.reading || []),
    ...(units.listening || [])
  ];
}

function getPlannedLessonsForSection(section) {
  const allById = new Map(getAllLessonsFlat().map(item => [item.id, item]));
  const selectedByDay = Object.entries(state.customPlan?.daySelections || {})
    .sort(([a], [b]) => Number(a) - Number(b));
  const hasSelectedLessons = selectedByDay.some(([, entry]) => Array.isArray(entry?.lessonIds) && entry.lessonIds.length);

  if (state.customPlan?.active && hasSelectedLessons) {
    const ordered = [];
    const seen = new Set();
    selectedByDay.forEach(([, entry]) => {
      (entry?.lessonIds || []).forEach(id => {
        const lesson = allById.get(id);
        if (lesson && lesson.section === section && !seen.has(id)) {
          seen.add(id);
          ordered.push(lesson);
        }
      });
    });
    return ordered;
  }

  return [];
}

function setUnitsView(view) {
  state.activeUnitsView = view === 'all' ? 'all' : 'plan';
  expandedLessonId = null;
  saveState();
  renderPlanSection();
}

function applyPlanToUnitsAndSections(planKey) {
  if (planKey === 'quick' || planKey === 'week') {
    activePlanSection = 'quick';
  } else if (activePlanSection === 'quick') {
    activePlanSection = 'grammar';
  }
  if (typeof state !== 'undefined') {
    state.activePlanSection = activePlanSection;
    state.activeUnitsView = 'plan';
  }
  expandedLessonId = null;
}
function calcDaysRemaining(dateStr) {
  if (!dateStr) return 0;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) return 0;
  const [y, m, d] = parts;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

function getPlanTaskProgress() {
  const cp = state.customPlan;
  const lessonsDone = new Set(state.completedLessons);
  if (!cp?.active) return { items: [], total: 0, done: 0 };   // only when the exam date is over: until then every student has a plan

  const lessonMap = new Map(getAllCurriculumLessonsCatalog().map(item => [item.id, item]));
  const modelMap = new Map(getAllHassaniModelsCatalog().map(item => [item.id, item]));
  const modelsDone = new Set(state.completedHassaniModels || []);
  const days = Math.max(1, Math.min(90, parseInt(cp.days, 10) || 15));
  const byDay = {};
  let total = 0, done = 0;
  // Each scheduled occurrence counts once, even if marked complete both locally and globally.
  for (let day = 1; day <= days; day++) {
    const sel = getDayPlanSelections(day);
    const lessonIds = [...new Set(sel.lessonIds)].filter(id => lessonMap.has(id));
    const modelIds = [...new Set(sel.modelIds)].filter(id => modelMap.has(id));
    const tasks = Array.isArray(cp.dailyTasks?.[day]) ? cp.dailyTasks[day].filter(Boolean) : [];
    const completedLessons = new Set(lessonIds.filter(id => lessonsDone.has(id) || sel.completedLessonIds.includes(id)));
    const completedModels = new Set(modelIds.filter(id => modelsDone.has(id) || sel.completedModelIds.includes(id)));
    const totalItems = lessonIds.length + modelIds.length + tasks.length;
    const doneItems = completedLessons.size + completedModels.size + tasks.filter(task => task.done).length;
    byDay[day] = { lessonIds, modelIds, tasks, completedLessons, completedModels, totalItems, doneItems };
    total += totalItems;
    done += doneItems;
  }
  return { total, done, byDay, lessonMap, modelMap };
}

function calcOverallProgress({ done, total } = getPlanTaskProgress()) {
  if (!total) return 0;
  return done === total ? 100 : Math.min(99, Math.round(100 * done / total));
}

/* =====================================================================
   قسم الخطط
===================================================================== */
const CURRICULUM_TRACK_OPTIONS = [
  { key: 'grammar', label: 'القرامر', desc: 'قواعد اللغة الإنجليزية والأسئلة المتكررة' },
  { key: 'reading', label: 'الريدنق', desc: 'استراتيجيات القراءة والقطع والتجميعات' },
  { key: 'listening', label: 'الاستماع', desc: 'فهم المقاطع الصوتية وتمييز التفاصيل' },
  { key: 'quick', label: 'التأسيس المستعجل', desc: 'مراجعة سريعة للأساسيات المهمة' },
  { key: 'hassani', label: 'نماذج الحساني', desc: 'تدريب على النماذج والأكثر تكراراً' }
];

let selectedCustomPlanDay = 1;
let generatedPlanShareCode = '';
let plansSectionDelegationBound = false;

function hasMeaningfulCustomPlanContent(planObj) {
  if (!planObj || typeof planObj !== 'object') return false;
  const hasTasks = Object.values(planObj.dailyTasks || {}).some(arr => Array.isArray(arr) && arr.length > 0);
  const hasSelections = Object.values(planObj.daySelections || {}).some(sel => {
    if (!sel || typeof sel !== 'object') return false;
    return (Array.isArray(sel.lessonIds) && sel.lessonIds.length > 0) ||
      (Array.isArray(sel.modelIds) && sel.modelIds.length > 0);
  });
  const hasCustomTitle = Boolean(String(planObj.title || '').trim() && String(planObj.title || '').trim() !== 'خطتي المخصصة');
  return Boolean(planObj.active || hasTasks || hasSelections || hasCustomTitle);
}

function createFreshCustomPlan(nextIndex) {
  return {
    active: true,
    title: `خطتي المخصصة ${nextIndex}`,
    startDate: formatFutureDateISO(0),
    days: 15,
    curriculumPerDay: ['grammar', 'reading', 'listening'],
    dailyTasks: {},
    daySelections: {}
  };
}

function startBrandNewCustomPlan() {
  const def = getDefaultState();
  const currentCp = sanitizeCustomPlanObject(state.customPlan, def.customPlan);
  const archived = Array.isArray(state.savedCustomPlans) ? [...state.savedCustomPlans] : [];

  if (hasMeaningfulCustomPlanContent(currentCp)) {
    const snapshot = JSON.parse(JSON.stringify(currentCp));
    snapshot.active = false;
    archived.unshift({
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      savedAt: new Date().toLocaleDateString(window.stepLang?.now === 'en' ? 'en-GB' : 'ar-SA'),
      plan: snapshot
    });
  }

  const nextPlanNum = archived.length + 1;
  state.savedCustomPlans = archived;
  state.customPlan = createFreshCustomPlan(nextPlanNum);
  selectedCustomPlanDay = 1; planSeen = '';
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
  document.getElementById('customPlanTitleInput')?.focus();
  document.getElementById('customPlanTitleInput')?.select();
  showToast('تم حفظ خطتك السابقة في قسم الخطط وبدء خطة جديدة قابلة للتعديل.');
}

function loadArchivedCustomPlan(archiveId) {
  const archived = Array.isArray(state.savedCustomPlans) ? [...state.savedCustomPlans] : [];
  const targetIdx = archived.findIndex(item => item && item.id === archiveId);
  if (targetIdx === -1) {
    showToast('تعذر العثور على الخطة المحفوظة.');
    return;
  }

  const def = getDefaultState();
  const currentCp = sanitizeCustomPlanObject(state.customPlan, def.customPlan);
  const pickedEntry = archived[targetIdx];
  const pickedPlan = sanitizeCustomPlanObject(pickedEntry.plan, def.customPlan);

  archived.splice(targetIdx, 1);
  if (hasMeaningfulCustomPlanContent(currentCp)) {
    const currentSnapshot = JSON.parse(JSON.stringify(currentCp));
    currentSnapshot.active = false;
    archived.unshift({
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      savedAt: new Date().toLocaleDateString(window.stepLang?.now === 'en' ? 'en-GB' : 'ar-SA'),
      plan: currentSnapshot
    });
  }

  pickedPlan.active = true;
  pickedPlan.startDate = '';   // it goes on from its first unfinished day
  delete pickedPlan.auto;
  state.savedCustomPlans = archived;
  state.customPlan = pickedPlan;
  selectedCustomPlanDay = 1; planSeen = '';
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
  showToast(`تم فتح الخطة "${pickedPlan.title}" للتعديل.`);
}

function removeArchivedCustomPlan(archiveId) {
  const archived = Array.isArray(state.savedCustomPlans) ? state.savedCustomPlans : [];
  state.savedCustomPlans = archived.filter(item => item && item.id !== archiveId);
  saveState();
  renderPlansSection();
  showToast('تمت إزالة الخطة المحفوظة من القائمة.');
}

function getAllCurriculumLessonsCatalog() {
  const units = typeof getSafeUnits === 'function'
    ? getSafeUnits()
    : (typeof UNITS_BY_SECTION !== 'undefined' ? UNITS_BY_SECTION : { quick: [], grammar: [], reading: [], listening: [] });

  const quickList = typeof getQuickFoundationLessons === 'function'
    ? getQuickFoundationLessons()
    : (Array.isArray(units.quick) ? units.quick : (typeof QUICK_FOUNDATION_UNITS !== 'undefined' ? QUICK_FOUNDATION_UNITS : []));

  const buckets = [
    { sec: 'quick', label: 'تأسيس مستعجل', items: quickList || [] },
    { sec: 'grammar', label: 'القرامر', items: units.grammar || [] },
    { sec: 'reading', label: 'الريدنق', items: units.reading || [] },
    { sec: 'listening', label: 'الاستماع', items: units.listening || [] }
  ];

  const seen = new Set();
  const catalog = [];

  buckets.forEach(b => {
    (b.items || []).forEach(u => {
      if (!u || !u.id || seen.has(u.id)) return;
      seen.add(u.id);
      catalog.push({
        id: u.id,
        section: u.section || b.sec,
        sectionLabel: u.sectionLabel || b.label,
        title: u.title || u.id,
        duration: u.duration || ''
      });
    });
  });

  return catalog;
}

function getAllHassaniModelsCatalog() {
  if (window.HASSANI_MODELS_DATA && typeof window.HASSANI_MODELS_DATA === 'object') {
    const src = window.HASSANI_MODELS_DATA;
    const combined = [
      ...(src.frequent || []),
      ...(src.grammar || []),
      ...(src.reading || []),
      ...(src.listening || [])
    ];
    if (combined.length) {
      return combined.map(m => ({
        id: m.id,
        number: m.number || 0,
        title: m.title || m.id,
        sectionLabel: m.sectionLabel || 'نموذج الحساني'
      }));
    }
  }

  const fallback = [];
  const secs = [
    { key: 'grammar', label: 'القرامر', prefix: 'قرامر الحساني' },
    { key: 'reading', label: 'الريدنق', prefix: 'ريدنق الحساني' },
    { key: 'listening', label: 'الاستماع', prefix: 'استماع الحساني' }
  ];

  for (const group of frequentParts()) {
    fallback.push({ id: frequentSetId(group.key, group.number), number: group.number,
      title:group.title, sectionLabel:'الأكثر تكراراً • ' + secs.find(s=>s.key===group.key).label });
  }

  secs.forEach(s => {
    for (let i = 1; i <= 30; i++) {
      const padded = String(i).padStart(2, '0');
      fallback.push({
        id: `hassani-${s.key}-${i}`,
        number: i,
        title: `${s.prefix} — نموذج ${padded}`,
        sectionLabel: s.label
      });
    }
  });

  return fallback;
}

function getDayPlanSelections(dayNum) {
  const key = String(dayNum);
  const cp = state.customPlan || getDefaultState().customPlan;
  const rawByDay = cp.daySelections && typeof cp.daySelections === 'object' ? cp.daySelections : {};
  const entry = rawByDay[key] && typeof rawByDay[key] === 'object' ? rawByDay[key] : {};

  return {
    lessonIds: Array.isArray(entry.lessonIds) ? [...entry.lessonIds] : [],
    modelIds: Array.isArray(entry.modelIds) ? [...entry.modelIds] : [],
    completedLessonIds: Array.isArray(entry.completedLessonIds) ? [...entry.completedLessonIds] : [],
    completedModelIds: Array.isArray(entry.completedModelIds) ? [...entry.completedModelIds] : []
  };
}

function getOtherDaysForPlanItem(kind, itemId, currentDay) {
  const field = kind === 'lesson' ? 'lessonIds' : 'modelIds';
  const selections = state.customPlan?.daySelections || {};
  return Object.entries(selections)
    .filter(([day, value]) => Number(day) !== Number(currentDay) && Array.isArray(value?.[field]) && value[field].includes(itemId))
    .map(([day]) => Number(day))
    .sort((a, b) => a - b);
}

function setPlanItemOnDay(kind, itemId, targetDay, moveFromDays = []) {
  const field = kind === 'lesson' ? 'lessonIds' : 'modelIds';
  const doneField = kind === 'lesson' ? 'completedLessonIds' : 'completedModelIds';
  const selections = { ...(state.customPlan?.daySelections || {}) };
  moveFromDays.forEach(day => {
    const key = String(day);
    const entry = { ...(selections[key] || {}) };
    entry[field] = (entry[field] || []).filter(id => id !== itemId);
    entry[doneField] = (entry[doneField] || []).filter(id => id !== itemId);
    selections[key] = entry;
  });
  const targetKey = String(targetDay);
  const target = { ...(selections[targetKey] || {}) };
  target[field] = Array.from(new Set([...(target[field] || []), itemId]));
  selections[targetKey] = target;
  state.customPlan = { ...state.customPlan, active: true, auto: false, daySelections: selections };
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
}

function showPlanItemDuplicateDialog(kind, itemId, targetDay, existingDays) {
  const label = kind === 'lesson' ? 'الدرس' : 'النموذج';
  document.getElementById('planItemDuplicateDialog')?.remove();
  const dialog = document.createElement('div');
  dialog.id = 'planItemDuplicateDialog';
  dialog.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.innerHTML = `<div class="surface-card w-full max-w-md rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
    <div class="space-y-2"><span class="accent-badge inline-block text-xs font-bold px-2.5 py-1 rounded-full">${label} محدد مسبقاً</span>
    <h3 class="text-lg font-bold">تم اختيار هذا ${label} في ${existingDays.map(d => `اليوم ${d}`).join('، ')}</h3>
    <p class="text-sm leading-relaxed" style="color:var(--text-secondary)">هل تريد إضافته أيضاً لليوم ${targetDay} أو نقله من يومه السابق؟</p></div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><button type="button" data-duplicate-action="add" class="accent-btn px-3 py-3 rounded-xl text-xs sm:text-sm font-bold">إضافته مرة أخرى</button>
    <button type="button" data-duplicate-action="move" class="subtle-box px-3 py-3 rounded-xl text-xs sm:text-sm font-bold">نقله إلى هذا اليوم</button></div>
    <button type="button" data-duplicate-action="cancel" class="w-full elevated-box px-3 py-2.5 rounded-xl text-xs font-semibold">إلغاء</button></div>`;
  document.body.appendChild(dialog);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) { dialog.remove(); return; }
    const action = event.target.closest('[data-duplicate-action]')?.getAttribute('data-duplicate-action');
    if (!action) return;
    dialog.remove();
    if (action === 'add') setPlanItemOnDay(kind, itemId, targetDay);
    if (action === 'move') setPlanItemOnDay(kind, itemId, targetDay, existingDays);
  });
}

function handlePlanItemSelection(kind, itemId, targetDay) {
  const current = getDayPlanSelections(targetDay);
  const field = kind === 'lesson' ? 'lessonIds' : 'modelIds';
  if (current[field].includes(itemId)) {
    if (kind === 'lesson') toggleLessonInDayPlan(targetDay, itemId);
    else toggleModelInDayPlan(targetDay, itemId);
    return;
  }
  const elsewhere = getOtherDaysForPlanItem(kind, itemId, targetDay);
  if (elsewhere.length) showPlanItemDuplicateDialog(kind, itemId, targetDay, elsewhere);
  else setPlanItemOnDay(kind, itemId, targetDay);
}

function updateDayPlanSelections(dayNum, mutatorFn) {
  const key = String(dayNum);
  const cp = state.customPlan || getDefaultState().customPlan;
  const allSelections = { ...(cp.daySelections && typeof cp.daySelections === 'object' ? cp.daySelections : {}) };
  const current = getDayPlanSelections(dayNum);
  const next = mutatorFn(current) || current;

  allSelections[key] = {
    lessonIds: Array.from(new Set(next.lessonIds || [])),
    modelIds: Array.from(new Set(next.modelIds || [])),
    completedLessonIds: Array.from(new Set(next.completedLessonIds || [])),
    completedModelIds: Array.from(new Set(next.completedModelIds || []))
  };

  const same = (a, b) => a.length === b.length && a.every(id => b.includes(id));
  state.customPlan = {
    ...cp,
    active: true,
    auto: Boolean(cp.auto && same(current.lessonIds, allSelections[key].lessonIds) && same(current.modelIds, allSelections[key].modelIds)),   // ticking off is no change of plan
    daySelections: allSelections
  };
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
}

let dayLessonFilterSection = 'all';
let dayLessonSearchText = '';
let dayModelSearchText = '';

function applyPresetStudyPlan(presetKey) {
  const validPreset = ['week', '15days', 'month'].includes(presetKey) ? presetKey : 'month';
  const presetDaysMap = { week: 7, '15days': 15, month: 30 };

  state.profile.plan = validPreset;
  state.customPlan = {
    ...(state.customPlan || getDefaultState().customPlan),
    active: false,
    days: presetDaysMap[validPreset]
  };
  applyPlanToUnitsAndSections(validPreset);
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
  showToast(`تم اعتماد ${getPlanDisplayName(validPreset)} وتحديث الصفحة الرئيسية.`);
}

function toggleCurriculumTrackForCustomPlan(trackKey) {
  const cp = state.customPlan || getDefaultState().customPlan;
  const current = Array.isArray(cp.curriculumPerDay) ? [...cp.curriculumPerDay] : ['grammar', 'reading'];
  const exists = current.includes(trackKey);
  const next = exists ? current.filter(k => k !== trackKey) : [...current, trackKey];

  state.customPlan = {
    ...cp,
    active: true,
    curriculumPerDay: next.length ? next : ['grammar']
  };
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
}

function saveCustomPlanSettings() {
  const titleEl = document.getElementById('customPlanTitleInput');
  const daysEl = document.getElementById('customPlanDaysInput');
  const title = (titleEl?.value || '').trim() || 'خطتي المخصصة';
  const rawDays = parseInt(daysEl?.value, 10);
  const days = Number.isNaN(rawDays)
    ? Math.max(1, Math.min(90, parseInt(state.customPlan?.days, 10) || 15))
    : Math.max(1, Math.min(90, rawDays));

  const cp = state.customPlan || getDefaultState().customPlan;
  const tracks = Array.isArray(cp.curriculumPerDay) && cp.curriculumPerDay.length
    ? cp.curriculumPerDay
    : ['grammar', 'reading'];

  state.customPlan = {
    ...cp,
    active: true,
    auto: Boolean(cp.auto && days === cp.days),
    title,
    days,
    curriculumPerDay: tracks
  };
  if (selectedCustomPlanDay > days) selectedCustomPlanDay = 1;
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
  showToast(`تم اعتماد "${title}" وتحديث الصفحة الرئيسية.`);
}

function addCustomTaskToDay(dayNum) {
  const input = document.getElementById('newCustomDayTaskInput');
  const text = (input?.value || '').trim();
  if (!text) {
    showToast('اكتب المهمة أولاً.');
    return;
  }

  const cp = state.customPlan || getDefaultState().customPlan;
  const key = String(dayNum);
  const currentTasks = Array.isArray(cp.dailyTasks?.[key]) ? [...cp.dailyTasks[key]] : [];
  currentTasks.push({
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    done: false
  });

  state.customPlan = {
    ...cp,
    active: true,
    dailyTasks: {
      ...(cp.dailyTasks || {}),
      [key]: currentTasks
    }
  };
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  if (input) input.value = '';
  renderPlansSection();
  renderDashboard();
}

function toggleCustomTaskDone(dayNum, taskId) {
  const cp = state.customPlan || getDefaultState().customPlan;
  const key = String(dayNum);
  const currentTasks = Array.isArray(cp.dailyTasks?.[key]) ? [...cp.dailyTasks[key]] : [];
  const nextTasks = currentTasks.map(t => (t.id === taskId ? { ...t, done: !t.done } : t));

  state.customPlan = {
    ...cp,
    active: true,
    dailyTasks: {
      ...(cp.dailyTasks || {}),
      [key]: nextTasks
    }
  };
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
}

function deleteCustomTask(dayNum, taskId) {
  const cp = state.customPlan || getDefaultState().customPlan;
  const key = String(dayNum);
  const currentTasks = Array.isArray(cp.dailyTasks?.[key]) ? [...cp.dailyTasks[key]] : [];
  const nextTasks = currentTasks.filter(t => t.id !== taskId);

  state.customPlan = {
    ...cp,
    active: true,
    dailyTasks: {
      ...(cp.dailyTasks || {}),
      [key]: nextTasks
    }
  };
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
}

function generateAndShowPlanCode() {
  generatedPlanShareCode = buildShareablePlanCode();
  const box = document.getElementById('planShareCodeBox');
  if (box) {
    box.value = generatedPlanShareCode;
    box.focus();
    box.select();
  }
  showToast('تم توليد كود الخطة.');
}

function copyPlanShareCode() {
  const box = document.getElementById('planShareCodeBox');
  const code = (box?.value || '').trim() || buildShareablePlanCode();
  generatedPlanShareCode = code;
  if (box) box.value = code;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => {
      showToast('تم نسخ كود الخطة.');
    }).catch(() => {
      box?.select();
      document.execCommand('copy');
      showToast('تم نسخ كود الخطة.');
    });
  } else if (box) {
    box.select();
    document.execCommand('copy');
    showToast('تم نسخ كود الخطة.');
  }
}

function importPlanFromCodeInput() {
  const input = document.getElementById('importPlanCodeInput');
  const raw = (input?.value || '').trim();
  if (!raw) {
    showToast('الصق كود الخطة أولاً.');
    return;
  }

  try {
    const parsed = parseShareablePlanCode(raw);
    if (!parsed) {
      showToast('كود الخطة غير صالح.');
      return;
    }

    if (parsed.planKey && SAFE_PLAN_LABELS[parsed.planKey]) {
      state.profile.plan = parsed.planKey;
    }

    state.customPlan = {
      ...(state.customPlan || getDefaultState().customPlan),
      active: parsed.active,
      title: parsed.title,
      days: parsed.days,
      curriculumPerDay: parsed.curriculumPerDay,
      dailyTasks: parsed.dailyTasks,
      daySelections: parsed.daySelections,
      startDate: formatFutureDateISO(0), auto: false
    };
    migrateFrequentProgress(state);
    selectedCustomPlanDay = 1; planSeen = '';
    generatedPlanShareCode = buildShareablePlanCode();
    saveState();
    if (input) input.value = '';
    renderPlansSection();
    renderDashboard();
    showToast(`تم اعتماد الخطة "${parsed.title}" وتحديث الصفحة الرئيسية.`);
  } catch (err) {
    showToast('تعذر قراءة كود الخطة؛ تأكد من نسخه كاملاً.');
  }
}

function toggleLessonInDayPlan(dayNum, lessonId) {
  updateDayPlanSelections(dayNum, (sel) => {
    const exists = sel.lessonIds.includes(lessonId);
    const lessonIds = exists
      ? sel.lessonIds.filter(id => id !== lessonId)
      : [...sel.lessonIds, lessonId];
    const completedLessonIds = exists
      ? sel.completedLessonIds.filter(id => id !== lessonId)
      : sel.completedLessonIds;
    return { ...sel, lessonIds, completedLessonIds };
  });
  renderPlansSection();
  renderDashboard();
}

function toggleModelInDayPlan(dayNum, modelId) {
  updateDayPlanSelections(dayNum, (sel) => {
    const exists = sel.modelIds.includes(modelId);
    const modelIds = exists
      ? sel.modelIds.filter(id => id !== modelId)
      : [...sel.modelIds, modelId];
    const completedModelIds = exists
      ? sel.completedModelIds.filter(id => id !== modelId)
      : sel.completedModelIds;
    return { ...sel, modelIds, completedModelIds };
  });
  renderPlansSection();
  renderDashboard();
}

function toggleDaySelectedLessonDone(dayNum, lessonId) {
  updateDayPlanSelections(dayNum, (sel) => {
    const done = sel.completedLessonIds.includes(lessonId);
    return {
      ...sel,
      completedLessonIds: done
        ? sel.completedLessonIds.filter(id => id !== lessonId)
        : [...sel.completedLessonIds, lessonId]
    };
  });
  renderPlansSection();
  renderDashboard();
}

function toggleDaySelectedModelDone(dayNum, modelId) {
  updateDayPlanSelections(dayNum, (sel) => {
    const done = sel.completedModelIds.includes(modelId);
    return {
      ...sel,
      completedModelIds: done
        ? sel.completedModelIds.filter(id => id !== modelId)
        : [...sel.completedModelIds, modelId]
    };
  });
  renderPlansSection();
  renderDashboard();
}

function saveCurrentDayPlanExplicitly(dayNum) {
  const titleEl = document.getElementById('customPlanTitleInput');
  const daysEl = document.getElementById('customPlanDaysInput');
  const title = (titleEl?.value || '').trim() || (state.customPlan?.title || 'خطتي المخصصة');
  const rawDays = parseInt(daysEl?.value, 10);
  const days = Number.isNaN(rawDays)
    ? Math.max(1, Math.min(90, parseInt(state.customPlan?.days, 10) || 15))
    : Math.max(1, Math.min(90, rawDays));

  state.customPlan = {
    ...(state.customPlan || getDefaultState().customPlan),
    active: true,
    auto: Boolean(state.customPlan?.auto && days === state.customPlan.days),
    title,
    days
  };
  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();
  showToast(`تم حفظ دروس ونماذج اليوم ${dayNum} وتحديث الصفحة الرئيسية.`);
}

function buildShareablePlanCode() {
  const cp = state.customPlan || getDefaultState().customPlan;
  const bundle = {
    stepPlanCode: 2,
    active: Boolean(cp.active),
    planKey: state.profile?.plan || 'month',
    title: cp.title || 'خطتي المخصصة',
    days: Math.max(1, Math.min(90, parseInt(cp.days, 10) || 15)),
    curriculumPerDay: Array.isArray(cp.curriculumPerDay) && cp.curriculumPerDay.length
      ? cp.curriculumPerDay
      : ['grammar', 'reading'],
    dailyTasks: cp.dailyTasks && typeof cp.dailyTasks === 'object' ? cp.dailyTasks : {},
    daySelections: cp.daySelections && typeof cp.daySelections === 'object' ? cp.daySelections : {}
  };

  const jsonStr = JSON.stringify(bundle);
  const bytes = new TextEncoder().encode(jsonStr);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return `PLAN-${btoa(bin)}`;
}

function parseShareablePlanCode(rawCode) {
  const clean = String(rawCode || '').trim();
  if (!clean) return null;
  const withoutPrefix = clean.startsWith('PLAN-') ? clean.slice(5) : clean;
  const bin = atob(withoutPrefix);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const jsonStr = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== 'object') return null;

  const days = Math.max(1, Math.min(90, parseInt(parsed.days, 10) || 15));
  const curriculumPerDay = Array.isArray(parsed.curriculumPerDay) && parsed.curriculumPerDay.length
    ? parsed.curriculumPerDay.filter(k => CURRICULUM_TRACK_OPTIONS.some(o => o.key === k))
    : ['grammar', 'reading'];

  return {
    active: parsed.active !== undefined ? Boolean(parsed.active) : true,
    planKey: parsed.planKey || 'month',
    title: String(parsed.title || 'خطة مستوردة').trim() || 'خطة مستوردة',
    days,
    curriculumPerDay: curriculumPerDay.length ? curriculumPerDay : ['grammar', 'reading'],
    dailyTasks: parsed.dailyTasks && typeof parsed.dailyTasks === 'object' ? parsed.dailyTasks : {},
    daySelections: parsed.daySelections && typeof parsed.daySelections === 'object' ? parsed.daySelections : {}
  };
}

let dayPickerCategory = 'quick'; // quick | grammar | reading | listening | models
let dayModelGroup = 'frequent'; // 'frequent' | 'basic'
let dayModelSubFilter = 'all'; // 'all' | 'grammar' | 'reading' | 'listening'

function applyCustomDaysValue(newDays, shouldToast = false) {
  const requested = parseInt(newDays, 10);
  const clamped = Math.max(1, Math.min(90, Number.isFinite(requested) ? requested : 15));
  const titleEl = document.getElementById('customPlanTitleInput');
  const title = (titleEl?.value || '').trim() || (state.customPlan?.title || 'خطتي المخصصة');
  const cp = state.customPlan || getDefaultState().customPlan;

  state.customPlan = {
    ...cp,
    active: true,
    auto: Boolean(cp.auto && clamped === cp.days),
    title,
    days: clamped
  };

  if (selectedCustomPlanDay > clamped) {
    selectedCustomPlanDay = clamped;
  }

  generatedPlanShareCode = buildShareablePlanCode();
  saveState();
  renderPlansSection();
  renderDashboard();

  if (shouldToast) {
    showToast(`تم ضبط مدة الخطة على ${clamped} ${clamped === 1 ? 'يوم' : 'أيام'}.`);
  }
}

function bindPlansSectionDelegation(container) {
  if (!container || plansSectionDelegationBound) return;
  plansSectionDelegationBound = true;

  container.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    // التحكم السريع في عدد أيام الخطة (- / + / اختصارات / حتى الاختبار)
    const stepDaysBtn = target.closest('[data-step-plan-days]');
    if (stepDaysBtn) {
      e.preventDefault();
      e.stopPropagation();
      const delta = parseInt(stepDaysBtn.getAttribute('data-step-plan-days'), 10) || 0;
      const currentDays = Math.max(1, Math.min(90, parseInt(state.customPlan?.days, 10) || 15));
      applyCustomDaysValue(currentDays + delta, false);
      return;
    }

    const quickDaysBtn = target.closest('[data-quick-plan-days]');
    if (quickDaysBtn) {
      e.preventDefault();
      e.stopPropagation();
      const val = parseInt(quickDaysBtn.getAttribute('data-quick-plan-days'), 10) || 15;
      applyCustomDaysValue(val, true);
      return;
    }

    if (target.closest('#syncDaysToExamBtn')) {
      e.preventDefault();
      e.stopPropagation();
      const rem = calcDaysRemaining(state.profile?.examDate);
      if (!state.profile?.examDate || rem <= 0) {
        showToast('تاريخ الاختبار غير محدد أو قد مضى؛ حدده من الإعدادات أولاً.');
        return;
      }
      applyCustomDaysValue(Math.min(90, rem), true);
      return;
    }

    if (target.closest('#startBrandNewPlanBtn')) {
      e.preventDefault();
      e.stopPropagation();
      startBrandNewCustomPlan();
      return;
    }

    const loadArchiveBtn = target.closest('[data-load-archived-plan]');
    if (loadArchiveBtn) {
      e.preventDefault();
      e.stopPropagation();
      loadArchivedCustomPlan(loadArchiveBtn.getAttribute('data-load-archived-plan'));
      return;
    }

    const delArchiveBtn = target.closest('[data-remove-archived-plan]');
    if (delArchiveBtn) {
      e.preventDefault();
      e.stopPropagation();
      removeArchivedCustomPlan(delArchiveBtn.getAttribute('data-remove-archived-plan'));
      return;
    }

    const presetBtn = target.closest('[data-preset-plan]');
    if (presetBtn) {
      e.preventDefault();
      e.stopPropagation();
      applyPresetStudyPlan(presetBtn.getAttribute('data-preset-plan'));
      return;
    }

    const trackBtn = target.closest('[data-custom-track]');
    if (trackBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleCurriculumTrackForCustomPlan(trackBtn.getAttribute('data-custom-track'));
      return;
    }

    if (target.closest('#saveCustomPlanBtn')) {
      e.preventDefault();
      e.stopPropagation();
      saveCustomPlanSettings();
      const day = document.querySelector('#planDayJump, [data-plan-day]');
      day?.focus({ preventScroll:true });
      day?.scrollIntoView({ block:'center', behavior:'smooth' });
      return;
    }

    if (target.closest('#saveDayPlanExplicitBtn')) {
      e.preventDefault();
      e.stopPropagation();
      saveCurrentDayPlanExplicitly(selectedCustomPlanDay);
      return;
    }

    const dayBtn = target.closest('[data-plan-day]');
    if (dayBtn) {
      e.preventDefault();
      e.stopPropagation();
      selectedCustomPlanDay = parseInt(dayBtn.getAttribute('data-plan-day'), 10) || 1;
      renderPlansSection();
      renderDashboard();
      return;
    }

    const catBtn = target.closest('[data-day-picker-cat]');
    if (catBtn) {
      e.preventDefault();
      e.stopPropagation();
      dayPickerCategory = catBtn.getAttribute('data-day-picker-cat') || 'quick';
      if(dayPickerCategory !== 'models')dayLessonFilterSection=dayPickerCategory;
      renderPlansSection();
      return;
    }

    const secBtn = target.closest('[data-day-lesson-sec]');
    if (secBtn) {
      e.preventDefault();
      e.stopPropagation();
      dayLessonFilterSection = secBtn.getAttribute('data-day-lesson-sec') || 'grammar';
      renderPlansSection();
      return;
    }

    const modGroupBtn = target.closest('[data-day-model-group]');
    if (modGroupBtn) {
      e.preventDefault();
      e.stopPropagation();
      dayModelGroup = modGroupBtn.getAttribute('data-day-model-group') || 'frequent';
      dayModelSubFilter = dayModelGroup === 'frequent' ? 'all' : 'grammar';
      renderPlansSection();
      return;
    }

    const modSubBtn = target.closest('[data-day-model-sub]');
    if (modSubBtn) {
      e.preventDefault();
      e.stopPropagation();
      dayModelSubFilter = modSubBtn.getAttribute('data-day-model-sub') || 'all';
      renderPlansSection();
      return;
    }

    const pickLessonBtn = target.closest('[data-pick-day-lesson]');
    if (pickLessonBtn) {
      e.preventDefault();
      e.stopPropagation();
      handlePlanItemSelection('lesson', pickLessonBtn.getAttribute('data-pick-day-lesson'), selectedCustomPlanDay);
      return;
    }

    const pickModelBtn = target.closest('[data-pick-day-model]');
    if (pickModelBtn) {
      e.preventDefault();
      e.stopPropagation();
      handlePlanItemSelection('model', pickModelBtn.getAttribute('data-pick-day-model'), selectedCustomPlanDay);
      return;
    }

    const remLessonBtn = target.closest('[data-remove-day-lesson]');
    if (remLessonBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleLessonInDayPlan(selectedCustomPlanDay, remLessonBtn.getAttribute('data-remove-day-lesson'));
      return;
    }

    const remModelBtn = target.closest('[data-remove-day-model]');
    if (remModelBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleModelInDayPlan(selectedCustomPlanDay, remModelBtn.getAttribute('data-remove-day-model'));
      return;
    }

    const doneLessonBtn = target.closest('[data-day-lesson-done]');
    if (doneLessonBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleDaySelectedLessonDone(selectedCustomPlanDay, doneLessonBtn.getAttribute('data-day-lesson-done'));
      return;
    }

    const doneModelBtn = target.closest('[data-day-model-done]');
    if (doneModelBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleDaySelectedModelDone(selectedCustomPlanDay, doneModelBtn.getAttribute('data-day-model-done'));
      return;
    }

    if (target.closest('#addCustomDayTaskBtn')) {
      e.preventDefault();
      e.stopPropagation();
      addCustomTaskToDay(selectedCustomPlanDay);
      return;
    }

    const toggleTaskBtn = target.closest('[data-toggle-task]');
    if (toggleTaskBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleCustomTaskDone(selectedCustomPlanDay, toggleTaskBtn.getAttribute('data-toggle-task'));
      return;
    }

    const delTaskBtn = target.closest('[data-del-task]');
    if (delTaskBtn) {
      e.preventDefault();
      e.stopPropagation();
      deleteCustomTask(selectedCustomPlanDay, delTaskBtn.getAttribute('data-del-task'));
      return;
    }

    if (target.closest('#generatePlanShareCodeBtn')) {
      e.preventDefault();
      e.stopPropagation();
      generateAndShowPlanCode();
      return;
    }

    if (target.closest('#copyPlanShareCodeBtn')) {
      e.preventDefault();
      e.stopPropagation();
      copyPlanShareCode();
      return;
    }

    if (target.closest('#importPlanCodeBtn')) {
      e.preventDefault();
      e.stopPropagation();
      importPlanFromCodeInput();
    }
  });

  container.addEventListener('input', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    if (target.id === 'customPlanDaysSlider') {
      const val = Math.max(1, Math.min(90, parseInt(target.value, 10) || 15));
      const badge = document.getElementById('customPlanDaysLiveBadge');
      target.style.setProperty('--days-fill', (val - 1) / 89 * 100 + '%');
      const hiddenInput = document.getElementById('customPlanDaysInput');
      if (badge) badge.textContent = `${val} ${val === 1 ? 'يوم' : 'أيام'}`;
      if (hiddenInput) hiddenInput.value = String(val);
      return;
    }

    if (target.id === 'customPlanDaysInput') {
      const val = Math.max(1, Math.min(90, parseInt(target.value, 10) || 1));
      const slider = document.getElementById('customPlanDaysSlider');
      const badge = document.getElementById('customPlanDaysLiveBadge');
      if (slider) {
        slider.value = String(val);
        slider.style.setProperty('--days-fill', (val - 1) / 89 * 100 + '%');
      }
      if (badge) badge.textContent = `${val} ${val === 1 ? 'يوم' : 'أيام'}`;
      return;
    }

    if (target.id === 'dayLessonSearchInput') {
      dayLessonSearchText = target.value || '';
      renderPlansSection();
    } else if (target.id === 'dayModelSearchInput') {
      dayModelSearchText = target.value || '';
      renderPlansSection();
    }
  });

  container.addEventListener('change', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.id === 'customPlanTitleInput') {
      state.customPlan.title = target.value.trim() || 'خطتي المخصصة';
      state.customPlan.active = true;
      saveState();
      renderDashboard();
    } else if (target.id === 'customPlanDaysSlider') {
      applyCustomDaysValue(target.value, false);
    } else if (target.id === 'customPlanDaysInput') {
      applyCustomDaysValue(target.value, false);
    }
  });

  container.addEventListener('keydown', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.id === 'newCustomDayTaskInput' && e.key === 'Enter') {
      e.preventDefault();
      addCustomTaskToDay(selectedCustomPlanDay);
    }
  });
}

function renderPlansSection() {
  ensureExtraViewsExist();
  const container = document.getElementById('view-plans');
  if (!container) return;

  bindPlansSectionDelegation(container);
  const isPlansActive = activeNav === 'plans';
  container.classList.toggle('hidden', !isPlansActive);
  container.style.display = isPlansActive ? '' : 'none';
  if (!isPlansActive) return;

  ensureExamPlan();
  const cp = state.customPlan || getDefaultState().customPlan;
  const savedPlans = Array.isArray(state.savedCustomPlans) ? state.savedCustomPlans : [];
  const totalDays = Math.max(1, Math.min(90, parseInt(cp.days, 10) || 15));
  if (selectedCustomPlanDay > totalDays) selectedCustomPlanDay = 1;

  if (!['grammar', 'reading', 'listening', 'quick'].includes(dayLessonFilterSection)) dayLessonFilterSection = 'quick';
  if (dayModelGroup === 'basic' && dayModelSubFilter === 'all') {
    dayModelSubFilter = 'grammar';
  }

  const activeTracks = Array.isArray(cp.curriculumPerDay) && cp.curriculumPerDay.length
    ? cp.curriculumPerDay
    : ['grammar', 'reading'];

  const isCustomActive = Boolean(cp.active);
  const currentPreset = state.profile.plan || 'month';
  const daySel = getDayPlanSelections(selectedCustomPlanDay);

  const dayTasks = Array.isArray(cp.dailyTasks?.[String(selectedCustomPlanDay)])
    ? cp.dailyTasks[String(selectedCustomPlanDay)]
    : [];

  const allLessonsCatalog = getAllCurriculumLessonsCatalog();
  const allModelsCatalog = getAllHassaniModelsCatalog();

  const lessonMap = new Map(allLessonsCatalog.map(l => [l.id, l]));
  const modelMap = new Map(allModelsCatalog.map(m => [m.id, m]));

  const filteredLessonsForPicker = allLessonsCatalog.filter(l => {
    const secOk = l.section === dayLessonFilterSection;
    const q = dayLessonSearchText.trim().toLowerCase();
    const txtOk = !q || `${l.title} ${l.sectionLabel} ${l.id} ${window.stepI18n?.t(l.title) ?? ''} ${window.stepI18n?.t(l.sectionLabel) ?? ''}`.toLowerCase().includes(q);
    return secOk && txtOk;
  });

  const filteredModelsForPicker = allModelsCatalog.filter(m => {
    const isFreq =
      String(m.id || '').includes('frequent') ||
      String(m.sectionLabel || '').includes('الأكثر تكراراً');

    if (dayModelGroup === 'frequent') {
      if (!isFreq) return false;
      if (dayModelSubFilter !== 'all') {
        const matchSec =
          (dayModelSubFilter === 'grammar' && (String(m.id).includes('grammar') || String(m.sectionLabel).includes('القرامر'))) ||
          (dayModelSubFilter === 'reading' && (String(m.id).includes('reading') || String(m.sectionLabel).includes('الريدنق'))) ||
          (dayModelSubFilter === 'listening' && (String(m.id).includes('listening') || String(m.sectionLabel).includes('الاستماع')));
        if (!matchSec) return false;
      }
    } else {
      if (isFreq) return false;
      const secMatches =
        String(m.id || '').startsWith(`hassani-${dayModelSubFilter}-`) ||
        (dayModelSubFilter === 'grammar' && String(m.sectionLabel || '').includes('القرامر')) ||
        (dayModelSubFilter === 'reading' && String(m.sectionLabel || '').includes('الريدنق')) ||
        (dayModelSubFilter === 'listening' && String(m.sectionLabel || '').includes('الاستماع'));
      if (!secMatches) return false;
    }

    const q = dayModelSearchText.trim().toLowerCase();
    if (!q) return true;
    const numMatch = /^\d+$/.test(q) ? parseInt(q, 10) : null;
    if (numMatch !== null && m.number === numMatch) return true;
    return `${m.title} ${m.sectionLabel} ${m.number} ${window.stepI18n?.t(m.title) ?? ''} ${window.stepI18n?.t(m.sectionLabel) ?? ''}`.toLowerCase().includes(q);
  });

  const dayButtonsHtml = Array.from({ length: totalDays }, (_, idx) => {
    const dNum = idx + 1;
    const isSelected = dNum === selectedCustomPlanDay;
    const dSel = getDayPlanSelections(dNum);
    const itemsCount = dSel.lessonIds.length + dSel.modelIds.length + ((cp.dailyTasks?.[String(dNum)] || []).length);
    return `
      <button
        type="button"
        data-plan-day="${dNum}"
        class="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-1.5 shrink-0 ${isSelected ? 'accent-btn' : 'subtle-box'}"
      >
        <span>اليوم ${dNum}</span>
        ${itemsCount > 0 ? `<span class="text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-white/20 text-white' : 'accent-badge'}">${itemsCount}</span>` : ''}
      </button>
    `;
  }).join('');

  const remainingDays = calcDaysRemaining(state.profile?.examDate);

  container.innerHTML = `
    <div class="space-y-6">
      <div class="surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div class="flex items-start gap-3.5">
          <div class="accent-badge p-2.5 rounded-xl shrink-0">
            ${CALENDAR_PLAN_ICON_SVG}
          </div>
          <div class="space-y-1">
            <h2 class="text-xl font-bold">الخطط والجدول الدراسي</h2>
            <p class="text-xs sm:text-sm" style="color: var(--text-muted);">
              تاريخ الاختبار: <strong style="color: var(--accent-text);">${escapeHtml(state.profile?.examDate || 'غير محدد')}</strong>
              ${state.profile?.examDate ? `• (${remainingDays > 0 ? `باقي ${remainingDays} يوم` : remainingDays === 0 ? 'الاختبار اليوم' : `مضى ${Math.abs(remainingDays)} يوم`})` : ''}
            </p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
          <button
            type="button"
            id="startBrandNewPlanBtn"
            class="accent-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition"
          >
            + خطة جديدة
          </button>
          <span class="accent-badge text-xs font-bold px-3 py-1.5 rounded-xl">
            ${isCustomActive ? `${escapeHtml(cp.title)} (${totalDays} يوم)` : getPlanDisplayName(currentPreset)}
          </span>
        </div>
      </div>

      ${savedPlans.length ? `
        <div class="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-base sm:text-lg font-bold">خططك المحفوظة (${savedPlans.length})</h3>
              <p class="text-xs" style="color: var(--text-muted);">
                خططك السابقة محفوظة هنا دون حذف؛ يمكنك فتح أي خطة لتعديلها أو إزالتها من القائمة.
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${savedPlans.map(entry => {
              const pObj = entry.plan || {};
              const daysCount = Math.max(1, Math.min(90, parseInt(pObj.days, 10) || 15));
              const selCount = Object.values(pObj.daySelections || {}).reduce(
                (acc, s) => acc + ((s?.lessonIds?.length || 0) + (s?.modelIds?.length || 0)),
                0
              );
              const tasksCount = Object.values(pObj.dailyTasks || {}).reduce(
                (acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0),
                0
              );
              return `
                <div class="subtle-box rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div class="space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="accent-badge text-[11px] font-bold px-2.5 py-0.5 rounded-full">${daysCount} أيام</span>
                      ${entry.savedAt ? `<span class="text-[11px]" style="color: var(--text-muted);">${escapeHtml(entry.savedAt)}</span>` : ''}
                    </div>
                    <div class="font-bold text-sm sm:text-base">${escapeHtml(pObj.title || 'خطة محفوظة')}</div>
                    <div class="text-xs" style="color: var(--text-secondary);">
                      ${selCount} درس/نموذج • ${tasksCount} مهمة إضافية
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      data-load-archived-plan="${escapeHtml(entry.id)}"
                      class="accent-btn px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      فتح وتعديل الخطة
                    </button>
                    <button
                      type="button"
                      data-remove-archived-plan="${escapeHtml(entry.id)}"
                      class="px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      حذف من المحفوظات
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="surface-card rounded-2xl p-5 sm:p-6 space-y-6" style="${isCustomActive ? 'border: 2px solid var(--accent-border); box-shadow: 0 0 0 3px var(--accent-soft);' : ''}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <h3 class="text-base sm:text-lg font-bold">إنشاء خطتك الدراسية</h3>
              ${isCustomActive ? '<span class="accent-badge text-[11px] font-bold px-2.5 py-0.5 rounded-full">مفعّلة</span>' : ''}
            </div>
            <p class="text-xs" style="color: var(--text-muted);">
              حدّد اسم الخطة ومدتها، ثم اختر اليوم وأضف له الدروس أو النماذج.
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="sm:col-span-2 space-y-1.5">
            <label for="customPlanTitleInput" class="block text-xs font-bold" style="color: var(--text-secondary);">اسم الخطة</label>
            <input
              type="text"
              id="customPlanTitleInput"
              value="${escapeHtml(cp.title || 'خطتي المخصصة')}"
              placeholder="مثال: خطة مراجعة ستيب النهائية"
              class="w-full subtle-box rounded-xl px-4 py-2.5 text-xs sm:text-sm outline-none"
            />
          </div>

          <div class="space-y-2 min-w-0">
            <label for="customPlanDaysInput" class="block text-xs font-bold" style="color: var(--text-secondary);">مدة الخطة (1–90 يوم)</label>
            <div class="plan-day-stepper grid grid-cols-[44px_minmax(0,1fr)_44px] gap-2 items-center">
              <button type="button" data-step-plan-days="-1" aria-label="تقليل يوم" class="subtle-box min-h-11 rounded-xl text-lg font-bold">−</button>
              <input type="number" id="customPlanDaysInput" min="1" max="90" value="${totalDays}" inputmode="numeric" class="w-full min-w-0 subtle-box rounded-xl px-3 py-2.5 text-center text-sm font-bold outline-none" />
              <button type="button" data-step-plan-days="1" aria-label="زيادة يوم" class="subtle-box min-h-11 rounded-xl text-lg font-bold">+</button>
            </div>
            <button type="button" id="syncDaysToExamBtn" class="subtle-box w-full rounded-xl px-3 py-2 text-xs font-semibold">ضبط الأيام حتى موعد الاختبار</button>
          </div>
        </div>

        <div class="pt-5 border-t space-y-5" style="border-color: var(--border-color);">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-sm sm:text-base font-bold">اختر اليوم لتحديد دروسه ونماذجه:</div>
            <span class="text-xs" style="color: var(--text-muted);">المحدد حالياً: اليوم ${selectedCustomPlanDay} من ${totalDays}</span>
          </div>

          <div class="flex items-center gap-2 overflow-x-auto pb-2">
            ${dayButtonsHtml}
          </div>

          <div class="subtle-box rounded-2xl p-4 sm:p-5 space-y-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 class="text-sm sm:text-base font-extrabold" style="color: var(--accent-text);">
                  محتوى اليوم ${selectedCustomPlanDay} المحفوظ
                </h4>
                <p class="text-xs" style="color: var(--text-muted);">
                  دروسك ونماذجك المحددة لهذا اليوم (${daySel.lessonIds.length} دروس • ${daySel.modelIds.length} نماذج).
                </p>
              </div>
              <button
                type="button"
                id="saveDayPlanExplicitBtn"
                class="accent-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                حفظ اليوم ${selectedCustomPlanDay} ✓
              </button>
            </div>

            <div class="space-y-2.5">
              <div class="text-xs font-bold">الدروس المحددة لليوم ${selectedCustomPlanDay}:</div>
              ${daySel.lessonIds.length ? `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  ${daySel.lessonIds.map(lid => {
                    const lObj = lessonMap.get(lid);
                    if (!lObj) return '';
                    const isDone = daySel.completedLessonIds.includes(lid) || state.completedLessons.includes(lid);
                    return `
                      <div class="elevated-box rounded-xl p-3 flex items-center justify-between gap-2">
                        <div class="min-w-0 space-y-0.5">
                          <div class="flex items-center gap-1.5">
                            <span class="accent-badge text-[10px] font-bold px-2 py-0.5 rounded-full">${escapeHtml(lObj.sectionLabel)}</span>
                            <span class="text-[11px] font-bold text-emerald-300">✓ مختار</span>
                            ${isDone ? '<span class="text-[11px] font-bold text-emerald-300">• منجز</span>' : ''}
                          </div>
                          <div class="text-xs sm:text-sm font-bold truncate">${escapeHtml(lObj.title)}</div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-day-lesson-done="${lid}"
                            class="subtle-box px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            ${isDone ? 'إلغاء' : 'إنجاز'}
                          </button>
                          <button
                            type="button"
                            onclick="jumpToLesson('${lObj.section}', '${lObj.id}')"
                            class="accent-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            فتح
                          </button>
                          <button
                            type="button"
                            data-remove-day-lesson="${lid}"
                            class="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            إزالة
                          </button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : `
                <div class="elevated-box rounded-xl p-3.5 text-xs" style="color: var(--text-muted);">
                  لم تحدد دروساً لليوم ${selectedCustomPlanDay} بعد — اخترها من قسم المنهج بالأسفل.
                </div>
              `}
            </div>

            <div class="space-y-2.5">
              <div class="text-xs font-bold">النماذج المحددة لليوم ${selectedCustomPlanDay}:</div>
              ${daySel.modelIds.length ? `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  ${daySel.modelIds.map(mid => {
                    const mObj = modelMap.get(mid);
                    if (!mObj) return '';
                    const isDone = daySel.completedModelIds.includes(mid) || (state.completedHassaniModels || []).includes(mid);
                    return `
                      <div class="elevated-box rounded-xl p-3 flex items-center justify-between gap-2">
                        <div class="min-w-0 space-y-0.5">
                          <div class="flex items-center gap-1.5">
                            <span class="accent-badge text-[10px] font-bold px-2 py-0.5 rounded-full">${escapeHtml(mObj.sectionLabel)}</span>
                            <span class="text-[11px] font-bold text-emerald-300">✓ مختار</span>
                            ${isDone ? '<span class="text-[11px] font-bold text-emerald-300">• منجز</span>' : ''}
                          </div>
                          <div class="text-xs sm:text-sm font-bold truncate">${escapeHtml(mObj.title)}</div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-day-model-done="${mid}"
                            class="subtle-box px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            ${isDone ? 'إلغاء' : 'إنجاز'}
                          </button>
                          <button
                            type="button"
                            onclick="openPlanModel('${mid}')"
                            class="accent-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            فتح
                          </button>
                          <button
                            type="button"
                            data-remove-day-model="${mid}"
                            class="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            إزالة
                          </button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : `
                <div class="elevated-box rounded-xl p-3.5 text-xs" style="color: var(--text-muted);">
                  لم تحدد نماذج لليوم ${selectedCustomPlanDay} بعد — اخترها من قسم النماذج بالأسفل.
                </div>
              `}
            </div>

            <div class="pt-4 border-t space-y-4" style="border-color: var(--border-color);">
              <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
                ${[
                  { key:'quick', label:'تأسيس مستعجل' },
                  { key:'grammar', label:'القواعد' },
                  { key:'reading', label:'القراءة' },
                  { key:'listening', label:'الاستماع' },
                  { key:'models', label:'نماذج الحساني' }
                ].map(option => `
                  <button type="button" data-day-picker-cat="${option.key}"
                    class="py-2.5 px-2 rounded-xl text-xs font-bold ${dayPickerCategory === option.key ? 'accent-btn' : 'elevated-box'}">
                    ${option.label}
                  </button>
                `).join('')}
              </div>
              ${dayPickerCategory !== 'models' ? `
                <div class="space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="text-xs sm:text-sm font-bold">اختر الدروس من المنهج لليوم ${selectedCustomPlanDay}</div>
                    <span class="text-[11px]" style="color: var(--text-muted);">اضغط على الدرس لإضافته أو إزالته</span>
                  </div>

                  <input
                    type="search"
                    id="dayLessonSearchInput"
                    value="${escapeHtml(dayLessonSearchText)}"
                    placeholder="ابحث باسم الدرس داخل القسم المحدد..."
                    class="w-full elevated-box rounded-xl px-3.5 py-2 text-xs outline-none"
                  />

                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    ${filteredLessonsForPicker.length ? filteredLessonsForPicker.map(les => {
                      const selected = daySel.lessonIds.includes(les.id);
                      const otherDays = getOtherDaysForPlanItem('lesson', les.id, selectedCustomPlanDay);
                      const isDark = typeof isDarkThemeActive === 'function' ? isDarkThemeActive() : document.documentElement.classList.contains('dark');
                      const chosenStyle = isDark
                        ? 'border: 1.5px solid rgba(52,211,153,.58); background:linear-gradient(125deg,rgba(16,185,129,.16),rgba(15,23,42,.88) 78%); box-shadow:0 0 0 2px rgba(16,185,129,.12);'
                        : 'border: 1.5px solid rgba(5,150,105,.4); background:linear-gradient(125deg,rgba(16,185,129,.10),rgba(240,253,250,.98) 78%); box-shadow:0 0 0 2px rgba(16,185,129,.08);';
                      return `
                        <button
                          type="button"
                          data-pick-day-lesson="${les.id}"
                          style="${selected ? chosenStyle : ''}"
                          class="p-3 rounded-xl text-right cursor-pointer transition flex items-center justify-between gap-2 ${selected ? (isDark ? 'text-emerald-100' : 'text-emerald-900') : 'elevated-box'}"
                        >
                          <div class="min-w-0">
                            <div class="text-[10px] font-bold opacity-80">${escapeHtml(les.sectionLabel)}</div>
                            <div class="text-xs font-bold truncate">${escapeHtml(les.title)}</div>
                          </div>
                          <span class="text-[10px] sm:text-xs font-extrabold shrink-0 px-2 py-1 rounded-lg ${selected || otherDays.length ? `border border-emerald-400/30 bg-emerald-500/10 ${isDark ? 'text-emerald-300' : 'text-emerald-800'}` : 'subtle-box'}">
                            ${selected ? '✓ لهذا اليوم' : otherDays.length ? `محدد يوم ${otherDays.join('، ')}` : '+ اختيار'}
                          </span>
                        </button>
                      `;
                    }).join('') : `
                      <div class="col-span-2 text-xs py-3 text-center" style="color: var(--text-muted);">لا توجد دروس مطابقة للبحث.</div>
                    `}
                  </div>
                </div>
              ` : `
                <div class="space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="text-xs sm:text-sm font-bold">اختر النماذج لليوم ${selectedCustomPlanDay}</div>
                    <span class="text-[11px]" style="color: var(--text-muted);">اضغط على النموذج لإضافته أو إزالته</span>
                  </div>

                  <div class="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-day-model-group="frequent"
                      class="py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition text-center ${dayModelGroup === 'frequent' ? 'accent-btn' : 'elevated-box'}"
                    >
                      الأكثر تكراراً
                    </button>
                    <button
                      type="button"
                      data-day-model-group="basic"
                      class="py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition text-center ${dayModelGroup === 'basic' ? 'accent-btn' : 'elevated-box'}"
                    >
                      النماذج الأساسية
                    </button>
                  </div>

                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    ${dayModelGroup === 'frequent' ? `
                      ${[
                        { k: 'all', lbl: 'الكل' },
                        { k: 'grammar', lbl: 'القرامر' },
                        { k: 'reading', lbl: 'الريدنق' },
                        { k: 'listening', lbl: 'الاستماع' }
                      ].map(sub => `
                        <button
                          type="button"
                          data-day-model-sub="${sub.k}"
                          class="py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition text-center ${dayModelSubFilter === sub.k ? 'accent-btn' : 'elevated-box'}"
                        >
                          ${sub.lbl}
                        </button>
                      `).join('')}
                    ` : `
                      ${[
                        { k: 'grammar', lbl: 'القرامر' },
                        { k: 'reading', lbl: 'الريدنق' },
                        { k: 'listening', lbl: 'الاستماع' }
                      ].map(sub => `
                        <button
                          type="button"
                          data-day-model-sub="${sub.k}"
                          class="py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition text-center ${dayModelSubFilter === sub.k ? 'accent-btn' : 'elevated-box'}"
                        >
                          ${sub.lbl}
                        </button>
                      `).join('')}
                    `}
                  </div>

                  <input
                    type="search"
                    id="dayModelSearchInput"
                    value="${escapeHtml(dayModelSearchText)}"
                    placeholder="ابحث برقم النموذج أو عنوانه داخل التصنيف المحدد..."
                    class="w-full elevated-box rounded-xl px-3.5 py-2 text-xs outline-none"
                  />

                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    ${filteredModelsForPicker.length ? filteredModelsForPicker.map(mod => {
                      const selected = daySel.modelIds.includes(mod.id);
                      const otherDays = getOtherDaysForPlanItem('model', mod.id, selectedCustomPlanDay);
                      const isDark = typeof isDarkThemeActive === 'function' ? isDarkThemeActive() : document.documentElement.classList.contains('dark');
                      const chosenStyle = isDark
                        ? 'border: 1.5px solid rgba(52,211,153,.58); background:linear-gradient(125deg,rgba(16,185,129,.16),rgba(15,23,42,.88) 78%); box-shadow:0 0 0 2px rgba(16,185,129,.12);'
                        : 'border: 1.5px solid rgba(5,150,105,.4); background:linear-gradient(125deg,rgba(16,185,129,.10),rgba(240,253,250,.98) 78%); box-shadow:0 0 0 2px rgba(16,185,129,.08);';
                      return `
                        <button
                          type="button"
                          data-pick-day-model="${mod.id}"
                          style="${selected ? chosenStyle : ''}"
                          class="p-3 rounded-xl text-right cursor-pointer transition flex items-center justify-between gap-2 ${selected ? (isDark ? 'text-emerald-100' : 'text-emerald-900') : 'elevated-box'}"
                        >
                          <div class="min-w-0">
                            <div class="text-[10px] font-bold opacity-80">${escapeHtml(mod.sectionLabel)}</div>
                            <div class="text-xs font-bold truncate">${escapeHtml(mod.title)}</div>
                          </div>
                          <span class="text-[10px] sm:text-xs font-extrabold shrink-0 px-2 py-1 rounded-lg ${selected || otherDays.length ? `border border-emerald-400/30 bg-emerald-500/10 ${isDark ? 'text-emerald-300' : 'text-emerald-800'}` : 'subtle-box'}">
                            ${selected ? '✓ لهذا اليوم' : otherDays.length ? `محدد يوم ${otherDays.join('، ')}` : '+ اختيار'}
                          </span>
                        </button>
                      `;
                    }).join('') : `
                      <div class="col-span-2 text-xs py-3 text-center" style="color: var(--text-muted);">لا توجد نماذج مطابقة للبحث.</div>
                    `}
                  </div>
                </div>
              `}
            </div>

            <div class="pt-4 border-t space-y-3" style="border-color: var(--border-color);">
              <label for="newCustomDayTaskInput" class="block text-xs font-bold" style="color: var(--accent-text);">
                ملاحظات أو مهام إضافية لليوم ${selectedCustomPlanDay}
              </label>
              <div class="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  id="newCustomDayTaskInput"
                  placeholder="اكتب مهمة إضافية لهذا اليوم..."
                  class="flex-1 elevated-box rounded-xl px-4 py-2.5 text-xs sm:text-sm outline-none"
                />
                <button
                  type="button"
                  id="addCustomDayTaskBtn"
                  class="accent-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
                >
                  إضافة مهمة
                </button>
              </div>

              <div class="space-y-2">
                ${dayTasks.length ? dayTasks.map(task => `
                  <div class="elevated-box rounded-xl p-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      data-toggle-task="${escapeHtml(task.id)}"
                      class="flex items-center gap-2.5 text-right flex-1 min-w-0 cursor-pointer"
                    >
                      <span class="w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${task.done ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'subtle-box'}">
                        ${task.done ? 'تم' : ''}
                      </span>
                      <span class="text-xs sm:text-sm font-semibold break-words ${task.done ? 'line-through opacity-65' : ''}">
                        ${escapeHtml(task.text)}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-del-task="${escapeHtml(task.id)}"
                      class="text-xs text-rose-400 hover:underline cursor-pointer shrink-0"
                    >
                      حذف
                    </button>
                  </div>
                `).join('') : ''}
              </div>
            </div>
          </div>
        </div>

        <div class="pt-4 border-t space-y-4" style="border-color: var(--border-color);">
          <div class="space-y-1">
            <h4 class="text-sm font-bold">مشاركة كود الخطة واستيراد خطة</h4>
            <p class="text-xs" style="color: var(--text-muted);">
              انسخ كود الخطة لإرساله لأي شخص ليستعمل نفس الخطة والدروس والنماذج المحددة لكل يوم، أو الصق كود خطة لاعتماده.
            </p>
          </div>

          <div class="subtle-box rounded-2xl p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold" style="color: var(--accent-text);">كود الخطة الحالية للمشاركة</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  id="generatePlanShareCodeBtn"
                  class="elevated-box px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  توليد الكود
                </button>
                <button
                  type="button"
                  id="copyPlanShareCodeBtn"
                  class="accent-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  نسخ كود الخطة
                </button>
              </div>
            </div>
            <textarea
              id="planShareCodeBox"
              rows="2"
              readonly
              class="w-full elevated-box rounded-xl p-3 text-xs font-en outline-none resize-none"
            >${escapeHtml(generatedPlanShareCode || buildShareablePlanCode())}</textarea>
          </div>

          <div class="subtle-box rounded-2xl p-4 space-y-2.5">
            <label for="importPlanCodeInput" class="block text-xs font-bold" style="color: var(--accent-text);">
              لصق كود خطة لاعتمادها
            </label>
            <div class="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                id="importPlanCodeInput"
                placeholder="الصق كود الخطة هنا (PLAN-...)"
                class="flex-1 elevated-box rounded-xl px-4 py-2.5 text-xs font-en outline-none"
              />
              <button
                type="button"
                id="importPlanCodeBtn"
                class="accent-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
              >
                اعتماد الخطة من الكود
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  const jump = document.getElementById('planDayJump');
  if (jump) jump.onchange = () => { selectedCustomPlanDay = Number(jump.value); renderPlansSection(); };

}

function hideDashboardQuickPlanBar() {
  const dash = document.getElementById('view-dashboard');
  if (!dash) return;

  dash.querySelectorAll('div, section, nav').forEach(el => {
    if (el.id === 'todayTasksList' || el.closest('#todayTasksList')) return;
    if (el.id === 'hatemBottomFooter' || el.closest('#hatemBottomFooter')) return;

    const btns = Array.from(el.querySelectorAll('button'));
    if (!btns.length || btns.length > 5) return;

    const texts = btns.map(b => (b.textContent || '').replace(/\s+/g, ' ').trim());
    const looksLikePlanBar =
      texts.some(t => t.includes('خطة شهر') || t.includes('خطة 30')) &&
      texts.some(t => t.includes('خطة 15') || t.includes('خطة أسبوع') || t.includes('خطة 7'));

    const wrapperText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (looksLikePlanBar && wrapperText.length < 90) {
      el.remove();
    }
  });
}

function renderDashboard() {
  ensureExamPlan();
  hideDashboardQuickPlanBar();
  arrangeDashboardQuickActionButtons();

  const displayName = (state.profile.name || '').trim();
  const currentPlan = state.profile.plan || 'month';
  const cp = state.customPlan || getDefaultState().customPlan;
  const isCustomActive = Boolean(cp.active);

  const greetingEl = document.getElementById('greetingTitle');
  if (greetingEl) greetingEl.textContent = stepLayout.text('home','welcome').replaceAll('{الاسم}',()=>displayName).trim();

  const planSub = document.getElementById('activePlanSubtitle');
  if (planSub) {
    planSub.textContent = isCustomActive
      ? `${cp.title || 'خطتي المخصصة'} (${cp.days} يوم • اليوم ${selectedCustomPlanDay})`
      : getPlanDisplayName(currentPlan);
  }

  refreshExamCountdownAndWidgets(state.profile.examDate || '');

  const progress = getPlanTaskProgress();
  const pct = calcOverallProgress(progress);
  const progText = document.getElementById('overallProgressText');
  const progBar = document.getElementById('overallProgressBar');
  const progBreak = document.getElementById('progressBreakdown');
  if (progText) progText.textContent = `${pct}%`;
  if (progBar) progBar.style.width = `${pct}%`;
  if (progBreak) {
    progBreak.textContent = progress.total
      ? `مهام الخطة المنجزة ${progress.done} من ${progress.total}`
      : 'لم تُضف مهام إلى خطتك بعد';
  }

  const badgeEl = document.getElementById('todayTasksBadge');
  const tasksListEl = document.getElementById('todayTasksList');

  if (isCustomActive) {
    if (!progress.byDay[selectedCustomPlanDay]) selectedCustomPlanDay = planDayToday();
    const { lessonMap, modelMap } = progress;
    const daySel = progress.byDay[selectedCustomPlanDay];
    const { tasks: dayTasks, totalItems, doneItems } = daySel;
    const cardsHtml = [];

    daySel.lessonIds.forEach(lid => {
      const lObj = lessonMap.get(lid);
      if (!lObj) return;
      const isDone = daySel.completedLessons.has(lid);
      const vis = getCompletedLessonVisuals(isDone);
      cardsHtml.push(`
        <div data-completed-lesson="${isDone ? '1' : '0'}" style="${vis.cardStyle}" class="subtle-box rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="accent-badge text-[11px] font-semibold px-2.5 py-0.5 rounded-full">درس • ${escapeHtml(lObj.sectionLabel)}</span>
              ${lObj.duration ? `<span class="text-xs" style="color: var(--text-muted);">${escapeHtml(lObj.duration)}</span>` : ''}
              ${vis.badgeHtml}
            </div>
            <div class="font-bold text-sm ${vis.titleClass}">${escapeHtml(lObj.title)}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onclick="toggleDaySelectedLessonDone(${selectedCustomPlanDay}, '${lObj.id}')"
              class="elevated-box px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              ${isDone ? 'إلغاء' : 'إنجاز'}
            </button>
            <button
              type="button"
              onclick="jumpToLesson('${lObj.section}', '${lObj.id}')"
              style="${vis.completeBtnStyle}"
              class="${isDone ? '' : 'accent-btn'} px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition"
            >
              ${stepLayout.button(isDone?'openLesson':'startLesson')}
            </button>
          </div>
        </div>
      `);
    });

    daySel.modelIds.forEach(mid => {
      const mObj = modelMap.get(mid);
      if (!mObj) return;
      const isDone = daySel.completedModels.has(mid);
      const vis = getCompletedLessonVisuals(isDone);
      cardsHtml.push(`
        <div data-completed-lesson="${isDone ? '1' : '0'}" style="${vis.cardStyle}" class="subtle-box rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="accent-badge text-[11px] font-semibold px-2.5 py-0.5 rounded-full">نموذج • ${escapeHtml(mObj.sectionLabel)}</span>
              ${vis.badgeHtml}
            </div>
            <div class="font-bold text-sm ${vis.titleClass}">${escapeHtml(mObj.title)}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onclick="toggleDaySelectedModelDone(${selectedCustomPlanDay}, '${mObj.id}')"
              class="elevated-box px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              ${isDone ? 'إلغاء' : 'إنجاز'}
            </button>
            <button
              type="button"
              onclick="openPlanModel('${mObj.id}')"
              style="${vis.completeBtnStyle}"
              class="${isDone ? '' : 'accent-btn'} px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition"
            >
              ${isDone ? 'فتح النموذج' : stepLayout.button('startLesson')}
            </button>
          </div>
        </div>
      `);
    });

    dayTasks.forEach(task => {
      const vis = getCompletedLessonVisuals(Boolean(task.done));
      cardsHtml.push(`
        <div data-completed-lesson="${task.done ? '1' : '0'}" style="${vis.cardStyle}" class="subtle-box rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="accent-badge text-[11px] font-semibold px-2.5 py-0.5 rounded-full">مهمة اليوم ${selectedCustomPlanDay}</span>
              ${vis.badgeHtml}
            </div>
            <div class="font-bold text-sm ${task.done ? 'line-through opacity-75' : ''} ${vis.titleClass}">${escapeHtml(task.text)}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0"><button
            type="button"
            onclick="toggleCustomTaskDone(${selectedCustomPlanDay}, ${escapeHtml(JSON.stringify(String(task.id)))})"
            class="elevated-box px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
          >
            ${task.done ? 'إلغاء' : 'إنجاز'}
          </button>
            ${Object.hasOwn(PLAN_TASK_GO, task.go || '') ? `<button type="button" onclick="openPlanTask('${task.go}')" style="${vis.completeBtnStyle}" class="${task.done ? '' : 'accent-btn'} px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition">${stepLayout.button(task.done ? 'openLesson' : 'startLesson').replace('الدرس', '').trim()}</button>` : ''}</div>
        </div>
      `);
    });


    if (badgeEl) {
      badgeEl.textContent = totalItems
        ? `اليوم ${selectedCustomPlanDay}: ${doneItems} من ${totalItems} منجز`
        : `اليوم ${selectedCustomPlanDay}: لا توجد عناصر مضافة بعد`;
    }

    if (tasksListEl) {
      tasksListEl.innerHTML = cardsHtml.length
        ? cardsHtml.join('')
        : `
          <div class="subtle-box rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="space-y-1">
              <div class="font-bold text-sm">${escapeHtml(cp.title || 'خطتي المخصصة')} — اليوم ${selectedCustomPlanDay}</div>
              <p class="text-xs" style="color: var(--text-muted);">لم يتم إضافة دروس أو نماذج أو مهام لليوم ${selectedCustomPlanDay} بعد.</p>
            </div>
            <button
              type="button"
              onclick="navigateTo('plans')"
              class="accent-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
            >
              تحديد محتوى اليوم
            </button>
          </div>
        `;
    }
  } else {
    const todayItems = progress.items;
    const doneToday = progress.done;
    if (badgeEl) badgeEl.textContent = `${doneToday} من ${todayItems.length} منجز`;

    if (tasksListEl) {
      if (!todayItems.length) {
        if (badgeEl) badgeEl.textContent = '';
        tasksListEl.innerHTML = `<div class="subtle-box rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div class="space-y-1"><div class="font-bold text-sm">موعد اختبارك مضى</div>
          <p class="text-xs" style="color: var(--text-muted);">حدّد موعدك القادم لنرتّب لك خطة جديدة حتى يومه.</p></div>
          <button type="button" onclick="navigateTo('profile')" class="accent-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0">تحديد الموعد</button></div>`;
      } else tasksListEl.innerHTML = todayItems.map(item => {
        const isDone = state.completedLessons.includes(item.id);
        const vis = getCompletedLessonVisuals(isDone);
        return `
          <div data-completed-lesson="${isDone ? '1' : '0'}" style="${vis.cardStyle}" class="subtle-box rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="accent-badge text-[11px] font-semibold px-2.5 py-0.5 rounded-full">${item.sectionLabel}</span>
                <span class="text-xs" style="color: var(--text-muted);">${escapeHtml(item.duration||'')}</span>
                ${vis.badgeHtml}
              </div>
              <div class="font-bold text-sm ${vis.titleClass}">${escapeHtml(item.title)}</div>
            </div>
            <button
              type="button"
              onclick="jumpToLesson('${item.section}', '${item.id}')"
              style="${vis.completeBtnStyle}"
              class="${isDone ? '' : 'accent-btn'} px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0 transition"
            >
              ${stepLayout.button(isDone?'openLesson':'startLesson')}
            </button>
          </div>
        `;
      }).join('');
    }
  }

  hideDashboardQuickPlanBar();
  applySectionFade();
}

function jumpToLesson(section, lessonId) {
  activePlanSection = section;
  state.activePlanSection = section;
  saveState();
  expandedLessonId = lessonId;
  navigateTo('plan');
}

/* =====================================================================
   الخطة والوحدات
===================================================================== */
function switchPlanSection(section) {
  if (!['quick', 'grammar', 'reading', 'listening'].includes(section)) return;
  activePlanSection = section;
  state.activePlanSection = section;
  expandedLessonId = null;
  saveState();
  renderPlanSection();
}
function toggleLessonAccordion(lessonId) {
  closeLessonVideo();
  const nextId = expandedLessonId === lessonId ? null : lessonId;
  expandedLessonId = nextId;

  document.querySelectorAll('[data-lesson-card]').forEach(card => {
    const id = card.getAttribute('data-lesson-card');
    const isOpen = id === nextId;
    const btn = card.querySelector('[data-lesson-trigger]');
    const drawer = card.querySelector('.accordion-drawer');
    const chevron = card.querySelector('.chevron-icon');
    if (btn) btn.setAttribute('aria-expanded', String(isOpen));
    if (drawer) drawer.classList.toggle('is-open', isOpen);
    if (chevron) chevron.classList.toggle('is-open-chevron', isOpen);
  });
  openExpandedLessonVideo();
}

function showLessonVideoPosition(video, seconds) {
  if (video.note) video.note.textContent = seconds
    ? 'آخر موضع مشاهدة داخل المنصة: ' + formatDurationArabic(seconds).clock
    : 'يُحفظ موضعك عند المشاهدة داخل المنصة.';
  if (video.link) {
    const url = new URL(video.link.dataset.videoLink, location.href);
    if (seconds) url.searchParams.set('t', seconds + 's');
    video.link.href = url.href;
  }
}

function saveLessonVideoPosition() {
  const video = activeLessonVideo;
  if (!video?.ready || video.owner !== state || video.userId !== currentUser?.id) return;
  const player = video.player;
  const status = player.getPlayerState();
  if (![YT.PlayerState.PLAYING, YT.PlayerState.PAUSED, YT.PlayerState.BUFFERING, YT.PlayerState.ENDED].includes(status)) return;
  const reportedId = player.getVideoData?.()?.video_id;
  if (reportedId && reportedId !== video.videoId) return;
  const seconds = Math.floor(player.getCurrentTime());
  if (!Number.isSafeInteger(seconds) || seconds < 0) return;
  // Ignore the initial zero and stale samples while YouTube applies the opening seek.
  if (video.restoreAt && (seconds === 0 || seconds < video.restoreAt - 3)) return;
  video.restoreAt = 0;
  const position = status === YT.PlayerState.ENDED ? 0 : seconds;
  if (!position && status === YT.PlayerState.BUFFERING) return;
  if ((state.videoPositions[video.key] || 0) === position) return;
  if (position) state.videoPositions[video.key] = position;
  else delete state.videoPositions[video.key];
  if (video.guestKey) {
    try {
      if (position) localStorage.setItem(video.guestKey, String(position));
      else localStorage.removeItem(video.guestKey);
    } catch { /* In-memory progress still works when browser storage is unavailable. */ }
  }
  showLessonVideoPosition(video, position);
  saveState();
}

function hideVideoPreparation(video) {
  clearTimeout(video?.loadingTimeout);
  video?.loadingPanel?.remove();
}

function closeLessonVideo() {
  const video = activeLessonVideo;
  if (!video) return;
  saveLessonVideoPosition();
  activeLessonVideo = null;
  hideVideoPreparation(video);
  clearInterval(video.timer);
  video.player?.destroy();
  video.frame.remove();
}

function onYouTubeIframeAPIReady() {
  const video = activeLessonVideo;
  if (!video || video.player) return;
  video.player = new YT.Player(video.frame, {
    events: {
      onReady({target}) {
        if (video !== activeLessonVideo) return;
        video.ready = true;

        video.timer = setInterval(saveLessonVideoPosition, 5000);
      },
      onStateChange({data, target}) {
        if (video !== activeLessonVideo || !video.ready) return;
        if (data === YT.PlayerState.PLAYING && video.restoreAt && !video.loadingPanel) showVideoPreparation(video);
        if (data === YT.PlayerState.PLAYING && video.restoreAt && !video.retriedSeek &&
            target.getCurrentTime() < video.restoreAt - 3) {
          video.retriedSeek = true;
          target.seekTo(video.restoreAt, true);
        }
        saveLessonVideoPosition();
        if (!video.restoreAt && (data === YT.PlayerState.PLAYING || data === YT.PlayerState.PAUSED)) hideVideoPreparation(video);
      },
      onAutoplayBlocked() { hideVideoPreparation(video); },
      onError() {
        hideVideoPreparation(video);
        if (video === activeLessonVideo && video.note) video.note.textContent = 'تعذّر تشغيل الفيديو هنا. يمكنك فتحه في يوتيوب.';
      }
    }
  });
}

function showVideoPreparation(video) {
    const panel = document.createElement('div');
    panel.setAttribute('role', 'status');
    panel.setAttribute('aria-label', 'جار تحضير تقدمك');
    panel.innerHTML = 'جار تحضير تقدمك<span class="video-loading-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>';
    if (!document.getElementById('video-loading-style')) {
      const style = document.createElement('style');
      style.id = 'video-loading-style';
      style.textContent = '.video-loading-dots{display:inline-flex;direction:ltr}.video-loading-dots i{font-style:normal;animation:video-dot 1.2s infinite}.video-loading-dots i:nth-child(2){animation-delay:.2s}.video-loading-dots i:nth-child(3){animation-delay:.4s}@keyframes video-dot{0%,60%,100%{opacity:.25}30%{opacity:1}}@media(prefers-reduced-motion:reduce){.video-loading-dots i{animation:none}}';
      document.head.append(style);
    }
    panel.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:var(--card-bg, #202237);color:var(--text-primary, white);font-weight:600';
    video.frame.parentElement.style.position = 'relative';
    video.frame.after(panel);
    video.loadingPanel = panel;
    video.loadingTimeout = setTimeout(() => hideVideoPreparation(video), 12000);
  }

function openExpandedLessonVideo() {
  if (activeNav !== 'plan' || runnerSession) return;
  const template = document.querySelector('#planSectionList .accordion-drawer.is-open template[data-video-id]');
  if (!template) return;
  const videoId = template.dataset.videoId;
  const card = template.closest('[data-lesson-card]');
  const key = card.dataset.lessonCard + ':' + videoId;
  const guestKey = !currentUser && !window.stepPreview ? 'step-guest-video:' + key : null;
  if (guestKey) {
    try {
      const saved = Number(localStorage.getItem(guestKey));
      if (Number.isSafeInteger(saved) && saved > 0) state.videoPositions[key] = saved;
    } catch { /* Use the position from this session. */ }
  }
  const restoreAt = state.videoPositions[key] || 0;
  const frame = template.content.firstElementChild.cloneNode(true);
  const url = new URL('https://www.youtube.com/embed/' + encodeURIComponent(videoId));
  url.searchParams.set('rel', '0');
  url.searchParams.set('enablejsapi', '1');
  url.searchParams.set('playsinline', '1');
  if (location.origin !== 'null') url.searchParams.set('origin', location.origin);
  if (restoreAt) url.searchParams.set('start', restoreAt);
  frame.src = url.href;
  template.after(frame);
  activeLessonVideo = { frame, key, videoId, guestKey, restoreAt, owner: state, userId: currentUser?.id,
    link: card.querySelector('[data-video-link]'), note: card.querySelector('[data-video-position]') };
  if (activeLessonVideo.link) activeLessonVideo.link.onclick = saveLessonVideoPosition;
  showLessonVideoPosition(activeLessonVideo, restoreAt);
  if (window.YT?.Player) onYouTubeIframeAPIReady();
  else if (!youtubeApiScript) {
    youtubeApiScript = document.createElement('script');
    youtubeApiScript.src = 'https://www.youtube.com/iframe_api';
    youtubeApiScript.onerror = () => {
      hideVideoPreparation(activeLessonVideo);
      youtubeApiScript.remove();
      youtubeApiScript = null;
      if (activeLessonVideo?.note) activeLessonVideo.note.textContent = 'تعذّر الاتصال بمشغّل يوتيوب لحفظ الموضع. أعد فتح الدرس للمحاولة.';
    };
    document.head.append(youtubeApiScript);
  }
}

function markAudioListened(lessonId) {
  if (!state.listenedLessons.includes(lessonId)) {
    state.listenedLessons.push(lessonId);
    saveState();
    showToast('تم تسجيل الاستماع؛ يمكنك الآن بدء الاختبار.');
    renderPlanSection();
  }
}

function setListeningUnitsTab(tab) {
  if (!['strategies', 'training'].includes(tab)) return;
  activeListeningUnitsTab = tab;
  expandedLessonId = null;
  renderPlanSection();
}

function renderListeningTrainingLinks(container) {
  const links = Array.isArray(window.LISTENING_TRAINING_LINKS) ? window.LISTENING_TRAINING_LINKS : [];
  if (!links.length) {
    container.innerHTML = `<div class="surface-card rounded-2xl p-6 text-sm leading-7" style="color:var(--text-secondary)">لم تُحمّل روابط التدريب بعد. تأكد من وجود ملف <span class="font-en">js/listening-training-links.js</span>.</div>`;
    return;
  }
  const categories = new Map();
  links.forEach((link, index) => {
    const category = String(link.category || 'روابط أخرى');
    if (!categories.has(category)) categories.set(category, []);
    categories.get(category).push({ ...link, trainingId: `listening-training-${index + 1}` });
  });
  const categoryHtml = Array.from(categories.entries()).map(([category, categoryLinks]) => {
    const completedCount = categoryLinks.filter(link => state.completedLessons.includes(link.trainingId)).length;
    return `
    <details class="surface-card rounded-2xl overflow-hidden listening-training-category" data-training-category="${escapeHtml(category)}" ${window.__activeListeningTrainingCategory === category ? 'open' : ''}>
      <summary class="p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer font-bold text-sm">
        <span>${escapeHtml(category.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim())}</span>
        <span class="flex items-center gap-2"><span class="accent-badge rounded-full px-2.5 py-1 text-[11px]">${completedCount}/${categoryLinks.length} مكتمل</span><span class="training-chevron" aria-hidden="true">⌄</span></span>
      </summary>
      <div class="reading-practice listening-training-reveal">
        ${categoryLinks.map(link => `
          <article class="subtle-box">
            <h3 dir="auto">${escapeHtml(link.title)}</h3>
            <div><a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" class="accent-btn">${stepLayout.button('trainingLink')}</a>
            <button type="button" class="elevated-box" data-listen-done="${link.trainingId}"></button></div>
          </article>
        `).join('')}
      </div>
    </details>
  `;}).join('');
  container.innerHTML = listeningTrainingCards() + `
    <div class="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
      <h2 class="font-bold text-base">مقاطع إضافية من ESL Lab</h2>
      <p class="text-xs sm:text-sm leading-6" style="color:var(--text-muted)">روابط التدريب مرتبة حسب الموضوع كما وردت في صفحة ESL Lab المرفقة. يفتح كل مقطع في نافذة جديدة.</p>
      <div class="accent-badge inline-flex rounded-full px-3 py-1 text-[11px] font-semibold">${links.length} رابطاً تدريبياً</div>
    </div>
    <div class="space-y-3">${categoryHtml}</div>
  `;
  bindListeningTraining(container);
  bindTrainingCompletion(container);
  container.querySelectorAll('[data-training-category]').forEach(details => details.addEventListener('toggle', () => {
    if (details.open) window.__activeListeningTrainingCategory = details.dataset.trainingCategory;
  }));
}

function renderPlanSection() {
  ensureExamPlan();
  closeLessonVideo();
  if (['quick', 'grammar', 'reading', 'listening'].includes(state.activePlanSection)) {
    activePlanSection = state.activePlanSection;
  } else if (!['quick', 'grammar', 'reading', 'listening'].includes(activePlanSection)) {
    activePlanSection = 'grammar';
  }
  state.activePlanSection = activePlanSection;
  const unitsView = state.activeUnitsView === 'all' ? 'all' : 'plan';
  // Keep the plan/all-units selector visible while browsing listening training.
  const listeningTrainingActive = activePlanSection === 'listening' && activeListeningUnitsTab === 'training';
  document.getElementById('unitsViewToggle')?.classList.remove('hidden');
  const listeningSubTabs = document.getElementById('listeningUnitsSubTabs');
  listeningSubTabs?.classList.toggle('hidden', activePlanSection !== 'listening');
  document.querySelectorAll('[data-listening-units-tab]').forEach(btn => {
    const active = btn.dataset.listeningUnitsTab === activeListeningUnitsTab;
    btn.className = `py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition ${active ? 'accent-btn' : 'subtle-box'}`;
    btn.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-units-view]').forEach(btn => {
    const active = btn.dataset.unitsView === unitsView;
    btn.className = `py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition ${active ? 'accent-btn' : 'subtle-box'}`;
    btn.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('.plan-tab-btn').forEach(btn => {
    const active = btn.dataset.sectionTab === activePlanSection;
    btn.className = `plan-tab-btn py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition text-center ${active ? 'accent-btn' : 'subtle-box'}`;
  });

  const units = getSafeUnits();
  const allItems = activePlanSection === 'quick'
    ? getQuickFoundationLessons()
    : (units[activePlanSection] || []);
  const items = unitsView === 'all' ? allItems : getPlannedLessonsForSection(activePlanSection);
  const container = document.getElementById('planSectionList');
  if (!container) return;

  const practiceTabs = document.getElementById('grammarUnitsSubTabs');
  const reading = activePlanSection === 'reading';
  practiceTabs.hidden = !reading && activePlanSection !== 'grammar';
  const practiceSelected = reading ? activeReadingTraining : activeGrammarTraining;
  for (const button of practiceTabs.querySelectorAll('button')) {
    const training = button.dataset.grammarTab === 'training';
    const selected = training === practiceSelected;
    const key = (reading ? 'reading' : 'grammar') + (training ? 'Practice' : 'Lessons');
    button.innerHTML = stepLayout.button(key);
    button.className = (selected ? 'accent-btn' : 'subtle-box') + ' rounded-xl p-3 text-sm font-bold';
    button.setAttribute('aria-pressed', String(selected));
    button.onclick = () => {
      if (reading) activeReadingTraining = training;
      else activeGrammarTraining = training;
      renderPlanSection();
    };
  }
  if (!practiceTabs.hidden && practiceSelected) {
    if (reading) renderReadingPractice(container);
    else renderGrammarTraining(container);
    return;
  }
  if (listeningTrainingActive) {
    renderListeningTrainingLinks(container);
    applySectionFade();
    return;
  }

  if (!items.length) {
    const isPlanEmpty = unitsView === 'plan';
    container.innerHTML = `
      <div class="surface-card rounded-2xl p-8 text-center space-y-3">
        <div class="text-base font-bold">${isPlanEmpty ? 'ما فيه وحدات محددة لهذا القسم في خطتك' : 'لا توجد دروس محمّلة في هذا القسم حالياً'}</div>
        <p class="text-xs leading-6" style="color: var(--text-muted);">${isPlanEmpty ? 'أضف الدروس إلى أيام خطتك من صفحة الخطط، أو اعرض جميع الوحدات.' : 'تأكد من تحميل ملف بيانات الدروس (data.js) قبل app.js.'}</p>
        ${isPlanEmpty ? '<button type="button" onclick="setUnitsView(\'all\')" class="accent-btn rounded-xl px-4 py-2.5 text-sm font-semibold">عرض كل الوحدات</button>' : ''}
      </div>
    `;
    return;
  }

  const idleBtnStyle = getUncompletedActionBtnStyle();

  container.innerHTML = items.map(item => {
    const isOpen = expandedLessonId === item.id;
    const isCompleted = state.completedLessons.includes(item.id);
    const isQuizDone = state.completedQuizzes.includes(item.id);
    const isListened = state.listenedLessons.includes(item.id);
    const hasLessonAudio = activePlanSection === 'listening' && Boolean(item.audioSrc) && item.audioSrc !== 'assets/audio/track-01.mp3';
    const listeningQuizUnlocked = !hasLessonAudio || isListened;
    const qCount = (item.questions || []).length;
    const hasQuiz = qCount > 0;
    const vis = getCompletedLessonVisuals(isCompleted);
    const completeBtnStyle = isCompleted ? vis.completeBtnStyle : idleBtnStyle;

    return `
      <div data-lesson-card="${item.id}" data-completed-lesson="${isCompleted ? '1' : '0'}" style="${vis.cardStyle}" class="surface-card rounded-2xl overflow-hidden transition">
        <button
          type="button"
          data-lesson-trigger
          onclick="toggleLessonAccordion('${item.id}')"
          aria-expanded="${isOpen}"
          class="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-right cursor-pointer hover:opacity-95 transition"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="accent-badge text-[11px] font-semibold px-2.5 py-0.5 rounded-full">${item.sectionLabel}</span>
              <span class="text-xs" style="color: var(--text-muted);">${escapeHtml(item.duration||'')}</span>
              ${vis.badgeHtml}
              ${isQuizDone ? '<span class="text-xs font-semibold text-emerald-300">• اختبار محلول</span>' : ''}
            </div>
            <div class="font-bold text-base ${vis.titleClass}">${escapeHtml(item.title)}</div>
          </div>

          <svg class="w-5 h-5 shrink-0 chevron-icon ${isOpen ? 'is-open-chevron' : ''}" style="color: ${isCompleted ? '#34d399' : 'var(--text-secondary)'};" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        <div class="accordion-drawer ${isOpen ? 'is-open' : ''}">
          <div class="accordion-inner">
            <div class="px-4 sm:px-5 pb-5 pt-2 border-t space-y-5" style="border-color: var(--border-color);">

              <div class="subtle-box rounded-xl p-4 space-y-2.5">
                <div class="text-xs font-bold" style="color: var(--accent-text);">
                  ${activePlanSection === 'reading' ? 'إرشاد التجميعة والقطعة' : activePlanSection === 'listening' ? 'ملخص مهارة الاستماع' : 'شرح القاعدة'}
                </div>
                <p class="text-sm leading-relaxed" style="color: var(--text-secondary);">${escapeHtml(item.note)}</p>

                ${item.exampleSentence ? `
                  <div class="font-en text-sm p-3 rounded-lg elevated-box">${escapeHtml(item.exampleSentence)}</div>
                ` : ''}

                ${item.passage ? `
                  <div class="font-en text-sm leading-relaxed p-3.5 rounded-lg elevated-box">${escapeHtml(item.passage)}</div>
                ` : ''}

                ${item.transcriptHint ? `
                  <div class="font-en text-xs leading-relaxed p-3 rounded-lg elevated-box" style="color: var(--text-secondary);">${escapeHtml(item.transcriptHint)}</div>
                ` : ''}
              </div>

              ${hasLessonAudio ? `
                <div class="subtle-box rounded-xl p-4 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold">${escapeHtml(item.audioLabel || 'ملف الاستماع')}</span>
                    <span class="text-xs font-semibold ${isListened ? 'text-emerald-300' : ''}" style="${isListened ? '' : 'color: var(--text-muted);'}">
                      ${isListened ? 'تم الاستماع' : 'استمع للمقطع لتفعيل الاختبار'}
                    </span>
                  </div>
                  <audio
                    controls
                    class="w-full h-10"
                    src="${escapeHtml(item.audioSrc || '')}"
                    onplay="markAudioListened('${item.id}')"
                    onended="markAudioListened('${item.id}')"
                  ></audio>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px]" style="color: var(--text-muted);">في حال عدم وجود ملف صوتي مرفق بعد، يمكنك تأكيد الاستماع يدوياً.</span>
                    <button
                      type="button"
                      onclick="markAudioListened('${item.id}')"
                      class="elevated-box px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                    >
              ${stepLayout.button(isListened?'listened':'listen')}
                    </button>
                  </div>
                </div>
              ` : ''}

              ${item.videoUrl?`              <div class="subtle-box rounded-xl p-4 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-bold">مقطع الشرح المرئي</div>
                    <div class="text-xs" style="color: var(--text-muted);">${escapeHtml(item.videoCaption || item.title)}</div>
                  </div>
                  <a
                    href="${escapeHtml(item.videoUrl)}"
                    ${item.videoId ? `data-video-link="${escapeHtml(item.videoUrl)}"` : ''}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="elevated-box px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                  >
                    <span>${stepLayout.button(item.videoId?'video':'resource')}</span>
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>
                  </a>
                </div>

                ${item.videoId?`<div class="rounded-xl overflow-hidden aspect-video elevated-box">
                  <template data-video-id="${escapeHtml(item.videoId)}"><iframe
                    class="w-full h-full"
                    title="${escapeHtml(item.title)}"
                    frameborder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerpolicy="strict-origin-when-cross-origin"
                    allowfullscreen
                  ></iframe></template>
                </div><p data-video-position class="text-xs" style="color:var(--text-muted)"></p>`:''}
              </div>`:''}

              <div class="subtle-box rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div class="space-y-1">
                  <div class="text-xs font-bold" style="color: var(--accent-text);">اختبار الدرس</div>
                  <div class="text-xs" style="color: var(--text-muted);">
                    ${!hasQuiz
                      ? 'لا يوجد اختبار مضاف لهذا الدرس.'
                      : (activePlanSection === 'listening' && !listeningQuizUnlocked
                        ? `يحتوي على ${qCount} أسئلة — سيُفعّل فور بدء أو إنهاء الاستماع للمقطع الصوتي.`
                        : `يحتوي على ${qCount} ${qCount === 1 ? 'سؤال' : 'أسئلة'} في صفحة اختبار مستقلة.`)}
                  </div>
                </div>
                <button
                  type="button"
                  ${hasQuiz && listeningQuizUnlocked ? `onclick="openLessonQuiz('${item.section}', '${item.id}')"` : 'disabled'}
                  class="accent-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                >
              ${stepLayout.button(!hasQuiz?'empty':!listeningQuizUnlocked?'locked':'lessonQuiz')}
                </button>
              </div>

              <div class="flex items-center justify-end pt-1">
                <button
                  type="button"
                  onclick="toggleLessonComplete('${item.id}')"
                  style="${completeBtnStyle}"
                  class="text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold cursor-pointer transition"
                >
              ${stepLayout.button(isCompleted?'doneLesson':'markLesson')}
                </button>
              </div>

            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  openExpandedLessonVideo();
  applySectionFade();
}

function commitLessonCompleteToggle(lessonId) {
  const idx = state.completedLessons.indexOf(lessonId);
  if (idx === -1) {
    state.completedLessons.push(lessonId);
    showToast(currentUser ? 'تم تحديد الدرس كمكتمل وحفظه على حسابك.' : 'تم تحديد الدرس كمكتمل.');
  } else {
    state.completedLessons.splice(idx, 1);
    showToast('تم إلغاء تحديد الإتمام.');
  }
  saveState();
  renderPlanSection();
  renderDashboard();
}

function toggleLessonComplete(lessonId) {
  const alreadyDone = state.completedLessons.includes(lessonId);
  if (alreadyDone) {
    commitLessonCompleteToggle(lessonId);
    return;
  }

  const lesson = findLessonById(lessonId);
  const hasQuiz = Boolean(lesson && Array.isArray(lesson.questions) && lesson.questions.length > 0);
  const quizSolved = state.completedQuizzes.includes(lessonId);

  if (hasQuiz && !quizSolved) {
    openUnfinishedQuizModal(lessonId);
    return;
  }

  commitLessonCompleteToggle(lessonId);
}

/* =====================================================================
   قسم "نماذج الحساني"
===================================================================== */
(function () {


  const HASSANI_MAIN_SECTIONS = [
    { key: 'grammar', label: 'القرامر', prefix: 'قرامر الحساني' },
    { key: 'reading', label: 'الريدنق', prefix: 'ريدنق الحساني' },
    { key: 'listening', label: 'الاستماع', prefix: 'استماع الحساني' }
  ];

  // صفحة بداية كل نموذج داخل ملف القطع المرفوع، بحسب فهرس المستند.
  const HASSANI_READING_PDF_STARTS = [
    4, 15, 24, 36, 48, 64, 75, 88, 104, 114,
    128, 138, 148, 157, 161, 172, 186, 196, 216, 230,
    250, 263, 278, 291, 304, 318, 332, 343, 353, 368,
    382, 391, 404, 419, 433, 449, 463, 480, 495, 511,
    526, 540, 555, 570, 585, 601, 616, 630, 640
  ];

  const HASSANI_CREDITS = {
    grammar: 'إعداد عبدالله الحساني، بإشراف الأستاذة فاطم. أسّس الأكاديمية المهندس أنور، ويشكر المصدر الأستاذ سامي على شرح القرامر.',
    reading: 'إعداد وترجمة عبدالله الحساني، بإشراف الأستاذة فاطم. أسّس الأكاديمية المهندس أنور، ويشكر المصدر الأستاذة خلود والمختبرين.',
    listening: 'إعداد وترجمة عبدالله الحساني، بإشراف الأستاذة فاطم. أسّس الأكاديمية المهندس أنور، ويشكر المصدر المختبرين.'
  };

  const FREQUENT_SUB_SECTIONS = [
    { key: 'grammar', label: 'القرامر' },
    { key: 'reading', label: 'الريدنق' },
    { key: 'listening', label: 'الاستماع' }
  ];

  function buildModels() {
    const data = { grammar: [], reading: [], listening: [], frequent: [] };

    HASSANI_MAIN_SECTIONS.forEach(({ key, label, prefix }) => {
      const reading = key === 'reading';
      const models = reading ? window.HASSANI_READING_QUIZZES : window.STEP_QUESTION_MODELS?.[key];
      for (const entry of models || []) {
        const number = reading ? entry.model : entry.number;
        const id = `hassani-${key}-${number}`;
        const title = entry.displayTitle || `${prefix} — نموذج ${String(number).padStart(2, '0')}`;
        const source = entry.credit ? entry.source : `نماذج الحساني (${label})`;
        const questions = (entry.questions || []).map(q => {
          const passage = entry.passages?.[q.passageId];
          return {
            ...q, section: key, modelId: id, modelTitle: title, source,
            ...(key === 'grammar' ? { explanation: grammarExplanationFor(q) } : {}),
            pieceName: passage?.title || q.pieceName,
            passageIntro: passage?.intro || q.passageIntro,
            passage: passage?.text || q.passage
          };
        });
        const startPage = entry.sourcePage || HASSANI_READING_PDF_STARTS[number - 1] || questions[0]?.page;
        const model = {
          id, number, section: key, sectionLabel: label, source, isFrequent: false, title, questions,
          credit: entry.credit,   // of a model that is not from the Hassani files
          pdfUrl: reading && !entry.credit ? `pdf/reading-models-49.pdf#page=${startPage}` : entry.pdfUrl,
          summary: `كويز من ${questions.length} سؤالاً. ${entry.credit || HASSANI_CREDITS[key]}`
        };
        data[key].push(model);
        if (typeof registerCentralModelItem === 'function') registerCentralModelItem(model);
      }
    });

    // Resolve links after developer updates, keeping independent practice progress.
    const originals = new Map(HASSANI_MAIN_SECTIONS.flatMap(({key}) =>
      data[key].flatMap(m => m.questions.map(q => [q.id, q]))));
    for (const group of frequentParts()) {
      const {key, number, title, credit, pdf, page, topics} = group;
      const label = FREQUENT_SUB_SECTIONS.find(s => s.key === key).label;
      const id = frequentSetId(key, number);
      const source = `الأكثر تكراراً · ${label}`;
      const questions = [];
      for (const item of group.questions) {
        const original = originals.get(item.ref);
        if (item.ref && !original) continue; // hidden model or removed question
        const question = {
          ...original, ...item, modelId:id, modelTitle:title, section:key, isFrequent:true,
          source:`${source}${item.added ? ` · نموذج ${item.added} (angel)` : ''} · ص ${item.page}`, sourcePage:item.page,
          sourcePages:item.sourcePages || [item.page], sourceUrl:`${item.pdf || pdf}#page=${item.page}`,
          originalSourceUrl:original?.sourceUrl, sourceQuestionNumber:item.sourceQuestionNumber ?? null
        };
        if (!original) {
          question.answer = item.options[item.correctIndex];
          question.markedIndexes = [item.correctIndex];
          question.gradable = true;
          question.optionsSource = 'from_pdf';
          question.answerSource = 'frequent_pdf';
          question.explanation ||= 'الإجابة واردة في ملف الأكثر تكرارًا.';
        }
        if (original && item.optionOrder && !original.devEdited) {
          question.options = item.optionOrder.map(i => original.options[i]);
          question.correctIndex = item.optionOrder.indexOf(original.correctIndex);
          question.markedIndexes = [question.correctIndex];
        }
        if (key === 'grammar' && original) {
          if (original.devEdited) question.explanation = original.explanation || item.explanation;
          else if ((!item.optionOrder || !/الخيار [أبجد]\s/.test(item.explanation)) && (original.explanation?.startsWith('الإجابة مسطّرة') || original.explanation?.startsWith('الإجابة مذكورة'))) {
            original.explanation = item.explanation;
          }
          if (!question.promptUnderlines && /underlin/i.test(original.prompt)) {
            question.promptUnderlines = window.grammarEmphasis?.(original.prompt,original.page)?.ranges;
          }
        }
        if (question.passage?.trim()) {
          delete question.passageImage;
        } else if (item.passageImage) {
          question.passage = '';
          question.passageIntro = '';
        }
        questions.push(window.practiceQuestion(question));
      }
      if (!questions.length) continue;
      // Some passages start on another page whose original bank record alone has the text.
      const passageTexts = new Map();
      for (const q of questions) {
        if (q.passageId && q.passage) passageTexts.set(q.passageId, q.passage);
      }
      for (const q of questions) {
        if (q.passageId && !q.passageImage && !q.passage) q.passage = passageTexts.get(q.passageId);
      }
      const model = {id, number, section:'frequent', targetSection:key, targetSectionLabel:label,
        sectionLabel:source, source, title, credit, isFrequent:true, questions, pdfUrl:`${pdf}#page=${page}`,
        summary:`${arabicCount(questions.length, 'سؤال', 'سؤالان', 'أسئلة', 'سؤالًا')}${key === 'grammar' ? ' في ' + topics.join('، ') : key === 'listening' ? ' · تدريب نصي دون تسجيلات صوتية' : ' في ' + arabicCount(new Set(questions.map(q => q.passageId || q.id)).size, 'قطعة واحدة', 'قطعتين', 'قطع', 'قطعة')} · من صفحة ${page}`};
      data.frequent.push(model);
      registerCentralModelItem(model);
    }

    rebuildGrammarPractice(data.grammar);
    rebuildReadingPractice(data);
    rebuildReadingPassages(data);
    return data;
  }
  let HASSANI_MODELS = buildModels();
  window.HASSANI_MODELS_DATA = HASSANI_MODELS;
  window.refreshStepModels = () => {
    for (const section of ['grammar','reading','listening','frequent']) CENTRAL_MODELS_BANK[section] = [];
    HASSANI_MODELS = buildModels();
    window.HASSANI_MODELS_DATA = HASSANI_MODELS;
    document.getElementById('view-hassani')?.replaceChildren();
    if (activeNav === 'hassani') renderHassaniModelsSection(false);
  };

  let activeHassaniGroup = 'full';
  let activeFullSectionTab = 'grammar';
  let activeFrequentSubTab = 'grammar';
  let expandedHassaniModelId = null;
  let hassaniSearchQuery = '';
  let hassaniSearchAllSections = false;

  function getCompletedHassaniIds() {
    return state.completedHassaniModels||[];
  }
  function setCompletedHassaniIds(ids) {
    state.completedHassaniModels=[...new Set(ids)];
    saveState();
  }

  function isHassaniCompleted(modelId) {
    return getCompletedHassaniIds().includes(modelId);
  }

  function findHassaniModelById(modelId) {
    return [
      ...HASSANI_MODELS.grammar,
      ...HASSANI_MODELS.reading,
      ...HASSANI_MODELS.listening,
      ...HASSANI_MODELS.frequent
    ].find(m => m.id === modelId) || null;
  }

  function toggleHassaniModelCard(modelId) {
    expandedHassaniModelId = expandedHassaniModelId === modelId ? null : modelId;

    document.querySelectorAll('[data-hassani-card]').forEach(card => {
      const id = card.getAttribute('data-hassani-card');
      const isOpen = id === expandedHassaniModelId;
      const trigger = card.querySelector('[data-hassani-trigger]');
      const drawer = card.querySelector('[data-hassani-drawer]');
      const chevron = card.querySelector('[data-hassani-chevron]');

      if (trigger) trigger.setAttribute('aria-expanded', String(isOpen));
      if (drawer) {
        drawer.classList.toggle('hidden', !isOpen);
        if (isOpen && typeof triggerSoftFade === 'function') {
          triggerSoftFade(drawer);
        }
      }
      if (chevron) chevron.classList.toggle('rotate-180', isOpen);
    });
  }

  function openHassaniPdf(modelId) {
    const model = findHassaniModelById(modelId);
    if (!model) return;

    if (!model.pdfUrl) {
      if (typeof showToast === 'function') showToast('ملف PDF غير مرفق لهذا النموذج حالياً.');
      return;
    }
    void openPdf(model.pdfUrl);
  }

  function startSingleHassaniModelQuiz(modelId) {
    const model = findHassaniModelById(modelId);
    if (!model) return;
    const questions = Array.isArray(model.questions) ? model.questions.map(q => ({ ...q, modelId: model.id, modelTitle: model.title, source: q.source || model.title })) : [];
    if (!questions.length) {
      if (typeof showToast === 'function') showToast('لا توجد أسئلة متاحة لهذا النموذج حالياً.');
      return;
    }
    const quizSec = model.targetSection || (model.section === 'frequent' ? 'grammar' : model.section);
    showHassaniQuizStartDialog(model, questions, quizSec);
  }

  function showHassaniQuizStartDialog(model, questions, quizSec) {
    const progressKey = getRunnerProgressKey({ mode: 'hassani_quiz', section: quizSec, modelId: model.id });
    const resume = getSavedRunnerProgress(progressKey);
    const pieceNames = quizSec === 'reading'
      ? [...new Set(questions.map(q => String(q.pieceName || '').trim()).filter(Boolean))]
      : [];
    const pieceNamesSummaryHtml = pieceNames.length
      ? '<div class="subtle-box rounded-xl mt-4 p-3.5"><div class="text-xs font-bold mb-2">القطع الموجودة في هذا النموذج</div><ul class="space-y-1.5 text-sm leading-6" style="max-height:22dvh;overflow:auto">' + pieceNames.map(name => '<li>• ' + escapeHtml(name) + '</li>').join('') + '</ul></div>'
      : '';
    const generatedChoiceCount = questions.filter(q => q.generatedDistractors || quizChoicesOf(q)).length;
    const unscoredQuestionCount = questions.filter(q => !isGradableQuizQuestion(q)).length;
    const credit = model.credit || HASSANI_CREDITS[model.section];
    const modelCreditHtml = credit
      ? '<div class="subtle-box rounded-xl mt-4 p-3.5 text-xs leading-6" style="color:var(--text-secondary)">' + escapeHtml(credit) + ' الحقوق لأصحاب المادة.</div>'
      : '';
    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 z-[100] flex items-center justify-center p-4';
    overlay.style.cssText = 'background:rgba(3,7,18,.72);backdrop-filter:blur(7px)';
    overlay.innerHTML =
      '<section role="dialog" aria-modal="true" dir="rtl" class="start-model-dialog surface-card w-full max-w-lg rounded-3xl p-5 sm:p-7 shadow-2xl border" style="border-color:var(--border-color)">' +
        '<div class="flex items-start justify-between gap-4"><div><span class="accent-badge rounded-full px-3 py-1 text-xs font-bold">تدريب للحفظ والتثبيت</span><h2 class="mt-4 text-xl font-extrabold">' + escapeHtml(model.title) + '</h2></div><button type="button" data-quiz-close class="elevated-box rounded-xl w-10 h-10 text-lg" aria-label="إغلاق">×</button></div>' +
        '<p class="mt-4 text-sm leading-7" style="color:var(--text-secondary)">ابدأ التدريب أو استكمل محاولتك المحفوظة. يمكنك حفظ تقدمك والعودة إليه لاحقاً.' + (quizSec === 'reading' ? ' يظهر اسم القطعة قبل أسئلتها.' : '') + '</p>' +
        pieceNamesSummaryHtml +
        modelCreditHtml +
        '<div class="subtle-box rounded-xl mt-4 p-3 text-sm">' + questions.length + ' سؤالاً · يفضّل حفظ النموذج قبل الاختبار.' + (generatedChoiceCount ? '<br><span class="text-amber-300">' + arabicCount(generatedChoiceCount, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا') + ' لها إجابة واحدة في الملف، فأضفنا لها خيارات للتدريب.</span>' : '') + (unscoredQuestionCount ? '<br><span class="text-amber-200">' + unscoredQuestionCount + ' سؤالاً لا يحدد المصدر إجابته؛ يظهر للتدريب خارج الدرجة وبنك الأخطاء.</span>' : '') + '</div>' +
        (resume && !resume.completed ? '<div class="mt-4 rounded-xl p-3 text-sm border border-emerald-500/30 bg-emerald-500/10">تقدم محفوظ عند السؤال ' + (Number(resume.currentIndex || 0) + 1) + '، وأجبت عن ' + getQuizProgressAnsweredCount(resume, questions) + ' من ' + questions.length + '.</div>' : '') +
        '<div class="start-model-actions mt-6 flex flex-wrap gap-2">' +
          (resume && !resume.completed
            ? '<button type="button" data-quiz-resume class="accent-btn rounded-xl px-4 py-3 text-sm font-bold">' + stepLayout.button('resumeQuiz') + '</button><button type="button" data-quiz-restart class="elevated-box rounded-xl px-4 py-3 text-sm font-semibold">' + stepLayout.button('restartQuiz') + '</button>'
            : '<button type="button" data-quiz-start class="accent-btn rounded-xl px-5 py-3 text-sm font-bold">' + stepLayout.button('startQuiz') + '</button>') +
          '<button type="button" data-quiz-close class="subtle-box rounded-xl px-4 py-3 text-sm font-semibold">إغلاق</button></div></section>';
    document.body.appendChild(overlay);
    const begin = (resumeSession) => {
      const mixed = model.isFrequent && model.targetSection === 'grammar';
      const ordered = mixed && !resumeSession ? pickRandomSample(questions, questions.length) : questions;
      overlay.remove();
      startRunner({
        mode: 'hassani_quiz', section: quizSec, sectionLabel: model.sectionLabel,
        title: 'كويز: ' + model.title, lessonId: null, questions: ordered, modelId: model.id, resumeSession
      });
    };
    overlay.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target === overlay || target.closest('[data-quiz-close]')) return overlay.remove();
      if (target.closest('[data-quiz-resume]')) return begin(resume);
      if (target.closest('[data-quiz-restart], [data-quiz-start]')) {
        if (resume) {
          clearRunnerProgress(progressKey);
        }
        begin(null);
      }
    });
  }

  function getUnitLikeCompletedStyle(isCompleted) {
    if (!isCompleted) {
      return {
        cardStyle: '',
        badgeHtml: '',
        titleClass: '',
        completeBtnStyle: ''
      };
    }

    if (typeof getCompletedLessonVisuals === 'function') {
      return getCompletedLessonVisuals(true);
    }

    const isDark = typeof isDarkThemeActive === 'function'
      ? isDarkThemeActive()
      : document.documentElement.classList.contains('dark');

    return {
      cardStyle: isDark
        ? 'border: 1px solid rgba(52, 211, 153, 0.30); background: linear-gradient(125deg, rgba(16, 185, 129, 0.09) 0%, rgba(15, 23, 42, 0.85) 70%);'
        : 'border: 1px solid rgba(5, 150, 105, 0.26); background: linear-gradient(125deg, rgba(16, 185, 129, 0.06) 0%, rgba(240, 253, 250, 0.96) 72%);',
      badgeHtml: isDark
        ? '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 inline-flex items-center gap-1"><span>منجز</span></span>'
        : '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-600/25 bg-emerald-50 text-emerald-800 inline-flex items-center gap-1"><span>منجز</span></span>',
      titleClass: isDark ? 'text-emerald-200' : 'text-emerald-900',
      completeBtnStyle: isDark
        ? 'background-color: rgba(148, 163, 184, 0.12); color: #a7f3d0; border: 1px solid rgba(52, 211, 153, 0.28);'
        : 'background-color: rgba(15, 23, 42, 0.04); color: #065f46; border: 1px solid rgba(5, 150, 105, 0.24);'
    };
  }

  function ensureHassaniSectionStructure() {
    const parent = typeof getViewsParentContainer === 'function'
      ? getViewsParentContainer()
      : document.getElementById('view-dashboard')?.parentElement;
    if (!parent) return;

    let sectionEl = document.getElementById('view-hassani');
    if (!sectionEl) {
      sectionEl = document.createElement('section');
      sectionEl.id = 'view-hassani';
      sectionEl.className = 'hidden space-y-6';
      parent.appendChild(sectionEl);
    }

    if (!sectionEl.querySelector('#hassaniModelsList')) {
      sectionEl.innerHTML = `
        <div class="surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div class="flex items-start gap-3.5">
            ${HASSANI_HEADER_BADGE_ICON_SVG}
            <div class="space-y-1">
              <h2 class="text-xl font-bold">نماذج الحساني والتجميعات</h2>
              <p class="text-xs sm:text-sm" style="color: var(--text-muted);">
                اختر بين <strong>الأكثر تكراراً</strong> أو <strong>النماذج الأساسية</strong>، ثم اضغط على أي نموذج لفتح خياراته: <strong>فتح ملف PDF</strong>، <strong>بدء على شكل كويز</strong>، أو <strong>تحديد كمكتمل</strong>.
              </p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 self-start sm:self-center">
            <span id="hassaniResultsCounter" class="accent-badge text-xs font-bold px-3 py-1 rounded-full">
              6 ملفات
            </span>
            <button
              type="button"
              id="hassaniStartSectionQuizBtn"
              class="accent-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition inline-flex items-center gap-1.5"
            >
              ${QUIZ_ACTION_ICON_SVG}
              <span>بدء كويز القسم</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div id="fullModelsSelectorCard" class="lg:col-span-5 surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 cursor-pointer" role="button" tabindex="0">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <span class="accent-badge w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0">
                  ${FULL_MODELS_ICON_SVG}
                </span>
                <div class="space-y-1">
              <span class="subtle-box text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block">${HASSANI_MAIN_SECTIONS.reduce((n,s)=>n+HASSANI_MODELS[s.key].length,0)} نموذجاً • 3 أقسام</span>
                  <h3 class="text-base sm:text-lg font-bold">النماذج الأساسية</h3>
                  <p class="text-xs leading-relaxed" style="color: var(--text-muted);">
                    ${HASSANI_MODELS.grammar.length} نموذج قرامر، و${HASSANI_MODELS.reading.length} نموذج قراءة، و${HASSANI_MODELS.listening.length} نموذج استماع.
                  </p>
                </div>
              </div>
              <span id="fullModelsActivePill" class="subtle-box text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0">عرض</span>
            </div>
          </div>

          <div id="frequentMainSelectorCard" class="lg:col-span-7 surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 cursor-pointer" role="button" tabindex="0">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <span class="accent-badge w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0">
                  ${FREQUENT_STAR_ICON_SVG}
                </span>
                <div class="space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-lg sm:text-xl font-extrabold">الأكثر تكراراً</h3>
                    <span class="accent-badge text-[11px] font-bold px-2.5 py-0.5 rounded-full">قسم رئيسي • 6 ملفات</span>
                  </div>
                  <p class="text-xs sm:text-sm leading-relaxed" style="color: var(--text-secondary);">
                    الأسئلة والنماذج الأكثر تكراراً في الاختبار مقسمة حسب الأقسام (القرامر، الريدنق، الاستماع).
                  </p>
                </div>
              </div>
              <span id="frequentMainActivePill" class="accent-btn text-xs font-bold px-3 py-1 rounded-xl shrink-0">نشط</span>
            </div>
          </div>
        </div>

        <div id="hassaniActiveGroupContent" class="space-y-4">
          <div id="frequentGroupPanel" class="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs sm:text-sm font-bold">أقسام الأكثر تكراراً</span>
              <span class="text-[11px]" style="color: var(--text-muted);">اختر القسم لعرض ملفاته</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2" id="frequentSubTabsRow">
              <button type="button" data-freq-sub="grammar" class="freq-sub-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center">
                القرامر (2)
              </button>
              <button type="button" data-freq-sub="reading" class="freq-sub-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center">
                الريدنق (2)
              </button>
              <button type="button" data-freq-sub="listening" class="freq-sub-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center">
                الاستماع (2)
              </button>
            </div>
          </div>

          <div id="fullModelsGroupPanel" class="hidden surface-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs sm:text-sm font-bold">أقسام النماذج الأساسية حسب المادة</span>
              <span class="text-[11px]" style="color: var(--text-muted);">اختر القسم لعرض النماذج</span>
            </div>
            <div class="grid grid-cols-3 gap-2.5" id="fullSectionTabsRow">
              <button type="button" data-full-sec="grammar" class="full-sec-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center">
                القرامر (${HASSANI_MODELS.grammar.length})
              </button>
              <button type="button" data-full-sec="reading" class="full-sec-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center">
                القراءة (${HASSANI_MODELS.reading.length})
              </button>
              <button type="button" data-full-sec="listening" class="full-sec-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center">
                الاستماع (${HASSANI_MODELS.listening.length})
              </button>
            </div>
          </div>

          <div class="surface-card rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div class="relative flex-1">
              <input
                type="search"
                id="hassaniSearchInput"
                placeholder="ابحث برقم النموذج أو العنوان (مثال: 05 أو قرامر أو الأكثر تكراراً)..."
                class="w-full subtle-box rounded-xl px-4 py-2.5 text-xs sm:text-sm outline-none"
              />
            </div>

            <button
              type="button"
              id="hassaniScopeBtn"
              class="subtle-box px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
            >
              القسم الحالي
            </button>

            <button
              type="button"
              id="hassaniClearSearchBtn"
              class="elevated-box px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 hidden"
            >
              مسح البحث
            </button>
          </div>

          <div id="hassaniModelsList" class="space-y-3"></div>
        </div>
      `;

    }

    if (!sectionEl.dataset.hassaniEventsBound) {
      sectionEl.dataset.hassaniEventsBound = 'true';
      sectionEl.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target) return;
        const freq = target.closest('#frequentMainSelectorCard');
        const full = target.closest('#fullModelsSelectorCard');
        const freqTab = target.closest('.freq-sub-btn');
        const fullTab = target.closest('.full-sec-btn');
        const scope = target.closest('#hassaniScopeBtn');
        const clear = target.closest('#hassaniClearSearchBtn');
        if (freq || full) {
          activeHassaniGroup = freq ? 'frequent' : 'full';
          expandedHassaniModelId = null;
          renderHassaniModelsSection(true);
        } else if (freqTab) {
          activeHassaniGroup = 'frequent';
          activeFrequentSubTab = ['grammar', 'reading', 'listening'].includes(freqTab.dataset.freqSub) ? freqTab.dataset.freqSub : 'grammar';
          expandedHassaniModelId = null;
          renderHassaniModelsSection(false);
        } else if (fullTab) {
          activeHassaniGroup = 'full';
          activeFullSectionTab = fullTab.dataset.fullSec || 'grammar';
          expandedHassaniModelId = null;
          renderHassaniModelsSection(false);
        } else if (target.closest('#hassaniStartSectionQuizBtn')) {
          startHassaniSectionQuiz();
        } else if (scope) {
          hassaniSearchAllSections = !hassaniSearchAllSections;
          scope.textContent = hassaniSearchAllSections ? 'بحث في كل الأقسام' : 'القسم الحالي';
          renderHassaniModelsSection(false);
        } else if (clear) {
          hassaniSearchQuery = '';
          const input = sectionEl.querySelector('#hassaniSearchInput');
          if (input) { input.value = ''; input.focus(); }
          clear.classList.add('hidden');
          renderHassaniModelsSection(false);
        }
      });
      sectionEl.addEventListener('keydown', (event) => {
        if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof Element) {
          const card = event.target.closest('#frequentMainSelectorCard, #fullModelsSelectorCard');
          if (!card) return;
          event.preventDefault();
          activeHassaniGroup = card.id === 'frequentMainSelectorCard' ? 'frequent' : 'full';
          expandedHassaniModelId = null;
          renderHassaniModelsSection(true);
        }
      });
      sectionEl.addEventListener('input', (event) => {
        if (event.target?.id !== 'hassaniSearchInput') return;
        hassaniSearchQuery = (event.target.value || '').trim();
        sectionEl.querySelector('#hassaniClearSearchBtn')?.classList.toggle('hidden', !hassaniSearchQuery);
        renderHassaniModelsSection(false);
      });
    }
  }

  function applyProfessionalSelectionFrame(cardEl, isSelected) {
    if (!cardEl) return;
    const isDark = typeof isDarkThemeActive === 'function'
      ? isDarkThemeActive()
      : document.documentElement.classList.contains('dark');

    if (isSelected) {
      cardEl.style.setProperty(
        'border',
        isDark ? '2.5px solid #a5b4fc' : '2.5px solid #4347b6',
        'important'
      );
      cardEl.style.setProperty(
        'box-shadow',
        isDark
          ? '0 0 0 4px rgba(129, 140, 248, 0.24), 0 12px 26px rgba(15, 23, 42, 0.5)'
          : '0 0 0 4px rgba(67, 71, 182, 0.16), 0 10px 22px rgba(67, 71, 182, 0.15)',
        'important'
      );
      cardEl.style.setProperty(
        'background-color',
        isDark ? 'rgba(99, 102, 241, 0.10)' : 'rgba(67, 71, 182, 0.04)',
        'important'
      );
    } else {
      cardEl.style.removeProperty('border');
      cardEl.style.removeProperty('box-shadow');
      cardEl.style.removeProperty('background-color');
    }
  }

  function getFilteredHassaniModels() {
    let sourceList = [];

    if (hassaniSearchAllSections) {
      sourceList = [
        ...HASSANI_MODELS.frequent,
        ...HASSANI_MODELS.grammar,
        ...HASSANI_MODELS.reading,
        ...HASSANI_MODELS.listening
      ];
    } else if (activeHassaniGroup === 'frequent') {
      sourceList = HASSANI_MODELS.frequent.filter(item =>
        item.targetSection === activeFrequentSubTab
      );
    } else {
      sourceList = HASSANI_MODELS[activeFullSectionTab] || [];
    }

    const q = hassaniSearchQuery.toLowerCase();
    if (!q) return sourceList;

    const numericMatch = q.match(/^\d+$/);
    const parsedNum = numericMatch ? parseInt(q, 10) : null;

    return sourceList.filter(item => {
      const haystack = `${item.title} ${item.summary} ${item.sectionLabel} ${item.source} ${item.number}`.toLowerCase();
      if (haystack.includes(q)) return true;
      if (parsedNum !== null && item.number === parsedNum) return true;
      return false;
    });
  }

  function startHassaniSectionQuiz() {
    const models = getFilteredHassaniModels();
    const questions = models.flatMap(m => Array.isArray(m.questions) ? m.questions.map(q => ({ ...q, modelId: m.id, modelTitle: m.title, source: q.source || m.title })) : []);
    if (!questions.length) {
      if (typeof showToast === 'function') showToast('لا توجد أسئلة متاحة لكويز هذا القسم حالياً.');
      return;
    }
    let quizTitle = 'كويز نماذج الحساني';
    let sectionLabel = 'نماذج الحساني';
    let runnerSection = 'grammar';
    if (hassaniSearchAllSections) {
      quizTitle = 'كويز شامل — جميع الأقسام';
    } else if (activeHassaniGroup === 'frequent') {
      const subObj = FREQUENT_SUB_SECTIONS.find(s => s.key === activeFrequentSubTab) || FREQUENT_SUB_SECTIONS[0];
      quizTitle = 'كويز الأكثر تكراراً — ' + subObj.label;
      sectionLabel = 'الأكثر تكراراً • ' + subObj.label;
      runnerSection = activeFrequentSubTab;
    } else {
      const secMeta = HASSANI_MAIN_SECTIONS.find(s => s.key === activeFullSectionTab) || HASSANI_MAIN_SECTIONS[0];
      quizTitle = 'كويز ' + secMeta.label;
      sectionLabel = secMeta.label;
      runnerSection = activeFullSectionTab;
    }
    const isReadingSectionQuiz = !hassaniSearchAllSections && runnerSection === 'reading';
    const isPassageBasedSectionQuiz = !hassaniSearchAllSections && ['reading', 'listening'].includes(runnerSection);
    const openQuiz = (shufflePieces = false) => {
      let orderedQuestions = questions;
      let title = quizTitle;
      let label = sectionLabel;
      if (!hassaniSearchAllSections && runnerSection === 'grammar') {
        orderedQuestions = pickRandomSample(questions, questions.length);
      }
      if (isPassageBasedSectionQuiz) {
        if (shufflePieces) {
          const grouped = hassaniPassageBlocks(questions);
          for (let i = grouped.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [grouped[i], grouped[j]] = [grouped[j], grouped[i]];
          }
          orderedQuestions = grouped.flat();
        }
        if (activeHassaniGroup === 'frequent') {
          title = quizTitle + (shufflePieces ? ' · ترتيب عشوائي' : ' · ترتيب الملف');
        } else if (shufflePieces && isReadingSectionQuiz) {
          title = 'كويز الريدنق — خلط القطع';
          label = 'الريدنق · خلط القطع';
        } else if (shufflePieces) title = 'كويز الاستماع — خلط المقاطع';
        else if (isReadingSectionQuiz) title = 'كويز الريدنق — الترتيب الأصلي';
      }
      const config = {
        mode: 'hassani_quiz', section: runnerSection, sectionLabel: label, title,
        lessonId: null, questions: orderedQuestions,
        progressKey: !hassaniSearchAllSections && activeHassaniGroup === 'frequent'
          ? 'hassani-pdf-v1:frequent:' + runnerSection + ':' + (shufflePieces ? 'shuffle' : 'source') + ':' + models.map(m => m.number).join('-')
          : undefined,
        quizOrder: shufflePieces ? 'shuffled-passages' : 'original'
      };
      const saved = getSavedRunnerProgress(getRunnerProgressKey(config));
      if (saved && !saved.completed) showRunnerResumeDialog(config, saved);
      else startRunner(config);
    };

    if (isPassageBasedSectionQuiz) {
      // Older attempts used a second key for shuffled sets.
      const oldTitle = activeHassaniGroup === 'frequent' ? quizTitle + ' · ترتيب عشوائي'
        : isReadingSectionQuiz ? 'كويز الريدنق — خلط القطع' : 'كويز الاستماع — خلط المقاطع';
      const oldKey = activeHassaniGroup === 'frequent'
        ? 'hassani-pdf-v1:frequent:' + runnerSection + ':shuffle:' + models.map(m => m.number).join('-')
        : getRunnerProgressKey({mode:'hassani_quiz',section:runnerSection,quizOrder:'shuffled-passages',title:oldTitle});
      if (getSavedRunnerProgress(oldKey)) return openQuiz(true);
    }
    openQuiz(false);
  }

  function toggleHassaniModelComplete(modelId) {
    const current = getCompletedHassaniIds();
    const idx = current.indexOf(modelId);
    let nowCompleted = false;

    if (idx === -1) {
      current.push(modelId);
      nowCompleted = true;
    } else {
      current.splice(idx, 1);
      nowCompleted = false;
    }

    setCompletedHassaniIds(current);
    renderHassaniModelsSection(false);

    if (typeof showToast === 'function') {
      showToast(nowCompleted ? 'تم تحديد النموذج كمكتمل.' : 'تم إلغاء تحديد الإتمام.');
    }
  }

  function renderHassaniModelsSection(animateMainGroupSwitch = false) {
    ensureHassaniSectionStructure();
    stepLayout.hassani();
    if (typeof ensureExtraNavButtonsExist === 'function') ensureExtraNavButtonsExist();

    const isFrequentActive = activeHassaniGroup === 'frequent';
    const freqCard = document.getElementById('frequentMainSelectorCard');
    const fullCard = document.getElementById('fullModelsSelectorCard');
    const freqPill = document.getElementById('frequentMainActivePill');
    const fullPill = document.getElementById('fullModelsActivePill');
    const freqPanel = document.getElementById('frequentGroupPanel');
    const fullPanel = document.getElementById('fullModelsGroupPanel');
    const groupContent = document.getElementById('hassaniActiveGroupContent');

    applyProfessionalSelectionFrame(freqCard, isFrequentActive);
    applyProfessionalSelectionFrame(fullCard, !isFrequentActive);

    if (freqPill) {
      freqPill.textContent = isFrequentActive ? 'محدد' : 'عرض';
      freqPill.className = isFrequentActive
        ? 'accent-btn text-xs font-bold px-3 py-1 rounded-xl shrink-0'
        : 'subtle-box text-xs font-bold px-3 py-1 rounded-xl shrink-0';
    }
    if (fullPill) {
      fullPill.textContent = !isFrequentActive ? 'محدد' : 'عرض';
      fullPill.className = !isFrequentActive
        ? 'accent-btn text-xs font-bold px-3 py-1 rounded-xl shrink-0'
        : 'subtle-box text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0';
    }

    if (freqPanel) freqPanel.classList.toggle('hidden', !isFrequentActive);
    if (fullPanel) fullPanel.classList.toggle('hidden', isFrequentActive);

    if (animateMainGroupSwitch && typeof triggerSoftFade === 'function') {
      triggerSoftFade(groupContent);
    }

    const countOf = (el, text) => { const word = [...(el?.childNodes || [])].find(n => n.nodeType === 3 && n.data.trim()); if (word && word.data.trim() !== text) word.data = text; };
    countOf(document.querySelector('#frequentMainSelectorCard .accent-badge.rounded-full'), arabicCount(HASSANI_MODELS.frequent.length, 'مجموعة واحدة', 'مجموعتان', 'مجموعات', 'مجموعة') + ' • 3 أقسام');
    document.querySelectorAll('.freq-sub-btn').forEach(btn => {
      const label = FREQUENT_SUB_SECTIONS.find(s => s.key === btn.dataset.freqSub)?.label;
      if (label) countOf(btn, `${label} (${HASSANI_MODELS.frequent.filter(m => m.targetSection === btn.dataset.freqSub).length})`);
      const isSubActive = isFrequentActive && btn.dataset.freqSub === activeFrequentSubTab;
      btn.className = `freq-sub-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center ${isSubActive ? 'accent-btn' : 'subtle-box'}`;
    });

    document.querySelectorAll('.full-sec-btn').forEach(btn => {
      const isFullActive = !isFrequentActive && btn.dataset.fullSec === activeFullSectionTab;
      btn.className = `full-sec-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center ${isFullActive ? 'accent-btn' : 'subtle-box'}`;
    });

    const listEl = document.getElementById('hassaniModelsList');
    const counterEl = document.getElementById('hassaniResultsCounter');
    const startQuizBtn = document.getElementById('hassaniStartSectionQuizBtn');
    if (!listEl) return;

    const filtered = getFilteredHassaniModels();
    const sectionCompletedCount = filtered.filter(item => isHassaniCompleted(item.id)).length;

    if (counterEl) {
      counterEl.textContent = hassaniSearchQuery
        ? `${filtered.length} نتيجة • ${sectionCompletedCount} مكتمل`
        : `${filtered.length} نموذج • ${sectionCompletedCount} مكتمل`;
    }

    const availableQuestionCount = filtered.reduce((sum, item) => sum + (Array.isArray(item.questions) ? item.questions.length : 0), 0);
    if (counterEl && isFrequentActive && !hassaniSearchQuery && !hassaniSearchAllSections) {
      const count = filtered.length;
      const groups = count === 1 ? 'مجموعة واحدة' : count === 2 ? 'مجموعتان' : count + (count < 11 ? ' مجموعات' : ' مجموعة');
      counterEl.textContent = `${groups} · ${availableQuestionCount} سؤالًا · ${sectionCompletedCount} مكتمل`;
    }
    if (startQuizBtn) startQuizBtn.disabled = availableQuestionCount === 0;

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="surface-card rounded-2xl p-8 text-center space-y-1.5">
          <div class="text-base font-bold">لا توجد نماذج مطابقة لبحثك</div>
          <p class="text-xs" style="color: var(--text-muted);">جرّب كلمة أو رقم آخر، أو بدّل نطاق البحث.</p>
        </div>
      `;
      return;
    }

    const idleBtnStyle = typeof getUncompletedActionBtnStyle === 'function'
      ? getUncompletedActionBtnStyle()
      : '';

    listEl.innerHTML = filtered.map(item => {
      const isCompleted = isHassaniCompleted(item.id);
      const isOpen = expandedHassaniModelId === item.id;
      const numLabel = String(item.number).padStart(2, '0');
      const practicePdf = getHassaniPracticePdf(item.section, item.number);
      const listeningReferral = item.section === 'listening' && [24, 25].includes(item.number);
      const hasQuiz = Array.isArray(item.questions) && item.questions.length > 0;
      const savedQuizProgress = hasQuiz ? getSavedRunnerProgress(getRunnerProgressKey({ mode: 'hassani_quiz', section: item.targetSection || item.section, modelId: item.id })) : null;
      const answeredQuizQuestions = getQuizProgressAnsweredCount(savedQuizProgress, item.questions);
      const quizProgressPercent = hasQuiz ? Math.round((answeredQuizQuestions / item.questions.length) * 100) : 0;
      const vis = getUnitLikeCompletedStyle(isCompleted);
      const btnStyle = isCompleted ? vis.completeBtnStyle : idleBtnStyle;

      return `
        <div data-hassani-card="${item.id}" data-completed-lesson="${isCompleted ? '1' : '0'}" style="${vis.cardStyle}" class="surface-card rounded-2xl overflow-hidden transition">
          <button
            type="button"
            data-hassani-trigger="${item.id}"
            aria-expanded="${isOpen}"
            class="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-right cursor-pointer hover:opacity-95 transition"
          >
            <div class="flex items-start sm:items-center gap-3 min-w-0">
              <span class="accent-badge text-xs font-bold px-2.5 py-1 rounded-lg shrink-0">#${numLabel}</span>
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-bold text-sm sm:text-base ${vis.titleClass}">${escapeHtml(item.title)}</span>
                  ${vis.badgeHtml}
                  ${(hassaniSearchAllSections || isFrequentActive) ? `<span class="text-[11px] px-2 py-0.5 rounded-full subtle-box">${escapeHtml(item.sectionLabel)}</span>` : ''}
                </div>
                <div class="text-xs" style="color: var(--text-muted);">${escapeHtml(item.summary)}</div>
                ${hasQuiz ? '<div class="mt-2.5 flex items-center gap-2.5" aria-label="تقدم الكويز: ' + answeredQuizQuestions + ' من ' + item.questions.length + ' سؤال"><span class="text-[10px] sm:text-xs shrink-0" style="color:var(--text-muted)">تقدم الكويز</span><span class="h-1.5 flex-1 min-w-12 rounded-full subtle-box overflow-hidden"><span class="block h-full rounded-full transition-all duration-500" style="width:' + quizProgressPercent + '%;background:var(--accent)"></span></span><span class="text-[10px] sm:text-xs font-semibold shrink-0" style="color:var(--text-secondary)">' + (savedQuizProgress && savedQuizProgress.completed ? 'مكتمل' : answeredQuizQuestions + '/' + item.questions.length) + '</span></div>' : ''}
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <span class="text-[11px] font-semibold hidden sm:inline" style="color: var(--text-muted);">
                ${isOpen ? 'إغلاق الخيارات' : 'اضغط للخيارات'}
              </span>
              <svg data-hassani-chevron class="w-5 h-5 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}" style="color: ${isCompleted ? '#34d399' : 'var(--text-secondary)'};" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </button>

          <div data-hassani-drawer class="${isOpen ? '' : 'hidden'} px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t space-y-3" style="border-color: var(--border-color);">
            <div class="text-xs" style="color: var(--text-secondary);">
              اختر طريقة المذاكرة لهذا النموذج:
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              ${item.pdfUrl ? `<button
                type="button"
                data-hassani-pdf-btn="${item.id}"
                class="elevated-box px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition inline-flex items-center gap-2"
              >
                ${PDF_ACTION_ICON_SVG}
              ${stepLayout.button('modelPDF')}
              </button>` : '<span class="subtle-box px-3 py-2.5 rounded-xl text-[11px] font-semibold">ملف PDF غير مرفق لهذا النموذج حالياً</span>'}

              ${practicePdf ? `<a href="${practicePdf}" target="_blank" rel="noopener noreferrer"
                class="elevated-box px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2">
                ${PDF_ACTION_ICON_SVG}<span>فتح النموذج غير المحلول</span>
              </a>` : ''}
              ${listeningReferral ? `<a href="${getHassaniPracticePdf('listening')}#page=76" target="_blank" rel="noopener noreferrer"
                class="elevated-box px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2">
                ${PDF_ACTION_ICON_SVG}<span>عرض إحالة النموذج في الملف غير المحلول</span>
              </a>` : ''}
              ${item.section === 'listening' && !practicePdf && !listeningReferral ? '<span class="text-xs" style="color:var(--text-secondary)">لا يتوفر هذا النموذج في الملف غير المحلول.</span>' : ''}

              ${hasQuiz ? `<button
                type="button"
                data-hassani-quiz-btn="${item.id}"
                class="accent-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition inline-flex items-center gap-2"
              >
                ${QUIZ_ACTION_ICON_SVG}
                <span>${escapeHtml(stepLayout.text('copy','modelQuiz'))}</span>
              </button>` : '<span class="subtle-box px-3 py-2.5 rounded-xl text-[11px] font-semibold">عرض داخل PDF</span>'}

              <button
                type="button"
                data-hassani-complete-btn="${item.id}"
                style="${btnStyle}"
                class="text-xs sm:text-sm px-4 py-2.5 rounded-xl font-semibold cursor-pointer transition"
              >
              ${stepLayout.button(isCompleted?'doneModel':'markModel')}
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    listEl.onclick = (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const trigger = target.closest('[data-hassani-trigger]');
      const pdf = target.closest('[data-hassani-pdf-btn]');
      const quiz = target.closest('[data-hassani-quiz-btn]');
      const complete = target.closest('[data-hassani-complete-btn]');
      if (pdf) {
        e.preventDefault(); e.stopPropagation();
        openHassaniPdf(pdf.getAttribute('data-hassani-pdf-btn'));
      } else if (quiz) {
        e.preventDefault(); e.stopPropagation();
        startSingleHassaniModelQuiz(quiz.getAttribute('data-hassani-quiz-btn'));
      } else if (complete) {
        e.preventDefault(); e.stopPropagation();
        toggleHassaniModelComplete(complete.getAttribute('data-hassani-complete-btn'));
      } else if (trigger) {
        e.preventDefault();
        toggleHassaniModelCard(trigger.getAttribute('data-hassani-trigger'));
      }
    };
  }

  window.renderHassaniModelsSection = renderHassaniModelsSection;
  window.openHassaniGroup = section => {
    activeHassaniGroup = ['listening','reading-frequent'].includes(section) ? 'frequent' : 'full';
    if (activeHassaniGroup === 'full') activeFullSectionTab = section === 'reading' ? 'reading' : 'grammar';
    if (section === 'reading-frequent') activeFrequentSubTab = 'reading';
    if (section === 'listening') activeFrequentSubTab = 'listening';
    expandedHassaniModelId = null;
    hassaniSearchQuery = '';
    hassaniSearchAllSections = false;
    const search = document.getElementById('hassaniSearchInput');
    if (search) search.value = '';
    navigateTo('hassani', { keepModels: true });
  };
  // A model of the plan opens itself, in its own section, whatever was open before.
  window.openPlanModel = id => {
    const model = Object.values(HASSANI_MODELS).flat().find(item => item.id === id);
    if (!model) { navigateTo('hassani'); return; }
    activeHassaniGroup = model.isFrequent ? 'frequent' : 'full';
    if (model.isFrequent) activeFrequentSubTab = model.targetSection; else activeFullSectionTab = model.section;
    expandedHassaniModelId = id;
    hassaniSearchQuery = '';
    hassaniSearchAllSections = false;
    const search = document.getElementById('hassaniSearchInput');
    if (search) search.value = '';
    navigateTo('hassani', { keepModels: true });
    document.querySelector('[data-hassani-card="' + CSS.escape(id) + '"]')?.scrollIntoView({ block: 'center' });
  };
  // Coming from another page, the models always open on the basic grammar ones; after a quiz or with "back" they stay where they were.
  window.startHassaniAtGrammar = () => {
    if (activeHassaniGroup === 'full' && activeFullSectionTab === 'grammar') return;
    activeHassaniGroup = 'full';
    activeFullSectionTab = 'grammar';
    expandedHassaniModelId = null;
    hassaniSearchQuery = '';
    hassaniSearchAllSections = false;
    const search = document.getElementById('hassaniSearchInput');
    if (search) search.value = '';
  };
})();

/* =====================================================================
   قسم اختبارات محاكية
===================================================================== */
function getMockExamProgressKey(totalCount = 100) {
  return `mock-exam-v3:listening-reading-grammar:${totalCount}`;
}

function generateFreshMockQuestions(total, previousQuestions = []) {
  const previous = new Set(previousQuestions.map(q => typeof q === 'string' ? q : quizQuestionKey(q)));
  const pools = getMockQuestionPools();
  if (previous.size) {
    const fresh = Object.fromEntries(Object.entries(pools).map(([source, sections]) => [source,
      Object.fromEntries(Object.entries(sections).map(([section, questions]) =>
        [section, questions.filter(q => !previous.has(quizQuestionKey(q)))]))]));
    const candidate = generateBalancedMockQuestions(total, fresh);
    if (candidate.length === total) return candidate;
  }
  let best = [];
  let bestOverlap = Infinity;
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateBalancedMockQuestions(total, pools);
    if (candidate.length !== total) return candidate;
    const overlap = candidate.reduce((count, q) => count + Number(previous.has(quizQuestionKey(q))), 0);
    if (overlap < bestOverlap) { best = candidate; bestOverlap = overlap; }
    if (overlap === 0) break;
  }
  return best;
}

function restoreReadingContext(questions) {
  if (!questions.some(q => q.section === 'reading')) return questions;
  const bank = window.HASSANI_MODELS_DATA;
  const originals = new Map([...bank.reading, ...bank.frequent.filter(m => m.targetSection === 'reading')]
    .flatMap(model => model.questions.map(q => [q.id, q])));
  return questions.map(q => {
    if (q.section !== 'reading' || q.modelPractice) return q;
    const original = originals.get(q.originalQuestionId || q.id);
    if (!original) return q;
    const { passage, passageId, pieceName, passageIntro } = original;
    return { ...q, passage, passageId, pieceName, passageIntro,
      passageImage: passage?.trim() ? undefined : original.passageImage || q.passageImage };
  });
}

function restoreMockQuestions(saved) {
  const questions = restoreReadingContext(saved.mockQuestions);
  const used = new Set(questions.map(quizQuestionKey));
  if (used.size === questions.length) return { questions, saved };

  const pools = getMockQuestionPools();
  const seen = new Set();
  const answers = { ...saved.answers };
  const flagged = new Set(saved.flaggedIds || []);
  const keptIds = new Set(uniqueQuizQuestions(questions).map(q => q.id));
  const restored = questions.map(question => {
    const key = quizQuestionKey(question);
    if (!seen.has(key)) {
      seen.add(key);
      return question;
    }
    const section = question.examSection;
    const source = question.isFrequent ? 'frequent' : section === 'listening' || question.modelId === 'simulator-bank' ? 'own' : 'basic';
    const candidates = pools[source][section].filter(q => !used.has(quizQuestionKey(q)));
    const matchingPassage = candidates.find(q => q.modelId === question.modelId && q.passageId && q.passageId === question.passageId);
    const replacement = matchingPassage || pickRandomSample(candidates, 1)[0];
    if (!replacement) return question;
    if (!keptIds.has(question.id)) {
      delete answers[question.id];
      flagged.delete(question.id);
    }
    used.add(quizQuestionKey(replacement));
    return {
      ...replacement, examSection: section, examPart: question.examPart, examTotal: question.examTotal,
      sourceType: replacement.sourceType || 'unit', originalQuestionId: replacement.id,
      id: `${section}:${replacement.modelId || 'bank'}:${replacement.id}`
    };
  });
  return { questions: restored, saved: { ...saved, answers, flaggedIds: [...flagged],
    questionOrder: restored.map(q => `${q.modelId || ''}::${q.id}`) } };
}

function startMockExam(totalCount = 100, { newAttempt = false } = {}) {
  const total = Number(totalCount) === 50 ? 50 : 100;
  const title = `${total === 50 ? 'المحاكي الصغير' : 'الاختبار المحاكي'} — Listening · Reading · Grammar`;
  const progressKey = getMockExamProgressKey(total);
  const saved = getSavedRunnerProgress(progressKey);
  const savedQuestions = Array.isArray(saved?.mockQuestions) ? saved.mockQuestions : [];
  const previousQuestions = savedQuestions.length ? savedQuestions : (state.mockLastQuestionIds?.[total] || []);
  if (saved && !saved.completed && savedQuestions.length !== total && !newAttempt) {
    showToast('تقدم هذا المحاكي محفوظ، لكن تعذر تحميل أسئلته. حاول تحديث الصفحة.');
    return;
  }
  const resumed = !newAttempt && !saved?.completed && savedQuestions.length === total
    ? restoreMockQuestions(saved) : null;
  const questions = resumed
    ? resumed.questions.map(q => ({ ...q, examPart: 1 }))
    : generateFreshMockQuestions(total, previousQuestions);

  if (questions.length !== total) {
    showToast('تعذر تكوين الاختبار؛ تأكد من اكتمال بنك الأسئلة الموثقة للأقسام الثلاثة.');
    return;
  }

  readyExamSound();   // while the press that opened the exam still counts
  const config = {
    mode: 'mock_quiz', section: 'mixed', sectionLabel: 'Listening · Reading · Grammar',
    title, lessonId: null, questions, progressKey,
    partDurations: total === 50
      ? { listening: [15], reading: [30], grammar: [20] }
      : { listening: [30], reading: [60], grammar: [40] }
  };

  if (resumed) {
    const currentSection = questions[Math.min(saved.currentIndex || 0, questions.length - 1)]?.examSection;
    const listeningIds = new Set(questions.filter(q => q.examSection === 'listening').map(q => q.id));
    const resumeSession = {
      ...resumed.saved,
      flaggedIds: (resumed.saved.flaggedIds || []).filter(id => !listeningIds.has(id)),
      ...(currentSection === 'listening' ? { mockReviewQueue: null, mockReviewCursor: 0 } : {})
    };
    const previousSections = currentSection === 'grammar' ? ['listening', 'reading'] : currentSection === 'reading' ? ['listening'] : [];
    const earlierSeconds = previousSections.reduce((sum, section) => sum + (total === 50
      ? { listening: 900, reading: 1800 }[section] : { listening: 1800, reading: 3600 }[section]), 0);
    const sectionElapsed = savedQuestions.some(q => Number(q.examPart) > 1)
      ? Math.max(0, (Number(saved.elapsedSeconds) || 0) - earlierSeconds)
      : Number(saved.partElapsedSeconds) || 0;
    startRunner({ ...config, resumeSession: { ...resumeSession, partElapsedSeconds: Math.min(sectionElapsed, getMockPartDurationSeconds(questions[saved.currentIndex || 0])) } });
  } else {
    if (saved) clearRunnerProgress(progressKey);
    startRunner(config);
    state.mockLastQuestionIds ||= {};
    state.mockLastQuestionIds[total] = questions.map(quizQuestionKey);
    saveState();
  }
}

function launchMockExam(totalCount = 100) {
  const total = Number(totalCount) === 50 ? 50 : 100;
  const saved = getSavedRunnerProgress(getMockExamProgressKey(total));
  if (saved && !saved.completed) startMockExam(total);
  else beginMockExamWithInstructions(total);
}

function startNewMockExam(totalCount = 100) {
  const total = Number(totalCount) === 50 ? 50 : 100;
  const saved = getSavedRunnerProgress(getMockExamProgressKey(total));
  if (!saved || saved.completed) return startMockExam(total, { newAttempt: true });
  document.getElementById('mockRestartDialog')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'mockRestartDialog';
  overlay.className = 'fixed inset-0 z-[1200] flex items-center justify-center p-4';
  overlay.style.cssText = 'background:rgba(3,7,18,.76);backdrop-filter:blur(8px)';
  overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="mockRestartTitle" dir="rtl" class="surface-card w-full max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border space-y-5" style="border-color:var(--border-color)">
    <div><span class="accent-badge rounded-full px-3 py-1 text-xs font-bold">تأكيد المحاولة الجديدة</span><h2 id="mockRestartTitle" class="mt-4 text-xl font-extrabold">بدء اختبار جديد؟</h2></div>
    <p class="text-sm leading-7" style="color:var(--text-secondary)">سيُستبدل تقدم ${total === 50 ? 'المحاكي الصغير' : 'المحاكي الأساسي'} الحالي باختبار جديد بأسئلة مختلفة.</p>
    <div class="flex flex-wrap gap-3"><button type="button" data-mock-restart-confirm class="accent-btn rounded-xl px-5 py-3 text-sm font-bold">بدء اختبار جديد</button><button type="button" data-mock-restart-cancel class="subtle-box rounded-xl px-5 py-3 text-sm font-semibold">العودة للاستكمال</button></div>
  </section>`;
  document.body.appendChild(overlay);
  overlay.querySelector('[data-mock-restart-confirm]').focus();
  overlay.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (target === overlay || target?.closest('[data-mock-restart-cancel]')) overlay.remove();
    else if (target?.closest('[data-mock-restart-confirm]')) {
      overlay.remove();
      startMockExam(total, { newAttempt: true });
    }
  });
}

function beginMockExamWithInstructions(totalCount = 100) {
  const total = Number(totalCount) === 50 ? 50 : 100;
  document.getElementById('mockGeneralInstructions')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'mockGeneralInstructions';
  overlay.className = 'fixed inset-0 z-[1100] flex items-center justify-center p-4';
  overlay.style.cssText = 'background:rgba(3,7,18,.78);backdrop-filter:blur(7px)';
  overlay.innerHTML = `<section role="dialog" aria-modal="true" dir="rtl" class="surface-card w-full max-w-xl rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl border" style="border-color:var(--border-color)">
    <span class="accent-badge rounded-full px-3 py-1 text-xs font-bold">تعليمات الاختبار</span>
    <h2 class="text-xl font-extrabold">${total === 50 ? 'المحاكي الصغير' : 'الاختبار المحاكي'}</h2>
    <p class="text-sm leading-7" style="color:var(--text-secondary)">يتقدم الاختبار بالترتيب: Listening ثم Reading ثم Grammar. تتغير الأسئلة في كل محاولة جديدة. يمكنك تعليم الأسئلة ومراجعتها في قسمي القراءة والقواعد. احفظ تقدمك عند الخروج لتستكمل لاحقاً.</p>
    <div class="subtle-box rounded-xl p-4 text-sm leading-7">${total === 50 ? '50 سؤالاً: 10 Listening، و20 Reading، و20 Grammar.' : '100 سؤال: 20 Listening، و40 Reading، و40 Grammar. زمن الأجزاء 130 دقيقة.'}</div>
    <div class="flex flex-wrap gap-2"><button type="button" data-mock-instructions-start class="accent-btn rounded-xl px-5 py-3 text-sm font-bold">بدء الاختبار</button><button type="button" data-mock-instructions-close class="subtle-box rounded-xl px-5 py-3 text-sm font-semibold">رجوع</button></div>
  </section>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest('button') : null;
    if (!target) return;
    if (target.hasAttribute('data-mock-instructions-close')) overlay.remove();
    if (target.hasAttribute('data-mock-instructions-start')) { overlay.remove(); startMockExam(total); }
  });
}

// The questions stay out of sight until the student has read this and starts the part.
function showMockListeningInstructions() {
  if (!runnerSession || runnerSession.mode !== 'mock_quiz') return;
  const current = runnerSession.questions[runnerSession.currentIndex];
  if (runnerSession.currentIndex !== 0 || current?.examSection !== 'listening' || current.examPart !== 1 || runnerSession.listeningBriefAcknowledged) return;
  stopRunnerTimer();
  document.getElementById('mockListeningInstructions')?.remove();
  const rows = runnerSession.questions.filter(q => q.examSection === 'listening'), talks = new Set(rows.map(q => q.passageId)).size, minutes = getMockPartDurationSeconds(current) / 60;
  const overlay = document.createElement('div');
  overlay.id = 'mockListeningInstructions';
  overlay.className = 'fixed inset-0 z-[1100] flex items-center justify-center p-4';
  overlay.style.cssText = 'background:rgba(3,7,18,.78);backdrop-filter:blur(7px)';
  overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="listenBriefTitle" dir="rtl" class="surface-card w-full max-w-xl rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl border" style="border-color:var(--border-color)">
    <h2 id="listenBriefTitle" class="text-xl font-extrabold">تعليمات قسم الاستماع</h2>
    <p class="text-sm leading-7" style="color:var(--text-secondary)">${arabicCount(talks, 'مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا')}، ${arabicCount(rows.length, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')}، ${arabicCount(minutes, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')}.</p>
    <ul class="listen-rules">
      <li>تظهر أسئلة المقطع أولًا، ولك ${LISTEN_READ_SECONDS} ثانية لكل سؤال لتقرأه مع خياراته.</li>
      <li>يبدأ المقطع وحده عند انتهاء العدّ، ويُسمع مرة واحدة.</li>
      <li>لا يمكن إيقاف المقطع أو إعادته أو تقديمه.</li>
      <li>بعد انتهائه أكمل إجاباتك واضغط «التالي». لا يمكنك الرجوع إلى مقطع سابق.</li>
    </ul>
    <div class="flex flex-wrap gap-2"><button type="button" data-start-listening-section class="accent-btn rounded-xl px-5 py-3 text-sm font-bold">بدء قسم الاستماع</button><button type="button" data-sound-check class="subtle-box rounded-xl px-5 py-3 text-sm font-semibold">تجربة الصوت</button></div>
  </section>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null, sound = readyExamSound();
    if (target?.closest('[data-sound-check]')) {
      sound.src = resolvePlatformAssetUrl('assets/listening/sound-check.mp3');
      sound.play().catch(() => showToast('تعذّر تشغيل الصوت. تحقق من اتصالك ومن إعدادات المتصفح.'));
      return;
    }
    if (!target?.closest('[data-start-listening-section]')) return;
    sound.pause();
    runnerSession.listeningBriefAcknowledged = true;
    persistRunnerProgress(false, true);
    overlay.remove();
    startRunnerTimer(runnerElapsedSeconds);
    renderRunnerQuestion();
  });
}

function renderMocksSection() {
  ensureExtraViewsExist();
  const view = document.getElementById('view-mocks');
  if (!view) return;
  const fullSaved = getSavedRunnerProgress(getMockExamProgressKey(100));
  const smallSaved = getSavedRunnerProgress(getMockExamProgressKey(50));
  view.innerHTML = `
    <section class="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
      <div class="flex items-start gap-3.5"><div class="accent-badge p-3 rounded-xl">${MOCK_SECTION_ICON_SVG}</div><div><h1 class="text-2xl font-extrabold">${escapeHtml(stepLayout.text('copy','mockTitle'))}</h1><p class="mt-2 text-sm leading-7" style="color:var(--text-secondary)">اختر الاختبار، ثم اقرأ تعليماته قبل البدء.</p></div></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <article class="subtle-box rounded-2xl p-5 space-y-4"><h2 class="font-bold text-lg">المحاكي الأساسي</h2><p class="text-sm leading-7" style="color:var(--text-secondary)">100 سؤال: 20 استماع، 40 قراءة، 40 قرامر. المدة 130 دقيقة.</p><div class="flex flex-wrap items-center gap-3"><button type="button" onclick="launchMockExam(100)" class="accent-btn rounded-xl px-6 py-3 text-sm font-bold">${fullSaved && !fullSaved.completed ? 'استكمال الاختبار المحاكي' : 'بدء الاختبار المحاكي'}</button>${fullSaved && !fullSaved.completed ? '<button type="button" onclick="startNewMockExam(100)" class="subtle-box rounded-xl px-4 py-3 text-sm">بدء اختبار جديد</button>' : ''}</div></article>
        <article class="subtle-box rounded-2xl p-5 space-y-4"><h2 class="font-bold text-lg">المحاكي الصغير</h2><p class="text-sm leading-7" style="color:var(--text-secondary)">50 سؤال: 10 استماع، 20 قراءة، 20 قرامر.</p><div class="flex flex-wrap items-center gap-3"><button type="button" onclick="launchMockExam(50)" class="accent-btn rounded-xl px-6 py-3 text-sm font-bold">${smallSaved && !smallSaved.completed ? 'استكمال المحاكي الصغير' : 'بدء المحاكي الصغير'}</button>${smallSaved && !smallSaved.completed ? '<button type="button" onclick="startNewMockExam(50)" class="subtle-box rounded-xl px-4 py-3 text-sm">بدء اختبار جديد</button>' : ''}</div></article>
      </div>
      <p class="text-xs leading-6" style="color:var(--text-muted)">قسم الاستماع بمقاطع صوتية تعمل مرة واحدة: مقاطع محاكية من إعداد المنصة بأصوات آلية، ومقاطع من <a class="underline" href="https://learningenglish.voanews.com" target="_blank" rel="noopener noreferrer">VOA Learning English</a>. جهّز سماعتك قبل البدء.</p>
    </section>`;
  view.insertAdjacentHTML('beforeend', mockHistory());
  applySectionFade();
}

/* =====================================================================
   قسم روابط تهمك
===================================================================== */
function isTelegramResourceLink(link) {
  const url = String(link?.url || '').toLowerCase();
  const text = `${link?.title || ''} ${link?.subtitle || ''}`.toLowerCase();
  return (
    url.includes('t.me') ||
    url.includes('telegram') ||
    text.includes('تيليجرام') ||
    text.includes('تليجرام') ||
    text.includes('telegram') ||
    text.includes('@')
  );
}

function getCleanImportantLinks() {
  const rawLinks = typeof IMPORTANT_LINKS !== 'undefined' && Array.isArray(IMPORTANT_LINKS)
    ? IMPORTANT_LINKS
    : [];

  const filtered = rawLinks.filter(link => {
    const combined = `${link?.title || ''} ${link?.subtitle || ''}`.toLowerCase();
    if (combined.includes('مشرف') || combined.includes('المشرفين') || combined.includes('إدارة القروب')) {
      return false;
    }
    return true;
  });

  const normalized = filtered.map(link => {
    const titleLower = `${link?.title || ''} ${link?.url || ''}`.toLowerCase();
    if (titleLower.includes('الحساني') || titleLower.includes('hassani')) {
      return {
        ...link,
        subtitle: 'مصدر التجميعات وصاحب النماذج وتحديثات عن اختبار ستيب'
      };
    }
    return link;
  });

  if (normalized.length) return normalized;

  return [
    {
      title: 'قناة تجميعات ستيب الحساني',
      subtitle: 'مصدر التجميعات وصاحب النماذج وتحديثات عن اختبار ستيب',
      url: 'https://t.me/STEP_5117'
    },
    {
      title: 'قروب مناقشة ومساعدة STEP (@STEP_5117)',
      subtitle: 'تجمع طلابي للإجابة على الاستفسارات ومشاركة الفائدة',
      url: 'https://t.me/STEP_5117'
    }
  ];
}

function renderLinksSection() {
  ensureExtraViewsExist();
  const grid = document.getElementById('importantLinksGrid');
  if (!grid) return;

  const links = getCleanImportantLinks();

  grid.innerHTML = links.map(link => {
    const isTg = isTelegramResourceLink(link);
    return `
      <a
        href="${link.url}"
        target="_blank"
        rel="noopener noreferrer"
        class="surface-card rounded-2xl p-5 flex items-center justify-between gap-4 hover:opacity-95 transition"
      >
        <div class="space-y-1.5 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-bold text-base">${escapeHtml(link.title)}</span>
            ${isTg ? getTelegramMarkHtml() : ''}
          </div>
          <div class="text-xs leading-relaxed" style="color: var(--text-muted);">${escapeHtml(link.subtitle)}</div>
        </div>
        <div class="elevated-box w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
          ${isTg ? getTelegramIconSvg('w-5 h-5') : '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>'}
        </div>
      </a>
    `;
  }).join('');

  applySectionFade();
}

/* =====================================================================
   واجهة الاختبار المستقلة + المؤقت والتقرير التلقائي
===================================================================== */
function stopRunnerTimer() {
  if (runnerTimerInterval) {
    clearInterval(runnerTimerInterval);
    runnerTimerInterval = null;
  }
}

function updateRunnerElapsedUi() {
  const timerEl = document.getElementById('runnerElapsedTimer');
  if (!timerEl) return;
  timerEl.textContent = formatElapsedClock(runnerElapsedSeconds);
}

function startRunnerTimer(initialSeconds = 0) {
  stopRunnerTimer();
  runnerElapsedSeconds = Math.max(0, Number(initialSeconds) || 0);
  const epoch = performance.now() - runnerElapsedSeconds * 1000;
  const sectionEpoch = performance.now() - (Number(runnerSession?.partElapsedSeconds) || 0) * 1000;
  updateRunnerElapsedUi();
  runnerTimerInterval = setInterval(() => {
    const previous = runnerElapsedSeconds;
    runnerElapsedSeconds = Math.max(previous, Math.floor((performance.now() - epoch) / 1000));
    if (runnerSession?.mode === 'mock_quiz') {
      runnerSession.partElapsedSeconds = Math.max(Number(runnerSession.partElapsedSeconds) || 0, Math.floor((performance.now() - sectionEpoch) / 1000));
      if (runnerElapsedSeconds % 30 === 0) {
        persistRunnerProgress(false, true);
        saveState();
      } else if (runnerElapsedSeconds % 5 === 0) persistRunnerProgress();
      renderMockExamClock();
      if (runnerSession.partElapsedSeconds >= getMockPartDurationSeconds(runnerSession.questions[runnerSession.currentIndex])) advanceMockExamPart(true);
      return;
    }
    if (runnerSession && Math.floor(previous/5) !== Math.floor(runnerElapsedSeconds/5)) persistRunnerProgress();
    updateRunnerElapsedUi();
  }, 1000);
}

function getMockPartDurationSeconds(question) {
  const key = question?.examSection || 'listening';
  if (Number(question?.examTotal) === 50) return ({ listening: 900, reading: 1800, grammar: 1200 }[key] || 900);
  return ({ listening: 1800, reading: 3600, grammar: 2400 }[key] || 1800);
}

function renderMockExamClock() {
  if (!runnerSession || runnerSession.mode !== 'mock_quiz') return;
  const el = document.getElementById('runnerElapsedTimer');
  const q = runnerSession.questions[runnerSession.mockReviewQueue?.length ? runnerSession.mockReviewQueue[runnerSession.mockReviewCursor || 0] : runnerSession.currentIndex];
  if (el) el.textContent = formatElapsedClock(getMockPartDurationSeconds(q) - (runnerSession.partElapsedSeconds || 0));
}

// Keep intervening untitled additions in place without assigning a guessed passage.
// The same question with its choices in another order; the right one is still marked right.
function orderQuizChoices(question, order) {
  if (!Array.isArray(order) || order.length !== question.options?.length || !question.options.every((_, i) => order.includes(i))) return question;
  const moved = index => Number.isInteger(index) ? order.indexOf(index) : index;
  return { ...question, options: order.map(i => question.options[i]), correctIndex: moved(question.correctIndex),
    ...(question.markedIndexes ? { markedIndexes: question.markedIndexes.map(moved) } : {}) };
}

function mixQuizChoices(question) {
  const count = question.options?.length || 0;
  // "All of the above" speaks of the choices before it, so it stays where it is.
  const fixed = i => /\b(all|none|both|neither) of the (above|previous)\b|كل ما سبق|جميع ما سبق/i.test(String(question.options[i]));
  const free = [...Array(count).keys()].filter(i => !fixed(i));
  if (free.length < 2) return null;
  const mixed = pickRandomSample(free, free.length);
  if (mixed.every((from, i) => from === free[i])) mixed.push(mixed.shift());
  return [...Array(count).keys()].map(i => fixed(i) ? i : mixed.shift());
}

function shuffleRemainingPractice() {
  if (!runnerSession || runnerSession.mode === 'mock_quiz') return;
  const { questions, answers } = runnerSession;
  const answered = questions.filter(q => answers[q.id] !== undefined);
  const remaining = questions.filter(q => answers[q.id] === undefined);
  if (remaining.length < 2) return;
  const groups = new Map();
  for (const q of remaining) {
    const group = ['reading','listening'].includes(q.section || runnerSession.section)
      ? q.passageId || q.pieceName || q.passage || q.sourcePage || q.page || q.id : q.id;
    const key = (q.modelId || '') + '::' + group;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  }
  const blocks = pickRandomSample([...groups.values()], groups.size);
  const shuffled = blocks.flatMap(group => pickRandomSample(group, group.length));
  if (shuffled.every((q,i) => remaining[i] === q)) {
    const offset = blocks.length > 1 ? blocks[0].length : 1;
    shuffled.push(...shuffled.splice(0,offset));
  }
  // The order kept for a question is counted from its choices as they were first shown.
  const orders = { ...runnerSession.choiceOrders };
  const mixed = shuffled.map(q => {
    const order = mixQuizChoices(q);
    if (!order) return q;
    const key = `${q.modelId || ''}::${q.id}`, before = orders[key];
    orders[key] = before?.length === order.length ? order.map(i => before[i]) : order;
    return orderQuizChoices(q, order);
  });
  runnerSession.choiceOrders = orders;
  runnerSession.questions = [...answered, ...mixed];
  runnerSession.manualShuffle = true;
  runnerSession.currentIndex = answered.length;
  runnerSession.questionOrder = runnerSession.questions.map(q => `${q.modelId || ''}::${q.id}`);
  persistRunnerProgress(false,true);
  saveState();
  renderRunnerQuestion();
}

function hassaniPassageBlocks(questions) {
  const keys = questions.map(q => `${q.modelId}::${q.passageId || q.pieceName || q.passage || q.sourcePage || q.page || q.id}`);
  const last = new Map(keys.map((key, i) => [key, i]));
  const blocks = [];
  let start = 0, end = 0;
  keys.forEach((key, i) => {
    end = Math.max(end, last.get(key));
    if (i !== end) return;
    const passageBlock = keys[start];
    blocks.push(questions.slice(start, i + 1).map(q => ({ ...q, passageBlock })));
    start = i + 1;
  });
  return blocks;
}

function getRunnerProgressMap(){return {...state.runnerProgress}}
function getRunnerProgressKey(config) {
  if (config && config.progressKey) return config.progressKey;
  // The PDF export replaces every legacy question ID. Keep old sessions separate.
  if (config?.mode === 'hassani_quiz') {
    const scope = config.modelId || [config.section, config.quizOrder, config.title].join(':');
    return 'hassani-pdf-v1:' + scope;
  }
  if (config && config.modelId) return 'model:' + config.modelId;
  if (config?.lessonId) return (config.questions?.[0]?.modelPractice ? 'lesson:models1:' : 'lesson:') + config.lessonId;
  return (config && config.mode || 'quiz') + ':' + (config && config.section || 'general') + ':' + encodeURIComponent(config && config.title || 'session');
}

function getSavedRunnerProgress(progressKey){
  return state.runnerProgress?.[progressKey]||null;
}
function clearRunnerProgress(progressKey){
  if(state.runnerProgress?.[progressKey]){
    delete state.runnerProgress[progressKey];saveState();
  }
}
function getQuizProgressAnsweredCount(progress, questions = []) {
  const answers = progress && progress.answers && typeof progress.answers === 'object' ? progress.answers : {};
  if (Array.isArray(questions) && questions.length) {
    return questions.reduce((count, question) => count + (Object.prototype.hasOwnProperty.call(answers, question.id)
      && progress?.editRevisions?.[question.id] === question.editRevision ? 1 : 0), 0);
  }
  return Object.keys(answers).length;
}

function showRunnerResumeDialog(config, savedProgress) {
  const total = Array.isArray(config.questions) ? config.questions.length : Number(savedProgress && savedProgress.total) || 0;
  const answered = getQuizProgressAnsweredCount(savedProgress, config.questions);
  const nextQuestion = Math.min(Number(savedProgress.currentIndex || 0) + 1, Math.max(total, 1));
  const overlay = document.createElement('div');
  overlay.className = 'fixed inset-0 z-[120] flex items-center justify-center p-4';
  overlay.style.cssText = 'background:rgba(3,7,18,.76);backdrop-filter:blur(8px)';
  overlay.innerHTML =
    '<section role="dialog" aria-modal="true" dir="rtl" class="surface-card w-full max-w-lg rounded-3xl p-5 sm:p-7 shadow-2xl border" style="border-color:var(--border-color)">' +
      '<div class="flex items-start justify-between gap-4"><div><span class="accent-badge rounded-full px-3 py-1 text-xs font-bold">تقدم محفوظ</span><h2 class="mt-4 text-xl font-extrabold">' + escapeHtml(config.title) + '</h2></div><button type="button" data-resume-close class="elevated-box rounded-xl w-10 h-10 text-lg" aria-label="إغلاق">×</button></div>' +
      '<p class="mt-4 text-sm leading-7" style="color:var(--text-secondary)">لديك إجابات محفوظة لهذا الكويز. يمكنك استكماله من آخر سؤال أو البدء من جديد.</p>' +
      '<div class="subtle-box rounded-xl mt-4 p-3 text-sm">تمت الإجابة عن ' + answered + ' من ' + total + ' سؤالاً · السؤال التالي: ' + nextQuestion + '</div>' +
      '<div class="mt-6 flex flex-wrap gap-2"><button type="button" data-resume-quiz class="accent-btn rounded-xl px-4 py-3 text-sm font-bold">' + stepLayout.button('resumeQuiz') + '</button><button type="button" data-restart-quiz class="elevated-box rounded-xl px-4 py-3 text-sm font-semibold">' + stepLayout.button('restartQuiz') + '</button><button type="button" data-resume-close class="subtle-box rounded-xl px-4 py-3 text-sm font-semibold">لاحقاً</button></div></section>';
  document.body.appendChild(overlay);
  const begin = (resumeSession) => { overlay.remove(); startRunner({ ...config, resumeSession: resumeSession || null }); };
  overlay.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target === overlay || target.closest('[data-resume-close]')) return overlay.remove();
    if (target.closest('[data-resume-quiz]')) return begin(savedProgress);
    if (target.closest('[data-restart-quiz]')) {
      clearRunnerProgress(getRunnerProgressKey(config));
      return begin(null);
    }
  });
}

function openLessonQuiz(section, lessonId) {
  const units = getSafeUnits();
  const list = section === 'quick' ? getQuickFoundationLessons() : (units[section] || []);
  const lesson = list.find(u => u.id === lessonId);
  if (!lesson || !lesson.questions || !lesson.questions.length) {
    showToast('لا توجد أسئلة متاحة لهذا الدرس.');
    return;
  }
  const config = { mode: 'lesson_quiz', section: lesson.section, sectionLabel: lesson.sectionLabel, title: lesson.title, lessonId: lesson.id, questions: lesson.questions };
  const saved = getSavedRunnerProgress(getRunnerProgressKey(config));
  if (saved && !saved.completed) showRunnerResumeDialog(config, saved);
  else startRunner(config);
}

function startMistakesReview(section, hassaniOnly = false) {
  const sourceList = state.mistakes[section] || [];
  const list = sourceList
    .filter(item => hassaniOnly === (item.sourceType === 'hassani_model'))
    .map(item => ({ ...item, mistakeBucket: section }));
  if (hassaniOnly && section !== 'hassani') {
    list.push(...(state.mistakes.hassani || []).filter(item => item.section === section).map(item => ({ ...item, mistakeBucket: 'hassani' })));
  }
  if (!list.length) {
    showToast('لا توجد أخطاء محفوظة في هذا القسم.');
    return;
  }

  const labelMap = { grammar: 'القرامر', reading: 'الريدنق', listening: 'الاستماع', hassani: 'نماذج الحساني' }, due = list.filter(mistakeIsDue);
  startRunner({
    mode: 'mistakes_review',
    section,
    sectionLabel: labelMap[section] || 'بنك الأخطاء',
    title: `مراجعة أخطاء ${labelMap[section] || ''}`,
    lessonId: null,
    questions: restoreReadingContext(due.length ? due : list).map(m => ({ ...m }))
  });
}

/* quizside:start */
/* The numbers beside an ordinary quiz, as in the simulator: where every question stands, a mark to come back to, and the result so far. */
const PRACTICE_FLAG = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V4M6 5h11l-2.500 3.500L17 12H6"/></svg>';
const PRACTICE_CHECK = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9M4 12h6M4 17h5M12.500 16l2.800 2.800L20.500 12"/></svg>';
function practiceSide() {
  return `<aside class="practice-side surface-card" aria-label="قائمة الأسئلة">
      <div class="practice-side-head"><h2>الأسئلة</h2><p id="practiceTally"></p></div>
      <div id="practiceGrid" class="practice-grid"></div>
      <div class="practice-side-acts">
        <button type="button" id="practiceFlagBtn" class="subtle-box" onclick="togglePracticeFlag()" aria-pressed="false">${PRACTICE_FLAG}<span class="long"></span><span class="short">تعليم</span></button>
        <button type="button" class="subtle-box" id="shufflePractice" onclick="shuffleRemainingPractice()"><span class="long">${stepLayout.button("shuffleQuestions")}</span><span class="short">خلط المتبقي</span></button>
        <button type="button" id="practiceCheckBtn" class="accent-btn" onclick="showPracticeResult()">${PRACTICE_CHECK}<span class="long">صحّح الأسئلة الحالية</span><span class="short">صحّح الحالية</span></button>
      </div>
    </aside>`;
}
function practiceStand(session = runnerSession) {
  const flags = new Set(session.flaggedIds || []), stand = { right: [], wrong: [], done: [], open: [], flagged: [], states: [] };
  session.questions.forEach((q, i) => {
    const chosen = session.answers[q.id], is = chosen === undefined ? 'open' : !isGradableQuizQuestion(q) ? 'done' : chosen === q.correctIndex ? 'right' : 'wrong';
    stand[is].push(i); stand.states.push(is);
    if (flags.has(q.id)) stand.flagged.push(i);
  });
  return stand;
}
function renderPracticeSide() {
  const grid = document.getElementById('practiceGrid');
  if (!grid || !runnerSession || runnerSession.mode === 'mock_quiz') return;
  const { questions, currentIndex } = runnerSession, stand = practiceStand(), flagged = new Set(stand.flagged);
  if (grid.ownQuestions !== questions) {
    grid.ownQuestions = questions;
    grid.innerHTML = questions.map((_, i) => `<button type="button" onclick="jumpPracticeQuestion(${i})">${i + 1}</button>`).join('');
  }
  const told = { right: '، إجابتك صحيحة', wrong: '، إجابتك خاطئة', done: '، أجبت عنه', open: '' };
  stand.states.forEach((is, i) => {
    const cell = grid.children[i], label = `السؤال ${i + 1}${told[is]}${flagged.has(i) ? '، للمراجعة' : ''}`;
    if (cell.dataset.is !== is) cell.dataset.is = is;
    if (cell.hasAttribute('data-flag') !== flagged.has(i)) cell.toggleAttribute('data-flag', flagged.has(i));
    if (cell.hasAttribute('aria-current') !== (i === currentIndex)) { if (i === currentIndex) cell.setAttribute('aria-current', 'true'); else cell.removeAttribute('aria-current'); }
    if (cell.getAttribute('aria-label') !== label) cell.setAttribute('aria-label', label);
  });
  const here = grid.children[currentIndex], list = grid.getBoundingClientRect(), box = here?.getBoundingClientRect();
  if (box && (box.top < list.top || box.bottom > list.bottom)) grid.scrollTop += box.top - list.top - (list.height - box.height) / 2;
  if (box && (box.left < list.left + 4 || box.right > list.right - 4)) grid.scrollLeft += box.left - list.left - (list.width - box.width) / 2;
  document.getElementById('practiceTally').textContent = `صحيحة ${stand.right.length} · خاطئة ${stand.wrong.length} · للمراجعة ${flagged.size}`;
  const on = flagged.has(currentIndex), flag = document.getElementById('practiceFlagBtn');
  flag.setAttribute('aria-pressed', String(on));
  flag.querySelector('.long').textContent = on ? 'إزالة علامة المراجعة' : 'تعليم السؤال للمراجعة';
  flag.querySelector('.short').textContent = on ? 'إزالة العلامة' : 'تعليم';
}
function jumpPracticeQuestion(index) {
  if (!runnerSession || runnerSession.mode === 'mock_quiz' || !runnerSession.questions[index] || index === runnerSession.currentIndex) return;
  runnerSession.currentIndex = index;
  persistRunnerProgress(false, true);
  saveState();
  renderRunnerQuestion();
}
function togglePracticeFlag() {
  if (!runnerSession || runnerSession.mode === 'mock_quiz') return;
  const id = runnerSession.questions[runnerSession.currentIndex].id, flags = new Set(runnerSession.flaggedIds || []);
  if (!flags.delete(id)) flags.add(id);
  runnerSession.flaggedIds = [...flags];
  persistRunnerProgress(false, true);
  saveState();
  renderPracticeSide();
}
function showPracticeResult() {
  if (!runnerSession || runnerSession.mode === 'mock_quiz' || document.querySelector('.practice-result')) return;
  const stand = practiceStand(), graded = stand.right.length + stand.wrong.length, total = runnerSession.questions.length;
  if (!graded) { showToast('حل سؤالًا واحدًا على الأقل، ثم صحّح.'); return; }
  const percent = Math.round(stand.right.length / graded * 100), box = document.createElement('dialog');
  const chips = (title, list, is) => list.length ? `<h3>${title}</h3><div class="practice-chips">${list.map(i => `<button type="button" data-jump="${i}" data-is="${is}">${i + 1}</button>`).join('')}</div>` : '';
  box.className = 'report-box practice-result'; box.dir = 'rtl'; box.setAttribute('aria-labelledby', 'practiceResultHeading');
  box.innerHTML = `<h2 id="practiceResultHeading">نتيجتك حتى الآن</h2>
    <div class="practice-score"><strong>${stand.right.length}<small> من ${graded}</small></strong><b>${percent}%</b></div>
    <div class="practice-bar" aria-hidden="true"><i data-is="right" style="flex-grow:${stand.right.length}"></i><i data-is="wrong" style="flex-grow:${stand.wrong.length}"></i><i style="flex-grow:${stand.open.length + stand.done.length}"></i></div>
    <p>${[`صحيحة ${stand.right.length}`, `خاطئة ${stand.wrong.length}`, stand.done.length ? `بلا إجابة في المصدر ${stand.done.length}` : '', `متبقية ${stand.open.length} من ${total}`].filter(Boolean).join(' · ')}</p>
    ${chips('الأسئلة الخاطئة', stand.wrong, 'wrong')}${chips('للمراجعة', stand.flagged, 'flag')}
    <div class="practice-ends">${stand.open.length ? `<button type="button" class="accent-btn" data-jump="${stand.open.find(i => i > runnerSession.currentIndex) ?? stand.open[0]}">أكمل الأسئلة المتبقية</button>` : ''}<button type="button" class="subtle-box" data-close>إغلاق</button></div>`;
  const close = then => (window.stepMelt || (change => change()))(() => { box.close(); then?.(); });
  box.addEventListener('close', () => box.remove());
  box.addEventListener('click', event => {
    const jump = event.target.closest('[data-jump]'), r = box.getBoundingClientRect();
    if (jump) close(() => jumpPracticeQuestion(Number(jump.dataset.jump)));
    else if (event.target.closest('[data-close]') || event.target === box && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) close();
  });
  document.body.append(box); box.showModal();
}
/* quizside:end */
function getStandardQuizRunnerMarkup() {
  return `<div class="practice">
    <header class="surface-card">
      <div class="practice-row"><span id="runnerSectionBadge" class="accent-badge"></span>
        <div class="practice-clock"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="13" r="8"/><path d="M12 13V8M9 2h6M12 2v3M18 7l2-2"/></svg>
        <span>الوقت المنقضي</span><strong dir="ltr" id="runnerElapsedTimer" role="timer">00:00</strong></div>
        <button type="button" id="runnerSaveExitBtn" class="elevated-box">خروج</button></div>
      <h1 id="runnerQuizTitle"></h1>
      <div class="practice-row"><b id="runnerCounterText"></b><span id="practiceAnswered"></span>
</div>
      <div class="practice-track"><div id="runnerProgressBar"></div></div>
    </header>
    <section id="readingPane" class="reading-pane surface-card" hidden></section>
    ${practiceSide()}
    <div class="reading-ask"><div class="reading-ask-scroll">
    <div id="runnerPieceTitle" class="practice-piece"></div>
    <main id="runnerQuestionStage" class="surface-card space-y-5"></main></div>
    <footer class="practice-row surface-card"><button type="button" id="runnerPrevBtn" onclick="runnerPrevQuestion()" class="elevated-box">السؤال السابق</button>
    <button type="button" id="runnerNextBtn" onclick="runnerNextQuestion()" class="accent-btn">التالي</button></footer></div>
  </div>`;
}

function ensureQuizRunnerView(forMock = false) {
  let view = document.getElementById('quizRunnerView');
  if (!view) {
    view = document.createElement('section');
    view.id = 'quizRunnerView';
    view.className = 'hidden min-h-screen px-4 py-6 sm:px-6';
    view.dataset.runnerLayout = 'standard';
    view.innerHTML = getStandardQuizRunnerMarkup();
  }
  const expectedLayout = forMock ? 'mock' : 'standard';
  if (view.dataset.runnerLayout !== expectedLayout) {
    view.innerHTML = forMock ? '' : getStandardQuizRunnerMarkup();
    view.dataset.runnerLayout = expectedLayout;
  }
  const app = document.getElementById('mainApp');
  if (app && app.contains(view)) app.parentElement.insertBefore(view, app.nextSibling);
  else if (!view.isConnected) (app?.parentElement || document.body).appendChild(view);
  if(!forMock&&!view.querySelector('.step-support'))view.insertAdjacentHTML('beforeend',stepSupport());
  return view;
}

function startRunner(config) {
  closeLessonVideo();
  // Keep the exact state from before this attempt so "exit without saving" can
  // undo answer effects that are otherwise autosaved as the quiz is answered.
  runnerExitCheckpoint={userId:currentUser?.id||null,state:structuredClone(state)};
  if (!window.stepPreview) {
    const currentState = history.state && typeof history.state === 'object' ? history.state : {};
    const currentIndex = Number.isInteger(currentState.stepIndex) ? currentState.stepIndex : 0;
    history.replaceState({ ...currentState, stepView: activeNav, stepIndex: currentIndex }, '');
    history.pushState({ ...currentState, stepView: activeNav, stepIndex: currentIndex + 1, stepRunner: true }, '');
  }
  const progressKey = getRunnerProgressKey(config);
  let runnerQuestions = Array.isArray(config.questions) ? [...config.questions] : [];
  const savedOrder = config.resumeSession && Array.isArray(config.resumeSession.questionOrder)
    ? config.resumeSession.questionOrder
    : null;
  if (savedOrder?.length) {
    const questionKey = q => `${q.modelId || ''}::${q.id}`;
    const byKey = new Map(runnerQuestions.map(q => [questionKey(q), q]));
    const restored = savedOrder.map(key => byKey.get(key)).filter(Boolean);
    const restoredKeys = new Set(restored.map(questionKey));
    if (config.mode === 'hassani_quiz' && config.quizOrder === 'shuffled-passages' && !config.resumeSession.manualShuffle) {
      const groupKey = q => q.passageBlock || `${q.modelId}::${q.passageId || q.pieceName || q.passage || q.sourcePage || q.page || q.id}`;
      const groups = new Map();
      for (const q of [...restored, ...runnerQuestions]) groups.set(groupKey(q), []);
      for (const q of runnerQuestions) groups.get(groupKey(q)).push(q);
      runnerQuestions = Array.from(groups.values()).flat();
    } else {
      runnerQuestions = [...restored, ...runnerQuestions.filter(q => !restoredKeys.has(questionKey(q)))];
    }
  }
  if (config.mode !== 'mock_quiz') {
    const current = runnerQuestions.find(q => `${q.modelId || ''}::${q.id}` === savedOrder?.[config.resumeSession.currentIndex]);
    const savedAnswers = config.resumeSession?.answers || {};
    const answered = runnerQuestions.filter(q => Object.hasOwn(savedAnswers, q.id) &&
      q.editRevision === config.resumeSession.editRevisions?.[q.id]);
    const keep = new Set(uniqueQuizQuestions([...answered, ...runnerQuestions]));
    runnerQuestions = [...new Set(runnerQuestions.filter(q => keep.has(q)))];
    if (current) {
      const position = runnerQuestions.findIndex(q => quizQuestionKey(q) === quizQuestionKey(current));
      config = { ...config, resumeSession: { ...config.resumeSession, currentIndex: Math.max(0, position) } };
    }
  }
  if (config.mode !== 'mock_quiz') runnerQuestions = runnerQuestions.map(withQuizChoices);
  const keptOrders = config.mode !== 'mock_quiz' && config.resumeSession?.choiceOrders;
  if (keptOrders) runnerQuestions = runnerQuestions.map(q => orderQuizChoices(q, keptOrders[`${q.modelId || ''}::${q.id}`]));
  const questionOrder = runnerQuestions.map(q => `${q.modelId || ''}::${q.id}`);
  if (config.resumeSession) {
    let currentIndex = Number(config.resumeSession.currentIndex) || 0;
    const answers = { ...(config.resumeSession.answers || {}) };
    if (config.mode !== 'mock_quiz') {
      const available = new Map(runnerQuestions.map(q => [q.id,q.editRevision]));
      for (const id of Object.keys(answers)) {
        if (!available.has(id) || available.get(id) !== config.resumeSession.editRevisions?.[id]) delete answers[id];
      }
    }
    if (config.mode !== 'mock_quiz') {
      for (const question of runnerQuestions) {
        if (question.sourceAnswer === undefined || !Number.isInteger(answers[question.id])) continue;
        // An attempt from before the training choices had the answer as its only choice.
        const text = config.resumeSession.selectedOptionText?.[question.id] ?? question.sourceAnswer;
        const index = text === question.sourceAnswer ? question.correctIndex : question.options.indexOf(text);
        if (index >= 0) answers[question.id] = index;
        else delete answers[question.id];
      }
    }
    if (config.mode === 'hassani_quiz') {
      for (const question of runnerQuestions) {
        if (question.sourceAnswer !== undefined) continue;
        const selected = answers[question.id];
        if (!Number.isInteger(selected)) continue;
        const oldText = config.resumeSession.selectedOptionText?.[question.id] ?? question.legacyOptions?.[selected];
        if (oldText === undefined) {
          if (question.legacyOptions || selected >= question.options.length) delete answers[question.id];
          continue;
        }
        const index = question.options.indexOf(oldText);
        if (index >= 0 && index === question.options.lastIndexOf(oldText)) answers[question.id] = index;
        else delete answers[question.id];
      }
    }
    runnerSession = {
      ...config.resumeSession,
      mode: config.mode, section: config.section, sectionLabel: config.sectionLabel, title: config.title,
      lessonId: config.lessonId || null, modelId: config.modelId || null, progressKey, questions: runnerQuestions, questionOrder,
      answers,
      flaggedIds: [...(config.resumeSession.flaggedIds || [])],
      partElapsedSeconds: Number(config.resumeSession.partElapsedSeconds) || 0,
      playedAudioKeys: [...(config.resumeSession.playedAudioKeys || [])],
      partDurations: config.partDurations || null,
      currentIndex: Math.min(Math.max(currentIndex, 0), Math.max(runnerQuestions.length - 1, 0))
    };
  } else {
    runnerSession = {
      mode: config.mode, section: config.section, sectionLabel: config.sectionLabel, title: config.title,
      lessonId: config.lessonId, questions: runnerQuestions, questionOrder, currentIndex: 0, answers: {}, finished: false,
      modelId: config.modelId || null, progressKey, flaggedIds: [], partElapsedSeconds: 0,
      partDurations: config.partDurations || null
    };
  }
  const quizView = ensureQuizRunnerView(config.mode === 'mock_quiz');
  const mainApp = document.getElementById('mainApp');
  if (mainApp) mainApp.classList.add('hidden');
  if (quizView) { quizView.classList.remove('hidden'); quizView.scrollTop = 0; }
  document.body.classList.add('quiz-running');
  startRunnerTimer(config.resumeSession && config.resumeSession.elapsedSeconds || 0);
  if (runnerSession.mode === 'mock_quiz' && runnerSession.mockReviewQueue?.length) stopRunnerTimer();
  addRunnerSaveExitButton();
  renderRunnerQuestion();
  persistRunnerProgress();
  saveState();
  if (runnerSession.mode === 'mock_quiz') showMockListeningInstructions();
  resetScrollToTop();
}

function persistRunnerProgress(completed = false, includeCloud = false) {
  if (!runnerSession) return null;
  const progressKey = runnerSession.progressKey || getRunnerProgressKey(runnerSession);
  const answers = { ...(runnerSession.answers || {}) };
  const questions = Array.isArray(runnerSession.questions) ? runnerSession.questions : [];
  const editRevisions = Object.fromEntries(questions.filter(q => q.editRevision).map(q => [q.id,q.editRevision]));
  const answeredCount = getQuizProgressAnsweredCount({ answers, editRevisions }, questions);
  const correctCount = questions.reduce((count, question) => count + (isGradableQuizQuestion(question) && answers[question.id] === question.correctIndex ? 1 : 0), 0);
  const progressMap = getRunnerProgressMap();
  const progress = {
    manualShuffle: Boolean(runnerSession.manualShuffle),
    ...(runnerSession.choiceOrders ? { choiceOrders: { ...runnerSession.choiceOrders } } : {}),
    progressKey, mode: runnerSession.mode, section: runnerSession.section, sectionLabel: runnerSession.sectionLabel,
    title: runnerSession.title, lessonId: runnerSession.lessonId || null, modelId: runnerSession.modelId || null,
    currentIndex: runnerSession.currentIndex || 0, answers, editRevisions, total: questions.length, answeredCount, correctCount,
    ...(runnerSession.mode !== 'mock_quiz' ? { selectedOptionText: Object.fromEntries(
      questions.filter(q => Number.isInteger(answers[q.id]) && (runnerSession.mode === 'hassani_quiz' || q.sourceAnswer !== undefined)).map(q => [q.id, q.options[answers[q.id]]])
    ) } : {}),
    flaggedIds: [...(runnerSession.flaggedIds || [])], partElapsedSeconds: Number(runnerSession.partElapsedSeconds) || 0,
    playedAudioKeys: [...(runnerSession.playedAudioKeys || [])],
    listeningBriefAcknowledged: Boolean(runnerSession.listeningBriefAcknowledged),
    ...(runnerSession.listeningState ? { listeningState: { ...runnerSession.listeningState } } : {}),
    ...(runnerSession.mockReviewQueue?.length ? { mockReviewQueue: [...runnerSession.mockReviewQueue], mockReviewCursor: runnerSession.mockReviewCursor || 0, mockReviewSectionEnd: runnerSession.mockReviewSectionEnd } : {}),
    questionOrder: Array.isArray(runnerSession.questionOrder) ? [...runnerSession.questionOrder] : questions.map(q => `${q.modelId || ''}::${q.id}`),
    ...(runnerSession.mode === 'mock_quiz' ? { mockQuestions: questions.map(q => ({ ...q, options: [...(q.options || [])] })) } : {}),
    elapsedSeconds: runnerElapsedSeconds, completed: Boolean(completed), savedAt: new Date().toISOString()
  };

  if (completed) delete progressMap[progressKey];
  else progressMap[progressKey] = progress;
  state.runnerProgress=progressMap;
  if(currentUser) scheduleCloudSave();
  return progress;
}
function persistReadingQuizProgress(includeCloud = false) { persistRunnerProgress(false, includeCloud); }

async function saveAndExitReadingQuiz({ fromHistory = false } = {}) {
  if (!runnerSession) return;
  persistRunnerProgress(false, true);
  saveState();
  stopRunnerTimer(); stopTrainSound();
  clearTimeout(cloudSyncTimer);
  if (currentUser) void saveProgressToCloud(state);
  if (!fromHistory && history.state?.stepRunner) {
    const currentState = history.state;
    history.replaceState({ ...currentState, stepRunner: false, stepView: activeNav }, '');
  }
  runnerSession = null;
  runnerExitCheckpoint = null;
  document.body.classList.remove('quiz-running');
  document.getElementById('quizRunnerView')?.classList.add('hidden');
  document.getElementById('mainApp')?.classList.remove('hidden');
  renderAll();
  resetScrollToTop();
  if (typeof showToast === 'function') showToast(currentUser?'تم حفظ تقدمك.':'تم حفظ تقدمك على هذا الجهاز.');
}

window.addEventListener('pagehide', () => {
  if (!runnerSession) return;
  persistRunnerProgress();
  saveState();
});

function openRunnerExitDialog() {
  if (runnerSession) void saveAndExitReadingQuiz();
}

async function exitRunnerWithoutSaving() {
  if (!runnerSession) return;
  const checkpoint = runnerExitCheckpoint;
  const activeUserId = currentUser?.id || null;
  if (!checkpoint || checkpoint.userId !== activeUserId) {
    showToast('تعذر استعادة الحالة السابقة بأمان؛ استخدم «حفظ الآن والخروج».');
    return;
  }

  stopRunnerTimer(); stopTrainSound();
  clearTimeout(cloudSyncTimer);
  state = sanitizeStateObject(checkpoint.state);
  activePlanSection = state.activePlanSection || 'grammar';
  const cloudRestored = activeUserId ? await saveProgressToCloud(state, activeUserId) : true;
  runnerSession = null;
  runnerExitCheckpoint = null;
  document.body.classList.remove('quiz-running');
  document.getElementById('quizRunnerView')?.classList.add('hidden');
  document.getElementById('mainApp')?.classList.remove('hidden');
  renderAll();
  resetScrollToTop();
  showToast(activeUserId && !cloudRestored
    ? 'استُعيدت الجلسة السابقة لكن تعذرت مزامنتها سحابيًا.'
    : 'خرجت بدون حفظ؛ تم استرجاع بياناتك كما كانت قبل بدء الكويز.');
}
function addRunnerSaveExitButton() {
  const btn = document.getElementById('runnerSaveExitBtn');
  if (!btn) return;
  btn.classList.remove('hidden');
  btn.disabled = false;
  btn.style.pointerEvents = 'auto';
  btn.textContent = runnerSession?.mode === 'mock_quiz' ? 'خروج من الاختبار المحاكي' : 'خروج';
  btn.onclick = event => {
    event?.preventDefault();
    openRunnerExitDialog();
  };
}

function getMockSectionRange(sectionKey) {
  const questions = runnerSession?.questions || [];
  const indices = questions.map((q, i) => q.examSection === sectionKey ? i : -1).filter(i => i >= 0);
  return indices.length ? { start: indices[0], end: indices.at(-1) } : null;
}

function animateStudyQuestion(stage, questionId) {
  if (stage.dataset.studyQuestion === String(questionId)) return;
  stage.dataset.studyQuestion = String(questionId);
  stage.classList.remove('question-enter');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  void stage.offsetWidth;
  stage.classList.add('question-enter');
}

function renderMockExamQuestion() {
  const quizView = document.getElementById('quizRunnerView');
  if (!quizView || !runnerSession) return;
  if (!quizView.querySelector('[data-mock-runner-layout]')) {
    quizView.innerHTML = `<div data-mock-runner-layout class="max-w-7xl mx-auto space-y-4" dir="rtl">
      <header class="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3"><div><span id="runnerSectionBadge" class="accent-badge rounded-full px-3 py-1 text-xs font-bold"></span><h1 id="runnerQuizTitle" class="mt-2 text-xl sm:text-2xl font-extrabold"></h1></div><div class="flex items-center gap-4"><div class="text-center"><div class="text-[11px]" style="color:var(--text-muted)">الوقت المتبقي للقسم</div><strong id="runnerElapsedTimer" class="font-en text-xl" style="color:var(--accent-text)">00:00</strong></div><button id="runnerSaveExitBtn" type="button" onclick="openRunnerExitDialog()" class="elevated-box rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold">خروج</button></div></div>
        <div class="flex items-center justify-between text-xs"><span id="runnerCounterText"></span><span id="mockAnswerSummary" style="color:var(--text-secondary)"></span></div><div class="h-2 rounded-full subtle-box overflow-hidden"><div id="runnerProgressBar" class="h-full rounded-full accent-btn transition-all" style="width:0%"></div></div>
      </header>
      <div class="exam-body grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_18rem] gap-4 items-start">
        <section id="examPane" class="reading-pane surface-card" hidden></section>
        <main class="exam-ask surface-card rounded-2xl p-4 sm:p-6 space-y-5"><div id="runnerPieceTitle" class="hidden"></div><div class="flex items-center justify-between gap-3"><span class="text-xs font-bold" style="color:var(--text-secondary)">رقم السؤال</span><div dir="ltr" class="flex items-center gap-1.5"><button type="button" onclick="changeMockFontSize(2)" class="subtle-box rounded-lg px-3 py-1.5 text-xs font-bold" aria-label="تكبير الخط">A+</button><button type="button" onclick="changeMockFontSize(0)" class="subtle-box rounded-lg px-3 py-1.5 text-xs font-bold" aria-label="حجم الخط الافتراضي">A</button><button type="button" onclick="changeMockFontSize(-2)" class="subtle-box rounded-lg px-3 py-1.5 text-xs font-bold" aria-label="تصغير الخط">A-</button></div></div><div id="runnerQuestionStage" class="space-y-5"></div>
          <div dir="ltr" class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t" style="border-color:var(--border-color)">
            <button dir="rtl" type="button" onclick="toggleMockQuestionFlag()" id="mockFlagBtn" class="subtle-box rounded-xl px-3 py-3 text-xs sm:text-sm font-bold">تعليم السؤال للمراجعة</button>
            <button dir="rtl" id="runnerPrevBtn" type="button" onclick="runnerPrevQuestion()" class="elevated-box rounded-xl px-3 py-3 text-xs sm:text-sm font-semibold">السابق</button>
            <button dir="rtl" id="runnerNextBtn" type="button" onclick="runnerNextQuestion()" class="accent-btn rounded-xl px-3 py-3 text-xs sm:text-sm font-bold">حفظ والتالي</button>
          </div>
        </main>
        <aside class="exam-side surface-card rounded-2xl p-4 space-y-4 lg:sticky lg:top-4">
          <div><h2 id="mockSidebarHeading" class="font-extrabold"></h2><p id="mockSidebarDescription" class="mt-1 text-xs leading-5" style="color:var(--text-secondary)"></p></div>
          <div id="mockQuestionGrid" class="grid grid-cols-5 sm:grid-cols-10 lg:grid-cols-5 gap-1.5 max-h-56 lg:max-h-[25rem] overflow-auto"></div>
        </aside>
      </div>${stepSupport()}</div>`;
  }
  const questions = runnerSession.questions;
  const isReviewing = Array.isArray(runnerSession.mockReviewQueue) && runnerSession.mockReviewQueue.length > 0;
  const idx = isReviewing ? runnerSession.mockReviewQueue[runnerSession.mockReviewCursor || 0] : runnerSession.currentIndex;
  const q = questions[idx];
  const sectionNames = { listening: 'Listening · الاستماع', reading: 'Reading · القراءة', grammar: 'Grammar · القواعد' };
  const range = getMockSectionRange(q.examSection);
  const sectionIndex = questions.slice(0, idx).filter(x => x.examSection === q.examSection).length + 1;
  const sectionTotal = questions.filter(x => x.examSection === q.examSection).length;
  const group = listeningGroup();
  const partName = group ? `الأسئلة ${sectionIndex - (idx - group.start)}–${sectionIndex + group.end - idx} من ${sectionTotal}` : `السؤال ${sectionIndex} من ${sectionTotal}`;
  const title = document.getElementById('runnerQuizTitle');
  const badge = document.getElementById('runnerSectionBadge');
  if (title) title.textContent = 'الاختبار المحاكي';
  if (badge) badge.textContent = `${sectionNames[q.examSection]} — ${partName}`;
  const counter = document.getElementById('runnerCounterText');
  if (counter) counter.textContent = group ? `المقطع ${group.number} من ${group.total} · ${partName}` : `${sectionIndex} من ${sectionTotal} سؤالاً في القسم · السؤال ${idx + 1} من ${questions.length}`;
  const answered = Object.keys(runnerSession.answers || {}).length;
  const flags = new Set(runnerSession.flaggedIds || []);
  const summary = document.getElementById('mockAnswerSummary');
  if (summary) summary.textContent = `تمت الإجابة ${answered} · للمراجعة ${flags.size} · غير محلول ${questions.length - answered}`;
  const bar = document.getElementById('runnerProgressBar');
  if (bar) bar.style.width = `${Math.round(((idx + 1) / questions.length) * 100)}%`;
  renderMockExamClock();
  const stage = document.getElementById('runnerQuestionStage');
  const chosen = runnerSession.answers[q.id];
  animateStudyQuestion(stage, q.id);
  const audioKey = String(q.passageId || q.pieceName || q.audio || q.id);
  runnerSession.playedAudioKeys = runnerSession.playedAudioKeys || [];
  const examBody = quizView.querySelector('.exam-body'), examPane = document.getElementById('examPane'), beside = placePassagePane(examBody, examPane, q);
  examBody.toggleAttribute('data-listening', Boolean(group));
  const shouldPlayAudio = !group && Boolean(q.audio) && !runnerSession.playedAudioKeys.includes(audioKey);
  if (group) showListeningScreen(examBody, examPane, stage, group);
  else stage.innerHTML = `
    ${q.pieceName && !beside ? `<h3 class="accent-badge inline-flex rounded-xl px-3 py-2 text-sm font-bold" dir="auto">${escapeHtml(q.pieceName)}</h3>` : ''}
    ${beside ? '' : q.passage?.trim() ? `<div class="subtle-box rounded-xl p-4 text-sm leading-7 font-en whitespace-pre-line" dir="ltr">${escapeHtml(q.passage)}</div>` : renderPassageScan(q)}
    ${shouldPlayAudio ? `<audio data-mock-audio="${escapeHtml(audioKey)}" src="${escapeHtml(resolvePlatformAssetUrl(q.audio))}" autoplay preload="auto" class="hidden"></audio>` : ''}
    <h2 class="font-en font-bold leading-relaxed" style="font-size:${runnerSession.mockFontSize || 18}px" dir="ltr">${renderPromptWithLines(q)}</h2>
    ${q.image && !beside ? `<figure class="quiz-reference-figure"><img tabindex="0" role="button" src="${escapeHtml(resolvePlatformAssetUrl(q.image))}" alt="${escapeHtml(q.imageAlt || 'صورة توضيحية للسؤال')}" loading="eager"></figure>` : ''}
    <div class="space-y-2.5">${q.options.map((option, optionIndex) => {
      const style = optionIndex === chosen ? 'mock-selected' : 'subtle-box';
      return `<button type="button" aria-pressed="${optionIndex === chosen}" onclick="selectRunnerOption(${optionIndex})" style="font-size:${Math.max(14, (runnerSession.mockFontSize || 18) - 2)}px" class="${style} w-full rounded-xl p-3.5 sm:p-4 text-right font-en flex items-center justify-between gap-3 transition cursor-pointer"><span>${escapeHtml(option)}</span><span class="text-xs font-bold">${['A','B','C','D'][optionIndex] || optionIndex + 1}</span></button>`;
    }).join('')}</div>
    ${stepReportButton(q,idx,runnerSession)}`;
  stage.classList.toggle('mock-flagged-question', flags.has(q.id));
  if (shouldPlayAudio) {
    runnerSession.playedAudioKeys.push(audioKey);
    persistRunnerProgress();
  }
  const grid = document.getElementById('mockQuestionGrid');
  if (grid) grid.innerHTML = questions.map((question, questionIndex) => {
    const done = runnerSession.answers[question.id] !== undefined;
    const flagged = flags.has(question.id);
    const isCurrent = !group && questionIndex === idx;
    const outsideReviewQueue = isReviewing && !runnerSession.mockReviewQueue.includes(questionIndex);
    const isOutsideCurrentPart = !isReviewing && question.examSection !== q.examSection;
    const isLockedPrevious = !isReviewing && q.examSection === 'listening' && (group ? questionIndex < group.start || questionIndex > group.end : questionIndex < idx);
    const cls = isCurrent ? 'accent-btn' : flagged ? 'bg-amber-300/25 border-amber-300/70 text-amber-200' : done ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200' : 'subtle-box';
    return `<button type="button" ${(isLockedPrevious || outsideReviewQueue || isOutsideCurrentPart) ? 'disabled' : `onclick="jumpMockQuestion(${questionIndex})"`} aria-label="السؤال ${questionIndex + 1}${flagged ? ' للمراجعة' : ''}" class="${cls} border rounded-lg min-h-9 text-[11px] font-bold disabled:opacity-35">${questionIndex + 1}</button>`;
  }).join('');
  const here = grid?.children[idx];   // the current number stays in sight in its own list
  if (here) {
    const list = grid.getBoundingClientRect(), box = here.getBoundingClientRect();
    if (box.top < list.top || box.bottom > list.bottom) grid.scrollTop += box.top - list.top - (list.height - box.height) / 2;
    if (box.left < list.left + 4 || box.right > list.right - 4) grid.scrollLeft += box.left - list.left - (list.width - box.width) / 2;
  }
  showFromStart(quizView, q);
  const head = document.getElementById('mockSidebarHeading');
  const desc = document.getElementById('mockSidebarDescription');
  if (head) head.textContent = `${sectionNames[q.examSection]} — ${sectionIndex}/${sectionTotal}`;
  if (desc) desc.textContent = partName;
  const prev = document.getElementById('runnerPrevBtn');
  if (prev) prev.disabled = isReviewing ? (runnerSession.mockReviewCursor || 0) <= 0 : (q.examSection === 'listening' || idx <= (range?.start ?? 0));
  const next = document.getElementById('runnerNextBtn');
  if (next) next.textContent = group ? 'التالي' : idx === questions.length - 1 ? 'إنهاء الاختبار' : 'حفظ والتالي';
  if (next && !group) next.disabled = false;
  const flagBtn = document.getElementById('mockFlagBtn');
  if (flagBtn) {
    if (beside) examBody.querySelector('.exam-side').append(flagBtn); else prev.parentElement.prepend(flagBtn);
    flagBtn.hidden = q.examSection === 'listening';
    flagBtn.textContent = flags.has(q.id) ? 'إزالة علامة المراجعة' : 'تعليم السؤال للمراجعة';
    flagBtn.classList.toggle('bg-amber-300/20', flags.has(q.id));
    flagBtn.classList.toggle('border-amber-300/60', flags.has(q.id));
  }
}

function getMockSectionInstructions() {
  const q = runnerSession?.questions?.[runnerSession.currentIndex];
  if (!q) return '';
  if (q.examSection === 'listening') return 'الاستماع: لا يمكن الرجوع للأسئلة السابقة بعد الانتقال. يبدأ المقطع تلقائياً مرة واحدة؛ ركّز من بدايته.';
  if (q.examSection === 'reading') return 'القراءة: أجب عن أسئلة القطعة ضمن الوقت المحدد، ويمكنك التنقل داخل القسم ومراجعة الأسئلة قبل الانتقال.';
  return 'القواعد: أجب عن كل سؤال ضمن الوقت المحدد، ويمكنك التنقل داخل القسم ومراجعة الأسئلة قبل الانتقال.';
}

function changeMockFontSize(change) {
  if (!runnerSession || runnerSession.mode !== 'mock_quiz') return;
  const size = Number(change) === 0 ? 18 : (Number(runnerSession.mockFontSize) || 18) + Number(change || 0);
  runnerSession.mockFontSize = Math.max(14, Math.min(26, size));
  renderRunnerQuestion();
}

function jumpMockQuestion(index) {
  if (!runnerSession || runnerSession.mode !== 'mock_quiz') return;
  const target = runnerSession.questions[index];
  const current = runnerSession.questions[runnerSession.currentIndex];
  if (!target) return;
  if (runnerSession.mockReviewQueue?.length) {
    if (!runnerSession.mockReviewQueue.includes(index)) return;
    runnerSession.mockReviewCursor = runnerSession.mockReviewQueue.indexOf(index);
    renderRunnerQuestion();
    return;
  }
  if (target.examSection !== current.examSection) return;
  if (current.audio && current.examSection === 'listening') { document.querySelector(`[data-listen-question="${index}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (current.examSection === 'listening' && index < runnerSession.currentIndex) return;
  runnerSession.currentIndex = index;
  persistRunnerProgress(false, true);
  saveState();
  renderRunnerQuestion();
}

function toggleMockQuestionFlag() {
  if (!runnerSession || runnerSession.mode !== 'mock_quiz') return;
  const displayIndex = runnerSession.mockReviewQueue?.length ? runnerSession.mockReviewQueue[runnerSession.mockReviewCursor || 0] : runnerSession.currentIndex;
  const question = runnerSession.questions[displayIndex];
  if (!question || question.examSection === 'listening') return;
  const id = question.id;
  const flags = new Set(runnerSession.flaggedIds || []);
  flags.has(id) ? flags.delete(id) : flags.add(id);
  runnerSession.flaggedIds = [...flags];
  persistRunnerProgress(false, true);
  saveState();
  renderRunnerQuestion();
}

// The clock goes on while the student looks over the section, and at its end the section is closed: nothing in it can be changed any more.
const mockTimeIsUp = () => runnerSession?.mode === 'mock_quiz' && (Number(runnerSession.partElapsedSeconds) || 0) >= getMockPartDurationSeconds(runnerSession.questions[runnerSession.currentIndex]);
function showMockSectionCompletionDialog() {
  if (!runnerSession || runnerSession.mode !== 'mock_quiz') return;
  const q = runnerSession.questions[runnerSession.currentIndex], timeUp = mockTimeIsUp();
  const canReview = q.examSection !== 'listening' && !timeUp;
  if (!canReview) stopRunnerTimer();
  if (timeUp) {
    stopListening();
    document.getElementById('mockSectionReviewDialog')?.remove();
    runnerSession.mockReviewQueue = null;
    runnerSession.mockReviewCursor = 0;
    persistRunnerProgress(false, true);
  }
  const range = getMockSectionRange(q.examSection);
  const sectionQuestions = runnerSession.questions.map((item, index) => ({ item, index })).filter(row => row.item.examSection === q.examSection);
  const unanswered = sectionQuestions.filter(row => runnerSession.answers[row.item.id] === undefined);
  const flagged = sectionQuestions.filter(row => (runnerSession.flaggedIds || []).includes(row.item.id));
  const sectionNames = { listening: 'الاستماع', reading: 'القراءة', grammar: 'القواعد' };
  const hasNext = Boolean(runnerSession.questions[range?.end + 1]);
  if (document.getElementById('mockSectionReviewDialog')) return;
  const overlay = document.createElement('div');
  overlay.id = 'mockSectionReviewDialog';
  overlay.className = 'fixed inset-0 z-[1200] flex items-center justify-center p-4';
  overlay.style.cssText = 'background:rgba(3,7,18,.78);backdrop-filter:blur(7px)';
  overlay.innerHTML = `<section role="dialog" aria-modal="true" dir="rtl" class="surface-card w-full max-w-xl rounded-3xl p-5 sm:p-7 space-y-4 shadow-2xl border" style="border-color:var(--border-color)">
    <span class="accent-badge rounded-full px-3 py-1 text-xs font-bold">${timeUp ? 'انتهى وقت القسم' : `اكتمل قسم ${sectionNames[q.examSection]}`}</span>
      ${timeUp ? `<h2 class="text-xl font-extrabold">انتهى وقت قسم ${sectionNames[q.examSection]}</h2><p class="text-sm leading-7" style="color:var(--text-secondary)">حُفظت إجاباتك كما هي، ولا يمكن تعديلها الآن. تراجعها مع التصحيح بعد نهاية الاختبار.</p>` : ''}
    ${canReview ? `<h2 class="text-xl font-extrabold">راجع إجاباتك قبل الانتقال</h2>
    <p class="text-sm leading-7" style="color:var(--text-secondary)">بعد الانتقال إلى ${hasNext ? 'القسم التالي' : 'إنهاء الاختبار'} لن تتمكن من العودة إلى قسم ${sectionNames[q.examSection]}.</p>` : ''}
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      ${canReview ? `<button type="button" data-mock-review="unanswered" class="subtle-box rounded-xl p-3 text-sm font-bold" ${unanswered.length ? '' : 'disabled'}>مراجعة الأسئلة غير المحلولة (${unanswered.length})</button>
      <button type="button" data-mock-review="flagged" class="subtle-box rounded-xl p-3 text-sm font-bold" ${flagged.length ? '' : 'disabled'}>مراجعة الأسئلة المعلّمة (${flagged.length})</button>
      <button type="button" data-mock-review="all" class="subtle-box rounded-xl p-3 text-sm font-bold">مراجعة جميع الأسئلة (${sectionQuestions.length})</button>` : ''}
      <button type="button" data-mock-continue class="accent-btn rounded-xl p-3 text-sm font-bold">${hasNext ? 'الانتقال إلى القسم التالي' : 'إنهاء الاختبار'}</button>
    </div>
  </section>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button) return;
    if (button.hasAttribute('data-mock-continue')) {
      overlay.remove();
      runnerSession.mockReviewQueue = null;
      runnerSession.mockReviewCursor = 0;
      if (!hasNext) return finishRunnerQuiz();
      runnerSession.currentIndex = range.end + 1;
      runnerSession.partElapsedSeconds = 0;
      persistRunnerProgress(false, true);
      saveState();
      startRunnerTimer(runnerElapsedSeconds);
      renderRunnerQuestion();
      return;
    }
    const kind = button.dataset.mockReview;
    if (!canReview || !kind) return;
    const queue = kind === 'all' ? sectionQuestions : kind === 'unanswered' ? unanswered : flagged;
    if (!queue.length) return;
    runnerSession.mockReviewQueue = queue.map(row => row.index);
    runnerSession.mockReviewCursor = 0;
    runnerSession.mockReviewSectionEnd = range.end;
    overlay.remove();
    persistRunnerProgress(false, true);
    renderRunnerQuestion();
  });
}

function advanceMockExamPart(timedOut = false) {
  if (!runnerSession || runnerSession.mode !== 'mock_quiz') return;
  const current = runnerSession.questions[runnerSession.currentIndex];
  let nextIndex = runnerSession.currentIndex + 1;
  if (timedOut) {
    return showMockSectionCompletionDialog();
  }
  const next = runnerSession.questions[nextIndex];
  if (!next || next.examSection !== current.examSection) return showMockSectionCompletionDialog();
  runnerSession.currentIndex = nextIndex;
  persistRunnerProgress(false, true);
  saveState();
  renderRunnerQuestion();
}

/* split:start */
/* A reading question stands beside its passage: the passage on the left with the numbers and the review mark under it, the question on the right.
   On a phone the passage stays in sight at the top while the question moves under it. */
const isReadingQuestion = q => (q?.examSection || q?.section) === 'reading';

// Wherever a reading question asks what a word refers to, that word stands in quotation marks.
function quotedReference(prompt) {
  const text = String(prompt || '');
  if (!/\brefer(?:s|ring)?\b|\bpronouns?\b/i.test(text)) return text;
  const set = words => `“${words.trim()}”`, tidy = out => out.replace(/([.…])\s*["”]\s*$/, '$1').replace(/”(?=[A-Za-z])/g, '” ').replace(/([a-z])“/g, '$1 “').replace(/\s+([?:])/g, '$1');
  const quoted = /(?:''|["“”‘’]|(?<![A-Za-z])')\s*([A-Za-z][A-Za-z ]*?)\s*(?:''|["“”‘’]|'(?![A-Za-z]))/;
  if (quoted.test(text)) return tidy(text.replace(quoted, (all, words) => set(words)));
  const named = /\b((?:pronouns?|words?)\s+)(?:\(\s*([A-Za-z][A-Za-z ]*?)\s*\)|(?!refers?\b)([A-Za-z][A-Za-z ]*?))(?=\s+(?:in|refers?|from|throughout)\b)/i;
  if (named.test(text)) return tidy(text.replace(named, (all, lead, held, bare) => lead + set(held || bare)));
  return tidy(text.replace(/^\s*(?!(?:what|which|why|who|the (?:word|pronoun))\b)([A-Za-z][A-Za-z ]*?)\s*(?:''|["“”])?(?=\s+(?:of the passage\s+)?refers?\b)/i, (all, words) => set(words)));
}

// A passage goes by its English name. One that has none, or whose only English word is the word it asks about, goes without a name.
const PASSAGE_NAMES = { 'Compulsive Disorder - Obsessive': 'Obsessive-Compulsive Disorder', 'Exploring the Human Bod y': 'Exploring the Human Body', 'innovation engineering': 'Engineering Innovation', 'The fire': 'The Fire', 'cape': '' };
function englishPassageName(name) {
  const text = String(name || '');
  if (/^(?:مفردات|مرجع|استخدام كلمة)/.test(text)) return '';
  const runs = text.replace(/[\u0600-\u06ff]+/g, '|').split(/[|·()]/).map(run => run.replace(/^[\s:;,.،–-]+|[\s:;,،–-]+$/g, '')).filter(run => /[A-Za-z]{2}/.test(run));
  const longest = runs.sort((a, b) => b.length - a.length)[0] || '', known = PASSAGE_NAMES[longest] ?? longest;
  const tidy = known.replace(/^(?:Passage\s+)?[AB]\b:?\s+(?=[A-Z])/, '').replace(/\b(Non|Pre|roller|Company) - /i, '$1-');
  return tidy && tidy[0].toUpperCase() + tidy.slice(1);
}

// Some passages are missing or cut short in the models but stand whole in their PDF.
let restoredPassages = null;
function restoredPassage(q) {
  restoredPassages ||= new Map(Object.entries(READING_RESTORED).flatMap(([key, ids]) => ids.map(id => ['pdf-reading-' + id, READING_RESTORED_TEXTS[key]])));
  return [q.ref, q.originalQuestionId, q.id].map(id => restoredPassages.get(String(id || '').split(':').pop())).find(Boolean);
}
// With no text to show, a passage that has only an Arabic name goes by it. A label of a lone question is not a name.
const arabicPassageName = name => /^(?:مفردات|مرجع|استخدام كلمة|أسئلة قراءة|فهرس|محفوظات|مرادفات|قطعة من النموذج)/.test(String(name || '').trim()) ? '' : String(name || '').trim();
function passagePaneOf(q) {
  const scan = q.passage?.trim() ? '' : renderPassageScan(q), whole = scan ? null : restoredPassage(q);
  const name = englishPassageName(whole?.title || q.pieceName), image = q.image || '', text = whole?.text || (q.passage?.trim() ? q.passage : '');
  const figure = image ? `<figure class="quiz-reference-figure"><img tabindex="0" role="button" src="${escapeHtml(resolvePlatformAssetUrl(image))}" alt="${escapeHtml(q.imageAlt || 'شكل توضيحي مرتبط بالسؤال')}" decoding="async">${q.imagePage || q.page ? `<figcaption>من ملف النموذج — صفحة ${escapeHtml(q.imagePage || q.page)}</figcaption>` : ''}</figure>` : '';
  const body = figure + (q.passageIntro?.trim() ? `<p class="reading-intro" dir="auto">${escapeHtml(q.passageIntro)}</p>` : '') + (text ? `<div class="reading-words font-en" dir="auto">${escapeHtml(text)}</div>` : scan);
  return body ? { key: [questionPiece(q), image, text.length].join('|'), name, body }
    : { key: 'none|' + q.id, name, body: `<p class="reading-none">لا يوجد نص هذه القطعة حتى الآن</p>`, name: name || arabicPassageName(q.pieceName), missing: true };
}
function placePassagePane(root, pane, q) {
  const on = isReadingQuestion(q);
  root.toggleAttribute('data-split', on);
  pane.hidden = !on;
  if (!on) { pane.dataset.piece = ''; return false; }
  const { key, name, body, missing } = passagePaneOf(q);
  const title = name || (missing ? 'لا يوجد اسم للقطعة' : '');
  if (pane.dataset.piece === key) return true;
  pane.dataset.piece = key;
  pane.classList.remove('is-tall');
  pane.innerHTML = `<div class="reading-head${title ? '' : ' is-bare'}"><h2 ${/[\u0600-\u06ff]/.test(title) ? 'dir="rtl" style="text-align:right"' : 'dir="ltr"'}>${escapeHtml(title)}</h2>${missing ? '' : '<button type="button" class="reading-grow" onclick="growPassagePane(this)" aria-expanded="false">تكبير القطعة</button>'}</div>
    <div class="reading-text" tabindex="0" role="region" aria-label="نص القطعة">${body}</div>`;
  pane.querySelectorAll('.quiz-reference-figure img').forEach(img => img.addEventListener('error', () => { img.closest('figure').classList.add('quiz-reference-figure--missing'); img.remove(); }, { once: true }));
  return true;
}
function growPassagePane(button) {
  const tall = button.closest('.reading-pane').classList.toggle('is-tall');
  button.setAttribute('aria-expanded', String(tall));
  button.textContent = tall ? 'تصغير القطعة' : 'تكبير القطعة';
}
// Where the question scrolls by itself, a new one starts from its first line and the passage does not move.
function settleSplit(view, q) {
  const root = view.querySelector('[data-split]'), box = root?.querySelector('.reading-ask-scroll,.exam-ask>#runnerQuestionStage');
  if (!box || getComputedStyle(box).overflowY !== 'auto') return false;
  if (view.dataset.shown !== String(q.id)) box.scrollTop = 0;
  view.dataset.piece = questionPiece(q); view.dataset.shown = q.id;
  return true;
}

/* The listening part of the simulator. Every recording has its own screen with all of its questions: fifteen seconds for each question to read them,
   then the recording starts by itself, once. It cannot be stopped, moved or heard again, and the way on opens when it ends. */
const LISTEN_READ_SECONDS = 15;
const LISTEN_SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let examSound = null, listeningRun = null, listeningAsked = '';
// One player serves the whole exam: a phone lets sound start by itself only on a player that a press has started before.
function readyExamSound() {
  if (examSound) return examSound;
  examSound = new Audio(LISTEN_SILENCE);
  examSound.play().catch(() => {});
  examSound.addEventListener('timeupdate', () => { const at = runnerSession?.listeningState; if (listeningRun && at?.phase === 'play' && examSound.currentTime > at.at) at.at = examSound.currentTime; });
  examSound.addEventListener('ended', () => { if (listeningRun && runnerSession?.listeningState?.phase === 'play') turnListening('done'); });
  examSound.addEventListener('error', () => { if (listeningRun && runnerSession?.listeningState && runnerSession.listeningState.phase !== 'done') listeningRun.failed = true, paintListening(); });
  // Headphones and the keyboard have pause keys of their own.
  examSound.addEventListener('pause', () => { if (listeningRun && !examSound.ended && runnerSession?.listeningState?.phase === 'play' && !listeningRun.failed) setTimeout(playListening, 0); });
  if ('mediaSession' in navigator) for (const key of ['play', 'pause', 'stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']) try { navigator.mediaSession.setActionHandler(key, () => {}); } catch { /* this browser has no such key */ }
  return examSound;
}
function listeningGroup(session = runnerSession) {
  const q = session?.mode === 'mock_quiz' && session.questions[session.currentIndex];
  if (!q || q.examSection !== 'listening' || !q.audio) return null;
  let start = session.currentIndex, end = start;
  while (session.questions[start - 1]?.passageId === q.passageId) start--;
  while (session.questions[end + 1]?.passageId === q.passageId) end++;
  const talks = [...new Set(session.questions.filter(x => x.examSection === 'listening').map(x => x.passageId))];
  return { key: q.passageId, audio: q.audio, start, end, items: session.questions.slice(start, end + 1), number: talks.indexOf(q.passageId) + 1, total: talks.length, source: q.source };
}
function stopListening() {
  if (!listeningRun) return;
  clearInterval(listeningRun.timer);
  listeningRun = null;
  examSound?.pause();
}
function turnListening(phase) {
  runnerSession.listeningState.phase = phase;
  persistRunnerProgress(false, true);
  saveState();
  paintListening();
}
function playListening() {
  const at = runnerSession?.listeningState;
  if (!listeningRun || at?.phase !== 'play') return;
  if (Math.abs(examSound.currentTime - at.at) > .6) examSound.currentTime = at.at;
  examSound.play().then(() => { if (listeningRun) { listeningRun.blocked = listeningRun.failed = false; paintListening(); } })
    .catch(error => { if (listeningRun && error?.name === 'NotAllowedError') { listeningRun.blocked = true; paintListening(); } });
}
function retryListening() {
  if (!listeningRun) return;
  listeningRun.blocked = listeningRun.failed = false;
  if (examSound.error) { examSound.src = listeningRun.url; examSound.load(); }
  paintListening();
  playListening();
}
function runListening(group) {
  const session = runnerSession;
  if (listeningRun?.session === session && listeningRun.key === group.key) { paintListening(); return; }
  stopListening();
  if (session.listeningState?.key !== group.key) session.listeningState = { key: group.key, phase: 'read', left: LISTEN_READ_SECONDS * group.items.length, at: 0 };
  const sound = readyExamSound(), url = resolvePlatformAssetUrl(group.audio);
  sound.src = url; sound.preload = 'auto'; sound.load();
  listeningRun = { key: group.key, session, url, last: performance.now(), group };
  listeningRun.timer = setInterval(() => {
    const at = runnerSession?.listeningState, view = document.getElementById('quizRunnerView');
    if (runnerSession !== session || at?.key !== group.key || view.classList.contains('hidden') || document.getElementById('mockSectionReviewDialog')) { stopListening(); return; }
    const now = performance.now(), passed = (now - listeningRun.last) / 1000;
    listeningRun.last = now;
    if (at.phase !== 'read') { if (at.phase === 'play') paintListening(); return; }
    at.left = Math.max(0, at.left - passed);
    if (at.left) paintListening(); else { turnListening('play'); playListening(); }
  }, 200);
  if (session.listeningState.phase === 'play') playListening();
  paintListening();
}
const LISTEN_STEPS = [['read', 'اقرأ الأسئلة'], ['play', 'استمع'], ['done', 'أكمل إجاباتك']];
function listeningPane(group) {
  return `<div class="listen" data-listen>
    <div class="listen-head"><h2>المقطع ${group.number} من ${group.total}</h2><span>${arabicCount(group.items.length, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا')}</span></div>
    <ol class="listen-steps">${LISTEN_STEPS.map(([id, name]) => `<li data-step="${id}">${name}</li>`).join('')}</ol>
    <div class="listen-face"><div class="listen-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><strong id="listenClock" dir="ltr"></strong></div>
    <p id="listenTold" role="status"></p>
    <div class="listen-track" aria-hidden="true"><i id="listenBar"></i></div>
    <button type="button" id="listenRetry" class="accent-btn" onclick="retryListening()" hidden></button>
  </div>`;
}
function paintListening() {
  const at = runnerSession?.listeningState, box = document.querySelector('[data-listen]');
  if (!at || !box || !listeningRun) return;
  const { group, blocked, failed } = listeningRun, whole = LISTEN_READ_SECONDS * group.items.length, long = Number(group.items[0].seconds) || examSound.duration || 1, left = Math.max(0, long - at.at);
  const phase = failed ? 'failed' : blocked ? 'blocked' : at.phase, put = (id, text) => { const e = document.getElementById(id); if (e.textContent !== text) e.textContent = text; };
  if (box.dataset.phase !== phase) {
    box.dataset.phase = phase;
    const order = LISTEN_STEPS.findIndex(([id]) => id === at.phase);
    box.querySelectorAll('[data-step]').forEach((step, i) => { step.dataset.is = i < order ? 'past' : i === order ? 'now' : ''; if (i === order) step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current'); });
    put('listenTold', { read: 'اقرأ الأسئلة وخياراتها الآن. يبدأ المقطع وحده عند انتهاء العدّ.', play: 'المقطع يعمل الآن مرة واحدة فقط. اختر إجاباتك وأنت تسمع.', done: 'انتهى المقطع. أكمل إجاباتك، ثم اضغط «التالي». لا يمكنك الرجوع بعدها.',
      blocked: 'منع متصفحك تشغيل الصوت وحده. اضغط الزر ليبدأ المقطع.', failed: 'تعذّر تحميل المقطع. تحقق من اتصالك ثم أعد المحاولة، أو أجب وانتقل.' }[phase]);
    const retry = document.getElementById('listenRetry');
    retry.hidden = !blocked && !failed; retry.textContent = failed ? 'إعادة المحاولة' : 'تشغيل المقطع';
    const next = document.getElementById('runnerNextBtn');
    if (next) next.disabled = !(at.phase === 'done' || failed);
  }
  put('listenClock', at.phase === 'done' ? '✓' : formatElapsedClock(Math.ceil(at.phase === 'read' ? at.left : left)));
  document.getElementById('listenBar').style.width = (at.phase === 'done' ? 100 : at.phase === 'read' ? 100 * (1 - at.left / whole) : Math.min(100, 100 * at.at / long)).toFixed(1) + '%';
}
function renderListeningScreen(stage, group) {
  const size = runnerSession.mockFontSize || 18;
  stage.innerHTML = group.items.map((q, k) => {
    const index = group.start + k, chosen = runnerSession.answers[q.id];
    return `<section class="listen-q" data-listen-question="${index}">
      <h3 class="font-en" dir="ltr" style="font-size:${size}px"><b>${index + 1}</b>${escapeHtml(q.prompt)}</h3>
      <div class="space-y-2.5">${q.options.map((option, i) => `<button type="button" aria-pressed="${i === chosen}" onclick="selectListeningAnswer(${index},${i})" style="font-size:${Math.max(14, size - 2)}px" class="${i === chosen ? 'mock-selected' : 'subtle-box'} w-full rounded-xl p-3.5 text-right font-en flex items-center justify-between gap-3 cursor-pointer"><span>${escapeHtml(option)}</span><span class="text-xs font-bold">${'ABCD'[i]}</span></button>`).join('')}</div>
      ${stepReportButton(q, index, runnerSession)}</section>`;
  }).join('');
}
function showListeningScreen(body, pane, stage, group) {
  body.setAttribute('data-split', '');
  pane.hidden = false;
  // An attempt that was already past the first question has no instructions to wait for.
  if (!runnerSession.listeningBriefAcknowledged && runnerSession.currentIndex === 0) {
    pane.dataset.piece = 'wait';
    pane.innerHTML = '<div class="listen-wait">يبدأ القسم بعد قراءة التعليمات.</div>';
    stage.innerHTML = '<div class="listen-wait">تظهر الأسئلة هنا عند بدء القسم.</div>';
    const next = document.getElementById('runnerNextBtn');
    if (next) next.disabled = true;
    return;
  }
  if (pane.dataset.piece !== group.key) { pane.dataset.piece = group.key; pane.innerHTML = listeningPane(group); stage.scrollTop = 0; }
  renderListeningScreen(stage, group);
  runListening(group);
}
function selectListeningAnswer(index, option) {
  const group = listeningGroup(), q = runnerSession?.questions[index];
  if (!group || index < group.start || index > group.end || !q.options[option]) return;
  if (mockTimeIsUp()) { showMockSectionCompletionDialog(); return; }
  runnerSession.answers[q.id] = option;
  persistRunnerProgress(false, true);
  saveState();
  document.querySelectorAll(`[data-listen-question="${index}"] button[aria-pressed]`).forEach((button, i) => {
    button.classList.toggle('mock-selected', i === option);
    button.classList.toggle('subtle-box', i !== option);
    button.setAttribute('aria-pressed', String(i === option));
  });
  const cell = document.getElementById('mockQuestionGrid')?.children[index];
  if (cell) { cell.classList.remove('subtle-box'); cell.classList.add('bg-emerald-500/15', 'border-emerald-400/40', 'text-emerald-200'); }
  const answered = Object.keys(runnerSession.answers).length, summary = document.getElementById('mockAnswerSummary');
  if (summary) summary.textContent = `تمت الإجابة ${answered} · للمراجعة ${(runnerSession.flaggedIds || []).length} · غير محلول ${runnerSession.questions.length - answered}`;
}
// On to the next recording: not before this one has ended, and with one warning if a question was left without an answer.
function leaveListening() {
  const group = listeningGroup();
  if (!group) return true;
  if (runnerSession.listeningState?.phase !== 'done' && !listeningRun?.failed) return false;
  const open = group.items.filter(q => runnerSession.answers[q.id] === undefined).length;
  if (open && listeningAsked !== group.key) {
    listeningAsked = group.key;
    showToast(`${open > 2 ? 'بقيت ' : ''}${arabicCount(open, 'بقي سؤال واحد', 'بقي سؤالان', 'أسئلة', 'سؤالًا')} بلا إجابة. اضغط «التالي» مرة ثانية للانتقال.`);
    return false;
  }
  stopListening();
  runnerSession.currentIndex = group.end;
  return true;
}
/* split:end */
function renderPassageScan(q) {
  if (q.passage?.trim()) return "";
  if (!/^assets\/frequent\/reading-\d+\.png$/.test(q.passageImage || '')) return '';
  const url = escapeHtml(resolvePlatformAssetUrl(q.passageImage));
  return `<details class="practice-scan" open>
    <summary>نص القطعة من الملف</summary>
    <a href="${url}" target="_blank" rel="noopener" aria-label="تكبير نص القطعة"><img src="${url}" alt="${escapeHtml(q.pieceName || 'نص القطعة')}"></a>
  </details>`;
}

// What the student scrolls through: a passage or a piece shared by several questions, otherwise the question itself.
function questionPiece(q) {
  return String(q.passageId || q.pieceName || q.passage || q.passageImage || q.id);
}
// A new passage is seen from its first line, any other question from its own text. If that is in sight already, the page does not move.
function showFromStart(view, q) {
  if (settleSplit(view, q)) return;
  const piece = questionPiece(q), fresh = view.dataset.piece !== piece, turned = view.dataset.shown !== String(q.id);
  view.dataset.piece = piece;
  view.dataset.shown = q.id;
  if (!turned || !view.scrollTop) return;
  const stage = document.getElementById('runnerQuestionStage'), title = document.getElementById('runnerPieceTitle');
  const start = fresh && piece !== String(q.id) ? (title?.offsetHeight ? title : stage) : stage.querySelector('.study-question-text,h2') || stage;
  const hidden = Math.max(0, view.querySelector('header').getBoundingClientRect().bottom, view.querySelector('.reading-pane:not([hidden])')?.getBoundingClientRect().bottom || 0) + 12 - start.getBoundingClientRect().top;
  if (hidden > 0) view.scrollTop = fresh ? 0 : view.scrollTop - hidden;
}

function renderRunnerQuestion() {
  if (!runnerSession) return;
  if (runnerSession.mode === 'mock_quiz') {
    renderMockExamQuestion();
    return;
  }
  const { questions, currentIndex, sectionLabel, title } = runnerSession;
  const q = questions[currentIndex];
  const total = questions.length;
  const isMockQuiz = runnerSession.mode === 'mock_quiz';
  const pieceName = isMockQuiz && /(?:قطعة\s+من\s+النموذج|\bmodel\s*\d+|نموذج\s*\d+)/i.test(String(q.pieceName || ''))
    ? ''
    : isReadingQuestion(q) ? englishPassageName(q.pieceName) : q.pieceName;
  const chosenIndex = runnerSession.answers[q.id];
  const hasAnswered = chosenIndex !== undefined;
  const isGradable = isGradableQuizQuestion(q);
  const isCorrect = hasAnswered && isGradable && chosenIndex === q.correctIndex;

  const badgeEl = document.getElementById('runnerSectionBadge');
  const titleEl = document.getElementById('runnerQuizTitle');
  const counterEl = document.getElementById('runnerCounterText');
  const progBar = document.getElementById('runnerProgressBar');

  const practiceText = key => stepLayout.text('copy',key);
  document.querySelector('.practice-clock span').textContent=practiceText('clock');
  document.getElementById('runnerSaveExitBtn').textContent=practiceText('exit');
  document.getElementById('runnerPrevBtn').textContent=practiceText('prev');
  if (badgeEl) badgeEl.textContent = sectionLabel;
  if (titleEl) titleEl.textContent = title;
  if (counterEl) counterEl.textContent = `السؤال ${currentIndex + 1} من ${total}`;
  const answered = questions.reduce((n,item)=>n + Number(Number.isInteger(runnerSession.answers[item.id])),0);
  document.getElementById('practiceAnswered').textContent = `أجبت عن ${answered} • متبقّي ${total-answered}`;
  if (progBar) progBar.style.width = (100 * answered / total) + '%';
  updateRunnerElapsedUi();
  const view = document.getElementById('quizRunnerView');
  view.dataset.question = q.id;
  const letters = ['A', 'B', 'C', 'D'];
  renderPracticeSide();
  const shuffleButton = document.getElementById('shufflePractice');
  if (shuffleButton) shuffleButton.disabled = runnerSession.questions.filter(item => runnerSession.answers[item.id] === undefined).length < 2;
  const stage = document.getElementById('runnerQuestionStage');
  if (!stage) return;

  const pieceTitle = document.getElementById('runnerPieceTitle');
  const trainer = runnerSession.mode === 'listening_training', practiceRoot = view.querySelector('.practice'), readingPane = document.getElementById('readingPane');
  if (!trainer) { practiceRoot.removeAttribute('data-trainer'); stopTrainSound(); }
  const beside = trainer ? (placeListeningTrainer(practiceRoot, readingPane, q), true) : placePassagePane(practiceRoot, readingPane, q);   // the passage has a place of its own
  animateStudyQuestion(stage, q.id);
  if (pieceTitle) {
    pieceTitle.dataset.passageId=q.passageId||'';
    pieceTitle.textContent = pieceName ? (q.section === 'listening' ? 'المقطع: ' : 'القطعة: ') + pieceName : '';
    pieceTitle.classList.toggle('hidden', !pieceName || beside);
  }
  stage.innerHTML = `
    <div class="space-y-2">
      ${q.source && !isMockQuiz ? `<div class="text-xs font-semibold" style="color: var(--text-muted);">المصدر: ${escapeHtml(q.source)}</div>` : ''}
      ${!isGradable ? '<div class="rounded-lg px-3 py-2 text-xs leading-6 border border-amber-400/25 bg-amber-400/5" style="color:var(--text-secondary)">لا يحدد ملف المصدر إجابة لهذا السؤال؛ سيظهر للتدريب خارج الدرجة.</div>' : ''}
      ${beside ? '' : renderPassageScan(q)}
      ${!beside && q.passageIntro ? `<div class="subtle-box rounded-xl p-3 text-sm leading-7 whitespace-pre-line" dir="auto">${escapeHtml(q.passageIntro)}</div>` : ''}
      ${q.section === 'listening' && q.audio && !trainer ? `<audio class="quiz-sound" controls preload="none" src="${escapeHtml(resolvePlatformAssetUrl(q.audio))}"></audio>` : ''}
      ${!beside && q.passage ? `<div class="subtle-box rounded-xl p-4 text-sm leading-7 font-en whitespace-pre-line" dir="auto">${escapeHtml(q.passage)}</div>` : ''}
      <div class="study-question-text ${/^[ء-ي]/.test(q.prompt) ? 'text-right' : 'font-en'} font-bold whitespace-pre-line" dir="auto">${renderPromptWithLines(q)}</div>
      ${q.image && !beside ? `
        <figure class="quiz-reference-figure">
          <img tabindex="0" role="button" data-quiz-image="${escapeHtml(q.image)}" alt="${escapeHtml(q.imageAlt || 'شكل توضيحي مرتبط بالسؤال')}" loading="eager" decoding="async">
          ${!isMockQuiz && (q.imagePage || q.page) ? `<figcaption>من ملف النموذج — صفحة ${escapeHtml(q.imagePage || q.page)}</figcaption>` : ''}
        </figure>
      ` : ''}
    </div>

    <div class="space-y-2.5">
      ${q.options.map((opt, idx) => {
        let optClass = '';
        let statusTag = '';

        if (hasAnswered) {
          if (!isGradable && idx === chosenIndex) {
            optClass = 'border-amber-400/50 bg-amber-400/10';
            statusTag = '<span class="quiz-option-status text-amber-200">اختيارك</span>';
          } else if (isGradable && idx === q.correctIndex) {
            optClass = 'quiz-option--correct';
            statusTag = '<span class="quiz-option-status quiz-option-status--correct">الإجابة الصحيحة ✓</span>';
          } else if (idx === chosenIndex) {
            optClass = 'quiz-option--wrong';
            statusTag = '<span class="quiz-option-status quiz-option-status--wrong">اختيارك ✕</span>';
          } else {
            optClass = 'quiz-option--muted';
          }
        }

        return `
          <button
            type="button"
            ${hasAnswered ? 'disabled' : `onclick="selectRunnerOption(${idx})"`}

            class="quiz-option subtle-box w-full p-3.5 sm:p-4 rounded-xl text-right flex items-center justify-between gap-3 transition cursor-pointer disabled:cursor-default ${optClass}"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="font-en w-7 h-7 rounded-lg elevated-box text-xs font-bold flex items-center justify-center shrink-0">
                ${letters[idx] || String.fromCharCode(65 + idx)}
              </span>
              <span class="font-en text-sm sm:text-base break-words whitespace-pre-line" dir="auto">${escapeHtml(opt)}</span>
            </div>
            <div class="shrink-0">${statusTag}</div>
          </button>
        `;
      }).join('')}
    </div>

    ${hasAnswered ? `
      <div class="rounded-xl p-4 space-y-1.5 border ${!isGradable ? 'border-slate-400/30 bg-slate-400/5' : isCorrect ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200' : 'border-rose-500/35 bg-rose-500/10 text-rose-200'}">
        <div class="text-xs font-bold">
          ${!isGradable ? 'لا يحدد الملف إجابة صحيحة لهذا السؤال؛ لن يدخل في الدرجة أو بنك الأخطاء.' : isCorrect ? 'إجابة صحيحة — أحسنت!' : 'إجابة غير صحيحة — تم حفظ السؤال تلقائياً في بنك الأخطاء'}
        </div>
        ${q.section === 'grammar' ? '<strong class="text-xs">شرح الإجابة</strong>' : ''}
        <p class="text-sm leading-relaxed" dir="${q.section === 'grammar' ? 'rtl' : 'auto'}">${escapeHtml(q.section === 'grammar' ? grammarExplanationFor(q) : q.explanation)}</p>
      </div>
    ` : ''}
    <div class="question-ends">${questionPlaceButton(q)}${stepReportButton(q,currentIndex,runnerSession)}</div>
  `;

  stage.querySelectorAll('img[data-quiz-image]').forEach(img => {
    img.src = resolvePlatformAssetUrl(img.dataset.quizImage);
    img.addEventListener('error', () => {
      const figure = img.closest('.quiz-reference-figure');
      if (figure) figure.classList.add('quiz-reference-figure--missing');
      img.remove();
    }, { once: true });
  });

  const prevBtn = document.getElementById('runnerPrevBtn');
  const nextBtn = document.getElementById('runnerNextBtn');
  showFromStart(view, q);
  if (prevBtn) prevBtn.disabled = currentIndex === 0;
  if (nextBtn) {
    nextBtn.disabled = false;
    nextBtn.textContent = currentIndex === total - 1
      ? (hasAnswered ? 'إنهاء الكويز وعرض التقرير' : 'إنهاء ومراجعة النتيجة')
      : (hasAnswered ? practiceText('next') : practiceText('skip'));
  }
}

function selectRunnerOption(optionIdx) {
  if (!runnerSession) return;
  if (mockTimeIsUp()) { showMockSectionCompletionDialog(); return; }
  const displayIndex = runnerSession.mode === 'mock_quiz' && runnerSession.mockReviewQueue?.length
    ? runnerSession.mockReviewQueue[runnerSession.mockReviewCursor || 0]
    : runnerSession.currentIndex;
  const q = runnerSession.questions[displayIndex];
  if (runnerSession.mode === 'mock_quiz') {
    runnerSession.answers[q.id] = optionIdx;
    persistRunnerProgress(false, true);
    saveState();
    document.querySelectorAll('#runnerQuestionStage button[aria-pressed]').forEach((button, index) => {
      button.classList.toggle('mock-selected', index === optionIdx);
      button.classList.toggle('subtle-box', index !== optionIdx);
      button.setAttribute('aria-pressed', String(index === optionIdx));
    });
    const answered = Object.keys(runnerSession.answers).length;
    document.getElementById('mockAnswerSummary').textContent =
      `تمت الإجابة ${answered} · للمراجعة ${runnerSession.flaggedIds.length} · غير محلول ${runnerSession.questions.length - answered}`;
    return;
  }
  if (runnerSession.answers[q.id] !== undefined) return;

  runnerSession.answers[q.id] = optionIdx;
  persistReadingQuizProgress(true);
  const isGradable = isGradableQuizQuestion(q);
  const isCorrect = isGradable && optionIdx === q.correctIndex;

  if (isGradable && !isCorrect) {
    const modelId = runnerSession.modelId || q.modelId || null;
    const model = modelId && typeof findHassaniModelById === 'function' ? findHassaniModelById(modelId) : null;
    const originalQuestionId = q.originalQuestionId || q.id;
    const modelTitle = q.modelTitle || model?.title || (runnerSession.mode === 'hassani_quiz' ? runnerSession.title : '');
    const mistakeQuestion = {
      ...q,
      id: runnerSession.mode === 'mistakes_review' ? q.id : modelId ? modelId + ':' + originalQuestionId : originalQuestionId,
      originalQuestionId,
      modelId,
      modelTitle,
      source: q.modelPractice ? q.source : modelTitle || q.source || runnerSession.title,
      sourceType: runnerSession.mode === 'hassani_quiz' ? 'hassani_model' : (q.sourceType || 'unit')
    };
    const mistakeSection = q.mistakeBucket || (mistakeQuestion.sourceType === 'hassani_model'
      ? 'hassani' : mistakeQuestion.section || runnerSession.section);
    addQuestionToMistakes(mistakeSection, mistakeQuestion, optionIdx);
  } else if (isGradable && runnerSession.mode === 'mistakes_review') {
    noteMistakeSuccess(q.mistakeBucket || runnerSession.section, q.id);
  }

  saveState();
  renderRunnerQuestion();
}
function runnerPrevQuestion() {
  if (!runnerSession || runnerSession.currentIndex <= 0) return;
  if (runnerSession.mode === 'mock_quiz') {
    if (runnerSession.mockReviewQueue?.length) {
      if ((runnerSession.mockReviewCursor || 0) > 0) {
        runnerSession.mockReviewCursor -= 1;
        renderRunnerQuestion();
      }
      return;
    }
    const current = runnerSession.questions[runnerSession.currentIndex];
    const previous = runnerSession.questions[runnerSession.currentIndex - 1];
    if (current.examSection === 'listening' || previous.examSection !== current.examSection || previous.examPart !== current.examPart) return;
    runnerSession.currentIndex -= 1;
    renderRunnerQuestion();
    return;
  }
  runnerSession.currentIndex -= 1;
  persistRunnerProgress();
  renderRunnerQuestion();
}

function runnerNextQuestion() {
  if (!runnerSession) return;
  if (runnerSession.mode === 'mock_quiz') {
    if (runnerSession.mockReviewQueue?.length) {
      if ((runnerSession.mockReviewCursor || 0) < runnerSession.mockReviewQueue.length - 1) {
        runnerSession.mockReviewCursor += 1;
        renderRunnerQuestion();
      } else {
        runnerSession.mockReviewQueue = null;
        runnerSession.mockReviewCursor = 0;
        runnerSession.currentIndex = runnerSession.mockReviewSectionEnd;
        persistRunnerProgress(false, true);
        showMockSectionCompletionDialog();
      }
      return;
    }
    if (!leaveListening()) return;
    advanceMockExamPart(false);
    return;
  }
  if (runnerSession.currentIndex < runnerSession.questions.length - 1) {
    runnerSession.currentIndex += 1;
    persistReadingQuizProgress(true);
    saveState();
    renderRunnerQuestion();
  } else {
    finishRunnerQuiz();
  }
}
function finishRunnerQuiz() {
  if (!runnerSession) return;
  persistRunnerProgress(true, true);
  stopRunnerTimer();
  const elapsed = runnerElapsedSeconds;
  const completedSession = { ...runnerSession };

  if (completedSession.mode === 'lesson_quiz' && completedSession.lessonId) {
    if (!state.completedQuizzes.includes(completedSession.lessonId)) {
      state.completedQuizzes.push(completedSession.lessonId);
    }

    const gradableQuestions = completedSession.questions.filter(isGradableQuizQuestion);
    const correct = gradableQuestions.reduce((acc, q) => {
      return acc + (completedSession.answers?.[q.id] === q.correctIndex ? 1 : 0);
    }, 0);

    if (correct === gradableQuestions.length && !state.completedLessons.includes(completedSession.lessonId)) {
      state.completedLessons.push(completedSession.lessonId);
    }
  }

  if (['reading_skill', 'grammar_training', 'listening_training'].includes(completedSession.mode) && !state.completedQuizzes.includes(completedSession.progressKey)) state.completedQuizzes.push(completedSession.progressKey);

  if (completedSession.mode === 'mock_quiz') {
    const questions = completedSession.questions || [];
    const answered = questions.filter(q => completedSession.answers?.[q.id] !== undefined).length;
    const gradableQuestions = questions.filter(isGradableQuizQuestion);
    const correct = gradableQuestions.filter(q => completedSession.answers?.[q.id] === q.correctIndex).length;
    const sections = ['listening', 'reading', 'grammar'].map(key => {
      const items = questions.filter(q => q.examSection === key);
      const sectionCorrect = items.filter(q => isGradableQuizQuestion(q) && completedSession.answers?.[q.id] === q.correctIndex).length;
      const sectionAnswered = items.filter(q => completedSession.answers?.[q.id] !== undefined).length;
      return { key, total: items.length, answered: sectionAnswered, correct: sectionCorrect };
    });
    for (const q of gradableQuestions) {
      const choice = completedSession.answers[q.id];
      if (!Number.isInteger(choice) || choice === q.correctIndex) continue;
      const originalId = q.originalQuestionId || q.id;
      const bucket = q.sourceType === 'hassani_model' ? 'hassani' : q.examSection;
      addQuestionToMistakes(bucket, { ...q, id: q.modelId ? q.modelId + ':' + originalId : originalId }, choice);
    }
    state.mockExamResults = [{
      id: `mock-result-${Date.now()}`,
      kind: questions.length === 50 ? 'small' : 'full',
      date: new Date().toISOString(),
      total: questions.length,
      answered,
      correct,
      percent: gradableQuestions.length ? Math.round(correct / gradableQuestions.length * 100) : 0,
      elapsedSeconds: elapsed,
      sections,
      review: snapshotMockAnswers(questions, completedSession.answers)
    }, ...(state.mockExamResults || [])].slice(0, 30);
  }

  saveState();
  exitRunnerToPlatform(false);
  renderAll();
  if (completedSession.mode === 'mock_quiz') {
    navigateTo('mocks');
    showMockResult(state.mockExamResults[0]);
  } else {
    openQuizReportModal(completedSession, elapsed);
  }
}

function exitRunnerToPlatform(shouldRerender = true) {
  stopRunnerTimer(); stopTrainSound();
  if (history.state?.stepRunner) {
    history.replaceState({ ...history.state, stepRunner: false, stepView: activeNav }, '');
  }
  runnerSession = null;
  runnerExitCheckpoint = null;

  const quizView = document.getElementById('quizRunnerView');
  const mainApp = document.getElementById('mainApp');
  if (quizView) quizView.classList.add('hidden');
  if (mainApp) mainApp.classList.remove('hidden');
  document.body.classList.remove('quiz-running');

  if (shouldRerender) {
    renderAll();
  }
  resetScrollToTop();
}

/* =====================================================================
   بنك الأخطاء
===================================================================== */
function updateMistakeCounts() {
  const total = ['grammar', 'reading', 'listening', 'hassani'].reduce((sum, section) =>
    sum + (state.mistakes?.[section]?.length || 0), 0);
  for (const id of ['sidebarMistakesTotal', 'profileMistakesCount', 'statMistakesTotal']) {
    const counter = document.getElementById(id);
    if (counter && counter.textContent !== String(total)) counter.textContent = String(total);
  }
}

// One right answer may only be remembered from a minute ago. The question leaves the bank after a second one, on another day; when the exam is tomorrow, ten minutes later.
function mistakeIsDue(item) {
  const last = Date.parse(item?.rightAt || '');
  if (!Number.isFinite(last)) return true;
  if (calcDaysRemaining(state.profile?.examDate) <= 1) return Date.now() - last >= 600000;
  return new Date(last).toDateString() !== new Date().toDateString();
}
function noteMistakeSuccess(section, questionId) {
  const item = state.mistakes[section]?.find(m => m.id === questionId);
  if (!item) return;
  if (item.rightAt && mistakeIsDue(item)) removeQuestionFromMistakes(section, questionId);
  else if (!item.rightAt) item.rightAt = new Date().toISOString();
}

function addQuestionToMistakes(section, questionObj, userChoiceIdx) {
  const sec = ['grammar', 'reading', 'listening', 'hassani'].includes(section) ? section : 'grammar';
  if (!state.mistakes[sec]) state.mistakes[sec] = [];

  const existingIdx = state.mistakes[sec].findIndex(m => m.id === questionObj.id);
  const entry = {
    ...questionObj,
    rightAt: undefined,
    lastWrongIndex: userChoiceIdx,
    savedAt: new Date().toLocaleDateString(window.stepLang?.now === 'en' ? 'en-GB' : 'ar-SA')
  };

  if (existingIdx !== -1) {
    state.mistakes[sec][existingIdx] = entry;
  } else {
    state.mistakes[sec].unshift(entry);
  }
  updateMistakeCounts();
}

function removeQuestionFromMistakes(section, questionId) {
  const sec = ['grammar', 'reading', 'listening', 'hassani'].includes(section) ? section : 'grammar';
  if (!Array.isArray(state.mistakes[sec])) return;
  state.mistakes[sec] = state.mistakes[sec].filter(m => m.id !== questionId);
  updateMistakeCounts();
}

function switchMistakeTab(tab) {
  activeMistakeTab = ['grammar', 'reading', 'listening', 'hassani'].includes(tab) ? tab : 'grammar';
  renderMistakesSection();
}

function launchMistakeSectionQuiz() {
  startMistakesReview(activeMistakeTab === 'hassani' ? activeHassaniMistakeSection : activeMistakeTab, activeMistakeTab === 'hassani');
}

function switchHassaniMistakeSection(section) {
  activeHassaniMistakeSection = ['grammar', 'reading', 'listening'].includes(section) ? section : 'reading';
  renderMistakesSection();
}

function clearMistakeItem(section, questionId) {
  removeQuestionFromMistakes(section, questionId);
  saveState();
  renderMistakesSection();
  showToast('تمت إزالة السؤال من بنك الأخطاء.');
}

function renderMistakesSection() {
  const hassaniSubnav = document.getElementById('hassaniMistakeSubnav');
  if (hassaniSubnav) hassaniSubnav.classList.toggle('hidden', activeMistakeTab !== 'hassani');
  document.querySelectorAll('[data-hassani-mistake-section]').forEach(btn => {
    const active = btn.dataset.hassaniMistakeSection === activeHassaniMistakeSection;
    btn.className = `rounded-xl px-3 py-2 text-xs font-bold ${active ? 'accent-btn' : 'subtle-box'}`;
  });
  const counts = {
    grammar: (state.mistakes.grammar || []).filter(q => q.sourceType !== 'hassani_model').length,
    reading: (state.mistakes.reading || []).filter(q => q.sourceType !== 'hassani_model').length,
    listening: (state.mistakes.listening || []).filter(q => q.sourceType !== 'hassani_model').length,
    hassani: (state.mistakes.hassani || []).length + ['grammar', 'reading', 'listening'].reduce((sum, section) => sum + (state.mistakes[section] || []).filter(item => item.sourceType === 'hassani_model').length, 0)
  };

  const labels = { grammar: 'القرامر', reading: 'الريدنق', listening: 'الاستماع', hassani: 'نماذج الحساني' };
  document.querySelectorAll('[data-mistake-tab]').forEach(btn => {
    const section = btn.dataset.mistakeTab;
    if (labels[section]) btn.textContent = `${labels[section]} (${counts[section] || 0})`;
  });

  document.querySelectorAll('.mistake-tab-btn').forEach(btn => {
    const active = btn.dataset.mistakeTab === activeMistakeTab;
    btn.className = `mistake-tab-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition text-center ${active ? 'accent-btn' : 'subtle-box'}`;
  });

  const list = activeMistakeTab === 'hassani'
    ? [...(state.mistakes[activeHassaniMistakeSection] || []).filter(item => item.sourceType === 'hassani_model').map(item => ({ ...item, mistakeBucket: activeHassaniMistakeSection })), ...(state.mistakes.hassani || []).filter(item => item.section === activeHassaniMistakeSection).map(item => ({ ...item, mistakeBucket: 'hassani' }))]
    : (state.mistakes[activeMistakeTab] || []).filter(item => item.sourceType !== 'hassani_model');
  const reviewBtn = document.getElementById('reviewMistakesBtn');
  if (reviewBtn) {
    reviewBtn.disabled = list.length === 0;
    reviewBtn.onclick = () => startMistakesReview(activeMistakeTab === 'hassani' ? activeHassaniMistakeSection : activeMistakeTab, activeMistakeTab === 'hassani');
  }

  const container = document.getElementById('mistakeSectionItems') || document.getElementById('mistakesList');
  if (!container) return;

  if (!list.length) {
    container.innerHTML = `
      <div class="surface-card rounded-2xl p-8 text-center space-y-2">
        <div class="text-base font-bold">لا توجد أخطاء محفوظة في هذا القسم</div>
        <p class="text-xs" style="color: var(--text-muted);">أي سؤال تخطئ فيه داخل الاختبارات سيُضاف هنا تلقائياً لمراجعته.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = restoreReadingContext(list).map((m,i) => {
    const correctText = m.options?.[m.correctIndex] || '';
    const wrongText = m.lastWrongIndex !== undefined ? (m.options?.[m.lastWrongIndex] || '') : '';
    return `
      <div class="surface-card rounded-2xl p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="accent-badge text-[11px] font-semibold px-2.5 py-0.5 rounded-full">${escapeHtml(m.source || 'اختبار')}</span>
              ${m.savedAt ? `<span class="text-xs" style="color: var(--text-muted);">${escapeHtml(m.savedAt)}</span>` : ''}
              ${m.rightAt ? '<span class="text-xs font-semibold text-emerald-300">أجبته صح مرة، وتبقى مرة</span>' : ''}
          </div>
          <button
            type="button"
            onclick="clearMistakeItem(${escapeHtml(JSON.stringify(String(m.mistakeBucket || (activeMistakeTab === 'hassani' ? activeHassaniMistakeSection : activeMistakeTab))))}, ${escapeHtml(JSON.stringify(String(m.id)))})"
            class="text-xs text-rose-400 hover:underline cursor-pointer"
          >
            إزالة من البنك
          </button>
        </div>

        ${englishPassageName(m.pieceName) ? '<div class="text-xs font-bold" style="color:var(--accent-text)">القطعة: <bdi>' + escapeHtml(englishPassageName(m.pieceName)) + '</bdi></div>' : ''}
        ${renderPassageScan(m)}
        ${m.passage ? '<div class="subtle-box rounded-xl p-3 text-xs leading-6 font-en whitespace-pre-line" dir="ltr">' + escapeHtml(m.passage) + '</div>' : ''}
        <div class="font-en text-sm sm:text-base font-bold leading-relaxed">${renderPromptWithLines(m)}</div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          ${wrongText ? `
            <div class="rounded-xl p-3 border border-rose-500/35 bg-rose-500/10 text-rose-200">
              <div class="font-bold mb-1">اختيارك السابق:</div>
              <div class="font-en">${escapeHtml(wrongText)}</div>
            </div>
          ` : ''}
          <div class="rounded-xl p-3 border border-emerald-500/35 bg-emerald-500/10 text-emerald-200">
            <div class="font-bold mb-1">الإجابة الصحيحة:</div>
            <div class="font-en">${escapeHtml(correctText)}</div>
          </div>
        </div>

        <p class="text-xs leading-relaxed" style="color: var(--text-secondary);">${escapeHtml(m.section === 'grammar' ? grammarExplanationFor(m) : m.explanation || '')}</p>
        <div class="question-ends">${questionPlaceButton(m)}${stepReportButton(m,i)}</div>
      </div>
    `;
  }).join('');

  applySectionFade();
}

/* =====================================================================
   الصفحة الشخصية وصورة الحساب والإعدادات
===================================================================== */
function syncAllUserAvatarsEverywhere() {
  const avatarData = state.profile?.avatar || '';
  const initialChar = ((state.profile?.name || '').trim() || 'ح').charAt(0);

  document.querySelectorAll('[data-user-avatar-img]').forEach(img => {
    if (avatarData) img.src = avatarData;
    img.alt = avatarData ? 'صورة الحساب' : 'لا توجد صورة شخصية';
    img.style.display = avatarData ? 'block' : 'none';
    img.classList.toggle('hidden', !avatarData);
  });

  document.querySelectorAll('[data-user-avatar-fallback]').forEach(fallback => {
    fallback.textContent = initialChar;
    fallback.style.display = avatarData ? 'none' : 'flex';
    fallback.classList.toggle('hidden', Boolean(avatarData));
  });

  const deleteBtn = document.getElementById('directDeleteAvatarBtn');
  if (deleteBtn) deleteBtn.style.display = avatarData ? 'inline-flex' : 'none';
}

/* pictures:start */
/* Pictures: one is opened over the page instead of in another tab, and a student's own is cut to the circle everybody sees. */
const PICTURES = '.step-faq-image a,.practice-scan a,.quiz-reference-figure img,.review-list img';
const pictureSign = path => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${path}"/></svg>`;

/* Moves and enlarges a picture under a mouse, one finger or two. `frame` is the part that must stay filled; a picture smaller than it rests in the middle.
   Places are counted from the middle of the stage, sizes in screen pixels for one pixel of the picture. */
function pictureHands(stage, img, { frame, least, most, changed = () => {}, tapped = () => {}, clicked, swiped }) {
  const wide = img.naturalWidth, high = img.naturalHeight, down = new Map();
  let size = least, x = 0, y = 0, moved = 0, last = 0, lastAt = null, start = null, two = false;
  const keep = (value, room) => room > 0 ? Math.min(room, Math.max(-room, value)) : 0;
  const draw = (smooth = false) => {
    const { w, h } = frame();
    x = keep(x, (wide * size - w) / 2); y = keep(y, (high * size - h) / 2);
    img.style.transition = smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'transform .18s cubic-bezier(.3,.2,.4,1)' : 'none';
    img.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${size / least})`;
    stage.classList.toggle('is-larger', size > least * 1.01);
    changed(size / least);
  };
  const zoom = (to, at = { x: 0, y: 0 }, smooth = false) => {
    const next = Math.min(most, Math.max(least, to)), by = next / size;
    x = at.x - (at.x - x) * by; y = at.y - (at.y - y) * by; size = next; draw(smooth);
  };
  const spot = event => { const box = stage.getBoundingClientRect(); return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 }; };
  const both = () => { const [a, b] = [...down.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.hypot(a.x - b.x, a.y - b.y) }; };
  stage.addEventListener('pointerdown', event => {
    if (event.button) return;
    stage.setPointerCapture(event.pointerId);
    if (!down.size) { moved = 0; two = false; start = spot(event); } else two = true;
    down.set(event.pointerId, spot(event));
  });
  stage.addEventListener('pointermove', event => {
    const was = down.get(event.pointerId);
    if (!was) return;
    const now = spot(event), before = down.size > 1 && both();
    down.set(event.pointerId, now);
    if (before) {
      const after = both();
      moved = 99; x += after.x - before.x; y += after.y - before.y;
      zoom(size * after.far / (before.far || 1), after);
    } else {
      moved += Math.hypot(now.x - was.x, now.y - was.y); x += now.x - was.x; y += now.y - was.y; draw();
    }
  });
  const up = event => {
    if (!down.delete(event.pointerId) || down.size || event.type === 'pointercancel') return;
    // A finger drawn across a picture that already fits turns to the next one, and drawn downwards puts it away.
    if (swiped && !two && moved > 8 && event.pointerType !== 'mouse' && size <= least * 1.01) {
      const end = spot(event), dx = end.x - start.x, dy = end.y - start.y;
      if (dy > 90 && dy > Math.abs(dx) * 1.5) swiped('down');
      else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) swiped(dx > 0 ? 'right' : 'left');
    }
    if (moved > 8) return;
    const at = spot(event), on = Math.abs(at.x - x) <= wide * size / 2 && Math.abs(at.y - y) <= high * size / 2;
    // Under a mouse one press is enough; a finger presses twice, so that touching the picture does nothing by accident.
    if (on && clicked && event.pointerType === 'mouse') { zoom(size > least * 1.01 ? least : least * 2.6, at, true); return; }
    if (on && event.timeStamp - last < 320 && Math.hypot(at.x - lastAt.x, at.y - lastAt.y) < 30) { last = 0; zoom(size > least * 1.2 ? least : least * 2.6, at, true); return; }
    last = event.timeStamp; lastAt = at; tapped(on);
  };
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, up);
  stage.addEventListener('wheel', event => { event.preventDefault(); zoom(size * Math.exp(-event.deltaY * (event.ctrlKey ? .01 : .0016)), spot(event)); }, { passive: false });
  stage.addEventListener('keydown', event => {
    const way = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[event.key];
    if (way) { x += way[0]; y += way[1]; draw(true); } else if (/^[+=]$/.test(event.key)) zoom(size * 1.3, undefined, true); else if (event.key === '-') zoom(size / 1.3, undefined, true); else return;
    event.preventDefault();
  });
  img.style.width = wide * least + 'px'; img.style.height = high * least + 'px'; draw();
  return { by: k => zoom(size * k, undefined, true), to: k => zoom(least * k), place: () => ({ size, x, y }),
    refit: next => { const k = size / least, from = least; least = next.least; most = next.most; size = least * k; x *= least / from; y *= least / from; img.style.width = wide * least + 'px'; img.style.height = high * least + 'px'; draw(); } };
}

const closePicture = box => (window.stepMelt || (change => change()))(() => box.close());

async function openPicture(from) {
  const own = from.matches('img') ? from : from.querySelector('img');
  if (!own || document.querySelector('.picture-view')) return;
  // Pictures that stand together are leafed through without closing.
  const group = from.closest('.practice-scan,.review-list,.step-faq-image')?.parentElement;
  const all = group ? [...group.querySelectorAll(PICTURES)] : [];
  if (!all.includes(from)) all.splice(0, all.length, from);
  const many = all.length > 1;
  const box = document.createElement('dialog');
  box.className = 'picture-view'; box.dir = 'rtl';
  box.innerHTML = `<div class="picture-stage" tabindex="0" autofocus></div>
    ${many ? `<button type="button" data-stay class="picture-turn is-back" data-turn="-1" aria-label="الصورة السابقة">${pictureSign('M9 6l6 6-6 6')}</button><button type="button" data-stay class="picture-turn is-on" data-turn="1" aria-label="الصورة التالية">${pictureSign('M15 6l-6 6 6 6')}</button>` : ''}
    <div class="picture-bar" dir="ltr"><button type="button" data-stay data-by=".667" aria-label="تصغير">${pictureSign('M5 12h14')}</button><button type="button" data-stay data-fit aria-label="إرجاع الحجم" title="إرجاع الحجم"><output aria-live="polite">100%</output></button><button type="button" data-stay data-by="1.5" aria-label="تكبير">${pictureSign('M12 5v14M5 12h14')}</button>${many ? '<span class="picture-count" aria-live="polite"></span>' : ''}</div>
    <button type="button" class="picture-close" aria-label="إغلاق الصورة">${pictureSign('M6 6l12 12M18 6 6 18')}</button>`;
  const told = box.querySelector('output'), count = box.querySelector('.picture-count');
  let at = all.indexOf(from), hands = null, fit = null, stage = box.querySelector('.picture-stage');
  const turn = way => { const next = at + way; if (next >= 0 && next < all.length) show(next); };
  const show = async index => {
    at = index; hands = null;
    const link = all[at], mine = link.matches('img') ? link : link.querySelector('img');
    const fresh = stage.cloneNode(false); fresh.className = 'picture-stage';
    const img = new Image(); img.draggable = false; img.alt = mine.alt; img.src = link.matches('a') ? link.href : mine.currentSrc || mine.src;
    fresh.append(img);
    const held = stage.contains(document.activeElement);
    stage.replaceWith(fresh); stage = fresh; if (held) fresh.focus();
    box.setAttribute('aria-label', mine.alt || 'صورة'); told.textContent = '100%';
    if (count) { count.textContent = `${at + 1} / ${all.length}`; box.querySelector('.is-back').disabled = !at; box.querySelector('.is-on').disabled = at === all.length - 1; }
    try { await img.decode(); } catch { if (box.open) { box.close(); showToast('تعذر فتح الصورة.'); } return; }
    if (!box.open || stage !== fresh) return;
    const seen = Math.min(mine.clientWidth / (mine.naturalWidth || 1), mine.clientHeight / (mine.naturalHeight || 1));
    fit = () => {
      // Whole, clear of the buttons below, and never smaller than it already was in the page.
      const least = Math.min((fresh.clientWidth - 24) / img.naturalWidth, (fresh.clientHeight - 150) / img.naturalHeight, Math.max(1.6, seen * 1.2));
      return { least, most: Math.max(least * 4, 2) };
    };
    hands = pictureHands(fresh, img, { ...fit(), frame: () => ({ w: fresh.clientWidth, h: fresh.clientHeight }),
      changed: k => { told.textContent = Math.round(k * 100) + '%'; }, tapped: on => { if (!on) closePicture(box); }, clicked: true,
      swiped: way => { if (way === 'down') closePicture(box); else turn(way === 'right' ? 1 : -1); } });
    fresh.classList.add('is-ready');
  };
  const refit = () => hands?.refit(fit());
  box.addEventListener('close', () => { removeEventListener('resize', refit); box.remove(); });
  box.querySelector('.picture-close').onclick = () => box.close();
  box.querySelectorAll('[data-by]').forEach(button => { button.onclick = () => hands?.by(Number(button.dataset.by)); });
  box.querySelector('[data-fit]').onclick = () => hands?.to(1);
  box.querySelectorAll('[data-turn]').forEach(button => { button.onclick = () => turn(Number(button.dataset.turn)); });
  box.addEventListener('keydown', event => {
    if (stage.classList.contains('is-larger')) return;
    if (event.key === 'ArrowLeft') turn(1); else if (event.key === 'ArrowRight') turn(-1);
  });
  document.body.append(box); box.showModal();
  show(at);
}

document.addEventListener('click', event => {
  const from = event.target.closest?.(PICTURES);
  if (!from || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault(); openPicture(from);
});
document.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches?.('.quiz-reference-figure img')) { event.preventDefault(); openPicture(event.target); }
});

/* Answers with the square around the circle, or with nothing when the student changes their mind. */
async function cropAvatar(file) {
  const img = new Image(), address = URL.createObjectURL(file);
  img.src = address; img.alt = ''; img.draggable = false;
  try { await img.decode(); } catch { URL.revokeObjectURL(address); throw new Error('صيغة الصورة غير مدعومة.'); }
  return new Promise(done => {
    const box = document.createElement('dialog');
    box.className = 'report-box avatar-crop'; box.dir = 'rtl'; box.setAttribute('aria-labelledby', 'avatarCropHeading');
    box.innerHTML = `<h2 id="avatarCropHeading">حدّد الجزء الظاهر</h2><p>حرّك الصورة وكبّرها. ما داخل الدائرة هو ما يظهر في حسابك.</p>
      <div class="avatar-stage" tabindex="0" role="group" aria-label="الصورة: حرّكها بالأسهم وكبّرها بعلامتي + و -"></div>
      <div class="avatar-size" dir="ltr"><button type="button" data-stay data-by=".8" class="subtle-box" aria-label="تصغير">${pictureSign('M5 12h14')}</button><input type="range" min="1" max="4" step=".01" value="1" aria-label="حجم الصورة"><button type="button" data-stay data-by="1.25" class="subtle-box" aria-label="تكبير">${pictureSign('M12 5v14M5 12h14')}</button></div>
      <div class="avatar-ends"><button type="button" class="subtle-box" data-end="no">إلغاء</button><button type="button" class="accent-btn" data-end="yes">حفظ الصورة</button></div>`;
    const stage = box.querySelector('.avatar-stage'), range = box.querySelector('input');
    stage.append(img); stage.insertAdjacentHTML('beforeend', '<i aria-hidden="true"></i>');
    let picture = '', hands = null;
    const circle = () => stage.querySelector('i').clientWidth;
    const fit = () => { const least = circle() / Math.min(img.naturalWidth, img.naturalHeight); return { least, most: least * 4 }; };
    const refit = () => hands.refit(fit());
    box.addEventListener('close', () => { removeEventListener('resize', refit); URL.revokeObjectURL(address); box.remove(); done(picture); });
    document.body.append(box); box.showModal();
    hands = pictureHands(stage, img, { ...fit(), frame: () => ({ w: circle(), h: circle() }), changed: k => { range.value = k; } });
    addEventListener('resize', refit);
    range.oninput = () => hands.to(Number(range.value));
    box.querySelectorAll('[data-by]').forEach(button => { button.onclick = () => hands.by(Number(button.dataset.by)); });
    box.querySelector('[data-end=no]').onclick = () => box.close();
    box.querySelector('[data-end=yes]').onclick = () => {
      const { size, x, y } = hands.place(), side = circle() / size, out = Math.round(Math.min(512, Math.max(160, side)));
      const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
      canvas.width = canvas.height = out;
      context.fillStyle = '#fff'; context.fillRect(0, 0, out, out); context.imageSmoothingQuality = 'high';
      context.drawImage(img, img.naturalWidth / 2 - x / size - side / 2, img.naturalHeight / 2 - y / size - side / 2, side, side, 0, 0, out, out);
      picture = canvas.toDataURL('image/jpeg', .86); box.close();
    };
  });
}
/* pictures:end */
function triggerAvatarFilePicker() {
  const input = document.getElementById('profileAvatarUpload') || document.getElementById('directAvatarFileInput');
  if (!input) {
    showToast('تعذر فتح اختيار الصورة؛ أعد تحميل الصفحة.');
    return;
  }
  input.value = '';
  input.click();
}

async function handleAvatarUpload(event) {
  const input = event?.target;
  const file = input?.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('اختر ملف صورة صالحاً.');
    if (input) input.value = '';
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    showToast('حجم الصورة كبير؛ اختر صورة أصغر من 8 ميجابايت.');
    if (input) input.value = '';
    return;
  }

  try {
    const picture = await cropAvatar(file);
    if (!picture) return;
    state.profile.avatar = picture;
    saveState();
    syncAllUserAvatarsEverywhere();
    showToast('تم تحديث الصورة وحفظها مع تقدم الحساب.');
  } catch (error) {
    showToast(error?.message || 'تعذر تحديث الصورة.');
  } finally {
    if (input) input.value = '';
  }
}

function handleAvatarFileUpload(event) {
  return handleAvatarUpload(event);
}

function removeUserAvatar() {
  state.profile.avatar = '';
  saveState();
  syncAllUserAvatarsEverywhere();
  showToast('تمت إزالة الصورة من بيانات الحساب.');
}
function renderProfileSection() {
  const nameInp = document.getElementById('profileNameInput');
  const dateInp = document.getElementById('profileExamDateInput');
  const timeInp = document.getElementById('profileExamTimeInput');

  const displayName = String(state.profile.name || '').trim();
  const profileNameHeading = document.getElementById('profileDisplayName');
  const profileAccountBadge = document.getElementById('profileAccountTypeBadge');
  if (profileNameHeading) profileNameHeading.textContent = displayName;
  if (profileAccountBadge) profileAccountBadge.textContent = currentUser ? 'حساب مسجل' : 'زائر';

  if (nameInp) nameInp.value = state.profile.name || '';
  if (dateInp) dateInp.value = state.profile.examDate || '';
  if (timeInp) timeInp.value = normalizeExamTime(state.profile.examTime);

  const allLessons = getCoreCurriculumLessons();
  const sLessons = document.getElementById('statLessonsDone');
  const sQuizzes = document.getElementById('statQuizzesDone');
  updateMistakeCounts();
  if (sLessons) sLessons.textContent = `${state.completedLessons.length} / ${allLessons.length}`;
  if (sQuizzes) sQuizzes.textContent = `${state.completedQuizzes.length} / ${allLessons.length}`;
  const progBox = document.getElementById('exportProgressBox');
  if (progBox) {
    progBox.value = buildExportProgressCode();
  }

  syncAllUserAvatarsEverywhere();
  applySectionFade();
}

function buildExportProgressCode() {
  const jsonStr = JSON.stringify({ ...state, pdfNotes: undefined });
  const bytes = new TextEncoder().encode(jsonStr);
  return 'STEP-' + encodeBase64Url(bytes);
}

async function buildCompressedTransferCode() {
  const payload = {
    appState: { ...sanitizeStateObject(state), pdfNotes: undefined },
    runnerProgress: { ...(state.runnerProgress || {}), ...getRunnerProgressMap() },
    exportedAt: new Date().toISOString()
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== 'undefined') {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    return 'STEP2-GZ-' + encodeBase64Url(compressed);
  }
  return 'STEP2-' + encodeBase64Url(bytes);
}

async function generateTransferCode() {
  const button = document.querySelector('[onclick="generateTransferCode()"]');
  const box = document.getElementById('exportTransferCodeBox');
  if (button) button.disabled = true;
  if (box) box.value = 'جارٍ تجهيز كود التقدم…';
  try {
    if (!currentUser) saveState();
    const code = await buildCompressedTransferCode();
    if (box) box.value = code;
    showToast('تم تجهيز كود نقل التقدم.');
    return code;
  } catch (error) {
    if (box) box.value = '';
    console.error('تعذر إنشاء كود التقدم:', error);
    showToast('تعذر إنشاء الكود؛ تحقق من مساحة التخزين ثم أعد المحاولة.');
    return '';
  } finally {
    if (button) button.disabled = false;
  }
}

async function copyTransferCode() {
  const box = document.getElementById('exportTransferCodeBox');
  let code = box?.value || '';
  if (!code || code.startsWith('جارٍ')) code = await generateTransferCode();
  if (!code || !box) return;

  try {
    await navigator.clipboard.writeText(code);
    showToast('تم نسخ كود التقدم.');
  } catch (_) {
    box.focus();
    box.select();
    const copied = document.execCommand('copy');
    showToast(copied ? 'تم نسخ كود التقدم.' : 'حدد الكود وانسخه يدوياً.');
  }
}
function renderSettingsUI() {
  const isDark = isDarkThemeActive();
  const darkBtn = document.getElementById('modeDarkBtn');
  const lightBtn = document.getElementById('modeLightBtn');
  if (darkBtn) darkBtn.className = `py-3 px-4 rounded-xl text-sm font-semibold cursor-pointer transition ${isDark ? 'accent-btn' : 'subtle-box'}`;
  if (lightBtn) lightBtn.className = `py-3 px-4 rounded-xl text-sm font-semibold cursor-pointer transition ${!isDark ? 'accent-btn' : 'subtle-box'}`;
  for (const [id, code] of [['langArBtn', 'ar'], ['langEnBtn', 'en']]) {
    const button = document.getElementById(id);
    if (button) button.className = `py-3 px-4 rounded-xl text-sm font-semibold cursor-pointer transition ${window.stepLang?.now === code ? 'accent-btn' : 'subtle-box'}`;
  }

  const picker = document.getElementById('accentColorPicker');
  const label = document.getElementById('accentHexLabel');
  const curAccent = state.appearance.accent || DEFAULT_ACCENT_COLOR;
  if (picker && picker.value.toLowerCase() !== curAccent.toLowerCase()) {
    picker.value = curAccent;
  }
  if (label) label.textContent = curAccent.toUpperCase();

  document.querySelectorAll('.accent-swatch-btn').forEach(btn => {
    const sw = (btn.dataset.swatch || '').toLowerCase();
    btn.classList.toggle('swatch-selected', sw === curAccent.toLowerCase());
  });

  const settingsName = document.getElementById('settingsNameInput');
  if (settingsName && document.activeElement !== settingsName) {
    settingsName.value = state.profile.name || '';
  }

  updateCloudSyncStatus(currentUser ? (cloudError?'error':hasPendingCloudWrite?'pending':'saved') : 'local');
}

function openProfileDataReset(){
  if(!canSync(currentUser?.id)||window.stepPreview)return;
  const modal=document.getElementById('accountDeleteDialog');
  const input=document.getElementById('resetVerificationInput');
  currentResetCode=generateVerificationCode();
  modal.dataset.account=currentUser.id;
  document.getElementById('deleteAccountEmail').textContent=currentUser.email||'';
  document.getElementById('resetVerificationCodeDisplay').textContent=currentResetCode;
  document.getElementById('resetErrorMsg').textContent='';
  input.value='';
  modal.oncancel=event=>{if(dataWipeTransitionPending)event.preventDefault()};
  modal.onclose=()=>{currentResetCode='';delete modal.dataset.account;input.value=''};
  modal.showModal();input.focus()
}

async function confirmResetWithCode(){
  const modal=document.getElementById('accountDeleteDialog');
  const input=document.getElementById('resetVerificationInput'),errorBox=document.getElementById('resetErrorMsg');
  const id=currentUser?.id;
  if(window.stepPreview||!modal.open||!canSync(id)||id!==modal.dataset.account||authWorking)return;
  if(!currentResetCode||input.value.trim().toUpperCase()!==currentResetCode){
    errorBox.textContent='رمز التأكيد غير مطابق. راجع الرمز وحاول مرة أخرى.';input.focus();return;
  }
  dataWipeTransitionPending=true;clearTimeout(cloudSyncTimer);++cloudVersion;
  const buttons=modal.querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  errorBox.textContent='جارٍ تنفيذ الحذف…';
  try{
    await cloudSaveQueue.catch(()=>false);
    const {data,error}=await sbClient.rpc('step_delete_my_account',{expected_user:id});
    if(error||data!==true)throw error||new Error('not confirmed');
    try{await sbClient.auth.signOut({scope:'local'})}catch{}
    forgetSession(id);
  }catch(error){
    errorBox.textContent=error.message?.includes('recent_login')
      ?'لحماية حسابك، سجّل الخروج ثم ادخل مجددًا وأعد المحاولة خلال 15 دقيقة.'
      :error.code==='PGRST202'?'خدمة حذف الحساب لم تُفعّل على الخادم بعد.':'تعذّر تأكيد حذف الحساب. تحقّق من الاتصال وأعد المحاولة.';
    dataWipeTransitionPending=false;buttons.forEach(b=>b.disabled=false);
    if(hasPendingCloudWrite)scheduleCloudSave();
  }
}
function arrangeDashboardQuickActionButtons() {
  const dash = document.getElementById('view-dashboard');
  if (!dash) return;

  dash.querySelectorAll('button').forEach(btn => {
    const txt = (btn.textContent || '').trim();
    if (txt === 'الانتقال للوحدات') {
      btn.onclick = () => navigateTo('plan');
    }
  });
}

function renderAll() {
  ensureExamPlan();
  ensureExtraViewsExist();
  ensureExtraNavButtonsExist();
  bindTopTitleToDashboard();

  // Normalize static inline display styles from the HTML snapshot on first load.
  const allViews = ['dashboard', 'plan', 'plans', 'mistakes', 'mocks', 'links', 'faq', 'feedback', 'profile', 'settings', 'hassani'];
  allViews.forEach(view => {
    const section = document.getElementById(`view-${view}`);
    if (!section) return;
    const isActive = view === activeNav;
    section.classList.toggle('hidden', !isActive);
    section.style.display = isActive ? '' : 'none';
  });
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('nav-item-active', btn.dataset.nav === activeNav);
  });

  const nameDisplay = (state.profile.name || '').trim();
  const sideName = document.getElementById('sidebarUserName');
  const sidePlan = document.getElementById('sidebarPlanLabel');
  const topbarName = document.querySelector('[data-topbar-user-name]');
  if (sideName) sideName.textContent = nameDisplay;
  if (topbarName) topbarName.textContent = String(state.profile.name || '').trim();
  if (sidePlan) {
    sidePlan.textContent = state.customPlan?.active
      ? (state.customPlan.title || 'خطتي المخصصة')
      : getPlanDisplayName(state.profile.plan || 'month');
  }

  syncAllUserAvatarsEverywhere();
  refreshExamCountdownAndWidgets(state.profile.examDate || '');

  if (activeNav === 'dashboard') renderDashboard();
  else if (activeNav === 'plan') renderPlanSection();
  else if (activeNav === 'plans') renderPlansSection();
  else if (activeNav === 'mistakes') renderMistakesSection();
  else if (activeNav === 'mocks') renderMocksSection();
  else if (activeNav === 'links') renderLinksSection();
  else if (activeNav === 'faq') renderFAQSection();
  else if (activeNav === 'feedback') window.renderStepFeedback?.();
  else if (activeNav === 'profile') renderProfileSection();
  else if (activeNav === 'settings') renderSettingsUI();
  else if (activeNav === 'hassani' && typeof window.renderHassaniModelsSection === 'function') {
    window.renderHassaniModelsSection(false);
  }
}

function renderPromptWithLines(q) {
  const text = isReadingQuestion(q) ? quotedReference(q.prompt) : String(q.prompt || '');
  const marks = q.promptUnderlines || (/underlin/i.test(text) && window.grammarEmphasis?.(text, q.sourcePage || q.page)?.ranges);
  if (!Array.isArray(marks) || !marks.length) return escapeHtml(text);
  let html = '', cursor = 0;
  for (const [a, b] of marks) {
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < cursor || b <= a || b > text.length) return escapeHtml(text);
    html += escapeHtml(text.slice(cursor, a)) + '<u style="text-decoration:underline;text-underline-offset:.18em;text-decoration-thickness:.11em">' + escapeHtml(text.slice(a, b)) + '</u>';
    cursor = b;
  }
  return html + escapeHtml(text.slice(cursor));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolvePlatformAssetUrl(assetPath) {
  const value = String(assetPath || '').trim();
  if (!value) return '';
  if (/^(?:data:|blob:|https?:|\/\/)/i.test(value)) return value;
  if (value.startsWith('/')) return new URL(value, window.location.origin).href;

  const appScript = Array.from(document.scripts).find(script => {
    try { return /(?:^|\/)js\/app\.js$/i.test(new URL(script.src, document.baseURI).pathname); }
    catch (_) { return false; }
  });
  const appRoot = appScript ? new URL('../', appScript.src) : new URL('./', document.baseURI);
  return new URL(value.replace(/^\.\//, ''), appRoot).href;
}

/* =====================================================================
   ربط النماذج والأحداث عند تحميل الصفحة
===================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  setInterval(() => renderExamCountdown(state.profile?.examDate || ''), 1000);
  document.getElementById('directChangeAvatarBtn')?.addEventListener('click', triggerAvatarFilePicker);
  document.getElementById('directDeleteAvatarBtn')?.addEventListener('click', removeUserAvatar);
  document.getElementById('directAvatarFileInput')?.addEventListener('change', handleAvatarUpload);
  // ربط أزرار القائمة الجانبية في الجوال
  document.getElementById('mobileMenuBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openSidebar();
  });
  document.getElementById('openSidebarBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openSidebar();
  });
  document.getElementById('closeSidebarBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    closeSidebar();
  });
  document.getElementById('sidebarBackdrop')?.addEventListener('click', (e) => {
    e.preventDefault();
    closeSidebar();
  });

  // نموذج شاشة الإعداد الأولي
  document.getElementById('onboardingForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameVal = (document.getElementById('userNameInput')?.value || '').trim();
    if (currentUser && !nameVal) {
      showToast('اكتب اسمك أولاً.');
      document.getElementById('userNameInput').focus();
      return;
    }
    const dateVal = (document.getElementById('examDateInput')?.value || '').trim();
    const planVal = state.profile.plan || 'month';

    state.onboarded = true;
    state.profile.name = nameVal;
    if (dateVal) state.profile.examDate = dateVal;
    state.profile.plan = planVal;
    applyPlanToUnitsAndSections(planVal);
    saveState();
    syncScreens();
    navigateTo('dashboard');
  });

  // نموذج الصفحة الشخصية
  document.getElementById('profilePageForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameVal = (document.getElementById('profileNameInput')?.value || '').trim();
    if (currentUser && !nameVal) {
      showToast('اكتب اسمك أولاً.');
      document.getElementById('profileNameInput').focus();
      return;
    }
    const dateVal = (document.getElementById('profileExamDateInput')?.value || '').trim();

    const timeVal = document.getElementById('profileExamTimeInput')?.value;
    applyExamDateChange(dateVal, {
      name: nameVal,
      examTime: timeVal,
      rerenderAll: true
    });
    showToast('تم حفظ بياناتك الشخصية.');
  });

  document.getElementById('settingsProfileForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameVal = (document.getElementById('settingsNameInput')?.value || '').trim();
    if (currentUser && !nameVal) {
      showToast('اكتب اسمك أولاً.');
      document.getElementById('settingsNameInput').focus();
      return;
    }
    applyExamDateChange(state.profile.examDate, { name: nameVal, rerenderAll: true });
    showToast('تم حفظ بياناتك الشخصية.');
  });

  // منتقي الألوان في الإعدادات
  const accentPicker = document.getElementById('accentColorPicker');
  if (accentPicker) {
    accentPicker.addEventListener('input', (e) => setAccentColor(e.target.value));
    accentPicker.addEventListener('change', (e) => setAccentColor(e.target.value));
  }

  document.querySelectorAll('.accent-swatch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const hex = btn.dataset.swatch;
      if (hex) setAccentColor(hex);
    });
  });

  // تهيئة المظهر والشاشات والمصادقة
  applyAppearance();
  syncScreens();
  stepLayout.apply(window.STEP_UPDATES.layout);
  if (window.stepPreview) navigateTo('dashboard');
  if (!window.stepPreview) initAuthAndCloudSync();
});
let selectedCustomDays = 30;

function formatFutureDateISO(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + Number(daysFromToday));
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function setCustomPlanDays(days) {
  const clamped = Math.max(1, Math.min(90, parseInt(days, 10) || 1));
  selectedCustomDays = clamped;

  const display = document.getElementById('customDaysDisplay');
  const slider = document.getElementById('customDaysSlider');
  const targetBadge = document.getElementById('plansPreviewTargetDate');
  const paceSummary = document.getElementById('planPaceSummary');

  if (display) display.textContent = clamped;
  if (slider) slider.value = clamped;
  if (targetBadge) {
    targetBadge.textContent = `موعد الاختبار المتوقع: ${formatFutureDateISO(clamped)}`;
  }

  if (paceSummary) {
    if (clamped <= 5) paceSummary.textContent = 'وتيرة المذاكرة: مكثفة جداً (تركيز على التأسيس السريع والنماذج)';
    else if (clamped <= 14) paceSummary.textContent = 'وتيرة المذاكرة: سريعة ومكثفة يومياً';
    else if (clamped <= 30) paceSummary.textContent = 'وتيرة المذاكرة: متوازنة ومثالية لتغطية جميع الأقسام';
    else paceSummary.textContent = 'وتيرة المذاكرة: مريحة مع وقت كافٍ للمراجعة وحل النماذج';
  }

  document.querySelectorAll('.preset-days-btn').forEach((btn) => {
    const isMatch = Number(btn.dataset.presetDays) === clamped;
    btn.classList.toggle('accent-btn', isMatch);
    btn.classList.toggle('subtle-box', !isMatch);
  });
}

function adjustCustomPlanDays(delta) {
  setCustomPlanDays(selectedCustomDays + delta);
}

function applyCustomDaysPlan() {
  const newExamDate = formatFutureDateISO(selectedCustomDays);

  // ربط الخطة الأقرب تلقائياً حسب عدد الأيام
  let mappedPlan = 'month';
  if (selectedCustomDays <= 4) mappedPlan = 'quick';
  else if (selectedCustomDays <= 10) mappedPlan = 'week';
  else if (selectedCustomDays <= 20) mappedPlan = '15days';

  // تحديث الحقول الموجودة في التطبيق وحفظها
  const profileDate = document.getElementById('profileExamDateInput');
  if (profileDate) profileDate.value = newExamDate;

  if (typeof state !== 'undefined' && state.profile) {
    state.profile.examDate = newExamDate;
    state.profile.plan = mappedPlan;
    if (typeof saveState === 'function') saveState();
    if (typeof renderAll === 'function') renderAll();
  }

  if (typeof showToast === 'function') {
    showToast(`تم اعتماد خطة ${selectedCustomDays} يوم (الاختبار: ${newExamDate})`);
  }
  if (typeof navigateTo ==='function') {
    navigateTo('dashboard');
  }
}

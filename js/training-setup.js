/* What the student sets before the training of grammar and reading: where the questions come from, when they are corrected, and how many of them.
   It stays as it was set, for each of the two sections alone. What was written by the platform comes from the bank of the simulator and the passages
   of the reading training; its grammar questions carry the rule already, and its reading questions are sorted here by what they ask. */
const TRAINING_FROM = { models: 'النماذج', mix: 'منوّعة', own: 'إعداد المنصة' };
const TRAINING_COUNTS = [10, 20, 40, 0];   // 0 is all of them
const TRAINING_START = { grammar: { from: 'models', late: false, count: 0 }, reading: { from: 'mix', late: false, count: 0 } };
function trainingSetup(section) {
  const kept = { ...TRAINING_START[section], ...state.training?.[section] };
  return { from: Object.hasOwn(TRAINING_FROM, kept.from) ? kept.from : TRAINING_START[section].from, late: Boolean(kept.late), count: TRAINING_COUNTS.includes(kept.count) ? kept.count : 0 };
}
function keepTraining(section, change) { state.training = { ...state.training, [section]: { ...trainingSetup(section), ...change } }; saveState(); }

function trainingBar(section) {
  const setup = trainingSetup(section);
  const row = (key, title, choices) => `<div role="group" aria-label="${title}"><h3>${title}</h3><div class="exam-pair" style="--n:${choices.length}">${choices.map(([value, label]) => `<button type="button" class="${setup[key] === value ? 'accent-btn' : 'subtle-box'}" data-training="${key}" data-value="${value}" aria-pressed="${setup[key] === value}">${label}</button>`).join('')}</div></div>`;
  return `<section class="surface-card training-setup" aria-label="إعداد التدريب">${row('from', 'مصدر الأسئلة', Object.entries(TRAINING_FROM))}${row('late', 'التصحيح', [[false, 'بعد كل سؤال'], [true, 'في النهاية']])}${
    section === 'grammar' ? row('count', 'عدد الأسئلة', TRAINING_COUNTS.map(n => [n, n || 'الكل'])) : ''}</section>`;
}
function bindTrainingBar(container, section, draw) {
  for (const button of container.querySelectorAll('[data-training]')) button.onclick = () => {
    const { training: key, value } = button.dataset;
    keepTraining(section, { [key]: key === 'from' ? value : key === 'late' ? value === 'true' : Number(value) });
    draw(container);
    container.querySelector(`[data-training="${key}"][data-value="${value}"]`)?.focus({ preventScroll: true });
  };
}

// The few of one list stand evenly among the many of the other.
function amongThem(many, few) {
  const out = [], step = (many.length + 1) / (few.length + 1);
  let at = 0;
  many.forEach((q, i) => { while (at < few.length && i >= Math.round(step * (at + 1))) out.push(few[at++]); out.push(q); });
  return [...out, ...few.slice(at)];
}
// Every source keeps its own attempt. The names of the first ones are older than the choice and stay, so nothing of a student's is lost.
const ruleKey = (id, from) => `grammar-rule:${from}1:${id}`;
const ruleFromKey = key => Object.keys(TRAINING_FROM).find(from => key.startsWith(`grammar-rule:${from}1:`)) || 'models';
function rulePool(topic, from) {
  const own = from === 'models' ? [] : (window.SIMULATOR_BANK || []).filter(q => q.rule === topic.id);
  return from === 'models' ? topic.questions : from === 'own' ? own : uniqueQuizQuestions([...topic.questions, ...own]);
}
function ruleSample(topic, { from, count }) {
  const pool = rulePool(topic, from), some = Math.min(count || pool.length, pool.length);
  const asked = askedOrder();   // what the student has not met comes first
  if (from !== 'mix' || some === pool.length) return newFirst(pool, asked).slice(0, some);
  const own = pool.filter(q => q.modelId === 'simulator-bank'), models = pool.filter(q => q.modelId !== 'simulator-bank');
  const ours = Math.min(own.length, Math.max(Math.floor(some / 2), some - models.length));
  return pickRandomSample([...newFirst(own, asked).slice(0, ours), ...newFirst(models, asked).slice(0, some - ours)], some);
}
// An attempt that was left goes on with its own questions, whatever is chosen now; a new one follows the choice.
function openTraining(config, pool, fresh) {
  const saved = getSavedRunnerProgress(config.progressKey);
  if (!saved || saved.completed) { startRunner({ ...config, ...fresh() }); return; }
  const asked = new Set(saved.questionOrder || []), left = pool.filter(q => asked.has(`${q.modelId || ''}::${q.id}`));
  showRunnerResumeDialog({ ...config, questions: left.length ? left : pool, fresh }, saved);
}

/* ---------- the reading questions of the platform ---------- */
const READING_KINDS = [
  ['pronouns', /\bpronoun\b|\brefers? to\b/i], ['vocabulary', /closest in meaning|^The word|can replace|\bmean by\b/i],
  ['linking', /\bPassage [AB]\b|\bboth (writers|passages)\b|\btwo writers\b/i], ['agreement', /\bTRUE\b|\bNOT (mentioned|advise|recommend)\b/],
  ['idea', /best title|main (idea|lesson)|mainly about|message of/i],
  ['opinion', /writer’s (opinion|attitude|purpose)|does the (writer|editor)\b.*\b(think|suggest|advise|want|say|compare|like|mention|make)\b/i]
];
let ownReading = null;
function platformReading() {
  if (ownReading?.of === window.READING_SKILL_BANK) return ownReading;
  const skills = {}, texts = new Map(), put = (skill, q) => {
    (skills[skill] ||= []).push(q);
    if (!texts.has(q.passageId)) texts.set(q.passageId, []);
    if (!texts.get(q.passageId).some(other => other.id === q.id)) texts.get(q.passageId).push(q);
  };
  for (const skill of window.READING_SKILL_BANK || []) for (const q of skill.questions) if (!q.modelId) put(skill.id, q);
  const written = (window.SIMULATOR_BANK || []).filter(q => q.section === 'reading' && q.only !== 'exam').map(q => [READING_KINDS.find(([, words]) => words.test(q.prompt))?.[0] || 'information', q]);
  for (const [skill, q] of written) put(skill, q);
  const order = id => Number(String(id).split('-').pop()) || 0;
  ownReading = { of: window.READING_SKILL_BANK, skills, written, passages: [...texts].map(([key, questions]) => ({ key, title: questions[0].pieceName, questions: questions.sort((a, b) => order(a.id) - order(b.id)) })) };
  return ownReading;
}
const READING_PART_MOST = 40;
function readingSkillParts(skill, from) {
  if (from === 'models') return skill.parts.map(part => part.filter(q => q.modelId));
  const { skills, written } = platformReading();
  if (from === 'mix') {   // the parts stay as they are, and a short one takes more from the platform
    const more = written.filter(([kind]) => kind === skill.id).map(([, q]) => q);
    return skill.parts.map(part => amongThem(part, more.splice(0, Math.max(0, READING_PART_MOST - part.length))));
  }
  // The passages written later make parts of their own, so the parts a student has done stay what they were.
  const own = [...skills[skill.id] || []].sort((a, b) => a.passageId.localeCompare(b.passageId)), share = list => { const parts = Math.ceil(list.length / READING_PART_MOST); return Array.from({ length: parts }, (_, i) => list.slice(Math.round(list.length * i / parts), Math.round(list.length * (i + 1) / parts))); };
  return [...share(own.filter(q => !q.only)), ...share(own.filter(q => q.only))];
}
function readingPassageTopics(from) {
  const all = platformReading().passages, of = later => all.filter(passage => Boolean(passage.questions[0].only) === later);
  const own = [{ id: 'platform-new', title: 'قطع جديدة بمستوى النماذج', passages: of(true) }, { id: 'platform', title: 'قطع من إعداد المنصة', passages: of(false) }].filter(topic => topic.passages.length);
  return [...(from === 'own' ? [] : window.READING_PASSAGE_BANK || []), ...(from === 'models' ? [] : own)];
}

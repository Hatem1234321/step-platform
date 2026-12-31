/* The training page: the STEP synonyms, and the practice of reading, grammar and listening that used to stand among the lessons.
   Synonyms are learnt in ten groups, by cards or by choices as the student likes. What is asked is always the synonym; the translation stands small under it once answered. A word is known once it was right on one day, and settled after a second day.
   What was wrong, or not known on a card, goes to its own part of the bank of mistakes and leaves it by the bank's own rule. */
const TRAINING_ICON = '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r=".700" fill="currentColor"/></svg>';
const TRAINING_TABS = { words: 'مترادفات ستيب', reading: 'القراءة', grammar: 'القرامر', listening: 'الاستماع' };
let activeTrainingTab = 'words';

function openTrainingTab(tab) {
  if (!Object.hasOwn(TRAINING_TABS, tab)) return;
  activeTrainingTab = tab;
  if (activeNav === 'training') renderTrainingSection(); else navigateTo('training');
}
function renderTrainingSection() {
  const list = document.getElementById('trainingList');
  if (!list) return;
  for (const button of document.querySelectorAll('[data-training-tab]')) {
    const tab = button.dataset.trainingTab, on = tab === activeTrainingTab, label = tab === 'words' ? TRAINING_TABS.words : stepLayout.text('units', tab);
    button.classList.toggle('accent-btn', on);
    button.classList.toggle('subtle-box', !on);
    button.setAttribute('aria-pressed', String(on));
    const words = button.querySelector('span');
    if (words.textContent !== label) words.textContent = label;
  }
  ({ words: renderWordsTraining, reading: renderReadingPractice, grammar: renderGrammarTraining, listening: renderListeningTrainingLinks })[activeTrainingTab](list);
}

/* ---------- the words ---------- */
const WORDS = (window.STEP_SYNONYMS || []).map(([group, key, word, senses, asked, line]) => ({ group, key, word, asked, line,
  senses: senses.map(([answer, meaning]) => { const [own, told = ''] = meaning.split(' · '); return { answer, meaning: own, told: told.replace(/^جوابها: /, '') }; }) }));
const WORD_BY_KEY = new Map(WORDS.map(word => [word.key, word]));
const WORD_GROUPS = [...new Set(WORDS.map(word => word.group))];
const wordGroups = () => WORD_GROUPS;
const wordsOf = group => WORDS.filter(word => word.group === Number(group));
const wordCount = n => arabicCount(n, 'كلمة واحدة', 'كلمتان', 'كلمات', 'كلمة');
const WORD_HINTS = ['من القطع المكررة 1 إلى 9', 'من القطع المكررة 10 إلى 17', 'من القطع المكررة 18 إلى 20 والنماذج', ...Array(5).fill('من أسئلة النماذج'), ...Array(2).fill('من بقية الملف')];
const WORDS_FILE = 'pdf/' + encodeURIComponent('مترادفات ستيب 1448.pdf');

const wordFile = group => 'pdf/' + encodeURIComponent(`مترادفات ستيب - المجموعة ${group}.pdf`);
const WORD_WAYS = { cards: 'بطاقات', choices: 'خيارات' };
// Should the file of the words fail to load once, nothing of a student's is dropped.
function cleanSynonyms(raw) {
  const from = raw && typeof raw === 'object' ? raw : {}, known = key => WORDS.length ? WORD_BY_KEY.has(key) : /^[a-z-]{1,60}$/.test(key), keys = list => (Array.isArray(list) ? list : []).filter(known);
  return {
    way: Object.hasOwn(WORD_WAYS, from.way) ? from.way : 'cards',
    ...(from.guided === true ? { guided: true } : {}),   // the cards were explained once
    once: Object.fromEntries(Object.entries(from.once || {}).filter(([key, day]) => known(key) && /^\d{4}-\d\d-\d\d$/.test(day))),
    sure: keys(from.sure),
    left: Object.fromEntries(Object.entries(from.left || {}).filter(([group, at]) => (WORDS.length ? WORD_GROUPS.includes(Number(group)) : /^\d+$/.test(group)) && keys(at?.queue).length).map(([group, at]) => [group, { queue: keys(at.queue), missed: keys(at.missed) }]))
  };
}
const wordsKept = () => state.synonyms ||= cleanSynonyms();
const keepWords = change => { Object.assign(wordsKept(), change); saveState(); };

function wordRight(key) {
  const kept = wordsKept(), today = formatFutureDateISO(0);
  if (!kept.sure.includes(key)) {
    if (!kept.once[key]) kept.once[key] = today;
    else if (kept.once[key] !== today) { delete kept.once[key]; kept.sure.push(key); }
  }
  noteMistakeSuccess('words', key);
}
function wordWrong(key) {
  const kept = wordsKept();
  delete kept.once[key];
  kept.sure = kept.sure.filter(other => other !== key);
  addQuestionToMistakes('words', { id: key });
}
function wordStand(words) {
  const kept = wordsKept(), sure = words.filter(word => kept.sure.includes(word.key)).length;
  return { all: words.length, sure, known: sure + words.filter(word => kept.once[word.key]).length };
}

/* ---------- how a word is shown: its synonym first, the translation small under it, then a sentence from a passage ---------- */
function markWord(line, word) {
  const own = word.split(' / ')[0], stem = own.slice(0, Math.max(3, own.length - (own.length > 5 ? 2 : 1))).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]/g, '[ -]');
  return escapeHtml(line).replace(new RegExp(`\\b${stem}[\\w-]*`, 'i'), '<b>$&</b>');
}
const wordSenses = (word, lead = '') => word.senses.map(({ answer, meaning, told }) => `<div class="word-sense"><strong dir="ltr" lang="en">${lead}${escapeHtml(answer)}</strong>
    <p><span data-as-is>${escapeHtml(meaning)}</span>${told ? `<br><span>ومعنى الجواب:</span> <span data-as-is>${escapeHtml(told)}</span>` : ''}</p></div>`).join('');
const wordLine = word => word.line ? `<p class="word-line" dir="ltr">${markWord(word.line, word.word)}</p>` : '';
// Under an answered question, where other questions have their explanation.
function wordAnswer(key) {
  const word = WORD_BY_KEY.get(key);
  return word ? `<div class="word-answer">${wordSenses(word, `${escapeHtml(word.word)} = `)}${wordLine(word)}</div>` : '';
}

/* ---------- the page of the words ---------- */
const wordsTold = ({ known, sure, all }) => `<p>عرفت <b>${known}</b> من ${all}${sure ? `، وثبتت <b>${sure}</b>` : ''}</p>
  <div class="word-track" aria-hidden="true"><i style="width:${100 * known / all}%"></i><i style="width:${100 * sure / all}%"></i></div>`;
function renderWordsTraining(container) {
  const kept = wordsKept(), bank = (state.mistakes.words || []).length;
  container.innerHTML = fullTrainingCard('words') + `<section class="surface-card training-setup"><div class="words-stand">${wordsTold(wordStand(WORDS))}<small>الكلمة تثبت إذا عرفتها في يومين مختلفين.</small>
      <div class="words-acts">${bank ? `<button type="button" class="elevated-box" onclick="openWordMistakes()">أخطائي (${bank})</button>` : ''}<a class="elevated-box" href="${WORDS_FILE}" target="_blank" rel="noopener">فتح الملف</a>${planTakesWords() ? `<button type="button" class="elevated-box" onclick="openWordsInPlan()">${planHasWords() ? 'غيّر توزيعها في خطتي' : 'أضفها لخطتي'}</button>` : ''}</div></div></section>` + `
    <div class="rule-training-grid">${WORD_GROUPS.map((group, i) => {
      const words = wordsOf(group), stand = wordStand(words), open = kept.left[group] || getSavedRunnerProgress(wordQuizKey(group)), done = stand.sure === stand.all;
      return `<article class="surface-card rounded-2xl p-4 word-group" data-completed-lesson="${Number(done)}"><h3 class="font-bold">المجموعة ${group}</h3>
        <small>${wordCount(words.length)} ${WORD_HINTS[i]}</small>${wordsTold(stand)}
        <div class="word-group-acts"><button type="button" class="accent-btn" onclick="openWordGroup('${group}')" aria-label="${open ? 'أكمل' : 'ابدأ'} المجموعة ${group}">${open ? 'أكمل' : 'ابدأ'}</button><a class="elevated-box" href="${wordFile(group)}" target="_blank" rel="noopener" aria-label="ملف المجموعة ${group}">الملف</a></div></article>`;
    }).join('')}</div>`;
}

// "way" is cards, quiz or game; without it the student is asked. "choices" leaves only quiz and game to choose from.
function openWordGroup(group, way = '') {
  const words = wordsOf(group), title = `المجموعة ${group}`;
  if (!words.length) return;
  const kept = wordsKept(), saved = getSavedRunnerProgress(wordQuizKey(group));
  if (!way) { askWordWay(title, chosen => openWordGroup(group, chosen), { cards: kept.left[group]?.queue.length, saved: Boolean(saved && !saved.completed) }); return; }
  keepWords({ way: way === 'cards' ? 'cards' : 'choices' });
  if (way === 'cards') { openWordCards({ title, keys: words.map(word => word.key), group: Number(group) }); return; }
  openTraining({ mode: 'synonyms_training', section: 'words', sectionLabel: TRAINING_TABS.words, title, progressKey: wordQuizKey(group), way: way === 'choices' ? '' : way }, wordQuestions(words), () => mixedWordQuiz(words));
}
// From the home page a quiz that was left goes on, whatever way is chosen now.
function continueWordQuiz(group) { openTrainingTab('words'); openWordGroup(group, 'choices'); }

/* ---------- choices: the synonym of every word, asked as the exam asks it ---------- */
const wordQuizKey = group => `synonyms:${group}`;
function wordQuestions(words) {
  return words.flatMap(word => word.asked.map(([answer, wrong, ref], i) => ({ id: `word:${word.key}:a${i}`, section: 'words', synonym: word.key, mistakeBucket: 'words', ref,
    prompt: `The word “${word.word}” is closest in meaning to:`, options: [answer, ...wrong], correctIndex: 0,
    explanation: word.senses.map(sense => `${word.word} = ${sense.answer} (${sense.meaning})`).join('، ') })));
}
function mixedWordQuiz(words) {
  const mixed = list => pickRandomSample(list, list.length), questions = mixed(wordQuestions(words));
  return { questions, choiceOrders: Object.fromEntries(questions.map(q => [`::${q.id}`, mixed([0, 1, 2, 3])])) };
}
// A word is right in a quiz once all that the quiz asks about it is right. Returns true for a wrong answer, as the bank of mistakes expects.
function noteWordAnswer(q, chosen) {
  if (chosen !== q.correctIndex) { wordWrong(q.synonym); return true; }
  if (runnerSession.questions.every(other => other.synonym !== q.synonym || runnerSession.answers[other.id] === other.correctIndex)) wordRight(q.synonym);
  return false;
}

/* ---------- cards ---------- */
let wordCards = null;
const WORD_CALLS = ['ما مرادفها؟', 'لها مرادفان، ما هما؟', 'لها ثلاثة مرادفات، ما هي؟'];
function openWordCards({ title, keys, group = 0, bank = false }) {
  const left = group && wordsKept().left[group], own = new Set(keys);
  wordCards = { title, group, bank, total: keys.length, queue: left ? left.queue.filter(key => own.has(key)) : [...keys], missed: left ? [...left.missed] : [], shown: false };
  closeLessonVideo();
  if (!window.stepPreview) {
    const now = history.state && typeof history.state === 'object' ? history.state : {}, index = Number.isInteger(now.stepIndex) ? now.stepIndex : 0;
    history.replaceState({ ...now, stepView: activeNav, stepIndex: index }, '');
    history.pushState({ ...now, stepView: activeNav, stepIndex: index + 1, stepRunner: true }, '');
  }
  const view = ensureQuizRunnerView();
  view.dataset.runnerLayout = 'cards';
  view.innerHTML = `<div class="word-cards"><header class="surface-card"><div><h1>${escapeHtml(title)}</h1><p id="wordCardsTold" role="status"></p></div><button type="button" id="wordSound" class="elevated-box" aria-label="الصوت" onclick="switchWordSound()"></button><button type="button" id="wordCardsExit" class="elevated-box" onclick="leaveWordCards()">خروج</button>
      <div class="word-track" aria-hidden="true"><i></i></div></header><main id="wordCard" tabindex="-1"></main><footer class="surface-card" id="wordCardActs"></footer></div>`;
  view.classList.remove('hidden');
  document.getElementById('mainApp').classList.add('hidden');
  document.body.classList.add('quiz-running');
  drawWordSound();
  if (wordsKept().guided) drawWordCard(); else drawWordGuide();
  resetScrollToTop();
}
/* Shown once in a student's life, before the first card: three small cards do what they tell. */
const WORD_TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>', WORD_CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
function drawWordGuide() {
  const card = document.getElementById('wordCard'), row = (kind, name, told, sign = '') => `<li><i class="guide-stage" data-does="${kind}" aria-hidden="true"><i class="guide-card"><b></b><b>${sign}</b></i></i><div><strong>${name}</strong><p>${told}</p></div></li>`;
  document.getElementById('wordCardsTold').textContent = `0 من ${wordCards.total}`;
  card.dataset.stage = 'guide';
  card.innerHTML = `<section class="surface-card word-guide"><h2>كيف تستخدم البطاقات؟</h2><ul>${row('turn', 'اضغط البطاقة', 'تنقلب وتشوف المرادف وراها.')}${row('right', 'اسحبها يمين إذا عرفتها', 'وتجيك اللي بعدها.', WORD_TICK)}${row('left', 'اسحبها يسار إذا ما عرفتها', 'ترجع لك بعد شوي، وتُحفظ في بنك الأخطاء.', WORD_CROSS)}</ul></section>`;
  document.getElementById('wordCardActs').innerHTML = '<button type="button" class="accent-btn" onclick="endWordGuide()">فهمت، ابدأ</button>';
  card.focus({ preventScroll: true });
}
function endWordGuide() { if (!wordCards) return; keepWords({ guided: true }); wordSound('turn'); drawWordCard(); }
/* Sounds are made here, without files: paper for a turn, a rising pair for known, a low one for not known. The switch is the same as the quiz game's. */
let wordAudio = null;
const wordSilent = () => Boolean(state.quizGame?.silent);
function wordSound(kind) {
  if (wordSilent()) return;
  try {
    const Kind = window.AudioContext || window.webkitAudioContext;
    if (!wordAudio) { if (!Kind) return; wordAudio = new Kind(); }
    const audio = wordAudio;
    if (audio.state === 'suspended') audio.resume();
    const shape = (at, long, loud) => { const g = audio.createGain(), t = audio.currentTime + at; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + .014); g.gain.exponentialRampToValueAtTime(.0001, t + long); g.connect(audio.destination); return [g, t]; };
    const tone = (hz, at, long, loud, to = hz) => { const [g, t] = shape(at, long, loud), o = audio.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + long); o.connect(g); o.start(t); o.stop(t + long + .02); };
    const paper = (at, long, loud, from, to) => {
      const [g, t] = shape(at, long, loud), noise = audio.createBufferSource(), band = audio.createBiquadFilter(), data = audio.createBuffer(1, Math.ceil(audio.sampleRate * long), audio.sampleRate), line = data.getChannelData(0);
      for (let i = 0; i < line.length; i++) line[i] = Math.random() * 2 - 1;
      noise.buffer = data; band.type = 'bandpass'; band.Q.value = .9; band.frequency.setValueAtTime(from, t); band.frequency.exponentialRampToValueAtTime(to, t + long);
      noise.connect(band).connect(g); noise.start(t);
    };
    ({ turn: () => { paper(0, .17, .16, 900, 3200); paper(.15, .07, .1, 2600, 1300); },
      known: () => { paper(0, .16, .1, 1200, 3600); tone(587, .03, .2, .1); tone(880, .11, .3, .1); },
      missed: () => { paper(0, .16, .1, 2600, 900); tone(247, .03, .28, .12, 185); },
      end: () => [523, 659, 784, 1047].forEach((hz, i) => tone(hz, i * .09, .42, .09)) })[kind]?.();
  } catch { /* a browser without sound loses nothing else */ }
}
function drawWordSound() {
  const button = document.getElementById('wordSound'), on = !wordSilent();
  button.setAttribute('aria-pressed', String(on));
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;
}
function switchWordSound() {
  state.quizGame = { ...(state.quizGame || { best: {}, met: {} }), silent: !wordSilent() };
  saveState();
  drawWordSound();
  wordSound('known');
}
// The report of a card, at its top left on both sides; from the front it does not tell the synonym.
function wordReport(word, told) {
  const context = { kind: 'question', card: true, question_id: 'synonym:' + word.key, model_id: 'synonyms', model: TRAINING_TABS.words, section: 'words', number: String(WORDS.indexOf(word) + 1), prompt: word.word + (told ? ' = ' + word.senses.map(sense => sense.answer).join(' / ') : '') };
  return `<button type="button" class="word-report" aria-label="الإبلاغ عن البطاقة" data-report="${escapeHtml(JSON.stringify(context))}"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 22V3Q9 1 13 3T21 3V14Q17 16 13 14T5 14"/></svg><span>إبلاغ</span></button>`;
}
/* A pile of cards: the word stands in the middle of the front, its synonym on the back. What was the top card is handed over in "old" and leaves while the next one rises from the pile. */
function drawWordCard(old = null) {
  const { queue, total } = wordCards, card = document.getElementById('wordCard'), acts = document.getElementById('wordCardActs'), done = total - new Set(queue).size;
  document.getElementById('wordCardsTold').textContent = `${done} من ${total}`;
  document.querySelector('.word-cards .word-track i').style.width = 100 * done / total + '%';
  if (!queue.length) { drawWordsEnd(card, acts); return; }
  const word = WORD_BY_KEY.get(queue[0]), place = word.asked.find(asked => asked[2]), name = escapeHtml(word.word);
  card.dataset.stage = 'asked';
  card.innerHTML = `<div class="word-pile" data-under="${Math.min(new Set(queue).size - 1, 2)}"><article class="word-one" data-side="front"><div class="word-flip">
      <section class="word-face word-front"><i class="word-mark" aria-hidden="true"></i><i class="word-mark" aria-hidden="true"></i>${wordReport(word)}<h2 dir="ltr" lang="en">${name}</h2><p class="word-asks">${WORD_CALLS[word.senses.length - 1]}</p></section>
      <section class="word-face word-back" tabindex="-1" inert><i class="word-mark" aria-hidden="true"></i>${wordReport(word, true)}<div class="word-told"><p class="word-again" dir="ltr" lang="en">${name}</p>${wordSenses(word)}${wordLine(word)}</div>${place ? questionPlaceButton({ ref: place[2] }) : ''}</section></div>
      <div class="word-verdict" data-for="known" aria-hidden="true">${WORD_TICK}<span>عرفتها</span></div><div class="word-verdict" data-for="missed" aria-hidden="true">${WORD_CROSS}<span>ما عرفتها</span></div></article></div>`;
  if (old) {
    old.classList.add('is-leaving');
    old.inert = true;
    old.addEventListener('animationend', event => { if (event.target === old) old.remove(); });
    setTimeout(() => old.remove(), 600);
    card.firstElementChild.append(old);
  }
  acts.innerHTML = '<button type="button" class="accent-btn" onclick="flipWord()">اقلب البطاقة</button>';
  card.focus({ preventScroll: true });
}
// The card turns both ways; once its back was seen, the student says whether the synonym was known.
function flipWord() {
  const one = document.querySelector('#wordCard .word-one:not(.is-leaving)');
  if (!wordCards || !one) return;
  wordSound('turn');
  const back = one.dataset.side === 'front', [front, behind] = one.querySelectorAll('.word-face');
  one.dataset.side = back ? 'back' : 'front';
  front.inert = back;
  behind.inert = !back;
  document.getElementById('wordCard').dataset.stage = back ? 'told' : 'asked';
  if (!wordCards.shown) {
    wordCards.shown = true;
    document.getElementById('wordCardActs').innerHTML = '<button type="button" class="accent-btn" onclick="tellWord(true)">عرفته</button><button type="button" class="elevated-box" onclick="tellWord(false)">ما عرفته</button>';
  }
  (back ? behind : document.getElementById('wordCard')).focus({ preventScroll: true });
}
function drawWordsEnd(card, acts) {
  const { title, total, missed, group } = wordCards, words = missed.map(key => WORD_BY_KEY.get(key));
  card.dataset.stage = 'end';
  card.innerHTML = `<section class="surface-card word-end"><h2>${words.length ? `عرفت ${total - words.length} من ${total}` : 'عرفتها كلها'}</h2><p class="word-asks">${words.length ? 'هذه الكلمات محفوظة لك في بنك الأخطاء.' : 'ارجع لها في يوم ثانٍ حتى تثبت.'}</p>${words.length ? wordTable(words) : ''}</section>`;
  acts.innerHTML = `${words.length ? '<button type="button" class="accent-btn" onclick="repeatMissedWords()">راجعها الآن</button>' : ''}${group ? `<button type="button" class="${words.length ? 'elevated-box' : 'accent-btn'}" onclick="quizWordGroup(${group})">اختبرني بالخيارات</button>` : ''}`;
  acts.hidden = !acts.childElementCount;
  card.focus({ preventScroll: true });
}
/* A word that was not known comes back after five others, and only the first answer of a round is remembered. A card left before its answer was told stays as it was. */
function tellWord(known) {
  const cards = wordCards;
  if (!cards?.shown) return;
  wordSound(known ? cards.queue.length === 1 ? 'end' : 'known' : 'missed');
  const key = cards.queue.shift(), old = document.querySelector('#wordCard .word-one:not(.is-leaving)');
  if (known) { if (!cards.missed.includes(key)) wordRight(key); }
  else { if (!cards.missed.includes(key)) { cards.missed.push(key); wordWrong(key); } cards.queue.splice(5, 0, key); }
  cards.shown = false;
  if (cards.group) {
    const left = wordsKept().left;
    if (cards.queue.length) left[cards.group] = { queue: [...cards.queue], missed: [...cards.missed] };
    else { delete left[cards.group]; noteInPlan('task:words:' + cards.group); }
  } else if (cards.bank && !cards.queue.length) noteInPlan('task:mistakes');
  saveState();
  if (old) old.dataset.told = known ? 'known' : 'missed';
  drawWordCard(old);
}
function repeatMissedWords() {
  if (!wordCards?.missed.length) return;
  const keys = [...wordCards.missed];
  wordCards = { ...wordCards, group: 0, total: keys.length, queue: keys, missed: [], shown: false, bank: false };
  document.getElementById('wordCardActs').hidden = false;
  drawWordCard();
}
function quizWordGroup(group) { closeWordCards(); openWordGroup(group, 'choices'); }
// The step that opened the cards is taken back, so the next "back" leads to the page before this one.
function leaveWordCards() { if (history.state?.stepRunner && !window.stepPreview) history.back(); else closeWordCards(); }
function closeWordCards({ fromHistory = false } = {}) {
  if (!wordCards) return false;
  wordCards = null;
  if (!fromHistory && history.state?.stepRunner) history.replaceState({ ...history.state, stepRunner: false, stepView: activeNav }, '');
  document.body.classList.remove('quiz-running');
  document.getElementById('quizRunnerView')?.classList.add('hidden');
  document.getElementById('mainApp')?.classList.remove('hidden');
  renderAll();
  resetScrollToTop();
  return true;
}
/* Pulled right the card is known, pulled left it is not, whichever side it shows; let go too early it goes back. Up and down still scrolls the page. */
let wordPull = null, wordPulled = 0;
document.addEventListener('pointerdown', event => {
  const one = wordCards && event.isPrimary && !event.button && event.target instanceof Element && event.target.closest('.word-one:not(.is-leaving)');
  wordPull = one && !event.target.closest('button') ? { one, id: event.pointerId, x: event.clientX, y: event.clientY, by: 0, far: Math.min(120, one.offsetWidth * .28), trail: [] } : null;
});
document.addEventListener('pointermove', event => {
  const pull = wordPull;
  if (!pull || event.pointerId !== pull.id) return;
  const by = event.clientX - pull.x, down = event.clientY - pull.y;
  if (!pull.on) {
    if (Math.abs(down) > 12 && Math.abs(down) > Math.abs(by)) { wordPull = null; return; }
    if (Math.abs(by) < 8 || Math.abs(by) < Math.abs(down)) return;
    pull.on = true;
    pull.one.classList.add('is-pulled');
    try { pull.one.setPointerCapture(pull.id); } catch { /* the finger already left */ }
  }
  pull.by = by;
  pull.trail = [...pull.trail.filter(([at]) => event.timeStamp - at < 90), [event.timeStamp, by]];
  layWordPull(pull.one, by, pull.far);
});
function layWordPull(one, by, far) {
  one.style.setProperty('--x', by + 'px');
  one.style.setProperty('--turn', Math.max(-9, Math.min(9, by / 22)) + 'deg');
  one.style.setProperty('--known', Math.max(0, Math.min(1, by / far)));
  one.style.setProperty('--missed', Math.max(0, Math.min(1, -by / far)));
}
function endWordPull(event) {
  const pull = wordPull;
  if (!pull || event.pointerId !== pull.id) return;
  wordPull = null;
  if (!pull.on) return;
  wordPulled = performance.now();
  pull.one.classList.remove('is-pulled');
  const [first, last] = [pull.trail[0], pull.trail.at(-1)], pace = first && last[0] > first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : 0;
  const gone = event.type === 'pointerup' && (Math.abs(pull.by) >= pull.far && pace * Math.sign(pull.by) > -.2 || Math.abs(pull.by) > 34 && pace * Math.sign(pull.by) > .55);
  if (!gone || !wordCards || !pull.one.isConnected) { layWordPull(pull.one, 0, 1); return; }
  wordCards.shown = true;
  tellWord(pull.by > 0);
}
document.addEventListener('pointerup', endWordPull);
document.addEventListener('pointercancel', endWordPull);
document.addEventListener('click', event => {
  if (performance.now() - wordPulled < 250) return;   // the click that ends a pull
  if (wordCards && event.target instanceof Element && event.target.closest('.word-one:not(.is-leaving)') && !event.target.closest('button')) flipWord();
});
document.addEventListener('keydown', event => {
  if (!wordCards || event.repeat || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('.reader')) return;
  if ([' ', 'Enter'].includes(event.key) && !event.target.closest?.('button, a')) { event.preventDefault(); if (document.querySelector('.word-guide')) endWordGuide(); else flipWord(); return; }
  if (['1', '2', '١', '٢'].includes(event.key)) document.querySelectorAll('#wordCardActs button')['1١'.includes(event.key) ? 0 : 1]?.click();
});

/* ---------- the words in the bank of mistakes ---------- */
const wordTable = (words, drop) => `<ul class="word-table">${words.map(word => `<li><bdi dir="ltr" lang="en">${escapeHtml(word.word)}</bdi><bdi dir="ltr" lang="en">${escapeHtml(word.senses.map(sense => sense.answer).join(' / '))}</bdi><span data-as-is>${escapeHtml(word.senses.map(sense => sense.meaning).join('، '))}</span>${drop ? drop(word) : ''}</li>`).join('')}</ul>`;
const wordMistakes = () => (state.mistakes.words || []).filter(item => WORD_BY_KEY.has(item.id));
function openWordMistakes() { activeMistakeTab = 'words'; navigateTo('mistakes'); }
function renderWordMistakes(container) {
  const items = new Map(wordMistakes().map(item => [item.id, item]));
  container.innerHTML = !items.size ? `<div class="surface-card rounded-2xl p-8 text-center space-y-2"><div class="text-base font-bold">لا توجد كلمات محفوظة هنا</div>
      <p class="text-xs" style="color: var(--text-muted);">أي كلمة تخطئ في مرادفها أو ما تعرفه تُضاف هنا تلقائيًا.</p></div>`
    : `<section class="surface-card word-bank">${wordTable([...items.keys()].map(key => WORD_BY_KEY.get(key)), word =>
      `<div>${items.get(word.key).rightAt ? '<small>عرفتها مرة، وتبقى مرة</small>' : ''}<button type="button" onclick="clearMistakeItem('words','${word.key}')" aria-label="إزالة ${escapeHtml(word.word)} من البنك">إزالة</button></div>`)}</section>`;
}
// Words that were right today already wait for another day, unless nothing else is left.
function reviewWordMistakes() {
  const items = wordMistakes(), due = items.filter(mistakeIsDue), words = (due.length ? due : items).map(item => WORD_BY_KEY.get(item.id));
  if (!words.length) { showToast('لا توجد كلمات محفوظة هنا.'); return; }
  const title = 'مراجعة أخطاء المترادفات';
  askWordWay(title, way => {
    keepWords({ way: way === 'cards' ? 'cards' : 'choices' });
    if (way === 'cards') openWordCards({ title, keys: words.map(word => word.key), bank: true });
    else startRunner({ mode: 'mistakes_review', section: 'words', sectionLabel: TRAINING_TABS.words, title, lessonId: null, way, ...mixedWordQuiz(words) });
  });
}
function printWordMistakes() {
  const words = wordMistakes().map(item => WORD_BY_KEY.get(item.id));
  if (!words.length) { showToast('لا توجد كلمات محفوظة هنا.'); return; }
  const title = 'أخطائي في المترادفات';
  putOnPaper(title, `<h1 dir="rtl">${title}</h1><ol class="print-words" dir="ltr">${words.map(word => `<li><b>${escapeHtml(word.word)}</b><i></i></li>`).join('')}</ol>
    <section class="print-key"><h1 dir="rtl">المرادفات</h1><ol class="print-words" dir="ltr">${words.map(word => `<li><b>${escapeHtml(word.word)}</b><span>${escapeHtml(word.senses.map(sense => sense.answer).join(' / '))}</span><span dir="rtl">${escapeHtml(word.senses.map(sense => sense.meaning).join('، '))}</span></li>`).join('')}</ol></section>`);
}

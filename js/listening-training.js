/* Listening practice inside the platform. These recordings are set apart from the simulator, so that practising them does not give an exam away.
   Unlike in the exam, the student can stop, go back, slow down and hear again. The words are shown once every question of the recording is answered,
   and the part that proves the answer is marked in them. */
const LISTENING_TRAINING = [
  { id: 'talks', title: 'محادثات', hint: 'شخصان يتحدثان. انتبه لمن يصحّح كلامه وللأرقام المتقاربة.', ids: ['pharmacy', 'luggage', 'phoneplan', 'missedclass', 'neighbours', 'trip'] },
  { id: 'lectures', title: 'محاضرات قصيرة', hint: 'متحدث واحد. ابحث عن الفكرة الرئيسة ثم التفاصيل.', ids: ['eiffel', 'camel', 'barcode', 'sleepcycles'] },
  { id: 'notices', title: 'إعلانات', hint: 'مواعيد وأماكن تتغير. ركّز على آخر ما يقال.', ids: ['dates', 'gatechange'] }
];
const LISTENING_TRAINING_IDS = new Set(LISTENING_TRAINING.flatMap(kind => kind.ids).map(id => 'listen-' + id));
// The words that prove each answer, question by question, as they are said in the recording.
const LISTENING_PROOFS = {
  pharmacy: ['One of these twice a day', 'If you stop early, the infection comes back', 'you may feel a little sleepy at first'],
  luggage: ['I had fifty minutes to change planes, and I only just made it myself', 'We can have it at your hotel by seven', 'I would get some sleep, if I were you'],
  phoneplan: ['The first three months were at a special price. That ended in September', 'You called Turkey twice last month. Calls abroad are not included', 'there is a charge of sixty, until January', 'After that, you are free to go'],
  missedclass: ['The one day I sleep in', 'Chapter five counts for almost half of it', 'they look like something a spider wrote', 'Half past four, but come at four'],
  neighbours: ['I have turned a blind eye for months, but last night was the last straw', 'I would have an enemy above my head for years', 'Now they send her a message before every party', 'I suppose it is worth a try. Do you still have the recipe for that lemon one?'],
  trip: ['you have to be eighteen by the day we leave, which is the first', 'Doctor Weiss is flying out later than the rest of us, on the sixth', 'In the science building, but be quick'],
  eiffel: ['it had become too valuable as a radio station to be destroyed', 'it kept that title for forty-one years', 'On a hot summer day, the metal grows'],
  camel: ['The hump is made of fat', 'A camel’s body can go from thirty-four at night to more than forty in the afternoon', 'A camel can lose a quarter of its weight in water and carry on walking', 'about nine camels out of ten have only one'],
  barcode: ['He had learned Morse code as a boy', 'neither of them existed at a price that a shop could pay', 'By the time they did, his patent had run out'],
  sleepcycles: ['It is much more like a journey with several stations', 'Then comes deep sleep, when your body repairs itself. If somebody wakes you at that point, you may not even know what day it is', 'He loses most of his dreaming', 'or, in the case of the back row, more active'],
  dates: ['The test that was planned for Monday has been moved to Wednesday', 'Unit seven will not be tested', 'read pages sixty-four to seventy-one', 'The heating in here has broken down again'],
  gatechange: ['go straight to gate B twenty-two', 'You have been given seats on the next one', 'your bags will arrive on belt seven']
};
const LISTENING_SPEEDS = [[.75, 'بطيء'], [.9, 'أبطأ قليلًا'], [1, 'عادي']];
const listeningTrainingKey = id => 'listening-training:' + id;
const listeningTrainingQuestions = id => (window.LISTENING_BANK || []).filter(q => q.passageId === 'listen-' + id);

function listeningTrainingCards() {
  const all = LISTENING_TRAINING.flatMap(kind => kind.ids), finished = all.filter(id => state.completedQuizzes.includes(listeningTrainingKey(id))).length;
  return `<div class="surface-card rounded-2xl p-4 sm:p-5 space-y-2"><h2 class="font-bold text-base">تدريب الاستماع داخل المنصة</h2>
      <p class="text-xs sm:text-sm leading-6" style="color:var(--text-muted)">اسمع المقطع وحل أسئلته. تقدر تعيده وتبطّئه، ويظهر نصه بعد ما تجاوب على كل أسئلته. هذه المقاطع لا تأتي في المحاكي.</p>
      <div class="accent-badge inline-flex rounded-full px-3 py-1 text-[11px] font-semibold">${finished}/${all.length} مكتمل</div></div>` +
    LISTENING_TRAINING.map(kind => `<section class="listen-kind"><h3>${kind.title}</h3><p>${kind.hint}</p>
      <div class="rule-training-grid">${kind.ids.map(id => {
        const questions = listeningTrainingQuestions(id), open = getSavedRunnerProgress(listeningTrainingKey(id)), done = state.completedQuizzes.includes(listeningTrainingKey(id));
        if (!questions.length) return '';
        return `<article class="surface-card rounded-2xl p-4 space-y-3" data-completed-lesson="${done && !open ? 1 : 0}"><h3 class="font-bold"><bdi dir="ltr">${escapeHtml(questions[0].pieceName.replace(/^Lecture: /, ''))}</bdi></h3>
          <p class="text-sm">${[formatElapsedClock(Math.round(questions[0].seconds)), arabicCount(questions.length, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا'), open ? 'قيد التدريب' : done && 'مكتمل'].filter(Boolean).join(' · ')}</p>
          <button type="button" class="accent-btn rounded-xl px-4 py-2 text-sm font-bold" data-listen-train="${id}" aria-label="${escapeHtml(questions[0].pieceName)}">${stepLayout.button(open ? 'resumeQuiz' : 'startQuiz')}</button></article>`;
      }).join('')}</div></section>`).join('');
}
function bindListeningTraining(container) {
  for (const button of container.querySelectorAll('[data-listen-train]')) button.onclick = () => openListeningTraining(button.dataset.listenTrain);
}
function openListeningTraining(id) {
  const questions = listeningTrainingQuestions(id);
  if (!questions.length) return;
  const config = { mode: 'listening_training', section: 'listening', sectionLabel: 'تدريب الاستماع', title: questions[0].pieceName.replace(/^Lecture: /, ''), progressKey: listeningTrainingKey(id), questions };
  const saved = getSavedRunnerProgress(config.progressKey);
  if (saved && !saved.completed) showRunnerResumeDialog(config, saved);
  else startRunner(config);
}

/* The player beside the questions. It stays as it is while the student goes from one question to the next. */
let trainSound = null, trainSpeed = 1;
const PLAY_SHAPE = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.200v13.600a.8.8 0 0 0 1.220.680l10.900-6.800a.8.8 0 0 0 0-1.360L9.220 4.520A.8.8 0 0 0 8 5.200z"/></svg>';
const PAUSE_SHAPE = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.200" height="14" rx="1.200"/><rect x="13.800" y="5" width="4.200" height="14" rx="1.200"/></svg>';
function stopTrainSound() { if (trainSound) { trainSound.pause(); trainSound = null; } }

function placeListeningTrainer(root, pane, q) {
  root.setAttribute('data-split', ''); root.setAttribute('data-trainer', '');
  pane.hidden = false;
  if (pane.dataset.piece !== 'train|' + q.passageId || !trainSound) {
    stopTrainSound();
    pane.dataset.piece = 'train|' + q.passageId;
    pane.classList.remove('is-tall');
    pane.innerHTML = `<div class="trainer" dir="rtl">
      <div class="trainer-row"><button type="button" class="accent-btn trainer-play" data-train="play" aria-label="تشغيل">${PLAY_SHAPE}</button>
        <button type="button" class="subtle-box" data-train="back">رجوع 5 ثوانٍ</button><button type="button" class="subtle-box" data-train="again">من البداية</button>
        <span class="trainer-time" dir="ltr"></span></div>
      <input type="range" dir="ltr" min="0" max="1000" value="0" aria-label="موضع المقطع">
      <div class="trainer-row trainer-speeds" role="group" aria-label="سرعة المقطع">${LISTENING_SPEEDS.map(([rate, name]) => `<button type="button" data-speed="${rate}">${name}</button>`).join('')}</div>
      <p class="trainer-told" role="status"></p></div><div class="reading-text trainer-words" tabindex="0" role="region" aria-label="نص المقطع" hidden></div>`;
    const sound = trainSound = new Audio(resolvePlatformAssetUrl(q.audio)), bar = pane.querySelector('input'), play = pane.querySelector('[data-train=play]'), told = pane.querySelector('.trainer-told');
    sound.preload = 'auto'; sound.playbackRate = sound.defaultPlaybackRate = trainSpeed;
    const long = () => Number.isFinite(sound.duration) ? sound.duration : Number(q.seconds) || 1;
    const paint = () => {
      const playing = !sound.paused && !sound.ended;
      if (play.dataset.on !== String(playing)) { play.dataset.on = String(playing); play.innerHTML = playing ? PAUSE_SHAPE : PLAY_SHAPE; play.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل'); }
      pane.querySelector('.trainer-time').textContent = formatElapsedClock(Math.floor(sound.currentTime)) + ' / ' + formatElapsedClock(Math.round(long()));
      bar.value = String(Math.round(1000 * sound.currentTime / long())); bar.style.setProperty('--at', bar.value / 10 + '%');
      for (const button of pane.querySelectorAll('[data-speed]')) { const on = Number(button.dataset.speed) === trainSpeed; button.className = on ? 'accent-btn' : 'subtle-box'; button.setAttribute('aria-pressed', String(on)); }
    };
    const start = () => sound.play().then(() => { told.dataset.bad = ''; tellTrainer(); }).catch(error => { if (error?.name !== 'AbortError') { told.dataset.bad = '1'; tellTrainer(); } });
    for (const name of ['timeupdate', 'play', 'pause', 'ended', 'loadedmetadata']) sound.addEventListener(name, () => { if (sound === trainSound) paint(); });
    sound.addEventListener('error', () => { if (sound === trainSound) { told.dataset.bad = '1'; tellTrainer(); } });
    bar.oninput = () => { sound.currentTime = bar.value / 1000 * long(); paint(); };
    pane.onclick = event => {
      const button = event.target.closest('[data-train],[data-speed]');
      if (!button || sound !== trainSound) return;
      if (button.dataset.speed) { trainSpeed = Number(button.dataset.speed); sound.playbackRate = sound.defaultPlaybackRate = trainSpeed; }
      else if (button.dataset.train === 'play') { if (sound.error) sound.load(); if (sound.paused || sound.ended) start(); else sound.pause(); }
      else { sound.currentTime = button.dataset.train === 'again' ? 0 : Math.max(0, sound.currentTime - 5); start(); }
      paint();
    };
    paint();
  }
  tellTrainer();
}

// Until all the questions are answered the student is told so; then the words appear, with the proof of the present question marked.
function tellTrainer() {
  const pane = document.getElementById('readingPane'), told = pane?.querySelector('.trainer-told'), words = pane?.querySelector('.trainer-words');
  if (!told || !words || runnerSession?.mode !== 'listening_training') return;
  const { questions, answers, currentIndex, late } = runnerSession, q = questions[currentIndex], open = questions.filter(other => other.passageId === q.passageId && (late || answers[other.id] === undefined)).length;
  const put = text => { if (told.textContent !== text) told.textContent = text; };
  if (told.dataset.bad) put('تعذّر تشغيل المقطع. تحقق من اتصالك ثم اضغط زر التشغيل.');
  else if (late) put('التصحيح بعد ما تنهي كل المقاطع.');
  else put(open ? `يظهر نص المقطع بعد إجابتك على كل الأسئلة. ${open > 2 ? 'بقيت ' : ''}${arabicCount(open, 'بقي سؤال واحد', 'بقي سؤالان', 'أسئلة', 'سؤالًا')}.` : 'نص المقطع. الجزء المظلل هو موضع الإجابة.');
  words.hidden = open > 0;
  if (open) { words.textContent = ''; words.dataset.of = ''; return; }
  if (words.dataset.of === q.id) return;
  words.dataset.of = q.id;
  const id = q.passageId.replace('listen-', ''), proof = LISTENING_PROOFS[id]?.[listeningTrainingQuestions(id).findIndex(item => item.id === q.id)] || '';
  const lines = String(q.transcript).split('\n').filter(line => line.trim());
  let marked = false;
  words.innerHTML = lines.map(line => {
    const [, who, said] = /^([A-Z][A-Za-z. ]{1,18}):\s*(.*)$/s.exec(line) || [, '', line], at = proof && !marked ? said.indexOf(proof) : -1;
    if (at >= 0) marked = true;
    const text = at < 0 ? escapeHtml(said) : escapeHtml(said.slice(0, at)) + '<mark>' + escapeHtml(said.slice(at, at + proof.length)) + '</mark>' + escapeHtml(said.slice(at + proof.length));
    return `<p dir="ltr">${who ? `<b>${escapeHtml(who)}</b>` : ''}${text}</p>`;
  }).join('');
  if (!marked) put('نص المقطع كاملًا.');
  const mark = words.querySelector('mark');
  words.scrollTop = mark ? Math.max(0, mark.getBoundingClientRect().top - words.getBoundingClientRect().top - words.clientHeight / 3) : 0;
}

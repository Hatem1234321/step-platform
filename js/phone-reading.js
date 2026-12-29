/* Reading on a phone. The passage has the screen, and the question stands on a sheet at its foot: open, it shows the choices with some lines of the passage above them;
   drawn down, it leaves only the question and the passage has nearly the whole screen. Nothing else scrolls, so neither is ever lost. */
const PHONE_READING = matchMedia('(max-width: 1023px)');
let sheetFor = '', sheetAnswered = false, sheetTurned = 0;
function phoneParts() {
  const view = document.getElementById('quizRunnerView'), root = view?.querySelector('.practice[data-split]:not([data-trainer]), .exam-body[data-split]:not([data-listening])');
  if (!root) return { view };
  const exam = root.matches('.exam-body'), ask = root.querySelector(exam ? '.exam-ask' : '.reading-ask');
  return { view, root, exam, ask, box: root.querySelector(exam ? '#runnerQuestionStage' : '.reading-ask-scroll'), pane: root.querySelector('.reading-pane'), counter: view.querySelector(exam ? '#runnerSectionBadge' : '#runnerCounterText') };
}
function placePhoneReading() {
  const { view, root, exam, ask, box, counter } = phoneParts();
  if (!view) return;
  if (!root || !PHONE_READING.matches || !runnerSession) {
    view.removeAttribute('data-sheet'); view.removeAttribute('data-side');
    for (const old of view.querySelectorAll('[data-side-door]')) for (const name of ['data-side-door', 'role', 'tabindex', 'aria-expanded']) old.removeAttribute(name);
    return;
  }
  if (!ask.querySelector('.sheet-grip')) ask.insertAdjacentHTML('afterbegin', '<button type="button" class="sheet-grip" onclick="turnSheet()"><i></i><span>اعرض الخيارات</span></button>');
  counter.setAttribute('data-side-door', ''); counter.setAttribute('role', 'button'); counter.tabIndex = 0;
  if (exam) counter.textContent = counter.textContent.replace(/^[A-Za-z]+ · /, '');
  if (exam) { const flag = document.getElementById('mockFlagBtn'); if (flag && !flag.hidden) document.getElementById('runnerPrevBtn').parentElement.prepend(flag); }
  const q = runnerSession.questions[runnerSession.mockReviewQueue?.length ? runnerSession.mockReviewQueue[runnerSession.mockReviewCursor || 0] : runnerSession.currentIndex];
  const answered = !exam && !runnerSession.late && runnerSession.answers[q.id] !== undefined, turned = sheetFor !== String(q.id);
  if (turned || !view.dataset.sheet) { view.dataset.sheet = 'open'; view.removeAttribute('data-side'); }
  counter.setAttribute('aria-expanded', String(view.hasAttribute('data-side')));
  tellSheet();
  // Just answered: the verdict comes into sight under the choices.
  if (answered && !turned && !sheetAnswered) setTimeout(() => {
    const verdict = box.querySelector('#runnerQuestionStage>.rounded-xl.border');
    if (!verdict || !view.dataset.sheet) return;
    const top = box.getBoundingClientRect().top, right = box.querySelector('.quiz-option--correct') || verdict;   // but the right choice stays in sight
    const by = Math.min(verdict.getBoundingClientRect().top - top - box.clientHeight * .4, right.getBoundingClientRect().top - top - 6);
    if (by > 0) box.scrollTo({ top: box.scrollTop + by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, 420);
  sheetFor = String(q.id); sheetAnswered = answered;
}
function tellSheet() {
  const { view, ask, pane } = phoneParts(), low = view.dataset.sheet === 'low', grow = pane?.querySelector('.reading-grow');
  ask?.querySelector('.sheet-grip').setAttribute('aria-label', low ? 'اعرض الخيارات' : 'تكبير القطعة');
  if (grow) { grow.textContent = low ? 'تصغير القطعة' : 'تكبير القطعة'; grow.setAttribute('aria-expanded', String(low)); }
}
function turnSheet(to) {
  const { view, root, exam, box } = phoneParts();
  if (!view?.dataset.sheet) return;
  to ||= view.dataset.sheet === 'low' ? 'open' : 'low';
  if (to === view.dataset.sheet) return;
  const before = box.clientHeight;
  box.scrollTop = 0;
  const asked = root.querySelector(exam ? '#runnerQuestionStage>h2' : '#runnerQuestionStage .study-question-text');
  view.style.setProperty('--asked', Math.min(132, Math.max(44, asked.getBoundingClientRect().bottom - box.getBoundingClientRect().top + 10)) + 'px');
  view.dataset.sheet = to; sheetTurned = performance.now(); tellSheet();
  const after = box.clientHeight;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) box.animate([{ height: before + 'px' }, { height: after + 'px' }], { duration: 240, easing: 'cubic-bezier(.25,.7,.3,1)' });
}
PHONE_READING.addEventListener('change', placePhoneReading);
document.addEventListener('click', event => {
  const { view, ask } = phoneParts();
  if (!view?.dataset.sheet) return;
  if (event.target.closest('[data-side-door]')) { const on = view.toggleAttribute('data-side'); event.target.closest('[data-side-door]').setAttribute('aria-expanded', String(on)); if (on) (view.querySelector('#practiceGrid,#mockQuestionGrid')?.querySelector('[aria-current],.accent-btn'))?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  else if (view.dataset.sheet === 'low' && performance.now() - sheetTurned > 90 && ask?.contains(event.target) && !event.target.closest('.sheet-grip')) turnSheet('open');   // the press that drew it down does not open it again
});
document.addEventListener('keydown', event => { if ((event.key === 'Enter' || event.key === ' ') && event.target.matches?.('[data-side-door]')) { event.preventDefault(); event.target.click(); } });
// The sheet follows a finger drawn up or down on its grip.
document.addEventListener('pointerdown', event => {
  const grip = event.target.closest?.('.sheet-grip');
  if (!grip) return;
  const from = event.clientY;
  const end = up => { removeEventListener('pointerup', end); removeEventListener('pointercancel', end); const by = up.clientY - from; if (Math.abs(by) > 24) { grip.dataset.drawn = '1'; setTimeout(() => delete grip.dataset.drawn, 60); turnSheet(by > 0 ? 'low' : 'open'); } };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
document.addEventListener('click', event => { if (event.target.closest?.('.sheet-grip')?.dataset.drawn) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);

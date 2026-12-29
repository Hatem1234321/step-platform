/* What a question shows once it has been answered: where the answer stands in the passage or in the chart, what differs between choices that look alike,
   the minute of the lesson that explains the point, and the picture of a grammar question for the group. */
const lastIdPart = id => String(id || '').split(':').pop().slice(-10);
const questionIdParts = q => [q?.ref, q?.originalQuestionId, q?.id].filter(Boolean).map(lastIdPart);
const helpFor = (store, q) => questionIdParts(q).map(id => store?.[id]).find(Boolean);
const readingProof = q => isReadingQuestion(q) ? helpFor(window.READING_PROOFS, q) : undefined;
const chartAnswer = q => q?.image ? helpFor(window.CHART_ANSWERS, q) : undefined;

// The models say only "it is underlined in the source", which explains nothing.
const SOURCE_NOTE = /^الإجابة (?:مسطّرة في المصدر|مذكورة في المصدر|معلّمة في ملف النموذج|واردة في ملف الأكثر تكرارًا)\.?$/;
function explanationOf(q) {
  if ((q.examSection || q.section) === 'grammar') return grammarExplanationFor(q);
  const told = chartAnswer(q)?.[1] || readingProof(q)?.[1] || q.explanation || '';
  return SOURCE_NOTE.test(told) ? '' : told;
}
// By the words of the choice and not by its place, because the choices are shuffled.
const whyItLookedRight = (q, chosen) => Number.isInteger(chosen) && chosen !== q.correctIndex ? readingProof(q)?.[2]?.[q.options?.[chosen]] || '' : '';

/* The proof in the passage */
// Found by its letters and figures only: the models write the same passage with other quotation marks, spaces and line ends.
function bareLetters(text) {
  const places = []; let bare = '';
  for (let i = 0; i < text.length; i++) if (/[\p{L}\p{N}]/u.test(text[i])) { bare += text[i].toLowerCase(); places.push(i); }
  return { bare, places };
}
function markedPassage(text, proofs) {
  if (!proofs?.length) return escapeHtml(text);
  const { bare, places } = bareLetters(text);
  const spans = proofs.map(proof => { const own = bareLetters(proof).bare, at = own ? bare.indexOf(own) : -1; return at < 0 ? null : [places[at], places[at + own.length - 1] + 1]; }).filter(Boolean).sort((a, b) => a[0] - b[0]);
  let html = '', from = 0;
  for (const [at, end] of spans) {
    if (at < from) continue;
    html += escapeHtml(text.slice(from, at)) + `<mark class="proof">${escapeHtml(text.slice(at, end))}</mark>`;
    from = end;
  }
  return html + escapeHtml(text.slice(from));
}
// The frames lie over the picture itself, whatever room its box has around it.
const pictureSizes = new ResizeObserver(entries => entries.forEach(entry => layFrames(entry.target)));
function layFrames(img) {
  const over = img.parentElement?.querySelector(':scope>.picture-frames');
  if (!over || !img.naturalWidth) return;
  const wide = img.clientWidth, high = img.clientHeight, whole = getComputedStyle(img).objectFit === 'contain';
  const size = whole ? Math.min(wide / img.naturalWidth, high / img.naturalHeight) : 0;
  const w = whole ? img.naturalWidth * size : wide, h = whole ? img.naturalHeight * size : high;
  over.style.cssText = `left:${img.offsetLeft + img.clientLeft + (wide - w) / 2}px;top:${img.offsetTop + img.clientTop + (high - h) / 2}px;width:${w}px;height:${h}px`;
}
function framedPicture(img, frames) {
  img.parentElement.querySelector(':scope>.picture-frames')?.remove();
  pictureSizes.unobserve(img);
  if (!frames?.length) return;
  img.insertAdjacentHTML('afterend', `<span class="picture-frames" aria-hidden="true">${frames.map(([left, top, width, height]) => `<i style="left:${left}%;top:${top}%;width:${width}%;height:${height}%"></i>`).join('')}</span>`);
  layFrames(img);
  img.addEventListener('load', () => layFrames(img), { once: true });
  pictureSizes.observe(img);
}
// The passage stays in its place from one question to the next, so what was marked for the last one is taken away first.
function showAnswerPlace(q, answered) {
  const root = document.querySelector('#quizRunnerView .practice');
  if (!root) return;
  const words = root.querySelector('#readingPane:not([hidden]) .reading-words'), proof = answered && readingProof(q), text = words?.textContent;
  if (words && (proof || words.querySelector('mark'))) words.innerHTML = markedPassage(text, proof?.[0]);
  const picture = root.querySelector('#readingPane:not([hidden]) .quiz-reference-figure img, #runnerQuestionStage .quiz-reference-figure img');
  if (picture) framedPicture(picture, answered ? chartAnswer(q)?.[0] : null);
  // In a model whose copy of the passage is a picture, or lacks these words, nothing is marked and nothing is promised.
  const marked = root.querySelector('#readingPane:not([hidden]) mark.proof'), framed = root.querySelector('.picture-frames');
  if (!marked && !framed) root.querySelector('.help-place')?.remove();
  tellAnswerPlace(root, marked ? 'المظلل هو مكان الإجابة' : framed && root.querySelector('#readingPane .picture-frames') ? 'الإطار حول مكان الإجابة' : '', framed && !marked);
  if ((marked || framed) && !state.hints?.proof) { state.hints = { ...state.hints, proof: true }; saveState(); }
}
// The colour is explained where it is seen, above the passage.
function tellAnswerPlace(root, words, frame) {
  const head = root.querySelector('#readingPane .reading-head');
  root.querySelector('.reading-key')?.remove();
  if (head && words) head.querySelector('h2').insertAdjacentHTML('afterend', `<p class="reading-key${frame ? ' is-frame' : ''}" role="status">${words}</p>`);
}
// Until a student has seen it once, an open question says what comes after the answer.
function proofPromise(q) {
  if (state.hints?.proof || !isReadingQuestion(q)) return '';
  const words = document.querySelector('#readingPane .reading-words')?.textContent, proof = readingProof(q)?.[0];
  return chartAnswer(q)?.[0]?.length ? '<p class="proof-promise">بعد إجابتك يظهر لك إطار حول مكان الإجابة في الرسم.</p>'
    : words && proof && /<mark/.test(markedPassage(words, proof)) ? '<p class="proof-promise">بعد إجابتك نظلل لك مكان الإجابة في القطعة.</p>' : '';
}
let shownPlace = 0;
function goToAnswerPlace(again = false) {
  if (again && document.querySelector('#quizRunnerView[data-sheet=open]')) turnSheet('low');
  const places = [...document.querySelectorAll('#readingPane mark.proof, #quizRunnerView .picture-frames i')], place = places[shownPlace = again ? (shownPlace + 1) % places.length : 0];
  if (!place) return;
  const box = place.closest('.reading-text'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (box && box.scrollHeight > box.clientHeight + 4) {
    const from = box.getBoundingClientRect(), at = place.getBoundingClientRect();
    box.scrollTo({ top: box.scrollTop + at.top - from.top - Math.max(16, (from.height - at.height) / 3), behavior: calm });
    if (again && (from.bottom < 80 || from.top > innerHeight - 80)) box.scrollIntoView({ block: 'nearest', behavior: calm });
  } else if (again) place.scrollIntoView({ block: 'center', behavior: calm });
  if (!again) return;
  place.classList.remove('is-here'); void place.offsetWidth; place.classList.add('is-here');
}

/* What differs between choices that are nearly the same sentence */
const choiceWords = text => String(text).match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]*)?|[^\s\p{L}\p{N}]/gu) || [];
const isWord = token => /[\p{L}\p{N}]/u.test(token);
function sameWords(a, b) {   // the longest run of words that stand in both, in the same order
  const long = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) long[i][j] = a[i] === b[j] ? long[i + 1][j + 1] + 1 : Math.max(long[i + 1][j], long[i][j + 1]);
  const inA = new Set(), inB = new Set();
  for (let i = 0, j = 0; i < a.length && j < b.length;) if (a[i] === b[j]) { inA.add(i++); inB.add(j++); } else if (long[i + 1][j] >= long[i][j + 1]) i++; else j++;
  return [inA, inB];
}
function choiceDifferences(q) {
  if ((q.examSection || q.section) !== 'grammar' || !isGradableQuizQuestion(q) || !(q.options?.length > 2)) return null;
  const all = q.options.map(choiceWords), right = all[q.correctIndex], count = list => list.filter(isWord).length;
  if (count(right) < 5) return null;
  const bare = list => list.filter(isWord).map(word => word.toLowerCase().replace(/['’]/g, '')), base = bare(right);
  const near = list => { const left = [...base]; let hit = 0; for (const word of bare(list)) { const at = left.indexOf(word); if (at >= 0) { left.splice(at, 1); hit++; } } return hit / Math.max(base.length, bare(list).length); };
  if (all.some(list => near(list) < .72) || new Set(q.options.map(option => option.trim())).size < q.options.length) return null;
  const marks = all.map(() => new Set());
  all.forEach((list, i) => {
    if (i === q.correctIndex) return;
    const [inRight, inThis] = sameWords(right, list);
    right.forEach((_, k) => inRight.has(k) || marks[q.correctIndex].add(k));
    list.forEach((_, k) => inThis.has(k) || marks[i].add(k));
  });
  // Where whole parts change places, colouring all of the right sentence would show nothing.
  if (marks[q.correctIndex].size > right.length / 2) marks[q.correctIndex].clear();
  // A sentence whose only fault is something left out has nothing to colour: the word before the gap is shown.
  all.forEach((list, i) => {
    if (marks[i].size || i === q.correctIndex) return;
    const [inRight] = sameWords(right, list), gap = right.findIndex((_, k) => !inRight.has(k));
    marks[i].add(Math.max(0, gap - 1));
  });
  return all.map((words, i) => ({ whole: q.options[i], words, marked: marks[i] }));
}
function differenceRow({ whole, words, marked }) {
  if (!marked.size) return escapeHtml(whole);
  const near = words.map((_, k) => [...marked].some(at => Math.abs(at - k) <= 2));
  let html = '', open = false, skipped = false;
  words.forEach((word, k) => {
    // A long stretch that every choice shares is left out; a short one reads better whole.
    const stretch = !near[k] && (() => { let a = k, b = k; while (a > 0 && !near[a - 1]) a--; while (b < words.length - 1 && !near[b + 1]) b++; return b - a > 3; })();
    if (stretch) { if (!skipped) html += (html ? ' ' : '') + '…'; skipped = true; open = true; return; }
    skipped = false;
    const glue = k === 0 || /^[.,;:!?)’'”]$/.test(word) || /^[(“]$/.test(words[k - 1]) || word === '"' && words.slice(0, k).filter(w => w === '"').length % 2 || words[k - 1] === '"' && words.slice(0, k - 1).filter(w => w === '"').length % 2 === 0;
    html += (glue && !(open && k) ? '' : ' ') + (marked.has(k) ? `<mark>${escapeHtml(word)}</mark>` : escapeHtml(word));
    open = false;
  });
  return html.replace(/<\/mark>( ?)<mark>/g, '$1').trim();
}
function differenceBlock(q) {
  const rows = choiceDifferences(q);
  return rows ? `<section class="help-box choice-differences"><h3>الفرق بين الخيارات</h3>
    ${rows.map((row, i) => `<p dir="ltr" class="font-en"${i === q.correctIndex ? ' data-right' : ''}><b>${'ABCDEF'[i]}</b><span>${differenceRow(row)}</span></p>`).join('')}</section>` : '';
}

/* The minute of the lesson */
let minuteOf = null, minuteOfRule = null;
function lessonMinute(q) {
  if ((q.examSection || q.section) !== 'grammar') return null;
  if (!minuteOf) {
    minuteOf = new Map(); minuteOfRule = new Map();
    for (const minute of window.LESSON_MINUTES || []) {
      minute.of.split(' ').forEach(id => minuteOf.set(id, minute));
      minute.rules?.forEach(rule => minuteOfRule.set(rule, minute));
    }
  }
  const found = questionIdParts(q).map(id => minuteOf.get(id)).find(Boolean) || minuteOfRule.get(q.rule);
  // A lesson whose video was changed no longer has these minutes.
  return found && getAllLessonsFlat().some(lesson => lesson.id === found.lesson && String(lesson.videoUrl || '').includes(found.video)) ? found : null;
}
const PLAY_SIGN = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.200v13.600a.8.8 0 0 0 1.220.68l10.900-6.800a.8.8 0 0 0 0-1.360L9.220 4.520A.8.8 0 0 0 8 5.200z"/></svg>';
function minuteBlock(q) {
  const minute = lessonMinute(q);
  return minute ? `<button type="button" class="help-box help-minute" data-lesson-minute="${lastIdPart(q.id)}"><span class="accent-btn">${PLAY_SIGN}</span>
    <span><b>شاهد شرح هذه النقطة</b><small><span>${escapeHtml(minute.title)}</span> <bdi dir="ltr">${formatElapsedClock(minute.at)}</bdi></small></span></button>` : '';
}
function openLessonMinute(minute) {
  if (document.querySelector('.lesson-minute')) return;
  const box = document.createElement('dialog'), watch = `https://youtu.be/${minute.video}?t=${minute.at}`;
  box.className = 'report-box lesson-minute'; box.dir = 'rtl'; box.setAttribute('aria-labelledby', 'lessonMinuteTitle');
  box.innerHTML = `<h2 id="lessonMinuteTitle">${escapeHtml(minute.title)}</h2>
    <p>يبدأ الشرح من الدقيقة <bdi dir="ltr">${formatElapsedClock(minute.at)}</bdi></p>
    <div class="lesson-minute-video"><iframe title="${escapeHtml(minute.title)}" src="https://www.youtube.com/embed/${minute.video}?start=${minute.at}&autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <div class="lesson-minute-ends"><button type="button" class="accent-btn">رجوع للسؤال</button><a class="subtle-box" href="${watch}" target="_blank" rel="noopener noreferrer">فتح في يوتيوب</a></div>`;
  const close = () => (window.stepMelt || (change => change()))(() => box.close());
  box.addEventListener('close', () => box.remove());
  box.addEventListener('click', event => {
    const r = box.getBoundingClientRect();
    if (event.target.closest('button') || event.target === box && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) close();
  });
  document.body.append(box); box.showModal();
}

/* Under the choices of an answered question */
function answerHelp(q, chosen) {
  const why = whyItLookedRight(q, chosen), proof = readingProof(q), chart = chartAnswer(q);
  const place = chart?.[0]?.length ? 'مكان الإجابة محدد على الرسم' : proof ? 'الدليل مظلل في القطعة' : '';
  return (why ? `<section class="help-box"><h3>لماذا بدا اختيارك منطقيًا؟</h3><p>${escapeHtml(why)}</p></section>` : '')
    + (place ? `<button type="button" class="help-place" onclick="goToAnswerPlace(true)">${place}</button>` : '')
    + differenceBlock(q) + minuteBlock(q);
}
document.addEventListener('click', event => {
  const minute = event.target.closest?.('[data-lesson-minute]');
  if (minute && runnerSession) { const found = lessonMinute(runnerSession.questions[runnerSession.currentIndex]); if (found) openLessonMinute(found); }
});

/* The group: a white picture of the question and its choices, with nothing else on it */
const STEP_GROUP = 'https://t.me/STEP_5117';
const askGroupButton = q => (q.examSection || q.section) === 'grammar'
  ? `<button type="button" dir="rtl" class="step-place" onclick="askGroup()">${getTelegramIconSvg('w-4 h-4')}اسأل القروب</button>` : '';
function questionPicture(q) {
  const wide = 1080, edge = 64, canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  const bold = '600 38px Inter, Vazirmatn, Arial, sans-serif', light = '500 36px Inter, Vazirmatn, Arial, sans-serif';
  // The words of the question; those of them that are underlined belong to the question itself.
  const holder = document.createElement('div'), words = [];
  holder.innerHTML = renderPromptWithLines(q);
  const read = (node, line) => node.childNodes.forEach(part => {
    if (part.nodeType !== 3) return read(part, line || part.nodeName === 'U');
    part.data.split(/(\n|\s+)/).forEach(text => { if (text.includes('\n')) words.push(null); else if (text.trim()) words.push([text, line, /\s$/.test(part.data.slice(0, part.data.indexOf(text)))]); });
  });
  read(holder, false);
  const fold = (text, room) => {   // a word longer than the line is cut into pieces
    if (pen.measureText(text).width <= room) return [text];
    const out = ['']; for (const sign of text) { if (pen.measureText(out.at(-1) + sign).width > room) out.push(''); out[out.length - 1] += sign; } return out;
  };
  const flow = (list, room) => {
    const lines = [[]], gap = pen.measureText(' ').width; let at = 0;
    for (const word of list) {
      if (!word) { if (lines.at(-1).length) { lines.push([]); at = 0; } continue; }
      for (const text of fold(word[0], room)) {
        const long = pen.measureText(text).width;
        if (at && at + long > room) { lines.push([]); at = 0; }
        lines.at(-1).push([text, word[1], at, long]); at += long + gap;
      }
    }
    return lines.filter(line => line.length);
  };
  pen.font = bold; const asked = flow(words, wide - 2 * edge);
  pen.font = light; const choices = q.options.map(option => flow(String(option).split(/\s+/).filter(Boolean).map(text => [text]), wide - 2 * edge - 64));
  canvas.width = wide;
  canvas.height = edge + asked.length * 58 + 30 + choices.reduce((sum, lines) => sum + lines.length * 52 + 18, 0) + edge - 18;
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, wide, canvas.height);
  pen.fillStyle = '#000'; pen.textBaseline = 'top';
  const arabic = /^[\s\d.]*[ء-ي]/.test(q.prompt), put = (lines, left, room, step) => lines.forEach(line => {
    for (const [text, under, at, long] of line) {
      const x = arabic && left === edge ? left + room - at - long : left + at;
      pen.fillText(text, x, top); if (under) pen.fillRect(x, top + 45, long, 3);
    }
    top += step;
  });
  let top = edge;
  pen.font = bold; put(asked, edge, wide - 2 * edge, 58); top += 30;
  pen.font = light; choices.forEach((lines, i) => { pen.fillText('ABCDEF'[i] + ')', edge, top); put(lines, edge + 64, wide - 2 * edge - 64, 52); top += 18; });
  return canvas;
}
function pictureFile(canvas) {   // at once, while the press still counts for sharing and copying
  const data = atob(canvas.toDataURL('image/png').split(',')[1]), bytes = Uint8Array.from(data, sign => sign.charCodeAt(0));
  return new File([bytes], 'question.png', { type: 'image/png' });
}
/* On a phone nothing is copied, pasted or looked for: Telegram opens with the question typed in the message box and only its send button is left.
   Telegram for iPhone takes the name of the group with the words and opens the group itself. Telegram for Android drops the name and shows the
   chats, so there the group is chosen first. A link to a group with words after it (t.me/group?text=) is no way: both apps drop the words. */
const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(navigator.userAgent);
const STEP_GROUP_NAME = 'مناقشة |تسريبات STEP';   // as it stands in the list of chats
function questionWords(q) {
  const holder = document.createElement('div');
  holder.innerHTML = renderPromptWithLines(q);
  holder.querySelectorAll('u').forEach(part => { part.textContent = [...part.textContent].map(sign => sign + '\u0332').join(''); });   // a message box has no underline of its own
  return holder.textContent.replace(/[ \t]+/g, ' ').trim() + '\n\n' + q.options.map((option, i) => `${'ABCDEF'[i]}) ${option}`).join('\n');
}
function typeInGroup(q) {
  let gone = false;
  document.addEventListener('visibilitychange', () => {   // the page is covered: Telegram opened, so from now on it opens without the steps
    gone = true;
    if (!state.hints?.typed) { state.hints = { ...state.hints, typed: true }; saveState(); }
  }, { once: true });
  location.href = 'tg://msg?text=' + encodeURIComponent(questionWords(q)) + (IPHONE ? '&to=@' + STEP_GROUP.split('/').pop() : '');
  setTimeout(() => { if (!gone) offerQuestionWords(q, true); }, IPHONE ? 7000 : 4000);   // an iPhone asks first whether to open Telegram
}
function offerQuestionWords(q, failed = false) {
  document.querySelectorAll('.question-words').forEach(old => { old.close(); old.remove(); });
  const box = document.createElement('dialog'), words = questionWords(q), file = pictureFile(questionPicture(q)), shares = navigator.canShare?.({ files: [file] });
  box.className = 'report-box question-words'; box.dir = 'rtl'; box.setAttribute('aria-labelledby', 'questionWordsTitle');
  const steps = [IPHONE ? 'إذا سألك الآيفون عن فتح تليجرام، اضغط فتح.' : `اختر من قائمة تليجرام «${STEP_GROUP_NAME}».`, 'السؤال مكتوب في خانة الرسالة. اضغط إرسال.'];
  box.innerHTML = `<h2 id="questionWordsTitle">إرسال السؤال للقروب</h2>
    ${failed ? '<p class="group-failed">لم يفتح تليجرام. جرّب «افتح تليجرام»، أو أرسل السؤال صورة.</p>' : `<ol class="group-steps">${steps.map(step => `<li>${step}</li>`).join('')}</ol>`}
    <p class="group-message" dir="auto" translate="no">${escapeHtml(words)}</p>
    <div class="lesson-minute-ends">${failed ? `<a class="accent-btn" href="https://t.me/share/url?url=${encodeURIComponent(words)}" target="_blank" rel="noopener" autofocus>افتح تليجرام</a>` : '<button type="button" class="accent-btn" data-send autofocus>أرسل للقروب</button>'}
      ${shares || failed ? '<button type="button" class="subtle-box" data-picture>أرسله صورة</button>' : ''}<button type="button" class="subtle-box" data-close>إغلاق</button></div>
    ${IPHONE && !failed ? '' : `<p class="group-join">لست في القروب؟ <a href="${STEP_GROUP}" target="_blank" rel="noopener">ادخله أولًا</a></p>`}`;
  const away = () => { if (document.hidden && box.open && !box.dataset.join) box.close(); };
  document.addEventListener('visibilitychange', away);
  box.addEventListener('close', () => { document.removeEventListener('visibilitychange', away); box.remove(); });
  box.querySelector('[data-close]').onclick = () => box.close();
  box.querySelector('.group-join a')?.addEventListener('click', () => { box.dataset.join = 1; });   // whoever goes to join finds the question here on the way back
  box.querySelector('[data-send]')?.addEventListener('click', () => { box.close(); typeInGroup(q); });
  box.querySelector('[data-picture]')?.addEventListener('click', async () => {
    box.close();
    if (shares) { try { await navigator.share({ files: [file] }); return; } catch (error) { if (error?.name === 'AbortError') return; } }
    offerQuestionPicture(file);
  });
  document.body.append(box); box.showModal();
}
async function askGroup() {
  const q = runnerSession?.questions[runnerSession.currentIndex];
  if (!q) return;
  if (IPHONE || ANDROID) { if (state.hints?.typed) typeInGroup(q); else offerQuestionWords(q); return; }
  const file = pictureFile(questionPicture(q));
  if (navigator.clipboard?.write && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
      if (!state.hints?.group) { offerQuestionPicture(file, true); return; }   // the first time the steps are shown before Telegram covers the page
      showToast(`الصورة منسوخة. في القروب اضغط ${PASTE_KEYS} ثم أرسلها.`);
      openGroup(() => offerQuestionPicture(file, true)); return;
    } catch { /* the browser does not let a page copy a picture */ }
  }
  offerQuestionPicture(file);
}
const PASTE_KEYS = /Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
/* On a computer: Telegram takes no picture from a web page, only a link or words. So the picture is copied and the app opens on the group itself, with its
   message box ready for the paste. The page loses the window when the app comes up; if it does not, Telegram is not installed here. */
function openGroup(failed, after = 700) {   // long enough to read what to press
  let gone = false;
  const left = () => { gone = true; }, door = document.createElement('iframe');
  addEventListener('blur', left, { once: true });
  door.hidden = true; document.body.append(door);
  setTimeout(() => { door.src = 'tg://resolve?domain=' + STEP_GROUP.split('/').pop(); }, after);
  setTimeout(() => {
    removeEventListener('blur', left); door.remove();
    if (gone || document.hidden || !document.hasFocus()) return;
    const group = window.open(STEP_GROUP, '_blank');
    if (group) group.opener = null; else failed();
  }, after + 2200);
}
function offerQuestionPicture(file, copied = false) {
  const box = document.createElement('dialog'), url = URL.createObjectURL(file);
  box.className = 'report-box question-picture'; box.dir = 'rtl'; box.setAttribute('aria-labelledby', 'questionPictureTitle');
  box.innerHTML = `<h2 id="questionPictureTitle">إرسال السؤال للقروب</h2>
    <ol class="group-steps">${(copied ? ['الصورة منسوخة. اضغط «فتح القروب».', `في خانة الكتابة اضغط ${PASTE_KEYS}، فتظهر الصورة.`, 'اضغط إرسال.'] : ['احفظ الصورة.', 'افتح القروب وأرفقها.', 'اضغط إرسال.']).map(step => `<li>${step}</li>`).join('')}</ol><img src="${url}" alt="صورة السؤال">
    <div class="lesson-minute-ends">${copied ? '' : `<a class="accent-btn" href="${url}" download="question.png">حفظ الصورة</a>`}<button type="button" class="${copied ? 'accent-btn' : 'subtle-box'}" data-group>فتح القروب</button><button type="button" class="subtle-box" data-close>إغلاق</button></div>`;
  box.addEventListener('close', () => { box.remove(); URL.revokeObjectURL(url); });
  box.querySelector('[data-close]').onclick = () => box.close();
  box.querySelector('[data-group]').onclick = () => {
    if (copied) { state.hints = { ...state.hints, group: true }; saveState(); box.close(); }
    openGroup(() => { location.href = STEP_GROUP; }, 0);
  };
  document.body.append(box); box.showModal();
}

/* The bank of mistakes: the second time, on another day, a grammar question comes in other words */
let rewriteOf = null;
function rewordedQuestion(q) {
  if (q.section !== 'grammar' || !q.rightAt) return q;
  rewriteOf ||= new Map((window.QUESTION_REWRITES || []).flatMap(item => item.of.split(' ').map(id => [id, item])));
  const other = questionIdParts(q).map(id => rewriteOf.get(id)).find(Boolean);
  if (!other) return q;
  const { of, ...asked } = other, { promptUnderlines, markedIndexes, answer, image, passage, sourcePage, page, sourceUrl, ref, ...kept } = q;
  return { ...kept, ...asked, options: [...asked.options], answer: asked.options[asked.correctIndex], ref, source: '', rewordedFrom: q };
}

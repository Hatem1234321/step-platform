function scoreColor(ratio) {
  const stops = [
    [0, [191, 102, 112]], [0.25, [208, 120, 111]],
    [0.38, [217, 148, 102]], [0.54, [215, 167, 100]],
    [0.65, [164, 176, 123]], [0.76, [126, 182, 147]], [1, [99, 174, 150]]
  ];
  const position = Math.max(0, Math.min(1, ratio));
  const end = stops.findIndex(([point], i) => i > 0 && point >= position);
  const [from, startColor] = stops[end - 1];
  const [to, endColor] = stops[end];
  const t = (position - from) / (to - from);
  const channels = startColor.map((value, i) => (value + (endColor[i] - value) * t).toFixed(2));
  return 'rgb(' + channels.join(',') + ')';
}

function mockScore(result, animated = false) {
  const total = Number(result.total) || 0;
  const correct = Number(result.correct) || 0;
  const ratio = total ? correct / total : 0;
  return `<div class="exam-score" dir="ltr" style="--sweep:${ratio * 360}deg;--score-color:${scoreColor(ratio)}">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="score-base" cx="60" cy="60" r="50"/>
      <circle class="score-fill" pathLength="100" cx="60" cy="60" r="50" stroke-dasharray="${ratio * 100} 100"/>
      <circle class="score-start" cx="60" cy="10" r="5"/>
      <circle class="score-end" cx="60" cy="10" r="5"/>
    </svg>
    <strong><span data-count="${correct}">${animated ? 0 : correct}</span><small>/${total}</small></strong>
  </div>`;
}

/* The analysis of one section: every passage or recording with its score and time, every rule with its score, and the questions that took longest. */
let rulesByQuestion = null;
function ruleOfQuestion(q) {
  if (q.rule) return q.rule;
  rulesByQuestion ||= new Map((window.GRAMMAR_RULE_BANK || []).flatMap(rule => rule.questions.map(own => [lastIdPart(own.id), rule.id])));
  return questionIdParts(q).map(id => rulesByQuestion.get(id)).find(Boolean) || '';
}
const examClock = seconds => formatElapsedClock(Math.round(seconds));
// Questions that were never opened do not pull the average down.
const perQuestion = list => { const seen = list.filter(q => q.seconds > 0); return seen.length ? examClock(seen.reduce((sum, q) => sum + q.seconds, 0) / seen.length) : '–'; };
function sectionAnalysis(result, key) {
  const rows = (result.review || []).map((q, i) => ({ ...q, number: i + 1, right: q.selected != null && q.selected === q.correct })).filter(q => q.section === key);
  const timed = rows.some(q => q.seconds > 0), spent = rows.reduce((sum, q) => sum + (q.seconds || 0), 0), groups = new Map();
  if (!rows.length) return '';
  const rules = new Map((window.GRAMMAR_RULE_BANK || []).map(rule => [rule.id, rule.title]));
  for (const q of rows) {
    const id = key === 'grammar' ? rules.has(q.rule) ? q.rule : '' : q.piece ?? '';
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(q);
  }
  const right = list => list.filter(q => q.right).length, took = list => list.reduce((sum, q) => sum + (q.seconds || 0), 0);
  const list = [...groups].map(([id, items]) => ({ id, items, right: right(items), took: took(items) }));
  if (key === 'grammar') list.sort((a, b) => !a.id - !b.id || a.right / a.items.length - b.right / b.items.length || b.items.length - a.items.length);
  const known = list.some(group => group.id), name = group => key === 'grammar' ? group.id ? escapeHtml(rules.get(group.id)) : 'قواعد أخرى' : group.items[0].pieceName ? `<bdi>${escapeHtml(group.items[0].pieceName)}</bdi>` : 'قطعة بلا اسم';
  const slow = timed && key !== 'listening' ? [...rows].filter(q => q.seconds > 0).sort((a, b) => b.seconds - a.seconds).slice(0, 3) : [];
  return `<div class="exam-more" hidden>${timed ? `<dl><div><dt>وقت القسم</dt><dd>${examClock(spent)}</dd></div>${key === 'listening' ? '' : `<div><dt>متوسط السؤال</dt><dd>${perQuestion(rows)}</dd></div>`}</dl>` : ''}
    ${known ? `<table><thead><tr><th scope="col">${{ listening: 'المقطع', reading: 'القطعة', grammar: 'القاعدة' }[key]}</th><th scope="col">صحيح</th>${timed && key !== 'listening' ? `<th scope="col">${key === 'reading' ? 'الوقت' : 'للسؤال'}</th>` : ''}</tr></thead>
      <tbody>${list.map(group => `<tr><th scope="row">${name(group)}</th><td><bdi dir="ltr">${group.right}/${group.items.length}</bdi><i style="--part:${group.right / group.items.length}"></i></td>${timed && key !== 'listening' ? `<td>${key !== 'reading' ? perQuestion(group.items) : group.took ? examClock(group.took) : '–'}</td>` : ''}</tr>`).join('')}</tbody></table>` : ''}
    ${slow.length ? `<p>أطول الأسئلة وقتًا: ${slow.map(q => `<span>السؤال ${q.number} <bdi>(${examClock(q.seconds)})</bdi></span>`).join('، ')}</p>` : ''}
    ${timed ? '' : '<p>هذه المحاولة أقدم من تسجيل الوقت لكل سؤال.</p>'}</div>`;
}
function toggleAnalysis(button) {
  const more = button.parentElement.querySelector('.exam-more'), open = more.hidden;
  more.hidden = !open; button.setAttribute('aria-expanded', String(open)); button.textContent = open ? 'إخفاء التحليل' : 'عرض التحليل';
}

function mockAnalysis(sections, result = {}, midway = null) {
  const names = {listening:'الاستماع',reading:'القراءة',grammar:'القرامر'};
  const tips = {listening:'تدرّب على تحديد الفكرة والتفاصيل أثناء الاستماع.',reading:'حدّد الجملة التي تدعم إجابتك في القطعة.',grammar:'راجع القاعدة المرتبطة بكل خطأ ثم جرّب كويزها.'};
  return (sections || []).filter(part => Object.hasOwn(names,part.key)).map(part => {
    const total = Number(part.total) || 0;
    const correct = Number(part.correct) || 0;
    const answered = Number(part.answered) || 0;
    const skipped = total - answered;
    const tip = !answered ? 'لم تُجب عن أسئلة هذا القسم.' : skipped > answered - correct ?
      'خصّص وقتًا للأسئلة المتروكة في المحاولة القادمة.' : correct === total ?
      midway ? 'كل إجاباتك صحيحة حتى الآن.' : 'أجبت عن جميع الأسئلة بشكل صحيح.' : tips[part.key];
    return `<section class="exam-breakdown subtle-box" style="--score-color:${scoreColor(total ? correct / total : 0)}">
      <div><b>${names[part.key]}</b><b class="accent-badge" dir="ltr">${correct}/${total}</b></div>
      <progress value="${correct}" max="${total}" aria-label="${names[part.key]}"></progress>
      <small>صحيح ${correct} · خطأ ${answered-correct} · متروك ${skipped}</small>
      <p>${tip}</p>
      ${result.review?.some(q => q.section === part.key) ? `<button type="button" class="elevated-box exam-more-open" aria-expanded="false" onclick="toggleAnalysis(this)">عرض التحليل</button>${sectionAnalysis(result, part.key)}` : ''}
    </section>`;
  }).join('');
}

function mockResultTitle(result) {
  return result.title || (result.kind === 'small' ? 'المحاكي الصغير' : 'المحاكي الأساسي');
}

const mockHistory = () => examHistory('mockExamResults', 'نتائج محاولاتي') + examHistory('practiceExamResults', 'نتائج القسم الواحد والمخصص');
function examHistory(key, title) {
  const results = state[key] || [];
  if (!results.length) return '';
  return `<section class="surface-card rounded-2xl p-5 exam-history">
    <h2 class="font-bold">${title}</h2>
    ${results.map((result,index) => `<button type="button" onclick="showMockResult(state.${key}[${index}])">
      ${mockScore(result)}<span><b>${escapeHtml(mockResultTitle(result))}</b>
      <small>${result.kind === 'custom' ? result.sections.map(part => ({ listening: 'الاستماع', reading: 'القراءة', grammar: 'القرامر' })[part.key]).join(' و') + ' · ' : ''}${new Date(result.date).toLocaleDateString(window.stepLang?.now === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory')} · <bdi>${formatDurationArabic(result.elapsedSeconds || 0).clock}</bdi></small></span>
      <span>عرض التحليل ‹</span></button>`).join('')}
  </section>`;
}

// What went wrong in this exam and is still in the bank of mistakes.
function mockMistakesLeft(result) {
  const ids = new Set((result.review || []).filter(q => q.selected != null && q.selected !== q.correct).map(q => String(q.id)));
  return ['grammar', 'reading', 'listening', 'hassani'].flatMap(bucket => (state.mistakes[bucket] || []).filter(item => ids.has(String(item.originalQuestionId || item.id).split(':').pop())).map(item => ({ ...item, mistakeBucket: bucket })));
}
// With `midway` the exam is still going on: the result so far, and the way back to it.
function showMockResult(result, midway = null) {
  const wrong = midway ? [] : mockMistakesLeft(result);
  const dialog = document.createElement('dialog');
  dialog.className = 'exam-result surface-card' + (midway ? ' is-midway' : '');
  dialog.setAttribute('aria-labelledby','examResultHeading');
  dialog.dir = 'rtl';
  dialog.innerHTML = `<form method="dialog">
    <header><span class="accent-badge exam-symbol">${MOCK_SECTION_ICON_SVG}</span><h2 id="examResultHeading">نتيجة ${escapeHtml(mockResultTitle(result))}</h2>
    <button class="subtle-box" aria-label="إغلاق النتيجة">×</button></header>
    <div class="exam-overview">
      ${mockScore(result,true)}
      <div class="exam-overview-copy">
        <h3>${midway ? 'الدرجة حتى الآن' : 'الدرجة النهائية'}</h3>
        <p>أجبت عن <bdi>${Number(result.answered)||0}/${midway ? midway.total : Number(result.total)||0}</bdi> سؤالًا</p>
        <p>الوقت المستغرق <bdi>${formatDurationArabic(result.elapsedSeconds || 0).clock}</bdi></p>
      </div>
    </div>
    ${midway ? `<button type="button" class="accent-btn exam-go-on" autofocus>${midway.finish || midway.goOn}</button><button type="button" class="subtle-box exam-leave">احفظ واخرج</button>` : ''}
    ${mockAnalysis(result.sections, result, midway)}
    ${midway ? `<div class="practice-numbers">${practiceNumbers(midway.stand)}</div>` : ''}
    ${result.review?.length ? '<button type="button" class="subtle-box exam-open-review">مراجعة إجاباتي</button>' : '<p class="text-sm mt-3">حُفظت هذه المحاولة قبل إضافة مراجعة الإجابات.</p>'}
    ${wrong.length ? `<button type="button" class="accent-btn exam-train-wrong">تدرّب على أخطاء هذا الاختبار (${wrong.length})</button>` : ''}
    ${midway ? '' : `<button class="${wrong.length ? 'subtle-box' : 'accent-btn'}">العودة إلى الاختبارات المحاكية</button>`}
  </form>`;
  document.body.append(dialog);
  dialog.onclose = () => { if (midway && dialog.isConnected) goOnWithPractice(); dialog.remove(); };
  if (midway) dialog.addEventListener('click', event => {
    const jump = event.target.closest('[data-jump]');
    if (jump) goOnWithPractice(Number(jump.dataset.jump));
    else if (event.target.closest('.exam-go-on')) goOnToOpenQuestion();
    else if (event.target.closest('.exam-leave')) void saveAndExitReadingQuiz();
  });
  dialog.querySelector('.exam-open-review')?.addEventListener('click', () => openAnswerReview(result));
  dialog.querySelector('.exam-train-wrong')?.addEventListener('click', () => {
    dialog.close();
    startRunner({ mode: 'mistakes_review', section: 'grammar', sectionLabel: mockResultTitle(result), title: 'أخطاء الاختبار', lessonId: null, questions: restoreReadingContext(wrong) });
  });
  dialog.showModal();
  const value = dialog.querySelector('[data-count]');
  const ring = dialog.querySelector(".exam-score");
  const start = performance.now();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(now) {
    const progress = reduced ? 1 : Math.min(1,Math.max(0,(now-start)/1050));
    const current = Number(value.dataset.count) * (1 - (1-progress)**3);
    value.textContent = Math.round(current);
    ring.style.setProperty('--score-color', scoreColor(current / (Number(result.total) || 1)));
    if (dialog.open && progress < 1) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

// Freeze the graded content. A later edit in the bank must not re-grade past attempts.
function snapshotMockAnswers(questions, answers, spent = {}) {
  return questions.map(q => ({
    id:q.originalQuestionId || q.id, section:q.examSection, prompt:q.prompt, options:[...q.options],
    selected:answers[q.id] ?? null, correct:q.correctIndex, image:q.image || undefined,
    ...(q.examSection === 'grammar' ? { explanation: grammarExplanationFor(q) } : {}),
    promptUnderlines:q.promptUnderlines, passageImage:q.passageImage || undefined,
    ...(spent[q.id] ? { seconds: spent[q.id] } : {}),
    ...(q.examSection === 'grammar' ? { rule: ruleOfQuestion(q) || undefined } : { piece: questionPiece(q).slice(0, 80), pieceName: (englishPassageName(q.pieceName) || arabicPassageName(q.pieceName)).slice(0, 60) || undefined })
  }));
}

// A training that is corrected at its end is looked through in the same window.
const trainingReview = session => ({ review: snapshotMockAnswers(session.questions.map(q => ({ ...q, examSection: q.section || session.section })), session.answers), asked: session.questions });
function openAnswerReview(result) {
  const names = {listening:'الاستماع',reading:'القراءة',grammar:'القرامر'};
  const rows = result.review.map((q,i) => ({q, number:i+1,
    status:q.selected == null ? 'skipped' : q.selected === q.correct ? 'correct' : 'wrong'}));
  const bank = window.HASSANI_MODELS_DATA;
  const originals = new Map([...bank.reading,...bank.frequent,...bank.listening,...bank.grammar,{questions:window.LISTENING_BANK || []},{questions:window.SIMULATOR_BANK || []},{questions:result.asked || []}]
    .flatMap(m=>m.questions.map(q=>[q.id,q])));
  const dialog = document.createElement('dialog');
  dialog.className = 'exam-result surface-card exam-review';
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby','reviewHeading');
  dialog.innerHTML = `<header><h2 id="reviewHeading">مراجعة إجاباتي</h2><button class="subtle-box" aria-label="إغلاق المراجعة">×</button></header>
    <div class="review-filters">
      <select aria-label="القسم" class="subtle-box"><option value="all">كل الأقسام</option>
      ${Object.entries(names).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
      <select aria-label="حالة الإجابة" class="subtle-box">
      <option value="all">كل الإجابات</option><option value="wrong">الخاطئة</option>
      <option value="skipped">المتروكة</option><option value="correct">الصحيحة</option></select>
    </div>
    <div class="review-list"></div>
    <button class="accent-btn">العودة إلى النتيجة</button>`;
  const [section,status] = dialog.querySelectorAll('select');
  const list = dialog.querySelector('.review-list');
  section.hidden = new Set(rows.map(({q}) => q.section)).size < 2;
  function render() {
    const visible = rows.filter(r => (section.value==='all'||r.q.section===section.value) &&
      (status.value==='all'||r.status===status.value));
    list.innerHTML = visible.map(({q,number,status})=>{
      const labels = {correct:'صحيحة',wrong:'خاطئة',skipped:'متروكة'};
      const original = originals.get(q.id);
      const same = original?.prompt === q.prompt;
      const explanation = q.section === 'grammar' ? grammarExplanationFor(q, original) : same ? explanationOf(original) : '';
      const looked = same && status === 'wrong' ? whyItLookedRight({ ...original, options: q.options, correctIndex: q.correct }, q.selected) : '';
      const sound = same && original.audio ? `<audio class="quiz-sound" controls preload="none" src="${escapeHtml(resolvePlatformAssetUrl(original.audio))}"></audio>
        <details><summary>نص المقطع</summary><p dir="ltr" style="white-space:pre-line">${escapeHtml(original.transcript)}</p></details><small>${escapeHtml(original.source)}</small>` : '';
      const text = same ? restoredPassage(original)?.text || original.passage || '' : '';
      const context = text.trim() ?
        `<details><summary>عرض القطعة</summary><p dir="auto">${markedPassage(text, readingProof(original)?.[0])}</p></details>` : renderPassageScan(q);
      const image = /^assets\/[\w.\/-]+$/i.test(q.image||'') ?
        `<img loading="lazy" src="${escapeHtml(resolvePlatformAssetUrl(q.image))}" alt="صورة السؤال">` : '';
      return `<article class="subtle-box" data-answer-status="${status}">
        <div><b>السؤال ${number} · ${names[q.section] || ''}</b><span>${labels[status]}</span></div>
        ${same && englishPassageName(original.pieceName) ? `<b dir="auto">${escapeHtml(englishPassageName(original.pieceName))}</b>` : ''}
        ${sound}${context}${image}
        <h3 class="font-en" dir="auto">${renderPromptWithLines(q)}</h3>
        ${q.selected == null ? '<small>لم تحدد إجابة</small>' : ''}
        ${q.options.map((option,i)=>`<div class="review-option ${i===q.correct?'right':i===q.selected?'miss':''}">
          <span dir="auto">${escapeHtml(option)}</span>
          ${i===q.correct ? `<small>${i===q.selected?'إجابتك الصحيحة':'الإجابة الصحيحة'}</small>` : i===q.selected?'<small>إجابتك</small>':''}</div>`).join('')}
        ${explanation ? `<p dir="rtl"><strong>شرح الإجابة</strong> · ${escapeHtml(explanation)}</p>` : ''}
        ${looked ? `<p dir="rtl"><strong>لماذا بدا اختيارك منطقيًا؟</strong> · ${escapeHtml(looked)}</p>` : ''}
        </article>`;
    }).join('') || '<p>لا توجد أسئلة تطابق اختيارك.</p>';
    list.scrollTop = 0;
  }
  section.onchange = status.onchange = render;
  for (const button of dialog.querySelectorAll('button')) button.onclick = ()=>dialog.close();
  dialog.onclose = ()=>dialog.remove();
  document.body.append(dialog);
  render();
  dialog.showModal();
}

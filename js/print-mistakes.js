/* The mistakes of one section on paper: the questions first, and the key on a page of its own. */
let pageTitle = '';
function printMistakes() {
  if (activeMistakeTab === 'words') { printWordMistakes(); return; }
  const list = restoreReadingContext(shownMistakes()).map(withQuizChoices);   // a question whose source gives only the answer is asked with choices
  if (!list.length) { showToast('لا توجد أخطاء محفوظة في هذا القسم.'); return; }
  const part = activeMistakeTab === 'hassani' ? activeHassaniMistakeSection : activeMistakeTab;
  const title = 'أخطائي في ' + { grammar: 'القرامر', reading: 'القراءة', listening: 'الاستماع' }[part];
  // The questions of a passage stand together under its text, wherever they were saved.
  const pieces = new Map();
  for (const q of list) { const key = part === 'reading' ? questionPiece(q) : 'all'; pieces.set(key, [...(pieces.get(key) || []), q]); }
  const letters = 'ABCDEF', asked = [];
  const picture = src => src ? `<img src="${escapeHtml(resolvePlatformAssetUrl(src))}" alt="">` : '';
  const body = [...pieces.values()].map(items => {
    const first = items[0], text = part === 'reading' ? restoredPassage(first)?.text || first.passage?.trim() || '' : '', name = part === 'reading' ? englishPassageName(first.pieceName) : '';
    const passage = text || first.passageImage ? `<section class="print-passage">${name ? `<h2>${escapeHtml(name)}</h2>` : ''}${text ? `<p>${escapeHtml(text)}</p>` : picture(first.passageImage)}</section>` : '';
    const figures = [...new Set(items.map(q => q.image).filter(Boolean))];
    return passage + items.map(q => {
      asked.push(q);
      return `<section class="print-question">${figures.includes(q.image) && figures.splice(figures.indexOf(q.image), 1) ? picture(q.image) : ''}<h3 dir="auto"><b>${asked.length}</b><span>${renderPromptWithLines(q)}</span></h3>
        <ol>${q.options.map((option, i) => `<li><b>${letters[i]}</b><span dir="auto">${escapeHtml(option)}</span></li>`).join('')}</ol></section>`;
    }).join('');
  }).join('');
  putOnPaper(title, `<h1 dir="rtl">${title}</h1><div dir="ltr">${body}</div>
    <section class="print-key"><h1 dir="rtl">مفتاح الإجابة</h1><ol dir="ltr">${asked.map((q, i) => `<li><span>${i + 1}</span><b>${isGradableQuizQuestion(q) ? letters[q.correctIndex] : '–'}</b></li>`).join('')}</ol></section>`);
}
function putOnPaper(title, html) {
  document.getElementById('printSheet')?.remove();
  const sheet = document.createElement('div');
  sheet.id = 'printSheet';
  sheet.innerHTML = html;
  document.body.append(sheet);
  document.body.classList.add('has-print-sheet');
  pageTitle ||= document.title;
  document.title = title;
  const pictures = [...sheet.querySelectorAll('img')].map(img => img.decode().catch(() => img.remove()));
  Promise.race([Promise.all(pictures), new Promise(done => setTimeout(done, 6000))]).then(() => {
    if (!sheet.isConnected) return;
    print();
    // The sheet stays until the student is back on the page: some phones draw it only after the print window has opened.
    addEventListener('pointerdown', () => { if (!sheet.isConnected) return; sheet.remove(); document.body.classList.remove('has-print-sheet'); document.title = pageTitle; pageTitle = ''; }, { once: true });
  });
}

/* The number of a model in Aayed's course and in al-Hassani's files, from the owner's table in the questions page. */
const AAYED_NUMBERS = {
  reading: { 5: 3, 6: 11, 7: 7, 8: 8, 9: 4, 10: 12, 11: 2, 12: 6, 13: 5, 14: 15, 15: 19, 16: 20, 17: 20, 18: 18, 19: 21, 20: 25, 21: 26, 22: 31, 23: 24, 24: 22, 25: 27, 26: 28, 27: 30, 28: 29, 29: 32, 30: 15, 31: 16, 32: 33, 33: 34, 35: 17, 38: 35, 39: 36, 40: 38, 41: 39, 42: 40, 43: 41, 44: 42, 45: 43, 46: 44, 47: 45, 48: 46, 49: 47, 50: 48, 51: 49, 52: 50 },
  grammar: { 5: 6, 6: 5, 7: 25, 8: 24, 9: 16, 10: 22, 11: 21, 12: 20, 13: 1, 14: 19, 15: 15, 16: 4, 17: 23, 18: 30, 19: 17, 20: 18, 21: 2, 22: 11, 23: 10, 24: 3, 25: 9, 26: 8, 27: 7, 28: 12, 29: 13, 30: 14, 31: 35, 32: 26, 33: 27, 34: 28, 38: 29, 39: 30, 40: 31, 41: 32, 42: 33, 43: 34, 44: 35, 45: 38, 46: 39, 47: 40, 48: 41, 49: 42, 50: 43, 51: 44, 52: 45 }
};
const modelNumberAsked = { part: 'reading', by: 'aayed', number: '' };
function modelNumbersBox() {
  const pair = (key, options) => `<div class="exam-pair">${options.map(([value, label]) => `<button type="button" class="${modelNumberAsked[key] === value ? 'accent-btn' : 'subtle-box'}" data-model-number="${key}" data-value="${value}" aria-pressed="${modelNumberAsked[key] === value}">${label}</button>`).join('')}</div>`;
  return `<section class="model-numbers help-box" aria-label="رقم النموذج عند عايد والحساني"><h3>اكتب الرقم ويظهر لك ما يقابله</h3>${pair('part', [['reading', 'ريدنق'], ['grammar', 'قرامر']])}${pair('by', [['aayed', 'الرقم عند عايد'], ['hassani', 'الرقم عند الحساني']])}
    <input type="text" inputmode="numeric" maxlength="2" class="subtle-box" value="${modelNumberAsked.number}" placeholder="رقم النموذج" aria-label="رقم النموذج"><div class="model-number-found" role="status">${modelNumberFound()}</div></section>`;
}
function modelNumberFound() {
  const { part, by, number } = modelNumberAsked, n = Number(number), table = AAYED_NUMBERS[part], name = part === 'reading' ? 'ريدنق' : 'قرامر';
  if (!n) return '';
  const aayed = by === 'aayed' ? [n] : Object.keys(table).filter(key => table[key] === n), hassani = by === 'aayed' ? table[n] : n;
  const model = (window.HASSANI_MODELS_DATA?.[part] || []).find(item => item.number === hassani);
  if (by === 'aayed' && !hassani) return '<p>هذا الرقم غير موجود في الجدول.</p>';
  if (!model) return '<p>لا يوجد نموذج بهذا الرقم عند الحساني.</p>';
  return `<p>${by === 'aayed' ? `يقابله <b>${name} الحساني، نموذج ${hassani}</b>` : aayed.length ? `يقابله <b>${name} عايد، نموذج ${aayed.join(' ونموذج ')}</b>` : 'لا يقابله نموذج عند عايد في الجدول.'}</p>
    <button type="button" class="accent-btn" onclick="openPlanModel('${model.id}')">فتح ${name} الحساني ${hassani}</button>`;
}
document.addEventListener('click', event => {
  const button = event.target.closest?.('[data-model-number]');
  if (!button) return;
  modelNumberAsked[button.dataset.modelNumber] = button.dataset.value;
  const box = button.closest('.model-numbers');
  box.querySelectorAll(`[data-model-number=${button.dataset.modelNumber}]`).forEach(other => { const on = other === button; other.className = on ? 'accent-btn' : 'subtle-box'; other.setAttribute('aria-pressed', String(on)); });
  box.querySelector('.model-number-found').innerHTML = modelNumberFound();
});
document.addEventListener('input', event => {
  const box = event.target.closest?.('.model-numbers');
  if (!box) return;
  event.target.value = modelNumberAsked.number = event.target.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
  box.querySelector('.model-number-found').innerHTML = modelNumberFound();
});

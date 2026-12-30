const testEnglishLinks = [
  {
    "title": "Why we sleep",
    "url": "https://test-english.com/reading/b1-b2/why-we-sleep-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "The business of running",
    "url": "https://test-english.com/reading/b1-b2/the-business-of-running-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Why we can't stop lying",
    "url": "https://test-english.com/reading/b1-b2/why-we-cant-stop-lying-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Incredible hoaxes",
    "url": "https://test-english.com/reading/b1-b2/incredible-hoaxes-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Crazy conspiracy theories",
    "url": "https://test-english.com/reading/b1-b2/crazy-conspiracy-theories-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Supernova hunters",
    "url": "https://test-english.com/reading/b1-b2/supernova-hunters-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Binge-watching",
    "url": "https://test-english.com/reading/b1-b2/binge-watching-b1-b2-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Can you stay friends after divorce?",
    "url": "https://test-english.com/reading/b1-b2/can-you-stay-friends-after-divorce/",
    "level": "B1+"
  },
  {
    "title": "Seeding clouds to make rain",
    "url": "https://test-english.com/reading/b1-b2/seeding-clouds-to-make-rain-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "AI boomers vs AI doomers",
    "url": "https://test-english.com/reading/b1-b2/ai-boomers-vs-ai-doomers-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "What type of accommodation best suits you?",
    "url": "https://test-english.com/reading/b1-b2/what-type-of-accommodation-best-suits-you-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Deadly TikTok challenges",
    "url": "https://test-english.com/reading/b1-b2/deadly-tiktok-challenges-reading-test/",
    "level": "B1+"
  },
  {
    "title": "World walker",
    "url": "https://test-english.com/reading/b1-b2/world-walker-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Food miles: Is buying local food always better?",
    "url": "https://test-english.com/reading/b1-b2/is-buying-local-food-always-better-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Your mental health starts in your gut",
    "url": "https://test-english.com/reading/b1-b2/your-mental-health-starts-in-your-gut-b1-english-reading/",
    "level": "B1+"
  },
  {
    "title": "Where are the Harry Potter Stars now?",
    "url": "https://test-english.com/reading/b1-b2/where-are-the-harry-potter-stars-now-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Strange burial",
    "url": "https://test-english.com/reading/b1-b2/strange-burial-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Fear of Missing Out (FOMO)",
    "url": "https://test-english.com/reading/b1-b2/fear-of-missing-out-fomo-reading-test/",
    "level": "B1+"
  },
  {
    "title": "The alcohol-free month challenge",
    "url": "https://test-english.com/reading/b1-b2/the-alcohol-free-month-challenge-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Extreme weather",
    "url": "https://test-english.com/reading/b1-b2/extreme-weather-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Scamming the Scammers",
    "url": "https://test-english.com/reading/b1-b2/scamming-the-scammers-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "Profiting from true crime stories",
    "url": "https://test-english.com/reading/b1-b2/profiting-from-true-crime-stories-b1-english-reading/",
    "level": "B1+"
  },
  {
    "title": "Eco-terrorism",
    "url": "https://test-english.com/reading/b1-b2/eco-terrorism-b1-english-reading-test/",
    "level": "B1+"
  },
  {
    "title": "A paranormal experience?",
    "url": "https://test-english.com/reading/b1-b2/a-paranormal-experience/",
    "level": "B1+"
  }
];
const councilPage = level => (title, page) => ({ title, level, url: `https://learnenglish.britishcouncil.org/free-resources/reading/${level.toLowerCase()}/${page}` });
const councilB1 = councilPage('B1'), councilB2 = councilPage('B2');
const eslStory = (title, page) => ({ title, url: `https://www.esl-lab.com/stories/${page}/` });
const cambridgePage = (title, page) => ({ title, url: `https://www.cambridgeenglish.org/learning-english/activities-for-learners/${page}` });
const linguaPage = (title, page, level = 'B2') => ({ title, level, url: `https://lingua.com/english/reading/${page}/` });
// Only texts as hard as the passages of the models and the published B1+ tests were taken from each site.
const READING_SOURCES = [
  { id: 'british-council', title: 'British Council', level: 'B1 – B2',
    about: 'موقع المجلس الثقافي البريطاني لتعلم الإنجليزية. يبدأ الدرس بتمرين على المفردات، وبعده النص، ثم أسئلة تصحح نفسها.',
    use: 'لا تتجاوز تمرين المفردات؛ فهو يجهزك للنص ويزيد حصيلتك لأسئلة المصطلحات.',
    links: [
      councilB1('A travel guide', 'travel-guide'), councilB1('An email request for help', 'email-request-help'), councilB1('Digital habits across generations', 'digital-habits-across-generations'),
      councilB1('Encyclopedia entry', 'encyclopedia-entry'), councilB1('Innovation in business', 'innovation-business'), councilB1('Robot teachers', 'robot-teachers'),
      councilB1('Social media influencers', 'social-media-influencers'), councilB1('The legend of fairies', 'legend-fairies'),
      councilB2('An email from a friend', 'email-friend'), councilB2('Asteroids', 'asteroids'), councilB2('Star Wars and the hero myth', 'star-wars-hero-myth'),
      councilB2('The Buy Nothing movement', 'buy-nothing-movement'), councilB2('Why bridges collapse', 'why-bridges-collapse'), councilB2('Work–life balance', 'work-life-balance')
    ] },
  { id: 'esl-lab', title: 'ESL Lab', level: 'قريب من B1+\u200e',
    about: 'موقع معروف بالاستماع وليس فيه قسم مستقل للقراءة. اخترنا منه قصص Life Stories لأن معها نصًا مكتوبًا وتسجيلًا صوتيًا وأسئلة فهم تصحح نفسها.',
    use: 'اقرأ القصة أولًا بدون الصوت وحل الأسئلة، ثم اسمعها. بهذا تتدرب على القراءة والاستماع معًا.',
    links: [
      eslStory('Lucky or Not? Tom’s Quest for the Perfect Apartment', 'new-york-apartment'), eslStory('The Unpaid Overtime Dilemma', 'overtime-pay'), eslStory('Dancing to Your Own Beat', 'fashion-statement'),
      eslStory('The Eccentric International Student’s Guide to Birthday Parties', 'birthday-parties'), eslStory('Love, Scams, and Unexpected Heroes', 'identity-scam'), eslStory('Foreign But Fabulous: Thriving as an International Student', 'study-abroad'),
      eslStory('The Tale of Global Business Success', 'shoe-company'), eslStory('Nervous Teacher, Big Heart', 'language-teacher'), eslStory('From City Lights to Starry Nights', 'homestay'),
      eslStory('Adventures in Education', 'adventures-in-education'), eslStory('Bridging Cultures, Igniting Minds', 'english-teacher'), eslStory('Peak Performance: Daniel’s Climb to Business Success', 'overseas-business-success'),
      eslStory('Tim’s AI Writing Escapade', 'ai-writing-tool'), eslStory('Healing in the Jungle', 'healing-in-the-jungle'), eslStory('Smart Hospitality: A Case Study', 'hotel-tour-packages')
    ] },
  { id: 'cambridge', title: 'Cambridge English', level: 'B1 – B2',
    about: 'تمارين قصيرة من الجهة التي تعد اختبارات كامبريدج. كل تمرين يدربك على مهارة محددة، مثل البحث السريع عن المعلومة أو فهم المعنى غير المباشر أو معرفة مرجع الكلمة.',
    use: 'التمرين يأخذ من 5 إلى 10 دقائق، فهو مناسب بين المذاكرة. تمرين Retail therapy يفيدك في أسئلة الضمائر.',
    links: [
      cambridgePage('Retail therapy', 'b2r003-retail-therapy'), cambridgePage('Being an adult', 'b2r002-being-an-adult'), cambridgePage('Millionaires and billionaires', 'b2r051-millionaires-and-billionaires'),
      cambridgePage('Learning about archery', 'b2r005-learning-about-archery'), cambridgePage('The Diamond Eagle', 'b2g055-the-diamond-eagle'), cambridgePage('Speaking to the world', 'b2g093-speaking-to-the-world'),
      cambridgePage('The truth about ballet', 'b1r004-the-truth-about-ballet'), cambridgePage('Websites for teens', 'b1r005-websites-for-teens'), cambridgePage('A comic book', 'b1r003-a-comic-book'),
      cambridgePage('Arranging to meet', 'b1r001-arranging-to-meet'), cambridgePage('Shopping in a department store', 'b1r002-shopping-in-a-department-store'), cambridgePage('Order of events', 'b2w003-order-of-events')
    ] },
  { id: 'test-english', title: 'Test English', level: 'B1+',
    about: 'أقرب المصادر لمستوى الاختبار، وكل قطعه من مستوى B1+\u200e. مع كل قطعة أسئلة اختيار من متعدد وتمارين مفردات.',
    use: 'احسب وقتك في كل قطعة، ثم راجع سبب كل إجابة خاطئة قبل أن تنتقل لغيرها.',
    links: testEnglishLinks },
  { id: 'lingua', title: 'Lingua', level: 'B1 – B2',
    about: 'قطع قصيرة من 200 إلى 330 كلمة تقريبًا، أغلبها عن مدن ومعالم مشهورة. تحت كل قطعة أسئلة اختيار من متعدد.',
    use: 'مناسب للتدريب اليومي السريع: قطعة واحدة في أقل من عشر دقائق. القراءة والأسئلة مجانية، والصوت باشتراك.',
    links: [
      linguaPage('Going to work in the morning', 'going-to-work', 'B1'), linguaPage('Chicago', 'chicago'), linguaPage('Miami', 'miami'), linguaPage('Las Vegas', 'las-vegas'),
      linguaPage('London', 'london'), linguaPage('Yellowstone National Park', 'yellowstone-national-park'), linguaPage('Los Angeles', 'los-angeles'), linguaPage('Washington, D.C.', 'washington'),
      linguaPage('The Empire State Building', 'empire-state-building'), linguaPage('The Statue of Liberty', 'statue-of-liberty'), linguaPage('The Golden Gate Bridge', 'golden-gate-bridge')
    ] }
];
// The ids of the Test English links are older than the other sources and stay as they were, so what a student marked is kept.
const readingLinkId = (source, url) => (source.id === 'test-english' ? 'reading-training-' : `reading-${source.id}-`) + url.replace(/\/$/, '').split('/').at(-1).replace(/\.html$/, '');
const readingCount = n => arabicCount(n, 'سؤال', 'سؤالان', 'أسئلة', 'سؤالًا');
const readingPartKey = (skill, part, from = trainingSetup('reading').from) => `reading-skill:${from === 'mix' ? 'v1' : from + '1'}:${skill.id}:${part + 1}`;

function openReadingSkill(id, part = 0) {
  const { from, late } = trainingSetup('reading'), skill = window.READING_SKILL_BANK.find(item => item.id === id), parts = skill ? readingSkillParts(skill, from) : [], questions = parts[part];
  if (!questions?.length) return;
  openTraining({ mode: 'reading_skill', section: 'reading', sectionLabel: 'تدريب القراءة',
    title: skill.title + (parts.length > 1 ? ` · الجزء ${part + 1}` : ''), progressKey: readingPartKey(skill, part) }, questions, () => ({ questions, late }));
}

const readingPassageKey = passage => `reading-passage:v1:${passage.key}`;
function openReadingPassage(key) {
  const passage = readingPassageTopics('mix').flatMap(topic => topic.passages).find(item => item.key === key), { late } = trainingSetup('reading');
  if (!passage) return;
  openTraining({ mode: 'reading_skill', section: 'reading', sectionLabel: 'تدريب القراءة', title: passage.title, progressKey: readingPassageKey(passage) }, passage.questions, () => ({ questions: passage.questions, late }));
}

// The page is two ways to practise. The chosen one stays chosen while the platform is open.
let readingWay = 'skills';
function renderReadingPractice(container) {
  const { from } = trainingSetup('reading'), topics = readingPassageTopics(from), passages = topics.flatMap(topic => topic.passages);
  const skills = (window.READING_SKILL_BANK || []).map(skill => { const parts = readingSkillParts(skill, from); return { ...skill, parts, questions: parts.flat() }; }).filter(skill => skill.questions.length);
  const count = list => list.reduce((n, item) => n + item.questions.length, 0);
  const way = (id, title, text, total) => `<button type="button" class="${readingWay === id ? 'accent-btn' : 'surface-card'} rounded-2xl" data-reading-way="${id}" aria-pressed="${readingWay === id}">
      <strong>${title}</strong><span>${text}</span><small>${total}</small></button>`;
  container.innerHTML = fullTrainingCard('reading') + trainingBar('reading') + `<div class="reading-ways">${way('skills', 'تدريب على مهارة محددة', 'اختر نوع السؤال الذي يصعب عليك وتدرب عليه وحده.', readingCount(count(skills)))}${
    way('passages', 'تدريب على القطع', 'اختر قطعة، اقرأ نصها وحل أسئلتها.', arabicCount(passages.length, 'قطعة', 'قطعتان', 'قطع', 'قطعة') + ' · ' + readingCount(count(passages)))}</div>`
    + (readingWay === 'skills' ? readingSkillCards(skills) : readingPassageLists(topics) + readingSourceLists());
  bindTrainingBar(container, 'reading', renderReadingPractice);
  for (const button of container.querySelectorAll('[data-reading-way]')) button.onclick = () => {
    if (readingWay === button.dataset.readingWay) return;
    readingWay = button.dataset.readingWay;
    renderReadingPractice(container);
    container.querySelector('[data-reading-way][aria-pressed=true]').focus({ preventScroll: true });
  };
  for (const button of container.querySelectorAll('[data-skill]')) {
    const [id, part] = button.dataset.skill.split(':');
    button.onclick = () => openReadingSkill(id, Number(part));
  }
  for (const button of container.querySelectorAll('[data-passage]')) button.onclick = () => openReadingPassage(button.dataset.passage);
  const search = container.querySelector('#passageSearchInput');
  if (search) {
    search.oninput = () => { passageQuery = search.value; showSoughtPassages(container); };
    for (const button of container.querySelectorAll('[data-passage-filter]')) button.onclick = () => {
      passageFilter = button.dataset.passageFilter;
      for (const other of container.querySelectorAll('[data-passage-filter]')) {
        other.classList.toggle('accent-btn', other === button);
        other.classList.toggle('subtle-box', other !== button);
        other.setAttribute('aria-pressed', String(other === button));
      }
      showSoughtPassages(container);
    };
    if (passageSought()) showSoughtPassages(container);
  }
  container.querySelectorAll('[data-reading-list]').forEach(details => details.addEventListener('toggle', () => {
    if (passageSought() && details.dataset.readingList.startsWith('topic-')) return;   // opened by the search, not by the student
    if (details.open) window.__activeReadingList = details.dataset.readingList;
    else if (window.__activeReadingList === details.dataset.readingList) window.__activeReadingList = null;
  }));
  bindTrainingCompletion(container);
}

function readingSkillCards(skills) {
  return `<div class="rule-training-grid">${skills.map(skill => {
    const states = skill.parts.map((questions, part) => {
      const key = readingPartKey(skill, part);
      return getSavedRunnerProgress(key) ? 'open' : state.completedQuizzes.includes(key) ? 'done' : '';
    });
    const status = states.every(s => s === 'done') ? 'مكتمل' : states.some(Boolean) ? 'قيد التدريب' : '';
    const label = (s, part) => skill.parts.length === 1 ? stepLayout.button(s === 'open' ? 'resumeQuiz' : 'startQuiz')
      : `${s === 'open' ? 'استكمال ' : ''}الجزء ${part + 1}${s === 'done' ? ' ✓' : ''}`;
    return `<article class="surface-card rounded-2xl p-4 space-y-3"><h3 class="font-bold">${escapeHtml(skill.title)}</h3>
      <p class="text-sm">${readingCount(skill.questions.length)}${status ? ' · ' + status : ''}</p>
      <p class="skill-hint text-xs leading-6">${escapeHtml(skill.hint)}</p>
      <div class="skill-parts">${skill.parts.map((questions, part) => `<button type="button" class="accent-btn rounded-xl px-4 py-2 text-sm font-bold" data-skill="${skill.id}:${part}" aria-label="${escapeHtml(skill.title)}، ${skill.parts.length > 1 ? `الجزء ${part + 1}، ` : ''}${readingCount(questions.length)}">${label(states[part], part)}</button>`).join('')}</div></article>`;
  }).join('')}</div>`;
}

const readingList = (id, name, badge, body) => `<details class="surface-card rounded-2xl overflow-hidden listening-training-category" data-reading-list="${id}" ${window.__activeReadingList === id ? 'open' : ''}>
      <summary class="p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer font-bold text-sm">
        <span class="source-name">${name}</span>
        <span class="flex items-center gap-2"><span class="accent-badge rounded-full px-2.5 py-1 text-[11px]" data-training-count>${badge}</span><span class="training-chevron" aria-hidden="true"></span></span>
      </summary>
      <div class="listening-training-reveal">${body}</div></details>`;

// "الاسم · Name": the Arabic name, and the English one under it. In English the second says it alone.
function passageHeading(title) {
  const [arabic, english] = title.split(' · ');
  return window.stepLang?.now === 'en' ? escapeHtml(english) : `${escapeHtml(arabic)}<bdi dir="ltr">${escapeHtml(english)}</bdi>`;
}
// Finding a passage: by either of its names, and by how far the student is with it. Both stay while the platform is open.
let passageQuery = '', passageFilter = 'all';
const PASSAGE_FILTERS = [['all', 'الكل'], ['frequent', 'الأكثر تكرارًا'], ['new', 'لم أبدأها'], ['open', 'قيد التدريب'], ['done', 'مكتملة']];
// Spellings a student would not tell apart count as one.
const findForm = text => text.toLowerCase().replace(/[\u064B-\u065F\u0640’']/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();

function passageSearch() {
  return `<div class="surface-card rounded-2xl p-4 passage-find">
    <input type="search" id="passageSearchInput" class="w-full subtle-box rounded-xl px-4 py-2.5 text-sm outline-none" value="${escapeHtml(passageQuery)}" placeholder="ابحث باسم القطعة بالعربي أو الإنجليزي" aria-label="ابحث باسم القطعة" autocomplete="off">
    <div class="passage-filters" role="group" aria-label="تصفية القطع">${PASSAGE_FILTERS.map(([id, name]) => `<button type="button" class="${passageFilter === id ? 'accent-btn' : 'subtle-box'} rounded-xl" data-passage-filter="${id}" aria-pressed="${passageFilter === id}">${name}</button>`).join('')}</div>
    <p class="passage-found" role="status" hidden></p></div>`;
}

// Cards are hidden in place, so the box keeps the cursor while the student types.
const passageSought = () => Boolean(findForm(passageQuery)) || passageFilter !== 'all';
function showSoughtPassages(container) {
  const words = findForm(passageQuery), sought = passageSought();
  let found = 0;
  for (const list of container.querySelectorAll('[data-reading-list^="topic-"]')) {
    let here = 0;
    for (const card of list.querySelectorAll('article')) {
      const fits = card.dataset.find.includes(words) && (passageFilter === 'all' || card.dataset.tags.split(' ').includes(passageFilter));
      card.hidden = !fits;
      if (fits) here++;
    }
    list.hidden = !here;
    list.open = sought ? here > 0 : window.__activeReadingList === list.dataset.readingList;
    found += here;
  }
  const note = container.querySelector('.passage-found');
  note.hidden = !sought;
  note.textContent = found ? arabicCount(found, 'قطعة واحدة', 'قطعتان', 'قطع', 'قطعة') : 'ما فيه قطعة تطابق بحثك. جرّب اسمًا آخر أو اختر «الكل».';
  for (const part of container.querySelectorAll('.reading-more, .reading-more + div')) part.hidden = sought;
}

function readingPassageLists(topics) {
  return passageSearch() + `<div class="space-y-3">${topics.map(topic => {
    const states = topic.passages.map(passage => getSavedRunnerProgress(readingPassageKey(passage)) ? 'open' : state.completedQuizzes.includes(readingPassageKey(passage)) ? 'done' : '');
    return readingList('topic-' + topic.id, escapeHtml(topic.title), `${states.filter(s => s === 'done').length}/${topic.passages.length} مكتمل`,
      `<div class="reading-practice passage-list">${topic.passages.map((passage, i) => `<article class="subtle-box" data-completed-lesson="${states[i] === 'done' ? 1 : 0}" data-find="${escapeHtml(findForm(passage.title))}" data-tags="${states[i] || 'new'}${passage.frequent ? ' frequent' : ''}">
          <h3>${passageHeading(passage.title)}</h3>
          <p>${[readingCount(passage.questions.length), passage.frequent && 'من الأكثر تكرارًا', { open: 'قيد التدريب', done: 'مكتمل' }[states[i]]].filter(Boolean).join(' · ')}</p>
          <div><button type="button" class="accent-btn" data-passage="${passage.key}" aria-label="${escapeHtml(passage.title)}">${stepLayout.button(states[i] === 'open' ? 'resumeQuiz' : 'startQuiz')}</button></div>
        </article>`).join('')}</div>`);
  }).join('')}</div>`;
}

function readingSourceLists() {
  return `<div class="reading-more"><h2>قطع من مواقع أخرى</h2><p>قطع بمستوى الاختبار تفتح في صفحة جديدة، ثم ترجع وتحددها كمكتملة.</p></div>
    <div class="space-y-3">${READING_SOURCES.map(source => {
    const done = source.links.filter(link => state.completedLessons.includes(readingLinkId(source, link.url))).length;
    return readingList('source-' + source.id, `<bdi>${escapeHtml(source.title)}</bdi><bdi class="source-level">${escapeHtml(source.level)}</bdi>`, `${done}/${source.links.length} مكتمل`,
      `<div class="source-about text-xs sm:text-sm leading-7"><p>${escapeHtml(source.about)}</p><p><strong>كيف تستفيد منه؟</strong> ${escapeHtml(source.use)}</p></div>
        <div class="reading-practice">${source.links.map(link => `<article class="subtle-box">
          <h3 dir="auto">${escapeHtml(link.title)}${link.level ? ` <span class="text-xs font-semibold" style="color:var(--text-muted)">${link.level}</span>` : ''}</h3>
          <div><a class="accent-btn" target="_blank" rel="noopener noreferrer" href="${escapeHtml(link.url)}">${stepLayout.button('openPassage')}</a>
          <button class="elevated-box" type="button" data-read-done="${readingLinkId(source, link.url)}"></button></div>
        </article>`).join('')}</div>`);
  }).join('')}</div>`;
}

// Shared behavior keeps the active category and keyboard focus on the same card.
function bindTrainingCompletion(container) {
  for (const button of container.querySelectorAll('[data-read-done],[data-listen-done]')) {
    const id = button.dataset.readDone || button.dataset.listenDone;
    const card = button.closest('article');
    const paint = done => {
      const visual = getCompletedLessonVisuals(done);
      card.dataset.completedLesson = done ? '1' : '0';
      card.style.cssText = visual.cardStyle;
      card.querySelector('h3').className = visual.titleClass;
      button.style.cssText = visual.completeBtnStyle;
      button.setAttribute('aria-pressed',String(done));
      button.innerHTML = stepLayout.button(done ? 'doneLesson' : 'markLesson');
    };
    paint(state.completedLessons.includes(id));
    button.onclick = () => {
      const done = !state.completedLessons.includes(id);
      if (done) state.completedLessons.push(id);
      else state.completedLessons = state.completedLessons.filter(value => value !== id);
      paint(done);
      const group = card.closest('[data-training-category],[data-reading-list]');
      if (group) {
        const all = group.querySelectorAll('[data-listen-done],[data-read-done]'), count = [...all].filter(b => b.getAttribute('aria-pressed') === 'true').length;
        group.querySelector('summary .accent-badge').textContent = count + '/' + all.length + ' مكتمل';
        if (group.dataset.trainingCategory) window.__activeListeningTrainingCategory = group.dataset.trainingCategory;
      }
      saveState();
    };
  }
}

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
const blogPage = (title, page) => ({ title, url: `https://stepenglishtest.blogspot.com/p/${page}.html` });
const councilPage = level => (title, page) => ({ title, level, url: `https://learnenglish.britishcouncil.org/free-resources/reading/${level.toLowerCase()}/${page}` });
const councilB1 = councilPage('B1'), councilB2 = councilPage('B2');
const eslStory = (title, page) => ({ title, url: `https://www.esl-lab.com/stories/${page}/` });
const cambridgePage = (title, page) => ({ title, url: `https://www.cambridgeenglish.org/learning-english/activities-for-learners/${page}` });
const linguaPage = (title, page, level = 'B2') => ({ title, level, url: `https://lingua.com/english/reading/${page}/` });
// Only texts as hard as the passages of the models and the published B1+ tests were taken from each site.
const READING_SOURCES = [
  { id: 'step-blog', title: 'اختبار ستيب بدون تعقيد', level: 'بأسلوب ستيب',
    about: 'موقع عربي مخصص لاختبار ستيب. قطعه مكتوبة بأسلوب الاختبار، وبعضها من القطع المتكررة مثل الأم الكورية وجسر الملك فهد.',
    use: 'اقرأ القطعة، ثم حل أسئلتها في الصفحة نفسها. ابدأ به إذا كان اختبارك قريبًا.',
    links: [
      blogPage('الأم الكورية', 'blog-page_8'), blogPage('جسر الملك فهد', 'blog-page_10'), blogPage('النجوم', 'blog-page_11'),
      blogPage('الحرب العالمية الثانية', 'blog-page_13'), blogPage('صفار البيض', 'import-urlhttpsfonts'), blogPage('تاريخ صناعة الورق', 'passage-6'),
      blogPage('جزر هاواي وسبب ظهورها', 'passage-7'), blogPage('عمل المساعد القانوني', 'passage-8'), blogPage('فراولة كاليفورنيا', 'passage-9')
    ] },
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
const readingPartKey = (skill, part) => `reading-skill:v1:${skill.id}:${part + 1}`;

function openReadingSkill(id, part = 0) {
  const skill = window.READING_SKILL_BANK.find(item => item.id === id), questions = skill?.parts[part];
  if (!questions?.length) return;
  const config = { mode: 'reading_skill', section: 'reading', sectionLabel: 'تدريب القراءة',
    title: skill.title + (skill.parts.length > 1 ? ` · الجزء ${part + 1}` : ''), progressKey: readingPartKey(skill, part), questions };
  const saved = getSavedRunnerProgress(config.progressKey);
  if (saved && !saved.completed) showRunnerResumeDialog(config, saved);
  else startRunner(config);
}

function renderReadingPractice(container) {
  const skills = window.READING_SKILL_BANK || [];
  const skillCards = skills.map(skill => {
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
  }).join('');
  const intro = (title, text, badge) => `<div class="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
      <h2 class="font-bold text-base">${title}</h2>
      <p class="text-xs sm:text-sm leading-6" style="color:var(--text-muted)">${text}</p>
      <div class="accent-badge inline-flex rounded-full px-3 py-1 text-[11px] font-semibold">${badge}</div>
    </div>`;
  const sources = READING_SOURCES.map(source => {
    const done = source.links.filter(link => state.completedLessons.includes(readingLinkId(source, link.url))).length;
    return `<details class="surface-card rounded-2xl overflow-hidden listening-training-category" data-reading-source="${source.id}" ${window.__activeReadingSource === source.id ? 'open' : ''}>
      <summary class="p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer font-bold text-sm">
        <span class="source-name"><bdi>${escapeHtml(source.title)}</bdi><bdi class="source-level">${escapeHtml(source.level)}</bdi></span>
        <span class="flex items-center gap-2"><span class="accent-badge rounded-full px-2.5 py-1 text-[11px]" data-training-count>${done}/${source.links.length} مكتمل</span><span class="training-chevron" aria-hidden="true"></span></span>
      </summary>
      <div class="listening-training-reveal">
        <div class="source-about text-xs sm:text-sm leading-7"><p>${escapeHtml(source.about)}</p><p><strong>كيف تستفيد منه؟</strong> ${escapeHtml(source.use)}</p></div>
        <div class="reading-practice">${source.links.map(link => `<article class="subtle-box">
          <h3 dir="auto">${escapeHtml(link.title)}${link.level ? ` <span class="text-xs font-semibold" style="color:var(--text-muted)">${link.level}</span>` : ''}</h3>
          <div><a class="accent-btn" target="_blank" rel="noopener noreferrer" href="${escapeHtml(link.url)}">${stepLayout.button('openPassage')}</a>
          <button class="elevated-box" type="button" data-read-done="${readingLinkId(source, link.url)}"></button></div>
        </article>`).join('')}</div>
      </div></details>`;
  }).join('');
  const total = skills.reduce((n, skill) => n + skill.questions.length, 0);
  container.innerHTML = intro('تدريب على مهارة محددة', 'أسئلة القطع من النماذج مرتبة حسب مهارات القراءة الثمان، ومعها قطع محاكية من إعداد المنصة بمستوى <bdi dir="ltr">B1+</bdi> مع شرح إجاباتها.', readingCount(total))
    + `<div class="rule-training-grid">${skillCards}</div>`
    + intro('مصادر خارجية للتدريب', 'قطع وكويزات في مواقع أخرى، اخترنا منها ما يناسب مستوى الاختبار. تفتح كل قطعة في صفحة جديدة، ثم ترجع وتحددها كمكتملة.', `${READING_SOURCES.length} مصادر · ${arabicCount(READING_SOURCES.reduce((n, s) => n + s.links.length, 0), 'رابط', 'رابطان', 'روابط', 'رابطًا')}`)
    + `<div class="space-y-3">${sources}</div>`;
  for (const button of container.querySelectorAll('[data-skill]')) {
    const [id, part] = button.dataset.skill.split(':');
    button.onclick = () => openReadingSkill(id, Number(part));
  }
  container.querySelectorAll('[data-reading-source]').forEach(details => details.addEventListener('toggle', () => {
    if (details.open) window.__activeReadingSource = details.dataset.readingSource;
    else if (window.__activeReadingSource === details.dataset.readingSource) window.__activeReadingSource = null;
  }));
  bindTrainingCompletion(container);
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
      const group = card.closest('[data-training-category],[data-reading-source]');
      if (group) {
        const all = group.querySelectorAll('[data-listen-done],[data-read-done]'), count = [...all].filter(b => b.getAttribute('aria-pressed') === 'true').length;
        group.querySelector('summary .accent-badge').textContent = count + '/' + all.length + ' مكتمل';
        if (group.dataset.trainingCategory) window.__activeListeningTrainingCategory = group.dataset.trainingCategory;
      }
      saveState();
    };
  }
}

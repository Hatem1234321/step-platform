const readingPracticeLinks = [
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

function renderReadingPractice(container) {
  const levels = ['B1+'];
  container.innerHTML = levels.map(level => {
    const links = readingPracticeLinks.filter(item => item.level === level);
    return `<details open class="surface-card rounded-2xl listening-training-category" data-reading-level="${level}">
      <summary class="p-4 flex items-center justify-between cursor-pointer font-bold">
        <bdi>تدريب على القراءة</bdi><span class="training-chevron">⌄</span>
      </summary>
      <div class="reading-practice listening-training-reveal">
      ${links.map(item => {
        const id = 'reading-training-' + item.url.split('/').at(-2);
        const done = state.completedLessons.includes(id);
        return `<article class="subtle-box">
          <h3 dir="ltr">${escapeHtml(item.title)}</h3>
          <div><a class="accent-btn" target="_blank" rel="noopener noreferrer" href="${item.url}">${stepLayout.button('openPassage')}</a>
          <button class="elevated-box" type="button" aria-pressed="${done}" data-read-done="${id}">${stepLayout.button(done ? 'doneLesson' : 'markLesson')}</button></div>
        </article>`;
      }).join('')}</div></details>`;
  }).join('');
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
      const group = card.closest('[data-training-category]');
      if (group) {
        const count = group.querySelectorAll('[data-listen-done][aria-pressed="true"]').length;
        group.querySelector('summary .accent-badge').textContent = count + '/' + group.querySelectorAll('[data-listen-done]').length + ' مكتمل';
        window.__activeListeningTrainingCategory = group.dataset.trainingCategory;
      }
      saveState();
    };
  }
}

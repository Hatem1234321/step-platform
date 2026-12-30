/* A quiz played as a game. It is only another face of the quiz that runs: every answer is kept by the quiz itself, so the progress, the bank of mistakes,
   the memory of what was asked and the plan are the same whichever way it was solved, and one can go from the game to the quiz at any question.
   The runner is the mark of the platform and its five lines are its lives. Three answers stand on gates over the road; the student touches one, or steers
   and lets it come. Who reads slowly loses only the speed bonus: the gates stop before the runner and wait. A wrong answer takes a line, three right ones
   in a row bring it back out of the road. How it looks is in quiz-game-look.js and quiz-game-world.js. */

/* ---------- which questions can be played, and the choice before a quiz ---------- */
const GAME_ROUND = 10, GAME_LONGEST = { answer: 22, question: 130 };
const gameFits = (q, section) => ['grammar', 'words'].includes(q.section || section) && isGradableQuizQuestion(q) && Array.isArray(q.options) && new Set(q.options).size >= 3 && Boolean(q.options[q.correctIndex])
  && !q.passage?.trim() && !q.passageImage && !q.image && !q.audio && !q.promptUnderlines && !/underlin|in the box/i.test(q.prompt)
  && q.prompt.length <= GAME_LONGEST.question && Math.max(...q.options.map(text => String(text).length)) <= GAME_LONGEST.answer;
// How many of the questions still open can be played, or nothing where the game is not offered: exams, a quiz with a clock or corrected at its end, passages and recordings.
function gameOffer(config) {
  if (config.way || window.stepPreview || !window.WebGL2RenderingContext || ['mock_quiz', 'custom_quiz'].includes(config.mode) || config.late || config.limitSeconds) return null;
  const saved = config.resumeSession;
  if (saved?.late || saved?.limitSeconds) return null;
  const answers = saved?.answers || {}, list = config.questions || [], open = (config.mode === 'hassani_quiz' ? list : uniqueQuizQuestions(list)).filter(q => answers[q.id] === undefined);
  const fit = open.filter(q => gameFits(withQuizChoices(q), config.section)).length;
  return fit >= (saved ? 3 : 5) ? { fit, open: open.length } : null;
}
const GAME_ICONS = {
  quiz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 6.500H20M10.500 12H20M10.500 17.500H16M4 6.700l1.300 1.300 2.200-2.500M4 12.200l1.300 1.300L7.500 11M4 17.700l1.300 1.300 2.200-2.500"/></svg>',
  game: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4h9M5 8.200h5M7 12.400h10M14 16.600h5M5 20.800h10.500"/></svg>'
};
// The two ways, wherever a quiz begins or goes on; `door` is what a button of that window is known by.
function quizWays({ fit, open }, { on = false, door = '' } = {}) {
  const way = (name, title, told) => `<button type="button" class="${name === 'quiz' ? 'accent-btn' : 'elevated-box'}" data-way="${name}" ${door}>${GAME_ICONS[name]}<b>${title}</b><small>${told}</small></button>`;
  return `<div class="quiz-ways" role="group" aria-label="طريقة الحل">${way('quiz', on ? 'أكمل كويز' : 'كويز', 'الطريقة المعتادة، مع قائمة الأسئلة والشرح')}${way('game', on ? 'أكمل كلعبة' : 'لعبة', 'اركض للإجابة الصحيحة وتفادَ العقبات')}</div>${
    fit < open ? `<p class="quiz-ways-note">${fit} من ${open} سؤالًا تناسب اللعب، والباقي تكمله كويز.</p>` : ''}`;
}
function askQuizWay(config, go = way => startRunner({ ...config, way })) {
  planSheet(escapeHtml(config.title), `<h3>كيف تبي تحله؟</h3>${quizWays(gameOffer(config), { on: Boolean(config.resumeSession) })}`, button => { go(button.dataset.way); });
}

const quizGame = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
  const near = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);   // the same pace at any number of frames
  const shuffled = list => pickRandomSample(list, list.length), esc = text => escapeHtml(text), $ = name => document.getElementById('game-' + name);
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), finger = matchMedia('(pointer:coarse)');
  // What the game keeps of its own: the best score of every quiz, whether it is silent, and which obstacles were explained.
  const kept = () => { const now = state.quizGame; if (!now?.best || !now.met) state.quizGame = { best: {}, met: {}, silent: Boolean(now?.silent) }; return state.quizGame; };
  let root = null, scene, gates, FAR, HOLD, PASS, LEAVE, size;
  const isOpen = () => Boolean(root && !root.hidden);

  const MARKUP = `<canvas id="game-world" aria-hidden="true"></canvas>
    <div id="game-play">
      <header id="game-hud">
        <button type="button" id="game-pauseBtn" class="game-quiet game-square" aria-label="إيقاف مؤقت"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg></button>
        <div id="game-steps" role="img"></div>
        <svg id="game-spare" viewBox="0 0 96 96" aria-hidden="true" hidden><path d="M19 78H61"/><path d="M56 63H76"/><path d="M28 48H68"/><path d="M20 33H40"/><path d="M35 18H77"/></svg>
        <p id="game-score" dir="ltr"><span id="game-plus" aria-hidden="true"></span><b>0</b></p>
        <button type="button" class="game-quiet game-square game-sound" aria-label="الصوت"></button>
      </header>
      <section id="game-ask" aria-live="polite"><div id="game-askText"></div><div id="game-askTold" hidden></div><div id="game-time" aria-hidden="true"><i></i></div></section>
      <div id="game-gates" dir="ltr"></div>
      <p id="game-hint" role="status"></p>
      <button type="button" id="game-goOn" class="game-main" hidden></button>
    </div>
    <section id="game-end" class="game-sheet" hidden tabindex="-1"><h2 id="game-endTitle"></h2><p class="game-lead" id="game-endLead"></p><dl id="game-endScore"></dl><div id="game-missed"></div><div class="game-acts" id="game-endActs"></div></section>
    <div id="game-paused" hidden><section class="game-sheet" role="dialog" aria-modal="true" aria-labelledby="game-pausedTitle"><h2 id="game-pausedTitle">اللعبة متوقفة</h2>
      <p class="game-lead">كل خطأ ينزّل خطًا من الشعار، وثلاث إجابات صحيحة ورا بعض ترجّعه. والعقبة تقطع التتابع.</p>
      <div class="game-acts"><button type="button" class="game-main" data-do="resume">أكمل اللعب</button><button type="button" class="game-quiet" data-do="quiz">كمّلها كويز</button><button type="button" class="game-quiet" data-do="leave">احفظ واخرج</button></div></section></div>`;

  /* ---------- sound: a few soft tones, made here ---------- */
  let audio = null, out = null;
  function wakeSound() {
    if (kept().silent) return;
    if (!audio) { const Kind = window.AudioContext || window.webkitAudioContext; if (!Kind) return; audio = new Kind(); out = audio.createGain(); out.gain.value = .5; out.connect(audio.destination); }
    if (audio.state === 'suspended') audio.resume();
  }
  function tone(hz, at, long, loud, type = 'sine', to = hz) {
    if (!audio || kept().silent) return;
    const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + long);
    o.connect(g).connect(out); o.start(t); o.stop(t + long + .02);
  }
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16].map(step => 392 * 2 ** (step / 12));
  const sound = {
    go: () => tone(190, 0, .24, .1, 'triangle', 430),
    right: streak => { const n = Math.min(streak - 1, 5); tone(SCALE[n], 0, .26, .2, 'triangle'); tone(SCALE[n + 2], .075, .36, .17, 'triangle'); },
    wrong: () => { tone(208, 0, .3, .2, 'sine', 156); tone(156, .11, .36, .15, 'sine', 118); },
    line: () => [0, 2, 4].forEach((n, i) => tone(SCALE[n + 2], .16 + i * .07, .3, .09)),
    leap: () => tone(262, 0, .2, .09, 'triangle', 523),
    past: () => tone(SCALE[5], 0, .14, .06),
    bump: () => { tone(150, 0, .22, .22, 'triangle', 74); tone(96, .02, .26, .16, 'sine', 60); },
    end: () => [0, 2, 3, 5].forEach((n, i) => tone(SCALE[n], i * .1, .5, .13, 'triangle'))
  };
  const buzz = way => { try { navigator.vibrate?.(way); } catch {} };
  const SOUND_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>', SOUND_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/></svg>';
  const drawSound = () => { for (const b of root.querySelectorAll('.game-sound')) { b.innerHTML = kept().silent ? SOUND_OFF : SOUND_ON; b.setAttribute('aria-pressed', String(!kept().silent)); } };

  /* ---------- where things stand on the screen ---------- */
  let W = 1, H = 1, sharp = Math.min(devicePixelRatio || 1, 2), stage = null, aim = null, laneWide = 120, gateHigh = 62;
  function measure() {
    W = innerWidth; H = innerHeight;
    const field = Math.min(W, 560, H * 1.15), wide = W >= 900 && H >= 560, playing = G.state !== 'end';
    laneWide = (field - 12) / 3;
    // In a very tall window the game keeps the shape of a phone, so the question never stands far from its answers.
    const tall = Math.min(H, Math.max(field * 2.3, 560)), lift = Math.round((H - tall) * .5);
    root.style.setProperty('--lift', lift + 'px'); root.style.setProperty('--low', H - tall - lift + 'px');
    aim = scene.aim({ playing, wide, W, H, field, lane: laneWide, lift, tall, top: playing ? 0 : $('end').offsetTop });
    size.lane = laneWide;
    if (!stage) stage = { ...aim };
    if (playing && G.q) sizeGates();
  }

  const G = { state: 'paused', was: '', t: 0, queue: [], round: [], score: 0, streak: 0, lane: 0, moved: false, gate: 0, way: 0, speed: 5, time: 0, bend: 0, rows: [], runs: 0, tips: 0 };

  /* ---------- made once, when the first game opens ---------- */
  function build() {
    root = document.createElement('section');
    root.id = 'quizGame'; root.hidden = true; root.setAttribute('aria-label', 'لعبة الكويز'); root.innerHTML = MARKUP;
    document.body.append(root);
    gates = [-1, 0, 1].map(lane => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'game-gate'; button.innerHTML = '<span lang="en"></span>';
      button.addEventListener('click', event => { event.stopPropagation(); if (event.detail === 0) choose(lane); });   // by the keyboard; a finger is taken below
      button.addEventListener('mousedown', event => event.preventDefault());   // a click leaves no focus, so Space still means "run"
      $('gates').append(button);
      return { lane, button, words: button.firstChild, answer: '', x: 0, y: 0, seen: 0, grow: 1, other: 1, right: false };
    });
    size = { lane: laneWide, gate: gateHigh };
    scene = window.makeGameScene({ $, G, gates, mix, clamp, ease, near, size });
    ({ far: FAR, hold: HOLD, pass: PASS, leave: LEAVE } = scene.gate);
    $('goOn').addEventListener('click', carryOn);
    $('pauseBtn').addEventListener('click', pause);
    $('play').addEventListener('pointerdown', takeHold);
    $('paused').addEventListener('click', event => { const what = event.target.closest('[data-do]')?.dataset.do; if (what) ({ resume, quiz: toQuiz, leave })[what](); });
    for (const b of root.querySelectorAll('.game-sound')) b.addEventListener('click', () => { kept().silent = !kept().silent; saveState(); drawSound(); if (!kept().silent) { wakeSound(); sound.right(1); } });
  }

  /* ---------- a round: the next ten open questions of the quiz that can be played, in its own order ---------- */
  const plain = q => {
    const word = q.synonym && WORD_BY_KEY.get(q.synonym), right = q.options[q.correctIndex];
    return { of: q, prompt: q.prompt, right, wrong: [...new Set(q.options)].filter(text => text !== right), word: word?.word || '',
      told: word ? `<span data-as-is>${esc((word.senses.find(sense => sense.answer === right) || word.senses[0]).meaning)}</span>` : `<span>${esc(q.explanation || '')}</span>` };
  };
  const openOnes = () => runnerSession.questions.filter(q => runnerSession.answers[q.id] === undefined);
  const playable = () => openOnes().filter(q => gameFits(q, runnerSession.section));
  function startRound(list, extra = false) {
    wakeSound();
    Object.assign(G, { extra, score: 0, streak: 0, round: list.map(q => ({ q, first: null, done: false })), lane: 0, q: null, rights: 0, rows: [] });
    G.queue = G.round.map(item => ({ item, again: 0 }));
    scene.full();
    $('end').hidden = $('paused').hidden = true; $('play').hidden = false;
    $('score').lastChild.textContent = '0'; $('hint').textContent = ''; $('plus').classList.remove('on');
    $('steps').innerHTML = G.round.map(() => '<i></i>').join('');
    $('ask').style.visibility = 'hidden'; $('goOn').hidden = true;
    gates.forEach(gate => { gate.button.style.visibility = 'hidden'; });
    go('ready'); measure();
  }
  const nextRound = () => startRound(playable().slice(0, GAME_ROUND).map(plain));
  const again = () => startRound(G.round.map(item => item.q), G.extra);
  function go(name) { G.state = name; G.t = 0; root.dataset.state = name; }

  // The empty place of a sentence. A full stop before it belongs to the sentence, and what fills it stands apart from the words around it.
  const GAP = /\.{2,}(?:\s?[.…]+)*|…+(?:\s?[.…]+)*|_{2,}|-{3,}|(?:^|\s)\.(?:\s\.){2,}/g;
  const fill = (text, put) => esc(text).replace(GAP, (gap, at, all) => (at && !/\s/.test(all[at - 1]) ? ' ' : '') + put(all.slice(at + gap.length)) + (/^[\w(]/.test(all.slice(at + gap.length)) ? ' ' : '')).replace(/\n/g, '<br>');
  const EMPTY = () => '<span class="game-gap"></span>';
  const asked = q => q.word ? `<span class="game-word${q.word.length > 13 ? ' is-long' : ''}" lang="en">${esc(q.word)}</span><small>ما مرادفها؟</small>` : `<p lang="en">${fill(q.prompt, EMPTY)}</p>`;
  const oneGap = q => !q.word && (q.prompt.match(GAP) || []).length === 1;
  const filled = (q, name = 'game-full') => fill(q.prompt, rest => `<b class="${name}">${esc(rest.trim() ? q.right.replace(/\.$/, '') : q.right)}</b>`);

  function show({ item, again }) {
    const { q } = item, wrong = shuffled(q.wrong).slice(0, 2), before = G.rightLane;
    let order = shuffled([q.right, ...wrong]);
    if (order.indexOf(q.right) - 1 === before && Math.random() < .6) order = shuffled(order);   // the right lane seldom stays the same
    G.rightLane = order.indexOf(q.right) - 1;
    Object.assign(G, { item, q, again, moved: false, gate: FAR, need: Math.min(10, 4 + .22 * `${q.word || q.prompt} ${order.join(' ')}`.split(/\s+/).length) });
    gates.forEach((gate, i) => {
      gate.answer = order[i]; gate.right = i - 1 === G.rightLane; gate.words.textContent = order[i];
      delete gate.button.dataset.is; gate.button.style.visibility = ''; gate.button.style.opacity = 0; gate.seen = 0; gate.grow = 1;
    });
    $('askText').innerHTML = asked(q); $('askTold').hidden = true;
    const box = $('ask'); box.style.visibility = ''; box.dataset.at = ''; void box.offsetWidth; box.dataset.at = 'in';
    const at = G.round.indexOf(item); [...$('steps').children].forEach((step, i) => step.classList.toggle('now', i === at));
    $('steps').setAttribute('aria-label', `السؤال ${at + 1} من ${G.round.length}`);
    G.tips++;
    $('hint').innerHTML = G.tips === 1 ? (finger.matches ? 'المس الإجابة وتنطلق لها' : 'اضغط الإجابة، أو <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>')
      : G.tips === 2 ? (finger.matches ? 'أو اسحب لمسارها، واسحب لفوق للانطلاق' : 'أو تحرّك بالأسهم، والمسافة للانطلاق') : '';
    mineLane();
    go('ask'); sizeGates();
  }
  const spent = () => clamp((G.t - .19) / G.need);   // the bonus begins to run once the answers are seen
  const mineLane = () => gates.forEach(gate => gate.button.toggleAttribute('data-mine', G.moved && gate.lane === G.lane));

  // The words of the three gates share one size, the largest at which the longest single word still fits.
  const ruler = document.createElement('canvas').getContext('2d');
  function sizeGates() {
    const wide = laneWide * .985 - 7, inner = wide - 16;
    ruler.font = `600 20px ${getComputedStyle(root).fontFamily}`;
    const longest = Math.max(...gates.flatMap(gate => gate.answer.split(/\s+/)).map(word => ruler.measureText(word).width));
    const letters = clamp(Math.floor(20 * inner / longest * 2) / 2 - .5, 12, W > 600 ? 23 : 20);
    gateHigh = 0;
    for (const { button } of gates) { button.style.width = wide + 'px'; button.style.height = ''; button.style.fontSize = letters + 'px'; }
    for (const { button } of gates) gateHigh = Math.max(gateHigh, button.offsetHeight);
    for (const { button } of gates) button.style.height = gateHigh + 'px';
    size.gate = gateHigh;
    G.floor = $('ask').offsetTop + $('ask').offsetHeight + gateHigh / 2 + 14;   // never over the question
  }

  const running = () => G.state === 'run' || G.state === 'right' && G.t > .28 && G.rows.length > 0;
  function choose(lane) {
    if (running()) { if (lane === G.lane) leap(); else { G.lane = lane; buzz(6); } return; }
    if (G.state !== 'ask' || G.t < .22) return;   // a touch meant for the question before
    if (lane !== G.lane || !G.moved) { G.lane = lane; G.moved = true; mineLane(); }
    dash();
  }
  function steer(step) {
    if (running()) { G.lane = clamp(G.lane + step, -1, 1); buzz(6); return; }
    if (G.state !== 'ask' || G.t < .12) return;
    G.lane = clamp(G.lane + step, -1, 1); G.moved = true; mineLane(); buzz(6);
  }
  function leap() { if (scene.leap()) { sound.leap(); buzz(8); } }
  function dash() {
    if (running()) { leap(); return; }
    if (G.state !== 'ask' || G.t < .22) return;
    G.moved = true; mineLane();
    G.early = 1 - spent(); G.from = G.gate; $('hint').textContent = '';
    sound.go(); go('dash');
  }

  function solve() {
    const mine = gates.find(gate => gate.lane === G.lane), right = mine.right, { item, q } = G, step = $('steps').children[G.round.indexOf(item)];
    gates.find(gate => gate.right).button.dataset.is = 'right';
    if (!right) mine.button.dataset.is = 'wrong';
    if (item.first === null) item.first = right;
    if (runnerSession.answers[q.of.id] === undefined) recordPracticeAnswer(q.of, right ? q.of.correctIndex : q.of.options.indexOf(mine.answer));   // the first answer is the one the quiz keeps
    // the answer in its place, and what it means
    if (q.word) { $('askText').innerHTML = `<span class="game-word is-long" lang="en">${esc(q.word)} = <b class="game-full">${esc(q.right)}</b></span>`; $('askTold').innerHTML = q.told; $('askTold').hidden = false; }
    else {
      $('askText').innerHTML = `<p lang="en">${oneGap(q) ? filled(q) : fill(q.prompt, EMPTY)}</p>`;
      const told = (oneGap(q) ? '' : `<b lang="en">${esc(q.right)}</b>`) + (right ? '' : q.told);
      $('askTold').innerHTML = told; $('askTold').hidden = !told;
    }
    if (right) {
      G.streak++; G.rights++; item.done = true;
      const won = G.again ? 50 : 100 + Math.round(50 * G.early) + Math.min(50, 10 * (G.streak - 1));
      G.score += won; $('score').lastChild.textContent = G.score;
      const plus = $('plus'); plus.textContent = '+' + won; plus.classList.remove('on'); void plus.offsetWidth; plus.classList.add('on');
      step.className = 'right'; scene.cheer();
      sound.right(G.streak); buzz(12);
      if (G.streak % 3 === 0 && scene.bring()) sound.line();
      if (G.queue.length) layRows();
      go('right');
    } else {
      G.streak = 0; step.className = 'wrong';
      scene.lose(); sound.wrong(); buzz([30, 40, 30]);
      if (G.again < 2) G.queue.splice(Math.min(3, G.queue.length), 0, { item, again: G.again + 1 });
      $('goOn').hidden = false; $('goOn').textContent = scene.alive() ? 'أكمل' : 'النتيجة';
      go('wrong');
      if (!finger.matches) $('goOn').focus({ preventScroll: true });
    }
    G.floor = $('ask').offsetTop + $('ask').offsetHeight + gateHigh / 2 + 14;
  }
  /* ---------- the run between two questions: never while something is being read ----------
     Pillars that beat like a sound stand in one or two lanes, a wheel rolls down the lane one stands in, a wave of the road must be jumped.
     To strike one breaks the row of right answers; it takes no line, for lines are lost by answers alone. */
  function layRows() {
    const kinds = ['pillars', 'wheel', 'wave'], n = G.runs++, some = n < 3 ? [kinds[n]] : shuffled(kinds).slice(0, 2); let stand = G.lane;
    G.rows = some.map((kind, i) => {
      const free = stand ? 0 : Math.random() < .5 ? -1 : 1, lanes = kind === 'wave' ? [-1, 0, 1] : kind === 'wheel' ? [stand] : [-1, 0, 1].filter(lane => lane !== free && (lane === stand || n > 4));
      if (kind === 'pillars') stand = free;
      return { kind, lanes, at: G.way + 33 + i * 15, born: G.time, seed: Math.random() * 6, met: 0 };
    });
  }
  const HOW = { pillars: ['المس المسار الفاضي أو اسحب له', 'تحرّك للمسار الفاضي بالأسهم'], wheel: ['ابعد عن مسارها أو اسحب لفوق واقفز', 'ابعد عن مسارها، أو اقفز بالمسافة'], wave: ['اسحب لفوق واقفز', 'اقفز بالمسافة'] };
  function meetRows() {
    for (const row of G.rows) {
      const z = row.at - G.way;
      if (!row.told && z < 30) { row.told = true; if (!kept().met[row.kind]) { kept().met[row.kind] = true; $('hint').textContent = HOW[row.kind][finger.matches ? 0 : 1]; } }
      if (row.met || z > .1) continue;
      const { x, y } = scene.stand(), low = { pillars: 9, wheel: .5, wave: .34 }[row.kind];
      row.met = G.time;
      if (y < low && row.lanes.some(lane => Math.abs(x - lane * 2.1) < 1.02)) { row.hit = true; G.streak = 0; G.speed *= .3; scene.stumble(row); sound.bump(); buzz([24, 30, 40]); }
      else { G.score += 10; $('score').lastChild.textContent = G.score; sound.past(); }
    }
    if (G.rows.length && G.rows.every(row => row.met && G.time - row.met > .34)) G.rows = [];
  }
  function carryOn() {
    if (G.state !== 'wrong' || G.t < .35) return;
    $('goOn').hidden = true; go('leave');
  }
  function next() {
    if (!scene.alive() || !G.queue.length) finish(); else show(G.queue.shift());
  }

  function finish() {
    const { round } = G, key = runnerSession.progressKey, { best } = kept(), first = round.filter(item => item.first).length, missed = round.filter(item => item.first === false), fell = !scene.alive();
    let beaten = false;
    if (!G.extra && G.score > (best[key] || 0)) { best[key] = G.score; beaten = true; saveState(); }
    $('endTitle').textContent = fell ? scene.empty : first === round.length ? 'كلها صحيحة' : `${first} من ${round.length}`;
    $('endLead').textContent = fell ? `وصلت للسؤال ${round.filter(item => item.first !== null).length} من ${round.length}.` : 'من أول محاولة';
    $('endScore').innerHTML = `<div><dt>نقاط الجولة</dt><dd>${G.score}</dd></div>` + (G.extra ? '' : `<div><dt>${beaten ? 'أفضل نتيجة لك الآن' : 'أفضل نتيجة لك'}</dt><dd>${best[key] || 0}</dd></div>`);
    $('missed').innerHTML = missed.length ? `<h3>${missed.length === 1 ? 'السؤال اللي غلطت فيه' : 'الأسئلة اللي غلطت فيها'}</h3><ul>${missed.map(({ q }) => `<li><p lang="en">${q.word ? `${esc(q.word)} = <b>${esc(q.right)}</b>` : oneGap(q) ? filled(q, '') : `${esc(q.prompt)} <b>${esc(q.right)}</b>`}</p><small>${q.told}</small></li>`).join('')}</ul><small>محفوظة لك في بنك الأخطاء.</small>` : '';
    const left = openOnes().length, more = playable().length, acts = [];
    if (fell) acts.push(['أعد الجولة', again]);
    if (more) acts.push(['الجولة التالية', nextRound]);
    else if (left) acts.push(['أكمل الباقي كويز', toQuiz]);
    else acts.push(['تقرير الكويز', () => finishRunnerQuiz()]);
    if (missed.length && !(G.extra && missed.length === round.length)) acts.push([missed.length === 1 ? 'العب السؤال اللي غلطت فيه' : 'العب اللي غلطت فيها', () => startRound(missed.map(item => item.q), true)]);
    if (left) acts.push(['احفظ واخرج', leave]);
    $('endActs').replaceChildren(...acts.map(([label, run], i) => { const b = document.createElement('button'); b.type = 'button'; b.className = i ? 'game-quiet' : 'game-main'; b.textContent = label; b.onclick = run; return b; }));
    G.rows = [];
    $('play').hidden = true; $('end').hidden = false; $('end').scrollTop = 0; $('hint').textContent = '';
    go('end'); measure(); $('end').focus({ preventScroll: true });
    if (!fell) sound.end();
  }

  function pause() {
    if (['end', 'paused'].includes(G.state)) return;
    G.was = { state: G.state, t: G.t }; go('paused'); $('paused').hidden = false; $('goOn').hidden = true;
    stopRunnerTimer();
    $('paused').querySelector('button').focus({ preventScroll: true });
  }
  function resume() {
    if (G.state !== 'paused') return;
    $('paused').hidden = true; go(G.was.state); G.t = G.was.t; if (G.state === 'wrong') $('goOn').hidden = false;
    startRunnerTimer(runnerElapsedSeconds);
  }

  /* ---------- in and out ---------- */
  function open() {
    if (!root) build();
    root.hidden = false; stage = null; last = 0; G.tips = 0; drawSound();
    if (!turning) { turning = true; requestAnimationFrame(frame); }
    nextRound();
    document.fonts?.ready.then(() => { if (isOpen()) measure(); });
  }
  function close() { if (!isOpen()) return; root.hidden = true; hold = null; Object.assign(G, { q: null, rows: [], queue: [], state: 'paused' }); }
  const leave = () => { void saveAndExitReadingQuiz(); };
  // The same quiz goes on in its own page, from the first question that is still open.
  function toQuiz() {
    close();
    startRunnerTimer(runnerElapsedSeconds);
    document.getElementById('quizRunnerView')?.classList.remove('hidden');
    renderRunnerQuestion(); resetScrollToTop();
  }

  /* ---------- the hand: a touch goes to the lane under it, a sideways pull steers, a pull upwards runs or jumps ---------- */
  let hold = null;
  function takeHold(event) {
    if (event.target.closest('#game-hud,#game-goOn') || event.button) return;
    hold = { id: event.pointerId, x: event.clientX, y: event.clientY, steps: 0, up: false };
  }
  addEventListener('pointermove', event => {
    if (!hold || event.pointerId !== hold.id) return;
    const dx = event.clientX - hold.x, dy = event.clientY - hold.y;
    if (!hold.up && !hold.steps && dy < -38 && -dy > Math.abs(dx) * 1.2) { hold.up = true; dash(); return; }
    const steps = Math.trunc(dx / 44);
    if (!hold.up && steps !== hold.steps && Math.abs(dx) > Math.abs(dy)) { steer(steps - hold.steps); hold.steps = steps; }
  });
  addEventListener('pointerup', event => {
    if (!hold || event.pointerId !== hold.id) return;
    const still = !hold.up && !hold.steps && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) < 14; hold = null;
    if (!still) return;
    if (G.state === 'wrong') { carryOn(); return; }
    if (event.clientY > $('ask').offsetTop + $('ask').offsetHeight && Math.abs(event.clientX - W / 2) < laneWide * 1.7) choose(clamp(Math.round((event.clientX - W / 2) / laneWide), -1, 1));
  });
  addEventListener('pointercancel', () => { hold = null; });
  // The quiz behind has keys of its own; while the game is open none of them reaches it.
  addEventListener('keydown', event => {
    if (!isOpen()) return;
    event.stopImmediatePropagation();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    if (key === 'Escape') { event.preventDefault(); G.state === 'paused' ? resume() : pause(); return; }
    if (['end', 'paused'].includes(G.state) || event.repeat) return;
    if (key === 'ArrowLeft') steer(-1); else if (key === 'ArrowRight') steer(1);
    else if ('123'.includes(key)) choose(Number(key) - 2);
    else if ('١٢٣'.includes(key)) choose('١٢٣'.indexOf(key) - 1);
    else if (key === 'ArrowUp' || key === ' ' || key === 'Enter') {
      if (document.activeElement?.matches('#game-hud button')) return;   // that button is what was pressed
      if (key !== 'ArrowUp' && document.activeElement?.matches('.game-gate')) return;   // the gate that was reached with Tab
      if (G.state === 'wrong') carryOn(); else dash();
    } else return;
    event.preventDefault();
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && isOpen()) pause(); });
  addEventListener('resize', () => { if (isOpen()) measure(); });

  /* ---------- a frame ---------- */
  function live(dt) {
    const { state } = G; G.t += dt; G.time += dt;
    if (state === 'ready' && G.t > .55) next();
    else if (state === 'ask') {
      G.gate = mix(FAR, HOLD, spent());
      $('time').firstChild.style.transform = `scaleX(${1 - spent()})`;
      if (spent() === 1 && G.moved) dash();
    } else if (state === 'dash') {
      const t = clamp(G.t / .34); G.gate = mix(G.from, PASS, t * (.35 + .65 * t));
      if (t === 1) solve();
    } else if (state === 'right') {
      G.gate = PASS - LEAVE * Math.min(G.t, .3);
      meetRows(); if (G.t > (G.q.word ? 1.05 : .95)) { if (G.rows.length) go('run'); else next(); }
    } else if (state === 'run') { meetRows(); if (!G.rows.length) next(); }
    else if (state === 'wrong') G.gate = near(G.gate, HOLD * .73, 9, dt);
    else if (state === 'leave' && G.t > .3) next();
  }

  function paint(dt) {
    const { state } = G, quiet = calm.matches, k = 1 + Math.min(.25, .05 * Math.floor((G.rights || 0) / 5)), pace = scene.pace(state, G.t, k) * (quiet ? .3 : 1);
    G.speed = near(G.speed, pace, state === 'wrong' ? 11 : state === 'paused' ? 5 : 6, dt); if (state !== 'paused' || !G.rows.length) G.way += G.speed * dt;
    G.bend = quiet ? 0 : (Math.sin(G.time * .11) * .0022 + Math.sin(G.time * .047) * .0016);
    for (const key in stage) stage[key] = near(stage[key], aim[key], quiet ? 60 : 5.2, dt);
    scene.look({ w: W, h: H, d: sharp, ...stage });
    floatGates(dt);
    scene.paint(dt, { state, quiet });
  }

  // The gates are ordinary buttons over the picture, so the words stay sharp and never shrink; their posts are drawn in the world under them.
  function floatGates(dt) {
    if (!G.q || ['menu', 'end', 'ready'].includes(G.state)) return;
    const { state } = G, going = ['right', 'run', 'leave'].includes(state), at = scene.gateHeight(G.gate) ?? H * mix(.44, .60, clamp((FAR - G.gate) / FAR));
    for (const gate of gates) {
      const see = state === 'run' ? 0 : going ? 1 - clamp(G.t / (state === 'right' ? .30 : .2)) : 1;
      gate.seen = going ? Math.min(gate.seen, see) : Math.min(1, gate.seen + dt / .24);
      const other = state === 'wrong' && !gate.button.dataset.is ? .35 : 1;
      const grow = state === 'ask' ? 1 : state === 'dash' ? mix(1, 1.05, clamp(G.t / .34)) : going && state === 'right' ? 1.05 + G.t * .7 : 1;
      gate.grow = near(gate.grow, grow, 30, dt);
      const y = Math.max(at, G.floor), x = W / 2 + gate.lane * laneWide * .985 * (state === 'right' ? 1 + G.t * .5 : 1);
      gate.x = x; gate.y = y + (1 - ease(gate.seen)) * (going ? 0 : 24) + (calm.matches ? 0 : Math.sin(G.time * 1.6 + gate.lane * 1.4) * 1.8); gate.other = other;   // it rises out of the road, and never stands quite still
      gate.button.style.transform = `translate(-50%,-50%) translate(${x.toFixed(2)}px,${gate.y.toFixed(2)}px) scale(${gate.grow.toFixed(4)})`;
      gate.button.style.opacity = (gate.seen * other).toFixed(3);
    }
  }

  let last = 0, slow = 0, frames = 0, turning = false, held = false;
  function frame(now) {
    if (!isOpen()) { turning = false; return; }
    const real = (now - last) / 1000, dt = Math.min(.05, last ? real : .016); last = now;
    // A phone that cannot keep up gets a softer picture, not a slower game.
    if (real < .3) { slow += real; if (++frames === 50) { if (slow / frames > .023 && sharp > .8) sharp = Math.max(.8, sharp - .4); slow = frames = 0; } }
    if (!held) { live(dt); if (isOpen()) paint(dt); }
    requestAnimationFrame(frame);
  }
  // For trying it out: hand(seconds) takes the clock and moves the game by that much.
  return { open, close, G, get scene() { return scene; }, get gates() { return gates; }, hand(dt) { held = true; for (let left = dt; left > .0001 && isOpen(); left -= .02) { live(Math.min(.02, left)); if (isOpen()) paint(Math.min(.02, left)); } } };
})();

/* A quiz played as a game. It is only another face of the quiz that runs: every answer is kept by the quiz itself, so the progress, the bank of mistakes,
   the memory of what was asked and the plan are the same whichever way it was solved, and one can go from the game to the quiz at any question.
   The runner is the mark of the platform and its five lines are its lives. The question and its three answers are one sign that stands on the road: it rises far ahead
   behind the obstacles and comes nearer with the road itself. The student touches an answer, or steers and lets it come. Who reads slowly loses only the
   speed bonus: the runner slows down before the sign and waits. Between the questions the road is full of
   obstacles to steer round and jump over. What is struck and what is answered wrong takes a line; every right answer brings one back out of the road. How it looks is in quiz-game-look.js and quiz-game-world.js. */

/* ---------- which questions can be played, and the choice before a quiz ---------- */
const GAME_ROUND = 10, GAME_SHORT = 22;   // a longer answer is read beside the question, and its gate carries a letter
const gameFits = (q, section) => ['grammar', 'words'].includes(q.section || section) && isGradableQuizQuestion(q) && Array.isArray(q.options) && new Set(q.options).size >= 3 && Boolean(q.options[q.correctIndex])
  && !q.passage?.trim() && !q.passageImage && !q.image && !q.audio;
// How many of the questions still open can be played, or nothing where the game is not offered: exams, passages, recordings, and an attempt already begun with a clock or to be corrected at its end.
function gameOffer(config) {
  if (config.way || window.stepPreview || !window.WebGL2RenderingContext || ['mock_quiz', 'custom_quiz'].includes(config.mode)) return null;
  const saved = config.resumeSession;
  if (saved?.late || saved?.limitSeconds) return null;
  const answers = saved?.answers || {}, list = config.questions || [], open = (config.mode === 'hassani_quiz' ? list : uniqueQuizQuestions(list)).filter(q => answers[q.id] === undefined);
  const fit = open.filter(q => gameFits(withQuizChoices(q), config.section)).length;
  return fit >= (saved ? 1 : 3) ? { fit, open: open.length } : null;
}
const GAME_ICONS = {
  cards: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7.500" width="11.500" height="13" rx="2"/><path d="M8.500 4.500h9a2 2 0 0 1 2 2V17"/></svg>',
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

// A group of synonyms can be learnt with cards too. The way of the last time stands first in colour.
function askWordWay(title, go, { cards = 0, saved = false } = {}) {
  const last = wordsKept().way === 'cards' ? 'cards' : 'quiz', row = (way, name, told) => `<button type="button" class="${way === last ? 'accent-btn' : 'elevated-box'}" data-way="${way}">${GAME_ICONS[way]}<b>${name}</b><small>${told}</small></button>`;
  planSheet(escapeHtml(title), `<h3>كيف تبي تبدأ؟</h3><div class="quiz-ways is-rows" role="group" aria-label="طريقة الحل">${row('cards', cards ? 'أكمل البطاقات' : 'بطاقات', 'احفظ الكلمة ومرادفها')}${row('quiz', saved ? 'أكمل كويز' : 'كويز', 'اختبر نفسك بالخيارات')}${
    window.WebGL2RenderingContext ? row('game', saved ? 'أكمل كلعبة' : 'لعبة', 'اركض للإجابة الصحيحة وتفادَ العقبات') : ''}</div>`, button => { go(button.dataset.way); });
}

const quizGame = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
  const near = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);   // the same pace at any number of frames
  const shuffled = list => pickRandomSample(list, list.length), esc = text => escapeHtml(text), $ = name => document.getElementById('game-' + name);
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), finger = matchMedia('(pointer:coarse)');
  // What the game keeps of its own: the best score of every quiz, whether it is silent, and which obstacles were explained.
  const kept = () => { const now = state.quizGame; if (!now?.best || !now.met) state.quizGame = { best: {}, met: {}, silent: Boolean(now?.silent) }; return state.quizGame; };
  let root = null, scene, gates, NEAR, HOLD, PASS, size;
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
      <div id="game-sign"><section id="game-ask" aria-live="polite"><div id="game-askText"></div><div id="game-askTold" hidden></div><div id="game-time" aria-hidden="true"><i></i></div></section>
      <div id="game-gates" dir="ltr"></div></div>
      <canvas id="game-front" aria-hidden="true"></canvas>
      <b id="game-gain" dir="ltr" aria-hidden="true"></b>
      <p id="game-hint" role="status"></p>
      <button type="button" id="game-goOn" class="game-main" hidden></button>
    </div>
    <section id="game-start" class="game-sheet" hidden aria-labelledby="game-startTitle">
      <div class="game-top"><h2 id="game-startTitle"></h2><button type="button" class="game-quiet game-square game-sound" aria-label="الصوت"></button></div>
      <ul id="game-how">
        <li><svg viewBox="0 0 48 32" aria-hidden="true"><path d="M17 8l-8 8 8 8M31 8l8 8-8 8"/></svg><b>تحرّك</b><small></small></li>
        <li><svg viewBox="0 0 48 32" aria-hidden="true"><path d="M16 15l8-9 8 9M24 7v13M11 27h26"/></svg><b>اقفز</b><small></small></li>
        <li><svg viewBox="0 0 48 32" aria-hidden="true"><rect x="11" y="4" width="26" height="12" rx="3"/><path d="M15 16v12M33 16v12M20 10h8"/></svg><b>جاوب</b><small></small></li>
      </ul>
      <p class="game-lead">العقبة والإجابة الغلط تنزّل خطًا من الشعار، والإجابة الصحيحة ترجّعه.</p>
      <dl id="game-startScore"></dl>
      <div class="game-acts"><button type="button" class="game-main" data-do="start">ابدأ اللعب</button><button type="button" class="game-quiet" data-do="quiz">حلّه كويز</button><button type="button" class="game-quiet" data-do="leave">رجوع</button></div>
    </section>
    <section id="game-end" class="game-sheet" hidden tabindex="-1"><h2 id="game-endTitle"></h2><p class="game-lead" id="game-endLead"></p><dl id="game-endScore"></dl><div id="game-missed"></div><div class="game-acts" id="game-endActs"></div></section>
    <div id="game-paused" hidden><section class="game-sheet" role="dialog" aria-modal="true" aria-labelledby="game-pausedTitle"><h2 id="game-pausedTitle">اللعبة متوقفة</h2>
      <p class="game-lead">العقبة والإجابة الغلط تنزّل خطًا من الشعار، والإجابة الصحيحة ترجّعه.</p>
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
    past: () => tone(SCALE[5], 0, .14, .05),
    bead: n => { const hz = 784 * 2 ** (Math.min(n, 12) / 12); tone(hz, 0, .13, .12, 'triangle'); tone(hz * 1.5, .035, .16, .06); },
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
    const field = Math.min(W, 560, H * 1.15), wide = W >= 900 && H >= 560, playing = !['menu', 'end'].includes(G.state);
    laneWide = (field - 12) / 3;
    // In a very tall window the game keeps the shape of a phone, so the question never stands far from its answers.
    const tall = Math.min(H, Math.max(field * 2.3, 560)), lift = Math.round((H - tall) * .5);
    root.style.setProperty('--lift', lift + 'px'); root.style.setProperty('--low', H - tall - lift + 'px');
    aim = scene.aim({ playing, wide, W, H, field, lane: laneWide, lift, tall, top: playing ? 0 : $(G.state === 'menu' ? 'start' : 'end').offsetTop, running: ['ready', 'run', 'fall'].includes(G.state), low: G.long && ['ask', 'dash', 'wrong'].includes(G.state) });   // under a long question the runner stands lower, so it never hides an answer
    size.lane = laneWide;
    if (!stage) stage = { ...aim };
    if (G.q && G.state !== 'menu' && G.state !== 'end') sizeGates();
  }

  const G = { state: 'paused', was: '', t: 0, queue: [], round: [], score: 0, streak: 0, lane: 0, moved: false, gate: 0, way: 0, speed: 5, time: 0, bend: 0, rows: [], beads: [], runs: 0, tips: 0, pace: 18, safe: 0, shake: 0, chain: 0, gain: 0, gainAt: -9, brake: 0, at: 0, signAt: 0, up: false, board: 0, mid: 0, low: 0, drop: 0, floor: 0 };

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
    ({ near: NEAR, hold: HOLD, pass: PASS } = scene.gate);
    $('goOn').addEventListener('click', carryOn);
    $('pauseBtn').addEventListener('click', pause);
    $('play').addEventListener('pointerdown', takeHold);
    for (const part of ['paused', 'start']) $(part).addEventListener('click', event => { const what = event.target.closest('[data-do]')?.dataset.do; if (what) ({ start, resume, quiz: toQuiz, leave })[what](); });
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
    Object.assign(G, { extra, score: 0, streak: 0, round: list.map(q => ({ q, first: null, done: false })), lane: 0, q: null, rights: 0, rows: [], beads: [], runs: 0, safe: 0, shake: 0, chain: 0, gain: 0, gainAt: -9, brake: 0, up: false, board: 0 });
    G.queue = G.round.map(item => ({ item, again: 0 }));
    scene.full();
    $('end').hidden = $('start').hidden = $('paused').hidden = true; $('play').hidden = false;
    $('score').lastChild.textContent = '0'; $('hint').textContent = ''; $('plus').classList.remove('on');
    $('steps').innerHTML = G.round.map(() => '<i></i>').join('');
    $('ask').style.visibility = 'hidden'; $('goOn').hidden = true;
    gates.forEach(gate => { gate.button.style.visibility = 'hidden'; });
    go('ready'); measure();
  }
  const nextRound = () => startRound(playable().slice(0, GAME_ROUND).map(plain));
  const again = () => startRound(G.round.map(item => item.q), G.extra);
  function go(name) { G.state = name; G.t = 0; root.dataset.state = name; if (stage && ['run', 'ask'].includes(name)) measure(); }

  // The empty place of a sentence. A full stop before it belongs to the sentence, and what fills it stands apart from the words around it.
  const GAP = /\.{2,}(?:\s?[.…]+)*|…+(?:\s?[.…]+)*|_{2,}|-{3,}|(?:^|\s)\.(?:\s\.){2,}/g;
  const fill = (text, put) => esc(text).replace(GAP, (gap, at, all) => (at && !/\s/.test(all[at - 1]) ? ' ' : '') + put(all.slice(at + gap.length)) + (/^[\w(]/.test(all.slice(at + gap.length)) ? ' ' : '')).replace(/\n/g, '<br>');
  const EMPTY = () => '<span class="game-gap"></span>';
  const lined = q => q.of.promptUnderlines || /underlin/i.test(q.prompt);
  const sentence = q => lined(q) ? renderPromptWithLines(q.of).replace(/\n/g, '<br>') : fill(q.prompt, EMPTY);
  const LETTERS = ['A', 'B', 'C'];
  const asked = q => q.word ? `<span class="game-word${q.word.length > 13 ? ' is-long' : ''}" lang="en">${esc(q.word)}</span><small>ما مرادفها؟</small>` : `<p lang="en">${sentence(q)}</p>`;
  const oneGap = q => !q.word && !lined(q) && (q.prompt.match(GAP) || []).length === 1;
  const filled = (q, name = 'game-full') => fill(q.prompt, rest => `<b class="${name}">${esc(rest.trim() ? q.right.replace(/\.$/, '') : q.right)}</b>`);

  // The sign is put up far ahead, past the last obstacle, while the runner is still among them.
  function show({ item, again }) {
    const { q } = item, wrong = shuffled(q.wrong).slice(0, 2), before = G.rightLane;
    let order = shuffled([q.right, ...wrong]);
    if (order.indexOf(q.right) - 1 === before && Math.random() < .6) order = shuffled(order);   // the right lane seldom stays the same
    G.rightLane = order.indexOf(q.right) - 1;
    Object.assign(G, { item, q, again, moved: false, up: true, board: 1, at: G.signAt, brake: 0, gate: G.signAt - G.way, long: order.some(text => text.length > GAME_SHORT), need: 4 + .22 * `${q.word || q.prompt} ${order.join(' ')}`.split(/\s+/).length });
    G.need = Math.min(G.long ? 26 : 10, G.need);
    gates.forEach((gate, i) => {
      gate.answer = order[i]; gate.right = i - 1 === G.rightLane; gate.label = G.long ? LETTERS[i] : order[i]; gate.words.textContent = gate.label; gate.button.setAttribute('aria-label', order[i]);
      delete gate.button.dataset.is; gate.button.style.visibility = ''; gate.button.style.opacity = 0; gate.seen = 1;
    });
    $('askText').innerHTML = asked(q) + (G.long ? `<ol class="game-options" lang="en">${order.map((text, i) => `<li><b>${LETTERS[i]}</b><span>${esc(text)}</span></li>`).join('')}</ol>` : ''); $('askTold').hidden = true;
    $('ask').dataset.size = G.long ? (q.prompt.length + order.join('').length > 330 ? 'dense' : 'long') : ''; $('ask').scrollTop = 0;
    $('ask').style.visibility = ''; $('time').firstChild.style.transform = '';
    mineLane(); sizeGates();
  }
  // The last obstacle is behind: the runner comes up to the sign and the question can be answered.
  function reach() {
    const at = G.round.indexOf(G.item); [...$('steps').children].forEach((step, i) => step.classList.toggle('now', i === at));
    $('steps').setAttribute('aria-label', `السؤال ${at + 1} من ${G.round.length}`);
    G.tips++;
    $('hint').innerHTML = G.tips === 1 ? (finger.matches ? 'المس الإجابة وتنطلق لها' : 'اضغط الإجابة، أو <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>')
      : G.tips === 2 ? (finger.matches ? 'أو اسحب لمسارها، واسحب لفوق للانطلاق' : 'أو تحرّك بالأسهم، والمسافة للانطلاق') : '';
    go('ask');
  }
  const stand = () => G.long ? 2.6 : NEAR;   // small print is read from closer
  const spent = () => clamp((G.t - 1.1) / G.need);   // the bonus begins to run once the sign can be read
  const mineLane = () => gates.forEach(gate => gate.button.toggleAttribute('data-mine', G.moved && gate.lane === G.lane));

  // The words of the three gates share one size, the largest at which the longest single word still fits.
  const ruler = document.createElement('canvas').getContext('2d');
  function sizeGates() {
    const wide = laneWide * .985 - 7, inner = wide - 16;
    ruler.font = `600 20px ${getComputedStyle(root).fontFamily}`;
    const longest = Math.max(...gates.flatMap(gate => gate.label.split(/\s+/)).map(word => ruler.measureText(word).width));
    const letters = clamp(Math.floor(20 * inner / longest * 2) / 2 - .5, 12, G.long ? 26 : W > 600 ? 23 : 20);
    gateHigh = 0;
    for (const { button } of gates) { button.style.width = wide + 'px'; button.style.height = ''; button.style.fontSize = letters + 'px'; }
    for (const { button } of gates) gateHigh = Math.max(gateHigh, button.offsetHeight);
    for (const { button } of gates) button.style.height = gateHigh + 'px';
    size.gate = gateHigh;
    settle();
  }
  // Where the sign stands on the screen when the runner is before it: the middle of the question, and the answers never over it.
  function settle() { const { offsetTop: top, offsetHeight: high } = $('ask'); G.wide = $('ask').offsetWidth; G.mid = top + high / 2; G.low = top + high; G.floor = top + high + gateHigh / 2 + 14; }

  const running = () => ['ready', 'run'].includes(G.state) || G.state === 'right' && G.t > .28;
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
    G.early = 1 - spent(); G.from = G.gate; G.brake = 0; G.reach = .34 + Math.max(0, G.from - 2.6) * .007; $('hint').textContent = '';
    sound.go(); go('dash');
  }

  function solve() {
    const mine = gates.find(gate => gate.lane === G.lane), right = mine.right, { item, q } = G, step = $('steps').children[G.round.indexOf(item)];
    G.up = false;
    gates.find(gate => gate.right).button.dataset.is = 'right';
    if (!right) mine.button.dataset.is = 'wrong';
    if (item.first === null) item.first = right;
    if (runnerSession.answers[q.of.id] === undefined) recordPracticeAnswer(q.of, right ? q.of.correctIndex : q.of.options.indexOf(mine.answer));   // the first answer is the one the quiz keeps
    // the answer in its place, and what it means
    if (q.word) { $('askText').innerHTML = `<span class="game-word is-long" lang="en">${esc(q.word)} = <b class="game-full">${esc(q.right)}</b></span>`; $('askTold').innerHTML = q.told; $('askTold').hidden = false; }
    else {
      $('askText').innerHTML = `<p lang="en">${oneGap(q) && !G.long ? filled(q) : sentence(q)}</p>`;
      const told = (oneGap(q) && !G.long ? '' : `<b lang="en"${G.long ? ' class="is-long"' : ''}>${esc(q.right)}</b>`) + (right ? '' : q.told);
      $('askTold').innerHTML = told; $('askTold').hidden = !told;
    }
    if (right) {
      G.streak++; G.rights++; item.done = true;
      const won = G.again ? 50 : 100 + Math.round(50 * G.early) + Math.min(50, 10 * (G.streak - 1));
      G.score += won; $('score').lastChild.textContent = G.score;
      const plus = $('plus'); plus.textContent = '+' + won; plus.classList.remove('on'); void plus.offsetWidth; plus.classList.add('on');
      step.className = 'right'; scene.cheer();
      sound.right(G.streak); buzz(12);
      if (scene.bring()) sound.line();
      if (G.queue.length) layRows(1.75);
      go('right');
    } else {
      G.streak = 0; step.className = 'wrong';
      scene.lose(); sound.wrong(); buzz([30, 40, 30]);
      if (G.again < 2) G.queue.splice(Math.min(3, G.queue.length), 0, { item, again: G.again + 1 });
      $('goOn').hidden = false; $('goOn').textContent = scene.alive() ? 'أكمل' : 'النتيجة';
      go('wrong');
      if (!finger.matches) $('goOn').focus({ preventScroll: true });
    }
    settle();
  }
  /* ---------- the run between two questions: never while something is being read ----------
     Rows of obstacles, each with a way through it one lane from where the one before was passed: pillars that beat like a sound, wheels that roll towards
     the runner, a wave of the road that must be jumped. Small beads of light show the good way. It grows longer and faster as the round goes on. */
  const KINDS = ['pillars', 'wheel', 'wave'];
  function layRows(after) {
    const n = G.runs++, many = Math.min(6, 3 + (n > 0) + (n > 2) + (n > 5)); let stand = G.lane, last = '';
    G.pace = 18 + Math.min(9, n * 1.1); G.rows = []; G.beads = [];
    const gap = G.pace * Math.max(.80, 1.12 - n * .045), first = G.way + G.pace * after;
    for (let i = 0; i < many; i++) {
      const kind = n ? shuffled(KINDS.filter(other => other !== last))[0] : KINDS[i % 3], free = stand ? 0 : Math.random() < .5 ? -1 : 1, two = n > 0 && Math.random() < .3 + n * .07, at = first + i * gap;
      const lanes = kind === 'wave' ? [-1, 0, 1] : [-1, 0, 1].filter(lane => lane !== free && (lane === stand || two));
      if (kind !== 'wave') stand = free;
      G.rows.push({ kind, lanes, at, born: G.time, seed: Math.random() * 6, met: 0 });
      if (kind === 'wave') for (const [far, y] of [[-3.6, .75], [-1.4, 1.35], [1, 1.35], [3.2, .75]]) G.beads.push({ at: at + far, lane: stand, y });
      else for (let b = 0; b < 4; b++) G.beads.push({ at: at - 2.6 + b * 1.8, lane: stand, y: .55 });
      last = kind;
    }
    G.signAt = first + (many - 1) * gap + G.pace * 1.65;
  }
  const HOW = { pillars: ['اسحب للمسار الفاضي', 'تحرّك للمسار الفاضي بالأسهم'], wheel: ['ابعد عن مسارها أو اسحب لفوق واقفز', 'ابعد عن مسارها، أو اقفز بالمسافة'], wave: ['اسحب لفوق واقفز', 'اقفز بالمسافة'] };
  const count = more => { G.score += more; $('score').lastChild.textContent = G.score; };
  // What is taken is counted above the runner, one sum for beads that follow each other, and the score answers with a beat.
  const pop = (at, text) => { if (text) at.textContent = text; at.classList.remove('on'); void at.offsetWidth; at.classList.add('on'); };
  function meetRows() {
    const { x, y } = scene.stand();
    for (const bead of G.beads) {
      if (bead.got || bead.gone || bead.at - G.way > .7) continue;
      if (Math.abs(x - bead.lane * 2.1) < scene.grasp && Math.abs(y + .55 - bead.y) < 1.4) {
        bead.got = G.time; G.chain++; count(5); sound.bead(G.chain); scene.take(); buzz(5);
        G.gain = G.time - G.gainAt < .7 ? G.gain + 5 : 5; G.gainAt = G.time; pop($('gain'), '+' + G.gain); pop($('score').lastChild);
      } else { bead.gone = true; G.chain = 0; }
    }
    const coming = G.rows.find(row => !row.met);
    if (coming && !coming.told && coming.at - G.way < G.pace * 1.5) { coming.told = true; const { met } = kept(), fresh = (met[coming.kind] || 0) < 2; if (fresh) met[coming.kind] = Number(met[coming.kind] || 0) + 1; $('hint').textContent = fresh ? HOW[coming.kind][finger.matches ? 0 : 1] : ''; }
    for (const row of G.rows) {
      if (row.met || row.at - G.way > .1) continue;
      row.met = G.time;
      const struck = y < { pillars: 9, wheel: .55, wave: .36 }[row.kind] && row.lanes.some(lane => Math.abs(x - lane * 2.1) < 1.02);
      if (!struck) { count(10); sound.past(); continue; }
      if (G.time < G.safe) continue;   // a moment to find one's feet again
      Object.assign(row, { hit: true }); Object.assign(G, { safe: G.time + 1.3, shake: 1, chain: 0 }); G.speed *= .35;
      scene.lose(); scene.stumble(); sound.bump(); buzz([40, 30, 60]);
      if (!scene.alive()) { $('hint').textContent = ''; go('fall'); return; }
    }
    if (G.up && !G.brake && G.rows.length && G.rows.every(row => row.met)) G.brake = Math.max(1, G.at - G.way - stand());   // nothing is left before the sign: from here on it slows down
    if (G.rows.length && G.rows.every(row => row.met && G.time - row.met > .3)) { G.rows = []; G.beads = []; $('hint').textContent = ''; }
  }
  function carryOn() {
    if (G.state !== 'wrong' || G.t < .35) return;
    $('goOn').hidden = true; if (scene.alive() && G.queue.length) layRows(1.7); go('leave');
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
    G.rows = []; G.beads = [];
    $('play').hidden = true; $('end').hidden = false; $('end').scrollTop = 0; $('hint').textContent = '';
    go('end'); measure(); $('end').focus({ preventScroll: true });
    if (!fell) sound.end();
  }

  function pause() {
    if (['menu', 'end', 'paused'].includes(G.state)) return;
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
    // The page before the game: what the quiz is, and the three moves. The clock of the quiz waits for the student.
    const best = kept().best[runnerSession.progressKey], moves = finger.matches ? ['اسحب يمين ويسار', 'اسحب لفوق', 'المس بوابتها'] : ['الأسهم أو A و D', 'المسافة أو W', 'اضغط بوابتها'];
    $('startTitle').textContent = runnerSession.title.replace(/^كويز: /, '');
    [...$('how').querySelectorAll('small')].forEach((line, i) => { line.textContent = moves[i]; });
    $('startScore').innerHTML = `<div><dt>أسئلة الجولة</dt><dd>${Math.min(GAME_ROUND, playable().length)}</dd></div><div><dt>${best ? 'أفضل نتيجة لك' : 'باقي في الكويز'}</dt><dd>${best || openOnes().length}</dd></div>`;
    $('play').hidden = $('end').hidden = $('paused').hidden = true; $('start').hidden = false;
    Object.assign(G, { q: null, rows: [], beads: [], queue: [], round: [], lane: 0, streak: 0 }); scene.full();
    stopRunnerTimer(); go('menu'); measure();
    $('start').querySelector('[data-do=start]').focus({ preventScroll: true });
    if (!turning) { turning = true; requestAnimationFrame(frame); }
    document.fonts?.ready.then(() => { if (isOpen()) measure(); });
  }
  function start() { startRunnerTimer(runnerElapsedSeconds); nextRound(); }
  function close() { if (!isOpen()) return; root.hidden = true; hold = null; Object.assign(G, { q: null, rows: [], beads: [], queue: [], state: 'paused' }); }
  // Who only looked in leaves no attempt behind.
  function leave() {
    const { progressKey, answers } = runnerSession, none = !Object.keys(answers).length;
    void saveAndExitReadingQuiz(); if (none) { clearRunnerProgress(progressKey); renderAll(); }
  }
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
    if (event.target.closest('#game-hud,#game-goOn') || event.target.closest('#game-ask') && $('ask').scrollHeight > $('ask').clientHeight + 2 || event.button) return;
    hold = { id: event.pointerId, x: event.clientX, y: event.clientY, done: false, gate: gates.find(gate => gate.button.contains(event.target)) };
  }
  // One pull is one move, however strong or long it is: the next one begins with a new touch.
  function pull(event) {
    const dx = event.clientX - hold.x, dy = event.clientY - hold.y;
    if (hold.done || Math.max(Math.abs(dx), -dy) < 26) return;
    if (-dy >= Math.abs(dx)) { hold.done = true; dash(); } else if (Math.abs(dx) > Math.abs(dy)) { hold.done = true; steer(Math.sign(dx)); }
  }
  addEventListener('pointermove', event => {
    if (hold && event.pointerId === hold.id) pull(event);
  });
  addEventListener('pointerup', event => {
    if (!hold || event.pointerId !== hold.id) return;
    pull(event);
    const { gate, done } = hold, still = !done && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) < 14; hold = null;
    if (!still) return;
    if (G.state === 'wrong') { carryOn(); return; }
    if (gate && G.state === 'ask') { choose(gate.lane); return; }
    if (event.clientY > (running() ? H * .3 : $('ask').getBoundingClientRect().bottom) && Math.abs(event.clientX - W / 2) < laneWide * 1.7) choose(clamp(Math.round((event.clientX - W / 2) / laneWide), -1, 1));
  });
  addEventListener('pointercancel', () => { hold = null; });
  // The quiz behind has keys of its own; while the game is open none of them reaches it.
  addEventListener('keydown', event => {
    if (!isOpen()) return;
    event.stopImmediatePropagation();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // W A S D are known by their place on the keyboard, so they work while it writes Arabic too.
    const key = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' }[event.code] || event.key;
    if (key === 'Escape') { event.preventDefault(); G.state === 'paused' ? resume() : pause(); return; }
    if (['menu', 'end', 'paused'].includes(G.state) || event.repeat) return;
    if (key === 'ArrowLeft') steer(-1); else if (key === 'ArrowRight') steer(1); else if (key === 'ArrowDown') scene.land();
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
    if (state === 'menu') return;
    if (state === 'ready' && G.t > .35) { layRows(2); go('run'); }
    else if (state === 'ask') {
      $('time').firstChild.style.transform = `scaleX(${1 - spent()})`;
      if (spent() === 1 && G.moved) dash();
    } else if (state === 'dash') {
      const t = clamp(G.t / G.reach); G.gate = mix(G.from, PASS, t * (.35 + .65 * t)); G.way = G.at - G.gate;
      if (t === 1) solve();
    } else if (state === 'right') {
      meetRows(); if (G.state === 'right' && G.t > (G.rows.length ? 1.35 : 1)) { if (G.rows.length) go('run'); else finish(); }
    } else if (state === 'run') { meetRows(); if (G.state !== 'run') return; if (!G.up && G.t > .2) show(G.queue.shift()); if (G.up && !G.rows.length) reach(); }
    else if (state === 'fall') { if (G.t > 1.15) finish(); }
    else if (state === 'wrong') { G.gate = near(G.gate, HOLD * .73, 9, dt); G.way = G.at - G.gate; }
    else if (state === 'leave' && G.t > .3) { if (G.rows.length) go('run'); else finish(); }
  }

  function paint(dt) {
    // Before the sign it slows down over the whole way that is left, softly at both ends, and still steps closer while the student reads.
    const { state } = G, quiet = calm.matches, braking = G.brake > 0 && (state === 'ask' || state === 'run'), left = braking ? clamp((G.at - G.way - mix(stand(), HOLD, spent() * (state === 'ask'))) / G.brake) : 0;
    const pace = braking ? G.pace * Math.sin(left * Math.PI / 2) ** .62 : scene.pace(state, G.t) * (quiet ? .75 : 1);
    G.speed = near(G.speed, pace, state === 'wrong' ? 11 : braking ? 12 : state === 'paused' ? 5 : 6, dt);
    if (!['paused', 'dash', 'wrong'].includes(state)) { G.way += G.speed * dt; if (G.q) G.gate = G.at - G.way; }
    G.bend = quiet ? 0 : (Math.sin(G.time * .11) * .0022 + Math.sin(G.time * .047) * .0016);
    for (const key in stage) stage[key] = near(stage[key], aim[key], quiet ? 60 : state === 'ask' ? 2.2 : 5.2, dt);
    G.shake = near(G.shake, 0, 7, state === 'paused' ? 0 : dt); const jolt = quiet ? 0 : G.shake;   // a blow is felt by the camera as well
    scene.look({ w: W, h: H, d: sharp, ...stage, cx: stage.cx + Math.sin(G.time * 61) * 7 * jolt, foot: stage.foot + Math.sin(G.time * 47) * 5 * jolt });
    floatGates(dt);
    const head = scene.head(); $('gain').style.transform = `translate(-50%,-100%) translate(${head.x.toFixed(1)}px,${head.y.toFixed(1)}px)`;
    scene.paint(dt, { state, quiet });
  }

  // The question and the answers are ordinary page text over the picture, so the words stay sharp; each is laid where its place on the road is seen, small far
  // away and whole when the runner stands before it. What is still behind the crest of the road is hidden by it. The posts are drawn in the world.
  function floatGates(dt) {
    if (!G.q || ['menu', 'end', 'ready'].includes(G.state)) return;
    const { state } = G, passing = !G.up && ['right', 'run', 'leave'].includes(state), z = G.gate, dusk = G.dusk = clamp((72 - z) / 34), rest = Math.max(scene.gateHeight(HOLD) ?? H * .5, G.floor);
    G.board = clamp(G.board + (!G.up && ['run', 'leave'].includes(state) ? -dt / .2 : 0));   // it stays to be read until the runner is on its way again
    // On the road the question hangs right above its answers; once answered it moves up, out of the way of what comes next.
    const hung = Math.max(0, rest - gateHigh / 2 - 20 - G.low); G.drop = G.up ? hung : near(G.drop, 0, 9, dt);
    const mid = G.mid + G.drop, box = scene.onRoad(W / 2, mid, G.up || state === 'dash' ? Math.max(z, HOLD) : HOLD), over = 1 - G.board;
    $('ask').style.transform = `translateX(-50%) translate(${(box.x - W / 2).toFixed(2)}px,${(box.y - G.mid - over * 34).toFixed(2)}px) scale(${(box.s * (1 + over * .12)).toFixed(4)})`;
    $('ask').style.opacity = (G.board * dusk).toFixed(3);
    const crest = scene.crest(z); $('sign').style.clipPath = crest === null ? '' : `inset(0 0 ${Math.max(0, H - crest).toFixed(1)}px 0)`;
    for (const gate of gates) {
      gate.seen = passing ? Math.min(gate.seen, state === 'run' ? 0 : 1 - clamp(G.t / (state === 'right' ? .30 : .2))) : 1;
      gate.other = near(gate.other, state === 'wrong' && !gate.button.dataset.is ? .35 : 1, 20, dt);
      const at = scene.onRoad(W / 2 + gate.lane * laneWide * .985, rest, z);
      Object.assign(gate, { wx: at.wx, wy: at.wy, grow: at.s });
      gate.button.style.transform = `translate(-50%,-50%) translate(${at.x.toFixed(2)}px,${at.y.toFixed(2)}px) scale(${at.s.toFixed(4)})`;
      gate.button.style.opacity = (gate.seen * gate.other * dusk).toFixed(3);
    }
    const one = scene.onRoad(W / 2, G.low + G.drop, HOLD), two = scene.onRoad(W / 2 + G.wide / 2, 2 * G.mid - G.low + G.drop, HOLD);
    G.face = { x: one.wx, half: two.wx - one.wx - .05, low: one.wy + .05, high: two.wy - .05 };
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

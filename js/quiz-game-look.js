/* How the game looks: the mark of the platform runs on a road through the site's own hills, and its five lines are its lives.
   The rules, the questions and the gates themselves are in quiz-game.js; here is only how it looks. */
window.makeGameScene = ({ $, G, gates, mix, clamp, ease, near, size }) => {
  /* ---------- the mark: five lines from the lowest up, as in the site's own drawing ---------- */
  const U = .0262, LINES = [[19, 61, 78], [56, 76, 63], [28, 68, 48], [20, 40, 33], [35, 77, 18]].map(([a, b, y]) => ({ a: (a - 48) * U, b: (b - 48) * U, y: (78 - y) * U + .27 })), THICK = 5.25 * U;
  const SILVER = [.80, .83, .985], LOW = [.52, .57, .90], GREEN = [.44, .80, .66], ROSE = [.86, .50, .57];
  const mark = { x: 0, y: 0, vy: 0, z: 0, press: 0, line: LINES.map(() => ({ x: 0, v: 0, lift: 0, off: [0, 0, 0], fly: [0, 0, 0], on: true, gone: 1, back: 1 })), glow: 0, swell: 0 };
  const alive = () => mark.line.filter(line => line.on).length;
  function loseLine() { const at = mark.line.findLastIndex(line => line.on); if (at >= 0) Object.assign(mark.line[at], { on: false, gone: 0 }); showSpare(); }
  function bringLine() { const at = mark.line.findIndex(line => !line.on); if (at < 0) return false; Object.assign(mark.line[at], { on: true, back: 0 }); showSpare(); return true; }
  const fullMark = () => { mark.line.forEach(line => Object.assign(line, { on: true, gone: 1, back: 1 })); showSpare(); };
  const showSpare = () => [...$('spare').children].forEach((path, i) => path.classList.toggle('off', !mark.line[i].on));

  let world;
  try { world = window.createGameWorld($('world')); } catch (error) { console.warn(error); const spare = document.createElement('canvas'); $('world').replaceWith(spare); spare.id = 'game-world'; world = { ok: false, view: {}, look() {}, draw() {} }; }
  const noWorld = () => { world.ok = false; $('world').hidden = true; $('spare').removeAttribute('hidden'); };
  if (!world.ok) noWorld();
  $('world').addEventListener('worldlost', noWorld);
  // The sign is page text, so what stands nearer than it is drawn on a second sheet that lies over the page. Where there is none, everything is drawn on the one.
  let sheet = { ok: false };
  try { if (world.ok) sheet = window.createGameWorld($('front'), true); } catch (error) { console.warn(error); }
  const noSheet = () => { sheet.ok = false; $('front').hidden = true; };
  if (!sheet.ok) noSheet();
  $('front').addEventListener('worldlost', noSheet);
  const over = (...bar) => (sheet.ok ? sheet : world).stroke(...bar);

  const lit = new Float32Array(12), gleams = [], puffs = [], sparks = [], wake = [0, 0, 0]; let jog = 0;
  function paint(dt, { state, quiet }) {
    const { view, stroke } = world, x = G.lane * 2.1 * (['menu', 'end'].includes(state) ? 0 : 1);

    // The lowest line leads, each one above it follows the one below: the mark sways like something that rides, not like a sign.
    mark.z = near(mark.z, state === 'dash' ? .55 : state === 'wrong' ? -.35 : 0, 8, dt);
    if (state !== 'paused') jog += dt * 7 * (1 - clamp(G.speed / 7)) * (['ask', 'wrong'].includes(state) ? 1 : 0);   // before a sign it runs on the spot
    const beat = G.way * .62 + jog, live = state === 'paused' ? 0 : Math.max(clamp(G.speed / 7), state === 'ask' ? .5 : 0), sway = quiet ? 0 : 1;
    mark.line.forEach((line, i) => {
      const to = i ? mark.line[i - 1].x : x, was = line.x;
      line.x = near(line.x, to, i ? 30 : 15, dt); line.v = near(line.v, (line.x - was) / Math.max(dt, .001), 20, dt);
    });
    mark.x = mark.line[2].x; view.camX = near(view.camX, mark.line[0].x * .10, 6, dt); mark.glow = near(mark.glow, 0, 2.6, dt); mark.swell = near(mark.swell, 0, 9, dt);

    // the lanes
    const seen = ['menu', 'end'].includes(state) ? .55 : 1, step = 2.6, off = G.way % step;
    for (let z = -6 - off; z < 34; z += step) {
      const a = .62 * seen * (1 - clamp((z - 12) / 22)) * clamp((z + 7) / 3);
      if (z < -7.5) continue;
      for (const side of [-1, 1]) {
        stroke([side * 1.05, .012, z], [side * 1.05, .012, z + 1.05], .026, [.55, .61, .92], a * .72);
        stroke([side * 3.86, .012, z - .5], [side * 3.86, .012, z + 1.5], .046, [.62, .68, .97], a);
      }
    }
    const danger = !['run', 'right', 'ready'].includes(state) ? null : G.rows.find(row => !row.met && row.at - G.way < G.pace * 1.35 && row.kind !== 'wave');   // the lanes that are closed ahead
    const glow = state === 'wrong' || state === 'leave' ? 0 : ['menu', 'end'].includes(state) ? .10 : G.moved || ['dash', 'right', 'run'].includes(state) ? .30 : .17;
    for (let i = 0; i < 3; i++) {
      const lane = i - 1, mine = clamp(1 - Math.abs(mark.line[0].x / 2.1 - lane)), answered = state === 'wrong' || state === 'right' && G.t < .5;
      const color = answered && lane === G.rightLane ? [.30, .68, .55] : state === 'wrong' && lane === G.lane || danger?.lanes.includes(lane) ? [.72, .30, .40] : [.33, .38, .82];
      const power = answered && lane === G.rightLane ? .24 : state === 'wrong' && lane === G.lane ? .20 : danger?.lanes.includes(lane) ? .20 + .10 * mine : glow * mine;
      for (let c = 0; c < 3; c++) lit[i * 4 + c] = near(lit[i * 4 + c], color[c], 16, dt);
      lit[i * 4 + 3] = near(lit[i * 4 + 3], power, 11, dt);
    }

    // strokes that rush by when it runs
    const rush = ['dash', 'run'].includes(state) && !quiet && Math.random() < (state === 'run' ? .35 : 1) || state === 'right' && G.t < .42 && !quiet;
    if (rush) for (let i = 0; i < 2 && gleams.length < 46; i++) { const side = Math.random() < .5 ? -1 : 1; gleams.push({ x: side * (4.2 + Math.random() * 3.2), y: .35 + Math.random() * 3.4, z: 16 + Math.random() * 16, l: 1.6 + Math.random() * 2.2 }); }
    for (let i = gleams.length - 1; i >= 0; i--) {
      const g = gleams[i]; g.z -= (G.speed * 1.25 + 6) * dt;
      if (g.z < -8) { gleams.splice(i, 1); continue; }
      stroke([g.x, g.y, g.z], [g.x, g.y, g.z + g.l], .022, SILVER, .5 * clamp((G.speed - 3) / 9) * clamp((26 - g.z) / 10) * clamp((g.z + 8) / 4));
    }

    // What stands on the road is kept in a pile and laid down from the farthest to the nearest, so that what is in front covers what is behind.
    const pile = [];
    const solid = (a, b, r, c, alpha = 1, shadow = 1, mirrored = 1) => {
      pile.push([a, b, r, c, alpha]);
      if (shadow) world.shade(a, b, r, shadow * alpha);
      const dim = .11 * mirrored * alpha * clamp(1 - (a[1] + b[1]) / 2 / 1.5); if (dim > .01) stroke([a[0], -a[1], a[2]], [b[0], -b[1], b[2]], r, c.map(v => v * .8), dim, -1);   // the road mirrors a little of it
    };
    const lay = () => { pile.sort((p, q) => q[0][2] + q[1][2] - p[0][2] - p[1][2]); for (const [a, b, r, c, alpha] of pile) over(a, b, r, c, alpha, 1); pile.length = 0; };

    // its wake: the three light up one by one as the right answers follow each other
    const run = Math.min(3, G.streak), air = clamp(mark.y / .5);
    for (let i = 0; i < 3; i++) wake[i] = near(wake[i], i < run ? 1 : 0, 9, dt);
    for (let i = 0; i < 3; i++) for (let s = 0; s < 6; s++) {
      const at = n => { const back = n / 6, pull = mark.line[0].v * back * -.10; return [mark.line[0].x + (i - 1) * (.34 + back * .16) + pull + Math.sin(beat * 1.7 - n * .8 + i) * .035 * sway, .02, mark.z - .35 - back * 4.6]; };
      const on = wake[i], tone = [mix(.40, .90, on), mix(.45, .93, on), mix(.74, 1, on)];
      stroke(at(s), at(s + .86), mix(.024, .038, on) - s * .0025, tone, mix(.46, 1, on) * (1 - s * .15) * live * (1 - air * (1 - s / 6)));
    }
    if (G.gate > mark.z) drawPosts(view, stroke);
    const rows = G.rows.map(row => ({ row, z: row.at - G.way })).sort((p, q) => q.z - p.z);
    for (const { row, z } of rows) if (z > mark.z) { obstacle(row, z, solid); lay(); }
    beads(1);

    // the mark itself: every line turns about its own middle as it runs, and in the air they draw apart and close again
    if (state !== 'paused') {
      mark.vy -= 27 * dt; mark.y += mark.vy * dt;
      if (mark.y <= 0) { if (mark.vy < -3) { mark.press = 1; puff(mark.x, mark.z); } mark.y = mark.vy = 0; }
      mark.press = near(mark.press, 0, 10, dt);
    }
    const crouch = (state === 'dash' ? .93 : 1) * (1 - .20 * Math.sin(mark.press * Math.PI) * mark.press) * (1 + .13 * air), foot = Math.abs(Math.sin(beat)), hop = foot * .15 * live * sway * (1 - air);
    mark.line.forEach((line, i) => {
      const on = state === 'paused' ? 0 : dt;
      for (let c = 0; c < 3; c++) { line.fly[c] += (-150 * line.off[c] - 13 * line.fly[c]) * on; line.off[c] += line.fly[c] * on; }   // thrown apart by a blow, drawn together again
      line.lift = near(line.lift, mark.y, 46 - i * 5, on);
      const base = LINES[i], gait = Math.sin(beat - i * .95) * live * sway, tilt = clamp(line.v * .022, -.24, .24) + Math.cos(beat - i * .85) * .04 * live * sway, turn = gait * .36 * (1 - air * .6) + clamp(line.v * .03, -.24, .24) + line.off[0] * .5;
      const mid = (base.a + base.b) / 2 + gait * .05, half = (base.b - base.a) / 2, reach = half * Math.cos(turn), deep = half * Math.sin(turn), y = base.y * crouch + line.lift + hop * (.55 + i * .16) + line.off[1];
      let a = [line.x + mid - reach + line.off[0], y - tilt * half, mark.z - deep + line.off[2]], b = [line.x + mid + reach + line.off[0], y + tilt * half, mark.z + deep + line.off[2]];
      const hurt = G.time < G.safe && Math.sin(G.time * 34) < 0 ? .34 : 1;   // it flickers while nothing can touch it
      const tone = i / 4, silver = SILVER.map((v, c) => mix(LOW[c], v, .35 + .65 * tone)), color = silver.map((v, c) => mix(v, GREEN[c], mark.glow * .55));
      line.gone = Math.min(1, line.gone + on / .55); line.back = Math.min(1, line.back + on / .5);
      if (!line.on) {
        over(a, b, THICK * .5, [.45, .50, .80], .20);   // its place stays, faintly
        if (line.gone < 1) { const t = ease(line.gone); a[1] = mix(a[1], .12, t); b[1] = mix(b[1], .12, t * .9); a[2] -= t * 1.3; b[2] -= t * 1.3; solid(a, b, THICK, silver.map((v, c) => mix(v, ROSE[c], .7)), 1 - t); }
        return;
      }
      if (line.back < 1) {   // a line of the road rises, straightens and takes the empty place
        const t = ease(line.back), from = [[line.x + 1.05, .03, mark.z + 2.6], [line.x + 1.05, .03, mark.z + .8]];
        a = a.map((v, c) => mix(from[0][c], v, t)); b = b.map((v, c) => mix(from[1][c], v, t)); const lift = Math.sin(t * Math.PI) * .5; a[1] += lift; b[1] += lift;
        solid(a, b, mix(.03, THICK, t), color.map((v, c) => mix(v, GREEN[c], .5 * (1 - t))));
        return;
      }
      solid(a, b, THICK * (1 + .24 * mark.swell), color, hurt);
    });
    lay();
    for (const { row, z } of rows) if (z <= mark.z) { obstacle(row, z, solid); lay(); }
    beads(-1);
    if (G.gate <= mark.z) drawPosts(view, stroke);
    // a breath of short lines where it lands or strikes
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i], t = (G.time - p.t) / .42; if (t >= 1) { puffs.splice(i, 1); continue; }
      const z = p.z - (G.way - p.way), far = .35 + 1.15 * (1 - (1 - t) ** 2);
      for (let n = 0; n < 9; n++) { const w = n / 9 * Math.PI * 2 + p.t, x = Math.cos(w), d = Math.sin(w) * .8; over([p.x + x * far, .04 + .25 * t * (n % 3) / 2, z + d * far], [p.x + x * (far + .26 * (1 - t)), .04 + .3 * t * (n % 3) / 2, z + d * (far + .26 * (1 - t))], .028, SILVER, .75 * (1 - t)); }
    }
    // What was taken opens around the mark: a ripple of short lines on the road, and a few that rise beside it, in the colour of what is right.
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i], t = (G.time - s.t) / .5; if (t >= 1) { sparks.splice(i, 1); continue; }
      const out = 1 - (1 - t) ** 3, fade = 1 - t * t, R = .85 + .6 * out;
      for (let n = 0; n < 12; n++) { const w = n / 12 * Math.PI * 2 + s.turn, on = v => [mark.x + Math.cos(v) * R, .05, mark.z + Math.sin(v) * R]; over(on(w), on(w + .27), .045, GREEN, .8 * fade); }
      if (!quiet) for (const v of [.08, .27, .73, .92]) { const w = v * Math.PI, far = 1.0 + .85 * out, at = r => [mark.x + Math.cos(w) * r, mark.y + .8 + Math.sin(w) * r, mark.z]; over(at(far), at(far + .34 * (1 - t)), .06 * (1 - t * .5), [.74, .97, .87], fade); }
    }
    world.draw({ way: G.way, bend: G.bend, time: G.time, runner: { x: mark.x, z: mark.z, shade: .34 * (1 - air) }, lit });
    if (sheet.ok) { sheet.view.camX = view.camX; sheet.draw({ way: G.way, bend: G.bend, time: G.time }); const above = G.up || G.gate > mark.z ? '1' : '0'; if ($('front').style.zIndex !== above) $('front').style.zIndex = above; }   // a sign that was passed covers what is behind it
  }

  /* ---------- the obstacles, built of the same round lines as the mark; none of them stands still. Their colour is the one the platform has for what is wrong. ---------- */
  const DEEP = [.70, .30, .42], PALE = [.97, .66, .72];
  function obstacle({ kind, lanes, born, seed, hit, met }, z, solid) {
    if (z < -9 || z > 95) return;
    const grown = ease(clamp((G.time - born) / .4)), blow = hit ? clamp((G.time - met) / .55) : 0, fade = 1 - ease(blow), t = G.time;
    if (fade < .02) return;
    if (kind === 'pillars') for (const lane of lanes) for (let j = 0; j < 3; j++) {
      const x = lane * 2.1 - .64 + j * .64, high = (1.05 + 1.25 * (.5 + .5 * Math.sin(t * 5.4 + j * 2.05 + seed + lane))) * grown, side = (j - 1) * blow * 1.6;
      solid([x + side * .4, .22, z + blow * 1.6], [x + side, Math.max(.23, high + .2) * (1 - blow * .5), z + blow * 3.6], .225, DEEP.map((v, c) => mix(v, PALE[c], high / 2.3)), fade);
    }
    if (kind === 'wheel') for (const at of [z * 1.45 + blow * 2.4]) for (const place of lanes) {   // it comes to meet the runner, turning, with a bounce
      const lane = place * 2.1, R = .62 * grown + .01, n = 7, y = R + .12 + Math.abs(Math.sin(t * 6.2 + seed + place)) * .30 * grown + blow * 2, spin = at / .62 + seed;
      const spot = (i, x) => { const w = spin + i / n * Math.PI * 2; return [lane + x, y + Math.sin(w) * R, at + Math.cos(w) * R]; };
      for (let i = 0; i < n; i++) {
        solid(spot(i, -.82), spot(i, .82), .125, i % 2 ? DEEP : PALE, fade, 0, .7);
        for (const x of [-.82, .82]) solid(spot(i, x), spot(i + 1, x), .085, DEEP, fade, 0, 0);
      }
      world.shade([lane - .72, y - R * .4, at], [lane + .72, y - R * .4, at], R * .85, fade);
    }
    if (kind === 'wave') {   // a line of the road that lifts and runs from side to side
      const n = 14, line = (i, k, low) => { const x = -3.6 + 7.2 * i / n; return [x, low + (.40 + .19 * Math.sin(x * 1.75 + t * 5.6 + seed)) * k * grown * (1 - blow), z + Math.sin(x * 1.1 + t * 3 + seed) * .10]; };
      for (let i = 0; i < n; i++) { solid(line(i, 1, .14), line(i + 1, 1, .14), .155, i % 2 ? DEEP : PALE, fade, 0, 0); solid(line(i, .30, .06), line(i + 1, .30, .06), .08, DEEP, fade, 0, 0); }
      for (let i = 0; i < n; i += 2) world.shade(line(i, 1, .12), line(i + 2, 1, .12), .13, fade);
      for (const i of [0, n]) solid([line(i, 1, 0)[0], .08, z], line(i, 1, .14), .12, DEEP, fade);
    }
  }
  // Beads of light on the good way, green as what is right: each turns about itself. One that is within reach comes to the mark by itself, so a lane well
  // chosen is enough; and it goes into the mark when it is taken.
  const GRASP = 1.5;
  function beads(side) {
    for (const { at, lane, y, got, gone } of G.beads) {
      const z = at - G.way; if (z > 44 || z < -6 || got || (z > mark.z ? 1 : -1) !== side) continue;
      const pull = !gone && Math.abs(mark.x - lane * 2.1) < GRASP ? clamp((5 - z) / 4.4) ** 2 : 0, x = mix(lane * 2.1, mark.x, pull), up = mix(y + Math.sin(G.time * 4 + at) * .07, mark.y + .9, pull);
      const w = G.time * 5 + at, half = .20, seen = clamp((44 - z) / 10) * (gone ? .3 : 1), a = [x - Math.cos(w) * half, up, z - Math.sin(w) * half], b = [x + Math.cos(w) * half, up, z + Math.sin(w) * half];
      over(a, b, .33 + .03 * Math.sin(G.time * 6 + at), GREEN, .17 * seen);
      over(a, b, .175, [.55, .95, .78], seen, 1);
      if (z < 26) world.shade([x - .16, up, z], [x + .16, up, z], .15, .5);
    }
  }
  function take() { sparks.push({ t: G.time, turn: Math.random() }); if (sparks.length > 5) sparks.shift(); mark.swell = 1; mark.glow = Math.max(mark.glow, .8); }
  const puff = (x, z) => { puffs.push({ x, z, t: G.time, way: G.way }); };
  const land = () => { if (mark.y > .03) mark.vy = Math.min(mark.vy, -13); };   // down again at once
  function leap() { if (mark.y > .03) return false; mark.vy = 8.7; mark.y = .031; puff(mark.x, mark.z); return true; }
  function stumble() { puff(mark.x, mark.z + .4); mark.line.forEach((line, i) => { line.fly = [(Math.random() - .5) * 13, 2.5 + Math.random() * 5, -3 - Math.random() * 5]; }); }
  // A place on the screen (px, py), as it stands when the runner is before the sign, seen when the sign is still z away; and where that is in the world.
  const HOLD = 1.3;
  function onRoad(px, py, z) {
    const { view, DEPTH = 16 } = world, full = DEPTH + HOLD, at = Math.max(z + DEPTH, 4), far = Math.max(z, 0) ** 2, s = full / at, mid = innerWidth / 2;
    if (!world.ok) return { x: mid + (px - mid) * s, y: innerHeight * .3 + (py - innerHeight * .3) * s, s, wx: 0, wy: 0 };
    const wx = (px - mid) * full / view.f + view.camX * .8, wy = view.cam - (py - view.hy) * full / view.f + world.ROLL * HOLD * HOLD;
    return { x: view.cx + view.f * (wx + G.bend * far - view.camX) / at, y: view.hy + view.f * (view.cam - wy + world.ROLL * far) / at, s, wx, wy };
  }
  // The sign is built of the same round bars as the mark: posts, a frame round every board, and the thickness of the board behind it. The words are laid between them.
  const BAR = [.50, .56, .90], DARK = [.13, .16, .36];
  function board(l, r, low, high, z, color, alpha, stroke) {
    for (const deep of [.55, .38, .2]) stroke([l + .1, high - .06, z + deep], [r - .1, high - .06, z + deep], .1, DARK, alpha);
    for (const [a, b] of [[[l, low], [l, high]], [[r, low], [r, high]], [[l, low], [r, low]], [[l, high], [r, high]]]) over([...a, z], [...b, z], .07, color, alpha, 1);
  }
  function drawPosts(view, stroke) {
    if (!G.q || ['menu', 'end', 'ready', 'paused'].includes(G.state)) return;
    const z = G.gate; if (z + world.DEPTH < 5 || z > 80) return;
    const unit = (world.DEPTH + HOLD) / view.f, half = (size.lane * .985 - 7) / 2 * unit - .05, high = size.gate / 2 * unit - .05, { face } = G, held = G.up || G.state === 'dash', q = Math.max(z, HOLD);
    if (held) for (const side of [-1, 1]) { const x = face.x + side * (face.half - .55); stroke([x, .03, q + .3], [x, face.low + .1, q + .3], .085, BAR, G.dusk, 1); world.shade([x, 1, z], [x, face.low, z], .09, .5 * G.dusk); }
    for (const gate of gates) {
      const is = gate.button.dataset.is, mine = G.moved && gate.lane === G.lane, color = is === 'right' ? GREEN : is === 'wrong' ? ROSE : mine ? SILVER : BAR, alpha = gate.seen * gate.other * G.dusk, l = gate.wx - half, r = gate.wx + half;
      world.shade([l, gate.wy, z], [r, gate.wy, z], high, .55 * alpha);
      for (const x of [l + .3, r - .3]) { stroke([x, .03, z + .1], [x, gate.wy - high, z + .1], .05, color, alpha, 1); if (held) stroke([x, gate.wy + high, z + .1], [x, face.low + .1, z + .1], .05, color, alpha, 1); }
      board(l, r, gate.wy - high, gate.wy + high, z, color, alpha, stroke);
    }
    if (held) { board(face.x - face.half, face.x + face.half, face.low, face.high, q, BAR, G.dusk, stroke); world.shade([face.x - face.half, face.low + .4, z], [face.x + face.half, face.low + .4, z], .4, .4 * G.dusk); }
  }

  return {
    gate: { near: 4.4, hold: HOLD, pass: .12 }, empty: 'نزلت الخطوط الخمسة',
    pace: (state, t) => ({ menu: 6, end: 4, ready: 16, dash: 26, right: t < .4 ? 32 : G.pace, run: G.pace, wrong: .45, leave: 12, fall: .4, paused: 0 })[state],
    // where the feet and the crest stand on the screen, and how wide a lane is there
    aim({ playing, running, low,  wide, W, H, field, lane, lift, tall, top }) {
      if (playing) return { lane, foot: lift + tall * (H < 480 ? .90 : low ? .875 : .815), crest: lift + tall * (running ? H < 480 ? .34 : .30 : H < 480 ? .5 : .355), cx: W / 2 };   // more of the road is seen while it runs
      if (wide) return { lane: Math.min(260, H * .27), foot: H * .74, crest: H * .40, cx: W * .33 };
      const foot = Math.max(top - 34, 90);
      return { lane: Math.min(field / 3 * 1.2, foot * .42), foot, crest: Math.max(foot * .50, foot - 190), cx: W / 2 };
    },
    look: view => { world.look(view); if (sheet.ok) sheet.look(view); }, onRoad, crest: z => world.ok ? world.crest(z) : null, gateHeight: z => world.ok ? world.project(0, 2.72, z).y : null, paint: (dt, now) => { if (world.ok) paint(dt, now); },
    grasp: GRASP, take, head: () => world.ok ? world.project(mark.x, mark.y + 2.75, mark.z) : { x: innerWidth / 2, y: innerHeight * .6 },
    alive, lose: loseLine, bring: bringLine, full: fullMark, land, cheer: () => { mark.glow = 1; }, leap, stumble, stand: () => ({ x: mark.x, y: mark.y }), mark
  };
};

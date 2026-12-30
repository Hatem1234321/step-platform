/* How the game looks: the mark of the platform runs on a road through the site's own hills, and its five lines are its lives.
   The rules, the questions and the gates themselves are in quiz-game.js; here is only how it looks. */
window.makeGameScene = ({ $, G, gates, mix, clamp, ease, near, size }) => {
  /* ---------- the mark: five lines from the lowest up, as in the site's own drawing ---------- */
  const U = .0262, LINES = [[19, 61, 78], [56, 76, 63], [28, 68, 48], [20, 40, 33], [35, 77, 18]].map(([a, b, y]) => ({ a: (a - 48) * U, b: (b - 48) * U, y: (78 - y) * U + .27 })), THICK = 5.25 * U;
  const SILVER = [.80, .83, .985], LOW = [.52, .57, .90], GREEN = [.44, .80, .66], ROSE = [.86, .50, .57];
  const mark = { x: 0, y: 0, vy: 0, z: 0, press: 0, line: LINES.map(() => ({ x: 0, v: 0, lift: 0, off: [0, 0, 0], fly: [0, 0, 0], on: true, gone: 1, back: 1 })), glow: 0 };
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

  const lit = new Float32Array(12), gleams = [], puffs = [], wake = [0, 0, 0];
  function paint(dt, { state, quiet }) {
    const { view, stroke } = world, x = G.lane * 2.1 * (['menu', 'end'].includes(state) ? 0 : 1);

    // The lowest line leads, each one above it follows the one below: the mark sways like something that rides, not like a sign.
    mark.z = near(mark.z, state === 'dash' ? .55 : state === 'wrong' ? -.35 : 0, 8, dt);
    const beat = G.way * .62, live = state === 'paused' ? 0 : clamp(G.speed / 7), sway = quiet ? 0 : 1;
    mark.line.forEach((line, i) => {
      const to = i ? mark.line[i - 1].x : x, was = line.x;
      line.x = near(line.x, to, i ? 30 : 15, dt); line.v = near(line.v, (line.x - was) / Math.max(dt, .001), 20, dt);
    });
    mark.x = mark.line[2].x; view.camX = near(view.camX, mark.line[0].x * .10, 6, dt); mark.glow = near(mark.glow, 0, 2.6, dt);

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
    const glow = state === 'wrong' || state === 'leave' ? 0 : ['menu', 'end'].includes(state) ? .10 : G.moved || state === 'dash' || state === 'right' ? .34 : .17;
    for (let i = 0; i < 3; i++) {
      const lane = i - 1, mine = clamp(1 - Math.abs(mark.line[0].x / 2.1 - lane)), answered = state === 'wrong' || state === 'right' && G.t < .5;
      const color = answered && lane === G.rightLane ? [.30, .68, .55] : state === 'wrong' && lane === G.lane ? [.72, .32, .42] : [.33, .38, .82];
      const power = answered && lane === G.rightLane ? .24 : state === 'wrong' && lane === G.lane ? .20 : glow * mine;
      for (let c = 0; c < 3; c++) lit[i * 4 + c] = near(lit[i * 4 + c], color[c], 16, dt);
      lit[i * 4 + 3] = near(lit[i * 4 + 3], power, 11, dt);
    }

    // strokes that rush by when it runs
    const rush = (state === 'right' && G.t < .42 || state === 'dash') && !quiet;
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
    const lay = () => { pile.sort((p, q) => q[0][2] + q[1][2] - p[0][2] - p[1][2]); for (const [a, b, r, c, alpha] of pile) stroke(a, b, r, c, alpha, 1); pile.length = 0; };

    // its wake: one of the three lights up with every right answer in a row, and the third brings a line back
    const run = G.streak && state !== 'menu' ? state === 'right' && G.streak % 3 === 0 ? 3 : G.streak % 3 : 0, air = clamp(mark.y / .5);
    for (let i = 0; i < 3; i++) wake[i] = near(wake[i], i < run ? 1 : 0, 9, dt);
    for (let i = 0; i < 3; i++) for (let s = 0; s < 6; s++) {
      const at = n => { const back = n / 6, pull = mark.line[0].v * back * -.10; return [mark.line[0].x + (i - 1) * (.34 + back * .16) + pull + Math.sin(beat * 1.7 - n * .8 + i) * .035 * sway, .02, mark.z - .35 - back * 4.6]; };
      const on = wake[i], tone = [mix(.40, .90, on), mix(.45, .93, on), mix(.74, 1, on)];
      stroke(at(s), at(s + .86), mix(.024, .038, on) - s * .0025, tone, mix(.46, 1, on) * (1 - s * .15) * live * (1 - air * (1 - s / 6)));
    }
    if (G.gate > mark.z) drawPosts(view, stroke);
    const rows = G.rows.map(row => ({ row, z: row.at - G.way })).sort((p, q) => q.z - p.z);
    for (const { row, z } of rows) if (z > mark.z) { obstacle(row, z, solid); lay(); }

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
      const tone = i / 4, silver = SILVER.map((v, c) => mix(LOW[c], v, .35 + .65 * tone)), color = silver.map((v, c) => mix(v, GREEN[c], mark.glow * .55));
      line.gone = Math.min(1, line.gone + on / .55); line.back = Math.min(1, line.back + on / .5);
      if (!line.on) {
        stroke(a, b, THICK * .5, [.45, .50, .80], .20);   // its place stays, faintly
        if (line.gone < 1) { const t = ease(line.gone); a[1] = mix(a[1], .12, t); b[1] = mix(b[1], .12, t * .9); a[2] -= t * 1.3; b[2] -= t * 1.3; solid(a, b, THICK, silver.map((v, c) => mix(v, ROSE[c], .7)), 1 - t); }
        return;
      }
      if (line.back < 1) {   // a line of the road rises, straightens and takes the empty place
        const t = ease(line.back), from = [[line.x + 1.05, .03, mark.z + 2.6], [line.x + 1.05, .03, mark.z + .8]];
        a = a.map((v, c) => mix(from[0][c], v, t)); b = b.map((v, c) => mix(from[1][c], v, t)); const lift = Math.sin(t * Math.PI) * .5; a[1] += lift; b[1] += lift;
        solid(a, b, mix(.03, THICK, t), color.map((v, c) => mix(v, GREEN[c], .5 * (1 - t))));
        return;
      }
      solid(a, b, THICK, color);
    });
    lay();
    for (const { row, z } of rows) if (z <= mark.z) { obstacle(row, z, solid); lay(); }
    if (G.gate <= mark.z) drawPosts(view, stroke);
    // a breath of short lines where it lands or strikes
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i], t = (G.time - p.t) / .42; if (t >= 1) { puffs.splice(i, 1); continue; }
      const z = p.z - (G.way - p.way), far = .35 + 1.15 * (1 - (1 - t) ** 2);
      for (let n = 0; n < 9; n++) { const w = n / 9 * Math.PI * 2 + p.t, x = Math.cos(w), d = Math.sin(w) * .8; stroke([p.x + x * far, .04 + .25 * t * (n % 3) / 2, z + d * far], [p.x + x * (far + .26 * (1 - t)), .04 + .3 * t * (n % 3) / 2, z + d * (far + .26 * (1 - t))], .028, SILVER, .75 * (1 - t)); }
    }
    world.draw({ way: G.way, bend: G.bend, time: G.time, runner: { x: mark.x, z: mark.z, shade: .34 * (1 - air) }, lit });
  }

  /* ---------- the obstacles, built of the same round lines as the mark; none of them stands still ---------- */
  const INDIGO = [.36, .42, .93], PALE = [.66, .72, 1];
  function obstacle({ kind, lanes, born, seed, hit, met }, z, solid) {
    if (z < -7 || z > 60) return;
    const grown = ease(clamp((G.time - born) / .4)), blow = hit ? clamp((G.time - met) / .5) : 0, fade = 1 - ease(blow), t = G.time;
    if (fade < .02) return;
    if (kind === 'pillars') for (const lane of lanes) for (let j = 0; j < 4; j++) {
      const x = lane * 2.1 - .69 + j * .46, high = (.62 + .98 * (.5 + .5 * Math.sin(t * 5.4 + j * 1.75 + seed + lane))) * grown, side = (j - 1.5) * blow * .9;
      solid([x + side * .4, .15, z + blow * 1.2], [x + side, Math.max(.16, high + .15) * (1 - blow * .5), z + blow * 2.6], .148, INDIGO.map((v, c) => mix(v, PALE[c], high / 1.7)), fade);
    }
    if (kind === 'wheel') {   // it comes to meet the runner, turning, with a bounce
      const lane = lanes[0] * 2.1, at = z * 1.4 + blow * 2, R = .50 * grown + .01, n = 7, y = R + .10 + Math.abs(Math.sin(t * 6.2 + seed)) * .26 * grown + blow * 1.6, spin = at / .5 + seed;
      const spot = (i, x) => { const w = spin + i / n * Math.PI * 2; return [lane + x, y + Math.sin(w) * R, at + Math.cos(w) * R]; };
      for (let i = 0; i < n; i++) {
        const color = i % 2 ? INDIGO : PALE;
        solid(spot(i, -.80), spot(i, .80), .092, color, fade, 0, .7);
        for (const x of [-.80, .80]) solid(spot(i, x), spot(i + 1, x), .062, INDIGO, fade, 0, 0);
      }
      world.shade([lane - .72, y - R * .4, at], [lane + .72, y - R * .4, at], R * .85, fade);
    }
    if (kind === 'wave') {   // a line of the road that lifts and runs from side to side
      const n = 14, line = (i, k, low) => { const x = -3.6 + 7.2 * i / n; return [x, low + (.36 + .17 * Math.sin(x * 1.75 + t * 5.6 + seed)) * k * grown * (1 - blow), z + Math.sin(x * 1.1 + t * 3 + seed) * .10]; };
      for (let i = 0; i < n; i++) { solid(line(i, 1, .10), line(i + 1, 1, .10), .105, i % 2 ? INDIGO : PALE.map((v, c) => mix(v, INDIGO[c], .55)), fade, 0, 0); solid(line(i, .34, .05), line(i + 1, .34, .05), .055, INDIGO, fade, 0, 0); }
      for (let i = 0; i < n; i += 2) world.shade(line(i, 1, .10), line(i + 2, 1, .10), .10, fade);
      for (const i of [0, n]) solid([line(i, 1, 0)[0], .06, z], line(i, 1, .10), .075, INDIGO, fade);
    }
  }
  const puff = (x, z) => { puffs.push({ x, z, t: G.time, way: G.way }); };
  function leap() { if (mark.y > .03) return false; mark.vy = 8.7; mark.y = .031; puff(mark.x, mark.z); return true; }
  function stumble() { puff(mark.x, mark.z + .4); mark.line.forEach((line, i) => { line.fly = [(Math.random() - .5) * 13, 2.5 + Math.random() * 5, -3 - Math.random() * 5]; }); }
  function drawPosts(view, stroke) {
    if (!G.q || ['menu', 'end', 'ready', 'paused'].includes(G.state)) return;
    const z = G.gate, at = z + world.DEPTH; if (at < 2) return;
    for (const gate of gates) {
      const is = gate.button.dataset.is, mine = G.moved && gate.lane === G.lane, color = is === 'right' ? GREEN : is === 'wrong' ? ROSE : mine ? SILVER : [.52, .58, .88];
      const put = sx => (sx - view.cx) * at / view.f + view.camX, top = view.cam - (gate.y + size.gate / 2 * gate.grow - 2 - view.hy) * at / view.f, half = (size.lane * .985 - 7) / 2 * gate.grow - 13, alpha = gate.seen * gate.other * (mine || is ? .95 : .7);
      const l = put(gate.x - half), r = put(gate.x + half);
      world.shade([l, top + .2, z], [r, top + .2, z], .22, .55 * gate.seen * gate.other);
      for (const x of [l, r]) for (let s = 0; s < 5; s++) stroke([x, .03 + (top - .03) * s / 5, z], [x, .03 + (top - .03) * (s + 1) / 5, z], .017 + s * .004, color, alpha * [.22, .5, .75, .92, 1][s]);   // thinner and fainter towards the road
    }
  }

  return {
    gate: { far: 3.5, hold: 1.3, pass: .12, leave: 14 }, empty: 'نزلت الخطوط الخمسة',
    pace: (state, t, k) => ({ menu: 5, end: 4, ready: 13, ask: 9.5 * k, dash: 23 * k, right: t < .42 ? (G.streak % 3 ? 29 : 36) : 15.5 * k, run: 15.5 * k, wrong: .45, leave: 8, paused: 0 })[state],
    // where the feet and the crest stand on the screen, and how wide a lane is there
    aim({ playing, wide, W, H, field, lane, lift, tall, top }) {
      if (playing) return { lane, foot: lift + tall * (H < 480 ? .90 : .815), crest: lift + tall * (H < 480 ? .5 : .355), cx: W / 2 };
      if (wide) return { lane: Math.min(260, H * .27), foot: H * .74, crest: H * .40, cx: W * .33 };
      const foot = Math.max(top - 34, 90);
      return { lane: Math.min(field / 3 * 1.2, foot * .42), foot, crest: Math.max(foot * .50, foot - 190), cx: W / 2 };
    },
    look: view => world.look(view), gateHeight: z => world.ok ? world.project(0, 2.72, z).y : null, paint: (dt, now) => { if (world.ok) paint(dt, now); },
    alive, lose: loseLine, bring: bringLine, full: fullMark, cheer: () => { mark.glow = 1; }, leap, stumble, stand: () => ({ x: mark.x, y: mark.y }), mark
  };
};

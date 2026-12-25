/* STEP identity: everything is made of lines of text, like the mark.
   One WebGL sheet of written lines lives behind every screen and turns as the student moves. */
(() => {
  const html = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- glyphs: one per skill, drawn only with rounded lines ---------- */
  const line = (x, y, w, h = 7, c = '') => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}"/>`;
  const glyph = {
    reading: line(4, 7, 40) + line(18, 20, 26) + line(4, 20, 9) + line(4, 33, 32),
    listening: line(4, 18, 6, 12) + line(13, 10, 6, 28) + line(22, 3, 6, 42) + line(31, 12, 6, 24) + line(40, 19, 6, 10),
    grammar: line(4, 6, 40) + line(4, 21, 11) + line(20, 17, 24, 15) + line(4, 36, 24),
    plan: line(4, 9, 7) + line(16, 9, 28) + line(4, 21, 7) + line(16, 21, 20) + line(4, 33, 7) + line(16, 33, 25),
    mock: line(4, 9, 40) + line(4, 21, 24) + '<path class="tick" d="M25 35l6 6 13-14"/>'
  };
  const icon = k => `<svg class="glyph" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${glyph[k]}</svg>`;

  /* ---------- welcome: the journey is the mark itself ---------- */
  document.querySelectorAll('.welcome-journey li').forEach((li, i) => li.insertAdjacentHTML('afterbegin', icon(['plan', 'reading', 'mock'][i])));

  const seq = (rows) => { let n = 0; return rows.map(([y, ...ws]) => { let x = 290; return ws.map(w => { x -= w + 10; return `<rect style="--n:${n++}" x="${x + 10}" y="${y}" width="${w}" height="12" rx="6"/>`; }).join(''); }).join(''); };
  const scenes = {
    Reading: seq([[14, 70, 44, 96, 40], [40, 38, 104, 60, 48], [66, 88, 52, 40, 70], [92, 56, 90, 34]]),
    Listening: Array.from({ length: 21 }, (_, i) => { const h = 22 + 68 * Math.abs(Math.sin(i * .62) * Math.cos(i * .23 + .4)); return `<rect style="--n:${i}" x="${8 + i * 13.900}" y="${59 - h / 2}" width="7.500" height="${h.toFixed(1)}" rx="3.750"/>`; }).join(''),
    Grammar: '<rect x="8" y="53" width="78" height="12" rx="6"/><rect x="190" y="53" width="102" height="12" rx="6"/><rect class="slot" x="98" y="42" width="80" height="34" rx="17"/><rect class="word" x="106" y="51" width="64" height="16" rx="8"/><rect class="pick" x="22" y="100" width="54" height="10" rx="5"/><rect class="pick" x="123" y="100" width="54" height="10" rx="5"/><rect class="pick" x="224" y="100" width="54" height="10" rx="5"/>'
  };
  document.querySelectorAll('.track-list > div').forEach(d => {
    const key = $('dd[lang]', d)?.textContent.trim();
    if (scenes[key]) d.insertAdjacentHTML('beforeend', `<dd class="scene scene-${key.toLowerCase()}" aria-hidden="true"><svg viewBox="0 0 300 118" focusable="false">${scenes[key]}</svg></dd>`);
  });
  const seen = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('on', e.isIntersecting)));
  document.querySelectorAll('.scene').forEach(s => seen.observe(s));

  /* ---------- home: progress is a paragraph being read ---------- */
  const bar = $('#overallProgressBar');
  if (bar) {
    const rows = [[9, 14, 7, 18, 11, 16, 8], [15, 8, 19, 10, 7, 14, 12], [7, 17, 12, 9, 16, 11]];
    const total = rows.flat().reduce((a, b) => a + b, 0);
    let at = 0;
    const box = document.createElement('div');
    box.className = 'read-lines'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = rows.map(r => `<div>${r.map(w => { const a = at / total; at += w; return `<i style="flex:${w}"><b data-a="${a}" data-b="${at / total}"></b></i>`; }).join('')}</div>`).join('');
    bar.parentElement.after(box);
    bar.parentElement.classList.add('read-source');
    const words = [...box.querySelectorAll('b')];
    const fill = () => {
      const p = (parseFloat(bar.style.width) || 0) / 100;
      words.forEach((b, i) => { b.style.transitionDelay = i * 32 + 'ms'; b.style.transform = `translateX(${101 * (1 - Math.max(0, Math.min(1, (p - b.dataset.a) / (b.dataset.b - b.dataset.a))))}%)`; });
    };
    new MutationObserver(fill).observe(bar, { attributes: true, attributeFilter: ['style'] });
    fill();
  }

  /* Give each of today's tasks the glyph of its skill. */
  const tasks = $('#todayTasksList');
  const kind = t => /Reading|الريدنق|القراءة/.test(t) ? 'reading' : /Listening|الاستماع/.test(t) ? 'listening' : /Grammar|القرامر/.test(t) ? 'grammar' : 'plan';
  const dress = () => tasks.querySelectorAll(':scope > [data-completed-lesson]').forEach(row => {
    if (!$(':scope > .glyph-tile', row)) row.insertAdjacentHTML('afterbegin', `<span class="glyph-tile">${icon(kind($('.accent-badge', row)?.textContent || ''))}</span>`);
  });
  if (tasks) { new MutationObserver(dress).observe(tasks, { childList: true }); dress(); }

  /* ---------- the sheet ---------- */
  const canvas = document.createElement('canvas');
  canvas.id = 'lineSheet'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return; }

  const VS = `#version 300 es
  in vec2 p; uniform float t, amp; uniform mat4 M; uniform vec2 S;
  out vec2 uv; out vec3 nn; out vec3 wp;
  float H(vec2 q){return amp*(.46*sin(q.x*.95+t*.21+q.y*.5)+.2*sin(q.x*1.9-t*.16+q.y*1.25+1.3)+.085*sin(q.x*3.3+t*.26-q.y*2.));}
  void main(){
    vec2 q=(p-.5)*S; float e=.02, h=H(q);
    nn=normalize(vec3((h-H(q+vec2(e,0)))/e,(h-H(q+vec2(0,e)))/e,1.));
    wp=vec3(q.x,q.y+.22*amp*sin(q.x*.8+t*.13),h); uv=p;
    gl_Position=M*vec4(wp,1.);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 uv; in vec3 nn; in vec3 wp; out vec4 o;
  uniform float t, k; uniform vec2 S, R, L; uniform vec4 V;
  uniform vec3 cBg, cLo, cHi, lLo, lHi;
  float h1(float n){return fract(sin(n*127.1)*43758.5453);}
  float h2(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5453);}
  void main(){
    const float ROWS=60.;
    float row=uv.y*ROWS, ri=floor(row), rh=S.y/ROWS;
    float C=13.+h1(ri)*8., cw=S.x/C, x=uv.x*C+h1(ri+9.)*5., ci=floor(x);
    float a=.05+.1*h2(vec2(ci,ri)), b=.6+.34*h2(vec2(ri,ci+3.));
    float r=.215*rh, hl=(b-a)*.5*cw;
    vec2 q=vec2((x-ci-(a+b)*.5)*cw,(row-ri-.5)*rh);
    float d=length(vec2(max(abs(q.x)-(hl-r),0.),q.y))-r;
    float aa=max(length(fwidth(uv*S)),1e-4)*.75;
    float word=smoothstep(aa,-aa,d)*step(.07,h2(vec2(ci+5.,ri)))*clamp(r*2.6/aa,0.,1.);
    vec3 n=normalize(nn), l=normalize(vec3(L.x-.35,L.y+.45,.8));
    float df=dot(n,l)*.5+.5; df*=df;
    float sp=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),14.);
    float g=(1.-uv.x)*1.7+(1.-uv.y)*.45;
    float read=exp(-pow((g-mod(t*.115,3.)+.4)/.2,2.));
    vec3 c=mix(cLo,cHi,df*.9)+lHi*sp*.07;
    c=mix(c,mix(lLo,lHi,clamp(df*.75+sp*.7+read*.75,0.,1.)),word*(.3+.48*df+.4*read));
    float ed=smoothstep(0.,.1,uv.x)*smoothstep(1.,.9,uv.x)*smoothstep(0.,.16,uv.y)*smoothstep(1.,.84,uv.y);
    vec2 s=(gl_FragCoord.xy/R-V.xy)/V.zw;
    float vis=smoothstep(1.,.25,length(s))*ed*k;
    o=vec4(mix(cBg,c,vis)+(h2(gl_FragCoord.xy)-.5)/170.,1.);
  }`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('line sheet', gl.getProgramInfoLog(prog)); canvas.remove(); return; }
  gl.useProgram(prog);
  const U = Object.fromEntries(['t', 'amp', 'M', 'S', 'k', 'R', 'L', 'V', 'cBg', 'cLo', 'cHi', 'lLo', 'lHi'].map(n => [n, gl.getUniformLocation(prog, n)]));
  const NX = 150, NY = 60, pts = new Float32Array((NX + 1) * (NY + 1) * 2), idx = new Uint16Array(NX * NY * 6);
  for (let j = 0, i = 0; j <= NY; j++) for (let x = 0; x <= NX; x++) { pts[i++] = x / NX; pts[i++] = j / NY; }
  for (let j = 0, i = 0; j < NY; j++) for (let x = 0; x < NX; x++) { const a = j * (NX + 1) + x, b = a + NX + 1; idx.set([a, a + 1, b, a + 1, b + 1, b], i); i += 6; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST); gl.uniform2f(U.S, 11, 5.4);

  /* rx ry rz | x y z | amp strength speed | visible ellipse: cx cy rx ry */
  const wide = {
    loading:   [-1.1, 0, -.1, 0, -1.1, -.4, 1, .7, .9, .5, .04, .85, .4],
    welcome:   [-.86, .1, .2, -.7, -.1, 0, 1.1, 1, 1, .27, .5, .7, .82],
    auth:      [-1.02, 0, -.14, 0, .1, 0, 1.15, .85, .8, .5, .5, .9, .9],
    dashboard: [-1.0, .06, .12, -.5, 1.2, 0, .95, .95, .8, .34, .98, .8, .6],
    plan:      [-1.12, -.05, -.1, .3, 1.3, 0, .9, .8, .7, .4, 1, .85, .55],
    hassani:   [-1.04, .1, .2, -.2, 1.3, -.4, .9, .72, .7, .32, 1, .8, .5],
    mocks:     [-1.2, 0, .05, 0, 1.25, .3, 1.1, .8, .7, .5, 1, .9, .55],
    mistakes:  [-.98, -.1, -.22, .2, 1.3, 0, .9, .8, .7, .35, 1, .85, .55],
    quiz:      [-1.15, 0, .08, 0, 1.5, 0, .7, .3, .35, .5, 1.08, 1, .5]
  };
  const phone = {
    loading: [-1.05, 0, -.16, 0, -1.2, -1.2, 1, .7, .9, .5, .06, 1.2, .36],
    welcome: [-.95, .1, .3, .2, -.8, -1.4, 1, .9, .9, .5, .22, 1.2, .5],
    auth: [-1, 0, -.2, 0, .3, -.5, 1, .7, .8, .5, .6, 1.3, .8],
    dashboard: [-1, .06, .26, 0, 1.75, -1.4, .9, .8, .8, .4, 1, 1.3, .4],
    quiz: [-1.1, 0, .15, 0, 1.6, -.4, .6, .28, .35, .5, 1.05, 1.2, .36]
  };
  const screenName = () => {
    if (document.body.classList.contains('quiz-running')) return 'quiz';
    if (!$('#platformLoading')?.hidden) return 'loading';
    const ob = $('#onboardingScreen');
    if (ob && !ob.classList.contains('hidden')) return $('#welcomeStep')?.classList.contains('hidden') ? 'auth' : 'welcome';
    return $('.nav-item-active')?.dataset.nav || 'dashboard';
  };
  const poseFor = name => (innerWidth < 760 ? phone[name] || phone.dashboard : wide[name] || wide.plan);

  const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
  const rgb = v => { probe.style.color = `var(${v})`; const m = getComputedStyle(probe).color; const n = m.match(/[\d.]+/g).map(Number); return m.startsWith('color') ? n.slice(0, 3) : n.slice(0, 3).map(c => c / 255); };
  let themeKey = '';
  const paint = () => {
    const key = html.className + html.style.getPropertyValue('--wave-bright') + html.hasAttribute('data-identity');
    if (key === themeKey) return false;
    themeKey = key;
    canvas.hidden = html.hasAttribute('data-identity');
    html.classList.toggle('look', !canvas.hidden);
    for (const [u, v] of [['cBg', '--bg0'], ['cLo', '--sheet-lo'], ['cHi', '--sheet-hi'], ['lLo', '--line-lo'], ['lHi', '--line-hi']]) gl.uniform3fv(U[u], rgb(v));
    return true;
  };

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) o[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i]; return o; };
  const rot = (ax, v) => { const c = Math.cos(v), s = Math.sin(v); return ax === 0 ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : ax === 1 ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  let quality = innerWidth < 760 ? 1.25 : 1.5, W = 0, Hh = 0;
  const resize = () => {
    const d = Math.min(devicePixelRatio || 1, quality);
    const w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
    // Phone address bars change the height while scrolling; ignore those small jumps.
    if (w === W && Math.abs(h - Hh) < 130 * d) return false;
    W = canvas.width = w; Hh = canvas.height = h; gl.viewport(0, 0, w, h); return true;
  };

  let name = screenName(), pose = [...poseFor(name)], time = 24, last = 0, tick = 0, slow = 0, frozen = false;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  if (fine.matches) addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; }, { passive: true });

  const render = () => {
    const [rx, ry, rz, x, y, z, amp, k, , cx, cy, vx, vy] = pose;
    const f = 1 / Math.tan(.36), as = W / Hh;
    const P = [f / as, 0, 0, 0, 0, f, 0, 0, 0, 0, -1.02, -1, 0, 0, -.202, 0];
    const T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z - 6.4, 1];
    const M = mul(P, mul(T, mul(rot(0, rx + ptr.y * .07), mul(rot(1, ry + ptr.x * .09), rot(2, rz)))));
    gl.uniformMatrix4fv(U.M, false, M); gl.uniform1f(U.t, time); gl.uniform1f(U.amp, amp);
    const scrolled = name === 'welcome' ? Math.min(1, scrollY / innerHeight) * .75 : Math.min(1, scrollY / 500) * .5;
    gl.uniform1f(U.k, k * (1 - scrolled)); gl.uniform2f(U.R, W, Hh); gl.uniform2f(U.L, ptr.x * .9, -ptr.y * .9); gl.uniform4f(U.V, cx, cy, vx, vy);
    const bg = render.bg || [0, 0, 0]; gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  };
  const hero = $('.welcome-journey');
  const frame = now => {
    requestAnimationFrame(frame);
    if (document.hidden) { last = 0; return; }
    const raw = last ? now - last : 16, dt = Math.min(raw, 60) / 1000;
    if (last && raw < (innerWidth < 760 ? 30 : 14)) return;   // 60 a second is plenty; phones get half
    last = now;
    let dirty = resize();
    if (tick++ % 8 === 0) {
      const next = screenName();
      if (next !== name) { name = next; dirty = true; }
      if (paint()) { render.bg = rgb('--bg0'); dirty = true; }
    }
    if (canvas.hidden) return;
    const goal = poseFor(name);
    if (still.matches || frozen) { if (dirty || scrollY !== render.y) { pose = [...goal]; render.y = scrollY; render(); } return; }
    // Weak devices step down in sharpness, then rest on a still sheet.
    if (tick > 60) { slow = raw > 55 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45) { slow = 0; if (quality > .8) { quality = .75; W = 0; } else frozen = true; } }
    const e = 1 - Math.exp(-dt * 2.3), pe = 1 - Math.exp(-dt * 3);
    pose = pose.map((v, i) => v + (goal[i] - v) * e);
    ptr.x += (ptr.tx - ptr.x) * pe; ptr.y += (ptr.ty - ptr.y) * pe;
    time += dt * pose[8];
    if (hero && name === 'welcome') { hero.style.setProperty('--px', ptr.x.toFixed(3)); hero.style.setProperty('--py', ptr.y.toFixed(3)); }
    render();
  };
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  requestAnimationFrame(frame);
})();

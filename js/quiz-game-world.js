/* The world of the game: the hills of short lines that stand behind the site, a road of three lanes through them, and the mark that runs on it.
   Everything drawn is one of three things: the ground, the lines lying on it, and strokes with round ends (the mark, the gates, the lanes).
   x is to the right, y up, z away from the student; the runner stands at z = 0. The camera looks straight ahead and only its lens is shifted,
   so what stands upright stays upright and words over the road never lean. */
// With `front` it is a clear sheet of the same world that lies over the page: only strokes are drawn on it, and the ground is there to hide what is behind it.
window.createGameWorld = function createGameWorld(canvas, front = false) {
  const gl = canvas.getContext('webgl2', { antialias: !front, alpha: front, powerPreference: 'high-performance' });
  const DEPTH = 16, ROLL = .0042, COLS = 72, ROWS = 90, DX = 1.35, DZ = .95, BACK = 14.5, SHADES = 36;   // ROLL lets the road go down behind its own crest
  const view = { w: 1, h: 1, d: 1, f: 600, cx: 0, hy: 0, cam: 8, camX: 0 };
  const project = (x, y, z) => {
    const far = Math.max(z, 0), at = z + DEPTH;
    return { x: view.cx + view.f * (x - view.camX) / at, y: view.hy + view.f * (view.cam - y + ROLL * far * far) / at, k: view.f / at };
  };
  // The lens and the height of the camera follow from where the runner's feet and the crest of the road should stand on the screen.
  const crestDrop = (cam, f) => { const at = Math.sqrt(DEPTH * DEPTH + cam / ROLL), z = at - DEPTH; return f * (cam + ROLL * z * z) / at; };
  const crest = z => z > Math.sqrt(DEPTH * DEPTH + view.cam / ROLL) - DEPTH ? view.hy + crestDrop(view.cam, view.f) : null;   // the line of the crest on the screen, for what stands behind it
  function look({ w, h, d, lane, foot, crest, cx }) {
    const f = lane * DEPTH / 2.1;
    let low = 2, high = 60;
    for (let i = 0; i < 26; i++) { const mid = (low + high) / 2; if (f * mid / DEPTH - crestDrop(mid, f) < foot - crest) low = mid; else high = mid; }
    Object.assign(view, { w, h, d, f, cx, cam: low, hy: foot - f * low / DEPTH });
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  }
  if (!gl) return { ok: false, view, project, crest, look, draw() {} };

  const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uLens;   // f, cx, hy, camera height
uniform vec4 uView;   // width, height, camera x, pixels per css pixel
uniform vec4 uRoad;   // way gone, bend, time, first row
const float DEPTH=${DEPTH}.0, ROLL=${ROLL};
vec3 lay(vec3 p){float z=max(p.z,0.);return vec3(p.x+uRoad.y*z*z,p.y-ROLL*z*z,p.z);}
vec4 onScreen(vec3 p){p=lay(p);float at=max(p.z+DEPTH,.4);
  vec2 s=vec2(uLens.y+uLens.x*(p.x-uView.z)/at,uLens.z+uLens.x*(uLens.w-p.y)/at);
  const float n=.4,f=140.;return vec4(s,at,(f+n)/(f-n)-2.*f*n/((f-n)*at));}
vec2 clip(vec2 s){return vec2(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.);}
float hill(vec2 p){float a=abs(p.x),side=smoothstep(4.1,12.5,a);
  float n=sin(p.x*.31+p.y*.15)*1.25+sin(p.y*.21-p.x*.17+1.7)+sin(p.x*.58+p.y*.08)*.55+sin(p.y*.43+p.x*.09)*.25;
  return side*(1.15+n+a*.085);}
`;
  const SKY = `uniform float uSide;vec3 sky(float y,float x){float t=clamp(y/max(uSky,1.),0.,1.);
  vec3 c=mix(vec3(.026,.031,.066),vec3(.094,.114,.27),pow(t,2.4));return mix(c,vec3(.035,.042,.09),smoothstep(.25,1.05,abs(x))*.75*uSide);}
`;
  const make = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return { p, u };
  };

  const back = front ? null : make(`#version 300 es
in vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a,.9999,1.);}`, `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform float uSky,uH;${SKY}
void main(){o=vec4(sky((1.-(v.y*.5+.5))*uH,v.x),1.);}`);

  const ground = make(COMMON + `in vec2 a;out vec3 vP;out float vL;out float vX;
void main(){float zw=(uRoad.w+a.y)*${DZ};float h=hill(vec2(a.x,zw)),n=hill(vec2(a.x,zw+1.));
  vec3 p=vec3(a.x,h,zw-uRoad.x);vP=p;vL=clamp(.24+(n-h)*.42+h*.075,0.,1.);
  vec4 s=onScreen(p);vec2 c=clip(s.xy);vX=c.x;gl_Position=vec4(c*s.z,s.w*s.z,s.z);}`, front ? `#version 300 es
precision lowp float;out vec4 o;void main(){o=vec4(0.);}` : `#version 300 es
precision highp float;in vec3 vP;in float vL;in float vX;out vec4 o;
uniform float uSky;uniform vec4 uRun;uniform vec4 uLit[3];uniform vec4 uA[${SHADES}];uniform vec4 uB[${SHADES}];uniform int uShades;${SKY}
// Every bar throws its own shadow, to the right and ahead: sharp where it touches the road, soft and pale when it is in the air.
float shaded(vec2 p){float s=1.;for(int i=0;i<uShades;i++){vec4 a=uA[i],b=uB[i];vec2 A=a.xz+a.y*vec2(.37,.72),k=b.xz+b.y*vec2(.37,.72)-A,q=p-A;
  float t=clamp(dot(q,k)/max(dot(k,k),1e-4),0.,1.),h=mix(a.y,b.y,t),soft=.06+.17*h;s*=1.-b.w*.80/(1.+h*.42)*(1.-smoothstep(-soft*.6,soft,length(q-k*t)-a.w));}return s;}
void main(){
  vec3 c=mix(vec3(.040,.048,.112),vec3(.150,.178,.415),vL);
  float road=1.-smoothstep(3.80,4.40,abs(vP.x));
  c=mix(c,vec3(.066,.079,.182),road*.85);
  for(int i=0;i<3;i++){float w=1.-smoothstep(.80,1.03,abs(vP.x-(float(i)-1.)*2.1));float l=smoothstep(-6.,1.,vP.z)*(1.-smoothstep(3.,24.,vP.z));c+=uLit[i].rgb*uLit[i].a*w*l;}
  vec2 g=vec2(vP.x-uRun.x,vP.z-uRun.y);c*=1.-uRun.z*exp(-(g.x*g.x*1.5+g.y*g.y*5.));if(abs(vP.x)<6.)c*=shaded(vP.xz);
  c=mix(c,vec3(.035,.042,.09),smoothstep(.35,1.1,abs(vX))*.7*uSide*(1.-road));
  o=vec4(mix(c,sky(uSky,vX),smoothstep(14.,58.,vP.z)*.92),1.);}`);

  // A stroke is a flat piece of the screen with round ends; a lit one is shaded as a round bar.
  const STROKE = `vec2 a=A.xy,b=B.xy,d=b-a;float l=length(d);vec2 u=l>.001?d/l:vec2(1.,0.),n=vec2(-u.y,u.x);
  float ra=max(r*uLens.x/A.z,.0),rb=max(r*uLens.x/B.z,.0),R=max(ra,rb)+1.5;
  bool end=c.x>0.;vec2 s=(end?b:a)+u*c.x*R+n*c.y*R;
  vQ=vec2(end?l+R:-R,c.y*R);vS=vec3(l,ra,rb);vU=u;vec2 k=clip(s);gl_Position=vec4(k,(end?B.w:A.w)-bias,1.);`;
  const lines = front ? null : make(COMMON + `uniform float uSide;in vec2 c;out vec2 vQ;out vec3 vS;out vec2 vU;out vec4 vC;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){float col=float(gl_InstanceID%${COLS})-${COLS / 2}.,row=uRoad.w+float(gl_InstanceID/${COLS});
  float h1=hash(vec2(col+60.,mod(row,997.))),h2=hash(vec2(col+190.,mod(row,991.)+7.));
  float zw=(row+(h1-.5)*.16)*${DZ},x=(col+.5*mod(row,2.)+(h2-.5)*.28)*${DX},w=mix(.26,.60,h1)*${DX},r=.028;
  float ha=hill(vec2(x,zw)),hn=hill(vec2(x,zw+1.));
  vec4 A=onScreen(vec3(x-w,hill(vec2(x-w,zw))+.05,zw-uRoad.x)),B=onScreen(vec3(x+w,hill(vec2(x+w,zw))+.05,zw-uRoad.x));
  float bias=.0006,z=zw-uRoad.x,br=clamp(.24+(hn-ha)*.66+ha*.125,0.,1.)*mix(.75,1.,h2);
  ${STROKE}
  float nx=abs(clip(A.xy).x);
  vC=vec4(mix(vec3(.205,.240,.470),vec3(.735,.770,.985),br*br*(3.-2.*br)),
    (.30+.70*br)*(1.-smoothstep(20.,60.,z))*smoothstep(-8.5,-4.,z)*smoothstep(4.2,5.6,abs(x)-w*.5)*(1.-smoothstep(.45,1.25,nx)*.72*uSide));
  if(vC.a<.012)gl_Position=vec4(2.,2.,2.,1.);}`, `#version 300 es
precision highp float;in vec2 vQ;in vec3 vS;in vec2 vU;in vec4 vC;out vec4 o;
void main(){float t=clamp(vQ.x,0.,vS.x),r=mix(vS.y,vS.z,vS.x>0.?t/vS.x:0.),e=max(r,.45);
  float a=clamp(e-length(vQ-vec2(t,0.))+.5,0.,1.)*min(1.,r/.45);o=vec4(vC.rgb,vC.a*a);if(o.a<.004)discard;}`);

  const strokes = make(COMMON + `in vec2 c;in vec4 p0;in vec4 p1;in vec4 col;out vec2 vQ;out vec3 vS;out vec2 vU;out vec4 vC;out float vLit;
void main(){float r=p0.w,bias=p1.w>.5?.004:p1.w<-.5?.5:.0012;vec4 A=onScreen(p0.xyz),B=onScreen(p1.xyz);${STROKE}vC=col;vLit=p1.w;}`, `#version 300 es
precision highp float;in vec2 vQ;in vec3 vS;in vec2 vU;in vec4 vC;in float vLit;out vec4 o;
void main(){float t=clamp(vQ.x,0.,vS.x),r=mix(vS.y,vS.z,vS.x>0.?t/vS.x:0.);vec2 q=vQ-vec2(t,0.);float e=max(r,.5),a=clamp(e-length(q)+.5,0.,1.)*min(1.,r/.5);
  vec3 c=vC.rgb;
  if(vLit>.5){vec2 m=(vU*q.x+vec2(-vU.y,vU.x)*q.y)/max(r,.5);m.y=-m.y;float z=sqrt(max(0.,1.-dot(m,m)));vec3 n=vec3(m,z);
    float d=max(0.,dot(n,normalize(vec3(-.32,.86,.62)))),rim=pow(1.-z,2.6),s=pow(max(0.,dot(n,normalize(vec3(-.22,.62,.90)))),26.);
    c=c*(.34+.72*d)+vec3(.15,.18,.42)*rim*.55+vec3(1.)*s*.11;}
  o=vec4(c,vC.a*a);if(o.a<.004)discard;}`);

  const buffer = (data, use = gl.STATIC_DRAW, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, use); return b; };
  const corners = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const vao = fill => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fill(); gl.bindVertexArray(null); return v; };
  const place = (prog, name, size, stride = 0, offset = 0, each = 0) => { const at = gl.getAttribLocation(prog.p, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset); if (each) gl.vertexAttribDivisor(at, each); };
  const cornerBuffer = buffer(corners);
  const backVao = front ? null : vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer); place(back, 'a', 2); });
  // The ground is close-meshed near the road and wide towards the sides.
  const xs = []; for (let i = 0; i <= 60; i++) { const t = i / 30 - 1; xs.push(Math.sign(t) * (Math.abs(t) * 14 + 36 * Math.abs(t) ** 3)); }
  const mesh = [], index = [];
  for (let j = 0; j <= ROWS; j++) for (const x of xs) mesh.push(x, j);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < xs.length - 1; i++) { const n = j * xs.length + i, m = n + xs.length; index.push(n, n + 1, m, n + 1, m + 1, m); }
  const groundVao = vao(() => { buffer(new Float32Array(mesh)); place(ground, 'a', 2); buffer(new Uint16Array(index), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER); });
  const lineVao = front ? null : vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer); place(lines, 'c', 2); });
  const MOST = 900, list = new Float32Array(MOST * 12);
  let listBuffer;
  const strokeVao = vao(() => {
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer); place(strokes, 'c', 2);
    listBuffer = buffer(list.byteLength, gl.DYNAMIC_DRAW);
    place(strokes, 'p0', 4, 48, 0, 1); place(strokes, 'p1', 4, 48, 16, 1); place(strokes, 'col', 4, 48, 32, 1);
  });
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, front ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
  gl.depthFunc(gl.LEQUAL);

  let count = 0;
  // from [x,y,z] to [x,y,z], radius, colour [r,g,b], how much of it is seen, and whether it is a round bar
  const stroke = (a, b, r, c, alpha = 1, lit = 0) => { if (count < MOST && alpha > .004) list.set([a[0], a[1], a[2], r, b[0], b[1], b[2], lit, c[0], c[1], c[2], alpha], 12 * count++); };
  const shadeA = new Float32Array(SHADES * 4), shadeB = new Float32Array(SHADES * 4); let shadows = [];
  // The nearest ones are drawn when there are too many.
  const shade = (a, b, r, k = 1) => { if (k > .01 && a[2] < 40) shadows.push([Math.abs(a[2]), a, b, r, k]); };
  function castShadows() {
    const list = shadows.length > SHADES ? shadows.sort((p, q) => p[0] - q[0]).slice(0, SHADES) : shadows;
    list.forEach(([, a, b, r, k], i) => { shadeA.set([a[0], Math.max(a[1], 0), a[2], r], i * 4); shadeB.set([b[0], Math.max(b[1], 0), b[2], k], i * 4); });
    shadows = [];
    return list.length;
  }
  let lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; canvas.dispatchEvent(new Event('worldlost')); });

  function draw({ way, bend, time, runner, lit }) {
    if (lost) { count = 0; shadows = []; return; }
    const shades = castShadows();
    const { w, h, d } = view, first = Math.floor((way - BACK) / DZ), crest = view.hy + crestDrop(view.cam, view.f);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.depthMask(true); if (front) gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | (front ? gl.COLOR_BUFFER_BIT : 0));
    const set = ({ p, u }) => {
      gl.useProgram(p);
      if (u.uLens) gl.uniform4f(u.uLens, view.f * d, view.cx * d, view.hy * d, view.cam);
      if (u.uView) gl.uniform4f(u.uView, w * d, h * d, view.camX, d);
      if (u.uRoad) gl.uniform4f(u.uRoad, way, bend, time, first);
      if (u.uSky) gl.uniform1f(u.uSky, crest * d);
      if (u.uSide) gl.uniform1f(u.uSide, Math.min(1, Math.max(0, w / h - .5) * 1.4));   // only a wide screen darkens towards its sides
      if (u.uH) gl.uniform1f(u.uH, h * d);
    };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    if (front) gl.colorMask(false, false, false, false); else { set(back); gl.bindVertexArray(backVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.enable(gl.DEPTH_TEST);
    set(ground); if (!front) { gl.uniform4f(ground.u.uRun, runner.x, runner.z, runner.shade, 0); gl.uniform4fv(ground.u.uLit, lit); gl.uniform4fv(ground.u.uA, shadeA); gl.uniform4fv(ground.u.uB, shadeB); gl.uniform1i(ground.u.uShades, shades); }
    gl.bindVertexArray(groundVao); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (front) gl.colorMask(true, true, true, true); else { set(lines); gl.bindVertexArray(lineVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COLS * ROWS); }
    set(strokes); gl.bindVertexArray(strokeVao); gl.bindBuffer(gl.ARRAY_BUFFER, listBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list.subarray(0, count * 12));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.bindVertexArray(null);
    count = 0;
  }
  return { ok: true, view, project, look, stroke, shade, draw, crest, DEPTH, ROLL };
};

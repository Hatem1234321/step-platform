(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wave = document.querySelector('#studyWave');
  const context = wave.getContext('2d');
  let frame = 0;
  let visible = false;

  function drawWave(phase) {
    if (!context || !wave.clientWidth || !wave.clientHeight) return;
    const width = wave.clientWidth, height = wave.clientHeight;
    const density = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * density), h = Math.round(height * density);
    if (wave.width !== w || wave.height !== h) { wave.width = w; wave.height = h; }
    context.setTransform(density,0,0,density,0,0);
    context.clearRect(0,0,width,height);
    const ink = getComputedStyle(wave).color;
    context.strokeStyle = ink;
    context.lineWidth = .95;
    for (let strand = 0; strand < 42; strand++) {
      const depth = strand / 41;
      context.beginPath();
      for (let i = 0; i <= 160; i++) {
        const x = i / 160;
        const arc = 2 * Math.PI * (x * 1.68 + depth * .31);
        const sweep = Math.sin(arc + phase) * (.19 + .1 * depth);
        const curl = Math.sin(arc * 1.42 - depth * 2.6 + phase * .4) * .1;
        const y = height * (.38 + depth * .25 + sweep + curl);
        if (i === 0) context.moveTo(0, y);
        else context.lineTo(x * width, y);
      }
      context.globalAlpha = .22 + .43 * Math.sin(Math.PI * depth);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function settleWave() {
    cancelAnimationFrame(frame);
    if (!visible || !context) return;
    if (reduced.matches) { drawWave(0); return; }
    const start = performance.now();
    function tick(time) {
      const t = Math.min(1, (time - start) / 1350);
      drawWave((1 - t) ** 2 * .95);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(() => drawWave(0)).observe(wave);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    settleWave();
  }).observe(wave);

  reduced.addEventListener('change', settleWave);
})();

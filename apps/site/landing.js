{
  // The seven drummers on the block (docs/characters/ROSTER.md). beat: eight eighth notes, L low, H high, - rest.
  const CAST = [
    { id: 'gallon', name: 'Gallon', style: 'Bucket stack', kit: 'bucket', beat: 'L-H-LLH-' },
    { id: 'bap', name: 'Bap', style: 'Boom-bap snare', kit: 'snare', beat: 'L--HL-H-' },
    { id: 'deuce', name: 'Deuce', style: 'Double bucket', kit: 'double', beat: 'LLH-LLH-' },
    { id: 'casey', name: 'Casey', style: 'Country snare', kit: 'snare', beat: 'L-HHL-HH' },
    { id: 'dot', name: 'Dot', style: 'Jazz snare', kit: 'snare', beat: 'L--H-LH-' },
    { id: 'rudy', name: 'Rudy', style: 'Marching snare', kit: 'marching', beat: 'LHLLHLHH' },
    { id: 'click', name: 'Click', style: 'K-pop practice pad', kit: 'pad', beat: 'H-H-LH-H' },
  ];
  const HAS_VIDEO = new Set(CAST.map((c) => c.id));
  const BPM = 92, STEP = 60 / BPM / 2, BAR = STEP * 8, CYCLE = BAR * 2, WINDOW = 0.13;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), sharp = $('sharp'), soft = $('soft'), ctx = soft.getContext('2d');
  const lens = $('lens'), row = $('cast-row');
  const [theirs, yours] = document.querySelectorAll('.bar');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Phones and short windows get no lens (landing.css): no beat lane to play on and no soft-focus canvas to paint.
  const small = matchMedia('(max-width: 900px), (max-height: 560px)');
  let who = CAST.findIndex((c) => c.id === 'casey'), start = performance.now() / 1000, chosen = false;

  // ---------- Sound: off until the visitor asks for it ----------
  let audio = null; const buffers = {};
  const soundBtn = $('sound');
  async function load(name) {
    if (buffers[name]) return buffers[name];
    const res = await fetch(`audio/${name}.mp3`);
    return (buffers[name] = await audio.decodeAudioData(await res.arrayBuffer()));
  }
  function setSound(on) {
    if (on && !audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio) on ? audio.resume() : audio.suspend();
    soundBtn.setAttribute('aria-pressed', on);
    soundBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
    if (on) for (const k of ['bucket', CAST[who].kit]) for (const p of ['low', 'high']) load(`${k}-${p}`).catch(() => {});
  }
  const soundOn = () => soundBtn.getAttribute('aria-pressed') === 'true';
  soundBtn.addEventListener('click', () => setSound(!soundOn()));
  async function play(name, gain = 1) {
    if (!audio || !soundOn()) return;
    try {
      const src = audio.createBufferSource(), g = audio.createGain();
      src.buffer = await load(name); g.gain.value = gain;
      src.connect(g).connect(audio.destination); src.start();
    } catch {}
  }

  // ---------- The beat lane ----------
  function draw() {
    const beat = CAST[who].beat;
    for (const bar of [theirs, yours]) bar.innerHTML = [...beat].map((n, i) => n === '-' ? `<i style="grid-column:${i + 1}"></i>` : `<span class="note ${n === 'L' ? 'low' : 'high'}" data-i="${i}" style="grid-column:${i + 1}"></span>`).join('');
  }
  const flashes = { low: document.querySelector('.flash.low'), high: document.querySelector('.flash.high') };
  function flash(pad) {
    const f = flashes[pad]; f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
  }
  function glow(pad) { lens.classList.add(`hit-${pad}`); setTimeout(() => lens.classList.remove(`hit-${pad}`), 160); }

  let lastStep = -1, lastCycle = -1;
  function tick(now) {
    const t = now / 1000 - start, cycle = Math.floor(t / CYCLE), inCycle = t % CYCLE;
    const mine = inCycle >= BAR, pos = (inCycle % BAR) / BAR, step = Math.floor(inCycle / STEP);
    if (cycle !== lastCycle) { lastCycle = cycle; theirs.querySelectorAll('.note').forEach((n) => n.classList.remove('lit')); yours.querySelectorAll('.note').forEach((n) => n.classList.remove('got', 'miss')); if (!chosen && cycle > 0 && cycle % 3 === 0) show((who + 1) % CAST.length); }
    theirs.style.setProperty('--p', mine ? 1 : pos); theirs.style.setProperty('--show', mine ? 0 : 1);
    yours.style.setProperty('--p', mine ? pos : 0); yours.style.setProperty('--show', mine ? 1 : 0);
    $('phase').innerHTML = mine ? '<b>Your turn</b>' : `<b>${CAST[who].name}</b> plays`;
    if (step !== lastStep) {
      lastStep = step;
      const i = step % 8, note = CAST[who].beat[i];
      if (!mine && note !== '-') {
        const pad = note === 'L' ? 'low' : 'high';
        theirs.querySelector(`[data-i="${i}"]`)?.classList.add('lit');
        glow(pad); play(`${CAST[who].kit}-${pad}`, .8);
      }
      if (mine && i > 0) { const prev = yours.querySelector(`[data-i="${i - 1}"]:not(.got)`); prev?.classList.add('miss'); }
    }
    requestAnimationFrame(tick);
  }

  // ---------- Your drums ----------
  function hit(pad) {
    flash(pad); play(`bucket-${pad}`);
    if (!audio) setSound(true);
    const t = performance.now() / 1000 - start, inCycle = t % CYCLE;
    if (inCycle < BAR - WINDOW) return;
    const at = (inCycle - BAR) / STEP, i = Math.round(at);
    const note = yours.querySelector(`[data-i="${i}"]`);
    if (note && Math.abs(at - i) * STEP <= WINDOW && note.classList.contains(pad)) note.classList.add('got');
  }
  stage.addEventListener('pointerdown', (e) => {
    if (small.matches) return;
    if (e.target.closest('a, button, dialog, .call, nav')) return;
    if (e.clientY < innerHeight * .45) return;
    hit(e.clientX < innerWidth / 2 ? 'low' : 'high');
  });
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k === 'f' || k === 'arrowleft') hit('low');
    if (k === 'j' || k === 'arrowright') hit('high');
  });

  // ---------- The scene: one video, drawn small into a canvas for the soft focus outside the lens ----------
  let still = null;
  let painting = false;
  function paintSoft() {
    if (small.matches) { painting = false; return; }
    painting = true;
    const src = !sharp.paused && sharp.readyState >= 2 ? sharp : still;
    if (src && (src.complete !== false)) { try { ctx.drawImage(src, 0, 0, soft.width, soft.height); } catch {} }
    if (!reduce || !sharp.paused) requestAnimationFrame(paintSoft); else painting = false;
  }
  small.addEventListener?.('change', () => { if (!small.matches && !painting) requestAnimationFrame(paintSoft); });
  function show(i, byHand, now) {
    if (byHand) chosen = true;
    const c = CAST[i];
    if (!now) stage.classList.add('swap');
    const swap = () => {
      who = i;
      still = new Image(); still.src = `img/pov-${c.id}.jpg`;
      sharp.poster = still.src;
      if (HAS_VIDEO.has(c.id) && !reduce) { sharp.src = `video/pov-${c.id}.mp4`; sharp.play().catch(() => {}); } else { sharp.removeAttribute('src'); sharp.load(); }
      $('name').textContent = c.name; $('style').textContent = c.style; $('cast-name').textContent = c.name;
      row.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-pressed', j === i));
      draw(); if (soundOn()) setSound(true);
      start = performance.now() / 1000; lastStep = -1; lastCycle = -1;
      const done = () => stage.classList.remove('swap');
      still.decode ? still.decode().then(done, done) : (still.onload = done);
    };
    now ? swap() : setTimeout(swap, 420);
  }
  row.innerHTML = CAST.map((c, i) => `<li><button aria-pressed="false" aria-label="${c.name}, ${c.style}"><img src="img/face-${c.id}.jpg" alt=""></button></li>`).join('');
  row.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => show(i, true)));

  // ---------- Dialog ----------
  document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => $(b.dataset.open).showModal()));
  document.querySelector('a[href="#cast"]').addEventListener('click', (e) => { e.preventDefault(); row.querySelector('[aria-pressed=true]').focus(); });

  show(who, false, true);
  requestAnimationFrame(paintSoft);
  requestAnimationFrame(tick);
  // The one entrance, once the first picture is in.
  const go = () => requestAnimationFrame(() => stage.classList.remove('intro'));
  still.decode ? still.decode().then(go, go) : go();
  document.addEventListener('visibilitychange', () => document.hidden ? sharp.pause() : HAS_VIDEO.has(CAST[who].id) && sharp.play().catch(() => {}));
}

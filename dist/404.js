(() => {
  const canvas = document.querySelector('#reefCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const scoreEl = document.querySelector('#score');
  const levelEl = document.querySelector('#levelLabel');
  const levelHint = document.querySelector('#levelHint');
  const statusEl = document.querySelector('#gameStatus');
  const ammoEl = document.querySelector('#ammoCount');
  const ammoDots = [...document.querySelectorAll('#ammoDots i')];
  const soundButton = document.querySelector('#soundButton');
  const resetButton = document.querySelector('#resetButton');
  const levelFlash = document.querySelector('#levelFlash');

  const palette = [
    { body: ['#ffe0a5', '#f78a56', '#bb3a3a'], fin: '#ffe6bf', edge: '#ffb278', glow: '#ffae73' },
    { body: ['#d4fff1', '#54c9ba', '#167e91'], fin: '#c2fff0', edge: '#80f0dc', glow: '#71e9d0' },
    { body: ['#fff1b7', '#e5b94f', '#a85c43'], fin: '#fff0c6', edge: '#f6d37d', glow: '#ffe096' },
    { body: ['#fbd9ef', '#d674aa', '#8b488c'], fin: '#f8d4ef', edge: '#efa5d2', glow: '#ed9fd0' }
  ];
  const pointer = { x: 0, y: 0, visible: false, keyboard: false };
  const bubbles = [];
  const fish = [];
  const particles = [];
  const shots = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let level = 1;
  let score = 0;
  let hitsThisLevel = 0;
  let ammo = 6;
  let reloadingUntil = 0;
  let soundOn = true;
  let audioContext;
  let lastTime = 0;
  let lastStatus = '';
  let swimBounds = { min: 180, max: 420 };

  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const pad = value => String(value).padStart(2, '0');

  function playBounds() {
    const stageBottom = document.querySelector('.stage-copy').getBoundingClientRect().bottom;
    const controlsTop = document.querySelector('.hud-bottom').getBoundingClientRect().top;
    const min = Math.min(height * .68, Math.max(height * .28, stageBottom + 28));
    const max = Math.max(min + 32, Math.min(height * .83, controlsTop - 44));
    return { min, max };
  }

  function resize() {
    const oldWidth = width || window.innerWidth;
    const oldHeight = height || window.innerHeight;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sx = width / oldWidth;
    const sy = height / oldHeight;
    fish.forEach(item => { item.x *= sx; item.y *= sy; });
    bubbles.forEach(item => { item.x *= sx; item.y *= sy; });
    swimBounds = playBounds();
    if (!pointer.visible && !pointer.keyboard) { pointer.x = width / 2; pointer.y = height * .58; }
    if (!bubbles.length) {
      for (let i = 0; i < 38; i++) bubbles.push({ x: rand(0, width), y: rand(0, height), r: rand(1.3, 5), speed: rand(8, 25), sway: rand(8, 26), phase: rand(0, Math.PI * 2) });
    }
  }

  function setStatus(message) {
    if (message === lastStatus) return;
    statusEl.textContent = message;
    lastStatus = message;
    swimBounds = playBounds();
  }

  function updateHud() {
    scoreEl.textContent = pad(score);
    levelEl.textContent = `LEVEL ${pad(level)}`;
    levelHint.textContent = `LEVEL ${pad(level)}`;
    ammoEl.innerHTML = `${pad(ammo)} <i>/ 06</i>`;
    ammoDots.forEach((dot, index) => dot.classList.toggle('spent', index >= ammo));
  }

  function makeFish() {
    const speed = rand(42, 72) * (1 + Math.min(level - 1, 10) * .19);
    return {
      x: rand(45, Math.max(46, width - 45)),
      y: rand(swimBounds.min, swimBounds.max),
      vx: speed * (Math.random() < .5 ? -1 : 1),
      vy: rand(-9, 9),
      scale: rand(.72, 1.08),
      phase: rand(0, Math.PI * 2),
      palette: palette[Math.floor(Math.random() * palette.length)],
      popped: false,
      popAt: 0,
      trail: rand(.6, 1.4)
    };
  }

  function fillShoal(count) {
    while (fish.length < count) fish.push(makeFish());
  }

  function ensureAudio() {
    if (!soundOn) return null;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    if (!audioContext) audioContext = new Audio();
    if (audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  }

  function tone(frequency, duration, volume = .035, type = 'sine') {
    const audio = ensureAudio();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(90, frequency * .66), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function createBubbles(x, y, amount, speed = 58) {
    for (let i = 0; i < amount; i++) {
      const angle = rand(-Math.PI, 0);
      const velocity = rand(speed * .25, speed);
      particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, r: rand(2, 6), life: rand(.45, .95), maxLife: .95, kind: 'bubble' });
    }
  }

  function fire(x, y) {
    const now = performance.now();
    if (now < reloadingUntil || ammo <= 0) return;

    ammo -= 1;
    shots.push({ fromX: width * .5, fromY: height * .83, x, y, start: now, duration: 210 });
    tone(430, .1, .018, 'triangle');

    let target = null;
    let closest = Infinity;
    for (const swimmer of fish) {
      if (swimmer.popped) continue;
      const distance = Math.hypot(swimmer.x - x, swimmer.y - y);
      const hitRadius = 28 * swimmer.scale + 12;
      if (distance <= hitRadius && distance < closest) {
        target = swimmer;
        closest = distance;
      }
    }

    if (target) {
      target.popped = true;
      target.popAt = now + 250;
      createBubbles(target.x, target.y, 12, 68);
      score += 1;
      hitsThisLevel += 1;
      tone(740, .2, .035, 'sine');
      if (hitsThisLevel >= 5) {
        hitsThisLevel = 0;
        level += 1;
        fish.forEach(swimmer => {
          if (!swimmer.popped) {
            swimmer.vx = Math.sign(swimmer.vx) * Math.min(190, Math.abs(swimmer.vx) * 1.16);
            swimmer.vy *= 1.1;
          }
        });
        const count = Math.min(7, 3 + Math.floor((level - 1) / 2));
        fillShoal(count);
        levelFlash.classList.remove('is-visible');
        void levelFlash.offsetWidth;
        levelFlash.classList.add('is-visible');
        setStatus(`Level ${pad(level)}! The fish are quicker. Five more hits to level up.`);
      } else {
        const remaining = 5 - hitsThisLevel;
        setStatus(`Nice catch! ${remaining} more ${remaining === 1 ? 'hit' : 'hits'} to level up.`);
      }
    } else {
      createBubbles(x, y, 5, 38);
      if (ammo > 0) setStatus('A little splash. Aim ahead of a swimming fish and try again.');
    }

    if (ammo === 0) {
      reloadingUntil = now + 1250;
      setStatus('Pouch empty. Refilling your food pellets…');
    }
    updateHud();
  }

  function resetGame() {
    level = 1;
    score = 0;
    hitsThisLevel = 0;
    ammo = 6;
    reloadingUntil = 0;
    fish.length = 0;
    particles.length = 0;
    shots.length = 0;
    fillShoal(3);
    levelFlash.classList.remove('is-visible');
    setStatus('Move to aim. Click to send a food pellet.');
    updateHud();
  }

  function drawBackground(time, dt) {
    const base = ctx.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0, '#076a73');
    base.addColorStop(.33, '#075360');
    base.addColorStop(.72, '#063949');
    base.addColorStop(1, '#052636');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(width * .57, height * .17, 10, width * .57, height * .2, height * .84);
    glow.addColorStop(0, '#a2ffe12b');
    glow.addColorStop(1, '#b5ffef00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 7; i++) {
      const anchor = (i + .5) * width / 7 + Math.sin(time * .00028 + i * 2) * width * .025;
      const spread = width * (.035 + (i % 3) * .012);
      const ray = ctx.createLinearGradient(anchor, 0, anchor + spread, height * .72);
      ray.addColorStop(0, '#d1ffe21b');
      ray.addColorStop(.72, '#a8fff00a');
      ray.addColorStop(1, '#b8fff000');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(anchor - 8, 0);
      ctx.lineTo(anchor + 10, 0);
      ctx.lineTo(anchor + spread + 70, height * .74);
      ctx.lineTo(anchor + spread - 40, height * .74);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const surface = height * .19;
    ctx.beginPath();
    ctx.moveTo(0, surface);
    for (let x = 0; x <= width + 20; x += 20) {
      ctx.lineTo(x, surface + Math.sin(x * .012 + time * .0011) * 3 + Math.sin(x * .006 - time * .0007) * 2);
    }
    ctx.strokeStyle = '#c8ffec3b';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const y = height * (.24 + i * .065) + Math.sin(time * .0007 + i * 1.8) * 5;
      const start = ((i * 173 + time * (.013 + i * .0007)) % (width + 260)) - 130;
      ctx.beginPath();
      ctx.moveTo(start, y);
      ctx.bezierCurveTo(start + 35, y - 5, start + 72, y + 5, start + 128, y);
      ctx.strokeStyle = `rgba(170, 244, 220, ${.035 + (i % 3) * .012})`;
      ctx.lineWidth = 2 + i % 2;
      ctx.stroke();
    }

    const floor = height * .86;
    const sand = ctx.createLinearGradient(0, floor - 20, 0, height);
    sand.addColorStop(0, '#a2745d00');
    sand.addColorStop(.21, '#bf937339');
    sand.addColorStop(1, '#dfb48a64');
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(0, floor);
    ctx.bezierCurveTo(width * .2, floor - 15, width * .32, floor + 13, width * .52, floor - 2);
    ctx.bezierCurveTo(width * .72, floor - 17, width * .84, floor + 15, width, floor - 4);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    drawPlants(time);

    for (const bubble of bubbles) {
      bubble.y -= bubble.speed * dt;
      bubble.x += Math.sin(time * .0007 + bubble.phase) * bubble.sway * dt * .2;
      if (bubble.y < -bubble.r * 2) { bubble.y = height + bubble.r; bubble.x = rand(0, width); }
      ctx.beginPath();
      ctx.ellipse(bubble.x, bubble.y, bubble.r * .8, bubble.r, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#d7fff11a';
      ctx.fill();
      ctx.strokeStyle = '#e4fff04a';
      ctx.lineWidth = .8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bubble.x - bubble.r * .2, bubble.y - bubble.r * .28, Math.max(.7, bubble.r * .16), 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff85';
      ctx.fill();
    }
  }

  function drawPlants(time) {
    const bottom = height * .91;
    const groups = [
      { x: 0, count: 6, color: '#0c625d', max: 80 },
      { x: width * .09, count: 4, color: '#12756b', max: 54 },
      { x: width * .88, count: 5, color: '#0d6b63', max: 75 },
      { x: width, count: 6, color: '#0b5c59', max: 86 }
    ];
    for (const group of groups) {
      for (let i = 0; i < group.count; i++) {
        const x = group.x + (i - (group.count - 1) / 2) * 16;
        const h = group.max * (.48 + ((i * 17) % 40) / 100);
        const bend = Math.sin(time * .001 + i * 1.7 + group.x) * 8;
        ctx.beginPath();
        ctx.moveTo(x, bottom);
        ctx.bezierCurveTo(x - 10, bottom - h * .3, x + bend * .35, bottom - h * .68, x + bend, bottom - h);
        ctx.strokeStyle = group.color;
        ctx.globalAlpha = .68;
        ctx.lineWidth = 4 + i % 3;
        ctx.lineCap = 'round';
        ctx.stroke();
        for (let leaf = 0; leaf < 3; leaf++) {
          const t = .32 + leaf * .19;
          const lx = x + bend * t;
          const ly = bottom - h * t;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.quadraticCurveTo(lx + (leaf % 2 ? -16 : 15), ly - 11, lx + (leaf % 2 ? -23 : 21), ly - 22);
          ctx.strokeStyle = group.color;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // A small coral garden is grown from vector strokes each frame, with no image assets.
    for (const side of [0, 1]) {
      const baseX = side === 0 ? width * .12 : width * .88;
      const direction = side === 0 ? 1 : -1;
      ctx.save();
      ctx.globalAlpha = .66;
      ctx.lineCap = 'round';
      ctx.strokeStyle = side === 0 ? '#d27c65' : '#db9672';
      ctx.lineWidth = 5;
      for (let branch = 0; branch < 4; branch++) {
        const x = baseX + direction * branch * 10;
        const y = bottom + 2;
        const sway = Math.sin(time * .0008 + branch) * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + sway, y - 18, x + direction * 3, y - 35, x + direction * 1, y - 50 - (branch % 2) * 12);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + direction * 2, y - 29);
        ctx.quadraticCurveTo(x + direction * 13, y - 39, x + direction * 14, y - 48);
        ctx.moveTo(x + direction * 1, y - 19);
        ctx.quadraticCurveTo(x - direction * 10, y - 30, x - direction * 11, y - 40);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawFish(swimmer, time) {
    const age = swimmer.popped ? Math.max(0, (swimmer.popAt - performance.now()) / 250) : 1;
    if (age <= 0) return;
    const wag = Math.sin(time * .014 * swimmer.trail + swimmer.phase) * 8;
    ctx.save();
    ctx.translate(swimmer.x, swimmer.y + Math.sin(time * .002 + swimmer.phase) * 2);
    ctx.rotate(Math.sin(time * .0013 + swimmer.phase) * .045);
    ctx.scale(swimmer.vx < 0 ? -1 : 1, 1);
    ctx.scale(swimmer.scale * (swimmer.popped ? .56 + age * .44 : 1), swimmer.scale * (swimmer.popped ? .56 + age * .44 : 1));
    ctx.globalAlpha = swimmer.popped ? age : 1;
    ctx.shadowColor = swimmer.palette.glow;
    ctx.shadowBlur = 18;

    const tail = ctx.createLinearGradient(-55, -15, -12, 14);
    tail.addColorStop(0, swimmer.palette.fin);
    tail.addColorStop(.58, swimmer.palette.edge);
    tail.addColorStop(1, swimmer.palette.body[1]);
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.bezierCurveTo(-27, -5, -39, -20 - wag, -54, -25 - wag);
    ctx.bezierCurveTo(-48, -9, -45, -4, -31, 0);
    ctx.bezierCurveTo(-44, 4, -49, 11, -54, 25 + wag);
    ctx.bezierCurveTo(-36, 20 + wag, -25, 6, -13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `${swimmer.palette.fin}99`;
    ctx.lineWidth = 1.1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.quadraticCurveTo(-33, i * 3 + wag * .3, -51, i * 10);
      ctx.stroke();
    }

    ctx.fillStyle = swimmer.palette.edge;
    ctx.beginPath();
    ctx.moveTo(-7, -8);
    ctx.quadraticCurveTo(3, -19, 17, -10);
    ctx.quadraticCurveTo(11, -6, 0, -5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.quadraticCurveTo(1, 18, 15, 10);
    ctx.quadraticCurveTo(7, 7, 0, 5);
    ctx.closePath();
    ctx.fill();

    const body = ctx.createLinearGradient(0, -12, 6, 12);
    body.addColorStop(0, swimmer.palette.body[0]);
    body.addColorStop(.46, swimmer.palette.body[1]);
    body.addColorStop(1, swimmer.palette.body[2]);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(1, 0, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `${swimmer.palette.fin}9c`;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(1, 0, 23, 11, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha *= .47;
    for (let stripe = -13; stripe <= 15; stripe += 8) {
      ctx.beginPath();
      ctx.moveTo(stripe, -14);
      ctx.quadraticCurveTo(stripe + 5, 0, stripe - 2, 14);
      ctx.strokeStyle = '#fff1ce';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#d5fff0a8';
    ctx.beginPath();
    ctx.ellipse(4, 0, 8, 5 + Math.sin(time * .006 + swimmer.phase) * .8, -.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff1c9';
    ctx.beginPath();
    ctx.arc(15, -3, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#153c40';
    ctx.beginPath();
    ctx.arc(15.7, -3, .9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#133d42a8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(22, 3, 1.4, .1, .9);
    ctx.stroke();
    ctx.restore();
  }

  function drawPelletFeeder() {
    const x = width * .5;
    const y = height * .83;
    ctx.save();
    ctx.globalAlpha = .78;
    ctx.fillStyle = '#032c3580';
    ctx.beginPath();
    ctx.ellipse(x, y + 19, 36, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createLinearGradient(x - 16, y - 14, x + 17, y + 13);
    body.addColorStop(0, '#b9ebd5');
    body.addColorStop(.45, '#75bda7');
    body.addColorStop(1, '#286d6a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 7);
    ctx.quadraticCurveTo(x - 17, y + 9, x, y + 13);
    ctx.quadraticCurveTo(x + 17, y + 9, x + 18, y - 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e5ffebba';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(x, y - 7, 18, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd699';
    ctx.shadowColor = '#ffc778';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(x, y - 10, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const item = particles[i];
      item.life -= dt;
      if (item.life <= 0) { particles.splice(i, 1); continue; }
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.vy -= 5 * dt;
      const opacity = clamp(item.life / item.maxLife, 0, 1);
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.r * (.5 + opacity * .5), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(208, 255, 239, ${opacity * .19})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(228, 255, 245, ${opacity * .8})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawShots(now) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const shot = shots[i];
      const progress = clamp((now - shot.start) / shot.duration, 0, 1);
      if (progress >= 1) { shots.splice(i, 1); continue; }
      const x = shot.fromX + (shot.x - shot.fromX) * progress;
      const y = shot.fromY + (shot.y - shot.fromY) * progress;
      ctx.beginPath();
      ctx.moveTo(shot.fromX + (x - shot.fromX) * .72, shot.fromY + (y - shot.fromY) * .72);
      ctx.lineTo(x, y);
      ctx.strokeStyle = '#ffd59599';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fff0bd';
      ctx.shadowColor = '#ffdc9b';
      ctx.shadowBlur = 13;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function drawAim() {
    if (!pointer.visible) return;
    const x = pointer.x;
    const y = pointer.y;
    ctx.save();
    ctx.strokeStyle = '#fff2d9';
    ctx.fillStyle = '#fff4dc';
    ctx.shadowColor = '#012530a8';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
    const gap = 15;
    const line = 7;
    for (const [x1, y1, x2, y2] of [[x - gap - line, y, x - gap, y], [x + gap, y, x + gap + line, y], [x, y - gap - line, x, y - gap], [x, y + gap, x, y + gap + line]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.restore();
  }

  function frame(now) {
    const dt = Math.min(.034, Math.max(0, (now - (lastTime || now)) / 1000));
    lastTime = now;
    drawBackground(now, dt);

    const bounds = swimBounds;
    for (let i = fish.length - 1; i >= 0; i--) {
      const swimmer = fish[i];
      if (swimmer.popped) {
        if (now >= swimmer.popAt) fish[i] = makeFish();
      } else {
        swimmer.x += swimmer.vx * dt;
        swimmer.y += swimmer.vy * dt + Math.sin(now * .0015 + swimmer.phase) * 4 * dt;
        const margin = 44 * swimmer.scale;
        if (swimmer.x < margin) { swimmer.x = margin; swimmer.vx = Math.abs(swimmer.vx); }
        if (swimmer.x > width - margin) { swimmer.x = width - margin; swimmer.vx = -Math.abs(swimmer.vx); }
        if (swimmer.y < bounds.min || swimmer.y > bounds.max) swimmer.vy *= -1;
        swimmer.vy = clamp(swimmer.vy, -24, 24);
      }
      drawFish(swimmer, now);
    }

    drawPelletFeeder();
    drawParticles(dt);
    drawShots(now);
    drawAim();

    if (reloadingUntil && now >= reloadingUntil) {
      reloadingUntil = 0;
      ammo = 6;
      updateHud();
      setStatus('Fresh pellets! Keep swimming.');
    }
    requestAnimationFrame(frame);
  }

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = clamp(event.clientX - rect.left, 0, width);
    pointer.y = clamp(event.clientY - rect.top, 0, height);
    pointer.visible = true;
    pointer.keyboard = false;
  }

  canvas.addEventListener('pointermove', event => setPointer(event));
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== undefined && event.button !== 0) return;
    setPointer(event);
    fire(pointer.x, pointer.y);
  });
  canvas.addEventListener('pointerleave', () => { pointer.visible = false; });
  canvas.addEventListener('keydown', event => {
    const step = event.shiftKey ? 40 : 22;
    const keys = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (keys[event.key]) {
      event.preventDefault();
      pointer.x = clamp(pointer.x + keys[event.key][0], 0, width);
      pointer.y = clamp(pointer.y + keys[event.key][1], 0, height);
      pointer.visible = true;
      pointer.keyboard = true;
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!pointer.visible) { pointer.x = width / 2; pointer.y = height / 2; pointer.visible = true; }
      fire(pointer.x, pointer.y);
    }
  });

  soundButton.addEventListener('click', () => {
    soundOn = !soundOn;
    soundButton.setAttribute('aria-pressed', String(soundOn));
    soundButton.setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on');
    if (soundOn) tone(580, .12, .025);
  });
  resetButton.addEventListener('click', resetGame);
  window.addEventListener('resize', resize);

  resize();
  resetGame();
  requestAnimationFrame(frame);
})();

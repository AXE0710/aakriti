(() => {
  const canvas = document.querySelector('#cursorFishLayer');
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#ffbc85', '#9ce4c7', '#f1d38f', '#eaa3b4', '#88d9e1', '#fff0ce'];
  const fish = Array.from({ length: 6 }, (_, index) => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    size: .78 + (index % 3) * .14,
    color: colors[index],
    phase: index * 1.7
  }));
  const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, heading: 0, visible: false };
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let frame = 0;
  let lastFrame = 0;
  let hideTimer;

  function resize() {
    width = innerWidth;
    height = innerHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (pointer.visible) draw(performance.now());
  }

  function targets() {
    const directionX = Math.cos(pointer.heading);
    const directionY = Math.sin(pointer.heading);
    const normalX = -directionY;
    const normalY = directionX;
    return fish.map((_, index) => {
      const row = Math.floor(index / 2);
      const side = index % 2 ? 1 : -1;
      const behind = 15 + row * 13;
      const spread = row ? side * (8 + row * 2) : side * 7;
      return {
        x: pointer.x - directionX * behind + normalX * spread,
        y: pointer.y - directionY * behind + normalY * spread
      };
    });
  }

  function showAt(event) {
    const x = event.clientX;
    const y = event.clientY;
    const dx = x - pointer.lastX;
    const dy = y - pointer.lastY;
    const firstMove = !pointer.visible;
    if (!firstMove && Math.hypot(dx, dy) > 1.5) pointer.heading = Math.atan2(dy, dx);
    pointer.x = x;
    pointer.y = y;
    pointer.lastX = x;
    pointer.lastY = y;
    if (firstMove) {
      pointer.heading = 0;
      pointer.visible = true;
      targets().forEach((target, index) => {
        fish[index].x = target.x;
        fish[index].y = target.y;
      });
    }
    clearTimeout(hideTimer);
    if (event.pointerType === 'touch') hideTimer = setTimeout(hide, 2200);
    if (reducedMotion.matches) draw(performance.now());
    else if (!frame) frame = requestAnimationFrame(draw);
  }

  function hide() {
    pointer.visible = false;
    cancelAnimationFrame(frame);
    frame = 0;
    ctx.clearRect(0, 0, width, height);
  }

  function drawFish(swimmer, now) {
    const wag = Math.sin(now * .012 + swimmer.phase) * 1.6;
    ctx.save();
    ctx.translate(swimmer.x, swimmer.y);
    ctx.rotate(swimmer.angle);
    ctx.scale(swimmer.size, swimmer.size);
    ctx.globalAlpha = .82;
    ctx.shadowColor = swimmer.color;
    ctx.shadowBlur = 9;
    ctx.fillStyle = swimmer.color;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-10, -5 - wag, -14, -5 - wag);
    ctx.quadraticCurveTo(-12, -1, -10, 0);
    ctx.quadraticCurveTo(-12, 1, -14, 5 + wag);
    ctx.quadraticCurveTo(-9, 5 + wag, -5, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.3, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = .62;
    ctx.beginPath();
    ctx.moveTo(-1, -3.5);
    ctx.quadraticCurveTo(2, -7, 5, -3);
    ctx.quadraticCurveTo(2, -2, 0, -1);
    ctx.fill();
    ctx.globalAlpha = .9;
    ctx.fillStyle = '#fff4db';
    ctx.beginPath();
    ctx.arc(4.8, -1, .85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10343b';
    ctx.beginPath();
    ctx.arc(5, -1, .42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw(now) {
    frame = 0;
    ctx.clearRect(0, 0, width, height);
    if (!pointer.visible) return;
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .04) : .016;
    lastFrame = now;
    const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-5.5 * dt);
    const destinations = targets();
    fish.forEach((swimmer, index) => {
      const target = destinations[index];
      const oldX = swimmer.x;
      const oldY = swimmer.y;
      swimmer.x += (target.x - swimmer.x) * ease;
      swimmer.y += (target.y - swimmer.y) * ease;
      const vx = swimmer.x - oldX;
      const vy = swimmer.y - oldY;
      if (Math.hypot(vx, vy) > .12) swimmer.angle = Math.atan2(vy, vx);
      else swimmer.angle = pointer.heading;
      drawFish(swimmer, now);
    });
    if (!reducedMotion.matches) frame = requestAnimationFrame(draw);
    else lastFrame = 0;
  }

  window.addEventListener('pointermove', showAt, { passive: true });
  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') showAt(event);
  }, { passive: true });
  window.addEventListener('pointerleave', hide);
  document.addEventListener('mouseleave', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('resize', resize, { passive: true });
  reducedMotion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    if (pointer.visible) {
      if (reducedMotion.matches) draw(performance.now());
      else frame = requestAnimationFrame(draw);
    }
  });
  resize();
})();

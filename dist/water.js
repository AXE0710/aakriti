const water = document.querySelector('.water');
for (let i = 0; i < 18; i++) {
  const bubble = document.createElement('i');
  bubble.className = 'tank-bubble';
  bubble.style.left = (11 + i * 37) % 99 + '%';
  bubble.style.setProperty('--size', 3 + i % 7 + 'px');
  bubble.style.setProperty('--rise', 6 + i % 5 + 's');
  bubble.style.animationDelay = -(i * 2.37) + 's';
  water.append(bubble);
}


const school = document.querySelector('.cursor-school');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const fish = Array.from({length: 24}, (_, i) => {
  const image = document.createElement('img');
  image.src = 'assets/small-fish.webp';
  image.alt = '';
  const size = 18 + Math.random() * 17;
  image.style.width = size + 'px';
  image.style.opacity = String(0.65 + (i % 3) * 0.12);
  return {image, size, x: Math.random() * innerWidth, y: Math.random() * innerHeight,
    phase: Math.random() * Math.PI * 2, speed: (.38 + Math.random() * .48) * (i % 2 ? 1 : -1),
    radius: .08 + Math.random() * .26, aspect: .48 + Math.random() * .44,
    response: 1.5 + Math.random() * 1.5, facing: 1};
});
let targetX = innerWidth * .7;
let targetY = innerHeight * .45;
let frame = 0;
let lastFrame = 0;
function swim(now) {
  const dt = Math.min((now - lastFrame) / 1000, .05);
  lastFrame = now;
  const span = Math.min(innerWidth, innerHeight, 850);
  fish.forEach(member => {
    member.phase += dt * member.speed;
    const rx = span * member.radius;
    const ry = rx * member.aspect;
    const margin = member.size * .65;
    const cx = Math.max(rx + margin, Math.min(innerWidth - rx - margin, targetX));
    const cy = Math.max(ry + margin, Math.min(innerHeight - ry - margin, targetY));
    const x = cx + rx * Math.cos(member.phase);
    const y = cy + ry * Math.sin(member.phase);
    const dx = x - member.x;
    const dy = y - member.y;
    const step = 1 - Math.exp(-dt * member.response);
    member.x += dx * step;
    member.y += dy * step;
    if (Math.abs(dx) > 4) member.facing = dx < 0 ? 1 : -1;
    const tilt = Math.max(-28, Math.min(28, -member.facing * dy * .45));
    member.image.style.transform = `translate(${member.x}px,${member.y}px) translate(-50%,-50%) rotate(${tilt}deg) scaleX(${member.facing}) rotate(-38deg)`;
  });
  frame = requestAnimationFrame(swim);
}
function syncSchool() {
  cancelAnimationFrame(frame);
  if (document.hidden || !motion.matches) return;
  if (!school.childElementCount) school.append(...fish.map(member => member.image));
  lastFrame = performance.now();
  swim(lastFrame);
}
window.addEventListener('pointermove', event => {
  if (!event.isPrimary) return;
  targetX = event.clientX;
  targetY = event.clientY;
}, {passive:true});
motion.addEventListener('change', syncSchool);
document.addEventListener('visibilitychange', syncSchool);
syncSchool();

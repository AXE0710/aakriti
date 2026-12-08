const scene = document.querySelector('.shoal');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let frame;
function draw() {
  frame = null;
  const distance = motion.matches ? 0 : window.scrollY;
  scene.style.setProperty('--near', -distance * 0.78 + 'px');
  scene.style.setProperty('--far', -distance * 0.33 + 'px');
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}
window.addEventListener('scroll', schedule, { passive: true });
motion.addEventListener('change', schedule);
draw();

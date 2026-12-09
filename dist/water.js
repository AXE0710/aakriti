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

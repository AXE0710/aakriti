const bubbles = [...document.querySelectorAll('[data-bubble]')];
const score = document.querySelector('#score');
const progress = document.querySelector('#progressMeter');
const levelLabel = document.querySelector('#levelLabel');
const status = document.querySelector('#gameStatus');
const shortcut = document.querySelector('#homeShortcut');
let hits = 0;

function setBubblePosition(bubble) {
  bubble.style.setProperty('--x', 14 + Math.random() * 72 + '%');
  bubble.style.setProperty('--y', 20 + Math.random() * 60 + '%');
}

bubbles.forEach(bubble => {
  bubble.addEventListener('click', () => {
    if (bubble.disabled || hits >= 5) return;
    bubble.disabled = true;
    bubble.classList.add('is-popped');
    bubble.setAttribute('aria-label', 'Bubble popped');
    hits += 1;
    score.innerHTML = String(hits).padStart(2, '0') + ' <i>/ 05</i>';
    progress.value = hits;

    if (hits >= 5) {
      bubbles.forEach(target => { target.disabled = true; });
      shortcut.hidden = false;
      status.textContent = 'Shortcut found. The surface is just one click away.';
      return;
    }

    if (hits % 3 === 0) {
      const level = hits / 3 + 1;
      levelLabel.textContent = 'LEVEL ' + String(level).padStart(2, '0');
      status.textContent = 'Current steady. Level ' + String(level).padStart(2, '0') + ' unlocked.';
    } else {
      status.textContent = (5 - hits) + ' more ' + (5 - hits === 1 ? 'bubble' : 'bubbles') + ' to uncover the shortcut.';
    }

    window.setTimeout(() => {
      bubble.classList.remove('is-popped');
      setBubblePosition(bubble);
      bubble.setAttribute('aria-label', 'Pop a bubble');
      bubble.disabled = false;
    }, 420);
  });
});

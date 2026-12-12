(() => {
  const count = document.querySelector('#bag-count');
  if (!count) return;
  function updateCount() {
    try {
      const cart = JSON.parse(localStorage.getItem('aakriti-cart') || '{}');
      const total = Object.values(cart).reduce((sum, quantity) =>
        sum + (Number.isInteger(quantity) && quantity > 0 && quantity <= 99 ? quantity : 0), 0);
      count.textContent = String(total);
    } catch {
      count.textContent = '0';
    }
  }
  updateCount();
  window.addEventListener('storage', event => {
    if (event.key === 'aakriti-cart') updateCount();
  });
  document.addEventListener('aakriti:cart-add', () => {
    const cartLink = document.querySelector('#open-cart');
    if (!cartLink) return;
    const restartAnimation = element => {
      element.classList.remove('cart-added');
      void element.offsetWidth;
      element.classList.add('cart-added');
    };
    restartAnimation(cartLink);
    restartAnimation(count);
  });
})();

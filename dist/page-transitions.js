(() => {
  const pagePaths = new Set(['/', '/index.html', '/shop.html', '/guide.html', '/care.html', '/about.html', '/support.html', '/contact.html']);
  const canonicalPath = path => path === '/index.html' ? '/' : path;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let activePath = canonicalPath(location.pathname);
  let transitionId = 0;
  let pendingRequest;
  let activeAnimations = [];
  let shopRuntimeId = 0;
  let gatedMain;
  let previousHash = location.hash;

  function restoreGatedMain() {
    if (!gatedMain) return;
    gatedMain.style.opacity = '';
    gatedMain.style.transform = '';
    gatedMain = undefined;
  }

  function cancelAnimations() {
    restoreGatedMain();
    for (const animation of activeAnimations) animation.cancel();
    activeAnimations = [];
  }

  function animate(element, frames, options) {
    if (!element || reduceMotion.matches || typeof element.animate !== 'function') return null;
    return element.animate(frames, options);
  }

  function updateCurrentNav(path, hash = location.hash) {
    const shopSectionActive = path === '/' && hash === '#shop';
    for (const link of document.querySelectorAll('.site-nav a')) {
      if (link.id === 'open-account' || link.id === 'open-cart') continue;
      const target = new URL(link.href, location.href);
      const linkPath = canonicalPath(target.pathname);
      const current = shopSectionActive
        ? linkPath === '/' && target.hash === '#shop'
        : linkPath === path && target.hash !== '#shop';
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function updateSharedChrome(nextDocument, nextPath) {
    const title = nextDocument.querySelector('title');
    if (title) document.title = title.textContent;
    const description = nextDocument.querySelector('meta[name="description"]');
    const currentDescription = document.querySelector('meta[name="description"]');
    if (description && currentDescription) currentDescription.content = description.content;

    const nextSkipLink = nextDocument.querySelector('.skip-link');
    const currentSkipLink = document.querySelector('.skip-link');
    if (nextSkipLink && currentSkipLink) currentSkipLink.href = nextSkipLink.getAttribute('href');

    updateCurrentNav(nextPath);

    const accountLink = document.querySelector('#open-account');
    const cartLink = document.querySelector('#open-cart');
    if (accountLink) accountLink.href = nextPath === '/shop.html' ? '#/account' : '/shop.html#/account';
    if (cartLink) cartLink.href = nextPath === '/shop.html' ? '#/bag' : '/shop.html#/bag';
  }

  function scrollAfterNavigation(target) {
    if (!target.hash || target.hash.startsWith('#/')) {
      if (!target.hash) window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    let id;
    try {
      id = decodeURIComponent(target.hash.slice(1));
    } catch {
      id = target.hash.slice(1);
    }
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }));
  }

  function loadShopRuntime(id) {
    return new Promise((resolve, reject) => {
      const visit = id + '-' + (++shopRuntimeId);
      window.__aakritiShopGeneration = visit;
      const script = document.createElement('script');
      script.src = '/shop.js?v=page-transition-1&visit=' + visit;
      script.onload = () => {
        script.remove();
        if (window.__aakritiShopGeneration !== visit) return resolve();
        Promise.resolve(window.__aakritiShopReady).then(resolve, reject);
      };
      script.onerror = () => { script.remove(); reject(new Error('Could not initialize the shop page.')); };
      document.head.append(script);
    });
  }

  function loadHomeProductsRuntime(id) {
    if (window.__aakritiHomeProductsInitialized) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/home-products.js?v=home-products-5&visit=' + id;
      script.onload = () => { script.remove(); resolve(); };
      script.onerror = () => { script.remove(); reject(new Error('Could not initialize the home product collection.')); };
      document.head.append(script);
    });
  }

  function loadContactRuntime(id) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/contact.js?v=contact-form-1&visit=' + id;
      script.onload = () => { script.remove(); resolve(); };
      script.onerror = () => { script.remove(); reject(new Error('Could not initialize the contact form.')); };
      document.head.append(script);
    });
  }

  async function navigate(target, { pushHistory = true, direction = 1 } = {}) {
    const nextPath = canonicalPath(target.pathname);
    if (!pagePaths.has(nextPath)) return false;

    if (nextPath === activePath) {
      if (target.hash) {
        updateCurrentNav(nextPath, target.hash);
        return false;
      }
      updateCurrentNav(nextPath, '');
      if (nextPath === '/shop.html') {
        if (location.hash !== '#shop') location.hash = 'shop';
        else document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
      } else {
        if (location.hash) history.pushState(null, '', target.pathname + target.search);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return true;
    }

    const id = ++transitionId;
    pendingRequest?.abort();
    pendingRequest = new AbortController();
    cancelAnimations();

    if (activePath === '/shop.html' && nextPath !== '/shop.html') {
      window.__aakritiShopGeneration = '';
      window.__aakritiShopReady = undefined;
      window.__aakritiShopCleanup?.();
    }

    let nextDocument;
    try {
      const response = await fetch(target.pathname + target.search, { signal: pendingRequest.signal });
      if (!response.ok) throw new Error('Could not load page: ' + response.status);
      nextDocument = new DOMParser().parseFromString(await response.text(), 'text/html');
    } catch (error) {
      if (error.name === 'AbortError' || id !== transitionId) return false;
      location.assign(target.href);
      return false;
    }
    if (id !== transitionId) return false;

    const currentMain = document.querySelector('#main-content');
    const nextMain = nextDocument.querySelector('#main-content');
    const currentFooter = document.querySelector('.page-footer');
    const nextFooter = nextDocument.querySelector('.page-footer');
    if (!currentMain || !nextMain) {
      location.assign(target.href);
      return false;
    }

    const duration = 190;
    document.dispatchEvent(new CustomEvent('aakriti:page-transition', { detail: { direction } }));
    const outgoing = animate(currentMain, [
      { opacity: 1, transform: 'translateY(0)' },
      { opacity: 0, transform: `translateY(${-direction * 16}px)` }
    ], { duration, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    const outgoingFooter = animate(currentFooter, [
      { opacity: 1 },
      { opacity: 0 }
    ], { duration: 140, easing: 'ease-out', fill: 'forwards' });
    activeAnimations = [outgoing, outgoingFooter].filter(Boolean);
    await Promise.all(activeAnimations.map(animation => animation.finished.catch(() => {})));
    if (id !== transitionId) return false;

    if (pushHistory) history.pushState(null, '', target.pathname + target.search + target.hash);
    const incomingMain = document.importNode(nextMain, true);
    currentMain.replaceWith(incomingMain);
    if (currentFooter && nextFooter) currentFooter.replaceWith(document.importNode(nextFooter, true));
    updateSharedChrome(nextDocument, nextPath);
    activePath = nextPath;
    document.dispatchEvent(new CustomEvent('aakriti:page-enter', { detail: { path: nextPath } }));

    const enteringShop = nextPath === '/shop.html' && Boolean(nextDocument.querySelector('script[src*="shop.js"]'));
    const enteringHomeProducts = nextPath === '/' && Boolean(nextDocument.querySelector('script[src*="home-products.js"]'));
    const enteringContact = nextPath === '/contact.html' && Boolean(nextDocument.querySelector('script[src*="contact.js"]'));
    const waitForStoreRoute = enteringShop && target.hash.startsWith('#/');
    if (waitForStoreRoute) {
      gatedMain = incomingMain;
      incomingMain.style.opacity = '0';
      incomingMain.style.transform = `translateY(${direction * 18}px)`;
    }
    const incomingFooter = animate(document.querySelector('.page-footer'), [
      { opacity: 0 },
      { opacity: 1 }
    ], { duration: 220, easing: 'ease-out', fill: 'both' });

    if (enteringShop) {
      try {
        await loadShopRuntime(id);
      } catch (error) {
        console.error(error);
      }
    }
    if (enteringHomeProducts) {
      try {
        await loadHomeProductsRuntime(id);
      } catch (error) {
        console.error(error);
      }
    }
    if (enteringContact) {
      try {
        await loadContactRuntime(id);
      } catch (error) {
        console.error(error);
      }
    }
    if (id !== transitionId) return false;
    restoreGatedMain();
    const incoming = animate(incomingMain, [
      { opacity: 0, transform: `translateY(${direction * 18}px)` },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    activeAnimations = [incoming, incomingFooter].filter(Boolean);
    await Promise.all(activeAnimations.map(animation => animation.finished.catch(() => {})));
    if (id !== transitionId) return false;

    scrollAfterNavigation(target);
    const main = document.querySelector('#main-content');
    if (main) {
      main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
    }
    activeAnimations = [];
    pendingRequest = undefined;
    return true;
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const origin = event.target instanceof Element ? event.target : event.target?.parentElement;
    const link = origin?.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin || !pagePaths.has(canonicalPath(target.pathname))) return;
    if (canonicalPath(target.pathname) === activePath && target.hash.startsWith('#/')) return;
    if (canonicalPath(target.pathname) === activePath && target.hash) {
      updateCurrentNav(activePath, target.hash);
      return;
    }

    event.preventDefault();
    navigate(target, { pushHistory: true, direction: 1 });
  });

  window.addEventListener('popstate', () => {
    const nextPath = canonicalPath(location.pathname);
    if (nextPath !== activePath) navigate(new URL(location.href), { pushHistory: false, direction: -1 });
  });

  window.addEventListener('hashchange', () => {
    updateCurrentNav(activePath);
    const routeChanged = previousHash.startsWith('#/') || location.hash.startsWith('#/');
    previousHash = location.hash;
    if (activePath !== '/shop.html' || !routeChanged || reduceMotion.matches) return;
    const main = document.querySelector('#main-content');
    if (!main) return;
    document.dispatchEvent(new CustomEvent('aakriti:page-transition', { detail: { direction: 1 } }));
    main.animate([
      { opacity: 0.88, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 230, easing: 'cubic-bezier(.22,1,.36,1)' });
  });
})();

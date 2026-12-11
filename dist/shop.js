(() => {
const runtimeVisit = document.currentScript?.src
  ? new URL(document.currentScript.src, location.href).searchParams.get('visit')
  : '';
if (runtimeVisit && runtimeVisit !== window.__aakritiShopGeneration) return;
window.__aakritiShopCleanup?.();
const shopProductsRoot = document.querySelector('#products');
if (!shopProductsRoot) return;
const shopRuntimeIsActive = () => document.querySelector('#products') === shopProductsRoot
  && (!runtimeVisit || window.__aakritiShopGeneration === runtimeVisit);

const $ = selector => document.querySelector(selector);
const money = value => '₹' + value.toLocaleString('en-IN');
const storageKeys = {
  cart: 'aakriti-cart',
  saved: 'aakriti-saved',
  reviews: 'aakriti-reviews',
  profile: 'aakriti-demo-profile',
  orders: 'aakriti-demo-orders',
  coupon: 'aakriti-demo-coupon',
  pin: 'aakriti-demo-pin'
};
let catalog = [];
let cart = {};
let saved = [];
let reviews = {};
let profile = { name: '', email: '', address: '', pin: '' };
let orders = [];
let selectedZone = 'All';
let activeReviewProduct = '';
let orderKey = '';
let couponCode = '';
let deliveryPin = '';
const bag = $('#bag');
const bagBody = $('#bag-body');
const account = $('#account');
const accountBody = $('#account-body');
const reviewsPage = $('#reviews');
const reviewBody = $('#reviews-body');

function readLocal(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function saveLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    $('#feedback').textContent = 'Browser storage is unavailable. Some demo changes may not be saved.';
    return false;
  }
}

function readSession(key) {
  try {
    return sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeSession(key, value) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    $('#feedback').textContent = 'Browser session storage is unavailable. Some preview settings may not be saved.';
    return false;
  }
}

const lines = () => catalog.flatMap(product => Object.keys(product.packs).map(pack => ({
  product,
  pack,
  key: product.id + ':' + pack,
  qty: cart[product.id + ':' + pack]
}))).filter(line => Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 99);

function persistCart() {
  saveLocal(storageKeys.cart, cart);
  writeSession('aakriti-checkout-key', orderKey);
  $('#bag-count').textContent = lines().reduce((sum, line) => sum + line.qty, 0);
}

function changeQuantity(key, delta) {
  cart[key] = Math.min(99, Math.max(0, (cart[key] || 0) + delta));
  orderKey = '';
  persistCart();
}

function productRating(id) {
  const entries = Array.isArray(reviews[id]) ? reviews[id] : [];
  return entries.length
    ? entries.reduce((sum, review) => sum + review.rating, 0) / entries.length
    : 0;
}

function productPrice(product) {
  return Math.min(...Object.values(product.packs));
}

function renderProducts() {
  const search = $('#catalog-search').value.trim().toLowerCase();
  const band = $('#price-band').value;
  const [min, max] = band.split('-').map(Number);
  $('#clear-filters').hidden = !search && !band && selectedZone === 'All' && $('#sort-products').value === 'featured';

  let matches = catalog.filter(product => {
    const matchesZone = selectedZone === 'All' || (selectedZone === 'Saved'
      ? saved.includes(product.id)
      : product.zone === selectedZone);
    const searchable = [product.name, product.zone, product.form, product.description].join(' ').toLowerCase();
    const matchesSearch = !search || searchable.includes(search);
    const matchesPrice = !band || (productPrice(product) >= min && productPrice(product) <= max);
    return matchesZone && matchesSearch && matchesPrice;
  });
  const sort = $('#sort-products').value;
  if (sort === 'name') matches.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'price-low') matches.sort((a, b) => productPrice(a) - productPrice(b));
  if (sort === 'price-high') matches.sort((a, b) => productPrice(b) - productPrice(a));
  if (sort === 'rating') matches.sort((a, b) => productRating(b.id) - productRating(a.id));

  $('#result-count').textContent = matches.length + (matches.length === 1 ? ' product' : ' products');
  $('#products').innerHTML = matches.map(product => {
    return `<article class="product" data-id="${product.id}">
      <div class="art"><img class="product-photo" src="${product.image}" alt=""></div>
      <h3><a class="detail-trigger" href="#/product/${product.id}">${product.name}</a></h3>
      <div class="card-meta">
        <span>${Object.keys(product.packs)[0]} · ${money(Object.values(product.packs)[0])}</span>
        <button class="save-trigger" type="button" data-id="${product.id}" aria-label="Save ${product.name}" aria-pressed="${saved.includes(product.id)}" title="${saved.includes(product.id) ? 'Remove from saved' : 'Save product'}">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21"><path d="M12 20.5 3.9 12.6C-1.1 7.6 5.7 1 10.4 5.5L12 7l1.6-1.5c4.7-4.5 11.5 2.1 6.5 7.1Z"/></svg>
        </button>
      </div>
    </article>`;
  }).join('');
  if (matches.length === 0) {
    $('#products').innerHTML = '<p class="empty-state">No fish food matches those choices. Clear filters to browse the collection.</p>';
  }
  $('#feedback').textContent = '';
}

function priceFor(product, pack) {
  return product.packs[pack];
}

function totals() {
  const items = lines();
  const subtotal = items.reduce((sum, line) => sum + priceFor(line.product, line.pack) * line.qty, 0);
  const discount = couponCode === 'AQUA10' ? Math.round(subtotal * 0.1) : 0;
  const shipping = subtotal - discount >= 499 ? 0 : 49;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

function appendField(parent, labelText, control) {
  const label = document.createElement('label');
  label.append(document.createTextNode(labelText), control);
  parent.append(label);
  return control;
}

function addInput(parent, label, name, attributes) {
  const input = document.createElement('input');
  input.name = name;
  Object.entries(attributes || {}).forEach(([key, value]) => input.setAttribute(key, value));
  return appendField(parent, label, input);
}

function renderBag() {
  $('#bag-title').textContent = 'Your bag';
  const items = lines();
  if (!items.length) {
    bagBody.innerHTML = '<p>Your bag is empty.</p><button id="browse" type="button">Browse fish food</button>';
    return;
  }
  const amount = totals();
  bagBody.innerHTML = '<div class="bag-layout"><div class="bag-items">' + items.map(line => `<div class="cart-row">
    <div><strong>${line.product.name}</strong><br>${line.pack} · ${money(priceFor(line.product, line.pack))} each</div>
    <div class="qty"><button data-key="${line.key}" data-change="-1" type="button" aria-label="Decrease ${line.product.name} quantity">−</button>${line.qty}<button data-key="${line.key}" data-change="1" type="button" aria-label="Increase ${line.product.name} quantity" ${line.qty === 99 ? 'disabled' : ''}>+</button></div>
    <button data-key="${line.key}" data-change="-99" type="button">Remove</button>
  </div>`).join('') + `
    <form class="bag-coupon" id="coupon-form">
      <label>Demo coupon<input name="coupon" maxlength="24" autocomplete="off" value="${couponCode}" placeholder="Try AQUA10"></label>
      <button type="submit">Apply</button>
      <button type="button" id="remove-coupon">Clear</button>
    </form>
    <p class="form-note" id="coupon-status" role="status">${couponCode === 'AQUA10' ? 'Demo coupon applied: 10% off products.' : 'AQUA10 is a sample code; no ERP validation is connected.'}</p>
    <form class="shipping-estimate" id="shipping-form">
      <label>Delivery estimate (demo)<input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" value="${deliveryPin}" placeholder="6-digit PIN code" required></label>
      <button type="submit">Estimate</button>
    </form>
    <p class="form-note" id="shipping-status" role="status">${deliveryPin ? 'Example delivery estimate for PIN ' + deliveryPin + '.' : 'Enter a PIN code to preview sample shipping.'}</p>
    </div><aside class="bag-summary"><h2>Order summary</h2><dl class="checkout-totals">
      <dt>Products</dt><dd>${money(amount.subtotal)}</dd>
      <dt>Demo discount</dt><dd>−${money(amount.discount)}</dd>
      <dt>Sample shipping</dt><dd>${deliveryPin ? amount.shipping === 0 ? 'Free' : money(amount.shipping) : 'Estimate first'}</dd>
      <dt>Total preview</dt><dd><strong>${money(amount.total)}</strong></dd>
    </dl>
    <p class="form-note">All checkout and shipping values are examples. No payment or delivery is arranged.</p>
    <button class="buy" id="checkout" type="button" ${/^\\d{6}$/.test(deliveryPin) ? '' : 'disabled'}>Continue to demo checkout</button></aside></div>`;
}

function renderCheckout() {
  const amount = totals();
  $('#bag-title').textContent = 'Demo checkout';
  bagBody.innerHTML = `<p>This preview saves a sample order only. Do not enter real payment details or sensitive information.</p>
    <form id="checkout-form">
      <label>Recipient name<input name="recipient" maxlength="80" required></label>
      <label>Email (optional)<input name="email" type="email" maxlength="254"></label>
      <label>Delivery address<textarea name="address" maxlength="400" required></textarea></label>
      <label>PIN code<input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>
      <label>Payment option<select name="payment" required><option value="cod">Cash on delivery (preview)</option><option value="online">Online payment (preview only)</option></select></label>
      <p>Products ${money(amount.subtotal)} · Discount −${money(amount.discount)} · Shipping ${deliveryPin && amount.shipping === 0 ? 'Free' : money(amount.shipping)}</p>
      <p><strong>Total preview ${money(amount.total)}</strong></p>
      <label class="policy-check"><input name="policy" type="checkbox" required> I understand this is a demo order and no payment or delivery will be arranged.</label>
      <button class="buy" type="submit">Save sample order</button>
      <button id="back" type="button">Back to bag</button>
      <p role="status"></p>
    </form>`;
  const form = $('#checkout-form');
  form.elements.recipient.value = profile.name;
  form.elements.email.value = profile.email;
  form.elements.address.value = profile.address;
  form.elements.pin.value = deliveryPin || profile.pin;
}

function makeElement(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderAccount() {
  accountBody.replaceChildren();
  const ordersPage = location.hash === '#/account/orders';
  $('#account-identity').textContent = profile.name || 'Your profile';
  for (const link of document.querySelectorAll('.account-sidebar a')) {
    if (link.hash === (ordersPage ? '#/account/orders' : '#/account')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (ordersPage) {
    renderAccountOrders();
    return;
  }
  accountBody.append(makeElement('h2', 'Account overview'));
  const notice = makeElement('p', 'Demo profile only · saved in this browser; no login or ERP account is connected.', 'form-note');
  const form = document.createElement('form');
  form.id = 'profile-form';
  form.innerHTML = '<h3>Profile and saved address</h3>';
  addInput(form, 'Name', 'name', { maxlength: '80', autocomplete: 'name', required: 'required' }).value = profile.name;
  addInput(form, 'Email', 'email', { type: 'email', maxlength: '254', autocomplete: 'email' }).value = profile.email;
  const address = document.createElement('textarea');
  address.name = 'address';
  address.maxLength = 400;
  address.value = profile.address;
  appendField(form, 'Saved delivery address', address);
  addInput(form, 'PIN code', 'pin', { inputmode: 'numeric', pattern: '[0-9]{6}', maxlength: '6' }).value = profile.pin;
  const save = document.createElement('button');
  save.className = 'buy';
  save.type = 'submit';
  save.textContent = 'Save demo profile';
  form.append(save);
  accountBody.append(notice, form, makeElement('h3', 'Saved products'));
  const savedProducts = catalog.filter(product => saved.includes(product.id));
  accountBody.append(makeElement('p', savedProducts.length
    ? savedProducts.map(product => product.name).join(' · ')
    : 'No saved products yet.'));
}

function renderAccountOrders() {
  accountBody.append(makeElement('h2', 'My orders'));
  if (!orders.length) {
    accountBody.append(makeElement('p', 'Sample orders saved in this browser will appear here.'));
    return;
  }
  orders.slice().reverse().forEach(order => {
    const card = makeElement('article', undefined, 'account-order');
    const heading = makeElement('h4', order.reference);
    card.append(heading, makeElement('p', new Date(order.createdAt).toLocaleString()));
    card.append(makeElement('p', `${order.status} · ${money(order.total)}`));
    card.append(makeElement('p', `${order.items.length} product line${order.items.length === 1 ? '' : 's'} · Payment: ${order.paymentLabel}`));
    const actions = document.createElement('div');
    actions.className = 'account-order-actions';
    const track = document.createElement('button');
    track.type = 'button';
    track.textContent = 'View demo tracking';
    track.dataset.orderAction = 'track';
    track.dataset.orderRef = order.reference;
    actions.append(track);
    if (order.status === 'Sample order saved') {
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = 'Preview cancellation';
      cancel.dataset.orderAction = 'cancel';
      cancel.dataset.orderRef = order.reference;
      actions.append(cancel);
    }
    const tracking = makeElement('div', undefined, 'tracking-preview');
    tracking.hidden = true;
    tracking.append(makeElement('p', 'Illustrative tracking only · no carrier is connected.'));
    const timeline = document.createElement('ol');
    ['Order received · demo', 'Preparing order · demo', 'Out for delivery · demo'].forEach(step => timeline.append(makeElement('li', step)));
    tracking.append(timeline);
    card.append(actions, tracking);
    accountBody.append(card);
  });
}

function renderReviews(productId) {
  activeReviewProduct = productId;
  const product = catalog.find(entry => entry.id === productId);
  if (!product) return;
  $('#reviews-title').textContent = 'Reviews · ' + product.name;
  reviewBody.replaceChildren();
  const entries = Array.isArray(reviews[productId]) ? reviews[productId] : [];
  if (entries.length) {
    entries.forEach(review => {
      const card = makeElement('article', undefined, 'review-entry');
      card.append(makeElement('strong', `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)} · ${review.name}`));
      card.append(makeElement('p', review.text));
      reviewBody.append(card);
    });
  } else {
    reviewBody.append(makeElement('p', 'No reviews yet. Add the first local demo review.'));
  }
  const form = document.createElement('form');
  form.id = 'review-form';
  form.innerHTML = '<h3>Write a demo review</h3>';
  addInput(form, 'Name', 'name', { maxlength: '60', autocomplete: 'name', required: 'required' }).value = profile.name;
  const rating = document.createElement('select');
  rating.name = 'rating';
  rating.required = true;
  for (let score = 5; score >= 1; score--) {
    const option = document.createElement('option');
    option.value = String(score);
    option.textContent = `${score} star${score === 1 ? '' : 's'}`;
    rating.append(option);
  }
  appendField(form, 'Rating', rating);
  const text = document.createElement('textarea');
  text.name = 'text';
  text.maxLength = 500;
  text.required = true;
  appendField(form, 'Your review (max 500 characters)', text);
  const submit = document.createElement('button');
  submit.className = 'buy';
  submit.type = 'submit';
  submit.textContent = 'Save review on this device';
  form.append(submit);
  reviewBody.append(form, makeElement('p', 'Reviews are local previews and are not published to a store account.', 'form-note'));
}

function updateSaved(id) {
  saved = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
  saveLocal(storageKeys.saved, saved);
}

function loadCatalog() {
  return fetch('catalog.json?v=collection-3').then(response => {
    if (!response.ok) throw new Error('Catalog request failed');
    return response.json();
  });
}

$('#products').addEventListener('click', event => {
  const saveButton = event.target.closest('.save-trigger');
  if (saveButton) {
    const id = saveButton.dataset.id;
    updateSaved(id);
    if (selectedZone === 'Saved') {
      renderProducts();
      ($('#products .save-trigger') || $('#filters [aria-pressed=true]')).focus();
    } else {
      saveButton.setAttribute('aria-pressed', String(saved.includes(id)));
      saveButton.title = saved.includes(id) ? 'Remove from saved' : 'Save product';
    }
    return;
  }
  const card = event.target.closest('.product');
  if (card && !event.target.closest('a')) location.hash = '/product/' + card.dataset.id;
});

let detailProduct;
const detailForm = $('#detail-form');
$('#detail-thumbnails').addEventListener('click', event => {
  const button = event.target.closest('.detail-thumbnail');
  if (!button || !detailProduct) return;
  $('#detail-photo').src = button.dataset.imageSrc;
  for (const thumbnail of $('#detail-thumbnails').querySelectorAll('.detail-thumbnail')) {
    thumbnail.setAttribute('aria-pressed', String(thumbnail === button));
  }
});

function syncStorePage() {
  const [, route, id] = location.hash.slice(1).split('/');
  const previousPage = document.querySelector('main > .store-page:not([hidden]), #product-page:not([hidden])');
  const product = catalog.find(item => item.id === id);
  detailProduct = route === 'product' ? product : undefined;
  let page;
  if (detailProduct) page = $('#product-page');
  if (route === 'account') {
    page = account;
    renderAccount();
  }
  if (route === 'bag' || route === 'checkout') {
    page = bag;
    if (route === 'checkout' && lines().length) renderCheckout();
    else if (route === 'checkout') {
      location.replace('#/bag');
      return;
    } else renderBag();
  }
  if (route === 'reviews' && product) {
    page = reviewsPage;
    renderReviews(id);
  }
  for (const section of document.querySelectorAll('main > section')) {
    section.hidden = page ? section !== page : section.matches('.store-page, #product-page');
  }
  if (!page) {
    document.title = 'Aakriti Aquatic · Fish Food';
    if (previousPage) (document.getElementById(location.hash.slice(1)) || $('#surface')).scrollIntoView();
    return;
  }
  const heading = page.querySelector('h1');
  document.title = (detailProduct ? detailProduct.name : heading.textContent) + ' · Aakriti Aquatic';
  if (!detailProduct) {
    heading.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
    return;
  }
  $('#detail-title').textContent = detailProduct.name;
  const detailImages = Array.isArray(detailProduct.images) && detailProduct.images.length
    ? detailProduct.images.filter(source => typeof source === 'string')
    : [detailProduct.image];
  $('#detail-photo').src = detailImages[0] || detailProduct.image;
  $('#detail-photo').alt = detailProduct.name + ' pack';
  const thumbnails = $('#detail-thumbnails');
  thumbnails.replaceChildren(...(detailImages.length > 1 ? detailImages.map((source, index) => {
    const button = document.createElement('button');
    button.className = 'detail-thumbnail';
    button.type = 'button';
    button.dataset.imageSrc = source;
    button.setAttribute('aria-label', 'Show product image ' + (index + 1));
    button.setAttribute('aria-pressed', String(index === 0));
    const image = document.createElement('img');
    image.src = source;
    image.alt = '';
    image.loading = 'lazy';
    button.append(image);
    return button;
  }) : []));
  $('#detail-category').textContent = detailProduct.zone + ' · ' + detailProduct.form;
  $('#detail-description').textContent = detailProduct.description;
  $('#detail-reviews').href = '#/reviews/' + detailProduct.id;
  $('#detail-sizes').innerHTML = Object.keys(detailProduct.packs).map((pack, index) =>
    `<label><input name="pack" type="radio" value="${pack}" ${index ? '' : 'checked'}><span>${pack}</span></label>`
  ).join('');
  detailForm.reset();
  updateDetailPrice();
  $('#detail-title').focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
}

function updateDetailPrice() {
  const quantity = detailForm.elements.quantity.valueAsNumber;
  $('#quantity-less').disabled = quantity <= 1;
  $('#quantity-more').disabled = quantity >= 99;
  $('#detail-price').textContent = money(detailProduct.packs[detailForm.elements.pack.value]);
  $('#detail-status').textContent = '';
  $('#detail-checkout').textContent = 'Add & checkout';
}
detailForm.addEventListener('input', updateDetailPrice);
for (const [id, delta] of [['#quantity-less', -1], ['#quantity-more', 1]]) {
  $(id).addEventListener('click', () => {
    const input = detailForm.elements.quantity;
    input.value = Math.min(99, Math.max(1, Math.trunc(input.valueAsNumber || 0) + delta));
    updateDetailPrice();
  });
}
detailForm.addEventListener('submit', event => {
  event.preventDefault();
  const checkout = event.submitter === $('#detail-checkout');
  const key = detailProduct.id + ':' + detailForm.elements.pack.value;
  const quantity = Number(detailForm.elements.quantity.value);
  if (!(checkout && $('#detail-checkout').textContent === 'Checkout')) {
    if ((cart[key] || 0) + quantity > 99) {
      $('#detail-status').textContent = 'The bag limit is 99 packs per size.';
      return;
    }
    changeQuantity(key, quantity);
    $('#detail-status').textContent = 'Added to your bag.';
    $('#detail-checkout').textContent = 'Checkout';
  }
  if (checkout) location.hash = '/checkout';
});
const handleStoreHashChange = () => syncStorePage();
window.addEventListener('hashchange', handleStoreHashChange);

$('#clear-filters').addEventListener('click', () => {
  for (const field of ['#catalog-search', '#price-band']) $(field).value = '';
  $('#sort-products').value = 'featured';
  $('#filters button').click();
  $('#catalog-search').focus();
});

$('#catalog-search').addEventListener('input', renderProducts);
$('#price-band').addEventListener('change', renderProducts);
$('#sort-products').addEventListener('change', renderProducts);

bagBody.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.key) {
    changeQuantity(button.dataset.key, Number(button.dataset.change));
    renderBag();
  } else if (button.id === 'browse') {
    location.hash = 'shop';
  } else if (button.id === 'remove-coupon') {
    couponCode = '';
  writeSession(storageKeys.coupon, '');
    renderBag();
  } else if (button.id === 'checkout') {
    if (!/^\d{6}$/.test(deliveryPin)) {
      $('#shipping-status').textContent = 'Enter a valid 6-digit PIN code first.';
      return;
    }
    location.hash = '/checkout';
  } else if (button.id === 'back') {
    location.hash = '/bag';
  }
});

bagBody.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  if (form.id === 'coupon-form') {
    const requested = new FormData(form).get('coupon').trim().toUpperCase();
    couponCode = requested === 'AQUA10' ? requested : '';
    writeSession(storageKeys.coupon, couponCode);
    renderBag();
    $('#coupon-status').textContent = couponCode
      ? 'Demo coupon applied: 10% off products.'
      : 'That is not a valid demo coupon. Try AQUA10.';
    return;
  }
  if (form.id === 'shipping-form') {
    const pin = new FormData(form).get('pin').trim();
    if (!/^\d{6}$/.test(pin)) {
      $('#shipping-status').textContent = 'Enter a valid 6-digit PIN code for the sample estimate.';
      return;
    }
    deliveryPin = pin;
    writeSession(storageKeys.pin, pin);
    renderBag();
    $('#shipping-status').textContent = 'Sample estimate for PIN ' + pin + ': ' + (totals().shipping ? '₹49 shipping.' : 'free shipping preview.');
    $('#checkout').disabled = false;
    return;
  }
  if (form.id !== 'checkout-form') return;

  const submit = form.querySelector('[type=submit]');
  const back = form.querySelector('#back');
  submit.disabled = true;
  back.disabled = true;
  const fields = Object.fromEntries(new FormData(form));
  deliveryPin = fields.pin.trim();
  writeSession(storageKeys.pin, deliveryPin);
  orderKey ||= crypto.randomUUID();
  try {
    writeSession('aakriti-checkout-key', orderKey);
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: orderKey,
        recipient: fields.recipient,
        address: fields.address,
        items: lines().map(line => ({ id: line.product.id, pack: line.pack, qty: line.qty }))
      })
    });
    if (!response.ok) throw new Error('Could not save this sample order.');
    const result = await response.json();
    const amount = totals();
    const order = {
      reference: result.reference,
      createdAt: new Date().toISOString(),
      status: 'Sample order saved',
      total: amount.total,
      paymentLabel: fields.payment === 'cod' ? 'Cash on delivery preview' : 'Online payment preview (not processed)',
      address: fields.address,
      pin: deliveryPin,
      items: lines().map(line => ({ name: line.product.name, pack: line.pack, qty: line.qty }))
    };
    orders.push(order);
    const historySaved = saveLocal(storageKeys.orders, orders);
    profile = { name: fields.recipient, email: fields.email, address: fields.address, pin: deliveryPin };
    const profileSaved = saveLocal(storageKeys.profile, profile);
    cart = {};
    orderKey = '';
    couponCode = '';
    persistCart();
    writeSession(storageKeys.coupon, '');
    $('#bag-title').textContent = 'Sample order saved';
    bagBody.replaceChildren();
    bagBody.append(makeElement('p', order.reference + ' · ' + money(order.total)));
    bagBody.append(makeElement('p', [
      historySaved ? 'Order history saved in this browser.' : 'Browser order history could not be updated.',
      profileSaved ? 'Demo profile updated.' : 'Demo profile could not be updated.',
      'No payment was taken and no delivery was arranged.'
    ].join(' ')));
    const accountButton = document.createElement('button');
    accountButton.id = 'view-orders';
    accountButton.type = 'button';
    accountButton.textContent = 'View demo order history';
    bagBody.append(accountButton);
  } catch (error) {
    form.querySelector('[role=status]').textContent = error.message + ' Your bag is still saved; please retry.';
    submit.disabled = false;
    back.disabled = false;
  }
});

bagBody.addEventListener('click', event => {
  if (event.target.id !== 'view-orders') return;
  location.hash = '/account/orders';
});

accountBody.addEventListener('submit', event => {
  if (event.target.id !== 'profile-form') return;
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  if (fields.pin && !/^\d{6}$/.test(fields.pin)) {
    event.target.elements.pin.setCustomValidity('Enter a 6-digit PIN code.');
    event.target.elements.pin.reportValidity();
    return;
  }
  profile = { name: fields.name.trim(), email: fields.email.trim(), address: fields.address.trim(), pin: fields.pin.trim() };
  if (saveLocal(storageKeys.profile, profile)) {
    renderAccount();
    accountBody.prepend(makeElement('p', 'Demo profile saved on this browser.', 'form-note'));
  }
});

accountBody.addEventListener('click', event => {
  const button = event.target.closest('[data-order-action]');
  if (!button) return;
  const order = orders.find(item => item.reference === button.dataset.orderRef);
  if (!order) return;
  if (button.dataset.orderAction === 'cancel' && order.status === 'Sample order saved') {
    order.status = 'Cancellation preview';
    saveLocal(storageKeys.orders, orders);
    renderAccount();
    return;
  }
  if (button.dataset.orderAction === 'track') {
    button.closest('.account-order').querySelector('.tracking-preview').hidden = false;
  }
});

reviewBody.addEventListener('submit', event => {
  if (event.target.id !== 'review-form') return;
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  const productReviews = Array.isArray(reviews[activeReviewProduct]) ? reviews[activeReviewProduct] : [];
  productReviews.push({
    name: fields.name.trim().slice(0, 60),
    rating: Math.max(1, Math.min(5, Number(fields.rating))),
    text: fields.text.trim().slice(0, 500)
  });
  if (productReviews.length > 100) productReviews.shift();
  reviews[activeReviewProduct] = productReviews;
  if (!saveLocal(storageKeys.reviews, reviews)) return;
  renderReviews(activeReviewProduct);
  renderProducts();
});

async function initialize() {
  catalog = await loadCatalog();
  if (!shopRuntimeIsActive()) return;
  const storedCart = readLocal(storageKeys.cart, {});
  cart = storedCart && typeof storedCart === 'object' && !Array.isArray(storedCart) ? storedCart : {};
  const storedSaved = readLocal(storageKeys.saved, []);
  saved = Array.isArray(storedSaved) ? storedSaved.filter(id => catalog.some(product => product.id === id)) : [];
  const storedReviews = readLocal(storageKeys.reviews, {});
  reviews = storedReviews && typeof storedReviews === 'object' && !Array.isArray(storedReviews) ? storedReviews : {};
  for (const [id, entries] of Object.entries(reviews)) {
    reviews[id] = Array.isArray(entries) ? entries.filter(review =>
      review && typeof review.name === 'string' && typeof review.text === 'string'
      && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5
    ).slice(-100) : [];
  }
  const storedProfile = readLocal(storageKeys.profile, {});
  profile = storedProfile && typeof storedProfile === 'object'
    ? {
      name: typeof storedProfile.name === 'string' ? storedProfile.name : '',
      email: typeof storedProfile.email === 'string' ? storedProfile.email : '',
      address: typeof storedProfile.address === 'string' ? storedProfile.address : '',
      pin: typeof storedProfile.pin === 'string' ? storedProfile.pin : ''
    }
    : { name: '', email: '', address: '', pin: '' };
  const storedOrders = readLocal(storageKeys.orders, []);
  orders = Array.isArray(storedOrders) ? storedOrders.filter(order =>
    order && typeof order.reference === 'string' && typeof order.createdAt === 'string'
    && typeof order.status === 'string' && Number.isFinite(order.total)
    && typeof order.paymentLabel === 'string' && Array.isArray(order.items)
  ) : [];
  orderKey = readSession('aakriti-checkout-key');
  couponCode = readSession(storageKeys.coupon) === 'AQUA10' ? 'AQUA10' : '';
  const storedPin = readSession(storageKeys.pin);
  deliveryPin = /^\d{6}$/.test(storedPin) ? storedPin : '';
  persistCart();
  const prices = [...new Set(catalog.map(productPrice))].sort((a, b) => a - b);
  const groups = Math.min(3, prices.length);
  $('#price-band').disabled = groups < 2;
  for (let i = 0; groups > 1 && i < groups; i++) {
    const min = prices[Math.floor(i * prices.length / groups)];
    const max = prices[Math.floor((i + 1) * prices.length / groups) - 1];
    $('#price-band').add(new Option(min === max ? money(min) : money(min) + ' – ' + money(max), min + '-' + max));
  }
  for (const zone of ['All', ...new Set(catalog.map(product => product.zone)), 'Saved']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = zone;
    button.setAttribute('aria-pressed', String(zone === 'All'));
    button.addEventListener('click', () => {
      selectedZone = zone;
      for (const filter of $('#filters').children) {
        filter.setAttribute('aria-pressed', String(filter === button));
      }
      renderProducts();
    });
    $('#filters').append(button);
  }
  renderProducts();
  syncStorePage();
}

const cleanupShopRuntime = () => {
  window.removeEventListener('hashchange', handleStoreHashChange);
  if (window.__aakritiShopCleanup === cleanupShopRuntime) delete window.__aakritiShopCleanup;
};
window.__aakritiShopCleanup = cleanupShopRuntime;

window.__aakritiShopReady = initialize().catch(error => {
  if (!shopRuntimeIsActive()) return;
  console.error('Could not load Aakriti demo storefront', error);
  const feedback = $('#feedback');
  if (feedback) feedback.textContent = 'The collection could not load. Refresh to try again.';
});
})();

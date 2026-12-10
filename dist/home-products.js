const formatHomePrice = value => '₹' + Number(value).toLocaleString('en-IN');

function homeProductCard(product) {
  const pack = Object.keys(product.packs)[0];
  const price = product.packs[pack];
  const href = '/shop.html#/product/' + encodeURIComponent(product.id);
  const card = document.createElement('a');
  card.className = 'product home-product';
  card.href = href;
  card.setAttribute('aria-label', 'View ' + product.name);

  const art = document.createElement('div');
  art.className = 'art';
  const image = document.createElement('img');
  image.className = 'product-photo';
  image.src = product.image;
  image.alt = product.name + ' pack';
  image.loading = 'lazy';
  art.append(image);
  card.append(art);

  const copy = document.createElement('div');
  copy.className = 'home-product-copy';
  const detail = document.createElement('p');
  detail.className = 'fine';
  detail.textContent = [product.zone, product.form].filter(Boolean).join(' · ');
  const heading = document.createElement('h3');
  heading.className = 'home-product-title';
  heading.textContent = product.name;
  const description = document.createElement('p');
  description.textContent = product.description;
  copy.append(detail, heading, description);
  card.append(copy);

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  const priceLabel = document.createElement('span');
  priceLabel.textContent = pack + ' · ' + formatHomePrice(price);
  const shopLink = document.createElement('span');
  shopLink.className = 'home-product-link';
  shopLink.textContent = 'View product ↗';
  meta.append(priceLabel, shopLink);
  card.append(meta);
  return card;
}

async function loadHomeProducts() {
  const productsRoot = document.querySelector('#home-products');
  if (!productsRoot) return;
  try {
    const response = await fetch('catalog.json?v=home-products-1');
    if (!response.ok) throw new Error('The collection is unavailable.');
    const catalog = await response.json();
    if (document.querySelector('#home-products') !== productsRoot) return;
    const products = Array.isArray(catalog) ? catalog.filter(product =>
      product && typeof product.id === 'string' && typeof product.name === 'string'
      && typeof product.image === 'string' && product.packs && Object.keys(product.packs).length
    ).slice(0, 3) : [];
    productsRoot.replaceChildren();
    if (!products.length) {
      const empty = document.createElement('p');
      empty.className = 'home-products-status';
      empty.textContent = 'The collection is being refreshed. Browse the shop for available products.';
      productsRoot.append(empty);
      return;
    }
    productsRoot.append(...products.map(homeProductCard));
  } catch {
    if (document.querySelector('#home-products') !== productsRoot) return;
    const status = document.createElement('p');
    status.className = 'home-products-status';
    status.textContent = 'The collection is taking a moment to load. Please visit the shop to browse products.';
    productsRoot.replaceChildren(status);
  }
}

document.addEventListener('aakriti:page-enter', loadHomeProducts);
loadHomeProducts();

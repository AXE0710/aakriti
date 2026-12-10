const productsRoot = document.querySelector('#home-products');
const formatHomePrice = value => '₹' + Number(value).toLocaleString('en-IN');

function homeProductCard(product) {
  const pack = Object.keys(product.packs)[0];
  const price = product.packs[pack];
  const href = '/shop.html#/product/' + encodeURIComponent(product.id);
  const card = document.createElement('article');
  card.className = 'product home-product';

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
  const title = document.createElement('a');
  title.className = 'home-product-title';
  title.href = href;
  title.textContent = product.name;
  heading.append(title);
  const description = document.createElement('p');
  description.textContent = product.description;
  copy.append(detail, heading, description);
  card.append(copy);

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  const priceLabel = document.createElement('span');
  priceLabel.textContent = pack + ' · ' + formatHomePrice(price);
  const shopLink = document.createElement('a');
  shopLink.className = 'home-product-link';
  shopLink.href = href;
  shopLink.textContent = 'View product ↗';
  meta.append(priceLabel, shopLink);
  card.append(meta);
  return card;
}

async function loadHomeProducts() {
  try {
    const response = await fetch('catalog.json?v=home-products-1');
    if (!response.ok) throw new Error('The collection is unavailable.');
    const catalog = await response.json();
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
    const status = document.createElement('p');
    status.className = 'home-products-status';
    status.textContent = 'The collection is taking a moment to load. Please visit the shop to browse products.';
    productsRoot.replaceChildren(status);
  }
}

loadHomeProducts();

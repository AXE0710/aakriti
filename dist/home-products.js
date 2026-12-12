const HOME_CATEGORY_PRESENTATION = {
  'fish-food': { title: 'Fish Food', image: '/assets/category-fish-food.svg' },
  'aquatic-plants': { title: 'Aquatic Plants', image: '/assets/category-aquatic-plants.svg' },
  filters: { title: 'Filters', image: '/assets/category-filters.svg' },
};

const formatHomePrice = value => '₹' + Number(value).toLocaleString('en-IN');

function categorySlug(value) {
  return String(value || 'fish-food')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'fish-food';
}

function categoryTitle(category, products) {
  const presentation = HOME_CATEGORY_PRESENTATION[category];
  if (presentation) return presentation.title;

  const productCategory = products[0]?.category_name || products[0]?.category || category;
  return String(productCategory)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
}

function homeProductCard(product) {
  const [pack, price] = Object.entries(product.packs)[0];
  const card = document.createElement('a');
  card.className = 'product home-product';
  card.href = '/shop.html#/product/' + encodeURIComponent(product.id);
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
  const heading = document.createElement('h3');
  heading.className = 'home-product-title';
  heading.textContent = product.name;
  copy.append(heading);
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

function homeCategoryCard(group) {
  const card = document.createElement('a');
  card.className = 'home-category';
  card.href = '#' + group.sectionId;
  card.setAttribute('aria-label', 'View ' + group.title + ' products');

  const art = document.createElement('div');
  art.className = 'category-art';
  const image = document.createElement('img');
  image.src = (HOME_CATEGORY_PRESENTATION[group.slug] || {}).image || group.products[0].image;
  image.alt = '';
  image.loading = 'lazy';
  art.append(image);

  const heading = document.createElement('h3');
  heading.textContent = group.title;
  const count = document.createElement('span');
  count.className = 'home-category-link';
  const productCount = group.products.length;
  count.append(document.createTextNode(productCount
    ? productCount + (productCount === 1 ? ' product ' : ' products ')
    : 'Coming soon '));
  const arrow = document.createElement('b');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '→';
  count.append(arrow);

  card.append(art, heading, count);
  return card;
}

function homeProductSection(group) {
  const section = document.createElement('section');
  section.className = 'home-product-section';
  section.id = group.sectionId;
  section.setAttribute('aria-labelledby', group.headingId);

  const heading = document.createElement('div');
  heading.className = 'home-product-heading';
  const title = document.createElement('h3');
  title.id = group.headingId;
  title.textContent = group.title;
  const count = document.createElement('span');
  count.className = 'home-product-count';
  count.textContent = group.products.length
    ? group.products.length + (group.products.length === 1 ? ' product' : ' products')
    : 'Coming soon';
  heading.append(title, count);

  if (!group.products.length) {
    const empty = document.createElement('p');
    empty.className = 'home-category-empty';
    empty.textContent = 'Products in this category are coming soon.';
    section.append(heading, empty);
    return section;
  }

  const grid = document.createElement('div');
  grid.className = 'home-product-grid';
  grid.append(...group.products.map(homeProductCard));
  section.append(heading, grid);
  return section;
}

async function loadHomeProducts() {
  const categoriesRoot = document.querySelector('#home-categories');
  const productsRoot = document.querySelector('#home-products');
  if (!categoriesRoot || !productsRoot) return;

  try {
    const response = await fetch('catalog.json?v=home-category-products-1');
    if (!response.ok) throw new Error('The collection is unavailable.');
    const catalog = await response.json();
    if (document.querySelector('#home-products') !== productsRoot) return;

    const products = Array.isArray(catalog) ? catalog.filter(product =>
      product && typeof product.id === 'string' && typeof product.name === 'string'
      && typeof product.image === 'string' && product.packs && Object.keys(product.packs).length
    ) : [];

    const grouped = new Map();
    for (const product of products) {
      const slug = categorySlug(product.category || product.category_name);
      if (!grouped.has(slug)) grouped.set(slug, []);
      grouped.get(slug).push(product);
    }

    const groups = Object.keys(HOME_CATEGORY_PRESENTATION).map(slug => {
      const categoryProducts = grouped.get(slug) || [];
      return {
        slug,
        title: categoryTitle(slug, categoryProducts),
        sectionId: 'category-' + slug,
        headingId: 'category-heading-' + slug,
        products: categoryProducts,
      };
    });
    for (const [slug, categoryProducts] of grouped) {
      if (HOME_CATEGORY_PRESENTATION[slug]) continue;
      groups.push({
        slug,
        title: categoryTitle(slug, categoryProducts),
        sectionId: 'category-' + slug,
        headingId: 'category-heading-' + slug,
        products: categoryProducts,
      });
    }

    categoriesRoot.replaceChildren(...groups.map(homeCategoryCard));
    if (!groups.length) {
      const empty = document.createElement('p');
      empty.className = 'home-products-status';
      empty.textContent = 'The collection is being refreshed. Please check back soon.';
      productsRoot.replaceChildren(empty);
      return;
    }
    productsRoot.replaceChildren(...groups.map(homeProductSection));
  } catch {
    if (document.querySelector('#home-products') !== productsRoot) return;
    categoriesRoot.replaceChildren();
    const status = document.createElement('p');
    status.className = 'home-products-status';
    status.setAttribute('role', 'status');
    status.textContent = 'The collection is taking a moment to load. Please try again soon.';
    productsRoot.replaceChildren(status);
  }
}

if (!window.__aakritiHomeProductsInitialized) {
  window.__aakritiHomeProductsInitialized = true;
  document.addEventListener('aakriti:page-enter', loadHomeProducts);
}
loadHomeProducts();

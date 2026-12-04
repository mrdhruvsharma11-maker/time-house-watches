(function () {
  const $ = (id) => document.getElementById(id);

  let settings = {
    shopName: 'Time House Watches',
    tagline: 'Handpicked watches, delivered to you',
    heroTitle: 'Time, with a point of view.',
    heroSubtitle: 'Explore considered styles from selected watch collections. Find a watch by brand or set your budget.',
    whatsapp: '918837898950',
    phone: '+91 88378 98950',
    email: 'hello@example.com',
    instagram: 'timehouse.sample',
    about: 'Time House Watches curates timeless wristwatches for every style and occasion.',
    currency: '₹',
    footer: '© 2026 Time House Watches.'
  };

  let allProducts = [];
  let homeHidden = [];
  let selectedWatch = null;
  let selectedQuantity = 1;
  let checkoutItems = [];
  let savedY = 0;

  let cart = JSON.parse(localStorage.getItem('th_cart_v1') || '[]');
  let wishlist = JSON.parse(localStorage.getItem('th_wish_v1') || '[]');

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function money(n) {
    return (settings.currency || '₹') + Number(n || 0).toLocaleString('en-IN');
  }

  function normalize(v) {
    return String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function showToast(msg) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function saveCart() {
    localStorage.setItem('th_cart_v1', JSON.stringify(cart));
    updateNavBadges();
  }

  function saveWishlist() {
    localStorage.setItem('th_wish_v1', JSON.stringify(wishlist));
    updateNavBadges();
  }

  function updateNavBadges() {
    const totalQty = cart.reduce((sum, item) => sum + (item.qty || 1), 0);
    if ($('cartCount')) $('cartCount').textContent = totalQty;
    if ($('wishCount')) $('wishCount').textContent = wishlist.length;
  }

  function getDiscountPct(p) {
    const price = Number(p.price) || 0;
    const mrp = Number(p.mrp) || Math.round(price * 1.35 / 50) * 50;
    if (mrp <= price || mrp <= 0) return 0;
    return Math.round(((mrp - price) / mrp) * 100);
  }

  function hasCat(p, c) {
    const aliases = {
      men: ['men', 'mens', "men's", 'men watches', 'mens watches'],
      women: ['women', 'womens', "women's", 'women watches', 'womens watches'],
      couple: ['couple', 'couples', 'couple collection'],
      automatic: ['automatic', 'automatic watches']
    };
    const wanted = String(c || '').toLowerCase();
    const accepted = aliases[wanted] || [wanted];
    const cats = Array.isArray(p.categories) ? p.categories : [];
    return cats.some((x) => accepted.includes(String(x).trim().toLowerCase()));
  }

  function uniqueProducts(list) {
    const seen = new Set();
    return list.filter((p) => {
      const key = p.id || (normalize(p.brand) + '|' + normalize(p.name));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function applySettings() {
    if ($('sn')) $('sn').textContent = settings.shopName || 'Time House Watches';
    if ($('tg')) $('tg').textContent = settings.tagline || '';
    if ($('heroTitle') && settings.heroTitle) $('heroTitle').textContent = settings.heroTitle;
    if ($('heroSubtitle') && settings.heroSubtitle) $('heroSubtitle').textContent = settings.heroSubtitle;
    if ($('ab')) $('ab').textContent = settings.about || '';
    if ($('ft')) $('ft').textContent = settings.footer || '© 2026 Time House Watches.';
    document.title = settings.shopName || 'Time House Watches';

    const phoneClean = String(settings.phone || '').replace(/\s/g, '');
    const waClean = String(settings.whatsapp || '').replace(/\D/g, '');
    if ($('cb')) {
      $('cb').innerHTML =
        `<a href="tel:${esc(phoneClean)}">Call: ${esc(settings.phone)}</a>` +
        `<a href="https://wa.me/${esc(waClean)}" target="_blank" rel="noopener">WhatsApp: ${esc(settings.phone)}</a>` +
        `<a href="mailto:${esc(settings.email)}">Email: ${esc(settings.email)}</a>` +
        `<a href="https://instagram.com/${esc(settings.instagram)}" target="_blank" rel="noopener">Instagram: @${esc(settings.instagram)}</a>`;
    }
  }

  function renderBrands() {
    const grid = $('brandGrid');
    if (!grid) return;
    const counts = new Map();
    allProducts.forEach((p) => {
      const b = String(p.brand || '').trim();
      if (!b) return;
      counts.set(b, (counts.get(b) || 0) + 1);
    });
    const preferredOrder = ['Tissot', 'Fossil', 'Casio', 'Dior', 'Daniel Wellington', 'Bvlgari', 'Rado', 'Omega', 'Rolex', 'Patek Philippe'];
    const brands = Array.from(counts.keys()).sort((a, b) => {
      const ia = preferredOrder.findIndex((x) => normalize(x) === normalize(a));
      const ib = preferredOrder.findIndex((x) => normalize(x) === normalize(b));
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b);
    });

    grid.innerHTML = brands.map((b) => {
      const count = counts.get(b) || 0;
      return `<button class="brand-tile" type="button" data-brand="${esc(b)}">${esc(b)}<small>${count} ${count === 1 ? 'Watch' : 'Watches'}</small></button>`;
    }).join('');

    grid.querySelectorAll('[data-brand]').forEach((btn) => {
      btn.addEventListener('click', () => showBrand(btn.dataset.brand));
    });
  }

  function createCardElement(p) {
    const c = document.createElement('div');
    c.className = 'card';
    const photos = Array.isArray(p.photos) ? p.photos : [];
    const image = photos.length
      ? `<img src="${esc(photos[0])}" alt="${esc(p.brand + ' ' + p.name)}" loading="lazy">`
      : `<span class="no-photo" aria-label="Photo not available">⌚</span>`;
    const disc = getDiscountPct(p);
    const mrp = Number(p.mrp) || Math.round((Number(p.price) || 0) * 1.35 / 50) * 50;
    const isWished = wishlist.includes(p.id);

    c.innerHTML = `
      <div class="img">
        ${disc > 0 ? `<span class="discount-badge">Save ${disc}%</span>` : ''}
        <button class="wish-btn ${isWished ? 'active' : ''}" type="button" aria-label="Toggle wishlist" title="Save to wishlist">${isWished ? '♥' : '♡'}</button>
        ${image}
      </div>
      <div class="info">
        <div class="brand">${esc(p.brand)}</div>
        <div class="name">${esc(p.name)}</div>
        <div class="price-row">
          <div class="price">${money(p.price)}</div>
          ${mrp > p.price ? `<span class="mrp">${money(mrp)}</span>` : ''}
        </div>
        <div class="card-actions">
          <button class="card-btn js-add-bag" type="button">Add to Bag</button>
          <button class="card-btn primary js-buy-now" type="button">Buy Now</button>
        </div>
      </div>`;

    c.addEventListener('click', (e) => {
      if (e.target.closest('.wish-btn')) {
        e.stopPropagation();
        toggleWishlist(p.id);
        return;
      }
      if (e.target.closest('.js-add-bag')) {
        e.stopPropagation();
        addToCart(p, 1);
        return;
      }
      if (e.target.closest('.js-buy-now')) {
        e.stopPropagation();
        openProduct(p, true);
        return;
      }
      openProduct(p, false);
    });

    return c;
  }

  function renderCatalog(list, title) {
    const target = $('secs');
    if (!target) return;
    let items = uniqueProducts(list);
    if (title === 'All Watches') {
      items = items.filter((p) => !p.hiddenOnHome && !homeHidden.includes(normalize(p.brand) + '|' + normalize(p.name)));
    }
    target.innerHTML = '';

    const heading = document.createElement('div');
    heading.className = 'section-head';
    heading.innerHTML = `<h2>${esc(title || 'Watch Collection')}</h2><p class="section-sub">${items.length} watch${items.length === 1 ? '' : 'es'} available</p>`;
    target.appendChild(heading);

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-results';
      empty.textContent = 'No matching watches found. Try another brand or a higher budget.';
      target.appendChild(empty);
      return;
    }

    const g = document.createElement('div');
    g.className = 'grid';
    target.appendChild(g);
    items.forEach((p) => g.appendChild(createCardElement(p)));
  }

  function exactBrandMatch(query, brand) {
    const q = normalize(query);
    const b = normalize(brand);
    return !!q && q === b;
  }

  function applyFilters() {
    const q = $('watchSearch').value.trim();
    const budget = $('budgetFilter').value;
    const normalizedQuery = normalize(q);
    const brandNames = [...new Set(allProducts.map((p) => p.brand))];
    const brandQuery = brandNames.find((b) => exactBrandMatch(q, b)) ||
      brandNames.find((b) => normalizedQuery.includes(normalize(b)));
    const typedPrice = (q.match(/[0-9][0-9,]*/g) || [])
      .map((v) => Number(v.replace(/,/g, '')))
      .filter((v) => Number.isFinite(v) && v > 0);
    const maxBudget = budget !== '' ? Number(budget) : (typedPrice.length ? Math.max(...typedPrice) : null);
    const textQuery = normalize(q.replace(/[0-9][0-9,]*/g, '').replace(/under|below|upto|up to|budget/gi, ' '));

    const result = uniqueProducts(allProducts).filter((p) => {
      const brand = normalize(p.brand);
      const name = normalize(p.name);
      const textMatch = !textQuery || (
        brandQuery ? brand === normalize(brandQuery) : (brand.includes(textQuery) || name.includes(textQuery))
      );
      const budgetMatch = maxBudget === null || Number(p.price) <= maxBudget;
      return textMatch && budgetMatch;
    });

    const label = brandQuery
      ? `${brandQuery} Watches`
      : (q ? 'Search Results' : `Watches within ${maxBudget === null ? 'any budget' : money(maxBudget)}`);

    renderCatalog(result, label);
    window.scrollTo({ top: $('secs').offsetTop - 72, behavior: 'smooth' });
  }

  function showCollection(category) {
    let result = allProducts.filter((p) => hasCat(p, category));
    if (!result.length && category === 'Automatic') {
      result = allProducts.filter((p) => /automatic/i.test((p.name || '') + ' ' + (p.features || '')));
    }
    const label = category === 'Men' ? 'Men’s Watches'
      : category === 'Women' ? 'Women’s Watches'
      : category === 'Couple' ? 'Couple Collection'
      : 'Automatic Watches';
    renderCatalog(result, label);
    closeMenu();
    window.scrollTo({ top: $('secs').offsetTop - 72, behavior: 'smooth' });
  }

  function showBrand(brand) {
    renderCatalog(allProducts.filter((p) => normalize(p.brand) === normalize(brand)), `${brand} Watches`);
    window.scrollTo({ top: $('secs').offsetTop - 72, behavior: 'smooth' });
  }

  function toggleWishlist(productId) {
    const idx = wishlist.indexOf(productId);
    if (idx >= 0) {
      wishlist.splice(idx, 1);
      showToast('Removed from Wishlist');
    } else {
      wishlist.push(productId);
      showToast('Saved to Wishlist');
    }
    saveWishlist();
    document.querySelectorAll('.card').forEach((card) => {
      const btn = card.querySelector('.wish-btn');
      if (!btn) return;
    });
    // Refresh current visible wishlist buttons without losing scroll
    renderCatalogCurrentOrRefreshIcons(productId);
  }

  function renderCatalogCurrentOrRefreshIcons(productId) {
    // Re-render only if wishlist drawer is open, otherwise update active button
    const active = wishlist.includes(productId);
    // Simple refresh of catalog if needed or keep it lightweight:
    const heading = $('secs')?.querySelector('h2')?.textContent || 'All Watches';
    if (heading === 'All Watches') renderCatalog(allProducts, 'All Watches');
  }

  function addToCart(p, qty) {
    const existing = cart.find((item) => item.id === p.id);
    if (existing) {
      existing.qty += qty;
    } else {
      cart.push({
        id: p.id,
        brand: p.brand,
        name: p.name,
        price: Number(p.price),
        photo: (p.photos && p.photos[0]) || '',
        qty: qty
      });
    }
    saveCart();
    showToast(`${p.name} added to your Bag`);
  }

  function buildDescription(w) {
    if (w.description && w.description.trim().length > 25 && !/being updated/i.test(w.description)) {
      return w.description;
    }
    return `Crafted for everyday distinction, the ${w.brand} ${w.name} pairs refined dial proportions with dependable timekeeping. Designed to sit comfortably on the wrist from formal occasions to daily wear.`;
  }

  function openProduct(w, jumpToCheckout) {
    selectedWatch = w;
    selectedQuantity = 1;
    const photos = Array.isArray(w.photos) ? w.photos : [];
    const slides = photos.length
      ? photos.map((src, i) => `<img src="${esc(src)}" alt="${esc(w.brand + ' ' + w.name)} photo ${i + 1}" draggable="false">`).join('')
      : `<div class="img"><span class="no-photo">⌚</span></div>`;
    const thumbs = photos.length > 1
      ? `<div class="gallery-thumbs">${photos.map((src, i) => `<img src="${esc(src)}" data-slide="${i}" class="${i === 0 ? 'active' : ''}" alt="Thumbnail ${i + 1}">`).join('')}</div>`
      : '';
    const gallery = photos.length
      ? `<div class="gallery"><div class="gallery-track" id="galleryTrack">${slides}</div>${thumbs}</div>`
      : slides;

    const featureItems = (w.features || '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    const featuresHtml = featureItems.length
      ? featureItems.map((x) => `<li>${esc(x)}</li>`).join('')
      : '<li>Precision quartz/mechanical movement</li><li>Scratch-resistant crystal &amp; water-resistant case</li><li>Signature Time House presentation box</li>';

    const disc = getDiscountPct(w);
    const mrp = Number(w.mrp) || Math.round((Number(w.price) || 0) * 1.35 / 50) * 50;

    let related = uniqueProducts(allProducts.filter((p) => p.id !== w.id && p.brand === w.brand)).slice(0, 4);
    if (related.length < 4) {
      related = related.concat(
        uniqueProducts(allProducts.filter((p) => p.id !== w.id && p.brand !== w.brand && Math.abs(Number(p.price) - Number(w.price)) <= 300)).slice(0, 4 - related.length)
      );
    }

    $('md').innerHTML = `
      <button class="back-link" type="button" id="detailBackTop">← Back to catalogue</button>
      ${gallery}
      <div class="body" id="productDetails">
        <div class="brand">${esc(w.brand)}</div>
        <h3>${esc(w.name)}</h3>
        <div class="detail-meta">
          <span class="pid-badge">ID: ${esc(w.id)}</span>
          <span class="stock-badge">${esc(w.stock || 'In Stock')}</span>
        </div>
        <div class="price-row">
          <div class="price">${money(w.price)}</div>
          ${mrp > w.price ? `<span class="mrp">${money(mrp)}</span>` : ''}
          ${disc > 0 ? `<span class="save-tag">${disc}% OFF</span>` : ''}
        </div>
        <p class="product-description">${esc(buildDescription(w))}</p>
        <h3 class="features-title">Specifications &amp; Highlights</h3>
        <ul class="feature-list">${featuresHtml}</ul>
        <div class="quantity-wrap">
          <button id="qtyMinus" type="button" aria-label="Decrease quantity" disabled>−</button>
          <output id="qtyVal">1</output>
          <button id="qtyPlus" type="button" aria-label="Increase quantity">+</button>
        </div>
        <div class="detail-cta-row">
          <button class="buy secondary" id="detailAddBag" type="button">Add to Bag</button>
          <button class="buy" id="detailBuyNow" type="button">Buy Now</button>
        </div>
        <button class="back-button" id="detailBackBottom" type="button">Continue Browsing</button>
      </div>

      <div class="body" id="customerFormWrap" hidden>
        <h3>Delivery &amp; Order Details</h3>
        <p class="form-note">Complete your shipping details below to confirm your order and send it on WhatsApp.</p>
        <form id="orderForm">
          <div class="form-note" id="orderSummaryText"></div>
          <label for="customerName">Full Name *</label>
          <input id="customerName" type="text" required placeholder="e.g. Aarav Sharma">
          <label for="customerPhone">Phone / WhatsApp Number *</label>
          <input id="customerPhone" type="tel" required placeholder="e.g. +91 98765 43210">
          <label for="customerAddress">Street Address / House No. *</label>
          <textarea id="customerAddress" rows="3" required placeholder="House/Flat No., Street, Landmark"></textarea>
          <div class="form-row-2">
            <div>
              <label for="customerCity">City *</label>
              <input id="customerCity" type="text" required placeholder="e.g. Mumbai">
            </div>
            <div>
              <label for="customerPincode">Pincode *</label>
              <input id="customerPincode" type="text" required placeholder="e.g. 400001">
            </div>
          </div>
          <label for="paymentMethod">Preferred Payment</label>
          <select id="paymentMethod">
            <option value="Cash on Delivery">Cash on Delivery (COD)</option>
            <option value="UPI / Online on WhatsApp">UPI / Online on WhatsApp</option>
          </select>
          <label for="customerNotes">Delivery Notes (Optional)</label>
          <input id="customerNotes" type="text" placeholder="Any gift note or timing preference">
          <button class="buy" id="confirmOrderBtn" type="submit">Confirm Order &amp; Open WhatsApp</button>
          <button class="back-button" id="checkoutBackBtn" type="button">Back to Watch Details</button>
        </form>
        <div class="order-success-box" id="orderSuccessBox" hidden></div>
      </div>

      <div id="relatedProducts">
        <h3>You May Also Like</h3>
        <div class="grid" id="relatedGrid"></div>
      </div>`;

    const relGrid = $('relatedGrid');
    if (related.length && relGrid) {
      related.forEach((rw) => relGrid.appendChild(createCardElement(rw)));
    } else if ($('relatedProducts')) {
      $('relatedProducts').hidden = true;
    }

    // Wire gallery thumbnails
    $('md').querySelectorAll('[data-slide]').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const idx = Number(thumb.dataset.slide);
        const track = $('galleryTrack');
        if (track) track.scrollTo({ left: idx * track.clientWidth, behavior: 'smooth' });
        $('md').querySelectorAll('[data-slide]').forEach((t) => t.classList.remove('active'));
        thumb.classList.add('active');
      });
    });

    // Wire quantity
    $('qtyMinus').onclick = () => changeQuantity(-1);
    $('qtyPlus').onclick = () => changeQuantity(1);
    $('detailAddBag').onclick = () => addToCart(selectedWatch, selectedQuantity);
    $('detailBuyNow').onclick = () => {
      checkoutItems = [{
        id: selectedWatch.id,
        brand: selectedWatch.brand,
        name: selectedWatch.name,
        price: Number(selectedWatch.price),
        qty: selectedQuantity
      }];
      showCustomerForm();
    };
    $('detailBackTop').onclick = closeM;
    $('detailBackBottom').onclick = closeM;
    $('checkoutBackBtn').onclick = () => {
      $('customerFormWrap').hidden = true;
      $('productDetails').hidden = false;
      if (related.length) $('relatedProducts').hidden = false;
    };
    $('orderForm').onsubmit = submitOrder;

    if (!document.body.classList.contains('detail-open')) {
      savedY = window.scrollY;
      history.pushState({ w: 1 }, '', '#watch');
    }
    $('ov').classList.add('open');
    document.body.classList.add('detail-open');
    window.scrollTo(0, 0);

    if (jumpToCheckout) {
      checkoutItems = [{
        id: w.id,
        brand: w.brand,
        name: w.name,
        price: Number(w.price),
        qty: 1
      }];
      showCustomerForm();
    }
  }

  function changeQuantity(delta) {
    selectedQuantity = Math.max(1, selectedQuantity + delta);
    if ($('qtyVal')) $('qtyVal').textContent = selectedQuantity;
    if ($('qtyMinus')) $('qtyMinus').disabled = selectedQuantity <= 1;
  }

  function showCustomerForm() {
    if (!checkoutItems.length && selectedWatch) {
      checkoutItems = [{
        id: selectedWatch.id,
        brand: selectedWatch.brand,
        name: selectedWatch.name,
        price: Number(selectedWatch.price),
        qty: selectedQuantity
      }];
    }
    const total = checkoutItems.reduce((sum, i) => sum + i.price * i.qty, 0);
    const lines = checkoutItems.map((i) => `${i.qty}× ${i.name} (${money(i.price * i.qty)})`).join(' • ');
    $('orderSummaryText').innerHTML = `<strong>Order Summary:</strong> ${esc(lines)}<br><strong>Total Payable:</strong> ${money(total)}`;
    $('productDetails').hidden = true;
    $('relatedProducts').hidden = true;
    $('customerFormWrap').hidden = false;
    $('orderSuccessBox').hidden = true;
    window.scrollTo(0, 0);
  }

  async function submitOrder(event) {
    event.preventDefault();
    const btn = $('confirmOrderBtn');
    btn.disabled = true;
    btn.textContent = 'Saving Order...';

    const customerName = $('customerName').value.trim();
    const phone = $('customerPhone').value.trim();
    const address = $('customerAddress').value.trim();
    const city = $('customerCity').value.trim();
    const pincode = $('customerPincode').value.trim();
    const paymentMethod = $('paymentMethod').value;
    const notes = $('customerNotes').value.trim();
    const totalAmount = checkoutItems.reduce((sum, i) => sum + i.price * i.qty, 0);

    const payload = {
      customerName,
      phone,
      address,
      city,
      pincode,
      paymentMethod,
      notes,
      items: checkoutItems,
      totalAmount
    };

    let savedOrder = null;
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) savedOrder = await res.json();
    } catch (err) {
      console.error('Order API error:', err);
    }

    const orderId = savedOrder?.id || ('ORD-' + Date.now().toString(36).toUpperCase());
    const itemLines = checkoutItems.map((i) => `• ${i.name} (ID: ${i.id}) × ${i.qty} = ${money(i.price * i.qty)}`).join('\n');
    const waText =
      `Hello Time House Watches! New Order *${orderId}*\n\n` +
      `*Items:*\n${itemLines}\n*Total:* ${money(totalAmount)}\n*Payment:* ${paymentMethod}\n\n` +
      `*Customer Details:*\nName: ${customerName}\nPhone: ${phone}\nAddress: ${address}, ${city} - ${pincode}` +
      (notes ? `\nNotes: ${notes}` : '');

    const waClean = String(settings.whatsapp || '918837898950').replace(/\D/g, '');
    const waUrl = `https://wa.me/${waClean}?text=${encodeURIComponent(waText)}`;

    $('orderSuccessBox').hidden = false;
    $('orderSuccessBox').innerHTML = `
      <strong>Order Confirmed! (${esc(orderId)})</strong><br>
      Your order has been saved to our store database. Click below if WhatsApp did not open automatically:<br><br>
      <a class="buy" href="${esc(waUrl)}" target="_blank" rel="noopener">Open WhatsApp Order</a>`;

    // Clear bag if checking out from bag
    if (checkoutItems.length > 1 || (cart.length && checkoutItems.every((ci) => cart.some((c) => c.id === ci.id)))) {
      cart = [];
      saveCart();
    }

    btn.disabled = false;
    btn.textContent = 'Confirm Order & Open WhatsApp';
    window.open(waUrl, '_blank', 'noopener');
  }

  function hidePage() {
    $('ov').classList.remove('open');
    document.body.classList.remove('detail-open');
    selectedWatch = null;
    window.scrollTo(0, savedY);
  }

  function closeM() {
    if (history.state && history.state.w) history.back();
    else hidePage();
  }

  window.addEventListener('popstate', () => {
    if ($('ov').classList.contains('open')) hidePage();
  });

  // Slide-in Drawer (Bag & Wishlist)
  function openDrawer(mode) {
    const drawer = $('drawer');
    const shade = $('drawerShade');
    const body = $('drawerBody');
    const foot = $('drawerFoot');
    $('drawerTitle').textContent = mode === 'wishlist' ? 'Your Wishlist' : 'Your Shopping Bag';

    if (mode === 'wishlist') {
      foot.hidden = true;
      const wishedProducts = allProducts.filter((p) => wishlist.includes(p.id));
      if (!wishedProducts.length) {
        body.innerHTML = '<p style="color:var(--muted);padding:20px 0;">Your wishlist is empty. Tap the heart icon on any watch to save it.</p>';
      } else {
        body.innerHTML = wishedProducts.map((p) => `
          <div class="drawer-item">
            <img src="${esc((p.photos && p.photos[0]) || '')}" alt="${esc(p.name)}">
            <div class="drawer-item-info">
              <div class="drawer-item-title">${esc(p.name)}</div>
              <div class="drawer-item-price">${money(p.price)}</div>
              <div class="drawer-qty">
                <button type="button" class="js-wish-view" data-id="${esc(p.id)}" style="width:auto;padding:2px 8px;">View</button>
                <button type="button" class="js-wish-remove" data-id="${esc(p.id)}" style="width:auto;padding:2px 8px;">Remove</button>
              </div>
            </div>
          </div>`).join('');

        body.querySelectorAll('.js-wish-view').forEach((b) => {
          b.onclick = () => {
            closeDrawer();
            const prod = allProducts.find((x) => x.id === b.dataset.id);
            if (prod) openProduct(prod, false);
          };
        });
        body.querySelectorAll('.js-wish-remove').forEach((b) => {
          b.onclick = () => {
            toggleWishlist(b.dataset.id);
            openDrawer('wishlist');
          };
        });
      }
    } else {
      if (!cart.length) {
        foot.hidden = true;
        body.innerHTML = '<p style="color:var(--muted);padding:20px 0;">Your bag is empty. Add watches to proceed to checkout.</p>';
      } else {
        foot.hidden = false;
        const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
        $('drawerTotal').textContent = money(total);
        body.innerHTML = cart.map((i) => `
          <div class="drawer-item">
            <img src="${esc(i.photo || '')}" alt="${esc(i.name)}">
            <div class="drawer-item-info">
              <div class="drawer-item-title">${esc(i.name)}</div>
              <div class="drawer-item-price">${money(i.price)} × ${i.qty}</div>
              <div class="drawer-qty">
                <button type="button" class="js-cart-dec" data-id="${esc(i.id)}">−</button>
                <span>${i.qty}</span>
                <button type="button" class="js-cart-inc" data-id="${esc(i.id)}">+</button>
                <button type="button" class="js-cart-del" data-id="${esc(i.id)}" style="width:auto;padding:0 8px;margin-left:6px;">Remove</button>
              </div>
            </div>
          </div>`).join('');

        body.querySelectorAll('.js-cart-dec').forEach((b) => {
          b.onclick = () => {
            const item = cart.find((x) => x.id === b.dataset.id);
            if (item) {
              item.qty -= 1;
              if (item.qty <= 0) cart = cart.filter((x) => x.id !== b.dataset.id);
              saveCart();
              openDrawer('cart');
            }
          };
        });
        body.querySelectorAll('.js-cart-inc').forEach((b) => {
          b.onclick = () => {
            const item = cart.find((x) => x.id === b.dataset.id);
            if (item) { item.qty += 1; saveCart(); openDrawer('cart'); }
          };
        });
        body.querySelectorAll('.js-cart-del').forEach((b) => {
          b.onclick = () => {
            cart = cart.filter((x) => x.id !== b.dataset.id);
            saveCart();
            openDrawer('cart');
          };
        });
      }
    }

    drawer.classList.add('open');
    shade.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
  }

  function closeDrawer() {
    $('drawer').classList.remove('open');
    $('drawerShade').classList.remove('open');
    $('drawer').setAttribute('aria-hidden', 'true');
  }

  // Menu & Search Controls
  function openMenu() {
    $('sideMenu').classList.add('open');
    $('menuShade').classList.add('open');
    $('sideMenu').setAttribute('aria-hidden', 'false');
    $('menuToggle').setAttribute('aria-expanded', 'true');
  }

  function closeMenu() {
    $('sideMenu').classList.remove('open');
    $('menuShade').classList.remove('open');
    $('sideMenu').setAttribute('aria-hidden', 'true');
    $('menuToggle').setAttribute('aria-expanded', 'false');
  }

  $('menuToggle').onclick = openMenu;
  $('menuClose').onclick = closeMenu;
  $('menuShade').onclick = closeMenu;
  document.querySelectorAll('[data-menu-close]').forEach((el) => el.addEventListener('click', closeMenu));
  if ($('menuAllWatches')) $('menuAllWatches').addEventListener('click', () => renderCatalog(allProducts, 'All Watches'));

  // Secret Admin access: 10 rapid taps/clicks on footer text opens admin.html
  if ($('ft')) {
    let ftClicks = 0, ftTimer = null;
    $('ft').addEventListener('click', () => {
      ftClicks += 1;
      clearTimeout(ftTimer);
      ftTimer = setTimeout(() => { ftClicks = 0; }, 2500);
      if (ftClicks >= 10) {
        ftClicks = 0;
        window.location.href = 'admin.html';
      }
    });
  }

  $('wishlistOpenBtn').onclick = () => openDrawer('wishlist');
  $('cartOpenBtn').onclick = () => openDrawer('cart');
  $('drawerClose').onclick = closeDrawer;
  $('drawerShade').onclick = closeDrawer;
  $('drawerCheckoutBtn').onclick = () => {
    if (!cart.length) return;
    const firstProd = allProducts.find((p) => p.id === cart[0].id) || allProducts[0];
    closeDrawer();
    if (!firstProd) return;
    openProduct(firstProd, false);
    checkoutItems = cart.map((c) => ({ ...c }));
    showCustomerForm();
  };

  $('searchToggle').onclick = () => {
    const panel = $('searchPanel');
    const open = !panel.classList.contains('open');
    panel.classList.toggle('open', open);
    $('searchToggle').setAttribute('aria-expanded', String(open));
  };
  $('applySearch').onclick = applyFilters;
  $('clearSearch').onclick = () => {
    $('watchSearch').value = '';
    $('categoryFilter').value = '';
    $('budgetFilter').value = '';
    renderCatalog(allProducts, 'All Watches');
  };
  $('watchSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyFilters(); });
  $('budgetFilter').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyFilters(); });
  $('categoryFilter').style.display = 'none';
  document.querySelectorAll('[data-collection]').forEach((el) => {
    el.addEventListener('click', () => showCollection(el.dataset.collection));
  });

  // Luxury cursor + card 3D tilt + reveal
  (function initInteractions() {
    const fine = window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches;
    if (fine) {
      const cursor = document.createElement('div');
      cursor.id = 'luxCursor';
      cursor.textContent = 'VIEW';
      document.body.appendChild(cursor);
      let raf = 0, px = 0, py = 0;
      document.addEventListener('pointermove', (e) => {
        px = e.clientX; py = e.clientY;
        if (!raf) raf = requestAnimationFrame(() => { cursor.style.left = px + 'px'; cursor.style.top = py + 'px'; raf = 0; });
        const card = e.target.closest('.card');
        if (card) {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
          card.style.transform = `translateY(-6px) rotateX(${((0.5 - y) * 5).toFixed(2)}deg) rotateY(${((x - 0.5) * 6).toFixed(2)}deg)`;
          cursor.classList.toggle('active', !e.target.closest('button'));
        } else {
          cursor.classList.remove('active');
          document.querySelectorAll('.card[style*="rotateX"]').forEach((c) => { c.style.transform = ''; });
        }
      }, { passive: true });
    }

    const observe = () => {
      const items = document.querySelectorAll('main section, main .hero, main #searchBar');
      if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      document.body.classList.add('reveal-ready');
      items.forEach((el) => {
        if (el.dataset.reveal) return;
        el.dataset.reveal = '1';
        el.classList.add('reveal-item');
      });
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
      items.forEach((el) => { if (!el.classList.contains('is-visible')) io.observe(el); });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observe);
    else observe();
  })();

  // 3D Hero Watch interaction
  (function initHeroWatch3D() {
    const stage = $('watchStage');
    if (!stage) return;
    const w = $('watch3d'), glow = $('wGlow'), ring = $('wRing'), shadow = $('wShadow'), shine = $('wShine'), img = $('watchImg');
    function setMask() {
      const u = 'url(' + img.src + ')';
      shine.style.webkitMaskImage = u;
      shine.style.maskImage = u;
    }
    if (img.complete) setMask();
    else img.addEventListener('load', setMask);

    let MAX = 32, tx = 0, ty = 0, cx = 0, cy = 0, dragging = false, idle = true, t0 = performance.now(), relTimer = null;
    const isTouch = matchMedia('(pointer:coarse)').matches;
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    function setTarget(px, py) { ty = px * MAX * 1.25; tx = -py * MAX * 0.8; idle = false; }
    function render() {
      if (idle) { const t = (performance.now() - t0) / 1000; tx = Math.sin(t * 0.8) * 5; ty = Math.sin(t * 0.6) * 12; }
      cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
      w.style.transform = `rotateX(${cx.toFixed(2)}deg) rotateY(${cy.toFixed(2)}deg)`;
      const nx = cy / MAX, ny = cx / MAX;
      glow.style.marginLeft = (-nx * 26) + 'px';
      glow.style.marginTop = (ny * 22) + 'px';
      ring.style.transform = `translate(${nx * 14}px,${-ny * 12}px) rotateX(${cx * 0.6}deg) rotateY(${cy * 0.6}deg)`;
      shadow.style.transform = `translateX(${-nx * 40}px) scaleX(${1 - Math.abs(nx) * 0.25})`;
      shine.style.setProperty('--sx', (50 + nx * 60) + '%');
      shine.style.setProperty('--sy', (40 - ny * 60) + '%');
      requestAnimationFrame(render);
    }
    function reset() { tx = 0; ty = 0; idle = true; t0 = performance.now(); }
    function rel(e) { const r = stage.getBoundingClientRect(); return [((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2]; }
    const hero = stage.closest('.hero') || stage;
    hero.addEventListener('mousemove', (e) => {
      if (isTouch) return;
      const r = stage.getBoundingClientRect();
      const px = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth * 0.45)));
      const py = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (window.innerHeight * 0.45)));
      setTarget(px, py);
    });
    hero.addEventListener('mouseleave', () => { if (!isTouch) reset(); });
    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      dragging = true;
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      clearTimeout(relTimer);
      const a = rel(e);
      setTarget(a[0] * 1.4, a[1] * 1.4);
    });
    stage.addEventListener('pointermove', (e) => {
      if (dragging && e.pointerType !== 'mouse') {
        const a = rel(e);
        setTarget(a[0] * 1.4, a[1] * 1.4);
      }
    });
    ['pointerup', 'pointercancel'].forEach((ev) => {
      stage.addEventListener(ev, () => {
        if (dragging) { dragging = false; relTimer = setTimeout(reset, 1500); }
      });
    });
    if (!reduce) render();
  })();

  // Bootstrap from backend API (MongoDB / JSON fallback)
  async function initStore() {
    updateNavBadges();
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load catalog');
      const data = await res.json();
      settings = { ...settings, ...(data.settings || {}) };
      homeHidden = Array.isArray(data.homeHidden) ? data.homeHidden : [];
      allProducts = Array.isArray(data.products) ? data.products : [];
      applySettings();
      renderBrands();
      renderCatalog(allProducts, 'All Watches');
    } catch (err) {
      console.error(err);
      if ($('secs')) $('secs').innerHTML = '<div class="empty-results">Unable to connect to store server. Please refresh.</div>';
    }
  }

  initStore();
})();

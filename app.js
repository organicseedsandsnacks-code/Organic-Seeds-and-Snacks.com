/**
 * Organic Seeds & Snacks — Storefront Interactivity, PKR Pricing, Cart & Checkout
 */

(() => {
  'use strict';

  const DATA = window.DRY_FRUITS_DATA;
  const FREE_SHIPPING_THRESHOLD = 5000;
  const STANDARD_SHIPPING_FEE = 250;
  const EXPRESS_SHIPPING_FEE = 550;
  const STORAGE_CART_KEY = 'oss_pantry_cart_pkr_v1';
  const STORAGE_PROMO_KEY = 'oss_pantry_promo_pkr_v1';

  const state = {
    activeCategory: 'All Products',
    activeTags: new Set(),
    searchQuery: '',
    sortBy: 'featured',
    selectedPackIdx: {}, // productId -> pack index
    cart: loadCart(),
    promoCode: loadPromo(),
    mixTinGrams: 500,
    mixScoops: {} // ingredientId -> count (each scoop = 100g)
  };

  // Initialize default pack index (0 = 250g / base pack)
  DATA.products.forEach((p) => {
    state.selectedPackIdx[p.id] = 0;
  });

  // DOM References
  const el = {
    categoryTabs: document.getElementById('category-tabs'),
    dietaryChips: document.getElementById('dietary-chips'),
    sortSelect: document.getElementById('sort-select'),
    headerSearch: document.getElementById('header-search'),
    resultsCount: document.getElementById('results-count'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    emptyResetBtn: document.getElementById('empty-reset-btn'),
    productGrid: document.getElementById('product-grid'),
    emptyState: document.getElementById('empty-state'),
    nutritionTableBody: document.getElementById('nutrition-table-body'),

    // Mix builder
    tinSizeBtns: document.querySelectorAll('.tin-size-btn'),
    mixIngredientsGrid: document.getElementById('mix-ingredients-grid'),
    mixWeightPill: document.getElementById('mix-weight-pill'),
    mixProgressFill: document.getElementById('mix-progress-fill'),
    mixHelperText: document.getElementById('mix-helper-text'),
    mixSelectedList: document.getElementById('mix-selected-list'),
    mixKcal: document.getElementById('mix-kcal'),
    mixProtein: document.getElementById('mix-protein'),
    mixFiber: document.getElementById('mix-fiber'),
    mixTotalPrice: document.getElementById('mix-total-price'),
    addMixBtn: document.getElementById('add-mix-to-cart-btn'),
    presetMixBtn: document.getElementById('preset-mix-btn'),

    // Cart Drawer
    openCartBtn: document.getElementById('open-cart-btn'),
    closeCartBtn: document.getElementById('close-cart-btn'),
    cartBackdrop: document.getElementById('cart-backdrop'),
    cartDrawer: document.getElementById('cart-drawer'),
    headerCartCount: document.getElementById('header-cart-count'),
    drawerItemCount: document.getElementById('drawer-item-count'),
    shippingMeterText: document.getElementById('shipping-meter-text'),
    shippingFill: document.getElementById('shipping-fill'),
    cartItemsContainer: document.getElementById('cart-items-container'),
    promoForm: document.getElementById('promo-form'),
    promoInput: document.getElementById('promo-input'),
    promoFeedback: document.getElementById('promo-feedback'),
    copyPromoBtn: document.getElementById('copy-promo-btn'),
    cartSubtotal: document.getElementById('cart-subtotal'),
    discountRow: document.getElementById('discount-row'),
    cartDiscount: document.getElementById('cart-discount'),
    cartShipping: document.getElementById('cart-shipping'),
    cartTotal: document.getElementById('cart-total'),
    checkoutBtn: document.getElementById('checkout-btn'),

    // Quick View Modal
    qvBackdrop: document.getElementById('quickview-backdrop'),
    qvModal: document.getElementById('quickview-modal'),
    closeQvBtn: document.getElementById('close-qv-btn'),
    qvContent: document.getElementById('qv-content'),

    // Checkout Modal
    checkoutBackdrop: document.getElementById('checkout-backdrop'),
    checkoutModal: document.getElementById('checkout-modal'),
    closeCheckoutBtn: document.getElementById('close-checkout-btn'),
    checkoutView: document.getElementById('checkout-view'),
    receiptView: document.getElementById('receipt-view'),
    checkoutForm: document.getElementById('checkout-form'),
    checkoutItemsList: document.getElementById('checkout-items-list'),
    coSubtotal: document.getElementById('co-subtotal'),
    coDiscountRow: document.getElementById('co-discount-row'),
    coDiscount: document.getElementById('co-discount'),
    coShipping: document.getElementById('co-shipping'),
    coTotal: document.getElementById('co-total'),

    toast: document.getElementById('toast')
  };

  let toastTimer = null;

  // Helpers
  function formatCurrency(num) {
    return `PKR ${Math.round(num).toLocaleString('en-PK')}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    el.toast.textContent = message;
    el.toast.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2800);
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(state.cart));
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadPromo() {
    try {
      return localStorage.getItem(STORAGE_PROMO_KEY) || '';
    } catch {
      return '';
    }
  }

  function savePromo(code) {
    try {
      localStorage.setItem(STORAGE_PROMO_KEY, code);
    } catch {
      // Ignore storage errors
    }
  }

  // Filter & Sort Products
  function getFilteredProducts() {
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = DATA.products.filter((product) => {
      const matchesCat =
        state.activeCategory === 'All Products' ||
        product.category === state.activeCategory;

      const matchesTags =
        state.activeTags.size === 0 ||
        Array.from(state.activeTags).every((tag) => product.tags.includes(tag));

      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.origin.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q);

      return matchesCat && matchesTags && matchesQuery;
    });

    const sorted = [...filtered];
    if (state.sortBy === 'price-asc') {
      sorted.sort((a, b) => a.packs[0].price - b.packs[0].price);
    } else if (state.sortBy === 'price-desc') {
      sorted.sort((a, b) => b.packs[0].price - a.packs[0].price);
    } else if (state.sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    }

    return sorted;
  }

  // Render Category Tabs & Dietary Chips
  function renderControls() {
    el.categoryTabs.innerHTML = DATA.categories
      .map((cat) => {
        const active = state.activeCategory === cat;
        return `<button type="button" class="cat-tab ${active ? 'active' : ''}" role="tab" aria-selected="${active}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
      })
      .join('');

    el.dietaryChips.innerHTML = DATA.dietaryTags
      .map((tag) => {
        const active = state.activeTags.has(tag);
        return `<button type="button" class="diet-chip ${active ? 'active' : ''}" aria-pressed="${active}" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`;
      })
      .join('');
  }

  // Render Product Catalog
  function renderProducts() {
    const items = getFilteredProducts();
    const hasFilters =
      state.activeCategory !== 'All Products' ||
      state.activeTags.size > 0 ||
      state.searchQuery.trim().length > 0;

    el.resetFiltersBtn.classList.toggle('hidden', !hasFilters);
    el.resultsCount.textContent = `Showing ${items.length} ${items.length === 1 ? 'product' : 'products'}`;

    if (items.length === 0) {
      el.productGrid.innerHTML = '';
      el.emptyState.classList.remove('hidden');
      return;
    }

    el.emptyState.classList.add('hidden');

    el.productGrid.innerHTML = items
      .map((product) => {
        const packIdx = state.selectedPackIdx[product.id] ?? 0;
        const activePack = product.packs[packIdx];

        const packButtons = product.packs
          .map(
            (pack, idx) => `
              <button
                type="button"
                class="pack-btn ${idx === packIdx ? 'active' : ''}"
                data-pack-product="${product.id}"
                data-pack-idx="${idx}"
                aria-pressed="${idx === packIdx}"
              >
                ${escapeHtml(pack.label)}
              </button>
            `
          )
          .join('');

        const tagsHtml = product.tags
          .map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`)
          .join('');

        const savingsHtml = activePack.savingsPct
          ? `<small>Save ${activePack.savingsPct}% bulk</small>`
          : `<small>${escapeHtml(product.nutritionPer100g.calories)} kcal / 100g</small>`;

        return `
          <article class="product-card" data-product-id="${product.id}">
            <div class="product-media">
              <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" width="480" height="480" loading="lazy" />
              <span class="product-badge">${escapeHtml(product.badge)}</span>
              <button type="button" class="quickview-trigger" data-quickview="${product.id}">
                Nutrition &amp; Details
              </button>
            </div>
            <div class="product-body">
              <div class="product-meta-top">
                <span>${escapeHtml(product.category)}</span>
                <span class="product-rating">&#9733; ${product.rating.toFixed(1)} <span>(${product.reviews})</span></span>
              </div>
              <h3 class="product-title">${escapeHtml(product.name)}</h3>
              <p class="product-desc">${escapeHtml(product.description)}</p>
              <div class="product-tags">${tagsHtml}</div>

              <div class="pack-selector" role="group" aria-label="Pack weight for ${escapeHtml(product.name)}">
                ${packButtons}
              </div>

              <div class="product-footer">
                <div class="price-block">
                  <strong>${formatCurrency(activePack.price)}</strong>
                  ${savingsHtml}
                </div>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-add-product="${product.id}"
                >
                  Add to Bag
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // Render Nutrition Table
  function renderNutritionTable() {
    const rows = DATA.products
      .map(
        (p) => `
          <tr>
            <td><strong>${escapeHtml(p.name)}</strong></td>
            <td>${escapeHtml(p.category)}</td>
            <td>${p.nutritionPer100g.calories} kcal</td>
            <td>${escapeHtml(p.nutritionPer100g.protein)}</td>
            <td>${escapeHtml(p.nutritionPer100g.fiber)}</td>
            <td>${escapeHtml(p.nutritionPer100g.highlight)}</td>
            <td>${escapeHtml(p.ritual)}</td>
          </tr>
        `
      )
      .join('');

    el.nutritionTableBody.innerHTML = rows;
  }

  // Custom Mix Builder Logic
  function getMixStats() {
    const maxScoops = state.mixTinGrams / 100;
    let totalScoops = 0;
    let rawPrice = 0;
    let totalKcal = 0;
    let totalProtein = 0;
    let totalFiber = 0;
    const chosen = [];

    DATA.mixIngredients.forEach((ing) => {
      const count = state.mixScoops[ing.id] || 0;
      if (count > 0) {
        totalScoops += count;
        rawPrice += count * ing.pricePer100g;
        totalKcal += count * ing.kcal;
        totalProtein += count * ing.protein;
        totalFiber += count * ing.fiber;
        chosen.push({ ...ing, count, grams: count * 100 });
      }
    });

    const discountMultiplier = state.mixTinGrams === 1000 ? 0.9 : 1;
    const finalPrice = Math.round(rawPrice * discountMultiplier);
    const avgKcal = totalScoops ? Math.round(totalKcal / totalScoops) : 0;
    const avgProtein = totalScoops ? (totalProtein / totalScoops).toFixed(1) : '0';
    const avgFiber = totalScoops ? (totalFiber / totalScoops).toFixed(1) : '0';

    return {
      maxScoops,
      totalScoops,
      totalGrams: totalScoops * 100,
      remainingScoops: maxScoops - totalScoops,
      finalPrice,
      avgKcal,
      avgProtein,
      avgFiber,
      chosen
    };
  }

  function renderMixBuilder() {
    const stats = getMixStats();

    el.tinSizeBtns.forEach((btn) => {
      const grams = Number(btn.dataset.tinGrams);
      const isActive = grams === state.mixTinGrams;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    el.mixIngredientsGrid.innerHTML = DATA.mixIngredients
      .map((ing) => {
        const count = state.mixScoops[ing.id] || 0;
        const canAdd = stats.remainingScoops > 0;
        return `
          <div class="mix-item-card">
            <div class="mix-item-info">
              <strong>${escapeHtml(ing.name)}</strong>
              <span>${ing.kcal} kcal / 100g</span>
              <div class="mix-item-price">${formatCurrency(ing.pricePer100g)} / 100g scoop</div>
            </div>
            <div class="qty-stepper" aria-label="${escapeHtml(ing.name)} scoops">
              <button type="button" data-mix-dec="${ing.id}" ${count === 0 ? 'disabled' : ''} aria-label="Remove 100g of ${escapeHtml(ing.name)}">&minus;</button>
              <span>${count}</span>
              <button type="button" data-mix-inc="${ing.id}" ${!canAdd ? 'disabled' : ''} aria-label="Add 100g of ${escapeHtml(ing.name)}">+</button>
            </div>
          </div>
        `;
      })
      .join('');

    const pct = Math.min(100, (stats.totalGrams / state.mixTinGrams) * 100);
    el.mixWeightPill.textContent = `${stats.totalGrams}g / ${state.mixTinGrams}g`;
    el.mixProgressFill.style.width = `${pct}%`;

    if (stats.remainingScoops === 0) {
      el.mixHelperText.textContent = `Your ${state.mixTinGrams}g tin is full and ready to seal!`;
    } else {
      el.mixHelperText.textContent = `Add ${stats.remainingScoops} more ${stats.remainingScoops === 1 ? 'scoop' : 'scoops'} (100g each) to fill your tin.`;
    }

    if (stats.chosen.length === 0) {
      el.mixSelectedList.innerHTML = `<li style="color: var(--ink-muted); border: none;">No scoops selected yet.</li>`;
    } else {
      el.mixSelectedList.innerHTML = stats.chosen
        .map(
          (item) => `
            <li>
              <span>${escapeHtml(item.name)} (${item.grams}g)</span>
              <strong>${formatCurrency(item.pricePer100g * item.count)}</strong>
            </li>
          `
        )
        .join('');
    }

    el.mixKcal.textContent = String(stats.avgKcal);
    el.mixProtein.textContent = `${stats.avgProtein}g`;
    el.mixFiber.textContent = `${stats.avgFiber}g`;
    el.mixTotalPrice.textContent = formatCurrency(stats.finalPrice);
    el.addMixBtn.disabled = stats.remainingScoops !== 0;
  }

  // Cart Calculations & Rendering
  function getCartMetrics(deliveryMethod = 'standard') {
    const totalCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = state.cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const hasPromo = state.promoCode === 'HARVEST10';
    const discount = hasPromo ? Math.round(subtotal * 0.1) : 0;
    const discountedSubtotal = Math.max(0, subtotal - discount);

    let shipping = 0;
    if (subtotal > 0) {
      if (deliveryMethod === 'express') {
        shipping = EXPRESS_SHIPPING_FEE;
      } else {
        shipping = discountedSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
      }
    }

    const total = discountedSubtotal + shipping;
    const toFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - discountedSubtotal);

    return {
      totalCount,
      subtotal,
      discount,
      discountedSubtotal,
      shipping,
      total,
      toFreeShipping,
      hasPromo
    };
  }

  function renderCart() {
    const metrics = getCartMetrics();

    el.headerCartCount.textContent = String(metrics.totalCount);
    el.drawerItemCount.textContent = `(${metrics.totalCount})`;

    // Free shipping meter
    const shipPct = Math.min(100, (metrics.discountedSubtotal / FREE_SHIPPING_THRESHOLD) * 100);
    el.shippingFill.style.width = `${shipPct}%`;
    if (metrics.discountedSubtotal >= FREE_SHIPPING_THRESHOLD) {
      el.shippingMeterText.innerHTML = `<strong>Unlocked!</strong> You qualify for complimentary delivery.`;
    } else {
      el.shippingMeterText.innerHTML = `Add <strong>${formatCurrency(metrics.toFreeShipping)}</strong> more for complimentary delivery.`;
    }

    // Cart items
    if (state.cart.length === 0) {
      el.cartItemsContainer.innerHTML = `
        <div class="cart-empty">
          <p>Your pantry bag is currently empty.</p>
          <p style="font-size: 0.85rem;">Explore Organic Seeds &amp; Snacks jars, kraft pouches, or craft a custom blend.</p>
        </div>
      `;
    } else {
      el.cartItemsContainer.innerHTML = state.cart
        .map(
          (item) => `
            <div class="cart-item" data-cart-key="${escapeHtml(item.key)}">
              <img class="cart-item-img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" width="68" height="68" />
              <div>
                <div class="cart-item-top">
                  <span class="cart-item-title">${escapeHtml(item.name)}</span>
                  <strong>${formatCurrency(item.unitPrice * item.qty)}</strong>
                </div>
                <p class="cart-item-variant">${escapeHtml(item.variantLabel)}</p>
                <div class="cart-item-actions">
                  <div class="qty-stepper">
                    <button type="button" data-cart-dec="${escapeHtml(item.key)}" aria-label="Decrease quantity">&minus;</button>
                    <span>${item.qty}</span>
                    <button type="button" data-cart-inc="${escapeHtml(item.key)}" aria-label="Increase quantity">+</button>
                  </div>
                  <button type="button" class="remove-item-btn" data-cart-remove="${escapeHtml(item.key)}">Remove</button>
                </div>
              </div>
            </div>
          `
        )
        .join('');
    }

    // Promo feedback
    if (metrics.hasPromo) {
      el.promoInput.value = 'HARVEST10';
      el.promoFeedback.textContent = 'HARVEST10 applied: 10% pantry discount active.';
      el.promoFeedback.className = 'promo-feedback ok';
    }

    // Totals
    el.cartSubtotal.textContent = formatCurrency(metrics.subtotal);
    el.discountRow.classList.toggle('hidden', !metrics.hasPromo || metrics.discount <= 0);
    el.cartDiscount.textContent = `-${formatCurrency(metrics.discount)}`;
    el.cartShipping.textContent =
      metrics.subtotal === 0 ? 'PKR 0' : metrics.shipping === 0 ? 'Free' : formatCurrency(metrics.shipping);
    el.cartTotal.textContent = formatCurrency(metrics.total);
    el.checkoutBtn.disabled = state.cart.length === 0;
  }

  function addToCart({ key, id, name, variantLabel, unitPrice, image }) {
    const existing = state.cart.find((item) => item.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ key, id, name, variantLabel, unitPrice, image, qty: 1 });
    }
    saveCart();
    renderCart();
  }

  // Drawer & Modal Controls
  function openCartDrawer() {
    el.cartBackdrop.classList.remove('hidden');
    el.cartDrawer.classList.remove('hidden');
    el.closeCartBtn.focus();
  }

  function closeCartDrawer() {
    el.cartBackdrop.classList.add('hidden');
    el.cartDrawer.classList.add('hidden');
  }

  function openQuickView(productId) {
    const product = DATA.products.find((p) => p.id === productId);
    if (!product) return;

    const packIdx = state.selectedPackIdx[product.id] ?? 0;
    const activePack = product.packs[packIdx];
    const n = product.nutritionPer100g;

    el.qvContent.innerHTML = `
      <div class="qv-image">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" width="480" height="480" />
      </div>
      <div class="qv-details">
        <span class="section-kicker">${escapeHtml(product.origin)} &bull; ${escapeHtml(product.category)}</span>
        <h2 id="qv-title">${escapeHtml(product.name)}</h2>
        <p style="color: var(--ink-secondary); margin: 0 0 0.75rem;">${escapeHtml(product.description)}</p>
        <p style="font-size: 0.88rem; margin: 0 0 0.35rem;"><strong>Tasting Notes:</strong> ${escapeHtml(product.tastingNotes)}</p>
        <p style="font-size: 0.88rem; margin: 0 0 0.35rem;"><strong>Daily Ritual:</strong> ${escapeHtml(product.ritual)}</p>
        <p style="font-size: 0.88rem; margin: 0;"><strong>Storage:</strong> ${escapeHtml(product.storageTip)}</p>

        <div class="qv-nutrition-box">
          <h3>Nutrition Facts (per 100g) &bull; ${escapeHtml(n.highlight)}</h3>
          <div class="qv-macro-grid">
            <div><strong>${n.calories}</strong><span>Calories</span></div>
            <div><strong>${escapeHtml(n.protein)}</strong><span>Protein</span></div>
            <div><strong>${escapeHtml(n.fiber)}</strong><span>Fiber</span></div>
            <div><strong>${escapeHtml(n.fat)}</strong><span>Good Fats</span></div>
          </div>
        </div>

        <div class="pack-selector" role="group" aria-label="Choose pack weight">
          ${product.packs
            .map(
              (pack, idx) => `
                <button
                  type="button"
                  class="pack-btn ${idx === packIdx ? 'active' : ''}"
                  data-qv-pack="${idx}"
                  data-qv-product="${product.id}"
                >
                  ${escapeHtml(pack.label)} &bull; ${formatCurrency(pack.price)}
                </button>
              `
            )
            .join('')}
        </div>

        <button type="button" class="btn btn-primary btn-full" id="qv-add-btn" data-qv-add="${product.id}">
          Add ${escapeHtml(activePack.label)} to Bag &mdash; ${formatCurrency(activePack.price)}
        </button>
      </div>
    `;

    el.qvBackdrop.classList.remove('hidden');
    el.qvModal.classList.remove('hidden');
    el.closeQvBtn.focus();
  }

  function closeQuickView() {
    el.qvBackdrop.classList.add('hidden');
    el.qvModal.classList.add('hidden');
  }

  function renderCheckoutSummary() {
    const selectedDelivery =
      el.checkoutForm.querySelector('input[name="delivery"]:checked')?.value || 'standard';
    const metrics = getCartMetrics(selectedDelivery);

    el.checkoutItemsList.innerHTML = state.cart
      .map(
        (item) => `
          <li>
            <span>${item.qty}&times; ${escapeHtml(item.name)} (${escapeHtml(item.variantLabel)})</span>
            <strong>${formatCurrency(item.unitPrice * item.qty)}</strong>
          </li>
        `
      )
      .join('');

    el.coSubtotal.textContent = formatCurrency(metrics.subtotal);
    el.coDiscountRow.classList.toggle('hidden', !metrics.hasPromo || metrics.discount <= 0);
    el.coDiscount.textContent = `-${formatCurrency(metrics.discount)}`;
    el.coShipping.textContent = metrics.shipping === 0 ? 'Free' : formatCurrency(metrics.shipping);
    el.coTotal.textContent = formatCurrency(metrics.total);
  }

  function openCheckoutModal() {
    closeCartDrawer();
    el.checkoutView.classList.remove('hidden');
    el.receiptView.classList.add('hidden');
    renderCheckoutSummary();
    el.checkoutBackdrop.classList.remove('hidden');
    el.checkoutModal.classList.remove('hidden');
    document.getElementById('cust-name').focus();
  }

  function closeCheckoutModal() {
    el.checkoutBackdrop.classList.add('hidden');
    el.checkoutModal.classList.add('hidden');
  }

  // Event Listeners
  function bindEvents() {
    // Category tabs
    el.categoryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-category]');
      if (!btn) return;
      state.activeCategory = btn.dataset.category;
      renderControls();
      renderProducts();
    });

    // Dietary tags
    el.dietaryChips.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tag]');
      if (!btn) return;
      const tag = btn.dataset.tag;
      if (state.activeTags.has(tag)) {
        state.activeTags.delete(tag);
      } else {
        state.activeTags.add(tag);
      }
      renderControls();
      renderProducts();
    });

    // Search & Sort
    el.headerSearch.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderProducts();
    });

    el.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderProducts();
    });

    const resetAllFilters = () => {
      state.activeCategory = 'All Products';
      state.activeTags.clear();
      state.searchQuery = '';
      el.headerSearch.value = '';
      state.sortBy = 'featured';
      el.sortSelect.value = 'featured';
      renderControls();
      renderProducts();
    };

    el.resetFiltersBtn.addEventListener('click', resetAllFilters);
    el.emptyResetBtn.addEventListener('click', resetAllFilters);

    // Product Grid Delegation
    el.productGrid.addEventListener('click', (e) => {
      const packBtn = e.target.closest('[data-pack-product]');
      if (packBtn) {
        state.selectedPackIdx[packBtn.dataset.packProduct] = Number(packBtn.dataset.packIdx);
        renderProducts();
        return;
      }

      const qvBtn = e.target.closest('[data-quickview]');
      if (qvBtn) {
        openQuickView(qvBtn.dataset.quickview);
        return;
      }

      const addBtn = e.target.closest('[data-add-product]');
      if (addBtn) {
        const product = DATA.products.find((p) => p.id === addBtn.dataset.addProduct);
        if (!product) return;
        const packIdx = state.selectedPackIdx[product.id] ?? 0;
        const pack = product.packs[packIdx];
        addToCart({
          key: `${product.id}__${pack.label}`,
          id: product.id,
          name: product.name,
          variantLabel: `${pack.label} Pack`,
          unitPrice: pack.price,
          image: product.image
        });
        showToast(`Added ${product.name} (${pack.label}) to your bag`);
      }
    });

    // Quick View Delegation
    el.qvModal.addEventListener('click', (e) => {
      const packBtn = e.target.closest('[data-qv-pack]');
      if (packBtn) {
        const productId = packBtn.dataset.qvProduct;
        state.selectedPackIdx[productId] = Number(packBtn.dataset.qvPack);
        renderProducts();
        openQuickView(productId);
        return;
      }

      const addBtn = e.target.closest('[data-qv-add]');
      if (addBtn) {
        const product = DATA.products.find((p) => p.id === addBtn.dataset.qvAdd);
        if (!product) return;
        const pack = product.packs[state.selectedPackIdx[product.id] ?? 0];
        addToCart({
          key: `${product.id}__${pack.label}`,
          id: product.id,
          name: product.name,
          variantLabel: `${pack.label} Pack`,
          unitPrice: pack.price,
          image: product.image
        });
        closeQuickView();
        openCartDrawer();
      }
    });

    // Mix Builder Events
    el.tinSizeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const newGrams = Number(btn.dataset.tinGrams);
        state.mixTinGrams = newGrams;
        const maxScoops = newGrams / 100;
        let running = 0;
        DATA.mixIngredients.forEach((ing) => {
          const cur = state.mixScoops[ing.id] || 0;
          const allowed = Math.max(0, Math.min(cur, maxScoops - running));
          state.mixScoops[ing.id] = allowed;
          running += allowed;
        });
        renderMixBuilder();
      });
    });

    el.mixIngredientsGrid.addEventListener('click', (e) => {
      const incBtn = e.target.closest('[data-mix-inc]');
      if (incBtn) {
        const stats = getMixStats();
        if (stats.remainingScoops > 0) {
          const id = incBtn.dataset.mixInc;
          state.mixScoops[id] = (state.mixScoops[id] || 0) + 1;
          renderMixBuilder();
        }
        return;
      }

      const decBtn = e.target.closest('[data-mix-dec]');
      if (decBtn) {
        const id = decBtn.dataset.mixDec;
        if ((state.mixScoops[id] || 0) > 0) {
          state.mixScoops[id] -= 1;
          renderMixBuilder();
        }
      }
    });

    el.presetMixBtn.addEventListener('click', () => {
      state.mixScoops = {};
      if (state.mixTinGrams === 500) {
        state.mixScoops['mix-almonds'] = 2;
        state.mixScoops['mix-walnuts'] = 1;
        state.mixScoops['mix-5seed'] = 1;
        state.mixScoops['mix-fruit'] = 1;
      } else {
        state.mixScoops['mix-almonds'] = 3;
        state.mixScoops['mix-walnuts'] = 2;
        state.mixScoops['mix-5seed'] = 2;
        state.mixScoops['mix-makhana'] = 2;
        state.mixScoops['mix-fruit'] = 1;
      }
      renderMixBuilder();
      showToast('Loaded Morning Energy Blend!');
    });

    el.addMixBtn.addEventListener('click', () => {
      const stats = getMixStats();
      if (stats.remainingScoops !== 0) return;

      const summary = stats.chosen.map((c) => `${c.grams}g ${c.name}`).join(', ');
      const uniqueKey = `custom-mix__${state.mixTinGrams}__${summary}`;

      addToCart({
        key: uniqueKey,
        id: 'custom-mix',
        name: `Custom ${state.mixTinGrams}g Organic Mix Tin`,
        variantLabel: summary,
        unitPrice: stats.finalPrice,
        image: 'assets/images/custom/brand-logo.jpg'
      });

      state.mixScoops = {};
      renderMixBuilder();
      showToast('Custom Mix Tin added to your bag!');
      openCartDrawer();
    });

    // Cart Drawer Events
    el.openCartBtn.addEventListener('click', openCartDrawer);
    el.closeCartBtn.addEventListener('click', closeCartDrawer);
    el.cartBackdrop.addEventListener('click', closeCartDrawer);

    el.cartItemsContainer.addEventListener('click', (e) => {
      const inc = e.target.closest('[data-cart-inc]');
      if (inc) {
        const item = state.cart.find((i) => i.key === inc.dataset.cartInc);
        if (item) {
          item.qty += 1;
          saveCart();
          renderCart();
        }
        return;
      }

      const dec = e.target.closest('[data-cart-dec]');
      if (dec) {
        const key = dec.dataset.cartDec;
        const item = state.cart.find((i) => i.key === key);
        if (item) {
          if (item.qty > 1) {
            item.qty -= 1;
          } else {
            state.cart = state.cart.filter((i) => i.key !== key);
          }
          saveCart();
          renderCart();
        }
        return;
      }

      const rem = e.target.closest('[data-cart-remove]');
      if (rem) {
        state.cart = state.cart.filter((i) => i.key !== rem.dataset.cartRemove);
        saveCart();
        renderCart();
      }
    });

    // Promo Code
    el.promoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = el.promoInput.value.trim().toUpperCase();
      if (code === 'HARVEST10') {
        state.promoCode = 'HARVEST10';
        savePromo('HARVEST10');
        el.promoFeedback.textContent = 'HARVEST10 applied: 10% pantry discount active.';
        el.promoFeedback.className = 'promo-feedback ok';
        renderCart();
      } else if (code === '') {
        state.promoCode = '';
        savePromo('');
        el.promoFeedback.textContent = 'Promo code cleared.';
        el.promoFeedback.className = 'promo-feedback';
        renderCart();
      } else {
        el.promoFeedback.textContent = 'Code not recognized. Try HARVEST10 for 10% off.';
        el.promoFeedback.className = 'promo-feedback err';
      }
    });

    el.copyPromoBtn.addEventListener('click', () => {
      state.promoCode = 'HARVEST10';
      savePromo('HARVEST10');
      renderCart();
      showToast('Code HARVEST10 applied to your bag (10% off)!');
    });

    // Quick View Close
    el.closeQvBtn.addEventListener('click', closeQuickView);
    el.qvBackdrop.addEventListener('click', closeQuickView);

    // Checkout Events
    el.checkoutBtn.addEventListener('click', openCheckoutModal);
    el.closeCheckoutBtn.addEventListener('click', closeCheckoutModal);
    el.checkoutBackdrop.addEventListener('click', closeCheckoutModal);

    el.checkoutForm.addEventListener('change', (e) => {
      if (e.target.name === 'delivery') {
        renderCheckoutSummary();
      }
    });

    el.checkoutForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameEl = document.getElementById('cust-name');
      const emailEl = document.getElementById('cust-email');
      const addrEl = document.getElementById('cust-address');
      const cityEl = document.getElementById('cust-city');
      const postalEl = document.getElementById('cust-postal');
      const giftNote = document.getElementById('gift-note').value.trim();
      const delivery =
        el.checkoutForm.querySelector('input[name="delivery"]:checked')?.value || 'standard';

      const checks = [
        { input: nameEl, errId: 'err-name', valid: nameEl.value.trim().length >= 2, msg: 'Please enter your full name.' },
        { input: emailEl, errId: 'err-email', valid: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim()), msg: 'Please enter a valid email address.' },
        { input: addrEl, errId: 'err-address', valid: addrEl.value.trim().length >= 5, msg: 'Please enter your street address.' },
        { input: cityEl, errId: 'err-city', valid: cityEl.value.trim().length >= 2, msg: 'Please enter your city.' },
        { input: postalEl, errId: 'err-postal', valid: postalEl.value.trim().length >= 3, msg: 'Please enter your postal code.' }
      ];

      let allValid = true;
      checks.forEach(({ input, errId, valid, msg }) => {
        const errSpan = document.getElementById(errId);
        if (!valid) {
          allValid = false;
          input.setAttribute('aria-invalid', 'true');
          errSpan.textContent = msg;
        } else {
          input.removeAttribute('aria-invalid');
          errSpan.textContent = '';
        }
      });

      if (!allValid) {
        const firstInvalid = checks.find((c) => c.input.getAttribute('aria-invalid') === 'true');
        firstInvalid?.input.focus();
        return;
      }

      const metrics = getCartMetrics(delivery);
      const orderNum = `OS-${Math.floor(100000 + Math.random() * 900000)}`;
      const deliveryLabel =
        delivery === 'express' ? 'Next-Day Express Delivery' : 'Standard Courier Delivery (2–4 days)';

      el.checkoutView.classList.add('hidden');
      el.receiptView.classList.remove('hidden');
      el.receiptView.innerHTML = `
        <div class="receipt-badge" aria-hidden="true">&#10003;</div>
        <h2>Thank you, ${escapeHtml(nameEl.value.trim())}!</h2>
        <p style="color: var(--ink-secondary); margin: 0;">Your Organic Seeds &amp; Snacks order <strong>#${orderNum}</strong> is confirmed and being packed fresh.</p>
        <div class="receipt-meta">
          <p style="margin: 0 0 0.45rem;"><strong>Shipping to:</strong> ${escapeHtml(addrEl.value.trim())}, ${escapeHtml(cityEl.value.trim())} ${escapeHtml(postalEl.value.trim())}</p>
          <p style="margin: 0 0 0.45rem;"><strong>Delivery:</strong> ${deliveryLabel}</p>
          <p style="margin: 0 0 0.45rem;"><strong>Receipt sent to:</strong> ${escapeHtml(emailEl.value.trim())}</p>
          ${giftNote ? `<p style="margin: 0 0 0.45rem;"><strong>Gift Card Note:</strong> "${escapeHtml(giftNote)}"</p>` : ''}
          <p style="margin: 0.75rem 0 0; font-size: 1.05rem;"><strong>Total Charged:</strong> ${formatCurrency(metrics.total)}</p>
        </div>
        <button type="button" class="btn btn-primary" id="continue-shopping-btn">Continue Shopping</button>
      `;

      document.getElementById('continue-shopping-btn').addEventListener('click', () => {
        closeCheckoutModal();
      });

      state.cart = [];
      saveCart();
      renderCart();
      el.checkoutForm.reset();
    });

    // Global Escape Key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCartDrawer();
        closeQuickView();
        closeCheckoutModal();
      }
    });
  }

  // Init
  renderControls();
  renderProducts();
  renderNutritionTable();
  renderMixBuilder();
  renderCart();
  bindEvents();
})();

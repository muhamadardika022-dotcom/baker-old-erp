const storageKey = "bakerOldErpState";
const cartKey = "bakerOldShopCart";
const stateApiUrl = "api/state.php";
const retailPriceRevision = 1;
const retailPrices = { original: 7000, coklat: 7000, "pandan-coklat": 7000, "pandan-butter": 7000, vanila: 7000, keju: 8000 };
let databaseSyncReady = false;
let retailPriceMigrationPending = false;
let databaseWriteQueue = Promise.resolve();
const seedProducts = [
  { id: "original", name: "Baker Old Original", category: "Roti", detail: "Baker Old original", price: 7000, listPrice: 7000, unitCost: 3000, stock: 24, image: "assets/grab-menu/original.webp", available: true },
  { id: "coklat", name: "Baker Old Coklat", category: "Roti", detail: "Baker Old coklat", price: 7000, listPrice: 7000, unitCost: 3000, stock: 24, image: "assets/grab-menu/coklat.webp", available: true },
  { id: "pandan-coklat", name: "Baker Old Pandan Coklat", category: "Roti", detail: "Baker Old pandan coklat", price: 7000, listPrice: 7000, unitCost: 3000, stock: 24, image: "assets/grab-menu/coklat.webp", available: true },
  { id: "pandan-butter", name: "Baker Old Pandan Butter", category: "Roti", detail: "Baker Old pandan butter", price: 7000, listPrice: 7000, unitCost: 3000, stock: 24, image: "assets/grab-menu/pandan-butter.webp", available: true },
  { id: "vanila", name: "Baker Old Vanila", category: "Roti", detail: "Baker Old vanila", price: 7000, listPrice: 7000, unitCost: 3000, stock: 24, image: "assets/grab-menu/vanila.webp", available: true },
  { id: "keju", name: "Baker Old Keju", category: "Roti", detail: "Baker Old keju", price: 8000, unitCost: 4000, stock: 24, image: "assets/grab-menu/keju.webp", available: true },
  { id: "paket-1", name: "Paket 1 (isi 3 roti Mix tanpa keju)", category: "Paket", detail: "3 roti mix tanpa keju", price: 24376, listPrice: 28000, unitCost: 9000, stock: 12, image: "assets/grab-menu/paket-1.webp", available: true },
  { id: "paket-2", name: "Paket 2 (isi 3 roti Mix dengan 1 keju)", category: "Paket", detail: "3 roti mix dengan 1 roti keju", price: 25900, listPrice: 29750, unitCost: 10000, stock: 12, image: "assets/grab-menu/paket-2.webp", available: true },
  { id: "paket-3", name: "Paket 3 (isi 3 roti Mix dengan 2 keju)", category: "Paket", detail: "3 roti mix dengan 2 roti keju", price: 27424, listPrice: 31500, unitCost: 10500, stock: 12, image: "assets/grab-menu/paket-3.webp", available: true },
  { id: "paket-spesial-3-keju", name: "Paket Spesial 3 Keju", category: "Paket", detail: "Paket 3 roti keju", price: 27424, listPrice: 31500, unitCost: 10500, stock: 12, image: "assets/grab-menu/paket-spesial-3-keju.webp", available: true },
  { id: "paket-6", name: "Paket isi 6 roti dengan Box (tanpa keju)", category: "Paket", detail: "6 roti mix tanpa keju", price: 57594, listPrice: 66500, unitCost: 18000, stock: 12, image: "assets/grab-menu/paket-6.webp", available: true },
  { id: "paket-12", name: "Paket isi 12 roti dengan Box (tanpa keju)", category: "Paket", detail: "12 roti mix tanpa keju", price: 109694, listPrice: 126000, unitCost: 36000, stock: 12, image: "assets/grab-menu/paket-12.webp", available: true },
  { id: "paket-50", name: "Paket isi 50 roti dengan Box (tanpa keju)", category: "Paket", detail: "50 roti mix tanpa keju", price: 504000, unitCost: 150000, stock: 4, image: "assets/grab-menu/paket-50.webp", available: true }
];
const seededInventory = [
  { id: "flour", name: "Tepung protein tinggi", unit: "kg", stock: 18, minimum: 10, unitCost: 18000 },
  { id: "butter", name: "Mentega tawar", unit: "kg", stock: 4, minimum: 6, unitCost: 135000 },
  { id: "sugar", name: "Gula aren", unit: "kg", stock: 7, minimum: 4, unitCost: 35000 },
  { id: "starter", name: "Sourdough starter", unit: "batch", stock: 5, minimum: 3, unitCost: 12000 },
  { id: "potato", name: "Kentang beku", unit: "kg", stock: 12, minimum: 5, unitCost: 20000 },
  { id: "oil", name: "Minyak goreng", unit: "L", stock: 8, minimum: 3, unitCost: 28000 },
  { id: "seasoning", name: "Bumbu kentang", unit: "kg", stock: 2, minimum: 1, unitCost: 85000 },
  { id: "packaging", name: "Kemasan makanan", unit: "pcs", stock: 100, minimum: 30, unitCost: 700 },
  { id: "coffee-bean", name: "Biji kopi", unit: "kg", stock: 3, minimum: 1, unitCost: 160000 },
  { id: "milk", name: "Susu segar", unit: "L", stock: 10, minimum: 4, unitCost: 19000 },
  { id: "cheese", name: "Keju", unit: "kg", stock: 3, minimum: 1, unitCost: 110000 },
  { id: "yeast", name: "Ragi instan", unit: "kg", stock: 2, minimum: 0.5, unitCost: 65000 }
];
const seededRecipes = [
  ...["pandan-coklat", "coklat", "pandan-butter", "vanila", "original"].map((productId) => ({ productId, ingredients: [{ ingredientId: "flour", quantity: 0.08 }, { ingredientId: "butter", quantity: 0.01 }, { ingredientId: "sugar", quantity: 0.01 }, { ingredientId: "yeast", quantity: 0.004 }] })),
  { productId: "keju", ingredients: [{ ingredientId: "flour", quantity: 0.08 }, { ingredientId: "butter", quantity: 0.01 }, { ingredientId: "cheese", quantity: 0.015 }, { ingredientId: "yeast", quantity: 0.004 }] },
  ...[{ productId: "paket-1", count: 3 }, { productId: "paket-2", count: 3 }, { productId: "paket-3", count: 3 }, { productId: "paket-spesial-3-keju", count: 3 }, { productId: "paket-6", count: 6 }, { productId: "paket-12", count: 12 }, { productId: "paket-50", count: 50 }].map(({ productId, count }) => ({ productId, ingredients: [{ ingredientId: "flour", quantity: 0.08 * count }, { ingredientId: "butter", quantity: 0.01 * count }, { ingredientId: "sugar", quantity: 0.01 * count }, { ingredientId: "yeast", quantity: 0.004 * count }] }))
];

function readOperationalState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && Array.isArray(saved.products) && Array.isArray(saved.orders)) {
      const needsPriceMigration = (saved.retailPriceRevision || 0) < retailPriceRevision;
      retailPriceMigrationPending ||= needsPriceMigration;
      const savedProducts = needsPriceMigration ? saved.products.map((product) => retailPrices[product.id] ? { ...product, price: retailPrices[product.id], listPrice: retailPrices[product.id] } : product) : saved.products;
      const archivedProducts = Array.isArray(saved.archivedProducts) ? [...saved.archivedProducts] : [];
      savedProducts.filter((product) => !seedProducts.some((seed) => seed.id === product.id)).forEach((product) => {
        if (!archivedProducts.some((archived) => archived.id === product.id)) archivedProducts.push({ ...product });
      });
      const products = seedProducts.map((seed) => {
        const savedProduct = savedProducts.find((product) => product.id === seed.id);
        return savedProduct ? { ...seed, stock: savedProduct.stock, available: savedProduct.available, price: savedProduct.price, unitCost: savedProduct.unitCost ?? seed.unitCost } : { ...seed };
      });
      const inventory = Array.isArray(saved.inventory) ? saved.inventory.map((item) => {
        const seed = seededInventory.find((entry) => entry.id === item.id);
        return seed ? { ...item, unitCost: item.unitCost ?? seed.unitCost } : item;
      }) : seededInventory.map((item) => ({ ...item }));
      seededInventory.filter((item) => !inventory.some((entry) => entry.id === item.id)).forEach((item) => inventory.push({ ...item }));
      const recipes = Array.isArray(saved.recipes) ? saved.recipes : seededRecipes.map((recipe) => ({ ...recipe, locked: true }));
      recipes.splice(0, recipes.length, ...recipes.filter((recipe) => products.some((product) => product.id === recipe.productId)));
      seededRecipes.filter((recipe) => !recipes.some((entry) => entry.productId === recipe.productId)).forEach((recipe) => recipes.push({ ...recipe, locked: true }));
      const orders = saved.orders.map((order) => ({ ...order, items: order.items.map((item) => {
        const product = products.find((entry) => entry.id === item.productId) || archivedProducts.find((entry) => entry.id === item.productId);
        return { ...item, productName: item.productName || product?.name || "Produk", unitPrice: item.unitPrice ?? product?.price ?? 0 };
      }) }));
      return {
        ...saved,
        retailPriceRevision,
        products,
        archivedProducts,
        orders,
        inventory,
        recipes,
        promotions: Array.isArray(saved.promotions) ? saved.promotions : [],
        members: Array.isArray(saved.members) ? saved.members : [],
        carts: { cashier: saved.carts?.cashier || {} }
      };
    }
  } catch {
    // Use the local catalog when no operational state is available yet.
  }
  return { role: "owner", retailPriceRevision, products: seedProducts.map((product) => ({ ...product })), inventory: seededInventory.map((item) => ({ ...item })), recipes: seededRecipes.map((recipe) => ({ ...recipe, locked: true })), promotions: [], members: [], orders: [], carts: { cashier: {} }, activeView: "overview" };
}

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(cartKey) || "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

let operationalState = readOperationalState();
let cart = readCart();
let currentCategory = "all";
let lastLookup = null;
const productGrid = document.querySelector("#shop-products");
const cartRoot = document.querySelector("#shop-cart");
const feedback = document.querySelector("#shop-feedback");
const trackResult = document.querySelector("#track-result");
const invoiceDialog = document.querySelector("#invoice-dialog");
const invoiceContent = document.querySelector("#invoice-content");
const formatMoney = (amount) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
const normalizePhone = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.startsWith("0062") ? `0${digits.slice(4)}` : digits.startsWith("62") ? `0${digits.slice(2)}` : digits;
};
const escapeText = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const imageUrl = (image) => image;
const productFor = (id) => operationalState.products.find((product) => product.id === id);
const cartEntries = () => Object.entries(cart).map(([id, quantity]) => ({ product: productFor(id), quantity })).filter((entry) => entry.product && Number.isInteger(entry.quantity) && entry.quantity > 0);
const cartTotal = () => cartEntries().reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);

function ingredientRequirements(entries) {
  const required = new Map();
  entries.forEach(({ product, quantity }) => {
    operationalState.recipes.find((recipe) => recipe.productId === product.id)?.ingredients.forEach((line) => required.set(line.ingredientId, (required.get(line.ingredientId) || 0) + line.quantity * quantity));
  });
  return required;
}

function ingredientShortage(entries) {
  for (const [ingredientId, quantity] of ingredientRequirements(entries)) {
    const ingredient = operationalState.inventory.find((item) => item.id === ingredientId);
    if (!ingredient || ingredient.stock + 1e-9 < quantity) return ingredient || { name: "Bahan resep" };
  }
  return null;
}

function cartPricing(entries, code = "") {
  const subtotal = entries.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
  const today = new Date().toISOString().slice(0, 10);
  const trimmedCode = code.trim();
  if (trimmedCode) {
    const promo = operationalState.promotions.find((entry) => entry.active && entry.type === "percent" && entry.code?.toUpperCase() === trimmedCode.toUpperCase() && entry.startDate <= today && entry.endDate >= today);
    if (!promo) return { valid: false, subtotal, discount: 0, total: subtotal, promotion: null };
    const discount = Math.round(subtotal * promo.value / 100);
    return { valid: true, subtotal, discount, total: subtotal - discount, promotion: promo };
  }
  let best = null;
  operationalState.promotions.filter((promo) => promo.active && promo.type === "bundle" && promo.startDate <= today && promo.endDate >= today).forEach((promo) => {
    const quantities = promo.productIds.map((id) => entries.find((entry) => entry.product.id === id)?.quantity || 0);
    const sets = Math.min(...quantities);
    if (sets < 1) return;
    const retail = promo.productIds.reduce((sum, id) => sum + (productFor(id)?.price || 0), 0);
    const discount = Math.max(0, retail - promo.bundlePrice) * sets;
    if (discount > (best?.discount || 0)) best = { promo, discount };
  });
  return { valid: true, subtotal, discount: best?.discount || 0, total: subtotal - (best?.discount || 0), promotion: best?.promo || null };
}

function consumeIngredients(entries) {
  ingredientRequirements(entries).forEach((quantity, ingredientId) => {
    const ingredient = operationalState.inventory.find((item) => item.id === ingredientId);
    if (ingredient) ingredient.stock = Math.max(0, ingredient.stock - quantity);
  });
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(operationalState));
  if (!databaseSyncReady) return;
  const snapshot = JSON.parse(JSON.stringify(operationalState));
  databaseWriteQueue = databaseWriteQueue.catch(() => {}).then(() => writeDatabaseState(snapshot)).catch((error) => console.error("Database sync failed:", error));
}

async function writeDatabaseState(snapshot) {
  const response = await fetch(stateApiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state: snapshot })
  });
  if (!response.ok) throw new Error(`Database API returned ${response.status}`);
}

async function initializeShop() {
  if (location.protocol !== "file:") {
    try {
      const response = await fetch(stateApiUrl, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`Database API returned ${response.status}`);
      const result = await response.json();
      if (result.state) {
        localStorage.setItem(storageKey, JSON.stringify(result.state));
        operationalState = readOperationalState();
      } else {
        await writeDatabaseState(operationalState);
      }
      databaseSyncReady = true;
    } catch (error) {
      console.error("Database connection failed:", error);
      feedback.textContent = "Database lokal belum terhubung. Pesanan sementara tersimpan di browser.";
    }
  }
  renderProducts();
  renderCart();
}

  if (retailPriceMigrationPending) {
    saveState();
    retailPriceMigrationPending = false;
  }
function saveCart() {
  localStorage.setItem(cartKey, JSON.stringify(cart));
}

function renderProducts() {
  const products = operationalState.products.filter((product) => currentCategory === "all" || product.category === currentCategory);
  const availableCount = operationalState.products.filter((product) => product.available && product.stock > 0).length;
  document.querySelector("#shop-product-count").textContent = `${availableCount} pilihan tersedia`;
  productGrid.innerHTML = products.map((product) => {
    const quantity = cart[product.id] || 0;
    const canOrder = product.available && product.stock > 0;
    const action = quantity ? `<div class="shop-quantity"><button type="button" data-cart-action="minus" data-product-id="${product.id}" aria-label="Kurangi ${escapeText(product.name)}">−</button><b>${quantity}</b><button type="button" data-cart-action="plus" data-product-id="${product.id}" aria-label="Tambah ${escapeText(product.name)}">+</button></div>` : `<button class="shop-add-button" type="button" data-cart-action="plus" data-product-id="${product.id}" ${canOrder ? "" : "disabled"}>${canOrder ? "Tambah" : "Habis"}<span aria-hidden="true">${canOrder ? "+" : "–"}</span></button>`;
    return `<article class="shop-product"><div class="shop-product-image"><img src="${escapeText(imageUrl(product.image))}" alt="${escapeText(product.name)}" loading="lazy"><span>${escapeText(product.category)}</span></div><div class="shop-product-copy"><div><h3>${escapeText(product.name)}</h3><p>${escapeText(product.detail)}</p></div><span class="shop-product-prices">${product.listPrice > product.price ? `<del>${formatMoney(product.listPrice)}</del>` : ""}<strong>${formatMoney(product.price)}</strong></span></div><div class="shop-product-foot"><small>${product.stock > 0 ? `${product.stock} tersedia` : "Stok habis"}</small>${action}</div></article>`;
  }).join("");
}

function renderCart() {
  const entries = cartEntries();
  const quantity = entries.reduce((sum, entry) => sum + entry.quantity, 0);
  document.querySelector("#shop-cart-count").textContent = String(quantity);
  if (!entries.length) {
    cartRoot.innerHTML = `<div class="shop-cart-heading"><p class="eyebrow">PESANANMU</p><h2>Keranjang kosong.</h2></div><p class="shop-cart-empty">Pilih roti dari menu untuk memulai.</p>`;
    return;
  }
  cartRoot.innerHTML = `<div class="shop-cart-heading"><p class="eyebrow">PESANANMU · ${quantity} ITEM</p><h2>Siap dipanggang.</h2></div><div class="shop-cart-lines">${entries.map(({ product, quantity: itemQuantity }) => `<div class="shop-cart-line"><span>${itemQuantity}× ${escapeText(product.name)}</span><strong>${formatMoney(product.price * itemQuantity)}</strong></div>`).join("")}</div><div class="shop-cart-total"><span>Total</span><strong data-cart-total>${formatMoney(cartPricing(entries).total)}</strong></div><form id="checkout-form" class="shop-checkout-form"><label for="shop-customer-name">Nama lengkap</label><input id="shop-customer-name" name="name" maxlength="80" autocomplete="name" placeholder="Nama untuk pesanan" required><label for="shop-customer-phone">Nomor WhatsApp</label><input id="shop-customer-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="18" placeholder="08xxxxxxxxxx" required><label for="shop-pickup-slot">Waktu pengambilan</label><select id="shop-pickup-slot" name="pickupSlot"><option>Hari ini · sesi berikutnya</option><option>Besok · 09.00–11.00</option><option>Besok · 13.00–15.00</option></select><label for="shop-promo-code">Kode promo</label><input id="shop-promo-code" name="promoCode" maxlength="24" autocomplete="off" placeholder="Opsional"><button class="shop-primary-button" type="submit">Buat pesanan <span aria-hidden="true">→</span></button><p>Kode diskon diterapkan saat checkout. Paket bundling aktif diterapkan otomatis.</p></form>`;
}

function findOrder(orderId, phone) {
  const normalizedPhone = normalizePhone(phone);
  return operationalState.orders.find((order) => order.id.toUpperCase() === orderId.trim().toUpperCase() && normalizePhone(order.customerPhone) === normalizedPhone);
}

function showInvoice(order) {
  const createdAt = new Date(order.createdAt);
  const itemRows = order.items.map((item) => {
    const product = productFor(item.productId);
    const name = item.productName || product?.name || "Produk";
    const unitPrice = item.unitPrice ?? product?.price ?? 0;
    return `<tr><td><strong class="invoice-item-name">${escapeText(name)} × ${item.quantity}</strong><small class="invoice-item-price">@ ${formatMoney(unitPrice)}</small></td><td class="invoice-line-total">${formatMoney(unitPrice * item.quantity)}</td></tr>`;
  }).join("");
  invoiceContent.innerHTML = `<article class="invoice-paper"><header class="invoice-header"><div><p class="eyebrow">BAKER OLD</p><h2 id="invoice-title">Invoice</h2><p>Bakery & Pickup</p></div><img src="Picture2002.png" alt="Logo Baker Old"></header><div class="invoice-meta"><div><span>No.</span><strong>${escapeText(order.id)}</strong></div><div><span>Tanggal</span><strong>${Number.isNaN(createdAt.getTime()) ? "-" : escapeText(createdAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }))}</strong></div><div><span>Pelanggan</span><strong>${escapeText(order.name)}</strong></div><div><span>WhatsApp</span><strong>${escapeText(order.customerPhone || "-")}</strong></div></div><table class="invoice-table"><thead><tr><th>Produk</th><th>Jumlah</th></tr></thead><tbody>${itemRows}</tbody></table><div class="invoice-total"><span>TOTAL</span><strong>${formatMoney(order.total)}</strong></div><div class="invoice-notes"><p><strong>Bayar:</strong> ${escapeText(order.paymentMethod || order.payment || "Saat pengambilan")}</p><p><strong>Ambil:</strong> ${escapeText(order.pickupSlot || "Sesuai konfirmasi toko")}</p><p>Terima kasih.</p></div><div class="invoice-actions"><button class="shop-primary-button" type="button" data-invoice-action="download">Unduh invoice <span aria-hidden="true">↓</span></button><button class="invoice-close" type="button" data-invoice-action="close" aria-label="Tutup invoice">Tutup</button></div></article>`;
  if (order.discount) invoiceContent.querySelector(".invoice-total")?.insertAdjacentHTML("beforebegin", `<div class="invoice-total"><span>Diskon${order.promotionCode ? ` · ${escapeText(order.promotionCode)}` : ""}</span><strong>−${formatMoney(order.discount)}</strong></div>`);
  if (!invoiceDialog.open) invoiceDialog.showModal();
}

function downloadInvoice() {
  const paper = invoiceContent.querySelector(".invoice-paper");
  if (!paper) return;
  const printablePaper = paper.cloneNode(true);
  printablePaper.querySelector(".invoice-actions")?.remove();
  printablePaper.querySelector(".invoice-header img")?.remove();
  const invoiceId = printablePaper.querySelector(".invoice-meta strong")?.textContent || "baker-old";
  const documentHtml = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice ${escapeText(invoiceId)} · Baker Old</title><style>@page thermal58{size:58mm auto;margin:2mm}@page thermal80{size:80mm auto;margin:3mm}*{box-sizing:border-box}body{page:thermal58;margin:0;padding:16px;background:#eee;color:#111;font-family:Arial,sans-serif}.paper-settings{width:58mm;max-width:100%;margin:0 auto 12px;font-size:12px}.paper-settings label{display:grid;gap:4px}.paper-settings select{min-height:32px;padding:4px;border:1px solid #777;background:white;color:#111}.invoice-paper{width:54mm;max-width:100%;margin:0 auto;padding:4mm;background:white;color:#111;font:9pt/1.35 Arial,sans-serif}.invoice-header{padding-bottom:3mm;border-bottom:1px dashed #111;text-align:center}.invoice-header .eyebrow{margin:0 0 1mm;font-size:8pt;font-weight:700;letter-spacing:.5px}.invoice-header h2{margin:0;font-size:14pt}.invoice-header p:last-child{margin:1mm 0 0;font-size:8pt}.invoice-meta{display:grid;gap:1mm;padding:3mm 0}.invoice-meta>div{display:flex;justify-content:space-between;gap:2mm;font-size:8pt}.invoice-meta span{flex:0 0 auto}.invoice-meta strong{min-width:0;overflow-wrap:anywhere;text-align:right}.invoice-table{width:100%;border-collapse:collapse;text-align:left}.invoice-table th,.invoice-table td{padding:2mm 0;border-top:1px dashed #777;font-size:8pt}.invoice-table th{font-size:7pt;text-transform:uppercase}.invoice-table th:last-child,.invoice-table td:last-child{text-align:right}.invoice-item-name,.invoice-item-price{display:block}.invoice-item-name{font-size:8pt;overflow-wrap:anywhere}.invoice-item-price{margin-top:.5mm;font-size:7pt}.invoice-line-total{white-space:nowrap;font-weight:700}.invoice-total{display:flex;justify-content:space-between;gap:2mm;padding:3mm 0;border-top:1px dashed #111;border-bottom:1px dashed #111;font-size:10pt;font-weight:700}.invoice-notes{padding-top:2mm;font-size:7.5pt}.invoice-notes p{margin:1mm 0;overflow-wrap:anywhere}.print-action{display:block;width:58mm;max-width:100%;min-height:36px;margin:12px auto 0;border:0;background:#493d32;color:white;font-size:12px;font-weight:700}.paper-settings select:focus{outline:2px solid #493d32}body[data-paper="80"]{page:thermal80}.paper-settings[data-paper="80"],body[data-paper="80"] .paper-settings{width:80mm}body[data-paper="80"] .invoice-paper{width:74mm}body[data-paper="80"] .print-action{width:80mm}@media print{body{padding:0;background:white}.paper-settings,.print-action{display:none!important}.invoice-paper{width:54mm;max-width:none;margin:0;padding:0}body[data-paper="80"] .invoice-paper{width:74mm}}@media screen and (max-width:420px){body{padding:8px}.invoice-paper{padding:3mm}}</style></head><body data-paper="58"><div class="paper-settings"><label for="paper-width">Lebar kertas thermal<select id="paper-width"><option value="58" selected>58 mm</option><option value="80">80 mm</option></select></label></div>${printablePaper.outerHTML}<button class="print-action" type="button" onclick="window.print()">Cetak / Simpan PDF</button><script>document.getElementById("paper-width").addEventListener("change",event=>document.body.dataset.paper=event.target.value);</script></body></html>`;
  const file = new Blob([documentHtml], { type: "text/html;charset=utf-8" });
  const fileUrl = URL.createObjectURL(file);
  const downloadLink = document.createElement("a");
  downloadLink.href = fileUrl;
  downloadLink.download = `invoice-${invoiceId.replace(/[^a-z0-9_-]/gi, "")}.html`;
  document.body.append(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
}

function renderTracking() {
  if (!lastLookup) return;
  const order = findOrder(lastLookup.orderId, lastLookup.phone);
  if (!order) {
    trackResult.innerHTML = `<p class="track-message is-error">Pesanan tidak ditemukan. Periksa nomor pesanan dan WhatsApp.</p>`;
    return;
  }
  const labels = { pending: "Menunggu konfirmasi kasir", in_production: "Sedang disiapkan", ready: "Siap diambil di toko", completed: "Produk diterima" };
  const stages = ["pending", "in_production", "ready", "completed"];
  const currentStage = Math.max(0, stages.indexOf(order.status));
  const items = order.items.map((item) => `${item.quantity}× ${escapeText(productFor(item.productId)?.name || "Produk")}`).join(", ");
  const progress = stages.map((status, index) => `<li class="${index <= currentStage ? "is-complete" : ""} ${index === currentStage ? "is-current" : ""}"><span>${index + 1}</span><strong>${labels[status]}</strong></li>`).join("");
  const paymentLabel = order.paymentMethod ? `${order.payment || "Belum dibayar"} · ${order.paymentMethod}` : order.payment || "Belum dibayar";
  trackResult.innerHTML = `<article class="track-order"><div class="track-order-head"><span>NO. PESANAN</span><strong>${escapeText(order.id)}</strong></div><div class="track-status"><span class="track-status-dot status-${order.status}"></span><div><span>Status terkini</span><strong>${labels[order.status] || "Status diperbarui"}</strong></div></div><ol class="track-progress" aria-label="Progres pesanan">${progress}</ol><p class="track-order-items">${items}</p><div class="track-payment"><span>Pembayaran</span><strong>${escapeText(paymentLabel)}</strong></div><div class="track-order-foot"><span><small>Pengambilan</small>${escapeText(order.pickupSlot || "Sesuai konfirmasi toko")}</span><strong>${formatMoney(order.total)}</strong></div><button class="invoice-link" type="button" data-invoice-order="${escapeText(order.id)}">Lihat invoice</button></article>`;
}

function addToCart(productId, change) {
  const product = productFor(productId);
  if (!product || !product.available) return;
  const nextQuantity = (cart[productId] || 0) + change;
  if (nextQuantity > product.stock) {
    feedback.textContent = `Stok ${product.name} tidak mencukupi untuk jumlah tersebut.`;
    return;
  }
  if (nextQuantity > 0) cart[productId] = nextQuantity;
  else delete cart[productId];
  feedback.textContent = "";
  saveCart();
  renderProducts();
  renderCart();
}

function submitOrder(form) {
  const formData = new FormData(form);
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const entries = cartEntries();
  if (!entries.length || !name) return;
  if (phone.replace(/\D/g, "").length < 9) {
    feedback.textContent = "Masukkan nomor WhatsApp yang valid, minimal 9 digit.";
    document.querySelector("#shop-customer-phone").focus();
    return;
  }
  for (const { product, quantity } of entries) {
    if (!product.available || quantity > product.stock) {
      feedback.textContent = `Stok ${product.name} baru saja berubah. Periksa kembali keranjangmu.`;
      renderProducts();
      renderCart();
      return;
    }
  }
  const shortage = ingredientShortage(entries);
  if (shortage) {
    feedback.textContent = `Stok bahan ${shortage.name} tidak mencukupi. Hubungi toko untuk bantuan.`;
    return;
  }
  const promoCode = String(formData.get("promoCode") || "");
  const pricing = cartPricing(entries, promoCode);
  if (!pricing.valid) {
    feedback.textContent = "Kode promo tidak aktif atau tidak ditemukan.";
    document.querySelector("[name='promoCode']")?.focus();
    return;
  }
  const costOfGoods = entries.reduce((sum, entry) => {
    const recipe = operationalState.recipes.find((item) => item.productId === entry.product.id);
    const cost = recipe?.ingredients.reduce((ingredientCost, line) => ingredientCost + (operationalState.inventory.find((item) => item.id === line.ingredientId)?.unitCost || 0) * line.quantity, 0) ?? entry.product.unitCost ?? 0;
    return sum + cost * entry.quantity;
  }, 0);
  entries.forEach(({ product, quantity }) => { product.stock -= quantity; });
  consumeIngredients(entries);
  const orderId = `BO-${String(Date.now()).slice(-6)}`;
  const order = {
    id: orderId,
    name,
    customerPhone: phone,
    channel: "Portal pelanggan",
    items: entries.map(({ product, quantity }) => ({ productId: product.id, productName: product.name, unitPrice: product.price, quantity })),
    subtotal: pricing.subtotal,
    discount: pricing.discount,
    promotionCode: promoCode || pricing.promotion?.code || "",
    promotionName: pricing.promotion?.name || "",
    total: pricing.total,
    costOfGoods,
    status: "pending",
    payment: "Bayar saat ambil",
    pickupSlot: formData.get("pickupSlot"),
    time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    createdAt: new Date().toISOString()
  };
  const member = operationalState.members.find((entry) => normalizePhone(entry.phone) === normalizePhone(phone));
  if (!member) operationalState.members.push({ id: `MEM-${Date.now()}`, name, phone, points: 0, joinedAt: new Date().toISOString() });
  operationalState.orders.unshift(order);
  saveState();
  cart = {};
  saveCart();
  renderProducts();
  renderCart();
  feedback.innerHTML = `Pesanan <strong>${escapeText(orderId)}</strong> berhasil dibuat. Simpan nomor ini untuk melacak pesanan.`;
  form.reset();
  showInvoice(order);
}

function setView(view) {
  const showMenu = view === "menu";
  document.querySelector("#shop-menu-view").hidden = !showMenu;
  document.querySelector("#shop-track-view").hidden = showMenu;
  document.querySelectorAll("[data-shop-view]").forEach((button) => {
    const isActive = button.dataset.shopView === view;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

document.querySelectorAll("[data-shop-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.shopView)));
document.querySelectorAll("[data-filter]").forEach((button) => button.addEventListener("click", () => {
  currentCategory = button.dataset.filter;
  document.querySelectorAll("[data-filter]").forEach((filter) => {
    const isActive = filter === button;
    filter.classList.toggle("is-active", isActive);
    filter.setAttribute("aria-pressed", String(isActive));
  });
  renderProducts();
}));

productGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-cart-action]");
  if (button) addToCart(button.dataset.productId, button.dataset.cartAction === "plus" ? 1 : -1);
});

document.addEventListener("input", (event) => {
  if (event.target.id !== "shop-promo-code") return;
  const pricing = cartPricing(cartEntries(), event.target.value);
  document.querySelector("[data-cart-total]").textContent = formatMoney(pricing.total);
  feedback.textContent = !pricing.valid ? "Kode promo tidak aktif atau tidak ditemukan." : pricing.promotion ? `${pricing.promotion.name} diterapkan.` : "";
});

document.addEventListener("submit", (event) => {
  if (event.target.id === "checkout-form") {
    event.preventDefault();
    submitOrder(event.target);
  }
  if (event.target.id === "track-form") {
    event.preventDefault();
    const formData = new FormData(event.target);
    lastLookup = { orderId: String(formData.get("orderId") || ""), phone: String(formData.get("phone") || "") };
    renderTracking();
  }
});

document.addEventListener("click", (event) => {
  const invoiceButton = event.target.closest("[data-invoice-order]");
  if (invoiceButton) {
    const order = operationalState.orders.find((item) => item.id === invoiceButton.dataset.invoiceOrder);
    if (order) showInvoice(order);
  }
  const invoiceAction = event.target.closest("[data-invoice-action]");
  if (invoiceAction?.dataset.invoiceAction === "download") downloadInvoice();
  if (invoiceAction?.dataset.invoiceAction === "close") invoiceDialog.close();
});

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey) return;
  operationalState = readOperationalState();
  renderProducts();
  renderCart();
  renderTracking();
});

initializeShop();

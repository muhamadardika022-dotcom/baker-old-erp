const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Buka menu" : "Tutup menu");
    mainNav.classList.toggle("is-open", !isOpen);
  });
}

const contactForm = document.querySelector("#contact-form");

if (contactForm) {
  const status = document.querySelector("#form-status");
  const submitButton = contactForm.querySelector("button[type='submit']");

  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;

    const message = Object.fromEntries(new FormData(contactForm).entries());
    const originalLabel = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.textContent = "Mengirim...";
    status.textContent = "";
    status.className = "form-status";

    try {
      if (SUPABASE_URL && SUPABASE_ANON_KEY) {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal"
          },
          body: JSON.stringify(message)
        });
        if (!response.ok) throw new Error("Pesan belum berhasil disimpan. Silakan coba lagi.");
        status.textContent = "Terima kasih! Pesanmu sudah masuk ke tim Baker Old.";
      } else {
        const storedMessages = JSON.parse(localStorage.getItem("bakerOldMessages") || "[]");
        storedMessages.push({ ...message, created_at: new Date().toISOString() });
        localStorage.setItem("bakerOldMessages", JSON.stringify(storedMessages));
        status.textContent = "Mode demo: pesan tersimpan di browser ini saja, belum dikirim ke database.";
        status.classList.add("is-demo");
      }
      contactForm.reset();
    } catch (error) {
      status.textContent = error.message || "Terjadi kendala. Coba lagi sebentar, ya.";
      status.classList.add("is-error");
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = originalLabel;
    }
  });
}

const erpRoot = document.querySelector("#workspace-content");

if (erpRoot) {
  const storageKey = "bakerOldErpState";
  const firebaseApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.BAKER_OLD_FIREBASE_CONFIG);
  const auth = firebaseApp.auth();
  const database = firebaseApp.firestore();
  const bootstrapOwnerEmail = window.BAKER_OLD_BOOTSTRAP_OWNER_EMAIL.toLowerCase();
  const bootstrapCashierEmail = window.BAKER_OLD_BOOTSTRAP_CASHIER_EMAIL.toLowerCase();
  let suppressAuthInitialization = false;
  let databaseSyncReady = false;
  let databaseWriteQueue = Promise.resolve();
  const roles = {
    cashier: { label: "Kasir / Frontliner", title: "Kasir", initials: "KS", views: [["pos", "Kasir / POS"], ["orders", "Pesanan & produksi"], ["inventory", "Pantau stok"], ["asset-issues", "Lapor kerusakan aset"]] },
    owner: { label: "Pemilik & Super Admin", title: "Dashboard", initials: "BO", views: [["overview", "Dashboard"], ["transactions", "Transaksi"], ["recipes", "Resep & BOM"], ["inventory", "Inventaris"], ["assets", "Aset & peralatan"], ["finance", "Finance"], ["purchasing", "Pembelian"], ["employees", "Karyawan & akun"], ["attendance", "Absen"], ["payroll", "Payroll"], ["catalog", "Katalog produk"], ["marketing", "Promosi & pelanggan"]] }
  };
  const demoMonthlySales = [
    { month: "2026-10", revenue: 7000000 },
    { month: "2026-11", revenue: 9000000 },
    { month: "2026-12", revenue: 11000000 }
  ];
  const demoTransactionOrders = demoMonthlySales.flatMap(({ month, revenue }, monthIndex) => {
    const monthlyThousands = revenue / 1000;
    const baseThousands = Math.floor(monthlyThousands / 12);
    const extraTransactions = monthlyThousands % 12;
    return Array.from({ length: 12 }, (_, index) => {
      const orderThousands = baseThousands + (index < extraTransactions ? 1 : 0);
      let originalQuantity = 0;
      let cheeseQuantity = 0;
      for (let quantity = 0; quantity <= orderThousands; quantity += 1) {
        const remainder = orderThousands - quantity * 7;
        if (remainder >= 0 && remainder % 8 === 0) {
          originalQuantity = quantity;
          cheeseQuantity = remainder / 8;
          break;
        }
      }
      const items = [];
      if (originalQuantity) items.push({ productId: "original", productName: "Baker Old Original", unitPrice: 7000, quantity: originalQuantity });
      if (cheeseQuantity) items.push({ productId: "keju", productName: "Baker Old Keju", unitPrice: 8000, quantity: cheeseQuantity });
      const total = orderThousands * 1000;
      const day = String(index + 4).padStart(2, "0");
      const hour = String(8 + index % 8).padStart(2, "0");
      const minute = String(index % 6 * 10).padStart(2, "0");
      const createdAt = `${month}-${day}T${hour}:${minute}:00.000Z`;
      return {
        id: `BO-DEMO-${String(monthIndex * 12 + index + 1).padStart(4, "0")}`,
        name: "Pelanggan demonstrasi",
        customerPhone: "",
        memberId: "",
        channel: "Kasir",
        items,
        subtotal: total,
        discount: 0,
        promotionCode: "",
        promotionName: "",
        total,
        costOfGoods: originalQuantity * 3000 + cheeseQuantity * 4000,
        shift: index % 2 ? "Sore" : "Pagi",
        status: "completed",
        payment: "Lunas",
        paymentMethod: ["Tunai", "QRIS", "Transfer bank", "Kartu debit"][index % 4],
        time: `${hour}:${minute}`,
        createdAt,
        completedAt: createdAt
      };
    });
  });
  function includeDemoTransactions(targetState) {
    const existingIds = new Set(targetState.orders.map((order) => order.id));
    const missingOrders = demoTransactionOrders.filter((order) => !existingIds.has(order.id));
    if (!missingOrders.length) return false;
    targetState.orders.push(...missingOrders);
    return true;
  }
  const initialState = {
    role: "owner",
    products: [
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
    ],
    inventory: [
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
    ],
    recipes: [
      ...["pandan-coklat", "coklat", "pandan-butter", "vanila", "original"].map((productId) => ({ productId, locked: true, ingredients: [{ ingredientId: "flour", quantity: 0.08 }, { ingredientId: "butter", quantity: 0.01 }, { ingredientId: "sugar", quantity: 0.01 }, { ingredientId: "yeast", quantity: 0.004 }] })),
      { productId: "keju", locked: true, ingredients: [{ ingredientId: "flour", quantity: 0.08 }, { ingredientId: "butter", quantity: 0.01 }, { ingredientId: "cheese", quantity: 0.015 }, { ingredientId: "yeast", quantity: 0.004 }] },
      ...[{ productId: "paket-1", count: 3 }, { productId: "paket-2", count: 3 }, { productId: "paket-3", count: 3 }, { productId: "paket-spesial-3-keju", count: 3 }, { productId: "paket-6", count: 6 }, { productId: "paket-12", count: 12 }, { productId: "paket-50", count: 50 }].map(({ productId, count }) => ({ productId, locked: true, ingredients: [{ ingredientId: "flour", quantity: 0.08 * count }, { ingredientId: "butter", quantity: 0.01 * count }, { ingredientId: "sugar", quantity: 0.01 * count }, { ingredientId: "yeast", quantity: 0.004 * count }] }))
    ],
    suppliers: [
      { id: "SUP-001", name: "Tani Sejahtera", contact: "0812 1000 2000", materials: ["Kentang beku"] },
      { id: "SUP-002", name: "Sumber Pangan Nusantara", contact: "0813 2000 3000", materials: ["Tepung protein tinggi", "Mentega tawar"] },
      { id: "SUP-003", name: "Kemasan Prima", contact: "0815 3000 4000", materials: ["Kemasan makanan"] }
    ],
    assets: [
      { id: "mixer-roti", name: "Mixer Roti (Planetary / Spiral Mixer)", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "mesin-proofer", name: "Mesin Proofer (Pengembang Adonan)", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "mesin-espresso", name: "Mesin Espresso (Coffee Machine)", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "deep-fryer", name: "Deep Fryer (Mesin Penggoreng)", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "potato-slicer", name: "Mesin Pemotong Kentang", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "kulkas-freezer", name: "Kulkas / Freezer (Chiller)", category: "Penyimpanan", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "timbangan-digital", name: "Timbangan Digital (Digital Scale)", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "oven-single-deck", name: "Oven Single Deck 2 Tray", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "kaki-oven", name: "Kaki Oven (Tinggi 80 cm)", category: "Furnitur", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "rak-tray", name: "Rak Tray (Loyang)", category: "Produksi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "sarung-tray", name: "Sarung Tray", category: "Perlengkapan", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "meja-counter", name: "Meja Counter", category: "Furnitur", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "meja-olah", name: "Meja Olah", category: "Furnitur", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "spatula-roti", name: "Spatula (Sendok Roti)", category: "Perlengkapan", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "hand-gloves", name: "Hand Gloves (Sarung Tangan)", category: "Perlengkapan", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "stand-menu-banner", name: "Stand Menu Banner", category: "Display", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "stand-menu-akrilik", name: "Stand Menu Akrilik", category: "Display", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "etalase-kaca", name: "Etalase Kaca / Showcase Roti", category: "Display", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "ac", name: "AC (Air Conditioner)", category: "Fasilitas", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "kamera-cctv", name: "Kamera CCTV", category: "Keamanan", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "neon-box", name: "Neon Box / Papan Nama Toko", category: "Display", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "tablet-kasir", name: "Tablet Kasir", category: "Teknologi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "printer-struk", name: "Printer Struk (Thermal Printer)", category: "Teknologi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "cash-drawer", name: "Cash Drawer (Laci Uang Kasir)", category: "Teknologi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "mesin-edc", name: "Mesin EDC / QRIS Stand", category: "Teknologi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "smartphone-operasional", name: "Smartphone Operasional", category: "Teknologi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] },
      { id: "router-modem", name: "Router / Modem Wi-Fi", category: "Teknologi", quantity: 1, purchaseDate: "", purchaseCost: 0, status: "Belum diperiksa", maintenance: [] }
    ],
    purchaseOrders: [],
    expenses: [],
    wastage: [],
    transfers: [],
    branchInventory: {},
    stockAlerts: [],
    promotions: [],
    members: [],
    customAccounts: [],
    orders: demoTransactionOrders,
    employees: [
      { id: "EMP-001", name: "Siti Nurhaliza", role: "Pemilik usaha", department: "Manajemen", status: "Aktif", joined: "18 Jan 2024", phone: "+62 812 3456 789" },
      { id: "EMP-002", name: "Rizky Pratama", role: "Head Baker", department: "Dapur", status: "Aktif", joined: "04 Mei 2024", phone: "+62 813 3456 790" },
      { id: "EMP-003", name: "Nadia Putri", role: "Kasir", department: "Frontliner", status: "Aktif", joined: "12 Juli 2024", phone: "+62 812 3456 791" },
      { id: "EMP-004", name: "Dimas Arif", role: "Staf gudang", department: "Persediaan", status: "Cuti", joined: "22 Agustus 2024", phone: "+62 815 3456 792" }
    ],
    attendance: [],
    payroll: [],
    carts: { cashier: {} },
    financeMonth: new Date().toISOString().slice(0, 7),
    activeView: "overview"
  };

  let state;
  let hasAnimatedProducts = false;
  const cacheResetKey = "bakerOldOperationalResetVersion";
  if (localStorage.getItem(cacheResetKey) !== "clean-start-1") {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (saved && Array.isArray(saved.products) && Array.isArray(saved.orders)) {
        saved.orders = [];
        saved.purchaseOrders = [];
        saved.expenses = [];
        saved.wastage = [];
        saved.transfers = [];
        saved.branchInventory = {};
        saved.stockAlerts = [];
        saved.promotions = [];
        saved.members = [];
        saved.attendance = [];
        saved.payroll = [];
        saved.carts = { cashier: {} };
        saved.products = saved.products.map((product) => {
          const seededProduct = initialState.products.find((seed) => seed.id === product.id);
          return seededProduct ? { ...product, stock: seededProduct.stock } : product;
        });
        saved.inventory = Array.isArray(saved.inventory) ? saved.inventory.map((item) => {
          const seededItem = initialState.inventory.find((seed) => seed.id === item.id);
          return seededItem ? { ...item, stock: seededItem.stock } : item;
        }) : saved.inventory;
        localStorage.setItem(storageKey, JSON.stringify(saved));
      }
    } catch {
      localStorage.removeItem(storageKey);
    }
    localStorage.setItem(cacheResetKey, "clean-start-1");
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    state = saved && Array.isArray(saved.products) && Array.isArray(saved.orders) ? { ...initialState, ...saved } : initialState;
  } catch {
    state = initialState;
  }

  includeDemoTransactions(state);

  function applyRetailPriceRevision(targetState) {
    if ((targetState.retailPriceRevision || 0) >= 1) return false;
    const prices = { original: 7000, coklat: 7000, "pandan-coklat": 7000, "pandan-butter": 7000, vanila: 7000, keju: 8000 };
    targetState.products = targetState.products.map((product) => prices[product.id] ? { ...product, price: prices[product.id], listPrice: prices[product.id] } : product);
    targetState.retailPriceRevision = 1;
    return true;
  }

  applyRetailPriceRevision(state);

  state.carts = { cashier: state.carts?.cashier || {} };
  state.archivedProducts ||= [];
  state.products.filter((product) => !initialState.products.some((seed) => seed.id === product.id)).forEach((product) => {
    if (!state.archivedProducts.some((archived) => archived.id === product.id)) state.archivedProducts.push({ ...product });
  });
  const savedProducts = state.products;
  state.products = initialState.products.map((seed) => {
    const savedProduct = savedProducts.find((product) => product.id === seed.id);
    return savedProduct ? { ...seed, stock: savedProduct.stock, available: savedProduct.available, price: savedProduct.price, unitCost: savedProduct.unitCost ?? seed.unitCost } : { ...seed };
  });
  state.orders.forEach((order) => order.items.forEach((item) => {
    const currentProduct = state.products.find((product) => product.id === item.productId);
    const archivedProduct = state.archivedProducts.find((product) => product.id === item.productId);
    item.productName ||= currentProduct?.name || archivedProduct?.name || "Produk";
    item.unitPrice ??= currentProduct?.price ?? archivedProduct?.price ?? 0;
  }));
  state.carts.cashier = Object.fromEntries(Object.entries(state.carts.cashier).filter(([productId]) => state.products.some((product) => product.id === productId)));
  state.inventory = state.inventory.map((item) => {
    const seededItem = initialState.inventory.find((seed) => seed.id === item.id);
    return seededItem ? { ...item, unitCost: item.unitCost ?? seededItem.unitCost } : item;
  });
  initialState.inventory.filter((item) => !state.inventory.some((savedItem) => savedItem.id === item.id)).forEach((item) => state.inventory.push({ ...item }));
  state.recipes ||= initialState.recipes.map((recipe) => ({ ...recipe, ingredients: recipe.ingredients.map((line) => ({ ...line })) }));
  state.recipes = state.recipes.filter((recipe) => state.products.some((product) => product.id === recipe.productId));
  initialState.recipes.filter((recipe) => !state.recipes.some((savedRecipe) => savedRecipe.productId === recipe.productId)).forEach((recipe) => state.recipes.push({ ...recipe, ingredients: recipe.ingredients.map((line) => ({ ...line })) }));
  state.suppliers ||= initialState.suppliers.map((supplier) => ({ ...supplier, materials: [...supplier.materials] }));
  state.purchaseOrders ||= [];
  state.expenses ||= [];
  state.wastage ||= [];
  state.transfers ||= [];
  state.branchInventory ||= {};
  state.stockAlerts ||= [];
  state.promotions ||= [];
  state.members ||= [];
  state.customAccounts = [];
  state.customAccounts.forEach((account) => {
    if (account.role === "staff") account.active = false;
  });
  normalizeAssetData(state);
  state.analyticsPeriod = state.analyticsPeriod || "daily";
  state.financeMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(state.financeMonth || "") ? state.financeMonth : new Date().toISOString().slice(0, 7);
  normalizeShiftRecords(state.orders);
  normalizeShiftRecords(state.attendance);

  function normalizeShiftRecords(records = []) {
    records.forEach((record) => {
      if (record.shift === "Siang" || record.shift === "Malam") record.shift = "Sore";
    });
  }

  function normalizeAssetData(targetState) {
    targetState.assets = Array.isArray(targetState.assets) ? targetState.assets.map((asset) => ({
      ...asset,
      quantity: Number(asset.quantity) || 1,
      purchaseDate: asset.purchaseDate || "",
      purchaseCost: Number(asset.purchaseCost) || 0,
      status: asset.status || "Belum diperiksa",
      brand: asset.brand || "",
      model: asset.model || "",
      serialNumber: asset.serialNumber || "",
      supplierId: asset.supplierId || "",
      warrantyEndDate: asset.warrantyEndDate || "",
      usefulLifeMonths: Number(asset.usefulLifeMonths) || 60,
      salvageValue: Number(asset.salvageValue) || 0,
      location: asset.location || "Toko Jakarta",
      maintenanceIntervalMonths: Number(asset.maintenanceIntervalMonths) || 0,
      maintenance: Array.isArray(asset.maintenance) ? asset.maintenance : [],
      transfers: Array.isArray(asset.transfers) ? asset.transfers : []
    })) : initialState.assets.map((asset) => ({ ...asset, brand: "", model: "", serialNumber: "", supplierId: "", warrantyEndDate: "", usefulLifeMonths: 60, salvageValue: 0, location: "Toko Jakarta", maintenanceIntervalMonths: 0, maintenance: [], transfers: [] }));
    initialState.assets.forEach((seed) => {
      if (!targetState.assets.some((asset) => asset.id === seed.id)) targetState.assets.push({ ...seed, brand: "", model: "", serialNumber: "", supplierId: "", warrantyEndDate: "", usefulLifeMonths: 60, salvageValue: 0, location: "Toko Jakarta", maintenanceIntervalMonths: 0, maintenance: [], transfers: [] });
    });
    targetState.assetIssues = Array.isArray(targetState.assetIssues) ? targetState.assetIssues : [];
    targetState.assetTransfers = Array.isArray(targetState.assetTransfers) ? targetState.assetTransfers : [];
    targetState.assetDisposals = Array.isArray(targetState.assetDisposals) ? targetState.assetDisposals : [];
  }

  const loginScreen = document.querySelector("#login-screen");
  const erpShell = document.querySelector(".erp-shell");
  const loginForm = document.querySelector("#login-form");
  const loginUsername = document.querySelector("#login-username");
  const loginPassword = document.querySelector("#login-password");
  const loginError = document.querySelector("#login-error");
  const loginNotice = document.querySelector("#login-notice");
  const recoveryDialog = document.querySelector("#password-recovery-dialog");
  const recoveryForm = document.querySelector("#recovery-form");
  const recoveryFeedback = document.querySelector("#recovery-feedback");
  const accountName = document.querySelector("#account-name");
  const accountRole = document.querySelector("#account-role");
  const avatar = document.querySelector("#user-avatar");
  const rememberCheckbox = document.querySelector("#remember-me");
  const visibilityToggle = document.querySelector("#toggle-password-visibility");
  const nav = document.querySelector("#role-nav");
  const title = document.querySelector("#workspace-title");
  let handoverOrderId = null;
  const money = (amount) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
  const formatMoneyInputValue = (input) => {
    const caret = input.selectionStart ?? input.value.length;
    const digitsBeforeCaret = input.value.slice(0, caret).replace(/\D/g, "").length;
    const digits = input.value.replace(/\D/g, "");
    const formatted = digits ? Number(digits).toLocaleString("id-ID") : "";
    input.value = formatted;
    if (document.activeElement === input) {
      let nextCaret = 0;
      let digitCount = 0;
      while (nextCaret < formatted.length && digitCount < digitsBeforeCaret) {
        if (/\d/.test(formatted[nextCaret])) digitCount += 1;
        nextCaret += 1;
      }
      input.setSelectionRange(nextCaret, nextCaret);
    }
  };
  const parseMoneyInput = (value) => Number(String(value || "").replace(/\D/g, ""));
  const formatQuantityInputValue = (input) => {
    const caret = input.selectionStart ?? input.value.length;
    const raw = input.value.replace(/[^\d.,]/g, "");
    const commaIndex = raw.indexOf(",");
    const dotIndices = [...raw.matchAll(/\./g)].map((match) => match.index);
    const dotIndex = dotIndices.length === 1 ? dotIndices[0] : -1;
    const dotFractionDigits = dotIndex >= 0 ? raw.slice(dotIndex + 1).replace(/\D/g, "").length : 0;
    const decimalIndex = commaIndex >= 0 ? commaIndex : dotIndex >= 0 && (raw.slice(0, dotIndex).replace(/\D/g, "") === "0" || dotFractionDigits !== 3) ? dotIndex : -1;
    const integerDigits = (decimalIndex >= 0 ? raw.slice(0, decimalIndex) : raw).replace(/\D/g, "");
    const fractionDigits = decimalIndex >= 0 ? raw.slice(decimalIndex + 1).replace(/\D/g, "").slice(0, 3) : "";
    const formattedInteger = integerDigits ? Number(integerDigits).toLocaleString("id-ID") : "";
    const formatted = formattedInteger + (decimalIndex >= 0 ? `,${fractionDigits}` : "");
    const digitsBeforeCaret = input.value.slice(0, caret).replace(/\D/g, "").length;
    const decimalBeforeCaret = decimalIndex >= 0 && caret > decimalIndex;
    input.value = formatted;
    if (document.activeElement === input) {
      let nextCaret = 0;
      let digitCount = 0;
      while (nextCaret < formatted.length && digitCount < digitsBeforeCaret) {
        if (/\d/.test(formatted[nextCaret])) digitCount += 1;
        nextCaret += 1;
      }
      if (decimalBeforeCaret && nextCaret <= formattedInteger.length) nextCaret = formattedInteger.length + 1;
      input.setSelectionRange(nextCaret, nextCaret);
    }
  };
  const parseQuantityInput = (value) => {
    const normalized = String(value || "").trim().replace(/\./g, "").replace(",", ".");
    return Number(normalized);
  };
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const normalizePhone = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    return digits.startsWith("0062") ? `0${digits.slice(4)}` : digits.startsWith("62") ? `0${digits.slice(2)}` : digits;
  };
  const imageUrl = (image) => image;
  const productById = (id) => state.products.find((product) => product.id === id) || state.archivedProducts.find((product) => product.id === id);
  const isLowIngredientStock = (item) => item.stock <= item.minimum || (String(item.unit || "").toLowerCase() === "kg" && item.stock < 4);
  const statusLabel = (status) => ({ pending: "Menunggu konfirmasi", in_production: "Dalam produksi", ready: "Siap diambil", completed: "Selesai" })[status] || status;
  const formatTime = (order) => order.time || new Date(order.createdAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const idMonthNames = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];
  const payrollPeriodInputValue = (period) => {
    const value = String(period || "").trim();
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return value;
    const match = value.match(/^([^\s]+)\s+(\d{4})$/);
    const monthIndex = match ? idMonthNames.indexOf(match[1].toLocaleLowerCase("id-ID")) : -1;
    return monthIndex < 0 ? "" : `${match[2]}-${String(monthIndex + 1).padStart(2, "0")}`;
  };
  const formatPayrollPeriod = (value) => {
    const match = String(value || "").match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    if (!match) return "";
    const monthName = new Intl.DateTimeFormat("id-ID", { month: "long" }).format(new Date(Number(match[1]), Number(match[2]) - 1, 1));
    return `${monthName} ${match[1]}`;
  };
  const localDateInputValue = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };
  const currentCart = () => state.carts[state.role] || {};
  const cartEntries = () => Object.entries(currentCart()).map(([id, quantity]) => ({ product: productById(id), quantity })).filter((entry) => entry.product && entry.quantity > 0);
  const cartTotal = () => cartEntries().reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);

  function persist() {
    localStorage.setItem(storageKey, JSON.stringify(state));
    if (!databaseSyncReady) return;
    const snapshot = JSON.parse(JSON.stringify(state));
    databaseWriteQueue = databaseWriteQueue.catch(() => {}).then(() => writeDatabaseState(snapshot)).catch((error) => {
      console.error("Firebase sync failed:", error);
      toast("Data belum tersinkron ke Firebase. Periksa koneksi dan izin akun.");
    });
  }

  async function writeDatabaseState(snapshot) {
    await database.collection("appState").doc("current").set(snapshot);
  }

  async function loadDatabaseState() {
    const snapshot = await database.collection("appState").doc("current").get();
    const savedState = snapshot.exists ? snapshot.data() : null;
    if (savedState) {
      const needsAssetMigration = !["assets", "assetIssues", "assetTransfers", "assetDisposals"].every((key) => Array.isArray(savedState[key])) || initialState.assets.some((seed) => !savedState.assets?.some((asset) => asset.id === seed.id));
      state = { ...initialState, ...savedState };
      const needsDemoTransactionMigration = includeDemoTransactions(state);
      applyRetailPriceRevision(state);
      normalizeAssetData(state);
      state.carts = { cashier: state.carts?.cashier || {} };
      state.archivedProducts ||= [];
      state.purchaseOrders ||= [];
      state.expenses ||= [];
      state.wastage ||= [];
      state.transfers ||= [];
      state.branchInventory ||= {};
      state.stockAlerts ||= [];
      state.promotions ||= [];
      state.members ||= [];
      state.customAccounts = [];
      state.analyticsPeriod ||= "daily";
      state.financeMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(state.financeMonth || "") ? state.financeMonth : new Date().toISOString().slice(0, 7);
      state.recipes = (state.recipes || []).map((recipe) => ({ ...recipe, locked: recipe.locked ?? true }));
      normalizeShiftRecords(state.orders);
      normalizeShiftRecords(state.attendance);
      localStorage.setItem(storageKey, JSON.stringify(state));
      if (needsAssetMigration || needsDemoTransactionMigration) await writeDatabaseState(state);
    } else {
      await writeDatabaseState(state);
    }
    databaseSyncReady = true;
  }

  function toast(message) {
    const node = document.querySelector("#toast");
    node.textContent = message;
    node.classList.add("is-visible");
    window.clearTimeout(toast.timeout);
    toast.timeout = window.setTimeout(() => node.classList.remove("is-visible"), 2600);
  }

  function showReceipt(order) {
    const receiptDialog = document.querySelector("#receipt-dialog");
    const receiptContent = document.querySelector("#receipt-content");
    const receiptRows = order.items.map(({ productId, productName, unitPrice, quantity }) => {
      const product = productById(productId);
      return `<div class="receipt-row"><span>${escapeHtml(productName || product?.name || "Produk")}</span><strong>${quantity} × ${money(unitPrice ?? product?.price ?? 0)}</strong></div>`;
    }).join("");
    receiptContent.innerHTML = `<div class="receipt-brand"><strong>BAKER OLD</strong><small>ROTI BAIK, HARI BAIK</small></div><div class="receipt-meta"><span>Nomor: ${escapeHtml(order.id)}</span><span>${escapeHtml(order.time)}</span></div><div class="receipt-items">${receiptRows}</div><div class="receipt-total"><span>Total pembayaran</span><strong>${money(order.total)}</strong></div><p class="receipt-note">Metode pembayaran: ${escapeHtml(order.paymentMethod || "Tunai")} · Status: ${statusLabel(order.status)}</p>`;
    if (order.discount) receiptContent.querySelector(".receipt-total")?.insertAdjacentHTML("beforebegin", `<div class="receipt-row"><span>Diskon${order.promotionCode ? ` · ${escapeHtml(order.promotionCode)}` : ""}</span><strong>−${money(order.discount)}</strong></div>`);
    receiptDialog.showModal();
  }

  function updatePaymentForm(form) {
    const paymentMethodInput = form.querySelector("[name='paymentMethod']");
    const checkoutButton = form.querySelector("button[type='submit']");
    const qrisImage = form.querySelector(".qris-image");
    const isQris = paymentMethodInput.value === "QRIS";
    form.querySelector(".qris-payment").hidden = !isQris;
    checkoutButton.disabled = isQris && (!qrisImage.complete || !qrisImage.naturalWidth);
    const label = isQris ? checkoutButton.dataset.qrisLabel : checkoutButton.dataset.defaultLabel;
    checkoutButton.innerHTML = `${label}<span aria-hidden="true">→</span>`;
  }

  function orderItems(order) {
    return order.items.map((item) => `${item.quantity}× ${escapeHtml(item.productName || productById(item.productId)?.name || "Produk")}`).join(", ");
  }

  function orderCard(order, actions = "") {
    const paymentLabel = order.paymentMethod ? `${order.payment} · ${order.paymentMethod}` : order.payment;
    return `<article class="order-card"><div class="order-top"><span class="order-number">${escapeHtml(order.id)}</span><span class="status status-${order.status}">${statusLabel(order.status)}</span></div><div class="order-customer"><strong>${escapeHtml(order.name)}</strong><span>${escapeHtml(order.channel)} · ${formatTime(order)}</span></div><p class="order-items">${orderItems(order)}</p><div class="order-bottom"><strong>${money(order.total)}</strong><span>${escapeHtml(paymentLabel)}</span></div>${actions ? `<div class="order-actions">${actions}</div>` : ""}</article>`;
  }

  function metric(label, value, note, tone = "") {
    return `<article class="metric ${tone}"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`;
  }

  function analyticsBuckets(period) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const count = period === "weekly" ? 8 : period === "monthly" ? 6 : 7;
    const dates = [];
    if (period === "weekly") {
      const monday = new Date(today);
      monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7 - (count - 1) * 7);
      for (let index = 0; index < count; index += 1) {
        const start = new Date(monday);
        start.setDate(start.getDate() + index * 7);
        dates.push({ start, label: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(start) });
      }
    } else if (period === "monthly") {
      const firstMonth = new Date(today.getFullYear(), today.getMonth() - count + 1, 1);
      for (let index = 0; index < count; index += 1) {
        const start = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
        dates.push({ start, label: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(start) });
      }
    } else {
      for (let index = count - 1; index >= 0; index -= 1) {
        const start = new Date(today);
        start.setDate(start.getDate() - index);
        dates.push({ start, label: new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(start) });
      }
    }
    return dates.map((bucket) => {
      const end = new Date(bucket.start);
      if (period === "weekly") end.setDate(end.getDate() + 7);
      else if (period === "monthly") end.setMonth(end.getMonth() + 1);
      else end.setDate(end.getDate() + 1);
      const orders = state.orders.filter((order) => {
        if (order.status !== "completed") return false;
        const date = new Date(order.completedAt || order.createdAt);
        return date >= bucket.start && date < end;
      });
      return { ...bucket, orders, revenue: orders.reduce((sum, order) => sum + order.total, 0) };
    });
  }

  function costPerProduct(productId) {
    const product = productById(productId);
    const recipe = state.recipes?.find((entry) => entry.productId === productId);
    if (!recipe?.ingredients?.length) return product?.unitCost || 0;
    return recipe.ingredients.reduce((sum, line) => {
      const ingredient = state.inventory.find((item) => item.id === line.ingredientId);
      return sum + (ingredient?.unitCost || 0) * line.quantity;
    }, 0);
  }

  function orderCost(order) {
    if (Number.isFinite(order.costOfGoods)) return order.costOfGoods;
    return order.items.reduce((sum, item) => sum + costPerProduct(item.productId) * item.quantity, 0);
  }

  function ingredientRequirements(entries) {
    const required = new Map();
    entries.forEach(({ product, quantity }) => {
      const recipe = state.recipes.find((entry) => entry.productId === product.id);
      recipe?.ingredients.forEach((line) => required.set(line.ingredientId, (required.get(line.ingredientId) || 0) + line.quantity * quantity));
    });
    return required;
  }

  function ingredientShortage(entries) {
    for (const [ingredientId, quantity] of ingredientRequirements(entries)) {
      const ingredient = state.inventory.find((item) => item.id === ingredientId);
      if (!ingredient || ingredient.stock + 1e-9 < quantity) return ingredient || { name: "Bahan resep", stock: 0, unit: "" };
    }
    return null;
  }

  function consumeIngredients(entries) {
    for (const [ingredientId, quantity] of ingredientRequirements(entries)) {
      const ingredient = state.inventory.find((item) => item.id === ingredientId);
      if (ingredient) ingredient.stock = Math.max(0, ingredient.stock - quantity);
    }
  }

  function activePromotion(code) {
    const today = new Date().toISOString().slice(0, 10);
    return state.promotions.find((promo) => promo.active && promo.type === "percent" && promo.code?.toUpperCase() === code.toUpperCase() && promo.startDate <= today && promo.endDate >= today);
  }

  function cartPricing(entries, code = "") {
    const subtotal = entries.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
    const trimmedCode = code.trim();
    if (trimmedCode) {
      const promo = activePromotion(trimmedCode);
      if (!promo) return { valid: false, subtotal, discount: 0, total: subtotal, promotion: null };
      const discount = Math.round(subtotal * promo.value / 100);
      return { valid: true, subtotal, discount, total: subtotal - discount, promotion: promo };
    }
    let best = null;
    state.promotions.filter((promo) => promo.active && promo.type === "bundle" && promo.startDate <= new Date().toISOString().slice(0, 10) && promo.endDate >= new Date().toISOString().slice(0, 10)).forEach((promo) => {
      const quantities = promo.productIds.map((productId) => entries.find((entry) => entry.product.id === productId)?.quantity || 0);
      const sets = Math.min(...quantities);
      if (sets < 1) return;
      const retail = promo.productIds.reduce((sum, productId) => sum + (productById(productId)?.price || 0), 0);
      const discount = Math.max(0, retail - promo.bundlePrice) * sets;
      if (discount > (best?.discount || 0)) best = { promo, discount };
    });
    return { valid: true, subtotal, discount: best?.discount || 0, total: subtotal - (best?.discount || 0), promotion: best?.promo || null };
  }

  function awardLoyaltyPoints(order) {
    if (!order.customerPhone || order.pointsAwarded) return;
    const phone = normalizePhone(order.customerPhone);
    const member = state.members.find((entry) => normalizePhone(entry.phone) === phone);
    if (member) member.points = (member.points || 0) + Math.floor(order.total / 1000);
    else state.members.push({ id: `MEM-${Date.now()}`, name: order.name, phone: order.customerPhone, points: Math.floor(order.total / 1000), joinedAt: new Date().toISOString() });
    order.pointsAwarded = true;
  }

  function registerMember(name, phone) {
    const memberName = String(name || "").trim();
    const memberPhone = String(phone || "").trim();
    const normalizedPhone = normalizePhone(memberPhone);
    if (!memberName) return { error: "Nama member wajib diisi." };
    if (normalizedPhone.length < 8) return { error: "Masukkan nomor WhatsApp yang valid." };
    if (state.members.some((member) => normalizePhone(member.phone) === normalizedPhone)) return { error: "Nomor WhatsApp sudah terdaftar sebagai member." };
    const member = { id: `MEM-${Date.now()}`, name: memberName, phone: memberPhone, points: 0, joinedAt: new Date().toISOString() };
    state.members.push(member);
    return { member };
  }

  function dashboardAnalyticsView() {
    const buckets = analyticsBuckets(state.analyticsPeriod);
    const orders = buckets.flatMap((bucket) => bucket.orders);
    const revenue = orders.reduce((sum, order) => sum + order.total, 0);
    const grossProfit = orders.reduce((sum, order) => sum + order.total - orderCost(order), 0);
    const maxRevenue = Math.max(1, ...buckets.map((bucket) => bucket.revenue));
    const rankings = new Map();
    const menuProductIds = new Set(state.products.map((product) => product.id));
    orders.forEach((order) => order.items.forEach((item) => {
      if (menuProductIds.has(item.productId)) rankings.set(item.productId, (rankings.get(item.productId) || 0) + item.quantity);
    }));
    const periodLabel = ({ daily: "7 hari terakhir", weekly: "8 minggu terakhir", monthly: "6 bulan terakhir" })[state.analyticsPeriod];
    const chart = buckets.map((bucket) => `<div class="sales-bar-column" title="${escapeHtml(bucket.label)}: ${money(bucket.revenue)}"><strong>${bucket.revenue ? money(bucket.revenue) : "–"}</strong><span class="sales-bar-track"><i style="height:${Math.max(2, bucket.revenue / maxRevenue * 100)}%"></i></span><small>${escapeHtml(bucket.label)}</small></div>`).join("");
    const bestSellers = [...rankings.entries()].sort((first, second) => second[1] - first[1]).slice(0, 5);
    return `<section class="dashboard-analytics"><div class="page-intro"><div><p class="eyebrow">ANALITIK BISNIS</p><h2>Performa penjualan</h2><p>Perhitungan dari transaksi selesai pada perangkat ini.</p></div><label class="analytics-range">Periode<select data-analytics-period><option value="daily" ${state.analyticsPeriod === "daily" ? "selected" : ""}>Harian</option><option value="weekly" ${state.analyticsPeriod === "weekly" ? "selected" : ""}>Mingguan</option><option value="monthly" ${state.analyticsPeriod === "monthly" ? "selected" : ""}>Bulanan</option></select></label></div><div class="metric-grid">${metric("Pendapatan", money(revenue), periodLabel, "metric-primary")}${metric("Laba kotor", money(grossProfit), "Estimasi biaya produk")}${metric("Transaksi selesai", String(orders.length), periodLabel)}${metric("Item terjual", String([...rankings.values()].reduce((sum, quantity) => sum + quantity, 0)), periodLabel)}</div><div class="report-columns"><section class="panel"><div class="panel-heading"><div><span class="section-overline">TREN PENJUALAN</span><h3>${periodLabel}</h3></div></div><div class="sales-chart">${chart}</div></section><section class="panel"><div class="panel-heading"><div><span class="section-overline">BEST-SELLING ITEMS</span><h3>Produk terlaris</h3></div></div>${bestSellers.length ? bestSellers.map(([productId, quantity], index) => `<div class="ranking-row"><b>0${index + 1}</b><span>${escapeHtml(state.products.find((product) => product.id === productId)?.name || "Produk")}</span><strong>${quantity} terjual</strong></div>`).join("") : `<p class="empty-copy">Belum ada transaksi selesai dalam periode ini.</p>`}</section></div></section>`;
  }

  function renderProducts() {
    const animationClass = hasAnimatedProducts ? "" : " is-entering";
    hasAnimatedProducts = true;
    return `<div class="erp-product-grid${animationClass}">${state.products.map((product) => {
      const quantity = currentCart()[product.id] || 0;
      const canOrder = product.available && product.stock > 0;
      return `<article class="erp-product"><div class="erp-product-image"><img src="${escapeHtml(imageUrl(product.image))}" alt="${escapeHtml(product.name)}" loading="lazy"><span class="product-category">${escapeHtml(product.category)}</span></div><div class="erp-product-info"><div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.detail)}</p></div><span class="product-prices">${product.listPrice > product.price ? `<del>${money(product.listPrice)}</del>` : ""}<strong>${money(product.price)}</strong></span></div><div class="product-buy"><span class="stock-caption">${product.stock > 0 ? `${product.stock} tersedia` : "Stok habis"}</span>${quantity ? `<div class="quantity-control"><button type="button" data-action="cart-minus" data-id="${product.id}" aria-label="Kurangi ${escapeHtml(product.name)}">−</button><b>${quantity}</b><button type="button" data-action="cart-plus" data-id="${product.id}" aria-label="Tambah ${escapeHtml(product.name)}">+</button></div>` : `<button class="small-action" type="button" data-action="cart-plus" data-id="${product.id}" ${canOrder ? "" : "disabled"}>Tambah ke transaksi<span aria-hidden="true">+</span></button>`}</div></article>`;
    }).join("")}</div>`;
  }

  function cartPanel() {
    const entries = cartEntries();
    return `<form class="cart-panel" data-form="checkout" data-payment-form><div class="cart-heading"><div><p class="eyebrow">TRANSAKSI BARU</p><h2>${entries.length ? `${entries.length} pilihan` : "Keranjang kosong"}</h2></div><span class="cart-count">${entries.reduce((sum, entry) => sum + entry.quantity, 0)}</span></div>${entries.length ? `<div class="cart-lines">${entries.map(({ product, quantity }) => `<div class="cart-line"><span>${quantity}× ${escapeHtml(product.name)}</span><strong>${money(product.price * quantity)}</strong></div>`).join("")}</div><div class="cart-total"><span>Total</span><strong>${money(cartTotal())}</strong></div><label class="payment-method">Metode pembayaran<select name="paymentMethod" required><option value="Tunai">Tunai</option><option value="QRIS">QRIS</option><option value="Transfer bank">Transfer bank</option><option value="Kartu debit">Kartu debit</option></select></label><div class="qris-payment" hidden><img class="qris-image" src="qris.jpg" alt="QRIS resmi Baker Old"><p class="qris-unavailable" hidden>QRIS toko belum dipasang. Simpan gambar QRIS resmi sebagai <strong>qris.jpg</strong> di folder proyek.</p><p class="qris-instructions">Total pembayaran: <strong>${money(cartTotal())}</strong>. Pastikan status berhasil sebelum mengonfirmasi pembayaran.</p></div><button class="primary-action wide-action" data-default-label="Bayar & selesaikan" data-qris-label="Konfirmasi pembayaran diterima" type="submit">Bayar & selesaikan<span aria-hidden="true">→</span></button><p class="cart-note">Stok produk diperbarui setelah pembayaran.</p>` : `<p class="empty-copy">Pilih roti untuk transaksi.</p>`}</form>`;
  }

  function cashierMemberRegistrationView() {
    return `<section class="panel cashier-member-panel"><div class="panel-heading"><div><span class="section-overline">DATA PELANGGAN</span><h3>Daftarkan member</h3></div></div><form class="member-register-form" data-form="cashier-member"><label>Nama<input name="name" maxlength="70" autocomplete="name" required></label><label>Nomor WhatsApp<input name="phone" type="tel" inputmode="tel" maxlength="18" autocomplete="tel" placeholder="08xx atau +62" required></label><button class="small-action" type="submit">Tambah member</button></form></section>`;
  }

  function posView() {
    const completed = state.orders.filter((order) => order.status === "completed");
    return `<div class="welcome-row compact-welcome"><div><p class="eyebrow">FRONTLINER · COUNTER 01</p><h2>Transaksi baru</h2><p>Tambah item, periksa jumlah, lalu selesaikan pembayaran.</p></div><div class="counter-note"><span class="live-dot"></span>Kasir siap</div></div><div class="pos-layout"><section><div class="section-bar"><div><span class="section-overline">PRODUK AKTIF</span><h2>Pilih produk</h2></div><span class="quiet-count">${completed.length} transaksi selesai</span></div>${renderProducts()}</section><aside class="pos-aside">${cashierMemberRegistrationView()}${cartPanel()}</aside></div>`;
  }

  function cashierOrders() {
    const orders = state.orders.filter((order) => order.status !== "completed").sort((first, second) => second.createdAt.localeCompare(first.createdAt));
    return `<div class="page-intro"><div><p class="eyebrow">FRONTLINER · PESANAN & PRODUKSI</p><h2>Antrean pesanan</h2><p>Konfirmasi pesanan, tandai siap setelah dibuat, lalu terima pembayaran dan serahkan.</p></div><span class="quiet-count">${orders.length} pesanan aktif</span></div><div class="order-grid">${orders.length ? orders.map((order) => {
      const unpaid = order.payment !== "Lunas";
      const action = order.status === "pending" ? `<button class="small-action" data-action="confirm-order" data-id="${order.id}">Konfirmasi pesanan <span>→</span></button>` : order.status === "in_production" ? `<button class="primary-action" data-action="ready-order" data-id="${order.id}">Tandai siap diambil <span>→</span></button>` : order.status === "ready" && !unpaid ? `<button class="primary-action" data-action="complete-order" data-id="${order.id}">Serahkan pesanan <span>→</span></button>` : order.status === "ready" && handoverOrderId !== order.id ? `<button class="primary-action" data-action="prepare-handover" data-id="${order.id}">Terima pembayaran & serahkan <span>→</span></button>` : "";
      const paymentForm = handoverOrderId === order.id ? `<form class="handover-form" data-form="handover" data-payment-form data-id="${escapeHtml(order.id)}"><label class="payment-method">Metode pembayaran<select name="paymentMethod" required><option value="Tunai">Tunai</option><option value="QRIS">QRIS</option><option value="Transfer bank">Transfer bank</option><option value="Kartu debit">Kartu debit</option></select></label><div class="qris-payment" hidden><img class="qris-image" src="qris.jpg" alt="QRIS resmi Baker Old"><p class="qris-unavailable" hidden>QRIS toko belum dipasang. Simpan gambar QRIS resmi sebagai <strong>qris.jpg</strong> di folder proyek.</p><p class="qris-instructions">Total tagihan ${money(order.total)}. Pastikan pembayaran berhasil sebelum menyerahkan produk.</p></div><div class="handover-actions"><button class="primary-action wide-action" data-default-label="Konfirmasi pembayaran & serahkan" data-qris-label="Konfirmasi QRIS & serahkan" type="submit">Konfirmasi pembayaran & serahkan <span aria-hidden="true">→</span></button><button class="small-action handover-cancel" data-action="cancel-handover" data-id="${escapeHtml(order.id)}" type="button">Batal</button></div></form>` : "";
      return orderCard(order, `${action}${paymentForm}`);
    }).join("") : `<div class="empty-state">Semua pesanan sudah selesai.</div>`}</div>`;
  }

  function productionView() {
    const orders = state.orders.filter((order) => ["in_production", "ready"].includes(order.status));
    const active = orders.filter((order) => order.status === "in_production").length;
    return `<div class="page-intro"><div><p class="eyebrow">BAKER · BARISTA · PERSIAPAN</p><h2>Antrean produksi</h2><p>Kerjakan pesanan yang sudah dikonfirmasi kasir. Tandai siap saat seluruh item keluar oven.</p></div><span class="quiet-count">${active} sedang dikerjakan</span></div><div class="production-board"><section class="production-column"><div class="column-heading"><span class="column-dot is-baking"></span><h3>Perlu disiapkan</h3><b>${active}</b></div>${orders.filter((order) => order.status === "in_production").map((order) => orderCard(order, `<button class="primary-action" data-action="ready-order" data-id="${order.id}">Tandai siap diambil <span>→</span></button>`)).join("") || `<div class="empty-state">Tidak ada pesanan di antrean.</div>`}</section><section class="production-column"><div class="column-heading"><span class="column-dot is-ready"></span><h3>Siap diserahkan</h3><b>${orders.filter((order) => order.status === "ready").length}</b></div>${orders.filter((order) => order.status === "ready").map((order) => orderCard(order)).join("") || `<div class="empty-state">Belum ada pesanan siap.</div>`}</section></div>`;
  }

  function inventoryView() {
    const lowCount = state.inventory.filter(isLowIngredientStock).length;
    if (state.role === "cashier") {
      const hasPendingAlert = (itemType, itemId) => state.stockAlerts.some((alert) => alert.itemType === itemType && alert.itemId === itemId && alert.status === "Menunggu");
      const makeReportButton = (itemType, item) => {
        const isLow = itemType === "ingredient" ? isLowIngredientStock(item) : item.stock <= 2;
        return isLow ? hasPendingAlert(itemType, item.id) ? `<small class="table-footnote">Laporan menunggu owner</small>` : `<button class="small-action" type="button" data-action="report-low-stock" data-item-type="${itemType}" data-id="${item.id}">Lapor restok</button>` : `<span class="inventory-alert">Stok aman</span>`;
      };
      const ingredients = state.inventory.map((item) => `<div class="inventory-row"><div class="ingredient-name"><span class="ingredient-mark">${escapeHtml(item.name.slice(0, 1))}</span><span><strong>${escapeHtml(item.name)}</strong></span></div><strong class="inventory-quantity ${isLowIngredientStock(item) ? "quantity-low" : ""}">${item.stock} <small>${escapeHtml(item.unit)}</small></strong><span class="minimum-quantity">Minimum ${item.minimum} ${escapeHtml(item.unit)}</span>${makeReportButton("ingredient", item)}</div>`).join("");
      const products = state.products.map((product) => `<div class="inventory-row"><div class="ingredient-name"><span class="ingredient-mark">${escapeHtml(product.name.slice(0, 1))}</span><span><strong>${escapeHtml(product.name)}</strong></span></div><strong class="inventory-quantity ${product.stock <= 2 ? "quantity-low" : ""}">${product.stock} <small>unit</small></strong><span class="minimum-quantity">${product.available ? "Aktif dijual" : "Tidak tersedia"}</span>${makeReportButton("product", product)}</div>`).join("");
      return `<div class="page-intro"><div><p class="eyebrow">KASIR · PEMANTAUAN</p><h2>Stok bahan & produk</h2><p>Stok hanya dapat dilihat. Laporkan bahan atau produk yang hampir habis kepada owner.</p></div><span class="inventory-alert ${lowCount ? "has-alert" : ""}">${lowCount ? `${lowCount} bahan perlu restok` : "Stok bahan aman"}</span></div><div class="inventory-table"><div class="table-head"><span>Bahan baku</span><span>Stok tersedia</span><span>Keterangan</span><span>Laporan</span></div>${ingredients}</div><div class="inventory-table"><div class="table-head"><span>Produk siap jual</span><span>Stok tersedia</span><span>Status menu</span><span>Laporan</span></div>${products}</div><p class="table-footnote">Kasir tidak dapat mengubah jumlah stok; laporan restok masuk ke daftar owner.</p>`;
    }
    const productStockRows = state.products.map((product) => `<div class="inventory-row"><div class="ingredient-name"><span class="ingredient-mark">${product.name.slice(0, 1)}</span><span><strong>${escapeHtml(product.name)}</strong><small>${product.available ? "Tersedia untuk penjualan" : "Tidak tersedia"}</small></span></div><strong class="inventory-quantity ${product.stock <= 0 ? "quantity-low" : ""}">${product.stock} <small>unit</small></strong><span class="minimum-quantity">—</span><form class="stock-form" data-form="stock" data-id="${product.id}"><input type="number" min="1" max="500" value="5" aria-label="Jumlah produk siap jual untuk ${escapeHtml(product.name)}"><button type="submit" aria-label="Catat produk masuk untuk ${escapeHtml(product.name)}">+ Masuk</button></form></div>`).join("");
    return `<div class="page-intro"><div><p class="eyebrow">GUDANG · PEMANTAUAN BAHAN</p><h2>Stok bahan & produk</h2><p>Catat bahan baku dan produk siap jual saat penerimaan.</p></div><span class="inventory-alert ${lowCount ? "has-alert" : ""}">${lowCount ? `${lowCount} perlu restok` : "Semua stok aman"}</span></div><div class="inventory-table"><div class="table-head"><span>Bahan baku</span><span>Stok tersedia</span><span>Minimum</span><span>Tambah stok</span></div>${state.inventory.map((item) => `<div class="inventory-row"><div class="ingredient-name"><span class="ingredient-mark">${item.name.slice(0, 1)}</span><span><strong>${escapeHtml(item.name)}</strong><small>${isLowIngredientStock(item) ? "Perlu restok" : "Stok aman"}</small></span></div><strong class="inventory-quantity ${isLowIngredientStock(item) ? "quantity-low" : ""}">${item.stock} <small>${escapeHtml(item.unit)}</small></strong><span class="minimum-quantity">${item.minimum} ${escapeHtml(item.unit)}</span><form class="stock-form" data-form="stock" data-id="${item.id}"><input type="number" min="1" max="500" value="5" aria-label="Jumlah bahan masuk untuk ${escapeHtml(item.name)}"><button type="submit" aria-label="Catat bahan masuk untuk ${escapeHtml(item.name)}">+ Masuk</button></form></div>`).join("")}</div><div class="inventory-table"><div class="table-head"><span>Produk siap jual</span><span>Stok tersedia</span><span>Minimum</span><span>Tambah stok</span></div>${productStockRows}</div><p class="table-footnote">Peringatan bahan kg aktif saat stok di bawah 4 kg atau mencapai minimum.</p>`;
  }

  function overviewView() {
    const completed = state.orders.filter((order) => order.status === "completed");
    const revenue = completed.reduce((sum, order) => sum + order.total, 0);
    const waiting = state.orders.filter((order) => order.status !== "completed").length;
    const lowItems = state.inventory.filter(isLowIngredientStock);
    const recent = [...state.orders].sort((first, second) => second.createdAt.localeCompare(first.createdAt)).slice(0, 4);
    const dateLabel = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(new Date()).toLocaleUpperCase("id-ID");
    return `<div class="overview-greeting"><div><p class="eyebrow">${dateLabel} · TOKO JAKARTA</p><h2>Ritme toko hari ini.</h2><p>Semua yang bergerak di Baker Old, dalam satu pandangan.</p></div><a class="primary-action" href="products.html">Lihat menu publik <span>↗</span></a></div><div class="metric-grid">${metric("Penjualan tercatat", money(revenue), `${completed.length} transaksi selesai`, "metric-primary")}${metric("Pesanan aktif", String(waiting).padStart(2, "0"), "Menunggu · produksi · siap")}${metric("Produk tersedia", String(state.products.filter((product) => product.available).length).padStart(2, "0"), `Dari ${state.products.length} item katalog`)}${metric("Perlu restok", String(lowItems.length).padStart(2, "0"), lowItems.length ? lowItems.map((item) => item.name).join(", ") : "Bahan baku mencukupi", lowItems.length ? "metric-warning" : "")}</div><div class="overview-lower"><section class="panel recent-panel"><div class="panel-heading"><div><span class="section-overline">AKTIVITAS TERKINI</span><h3>Pesanan hari ini</h3></div><button class="text-action" data-view="transactions">Semua transaksi <span>→</span></button></div><div class="recent-list">${recent.map((order) => `<div class="recent-row"><span class="recent-time">${formatTime(order)}</span><span class="recent-customer"><strong>${escapeHtml(order.name)}</strong><small>${escapeHtml(orderItems(order))}</small></span><span class="recent-amount">${money(order.total)}</span><span class="status status-${order.status}">${statusLabel(order.status)}</span></div>`).join("")}</div></section><aside class="panel operations-panel"><div class="panel-heading"><div><span class="section-overline">PERHATIAN</span><h3>Butuh tindakan</h3></div><span class="attention-count">${lowItems.length + state.orders.filter((order) => order.status === "pending").length}</span></div>${state.orders.filter((order) => order.status === "pending").map((order) => `<div class="attention-row"><span class="attention-icon">!</span><span><strong>Pesanan menunggu</strong><small>${escapeHtml(order.name)} · ${escapeHtml(order.id)}</small></span></div>`).join("")}${lowItems.map((item) => `<div class="attention-row"><span class="attention-icon">!</span><span><strong>${escapeHtml(item.name)}</strong><small>${item.stock} ${escapeHtml(item.unit)} · minimum ${item.minimum}</small></span></div>`).join("")}${!lowItems.length && !state.orders.some((order) => order.status === "pending") ? `<p class="all-clear">Operasional berjalan lancar.</p>` : ""}</aside></div>`;
  }

  function transactionsView() {
    const orders = [...state.orders].sort((first, second) => second.createdAt.localeCompare(first.createdAt));
    return `<div class="page-intro"><div><p class="eyebrow">PEMILIK · LAPORAN PENJUALAN</p><h2>Semua transaksi</h2><p>Riwayat pesanan pelanggan dan transaksi langsung di kasir.</p></div><div class="report-total"><small>Total transaksi selesai</small><strong>${money(orders.filter((order) => order.status === "completed").reduce((sum, order) => sum + order.total, 0))}</strong></div></div><div class="inventory-table transaction-table"><div class="table-head"><span>Pesanan</span><span>Pelanggan</span><span>Waktu</span><span>Total</span></div>${orders.map((order) => `<div class="transaction-row"><div><strong>${escapeHtml(order.id)}</strong><small>${escapeHtml(order.channel)}${order.paymentMethod ? ` · ${escapeHtml(order.paymentMethod)}` : ""}</small></div><span>${escapeHtml(order.name)}</span><span>${formatTime(order)}</span><span><strong>${money(order.total)}</strong><small class="status status-${order.status}">${statusLabel(order.status)}</small></span></div>`).join("")}</div>`;
  }

  function catalogView() {
    return `<div class="page-intro"><div><p class="eyebrow">SUPER ADMIN · PENGELOLAAN PRODUK</p><h2>Katalog produk</h2><p>Atur harga jual dan visibilitas item pada menu pelanggan maupun kasir.</p></div><span class="quiet-count">${state.products.length} produk</span></div><div class="catalog-list">${state.products.map((product) => `<article class="catalog-row"><img src="${escapeHtml(imageUrl(product.image, 160))}" alt="" loading="lazy"><div class="catalog-info"><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.category)} · ${product.stock} stok siap jual</small></div><label class="price-editor"><span>Harga jual${product.listPrice > product.price ? ` · normal ${money(product.listPrice)}` : ""}</span><span class="price-input-wrap">Rp<input type="number" min="1000" max="5000000" step="1" value="${product.price}" data-price-id="${product.id}" aria-label="Harga ${escapeHtml(product.name)}"></span></label><label class="availability-toggle"><input type="checkbox" data-availability-id="${product.id}" ${product.available ? "checked" : ""}><span>Tersedia</span></label></article>`).join("")}</div><p class="table-footnote">Harga promo yang terlihat di Grab dijadikan harga jual. Harga normal ditampilkan bila Grab mencantumkan diskon.</p>`;
  }

  function employeesView() {
    const activeCount = state.employees.filter((employee) => employee.status === "Aktif").length;
    return `<div class="page-intro"><div><p class="eyebrow">OWNER · SDM & TIM</p><h2>Data karyawan</h2><p>Daftar identitas, jabatan, status, dan tanggal bergabung untuk seluruh tim Baker Old.</p></div><span class="quiet-count">${activeCount} karyawan aktif</span></div><div class="inventory-table"><div class="table-head"><span>Karyawan</span><span>Jabatan</span><span>Departemen</span><span>Status</span><span>Gabung</span></div>${state.employees.map((employee) => `<div class="employee-row"><div class="employee-identity"><span>${employee.id}</span><strong>${escapeHtml(employee.name)}</strong><small>${escapeHtml(employee.phone)}</small></div><span>${escapeHtml(employee.role)}</span><span>${escapeHtml(employee.department)}</span><span><b class="employee-status ${employee.status === "Aktif" ? "is-active" : "is-inactive"}">${escapeHtml(employee.status)}</b></span><span>${escapeHtml(employee.joined)}</span></div>`).join("")}</div><p class="table-footnote">Data karyawan disimpan pada perangkat ini dan hanya dapat diakses dari akun owner.</p>`;
  }

  function attendanceView() {
    const present = state.attendance.filter((record) => record.status === "Hadir").length;
    return `<div class="page-intro"><div><p class="eyebrow">OWNER · KEHADIRAN</p><h2>Data absen</h2><p>Catatan waktu masuk, keluar, durasi, dan status kehadiran seluruh karyawan.</p></div><span class="quiet-count">${present} karyawan hadir</span></div><div class="inventory-table"><div class="table-head"><span>Karyawan</span><span>Tanggal</span><span>Masuk</span><span>Keluar</span><span>Durasi</span><span>Status</span></div>${state.attendance.map((record) => `<div class="attendance-row"><div class="employee-identity"><span>${escapeHtml(record.employeeId)}</span><strong>${escapeHtml(record.employeeName)}</strong></div><span>${escapeHtml(record.date)}</span><span>${escapeHtml(record.clockIn)}</span><span>${escapeHtml(record.clockOut)}</span><span>${escapeHtml(record.duration)}</span><span><b class="attendance-status ${record.status === "Hadir" ? "is-present" : "is-absent"}">${escapeHtml(record.status)}</b></span></div>`).join("")}</div><p class="table-footnote">Catatan absen dapat diperbarui dengan menambahData melalui state lokal.</p>`;
  }

  function payrollView() {
    const totalPayroll = state.payroll.reduce((sum, record) => sum + record.net, 0);
    return `<div class="page-intro"><div><p class="eyebrow">OWNER · GAJI & BAGIANA</p><h2>Payroll</h2><p>Rincian gaji, tunjangan, potongan, dan estimasi bersih yang siap dibayar.</p></div><div class="report-total"><small>Total bersih bulan ini</small><strong>${money(totalPayroll)}</strong></div></div><div class="inventory-table payroll-table"><div class="table-head payroll-table-head"><span>Karyawan</span><span>Periode</span><span>Gaji</span><span>Tunjangan</span><span>Potongan</span><span>Bersih</span><span>Status</span></div>${state.payroll.map((record) => `<div class="payroll-row"><div class="employee-identity"><span>${escapeHtml(record.employeeId)}</span><strong>${escapeHtml(record.employeeName)}</strong></div><input class="payroll-editor" type="month" value="${payrollPeriodInputValue(record.period)}" data-payroll-id="${record.id}" data-payroll-field="period" aria-label="Periode payroll ${escapeHtml(record.employeeName)}" required><input class="payroll-editor" type="number" min="0" step="1000" value="${record.salary}" data-payroll-id="${record.id}" data-payroll-field="salary" aria-label="Gaji ${escapeHtml(record.employeeName)}"><input class="payroll-editor" type="number" min="0" step="1000" value="${record.allowance}" data-payroll-id="${record.id}" data-payroll-field="allowance" aria-label="Tunjangan ${escapeHtml(record.employeeName)}"><input class="payroll-editor" type="number" min="0" step="1000" value="${record.deduction}" data-payroll-id="${record.id}" data-payroll-field="deduction" aria-label="Potongan ${escapeHtml(record.employeeName)}"><span><strong>${money(record.net)}</strong></span><select class="payroll-editor" data-payroll-id="${record.id}" data-payroll-field="status" aria-label="Status payroll ${escapeHtml(record.employeeName)}"><option value="Menunggu" ${record.status === "Menunggu" ? "selected" : ""}>Menunggu</option><option value="Dibayar" ${record.status === "Dibayar" ? "selected" : ""}>Dibayar</option></select></div>`).join("")}</div><p class="table-footnote">Perubahan payroll tersimpan otomatis. Nilai bersih dihitung dari gaji + tunjangan - potongan.</p>`;
  }

  function recipesManagementView() {
    return `<section class="recipe-list">${state.recipes.map((recipe) => {
      const product = productById(recipe.productId);
      if (!product) return "";
      const cost = costPerProduct(product.id);
      const ingredientRows = recipe.ingredients.map((line) => {
        const item = state.inventory.find((entry) => entry.id === line.ingredientId);
        if (!item) return "";
        return `<div class="recipe-ingredient"><span>${escapeHtml(item.name)} · ${escapeHtml(item.unit)}</span><label><input type="number" min="0.001" step="0.001" value="${line.quantity}" data-recipe-quantity data-product-id="${product.id}" data-ingredient-id="${item.id}" ${recipe.locked ? "disabled" : ""} aria-label="Takaran ${escapeHtml(item.name)} untuk ${escapeHtml(product.name)}"></label><button class="text-action" type="button" data-action="remove-recipe-line" data-id="${product.id}" data-ingredient-id="${item.id}" ${recipe.locked ? "disabled" : ""} aria-label="Hapus ${escapeHtml(item.name)}">Hapus</button></div>`;
      }).join("");
      const ingredientOptions = state.inventory.map((item) => `<option value="${item.id}">${escapeHtml(item.name)} (${escapeHtml(item.unit)})</option>`).join("");
      return `<article class="recipe-row"><div class="recipe-heading"><div><span class="section-overline">${escapeHtml(product.category)}</span><h3>${escapeHtml(product.name)}</h3></div><button class="small-action" type="button" data-action="toggle-recipe" data-id="${product.id}">${recipe.locked ? "Terkunci" : "Buka standar"}</button></div><div class="recipe-cost">Biaya bahan / porsi <strong>${money(cost)}</strong></div>${ingredientRows || `<p class="empty-copy">Belum ada bahan di resep.</p>`}${recipe.locked ? "" : `<form class="inline-form" data-form="recipe-line" data-product-id="${product.id}"><select name="ingredientId" required>${ingredientOptions}</select><input name="quantity" type="number" min="0.001" step="0.001" placeholder="Takaran" required><button class="primary-action" type="submit">Tambah bahan</button></form>`}</article>`;
    }).join("")}</section><p class="table-footnote">Penjualan memakai resep tersimpan untuk mengurangi stok bahan. Satuan harus sama dengan satuan stok.</p>`;
  }

  function inventoryManagementView() {
    const ingredientOptions = state.inventory.map((item) => `<option value="${item.id}">${escapeHtml(item.name)} (${escapeHtml(item.unit)})</option>`).join("");
    const wastageRows = [...state.wastage].reverse().slice(0, 8).map((entry) => `<div class="ranking-row"><span>${escapeHtml(entry.date)}</span><span>${escapeHtml(entry.materialName)} · ${escapeHtml(entry.reason)}</span><strong>${entry.quantity} ${escapeHtml(entry.unit)}</strong></div>`).join("") || `<p class="empty-copy">Belum ada catatan wastage.</p>`;
    let transferRows = [...state.transfers].reverse().slice(0, 8).map((entry) => `<div class="ranking-row"><span>${escapeHtml(entry.date)}</span><span>${escapeHtml(entry.materialName)} → ${escapeHtml(entry.destination)}</span><strong>${entry.quantity} ${escapeHtml(entry.unit)} · ${escapeHtml(entry.status)}${entry.status === "Dikirim" ? ` <button class="text-action" data-action="transfer-receive" data-id="${entry.id}">Terima</button>` : ""}</strong></div>`).join("") || `<p class="empty-copy">Belum ada mutasi stok.</p>`;
    transferRows += Object.entries(state.branchInventory).flatMap(([branch, stocks]) => Object.entries(stocks).map(([ingredientId, quantity]) => {
      const ingredient = state.inventory.find((item) => item.id === ingredientId);
      return `<div class="ranking-row"><span>Stok cabang</span><span>${escapeHtml(branch)} · ${escapeHtml(ingredient?.name || "Bahan")}</span><strong>${quantity} ${escapeHtml(ingredient?.unit || "unit")}</strong></div>`;
    })).join("");
    const stockAlertRows = [...state.stockAlerts].reverse().slice(0, 10).map((alert) => `<div class="ranking-row"><span>${escapeHtml(alert.itemType === "product" ? "Produk" : "Bahan baku")}</span><span>${escapeHtml(alert.itemName)} · ${escapeHtml(new Date(alert.createdAt).toLocaleString("id-ID"))}</span><strong>${alert.status === "Menunggu" ? `<button class="small-action" type="button" data-action="resolve-stock-alert" data-id="${alert.id}">Tandai ditangani</button>` : "Ditangani"}</strong></div>`).join("") || `<p class="empty-copy">Belum ada laporan dari kasir.</p>`;
    if (state.role !== "owner") return "";
    return `<section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">LAPORAN KASIR</span><h3>Permintaan restok</h3></div></div><div class="ranking-list">${stockAlertRows}</div></section><div class="report-columns inventory-actions"><section class="panel disposal-panel"><div class="panel-heading"><div><span class="section-overline">WASTAGE</span><h3>Catat bahan terbuang</h3></div></div><form class="stack-form" data-form="wastage"><label>Bahan${`<select name="ingredientId" required>${ingredientOptions}</select>`}</label><label>Jumlah<input name="quantity" type="number" min="0.001" step="0.001" required></label><label>Alasan<select name="reason"><option>Kedaluwarsa</option><option>Rusak</option><option>Produksi gagal</option><option>Lainnya</option></select></label><button class="primary-action" type="submit">Kurangi stok & simpan laporan</button></form><div class="ranking-list">${wastageRows}</div></section><section class="panel"><div class="panel-heading"><div><span class="section-overline">MUTASI ANTAR CABANG</span><h3>Kirim bahan</h3></div></div><form class="stack-form" data-form="transfer"><label>Bahan<select name="ingredientId" required>${ingredientOptions}</select></label><label>Jumlah<input name="quantity" type="number" min="0.001" step="0.001" required></label><label>Cabang tujuan<select name="destination"><option>Toko Bandung</option><option>Toko Surabaya</option></select></label><button class="primary-action" type="submit">Catat pengiriman stok</button></form><div class="ranking-list">${transferRows}</div></section></div>`;
  }

  function assetMonthsBetween(startDate, endMonth) {
    if (!startDate || !endMonth) return 0;
    const [startYear, startMonth] = startDate.slice(0, 7).split("-").map(Number);
    const [endYear, month] = endMonth.slice(0, 7).split("-").map(Number);
    return (endYear - startYear) * 12 + month - startMonth + 1;
  }

  function assetMonthlyDepreciation(asset, month = new Date().toISOString().slice(0, 7)) {
    const cost = Number(asset.purchaseCost) || 0;
    const salvage = Math.min(cost, Number(asset.salvageValue) || 0);
    const usefulLife = Number(asset.usefulLifeMonths) || 0;
    if (!asset.purchaseDate || cost <= salvage || usefulLife <= 0 || month < asset.purchaseDate.slice(0, 7)) return 0;
    if (asset.disposedAt && asset.disposedAt.slice(0, 7) < month) return 0;
    const monthsInUse = assetMonthsBetween(asset.purchaseDate, month);
    return monthsInUse <= usefulLife ? (cost - salvage) / usefulLife : 0;
  }

  function assetCumulativeDepreciation(asset, throughMonth = new Date().toISOString().slice(0, 7)) {
    if (!asset.purchaseDate) return 0;
    const stopMonth = asset.disposedAt && asset.disposedAt.slice(0, 7) < throughMonth ? asset.disposedAt.slice(0, 7) : throughMonth;
    const [year, month] = asset.purchaseDate.slice(0, 7).split("-").map(Number);
    const start = new Date(year, month - 1, 1);
    const months = Math.max(0, assetMonthsBetween(asset.purchaseDate, stopMonth));
    let depreciation = 0;
    for (let offset = 0; offset < months; offset += 1) {
      const date = new Date(start.getFullYear(), start.getMonth() + offset, 1);
      depreciation += assetMonthlyDepreciation(asset, `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
    }
    return depreciation;
  }

  function assetBookValueAt(asset, date = asset.disposedAt || new Date().toISOString().slice(0, 10)) {
    const cost = Number(asset.purchaseCost) || 0;
    const salvage = Math.min(cost, Number(asset.salvageValue) || 0);
    const usefulLife = Number(asset.usefulLifeMonths) || 0;
    if (!asset.purchaseDate || usefulLife <= 0 || date.slice(0, 7) < asset.purchaseDate.slice(0, 7)) return cost;
    const monthsInUse = Math.min(usefulLife, assetMonthsBetween(asset.purchaseDate, date));
    return Math.max(salvage, Math.round(cost - ((cost - salvage) / usefulLife) * monthsInUse));
  }

  function assetAlertCount() {
    const today = new Date().toISOString().slice(0, 10);
    const dueLimit = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const issues = state.assetIssues.filter((issue) => issue.status !== "Selesai").length;
    const dueAssets = state.assets.filter((asset) => asset.status !== "Dilepas" && ((asset.nextServiceDate && asset.nextServiceDate <= dueLimit) || (asset.warrantyEndDate && asset.warrantyEndDate >= today && asset.warrantyEndDate <= dueLimit))).length;
    return issues + dueAssets;
  }

  function assetsView() {
    const categories = ["Produksi", "Penyimpanan", "Furnitur", "Perlengkapan", "Display", "Fasilitas", "Keamanan", "Teknologi", "Lainnya"];
    const statuses = ["Belum diperiksa", "Baik", "Dalam perawatan", "Rusak", "Tidak aktif"];
    const assets = [...state.assets].sort((first, second) => first.name.localeCompare(second.name, "id"));
    const suppliers = state.suppliers.map((supplier) => `<option value="${escapeHtml(supplier.id)}">${escapeHtml(supplier.name)}</option>`).join("");
    const activeAssets = assets.filter((asset) => asset.status !== "Dilepas");
    const today = new Date().toISOString().slice(0, 10);
    const dueLimit = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const alerts = assets.flatMap((asset) => {
      const items = [];
      if (asset.status !== "Dilepas" && asset.nextServiceDate && asset.nextServiceDate <= dueLimit) items.push({ asset, label: asset.nextServiceDate < today ? "Servis terlambat" : "Jadwal servis", date: asset.nextServiceDate });
      if (asset.status !== "Dilepas" && asset.warrantyEndDate && asset.warrantyEndDate >= today && asset.warrantyEndDate <= dueLimit) items.push({ asset, label: "Garansi segera berakhir", date: asset.warrantyEndDate });
      return items;
    });
    const alertRows = alerts.map(({ asset, label, date }) => `<div class="service-alert-row"><span><strong>${escapeHtml(asset.name)} · ${label}</strong><small>${escapeHtml(asset.location)} · ${new Date(`${date}T00:00:00`).toLocaleDateString("id-ID")}</small></span><span>${escapeHtml(asset.status)}</span></div>`).join("") || `<p class="empty-copy">Tidak ada jadwal servis atau garansi yang perlu diperhatikan dalam 30 hari.</p>`;
    const openIssues = state.assetIssues.filter((issue) => issue.status !== "Selesai").slice().reverse();
    const openIssueRows = openIssues.map((issue) => {
      const asset = assets.find((entry) => entry.id === issue.assetId);
      return `<div class="service-alert-row"><span><strong>${escapeHtml(asset?.name || "Aset dihapus")}</strong><small>${escapeHtml(issue.severity)} · ${escapeHtml(issue.description)} · ${escapeHtml(issue.reportedBy || "Staf")}</small></span><button class="small-action" type="button" data-action="asset-issue-resolve" data-id="${escapeHtml(issue.id)}">Tandai ditangani</button></div>`;
    }).join("") || `<p class="empty-copy">Belum ada laporan kerusakan terbuka.</p>`;
    const resolvedIssues = state.assetIssues.filter((issue) => issue.status === "Selesai").slice().reverse().slice(0, 8);
    const resolvedIssueRows = resolvedIssues.map((issue) => `<div class="service-alert-row"><span><strong>${escapeHtml(issue.assetName || assets.find((asset) => asset.id === issue.assetId)?.name || "Aset dihapus")}</strong><small>${escapeHtml(issue.severity)} · ${escapeHtml(issue.description)} · ${escapeHtml(issue.reportedBy || "Staf")}</small></span><span>Ditangani ${issue.resolvedAt ? new Date(issue.resolvedAt).toLocaleDateString("id-ID") : ""}</span></div>`).join("") || `<p class="empty-copy">Belum ada laporan yang ditangani.</p>`;
    const issueRows = `${openIssueRows}<details class="asset-issue-history"><summary>Riwayat ditangani (${resolvedIssues.length})</summary>${resolvedIssueRows}</details>`;
    const rows = assets.map((asset) => {
      const assetId = escapeHtml(asset.id);
      const statusOptions = [...statuses, ...(asset.status === "Dilepas" ? ["Dilepas"] : [])].map((status) => `<option value="${status}" ${asset.status === status ? "selected" : ""}>${status}</option>`).join("");
      const supplier = state.suppliers.find((entry) => entry.id === asset.supplierId);
      const latestService = asset.maintenance[0];
      const currentYear = new Date().getFullYear().toString();
      const repairRecords = asset.maintenance.filter((entry) => entry.type === "repair" && entry.date?.startsWith(currentYear));
      const repairCost = repairRecords.reduce((sum, entry) => sum + (Number(entry.cost) || 0), 0);
      const depreciation = assetMonthlyDepreciation(asset);
      const disposalDetails = asset.disposedAt ? `Dilepas ${new Date(`${asset.disposedAt}T00:00:00`).toLocaleDateString("id-ID")} · ${escapeHtml(asset.disposalReason || "")}` : "Belum dilepas";
      const recentRepairs = asset.maintenance.slice(0, 5).map((entry) => `<div class="ranking-row"><span>${new Date(`${entry.date}T00:00:00`).toLocaleDateString("id-ID")} · ${entry.type === "repair" ? "Perbaikan" : "Preventif"}<small>${escapeHtml(entry.note)}</small></span><strong>${money(entry.cost || 0)}</strong></div>`).join("") || `<p class="empty-copy">Belum ada catatan servis.</p>`;
      const transferHistory = asset.transfers.slice(0, 5).map((entry) => `<div class="ranking-row"><span>${new Date(`${entry.date}T00:00:00`).toLocaleDateString("id-ID")} · ${escapeHtml(entry.from)} → ${escapeHtml(entry.to)}<small>${escapeHtml(entry.note || "Mutasi lokasi")}</small></span></div>`).join("") || `<p class="empty-copy">Belum ada mutasi lokasi.</p>`;
      return `<div class="asset-row ${asset.status === "Dilepas" ? "is-disposed" : ""}"><span class="asset-primary"><strong>${escapeHtml(asset.name)}</strong><small>${escapeHtml(asset.category)} · ${assetId}</small><small>${escapeHtml(asset.brand || "Merek belum dicatat")} ${escapeHtml(asset.model || "")} · SN ${escapeHtml(asset.serialNumber || "—")}</small><details class="asset-details"><summary>Detail registrasi</summary><form data-form="asset-details" data-id="${assetId}"><label>Merek<input name="brand" maxlength="50" value="${escapeHtml(asset.brand)}"></label><label>Tipe / model<input name="model" maxlength="70" value="${escapeHtml(asset.model)}"></label><label>Nomor seri<input name="serialNumber" maxlength="70" value="${escapeHtml(asset.serialNumber)}"></label><label>Supplier<select name="supplierId"><option value="">Pilih supplier</option>${suppliers}</select></label><label>Garansi sampai<input name="warrantyEndDate" type="date" value="${escapeHtml(asset.warrantyEndDate)}"></label><label>Masa pakai (bulan)<input name="usefulLifeMonths" type="number" min="1" max="600" value="${asset.usefulLifeMonths}" required></label><label>Nilai residu (Rp)<input name="salvageValue" type="number" min="0" step="1000" value="${asset.salvageValue}" required></label><label>Lokasi<input name="location" maxlength="80" value="${escapeHtml(asset.location)}" required></label><label>Interval servis (bulan)<input name="maintenanceIntervalMonths" type="number" min="0" max="120" value="${asset.maintenanceIntervalMonths}"></label><button class="small-action" type="submit">Simpan detail</button></form></details></span><span><label class="asset-field-label">Jumlah<input type="number" min="1" max="9999" step="1" value="${asset.quantity}" data-asset-quantity data-id="${assetId}"></label><label class="asset-field-label">Tanggal beli<input type="date" value="${escapeHtml(asset.purchaseDate || "")}" data-asset-date data-id="${assetId}"></label><label class="asset-field-label">Harga beli / total aset<input type="number" min="0" step="1000" value="${asset.purchaseCost || 0}" data-asset-cost data-id="${assetId}"></label><small>${escapeHtml(supplier?.name || "Supplier belum dicatat")}</small></span><span class="asset-status"><label>Status<select data-asset-status data-id="${assetId}" ${asset.status === "Dilepas" ? "disabled" : ""}>${statusOptions}</select></label><small>Lokasi: ${escapeHtml(asset.location)}</small>${asset.status === "Dilepas" ? `<small class="asset-disposed-status">${disposalDetails}</small>` : ""}</span><form class="asset-maintenance-controls" data-form="asset-maintenance" data-id="${assetId}" ${asset.status === "Dilepas" ? "hidden" : ""}><label>Jenis servis<select name="type"><option value="preventive">Preventif</option><option value="repair">Perbaikan</option></select></label><label>Tanggal servis<input type="date" name="serviceDate" required></label><label>Servis berikutnya<input type="date" name="nextServiceDate" value="${escapeHtml(asset.nextServiceDate || "")}"></label><label>Biaya servis / suku cadang<input type="number" min="0" step="1000" name="cost" value="0" required></label><label class="asset-service-note">Catatan<input name="note" maxlength="120" required></label><button class="small-action" type="submit">Simpan servis</button><small>Interval ${asset.maintenanceIntervalMonths ? `setiap ${asset.maintenanceIntervalMonths} bulan` : "belum diatur"} · ${latestService ? `terakhir ${new Date(`${latestService.date}T00:00:00`).toLocaleDateString("id-ID")}` : "belum ada servis"}</small></form><span class="asset-financial"><strong>Penyusutan / bulan</strong><b>${money(depreciation)}</b><small>Nilai buku ${money(assetBookValueAt(asset))}</small><small>${repairRecords.length} perbaikan tahun ini · ${money(repairCost)}</small><details><summary>Riwayat perbaikan</summary>${recentRepairs}</details><details><summary>Riwayat mutasi</summary>${transferHistory}</details><details><summary>Mutasi lokasi</summary><form data-form="asset-transfer" data-id="${assetId}"><label>Lokasi tujuan<input name="location" maxlength="80" required></label><label>Tanggal mutasi<input name="date" type="date" required></label><label>Catatan<input name="note" maxlength="100"></label><button class="small-action" type="submit">Pindahkan aset</button></form></details>${asset.status === "Dilepas" ? "" : `<details><summary>Lepas / write-off</summary><form data-form="asset-disposal" data-id="${assetId}"><label>Tanggal pelepasan<input name="date" type="date" required></label><label>Jenis pelepasan<select name="type"><option value="write-off">Write-off</option><option value="sale">Dijual bekas</option></select></label><label>Hasil penjualan (Rp)<input name="proceeds" type="number" min="0" step="1000" value="0" required></label><label>Alasan<input name="reason" maxlength="120" required></label><button class="small-action handover-cancel" type="submit">Konfirmasi pelepasan</button></form></details>`}</span></div>`;
    }).join("");
    return `<div class="page-intro"><div><p class="eyebrow">OWNER · ASET & PERALATAN</p><h2>Daftar aset toko</h2><p>Registrasi mesin, nilai buku, kondisi cabang, jadwal servis, biaya perbaikan, dan pelepasan aset.</p></div><span class="quiet-count">${activeAssets.length} aktif · ${assets.length - activeAssets.length} dilepas</span></div><section class="panel maintenance-alert-panel ${alerts.some(({ label }) => label.includes("terlambat")) ? "has-overdue" : ""}"><div class="panel-heading"><div><span class="section-overline">GARANSI & PREVENTIVE MAINTENANCE</span><h3>Pengingat 30 hari</h3></div><span class="quiet-count">${alerts.length} pengingat</span></div>${alertRows}</section><section class="panel maintenance-alert-panel ${openIssues.length ? "has-overdue" : ""}"><div class="panel-heading"><div><span class="section-overline">LAPORAN STAF</span><h3>Kerusakan / breakdown</h3></div><span class="quiet-count">${openIssues.length} terbuka</span></div>${issueRows}</section><section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">CAPEX · ASSET REGISTRY</span><h3>Registrasi aset baru</h3></div></div><form class="stack-form asset-form asset-registration-form" data-form="asset"><label>Nama aset<input name="name" maxlength="90" required></label><label>Kategori<select name="category" required>${categories.map((category) => `<option>${category}</option>`).join("")}</select></label><label>Merek<input name="brand" maxlength="50"></label><label>Tipe / model<input name="model" maxlength="70"></label><label>Nomor seri<input name="serialNumber" maxlength="70"></label><label>Jumlah<input name="quantity" type="number" min="1" max="9999" step="1" value="1" required></label><label>Tanggal pembelian<input name="purchaseDate" type="date"></label><label>Harga beli / total aset (Rp)<input name="purchaseCost" type="number" min="0" step="1000" value="0" required></label><label>Supplier<select name="supplierId"><option value="">Pilih supplier</option>${suppliers}</select></label><label>Garansi sampai<input name="warrantyEndDate" type="date"></label><label>Masa pakai (bulan)<input name="usefulLifeMonths" type="number" min="1" max="600" value="60" required></label><label>Nilai residu (Rp)<input name="salvageValue" type="number" min="0" step="1000" value="0" required></label><label>Lokasi / cabang<input name="location" maxlength="80" value="Toko Jakarta" required></label><label>Interval servis (bulan)<input name="maintenanceIntervalMonths" type="number" min="0" max="120" value="0"></label><button class="primary-action" type="submit">Tambah aset</button></form></section><section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">INVENTARIS ASET · GARIS LURUS</span><h3>Detail, servis, dan nilai buku</h3></div><span class="quiet-count">Penyusutan dihitung per bulan dari tanggal pembelian</span></div><div class="inventory-table asset-table"><div class="table-head"><span>Aset & identitas</span><span>Perolehan</span><span>Status & lokasi</span><span>Servis & biaya</span><span>Nilai & riwayat</span></div>${rows || `<div class="empty-state">Belum ada aset terdaftar.</div>`}</div></section>`;
  }

  function assetIssuesView() {
    const reportableAssets = state.assets.filter((asset) => asset.status !== "Dilepas");
    const options = reportableAssets.map((asset) => `<option value="${escapeHtml(asset.id)}">${escapeHtml(asset.name)} · ${escapeHtml(asset.location)}</option>`).join("");
    const recentIssues = [...state.assetIssues].filter((issue) => issue.reportedBy === accountName.textContent).reverse().slice(0, 8);
    const rows = recentIssues.map((issue) => `<div class="service-alert-row"><span><strong>${escapeHtml(issue.assetName)}</strong><small>${escapeHtml(issue.severity)} · ${escapeHtml(issue.description)} · ${new Date(issue.reportedAt).toLocaleString("id-ID")}</small></span><span>${escapeHtml(issue.status)}</span></div>`).join("") || `<p class="empty-copy">Belum ada laporan aset dari akun ini.</p>`;
    return `<div class="page-intro"><div><p class="eyebrow">KASIR · LAPORAN ASET</p><h2>Laporkan kerusakan</h2><p>Laporan akan masuk ke Owner agar perbaikan dan biaya servis dapat ditindaklanjuti.</p></div></div><section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">BREAKDOWN LOG</span><h3>Laporan kerusakan aset</h3></div></div><form class="stack-form asset-issue-form" data-form="asset-issue"><label>Aset<select name="assetId" required>${options}</select></label><label>Tingkat kerusakan<select name="severity"><option>Ringan</option><option>Sedang</option><option>Berat</option></select></label><label class="asset-issue-description">Gejala / masalah<input name="description" maxlength="160" required></label><button class="primary-action" type="submit" ${reportableAssets.length ? "" : "disabled"}>Kirim laporan ke Owner</button></form></section><section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">RIWAYAT LAPORAN</span><h3>Laporan dari akun ini</h3></div></div>${rows}</section>`;
  }

  function financeSummary(month) {
    const completed = state.orders.filter((order) => order.status === "completed" && (order.completedAt || order.createdAt || "").slice(0, 7) === month);
    const expenses = state.expenses.filter((expense) => (expense.date || "").slice(0, 7) === month);
    const maintenanceRecords = state.assets.flatMap((asset) => asset.maintenance.map((entry) => ({ ...entry, assetName: asset.name }))).filter((entry) => (entry.date || "").slice(0, 7) === month);
    const payroll = state.payroll.filter((record) => record.status === "Dibayar" && payrollPeriodInputValue(record.period) === month);
    const disposals = state.assetDisposals.filter((entry) => (entry.date || "").slice(0, 7) === month);
    const revenue = completed.reduce((sum, order) => sum + order.total, 0);
    const cogs = completed.reduce((sum, order) => sum + orderCost(order), 0);
    const operatingExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const maintenanceExpenses = maintenanceRecords.reduce((sum, entry) => sum + (Number(entry.cost) || 0), 0);
    const payrollExpenses = payroll.reduce((sum, record) => sum + Number(record.net || 0), 0);
    const depreciation = state.assets.reduce((sum, asset) => sum + assetMonthlyDepreciation(asset, month), 0);
    const disposalResult = disposals.reduce((sum, entry) => sum + Number(entry.proceeds || 0) - Number(entry.bookValue || 0), 0);
    const netProfit = revenue - cogs - operatingExpenses - maintenanceExpenses - payrollExpenses - depreciation + disposalResult;
    const depreciationRows = state.assets.map((asset) => ({ asset, amount: assetMonthlyDepreciation(asset, month) })).filter((entry) => entry.amount > 0);
    const [year, monthNumber] = month.split("-").map(Number);
    const monthEnd = `${month}-${String(new Date(year, monthNumber, 0).getDate()).padStart(2, "0")}`;
    const assetNetBookValue = state.assets
      .filter((asset) => asset.status !== "Dilepas" || (asset.disposedAt && asset.disposedAt.slice(0, 10) > monthEnd))
      .reduce((sum, asset) => sum + assetBookValueAt(asset, monthEnd), 0);
    return { completed, expenses, maintenanceRecords, payroll, disposals, revenue, cogs, operatingExpenses, maintenanceExpenses, payrollExpenses, depreciation, disposalResult, netProfit, depreciationRows, assetNetBookValue };
  }

  function financeView() {
    const month = state.financeMonth;
    const summary = financeSummary(month);
    const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1));
    const cashRows = [
      ...summary.completed.map((order) => ({ label: `Penjualan ${order.id}`, date: order.completedAt || order.createdAt, amount: order.total, kind: "in" })),
      ...summary.expenses.map((expense) => ({ label: expense.description, date: expense.date, amount: expense.amount, kind: "out" })),
      ...summary.maintenanceRecords.filter((entry) => entry.cost > 0).map((entry) => ({ label: `Servis ${entry.assetName}`, date: entry.date, amount: entry.cost, kind: "out" })),
      ...state.purchaseOrders.filter((order) => order.status === "Diterima" && (order.receivedAt || "").slice(0, 7) === month).map((order) => ({ label: `Pembelian ${order.id}`, date: order.receivedAt, amount: order.quantity * order.unitPrice, kind: "out" })),
      ...summary.payroll.map((record) => ({ label: `Payroll ${record.employeeName}`, date: `${month}-01`, amount: record.net, kind: "out" })),
      ...summary.disposals.filter((entry) => Number(entry.proceeds) > 0).map((entry) => ({ label: `Pelepasan aset ${entry.assetName}`, date: entry.date, amount: entry.proceeds, kind: "in" }))
    ].sort((first, second) => new Date(second.date) - new Date(first.date));
    const cashTotal = cashRows.reduce((sum, row) => sum + row.amount * (row.kind === "in" ? 1 : -1), 0);
    const expenseRows = [...summary.expenses].reverse().map((expense) => `<div class="ranking-row"><span>${escapeHtml(expense.date)} · ${escapeHtml(expense.category)}</span><strong>${escapeHtml(expense.description)} · ${money(expense.amount)}</strong></div>`).join("") || `<p class="empty-copy">Belum ada pengeluaran operasional pada bulan ini.</p>`;
    return `<div class="page-intro"><div><p class="eyebrow">FINANCE · RINGKASAN USAHA</p><h2>Laba rugi & arus kas</h2><p>Laporan periode ${monthLabel} dari transaksi, pengeluaran, payroll, dan aset.</p></div><div class="finance-report-controls"><label class="analytics-range">Pilih bulan<input type="month" data-finance-month value="${month}"></label><button class="small-action" type="button" data-action="export-finance-monthly"><span aria-hidden="true">↓</span> Export laporan bulanan</button></div></div><div class="metric-grid">${metric("Pendapatan", money(summary.revenue), `${summary.completed.length} transaksi selesai · ${monthLabel}`, "metric-primary")}${metric("Harga pokok penjualan", money(summary.cogs), "Berdasarkan BOM")}${metric("Laba kotor", money(summary.revenue - summary.cogs), "Pendapatan dikurangi HPP")}${metric("Laba bersih estimasi", money(summary.netProfit), "Setelah biaya, payroll & penyusutan")}</div>${assetProfitLossView(month, summary)}<div class="report-columns"><section class="panel"><div class="panel-heading"><div><span class="section-overline">ARUS KAS · ${monthLabel.toLocaleUpperCase("id-ID")}</span><h3>Pergerakan bulan ini</h3></div></div>${cashRows.map((row) => `<div class="cashflow-row"><span>${escapeHtml(row.label)}<small>${escapeHtml(new Date(row.date).toLocaleDateString("id-ID"))}</small></span><strong class="cash-${row.kind}">${row.kind === "in" ? "+" : "−"}${money(row.amount)}</strong></div>`).join("") || `<p class="empty-copy">Belum ada pergerakan kas pada bulan ini.</p>`}<div class="cashflow-row cashflow-total"><span>Arus kas bersih ${monthLabel}</span><strong>${money(cashTotal)}</strong></div></section><section class="panel"><div class="panel-heading"><div><span class="section-overline">PENGELUARAN OPERASIONAL</span><h3>Catat biaya</h3></div></div><form class="stack-form" data-form="expense"><label>Kategori<select name="category"><option>Listrik</option><option>Sewa</option><option>Pemasaran</option><option>Transportasi</option><option>Lainnya</option></select></label><label>Jumlah (Rp)<input name="amount" type="number" min="1000" step="1000" required></label><label>Deskripsi<input name="description" maxlength="90" required></label><button class="primary-action" type="submit">Simpan pengeluaran</button></form><div class="ranking-list">${expenseRows}</div></section></div>`;
  }

  function assetProfitLossView(month, summary) {
    const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1));
    const rows = [["Pendapatan", summary.revenue], ["Harga pokok penjualan", -summary.cogs], ["Biaya operasional", -summary.operatingExpenses], ["Servis & perbaikan aset", -summary.maintenanceExpenses], ["Payroll", -summary.payrollExpenses], ["Penyusutan aset · non-kas", -summary.depreciation], ["Laba / rugi pelepasan aset", summary.disposalResult]].map(([label, amount]) => `<div class="cashflow-row"><span>${label}</span><strong class="${amount < 0 ? "cash-out" : "cash-in"}">${amount < 0 ? "−" : "+"}${money(Math.abs(amount))}</strong></div>`).join("");
    const depreciationDetail = summary.depreciationRows.map(({ asset, amount }) => `<div class="ranking-row"><span>${escapeHtml(asset.name)}<small>${asset.usefulLifeMonths} bulan · garis lurus</small></span><strong>${money(amount)}</strong></div>`).join("") || `<p class="empty-copy">Belum ada aset dengan tanggal dan nilai perolehan untuk disusutkan.</p>`;
    return `<section class="panel asset-pnl-panel"><div class="panel-heading"><div><span class="section-overline">LAPORAN LABA RUGI · ${monthLabel.toLocaleUpperCase("id-ID")}</span><h3>${monthLabel}</h3></div><span class="quiet-count">Metode garis lurus</span></div>${rows}<div class="cashflow-row cashflow-total"><span>Laba bersih estimasi ${monthLabel}</span><strong>${money(summary.netProfit)}</strong></div><div class="asset-balance-summary"><span>Nilai buku aset pada akhir bulan</span><strong>${money(summary.assetNetBookValue)}</strong></div><details class="asset-depreciation-breakdown"><summary>Rincian penyusutan aset (${summary.depreciationRows.length})</summary>${depreciationDetail}</details></section>`;
  }

  function purchasingView() {
    const supplierOptions = state.suppliers.map((supplier) => `<option value="${supplier.id}">${escapeHtml(supplier.name)}</option>`).join("");
    const inventoryOptions = state.inventory.map((item) => `<option value="${item.id}">${escapeHtml(item.name)} (${escapeHtml(item.unit)})</option>`).join("");
    const purchaseRows = [...state.purchaseOrders].reverse().map((order) => {
      const actions = state.role === "owner" && order.status === "Menunggu persetujuan" ? `<button class="small-action" data-action="approve-po" data-id="${order.id}">Setujui</button><button class="small-action handover-cancel" data-action="reject-po" data-id="${order.id}">Tolak</button>` : state.role === "owner" && order.status === "Disetujui" ? `<button class="small-action" data-action="receive-po" data-id="${order.id}">Terima barang</button>` : "";
      return `<div class="po-row"><div><strong>${escapeHtml(order.id)} · ${escapeHtml(order.materialName)}</strong><small>${escapeHtml(order.supplierName)} · ${order.quantity} ${escapeHtml(order.unit)} × ${money(order.unitPrice)}</small></div><b class="employee-status ${order.status === "Diterima" ? "is-active" : "is-inactive"}">${escapeHtml(order.status)}</b><div class="po-actions">${actions}</div></div>`;
    }).join("") || `<p class="empty-copy">Belum ada permintaan pembelian.</p>`;
    const suppliers = state.suppliers.map((supplier) => {
      const history = (supplier.history || []).slice(-3).reverse().map((entry) => `<div class="supplier-price"><span>${escapeHtml(entry.materialName)}<small>${entry.date ? escapeHtml(new Date(entry.date).toLocaleDateString("id-ID")) : ""}</small></span><strong>${money(entry.unitPrice)}</strong></div>`).join("") || `<span class="supplier-empty">Belum ada riwayat harga</span>`;
      const materials = (supplier.materials || []).map((material) => escapeHtml(material)).join(", ") || "Belum ditentukan";
      return `<div class="supplier-row"><span class="supplier-identity"><strong>${escapeHtml(supplier.name)}</strong><small>${escapeHtml(supplier.id)}</small></span><span>${escapeHtml(supplier.contact || "Kontak belum diisi")}</span><span class="supplier-materials">${materials}</span><div class="supplier-history">${history}</div></div>`;
    }).join("");
    const supplierForm = state.role === "owner" ? `<section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">DATABASE SUPPLIER</span><h3>Tambah supplier</h3></div></div><form class="inline-form" data-form="supplier"><input name="name" maxlength="70" placeholder="Nama supplier" required><input name="contact" maxlength="40" placeholder="Kontak" required><button class="primary-action" type="submit">Tambah supplier</button></form></section>` : "";
    const supplierDatabase = state.role === "owner" ? `<section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">DATABASE SUPPLIER</span><h3>Database supplier & riwayat harga</h3></div></div><div class="inventory-table supplier-table"><div class="table-head supplier-table-head"><span>Supplier</span><span>Kontak</span><span>Bahan disediakan</span><span>Riwayat harga terbaru</span></div>${suppliers || `<p class="empty-copy">Belum ada supplier.</p>`}</div></section>` : "";
    return `<div class="page-intro"><div><p class="eyebrow">PURCHASING · PERSETUJUAN PO</p><h2>Permintaan pembelian</h2><p>${state.role === "owner" ? "Setujui permintaan kasir dan terima barang untuk menambah stok." : "Ajukan kebutuhan bahan ke owner untuk persetujuan."}</p></div></div><section class="panel"><div class="panel-heading"><div><span class="section-overline">PURCHASE ORDER</span><h3>Ajukan pembelian bahan</h3></div></div><form class="inline-form purchase-form" data-form="purchase"><select name="supplierId" required>${supplierOptions}</select><select name="ingredientId" required>${inventoryOptions}</select><input name="quantity" type="number" min="0.001" step="0.001" placeholder="Jumlah" required><input name="unitPrice" type="number" min="100" step="100" placeholder="Harga per satuan" required><button class="primary-action" type="submit">Ajukan PO</button></form><div class="po-list">${purchaseRows}</div></section>${supplierForm}${supplierDatabase}`;
  }

  function employeeAccountsView() {
    const rows = state.customAccounts.map((account) => `<div class="employee-row employee-manage-row"><div class="employee-identity"><strong>${escapeHtml(account.name || "Staf")}</strong><small>${escapeHtml(account.email || account.id)} · ${escapeHtml(roles[account.role]?.label || account.role)}</small></div><span>Firebase Auth</span><span>${account.active === false ? "Nonaktif" : "Aktif"}</span><span>${escapeHtml(roles[account.role]?.label || account.role)}</span></div>`).join("");
    return `<section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">ROLE MANAGEMENT · DEMO</span><h3>Akun & hak akses</h3></div></div><p>Untuk membuat akun kasir pada mode Firebase gratis, tambahkan akun di Firebase Console → Authentication, lalu buat dokumen <code>staff/{UID}</code> di Firestore dengan field <code>email</code>, <code>name</code>, <code>role: "cashier"</code>, dan <code>active: true</code>. Agar login memakai username, buat juga dokumen <code>loginNames/{username-lowercase}</code> berisi <code>email</code>. Kata sandi dikelola Firebase Authentication, bukan disimpan di data ERP.</p><div class="inventory-table"><div class="table-head employee-manage-row"><span>Akun</span><span>Sumber</span><span>Status</span><span>Akses</span></div>${rows || `<p class="empty-copy">Belum ada akun staf lain.</p>`}</div><p class="table-footnote">Mode Firebase gratis ini untuk demo/test, bukan transaksi toko nyata.</p></section>`;
  }

  function attendanceManagementView() {
    const employeeOptions = state.employees.map((employee) => `<option value="${employee.id}">${escapeHtml(employee.name)}</option>`).join("");
    const shiftCounts = ["Pagi", "Sore"].map((shift) => ({ shift, count: state.orders.filter((order) => order.status === "completed" && order.shift === shift).length }));
    return `<section class="panel asset-form-panel"><div class="panel-heading"><div><span class="section-overline">ABSENSI & PERFORMA</span><h3>Catat kehadiran</h3></div></div><form class="inline-form" data-form="attendance"><select name="employeeId" required>${employeeOptions}</select><select name="shift"><option>Pagi</option><option>Sore</option></select><input name="clockIn" type="time" required><input name="clockOut" type="time"><select name="status"><option>Hadir</option><option>Tidak hadir</option><option>Izin</option></select><button class="primary-action" type="submit">Simpan absensi</button></form><div class="report-columns">${shiftCounts.map((item) => `<div class="ranking-row"><span>Shift ${item.shift}</span><strong>${item.count} transaksi selesai</strong></div>`).join("")}</div></section>`;
  }

  function marketingView() {
    const products = state.products.map((product) => `<option value="${product.id}">${escapeHtml(product.name)}</option>`).join("");
    const promotions = [...state.promotions].reverse().map((promo) => `<div class="po-row"><div><strong>${escapeHtml(promo.name)} · ${escapeHtml(promo.code || "Bundling otomatis")}</strong><small>${promo.type === "bundle" ? `${escapeHtml(promo.productIds.map((id) => productById(id)?.name || "Produk").join(" + "))} · ${money(promo.bundlePrice)}` : `Diskon ${promo.value}%`} · ${escapeHtml(promo.startDate)} – ${escapeHtml(promo.endDate)}</small></div><b class="employee-status ${promo.active ? "is-active" : "is-inactive"}">${promo.active ? "Aktif" : "Nonaktif"}</b><button class="small-action" data-action="promo-toggle" data-id="${promo.id}">${promo.active ? "Nonaktifkan" : "Aktifkan"}</button></div>`).join("") || `<p class="empty-copy">Belum ada program promosi.</p>`;
    const members = [...state.members].reverse().map((member) => `<div class="member-management-row"><form class="member-edit-form" data-form="member-update" data-id="${escapeHtml(member.id)}"><label>Nama<input name="name" maxlength="70" value="${escapeHtml(member.name)}" required></label><label>Nomor WhatsApp<input name="phone" type="tel" maxlength="18" value="${escapeHtml(member.phone || "")}" required></label><label>Poin<input name="points" type="number" min="0" step="1" value="${member.points || 0}" required></label><button class="small-action" type="submit">Simpan</button></form><button class="small-action handover-cancel" type="button" data-action="member-delete" data-id="${escapeHtml(member.id)}">Hapus</button></div>`).join("") || `<p class="empty-copy">Belum ada pelanggan member.</p>`;
    return `<div class="page-intro"><div><p class="eyebrow">MARKETING · CRM</p><h2>Promosi & pelanggan</h2><p>Atur kode diskon, paket bundling, dan program loyalitas member.</p></div></div><div class="report-columns"><section class="panel"><div class="panel-heading"><div><span class="section-overline">PROMOSI</span><h3>Buat diskon atau bundling</h3></div></div><form class="stack-form promo-form" data-form="promotion"><label>Nama program<input name="name" maxlength="70" required></label><label>Jenis<select name="type" data-promo-type><option value="percent">Kode diskon (%)</option><option value="bundle">Paket bundling</option></select></label><label>Kode promo<input name="code" maxlength="24" placeholder="Contoh: ROTI10"></label><label class="promo-percent">Diskon (%)<input name="value" type="number" min="1" max="90" value="10"></label><div class="bundle-fields" hidden><label>Produk paket<select name="productOne">${products}</select></label><label>Produk paket<select name="productTwo">${products}</select></label><label>Harga paket (Rp)<input name="bundlePrice" type="number" min="1000" step="1000"></label></div><label>Mulai<input name="startDate" type="date" required></label><label>Selesai<input name="endDate" type="date" required></label><button class="primary-action" type="submit">Simpan program</button></form><div class="po-list">${promotions}</div></section><section class="panel"><div class="panel-heading"><div><span class="section-overline">LOYALTY PROGRAM</span><h3>Database pelanggan</h3></div></div><form class="inline-form" data-form="member"><input name="name" maxlength="70" placeholder="Nama pelanggan" required><input name="phone" maxlength="18" placeholder="Nomor WhatsApp"><button class="primary-action" type="submit">Tambah member</button></form><div class="ranking-list">${members}</div><p class="table-footnote">Pesanan portal menambah 1 poin untuk setiap Rp1.000 yang dibayar.</p></section></div>`;
  }

  function render(persistChanges = true) {
    const role = roles[state.role] ? state.role : "owner";
    state.role = role;
    const defaultView = roles[role].views[0][0];
    if (!roles[role].views.some(([view]) => view === state.activeView)) state.activeView = defaultView;
    const navigationIcons = {
      pos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2 11h11l2-8H6"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/></svg>',
      orders: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v3H9zM8 11h8M8 15h8"/></svg>',
      inventory: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="8" height="7"/><rect x="13" y="4" width="8" height="7"/><rect x="8" y="13" width="8" height="7"/></svg>',
      'asset-issues': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5M12 17h.01"/></svg>',
      overview: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8"/><rect x="13" y="3" width="8" height="5"/><rect x="13" y="10" width="8" height="11"/><rect x="3" y="13" width="8" height="8"/></svg>',
      transactions: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z"/><path d="M8 8h8M8 12h8M8 16h4"/></svg>',
      recipes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-2-2-5-2-9-2v15c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2Z"/><path d="M12 6v15M6 8h3M15 8h3"/></svg>',
      assets: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 8V5h8v3M3 13h18M10 13v2h4v-2"/></svg>',
      finance: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v16h17M7 15l4-4 3 2 6-7"/></svg>',
      purchasing: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v11H3zM14 10h4l3 4v3h-7z"/><circle cx="7" cy="19" r="1.5"/><circle cx="18" cy="19" r="1.5"/></svg>',
      employees: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2H3ZM16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2h-4"/></svg>',
      attendance: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 15l2 2 5-5"/></svg>',
      payroll: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/></svg>',
      catalog: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13 13 20 3 10V4h6l11 9Z"/><circle cx="7.5" cy="8" r="1"/></svg>',
      marketing: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11v4h4l11 5V6L7 11H3ZM7 15l2 6h4l-2-4M18 10a3 3 0 0 1 0 6"/></svg>'
    };
    nav.innerHTML = `<span class="nav-caption">MENU UTAMA</span>${roles[role].views.map(([view, label]) => `<button class="erp-nav-link ${state.activeView === view ? "is-active" : ""}" type="button" data-view="${view}">${navigationIcons[view] || navigationIcons.overview}<span>${label}</span>${view === "orders" ? `<b class="nav-badge">${state.orders.filter((order) => order.status !== "completed").length}</b>` : view === "assets" && assetAlertCount() ? `<b class="nav-badge">${assetAlertCount()}</b>` : ""}</button>`).join("")}`;
    title.textContent = ({ pos: "Kasir / POS", orders: "Antrean pesanan", production: "Dapur & produksi", inventory: "Inventaris", assets: "Aset & peralatan", "asset-issues": "Lapor kerusakan aset", overview: "Dashboard", transactions: "Transaksi", recipes: "Resep & BOM", finance: "Finance", purchasing: "Pembelian & supplier", employees: "Karyawan & akun", attendance: "Absensi", payroll: "Payroll", catalog: "Katalog produk", marketing: "Promosi & pelanggan" })[state.activeView];
    const accountIcon = role === "cashier"
      ? '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4M7 3v3M17 3v3"/></svg>'
      : '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5h8v2M3 12h18M10 12v2h4v-2"/></svg>';
    avatar.innerHTML = accountIcon;
    document.querySelector("#account-mark").innerHTML = accountIcon;
    const views = { pos: posView, orders: cashierOrders, production: productionView, inventory: inventoryView, assets: assetsView, "asset-issues": assetIssuesView, overview: () => overviewView().replace('href="products.html"', 'href="home.html#menu-unggulan"').replace(/<aside class="panel operations-panel">[\s\S]*?<\/aside>/, ""), transactions: transactionsView, recipes: () => `<div class="page-intro"><div><p class="eyebrow">PRODUKSI · BILL OF MATERIALS</p><h2>Standar resep</h2><p>Takaran resep menjadi dasar biaya produk dan pengurangan bahan otomatis.</p></div></div>`, finance: financeView, purchasing: purchasingView, employees: employeesView, attendance: attendanceView, payroll: payrollView, catalog: catalogView, marketing: marketingView };
    erpRoot.innerHTML = views[state.activeView]();
    if (state.activeView === "assets") {
      erpRoot.querySelectorAll('form[data-form="asset"] [name="purchaseCost"], form[data-form="asset"] [name="salvageValue"], form[data-form="asset-details"] [name="salvageValue"]').forEach((input) => {
        input.type = "text";
        input.inputMode = "numeric";
        formatMoneyInputValue(input);
      });
      erpRoot.querySelectorAll('form[data-form="asset-details"]').forEach((form) => {
        const asset = state.assets.find((entry) => entry.id === form.dataset.id);
        if (asset) form.querySelector('[name="supplierId"]').value = asset.supplierId || "";
      });
    }
    if (state.activeView === "finance") {
      const monthInput = erpRoot.querySelector("[data-finance-month]");
      if (monthInput) monthInput.max = new Date().toISOString().slice(0, 7);
    }
    if (state.activeView === "payroll") {
      erpRoot.querySelectorAll(".payroll-row").forEach((row) => {
        const isPaid = row.querySelector("[data-payroll-field='status']")?.value === "Dibayar";
        row.querySelectorAll("[data-payroll-field='salary'], [data-payroll-field='allowance'], [data-payroll-field='deduction']").forEach((input) => {
          input.disabled = isPaid;
          if (isPaid) input.title = "Nominal terkunci setelah payroll dibayar.";
        });
      });
    }
    if (state.activeView === "pos") {
      const checkoutButton = erpRoot.querySelector("form[data-form='checkout'] button[type='submit']");
      checkoutButton?.insertAdjacentHTML("beforebegin", `<label class="payment-method">Nomor telepon member<input name="memberPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Nomor terdaftar · opsional"></label><p class="cart-note" data-member-note>Masukkan nomor telepon untuk mencari member.</p><label class="payment-method">Shift kasir<select name="shift"><option>Pagi</option><option>Sore</option></select></label><label class="payment-method">Kode promo<input name="promoCode" maxlength="24" autocomplete="off" placeholder="Opsional"></label>`);
      const total = erpRoot.querySelector(".cart-total strong");
      if (total) total.textContent = money(cartPricing(cartEntries()).total);
    }
    if (state.activeView === "overview") erpRoot.insertAdjacentHTML("beforeend", dashboardAnalyticsView());
    if (state.activeView === "recipes") erpRoot.insertAdjacentHTML("beforeend", recipesManagementView());
    if (state.activeView === "inventory") erpRoot.insertAdjacentHTML("beforeend", inventoryManagementView());
    if (state.activeView === "employees") erpRoot.insertAdjacentHTML("beforeend", employeeAccountsView());
    if (state.activeView === "attendance") erpRoot.insertAdjacentHTML("beforeend", attendanceManagementView());
    if (state.activeView === "marketing") {
      const startDateInput = erpRoot.querySelector("form[data-form='promotion'] [name='startDate']");
      if (startDateInput) startDateInput.min = localDateInputValue();
    }
    erpRoot.querySelectorAll("[data-price-id], [data-payroll-field='salary'], [data-payroll-field='allowance'], [data-payroll-field='deduction'], [name='amount'], [name='unitPrice'], [name='bundlePrice']").forEach((input) => {
      input.type = "text";
      input.inputMode = "numeric";
      formatMoneyInputValue(input);
    });
    erpRoot.querySelectorAll("[data-form='wastage'] [name='quantity'], [data-form='transfer'] [name='quantity']").forEach((input) => {
      input.type = "text";
      input.inputMode = "decimal";
      formatQuantityInputValue(input);
    });
    erpRoot.querySelectorAll("form[data-payment-form]").forEach((form) => {
      const qrisImage = form.querySelector(".qris-image");
      if (!qrisImage) return;
      const showUnavailable = () => {
        qrisImage.hidden = true;
        qrisImage.nextElementSibling.hidden = false;
        updatePaymentForm(form);
      };
      qrisImage.addEventListener("error", showUnavailable, { once: true });
      qrisImage.addEventListener("load", () => updatePaymentForm(form), { once: true });
      updatePaymentForm(form);
      if (qrisImage.complete && !qrisImage.naturalWidth) showUnavailable();
    });
    if (persistChanges) persist();
  }

  function enterWorkspace(role, user, profile) {
    state.role = role;
    state.activeView = roles[role].views[0][0];
    accountName.textContent = profile.name || user.email || "Pengguna";
    accountRole.textContent = roles[role].label;
    loginScreen.hidden = true;
    erpShell.hidden = false;
    loginForm.reset();
    loginError.hidden = true;
    loginNotice.hidden = true;
    render();
  }

  async function loadStaffProfile(user) {
    const profileRef = database.collection("staff").doc(user.uid);
    let profileSnapshot = await profileRef.get();
    const userEmail = user.email?.toLowerCase();
    if (!profileSnapshot.exists && userEmail === bootstrapOwnerEmail && user.emailVerified) {
      await profileRef.set({ email: user.email, name: user.displayName || "Pemilik", role: "owner", active: true });
      profileSnapshot = await profileRef.get();
    } else if (!profileSnapshot.exists && userEmail === bootstrapCashierEmail) {
      await profileRef.set({ email: user.email, name: "Kasir Demo", role: "cashier", active: true });
      profileSnapshot = await profileRef.get();
    }
    if (!profileSnapshot.exists) throw new Error("Akun belum diberi akses workspace oleh owner.");
    const profile = profileSnapshot.data();
    if (!roles[profile.role] || profile.active !== true) throw new Error("Akun ini tidak aktif atau tidak memiliki role workspace.");
    return profile;
  }

  async function resolveLoginEmail(identity) {
    const value = String(identity || "").trim().toLowerCase();
    if (value.includes("@")) return value;
    if (value === "owner") return bootstrapOwnerEmail;
    if (value === "kasir") return bootstrapCashierEmail;
    if (!/^[a-z0-9._-]{1,40}$/.test(value)) throw new Error("Username tidak valid.");
    const usernameSnapshot = await database.collection("loginNames").doc(value).get();
    const email = usernameSnapshot.exists ? usernameSnapshot.data().email : "";
    if (typeof email !== "string" || !email.includes("@")) throw new Error("Username belum terdaftar.");
    return email;
  }

  function updateCart(productId, change) {
    const product = productById(productId);
    if (!product || !product.available) return;
    const cart = currentCart();
    const next = (cart[productId] || 0) + change;
    if (next > product.stock) return toast("Jumlah melebihi stok yang tersedia.");
    if (next > 0) cart[productId] = next;
    else delete cart[productId];
    state.carts[state.role] = cart;
    render();
  }

  function createOrder(form) {
    const entries = cartEntries();
    if (!entries.length) return;
    const formData = new FormData(form);
    const paymentMethod = formData.get("paymentMethod");
    if (paymentMethod === "QRIS" && !form.querySelector(".qris-image")?.naturalWidth) return toast("QRIS resmi belum tersedia. Pembayaran belum dapat dikonfirmasi.");
    for (const { product, quantity } of entries) {
      if (!product.available || quantity > product.stock) return toast(`Stok ${product.name} tidak mencukupi.`);
    }
    const shortage = ingredientShortage(entries);
    if (shortage) return toast(`Stok bahan ${shortage.name} tidak mencukupi.`);
    const pricing = cartPricing(entries, String(formData.get("promoCode") || ""));
    if (!pricing.valid) return toast("Kode promo tidak aktif atau tidak ditemukan.");
    const memberPhone = normalizePhone(formData.get("memberPhone"));
    const member = memberPhone ? state.members.find((entry) => normalizePhone(entry.phone) === memberPhone) : null;
    const costOfGoods = entries.reduce((sum, entry) => sum + costPerProduct(entry.product.id) * entry.quantity, 0);
    entries.forEach(({ product, quantity }) => { product.stock -= quantity; });
    consumeIngredients(entries);
    const time = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const serial = String(Date.now()).slice(-5);
    const order = { id: `BO-${serial}`, name: member?.name || "Pelanggan walk-in", customerPhone: member?.phone || "", memberId: member?.id || "", channel: "Kasir", items: entries.map(({ product, quantity }) => ({ productId: product.id, unitPrice: product.price, quantity })), subtotal: pricing.subtotal, discount: pricing.discount, promotionCode: String(formData.get("promoCode") || "") || pricing.promotion?.code || "", promotionName: pricing.promotion?.name || "", total: pricing.total, costOfGoods, shift: String(formData.get("shift") || "Pagi"), status: "in_production", payment: "Lunas", paymentMethod, time, createdAt: new Date().toISOString() };
    state.orders.unshift(order);
    awardLoyaltyPoints(order);
    state.carts[state.role] = {};
    render();
    showReceipt(order);
    toast("Pembayaran selesai. Struk dielakkan dan pesanan siap masuk antrean produksi.");
  }

  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  visibilityToggle.addEventListener("click", () => {
    const showPassword = loginPassword.type === "password";
    loginPassword.type = showPassword ? "text" : "password";
    visibilityToggle.setAttribute("aria-pressed", String(showPassword));
    visibilityToggle.setAttribute("aria-label", showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
    visibilityToggle.title = showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi";
  });

  document.querySelector("#forgot-password-link").addEventListener("click", (event) => {
    event.preventDefault();
    recoveryForm.reset();
    recoveryFeedback.hidden = true;
    recoveryDialog.showModal();
    document.querySelector("#recovery-email").focus();
  });

  document.querySelector("#recovery-close").addEventListener("click", () => recoveryDialog.close());

  async function registerBootstrapAccount(role, expectedIdentity, email, name, verifyEmail) {
    const identity = loginUsername.value.trim().toLowerCase();
    if (identity && identity !== expectedIdentity && identity !== email) {
      loginError.textContent = `Pendaftaran ini hanya untuk username ${expectedIdentity}.`;
      loginError.hidden = false;
      return;
    }
    if (loginPassword.value.length < 6) {
      loginError.textContent = "Masukkan kata sandi minimal 6 karakter.";
      loginError.hidden = false;
      loginPassword.focus();
      return;
    }

    suppressAuthInitialization = true;
    loginError.hidden = true;
    try {
      const credential = await auth.createUserWithEmailAndPassword(email, loginPassword.value);
      if (verifyEmail) {
        await credential.user.sendEmailVerification();
      } else {
        await database.collection("staff").doc(credential.user.uid).set({
          email,
          name,
          role,
          active: true
        });
      }
      await auth.signOut();
      loginUsername.value = expectedIdentity;
      loginPassword.value = "";
      loginNotice.textContent = verifyEmail
        ? "Akun dibuat. Verifikasi email owner, lalu masuk dengan username owner dan kata sandi yang dibuat."
        : "Akun kasir demo dibuat. Masuk dengan username kasir dan kata sandi yang dibuat.";
      loginNotice.hidden = false;
    } catch (error) {
      loginError.textContent = error.code === "auth/email-already-in-use"
        ? `Akun ${expectedIdentity} sudah ada. Masuk dengan kata sandi yang digunakan saat akun dibuat.`
        : error.code === "auth/operation-not-allowed"
          ? "Aktifkan provider Email/Password di Firebase Authentication terlebih dahulu."
          : error.message || `Akun ${expectedIdentity} belum dapat dibuat.`;
      loginError.hidden = false;
    } finally {
      suppressAuthInitialization = false;
    }
  }

  document.querySelector("#owner-registration").addEventListener("click", () => {
    registerBootstrapAccount("owner", "owner", bootstrapOwnerEmail, "Pemilik", true);
  });

  document.querySelector("#cashier-registration").addEventListener("click", () => {
    registerBootstrapAccount("cashier", "kasir", bootstrapCashierEmail, "Kasir Demo", false);
  });

  recoveryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = String(new FormData(recoveryForm).get("email") || "").trim().toLowerCase();
    try {
      await auth.sendPasswordResetEmail(email);
      recoveryFeedback.classList.remove("is-error");
      recoveryFeedback.textContent = "Jika email terdaftar, tautan reset akan dikirim.";
      recoveryFeedback.hidden = false;
    } catch (error) {
      recoveryFeedback.classList.add("is-error");
      recoveryFeedback.textContent = error.message || "Tautan reset belum dapat dikirim.";
      recoveryFeedback.hidden = false;
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.hidden = true;
    loginNotice.hidden = true;
    try {
      const persistence = rememberCheckbox.checked ? firebase.auth.Auth.Persistence.LOCAL : firebase.auth.Auth.Persistence.SESSION;
      await auth.setPersistence(persistence);
      const email = await resolveLoginEmail(loginUsername.value);
      await auth.signInWithEmailAndPassword(email, loginPassword.value);
    } catch (error) {
      loginError.hidden = false;
      const identity = loginUsername.value.trim().toLowerCase();
      loginError.textContent = error.code === "auth/too-many-requests"
        ? "Terlalu banyak percobaan. Coba lagi nanti."
        : error.code === "auth/operation-not-allowed"
          ? "Aktifkan provider Email/Password di Firebase Authentication terlebih dahulu."
          : identity === "kasir" && ["auth/user-not-found", "auth/invalid-credential"].includes(error.code)
            ? "Akun kasir demo belum dibuat. Pilih “Buat akun kasir demo pertama kali”."
            : "Username/email atau kata sandi belum cocok.";
      loginPassword.select();
    }
  });

  document.querySelector("#logout-button").addEventListener("click", () => {
    auth.signOut().catch((error) => {
      console.error("Firebase sign-out failed:", error);
      toast("Keluar belum berhasil. Periksa koneksi lalu coba lagi.");
    });
  });

  document.querySelector("#receipt-close").addEventListener("click", () => document.querySelector("#receipt-dialog").close());
  document.querySelector("#receipt-done").addEventListener("click", () => document.querySelector("#receipt-dialog").close());
  document.querySelector("#receipt-print").addEventListener("click", () => window.print());

  nav.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    state.activeView = button.dataset.view;
    render();
  });

  erpRoot.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action], button[data-view]");
    if (!button) return;
    if (button.dataset.view) {
      state.activeView = button.dataset.view;
      render();
      return;
    }
    if (button.dataset.action === "export-finance-monthly") {
      const month = state.financeMonth;
      const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1));
      const summary = financeSummary(month);
      const reportRows = [
        ["Pendapatan", summary.revenue],
        ["Harga pokok penjualan", summary.cogs],
        ["Biaya operasional", summary.operatingExpenses],
        ["Servis dan perbaikan aset", summary.maintenanceExpenses],
        ["Payroll", summary.payrollExpenses],
        ["Penyusutan aset", summary.depreciation],
        ["Laba atau rugi pelepasan aset", summary.disposalResult],
        ["Laba bersih estimasi", summary.netProfit],
        ["Nilai buku aset akhir bulan", summary.assetNetBookValue]
      ];
      const tableRows = reportRows.map(([label, amount]) => `<tr${label === "Laba bersih estimasi" ? ' class="total"' : ""}><td>${escapeHtml(label)}</td><td class="amount">${escapeHtml(money(amount))}</td></tr>`).join("");
      const spreadsheet = `<!doctype html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><meta http-equiv="Content-Type" content="text/html; charset=utf-8"><style>body{font-family:Calibri,Arial,sans-serif;color:#302a23}table{width:760px;border-collapse:collapse;table-layout:fixed}col:first-child{width:500px}col:last-child{width:260px}th,td{padding:9px 12px;border:1px solid #d8d1c4}th{background:#302a23;color:#fff;text-align:left}td.amount{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.title{border:0;padding:4px 0;font-size:18px;font-weight:bold}.period{border:0;padding:4px 0 14px;color:#786d60}.total td{border-top:2px solid #302a23;font-weight:bold;background:#f5f0e2}</style></head><body><table><colgroup><col style="width:500px"><col style="width:260px"></colgroup><tr><td class="title" colspan="2">LAPORAN KEUANGAN BULANAN</td></tr><tr><td class="period" colspan="2">${escapeHtml(monthLabel)}</td></tr><tr><th>Komponen</th><th style="text-align:right">Nilai (Rp)</th></tr>${tableRows}</table></body></html>`;
      const url = URL.createObjectURL(new Blob([spreadsheet], { type: "application/vnd.ms-excel;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `laporan-keuangan-${month}.xls`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`Laporan bulanan ${monthLabel} berhasil diekspor.`);
      return;
    }
    const order = state.orders.find((item) => item.id === button.dataset.id);
    if (button.dataset.action === "report-low-stock") {
      const itemType = button.dataset.itemType;
      const item = itemType === "product" ? productById(button.dataset.id) : state.inventory.find((entry) => entry.id === button.dataset.id);
      const isLow = itemType === "product" ? item?.stock <= 2 : item && isLowIngredientStock(item);
      if (!item || !isLow) return toast("Stok item ini masih mencukupi.");
      if (state.stockAlerts.some((alert) => alert.itemType === itemType && alert.itemId === item.id && alert.status === "Menunggu")) return toast("Laporan restok item ini sudah menunggu owner.");
      state.stockAlerts.push({ id: `STK-${Date.now()}`, itemType, itemId: item.id, itemName: item.name, available: item.stock, status: "Menunggu", createdAt: new Date().toISOString(), reportedBy: accountName.textContent });
      render();
      toast(`Laporan restok ${item.name} dikirim ke owner.`);
    }
    if (button.dataset.action === "resolve-stock-alert") {
      const alert = state.stockAlerts.find((entry) => entry.id === button.dataset.id);
      if (alert) { alert.status = "Ditangani"; alert.resolvedAt = new Date().toISOString(); render(); }
    }
    if (button.dataset.action === "cart-plus") updateCart(button.dataset.id, 1);
    if (button.dataset.action === "cart-minus") updateCart(button.dataset.id, -1);
    if (button.dataset.action === "confirm-order" && order) { order.status = "in_production"; render(); toast("Pesanan dikonfirmasi dan sedang disiapkan."); }
    if (button.dataset.action === "ready-order" && order) { order.status = "ready"; render(); toast("Pesanan ditandai siap diambil."); }
    if (button.dataset.action === "prepare-handover" && order) { handoverOrderId = order.id; render(); }
    if (button.dataset.action === "cancel-handover") { handoverOrderId = null; render(); }
    if (button.dataset.action === "complete-order" && order) { order.status = "completed"; order.payment = "Lunas"; order.completedAt = new Date().toISOString(); awardLoyaltyPoints(order); render(); toast("Pesanan diserahkan dan transaksi selesai."); }
    if (button.dataset.action === "toggle-recipe") {
      const recipe = state.recipes.find((entry) => entry.productId === button.dataset.id);
      if (recipe) { recipe.locked = !recipe.locked; render(); toast(recipe.locked ? "Standar resep dikunci." : "Standar resep dibuka untuk perubahan."); }
    }
    if (button.dataset.action === "remove-recipe-line") {
      const recipe = state.recipes.find((entry) => entry.productId === button.dataset.id);
      if (recipe && !recipe.locked) { recipe.ingredients = recipe.ingredients.filter((line) => line.ingredientId !== button.dataset.ingredientId); render(); }
    }
    if (button.dataset.action === "approve-po" || button.dataset.action === "reject-po") {
      const purchase = state.purchaseOrders.find((entry) => entry.id === button.dataset.id);
      if (purchase?.status === "Menunggu persetujuan") { purchase.status = button.dataset.action === "approve-po" ? "Disetujui" : "Ditolak"; purchase.reviewedAt = new Date().toISOString(); render(); toast(`PO ${purchase.status.toLowerCase()}.`); }
    }
    if (button.dataset.action === "receive-po") {
      const purchase = state.purchaseOrders.find((entry) => entry.id === button.dataset.id);
      const ingredient = state.inventory.find((entry) => entry.id === purchase?.ingredientId);
      if (purchase?.status === "Disetujui" && ingredient) {
        ingredient.stock += purchase.quantity;
        ingredient.unitCost = purchase.unitPrice;
        purchase.status = "Diterima";
        purchase.receivedAt = new Date().toISOString();
        const supplier = state.suppliers.find((entry) => entry.id === purchase.supplierId);
        if (supplier) { supplier.history ||= []; supplier.history.push({ materialName: ingredient.name, unitPrice: purchase.unitPrice, date: purchase.receivedAt }); supplier.materials = [...new Set([...supplier.materials, ingredient.name])]; }
        render();
      }
    }
    if (button.dataset.action === "transfer-receive") {
      const transfer = state.transfers.find((entry) => entry.id === button.dataset.id);
      if (transfer?.status === "Dikirim") {
        const branch = state.branchInventory[transfer.destination] ||= {};
        branch[transfer.ingredientId] = (branch[transfer.ingredientId] || 0) + transfer.quantity;
        transfer.status = "Diterima";
        render();
      }
    }
    if (button.dataset.action === "promo-toggle") {
      const promo = state.promotions.find((entry) => entry.id === button.dataset.id);
      if (promo) { promo.active = !promo.active; render(); }
    }
    if (button.dataset.action === "asset-issue-resolve") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat menangani laporan aset.");
      const issue = state.assetIssues.find((entry) => entry.id === button.dataset.id);
      if (!issue || issue.status === "Selesai") return;
      issue.status = "Selesai";
      issue.resolvedAt = new Date().toISOString();
      const asset = state.assets.find((entry) => entry.id === issue.assetId);
      const hasOpenIssue = state.assetIssues.some((entry) => entry.assetId === issue.assetId && entry.id !== issue.id && entry.status !== "Selesai");
      if (asset && !hasOpenIssue) asset.status = "Baik";
      render();
      toast("Laporan kerusakan ditandai selesai.");
    }
    if (button.dataset.action === "member-delete") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat menghapus member.");
      const member = state.members.find((entry) => entry.id === button.dataset.id);
      if (!member || !window.confirm(`Hapus member ${member.name}? Riwayat transaksi tetap tersimpan.`)) return;
      state.members = state.members.filter((entry) => entry.id !== member.id);
      render();
      toast("Member dihapus.");
    }
    if (button.dataset.action === "account-toggle") {
      const account = state.customAccounts.find((entry) => entry.username === button.dataset.id);
      if (account) { account.active = account.active === false; render(); toast(account.active ? "Akun diaktifkan." : "Akun dinonaktifkan."); }
    }
    if (button.dataset.action === "account-delete") {
      const accountIndex = state.customAccounts.findIndex((entry) => entry.username === button.dataset.id);
      if (accountIndex >= 0) {
        const [account] = state.customAccounts.splice(accountIndex, 1);
        state.employees = state.employees.filter((employee) => employee.id !== account.employeeId);
        render();
      }
    }
  });

  erpRoot.addEventListener("submit", (event) => {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();
    if (form.dataset.form === "asset") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat menambah aset.");
      const formData = new FormData(form);
      const name = String(formData.get("name") || "").trim();
      const quantity = Number(formData.get("quantity"));
      const purchaseCost = parseMoneyInput(formData.get("purchaseCost"));
      const salvageValue = parseMoneyInput(formData.get("salvageValue"));
      const usefulLifeMonths = Number(formData.get("usefulLifeMonths"));
      const maintenanceIntervalMonths = Number(formData.get("maintenanceIntervalMonths") || 0);
      const serialNumber = String(formData.get("serialNumber") || "").trim();
      if (!name || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999 || !Number.isSafeInteger(purchaseCost) || purchaseCost < 0 || !Number.isSafeInteger(salvageValue) || salvageValue < 0 || salvageValue > purchaseCost || !Number.isSafeInteger(usefulLifeMonths) || usefulLifeMonths < 1 || usefulLifeMonths > 600 || !Number.isSafeInteger(maintenanceIntervalMonths) || maintenanceIntervalMonths < 0 || maintenanceIntervalMonths > 120) return toast("Periksa jumlah, nilai, residu, masa pakai, dan interval servis aset.");
      if (serialNumber && state.assets.some((asset) => asset.serialNumber.toLowerCase() === serialNumber.toLowerCase())) return toast("Nomor seri tersebut sudah terdaftar.");
      state.assets.push({ id: `AST-${Date.now()}-${state.assets.length + 1}`, name, category: String(formData.get("category")), quantity, brand: String(formData.get("brand") || "").trim(), model: String(formData.get("model") || "").trim(), serialNumber, purchaseDate: String(formData.get("purchaseDate") || ""), purchaseCost, supplierId: String(formData.get("supplierId") || ""), warrantyEndDate: String(formData.get("warrantyEndDate") || ""), usefulLifeMonths, salvageValue, location: String(formData.get("location") || "").trim(), maintenanceIntervalMonths, status: "Belum diperiksa", maintenance: [], transfers: [] });
      render();
      toast("Aset berhasil ditambahkan.");
      return;
    }
    if (form.dataset.form === "asset-details") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat mengubah registrasi aset.");
      const asset = state.assets.find((entry) => entry.id === form.dataset.id);
      const formData = new FormData(form);
      const serialNumber = String(formData.get("serialNumber") || "").trim();
      const usefulLifeMonths = Number(formData.get("usefulLifeMonths"));
      const salvageValue = parseMoneyInput(formData.get("salvageValue"));
      const maintenanceIntervalMonths = Number(formData.get("maintenanceIntervalMonths") || 0);
      if (!asset || !Number.isSafeInteger(usefulLifeMonths) || usefulLifeMonths < 1 || usefulLifeMonths > 600 || !Number.isSafeInteger(salvageValue) || salvageValue < 0 || salvageValue > asset.purchaseCost || !Number.isSafeInteger(maintenanceIntervalMonths) || maintenanceIntervalMonths < 0 || maintenanceIntervalMonths > 120 || !String(formData.get("location") || "").trim()) return toast("Detail aset tidak valid; periksa masa pakai, residu, lokasi, dan interval servis.");
      if (serialNumber && state.assets.some((entry) => entry.id !== asset.id && entry.serialNumber.toLowerCase() === serialNumber.toLowerCase())) return toast("Nomor seri tersebut sudah terdaftar pada aset lain.");
      asset.brand = String(formData.get("brand") || "").trim();
      asset.model = String(formData.get("model") || "").trim();
      asset.serialNumber = serialNumber;
      asset.supplierId = String(formData.get("supplierId") || "");
      asset.warrantyEndDate = String(formData.get("warrantyEndDate") || "");
      asset.usefulLifeMonths = usefulLifeMonths;
      asset.salvageValue = salvageValue;
      asset.location = String(formData.get("location")).trim();
      asset.maintenanceIntervalMonths = maintenanceIntervalMonths;
      render();
      toast("Detail aset diperbarui.");
      return;
    }
    if (form.dataset.form === "asset-maintenance") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat mencatat perawatan aset.");
      const asset = state.assets.find((entry) => entry.id === form.dataset.id);
      const formData = new FormData(form);
      const serviceDate = String(formData.get("serviceDate") || "");
      let nextServiceDate = String(formData.get("nextServiceDate") || "");
      const note = String(formData.get("note") || "").trim();
      const type = String(formData.get("type"));
      const cost = Number(formData.get("cost"));
      if (!asset || asset.status === "Dilepas" || !serviceDate || !note || !["preventive", "repair"].includes(type) || !Number.isSafeInteger(cost) || cost < 0 || (nextServiceDate && nextServiceDate < serviceDate)) return toast("Isi jenis, tanggal, biaya, dan catatan servis dengan benar.");
      if (!nextServiceDate && asset.maintenanceIntervalMonths > 0) {
        const nextDate = new Date(`${serviceDate}T00:00:00`);
        nextDate.setMonth(nextDate.getMonth() + asset.maintenanceIntervalMonths);
        nextServiceDate = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}-${String(nextDate.getDate()).padStart(2, "0")}`;
      }
      asset.maintenance.unshift({ date: serviceDate, nextDate: nextServiceDate, note, type, cost, recordedBy: accountName.textContent });
      asset.lastServiceDate = serviceDate;
      asset.nextServiceDate = nextServiceDate;
      render();
      toast(type === "repair" ? "Perbaikan dan biaya aset dicatat." : "Perawatan preventif dicatat.");
      return;
    }
    if (form.dataset.form === "asset-transfer") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat memindahkan aset.");
      const asset = state.assets.find((entry) => entry.id === form.dataset.id);
      const formData = new FormData(form);
      const location = String(formData.get("location") || "").trim();
      const date = String(formData.get("date") || "");
      if (!asset || asset.status === "Dilepas" || !location || !date || location === asset.location) return toast("Pilih lokasi tujuan berbeda dan tanggal mutasi yang valid.");
      const transfer = { id: `ATM-${Date.now()}`, assetId: asset.id, assetName: asset.name, from: asset.location, to: location, date, note: String(formData.get("note") || "").trim(), recordedBy: accountName.textContent };
      asset.transfers.unshift(transfer);
      state.assetTransfers.unshift(transfer);
      asset.location = location;
      render();
      toast("Mutasi lokasi aset dicatat.");
      return;
    }
    if (form.dataset.form === "asset-disposal") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat melepas aset.");
      const asset = state.assets.find((entry) => entry.id === form.dataset.id);
      const formData = new FormData(form);
      const date = String(formData.get("date") || "");
      const type = String(formData.get("type"));
      const proceeds = Number(formData.get("proceeds"));
      const reason = String(formData.get("reason") || "").trim();
      if (!asset || asset.status === "Dilepas" || !date || !["sale", "write-off"].includes(type) || !Number.isSafeInteger(proceeds) || proceeds < 0 || !reason) return toast("Data pelepasan aset belum lengkap atau tidak valid.");
      const disposal = { id: `DIS-${Date.now()}`, assetId: asset.id, assetName: asset.name, date, type, proceeds, bookValue: assetBookValueAt(asset, date), reason, recordedBy: accountName.textContent };
      state.assetDisposals.unshift(disposal);
      asset.disposedAt = date;
      asset.disposalType = type;
      asset.disposalProceeds = proceeds;
      asset.disposalBookValue = disposal.bookValue;
      asset.disposalReason = reason;
      asset.status = "Dilepas";
      render();
      toast("Pelepasan aset dan nilai bukunya dicatat.");
      return;
    }
    if (form.dataset.form === "asset-issue") {
      if (state.role !== "cashier") return toast("Laporan kerusakan aset dibuat dari akun kasir.");
      const formData = new FormData(form);
      const asset = state.assets.find((entry) => entry.id === formData.get("assetId") && entry.status !== "Dilepas");
      const description = String(formData.get("description") || "").trim();
      const severity = String(formData.get("severity"));
      if (!asset || !description || !["Ringan", "Sedang", "Berat"].includes(severity)) return toast("Pilih aset dan jelaskan kerusakannya.");
      state.assetIssues.push({ id: `ISS-${Date.now()}`, assetId: asset.id, assetName: asset.name, description, severity, status: "Menunggu", reportedAt: new Date().toISOString(), reportedBy: accountName.textContent });
      asset.status = severity === "Berat" ? "Rusak" : "Dalam perawatan";
      render();
      toast("Laporan breakdown dikirim ke Owner.");
      return;
    }
    if (form.dataset.form === "cashier-member") {
      if (state.role !== "cashier") return toast("Registrasi member tersedia di akun kasir.");
      const result = registerMember(new FormData(form).get("name"), new FormData(form).get("phone"));
      if (result.error) return toast(result.error);
      render();
      toast("Member berhasil didaftarkan.");
      return;
    }
    if (form.dataset.form === "checkout") createOrder(form);
    if (form.dataset.form === "handover") {
      const order = state.orders.find((item) => item.id === form.dataset.id);
      const paymentMethod = new FormData(form).get("paymentMethod");
      if (!order || order.status !== "ready") return toast("Pesanan belum siap diserahkan.");
      if (paymentMethod === "QRIS" && !form.querySelector(".qris-image")?.naturalWidth) return toast("QRIS resmi belum tersedia. Pembayaran belum dapat dikonfirmasi.");
      order.payment = "Lunas";
      order.paymentMethod = paymentMethod;
      order.status = "completed";
      order.completedAt = new Date().toISOString();
      awardLoyaltyPoints(order);
      handoverOrderId = null;
      render();
      toast("Pembayaran diterima dan pesanan diserahkan.");
      return;
    }
    if (form.dataset.form === "stock") {
      const amount = Number(new FormData(form).get("amount") || form.querySelector("input").value);
      const item = state.inventory.find((entry) => entry.id === form.dataset.id) || state.products.find((entry) => entry.id === form.dataset.id);
      if (!item || !Number.isInteger(amount) || amount < 1 || amount > 500) return toast("Masukkan jumlah antara 1 dan 500.");
      item.stock += amount;
      render();
      toast(`${item.name}: stok bertambah ${amount} ${item.unit || "unit"}.`);
    }
    if (form.dataset.form === "recipe-line") {
      const recipe = state.recipes.find((entry) => entry.productId === form.dataset.productId);
      const formData = new FormData(form);
      const ingredientId = String(formData.get("ingredientId"));
      const quantity = Number(formData.get("quantity"));
      if (!recipe || recipe.locked || !Number.isFinite(quantity) || quantity <= 0) return toast("Takaran resep tidak valid atau masih terkunci.");
      const existingLine = recipe.ingredients.find((line) => line.ingredientId === ingredientId);
      if (existingLine) existingLine.quantity += quantity;
      else recipe.ingredients.push({ ingredientId, quantity });
      render();
    }
    if (form.dataset.form === "wastage") {
      const formData = new FormData(form);
      const ingredient = state.inventory.find((item) => item.id === formData.get("ingredientId"));
      const quantity = parseQuantityInput(formData.get("quantity"));
      if (!ingredient || !Number.isFinite(quantity) || quantity <= 0 || quantity > ingredient.stock) return toast("Jumlah wastage harus positif dan tidak melebihi stok.");
      ingredient.stock -= quantity;
      state.wastage.push({ id: `WST-${Date.now()}`, ingredientId: ingredient.id, materialName: ingredient.name, quantity, unit: ingredient.unit, reason: String(formData.get("reason")), date: new Date().toLocaleDateString("id-ID") });
      render();
      toast("Wastage dicatat dan stok dikurangi.");
    }
    if (form.dataset.form === "transfer") {
      const formData = new FormData(form);
      const ingredient = state.inventory.find((item) => item.id === formData.get("ingredientId"));
      const quantity = parseQuantityInput(formData.get("quantity"));
      if (!ingredient || !Number.isFinite(quantity) || quantity <= 0 || quantity > ingredient.stock) return toast("Jumlah transfer harus positif dan tidak melebihi stok.");
      ingredient.stock -= quantity;
      state.transfers.push({ id: `TR-${Date.now()}`, ingredientId: ingredient.id, materialName: ingredient.name, quantity, unit: ingredient.unit, destination: String(formData.get("destination")), status: "Dikirim", date: new Date().toLocaleDateString("id-ID") });
      render();
      toast("Mutasi dicatat. Stok sumber sudah dikurangi.");
    }
    if (form.dataset.form === "expense") {
      const formData = new FormData(form);
      const amount = parseMoneyInput(formData.get("amount"));
      const description = String(formData.get("description") || "").trim();
      if (!Number.isFinite(amount) || amount <= 0 || !description) return toast("Isi jumlah dan deskripsi pengeluaran dengan benar.");
      state.expenses.push({ id: `EXP-${Date.now()}`, category: String(formData.get("category")), amount, description, date: new Date().toISOString() });
      render();
    }
    if (form.dataset.form === "purchase") {
      const formData = new FormData(form);
      const supplier = state.suppliers.find((entry) => entry.id === formData.get("supplierId"));
      const ingredient = state.inventory.find((entry) => entry.id === formData.get("ingredientId"));
      const quantity = Number(formData.get("quantity"));
      const unitPrice = parseMoneyInput(formData.get("unitPrice"));
      if (!supplier || !ingredient || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) return toast("Data PO belum valid.");
      state.purchaseOrders.push({ id: `PO-${String(Date.now()).slice(-7)}`, supplierId: supplier.id, supplierName: supplier.name, ingredientId: ingredient.id, materialName: ingredient.name, quantity, unit: ingredient.unit, unitPrice, status: "Menunggu persetujuan", createdAt: new Date().toISOString() });
      render();
      toast("Permintaan PO dikirim untuk persetujuan owner.");
    }
    if (form.dataset.form === "supplier") {
      const formData = new FormData(form);
      const name = String(formData.get("name") || "").trim();
      if (!name || state.suppliers.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) return toast("Nama supplier kosong atau sudah terdaftar.");
      state.suppliers.push({ id: `SUP-${Date.now()}`, name, contact: String(formData.get("contact") || "").trim(), materials: [], history: [] });
      render();
    }
    if (form.dataset.form === "attendance") {
      const formData = new FormData(form);
      const employee = state.employees.find((entry) => entry.id === formData.get("employeeId"));
      if (!employee) return toast("Pilih karyawan yang terdaftar.");
      const status = String(formData.get("status"));
      const isPresent = status === "Hadir";
      const clockIn = isPresent ? String(formData.get("clockIn") || "") : "—";
      const clockOut = isPresent ? String(formData.get("clockOut") || "—") : "—";
      let duration = "—";
      if (isPresent && clockOut !== "—") {
        const [inHour, inMinute] = clockIn.split(":").map(Number);
        const [outHour, outMinute] = clockOut.split(":").map(Number);
        let minutes = outHour * 60 + outMinute - (inHour * 60 + inMinute);
        if (minutes < 0) minutes += 1440;
        duration = `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`;
      }
      state.attendance.push({ id: `ABS-${Date.now()}`, employeeId: employee.id, employeeName: employee.name, date: new Date().toLocaleDateString("id-ID"), clockIn, clockOut, duration, shift: String(formData.get("shift")), status });
      render();
    }
    if (form.dataset.form === "promotion") {
      const formData = new FormData(form);
      const type = String(formData.get("type"));
      const startDate = String(formData.get("startDate"));
      const endDate = String(formData.get("endDate"));
      const code = String(formData.get("code") || "").trim().toUpperCase();
      const value = Number(formData.get("value"));
      const productIds = [String(formData.get("productOne") || ""), String(formData.get("productTwo") || "")];
      const bundlePrice = parseMoneyInput(formData.get("bundlePrice"));
      if (startDate < localDateInputValue()) return toast("Tanggal mulai tidak boleh sebelum hari ini.");
      if (startDate > endDate) return toast("Tanggal mulai harus sebelum tanggal selesai.");
      if (type === "percent" && (!code || !Number.isFinite(value) || value < 1 || value > 90)) return toast("Kode diskon dan persentase 1–90 wajib diisi.");
      if (type === "percent" && state.promotions.some((promo) => promo.code?.toUpperCase() === code)) return toast("Kode promo sudah digunakan.");
      if (type === "bundle" && (productIds[0] === productIds[1] || !Number.isFinite(bundlePrice) || bundlePrice <= 0)) return toast("Pilih dua produk berbeda dan harga paket yang valid.");
      state.promotions.push({ id: `PROMO-${Date.now()}`, name: String(formData.get("name")).trim(), type, code: type === "percent" ? code : "", value: type === "percent" ? value : 0, productIds: type === "bundle" ? productIds : [], bundlePrice: type === "bundle" ? bundlePrice : 0, startDate, endDate, active: true });
      render();
      toast("Program promosi disimpan.");
    }
    if (form.dataset.form === "member") {
      const formData = new FormData(form);
      const name = String(formData.get("name") || "").trim();
      const phone = String(formData.get("phone") || "").trim();
      const result = registerMember(name, phone);
      if (result.error) return toast(result.error);
      render();
      toast("Member berhasil didaftarkan.");
    }
    if (form.dataset.form === "member-update") {
      if (state.role !== "owner") return toast("Hanya owner yang dapat mengelola member.");
      const member = state.members.find((entry) => entry.id === form.dataset.id);
      const formData = new FormData(form);
      const name = String(formData.get("name") || "").trim();
      const phone = String(formData.get("phone") || "").trim();
      const normalizedPhone = normalizePhone(phone);
      const points = Number(formData.get("points"));
      if (!member || !name || normalizedPhone.length < 8 || !Number.isSafeInteger(points) || points < 0) return toast("Nama, nomor WhatsApp, dan poin harus valid.");
      if (state.members.some((entry) => entry.id !== member.id && normalizePhone(entry.phone) === normalizedPhone)) return toast("Nomor WhatsApp sudah dipakai member lain.");
      member.name = name;
      member.phone = phone;
      member.points = points;
      render();
      toast("Data member diperbarui.");
    }
  });

  erpRoot.addEventListener("input", (event) => {
    const quantityInput = event.target.closest("[data-form='wastage'] [name='quantity'], [data-form='transfer'] [name='quantity']");
    if (quantityInput) formatQuantityInputValue(quantityInput);
    const moneyInput = event.target.closest("[data-price-id], [data-payroll-field='salary'], [data-payroll-field='allowance'], [data-payroll-field='deduction'], [name='amount'], [name='unitPrice'], [name='bundlePrice'], [name='purchaseCost'], [name='salvageValue']");
    if (moneyInput) formatMoneyInputValue(moneyInput);
    const promoInput = event.target.closest("[name='promoCode']");
    if (promoInput) {
      const pricing = cartPricing(cartEntries(), promoInput.value);
      const total = erpRoot.querySelector(".cart-total strong");
      if (total) total.textContent = money(pricing.total);
      const note = erpRoot.querySelector(".cart-note:not([data-member-note])");
      if (note) note.textContent = !pricing.valid ? "Kode promo tidak aktif atau tidak ditemukan." : pricing.promotion ? `${pricing.promotion.name} diterapkan.` : "Stok produk dan bahan resep diperbarui setelah transaksi.";
    }
    const memberPhoneInput = event.target.closest("[name='memberPhone']");
    if (memberPhoneInput) {
      const phone = normalizePhone(memberPhoneInput.value);
      const member = phone ? state.members.find((entry) => normalizePhone(entry.phone) === phone) : null;
      const note = erpRoot.querySelector("[data-member-note]");
      if (note) note.textContent = member ? `Member ditemukan: ${member.name} · ${member.points || 0} poin.` : phone ? "Nomor tidak terdaftar sebagai member; transaksi tetap dicatat sebagai walk-in." : "Masukkan nomor telepon untuk mencari member.";
    }
  });

  erpRoot.addEventListener("change", (event) => {
    const assetInput = event.target.closest("[data-asset-status], [data-asset-quantity], [data-asset-date], [data-asset-cost]");
    const analyticsPeriodInput = event.target.closest("[data-analytics-period]");
    const financeMonthInput = event.target.closest("[data-finance-month]");
    const recipeQuantityInput = event.target.closest("[data-recipe-quantity]");
    const promotionTypeInput = event.target.closest("[data-promo-type]");
    const paymentMethodInput = event.target.closest("[name='paymentMethod']");
    const attendanceStatusInput = event.target.closest("form[data-form='attendance'] [name='status']");
    const priceInput = event.target.closest("[data-price-id]");
    const availabilityInput = event.target.closest("[data-availability-id]");
    if (financeMonthInput) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(financeMonthInput.value) || financeMonthInput.value > new Date().toISOString().slice(0, 7)) {
        render();
        return toast("Pilih bulan laporan yang valid dan tidak melewati bulan berjalan.");
      }
      state.financeMonth = financeMonthInput.value;
      render();
      return;
    }
    if (assetInput) {
      if (state.role !== "owner") return toast("Hanya owner yang dapat mengubah data aset.");
      const asset = state.assets.find((entry) => entry.id === assetInput.dataset.id);
      if (!asset) return;
      if (assetInput.hasAttribute("data-asset-status")) asset.status = assetInput.value;
      if (assetInput.hasAttribute("data-asset-quantity")) {
        const quantity = Number(assetInput.value);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999) { render(); return toast("Jumlah aset harus berupa bilangan 1–9.999."); }
        asset.quantity = quantity;
      }
      if (assetInput.hasAttribute("data-asset-date")) asset.purchaseDate = assetInput.value;
      if (assetInput.hasAttribute("data-asset-cost")) {
        const purchaseCost = Number(assetInput.value);
        if (!Number.isSafeInteger(purchaseCost) || purchaseCost < 0) { render(); return toast("Nilai perolehan harus berupa bilangan rupiah nonnegatif."); }
        asset.purchaseCost = purchaseCost;
      }
      render();
      toast("Data aset diperbarui.");
      return;
    }
    if (attendanceStatusInput) {
      const isPresent = attendanceStatusInput.value === "Hadir";
      const form = attendanceStatusInput.form;
      const clockInInput = form.querySelector("[name='clockIn']");
      const clockOutInput = form.querySelector("[name='clockOut']");
      [clockInInput, clockOutInput].forEach((input) => {
        input.disabled = !isPresent;
        if (!isPresent) input.value = "";
      });
      clockInInput.required = isPresent;
      return;
    }
    const payrollInput = event.target.closest("[data-payroll-id]");
    if (payrollInput) {
      if (state.role !== "owner") return toast("Hanya owner yang dapat mengubah payroll.");
      const record = state.payroll.find((entry) => entry.id === payrollInput.dataset.payrollId);
      const field = payrollInput.dataset.payrollField;
      if (!record) return;
      if (record.status === "Dibayar" && ["salary", "allowance", "deduction"].includes(field)) return toast("Nominal payroll yang sudah dibayar tidak dapat diubah.");
      if (field === "status") {
        if (!["Menunggu", "Dibayar"].includes(payrollInput.value)) return toast("Status payroll tidak valid.");
        record.status = payrollInput.value;
      } else if (field === "period") {
        const period = formatPayrollPeriod(payrollInput.value);
        if (!period) { toast("Pilih bulan dan tahun payroll."); render(); return; }
        record.period = period;
      } else if (["salary", "allowance", "deduction"].includes(field)) {
        const amount = parseMoneyInput(payrollInput.value);
        if (!Number.isSafeInteger(amount) || amount < 0) { toast("Nilai payroll harus berupa angka bulat tidak negatif."); render(); return; }
        const gross = (field === "salary" ? amount : record.salary) + (field === "allowance" ? amount : record.allowance);
        const deduction = field === "deduction" ? amount : record.deduction;
        if (deduction > gross) { toast("Potongan tidak boleh melebihi total gaji dan tunjangan."); render(); return; }
        record[field] = amount;
        record.net = record.salary + record.allowance - record.deduction;
      } else return;
      render();
      toast("Payroll diperbarui.");
      return;
    }
    if (analyticsPeriodInput) {
      state.analyticsPeriod = analyticsPeriodInput.value;
      render();
      return;
    }
    if (recipeQuantityInput) {
      const recipe = state.recipes.find((entry) => entry.productId === recipeQuantityInput.dataset.productId);
      const line = recipe?.ingredients.find((entry) => entry.ingredientId === recipeQuantityInput.dataset.ingredientId);
      const quantity = Number(recipeQuantityInput.value);
      if (!recipe || recipe.locked || !line || !Number.isFinite(quantity) || quantity <= 0) return toast("Takaran resep harus lebih besar dari nol.");
      line.quantity = quantity;
      render();
      return;
    }
    if (promotionTypeInput) {
      const form = promotionTypeInput.form;
      const isBundle = promotionTypeInput.value === "bundle";
      form.querySelector(".bundle-fields").hidden = !isBundle;
      form.querySelector(".promo-percent").hidden = isBundle;
      form.querySelector("[name='code']").required = !isBundle;
      return;
    }
    if (paymentMethodInput) {
      updatePaymentForm(paymentMethodInput.form);
      return;
    }
    if (priceInput) {
      const price = parseMoneyInput(priceInput.value);
      const product = productById(priceInput.dataset.priceId);
      if (!product || !Number.isInteger(price) || price < 1000 || price > 5000000) { toast("Harga harus di antara Rp1.000 dan Rp5.000.000."); render(); return; }
      product.price = price;
      persist();
      toast("Harga produk diperbarui.");
    }
    if (availabilityInput) {
      const product = productById(availabilityInput.dataset.availabilityId);
      if (product) { product.available = availabilityInput.checked; persist(); toast(`${product.name}: ${product.available ? "tersedia" : "disembunyikan"}.`); }
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey || !event.newValue) return;
    try {
      const updatedState = JSON.parse(event.newValue);
      if (!Array.isArray(updatedState.products) || !Array.isArray(updatedState.orders)) return;
      const currentRole = state.role;
      state = { ...state, ...updatedState, role: currentRole, carts: { cashier: updatedState.carts?.cashier || state.carts?.cashier || {} } };
      render(false);
    } catch {
      return;
    }
  });

  auth.onAuthStateChanged(async (user) => {
    if (suppressAuthInitialization) return;
    if (!user) {
      databaseSyncReady = false;
      erpShell.hidden = true;
      loginScreen.hidden = false;
      return;
    }

    try {
      const profile = await loadStaffProfile(user);
      await loadDatabaseState();
      if (profile.role === "owner") {
        const staffSnapshot = await database.collection("staff").get();
        state.customAccounts = staffSnapshot.docs.map((staffDocument) => ({ id: staffDocument.id, ...staffDocument.data() }));
      }
      enterWorkspace(profile.role, user, profile);
    } catch (error) {
      console.error("Firebase workspace initialization failed:", error);
      loginError.textContent = error.message || "Workspace Firebase belum dapat dibuka.";
      loginError.hidden = false;
      erpShell.hidden = true;
      loginScreen.hidden = false;
      await auth.signOut();
    }
  });
}
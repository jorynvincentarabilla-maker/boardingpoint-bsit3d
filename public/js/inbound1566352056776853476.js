/* ==========================================================================
   HARUKI — Core Application Engine (v2.0 PHP-Only + Full Admin CMS APIs)
   Handles state, localStorage schema, PHP currency, media compression,
   branding, SVG icons/art, carts, promos, reviews, orders, auth, audit logs,
   UTF-8 CSV exports, JSON backup/restore, toasts, and cross-tab live sync.
   ========================================================================== */

(function (window, document) {
  "use strict";

  const DATA = window.HARUKI_DATA;
  if (!DATA) {
    console.error("[HARUKI] js/data.js must be loaded before js/app.js.");
    return;
  }

  const KEYS = DATA.STORAGE_KEYS;
  const MAX_ACTIVITY_ENTRIES = 250;
  const MAX_RECENT_ITEMS = 10;

  /* ------------------------------------------------------------------------
     1. General Utilities & Safe Storage Helpers
     ------------------------------------------------------------------------ */

  function clone(value) {
    if (value === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (_) {
      return value;
    }
  }

  function uid(prefix) {
    const p = prefix ? String(prefix) + "-" : "";
    return (
      p +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 7)
    );
  }

  function slugify(str) {
    return String(str || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, "&#96;");
  }

  function safeUrl(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(s)) return s;
    if (/^(https?:)?\/\//i.test(s)) return s;
    if (/^[a-z0-9._\-\/]+$/i.test(s) && !s.includes("..")) return s;
    return "";
  }

  function debounce(fn, delay) {
    let timer = null;
    return function () {
      const ctx = this;
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, delay || 200);
    };
  }

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null || raw === undefined || raw === "") {
        return clone(fallback);
      }
      return JSON.parse(raw);
    } catch (_) {
      return clone(fallback);
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error("[HARUKI] Storage write failed for", key, err);
      toast(
        "Browser storage is almost full. Try smaller or fewer uploaded images.",
        "error",
        4500
      );
      return false;
    }
  }

  function emitUpdate(topic) {
    try {
      window.dispatchEvent(
        new CustomEvent("haruki:update", { detail: { topic: topic || "all" } })
      );
    } catch (_) {
      /* Older browser fallback ignored */
    }
  }

  function formatPrice(amount, options) {
    const opts = options || {};
    const num = Number(amount);
    const safe = Number.isFinite(num) ? num : 0;
    const isNeg = safe < 0;
    const abs = Math.abs(safe);
    const hasCents = Math.abs(abs - Math.round(abs)) > 0.001;
    const minDigits = opts.alwaysDecimals ? 2 : hasCents ? 2 : 0;
    const formatted = abs.toLocaleString("en-PH", {
      minimumFractionDigits: minDigits,
      maximumFractionDigits: 2
    });
    return (isNeg ? "-" : "") + "₱" + formatted;
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  /* ------------------------------------------------------------------------
     2. Local Image Compression Helper (keeps Base64 uploads localStorage-safe)
     ------------------------------------------------------------------------ */

  function readImageFileAsDataUrl(file, options) {
    const opts = options || {};
    const maxWidth = Number(opts.maxWidth) || 960;
    const quality = Number(opts.quality) || 0.82;
    const maxFileBytes = (Number(opts.maxSizeMB) || 6) * 1024 * 1024;
    const preserveTransparency = Boolean(opts.preserveTransparency);

    return new Promise(function (resolve, reject) {
      if (!file || !file.type || !/^image\//i.test(file.type)) {
        reject(new Error("Please choose a valid image file (PNG, JPG, or WebP)."));
        return;
      }
      if (file.size > maxFileBytes) {
        reject(new Error("Image is too large. Please keep uploads under " + (opts.maxSizeMB || 6) + " MB."));
        return;
      }

      const reader = new FileReader();
      reader.onerror = function () {
        reject(new Error("Could not read image file."));
      };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () {
          reject(new Error("Could not decode image file."));
        };
        img.onload = function () {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, w);
          canvas.height = Math.max(1, h);
          const ctx = canvas.getContext("2d");

          if (preserveTransparency || file.type === "image/png" && opts.keepPng) {
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL("image/png"));
          } else {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const mime = file.type === "image/webp" ? "image/webp" : "image/jpeg";
            resolve(canvas.toDataURL(mime, quality));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ------------------------------------------------------------------------
     3. Toast Notification System
     ------------------------------------------------------------------------ */

  function ensureToastRoot() {
    let root = document.getElementById("haruki-toast-root");
    if (root) return root;
    root = document.createElement("div");
    root.id = "haruki-toast-root";
    root.setAttribute("aria-live", "polite");
    root.style.cssText = [
      "position:fixed",
      "right:20px",
      "bottom:20px",
      "z-index:9999",
      "display:flex",
      "flex-direction:column",
      "gap:10px",
      "max-width:340px",
      "pointer-events:none"
    ].join(";");
    document.body.appendChild(root);
    return root;
  }

  function toast(message, type, duration) {
    if (!document || !document.body) return;
    const root = ensureToastRoot();
    const kind = type || "info";
    const bgMap = {
      success: "#0f3d2e",
      error: "#7f1d1d",
      warning: "#78350f",
      info: "#1c2a25"
    };
    const borderMap = {
      success: "#c9a44e",
      error: "#f87171",
      warning: "#fbbf24",
      info: "#4f6f63"
    };

    const el = document.createElement("div");
    el.className = "haruki-toast haruki-toast-" + kind;
    el.setAttribute("role", "status");
    el.style.cssText = [
      "pointer-events:auto",
      "background:" + (bgMap[kind] || bgMap.info),
      "color:#f8f6f0",
      "border-left:3px solid " + (borderMap[kind] || borderMap.info),
      "padding:12px 16px",
      "border-radius:10px",
      "font-size:13.5px",
      "line-height:1.4",
      "box-shadow:0 14px 30px rgba(0,0,0,0.22)",
      "opacity:0",
      "transform:translateY(10px)",
      "transition:opacity 200ms ease, transform 200ms ease",
      "display:flex",
      "align-items:center",
      "justify-content:space-between",
      "gap:12px"
    ].join(";");
    el.innerHTML =
      "<span>" +
      escapeHtml(message) +
      '</span><button type="button" aria-label="Close notification" style="background:none;border:none;color:#e5dfd2;cursor:pointer;font-size:16px;line-height:1;padding:0 2px;">×</button>';

    const closeBtn = el.querySelector("button");
    function dismiss() {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
    }
    if (closeBtn) closeBtn.addEventListener("click", dismiss);

    root.appendChild(el);
    requestAnimationFrame(function () {
      el.style.opacity = "1";
      el.style.transform = "translateY(0)";
    });
    setTimeout(dismiss, duration || 3400);
  }

  /* ------------------------------------------------------------------------
     4. Schema Initialization
     ------------------------------------------------------------------------ */

  function initStorage() {
    const currentVersion = window.localStorage.getItem(KEYS.schemaVersion);
    const seedPairs = [
      [KEYS.categories, DATA.DEFAULT_CATEGORIES],
      [KEYS.products, DATA.DEFAULT_PRODUCTS],
      [KEYS.reviews, DATA.DEFAULT_REVIEWS],
      [KEYS.orders, DATA.DEFAULT_ORDERS],
      [KEYS.promos, DATA.DEFAULT_PROMOS],
      [KEYS.users, DATA.DEFAULT_USERS],
      [KEYS.subscribers, DATA.DEFAULT_SUBSCRIBERS],
      [KEYS.settings, DATA.DEFAULT_SETTINGS],
      [KEYS.content, DATA.DEFAULT_SITE_CONTENT],
      [KEYS.activity, DATA.DEFAULT_ACTIVITY_LOG],
      [KEYS.cart, []],
      [KEYS.wishlist, []],
      [KEYS.recent, []]
    ];

    seedPairs.forEach(function (pair) {
      if (window.localStorage.getItem(pair[0]) === null) {
        writeStorage(pair[0], pair[1]);
      }
    });

    if (currentVersion !== DATA.SCHEMA_VERSION) {
      try {
        window.localStorage.setItem(KEYS.schemaVersion, DATA.SCHEMA_VERSION);
      } catch (_) {
        /* ignore */
      }
    }

    // Ensure at least one admin exists so owner can never be locked out
    const users = readStorage(KEYS.users, []);
    if (!Array.isArray(users) || !users.some(function (u) { return u && u.role === "admin"; })) {
      writeStorage(KEYS.users, clone(DATA.DEFAULT_USERS));
    }
  }

  /* ------------------------------------------------------------------------
     5. Activity / Audit Log
     ------------------------------------------------------------------------ */

  function getActivityLog() {
    const list = readStorage(KEYS.activity, []);
    return Array.isArray(list) ? list : [];
  }

  function logActivity(action, details, category) {
    const user = getCurrentUser();
    const entry = {
      id: uid("act"),
      action: String(action || "Updated store"),
      details: String(details || ""),
      category: String(category || "system"),
      actorName: user ? user.fullName || user.username : "System",
      actorEmail: user ? user.email || "" : "",
      actorRole: user ? user.role || "admin" : "system",
      createdAt: new Date().toISOString()
    };
    const list = getActivityLog();
    list.unshift(entry);
    if (list.length > MAX_ACTIVITY_ENTRIES) {
      list.length = MAX_ACTIVITY_ENTRIES;
    }
    writeStorage(KEYS.activity, list);
    emitUpdate("activity");
    return entry;
  }

  function clearActivityLog() {
    writeStorage(KEYS.activity, []);
    emitUpdate("activity");
  }

  /* ------------------------------------------------------------------------
     6. Settings & Editable Site Content (CMS)
     ------------------------------------------------------------------------ */

  function getSettings() {
    const stored = readStorage(KEYS.settings, {});
    const merged = Object.assign({}, clone(DATA.DEFAULT_SETTINGS), stored || {});
    // Enforce PHP-only invariant
    merged.currency = "PHP";
    merged.currencySymbol = "₱";
    merged.freeShippingThreshold = Math.max(0, Number(merged.freeShippingThreshold) || 0);
    merged.shippingFee = Math.max(0, Number(merged.shippingFee) || 0);
    merged.lowStockThreshold = Math.max(1, Number(merged.lowStockThreshold) || 8);
    return merged;
  }

  function saveSettings(patch) {
    const next = Object.assign({}, getSettings(), patch || {});
    next.currency = "PHP";
    next.currencySymbol = "₱";
    next.freeShippingThreshold = Math.max(0, Number(next.freeShippingThreshold) || 0);
    next.shippingFee = Math.max(0, Number(next.shippingFee) || 0);
    next.lowStockThreshold = Math.max(1, Number(next.lowStockThreshold) || 8);
    const ok = writeStorage(KEYS.settings, next);
    if (ok) {
      applyGlobalBranding();
      logActivity("Settings Updated", "Store configuration saved.", "settings");
      emitUpdate("settings");
    }
    return ok ? next : null;
  }

  function getSiteContent() {
    const stored = readStorage(KEYS.content, {});
    return Object.assign({}, clone(DATA.DEFAULT_SITE_CONTENT), stored || {});
  }

  function saveSiteContent(patch) {
    const next = Object.assign({}, getSiteContent(), patch || {});
    const ok = writeStorage(KEYS.content, next);
    if (ok) {
      if (patch && Object.prototype.hasOwnProperty.call(patch, "dealEndAt")) {
        try {
          if (next.dealEndAt) {
            window.localStorage.setItem(KEYS.dealEnd, JSON.stringify(next.dealEndAt));
          } else {
            window.localStorage.removeItem(KEYS.dealEnd);
          }
        } catch (_) {
          /* ignore */
        }
      }
      applyGlobalBranding();
      logActivity("Site Content Updated", "Storefront copy or banner changed.", "content");
      emitUpdate("content");
    }
    return ok ? next : null;
  }

  /* ------------------------------------------------------------------------
     7. Categories CRUD & Ordering
     ------------------------------------------------------------------------ */

  function getCategories() {
    const list = readStorage(KEYS.categories, DATA.DEFAULT_CATEGORIES);
    return Array.isArray(list) ? list : [];
  }

  function saveCategories(list) {
    const ok = writeStorage(KEYS.categories, Array.isArray(list) ? list : []);
    if (ok) emitUpdate("categories");
    return ok;
  }

  function getCategoryById(id) {
    return getCategories().find(function (c) { return c.id === id; }) || null;
  }

  function getCategoryByName(name) {
    const target = String(name || "").toLowerCase().trim();
    return (
      getCategories().find(function (c) {
        return String(c.name || "").toLowerCase().trim() === target;
      }) || null
    );
  }

  function resolveCategoryLabel(catIdOrName) {
    if (!catIdOrName) return "Uncategorized";
    const byId = getCategoryById(catIdOrName);
    if (byId) return byId.name;
    const byName = getCategoryByName(catIdOrName);
    if (byName) return byName.name;
    return String(catIdOrName);
  }

  function addCategory(data) {
    const name = String((data && data.name) || "").trim();
    if (!name) return { ok: false, error: "Category name is required." };
    const list = getCategories();
    if (list.some(function (c) { return c.name.toLowerCase() === name.toLowerCase(); })) {
      return { ok: false, error: "That category already exists." };
    }
    const baseSlug = slugify(name) || uid("cat");
    let id = "cat-" + baseSlug;
    let i = 2;
    while (list.some(function (c) { return c.id === id; })) {
      id = "cat-" + baseSlug + "-" + i++;
    }
    const cat = {
      id: id,
      name: name,
      iconKey: (data && data.iconKey) || "home",
      description: String((data && data.description) || "").trim()
    };
    list.push(cat);
    if (!saveCategories(list)) return { ok: false, error: "Storage write failed." };
    logActivity("Category Added", 'Created category "' + name + '".', "categories");
    return { ok: true, category: cat };
  }

  function updateCategory(id, patch) {
    const list = getCategories();
    const idx = list.findIndex(function (c) { return c.id === id; });
    if (idx === -1) return { ok: false, error: "Category not found." };
    const nextName = String((patch && patch.name) != null ? patch.name : list[idx].name).trim();
    if (!nextName) return { ok: false, error: "Category name cannot be empty." };
    const conflict = list.some(function (c, i) {
      return i !== idx && c.name.toLowerCase() === nextName.toLowerCase();
    });
    if (conflict) return { ok: false, error: "Another category already uses that name." };

    list[idx] = {
      id: list[idx].id,
      name: nextName,
      iconKey: (patch && patch.iconKey) || list[idx].iconKey || "home",
      description: String(
        patch && patch.description != null ? patch.description : list[idx].description || ""
      ).trim()
    };
    if (!saveCategories(list)) return { ok: false, error: "Storage write failed." };
    logActivity("Category Updated", 'Updated category "' + nextName + '".', "categories");
    return { ok: true, category: list[idx] };
  }

  function moveCategory(id, direction) {
    const list = getCategories();
    const idx = list.findIndex(function (c) { return c.id === id; });
    if (idx === -1) return false;
    const target = direction === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= list.length) return false;
    const temp = list[idx];
    list[idx] = list[target];
    list[target] = temp;
    saveCategories(list);
    logActivity("Category Reordered", 'Moved "' + temp.name + '" ' + direction + ".", "categories");
    return true;
  }

  function deleteCategory(id, reassignTo) {
    const list = getCategories();
    const idx = list.findIndex(function (c) { return c.id === id; });
    if (idx === -1) return { ok: false, error: "Category not found." };
    const removed = list.splice(idx, 1)[0];
    saveCategories(list);

    // Keep products clean by reassigning any orphaned products
    const products = getProducts();
    let touched = 0;
    const fallbackCat = reassignTo || "";
    products.forEach(function (p) {
      if (p.category === removed.id || p.category === removed.name) {
        p.category = fallbackCat;
        p.updatedAt = new Date().toISOString();
        touched++;
      }
    });
    if (touched > 0) saveProducts(products);

    logActivity(
      "Category Deleted",
      'Deleted "' + removed.name + '"' + (touched ? " (" + touched + " items unassigned)." : "."),
      "categories"
    );
    return { ok: true, category: removed, reassignedCount: touched };
  }

  /* ------------------------------------------------------------------------
     8. Products CRUD, Inline Stock & Bulk Actions
     ------------------------------------------------------------------------ */

  function normalizeProduct(raw, existing) {
    const now = new Date().toISOString();
    const base = existing || {};
    const price = Math.max(0, Number(raw.price != null ? raw.price : base.price) || 0);
    const compareRaw = raw.comparePrice != null ? raw.comparePrice : base.comparePrice;
    const comparePrice = compareRaw ? Math.max(0, Number(compareRaw) || 0) : 0;
    const stock = Math.max(0, Math.floor(Number(raw.stock != null ? raw.stock : base.stock) || 0));

    let variants = base.variants || [];
    if (Array.isArray(raw.variants)) {
      variants = raw.variants.map(function (v) { return String(v).trim(); }).filter(Boolean);
    } else if (typeof raw.variants === "string") {
      variants = raw.variants.split(",").map(function (v) { return v.trim(); }).filter(Boolean);
    }

    return {
      id: base.id || raw.id || uid("prd"),
      sku: String(raw.sku != null ? raw.sku : base.sku || "").trim().toUpperCase(),
      name: String(raw.name != null ? raw.name : base.name || "").trim(),
      category: String(raw.category != null ? raw.category : base.category || "").trim(),
      price: price,
      comparePrice: comparePrice > price ? comparePrice : 0,
      stock: stock,
      description: String(raw.description != null ? raw.description : base.description || "").trim(),
      variants: variants,
      image: safeUrl(raw.image != null ? raw.image : base.image || ""),
      badge: String(raw.badge != null ? raw.badge : base.badge || "").trim(),
      featured: Boolean(raw.featured != null ? raw.featured : base.featured),
      published: raw.published != null ? Boolean(raw.published) : base.published !== false,
      createdAt: base.createdAt || raw.createdAt || now,
      updatedAt: now
    };
  }

  function getProducts() {
    const list = readStorage(KEYS.products, []);
    return Array.isArray(list) ? list : [];
  }

  function saveProducts(list) {
    const ok = writeStorage(KEYS.products, Array.isArray(list) ? list : []);
    if (ok) emitUpdate("products");
    return ok;
  }

  function getPublishedProducts() {
    return getProducts().filter(function (p) { return p && p.published !== false; });
  }

  function getProductById(id) {
    return getProducts().find(function (p) { return p.id === id; }) || null;
  }

  function addProduct(data) {
    const prod = normalizeProduct(data || {});
    if (!prod.name) return { ok: false, error: "Product name is required." };
    const list = getProducts();
    if (!prod.sku) {
      prod.sku = "HRK-" + String(list.length + 1).padStart(4, "0");
    }
    list.unshift(prod);
    if (!saveProducts(list)) return { ok: false, error: "Storage limit reached. Try a smaller image." };
    logActivity("Product Added", 'Posted "' + prod.name + '" (' + formatPrice(prod.price) + ").", "products");
    return { ok: true, product: prod };
  }

  function updateProduct(id, patch) {
    const list = getProducts();
    const idx = list.findIndex(function (p) { return p.id === id; });
    if (idx === -1) return { ok: false, error: "Product not found." };
    const updated = normalizeProduct(patch || {}, list[idx]);
    if (!updated.name) return { ok: false, error: "Product name cannot be empty." };
    list[idx] = updated;
    if (!saveProducts(list)) return { ok: false, error: "Storage limit reached. Try a smaller image." };
    logActivity("Product Updated", 'Updated "' + updated.name + '".', "products");
    return { ok: true, product: updated };
  }

  function adjustProductStock(id, delta) {
    const list = getProducts();
    const idx = list.findIndex(function (p) { return p.id === id; });
    if (idx === -1) return { ok: false, error: "Product not found." };
    const prev = Number(list[idx].stock) || 0;
    const next = Math.max(0, prev + Math.floor(Number(delta) || 0));
    list[idx].stock = next;
    list[idx].updatedAt = new Date().toISOString();
    if (!saveProducts(list)) return { ok: false, error: "Storage write failed." };
    logActivity(
      "Stock Adjusted",
      list[idx].name + ": " + prev + " -> " + next + " units.",
      "inventory"
    );
    return { ok: true, product: list[idx] };
  }

  function deleteProduct(id) {
    const list = getProducts();
    const idx = list.findIndex(function (p) { return p.id === id; });
    if (idx === -1) return { ok: false, error: "Product not found." };
    const removed = list.splice(idx, 1)[0];
    saveProducts(list);

    // Clean orphaned wishlist / recent / cart references
    const cart = getCart().filter(function (i) { return i.productId !== id; });
    writeStorage(KEYS.cart, cart);
    const wish = getWishlist().filter(function (pid) { return pid !== id; });
    writeStorage(KEYS.wishlist, wish);
    const recent = getRecent().filter(function (pid) { return pid !== id; });
    writeStorage(KEYS.recent, recent);

    logActivity("Product Deleted", 'Removed "' + removed.name + '".', "products");
    updateHeaderUI();
    return { ok: true, product: removed };
  }

  function bulkUpdateProducts(ids, action, value) {
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    if (!idSet.size) return { ok: false, count: 0, error: "No products selected." };

    let list = getProducts();
    let count = 0;
    const now = new Date().toISOString();

    if (action === "delete") {
      const before = list.length;
      list = list.filter(function (p) { return !idSet.has(p.id); });
      count = before - list.length;
      saveProducts(list);
      const cart = getCart().filter(function (i) { return !idSet.has(i.productId); });
      writeStorage(KEYS.cart, cart);
      const wish = getWishlist().filter(function (pid) { return !idSet.has(pid); });
      writeStorage(KEYS.wishlist, wish);
      logActivity("Bulk Delete", "Deleted " + count + " products.", "products");
      updateHeaderUI();
      return { ok: true, count: count };
    }

    list.forEach(function (p) {
      if (!idSet.has(p.id)) return;
      if (action === "publish") { p.published = true; count++; }
      else if (action === "hide") { p.published = false; count++; }
      else if (action === "feature") { p.featured = true; count++; }
      else if (action === "unfeature") { p.featured = false; count++; }
      else if (action === "category") { p.category = String(value || ""); count++; }
      p.updatedAt = now;
    });

    saveProducts(list);
    logActivity("Bulk Update", 'Action "' + action + '" applied to ' + count + " products.", "products");
    return { ok: true, count: count };
  }

  /* ------------------------------------------------------------------------
     9. Reviews & Moderation CRUD
     ------------------------------------------------------------------------ */

  function getReviews() {
    const list = readStorage(KEYS.reviews, []);
    return Array.isArray(list) ? list : [];
  }

  function saveReviews(list) {
    const ok = writeStorage(KEYS.reviews, Array.isArray(list) ? list : []);
    if (ok) emitUpdate("reviews");
    return ok;
  }

  function getProductReviews(productId, options) {
    const opts = options || {};
    const onlyApproved = opts.onlyApproved !== false;
    return getReviews()
      .filter(function (r) {
        if (productId && r.productId !== productId) return false;
        if (onlyApproved && r.approved === false) return false;
        return true;
      })
      .sort(function (a, b) {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }

  function getProductRatingSummary(productId) {
    const list = getProductReviews(productId, { onlyApproved: true });
    if (!list.length) return { count: 0, average: 0 };
    const sum = list.reduce(function (acc, r) { return acc + (Number(r.rating) || 0); }, 0);
    return {
      count: list.length,
      average: Math.round((sum / list.length) * 10) / 10
    };
  }

  function addReview(data) {
    const settings = getSettings();
    const author = String((data && data.author) || "").trim();
    const comment = String((data && data.comment) || "").trim();
    const rating = Math.min(5, Math.max(1, Math.round(Number(data && data.rating) || 5)));
    if (!author || !comment) {
      return { ok: false, error: "Reviewer name and review comment are required." };
    }
    const review = {
      id: uid("rev"),
      productId: String((data && data.productId) || "").trim(),
      author: author,
      email: String((data && data.email) || "").trim(),
      rating: rating,
      title: String((data && data.title) || "").trim(),
      comment: comment,
      approved:
        data && typeof data.approved === "boolean"
          ? data.approved
          : Boolean(settings.autoApproveReviews),
      pinned: Boolean(data && data.pinned),
      verified: Boolean(data && data.verified),
      createdAt: (data && data.createdAt) || new Date().toISOString()
    };
    const list = getReviews();
    list.unshift(review);
    if (!saveReviews(list)) return { ok: false, error: "Storage write failed." };
    logActivity(
      "Review Added",
      author + " rated " + rating + "/5" + (review.approved ? " (approved)." : " (pending approval)."),
      "reviews"
    );
    return { ok: true, review: review };
  }

  function updateReview(id, patch) {
    const list = getReviews();
    const idx = list.findIndex(function (r) { return r.id === id; });
    if (idx === -1) return { ok: false, error: "Review not found." };
    const next = Object.assign({}, list[idx], patch || {});
    if (patch && patch.rating != null) {
      next.rating = Math.min(5, Math.max(1, Math.round(Number(patch.rating) || 5)));
    }
    list[idx] = next;
    saveReviews(list);
    logActivity("Review Moderated", "Updated review by " + next.author + ".", "reviews");
    return { ok: true, review: next };
  }

  function deleteReview(id) {
    const list = getReviews();
    const idx = list.findIndex(function (r) { return r.id === id; });
    if (idx === -1) return { ok: false, error: "Review not found." };
    const removed = list.splice(idx, 1)[0];
    saveReviews(list);
    logActivity("Review Deleted", "Removed review by " + removed.author + ".", "reviews");
    return { ok: true, review: removed };
  }

  /* ------------------------------------------------------------------------
     10. Promo Codes CRUD & Validation (PHP)
     ------------------------------------------------------------------------ */

  function getPromos() {
    const list = readStorage(KEYS.promos, DATA.DEFAULT_PROMOS);
    return Array.isArray(list) ? list : [];
  }

  function savePromos(list) {
    const ok = writeStorage(KEYS.promos, Array.isArray(list) ? list : []);
    if (ok) emitUpdate("promos");
    return ok;
  }

  function findPromo(code) {
    const norm = String(code || "").trim().toUpperCase();
    if (!norm) return null;
    return getPromos().find(function (p) {
      return String(p.code || "").toUpperCase() === norm;
    }) || null;
  }

  function validatePromo(code, subtotal) {
    const promo = findPromo(code);
    if (!promo) return { valid: false, error: "Promo code not found." };
    if (!promo.active) return { valid: false, error: "This promo code is currently inactive." };
    if (promo.expiresAt) {
      const exp = new Date(promo.expiresAt);
      // Treat YYYY-MM-DD as end of that local day
      if (/^\d{4}-\d{2}-\d{2}$/.test(promo.expiresAt)) {
        exp.setHours(23, 59, 59, 999);
      }
      if (!isNaN(exp.getTime()) && Date.now() > exp.getTime()) {
        return { valid: false, error: "This promo code has expired." };
      }
    }
    const limit = Number(promo.usageLimit) || 0;
    const used = Number(promo.usedCount) || 0;
    if (limit > 0 && used >= limit) {
      return { valid: false, error: "This promo code has reached its usage limit." };
    }
    const minSpend = Number(promo.minSpend) || 0;
    if (subtotal < minSpend) {
      return {
        valid: false,
        error: "Minimum spend of " + formatPrice(minSpend) + " required for " + promo.code + "."
      };
    }

    let discount = 0;
    let freeShipping = false;
    if (promo.type === "percent") {
      discount = Math.round((subtotal * (Math.min(100, Number(promo.value) || 0) / 100)) * 100) / 100;
    } else if (promo.type === "shipping") {
      freeShipping = true;
    } else {
      discount = Math.min(subtotal, Math.max(0, Number(promo.value) || 0));
    }

    return {
      valid: true,
      promo: promo,
      discount: discount,
      freeShipping: freeShipping
    };
  }

  function upsertPromo(data) {
    const code = String((data && data.code) || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!code) return { ok: false, error: "Promo code is required (letters/numbers)." };
    const type = ["percent", "fixed", "shipping"].includes(data.type) ? data.type : "percent";
    const value = type === "shipping" ? 0 : Math.max(0, Number(data.value) || 0);
    if (type === "percent" && value > 100) {
      return { ok: false, error: "Percentage discount cannot exceed 100%." };
    }

    const list = getPromos();
    const idx = list.findIndex(function (p) { return p.code.toUpperCase() === code; });
    const record = {
      code: code,
      type: type,
      value: value,
      minSpend: Math.max(0, Number(data.minSpend) || 0),
      description: String(data.description || "").trim(),
      expiresAt: String(data.expiresAt || "").trim(),
      usageLimit: Math.max(0, Math.floor(Number(data.usageLimit) || 0)),
      usedCount: idx !== -1 ? Number(list[idx].usedCount) || 0 : Math.max(0, Math.floor(Number(data.usedCount) || 0)),
      active: data.active !== false
    };

    if (idx === -1) {
      list.unshift(record);
      logActivity("Promo Created", 'Created code "' + code + '".', "promos");
    } else {
      list[idx] = record;
      logActivity("Promo Updated", 'Updated code "' + code + '".', "promos");
    }
    savePromos(list);
    return { ok: true, promo: record };
  }

  function deletePromo(code) {
    const norm = String(code || "").trim().toUpperCase();
    const list = getPromos();
    const next = list.filter(function (p) { return p.code.toUpperCase() !== norm; });
    if (next.length === list.length) return { ok: false, error: "Promo code not found." };
    savePromos(next);
    if (getAppliedPromo() === norm) clearAppliedPromo();
    logActivity("Promo Deleted", 'Deleted code "' + norm + '".', "promos");
    return { ok: true };
  }

  function incrementPromoUsage(code) {
    const norm = String(code || "").trim().toUpperCase();
    if (!norm) return;
    const list = getPromos();
    const item = list.find(function (p) { return p.code.toUpperCase() === norm; });
    if (item) {
      item.usedCount = (Number(item.usedCount) || 0) + 1;
      savePromos(list);
    }
  }

  function getAppliedPromo() {
    try {
      const val = window.localStorage.getItem(KEYS.appliedPromo);
      return val ? JSON.parse(val) : "";
    } catch (_) {
      return "";
    }
  }

  function setAppliedPromo(code) {
    const norm = String(code || "").trim().toUpperCase();
    writeStorage(KEYS.appliedPromo, norm);
    emitUpdate("cart");
  }

  function clearAppliedPromo() {
    try {
      window.localStorage.removeItem(KEYS.appliedPromo);
    } catch (_) {
      /* ignore */
    }
    emitUpdate("cart");
  }

  /* ------------------------------------------------------------------------
     11. Cart, Wishlist & Recently Viewed
     ------------------------------------------------------------------------ */

  function getCart() {
    const list = readStorage(KEYS.cart, []);
    return Array.isArray(list) ? list : [];
  }

  function saveCart(cart) {
    writeStorage(KEYS.cart, Array.isArray(cart) ? cart : []);
    updateHeaderUI();
    emitUpdate("cart");
  }

  function addToCart(productId, qty, variant) {
    const product = getProductById(productId);
    if (!product || product.published === false) {
      toast("This item is no longer available.", "error");
      return { ok: false, error: "Unavailable product." };
    }
    if (product.stock <= 0) {
      toast("Sorry, " + product.name + " is currently out of stock.", "warning");
      return { ok: false, error: "Out of stock." };
    }
    const cleanVariant = String(variant || (product.variants && product.variants[0]) || "").trim();
    const addQty = Math.max(1, Math.floor(Number(qty) || 1));
    const cart = getCart();
    const existing = cart.find(function (i) {
      return i.productId === productId && (i.variant || "") === cleanVariant;
    });
    const currentTotalForProduct = cart
      .filter(function (i) { return i.productId === productId; })
      .reduce(function (sum, i) { return sum + (Number(i.qty) || 0); }, 0);

    if (currentTotalForProduct + addQty > product.stock) {
      const remaining = Math.max(0, product.stock - currentTotalForProduct);
      if (remaining <= 0) {
        toast("Maximum available stock is already in your bag.", "warning");
        return { ok: false, error: "Stock cap reached." };
      }
      if (existing) existing.qty += remaining;
      else cart.push({ productId: productId, variant: cleanVariant, qty: remaining });
      saveCart(cart);
      toast("Added remaining " + remaining + " in stock.", "info");
      return { ok: true };
    }

    if (existing) existing.qty += addQty;
    else cart.push({ productId: productId, variant: cleanVariant, qty: addQty });
    saveCart(cart);
    toast(product.name + " added to bag.", "success");
    return { ok: true };
  }

  function updateCartQty(productId, qty, variant) {
    const cleanVariant = String(variant || "").trim();
    const product = getProductById(productId);
    let cart = getCart();
    const idx = cart.findIndex(function (i) {
      return i.productId === productId && (i.variant || "") === cleanVariant;
    });
    if (idx === -1) return;
    const nextQty = Math.floor(Number(qty) || 0);
    if (nextQty <= 0) {
      cart.splice(idx, 1);
    } else if (product) {
      const otherQty = cart.reduce(function (sum, item, i) {
        return i !== idx && item.productId === productId ? sum + (Number(item.qty) || 0) : sum;
      }, 0);
      const maxAllowed = Math.max(0, product.stock - otherQty);
      cart[idx].qty = Math.min(nextQty, maxAllowed);
      if (cart[idx].qty <= 0) cart.splice(idx, 1);
    } else {
      cart.splice(idx, 1);
    }
    saveCart(cart);
  }

  function removeFromCart(productId, variant) {
    const cleanVariant = String(variant || "").trim();
    const next = getCart().filter(function (i) {
      return !(i.productId === productId && (i.variant || "") === cleanVariant);
    });
    saveCart(next);
  }

  function clearCart() {
    clearAppliedPromo();
    saveCart([]);
  }

  function getCartCount() {
    return getCart().reduce(function (sum, i) { return sum + (Number(i.qty) || 0); }, 0);
  }

  function getCartSummary() {
    const settings = getSettings();
    const rawCart = getCart();
    const items = [];
    let subtotal = 0;

    rawCart.forEach(function (entry) {
      const product = getProductById(entry.productId);
      if (!product || product.published === false) return;
      const qty = Math.min(Math.max(1, Number(entry.qty) || 1), Math.max(1, product.stock));
      const lineTotal = product.price * qty;
      subtotal += lineTotal;
      items.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        variant: entry.variant || "",
        unitPrice: product.price,
        qty: qty,
        lineTotal: lineTotal,
        image: product.image,
        category: product.category,
        stock: product.stock
      });
    });

    const appliedCode = getAppliedPromo();
    let promo = null;
    let promoError = "";
    let discount = 0;
    let freeShipByPromo = false;

    if (appliedCode && subtotal > 0) {
      const check = validatePromo(appliedCode, subtotal);
      if (check.valid) {
        promo = check.promo;
        discount = check.discount;
        freeShipByPromo = check.freeShipping;
      } else {
        promoError = check.error;
      }
    }

    const threshold = settings.freeShippingThreshold;
    const qualifiesFreeShipping =
      subtotal === 0 || freeShipByPromo || (threshold > 0 && subtotal >= threshold);
    const shipping = qualifiesFreeShipping ? 0 : settings.shippingFee;
    const total = Math.max(0, subtotal - discount + shipping);
    const freeShippingRemaining =
      threshold > 0 && subtotal < threshold && !freeShipByPromo ? threshold - subtotal : 0;

    return {
      items: items,
      itemCount: items.reduce(function (sum, i) { return sum + i.qty; }, 0),
      subtotal: subtotal,
      discount: discount,
      shipping: shipping,
      total: total,
      promo: promo,
      promoCode: appliedCode,
      promoError: promoError,
      qualifiesFreeShipping: qualifiesFreeShipping,
      freeShippingRemaining: freeShippingRemaining
    };
  }

  function getWishlist() {
    const list = readStorage(KEYS.wishlist, []);
    return Array.isArray(list) ? list : [];
  }

  function isWishlisted(productId) {
    return getWishlist().includes(productId);
  }

  function toggleWishlist(productId) {
    let list = getWishlist();
    let added = false;
    if (list.includes(productId)) {
      list = list.filter(function (id) { return id !== productId; });
    } else {
      list.unshift(productId);
      added = true;
    }
    writeStorage(KEYS.wishlist, list);
    updateHeaderUI();
    emitUpdate("wishlist");
    return added;
  }

  function getRecent() {
    const list = readStorage(KEYS.recent, []);
    return Array.isArray(list) ? list : [];
  }

  function addRecent(productId) {
    if (!productId) return;
    let list = getRecent().filter(function (id) { return id !== productId; });
    list.unshift(productId);
    if (list.length > MAX_RECENT_ITEMS) list.length = MAX_RECENT_ITEMS;
    writeStorage(KEYS.recent, list);
  }

  /* ------------------------------------------------------------------------
     12. Orders CRUD, Manual Walk-In Orders, Tracking & Auto-Restock
     ------------------------------------------------------------------------ */

  function getOrders() {
    const list = readStorage(KEYS.orders, []);
    return Array.isArray(list) ? list : [];
  }

  function saveOrders(list) {
    const ok = writeStorage(KEYS.orders, Array.isArray(list) ? list : []);
    if (ok) emitUpdate("orders");
    return ok;
  }

  function getOrderById(id) {
    const norm = String(id || "").trim().toUpperCase();
    return (
      getOrders().find(function (o) {
        return String(o.id || "").toUpperCase() === norm;
      }) || null
    );
  }

  function generateOrderId() {
    const d = new Date();
    const ymd =
      String(d.getFullYear()).slice(2) +
      String(d.getMonth() + 1).padStart(2, "0") +
      String(d.getDate()).padStart(2, "0");
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return "HRK-" + ymd + "-" + rand;
  }

  function createOrder(data) {
    const items = Array.isArray(data && data.items) ? data.items : [];
    if (!items.length) return { ok: false, error: "Order must include at least one item." };

    const subtotal = items.reduce(function (sum, i) {
      return sum + (Number(i.unitPrice) || 0) * Math.max(1, Number(i.qty) || 1);
    }, 0);
    const discount = Math.max(0, Number(data.discount) || 0);
    const shipping = Math.max(0, Number(data.shipping) || 0);
    const total = data.total != null ? Math.max(0, Number(data.total)) : Math.max(0, subtotal - discount + shipping);

    const status = DATA.ORDER_STATUSES.includes(data.status) ? data.status : "Processing";
    const order = {
      id: (data.id && String(data.id).trim().toUpperCase()) || generateOrderId(),
      source: data.source || "storefront", // "storefront" | "manual"
      userId: data.userId || null,
      customerName: String(data.customerName || "Walk-in Customer").trim(),
      customerEmail: String(data.customerEmail || "").trim(),
      customerPhone: String(data.customerPhone || "").trim(),
      address: String(data.address || "").trim(),
      paymentMethod: String(data.paymentMethod || DATA.PAYMENT_METHODS[0]),
      paymentStatus: data.paymentStatus || (data.paymentMethod === "Cash on Delivery" ? "Unpaid" : "Pending"),
      courier: String(data.courier || "").trim(),
      trackingNumber: String(data.trackingNumber || "").trim(),
      customerNote: String(data.customerNote || "").trim(),
      staffNote: String(data.staffNote || "").trim(),
      promoCode: String(data.promoCode || "").trim().toUpperCase(),
      items: items.map(function (i) {
        const qty = Math.max(1, Math.floor(Number(i.qty) || 1));
        const unitPrice = Math.max(0, Number(i.unitPrice) || 0);
        return {
          productId: i.productId || "",
          sku: i.sku || "",
          name: String(i.name || "Item").trim(),
          variant: String(i.variant || "").trim(),
          unitPrice: unitPrice,
          qty: qty,
          lineTotal: unitPrice * qty
        };
      }),
      subtotal: subtotal,
      discount: discount,
      shipping: shipping,
      total: total,
      status: status,
      stockDeducted: false,
      stockRestocked: false,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Deduct stock for linked products when enabled
    if (data.deductStock !== false && status !== "Cancelled") {
      const products = getProducts();
      let deducted = false;
      order.items.forEach(function (line) {
        if (!line.productId) return;
        const p = products.find(function (prod) { return prod.id === line.productId; });
        if (p) {
          p.stock = Math.max(0, (Number(p.stock) || 0) - line.qty);
          p.updatedAt = new Date().toISOString();
          deducted = true;
        }
      });
      if (deducted) {
        saveProducts(products);
        order.stockDeducted = true;
      }
    }

    if (order.promoCode) incrementPromoUsage(order.promoCode);

    const orders = getOrders();
    orders.unshift(order);
    if (!saveOrders(orders)) return { ok: false, error: "Could not save order." };

    logActivity(
      order.source === "manual" ? "Manual Order Created" : "Order Placed",
      order.id + " — " + order.customerName + " (" + formatPrice(order.total) + ").",
      "orders"
    );
    return { ok: true, order: order };
  }

  function updateOrder(id, patch, options) {
    const opts = options || {};
    const list = getOrders();
    const idx = list.findIndex(function (o) { return o.id === id; });
    if (idx === -1) return { ok: false, error: "Order not found." };

    const prev = list[idx];
    const next = Object.assign({}, prev, patch || {}, { updatedAt: new Date().toISOString() });

    // Optional auto-restock when transitioning into Cancelled
    if (
      opts.autoRestock !== false &&
      prev.status !== "Cancelled" &&
      next.status === "Cancelled" &&
      prev.stockDeducted &&
      !prev.stockRestocked
    ) {
      const products = getProducts();
      let changed = false;
      prev.items.forEach(function (line) {
        if (!line.productId) return;
        const p = products.find(function (prod) { return prod.id === line.productId; });
        if (p) {
          p.stock = (Number(p.stock) || 0) + (Number(line.qty) || 0);
          p.updatedAt = new Date().toISOString();
          changed = true;
        }
      });
      if (changed) {
        saveProducts(products);
        next.stockRestocked = true;
      }
    }

    list[idx] = next;
    saveOrders(list);
    logActivity(
      "Order Updated",
      next.id + " status: " + next.status + (next.trackingNumber ? " • Track: " + next.trackingNumber : ""),
      "orders"
    );
    return { ok: true, order: next };
  }

  function deleteOrder(id) {
    const list = getOrders();
    const idx = list.findIndex(function (o) { return o.id === id; });
    if (idx === -1) return { ok: false, error: "Order not found." };
    const removed = list.splice(idx, 1)[0];
    saveOrders(list);
    logActivity("Order Deleted", "Deleted order record " + removed.id + ".", "orders");
    return { ok: true, order: removed };
  }

  /* ------------------------------------------------------------------------
     13. Users, Staff Creator & Auth Session
     ------------------------------------------------------------------------ */

  function getUsers() {
    const list = readStorage(KEYS.users, DATA.DEFAULT_USERS);
    return Array.isArray(list) ? list : [];
  }

  function saveUsers(list) {
    const ok = writeStorage(KEYS.users, Array.isArray(list) ? list : []);
    if (ok) emitUpdate("users");
    return ok;
  }

  function getUserById(id) {
    return getUsers().find(function (u) { return u.id === id; }) || null;
  }

  function findUserByIdentifier(identifier) {
    const norm = String(identifier || "").trim().toLowerCase();
    if (!norm) return null;
    return (
      getUsers().find(function (u) {
        return (
          String(u.email || "").toLowerCase() === norm ||
          String(u.username || "").toLowerCase() === norm
        );
      }) || null
    );
  }

  function createUser(data) {
    const fullName = String((data && data.fullName) || "").trim();
    const email = String((data && data.email) || "").trim().toLowerCase();
    const username = String((data && data.username) || "").trim().toLowerCase() ||
      (email ? email.split("@")[0].replace(/[^a-z0-9._-]/g, "") : "");
    const password = String((data && data.password) || "");
    const role = data && data.role === "admin" ? "admin" : "customer";

    if (!fullName || !email || !password) {
      return { ok: false, error: "Name, email, and password are required." };
    }
    if (password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters." };
    }
    const list = getUsers();
    if (list.some(function (u) { return u.email.toLowerCase() === email; })) {
      return { ok: false, error: "An account with that email already exists." };
    }
    if (username && list.some(function (u) { return String(u.username || "").toLowerCase() === username; })) {
      return { ok: false, error: "That username is already taken." };
    }

    const user = {
      id: uid(role === "admin" ? "usr-adm" : "usr"),
      fullName: fullName,
      username: username,
      email: email,
      passwordHash: DATA.hashPassword(password),
      role: role,
      createdAt: new Date().toISOString()
    };
    list.push(user);
    saveUsers(list);
    logActivity("Account Created", "Added " + role + " account: " + email + ".", "users");
    return { ok: true, user: user };
  }

  function updateUser(id, patch) {
    const list = getUsers();
    const idx = list.findIndex(function (u) { return u.id === id; });
    if (idx === -1) return { ok: false, error: "Account not found." };
    const current = list[idx];
    const nextRole = patch && patch.role ? (patch.role === "admin" ? "admin" : "customer") : current.role;

    // Prevent demoting the very last admin account
    if (current.role === "admin" && nextRole !== "admin") {
      const otherAdmins = list.filter(function (u) { return u.id !== id && u.role === "admin"; });
      if (!otherAdmins.length) {
        return { ok: false, error: "You must keep at least one administrator account." };
      }
    }

    const next = Object.assign({}, current, {
      fullName: patch && patch.fullName != null ? String(patch.fullName).trim() : current.fullName,
      role: nextRole
    });
    if (patch && patch.password) {
      if (String(patch.password).length < 6) {
        return { ok: false, error: "New password must be at least 6 characters." };
      }
      next.passwordHash = DATA.hashPassword(patch.password);
    }

    list[idx] = next;
    saveUsers(list);
    logActivity("Account Updated", "Updated " + next.email + " (" + next.role + ").", "users");
    return { ok: true, user: next };
  }

  function deleteUser(id) {
    const list = getUsers();
    const target = list.find(function (u) { return u.id === id; });
    if (!target) return { ok: false, error: "Account not found." };
    if (target.role === "admin") {
      const otherAdmins = list.filter(function (u) { return u.id !== id && u.role === "admin"; });
      if (!otherAdmins.length) {
        return { ok: false, error: "Cannot delete the last administrator account." };
      }
    }
    const next = list.filter(function (u) { return u.id !== id; });
    saveUsers(next);
    const session = getSession();
    if (session && session.userId === id) clearSession();
    logActivity("Account Deleted", "Removed account " + target.email + ".", "users");
    return { ok: true };
  }

  function getSession() {
    try {
      const fromLocal = window.localStorage.getItem(KEYS.session);
      if (fromLocal) return JSON.parse(fromLocal);
      const fromSess = window.sessionStorage.getItem(KEYS.session);
      if (fromSess) return JSON.parse(fromSess);
      return null;
    } catch (_) {
      return null;
    }
  }

  function setSession(user, remember) {
    if (!user) return;
    const payload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      loggedInAt: new Date().toISOString()
    };
    try {
      if (remember === false) {
        window.localStorage.removeItem(KEYS.session);
        window.sessionStorage.setItem(KEYS.session, JSON.stringify(payload));
      } else {
        window.sessionStorage.removeItem(KEYS.session);
        window.localStorage.setItem(KEYS.session, JSON.stringify(payload));
      }
    } catch (_) {
      /* ignore */
    }
    updateHeaderUI();
    emitUpdate("session");
  }

  function clearSession() {
    try {
      window.localStorage.removeItem(KEYS.session);
      window.sessionStorage.removeItem(KEYS.session);
    } catch (_) {
      /* ignore */
    }
    updateHeaderUI();
    emitUpdate("session");
  }

  function getCurrentUser() {
    const sess = getSession();
    if (!sess || !sess.userId) return null;
    return getUserById(sess.userId);
  }

  function isAdmin() {
    const user = getCurrentUser();
    return Boolean(user && user.role === "admin");
  }

  function requireAdmin(redirectTo) {
    if (isAdmin()) return true;
    const target = redirectTo || "auth.html";
    window.location.replace(target);
    return false;
  }

  function logout(redirectTo) {
    clearSession();
    toast("You have been signed out.", "info");
    if (redirectTo) {
      setTimeout(function () { window.location.href = redirectTo; }, 350);
    }
  }

  /* ------------------------------------------------------------------------
     14. Newsletter Subscribers
     ------------------------------------------------------------------------ */

  function getSubscribers() {
    const list = readStorage(KEYS.subscribers, []);
    return Array.isArray(list) ? list : [];
  }

  function addSubscriber(email) {
    const norm = String(email || "").trim().toLowerCase();
    if (!norm || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    const list = getSubscribers();
    if (list.some(function (s) { return s.email === norm; })) {
      return { ok: false, error: "That email is already subscribed." };
    }
    list.unshift({ email: norm, joinedAt: new Date().toISOString() });
    writeStorage(KEYS.subscribers, list);
    emitUpdate("subscribers");
    return { ok: true };
  }

  function removeSubscriber(email) {
    const norm = String(email || "").trim().toLowerCase();
    const list = getSubscribers().filter(function (s) { return s.email !== norm; });
    writeStorage(KEYS.subscribers, list);
    emitUpdate("subscribers");
  }

  /* ------------------------------------------------------------------------
     15. Full JSON Backup Import / Export & UTF-8 CSV Export (Excel-safe ₱)
     ------------------------------------------------------------------------ */

  function buildBackupPayload() {
    return {
      app: "HARUKI",
      schemaVersion: DATA.SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      content: getSiteContent(),
      categories: getCategories(),
      products: getProducts(),
      reviews: getReviews(),
      promos: getPromos(),
      orders: getOrders(),
      subscribers: getSubscribers(),
      users: getUsers(),
      activity: getActivityLog()
    };
  }

  function triggerDownload(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 150);
  }

  function downloadBackupJSON(filename) {
    const stamp = new Date().toISOString().slice(0, 10);
    const name = filename || "haruki-backup-" + stamp + ".json";
    triggerDownload(
      JSON.stringify(buildBackupPayload(), null, 2),
      name,
      "application/json;charset=utf-8"
    );
    logActivity("Backup Exported", "Downloaded JSON snapshot " + name + ".", "backup");
  }

  function importBackupJSON(rawInput) {
    let data = rawInput;
    if (typeof rawInput === "string") {
      try {
        data = JSON.parse(rawInput);
      } catch (_) {
        return { ok: false, error: "Invalid JSON file format." };
      }
    }
    if (!data || typeof data !== "object" || data.app !== "HARUKI") {
      return { ok: false, error: "Selected file is not a valid Haruki backup JSON." };
    }

    if (data.settings && typeof data.settings === "object") {
      const mergedSettings = Object.assign({}, clone(DATA.DEFAULT_SETTINGS), data.settings, {
        currency: "PHP",
        currencySymbol: "₱"
      });
      writeStorage(KEYS.settings, mergedSettings);
    }
    if (data.content && typeof data.content === "object") {
      writeStorage(KEYS.content, Object.assign({}, clone(DATA.DEFAULT_SITE_CONTENT), data.content));
    }
    if (Array.isArray(data.categories)) writeStorage(KEYS.categories, data.categories);
    if (Array.isArray(data.products)) writeStorage(KEYS.products, data.products);
    if (Array.isArray(data.reviews)) writeStorage(KEYS.reviews, data.reviews);
    if (Array.isArray(data.promos)) writeStorage(KEYS.promos, data.promos);
    if (Array.isArray(data.orders)) writeStorage(KEYS.orders, data.orders);
    if (Array.isArray(data.subscribers)) writeStorage(KEYS.subscribers, data.subscribers);
    if (Array.isArray(data.activity)) writeStorage(KEYS.activity, data.activity);

    // Protect against importing a snapshot with zero admin accounts
    if (Array.isArray(data.users) && data.users.some(function (u) { return u && u.role === "admin"; })) {
      writeStorage(KEYS.users, data.users);
    }

    applyGlobalBranding();
    updateHeaderUI();
    logActivity("Backup Restored", "Imported Haruki JSON backup snapshot.", "backup");
    emitUpdate("all");
    return {
      ok: true,
      summary: {
        products: Array.isArray(data.products) ? data.products.length : 0,
        categories: Array.isArray(data.categories) ? data.categories.length : 0,
        orders: Array.isArray(data.orders) ? data.orders.length : 0,
        reviews: Array.isArray(data.reviews) ? data.reviews.length : 0
      }
    };
  }

  function downloadCSV(filename, headers, rows) {
    function csvCell(val) {
      const s = String(val == null ? "" : val);
      if (/[",\r\n]/.test(s)) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    }
    const lines = [headers.map(csvCell).join(",")];
    rows.forEach(function (r) {
      lines.push(r.map(csvCell).join(","));
    });
    // UTF-8 BOM ensures Excel opens the ₱ symbol accurately
    triggerDownload("\uFEFF" + lines.join("\r\n"), filename, "text/csv;charset=utf-8");
  }

  function resetAllData() {
    Object.keys(KEYS).forEach(function (k) {
      if (k !== "session") {
        try { window.localStorage.removeItem(KEYS[k]); } catch (_) { /* ignore */ }
      }
    });
    initStorage();
    applyGlobalBranding();
    updateHeaderUI();
    logActivity("Store Reset", "Restored clean PHP-only defaults.", "system");
    emitUpdate("all");
  }

  /* ------------------------------------------------------------------------
     16. Luxury Logo, Category Icons & Editorial Product Placeholder Artwork
     ------------------------------------------------------------------------ */

  const CATEGORY_SVGS = {
    tech: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    apparel: '<path d="M9 4l3 2 3-2 4 3-2 4-2-1v10H9V10l-2 1-2-4 4-3z"/>',
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"/>',
    accessories: '<circle cx="12" cy="12" r="5"/><path d="M10 3h4M10 21h4M12 10v2l1.5 1"/>',
    footwear: '<path d="M4 15l3-6 4 3 4-1 5 4v3H4v-3z"/><path d="M4 18h16"/>',
    wellness: '<path d="M12 3c4 4 6 7 6 10a6 6 0 1 1-12 0c0-3 2-6 6-10z"/>',
    beauty: '<rect x="8" y="8" width="8" height="13" rx="2"/><path d="M10 8V5h4v3M9 13h6"/>',
    stationery: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/><path d="M14 6l3 3"/>',
    bags: '<path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    food: '<path d="M6 8h11v6a5.5 5.5 0 0 1-11 0V8z"/><path d="M17 9h2a2 2 0 0 1 0 4h-2M5 20h13"/>'
  };

  function getCategoryIconSvg(iconKey, size) {
    const px = Number(size) || 20;
    const body = CATEGORY_SVGS[iconKey] || CATEGORY_SVGS.home;
    return (
      '<svg width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      "</svg>"
    );
  }

  function getLogoFallbackSvg(size) {
    const px = Number(size) || 40;
    return (
      '<svg width="' + px + '" height="' + px + '" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
      '<ellipse cx="32" cy="32" rx="23" ry="27" stroke="#c9a44e" stroke-width="1.6"/>' +
      '<ellipse cx="32" cy="32" rx="20" ry="24" stroke="#0f3d2e" stroke-width="1.1"/>' +
      '<text x="32" y="41" text-anchor="middle" font-family="Georgia, serif" font-size="28" fill="#0f3d2e" font-weight="600">H</text>' +
      "</svg>"
    );
  }

  function getBrandLogoHtml(options) {
    const opts = options || {};
    const size = Number(opts.size) || 40;
    const settings = getSettings();
    const logoUrl = safeUrl(settings.logoUrl || "images/haruki-logo.png");
    const storeName = escapeAttr(settings.storeName || "Haruki");
    const cls = escapeAttr(opts.className || "");

    const imgPart = logoUrl
      ? '<img src="' + escapeAttr(logoUrl) + '" alt="' + storeName + ' logo" width="' + size + '" height="' + size + '" ' +
        'style="width:' + size + 'px;height:' + size + 'px;object-fit:contain;border-radius:50%;background:#ffffff;display:block;" ' +
        'onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'inline-flex\';">' +
        '<span class="brand-logo-fallback" style="display:none;width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:#ffffff;align-items:center;justify-content:center;">' +
        getLogoFallbackSvg(Math.round(size * 0.9)) +
        "</span>"
      : '<span class="brand-logo-fallback" style="display:inline-flex;width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:#ffffff;align-items:center;justify-content:center;">' +
        getLogoFallbackSvg(Math.round(size * 0.9)) +
        "</span>";

    if (!opts.showWordmark) {
      return '<span class="haruki-logo-mark ' + cls + '" style="display:inline-flex;align-items:center;">' + imgPart + "</span>";
    }
    return (
      '<span class="haruki-logo-lockup ' + cls + '" style="display:inline-flex;align-items:center;gap:10px;">' +
      imgPart +
      '<span class="haruki-wordmark">' + escapeHtml(settings.storeName || "Haruki") + "</span>" +
      "</span>"
    );
  }

  function getProductArtSvg(categoryOrKey) {
    const cat = getCategoryById(categoryOrKey) || getCategoryByName(categoryOrKey);
    const key = cat ? cat.iconKey : (CATEGORY_SVGS[categoryOrKey] ? categoryOrKey : "home");
    const icon = CATEGORY_SVGS[key] || CATEGORY_SVGS.home;
    return (
      '<svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Product placeholder" style="width:100%;height:100%;display:block;">' +
      '<defs><linearGradient id="hkBg" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#f7f4ec"/><stop offset="100%" stop-color="#e7ece8"/></linearGradient></defs>' +
      '<rect width="320" height="320" fill="url(#hkBg)"/>' +
      '<ellipse cx="160" cy="155" rx="74" ry="84" fill="none" stroke="#c9a44e" stroke-width="1.2" opacity="0.65"/>' +
      '<g transform="translate(124,119) scale(3)" stroke="#0f3d2e" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.72">' +
      icon +
      "</g>" +
      '<text x="160" y="274" text-anchor="middle" font-family="Georgia, serif" font-size="13" letter-spacing="4" fill="#0f3d2e" opacity="0.5">HARUKI</text>' +
      "</svg>"
    );
  }

  function getProductMediaHtml(product, options) {
    const opts = options || {};
    const imgUrl = product ? safeUrl(product.image) : "";
    const alt = escapeAttr(opts.alt || (product && product.name) || "Haruki product");
    const cls = escapeAttr(opts.className || "");
    if (imgUrl) {
      return '<img src="' + escapeAttr(imgUrl) + '" alt="' + alt + '" class="' + cls + '" loading="lazy">';
    }
    return '<div class="haruki-art-placeholder ' + cls + '">' + getProductArtSvg(product && product.category) + "</div>";
  }

  /* ------------------------------------------------------------------------
     17. Global Branding, Header Sync & Cross-Tab Reactivity
     ------------------------------------------------------------------------ */

  function applyGlobalBranding() {
    if (!document) return;
    const settings = getSettings();
    const content = getSiteContent();

    // Dynamic page backdrop image (optional)
    const bg = safeUrl(settings.bgImage);
    if (bg) {
      document.documentElement.style.setProperty("--haruki-custom-bg", 'url("' + bg + '")');
      document.body && document.body.classList.add("has-custom-bg");
    } else {
      document.documentElement.style.removeProperty("--haruki-custom-bg");
      document.body && document.body.classList.remove("has-custom-bg");
    }

    // Dynamic favicon when logo image exists
    const logoUrl = safeUrl(settings.logoUrl);
    if (logoUrl) {
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = logoUrl;
    }

    // Brand text slots
    document.querySelectorAll(".js-brand-name").forEach(function (el) {
      el.textContent = settings.storeName || "Haruki";
    });
    document.querySelectorAll(".js-store-quote").forEach(function (el) {
      el.textContent = settings.storeQuote || "";
    });
    document.querySelectorAll(".js-copyright").forEach(function (el) {
      el.textContent = content.copyrightText || "© 2026 " + (settings.storeName || "Haruki") + ". All rights reserved.";
    });
    document.querySelectorAll(".js-brand-logo").forEach(function (el) {
      const size = Number(el.getAttribute("data-size")) || 40;
      const showWordmark = el.getAttribute("data-wordmark") === "true";
      el.innerHTML = getBrandLogoHtml({ size: size, showWordmark: showWordmark });
    });

    // Top announcement bar
    document.querySelectorAll(".js-announcement-bar").forEach(function (bar) {
      if (content.announcementEnabled && content.announcementText) {
        bar.style.display = "";
        const txt = bar.querySelector(".js-announcement-text") || bar;
        txt.textContent = content.announcementText;
      } else {
        bar.style.display = "none";
      }
    });
  }

  function updateHeaderUI() {
    if (!document) return;
    const cartCount = getCartCount();
    const wishCount = getWishlist().length;
    const user = getCurrentUser();

    document.querySelectorAll(".js-cart-count").forEach(function (el) {
      el.textContent = String(cartCount);
      el.style.display = cartCount > 0 ? "" : "none";
    });

    document.querySelectorAll(".js-wishlist-count").forEach(function (el) {
      el.textContent = String(wishCount);
      el.style.display = wishCount > 0 ? "" : "none";
    });

    document.querySelectorAll(".js-auth-slot").forEach(function (slot) {
      if (!user) {
        slot.innerHTML = '<a href="auth.html" class="nav-auth-link">Sign In</a>';
      } else if (user.role === "admin") {
        slot.innerHTML =
          '<a href="admin.html" class="nav-auth-link nav-admin-link">Admin</a>' +
          '<button type="button" class="nav-logout-btn js-logout-trigger">Sign Out</button>';
      } else {
        const first = escapeHtml((user.fullName || user.username || "Account").split(" ")[0]);
        slot.innerHTML =
          '<span class="nav-user-greeting">Hi, ' + first + "</span>" +
          '<button type="button" class="nav-logout-btn js-logout-trigger">Sign Out</button>';
      }

      const btn = slot.querySelector(".js-logout-trigger");
      if (btn) {
        btn.addEventListener("click", function () {
          logout(window.location.pathname.includes("admin.html") ? "auth.html" : null);
        });
      }
    });
  }

  // Live sync across tabs (edits in Admin immediately update open Storefront tab)
  window.addEventListener("storage", function (e) {
    if (!e.key || e.key.indexOf("haruki_") !== 0) return;
    applyGlobalBranding();
    updateHeaderUI();
    emitUpdate("storage:" + e.key);
  });

  // Boot schema immediately, apply DOM chrome on ready
  initStorage();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      applyGlobalBranding();
      updateHeaderUI();
    });
  } else {
    applyGlobalBranding();
    updateHeaderUI();
  }

  /* ------------------------------------------------------------------------
     18. Public API
     ------------------------------------------------------------------------ */

  window.HARUKI_APP = {
    // Utilities
    clone: clone,
    uid: uid,
    slugify: slugify,
    escapeHtml: escapeHtml,
    escapeAttr: escapeAttr,
    safeUrl: safeUrl,
    debounce: debounce,
    formatPrice: formatPrice,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    readImageFileAsDataUrl: readImageFileAsDataUrl,
    toast: toast,
    emitUpdate: emitUpdate,

    // Storage & Reset
    initStorage: initStorage,
    resetAllData: resetAllData,

    // Settings & Site Content (CMS)
    getSettings: getSettings,
    saveSettings: saveSettings,
    getSiteContent: getSiteContent,
    saveSiteContent: saveSiteContent,

    // Categories
    getCategories: getCategories,
    saveCategories: saveCategories,
    getCategoryById: getCategoryById,
    getCategoryByName: getCategoryByName,
    resolveCategoryLabel: resolveCategoryLabel,
    addCategory: addCategory,
    updateCategory: updateCategory,
    moveCategory: moveCategory,
    deleteCategory: deleteCategory,

    // Products
    getProducts: getProducts,
    saveProducts: saveProducts,
    getPublishedProducts: getPublishedProducts,
    getProductById: getProductById,
    addProduct: addProduct,
    updateProduct: updateProduct,
    adjustProductStock: adjustProductStock,
    deleteProduct: deleteProduct,
    bulkUpdateProducts: bulkUpdateProducts,

    // Reviews
    getReviews: getReviews,
    saveReviews: saveReviews,
    getProductReviews: getProductReviews,
    getProductRatingSummary: getProductRatingSummary,
    addReview: addReview,
    updateReview: updateReview,
    deleteReview: deleteReview,

    // Promos
    getPromos: getPromos,
    savePromos: savePromos,
    findPromo: findPromo,
    validatePromo: validatePromo,
    upsertPromo: upsertPromo,
    deletePromo: deletePromo,
    incrementPromoUsage: incrementPromoUsage,
    getAppliedPromo: getAppliedPromo,
    setAppliedPromo: setAppliedPromo,
    clearAppliedPromo: clearAppliedPromo,

    // Cart, Wishlist & Recent
    getCart: getCart,
    saveCart: saveCart,
    addToCart: addToCart,
    updateCartQty: updateCartQty,
    removeFromCart: removeFromCart,
    clearCart: clearCart,
    getCartCount: getCartCount,
    getCartSummary: getCartSummary,
    getWishlist: getWishlist,
    isWishlisted: isWishlisted,
    toggleWishlist: toggleWishlist,
    getRecent: getRecent,
    addRecent: addRecent,

    // Orders
    getOrders: getOrders,
    saveOrders: saveOrders,
    getOrderById: getOrderById,
    createOrder: createOrder,
    updateOrder: updateOrder,
    deleteOrder: deleteOrder,

    // Users & Auth
    getUsers: getUsers,
    saveUsers: saveUsers,
    getUserById: getUserById,
    findUserByIdentifier: findUserByIdentifier,
    createUser: createUser,
    updateUser: updateUser,
    deleteUser: deleteUser,
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession,
    getCurrentUser: getCurrentUser,
    isAdmin: isAdmin,
    requireAdmin: requireAdmin,
    logout: logout,

    // Subscribers & Activity Log
    getSubscribers: getSubscribers,
    addSubscriber: addSubscriber,
    removeSubscriber: removeSubscriber,
    getActivityLog: getActivityLog,
    logActivity: logActivity,
    clearActivityLog: clearActivityLog,

    // Backups & Exports
    buildBackupPayload: buildBackupPayload,
    downloadBackupJSON: downloadBackupJSON,
    importBackupJSON: importBackupJSON,
    downloadCSV: downloadCSV,

    // Branding & Artwork
    getCategoryIconSvg: getCategoryIconSvg,
    getBrandLogoHtml: getBrandLogoHtml,
    getProductArtSvg: getProductArtSvg,
    getProductMediaHtml: getProductMediaHtml,
    applyGlobalBranding: applyGlobalBranding,
    updateHeaderUI: updateHeaderUI
  };
})(window, document);
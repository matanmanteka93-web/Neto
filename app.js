/* CartPro Lite — dependency-free dashboard w/ localStorage persistence */

const STORAGE_KEY = "cartpro_lite_v1";

function supportsLocalStorage() {
  try {
    const k = "__cp_test__";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

const storage = {
  enabled: supportsLocalStorage(),
  _mem: null,
  getItem(key) {
    if (this.enabled) return localStorage.getItem(key);
    return this._mem;
  },
  setItem(key, value) {
    if (this.enabled) localStorage.setItem(key, value);
    else this._mem = value;
  },
};

const fmtILS = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS" });
const fmtPct = new Intl.NumberFormat("he-IL", { style: "percent", maximumFractionDigits: 1 });
const fmtNum = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 2 });

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

function todayISO() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

function addDays(isoDate, days) {
  const d = new Date(isoDate);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseISO(iso) {
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  return d;
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function safeNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function loadState() {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveState(state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function demoState() {
  const base = todayISO();
  const carts = [
    { id: uid("cart"), name: "עגלה 1", status: "active", region: "Tel Aviv" },
    { id: uid("cart"), name: "עגלה 2", status: "active", region: "Jerusalem" },
    { id: uid("cart"), name: "עגלה 4", status: "active", region: "Haifa" },
    { id: uid("cart"), name: "עגלה 6", status: "inactive", region: "Rehovot" },
    { id: uid("cart"), name: "עגלה 7", status: "active", region: "Herzliya" },
    { id: uid("cart"), name: "עגלה 9", status: "active", region: "Ramat Gan" },
  ];

  const products = [
    {
      id: uid("prd"),
      name: "מאפין שוקולד",
      category: "מאפים",
      unit: "יח׳",
      cost: 2.2,
      price: 9.5,
      stock: 18,
      lowThreshold: 25,
      expiryDate: addDays(base, 1),
    },
    {
      id: uid("prd"),
      name: "קרואסון חמאה",
      category: "מאפים",
      unit: "יח׳",
      cost: 2.5,
      price: 10.0,
      stock: 24,
      lowThreshold: 30,
      expiryDate: addDays(base, 3),
    },
    {
      id: uid("prd"),
      name: "שוקולד חם",
      category: "תוספות",
      unit: "ק״ג",
      cost: 34,
      price: 0,
      stock: 6,
      lowThreshold: 8,
      expiryDate: addDays(base, 18),
    },
    {
      id: uid("prd"),
      name: "חלב 3%",
      category: "מוצרי חלב",
      unit: "ל׳",
      cost: 3.9,
      price: 0,
      stock: 14,
      lowThreshold: 10,
      expiryDate: addDays(base, 5),
    },
    {
      id: uid("prd"),
      name: "פולי קפה ערביקה",
      category: "קפה",
      unit: "ק״ג",
      cost: 58,
      price: 0,
      stock: 11,
      lowThreshold: 8,
      expiryDate: addDays(base, 80),
    },
    {
      id: uid("prd"),
      name: "כוסות 12oz",
      category: "כלים",
      unit: "יח׳",
      cost: 0.45,
      price: 0,
      stock: 220,
      lowThreshold: 120,
      expiryDate: null,
    },
  ];

  const byName = new Map(products.map((p) => [p.name, p.id]));
  const cartByName = new Map(carts.map((c) => [c.name, c.id]));

  const sales = [];
  // 7-day revenue curve
  const daily = [5200, 4600, 5100, 5800, 6200, 5400, 5700];
  for (let i = 6; i >= 0; i--) {
    const date = addDays(base, -i);
    const cartNames = ["עגלה 1", "עגלה 2", "עגלה 4", "עגלה 7", "עגלה 9"];
    const cartId = cartByName.get(cartNames[(6 - i) % cartNames.length]);
    const revenue = daily[6 - i];
    // Approx cost as 46% of revenue (margin ~54%)
    const cost = Math.round(revenue * 0.46);
    // Encode as simple "sale lines" with a synthetic "bundle" product
    sales.push({
      id: uid("sale"),
      cartId,
      date,
      lines: [
        { productId: byName.get("מאפין שוקולד"), qty: clamp(revenue / 1200, 1, 6) },
        { productId: byName.get("קרואסון חמאה"), qty: clamp(revenue / 1400, 1, 5) },
      ],
      overrides: { revenue, cost },
    });
    // Keep a few extra sales for 30-day cart performance
    if (i === 6) {
      sales.push({
        id: uid("sale"),
        cartId: cartByName.get("עגלה 6"),
        date: addDays(base, -18),
        lines: [{ productId: byName.get("כוסות 12oz"), qty: 60 }],
        overrides: { revenue: 1500, cost: 420 },
      });
      sales.push({
        id: uid("sale"),
        cartId: cartByName.get("עגלה 7"),
        date: addDays(base, -11),
        lines: [{ productId: byName.get("מאפין שוקולד"), qty: 40 }],
        overrides: { revenue: 3200, cost: 1250 },
      });
    }
    // Reduce stock a bit so alerts appear
    if (i === 5) {
      const muffin = products.find((p) => p.name === "מאפין שוקולד");
      muffin.stock = 18;
    }
  }

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    carts,
    products,
    sales,
  };
}

function getStateOrInit() {
  const existing = loadState();
  if (existing) return existing;
  const state = demoState();
  saveState(state);
  return state;
}

function computeSaleTotals(state, sale) {
  if (sale.overrides && Number.isFinite(sale.overrides.revenue) && Number.isFinite(sale.overrides.cost)) {
    return { revenue: sale.overrides.revenue, cost: sale.overrides.cost };
  }

  let revenue = 0;
  let cost = 0;
  for (const line of sale.lines) {
    const p = state.products.find((x) => x.id === line.productId);
    if (!p) continue;
    const qty = safeNumber(line.qty, 0);
    revenue += qty * safeNumber(p.price, 0);
    cost += qty * safeNumber(p.cost, 0);
  }
  return { revenue, cost };
}

function withinDays(isoDate, daysBack) {
  const d = parseISO(isoDate);
  const now = parseISO(todayISO());
  const diffDays = Math.round((now - d) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= daysBack;
}

function groupSalesByDay(state, daysBack) {
  const days = [];
  for (let i = daysBack - 1; i >= 0; i--) days.push(addDays(todayISO(), -i));

  const revenueByDay = new Map(days.map((d) => [d, 0]));
  const costByDay = new Map(days.map((d) => [d, 0]));

  for (const s of state.sales) {
    if (!revenueByDay.has(s.date)) continue;
    const { revenue, cost } = computeSaleTotals(state, s);
    revenueByDay.set(s.date, revenueByDay.get(s.date) + revenue);
    costByDay.set(s.date, costByDay.get(s.date) + cost);
  }

  return {
    days,
    revenue: days.map((d) => revenueByDay.get(d)),
    cost: days.map((d) => costByDay.get(d)),
  };
}

function computeKPIs(state) {
  const today = todayISO();
  const last7 = groupSalesByDay(state, 7);
  const weeklyRevenue = last7.revenue.reduce((a, b) => a + b, 0);
  const weeklyCost = last7.cost.reduce((a, b) => a + b, 0);
  const weeklyProfit = weeklyRevenue - weeklyCost;

  const prev7Days = [];
  for (let i = 14; i >= 8; i--) prev7Days.push(addDays(today, -i));
  let prevRevenue = 0;
  for (const s of state.sales) {
    if (!prev7Days.includes(s.date)) continue;
    prevRevenue += computeSaleTotals(state, s).revenue;
  }

  const growth = prevRevenue > 0 ? (weeklyRevenue - prevRevenue) / prevRevenue : null;

  const todayRevenue = state.sales
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + computeSaleTotals(state, s).revenue, 0);
  const todayCount = state.sales.filter((s) => s.date === today).length;

  const margin = weeklyRevenue > 0 ? weeklyProfit / weeklyRevenue : 0;
  const activeCarts = state.carts.filter((c) => c.status === "active").length;

  return {
    weekRange: { from: last7.days[0], to: last7.days[last7.days.length - 1] },
    weeklyRevenue,
    weeklyCost,
    weeklyProfit,
    prevRevenue,
    growth,
    todayRevenue,
    todayCount,
    margin,
    activeCarts,
    totalCarts: state.carts.length,
    last7,
  };
}

function computeInventoryByCategory(state) {
  const map = new Map();
  for (const p of state.products) {
    const v = safeNumber(p.stock, 0);
    map.set(p.category, (map.get(p.category) ?? 0) + v);
  }
  const labels = [...map.keys()];
  const values = labels.map((k) => map.get(k));
  return { labels, values };
}

function computeTopCarts(state) {
  const revenueByCart = new Map(state.carts.map((c) => [c.id, 0]));
  for (const s of state.sales) {
    if (!withinDays(s.date, 30)) continue;
    const { revenue } = computeSaleTotals(state, s);
    revenueByCart.set(s.cartId, (revenueByCart.get(s.cartId) ?? 0) + revenue);
  }
  const rows = state.carts
    .map((c) => ({ name: c.name, revenue: revenueByCart.get(c.id) ?? 0 }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);
  return { labels: rows.map((r) => r.name), values: rows.map((r) => r.revenue) };
}

function computeAlerts(state) {
  const alerts = [];
  const now = parseISO(todayISO());

  for (const p of state.products) {
    const stock = safeNumber(p.stock, 0);
    const low = safeNumber(p.lowThreshold, 0);
    if (stock <= low) {
      alerts.push({
        id: uid("al"),
        type: stock <= low * 0.5 ? "bad" : "warn",
        title: `${p.name} במלאי נמוך (${fmtNum.format(stock)} ${p.unit})`,
        desc: `סף נמוך: ${fmtNum.format(low)} ${p.unit}`,
      });
    }
    if (p.expiryDate) {
      const exp = parseISO(p.expiryDate);
      const days = Math.round((exp - now) / (1000 * 60 * 60 * 24));
      if (days >= 0 && days <= 3) {
        alerts.push({
          id: uid("al"),
          type: days <= 1 ? "bad" : "warn",
          title: `${p.name} פג תוקף בעוד ${days} ימים`,
          desc: `תאריך תפוגה: ${p.expiryDate}`,
        });
      }
    }
  }

  // Stable order: bad first
  const weight = { bad: 0, warn: 1, good: 2 };
  alerts.sort((a, b) => (weight[a.type] ?? 9) - (weight[b.type] ?? 9));
  return alerts.slice(0, 12);
}

function $(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

let state = null;
let charts = { revenue: null, inventory: null, topCarts: null };

function showErrorBanner(message) {
  try {
    const banner = document.getElementById("errorBanner");
    const text = document.getElementById("errorBannerText");
    if (!banner || !text) return;
    text.textContent = String(message || "שגיאה לא ידועה");
    banner.hidden = false;
  } catch {
    // ignore
  }
}

function hideErrorBanner() {
  const banner = document.getElementById("errorBanner");
  if (banner) banner.hidden = true;
}

function setText(id, text) {
  $(id).textContent = text;
}

function renderKPIs() {
  const k = computeKPIs(state);

  setText("pillWeekRange", `${k.weekRange.from} ← ${k.weekRange.to}`);

  const growthStr =
    k.growth === null
      ? "—"
      : `${k.growth >= 0 ? "+" : ""}${fmtPct.format(k.growth)}`;
  setText("kpiGrowth", growthStr);
  setText(
    "kpiGrowthSub",
    k.growth === null ? "אין מספיק נתונים לשבוע קודם" : `לעומת שבוע קודם (${fmtILS.format(k.prevRevenue)})`
  );

  setText("kpiWeeklyRevenue", fmtILS.format(k.weeklyRevenue));
  setText("kpiWeeklyRevenueSub", `רווח: ${fmtILS.format(k.weeklyProfit)} · עלות: ${fmtILS.format(k.weeklyCost)}`);

  setText("kpiActiveCarts", String(k.activeCarts));
  setText("kpiTotalCarts", String(k.totalCarts));

  setText("kpiTodaySales", fmtILS.format(k.todayRevenue));
  setText("kpiTodaySalesSub", `${k.todayCount} מכירות היום`);

  setText("kpiMargin", fmtPct.format(k.margin));
  setText("kpiMarginSub", `על בסיס 7 ימים · ${fmtILS.format(k.weeklyProfit)} רווח`);
}

function chartColors() {
  return {
    revenue: "rgba(109,131,255,.95)",
    revenueFill: "rgba(109,131,255,.16)",
    cost: "rgba(255,92,122,.92)",
    costFill: "rgba(255,92,122,.12)",
    grid: "rgba(255,255,255,.08)",
    ticks: "rgba(232,238,252,.70)",
  };
}

function renderCharts() {
  if (typeof Chart === "undefined") {
    // If the CDN is blocked/offline, keep the app usable without charts.
    showErrorBanner(
      "Chart.js לא נטען (כנראה אין אינטרנט/חסימת CDN). הדשבורד עובד בלי גרפים.\nכדי להחזיר גרפים: פתח עם אינטרנט פעיל, או נפרוס את זה ל־Vercel."
    );
    return;
  }

  const k = computeKPIs(state);
  const inv = computeInventoryByCategory(state);
  const top = computeTopCarts(state);
  const c = chartColors();

  // Revenue chart
  const ctx1 = $("chartRevenue");
  charts.revenue?.destroy?.();
  charts.revenue = new Chart(ctx1, {
    type: "line",
    data: {
      labels: k.last7.days.map((d) => d.slice(5)),
      datasets: [
        {
          label: "הכנסות",
          data: k.last7.revenue,
          borderColor: c.revenue,
          backgroundColor: c.revenueFill,
          fill: true,
          tension: 0.35,
          pointRadius: 2,
        },
        {
          label: "עלויות",
          data: k.last7.cost,
          borderColor: c.cost,
          backgroundColor: c.costFill,
          fill: true,
          tension: 0.35,
          pointRadius: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: c.ticks } } },
      scales: {
        x: { grid: { color: c.grid }, ticks: { color: c.ticks } },
        y: {
          grid: { color: c.grid },
          ticks: { color: c.ticks, callback: (v) => fmtILS.format(v) },
        },
      },
    },
  });

  // Inventory chart
  const ctx2 = $("chartInventory");
  charts.inventory?.destroy?.();
  charts.inventory = new Chart(ctx2, {
    type: "doughnut",
    data: {
      labels: inv.labels,
      datasets: [
        {
          data: inv.values,
          backgroundColor: [
            "rgba(109,131,255,.78)",
            "rgba(53,211,154,.75)",
            "rgba(255,209,102,.75)",
            "rgba(140,91,255,.72)",
            "rgba(255,92,122,.72)",
            "rgba(255,255,255,.20)",
          ],
          borderColor: "rgba(255,255,255,.06)",
          borderWidth: 1,
        },
      ],
    },
    options: {
      plugins: { legend: { position: "bottom", labels: { color: c.ticks } } },
    },
  });

  // Top carts chart
  const ctx3 = $("chartTopCarts");
  charts.topCarts?.destroy?.();
  charts.topCarts = new Chart(ctx3, {
    type: "bar",
    data: {
      labels: top.labels,
      datasets: [
        {
          label: "הכנסה (30 ימים)",
          data: top.values,
          borderColor: "rgba(53,211,154,.80)",
          backgroundColor: "rgba(53,211,154,.22)",
          borderWidth: 1,
          borderRadius: 10,
        },
      ],
    },
    options: {
      plugins: { legend: { labels: { color: c.ticks } } },
      scales: {
        x: { grid: { color: c.grid }, ticks: { color: c.ticks } },
        y: { grid: { color: c.grid }, ticks: { color: c.ticks, callback: (v) => fmtILS.format(v) } },
      },
    },
  });
}

function renderAlerts() {
  const alerts = computeAlerts(state);
  setText("alertsCount", String(alerts.length));
  const list = $("alertsList");
  list.innerHTML = "";
  if (alerts.length === 0) {
    const div = document.createElement("div");
    div.className = "alert";
    div.innerHTML = `
      <div class="meta">
        <div class="title">אין התראות כרגע</div>
        <div class="desc">כשתהיה ירידה במלאי או תפוגה קרובה, תופיע כאן התראה.</div>
      </div>
      <span class="badge good">טוב</span>
    `;
    list.appendChild(div);
    return;
  }

  for (const a of alerts) {
    const div = document.createElement("div");
    div.className = "alert";
    div.innerHTML = `
      <div class="meta">
        <div class="title">${escapeHtml(a.title)}</div>
        <div class="desc">${escapeHtml(a.desc)}</div>
      </div>
      <span class="badge ${a.type}">${a.type === "bad" ? "דחוף" : "אזהרה"}</span>
    `;
    list.appendChild(div);
  }
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderProductsTable() {
  const tbody = $("productsTable").querySelector("tbody");
  tbody.innerHTML = "";

  const sorted = [...state.products].sort((a, b) => a.category.localeCompare(b.category, "he") || a.name.localeCompare(b.name, "he"));
  for (const p of sorted) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(p.name)}</td>
      <td>${escapeHtml(p.category)}</td>
      <td>${escapeHtml(p.unit)}</td>
      <td>${fmtILS.format(safeNumber(p.cost, 0))}</td>
      <td>${fmtILS.format(safeNumber(p.price, 0))}</td>
      <td>${fmtNum.format(safeNumber(p.stock, 0))}</td>
      <td>${fmtNum.format(safeNumber(p.lowThreshold, 0))}</td>
      <td>${p.expiryDate ? escapeHtml(p.expiryDate) : "—"}</td>
      <td class="td-actions">
        <button class="link-btn" data-action="edit" data-id="${p.id}" type="button">ערוך</button>
        <button class="link-btn danger" data-action="delete" data-id="${p.id}" type="button">מחק</button>
      </td>
    `;
    tbody.appendChild(tr);
  }

  tbody.onclick = (e) => {
    const btn = e.target?.closest?.("button[data-action]");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");
    if (action === "delete") {
      deleteProduct(id);
    } else if (action === "edit") {
      openEditProduct(id);
    }
  };
}

function deleteProduct(id) {
  const used = state.sales.some((s) => s.lines.some((l) => l.productId === id));
  if (used) {
    alert("לא ניתן למחוק מוצר שכבר מופיע במכירות. אפשר לאפס לדמו או להשאיר אותו.");
    return;
  }
  state.products = state.products.filter((p) => p.id !== id);
  saveState(state);
  refreshUI();
}

function openEditProduct(id) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  $("productName").value = p.name;
  $("productCategory").value = p.category;
  $("productUnit").value = p.unit;
  $("productCost").value = String(p.cost ?? 0);
  $("productPrice").value = String(p.price ?? 0);
  $("productStock").value = String(p.stock ?? 0);
  $("productLowThreshold").value = String(p.lowThreshold ?? 0);
  $("productExpiry").value = p.expiryDate ?? "";
  $("formProduct").dataset.editId = id;
  $("modalProduct").showModal();
}

function resetProductForm() {
  $("productName").value = "";
  $("productCategory").value = "מוצרי חלב";
  $("productUnit").value = "יח׳";
  $("productCost").value = "0";
  $("productPrice").value = "0";
  $("productStock").value = "0";
  $("productLowThreshold").value = "10";
  $("productExpiry").value = "";
  delete $("formProduct").dataset.editId;
}

function refreshUI() {
  renderKPIs();
  renderCharts();
  renderAlerts();
  renderProductsTable();
  refreshSaleSelectors();
}

function refreshSaleSelectors() {
  // carts selector
  const cartSel = $("saleCartId");
  cartSel.innerHTML = "";
  for (const c of state.carts) {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = `${c.name}${c.status === "inactive" ? " (לא פעילה)" : ""}`;
    cartSel.appendChild(opt);
  }

  // product selectors for each line
  const lines = $("saleItems").querySelectorAll("select.sale-product");
  for (const sel of lines) {
    const current = sel.value;
    sel.innerHTML = "";
    for (const p of state.products) {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.name} · ${fmtILS.format(safeNumber(p.price, 0))}`;
      sel.appendChild(opt);
    }
    if (current) sel.value = current;
  }
}

function addSaleLine(prefill = null) {
  const tpl = $("tplSaleLine");
  const node = tpl.content.cloneNode(true);
  const line = node.querySelector(".sale-line");
  const sel = node.querySelector("select.sale-product");
  const qty = node.querySelector("input.sale-qty");
  const remove = node.querySelector("button.sale-remove");

  for (const p of state.products) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.name} · ${fmtILS.format(safeNumber(p.price, 0))}`;
    sel.appendChild(opt);
  }
  if (prefill?.productId) sel.value = prefill.productId;
  if (prefill?.qty) qty.value = String(prefill.qty);

  remove.onclick = () => line.remove();

  $("saleItems").appendChild(node);
}

function openSaleModal() {
  $("saleDate").value = todayISO();
  $("saleItems").innerHTML = "";
  if (state.products.length === 0) {
    alert("אין מוצרים עדיין. קודם הוסף מוצר.");
    return;
  }
  addSaleLine({ productId: state.products[0].id, qty: 1 });
  refreshSaleSelectors();
  $("modalSale").showModal();
}

function collectSaleForm() {
  const cartId = $("saleCartId").value;
  const date = $("saleDate").value;
  const lines = [];
  const nodes = $("saleItems").querySelectorAll(".sale-line");
  for (const n of nodes) {
    const productId = n.querySelector("select.sale-product").value;
    const qty = safeNumber(n.querySelector("input.sale-qty").value, 0);
    if (!productId || qty <= 0) continue;
    lines.push({ productId, qty });
  }
  if (!cartId) throw new Error("חסר cart");
  if (!date) throw new Error("חסר תאריך");
  if (lines.length === 0) throw new Error("חסרים פריטים");
  return { cartId, date, lines };
}

function applySaleToInventory(sale) {
  for (const l of sale.lines) {
    const p = state.products.find((x) => x.id === l.productId);
    if (!p) continue;
    p.stock = clamp(safeNumber(p.stock, 0) - safeNumber(l.qty, 0), 0, Number.MAX_SAFE_INTEGER);
  }
}

function submitSale() {
  try {
    const sale = collectSaleForm();
    const totals = computeSaleTotals(state, sale);
    if (totals.revenue <= 0) {
      const ok = confirm("למכירה הזו אין הכנסה (מחירים 0?). לשמור בכל זאת?");
      if (!ok) return;
    }
    const newSale = { id: uid("sale"), ...sale };
    applySaleToInventory(newSale);
    state.sales.push(newSale);
    saveState(state);
    $("modalSale").close();
    refreshUI();
  } catch (e) {
    alert(e?.message || "שגיאה בשמירה");
  }
}

function submitProduct() {
  const name = $("productName").value.trim();
  if (!name) {
    alert("חסר שם מוצר");
    return;
  }
  const category = $("productCategory").value;
  const unit = $("productUnit").value;
  const cost = safeNumber($("productCost").value, 0);
  const price = safeNumber($("productPrice").value, 0);
  const stock = safeNumber($("productStock").value, 0);
  const lowThreshold = safeNumber($("productLowThreshold").value, 0);
  const expiryDate = $("productExpiry").value || null;

  const editId = $("formProduct").dataset.editId;
  if (editId) {
    const p = state.products.find((x) => x.id === editId);
    if (!p) return;
    p.name = name;
    p.category = category;
    p.unit = unit;
    p.cost = cost;
    p.price = price;
    p.stock = stock;
    p.lowThreshold = lowThreshold;
    p.expiryDate = expiryDate;
  } else {
    if (state.products.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      alert("כבר קיים מוצר עם השם הזה.");
      return;
    }
    state.products.push({
      id: uid("prd"),
      name,
      category,
      unit,
      cost,
      price,
      stock,
      lowThreshold,
      expiryDate,
    });
  }

  saveState(state);
  $("modalProduct").close();
  resetProductForm();
  refreshUI();
}

function submitCart() {
  const name = $("cartName").value.trim();
  if (!name) {
    alert("חסר שם עגלה");
    return;
  }
  const status = $("cartStatus").value;
  const region = $("cartRegion").value.trim();
  if (state.carts.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    alert("כבר קיימת עגלה בשם הזה.");
    return;
  }
  state.carts.push({ id: uid("cart"), name, status, region });
  saveState(state);
  $("modalCart").close();
  $("cartName").value = "";
  $("cartStatus").value = "active";
  $("cartRegion").value = "";
  refreshUI();
}

function wireUI() {
  $("btnResetDemo").onclick = () => {
    const ok = confirm("לאפס לדאטה דמו? זה ידרוס את כל הנתונים המקומיים.");
    if (!ok) return;
    state = demoState();
    saveState(state);
    refreshUI();
  };

  $("btnAddSale").onclick = () => openSaleModal();
  $("btnAddProduct").onclick = () => {
    resetProductForm();
    $("modalProduct").showModal();
  };
  $("btnAddCart").onclick = () => $("modalCart").showModal();

  $("btnAddSaleLine").onclick = () => addSaleLine({ productId: state.products[0]?.id, qty: 1 });
  $("btnSubmitSale").onclick = () => submitSale();
  $("btnSubmitProduct").onclick = () => submitProduct();
  $("btnSubmitCart").onclick = () => submitCart();

  $("modalProduct").addEventListener("close", () => resetProductForm());

  const dismiss = document.getElementById("btnDismissError");
  if (dismiss) dismiss.onclick = () => hideErrorBanner();
}

function main() {
  window.addEventListener("error", (e) => {
    const msg = e?.error?.stack || e?.message || "שגיאת JavaScript";
    showErrorBanner(msg);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const msg = e?.reason?.stack || e?.reason?.message || String(e?.reason || "Promise rejection");
    showErrorBanner(msg);
  });

  if (!storage.enabled) {
    showErrorBanner(
      "localStorage לא זמין בדפדפן/במצב פתיחה הזה.\nהדשבורד עדיין יעבוד, אבל הנתונים לא ישמרו אחרי רענון."
    );
  }

  state = getStateOrInit();
  wireUI();
  refreshUI();
}

main();


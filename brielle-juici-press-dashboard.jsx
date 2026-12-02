import { useState, useEffect } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Trash2 } from "lucide-react";

const FLAVORS = [
  { name: "Golden Passion", tier: "standard" },
  { name: "Cool Tropics", tier: "standard" },
  { name: "Crimson Gold", tier: "standard" },
  { name: "Ginger Zing", tier: "standard" },
  { name: "Tropic Mist", tier: "premium" },
  { name: "Sweet Melon", tier: "standard" },
];

const SIZES = [250, 350, 500];
const CHANNELS = ["Wholesale", "Events", "Direct", "White-label"];
const EXPENSE_CATEGORIES = [
  "Produce & ingredients",
  "Packaging & bottles",
  "Transport & delivery",
  "Event & vending costs",
  "Marketing",
  "Equipment & maintenance",
  "Staff & labour",
  "Other",
];

const PRICING = {
  standard: {
    250: [[1, 49, 20], [50, 199, 18], [200, 500, 16], [501, Infinity, 13]],
    350: [[1, 49, 25], [50, 199, 23], [200, 500, 21], [501, Infinity, 18]],
    500: [[1, 49, 30], [50, 199, 28], [200, 500, 26], [501, Infinity, 25]],
  },
  premium: {
    250: [[1, 49, 25], [50, Infinity, 20]],
    350: [[1, 49, 30], [50, Infinity, 25]],
    500: [[1, 49, 40], [50, Infinity, 35]],
  },
};

const RANGE_LABELS = { all: "All time", week: "This week", month: "This month", quarter: "This quarter", year: "This year" };
const TABS = [
  { key: "overview", label: "Overview" },
  { key: "sales", label: "Sales" },
  { key: "expenses", label: "Expenses" },
];

function getSuggestedPrice(flavorName, size, qty) {
  const flavor = FLAVORS.find((f) => f.name === flavorName);
  if (!flavor) return "";
  const tiers = PRICING[flavor.tier] && PRICING[flavor.tier][size];
  if (!tiers) return "";
  const q = Number(qty) || 1;
  const tier = tiers.find(([min, max]) => q >= min && q <= max);
  return tier ? tier[2] : "";
}

function formatGHS(amount) {
  const n = Number(amount) || 0;
  const fixed = n.toFixed(2);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return "GH\u20B5" + parts[0] + "." + parts[1];
}

function formatGHSShort(n) {
  if (n >= 1000) return "GH\u20B5" + (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return "GH\u20B5" + Math.round(n);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateShort(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function getRangeStart(rangeKey) {
  const now = new Date();
  const start = new Date(now);
  if (rangeKey === "week") {
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(now.getDate() - diff);
  } else if (rangeKey === "month") {
    start.setDate(1);
  } else if (rangeKey === "quarter") {
    const q = Math.floor(now.getMonth() / 3);
    start.setMonth(q * 3, 1);
  } else if (rangeKey === "year") {
    start.setMonth(0, 1);
  } else {
    return null;
  }
  start.setHours(0, 0, 0, 0);
  return start;
}

function getBucketGranularity(rangeKey) {
  return rangeKey === "week" || rangeKey === "month" ? "day" : "month";
}

function bucketKey(dateStr, granularity) {
  return granularity === "day" ? dateStr : dateStr.slice(0, 7);
}

function bucketLabel(key, granularity) {
  if (granularity === "day") {
    const d = new Date(key + "T00:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  const bits = key.split("-");
  const d = new Date(Number(bits[0]), Number(bits[1]) - 1, 1);
  return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

function buildTrendData(sales, expenses, granularity) {
  const map = {};
  sales.forEach((s) => {
    const k = bucketKey(s.date, granularity);
    if (!map[k]) map[k] = { key: k, revenue: 0, expenses: 0 };
    map[k].revenue += Number(s.total) || 0;
  });
  expenses.forEach((e) => {
    const k = bucketKey(e.date, granularity);
    if (!map[k]) map[k] = { key: k, revenue: 0, expenses: 0 };
    map[k].expenses += Number(e.amount) || 0;
  });
  return Object.values(map)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((d) => Object.assign({}, d, { label: bucketLabel(d.key, granularity) }));
}

function buildBreakdown(items, keyFn, valueFn) {
  const map = {};
  items.forEach((item) => {
    const k = keyFn(item);
    map[k] = (map[k] || 0) + valueFn(item);
  });
  return Object.entries(map)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

const inputClass =
  "w-full border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 bg-white";

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-sm text-neutral-600 mb-1">{label}</span>
      {children}
    </label>
  );
}

function KPICard({ label, value, negative }) {
  return (
    <div className="bg-white p-5 md:p-6">
      <div className="text-sm text-neutral-500 mb-2">{label}</div>
      <div className={"font-display text-3xl md:text-4xl " + (negative ? "text-red-800" : "text-neutral-900")}>{value}</div>
    </div>
  );
}

function EmptyState({ text }) {
  return <p className="text-sm text-neutral-400 py-8 border border-dashed border-neutral-200 text-center">{text}</p>;
}

function RankedBarList({ data, formatValue }) {
  if (data.length === 0) {
    return <p className="text-sm text-neutral-400 py-4">Nothing to show for this period.</p>;
  }
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-neutral-800">{d.label}</span>
            <span className="tabular-nums font-medium text-neutral-900">{formatValue(d.value)}</span>
          </div>
          <div className="h-2 bg-neutral-100">
            <div className="h-2 bg-neutral-900" style={{ width: (d.value / max) * 100 + "%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-neutral-900 px-3 py-2 text-xs">
      <div className="font-medium mb-1">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex justify-between gap-4">
          <span>{p.name}</span>
          <span className="tabular-nums">{formatGHS(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export default function BrielleDashboard() {
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [dateRange, setDateRange] = useState("month");

  const [saleForm, setSaleForm] = useState({
    date: todayISO(),
    flavor: FLAVORS[0].name,
    size: 250,
    quantity: 1,
    unitPrice: getSuggestedPrice(FLAVORS[0].name, 250, 1),
    channel: CHANNELS[0],
    buyer: "",
  });

  const [expenseForm, setExpenseForm] = useState({
    date: todayISO(),
    category: EXPENSE_CATEGORIES[0],
    description: "",
    amount: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const s = await window.storage.get("brielle:sales", false);
        if (s && s.value) setSales(JSON.parse(s.value));
      } catch {
        // no records saved yet
      }
      try {
        const e = await window.storage.get("brielle:expenses", false);
        if (e && e.value) setExpenses(JSON.parse(e.value));
      } catch {
        // no records saved yet
      }
      setLoading(false);
    })();
  }, []);

  async function persistSales(list) {
    try {
      await window.storage.set("brielle:sales", JSON.stringify(list), false);
    } catch {
      console.error("Failed to save sales", err);
    }
  }

  async function persistExpenses(list) {
    try {
      await window.storage.set("brielle:expenses", JSON.stringify(list), false);
    } catch {
      console.error("Failed to save expenses", err);
    }
  }

  function updateSaleField(field, value) {
    setSaleForm((prev) => {
      const next = Object.assign({}, prev);
      next[field] = value;
      if (field === "flavor" || field === "size" || field === "quantity") {
        const suggested = getSuggestedPrice(next.flavor, Number(next.size), Number(next.quantity));
        if (suggested !== "") next.unitPrice = suggested;
      }
      return next;
    });
  }

  function handleAddSale(e) {
    e.preventDefault();
    const qty = Number(saleForm.quantity) || 0;
    const price = Number(saleForm.unitPrice) || 0;
    if (qty <= 0 || price <= 0) return;
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      date: saleForm.date,
      flavor: saleForm.flavor,
      size: Number(saleForm.size),
      quantity: qty,
      unitPrice: price,
      total: qty * price,
      channel: saleForm.channel,
      buyer: saleForm.buyer.trim(),
    };
    const next = [entry, ...sales];
    setSales(next);
    persistSales(next);
    setSaleForm({
      date: todayISO(),
      flavor: FLAVORS[0].name,
      size: 250,
      quantity: 1,
      unitPrice: getSuggestedPrice(FLAVORS[0].name, 250, 1),
      channel: CHANNELS[0],
      buyer: "",
    });
  }

  function handleAddExpense(e) {
    e.preventDefault();
    const amount = Number(expenseForm.amount) || 0;
    if (amount <= 0) return;
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      date: expenseForm.date,
      category: expenseForm.category,
      description: expenseForm.description.trim(),
      amount: amount,
    };
    const next = [entry, ...expenses];
    setExpenses(next);
    persistExpenses(next);
    setExpenseForm({ date: todayISO(), category: EXPENSE_CATEGORIES[0], description: "", amount: "" });
  }

  function handleDeleteSale(id) {
    const next = sales.filter((s) => s.id !== id);
    setSales(next);
    persistSales(next);
  }

  function handleDeleteExpense(id) {
    const next = expenses.filter((e) => e.id !== id);
    setExpenses(next);
    persistExpenses(next);
  }

  async function handleClearAll() {
    if (!window.confirm("Delete all sales and expense records? This can't be undone.")) return;
    setSales([]);
    setExpenses([]);
    await persistSales([]);
    await persistExpenses([]);
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-neutral-400 text-sm">Loading…</div>;
  }

  const rangeStart = getRangeStart(dateRange);
  const rangeStartStr = rangeStart ? rangeStart.toISOString().slice(0, 10) : null;
  const filteredSales = rangeStartStr ? sales.filter((s) => s.date >= rangeStartStr) : sales;
  const filteredExpenses = rangeStartStr ? expenses.filter((e) => e.date >= rangeStartStr) : expenses;

  const sortedSales = [...sales].sort((a, b) => b.date.localeCompare(a.date));
  const sortedExpenses = [...expenses].sort((a, b) => b.date.localeCompare(a.date));

  const totalRevenue = filteredSales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const netProfit = totalRevenue - totalExpenses;
  const marginDisplay = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) + "%" : "—";
  const totalBottles = filteredSales.reduce((sum, s) => sum + (Number(s.quantity) || 0), 0);

  const granularity = getBucketGranularity(dateRange);
  const trendData = buildTrendData(filteredSales, filteredExpenses, granularity);
  const flavorBreakdown = buildBreakdown(
    filteredSales,
    (s) => s.flavor,
    (s) => Number(s.total) || 0
  );
  const channelBreakdown = buildBreakdown(
    filteredSales,
    (s) => s.channel,
    (s) => Number(s.total) || 0
  );
  const categoryBreakdown = buildBreakdown(
    filteredExpenses,
    (e) => e.category,
    (e) => Number(e.amount) || 0
  );

  const hasAnyData = sales.length > 0 || expenses.length > 0;

  return (
    <div className="min-h-screen bg-white text-neutral-900" style={{ fontFamily: "'Archivo', sans-serif" }}>
      <style>{"@import url('https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;700;800&family=Archivo:wght@400;500;600;700&display=swap'); .font-display { font-family: 'Big Shoulders Display', sans-serif; }"}</style>

      <header className="bg-neutral-900 text-white px-6 md:px-10 py-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="font-display text-3xl md:text-4xl tracking-tight uppercase">Brielle Juici Press</div>
          <div className="text-neutral-400 text-sm mt-1">Sales and expenses ledger</div>
        </div>
        <select
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value)}
          className="bg-transparent border border-neutral-600 text-white text-sm px-3 py-2 focus:outline-none focus:border-white"
        >
          <option value="all">All time</option>
          <option value="week">This week</option>
          <option value="month">This month</option>
          <option value="quarter">This quarter</option>
          <option value="year">This year</option>
        </select>
      </header>

      <nav className="border-b border-neutral-200 px-6 md:px-10 flex gap-6">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={
              "py-3 text-sm border-b-2 -mb-px transition-colors " +
              (activeTab === tab.key
                ? "border-neutral-900 text-neutral-900 font-medium"
                : "border-transparent text-neutral-400 hover:text-neutral-700")
            }
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="px-6 md:px-10 py-8 max-w-6xl mx-auto">
        {activeTab === "overview" &&
          (!hasAnyData ? (
            <div className="py-20 text-center">
              <p className="font-display text-3xl mb-2">No records yet</p>
              <p className="text-neutral-500 text-sm">Log your first sale or expense to see your numbers here.</p>
            </div>
          ) : (
            <div className="space-y-10">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-neutral-200 border border-neutral-200">
                <KPICard label="Revenue" value={formatGHS(totalRevenue)} />
                <KPICard label="Expenses" value={formatGHS(totalExpenses)} />
                <KPICard label="Net profit" value={formatGHS(netProfit)} negative={netProfit < 0} />
                <KPICard label="Margin" value={marginDisplay} negative={netProfit < 0} />
              </div>

              <section>
                <h2 className="font-display text-2xl mb-1">Revenue vs. expenses</h2>
                <p className="text-sm text-neutral-500 mb-4">{RANGE_LABELS[dateRange]}</p>
                <div className="flex gap-4 mb-3 text-xs text-neutral-600">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 bg-neutral-900" /> Revenue
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 border border-neutral-900" /> Expenses
                  </span>
                </div>
                {trendData.length === 0 ? (
                  <EmptyState text="No sales or expenses logged for this period yet." />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="#E4E4E4" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#6E6E6E" }} axisLine={{ stroke: "#E4E4E4" }} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: "#6E6E6E" }} axisLine={false} tickLine={false} width={60} tickFormatter={formatGHSShort} />
                      <Tooltip content={<CustomTooltip />} cursor={{ fill: "#F5F5F5" }} />
                      <Bar dataKey="revenue" name="Revenue" fill="#171717" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#FFFFFF" stroke="#171717" strokeWidth={1.5} radius={[0, 0, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <section>
                  <h2 className="font-display text-2xl mb-1">Revenue by flavor</h2>
                  <p className="text-sm text-neutral-500 mb-4">
                    {totalBottles.toLocaleString()} bottles across {flavorBreakdown.length} flavor{flavorBreakdown.length === 1 ? "" : "s"}
                  </p>
                  <RankedBarList data={flavorBreakdown} formatValue={formatGHS} />
                </section>
                <section>
                  <h2 className="font-display text-2xl mb-4">Revenue by channel</h2>
                  <RankedBarList data={channelBreakdown} formatValue={formatGHS} />
                </section>
              </div>

              <section>
                <h2 className="font-display text-2xl mb-4">Expenses by category</h2>
                <RankedBarList data={categoryBreakdown} formatValue={formatGHS} />
              </section>
            </div>
          ))}

        {activeTab === "sales" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            <section className="md:col-span-1">
              <h2 className="font-display text-2xl mb-4">Log a sale</h2>
              <form onSubmit={handleAddSale} className="space-y-4">
                <Field label="Date">
                  <input type="date" value={saleForm.date} onChange={(e) => updateSaleField("date", e.target.value)} className={inputClass} required />
                </Field>
                <Field label="Flavor">
                  <select value={saleForm.flavor} onChange={(e) => updateSaleField("flavor", e.target.value)} className={inputClass}>
                    {FLAVORS.map((f) => (
                      <option key={f.name} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Size">
                  <select value={saleForm.size} onChange={(e) => updateSaleField("size", Number(e.target.value))} className={inputClass}>
                    {SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s} ml
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Quantity">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={saleForm.quantity}
                      onChange={(e) => updateSaleField("quantity", e.target.value)}
                      className={inputClass}
                      required
                    />
                  </Field>
                  <Field label="Unit price (GH₵)">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={saleForm.unitPrice}
                      onChange={(e) => setSaleForm((f) => Object.assign({}, f, { unitPrice: e.target.value }))}
                      className={inputClass}
                      required
                    />
                  </Field>
                </div>
                <p className="text-xs text-neutral-400 -mt-2">
                  Catalog price for this quantity: {formatGHS(getSuggestedPrice(saleForm.flavor, Number(saleForm.size), Number(saleForm.quantity)) || 0)}
                </p>
                <Field label="Channel">
                  <select value={saleForm.channel} onChange={(e) => updateSaleField("channel", e.target.value)} className={inputClass}>
                    {CHANNELS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Buyer / client (optional)">
                  <input
                    type="text"
                    placeholder="e.g. Max Mart Accra"
                    value={saleForm.buyer}
                    onChange={(e) => setSaleForm((f) => Object.assign({}, f, { buyer: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <div className="flex items-baseline justify-between pt-3 border-t border-neutral-200">
                  <span className="text-sm text-neutral-500">Total</span>
                  <span className="font-display text-2xl tabular-nums">
                    {formatGHS((Number(saleForm.quantity) || 0) * (Number(saleForm.unitPrice) || 0))}
                  </span>
                </div>
                <button type="submit" className="w-full bg-neutral-900 text-white py-3 text-sm font-medium hover:bg-neutral-700 transition-colors">
                  Add sale
                </button>
              </form>
            </section>

            <section className="md:col-span-2">
              <h2 className="font-display text-2xl mb-4">
                All sales <span className="text-neutral-400 text-base">({sortedSales.length})</span>
              </h2>
              {sortedSales.length === 0 ? (
                <EmptyState text="No sales logged yet. Add your first sale to start tracking revenue." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-neutral-900 text-left text-neutral-500">
                        <th className="py-2 pr-3 font-normal">Date</th>
                        <th className="py-2 pr-3 font-normal">Flavor</th>
                        <th className="py-2 pr-3 font-normal">Size</th>
                        <th className="py-2 pr-3 font-normal">Channel</th>
                        <th className="py-2 pr-3 font-normal">Buyer</th>
                        <th className="py-2 pr-3 font-normal text-right">Qty</th>
                        <th className="py-2 pr-3 font-normal text-right">Total</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedSales.map((s) => (
                        <tr key={s.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                          <td className="py-2 pr-3 whitespace-nowrap">{formatDateShort(s.date)}</td>
                          <td className="py-2 pr-3">{s.flavor}</td>
                          <td className="py-2 pr-3 whitespace-nowrap">{s.size}ml</td>
                          <td className="py-2 pr-3">{s.channel}</td>
                          <td className="py-2 pr-3 text-neutral-500">{s.buyer || "—"}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{s.quantity}</td>
                          <td className="py-2 pr-3 text-right tabular-nums font-medium">{formatGHS(s.total)}</td>
                          <td className="py-2 text-right">
                            <button onClick={() => handleDeleteSale(s.id)} aria-label="Delete sale" className="text-neutral-300 hover:text-red-800 transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "expenses" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            <section className="md:col-span-1">
              <h2 className="font-display text-2xl mb-4">Log an expense</h2>
              <form onSubmit={handleAddExpense} className="space-y-4">
                <Field label="Date">
                  <input
                    type="date"
                    value={expenseForm.date}
                    onChange={(e) => setExpenseForm((f) => Object.assign({}, f, { date: e.target.value }))}
                    className={inputClass}
                    required
                  />
                </Field>
                <Field label="Category">
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm((f) => Object.assign({}, f, { category: e.target.value }))}
                    className={inputClass}
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Description (optional)">
                  <input
                    type="text"
                    placeholder="e.g. Pineapples, 40kg"
                    value={expenseForm.description}
                    onChange={(e) => setExpenseForm((f) => Object.assign({}, f, { description: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Amount (GH₵)">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm((f) => Object.assign({}, f, { amount: e.target.value }))}
                    className={inputClass}
                    required
                  />
                </Field>
                <button type="submit" className="w-full bg-neutral-900 text-white py-3 text-sm font-medium hover:bg-neutral-700 transition-colors">
                  Add expense
                </button>
              </form>
            </section>

            <section className="md:col-span-2">
              <h2 className="font-display text-2xl mb-4">
                All expenses <span className="text-neutral-400 text-base">({sortedExpenses.length})</span>
              </h2>
              {sortedExpenses.length === 0 ? (
                <EmptyState text="No expenses logged yet. Add your first expense to start tracking costs." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-neutral-900 text-left text-neutral-500">
                        <th className="py-2 pr-3 font-normal">Date</th>
                        <th className="py-2 pr-3 font-normal">Category</th>
                        <th className="py-2 pr-3 font-normal">Description</th>
                        <th className="py-2 pr-3 font-normal text-right">Amount</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedExpenses.map((ex) => (
                        <tr key={ex.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                          <td className="py-2 pr-3 whitespace-nowrap">{formatDateShort(ex.date)}</td>
                          <td className="py-2 pr-3">{ex.category}</td>
                          <td className="py-2 pr-3 text-neutral-500">{ex.description || "—"}</td>
                          <td className="py-2 pr-3 text-right tabular-nums font-medium">{formatGHS(ex.amount)}</td>
                          <td className="py-2 text-right">
                            <button
                              onClick={() => handleDeleteExpense(ex.id)}
                              aria-label="Delete expense"
                              className="text-neutral-300 hover:text-red-800 transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="px-6 md:px-10 py-8 text-center">
        <button onClick={handleClearAll} className="text-xs text-neutral-300 hover:text-red-800 transition-colors">
          Clear all data
        </button>
      </footer>
    </div>
  );
}

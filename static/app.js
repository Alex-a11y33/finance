const API = "/api";
let chart = null;
let lastItems = [];
let currentSummary = null;

const $ = (sel) => document.querySelector(sel);
const fmt = (n) =>
  n.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

function getFilterParams() {
  const fd = new FormData($("#filter-form"));
  const p = new URLSearchParams();
  for (const [k, v] of fd) if (v) p.set(k, v);
  return p;
}

async function loadTransactions() {
  const res = await fetch(`${API}/transactions?${getFilterParams()}`);
  lastItems = await res.json();
  renderTable(lastItems);
}

async function loadSummary() {
  const res = await fetch(`${API}/reports/summary?${getFilterParams()}`);
  currentSummary = await res.json();

  $("#total-income").textContent = fmt(currentSummary.income) + " ₽";
  $("#total-expense").textContent = fmt(currentSummary.expense) + " ₽";
  const bal = $("#total-balance");
  bal.textContent = fmt(currentSummary.balance) + " ₽";
  bal.className = currentSummary.balance >= 0 ? "pos" : "neg";

  updateChart();
}

async function refreshAll() {
  await Promise.all([loadTransactions(), loadSummary()]);
}

function renderTable(items) {
  const tbody = $("#transactions-table tbody");
  if (!items.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty">Нет операций</td></tr>`;
    return;
  }
  tbody.innerHTML = items
    .map(
      (t) => `
      <tr>
        <td>${t.date}</td>
        <td class="${t.type}">${t.type === "income" ? "Доход" : "Расход"}</td>
        <td>${escapeHtml(t.category)}</td>
        <td class="amount ${t.type}">
          ${t.type === "income" ? "+" : "−"}${fmt(t.amount)}
        </td>
        <td>${escapeHtml(t.comment || "")}</td>
        <td>
          <button data-edit="${t.id}" title="Редактировать">✏️</button>
          <button data-del="${t.id}" title="Удалить">🗑️</button>
        </td>
      </tr>`
    )
    .join("");
}

function palette(n) {
  const base = [200, 340, 30, 120, 270, 60, 180, 300, 0, 90];
  return Array.from(
    { length: n },
    (_, i) => `hsl(${base[i % base.length]}, 70%, 55%)`
  );
}

function updateChart() {
  if (!currentSummary) return;
  const type = $("#chart-type").value;
  const data = type === "income" ? currentSummary.income_by_category : currentSummary.expense_by_category;
  renderChart(data, type === "income");
}

function renderChart(data, isIncome = false) {
  const ctx = $("#chart");
  if (chart) chart.destroy();
  if (!data.length) {
    ctx.getContext("2d").clearRect(0, 0, ctx.width, ctx.height);
    return;
  }

  const bgColors = isIncome
    ? Array(data.length).fill("#16a34a")
    : palette(data.length);

  chart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: data.map((d) => d.category),
      datasets: [{ data: data.map((d) => d.total), backgroundColor: bgColors }],
    },
    options: {
      plugins: { legend: { position: "bottom" } },
      maintainAspectRatio: false,
    },
  });
}

const form = $("#transaction-form");

function resetForm() {
  form.reset();
  form.elements.tx_id.value = "";
  $("#form-title").textContent = "Новая операция";
  $("#cancel-edit").hidden = true;
}

function startEdit(tx) {
  form.elements.tx_id.value = tx.id;
  form.elements.amount.value = tx.amount;
  form.elements.date.value = tx.date;
  form.elements.type.value = tx.type;
  form.elements.category.value = tx.category;
  form.elements.comment.value = tx.comment || "";
  $("#form-title").textContent = "Редактирование операции";
  $("#cancel-edit").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = form.elements;
  const data = {
    amount: parseFloat(f.amount.value),
    date: f.date.value,
    type: f.type.value,
    category: f.category.value.trim(),
    comment: f.comment.value.trim(),
  };

  if (!(data.amount > 0)) return alert("Сумма должна быть больше 0");
  if (!data.date) return alert("Укажите дату");
  if (!data.category) return alert("Укажите категорию");

  const id = f.tx_id.value;
  const url = id ? `${API}/transactions/${id}` : `${API}/transactions`;
  const method = id ? "PUT" : "POST";

  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    alert("Ошибка: " + JSON.stringify(err.detail || err));
    return;
  }
  resetForm();
  await refreshAll();
});

$("#cancel-edit").addEventListener("click", resetForm);

$("#transactions-table tbody").addEventListener("click", async (e) => {
  const editBtn = e.target.closest("[data-edit]");
  const delBtn = e.target.closest("[data-del]");

  if (editBtn) {
    const tx = lastItems.find((t) => t.id === +editBtn.dataset.edit);
    if (tx) startEdit(tx);
  }
  if (delBtn) {
    if (!confirm("Удалить операцию?")) return;
    await fetch(`${API}/transactions/${delBtn.dataset.del}`, { method: "DELETE" });
    await refreshAll();
  }
});

$("#filter-form").addEventListener("submit", (e) => {
  e.preventDefault();
  refreshAll();
});

$("#reset-filters").addEventListener("click", () => {
  $("#filter-form").reset();
  refreshAll();
});

$("#export-btn").addEventListener("click", () => {
  window.location.href = `${API}/transactions/export?${getFilterParams()}`;
});

$("#chart-type").addEventListener("change", updateChart);

resetForm();
refreshAll();
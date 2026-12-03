let transactions = JSON.parse(localStorage.getItem("transactions") || "[]");
let editId = null;
let monthlyBudget = Number(localStorage.getItem("monthlyBudget") || 0);

const form = document.getElementById("transactionForm");
const dateInput = document.getElementById("date");
dateInput.value = new Date().toLocaleDateString("en-CA");
document.getElementById("todayLabel").textContent = new Date().toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" });

function saveData() {
  localStorage.setItem("transactions", JSON.stringify(transactions));
}
function formatMoney(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
}
function getSelectedMonth() {
  return document.getElementById("monthFilter").value || new Date().toLocaleDateString("en-CA").slice(0,7);
}
function transactionsForMonth() {
  const month = getSelectedMonth();
  return transactions.filter(t => t.date && t.date.startsWith(month));
}
function updateDashboard() {
  let income = 0, expense = 0;
  transactions.forEach(t => {
    if (t.type === "income") income += Number(t.amount);
    else expense += Number(t.amount);
  });
  document.getElementById("income").textContent = formatMoney(income);
  document.getElementById("expense").textContent = formatMoney(expense);
  document.getElementById("balance").textContent = formatMoney(income - expense);
  updateInsights();
}
function updateInsights() {
  const monthItems = transactionsForMonth();
  const income = monthItems.filter(t => t.type === "income").reduce((s,t) => s + Number(t.amount), 0);
  const expense = monthItems.filter(t => t.type === "expense").reduce((s,t) => s + Number(t.amount), 0);
  const max = Math.max(income, expense, 1);
  document.getElementById("incomeBar").style.height = Math.max(3, income / max * 145) + "px";
  document.getElementById("expenseBar").style.height = Math.max(3, expense / max * 145) + "px";
  document.getElementById("chartIncome").textContent = formatMoney(income);
  document.getElementById("chartExpense").textContent = formatMoney(expense);

  const totals = {};
  monthItems.filter(t => t.type === "expense").forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + Number(t.amount);
  });
  const entries = Object.entries(totals).sort((a,b) => b[1] - a[1]);
  const holder = document.getElementById("categoryBreakdown");
  holder.innerHTML = "";
  if (!entries.length) {
    holder.innerHTML = '<p class="muted">No expenses for this month.</p>';
  } else {
    const highest = entries[0][1];
    entries.forEach(([category, amount]) => {
      const row = document.createElement("div");
      row.className = "category-row";
      const name = document.createElement("span"); name.textContent = category;
      const track = document.createElement("div"); track.className = "category-track";
      const fill = document.createElement("div"); fill.className = "category-fill";
      fill.style.width = (amount / highest * 100) + "%";
      track.appendChild(fill);
      const value = document.createElement("strong"); value.textContent = formatMoney(amount);
      row.append(name, track, value); holder.appendChild(row);
    });
  }
  updateBudget(expense);
}
function updateBudget(currentExpense) {
  const amount = monthlyBudget;
  const fill = document.getElementById("budgetProgress");
  const message = document.getElementById("budgetMessage");
  fill.className = "progress-fill";
  if (!amount) {
    fill.style.width = "0%"; document.getElementById("budgetPercent").textContent = "0%"; message.textContent = "No budget set yet."; return;
  }
  const percent = currentExpense / amount * 100;
  fill.style.width = Math.min(percent, 100) + "%";
  document.getElementById("budgetPercent").textContent = Math.round(percent) + "%";
  if (percent >= 100) {
    fill.classList.add("over");
    message.textContent = `Budget exceeded by ${formatMoney(currentExpense - amount)}.`;
  } else if (percent >= 80) {
    fill.classList.add("warning");
    message.textContent = `${formatMoney(currentExpense)} spent (${percent.toFixed(0)}% of your budget). You are close to your limit.`;
  } else {
    message.textContent = `${formatMoney(currentExpense)} spent (${percent.toFixed(0)}% of your budget).`;
  }
}
function displayTransactions() {
  const list = document.getElementById("transactionList");
  const typeFilter = document.getElementById("typeFilter").value;
  const monthFilter = document.getElementById("monthFilter").value;
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  list.innerHTML = "";
  const filtered = transactions.filter(t => {
    const typeMatch = typeFilter === "all" || t.type === typeFilter;
    const monthMatch = !monthFilter || t.date.startsWith(monthFilter);
    const searchMatch = !search || t.title.toLowerCase().includes(search) || t.category.toLowerCase().includes(search);
    return typeMatch && monthMatch && searchMatch;
  }).sort((a,b) => b.date.localeCompare(a.date));
  if (!filtered.length) {
    list.innerHTML = '<tr><td colspan="6" style="text-align:center">No transactions found</td></tr>';
    return;
  }
  filtered.forEach(t => {
    const row = document.createElement("tr");
    [t.title, t.category, t.type.toUpperCase(), formatMoney(t.amount), t.date].forEach((value,index) => {
      const cell = document.createElement("td"); cell.textContent = value;
      if (index === 2) cell.className = t.type === "income" ? "income-text" : "expense-text";
      row.appendChild(cell);
    });
    const actions = document.createElement("td");
    const edit = document.createElement("button"); edit.textContent = "Edit"; edit.className = "edit-btn";
    edit.addEventListener("click", () => editTransaction(t.id));
    const del = document.createElement("button"); del.textContent = "Delete"; del.className = "delete-btn";
    del.addEventListener("click", () => deleteTransaction(t.id));
    actions.append(edit, del); row.appendChild(actions); list.appendChild(row);
  });
}
form.addEventListener("submit", e => {
  e.preventDefault();
  const title = document.getElementById("title").value.trim();
  const amount = Number(document.getElementById("amount").value);
  const type = document.getElementById("type").value;
  const category = document.getElementById("category").value;
  const date = dateInput.value;
  if (!title || !Number.isFinite(amount) || amount <= 0 || !date) {
    alert("Please enter valid transaction details."); return;
  }
  const transaction = { id: editId !== null ? editId : Date.now(), title, amount, type, category, date };
  if (editId !== null) {
    transactions = transactions.map(t => t.id === editId ? transaction : t);
    editId = null;
  } else transactions.push(transaction);
  saveData(); form.reset(); dateInput.value = new Date().toLocaleDateString("en-CA");
  document.getElementById("submitBtn").textContent = "Add Transaction";
  document.getElementById("formHeading").textContent = "Add Transaction";
  document.getElementById("cancelEdit").classList.add("hidden");
  updateDashboard(); displayTransactions();
});
function editTransaction(id) {
  const t = transactions.find(item => item.id === id);
  if (!t) return;
  document.getElementById("title").value = t.title;
  document.getElementById("amount").value = t.amount;
  document.getElementById("type").value = t.type;
  document.getElementById("category").value = t.category;
  dateInput.value = t.date;
  editId = id;
  document.getElementById("submitBtn").textContent = "Update Transaction";
  document.getElementById("formHeading").textContent = "Edit Transaction";
  document.getElementById("cancelEdit").classList.remove("hidden");
  document.querySelector(".panel form").scrollIntoView({behavior:"smooth", block:"center"});
}
function cancelEdit() {
  editId = null; form.reset(); dateInput.value = new Date().toLocaleDateString("en-CA");
  document.getElementById("submitBtn").textContent = "Add Transaction";
  document.getElementById("formHeading").textContent = "Add Transaction";
  document.getElementById("cancelEdit").classList.add("hidden");
}
function deleteTransaction(id) {
  if (!confirm("Are you sure you want to delete this transaction?")) return;
  transactions = transactions.filter(t => t.id !== id);
  saveData(); updateDashboard(); displayTransactions();
}
document.getElementById("cancelEdit").addEventListener("click", cancelEdit);
document.getElementById("typeFilter").addEventListener("change", displayTransactions);
document.getElementById("monthFilter").addEventListener("change", () => { displayTransactions(); updateInsights(); });
document.getElementById("searchInput").addEventListener("input", displayTransactions);
document.getElementById("saveBudget").addEventListener("click", () => {
  const value = Number(document.getElementById("budgetAmount").value);
  if (!Number.isFinite(value) || value <= 0) { alert("Enter a valid budget amount."); return; }
  monthlyBudget = value; localStorage.setItem("monthlyBudget", String(monthlyBudget)); updateInsights();
  alert("Monthly budget saved.");
});
document.getElementById("budgetAmount").value = monthlyBudget || "";
document.getElementById("exportCsv").addEventListener("click", () => {
  if (!transactions.length) { alert("There are no transactions to export."); return; }
  const rows = [["Title","Category","Type","Amount","Date"], ...transactions.map(t => [t.title,t.category,t.type,t.amount,t.date])];
  const csv = rows.map(row => row.map(value => '"' + String(value).replace(/"/g,'""') + '"').join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = "expense-transactions.csv";
  document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
});
const themeToggle = document.getElementById("themeToggle");
if (localStorage.getItem("expenseTheme") === "dark") document.body.classList.add("dark");
function updateThemeButton() { themeToggle.textContent = document.body.classList.contains("dark") ? "☀️ Light Mode" : "🌙 Dark Mode"; }
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("expenseTheme", document.body.classList.contains("dark") ? "dark" : "light");
  updateThemeButton();
});
updateThemeButton();
updateDashboard();
displayTransactions();

document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', () => {
    document.querySelectorAll('.nav-link').forEach(item => item.classList.remove('active'));
    link.classList.add('active');
  });
});

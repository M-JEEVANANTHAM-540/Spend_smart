/* ═══════════════════════════════════════════════════
   SpendSmart – app.js
   Covers: Arrays, Objects, JSON, localStorage,
   DOM manipulation, Events, Arrow functions,
   Promises, Async/Await, Fetch API, Error handling,
   Destructuring, Array methods, jQuery
   ═══════════════════════════════════════════════════ */

"use strict";

// ────────────────────────────────────────────────
// 1. STATE — expenses array (array of objects)
// ────────────────────────────────────────────────
let expenses = [];
let deleteTargetId = null;
let editTargetId   = null;

const CATEGORY_EMOJI = {
  Food: "🍛", Transport: "🚌", Books: "📚",
  Entertainment: "🎮", Health: "💊", Clothing: "👕", Other: "📦"
};

const VALID_CATEGORIES = new Set(Object.keys(CATEGORY_EMOJI));

const FORM_FIELDS = {
  add: {
    desc: "expDesc", amount: "expAmount", category: "expCategory",
    descErr: "descError", amtErr: "amountError", catErr: "categoryError"
  },
  edit: {
    desc: "editDesc", amount: "editAmount", category: "editCategory", date: "editDate",
    descErr: "editDescError", amtErr: "editAmountError", catErr: "editCategoryError", dateErr: "editDateError"
  }
};

// ────────────────────────────────────────────────
// 2. LOAD FROM localStorage (JSON.parse)
// ────────────────────────────────────────────────
const sanitizeExpense = (item) => {
  if (!item || typeof item !== "object") return null;

  const desc = typeof item.desc === "string" ? item.desc.trim() : "";
  const amount = Number(item.amount);
  const category = VALID_CATEGORIES.has(item.category) ? item.category : null;
  const date =
    typeof item.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      ? item.date
      : getLocalDateString();
  const id = Number(item.id);

  if (!desc || desc.length < 2 || !Number.isFinite(amount) || amount <= 0 || !category) return null;
  if (!Number.isFinite(id) || id <= 0) return null;

  return { id, desc, amount, category, date };
};

const loadFromStorage = () => {
  try {
    const raw = localStorage.getItem("spendsmart_expenses");
    const parsed = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(parsed)) {
      expenses = [];
      saveToStorage();
      return;
    }

    const cleaned = parsed.map(sanitizeExpense).filter(Boolean);
    const seenIds = new Set();
    let idsFixed = false;

    expenses = cleaned.map((expense, index) => {
      if (seenIds.has(expense.id)) {
        idsFixed = true;
        return { ...expense, id: Date.now() + index };
      }
      seenIds.add(expense.id);
      return expense;
    });

    if (cleaned.length !== parsed.length || idsFixed) {
      saveToStorage();
    }
  } catch (err) {
    console.error("Storage read error:", err);
    expenses = [];
  }
};

// ────────────────────────────────────────────────
// 3. SAVE TO localStorage (JSON.stringify)
// ────────────────────────────────────────────────
const saveToStorage = () => {
  try {
    localStorage.setItem("spendsmart_expenses", JSON.stringify(expenses));
  } catch (err) {
    console.error("Storage write error:", err);
  }
};

// ────────────────────────────────────────────────
// 4. VALIDATE FORM — Error handling + DOM
// ────────────────────────────────────────────────
const validateForm = (desc, amount, category, formKey = "add", date = null) => {
  let valid = true;
  const f = FORM_FIELDS[formKey];

  const descEl  = document.getElementById(f.desc);
  const amtEl   = document.getElementById(f.amount);
  const catEl   = document.getElementById(f.category);
  const descErr = document.getElementById(f.descErr);
  const amtErr  = document.getElementById(f.amtErr);
  const catErr  = document.getElementById(f.catErr);

  const fieldEls = [descEl, amtEl, catEl];
  const errEls   = [descErr, amtErr, catErr];

  if (formKey === "edit") {
    fieldEls.push(document.getElementById(f.date));
    errEls.push(document.getElementById(f.dateErr));
  }

  fieldEls.forEach(el => el.classList.remove("is-invalid"));
  errEls.forEach(el => { el.style.display = "none"; el.textContent = ""; });

  if (!desc.trim() || desc.trim().length < 2) {
    descEl.classList.add("is-invalid");
    descErr.textContent = "Description must be at least 2 characters.";
    descErr.style.display = "block";
    valid = false;
  }

  const parsedAmt = parseFloat(amount);
  if (isNaN(parsedAmt) || parsedAmt <= 0) {
    amtEl.classList.add("is-invalid");
    amtErr.textContent = "Enter a valid amount greater than 0.";
    amtErr.style.display = "block";
    valid = false;
  }

  if (!category) {
    catEl.classList.add("is-invalid");
    catErr.textContent = "Please select a category.";
    catErr.style.display = "block";
    valid = false;
  }

  if (formKey === "edit" && !date) {
    const dateEl  = document.getElementById(f.date);
    const dateErr = document.getElementById(f.dateErr);
    dateEl.classList.add("is-invalid");
    dateErr.textContent = "Please select a date.";
    dateErr.style.display = "block";
    valid = false;
  }

  return valid;
};

// ────────────────────────────────────────────────
// 5. ADD EXPENSE
// ────────────────────────────────────────────────
const addExpense = () => {
  const desc     = document.getElementById("expDesc").value;
  const amount   = document.getElementById("expAmount").value;
  const category = document.getElementById("expCategory").value;
  const date     = document.getElementById("expDate").value || getLocalDateString();

  if (!validateForm(desc, amount, category)) return;

  // Object for each expense (destructuring used in render)
  const newExpense = {
    id:       Date.now(),
    desc:     desc.trim(),
    amount:   parseFloat(amount),
    category,
    date
  };

  expenses.push(newExpense);
  saveToStorage();
  renderAll();
  clearForm();
  showToast(`"${newExpense.desc}" added!`, "success");
};

// ────────────────────────────────────────────────
// 6. DELETE EXPENSE
// ────────────────────────────────────────────────
const requestDelete = (id) => {
  deleteTargetId = id;
  const expense = expenses.find(e => e.id === id);
  if (expense) {
    document.getElementById("deleteItemName").textContent = `"${expense.desc}"`;
  }
  showModal("deleteModal");
};

const showModal = (modalId) => {
  bootstrap.Modal.getOrCreateInstance(document.getElementById(modalId)).show();
};

const hideModal = (modalId) => {
  bootstrap.Modal.getInstance(document.getElementById(modalId))?.hide();
};

document.getElementById("confirmDeleteBtn").addEventListener("click", () => {
  if (deleteTargetId === null) return;
  // Array filter — core array method
  expenses = expenses.filter(e => e.id !== deleteTargetId);
  saveToStorage();
  renderAll();
  hideModal("deleteModal");
  showToast("Expense deleted.", "danger");
  deleteTargetId = null;
});

// ────────────────────────────────────────────────
// 7. EDIT EXPENSE
// ────────────────────────────────────────────────
const requestEdit = (id) => {
  editTargetId = id;
  const expense = expenses.find(e => e.id === id);
  // FIX: Guard against missing expense — destructuring undefined throws a runtime error
  if (!expense) {
    showToast("Expense not found.", "danger");
    editTargetId = null;
    return;
  }
  // Object destructuring
  const { desc, amount, category, date } = expense;
  document.getElementById("editDesc").value     = desc;
  document.getElementById("editAmount").value   = amount;
  document.getElementById("editCategory").value = category;
  document.getElementById("editDate").value     = date;

  ["editDesc", "editAmount", "editCategory", "editDate"].forEach(id => {
    document.getElementById(id).classList.remove("is-invalid");
  });
  ["editDescError", "editAmountError", "editCategoryError", "editDateError"].forEach(id => {
    const el = document.getElementById(id);
    el.style.display = "none";
    el.textContent = "";
  });

  showModal("editModal");
};

document.getElementById("confirmEditBtn").addEventListener("click", () => {
  if (editTargetId === null) return;
  const desc     = document.getElementById("editDesc").value;
  const amount   = document.getElementById("editAmount").value;
  const category = document.getElementById("editCategory").value;
  const date     = document.getElementById("editDate").value;

  if (!validateForm(desc, amount, category, "edit", date)) return;

  const trimmedDesc = desc.trim();
  const parsedAmt   = parseFloat(amount);

  // Array map to update specific object
  expenses = expenses.map(e =>
    e.id === editTargetId ? { ...e, desc: trimmedDesc, amount: parsedAmt, category, date } : e
  );

  saveToStorage();
  renderAll();
  hideModal("editModal");
  showToast("Expense updated!", "success");
  editTargetId = null;
});

// ────────────────────────────────────────────────
// 8. CLEAR ALL
// ────────────────────────────────────────────────
document.getElementById("clearAllBtn").addEventListener("click", () => {
  if (expenses.length === 0) { showToast("Nothing to clear!", "danger"); return; }
  if (!confirm("Delete ALL expenses? This cannot be undone.")) return;
  expenses = [];
  saveToStorage();
  renderAll();
  showToast("All expenses cleared.", "danger");
});

// ────────────────────────────────────────────────
// 9. RENDER EXPENSE TABLE — DOM manipulation
// ────────────────────────────────────────────────
const getFilteredSorted = () => {
  const filterVal = document.getElementById("filterCategory").value;
  const sortVal   = document.getElementById("sortBy").value;

  // Array filter
  let list = filterVal === "all" ? [...expenses] : expenses.filter(e => e.category === filterVal);

  // Array sort
  list.sort((a, b) => {
    if (sortVal === "newest")  return b.date.localeCompare(a.date) || b.id - a.id;
    if (sortVal === "oldest")  return a.date.localeCompare(b.date) || a.id - b.id;
    if (sortVal === "highest") return b.amount - a.amount;
    if (sortVal === "lowest")  return a.amount - b.amount;
    return 0;
  });

  return list;
};

const renderTable = () => {
  const tbody      = document.getElementById("expenseTableBody");
  const emptyState = document.getElementById("emptyState");
  const emptyText  = document.getElementById("emptyStateText");
  const filterVal  = document.getElementById("filterCategory").value;
  const list       = getFilteredSorted();

  tbody.innerHTML = "";

  if (list.length === 0) {
    if (expenses.length === 0) {
      emptyText.innerHTML = "No expenses yet.<br/>Start tracking above!";
    } else if (filterVal !== "all") {
      emptyText.innerHTML = `No expenses in <strong>${escapeHTML(filterVal)}</strong>.<br/>Try another filter.`;
    } else {
      emptyText.textContent = "No expenses match your current view.";
    }
    emptyState.style.display = "flex";
    return;
  }
  emptyState.style.display = "none";

  // Closure: serial counter inside render scope
  let serial = 1;

  list.forEach(({ id, desc, amount, category, date }) => {
    const emoji = CATEGORY_EMOJI[category] || "📦";
    const tr    = document.createElement("tr");
    tr.innerHTML = `
      <td><span class="serial-num">${serial++}</span></td>
      <td>${escapeHTML(desc)}</td>
      <td><span class="cat-pill">${emoji} ${category}</span></td>
      <td>${formatDate(date)}</td>
      <td class="amount-cell">₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
      <td>
        <!-- FIX: data-action instead of onclick — const handlers are not on window, so inline onclick failed -->
        <button type="button" class="btn-row-edit me-1" data-action="edit" data-id="${id}"><i class="bi bi-pencil"></i></button>
        <button type="button" class="btn-row-del" data-action="delete" data-id="${id}"><i class="bi bi-trash3"></i></button>
      </td>
    `;
    tbody.appendChild(tr);
  });
};

// ────────────────────────────────────────────────
// 10. RENDER SUMMARY CARDS — Array reduce
// ────────────────────────────────────────────────
const renderSummary = () => {
  const total   = expenses.reduce((acc, e) => acc + e.amount, 0);
  const highest = expenses.length ? Math.max(...expenses.map(e => e.amount)) : 0;

  document.getElementById("totalSpent").textContent    = `₹${total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  document.getElementById("highestExpense").textContent = `₹${highest.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  document.getElementById("entryCount").textContent    = expenses.length;
};

// ────────────────────────────────────────────────
// 11. RENDER CATEGORY BREAKDOWN
// ────────────────────────────────────────────────
const renderBreakdown = () => {
  const container = document.getElementById("categoryBreakdown");

  if (expenses.length === 0) {
    container.innerHTML = `<p class="text-muted-custom small">No data yet. Add some expenses!</p>`;
    return;
  }

  // Reduce into category totals object
  const totals = expenses.reduce((acc, { category, amount }) => {
    acc[category] = (acc[category] || 0) + amount;
    return acc;
  }, {});

  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);

  // Sort categories by amount descending
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  container.innerHTML = sorted.map(([cat, amt]) => {
    const pct   = grandTotal > 0 ? ((amt / grandTotal) * 100).toFixed(1) : 0;
    const emoji = CATEGORY_EMOJI[cat] || "📦";
    return `
      <div class="cat-bar-row">
        <span class="cat-bar-label">${emoji} ${cat}</span>
        <div class="cat-bar-track">
          <div class="cat-bar-fill" style="width: ${pct}%"></div>
        </div>
        <span class="cat-bar-amount">₹${amt.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</span>
      </div>
    `;
  }).join("");
};

// ────────────────────────────────────────────────
// 12. RENDER ALL
// ────────────────────────────────────────────────
const renderAll = () => {
  renderTable();
  renderSummary();
  renderBreakdown();
};

// ────────────────────────────────────────────────
// 13. FORM EVENTS
// ────────────────────────────────────────────────
document.getElementById("addBtn").addEventListener("click", addExpense);

// Allow Enter key on form
document.getElementById("expAmount").addEventListener("keydown", e => {
  if (e.key === "Enter") addExpense();
});

document.getElementById("filterCategory").addEventListener("change", renderTable);
document.getElementById("sortBy").addEventListener("change", renderTable);

// ────────────────────────────────────────────────
// 14. CLEAR FORM
// ────────────────────────────────────────────────
const clearForm = () => {
  document.getElementById("expDesc").value     = "";
  document.getElementById("expAmount").value   = "";
  document.getElementById("expCategory").value = "";
  document.getElementById("expDate").value     = getLocalDateString();
};

// ────────────────────────────────────────────────
// 15. TOAST — jQuery for show/hide
// ────────────────────────────────────────────────
const showToast = (message, type = "success") => {
  const toastEl  = document.getElementById("toastMsg");
  const toastTxt = document.getElementById("toastText");
  toastTxt.textContent = message;
  toastEl.classList.remove("toast-success", "toast-danger");
  toastEl.classList.add(`toast-${type}`);

  // FIX: Let Bootstrap Toast manage the "show" class — manual jQuery .addClass("show") duplicated it
  const toastInstance = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2500 });
  toastInstance.show();
};

// ────────────────────────────────────────────────
// 16. THEME TOGGLE — jQuery event binding
// ────────────────────────────────────────────────
const applyTheme = (theme) => {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("spendsmart_theme", theme);
  const icon = document.querySelector("#themeToggle i");
  icon.className = theme === "dark" ? "bi bi-moon-stars-fill" : "bi bi-sun-fill";
};

// jQuery event binding
$(document).ready(() => {
  const savedTheme = localStorage.getItem("spendsmart_theme") || "dark";
  applyTheme(savedTheme);

  $("#themeToggle").on("click", function () {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current === "dark" ? "light" : "dark");
  });
});

// ────────────────────────────────────────────────
// 17. FETCH API — Async/Await (Unit IV)
//     Fetches USD→INR rate from open exchange API
// ────────────────────────────────────────────────
const fetchCurrencyRate = async () => {
  const display = document.getElementById("usdRate");
  try {
    // Using Fetch API with Async/Await + Promise handling
    const response = await fetch("https://api.exchangerate-api.com/v4/latest/USD");
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
    const data = await response.json();
    const rate = data.rates?.INR;
    if (rate) {
      display.textContent = `1 USD = ₹${rate.toFixed(2)}`;
    } else {
      throw new Error("INR rate not found");
    }
  } catch (err) {
    // Error handling
    console.warn("Currency fetch failed:", err.message);
    display.textContent = "Rate unavailable";
  }
};

// ────────────────────────────────────────────────
// 18. UTILITY FUNCTIONS
// ────────────────────────────────────────────────
const escapeHTML = (str) => {
  const div = document.createElement("div");
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const [y, m, d] = dateStr.split("-");
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    return `${d} ${months[parseInt(m,10)-1]} ${y}`;
  } catch {
    return dateStr;
  }
};

// ────────────────────────────────────────────────
// 19. TABLE ROW ACTIONS — event delegation (one listener for all rows)
// ────────────────────────────────────────────────
const bindTableActions = () => {
  document.getElementById("expenseTableBody").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.action === "edit") requestEdit(id);
    if (btn.dataset.action === "delete") requestDelete(id);
  });
};

// FIX: Local calendar date — toISOString() uses UTC and can pick the wrong day in India (UTC+5:30)
const getLocalDateString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// ────────────────────────────────────────────────
// 20. INIT
// ────────────────────────────────────────────────
const init = () => {
  // Set today's date as default (local timezone)
  document.getElementById("expDate").value = getLocalDateString();

  bindTableActions();

  document.getElementById("deleteModal").addEventListener("hidden.bs.modal", () => {
    deleteTargetId = null;
  });
  document.getElementById("editModal").addEventListener("hidden.bs.modal", () => {
    editTargetId = null;
  });

  // Load data
  loadFromStorage();
  renderAll();

  // Fetch live currency rate (Async/Await + Fetch API)
  fetchCurrencyRate();
};

// Run on DOM ready
document.addEventListener("DOMContentLoaded", init);

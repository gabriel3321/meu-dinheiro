(() => {
  "use strict";

  const STORAGE_KEY = "meu_dinheiro_pwa_v1";

  const defaultState = {
    transactions: [],
    goal: {
      title: "Reserva pessoal",
      targetAmount: 1000.0
    }
  };

  let state = loadState();
  let currentFilter = "all";
  let pendingConfirmCallback = null;

  // Elementos principais
  const currentMonthLabel = document.getElementById("currentMonthLabel");
  const currentBalanceEl = document.getElementById("currentBalance");
  const monthlyIncomeEl = document.getElementById("monthlyIncome");
  const monthlyExpenseEl = document.getElementById("monthlyExpense");

  // Objetivo
  const goalTitleDisplay = document.getElementById("goalTitleDisplay");
  const goalTargetDisplay = document.getElementById("goalTargetDisplay");
  const goalProgressFill = document.getElementById("goalProgressFill");
  const goalProgressBarAria = document.getElementById("goalProgressBarAria");
  const goalPercentDisplay = document.getElementById("goalPercentDisplay");
  const goalSavedDisplay = document.getElementById("goalSavedDisplay");
  const goalRemainingDisplay = document.getElementById("goalRemainingDisplay");

  // Histórico
  const transactionListEl = document.getElementById("transactionList");
  const emptyStateEl = document.getElementById("emptyState");
  const historyCountEl = document.getElementById("historyCount");
  const filterPills = document.querySelectorAll(".filter-pill");

  // Formulários e Campos
  const incomeForm = document.getElementById("incomeForm");
  const incomeEditId = document.getElementById("incomeEditId");
  const incomeAmountInput = document.getElementById("incomeAmount");
  const incomeSourceInput = document.getElementById("incomeSource");
  const incomeDateInput = document.getElementById("incomeDate");
  const incomeModalTitle = document.getElementById("incomeModalTitle");
  const incomeSubmitBtn = document.getElementById("incomeSubmitBtn");

  const expenseForm = document.getElementById("expenseForm");
  const expenseEditId = document.getElementById("expenseEditId");
  const expenseAmountInput = document.getElementById("expenseAmount");
  const expenseDescriptionInput = document.getElementById("expenseDescription");
  const expenseDateInput = document.getElementById("expenseDate");
  const expenseModalTitle = document.getElementById("expenseModalTitle");
  const expenseSubmitBtn = document.getElementById("expenseSubmitBtn");

  const goalForm = document.getElementById("goalForm");
  const goalNameInput = document.getElementById("goalNameInput");
  const goalAmountInput = document.getElementById("goalAmountInput");

  // Toast
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  // --- PERSISTÊNCIA ---
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        goal: parsed.goal && typeof parsed.goal.targetAmount === "number"
          ? parsed.goal
          : structuredClone(defaultState.goal)
      };
    } catch (e) {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast("Erro ao salvar no aparelho.");
    }
  }

  // --- FORMATAÇÃO ---
  function formatBRL(value) {
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function formatNumberToMask(value) {
    const cents = Math.round(Number(value || 0) * 100);
    return (cents / 100).toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function parseMaskToNumber(maskedStr) {
    const digits = String(maskedStr || "").replace(/\D/g, "");
    if (!digits) return 0;
    return parseInt(digits, 10) / 100;
  }

  function attachCurrencyMask(inputEl) {
    inputEl.addEventListener("input", () => {
      const digits = inputEl.value.replace(/\D/g, "");
      if (!digits) {
        inputEl.value = "";
        return;
      }
      const numeric = parseInt(digits, 10) / 100;
      inputEl.value = numeric.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    });
  }

  function getTodayLocalISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatDateBR(isoDate) {
    if (!isoDate || !isoDate.includes("-")) return "";
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
  }

  function getCurrentMonthPrefix() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  function updateHeaderMonth() {
    const now = new Date();
    const label = now.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric"
    });
    currentMonthLabel.textContent = label;
  }

  // --- CÁLCULO AUTOMÁTICO & RENDERIZAÇÃO ---
  function renderAll() {
    let totalIncome = 0;
    let totalExpense = 0;
    let monthIncome = 0;
    let monthExpense = 0;

    const currentMonth = getCurrentMonthPrefix();

    for (const tx of state.transactions) {
      const amount = Number(tx.amount) || 0;
      const isCurrentMonth = typeof tx.date === "string" && tx.date.startsWith(currentMonth);

      if (tx.type === "income") {
        totalIncome += amount;
        if (isCurrentMonth) monthIncome += amount;
      } else if (tx.type === "expense") {
        totalExpense += amount;
        if (isCurrentMonth) monthExpense += amount;
      }
    }

    const currentBalance = totalIncome - totalExpense;

    currentBalanceEl.textContent = formatBRL(currentBalance);
    currentBalanceEl.classList.toggle("is-negative", currentBalance < 0);

    monthlyIncomeEl.textContent = formatBRL(monthIncome);
    monthlyExpenseEl.textContent = formatBRL(monthExpense);

    renderGoal(currentBalance);
    renderHistory();
  }

  function renderGoal(currentBalance) {
    const title = state.goal.title || "Meu Objetivo";
    const target = Math.max(1, Number(state.goal.targetAmount) || 1000);
    const saved = Math.max(0, currentBalance);
    const remaining = Math.max(0, target - saved);
    const percent = Math.min(100, Math.round((saved / target) * 100));

    goalTitleDisplay.textContent = title;
    goalTargetDisplay.textContent = formatBRL(target);
    goalProgressFill.style.width = `${percent}%`;
    goalProgressBarAria.setAttribute("aria-valuenow", String(percent));
    goalPercentDisplay.textContent = `${percent}%`;
    goalSavedDisplay.textContent = formatBRL(saved);

    if (saved >= target) {
      goalRemainingDisplay.textContent = "🎉 Meta alcançada!";
      goalRemainingDisplay.classList.remove("text-navy");
      goalRemainingDisplay.classList.add("text-green");
    } else {
      goalRemainingDisplay.textContent = formatBRL(remaining);
      goalRemainingDisplay.classList.remove("text-green");
      goalRemainingDisplay.classList.add("text-navy");
    }
  }

  function renderHistory() {
    const sorted = [...state.transactions].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    const filtered = sorted.filter((tx) => {
      if (currentFilter === "all") return true;
      return tx.type === currentFilter;
    });

    historyCountEl.textContent =
      filtered.length === 1 ? "1 registro" : `${filtered.length} registros`;

    transactionListEl.innerHTML = "";

    if (filtered.length === 0) {
      emptyStateEl.classList.add("visible");
      return;
    }

    emptyStateEl.classList.remove("visible");

    const fragment = document.createDocumentFragment();

    for (const tx of filtered) {
      const li = document.createElement("li");
      li.className = "transaction-item";

      const isIncome = tx.type === "income";
      const sign = isIncome ? "+" : "-";

      li.innerHTML = `
        <div class="tx-left">
          <div class="tx-badge ${isIncome ? "income" : "expense"}" aria-hidden="true">
            ${
              isIncome
                ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>`
                : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>`
            }
          </div>
          <div class="tx-info">
            <div class="tx-title"></div>
            <div class="tx-date">${formatDateBR(tx.date)}</div>
          </div>
        </div>
        <div class="tx-right">
          <span class="tx-amount ${isIncome ? "income" : "expense"}">${sign} ${formatBRL(tx.amount)}</span>
          <div class="tx-actions">
            <button type="button" class="btn-tx-action edit" data-edit-id="${tx.id}" aria-label="Editar registro" title="Editar">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
            </button>
            <button type="button" class="btn-tx-action delete" data-delete-id="${tx.id}" aria-label="Excluir registro" title="Excluir">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>
      `;

      li.querySelector(".tx-title").textContent = tx.description;
      fragment.appendChild(li);
    }

    transactionListEl.appendChild(fragment);
  }

  // --- MODAIS ---
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeModal(btn.getAttribute("data-close-modal"));
    });
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) {
        closeModal(backdrop.id);
      }
    });
  });

  // --- ABRIR FORMULÁRIOS ---
  document.getElementById("openIncomeBtn").addEventListener("click", () => {
    incomeEditId.value = "";
    incomeAmountInput.value = "";
    incomeSourceInput.value = "";
    incomeDateInput.value = getTodayLocalISO();
    incomeModalTitle.textContent = "🟢 Adicionar Dinheiro";
    incomeSubmitBtn.textContent = "Salvar Dinheiro";
    openModal("incomeModal");
    setTimeout(() => incomeAmountInput.focus(), 220);
  });

  document.getElementById("openExpenseBtn").addEventListener("click", () => {
    expenseEditId.value = "";
    expenseAmountInput.value = "";
    expenseDescriptionInput.value = "";
    expenseDateInput.value = getTodayLocalISO();
    expenseModalTitle.textContent = "🔴 Registrar Gasto";
    expenseSubmitBtn.textContent = "Salvar Gasto";
    openModal("expenseModal");
    setTimeout(() => expenseAmountInput.focus(), 220);
  });

  document.getElementById("openGoalBtn").addEventListener("click", () => {
    goalNameInput.value = state.goal.title || "";
    goalAmountInput.value = formatNumberToMask(state.goal.targetAmount || 1000);
    openModal("goalModal");
    setTimeout(() => goalNameInput.focus(), 220);
  });

  document.getElementById("openBackupBtn").addEventListener("click", () => {
    openModal("backupModal");
  });

  // --- SALVAR ENTRADA ---
  incomeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = parseMaskToNumber(incomeAmountInput.value);
    const description = incomeSourceInput.value.trim();
    const date = incomeDateInput.value || getTodayLocalISO();

    if (amount <= 0) {
      showToast("Informe um valor maior que zero.");
      incomeAmountInput.focus();
      return;
    }

    if (!description) {
      showToast("Informe de onde veio o dinheiro.");
      incomeSourceInput.focus();
      return;
    }

    const editId = incomeEditId.value;
    if (editId) {
      const idx = state.transactions.findIndex((t) => t.id === editId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          amount,
          description,
          date
        };
      }
      showToast("Entrada atualizada! ✅");
    } else {
      state.transactions.push({
        id: "tx_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        type: "income",
        amount,
        description,
        date,
        createdAt: Date.now()
      });
      showToast("Dinheiro adicionado! 🟢");
    }

    saveState();
    renderAll();
    closeModal("incomeModal");
  });

  // --- SALVAR GASTO ---
  expenseForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = parseMaskToNumber(expenseAmountInput.value);
    const description = expenseDescriptionInput.value.trim();
    const date = expenseDateInput.value || getTodayLocalISO();

    if (amount <= 0) {
      showToast("Informe um valor maior que zero.");
      expenseAmountInput.focus();
      return;
    }

    if (!description) {
      showToast("Informe o que você comprou.");
      expenseDescriptionInput.focus();
      return;
    }

    const editId = expenseEditId.value;
    if (editId) {
      const idx = state.transactions.findIndex((t) => t.id === editId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          amount,
          description,
          date
        };
      }
      showToast("Gasto atualizado! ✅");
    } else {
      state.transactions.push({
        id: "tx_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        type: "expense",
        amount,
        description,
        date,
        createdAt: Date.now()
      });
      showToast("Gasto registrado! 🔴");
    }

    saveState();
    renderAll();
    closeModal("expenseModal");
  });

  // --- SALVAR OBJETIVO ---
  goalForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = goalNameInput.value.trim();
    const targetAmount = parseMaskToNumber(goalAmountInput.value);

    if (!title) {
      showToast("Escreva qual é o seu objetivo.");
      goalNameInput.focus();
      return;
    }

    if (targetAmount <= 0) {
      showToast("Informe o valor da meta.");
      goalAmountInput.focus();
      return;
    }

    state.goal = { title, targetAmount };
    saveState();
    renderAll();
    closeModal("goalModal");
    showToast("Objetivo salvo! 🎯");
  });

  // --- EDITAR & EXCLUIR NO HISTÓRICO ---
  transactionListEl.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-id]");
    const deleteBtn = e.target.closest("[data-delete-id]");

    if (editBtn) {
      const id = editBtn.getAttribute("data-edit-id");
      const tx = state.transactions.find((t) => t.id === id);
      if (!tx) return;

      if (tx.type === "income") {
        incomeEditId.value = tx.id;
        incomeAmountInput.value = formatNumberToMask(tx.amount);
        incomeSourceInput.value = tx.description;
        incomeDateInput.value = tx.date;
        incomeModalTitle.textContent = "✏️ Editar Entrada";
        incomeSubmitBtn.textContent = "Atualizar Entrada";
        openModal("incomeModal");
      } else {
        expenseEditId.value = tx.id;
        expenseAmountInput.value = formatNumberToMask(tx.amount);
        expenseDescriptionInput.value = tx.description;
        expenseDateInput.value = tx.date;
        expenseModalTitle.textContent = "✏️ Editar Gasto";
        expenseSubmitBtn.textContent = "Atualizar Gasto";
        openModal("expenseModal");
      }
      return;
    }

    if (deleteBtn) {
      const id = deleteBtn.getAttribute("data-delete-id");
      const tx = state.transactions.find((t) => t.id === id);
      if (!tx) return;

      openConfirm(
        `Deseja excluir "${tx.description}" (${formatBRL(tx.amount)})?`,
        () => {
          state.transactions = state.transactions.filter((t) => t.id !== id);
          saveState();
          renderAll();
          showToast("Registro excluído.");
        }
      );
    }
  });

  // --- FILTROS DO HISTÓRICO ---
  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      currentFilter = pill.getAttribute("data-filter") || "all";
      renderHistory();
    });
  });

  // --- MODAL CONFIRMAÇÃO ---
  function openConfirm(message, onAccept) {
    document.getElementById("confirmModalMessage").textContent = message;
    pendingConfirmCallback = onAccept;
    openModal("confirmModal");
  }

  document.getElementById("cancelConfirmBtn").addEventListener("click", () => {
    pendingConfirmCallback = null;
    closeModal("confirmModal");
  });

  document.getElementById("acceptConfirmBtn").addEventListener("click", () => {
    if (typeof pendingConfirmCallback === "function") {
      pendingConfirmCallback();
    }
    pendingConfirmCallback = null;
    closeModal("confirmModal");
  });

  // --- BACKUP & RESTAURAÇÃO ---
  document.getElementById("exportBackupBtn").addEventListener("click", async () => {
    const payload = {
      app: "MEU DINHEIRO",
      exportedAt: new Date().toISOString(),
      data: state
    };

    const jsonString = JSON.stringify(payload, null, 2);
    const fileName = `meu-dinheiro-backup-${getTodayLocalISO()}.json`;
    const blob = new Blob([jsonString], { type: "application/json" });

    // Compartilhamento nativo no iPhone (se disponível) com fallback para download direto
    if (navigator.canShare && navigator.share) {
      try {
        const file = new File([blob], fileName, { type: "application/json" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "Backup Meu Dinheiro"
          });
          showToast("Backup pronto! 💾");
          return;
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Backup baixado! 💾");
  });

  document.getElementById("importBackupInput").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const importedData = parsed && parsed.data ? parsed.data : parsed;

        if (!importedData || !Array.isArray(importedData.transactions)) {
          throw new Error("Formato inválido");
        }

        state = {
          transactions: importedData.transactions,
          goal:
            importedData.goal && typeof importedData.goal.targetAmount === "number"
              ? importedData.goal
              : structuredClone(defaultState.goal)
        };

        saveState();
        renderAll();
        closeModal("backupModal");
        showToast("Backup restaurado com sucesso! ✅");
      } catch (err) {
        showToast("Arquivo de backup inválido.");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  });

  document.getElementById("clearAllDataBtn").addEventListener("click", () => {
    closeModal("backupModal");
    openConfirm(
      "Tem certeza que deseja apagar TODOS os registros e zerar o aplicativo?",
      () => {
        state = structuredClone(defaultState);
        saveState();
        renderAll();
        showToast("Todos os dados foram apagados.");
      }
    );
  });

  // --- TOAST ---
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2600);
  }

  // --- INICIALIZAÇÃO ---
  attachCurrencyMask(incomeAmountInput);
  attachCurrencyMask(expenseAmountInput);
  attachCurrencyMask(goalAmountInput);
  updateHeaderMonth();
  renderAll();

  // --- SERVICE WORKER (MODO OFFLINE) ---
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();

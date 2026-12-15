/**
 * app.js — Контроллер интерфейса Дело. CRM и финансы.
 */
(() => {
  const SECTION_TITLES = {
    dashboard: 'Дашборд',
    clients: 'Клиенты',
    finance: 'Финансы',
    employees: 'Сотрудники',
  };

  const state = {
    section: 'dashboard',
    dashboardPeriod: 'month',
    chartMonths: 6,
    clientFilterStatus: 'all',
    clientSearch: '',
    financeFilterType: 'all',
    financeFilterCategory: 'all',
    financeSearch: '',
    pendingDelete: null,
  };

  // --- Утилиты форматирования и безопасности ---
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatSoums(value) {
    const num = Math.round(Number(value) || 0);
    return `${num.toLocaleString('ru-RU')} сум`;
  }

  function formatShortDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.split('-').map(Number);
    const months = ['янв.', 'фев.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сен.', 'окт.', 'ноя.', 'дек.'];
    return `${d} ${months[m - 1]}`;
  }

  function formatFullDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.split('-');
    return `${d}.${m}.${y}`;
  }

  function formatDeltaBadge(delta, invertColor = false) {
    if (delta === null || !Number.isFinite(delta)) {
      return { text: 'Новый период', isPositive: true };
    }
    const rounded = delta.toFixed(1).replace('.', ',');
    const arrow = delta >= 0 ? '↑' : '↓';
    const sign = delta > 0 ? '+' : '';
    const isPositive = invertColor ? delta <= 0 : delta >= 0;
    return {
      text: `${arrow} ${sign}${rounded}%`,
      isPositive,
    };
  }

  function getStatusClass(status) {
    switch (status) {
      case 'Новый':
        return { pill: 'status-pill--new', select: 'status-new' };
      case 'В работе':
        return { pill: 'status-pill--progress', select: 'status-progress' };
      case 'Оплачен':
        return { pill: 'status-pill--paid', select: 'status-paid' };
      case 'Отказ':
      default:
        return { pill: 'status-pill--rejected', select: 'status-rejected' };
    }
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'С';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  // --- Toast уведомления ---
  function showToast(title, message = '', variant = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast--${variant}`;
    toast.innerHTML = `
      <div class="toast-body">
        <div class="toast-title">${escapeHtml(title)}</div>
        ${message ? `<div class="toast-msg">${escapeHtml(message)}</div>` : ''}
      </div>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(12px)';
      toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3400);
  }

  // --- Модальные окна ---
  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('hidden');
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('hidden');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach((el) => el.classList.add('hidden'));
  }

  // --- Навигация и тема ---
  function setSection(sectionName) {
    if (!SECTION_TITLES[sectionName]) return;
    state.section = sectionName;

    document.getElementById('topbarTitle').textContent = SECTION_TITLES[sectionName];

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === sectionName);
    });

    document.querySelectorAll('.page-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${sectionName}`);
    });

    // Закрываем мобильное меню
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');

    renderCurrentSection();
  }

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const toggle = document.getElementById('themeToggle');
    if (toggle) {
      toggle.setAttribute('aria-checked', String(isDark));
    }
  }

  function renderCurrentSection() {
    if (state.section === 'dashboard') renderDashboard();
    else if (state.section === 'clients') renderClients();
    else if (state.section === 'finance') renderFinance();
    else if (state.section === 'employees') renderEmployees();
  }

  function renderAll() {
    renderDashboard();
    renderClients();
    renderFinance();
    renderEmployees();
  }

  // --- Рендер Дашборда ---
  function renderDashboard() {
    const metrics = DeloStorage.getDashboardMetrics(state.dashboardPeriod);

    document.getElementById('kpiRevenue').textContent = formatSoums(metrics.revenue);
    document.getElementById('kpiExpense').textContent = formatSoums(metrics.expense);
    document.getElementById('kpiProfit').textContent = formatSoums(metrics.profit);
    document.getElementById('kpiClients').textContent = String(metrics.activeClients);

    const revBadge = formatDeltaBadge(metrics.revenueDelta, false);
    const expBadge = formatDeltaBadge(metrics.expenseDelta, true);
    const profBadge = formatDeltaBadge(metrics.profitDelta, false);

    const revEl = document.getElementById('kpiRevenueDelta');
    revEl.textContent = revBadge.text;
    revEl.className = `kpi-delta ${revBadge.isPositive ? 'positive' : 'negative'}`;

    const expEl = document.getElementById('kpiExpenseDelta');
    expEl.textContent = expBadge.text;
    expEl.className = `kpi-delta ${expBadge.isPositive ? 'positive' : 'negative'}`;

    const profEl = document.getElementById('kpiProfitDelta');
    profEl.textContent = profBadge.text;
    profEl.className = `kpi-delta ${profBadge.isPositive ? 'positive' : 'negative'}`;

    const cliEl = document.getElementById('kpiClientsDelta');
    cliEl.textContent = `в работе: ${metrics.inWorkClients}`;
    cliEl.className = 'kpi-delta positive';

    // График
    const series = DeloStorage.getMonthlyChartSeries(state.chartMonths);
    const canvas = document.getElementById('financeBarChart');
    DeloCharts.renderFinanceChart(canvas, series);

    // Последние 5 операций
    const recentOps = DeloStorage.getTransactions().slice(0, 5);
    const recentContainer = document.getElementById('dashboardRecentOps');
    if (recentOps.length === 0) {
      recentContainer.innerHTML = '<div class="empty-state">Операций пока нет</div>';
    } else {
      recentContainer.innerHTML = recentOps
        .map((tx) => {
          const isIncome = tx.type === 'income';
          const sign = isIncome ? '+' : '-';
          const iconSvg = isIncome
            ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7 7 17"/><path d="M17 17H7V7"/></svg>'
            : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>';

          return `
            <div class="recent-op-row">
              <div class="recent-op-left">
                <span class="op-badge-icon ${isIncome ? 'income' : 'expense'}" aria-hidden="true">${iconSvg}</span>
                <div class="op-info">
                  <div class="op-title">${escapeHtml(tx.title)}</div>
                  <div class="op-meta">${escapeHtml(formatShortDate(tx.date))} · ${escapeHtml(tx.category)}</div>
                </div>
              </div>
              <span class="amount-pill ${isIncome ? 'income' : 'expense'}">${sign}${formatSoums(tx.amount)}</span>
            </div>
          `;
        })
        .join('');
    }

    // Активные сделки (таблица)
    const clients = DeloStorage.getClients();
    const employees = DeloStorage.getEmployees();
    const empMap = new Map(employees.map((e) => [e.id, e.name]));

    const previewDeals = clients.slice(0, 5);
    document.getElementById('dashboardDealsCount').textContent = String(clients.length);

    const dealsBody = document.getElementById('dashboardDealsBody');
    if (previewDeals.length === 0) {
      dealsBody.innerHTML = '<tr><td colspan="5" class="empty-state">Сделок пока нет</td></tr>';
    } else {
      dealsBody.innerHTML = previewDeals
        .map((cli) => {
          const st = getStatusClass(cli.status);
          const owner = empMap.get(cli.employeeId) || 'Не назначен';
          return `
            <tr>
              <td><span class="cell-strong">${escapeHtml(cli.company)}</span></td>
              <td>${escapeHtml(cli.contact)}</td>
              <td>
                <span class="status-pill ${st.pill}">
                  <span class="status-dot"></span>
                  ${escapeHtml(cli.status)}
                </span>
              </td>
              <td class="text-right cell-amount">${formatSoums(cli.amount)}</td>
              <td>${escapeHtml(owner)}</td>
            </tr>
          `;
        })
        .join('');
    }
  }

  // --- Рендер Клиентов (CRM) ---
  function renderClients() {
    const allClients = DeloStorage.getClients();
    const employees = DeloStorage.getEmployees();
    const empMap = new Map(employees.map((e) => [e.id, e.name]));

    // Счётчики по статусам
    const counts = { all: allClients.length, Новый: 0, 'В работе': 0, Оплачен: 0, Отказ: 0 };
    allClients.forEach((c) => {
      if (counts[c.status] !== undefined) counts[c.status] += 1;
    });

    Object.entries(counts).forEach(([status, count]) => {
      const badge = document.querySelector(`[data-count-status="${status}"]`);
      if (badge) badge.textContent = String(count);
    });

    const query = state.clientSearch.trim().toLowerCase();
    const filtered = allClients.filter((c) => {
      const matchStatus = state.clientFilterStatus === 'all' || c.status === state.clientFilterStatus;
      const matchQuery =
        !query ||
        c.company.toLowerCase().includes(query) ||
        c.contact.toLowerCase().includes(query) ||
        (c.notes || '').toLowerCase().includes(query);
      return matchStatus && matchQuery;
    });

    const tbody = document.getElementById('clientsTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Клиенты по заданным фильтрам не найдены</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((cli) => {
        const st = getStatusClass(cli.status);
        const owner = empMap.get(cli.employeeId) || 'Не назначен';
        const subInfo = [cli.phone, cli.email].filter(Boolean).join(' · ');

        return `
          <tr>
            <td>
              <div class="cell-strong">${escapeHtml(cli.company)}</div>
              ${subInfo ? `<div class="cell-sub">${escapeHtml(subInfo)}</div>` : ''}
            </td>
            <td>${escapeHtml(cli.contact)}</td>
            <td>
              <select
                class="inline-status-select ${st.select}"
                data-client-status-id="${escapeHtml(cli.id)}"
                aria-label="Статус клиента ${escapeHtml(cli.company)}"
              >
                ${DeloStorage.CLIENT_STATUSES.map(
                  (opt) => `<option value="${escapeHtml(opt)}" ${cli.status === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`
                ).join('')}
              </select>
            </td>
            <td class="text-right cell-amount">${formatSoums(cli.amount)}</td>
            <td>${escapeHtml(owner)}</td>
            <td class="text-right">
              <div class="row-actions">
                <button type="button" class="icon-btn" data-edit-client="${escapeHtml(cli.id)}" title="Редактировать" aria-label="Редактировать">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                </button>
                <button type="button" class="icon-btn icon-btn--danger" data-delete-client="${escapeHtml(cli.id)}" title="Удалить" aria-label="Удалить">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function populateEmployeeSelect(selectEl, selectedId = '') {
    const employees = DeloStorage.getEmployees();
    selectEl.innerHTML = employees
      .map((emp) => `<option value="${escapeHtml(emp.id)}" ${emp.id === selectedId ? 'selected' : ''}>${escapeHtml(emp.name)} — ${escapeHtml(emp.role)}</option>`)
      .join('');
  }

  function populateClientSelect(selectEl, selectedId = '') {
    const clients = DeloStorage.getClients();
    selectEl.innerHTML =
      '<option value="">Без привязки к клиенту</option>' +
      clients
        .map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${escapeHtml(c.company)} (${escapeHtml(c.contact)})</option>`)
        .join('');
  }

  function openClientModal(client = null) {
    const form = document.getElementById('clientForm');
    form.reset();

    const titleEl = document.getElementById('clientModalTitle');
    const submitBtn = document.getElementById('clientSubmitBtn');
    const empSelect = document.getElementById('clientEmployeeField');

    if (client) {
      titleEl.textContent = 'Редактировать клиента';
      submitBtn.textContent = 'Сохранить изменения';
      document.getElementById('clientIdField').value = client.id;
      document.getElementById('clientCompanyField').value = client.company;
      document.getElementById('clientContactField').value = client.contact;
      document.getElementById('clientPhoneField').value = client.phone || '';
      document.getElementById('clientEmailField').value = client.email || '';
      document.getElementById('clientAmountField').value = client.amount;
      document.getElementById('clientStatusField').value = client.status;
      document.getElementById('clientNotesField').value = client.notes || '';
      populateEmployeeSelect(empSelect, client.employeeId);
    } else {
      titleEl.textContent = 'Новый клиент';
      submitBtn.textContent = 'Создать клиента';
      document.getElementById('clientIdField').value = '';
      document.getElementById('clientStatusField').value = 'Новый';
      populateEmployeeSelect(empSelect);
    }

    openModal('clientModal');
  }

  // --- Рендер Финансов ---
  function getFilteredTransactions() {
    const all = DeloStorage.getTransactions();
    const query = state.financeSearch.trim().toLowerCase();

    return all.filter((tx) => {
      const matchType = state.financeFilterType === 'all' || tx.type === state.financeFilterType;
      const matchCat = state.financeFilterCategory === 'all' || tx.category === state.financeFilterCategory;
      const matchQuery =
        !query ||
        tx.title.toLowerCase().includes(query) ||
        tx.category.toLowerCase().includes(query) ||
        (tx.clientNameSnapshot || '').toLowerCase().includes(query);
      return matchType && matchCat && matchQuery;
    });
  }

  function renderFinance() {
    const filtered = getFilteredTransactions();
    const clients = DeloStorage.getClients();
    const clientMap = new Map(clients.map((c) => [c.id, c.company]));

    const totalIncome = filtered
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const totalExpense = filtered
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const balance = totalIncome - totalExpense;

    document.getElementById('finSummaryIncome').textContent = `+${formatSoums(totalIncome)}`;
    document.getElementById('finSummaryExpense').textContent = `-${formatSoums(totalExpense)}`;

    const balanceEl = document.getElementById('finSummaryBalance');
    balanceEl.textContent = `${balance >= 0 ? '' : '-'}${formatSoums(Math.abs(balance))}`;
    balanceEl.className = `mini-stat-val ${balance >= 0 ? 'text-green' : 'text-rose'}`;

    const tbody = document.getElementById('financeTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Операции по заданным фильтрам не найдены</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((tx) => {
        const isIncome = tx.type === 'income';
        const clientLabel = tx.clientId ? clientMap.get(tx.clientId) || tx.clientNameSnapshot : tx.clientNameSnapshot;

        return `
          <tr>
            <td>${escapeHtml(formatFullDate(tx.date))}</td>
            <td>
              <div class="cell-strong">${escapeHtml(tx.title)}</div>
              ${clientLabel ? `<div class="linked-client-tag">Клиент: ${escapeHtml(clientLabel)}</div>` : ''}
            </td>
            <td><span class="category-badge">${escapeHtml(tx.category)}</span></td>
            <td>
              <span class="status-pill ${isIncome ? 'status-pill--paid' : 'status-pill--rejected'}">
                <span class="status-dot"></span>
                ${isIncome ? 'Приход' : 'Расход'}
              </span>
            </td>
            <td class="text-right">
              <span class="amount-pill ${isIncome ? 'income' : 'expense'}">
                ${isIncome ? '+' : '-'}${formatSoums(tx.amount)}
              </span>
            </td>
            <td class="text-right">
              <button type="button" class="icon-btn icon-btn--danger" data-delete-tx="${escapeHtml(tx.id)}" title="Удалить операцию" aria-label="Удалить операцию">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function exportFinanceToCsv() {
    const rows = getFilteredTransactions();
    if (rows.length === 0) {
      showToast('Нечего экспортировать', 'Нет операций по текущему фильтру', 'warning');
      return;
    }

    const clients = DeloStorage.getClients();
    const clientMap = new Map(clients.map((c) => [c.id, c.company]));

    const escapeCsvCell = (val) => {
      const str = String(val ?? '');
      if (/[;"\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const header = ['Дата', 'Название', 'Категория', 'Тип', 'Сумма (сум)', 'Клиент'];
    const lines = [header.map(escapeCsvCell).join(';')];

    rows.forEach((tx) => {
      const clientName = tx.clientId ? clientMap.get(tx.clientId) || tx.clientNameSnapshot || '' : tx.clientNameSnapshot || '';
      const line = [
        formatFullDate(tx.date),
        tx.title,
        tx.category,
        tx.type === 'income' ? 'Приход' : 'Расход',
        tx.type === 'income' ? tx.amount : -tx.amount,
        clientName,
      ];
      lines.push(line.map(escapeCsvCell).join(';'));
    });

    // UTF-8 BOM (\uFEFF) для корректного открытия кириллицы в Microsoft Excel
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `delo-finance-${DeloStorage.todayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Экспорт завершён', `Выгружено операций: ${rows.length}`, 'success');
  }

  // --- Рендер Сотрудников ---
  function renderEmployees() {
    const employees = DeloStorage.getEmployees();
    const grid = document.getElementById('employeesGrid');

    if (employees.length === 0) {
      grid.innerHTML = '<div class="card empty-state">Список сотрудников пуст</div>';
      return;
    }

    grid.innerHTML = employees
      .map((emp) => {
        const stats = DeloStorage.getEmployeeStats(emp.id);
        const tasks = Array.isArray(emp.tasks) ? emp.tasks : [];
        const doneCount = tasks.filter((t) => t.done).length;

        return `
          <article class="card employee-card">
            <div class="emp-head">
              <span class="emp-avatar" style="background-color: ${escapeHtml(emp.avatarColor || '#4F46E5')}">
                ${escapeHtml(getInitials(emp.name))}
              </span>
              <div>
                <h3 class="emp-name">${escapeHtml(emp.name)}</h3>
                <div class="emp-role">${escapeHtml(emp.role)}${emp.phone ? ` · ${escapeHtml(emp.phone)}` : ''}</div>
              </div>
            </div>

            <div class="emp-metrics">
              <div>
                <span class="emp-metric-label">Выручка (закрыто)</span>
                <span class="emp-metric-value">${formatSoums(stats.revenue)}</span>
              </div>
              <div>
                <span class="emp-metric-label">Сделки (оплач. / актив.)</span>
                <span class="emp-metric-value">${stats.closedCount} / ${stats.activeCount}</span>
              </div>
            </div>

            <div>
              <div class="emp-tasks-header">
                <span>Чек-лист задач</span>
                <span>${doneCount} / ${tasks.length}</span>
              </div>

              <div class="emp-task-list">
                ${
                  tasks.length === 0
                    ? '<div class="cell-sub">Задач пока нет — добавьте первую ниже</div>'
                    : tasks
                        .map(
                          (task) => `
                            <div class="emp-task-item ${task.done ? 'done' : ''}">
                              <label class="emp-task-label">
                                <input
                                  type="checkbox"
                                  class="emp-task-checkbox"
                                  data-toggle-task-emp="${escapeHtml(emp.id)}"
                                  data-toggle-task-id="${escapeHtml(task.id)}"
                                  ${task.done ? 'checked' : ''}
                                />
                                <span class="emp-task-text">${escapeHtml(task.text)}</span>
                              </label>
                              <button
                                type="button"
                                class="icon-btn icon-btn--danger"
                                data-delete-task-emp="${escapeHtml(emp.id)}"
                                data-delete-task-id="${escapeHtml(task.id)}"
                                title="Удалить задачу"
                                aria-label="Удалить задачу"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                                  <line x1="18" y1="6" x2="6" y2="18" />
                                  <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                              </button>
                            </div>
                          `
                        )
                        .join('')
                }
              </div>

              <form class="emp-add-task-form" data-add-task-form="${escapeHtml(emp.id)}">
                <input
                  type="text"
                  class="input"
                  placeholder="Новая задача для ${escapeHtml(emp.name.split(' ')[0])}..."
                  required
                />
                <button type="submit" class="btn btn-outline btn-sm">Добавить</button>
              </form>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // --- Глобальный поиск ---
  function renderGlobalSearchResults(query) {
    const dropdown = document.getElementById('globalSearchDropdown');
    const q = query.trim().toLowerCase();

    if (!q) {
      dropdown.classList.add('hidden');
      dropdown.innerHTML = '';
      return;
    }

    const matches = [];
    DeloStorage.getClients().forEach((c) => {
      if (c.company.toLowerCase().includes(q) || c.contact.toLowerCase().includes(q)) {
        matches.push({
          title: c.company,
          sub: `${c.contact} · ${formatSoums(c.amount)}`,
          tag: 'Клиент',
          section: 'clients',
          query: c.company,
        });
      }
    });

    DeloStorage.getTransactions().forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) {
        matches.push({
          title: t.title,
          sub: `${formatFullDate(t.date)} · ${t.type === 'income' ? '+' : '-'}${formatSoums(t.amount)}`,
          tag: 'Финансы',
          section: 'finance',
          query: t.title,
        });
      }
    });

    DeloStorage.getEmployees().forEach((e) => {
      if (e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q)) {
        matches.push({
          title: e.name,
          sub: e.role,
          tag: 'Сотрудник',
          section: 'employees',
          query: '',
        });
      }
    });

    const top = matches.slice(0, 8);
    if (top.length === 0) {
      dropdown.innerHTML = '<div class="search-empty">Ничего не найдено</div>';
    } else {
      dropdown.innerHTML = top
        .map(
          (item) => `
            <button
              type="button"
              class="search-result-item"
              data-search-section="${escapeHtml(item.section)}"
              data-search-query="${escapeHtml(item.query)}"
            >
              <div>
                <div class="search-result-title">${escapeHtml(item.title)}</div>
                <div class="search-result-sub">${escapeHtml(item.sub)}</div>
              </div>
              <span class="search-result-tag">${escapeHtml(item.tag)}</span>
            </button>
          `
        )
        .join('');
    }
    dropdown.classList.remove('hidden');
  }

  // --- Модалка новой операции ---
  function openTxModal() {
    const form = document.getElementById('txModalForm');
    form.reset();
    document.getElementById('txDateField').value = DeloStorage.todayISO();
    populateClientSelect(document.getElementById('txClientField'));
    openModal('txModal');
  }

  // --- Подписки на события ---
  function bindEvents() {
    // Навигация в сайдбаре и логотипе
    document.querySelectorAll('[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => setSection(btn.dataset.section));
    });

    document.querySelectorAll('[data-route]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        setSection(link.dataset.route);
      });
    });

    // Ссылки-переходы внутри дашборда ("Все операции ->", "Все сделки ->")
    document.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => setSection(btn.dataset.go));
    });

    // Мобильное меню
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('open');
    });
    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    });

    // Переключение темы
    document.getElementById('themeToggle').addEventListener('click', () => {
      const current = DeloStorage.getTheme();
      const next = DeloStorage.setTheme(current === 'dark' ? 'light' : 'dark');
      applyTheme(next);
      if (state.section === 'dashboard') {
        renderDashboard();
      }
      showToast(
        next === 'dark' ? 'Тёмная тема включена' : 'Светлая тема включена',
        'Настройка сохранена',
        'info'
      );
    });

    // Сброс демо-данных
    document.getElementById('resetDemoBtn').addEventListener('click', () => {
      DeloStorage.resetDemoData();
      state.clientFilterStatus = 'all';
      state.clientSearch = '';
      state.financeFilterType = 'all';
      state.financeFilterCategory = 'all';
      state.financeSearch = '';
      document.getElementById('clientSearchInput').value = '';
      document.getElementById('financeSearchInput').value = '';
      document.getElementById('financeCategoryFilter').value = 'all';
      renderAll();
      showToast('Демо-данные восстановлены', 'Исходное состояние базы загружено', 'success');
    });

    // Дашборд: период KPI и табы графика
    document.getElementById('dashboardPeriodSelect').addEventListener('change', (e) => {
      state.dashboardPeriod = e.target.value;
      renderDashboard();
    });

    document.getElementById('chartRangeTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-months]');
      if (!btn) return;
      state.chartMonths = Number(btn.dataset.months) || 6;
      document.querySelectorAll('#chartRangeTabs .seg-btn').forEach((el) => {
        const active = el === btn;
        el.classList.toggle('active', active);
        el.setAttribute('aria-selected', String(active));
      });
      renderDashboard();
    });

    // Глобальный поиск + Cmd/Ctrl+K
    const globalSearchInput = document.getElementById('globalSearchInput');
    const globalSearchDropdown = document.getElementById('globalSearchDropdown');

    globalSearchInput.addEventListener('input', (e) => {
      renderGlobalSearchResults(e.target.value);
    });

    globalSearchDropdown.addEventListener('click', (e) => {
      const item = e.target.closest('.search-result-item');
      if (!item) return;
      const targetSection = item.dataset.searchSection;
      const q = item.dataset.searchQuery || '';

      if (targetSection === 'clients') {
        state.clientSearch = q;
        document.getElementById('clientSearchInput').value = q;
      } else if (targetSection === 'finance') {
        state.financeSearch = q;
        document.getElementById('financeSearchInput').value = q;
      }

      globalSearchDropdown.classList.add('hidden');
      globalSearchInput.value = '';
      setSection(targetSection);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#globalSearchWrap')) {
        globalSearchDropdown.classList.add('hidden');
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        globalSearchInput.focus();
      } else if (e.key === 'Escape') {
        globalSearchDropdown.classList.add('hidden');
        closeAllModals();
      }
    });

    // Закрытие модалок по кнопкам и фону
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.add('hidden');
      });
    });

    // Кнопки "+ Добавить операцию"
    document.getElementById('globalAddTxBtn').addEventListener('click', openTxModal);
    document.getElementById('financeAddTxBtn').addEventListener('click', openTxModal);

    // Модалка новой транзакции
    document.getElementById('txModalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        const tx = DeloStorage.createTransaction({
          type: document.getElementById('txTypeField').value,
          category: document.getElementById('txCategoryField').value,
          title: document.getElementById('txTitleField').value,
          amount: document.getElementById('txAmountField').value,
          date: document.getElementById('txDateField').value,
          clientId: document.getElementById('txClientField').value || null,
        });
        closeModal('txModal');
        renderAll();
        showToast(
          'Операция добавлена',
          `${tx.title} · ${tx.type === 'income' ? '+' : '-'}${formatSoums(tx.amount)}`,
          'success'
        );
      } catch (err) {
        showToast('Ошибка валидации', err.message, 'error');
      }
    });

    // Быстрая форма добавления в разделе Финансы
    document.getElementById('inlineTxDate').value = DeloStorage.todayISO();
    document.getElementById('inlineTxForm').addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        const tx = DeloStorage.createTransaction({
          type: document.getElementById('inlineTxType').value,
          title: document.getElementById('inlineTxTitle').value,
          category: document.getElementById('inlineTxCategory').value,
          amount: document.getElementById('inlineTxAmount').value,
          date: document.getElementById('inlineTxDate').value,
        });
        e.target.reset();
        document.getElementById('inlineTxDate').value = DeloStorage.todayISO();
        renderAll();
        showToast(
          'Операция сохранена',
          `${tx.title} (${tx.type === 'income' ? '+' : '-'}${formatSoums(tx.amount)})`,
          'success'
        );
      } catch (err) {
        showToast('Ошибка', err.message, 'error');
      }
    });

    // Фильтры Финансы
    document.getElementById('financeTypeFilters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      state.financeFilterType = btn.dataset.type;
      document.querySelectorAll('#financeTypeFilters .filter-pill').forEach((el) => {
        el.classList.toggle('active', el === btn);
      });
      renderFinance();
    });

    document.getElementById('financeCategoryFilter').addEventListener('change', (e) => {
      state.financeFilterCategory = e.target.value;
      renderFinance();
    });

    document.getElementById('financeSearchInput').addEventListener('input', (e) => {
      state.financeSearch = e.target.value;
      renderFinance();
    });

    document.getElementById('exportCsvBtn').addEventListener('click', exportFinanceToCsv);

    // Удаление транзакции из таблицы
    document.getElementById('financeTableBody').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-tx]');
      if (!delBtn) return;
      const txId = delBtn.dataset.deleteTx;
      const tx = DeloStorage.getTransactions().find((t) => t.id === txId);
      if (!tx) return;

      state.pendingDelete = { kind: 'transaction', id: txId };
      document.getElementById('deleteModalTitle').textContent = 'Удалить операцию?';
      document.getElementById('deleteModalText').textContent =
        `Операция «${tx.title}» на сумму ${formatSoums(tx.amount)} будет удалена из журнала.`;
      openModal('deleteModal');
    });

    // Клиенты: фильтры и поиск
    document.getElementById('clientStatusFilters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-status]');
      if (!btn) return;
      state.clientFilterStatus = btn.dataset.status;
      document.querySelectorAll('#clientStatusFilters .filter-pill').forEach((el) => {
        el.classList.toggle('active', el === btn);
      });
      renderClients();
    });

    document.getElementById('clientSearchInput').addEventListener('input', (e) => {
      state.clientSearch = e.target.value;
      renderClients();
    });

    document.getElementById('openNewClientBtn').addEventListener('click', () => openClientModal(null));

    // Клиенты: действия в таблице (быстрая смена статуса, редактирование, удаление)
    const clientsTableBody = document.getElementById('clientsTableBody');
    clientsTableBody.addEventListener('change', (e) => {
      const select = e.target.closest('[data-client-status-id]');
      if (!select) return;
      const id = select.dataset.clientStatusId;
      const newStatus = select.value;

      try {
        const { client, autoTransaction } = DeloStorage.updateClient(id, { status: newStatus });
        renderAll();
        if (autoTransaction) {
          showToast(
            'Сделка оплачена!',
            `Клиент «${client.company}» → автоматически создан приход +${formatSoums(autoTransaction.amount)}`,
            'success'
          );
        } else {
          showToast('Статус обновлён', `${client.company}: «${client.status}»`, 'info');
        }
      } catch (err) {
        showToast('Ошибка обновления', err.message, 'error');
        renderClients();
      }
    });

    clientsTableBody.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-client]');
      if (editBtn) {
        const client = DeloStorage.getClients().find((c) => c.id === editBtn.dataset.editClient);
        if (client) openClientModal(client);
        return;
      }

      const delBtn = e.target.closest('[data-delete-client]');
      if (delBtn) {
        const client = DeloStorage.getClients().find((c) => c.id === delBtn.dataset.deleteClient);
        if (!client) return;
        state.pendingDelete = { kind: 'client', id: client.id };
        document.getElementById('deleteModalTitle').textContent = 'Удалить клиента?';
        document.getElementById('deleteModalText').textContent =
          `Карточка клиента «${client.company}» будет удалена. Уже проведённые финансовые операции сохранятся в отчётах.`;
        openModal('deleteModal');
      }
    });

    // Форма создания/редактирования клиента
    document.getElementById('clientForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('clientIdField').value.trim();
      const payload = {
        company: document.getElementById('clientCompanyField').value,
        contact: document.getElementById('clientContactField').value,
        phone: document.getElementById('clientPhoneField').value,
        email: document.getElementById('clientEmailField').value,
        amount: document.getElementById('clientAmountField').value,
        status: document.getElementById('clientStatusField').value,
        employeeId: document.getElementById('clientEmployeeField').value,
        notes: document.getElementById('clientNotesField').value,
      };

      try {
        if (id) {
          const { client, autoTransaction } = DeloStorage.updateClient(id, payload);
          closeModal('clientModal');
          renderAll();
          if (autoTransaction) {
            showToast(
              'Клиент обновлён и оплачен',
              `Автоматически добавлен приход +${formatSoums(autoTransaction.amount)}`,
              'success'
            );
          } else {
            showToast('Данные клиента сохранены', client.company, 'success');
          }
        } else {
          const { client, autoTransaction } = DeloStorage.createClient(payload);
          closeModal('clientModal');
          renderAll();
          if (autoTransaction) {
            showToast(
              'Клиент создан со статусом «Оплачен»',
              `Автоматически добавлен приход +${formatSoums(autoTransaction.amount)}`,
              'success'
            );
          } else {
            showToast('Клиент добавлен', client.company, 'success');
          }
        }
      } catch (err) {
        showToast('Проверьте поля', err.message, 'error');
      }
    });

    // Подтверждение удаления (Клиент / Транзакция)
    document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
      if (!state.pendingDelete) return;
      const { kind, id } = state.pendingDelete;

      try {
        if (kind === 'client') {
          DeloStorage.deleteClient(id);
          showToast('Клиент удалён', 'Список сделок обновлён', 'info');
        } else if (kind === 'transaction') {
          DeloStorage.deleteTransaction(id);
          showToast('Операция удалена', 'Показатели пересчитаны', 'info');
        }
        state.pendingDelete = null;
        closeModal('deleteModal');
        renderAll();
      } catch (err) {
        showToast('Ошибка удаления', err.message, 'error');
      }
    });

    // Сотрудники: добавление сотрудника, чек-лист задач
    document.getElementById('openNewEmployeeBtn').addEventListener('click', () => {
      document.getElementById('employeeForm').reset();
      openModal('employeeModal');
    });

    document.getElementById('employeeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        const emp = DeloStorage.createEmployee({
          name: document.getElementById('empNameField').value,
          role: document.getElementById('empRoleField').value,
          phone: document.getElementById('empPhoneField').value,
        });
        closeModal('employeeModal');
        renderAll();
        showToast('Сотрудник добавлен', emp.name, 'success');
      } catch (err) {
        showToast('Ошибка', err.message, 'error');
      }
    });

    const employeesGrid = document.getElementById('employeesGrid');
    employeesGrid.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-toggle-task-emp]');
      if (!cb) return;
      const empId = cb.dataset.toggleTaskEmp;
      const taskId = cb.dataset.toggleTaskId;
      try {
        const task = DeloStorage.toggleEmployeeTask(empId, taskId);
        renderEmployees();
        showToast(
          task.done ? 'Задача выполнена' : 'Задача возвращена в работу',
          task.text,
          task.done ? 'success' : 'info'
        );
      } catch (err) {
        showToast('Ошибка', err.message, 'error');
      }
    });

    employeesGrid.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-task-emp]');
      if (!delBtn) return;
      try {
        DeloStorage.deleteEmployeeTask(delBtn.dataset.deleteTaskEmp, delBtn.dataset.deleteTaskId);
        renderEmployees();
        showToast('Задача удалена', '', 'info');
      } catch (err) {
        showToast('Ошибка', err.message, 'error');
      }
    });

    employeesGrid.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-add-task-form]');
      if (!form) return;
      e.preventDefault();
      const input = form.querySelector('input');
      try {
        const task = DeloStorage.addEmployeeTask(form.dataset.addTaskForm, input.value);
        renderEmployees();
        showToast('Задача добавлена', task.text, 'success');
      } catch (err) {
        showToast('Ошибка', err.message, 'error');
      }
    });
  }

  // --- Инициализация ---
  function init() {
    DeloStorage.ensureSeeded();
    applyTheme(DeloStorage.getTheme());
    bindEvents();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();

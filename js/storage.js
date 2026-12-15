/**
 * storage.js — Клиентский слой данных (localStorage) для Дело. CRM и финансы.
 * Обеспечивает CRUD, валидацию, связи (Клиенты <-> Транзакции <-> Сотрудники)
 * и автоматическое наполнение демо-данными при первом запуске.
 */
const DeloStorage = (() => {
  const KEYS = {
    EMPLOYEES: 'delo_crm_employees',
    CLIENTS: 'delo_crm_clients',
    TRANSACTIONS: 'delo_crm_transactions',
    SEEDED: 'delo_crm_seeded_v1',
    THEME: 'delo_crm_theme',
  };

  const CLIENT_STATUSES = ['Новый', 'В работе', 'Оплачен', 'Отказ'];
  const TX_TYPES = ['income', 'expense'];
  const TX_CATEGORIES = ['Продажи', 'Закупка', 'Зарплаты', 'Реклама', 'Аренда'];

  function generateId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function monthDateISO(monthsAgo, day) {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
    const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const safeDay = Math.min(day, maxDay);
    target.setDate(safeDay);
    return toISODate(target);
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) || (parsed && typeof parsed === 'object') ? parsed : fallback;
    } catch (err) {
      console.error('Ошибка чтения localStorage:', key, err);
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.error('Ошибка записи localStorage:', key, err);
      throw new Error('Не удалось сохранить данные в localStorage');
    }
  }

  function createDemoData() {
    const now = new Date();
    const currentDay = now.getDate();

    const employees = [
      {
        id: 'emp_1',
        name: 'Мария Волкова',
        role: 'Старший менеджер',
        phone: '+998 90 412-18-05',
        avatarColor: '#4F46E5',
        tasks: [
          { id: 't_101', text: 'Согласовать макеты с ООО «Север Студио»', done: false },
          { id: 't_102', text: 'Отправить закрывающие документы «Бюро Форм»', done: true },
          { id: 't_103', text: 'Подготовить КП на доработку сайта', done: false },
        ],
      },
      {
        id: 'emp_2',
        name: 'Илья Соколов',
        role: 'Менеджер по продажам',
        phone: '+998 91 740-22-91',
        avatarColor: '#0EA5E9',
        tasks: [
          { id: 't_201', text: 'Провести созвон с ИП Орлов по брифу', done: false },
          { id: 't_202', text: 'Обновить карточки новых лидов за неделю', done: true },
        ],
      },
      {
        id: 'emp_3',
        name: 'Олег Кузнецов',
        role: 'Аккаунт-менеджер',
        phone: '+998 93 508-64-12',
        avatarColor: '#10B981',
        tasks: [
          { id: 't_301', text: 'Запросить обратную связь по причине отказа «Вектор»', done: true },
          { id: 't_302', text: 'Продлить контракт с ООО «Текстиль Плюс»', done: false },
        ],
      },
    ];

    const clients = [
      {
        id: 'cli_1',
        company: 'ООО «Север Студио»',
        contact: 'Анна Морозова',
        phone: '+998 90 111-22-33',
        email: 'anna@severstudio.uz',
        status: 'В работе',
        amount: 12500000,
        employeeId: 'emp_1',
        notes: 'Разработка корпоративного портала и интеграция CRM',
        createdAt: monthDateISO(0, Math.max(1, currentDay - 6)),
        paidTransactionId: null,
      },
      {
        id: 'cli_2',
        company: 'ИП Орлов',
        contact: 'Дмитрий Орлов',
        phone: '+998 91 234-56-78',
        email: 'orlov@mail.uz',
        status: 'Новый',
        amount: 6850000,
        employeeId: 'emp_2',
        notes: 'Лендинг и настройка контекстной рекламы',
        createdAt: monthDateISO(0, Math.max(1, currentDay - 3)),
        paidTransactionId: null,
      },
      {
        id: 'cli_3',
        company: 'ООО «Бюро Форм»',
        contact: 'Елена Белова',
        phone: '+998 93 345-67-89',
        email: 'belova@buroform.uz',
        status: 'Оплачен',
        amount: 8400000,
        employeeId: 'emp_1',
        notes: 'Оплата по счёту № 108 получена полностью',
        createdAt: monthDateISO(0, Math.max(1, currentDay - 10)),
        paidTransactionId: 'tx_cur_1',
      },
      {
        id: 'cli_4',
        company: 'ООО «Вектор»',
        contact: 'Артём Лебедев',
        phone: '+998 94 456-78-90',
        email: 'artem@vektor.uz',
        status: 'Отказ',
        amount: 4200000,
        employeeId: 'emp_3',
        notes: 'Перенесли запуск проекта на следующий квартал',
        createdAt: monthDateISO(0, Math.max(1, currentDay - 12)),
        paidTransactionId: null,
      },
      {
        id: 'cli_5',
        company: 'ООО «Текстиль Плюс»',
        contact: 'Сардор Рахимов',
        phone: '+998 97 770-44-10',
        email: 'sardor@textileplus.uz',
        status: 'Оплачен',
        amount: 14500000,
        employeeId: 'emp_3',
        notes: 'Годовое сопровождение и автоматизация склада',
        createdAt: monthDateISO(0, Math.max(1, currentDay - 14)),
        paidTransactionId: 'tx_cur_2',
      },
      {
        id: 'cli_6',
        company: 'ЧП «Атлант Логистик»',
        contact: 'Нигора Каримова',
        phone: '+998 90 882-19-00',
        email: 'nigora@atlant.uz',
        status: 'Оплачен',
        amount: 9600000,
        employeeId: 'emp_2',
        notes: 'Аудит воронки продаж и обучение отдела',
        createdAt: monthDateISO(1, 18),
        paidTransactionId: 'tx_m1_1',
      },
    ];

    // Текущий месяц: Выручка = 48 640 000 сум, Расходы = 28 420 000 сум, Прибыль = 20 220 000 сум
    const d0 = Math.max(1, currentDay);
    const transactions = [
      // Текущий месяц (0 мес. назад)
      {
        id: 'tx_cur_1',
        title: 'Оплата по счёту № 108',
        type: 'income',
        category: 'Продажи',
        amount: 8400000,
        date: monthDateISO(0, d0),
        clientId: 'cli_3',
        clientNameSnapshot: 'ООО «Бюро Форм»',
        employeeId: 'emp_1',
        createdAt: Date.now() - 1000 * 60 * 10,
      },
      {
        id: 'tx_cur_3',
        title: 'Аренда офиса',
        type: 'expense',
        category: 'Аренда',
        amount: 3200000,
        date: monthDateISO(0, Math.max(1, d0 - 1)),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 20,
      },
      {
        id: 'tx_cur_4',
        title: 'Предоплата по счёту № 106',
        type: 'income',
        category: 'Продажи',
        amount: 5650000,
        date: monthDateISO(0, Math.max(1, d0 - 2)),
        clientId: 'cli_1',
        clientNameSnapshot: 'ООО «Север Студио»',
        employeeId: 'emp_1',
        createdAt: Date.now() - 1000 * 60 * 30,
      },
      {
        id: 'tx_cur_5',
        title: 'Таргетированная реклама',
        type: 'expense',
        category: 'Реклама',
        amount: 2890000,
        date: monthDateISO(0, Math.max(1, d0 - 3)),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 40,
      },
      {
        id: 'tx_cur_2',
        title: 'Закрытие этапа «Текстиль Плюс»',
        type: 'income',
        category: 'Продажи',
        amount: 14500000,
        date: monthDateISO(0, Math.max(1, d0 - 4)),
        clientId: 'cli_5',
        clientNameSnapshot: 'ООО «Текстиль Плюс»',
        employeeId: 'emp_3',
        createdAt: Date.now() - 1000 * 60 * 50,
      },
      {
        id: 'tx_cur_6',
        title: 'Выплата зарплат за месяц',
        type: 'expense',
        category: 'Зарплаты',
        amount: 16800000,
        date: monthDateISO(0, Math.max(1, d0 - 5)),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 60,
      },
      {
        id: 'tx_cur_7',
        title: 'Абонентское обслуживание B2B',
        type: 'income',
        category: 'Продажи',
        amount: 20090000,
        date: monthDateISO(0, Math.max(1, d0 - 7)),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: 'emp_2',
        createdAt: Date.now() - 1000 * 60 * 70,
      },
      {
        id: 'tx_cur_8',
        title: 'Закупка оборудования и лицензий',
        type: 'expense',
        category: 'Закупка',
        amount: 5530000,
        date: monthDateISO(0, Math.max(1, d0 - 8)),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 80,
      },

      // -1 месяц (Выручка 43 270 000, Расходы 29 660 000)
      {
        id: 'tx_m1_1',
        title: 'Аудит воронки «Атлант Логистик»',
        type: 'income',
        category: 'Продажи',
        amount: 9600000,
        date: monthDateISO(1, 22),
        clientId: 'cli_6',
        clientNameSnapshot: 'ЧП «Атлант Логистик»',
        employeeId: 'emp_2',
        createdAt: Date.now() - 1000 * 60 * 200,
      },
      {
        id: 'tx_m1_2',
        title: 'Контрактные поступления (май/пред.)',
        type: 'income',
        category: 'Продажи',
        amount: 33670000,
        date: monthDateISO(1, 14),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: 'emp_1',
        createdAt: Date.now() - 1000 * 60 * 210,
      },
      {
        id: 'tx_m1_3',
        title: 'Зарплатный фонд команды',
        type: 'expense',
        category: 'Зарплаты',
        amount: 17500000,
        date: monthDateISO(1, 10),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 220,
      },
      {
        id: 'tx_m1_4',
        title: 'Закупка расходников и аренда',
        type: 'expense',
        category: 'Аренда',
        amount: 12160000,
        date: monthDateISO(1, 5),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 230,
      },

      // -2 месяца (Выручка 37 100 000, Расходы 25 800 000)
      {
        id: 'tx_m2_1',
        title: 'Продажи и внедрение CRM',
        type: 'income',
        category: 'Продажи',
        amount: 37100000,
        date: monthDateISO(2, 19),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: 'emp_1',
        createdAt: Date.now() - 1000 * 60 * 300,
      },
      {
        id: 'tx_m2_2',
        title: 'ФОТ и рекламные кампании',
        type: 'expense',
        category: 'Реклама',
        amount: 25800000,
        date: monthDateISO(2, 12),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 310,
      },

      // -3 месяца (Выручка 29 400 000, Расходы 23 100 000)
      {
        id: 'tx_m3_1',
        title: 'Оплата по договорам сопровождения',
        type: 'income',
        category: 'Продажи',
        amount: 29400000,
        date: monthDateISO(3, 21),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: 'emp_2',
        createdAt: Date.now() - 1000 * 60 * 400,
      },
      {
        id: 'tx_m3_2',
        title: 'Закупка и аренда офиса',
        type: 'expense',
        category: 'Закупка',
        amount: 23100000,
        date: monthDateISO(3, 9),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 410,
      },

      // -4 месяца (Выручка 31 200 000, Расходы 21 900 000)
      {
        id: 'tx_m4_1',
        title: 'Проектная выручка от клиентов',
        type: 'income',
        category: 'Продажи',
        amount: 31200000,
        date: monthDateISO(4, 16),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: 'emp_3',
        createdAt: Date.now() - 1000 * 60 * 500,
      },
      {
        id: 'tx_m4_2',
        title: 'Зарплаты и накладные расходы',
        type: 'expense',
        category: 'Зарплаты',
        amount: 21900000,
        date: monthDateISO(4, 7),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 510,
      },

      // -5 месяцев (Выручка 26 500 000, Расходы 19 400 000)
      {
        id: 'tx_m5_1',
        title: 'Стартовые продажи периода',
        type: 'income',
        category: 'Продажи',
        amount: 26500000,
        date: monthDateISO(5, 20),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: 'emp_1',
        createdAt: Date.now() - 1000 * 60 * 600,
      },
      {
        id: 'tx_m5_2',
        title: 'Аренда и маркетинг',
        type: 'expense',
        category: 'Аренда',
        amount: 19400000,
        date: monthDateISO(5, 6),
        clientId: null,
        clientNameSnapshot: null,
        employeeId: null,
        createdAt: Date.now() - 1000 * 60 * 610,
      },
    ];

    return { employees, clients, transactions };
  }

  function ensureSeeded() {
    const isSeeded = localStorage.getItem(KEYS.SEEDED);
    if (!isSeeded) {
      resetDemoData();
    }
  }

  function resetDemoData() {
    const demo = createDemoData();
    writeJSON(KEYS.EMPLOYEES, demo.employees);
    writeJSON(KEYS.CLIENTS, demo.clients);
    writeJSON(KEYS.TRANSACTIONS, demo.transactions);
    localStorage.setItem(KEYS.SEEDED, '1');
  }

  // --- Theme ---
  function getTheme() {
    const t = localStorage.getItem(KEYS.THEME);
    return t === 'dark' ? 'dark' : 'light';
  }

  function setTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    localStorage.setItem(KEYS.THEME, next);
    return next;
  }

  // --- Employees CRUD & Tasks ---
  function getEmployees() {
    ensureSeeded();
    return readJSON(KEYS.EMPLOYEES, []);
  }

  function getEmployeeById(id) {
    return getEmployees().find((e) => e.id === id) || null;
  }

  function createEmployee(payload) {
    const name = String(payload.name || '').trim();
    const role = String(payload.role || '').trim();
    if (!name) throw new Error('Укажите имя сотрудника');
    if (!role) throw new Error('Укажите должность сотрудника');

    const palette = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899'];
    const employees = getEmployees();
    const newEmp = {
      id: generateId('emp'),
      name,
      role,
      phone: String(payload.phone || '').trim(),
      avatarColor: palette[employees.length % palette.length],
      tasks: [],
    };
    employees.push(newEmp);
    writeJSON(KEYS.EMPLOYEES, employees);
    return newEmp;
  }

  function addEmployeeTask(employeeId, text) {
    const clean = String(text || '').trim();
    if (!clean) throw new Error('Введите текст задачи');

    const employees = getEmployees();
    const emp = employees.find((e) => e.id === employeeId);
    if (!emp) throw new Error('Сотрудник не найден');

    const task = { id: generateId('task'), text: clean, done: false };
    emp.tasks = Array.isArray(emp.tasks) ? emp.tasks : [];
    emp.tasks.push(task);
    writeJSON(KEYS.EMPLOYEES, employees);
    return task;
  }

  function toggleEmployeeTask(employeeId, taskId) {
    const employees = getEmployees();
    const emp = employees.find((e) => e.id === employeeId);
    if (!emp) throw new Error('Сотрудник не найден');

    const task = (emp.tasks || []).find((t) => t.id === taskId);
    if (!task) throw new Error('Задача не найдена');

    task.done = !task.done;
    writeJSON(KEYS.EMPLOYEES, employees);
    return task;
  }

  function deleteEmployeeTask(employeeId, taskId) {
    const employees = getEmployees();
    const emp = employees.find((e) => e.id === employeeId);
    if (!emp) throw new Error('Сотрудник не найден');

    emp.tasks = (emp.tasks || []).filter((t) => t.id !== taskId);
    writeJSON(KEYS.EMPLOYEES, employees);
  }

  // --- Clients CRUD & Automation ---
  function getClients() {
    ensureSeeded();
    return readJSON(KEYS.CLIENTS, []);
  }

  function validateClientPayload(payload) {
    const company = String(payload.company || '').trim();
    const contact = String(payload.contact || '').trim();
    const amount = Number(payload.amount);
    const status = payload.status;
    const employeeId = payload.employeeId;

    if (!company) throw new Error('Укажите название компании или клиента');
    if (!contact) throw new Error('Укажите контактное лицо');
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Сумма сделки должна быть больше 0');
    if (!CLIENT_STATUSES.includes(status)) throw new Error('Некорректный статус сделки');
    if (!employeeId || !getEmployeeById(employeeId)) throw new Error('Выберите ответственного сотрудника');

    return {
      company,
      contact,
      phone: String(payload.phone || '').trim(),
      email: String(payload.email || '').trim(),
      amount: Math.round(amount),
      status,
      employeeId,
      notes: String(payload.notes || '').trim(),
    };
  }

  function createAutoPaidTransaction(client) {
    return createTransaction({
      title: `Оплата сделки: ${client.company}`,
      type: 'income',
      category: 'Продажи',
      amount: client.amount,
      date: todayISO(),
      clientId: client.id,
      employeeId: client.employeeId,
    });
  }

  function createClient(payload) {
    const valid = validateClientPayload(payload);
    const clients = getClients();

    const newClient = {
      id: generateId('cli'),
      ...valid,
      createdAt: todayISO(),
      paidTransactionId: null,
    };

    clients.unshift(newClient);
    writeJSON(KEYS.CLIENTS, clients);

    let autoTransaction = null;
    if (newClient.status === 'Оплачен') {
      autoTransaction = createAutoPaidTransaction(newClient);
      newClient.paidTransactionId = autoTransaction.id;
      writeJSON(KEYS.CLIENTS, clients);
    }

    return { client: newClient, autoTransaction };
  }

  function updateClient(id, payload) {
    const clients = getClients();
    const index = clients.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Клиент не найден');

    const prev = clients[index];
    const merged = { ...prev, ...payload };
    const valid = validateClientPayload(merged);

    const updated = {
      ...prev,
      ...valid,
    };

    let autoTransaction = null;
    const becamePaid = prev.status !== 'Оплачен' && updated.status === 'Оплачен';
    const existingTx = updated.paidTransactionId
      ? getTransactions().some((t) => t.id === updated.paidTransactionId)
      : false;

    if (becamePaid && !existingTx) {
      autoTransaction = createAutoPaidTransaction(updated);
      updated.paidTransactionId = autoTransaction.id;
    }

    clients[index] = updated;
    writeJSON(KEYS.CLIENTS, clients);

    return { client: updated, autoTransaction };
  }

  function deleteClient(id) {
    const clients = getClients();
    const target = clients.find((c) => c.id === id);
    if (!target) throw new Error('Клиент не найден');

    const nextClients = clients.filter((c) => c.id !== id);
    writeJSON(KEYS.CLIENTS, nextClients);

    // Сохраняем финансовую историю, снимая прямую ссылку на удалённого клиента
    const transactions = getTransactions().map((tx) => {
      if (tx.clientId === id) {
        return {
          ...tx,
          clientId: null,
          clientNameSnapshot: tx.clientNameSnapshot || target.company,
        };
      }
      return tx;
    });
    writeJSON(KEYS.TRANSACTIONS, transactions);
  }

  // --- Transactions CRUD ---
  function getTransactions() {
    ensureSeeded();
    const list = readJSON(KEYS.TRANSACTIONS, []);
    return list.slice().sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  function createTransaction(payload) {
    const title = String(payload.title || '').trim();
    const type = payload.type;
    const category = payload.category;
    const amount = Number(payload.amount);
    const date = String(payload.date || todayISO()).trim();

    if (!title) throw new Error('Укажите название операции');
    if (!TX_TYPES.includes(type)) throw new Error('Некорректный тип операции');
    if (!TX_CATEGORIES.includes(category)) throw new Error('Выберите корректную категорию');
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Сумма операции должна быть больше 0');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Укажите корректную дату');

    let clientId = payload.clientId || null;
    let clientNameSnapshot = null;
    if (clientId) {
      const client = getClients().find((c) => c.id === clientId);
      if (client) {
        clientNameSnapshot = client.company;
      } else {
        clientId = null;
      }
    }

    const employeeId = payload.employeeId && getEmployeeById(payload.employeeId)
      ? payload.employeeId
      : null;

    const transactions = readJSON(KEYS.TRANSACTIONS, []);
    const newTx = {
      id: generateId('tx'),
      title,
      type,
      category,
      amount: Math.round(amount),
      date,
      clientId,
      clientNameSnapshot,
      employeeId,
      createdAt: Date.now(),
    };

    transactions.unshift(newTx);
    writeJSON(KEYS.TRANSACTIONS, transactions);
    return newTx;
  }

  function deleteTransaction(id) {
    const transactions = readJSON(KEYS.TRANSACTIONS, []);
    const exists = transactions.some((t) => t.id === id);
    if (!exists) throw new Error('Операция не найдена');

    const next = transactions.filter((t) => t.id !== id);
    writeJSON(KEYS.TRANSACTIONS, next);

    // Снимаем ссылку у клиента, если транзакция была удалена вручную
    const clients = getClients().map((c) =>
      c.paidTransactionId === id ? { ...c, paidTransactionId: null } : c
    );
    writeJSON(KEYS.CLIENTS, clients);
  }

  // --- Аналитика и расчёты ---
  function getEmployeeStats(employeeId) {
    const clients = getClients().filter((c) => c.employeeId === employeeId);
    const closedDeals = clients.filter((c) => c.status === 'Оплачен');
    const activeDeals = clients.filter((c) => c.status === 'Новый' || c.status === 'В работе');
    const revenue = closedDeals.reduce((sum, c) => sum + Number(c.amount || 0), 0);

    return {
      revenue,
      closedCount: closedDeals.length,
      activeCount: activeDeals.length,
      totalCount: clients.length,
    };
  }

  function filterTransactionsByPeriod(transactions, period) {
    if (period === 'all') return transactions;

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    if (period === 'month') {
      const prefix = `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
      return transactions.filter((tx) => tx.date.startsWith(prefix));
    }

    const monthsBack = period === '3m' ? 2 : 5;
    const start = new Date(curYear, curMonth - monthsBack, 1);
    const startISO = toISODate(start);
    return transactions.filter((tx) => tx.date >= startISO);
  }

  function getPreviousPeriodTransactions(transactions, period) {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    if (period === 'month') {
      const prev = new Date(curYear, curMonth - 1, 1);
      const prefix = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
      return transactions.filter((tx) => tx.date.startsWith(prefix));
    }

    if (period === '3m' || period === '6m') {
      const span = period === '3m' ? 3 : 6;
      const start = toISODate(new Date(curYear, curMonth - (span * 2 - 1), 1));
      const end = toISODate(new Date(curYear, curMonth - span + 1, 0));
      return transactions.filter((tx) => tx.date >= start && tx.date <= end);
    }

    return [];
  }

  function calcDeltaPercent(current, previous) {
    if (!previous || previous === 0) return null;
    return ((current - previous) / Math.abs(previous)) * 100;
  }

  function getDashboardMetrics(period = 'month') {
    const transactions = getTransactions();
    const clients = getClients();

    const currentTxs = filterTransactionsByPeriod(transactions, period);
    const prevTxs = getPreviousPeriodTransactions(transactions, period);

    const sumByType = (list, type) =>
      list.filter((t) => t.type === type).reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const revenue = sumByType(currentTxs, 'income');
    const expense = sumByType(currentTxs, 'expense');
    const profit = revenue - expense;

    const prevRevenue = sumByType(prevTxs, 'income');
    const prevExpense = sumByType(prevTxs, 'expense');
    const prevProfit = prevRevenue - prevExpense;

    const activeClients = clients.filter((c) => c.status !== 'Отказ').length;
    const inWorkClients = clients.filter((c) => c.status === 'В работе' || c.status === 'Новый').length;

    return {
      revenue,
      expense,
      profit,
      activeClients,
      inWorkClients,
      revenueDelta: calcDeltaPercent(revenue, prevRevenue),
      expenseDelta: calcDeltaPercent(expense, prevExpense),
      profitDelta: calcDeltaPercent(profit, prevProfit),
    };
  }

  function getMonthlyChartSeries(monthsCount = 6) {
    const transactions = getTransactions();
    const now = new Date();
    const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

    const buckets = [];
    for (let i = monthsCount - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({
        key,
        label: monthNames[d.getMonth()],
        income: 0,
        expense: 0,
        isCurrent: i === 0,
      });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    transactions.forEach((tx) => {
      const key = tx.date.slice(0, 7);
      const bucket = bucketMap.get(key);
      if (!bucket) return;
      if (tx.type === 'income') bucket.income += Number(tx.amount || 0);
      else bucket.expense += Number(tx.amount || 0);
    });

    return buckets;
  }

  return {
    CLIENT_STATUSES,
    TX_CATEGORIES,
    todayISO,
    ensureSeeded,
    resetDemoData,
    getTheme,
    setTheme,
    getEmployees,
    getEmployeeById,
    createEmployee,
    addEmployeeTask,
    toggleEmployeeTask,
    deleteEmployeeTask,
    getClients,
    createClient,
    updateClient,
    deleteClient,
    getTransactions,
    createTransaction,
    deleteTransaction,
    getEmployeeStats,
    getDashboardMetrics,
    getMonthlyChartSeries,
  };
})();

const STORAGE_KEYS = {
  usuarios: 'client_users',
  libros: 'sal_salones',
  prestamos: 'sal_reservas',
  session: 'client_session'
};

const LOAN_STATES = {
  PENDING: 'Pendiente',
  ACTIVE: 'Confirmada',
  RETURN_REQUEST: 'SolicitudCancelacion',
  RETURNED: 'Completada',
  REJECTED: 'Rechazado'
};

const LOAN_STATUS_TEXT = {
  Pendiente: 'Pendiente de aprobación',
  Confirmada: 'Confirmada',
  SolicitudCancelacion: 'Solicitud de cancelación',
  Completada: 'Completada',
  Rechazado: 'Rechazado'
};

const DEFAULT_GLOBAL_FILTERS = {
  bookName: '',
  loanState: 'all',
  bookAvailability: 'all',
  userQuery: ''
};

const state = {
  activeTab: 'usuarios',
  globalFilters: { ...DEFAULT_GLOBAL_FILTERS },
  pendingRequestsFilters: {
    bookName: '',
    userQuery: ''
  },
  adminLoansView: 'active' // 'active' | 'all' - controls admin loans list view
};

// Filters for admin books tab
state.adminBooksFilters = {
  bookName: '',
  bookAuthor: '',
  bookAvailability: 'all'
};

function load(key) {
  return JSON.parse(localStorage.getItem(key) || '[]');
}

function save(key, arr) {
  localStorage.setItem(key, JSON.stringify(arr));
}

function createRecordId() {
  return `loan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isAdminAuthenticated() {
  return Boolean(getAdminSession());
}

function resetData() {
  localStorage.removeItem(STORAGE_KEYS.usuarios);
  localStorage.removeItem(STORAGE_KEYS.libros);
  localStorage.removeItem(STORAGE_KEYS.prestamos);
  localStorage.removeItem(STORAGE_KEYS.session);
  state.activeTab = 'usuarios';
  renderApp();
}

// Restore platform demo data (use Colombian catalog for books)
function restoreDemoData() {
  try {
    const demoUsers = [
      { nombre: 'Laura Gómez', identificacion: '10001' },
      { nombre: 'Diego Ramírez', identificacion: '10002' },
      { nombre: 'María Torres', identificacion: '10003' },
      { nombre: 'Sofía Morales', identificacion: '10004' }
    ];

    // Ensure the Colombian catalog (20 titles) is loaded into storage.
    let demoBooks = [];
    try {
      if (window.LibraryData && typeof window.LibraryData.ensureDefaultCatalogLoaded === 'function') {
        window.LibraryData.ensureDefaultCatalogLoaded(true);
      }
      if (window.LibraryData && typeof window.LibraryData.getLibros === 'function') {
        demoBooks = window.LibraryData.getLibros() || [];
      } else {
        // fallback: read directly from storage
        demoBooks = JSON.parse(localStorage.getItem(STORAGE_KEYS.libros) || '[]');
      }
    } catch (e) {
      demoBooks = JSON.parse(localStorage.getItem(STORAGE_KEYS.libros) || '[]');
    }

    // If for some reason the catalog didn't load, keep a small fallback to avoid empty state
    if (!demoBooks || demoBooks.length === 0) {
        demoBooks = [
          { titulo: 'Sala Andrómeda', autor: 'Torre Norte · Piso 3', codigo: 'SAL-001', capacidad: 12, disponible: true }
        ];
    }

    const demoPrestamos = [
      // sample loan: active, older date
      {
        id: createRecordId(),
        tipo: 'Reserva',
        usuario: { ...demoUsers[0] },
        libro: { ...demoBooks[0] },
        estado: LOAN_STATES.ACTIVE,
        fecha: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()
      }
    ];

    save(STORAGE_KEYS.usuarios, demoUsers);
    // library-data already wrote the Colombian catalog to storage via ensureDefaultCatalogLoaded(true)
    // but save again to ensure canonical demo state aligns with admin action
    save(STORAGE_KEYS.libros, demoBooks);
    save(STORAGE_KEYS.prestamos, demoPrestamos);

    // mark seed flags appropriately
    try { localStorage.setItem('sal_room_catalog_loaded', '1'); } catch (e) { }
    try { localStorage.removeItem('sal_seed_test_loaded'); } catch (e) { }

    state.activeTab = 'usuarios';
    renderApp('usuarios');
    try { updateAdminBooksResults(); } catch (e) { }
    try { updateAdminLoansResults(); } catch (e) { }
    return true;
  } catch (e) {
    return false;
  }
}

function icon(type) {
  const icons = {
    usuarios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>',
    libros: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15Z"/></svg>',
    prestamos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7V3h8v4"/><path d="M6 7h12a2 2 0 0 1 2 2v9H4V9a2 2 0 0 1 2-2Z"/><path d="M8 13h8"/></svg>',
    'panel-global': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 10v10"/></svg>'
  };
  return icons[type] || '';
}

function normalizeSearch(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getLoanState(prestamo) {
  return prestamo && prestamo.estado ? prestamo.estado : LOAN_STATES.ACTIVE;
}

function getLoanText(prestamo) {
  return LOAN_STATUS_TEXT[getLoanState(prestamo)] || getLoanState(prestamo);
}

function getLoanBadgeClass(prestamo) {
  const estado = getLoanState(prestamo);

  if (estado === LOAN_STATES.ACTIVE) {
    return 'is-active-loan';
  }

  if (estado === LOAN_STATES.RETURNED) {
    return 'is-returned';
  }

  if (estado === LOAN_STATES.REJECTED) {
    return 'is-borrowed';
  }

  return 'is-pending';
}

function normalizeLoans(prestamos) {
  let changed = false;
  const normalized = prestamos.map((prestamo) => {
    const nextPrestamo = { ...prestamo };

    if (!nextPrestamo.id) {
      nextPrestamo.id = createRecordId();
      changed = true;
    }

    if (!nextPrestamo.tipo) {
      nextPrestamo.tipo = 'Reserva';
      changed = true;
    }

    if (!nextPrestamo.estado) {
      nextPrestamo.estado = LOAN_STATES.ACTIVE;
      changed = true;
    }

    if (!nextPrestamo.fecha && nextPrestamo.fechaSolicitud) {
      nextPrestamo.fecha = nextPrestamo.fechaSolicitud;
      changed = true;
    }

    return nextPrestamo;
  });

  if (changed) {
    save(STORAGE_KEYS.prestamos, normalized);
  }

  return normalized;
}

function isOpenLoanState(estado) {
  return estado === LOAN_STATES.PENDING || estado === LOAN_STATES.ACTIVE || estado === LOAN_STATES.RETURN_REQUEST;
}

function hasOpenLoanForBook(codigo, prestamos) {
  return prestamos.some((prestamo) => prestamo.libro && prestamo.libro.codigo === codigo && isOpenLoanState(getLoanState(prestamo)));
}

function getData() {
  const usuarios = load(STORAGE_KEYS.usuarios);
  const libros = load(STORAGE_KEYS.libros);
  const prestamos = normalizeLoans(load(STORAGE_KEYS.prestamos));
  return { usuarios, libros, prestamos };
}

function getStats() {
  const { usuarios, libros, prestamos } = getData();
  const disponibles = libros.filter((libro) => libro.disponible).length;
  const activos = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.ACTIVE).length;
  const pendientes = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.PENDING).length;
  const devoluciones = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.RETURN_REQUEST).length;

  return {
    usuarios: usuarios.length,
    libros: libros.length,
    disponibles,
    activos,
    pendientes,
    devoluciones
  };
}

function setActiveTab(tab) {
  state.activeTab = tab;
  renderApp();
}

function moneySafeText(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function formatDateDisplay(value) {
  if (!value) {
    return '';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(parsed);
}

function tabButtonMarkup(tab, label) {
  return `
    <button class="tab-button ${state.activeTab === tab ? 'is-active' : ''}" type="button" data-tab="${tab}">
      <span class="tab-icon" aria-hidden="true">${icon(tab)}</span>
      <span>${label}</span>
    </button>
  `;
}

function emptyState(title, description) {
  return `
    <div class="empty-state">
      <h3>${title}</h3>
      <p>${description}</p>
    </div>
  `;
}

function usersSection() {
  const { usuarios } = getData();
  const rows = usuarios.length
    ? usuarios.map((usuario, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(usuario.nombre)}</td>
        <td>${moneySafeText(usuario.identificacion)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="3">No hay usuarios registrados.</td></tr>';

  return `
    <section class="content-card">
      <div class="card-header">
        <div>
          <p class="card-kicker">Gestión</p>
          <h2>Usuarios</h2>
        </div>
        <div style="display:flex; gap:12px; align-items:center;">
          <span class="card-badge">${usuarios.length} registros</span>
          <button id="seedUsersBtn" class="ghost-button">Cargar 4 usuarios y reservas</button>
        </div>
      </div>

      <div class="card-grid two-up">
        <form class="form-card" id="userForm">
          <h3>Nuevo usuario</h3>
          <label>
            <span>Nombre completo</span>
            <input id="u_name" type="text" placeholder="Ej. Laura Gómez" autocomplete="off" required />
          </label>
          <label>
            <span>Identificación</span>
            <input id="u_id" type="text" placeholder="Ej. 10203040" autocomplete="off" required />
          </label>
          <button class="primary-button" type="submit">Guardar usuario</button>
        </form>

        <div class="table-card">
          <div class="table-head">
            <h3>Listado de usuarios</h3>
            <p>Vista alternada y limpia para lectura rápida.</p>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Nombre</th>
                  <th>Identificación</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `;
}

function booksSection() {
  const { libros } = getData();
  const bookName = normalizeSearch(state.adminBooksFilters.bookName);
  const bookAuthor = normalizeSearch(state.adminBooksFilters.bookAuthor);
  const availability = state.adminBooksFilters.bookAvailability;

  const filtered = libros.filter((libro) => {
    const matchesName = !bookName || normalizeSearch(libro.titulo).includes(bookName);
    const matchesAuthor = !bookAuthor || normalizeSearch(libro.autor).includes(bookAuthor);
    const matchesAvailability = availability === 'all' || (availability === 'available' && libro.disponible) || (availability === 'unavailable' && !libro.disponible);
    return matchesName && matchesAuthor && matchesAvailability;
  });

  const rows = filtered.length
    ? filtered.map((libro, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(libro.titulo)}</td>
        <td>${moneySafeText(libro.autor)}</td>
        <td><span class="status-pill ${libro.disponible ? 'is-available' : 'is-borrowed'}">${libro.disponible ? 'Disponible' : 'Prestado'}</span></td>
      </tr>
    `).join('')
    : '<tr><td colspan="4">No hay salones registrados.</td></tr>';

  return `
    <section class="content-card">
      <div class="card-header">
        <div>
          <p class="card-kicker">Catálogo</p>
          <h2>Salones</h2>
        </div>
        <div style="display:flex; gap:12px; align-items:center;">
          <span class="card-badge">${libros.length} registros</span>
          <button id="loadColCatalog" class="ghost-button">Cargar catálogo de salones (10)</button>
        </div>
      </div>

      <div class="card-grid two-up">
        <form class="form-card" id="bookForm">
          <h3>Nuevo salón</h3>
          <label>
            <span>Nombre del salón</span>
            <input id="l_t" type="text" placeholder="Ej. Sala Andrómeda" autocomplete="off" required />
          </label>
          <label>
            <span>Ubicación</span>
            <input id="l_a" type="text" placeholder="Ej. Torre Norte · Piso 3" autocomplete="off" required />
          </label>
          <label>
            <span>Código</span>
            <input id="l_c" type="text" placeholder="Ej. SAL-001" autocomplete="off" required />
          </label>
          <button class="primary-button" type="submit">Guardar salón</button>
        </form>

        <div class="table-card">
          <div class="table-head">
            <h3>Listado de salones</h3>
            <p>Estado visual claro para disponibilidad.</p>
          </div>
          <div class="global-filters" style="margin-bottom:12px;">
            <label><span>Nombre del salón</span><input id="adminBookNameFilter" type="text" placeholder="Buscar por nombre" value="${moneySafeText(state.adminBooksFilters.bookName)}" /></label>
            <label><span>Ubicación</span><input id="adminBookAuthorFilter" type="text" placeholder="Buscar por ubicación" value="${moneySafeText(state.adminBooksFilters.bookAuthor)}" /></label>
            <label><span>Disponibilidad</span><select id="adminBookAvailabilityFilter"><option value="all">Todos</option><option value="available" ${state.adminBooksFilters.bookAvailability === 'available' ? 'selected' : ''}>Disponibles</option><option value="unavailable" ${state.adminBooksFilters.bookAvailability === 'unavailable' ? 'selected' : ''}>No disponibles</option></select></label>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Salón</th>
                  <th>Ubicación</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody id="adminBooksRows">${rows}</tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `;
}

function loadColombianCatalog() {
  // delegate to shared LibraryData to perform the seeding and flagging
  try {
    if (window.LibraryData && typeof window.LibraryData.ensureDefaultCatalogLoaded === 'function') {
      window.LibraryData.ensureDefaultCatalogLoaded(true);
    }
  } catch (e) {
    // ignore
  }
  // re-render books tab and partials
  renderApp('libros');
  try { updateAdminBooksResults(); } catch (e) { /* ignore */ }
}

// Seed 4 test users and random loans with different dates. Non-destructive unless force=true.
function seedTestUsersAndLoans(force = false) {
  try {
    const seededFlag = localStorage.getItem('sal_seed_test_loaded');
    if (!force && seededFlag === '1') return false;

    const users = load(STORAGE_KEYS.usuarios);
    const books = load(STORAGE_KEYS.libros);
    const prestamos = normalizeLoans(load(STORAGE_KEYS.prestamos));

    const sampleUsers = [
      { nombre: 'Ana Pérez', identificacion: '900100100' },
      { nombre: 'Carlos López', identificacion: '900200200' },
      { nombre: 'María Rodríguez', identificacion: '900300300' },
      { nombre: 'Jorge Martínez', identificacion: '900400400' }
    ];

    // merge users (avoid duplicates by identificacion) when not forcing
    let finalUsers = users.slice();
    sampleUsers.forEach((su) => {
      const exists = finalUsers.some((u) => u.identificacion === su.identificacion);
      if (!exists) finalUsers.push(su);
    });

    if (force) {
      // ensure sample users present (overwrite users list to include them but keep others)
      finalUsers = finalUsers.filter((u) => !sampleUsers.some((s) => s.identificacion === u.identificacion)).concat(sampleUsers);
    }

    save(STORAGE_KEYS.usuarios, finalUsers);

    // create random loans: one per sample user, using random books
    const rnd = (max) => Math.floor(Math.random() * max);
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;

    sampleUsers.forEach((su, idx) => {
      // pick a book that exists
      if (!books || books.length === 0) return;
      const book = books[rnd(books.length)];
      if (!book) return;

      // create varying dates: some older, some recent
      const daysAgo = [5, 30, 90, 180, 365][idx % 5];
      const fecha = new Date(now - daysAgo * oneDay - rnd(5) * oneDay).toISOString();

      const stateOptions = [LOAN_STATES.ACTIVE, LOAN_STATES.PENDING, LOAN_STATES.RETURN_REQUEST, LOAN_STATES.RETURNED];
      const estado = stateOptions[idx % stateOptions.length];

      const loan = {
        id: createRecordId(),
        tipo: 'Reserva',
        usuario: { nombre: su.nombre, identificacion: su.identificacion },
        libro: { titulo: book.titulo, autor: book.autor, codigo: book.codigo },
        estado,
        fecha: fecha
      };

      // adjust book availability for active/pending/return-request
      if (estado === LOAN_STATES.ACTIVE || estado === LOAN_STATES.PENDING || estado === LOAN_STATES.RETURN_REQUEST) {
        // mark as not disponible
        const b = books.find((b) => b.codigo === book.codigo);
        if (b) b.disponible = false;
      }

      prestamos.push(loan);
    });

    save(STORAGE_KEYS.libros, books);
    save(STORAGE_KEYS.prestamos, prestamos);
    localStorage.setItem('sal_seed_test_loaded', '1');
    return true;
  } catch (e) {
    return false;
  }
}

function renderLoanActions(prestamo) {
  const estado = getLoanState(prestamo);

  if (estado === LOAN_STATES.PENDING) {
    return `
      <div class="loan-actions">
        <button class="secondary-button" type="button" data-loan-action="approve" data-loan-id="${prestamo.id}">Aprobar</button>
        <button class="ghost-button" type="button" data-loan-action="reject" data-loan-id="${prestamo.id}">Rechazar</button>
      </div>
    `;
  }

  if (estado === LOAN_STATES.RETURN_REQUEST) {
    return `
      <div class="loan-actions">
        <button class="secondary-button" type="button" data-loan-action="approve-return" data-loan-id="${prestamo.id}">Aprobar devolución</button>
        <button class="ghost-button" type="button" data-loan-action="reject-return" data-loan-id="${prestamo.id}">Rechazar devolución</button>
      </div>
    `;
  }

  return '<span class="loan-actions-empty">Sin acciones</span>';
}

function prestamosSection() {
  const { usuarios, libros, prestamos } = getData();
  const activePrestamos = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.ACTIVE);
  const pendingPrestamos = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.PENDING);
  const returnRequests = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.RETURN_REQUEST);

  // choose which subset to render depending on adminLoansView
  const prestamosToRender = state.adminLoansView === 'all' ? prestamos : activePrestamos;

  const rows = prestamosToRender.length
    ? prestamosToRender.map((prestamo, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(prestamo.usuario && prestamo.usuario.nombre ? prestamo.usuario.nombre : 'Sin usuario')}</td>
        <td>${moneySafeText(prestamo.libro && prestamo.libro.titulo ? prestamo.libro.titulo : 'Sin salón')}</td>
        <td><span class="status-pill ${getLoanBadgeClass(prestamo)}">${moneySafeText(getLoanText(prestamo))}</span></td>
        <td>${moneySafeText(formatDateDisplay(prestamo.fecha || prestamo.fechaSolicitud || ''))}</td>
        <td>${renderLoanActions(prestamo)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="6">No hay solicitudes o reservas registradas.</td></tr>';

  const availableBooks = libros.filter((libro) => libro.disponible && !hasOpenLoanForBook(libro.codigo, prestamos));
  const optionsUsuarios = usuarios.map((usuario) => `<option value="${moneySafeText(usuario.identificacion)}">${moneySafeText(usuario.nombre)}</option>`).join('');
  const optionsLibros = availableBooks.map((libro) => `<option value="${moneySafeText(libro.codigo)}">${moneySafeText(libro.titulo)}</option>`).join('');

  return `
    <section class="content-card">
      <div class="card-header">
        <div>
          <p class="card-kicker">Operación</p>
          <h2>Solicitudes y reservas</h2>
        </div>
        <span class="card-badge">${pendingPrestamos.length + returnRequests.length} pendientes</span>
      </div>

      <div class="card-grid two-up">
        <form class="form-card" id="loanForm">
          <h3>Registrar reserva</h3>
          <label>
            <span>Usuario</span>
            <select id="selU" required>
              <option value="">Selecciona un usuario</option>
              ${optionsUsuarios}
            </select>
          </label>
          <label>
            <span>Salón disponible</span>
            <select id="selL" required>
              <option value="">Selecciona un salón</option>
              ${optionsLibros}
            </select>
          </label>
          <button class="primary-button" type="submit">Crear reserva confirmada</button>
          ${usuarios.length === 0 || availableBooks.length === 0 ? emptyState('Preparación requerida', 'Agrega usuarios y salones disponibles para registrar reservas.') : ''}
        </form>

        <div class="table-card">
          <div class="table-head" style="display:flex; align-items:center; gap:12px;">
            <div style="flex:1;">
              <h3>Historial de solicitudes</h3>
              <p>Aprueba, rechaza o confirma cierres desde aquí.</p>
            </div>
            <div style="margin-left:auto;">
              ${state.adminLoansView === 'all' ? '<button id="adminViewActive" class="ghost-button">Ver sólo activos</button>' : '<button id="adminViewAllRecords" class="ghost-button">Ver todos los registros</button>'}
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Usuario</th>
                  <th>Salón</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody id="adminLoansRows">${rows}</tbody>
            </table>
          </div>
        </div>
      </div>

          ${pendingRequestsSection()}
    </section>
  `;
}

// Update only the admin loans tbody and rebind actions to preserve inputs/focus
function updateAdminLoansResults() {
  const body = document.getElementById('adminLoansRows');
  if (!body) return;

  const { prestamos } = getData();
  const activePrestamos = prestamos.filter((p) => getLoanState(p) === LOAN_STATES.ACTIVE);
  const prestamosToRender = state.adminLoansView === 'all' ? prestamos : activePrestamos;

  const rows = prestamosToRender.length
    ? prestamosToRender.map((prestamo, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(prestamo.usuario && prestamo.usuario.nombre ? prestamo.usuario.nombre : 'Sin usuario')}</td>
        <td>${moneySafeText(prestamo.libro && prestamo.libro.titulo ? prestamo.libro.titulo : 'Sin salón')}</td>
        <td><span class="status-pill ${getLoanBadgeClass(prestamo)}">${moneySafeText(getLoanText(prestamo))}</span></td>
        <td>${moneySafeText(formatDateDisplay(prestamo.fecha || prestamo.fechaSolicitud || ''))}</td>
        <td>${renderLoanActions(prestamo)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="6">No hay solicitudes o reservas registradas.</td></tr>';

  body.innerHTML = rows;

  // rebind action buttons
  document.querySelectorAll('[data-loan-action]').forEach((button) => {
    // remove existing handler by cloning if needed, then add
    button.addEventListener('click', () => handleLoanAction(button.dataset.loanAction, button.dataset.loanId));
  });
}

function getPendingRequestsFilteredData() {
  const { prestamos } = getData();
  const bookName = normalizeSearch(state.pendingRequestsFilters.bookName);
  const userQuery = normalizeSearch(state.pendingRequestsFilters.userQuery);

  // Solo se muestran solicitudes pendientes en este bloque.
  const pendingRequests = prestamos.filter((prestamo) => {
    if (getLoanState(prestamo) !== LOAN_STATES.PENDING) {
      return false;
    }

    const usuarioTexto = prestamo.usuario && prestamo.usuario.nombre ? prestamo.usuario.nombre : 'Sin usuario';
    const usuarioId = prestamo.usuario && prestamo.usuario.identificacion ? prestamo.usuario.identificacion : '';
    const libroTexto = prestamo.libro && prestamo.libro.titulo ? prestamo.libro.titulo : 'Sin salón';
    const matchesBookName = !bookName || normalizeSearch(libroTexto).includes(bookName);
    const matchesUser = !userQuery || normalizeSearch(`${usuarioTexto} ${usuarioId}`).includes(userQuery);

    return matchesBookName && matchesUser;
  });

  return { pendingRequests };
}

function buildPendingRequestsRows(pendingRequests) {
  return pendingRequests.length
    ? pendingRequests.map((prestamo, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(prestamo.usuario && prestamo.usuario.nombre ? prestamo.usuario.nombre : 'Sin usuario')}</td>
        <td>${moneySafeText(prestamo.libro && prestamo.libro.titulo ? prestamo.libro.titulo : 'Sin salón')}</td>
        <td><span class="status-pill ${getLoanBadgeClass(prestamo)}">${moneySafeText(getLoanText(prestamo))}</span></td>
        <td>${moneySafeText(formatDateDisplay(prestamo.fecha || prestamo.fechaSolicitud || ''))}</td>
        <td>${renderLoanActions(prestamo)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="6">Sin solicitudes pendientes con los filtros aplicados.</td></tr>';
}

function pendingRequestsSection() {
  const { pendingRequests } = getPendingRequestsFilteredData();
  const rows = buildPendingRequestsRows(pendingRequests);

  return `
    <div class="table-card" style="margin-top: 16px;">
      <div class="table-head">
        <div>
          <h3>Solicitudes pendientes</h3>
          <p>Mismo patrón de filtros y actualización parcial que el panel global.</p>
        </div>
        <span id="pendingRequestsBadge" class="card-badge">${pendingRequests.length} pendientes</span>
      </div>

      <div class="global-filters" style="margin-bottom:12px;">
        <label>
          <span>Nombre del salón</span>
          <input id="pendingRequestsBookNameFilter" type="text" placeholder="Buscar por título" autocomplete="off" value="${moneySafeText(state.pendingRequestsFilters.bookName)}" />
        </label>
        <label>
          <span>Usuario</span>
          <input id="pendingRequestsUserFilter" type="text" placeholder="Nombre o identificación" autocomplete="off" value="${moneySafeText(state.pendingRequestsFilters.userQuery)}" />
        </label>
        <div class="global-filters-actions">
          <button id="pendingFiltersReset" class="ghost-button" type="button">Reiniciar filtros</button>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Usuario</th>
              <th>Salón</th>
              <th>Estado</th>
              <th>Fecha</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="adminPendingRows">${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

function updatePendingRequestsResults() {
  const body = document.getElementById('adminPendingRows');
  const badge = document.getElementById('pendingRequestsBadge');

  if (!body || !badge) {
    return;
  }

  const { pendingRequests } = getPendingRequestsFilteredData();
  body.innerHTML = buildPendingRequestsRows(pendingRequests);
  badge.textContent = `${pendingRequests.length} pendientes`;

  document.querySelectorAll('[data-loan-action]').forEach((button) => {
    button.addEventListener('click', () => handleLoanAction(button.dataset.loanAction, button.dataset.loanId));
  });
}

function panelGlobalSection() {
  const { usuariosFiltered, librosFiltered, prestamosFiltered } = getPanelGlobalFilteredData();
  const usuariosRows = buildPanelGlobalUsersRows(usuariosFiltered);
  const librosRows = buildPanelGlobalBooksRows(librosFiltered);
  const prestamosRows = buildPanelGlobalLoansRows(prestamosFiltered);

  return `
    <section class="content-card">
      <div class="card-header">
        <div>
          <p class="card-kicker">Vista consolidada</p>
          <h2>Panel global</h2>
        </div>
        <span id="globalPanelBadge" class="card-badge">Usuarios ${usuariosFiltered.length} · Salones ${librosFiltered.length} · Reservas ${prestamosFiltered.length}</span>
      </div>

      <div class="global-filters">
        <label>
          <span>Nombre del salón</span>
          <input id="globalBookNameFilter" type="text" placeholder="Buscar por título" autocomplete="off" value="${moneySafeText(state.globalFilters.bookName)}" />
        </label>
        <label>
          <span>Usuario</span>
          <input id="globalUserFilter" type="text" placeholder="Nombre o identificación" autocomplete="off" value="${moneySafeText(state.globalFilters.userQuery)}" />
        </label>
        <label>
          <span>Estado de reserva</span>
          <select id="globalLoanStateFilter">
            <option value="all" ${state.globalFilters.loanState === 'all' ? 'selected' : ''}>Todos</option>
            <option value="Pendiente" ${state.globalFilters.loanState === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
            <option value="Confirmada" ${state.globalFilters.loanState === 'Confirmada' ? 'selected' : ''}>Confirmada</option>
            <option value="SolicitudCancelacion" ${state.globalFilters.loanState === 'SolicitudCancelacion' ? 'selected' : ''}>Solicitud cancelación</option>
            <option value="Completada" ${state.globalFilters.loanState === 'Completada' ? 'selected' : ''}>Completada</option>
            <option value="Rechazado" ${state.globalFilters.loanState === 'Rechazado' ? 'selected' : ''}>Rechazado</option>
          </select>
        </label>
        <label>
          <span>Disponibilidad salón</span>
          <select id="globalBookAvailabilityFilter">
            <option value="all" ${state.globalFilters.bookAvailability === 'all' ? 'selected' : ''}>Todos</option>
            <option value="available" ${state.globalFilters.bookAvailability === 'available' ? 'selected' : ''}>Disponibles</option>
            <option value="unavailable" ${state.globalFilters.bookAvailability === 'unavailable' ? 'selected' : ''}>No disponibles</option>
          </select>
        </label>
        <div class="global-filters-actions">
          <button id="globalFiltersReset" class="ghost-button" type="button">Reiniciar filtros</button>
        </div>
      </div>

      <div class="card-grid two-up">
        <div class="table-card">
          <div class="table-head">
            <h3>Usuarios</h3>
            <p>Listado consolidado de usuarios registrados.</p>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Nombre</th>
                  <th>Identificación</th>
                </tr>
              </thead>
              <tbody id="globalUsersRows">${usuariosRows}</tbody>
            </table>
          </div>
        </div>

        <div class="table-card">
          <div class="table-head">
            <h3>Salones</h3>
            <p>Inventario general con disponibilidad.</p>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Salón</th>
                  <th>Ubicación</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody id="globalBooksRows">${librosRows}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="table-card" style="margin-top: 16px;">
        <div class="table-head">
          <h3>Reservas</h3>
          <p>Historial completo con filtros básicos y acciones.</p>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Usuario</th>
                <th>Salón</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="globalLoansRows">${prestamosRows}</tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}

function getPanelGlobalFilteredData() {
  const { usuarios, libros, prestamos } = getData();
  const bookName = normalizeSearch(state.globalFilters.bookName);
  const userQuery = normalizeSearch(state.globalFilters.userQuery);
  const loanState = state.globalFilters.loanState;
  const bookAvailability = state.globalFilters.bookAvailability;

  // El panel global cruza filtros de texto con estado y disponibilidad.
  const usuariosFiltered = usuarios.filter((usuario) => {
    const userText = normalizeSearch(`${usuario.nombre} ${usuario.identificacion}`);
    const matchesUser = !userQuery || userText.includes(userQuery);
    return matchesUser;
  });

  const librosFiltered = libros.filter((libro) => {
    const matchesBookName = !bookName || normalizeSearch(libro.titulo).includes(bookName);
    const matchesAvailability =
      bookAvailability === 'all'
      || (bookAvailability === 'available' && libro.disponible)
      || (bookAvailability === 'unavailable' && !libro.disponible);
    return matchesBookName && matchesAvailability;
  });

  const prestamosFiltered = prestamos.filter((prestamo) => {
    const estado = getLoanState(prestamo);
    const usuarioTexto = prestamo.usuario && prestamo.usuario.nombre ? prestamo.usuario.nombre : 'Sin usuario';
    const usuarioId = prestamo.usuario && prestamo.usuario.identificacion ? prestamo.usuario.identificacion : '';
    const libroTexto = prestamo.libro && prestamo.libro.titulo ? prestamo.libro.titulo : 'Sin salón';
    const matchesBookName = !bookName || normalizeSearch(libroTexto).includes(bookName);
    const matchesUser = !userQuery || normalizeSearch(`${usuarioTexto} ${usuarioId}`).includes(userQuery);
    const matchesState = loanState === 'all' || estado === loanState;
    return matchesBookName && matchesUser && matchesState;
  });

  return { usuariosFiltered, librosFiltered, prestamosFiltered };
}

function buildPanelGlobalUsersRows(usuariosFiltered) {
  return usuariosFiltered.length
    ? usuariosFiltered.map((usuario, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(usuario.nombre)}</td>
        <td>${moneySafeText(usuario.identificacion)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="3">Sin resultados con los filtros aplicados.</td></tr>';
}

function buildPanelGlobalBooksRows(librosFiltered) {
  return librosFiltered.length
    ? librosFiltered.map((libro, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(libro.titulo)}</td>
        <td>${moneySafeText(libro.autor)}</td>
        <td><span class="status-pill ${libro.disponible ? 'is-available' : 'is-borrowed'}">${libro.disponible ? 'Disponible' : 'No disponible'}</span></td>
      </tr>
    `).join('')
    : '<tr><td colspan="4">Sin resultados con los filtros aplicados.</td></tr>';
}

function buildPanelGlobalLoansRows(prestamosFiltered) {
  return prestamosFiltered.length
    ? prestamosFiltered.map((prestamo, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(prestamo.usuario && prestamo.usuario.nombre ? prestamo.usuario.nombre : 'Sin usuario')}</td>
        <td>${moneySafeText(prestamo.libro && prestamo.libro.titulo ? prestamo.libro.titulo : 'Sin salón')}</td>
        <td><span class="status-pill ${getLoanBadgeClass(prestamo)}">${moneySafeText(getLoanText(prestamo))}</span></td>
        <td>${moneySafeText(formatDateDisplay(prestamo.fecha || prestamo.fechaSolicitud || ''))}</td>
        <td>${renderLoanActions(prestamo)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="6">Sin resultados con los filtros aplicados.</td></tr>';
}

function updatePanelGlobalResults() {
  const usersRowsBody = document.getElementById('globalUsersRows');
  const booksRowsBody = document.getElementById('globalBooksRows');
  const loansRowsBody = document.getElementById('globalLoansRows');
  const badge = document.getElementById('globalPanelBadge');

  if (!usersRowsBody || !booksRowsBody || !loansRowsBody || !badge) {
    return;
  }

  const { usuariosFiltered, librosFiltered, prestamosFiltered } = getPanelGlobalFilteredData();
  usersRowsBody.innerHTML = buildPanelGlobalUsersRows(usuariosFiltered);
  booksRowsBody.innerHTML = buildPanelGlobalBooksRows(librosFiltered);
  loansRowsBody.innerHTML = buildPanelGlobalLoansRows(prestamosFiltered);
  badge.textContent = `Usuarios ${usuariosFiltered.length} · Salones ${librosFiltered.length} · Reservas ${prestamosFiltered.length}`;

  document.querySelectorAll('[data-loan-action]').forEach((button) => {
    button.addEventListener('click', () => handleLoanAction(button.dataset.loanAction, button.dataset.loanId));
  });
}

function updateAdminBooksResults() {
  const body = document.getElementById('adminBooksRows');
  if (!body) return;
  const { libros } = getData();
  const bookName = normalizeSearch(state.adminBooksFilters.bookName);
  const bookAuthor = normalizeSearch(state.adminBooksFilters.bookAuthor);
  const availability = state.adminBooksFilters.bookAvailability;

  const filtered = libros.filter((libro) => {
    const matchesName = !bookName || normalizeSearch(libro.titulo).includes(bookName);
    const matchesAuthor = !bookAuthor || normalizeSearch(libro.autor).includes(bookAuthor);
    const matchesAvailability = availability === 'all' || (availability === 'available' && libro.disponible) || (availability === 'unavailable' && !libro.disponible);
    return matchesName && matchesAuthor && matchesAvailability;
  });

  const rows = filtered.length
    ? filtered.map((libro, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${moneySafeText(libro.titulo)}</td>
        <td>${moneySafeText(libro.autor)}</td>
        <td><span class="status-pill ${libro.disponible ? 'is-available' : 'is-borrowed'}">${libro.disponible ? 'Disponible' : 'Prestado'}</span></td>
      </tr>
    `).join('')
    : '<tr><td colspan="4">No hay salones registrados.</td></tr>';

  body.innerHTML = rows;
}

function updateMetrics() {
  const authenticated = isAdminAuthenticated();
  // apply admin theme class to body for red palette
  try {
    // Always apply admin theme on this page so palette is correct when accessing via link
    document.body.classList.add('admin-theme');
  } catch (e) {
    // ignore when body not available
  }
  const usuariosMetric = document.getElementById('metricUsuarios');
  const librosMetric = document.getElementById('metricLibros');
  const disponiblesMetric = document.getElementById('metricDisponibles');
  const activosMetric = document.getElementById('metricActivos');

  if (!authenticated) {
    usuariosMetric.textContent = '—';
    librosMetric.textContent = '—';
    disponiblesMetric.textContent = '—';
    activosMetric.textContent = '—';
    return;
  }

  const stats = getStats();
  usuariosMetric.textContent = stats.usuarios;
  librosMetric.textContent = stats.libros;
  disponiblesMetric.textContent = stats.disponibles;
  activosMetric.textContent = stats.activos;
}

function renderTabs() {
  const tabbar = document.querySelector('.tabbar');
  tabbar.innerHTML = `
    ${tabButtonMarkup('usuarios', 'Usuarios')}
    ${tabButtonMarkup('libros', 'Salones')}
    ${tabButtonMarkup('prestamos', 'Reservas')}
    ${tabButtonMarkup('panel-global', 'Panel global')}
  `;
}

function renderPanel() {
  const panel = document.getElementById('panel');
  if (!isAdminAuthenticated()) {
    panel.innerHTML = `
      <section class="content-card auth-card">
        <div class="card-header">
          <div>
            <p class="card-kicker">Acceso restringido</p>
            <h2>Ingresar al panel admin</h2>
          </div>
        </div>
        <p class="intro-text">
          Este acceso requiere credenciales administrativas configuradas para la instalación.
        </p>
        <form id="adminLoginForm" class="form-stack">
          <label>
            <span>Usuario</span>
            <input id="adminUser" type="text" placeholder="admin" autocomplete="off" required />
          </label>
          <label>
            <span>Contraseña</span>
            <input id="adminPassword" type="password" placeholder="Tu contraseña" autocomplete="off" required />
          </label>
          <button class="primary-button" type="submit">Entrar al panel</button>
        </form>
      </section>
    `;
    return;
  }

  if (state.activeTab === 'usuarios') {
    panel.innerHTML = usersSection();
  } else if (state.activeTab === 'libros') {
    panel.innerHTML = booksSection();
  } else if (state.activeTab === 'panel-global') {
    panel.innerHTML = panelGlobalSection();
  } else {
    panel.innerHTML = prestamosSection();
  }
}

function handleLoanAction(action, loanId) {
  const loans = normalizeLoans(load(STORAGE_KEYS.prestamos));
  const target = loans.find((prestamo) => prestamo.id === loanId);

  if (!target) {
    return;
  }

  // Cada accion actualiza el prestamo y, si toca, la disponibilidad del libro.
  const books = load(STORAGE_KEYS.libros);
  const book = target.libro ? books.find((item) => item.codigo === target.libro.codigo) : null;
  const now = new Date().toISOString();

  if (action === 'approve') {
    target.estado = LOAN_STATES.ACTIVE;
    target.fechaAprobacion = now;
    if (book) {
      book.disponible = false;
      save(STORAGE_KEYS.libros, books);
    }
  } else if (action === 'reject') {
    target.estado = LOAN_STATES.REJECTED;
    target.fechaRechazo = now;
  } else if (action === 'approve-return') {
    target.estado = LOAN_STATES.RETURNED;
    target.fechaDevolucion = now;
    if (book) {
      book.disponible = true;
      save(STORAGE_KEYS.libros, books);
    }
  } else if (action === 'reject-return') {
    target.estado = LOAN_STATES.ACTIVE;
  }

  save(STORAGE_KEYS.prestamos, loans);
  // update only UI parts that changed to preserve focus and avoid full rerender
  updateMetrics();
  try {
    updateAdminLoansResults();
  } catch (e) {
    // ignore if element not present
  }
  try {
    updatePendingRequestsResults();
  } catch (e) {
    // ignore if element not present
  }
  try {
    updatePanelGlobalResults();
  } catch (e) {
    // ignore if element not present
  }
}

function bindEvents() {
  document.querySelectorAll('[data-tab]').forEach((button) => {
    button.addEventListener('click', () => setActiveTab(button.dataset.tab));
  });

  const adminLoginForm = document.getElementById('adminLoginForm');
  if (adminLoginForm) {
    adminLoginForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const username = document.getElementById('adminUser').value.trim();
      const password = document.getElementById('adminPassword').value.trim();
      const adminAccount = validateAdminCredentials(username, password);

      if (!adminAccount) {
        alert('Credenciales de administrador inválidas.');
        return;
      }

      setAdminSession(adminAccount);
      renderApp();
    });
  }

  const adminLogoutButton = document.getElementById('adminLogoutButton');
  if (adminLogoutButton && !adminLogoutButton.dataset.bound) {
    adminLogoutButton.addEventListener('click', () => {
      clearAdminSession();
      window.location.href = 'main.html';
    });
    adminLogoutButton.dataset.bound = 'true';
  }

  const userForm = document.getElementById('userForm');
  if (userForm) {
    userForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const usuarios = load(STORAGE_KEYS.usuarios);
      const nombre = document.getElementById('u_name').value.trim();
      const identificacion = document.getElementById('u_id').value.trim();

      if (nombre && identificacion) {
        usuarios.push({ nombre, identificacion });
        save(STORAGE_KEYS.usuarios, usuarios);
        renderApp('usuarios');
      }
    });
  }

  const bookForm = document.getElementById('bookForm');
  if (bookForm) {
    bookForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const libros = load(STORAGE_KEYS.libros);
      const titulo = document.getElementById('l_t').value.trim();
      const autor = document.getElementById('l_a').value.trim();
      const codigo = document.getElementById('l_c').value.trim();

      if (titulo && autor && codigo) {
        libros.push({ titulo, autor, codigo, disponible: true });
        save(STORAGE_KEYS.libros, libros);
        renderApp('libros');
        try { updateAdminBooksResults(); } catch (e) { /* ignore */ }
      }
    });
  }

  const loanForm = document.getElementById('loanForm');
  if (loanForm) {
    loanForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const usuarios = load(STORAGE_KEYS.usuarios);
      const libros = load(STORAGE_KEYS.libros);
      const prestamos = normalizeLoans(load(STORAGE_KEYS.prestamos));
      const usuarioIdentificacion = document.getElementById('selU').value;
      const libroCodigo = document.getElementById('selL').value;

      if (!usuarioIdentificacion || !libroCodigo) {
        return;
      }

      const usuario = usuarios.find((item) => item.identificacion === usuarioIdentificacion);
      const libro = libros.find((item) => item.codigo === libroCodigo);

      if (!usuario || !libro) {
        return;
      }

      if (!libro.disponible || hasOpenLoanForBook(libro.codigo, prestamos)) {
        return;
      }

      prestamos.push({
        id: createRecordId(),
        tipo: 'Reserva',
        usuario: { ...usuario },
        libro: { ...libro },
        estado: LOAN_STATES.ACTIVE,
        fecha: new Date().toISOString()
      });

      libro.disponible = false;
      save(STORAGE_KEYS.libros, libros);
      save(STORAGE_KEYS.prestamos, prestamos);
      renderApp('prestamos');
    });
  }

  const globalBookNameFilter = document.getElementById('globalBookNameFilter');
  if (globalBookNameFilter) {
    globalBookNameFilter.addEventListener('input', () => {
      state.globalFilters.bookName = globalBookNameFilter.value;
      updatePanelGlobalResults();
    });
  }

  const globalUserFilter = document.getElementById('globalUserFilter');
  if (globalUserFilter) {
    globalUserFilter.addEventListener('input', () => {
      state.globalFilters.userQuery = globalUserFilter.value;
      updatePanelGlobalResults();
    });
  }

  const globalLoanStateFilter = document.getElementById('globalLoanStateFilter');
  if (globalLoanStateFilter) {
    globalLoanStateFilter.addEventListener('change', () => {
      state.globalFilters.loanState = globalLoanStateFilter.value;
      updatePanelGlobalResults();
    });
  }

  const globalBookAvailabilityFilter = document.getElementById('globalBookAvailabilityFilter');
  if (globalBookAvailabilityFilter) {
    globalBookAvailabilityFilter.addEventListener('change', () => {
      state.globalFilters.bookAvailability = globalBookAvailabilityFilter.value;
      updatePanelGlobalResults();
    });
  }

  const globalFiltersReset = document.getElementById('globalFiltersReset');
  if (globalFiltersReset) {
    globalFiltersReset.addEventListener('click', () => {
      state.globalFilters = { ...DEFAULT_GLOBAL_FILTERS };

      if (globalBookNameFilter) {
        globalBookNameFilter.value = state.globalFilters.bookName;
      }
      if (globalUserFilter) {
        globalUserFilter.value = state.globalFilters.userQuery;
      }
      if (globalLoanStateFilter) {
        globalLoanStateFilter.value = state.globalFilters.loanState;
      }
      if (globalBookAvailabilityFilter) {
        globalBookAvailabilityFilter.value = state.globalFilters.bookAvailability;
      }

      updatePanelGlobalResults();
    });
  }

  const pendingRequestsBookNameFilter = document.getElementById('pendingRequestsBookNameFilter');
  if (pendingRequestsBookNameFilter) {
    pendingRequestsBookNameFilter.addEventListener('input', () => {
      state.pendingRequestsFilters.bookName = pendingRequestsBookNameFilter.value;
      updatePendingRequestsResults();
    });
  }

  const pendingRequestsUserFilter = document.getElementById('pendingRequestsUserFilter');
  if (pendingRequestsUserFilter) {
    pendingRequestsUserFilter.addEventListener('input', () => {
      state.pendingRequestsFilters.userQuery = pendingRequestsUserFilter.value;
      updatePendingRequestsResults();
    });
  }

  const pendingFiltersReset = document.getElementById('pendingFiltersReset');
  if (pendingFiltersReset) {
    pendingFiltersReset.addEventListener('click', () => {
      state.pendingRequestsFilters = {
        bookName: '',
        userQuery: ''
      };

      if (pendingRequestsBookNameFilter) {
        pendingRequestsBookNameFilter.value = '';
      }
      if (pendingRequestsUserFilter) {
        pendingRequestsUserFilter.value = '';
      }

      updatePendingRequestsResults();
    });
  }

  const adminViewAll = document.getElementById('adminViewAllRecords');
  if (adminViewAll) {
    adminViewAll.addEventListener('click', () => {
      state.adminLoansView = 'all';
      updateAdminLoansResults();
    });
  }

  const adminViewActive = document.getElementById('adminViewActive');
  if (adminViewActive) {
    adminViewActive.addEventListener('click', () => {
      state.adminLoansView = 'active';
      updateAdminLoansResults();
    });
  }

  const loadColCatalogBtn = document.getElementById('loadColCatalog');
  if (loadColCatalogBtn && !loadColCatalogBtn.dataset.bound) {
    loadColCatalogBtn.addEventListener('click', () => {
      if (!confirm('Sobrescribir el catálogo actual con salones de ejemplo?')) return;
      loadColombianCatalog();
    });
    loadColCatalogBtn.dataset.bound = 'true';
  }

  const seedUsersBtn = document.getElementById('seedUsersBtn');
  if (seedUsersBtn && !seedUsersBtn.dataset.bound) {
    seedUsersBtn.addEventListener('click', () => {
      if (!confirm('Agregar 4 usuarios de prueba y reservas aleatorias (sobrescribe existencias de prueba)?')) return;
      seedTestUsersAndLoans(true);
      renderApp('usuarios');
      try { updateAdminBooksResults(); } catch (e) { /* ignore */ }
      try { updateAdminLoansResults(); } catch (e) { /* ignore */ }
    });
    seedUsersBtn.dataset.bound = 'true';
  }

  const adminBookNameFilter = document.getElementById('adminBookNameFilter');
  if (adminBookNameFilter) {
    adminBookNameFilter.addEventListener('input', () => {
      state.adminBooksFilters.bookName = adminBookNameFilter.value;
      updateAdminBooksResults();
    });
  }

  const adminBookAuthorFilter = document.getElementById('adminBookAuthorFilter');
  if (adminBookAuthorFilter) {
    adminBookAuthorFilter.addEventListener('input', () => {
      state.adminBooksFilters.bookAuthor = adminBookAuthorFilter.value;
      updateAdminBooksResults();
    });
  }

  const adminBookAvailabilityFilter = document.getElementById('adminBookAvailabilityFilter');
  if (adminBookAvailabilityFilter) {
    adminBookAvailabilityFilter.addEventListener('change', () => {
      state.adminBooksFilters.bookAvailability = adminBookAvailabilityFilter.value;
      updateAdminBooksResults();
    });
  }

  document.querySelectorAll('[data-loan-action]').forEach((button) => {
    button.addEventListener('click', () => handleLoanAction(button.dataset.loanAction, button.dataset.loanId));
  });

  const resetButton = document.getElementById('resetData');
  if (resetButton && !resetButton.dataset.bound) {
    resetButton.addEventListener('click', () => {
      resetData();
    });
    resetButton.dataset.bound = 'true';
  }

  const demoButton = document.getElementById('demoData');
  if (demoButton && !demoButton.dataset.bound) {
    demoButton.addEventListener('click', () => {
      if (!confirm('Restaurar datos de demostración y reemplazar datos actuales?')) return;
      restoreDemoData();
    });
    demoButton.dataset.bound = 'true';
  }
}

function renderApp(nextTab) {
  if (nextTab) {
    state.activeTab = nextTab;
  }

  const authenticated = isAdminAuthenticated();
  const tabbar = document.querySelector('.tabbar');
  if (tabbar) {
    tabbar.hidden = !authenticated;
  }

  const metricsGrid = document.querySelector('.metrics-grid');
  if (metricsGrid) {
    metricsGrid.hidden = !authenticated;
  }

  const resetButton = document.getElementById('resetData');
  if (resetButton) {
    resetButton.hidden = !authenticated;
  }

  const logoutButton = document.getElementById('adminLogoutButton');
  if (logoutButton) {
    logoutButton.hidden = !authenticated;
  }

  const demoButton = document.getElementById('demoData');
  if (demoButton) {
    demoButton.hidden = !authenticated;
  }

  renderTabs();
  updateMetrics();
  // If admin and no books exist yet and catalog not loaded before, auto-load Colombian catalog once
  try {
    if (isAdminAuthenticated()) {
      const colLoaded = localStorage.getItem('sal_room_catalog_loaded');
      const currentBooks = load(STORAGE_KEYS.libros);
      if ((!colLoaded || colLoaded !== '1') && (!currentBooks || currentBooks.length === 0)) {
        // force overwrite of the default Colombian catalog as requested
        try { if (window.LibraryData && typeof window.LibraryData.ensureDefaultCatalogLoaded === 'function') { window.LibraryData.ensureDefaultCatalogLoaded(true); } } catch (e) { /* ignore */ }
      }
      // seed 4 users and random loans once (force) as requested
      try {
        const seedFlag = localStorage.getItem('sal_seed_test_loaded');
        if (!seedFlag || seedFlag !== '1') {
          seedTestUsersAndLoans(true);
        }
      } catch (e) { /* ignore */ }
    }
  } catch (e) {
    // ignore storage errors
  }
  renderPanel();
  // after rendering panel, update partials for current view to avoid full rerenders
  if (state.activeTab === 'prestamos') {
    try { updateAdminLoansResults(); } catch (e) { /* ignore */ }
    try { updatePendingRequestsResults(); } catch (e) { /* ignore */ }
  }
  if (state.activeTab === 'panel-global') {
    try { updatePanelGlobalResults(); } catch (e) { /* ignore */ }
  }
  bindEvents();
}

window.addEventListener('storage', (event) => {
  if (!event.key || event.key.startsWith('client_') || event.key.startsWith('sal_') || event.key.startsWith('lib_')) {
    renderApp(state.activeTab);
  }
});

renderApp();
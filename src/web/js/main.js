const STORAGE_KEYS = {
  users: 'client_users',
  books: 'sal_salones',
  loans: 'sal_reservas',
  session: 'client_session'
};

const state = {
  message: '',
  currentUser: null
  , clientView: 'dashboard',
  clientFilters: {
    bookName: '',
    bookAuthor: '',
    bookAvailability: 'all'
  },
  clientRecordsUser: null
};

function normalizeSearch(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function formatDateDisplay(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(parsed);
}

const LOAN_STATES = {
  PENDING: 'Pendiente',
  ACTIVE: 'Confirmada',
  RETURN_REQUEST: 'SolicitudCancelacion',
  RETURNED: 'Completada',
  REJECTED: 'Rechazado'
};

function load(key, fallback = []) {
  return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function setMessage(message) {
  state.message = message;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function createRecordId() {
  return `loan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeLoans(loans) {
  let changed = false;
  const normalized = loans.map((loan) => {
    const nextLoan = { ...loan };

    if (!nextLoan.id) {
      nextLoan.id = createRecordId();
      changed = true;
    }

    if (!nextLoan.tipo) {
      nextLoan.tipo = 'Reserva';
      changed = true;
    }

    if (!nextLoan.estado) {
      nextLoan.estado = LOAN_STATES.ACTIVE;
      changed = true;
    }

    if (!nextLoan.fecha && nextLoan.fechaSolicitud) {
      nextLoan.fecha = nextLoan.fechaSolicitud;
      changed = true;
    }

    return nextLoan;
  });

  if (changed) {
    // Guarda la version limpia si faltaban campos viejos.
    save(STORAGE_KEYS.loans, normalized);
  }

  return normalized;
}

function getLoanState(loan) {
  return loan && loan.estado ? loan.estado : LOAN_STATES.ACTIVE;
}

function getLoanStatusText(loan) {
  const statusText = {
    Pendiente: 'Pendiente de aprobación',
    Confirmada: 'Confirmada',
    SolicitudCancelacion: 'Solicitud de cancelación',
    Completada: 'Completada',
    Rechazado: 'Rechazado'
  };

  return statusText[getLoanState(loan)] || getLoanState(loan);
}

function getLoanBadgeClass(loan) {
  const stateValue = getLoanState(loan);

  if (stateValue === LOAN_STATES.ACTIVE) {
    return 'is-active-loan';
  }

  if (stateValue === LOAN_STATES.RETURNED) {
    return 'is-returned';
  }

  if (stateValue === LOAN_STATES.REJECTED) {
    return 'is-borrowed';
  }

  return 'is-pending';
}

function isOpenLoanState(stateValue) {
  return stateValue === LOAN_STATES.PENDING || stateValue === LOAN_STATES.ACTIVE || stateValue === LOAN_STATES.RETURN_REQUEST;
}

function hasOpenLoanForBook(codigo, loans) {
  return loans.some((loan) => loan.libro && loan.libro.codigo === codigo && isOpenLoanState(getLoanState(loan)));
}

function getLatestLoanForBook(codigo, loans) {
  for (let index = loans.length - 1; index >= 0; index -= 1) {
    const loan = loans[index];
    if (loan.libro && loan.libro.codigo === codigo) {
      return loan;
    }
  }

  return null;
}

function getBookDisplayInfo(book, loans) {
  const latestLoan = getLatestLoanForBook(book.codigo, loans);

  if (book.disponible && !hasOpenLoanForBook(book.codigo, loans)) {
    return { label: 'Disponible', className: 'is-available' };
  }

  if (!latestLoan) {
    return book.disponible
      ? { label: 'Disponible', className: 'is-available' }
      : { label: 'Prestado', className: 'is-borrowed' };
  }

  const stateValue = getLoanState(latestLoan);

  if (stateValue === LOAN_STATES.ACTIVE) {
    return { label: 'Prestado', className: 'is-active-loan' };
  }

  if (stateValue === LOAN_STATES.RETURN_REQUEST) {
    return { label: 'Solicitud de devolución', className: 'is-pending' };
  }

  if (stateValue === LOAN_STATES.PENDING) {
    return { label: 'Pendiente', className: 'is-pending' };
  }

  if (stateValue === LOAN_STATES.RETURNED) {
    return { label: 'Disponible', className: 'is-available' };
  }

  if (stateValue === LOAN_STATES.REJECTED) {
    return { label: 'Disponible', className: 'is-available' };
  }

  return book.disponible
    ? { label: 'Disponible', className: 'is-available' }
    : { label: 'Prestado', className: 'is-borrowed' };
}

function getLoanActionLabel(loan) {
  return getLoanState(loan) === LOAN_STATES.ACTIVE ? 'Solicitar devolución' : '';
}

function requestAdminAccess() {
  const existingDialog = document.getElementById('adminAccessOverlay');
  if (existingDialog) {
    existingDialog.remove();
  }

  const overlay = document.createElement('div');
  overlay.id = 'adminAccessOverlay';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:9999',
    'display:grid',
    'place-items:center',
    'padding:24px',
    'background:rgba(7, 12, 22, 0.72)',
    'backdrop-filter:blur(10px)'
  ].join(';');

  overlay.innerHTML = `
    <section class="content-card auth-card" style="width:min(520px, 100%); box-shadow:0 30px 60px rgba(0, 0, 0, 0.35);">
      <div class="card-header">
        <div>
          <p class="card-kicker">Acceso administrativo</p>
          <h2>Validar credenciales</h2>
        </div>
        <span class="card-badge">Protegido</span>
      </div>
      <p class="intro-text">
        El acceso administrativo usa credenciales configuradas para la instalación.
      </p>
      <form id="adminAccessForm" class="form-stack">
        <label>
          <span>Usuario</span>
          <input id="adminAccessUser" type="text" placeholder="admin" autocomplete="off" required />
        </label>
        <label>
          <span>Contraseña</span>
          <input id="adminAccessPassword" type="password" placeholder="Tu contraseña" autocomplete="off" required />
        </label>
        <p id="adminAccessError" class="client-message" style="display:none;"></p>
        <div style="display:flex; flex-wrap:wrap; gap:12px;">
          <button class="primary-button" type="submit">Entrar</button>
          <button class="ghost-button" id="adminAccessCancel" type="button">Cancelar</button>
        </div>
      </form>
    </section>
  `;

  document.body.appendChild(overlay);

  const closeDialog = () => {
    overlay.remove();
  };

  overlay.querySelector('#adminAccessCancel').addEventListener('click', closeDialog);
  overlay.querySelector('#adminAccessForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const username = overlay.querySelector('#adminAccessUser').value.trim();
    const password = overlay.querySelector('#adminAccessPassword').value.trim();
    const adminAccount = validateAdminCredentials(username, password);
    const errorMessage = overlay.querySelector('#adminAccessError');

    if (!adminAccount) {
      errorMessage.textContent = 'Credenciales de administrador inválidas.';
      errorMessage.style.display = 'block';
      return;
    }

    setAdminSession(adminAccount);
    closeDialog();
    window.location.href = 'admin.html';
  });
}

function seedBooksIfNeeded() {
  const books = load(STORAGE_KEYS.books, []);
  if (books.length === 0) {
    save(STORAGE_KEYS.books, [
      { titulo: 'Sala Andrómeda', autor: 'Torre Norte · Piso 3', codigo: 'SAL-001', capacidad: 12, disponible: true },
      { titulo: 'Sala Horizonte', autor: 'Torre Norte · Piso 4', codigo: 'SAL-002', capacidad: 8, disponible: true },
      { titulo: 'Sala Nexus', autor: 'Edificio A · Piso 3', codigo: 'SAL-003', capacidad: 16, disponible: true }
    ]);
  }
}

function getData() {
  const users = load(STORAGE_KEYS.users, []);
  const books = load(STORAGE_KEYS.books, []);
  const loans = normalizeLoans(load(STORAGE_KEYS.loans, []));
  const session = load(STORAGE_KEYS.session, null);
  return { users, books, loans, session };
}

function getCurrentUser() {
  const { session, users } = getData();
  if (!session) {
    return null;
  }
  return users.find((user) => user.identificacion === session.identificacion) || session;
}

function registerClient(form) {
  const users = load(STORAGE_KEYS.users, []);
  const nombre = form.querySelector('#clientName').value.trim();
  const identificacion = form.querySelector('#clientId').value.trim();
  const password = form.querySelector('#clientPassword').value.trim();

  if (!nombre || !identificacion || !password) {
    setMessage('Completa nombre, identificación y contraseña.');
    renderApp();
    return;
  }

  if (users.some((user) => user.identificacion === identificacion)) {
    setMessage('Ya existe un cliente con esa identificación.');
    renderApp();
    return;
  }

  const user = { nombre, identificacion, password };
  users.push(user);
  save(STORAGE_KEYS.users, users);
  save(STORAGE_KEYS.session, { identificacion });
  state.currentUser = user;
  setMessage('Registro exitoso. Sesión iniciada.');
  renderApp();
}

function loginClient(form) {
  const users = load(STORAGE_KEYS.users, []);
  const identificacion = form.querySelector('#loginId').value.trim();
  const password = form.querySelector('#loginPassword').value.trim();

  const user = users.find((item) => item.identificacion === identificacion && item.password === password);
  if (!user) {
    setMessage('Credenciales inválidas.');
    renderApp();
    return;
  }

  save(STORAGE_KEYS.session, { identificacion: user.identificacion });
  state.currentUser = user;
  setMessage(`Bienvenido, ${user.nombre}.`);
  renderApp();
}

function logoutClient() {
  localStorage.removeItem(STORAGE_KEYS.session);
  state.currentUser = null;
  setMessage('Sesión cerrada.');
  renderApp();
}

function requestLoan(codigo) {
  const { users, books, loans } = getData();
  const currentUser = state.currentUser || getCurrentUser();
  const book = books.find((item) => item.codigo === codigo);

  if (!currentUser) {
    setMessage('Primero inicia sesión.');
    renderApp();
    return;
  }

  if (hasOpenLoanForBook(codigo, loans)) {
    setMessage('Ese salón ya tiene una reserva o solicitud en curso.');
    renderApp();
    return;
  }

  // Solo se reserva si el salón sigue libre en el catálogo.
  if (!book || !book.disponible) {
    setMessage('El salón no está disponible.');
    renderApp();
    return;
  }

  const normalizedUser = users.find((item) => item.identificacion === currentUser.identificacion) || currentUser;
  loans.push({
    id: createRecordId(),
    tipo: 'Reserva',
    usuario: normalizedUser,
    libro: { ...book },
    estado: LOAN_STATES.PENDING,
    fecha: new Date().toISOString()
  });
  save(STORAGE_KEYS.loans, loans);
  setMessage(`Solicitud enviada para ${book.titulo}.`);
  renderApp();
}

function requestReturn(loanId) {
  const loans = normalizeLoans(load(STORAGE_KEYS.loans, []));
  const currentUser = state.currentUser || getCurrentUser();
  const targetLoan = loans.find((loan) => loan.id === loanId && loan.usuario && currentUser && loan.usuario.identificacion === currentUser.identificacion);

  if (!targetLoan) {
    return;
  }

  if (getLoanState(targetLoan) !== LOAN_STATES.ACTIVE) {
    setMessage('Solo puedes pedir cierre de una reserva confirmada.');
    renderApp();
    return;
  }

  // La solicitud queda separada del cierre final para que el admin la apruebe.
  targetLoan.estado = LOAN_STATES.RETURN_REQUEST;
  targetLoan.fechaSolicitudCancelacion = new Date().toISOString();
  save(STORAGE_KEYS.loans, loans);
  setMessage(`Solicitud de cierre enviada para ${targetLoan.libro.titulo}.`);
  renderApp();
}

function getStats() {
  const { users, books, loans } = getData();
  return {
    clients: users.length,
    books: books.length,
    available: books.filter((book) => book.disponible).length,
    activeLoans: loans.filter((loan) => ![LOAN_STATES.RETURNED, LOAN_STATES.REJECTED].includes(getLoanState(loan))).length
  };
}

function renderAuth() {
  return `
    <section class="content-grid client-grid">
      <article class="content-card intro-card" style="height: calc(100vh - 220px); overflow: auto;">
        <div class="card-header">
          <div>
            <p class="card-kicker">Cliente</p>
            <h2>Accede a tus reservas de salones</h2>
          </div>
        </div>
        <p class="intro-text">
          Regístrate o inicia sesión para revisar salones disponibles y gestionar solicitudes desde el portal del cliente.
        </p>
        <div class="mini-list">
          <div class="mini-item"><strong>1.</strong><span>Crea tu cuenta</span></div>
          <div class="mini-item"><strong>2.</strong><span>Entra con tu identificación</span></div>
          <div class="mini-item"><strong>3.</strong><span>Solicita el salón</span></div>
        </div>
      </article>

      <article class="content-card auth-card">
        <div class="card-header">
          <div>
            <p class="card-kicker">Ingreso</p>
            <h2>Iniciar sesión</h2>
          </div>
        </div>
        <form id="loginForm" class="form-stack">
          <label>
            <span>Identificación</span>
            <input id="loginId" type="text" placeholder="Tu identificación" autocomplete="off" required />
          </label>
          <label>
            <span>Contraseña</span>
            <input id="loginPassword" type="password" placeholder="Tu contraseña" autocomplete="off" required />
          </label>
          <button class="primary-button" type="submit">Entrar</button>
        </form>
      </article>

      <article class="content-card auth-card">
        <div class="card-header">
          <div>
            <p class="card-kicker">Registro</p>
            <h2>Crear cuenta</h2>
          </div>
        </div>
        <form id="registerForm" class="form-stack">
          <label>
            <span>Nombre completo</span>
            <input id="clientName" type="text" placeholder="Tu nombre" autocomplete="off" required />
          </label>
          <label>
            <span>Identificación</span>
            <input id="clientId" type="text" placeholder="Tu identificación" autocomplete="off" required />
          </label>
          <label>
            <span>Contraseña</span>
            <input id="clientPassword" type="password" placeholder="Define una contraseña" autocomplete="off" required />
          </label>
          <button class="primary-button" type="submit">Registrarme</button>
        </form>
      </article>
    </section>
  `;
}

function renderDashboard() {
  const { books, loans } = getData();
  const currentUser = state.currentUser || getCurrentUser();
  const userLoans = loans.filter((loan) => loan.usuario && loan.usuario.identificacion === currentUser.identificacion);
  const openLoans = userLoans.filter((loan) => ![LOAN_STATES.RETURNED, LOAN_STATES.REJECTED].includes(getLoanState(loan)));
  const allAvailableBooks = books.filter((book) => book.disponible);

  // En el resumen solo se muestran algunos salones para no saturar.
  const availableBooks = books.filter((b) => b.disponible && !hasOpenLoanForBook(b.codigo, loans));
  const summaryBooks = availableBooks.slice(0, 3);
  const bookCards = summaryBooks.length
    ? summaryBooks.map((book) => `
      <article class="book-card">
        <div>
          <p class="book-code">${escapeHtml(book.codigo)}</p>
          <h3>${escapeHtml(book.titulo)}</h3>
          <p class="book-author">${escapeHtml(book.autor)}</p>
        </div>
        <div class="book-footer">
          <span class="status-pill is-available">Disponible</span>
        </div>
      </article>
    `).join('')
    : '<div class="empty-state"><h3>No hay salones disponibles</h3><p>Cuando el inventario tenga salones disponibles, aparecerán aquí.</p></div>';

  // Boton para abrir el catalogo completo desde el resumen.
  const globalViewMore = summaryBooks.length ? `<div style="margin-top:12px;"><button id="clientViewMoreAll" class="primary-button">Ver más salones</button></div>` : '';

  // En Mis solicitudes solo aparecen los prestamos activos.
  const activeLoans = userLoans.filter((loan) => getLoanState(loan) === LOAN_STATES.ACTIVE);

  const loansMarkup = activeLoans.length
    ? activeLoans.map((loan) => `
      <article class="loan-row">
        <div>
          <strong>${escapeHtml(loan.libro.titulo)}</strong>
          <p>${escapeHtml(loan.libro.autor)}</p>
        </div>
        <div class="loan-row-actions">
          <span class="status-pill ${getLoanBadgeClass(loan)}">${escapeHtml(getLoanStatusText(loan))}</span>
          ${getLoanActionLabel(loan) ? `<button class="secondary-button" type="button" data-return-loan="${escapeHtml(loan.id)}">${getLoanActionLabel(loan)}</button>` : ''}
        </div>
      </article>
    `).join('')
    : '<div class="empty-state compact"><h3>Sin solicitudes registradas</h3><p>Las reservas que pidas aparecerán aquí.</p></div>';

  return `
    <section class="content-grid client-grid logged-in">
      <article class="content-card welcome-card">
        <div class="card-header">
          <div>
            <p class="card-kicker">Sesión activa</p>
            <h2>Hola, ${escapeHtml(currentUser.nombre || currentUser.identificacion)}</h2>
          </div>
          <button class="ghost-button" type="button" id="logoutButton">Cerrar sesión</button>
        </div>
        <p class="intro-text">Desde aquí puedes revisar salones, enviar solicitudes y gestionar el cierre de tus reservas confirmadas.</p>
      </article>

      <article class="content-card books-card">
        <div class="card-header">
          <div>
            <p class="card-kicker">Catálogo</p>
            <h2>Salones disponibles</h2>
          </div>
          <span class="card-badge">${allAvailableBooks.length} disponibles</span>
        </div>
        <div class="book-grid">
          ${bookCards}
        </div>
        ${globalViewMore}
      </article>

      <article class="content-card loans-card">
        <div class="card-header">
          <div>
            <p class="card-kicker">Mis solicitudes</p>
            <h2>Seguimiento de reservas</h2>
          </div>
          <span class="card-badge">${activeLoans.length} activos</span>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
          <div class="loans-list">${loansMarkup}</div>
          <div><button id="viewFullRecords" class="ghost-button">Ver registro completo</button></div>
        </div>
      </article>
    </section>
  `;
}

// Client: Books full panel with filters
function clientBooksSection() {
  const { books, loans } = getData();
  const bookName = normalizeSearch(state.clientFilters.bookName);
  const bookAuthor = normalizeSearch(state.clientFilters.bookAuthor);
  const availability = state.clientFilters.bookAvailability;

  const filtered = books.filter((book) => {
    const matchesName = !bookName || normalizeSearch(book.titulo).includes(bookName);
    const matchesAuthor = !bookAuthor || normalizeSearch(book.autor).includes(bookAuthor);
    const matchesAvailability = availability === 'all' || (availability === 'available' && book.disponible) || (availability === 'unavailable' && !book.disponible);
    return matchesName && matchesAuthor && matchesAvailability;
  });

  const rows = filtered.length
    ? filtered.map((book, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(book.titulo)}</td>
        <td>${escapeHtml(book.autor)}</td>
        <td><span class="status-pill ${book.disponible ? 'is-available' : 'is-borrowed'}">${book.disponible ? 'Disponible' : 'No disponible'}</span></td>
        <td><button class="secondary-button client-request-button" data-book-code="${escapeHtml(book.codigo)}" ${book.disponible ? '' : 'disabled'}>Solicitar</button></td>
      </tr>
    `).join('')
    : '<tr><td colspan="5">No se encontraron salones.</td></tr>';

  return `
    <section class="content-card">
      <div class="card-header">
        <div>
          <p class="card-kicker">Catálogo completo</p>
          <h2>Salones</h2>
        </div>
        <span class="card-badge">${filtered.length} resultados</span>
      </div>
      <div class="global-filters">
        <label><span>Nombre del salón</span><input id="clientBookNameFilter" type="text" placeholder="Buscar por nombre" value="${escapeHtml(state.clientFilters.bookName)}" /></label>
        <label><span>Ubicación</span><input id="clientBookAuthorFilter" type="text" placeholder="Buscar por ubicación" value="${escapeHtml(state.clientFilters.bookAuthor)}" /></label>
        <label><span>Disponibilidad</span><select id="clientBookAvailabilityFilter"><option value="all">Todos</option><option value="available" ${state.clientFilters.bookAvailability === 'available' ? 'selected' : ''}>Disponibles</option><option value="unavailable" ${state.clientFilters.bookAvailability === 'unavailable' ? 'selected' : ''}>No disponibles</option></select></label>
        <label><span></span><button id="clientBooksBack" class="ghost-button">Volver</button></label>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>#</th><th>Salón</th><th>Ubicación</th><th>Estado</th><th>Acción</th></tr>
          </thead>
          <tbody id="clientBooksRows">${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function updateClientBooksResults() {
  const body = document.getElementById('clientBooksRows');
  if (!body) return;
  const { books } = getData();
  const bookName = normalizeSearch(state.clientFilters.bookName);
  const bookAuthor = normalizeSearch(state.clientFilters.bookAuthor);
  const availability = state.clientFilters.bookAvailability;
  const filtered = books.filter((book) => {
    const matchesName = !bookName || normalizeSearch(book.titulo).includes(bookName);
    const matchesAuthor = !bookAuthor || normalizeSearch(book.autor).includes(bookAuthor);
    const matchesAvailability = availability === 'all' || (availability === 'available' && book.disponible) || (availability === 'unavailable' && !book.disponible);
    return matchesName && matchesAuthor && matchesAvailability;
  });

  body.innerHTML = filtered.length
    ? filtered.map((book, idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(book.titulo)}</td><td>${escapeHtml(book.autor)}</td><td><span class="status-pill ${book.disponible ? 'is-available' : 'is-borrowed'}">${book.disponible ? 'Disponible' : 'No disponible'}</span></td><td><button class="secondary-button client-request-button" data-book-code="${escapeHtml(book.codigo)}" ${book.disponible ? '' : 'disabled'}>Solicitar</button></td></tr>`).join('')
    : '<tr><td colspan="5">No se encontraron salones.</td></tr>';

  document.querySelectorAll('.client-request-button').forEach((btn) => btn.addEventListener('click', () => requestLoan(btn.dataset.bookCode)));
}

// Client: User records panel
function clientUserRecordsSection(userId) {
  const { loans } = getData();
  const userLoans = loans.filter((loan) => loan.usuario && loan.usuario.identificacion === userId).sort((a,b) => new Date(b.fecha || b.fechaSolicitud) - new Date(a.fecha || a.fechaSolicitud));

  const rows = userLoans.length
    ? userLoans.map((loan, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(loan.usuario.nombre)}</td>
        <td>${escapeHtml(loan.libro.titulo)}</td>
        <td><span class="status-pill ${getLoanBadgeClass(loan)}">${escapeHtml(getLoanStatusText(loan))}</span></td>
        <td>${escapeHtml(formatDateDisplay(loan.fecha || loan.fechaSolicitud || ''))}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="5">No hay transacciones para este usuario.</td></tr>';

  return `
    <section class="content-card">
      <div class="card-header">
        <div>
          <p class="card-kicker">Registro</p>
          <h2>Transacciones de usuario</h2>
        </div>
      </div>
      <div style="margin-top:12px;">
        <button id="clientRecordsBack" class="ghost-button">Volver</button>
      </div>
      <div class="table-wrap" style="margin-top:12px;">
        <table>
          <thead><tr><th>#</th><th>Usuario</th><th>Salón</th><th>Estado</th><th>Fecha</th></tr></thead>
          <tbody id="clientRecordsRows">${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function renderApp() {
  const sessionUser = getCurrentUser();
  state.currentUser = sessionUser;

  const app = document.getElementById('clientApp');
  const stats = getStats();

  document.getElementById('metricClientes').textContent = stats.clients;
  document.getElementById('metricLibros').textContent = stats.books;
  document.getElementById('metricPrestamos').textContent = stats.activeLoans;

  if (!sessionUser) {
    app.innerHTML = renderAuth();
  } else {
    if (state.clientView === 'dashboard') {
      app.innerHTML = renderDashboard();
    } else if (state.clientView === 'books') {
      app.innerHTML = clientBooksSection();
    } else if (state.clientView === 'records' && state.clientRecordsUser) {
      app.innerHTML = clientUserRecordsSection(state.clientRecordsUser);
    } else {
      app.innerHTML = renderDashboard();
    }
  }

  const messageBar = document.querySelector('.hero-copy');
  if (messageBar) {
    const current = messageBar.querySelector('.client-message');
    if (current) {
      current.remove();
    }
    if (state.message) {
      messageBar.insertAdjacentHTML('beforeend', `<p class="client-message">${escapeHtml(state.message)}</p>`);
    }
  }

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', (event) => {
      event.preventDefault();
      loginClient(loginForm);
    });
  }

  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', (event) => {
      event.preventDefault();
      registerClient(registerForm);
    });
  }

  const logoutButton = document.getElementById('logoutButton');
  if (logoutButton && !logoutButton.dataset.bound) {
    logoutButton.addEventListener('click', logoutClient);
    logoutButton.dataset.bound = 'true';
  }

  const adminAccessLink = document.getElementById('adminAccessLink');
  if (adminAccessLink && !adminAccessLink.dataset.bound) {
    adminAccessLink.addEventListener('click', (event) => {
      event.preventDefault();
      requestAdminAccess();
    });
    adminAccessLink.dataset.bound = 'true';
  }

  document.querySelectorAll('[data-loan-code]').forEach((button) => {
    button.addEventListener('click', () => requestLoan(button.dataset.loanCode));
  });

  document.querySelectorAll('[data-return-loan]').forEach((button) => {
    button.addEventListener('click', () => requestReturn(button.dataset.returnLoan));
  });

  // per-card view-more buttons removed; use global 'Ver más libros' button instead

  const clientViewMoreAll = document.getElementById('clientViewMoreAll');
  if (clientViewMoreAll && !clientViewMoreAll.dataset.bound) {
    clientViewMoreAll.addEventListener('click', () => {
      state.clientFilters.bookName = '';
      state.clientView = 'books';
      renderApp();
    });
    clientViewMoreAll.dataset.bound = 'true';
  }

  const viewFullRecords = document.getElementById('viewFullRecords');
  if (viewFullRecords) {
    viewFullRecords.addEventListener('click', () => {
      const currentUser = state.currentUser || getCurrentUser();
      if (!currentUser) return;
      state.clientRecordsUser = currentUser.identificacion;
      state.clientView = 'records';
      renderApp();
    });
  }

  const clientBookNameFilter = document.getElementById('clientBookNameFilter');
  if (clientBookNameFilter) {
    clientBookNameFilter.addEventListener('input', () => {
      state.clientFilters.bookName = clientBookNameFilter.value;
      updateClientBooksResults();
    });
  }

  const clientBookAuthorFilter = document.getElementById('clientBookAuthorFilter');
  if (clientBookAuthorFilter) {
    clientBookAuthorFilter.addEventListener('input', () => {
      state.clientFilters.bookAuthor = clientBookAuthorFilter.value;
      updateClientBooksResults();
    });
  }

  const clientBookAvailabilityFilter = document.getElementById('clientBookAvailabilityFilter');
  if (clientBookAvailabilityFilter) {
    clientBookAvailabilityFilter.addEventListener('change', () => {
      state.clientFilters.bookAvailability = clientBookAvailabilityFilter.value;
      updateClientBooksResults();
    });
  }

  const clientBooksBack = document.getElementById('clientBooksBack');
  if (clientBooksBack) {
    clientBooksBack.addEventListener('click', () => {
      state.clientView = 'dashboard';
      state.clientFilters.bookName = '';
      state.clientFilters.bookAuthor = '';
      state.clientFilters.bookAvailability = 'all';
      renderApp();
    });
  }

  const clientRecordsBack = document.getElementById('clientRecordsBack');
  if (clientRecordsBack) {
    clientRecordsBack.addEventListener('click', () => {
      state.clientView = 'dashboard';
      state.clientRecordsUser = null;
      renderApp();
    });
  }

  // Bind request buttons that appear inside clientBooksSection
  document.querySelectorAll('.client-request-button').forEach((btn) => btn.addEventListener('click', () => requestLoan(btn.dataset.bookCode)));
}

window.addEventListener('storage', (event) => {
  if (!event.key || event.key.startsWith('client_') || event.key.startsWith('sal_') || event.key.startsWith('lib_')) {
    renderApp();
  }
});


// Ensure shared default catalog if available (non-destructive), then apply local seeds if still empty
try {
  if (window.LibraryData && typeof window.LibraryData.ensureDefaultCatalogLoaded === 'function') {
    // force overwrite as requested by user
    window.LibraryData.ensureDefaultCatalogLoaded(true);
  }
} catch (e) {
  // ignore
}
seedBooksIfNeeded();
renderApp();
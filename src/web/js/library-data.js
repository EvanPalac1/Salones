window.LibraryData = (() => {
  const STORAGE_KEYS = {
    users: 'client_users',
    books: 'sal_salones',
    loans: 'sal_reservas'
  };

  const LOAN_STATES = {
    PENDING: 'Pendiente',
    ACTIVE: 'Confirmada',
    RETURN_REQUEST: 'SolicitudCancelacion',
    RETURNED: 'Completada',
    REJECTED: 'Rechazado'
  };

  function load(key, fallback = []) {
    try {
      return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
    } catch (error) {
      return fallback;
    }
  }

  function getUsuarios() {
    return load(STORAGE_KEYS.users, []);
  }

  function getLibros() {
    return load(STORAGE_KEYS.books, []);
  }

  function getPrestamos() {
    return load(STORAGE_KEYS.loans, []);
  }

  function getLoanState(prestamo) {
    return prestamo && prestamo.estado ? prestamo.estado : LOAN_STATES.ACTIVE;
  }

  function getLoanType(prestamo) {
    return prestamo && prestamo.tipo ? prestamo.tipo : 'Reserva';
  }

  function getCounts() {
    const usuarios = getUsuarios();
    const libros = getLibros();
    const prestamos = getPrestamos();
    const pendientes = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.PENDING).length;
    const activos = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.ACTIVE).length;
    const devolucionSolicitada = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.RETURN_REQUEST).length;
    const devueltos = prestamos.filter((prestamo) => getLoanState(prestamo) === LOAN_STATES.RETURNED).length;

    return {
      usuarios: usuarios.length,
      libros: libros.length,
      salones: libros.length,
      disponibles: libros.filter((libro) => libro.disponible).length,
      pendientes,
      activos,
      devolucionSolicitada,
      devueltos
    };
  }

  function findUsuario(identificacion) {
    return getUsuarios().find((usuario) => usuario.identificacion === identificacion) || null;
  }

  function findLibro(codigo) {
    return getLibros().find((libro) => libro.codigo === codigo) || null;
  }

  function getResumen() {
    return getPrestamos().map((prestamo, index) => ({
      id: index + 1,
      tipo: getLoanType(prestamo),
      usuario: prestamo.usuario && prestamo.usuario.nombre ? prestamo.usuario.nombre : 'Sin usuario',
      libro: prestamo.libro && prestamo.libro.titulo ? prestamo.libro.titulo : 'Sin salón',
      estado: getLoanState(prestamo),
      fecha: prestamo.fecha || prestamo.fechaSolicitud || ''
    }));
  }

  function ensureDefaultCatalogLoaded(force = false) {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.books);
      const existing = raw ? JSON.parse(raw) : [];
      const colFlag = localStorage.getItem('sal_room_catalog_loaded');

      if (!force && existing && existing.length > 0) {
        return false; // nothing to do
      }

      if (!force && colFlag === '1' && existing && existing.length > 0) {
        return false;
      }

      if (!force && colFlag === '1' && (!existing || existing.length === 0)) {
        // inconsistent state: clear flag and proceed to load
        localStorage.removeItem('sal_room_catalog_loaded');
      }

      if (force || !existing || existing.length === 0) {
        // Catálogo base de salones para arrancar la demo sin dejar la pantalla vacía.
        const books = [
          { titulo: 'Sala Andrómeda', autor: 'Torre Norte · Piso 3', codigo: 'SAL-001', capacidad: 12, disponible: true },
          { titulo: 'Sala Horizonte', autor: 'Torre Norte · Piso 4', codigo: 'SAL-002', capacidad: 8, disponible: true },
          { titulo: 'Auditorio Central', autor: 'Edificio A · Piso 1', codigo: 'SAL-003', capacidad: 80, disponible: true },
          { titulo: 'Sala Innovación', autor: 'Edificio B · Piso 2', codigo: 'SAL-004', capacidad: 20, disponible: true },
          { titulo: 'Sala Sigma', autor: 'Torre Sur · Piso 5', codigo: 'SAL-005', capacidad: 10, disponible: true },
          { titulo: 'Sala Prisma', autor: 'Torre Sur · Piso 2', codigo: 'SAL-006', capacidad: 14, disponible: true },
          { titulo: 'Sala Delta', autor: 'Edificio C · Piso 1', codigo: 'SAL-007', capacidad: 6, disponible: true },
          { titulo: 'Sala Nexus', autor: 'Edificio A · Piso 3', codigo: 'SAL-008', capacidad: 16, disponible: true },
          { titulo: 'Sala Atlas', autor: 'Edificio A · Piso 4', codigo: 'SAL-009', capacidad: 18, disponible: true },
          { titulo: 'Sala Orion', autor: 'Edificio D · Piso 2', codigo: 'SAL-010', capacidad: 24, disponible: true }
        ];

        localStorage.setItem(STORAGE_KEYS.books, JSON.stringify(books));
        localStorage.setItem('sal_room_catalog_loaded', '1');
        return true;
      }
    } catch (e) {
      // Ignorar errores de almacenamiento para no romper la vista.
    }

    return false;
  }

  return {
    getUsuarios,
    getLibros,
    getPrestamos,
    getCounts,
    findUsuario,
    findLibro,
    getResumen,
    getLoanState,
    getLoanType,
    ensureDefaultCatalogLoaded
  };
})();
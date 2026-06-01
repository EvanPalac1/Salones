// Simple API client for the embedded Java server
const ApiClient = (() => {
  // El servidor espera datos de formulario, no JSON.
  async function getUsuarios() {
    const res = await fetch('/api/usuarios');
    if (!res.ok) throw new Error('failed to fetch usuarios');
    return res.json();
  }

  async function getSalones() {
    const res = await fetch('/api/salones');
    if (!res.ok) throw new Error('failed to fetch salones');
    return res.json();
  }

  async function getReservas() {
    const res = await fetch('/api/reservas');
    if (!res.ok) throw new Error('failed to fetch reservas');
    return res.json();
  }

  async function postUsuario(nombre, identificacion) {
    const body = new URLSearchParams({ nombre, identificacion });
    const res = await fetch('/api/usuarios', { method: 'POST', body });
    return res;
  }

  async function postSalon(nombre, ubicacion, codigo, capacidad) {
    const body = new URLSearchParams({ nombre, ubicacion, codigo, capacidad: String(capacidad) });
    const res = await fetch('/api/salones', { method: 'POST', body });
    return res;
  }

  async function postReserva(identificacion, codigo, horaInicio, horaFin) {
    const body = new URLSearchParams({
      identificacion,
      codigo,
      hora_inicio: horaInicio,
      hora_fin: horaFin
    });
    const res = await fetch('/api/reservas', { method: 'POST', body });
    return res;
  }

  async function completarReserva(id) {
    const body = new URLSearchParams({ completar_id: String(id) });
    const res = await fetch('/api/reservas', { method: 'POST', body });
    return res;
  }

  async function cancelarReserva(id) {
    const body = new URLSearchParams({ cancelar_id: String(id) });
    const res = await fetch('/api/reservas', { method: 'POST', body });
    return res;
  }

  // Wrappers de compatibilidad para scripts aún migrándose.
  async function getLibros() {
    return getSalones();
  }

  async function getPrestamos() {
    return getReservas();
  }

  async function postLibro(titulo, autor, codigo) {
    return postSalon(titulo, autor, codigo, 12);
  }

  async function postPrestamo(identificacion, codigo) {
    const ahora = new Date();
    const inicio = formatDateTime(ahora);
    const fin = formatDateTime(new Date(ahora.getTime() + 60 * 60 * 1000));
    return postReserva(identificacion, codigo, inicio, fin);
  }

  async function devolverPrestamo(id) {
    return completarReserva(id);
  }

  function formatDateTime(dateValue) {
    const year = dateValue.getFullYear();
    const month = String(dateValue.getMonth() + 1).padStart(2, '0');
    const day = String(dateValue.getDate()).padStart(2, '0');
    const hour = String(dateValue.getHours()).padStart(2, '0');
    const minute = String(dateValue.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
  }

  return {
    getUsuarios,
    getSalones,
    getLibros,
    getReservas,
    getPrestamos,
    postUsuario,
    postSalon,
    postLibro,
    postReserva,
    postPrestamo,
    completarReserva,
    cancelarReserva,
    devolverPrestamo
  };
})();

window.ApiClient = ApiClient;

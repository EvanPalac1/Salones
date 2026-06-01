const ADMIN_STORAGE_KEYS = {
  accounts: 'lib_admin_accounts',
  session: 'lib_admin_session'
};

const ADMIN_SEED_ACCOUNTS = [
  {
    username: 'admin',
    password: 'admin123',
    label: 'Administrador principal'
  }
];

function loadAdminAccounts() {
  const storedAccounts = localStorage.getItem(ADMIN_STORAGE_KEYS.accounts);
  if (!storedAccounts) {
    // Si no hay cuentas, se crea la cuenta base.
    localStorage.setItem(ADMIN_STORAGE_KEYS.accounts, JSON.stringify(ADMIN_SEED_ACCOUNTS));
    return ADMIN_SEED_ACCOUNTS.slice();
  }

  try {
    const parsedAccounts = JSON.parse(storedAccounts);
    if (!Array.isArray(parsedAccounts)) {
      localStorage.setItem(ADMIN_STORAGE_KEYS.accounts, JSON.stringify(ADMIN_SEED_ACCOUNTS));
      return ADMIN_SEED_ACCOUNTS.slice();
    }

    const normalizedAccounts = parsedAccounts.map((account) => {
      if (account && account.username === 'admin') {
        return {
          username: 'admin',
          password: 'admin123',
          label: account.label || 'Administrador principal'
        };
      }

      return account;
    });

    localStorage.setItem(ADMIN_STORAGE_KEYS.accounts, JSON.stringify(normalizedAccounts));
    return normalizedAccounts;
  } catch (error) {
    localStorage.setItem(ADMIN_STORAGE_KEYS.accounts, JSON.stringify(ADMIN_SEED_ACCOUNTS));
    return ADMIN_SEED_ACCOUNTS.slice();
  }
}

function getAdminSession() {
  try {
    // La sesion vive solo en el navegador.
    const storedSession = sessionStorage.getItem(ADMIN_STORAGE_KEYS.session);
    return storedSession ? JSON.parse(storedSession) : null;
  } catch (error) {
    return null;
  }
}

function setAdminSession(account) {
  sessionStorage.setItem(ADMIN_STORAGE_KEYS.session, JSON.stringify({
    username: account.username,
    label: account.label
  }));
}

function clearAdminSession() {
  sessionStorage.removeItem(ADMIN_STORAGE_KEYS.session);
}

function validateAdminCredentials(username, password) {
  // La validacion compara contra las cuentas guardadas localmente.
  const accounts = loadAdminAccounts();
  return accounts.find((account) => account.username === username && account.password === password) || null;
}
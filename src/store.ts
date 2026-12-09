import { create } from 'zustand';
import { addRatificationExamples } from './demo';
import { latestYear } from './domain';
import { isSchoolData } from './import';
import { createMockData } from './mock';
import { fail, schoolActions, success, type SchoolActionName } from './school';
import type { Account, AccountListing, Result, SchoolCommands, SchoolData, Year } from './types';

type Commands = { [K in keyof SchoolCommands]: (...args: SchoolCommands[K]) => Promise<Result> };

interface SchoolStore extends Commands {
  data: SchoolData;
  activeYear: Year;
  account: Account | null;
  accounts: AccountListing[];
  refresh: () => void;
  signIn: (username: string, password: string) => Promise<Result>;
  signOut: () => Promise<Result>;
  selectYear: (year: Year) => void;
}

interface StoredAccount extends Account {
  version: number;
  password?: string;
  verifier?: { salt: string; hash: string };
}

interface LocalData {
  data: SchoolData;
  accounts: StoredAccount[];
  ratificationExamplesAdded: boolean;
}

const dataKey = 'fya-matricula-data';
const sessionKey = 'fya-matricula-session';
const denied = fail('Esta acción requiere una cuenta de administrador.');
const moderatorActions = new Set<SchoolActionName>(['saveFamily', 'enroll', 'pay', 'payRaffle']);
const initial: LocalData = {
  data: createMockData(),
  ratificationExamplesAdded: true,
  accounts: [
    { id: 'demo-admin', username: 'administrador', role: 'admin', version: 0, verifier: {
      salt: 'dfe0ee8d6828e3372448d566d2d946cf', hash: '18575aa47ea62c1734d0f7257410c23fb3d7be4fad58e51820460c5f8fd6b4da',
    } },
    { id: 'demo-moderator', username: 'moderador', role: 'moderator', version: 0, verifier: {
      salt: 'ebebdc57bbc24979878cafdf541cf371', hash: 'd870f9d7edfab07b296ef8e32f341ca4a033f35634b1282bdcc352a1e0eeec66',
    } },
  ],
};

const publicAccount = ({ id, username, role }: StoredAccount): Account => ({ id, username, role });
const usernameKey = (username: string) => username.trim().toLowerCase();

function readData(fallback: LocalData = initial): LocalData {
  try {
    const raw = localStorage.getItem(dataKey);
    if (!raw) return initial;
    const { state } = JSON.parse(raw);
    if (!isSchoolData(state?.data)) return fallback;
    const data = state.ratificationExamplesAdded ? state.data : addRatificationExamples(state.data);
    return { data, accounts: state.accounts ?? initial.accounts, ratificationExamplesAdded: true };
  } catch {
    return fallback;
  }
}

function activeAccount(accounts: StoredAccount[]) {
  try {
    const session = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
    return accounts.find(({ id, version }) => id === session?.id && version === session.version);
  } catch {
    return undefined;
  }
}

function writeSession({ id, version }: StoredAccount) {
  sessionStorage.setItem(sessionKey, JSON.stringify({ id, version }));
}

async function passwordMatches(account: StoredAccount, password: string) {
  if (account.password !== undefined) return account.password === password;
  if (!account.verifier) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const digest = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 100_000, salt: encoder.encode(account.verifier.salt),
  }, key, 256);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') === account.verifier.hash;
}

export const useSchoolStore = create<SchoolStore>()((set, get) => {
  let saved = readData();

  function view(activeYear?: Year) {
    const account = activeAccount(saved.accounts);
    return {
      data: saved.data,
      activeYear: activeYear && saved.data[activeYear] ? activeYear : latestYear(saved.data),
      account: account ? publicAccount(account) : null,
      accounts: account?.role === 'admin' ? saved.accounts.map((item) => ({
        ...publicAccount(item), passwordAvailable: item.password !== undefined,
      })) : [],
    };
  }

  function refresh() {
    saved = readData(saved);
    set(view(get().activeYear));
  }

  function commit(next: LocalData, selectLatest = false) {
    try {
      localStorage.setItem(dataKey, JSON.stringify({ state: next, version: 2 }));
    } catch {
      return fail('No se pudieron guardar los cambios en este navegador.');
    }
    saved = next;
    set(view(selectLatest ? undefined : get().activeYear));
    return success;
  }

  function command<K extends SchoolActionName>(name: K) {
    return async (...args: SchoolCommands[K]) => {
      refresh();
      const account = get().account;
      if (!account) return fail('Inicia sesión para continuar.');
      if (account.role !== 'admin' && !moderatorActions.has(name)) return denied;
      const { actions, getData } = schoolActions(account, saved.data);
      const action = actions[name] as (...values: SchoolCommands[K]) => Result;
      const result = action(...args);
      if (!result.ok) return result;
      const stored = commit({ ...saved, data: getData() }, name === 'restoreMock');
      return stored.ok ? result : stored;
    };
  }

  function saveAccount(username: string, password: string, role: Account['role'], target?: StoredAccount) {
    username = usernameKey(username);
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) return fail('Ingresa un usuario de 3 a 40 caracteres. Usa letras sin tildes, números, puntos, guiones o guiones bajos.');
    if ((!target || password) && (password.length < 8 || password.length > 128 || !password.trim())) {
      return fail('Ingresa una contraseña de 8 a 128 caracteres.');
    }
    if (role !== 'admin' && role !== 'moderator') return fail('Selecciona un rol válido.');
    if (saved.accounts.some((item) => item.id !== target?.id && item.username === username)) return fail('Ese nombre de usuario ya existe.');
    const next: StoredAccount = target ? { ...target, username } : { id: crypto.randomUUID(), username, role, version: 0 };
    if (password) {
      next.password = password;
      next.version++;
      delete next.verifier;
    }
    const isCurrent = target?.id === get().account?.id;
    const accounts = target ? saved.accounts.map((item) => item.id === target.id ? next : item) : [...saved.accounts, next];
    const result = commit({ ...saved, accounts });
    if (result.ok && target && isCurrent) {
      writeSession(next);
      set(view(get().activeYear));
    }
    return result;
  }

  return {
    ...view(), refresh,
    async signIn(username, password) {
      refresh();
      const account = saved.accounts.find((item) => item.username === usernameKey(username));
      if (!account || password.length > 128) return fail('El usuario o la contraseña son incorrectos.');
      try {
        if (!await passwordMatches(account, password)) return fail('El usuario o la contraseña son incorrectos.');
        saved = readData(saved);
        if (!saved.accounts.some(({ id, version, username }) => id === account.id && version === account.version && username === account.username)) {
          return fail('El usuario o la contraseña son incorrectos.');
        }
        writeSession(account);
        set(view());
        return success;
      } catch {
        return fail('No se pudo iniciar sesión en este navegador. Usa HTTPS o localhost.');
      }
    },
    async signOut() {
      sessionStorage.removeItem(sessionKey);
      set(view());
      return success;
    },
    selectYear(year) {
      if (saved.data[year]) set({ activeYear: year });
    },
    async importSchoolData(data) {
      refresh();
      if (get().account?.role !== 'admin') return denied;
      if (!isSchoolData(data)) return fail('El archivo no contiene un respaldo de matrícula válido.');
      return commit({ ...saved, data: addRatificationExamples(data) }, true);
    },
    async createAccount(username, password, role) {
      refresh();
      return get().account?.role === 'admin' ? saveAccount(username, password, role) : denied;
    },
    async updateAccount(id, username, password) {
      refresh();
      if (get().account?.role !== 'admin') return denied;
      const account = saved.accounts.find((item) => item.id === id);
      return account ? saveAccount(username, password, account.role, account) : fail('La cuenta ya no está disponible.');
    },
    async deleteAccount(id) {
      refresh();
      const account = get().account;
      if (account?.role !== 'admin') return denied;
      if (account.id === id) return fail('No puedes eliminar la cuenta con la que iniciaste sesión.');
      if (!saved.accounts.some((item) => item.id === id)) return fail('La cuenta ya no está disponible.');
      return commit({ ...saved, accounts: saved.accounts.filter((item) => item.id !== id) });
    },
    async revealPassword(id) {
      refresh();
      if (get().account?.role !== 'admin') return denied;
      const account = saved.accounts.find((item) => item.id === id);
      if (!account) return fail('La cuenta ya no está disponible.');
      return account.password === undefined ? fail('Asigna una contraseña nueva a esta cuenta para poder consultarla.')
        : { ok: true, password: account.password };
    },
    restoreMock: command('restoreMock'),
    saveFamily: command('saveFamily'),
    deleteFamily: command('deleteFamily'),
    deleteStudent: command('deleteStudent'),
    enroll: command('enroll'),
    pay: command('pay'),
    voidPayment: command('voidPayment'),
    payRaffle: command('payRaffle'),
    voidRaffle: command('voidRaffle'),
    addYear: command('addYear'),
    saveSection: command('saveSection'),
    saveConcept: command('saveConcept'),
    setRaffleAmount: command('setRaffleAmount'),
  };
});

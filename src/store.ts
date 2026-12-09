import { create } from 'zustand';
import { latestYear } from './domain';
import type { Account, AccountListing, Result, SchoolCommands, SchoolData, SchoolSnapshot, Year } from './types';

type Commands = { [K in keyof SchoolCommands]: (...args: SchoolCommands[K]) => Promise<Result> };

interface SchoolStore extends Commands {
  data: SchoolData;
  activeYear: Year;
  account: Account | null;
  accounts: AccountListing[];
  canImport: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  signIn: (username: string, password: string) => Promise<Result>;
  signOut: () => Promise<Result>;
  selectYear: (year: Year) => void;
}

interface ApiResponse {
  result: Result;
  snapshot?: SchoolSnapshot;
  unauthorized?: boolean;
}

async function request(endpoint: string, body?: object): Promise<ApiResponse> {
  try {
    const response = await fetch('/api/' + endpoint, body && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return { ...await response.json() as ApiResponse, unauthorized: response.status === 401 };
  } catch {
    return { result: { ok: false, message: 'No se pudo conectar con el servidor. Inténtalo nuevamente.' } };
  }
}

export function readLocalSchoolData(): SchoolData | null {
  try {
    const { state } = JSON.parse(localStorage.getItem('fya-matricula-data') ?? '{}');
    return state?.data ?? null;
  } catch {
    return null;
  }
}

const signedOut = { account: null, accounts: [], data: {}, canImport: false, activeYear: 0 };

export const useSchoolStore = create<SchoolStore>()((set, get) => {
  let authVersion = 0;
  let revision = -1;

  function apply(snapshot: SchoolSnapshot, selectLatest = false) {
    const { activeYear, account } = get();
    if (account?.id === snapshot.account.id && snapshot.revision < revision) return;
    revision = snapshot.revision;
    const { accounts, data, canImport } = snapshot;
    set({ account: snapshot.account, accounts, data, canImport,
      activeYear: !selectLatest && account?.id === snapshot.account.id && data[activeYear] ? activeYear : latestYear(data) });
  }

  function command<K extends keyof SchoolCommands>(name: K, selectLatest = false) {
    return async (...args: SchoolCommands[K]) => {
      const version = authVersion;
      const { result, snapshot, unauthorized } = await request('commands', { name, args });
      if (authVersion === version) {
        if (unauthorized) { authVersion++; set(signedOut); }
        else if (snapshot) apply(snapshot, selectLatest && result.ok);
      }
      return result;
    };
  }

  return {
    ...signedOut, loading: true,
    async refresh() {
      const version = authVersion;
      const { snapshot, unauthorized } = await request('session');
      if (authVersion !== version) return;
      if (unauthorized) { authVersion++; set(signedOut); }
      else if (snapshot) apply(snapshot);
      set({ loading: false });
    },
    async signIn(username, password) {
      const version = ++authVersion;
      const { result, snapshot } = await request('login', { username, password });
      if (snapshot && authVersion === version) apply(snapshot, true);
      return result;
    },
    async signOut() {
      ++authVersion;
      const { result } = await request('logout', {});
      if (result.ok) { authVersion++; set(signedOut); }
      return result;
    },
    selectYear(year) {
      if (get().data[year]) set({ activeYear: year });
    },
    restoreMock: command('restoreMock', true),
    importSchoolData: command('importSchoolData', true),
    createAccount: command('createAccount'),
    updateAccount: command('updateAccount'),
    deleteAccount: command('deleteAccount'),
    revealPassword: command('revealPassword'),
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

import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, resolve } from 'node:path';
import { createMockData } from '../src/mock';
import type { Result, SchoolData, SchoolSnapshot } from '../src/types';
import { initialAccounts, listAccount, matchesPassword, passwordVault, publicAccount, usernameKey, validPassword, validUsername, type StoredAccount } from './accounts';
import { addRatificationExamples } from './demo';
import { isLegacySchoolData } from './import';
import { fail, schoolActions, success } from './school';

interface Database {
  data: SchoolData;
  accounts: StoredAccount[];
  canImport: boolean;
  revision: number;
  ratificationExamplesAdded?: boolean;
}

const cookieName = 'fya_session';
const sessionAge = 12 * 60 * 60;
const loginWindow = 60_000;
const moderatorCommands = new Set(['saveFamily', 'enroll', 'pay', 'payRaffle']);
const forbidden = fail('Esta acción requiere una cuenta de administrador.');

function respond(res: ServerResponse, status: number, result: Result, snapshot?: SchoolSnapshot) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ result, snapshot }));
}

async function jsonBody(req: IncomingMessage): Promise<Record<string, unknown> | undefined> {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return undefined;
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return undefined;
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    bytes += chunk.length;
    if (bytes > 8 * 1024 * 1024) return undefined;
    chunks.push(chunk);
  }
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

function loadDatabase(file: string, protect: ReturnType<typeof passwordVault>['protect']) {
  function save(next: Database) {
    mkdirSync(dirname(file), { recursive: true });
    const temporary = `${file}.tmp`;
    writeFileSync(temporary, JSON.stringify(next), { mode: 0o600 });
    renameSync(temporary, file);
  }

  if (existsSync(file)) {
    const database = JSON.parse(readFileSync(file, 'utf8')) as Database;
    const data = database.canImport ? createMockData()
      : database.ratificationExamplesAdded ? database.data : addRatificationExamples(database.data);
    if (data !== database.data && (!database.canImport || JSON.stringify(database.data) !== JSON.stringify(data))) {
      database.data = data;
      database.ratificationExamplesAdded = true;
      database.revision++;
      save(database);
    }
    return { database, save };
  }
  const database: Database = {
    data: createMockData(), accounts: initialAccounts(protect), canImport: true, revision: 0, ratificationExamplesAdded: true,
  };
  save(database);
  return { database, save };
}

export function createApi(file = resolve(process.env.MATRICULA_DATA_FILE || '.matricula/data.json')) {
  const vault = passwordVault(`${file}.key`);
  const storage = loadDatabase(file, vault.protect);
  let database = storage.database;
  const sessions = new Map<string, { accountId: string; expires: number }>();
  const loginAttempts = new Map<string, { count: number; expires: number }>();

  function commit(changes: Partial<Omit<Database, 'revision'>>) {
    const next = { ...database, ...changes, revision: database.revision + 1 };
    storage.save(next);
    database = next;
  }

  function snapshot(account: StoredAccount): SchoolSnapshot {
    const admin = account.role === 'admin';
    return {
      account: publicAccount(account), accounts: admin ? database.accounts.map(listAccount) : [],
      data: database.data, canImport: admin && database.canImport, revision: database.revision,
    };
  }

  function execute(account: StoredAccount, token: string, name: string, args: unknown[]): Result {
    if (name === 'createAccount' || name === 'updateAccount') {
      const creating = name === 'createAccount';
      const id = creating ? randomUUID() : args[0];
      const [user, password, role] = creating ? args : args.slice(1);
      const target = creating ? undefined : database.accounts.find((item) => item.id === id);
      if (!creating && !target) return fail('La cuenta ya no está disponible.');
      if (typeof user !== 'string' || !validUsername(usernameKey(user))) return fail('Ingresa un usuario de 3 a 40 caracteres. Usa letras sin tildes, números, puntos, guiones o guiones bajos.');
      if (typeof password !== 'string' || ((creating || password !== '') && !validPassword(password))) return fail('Ingresa una contraseña de 8 a 128 caracteres.');
      const username = usernameKey(user);
      if (database.accounts.some((item) => item.id !== id && item.username === username)) return fail('Ese nombre de usuario ya existe.');
      if (target) {
        const secret = password ? vault.protect(target.id, password) : {};
        const updated = { ...target, username, ...secret };
        commit({ accounts: database.accounts.map((item) => item.id === target.id ? updated : item) });
        if (password) revokeSessions(target.id, token);
      } else {
        if (role !== 'admin' && role !== 'moderator') return fail('Selecciona un rol válido.');
        const accountId = String(id);
        commit({ accounts: [...database.accounts, { id: accountId, username, role, ...vault.protect(accountId, password) }] });
      }
      return success;
    }
    if (name === 'deleteAccount' || name === 'revealPassword') {
      const [id] = args;
      const target = database.accounts.find((item) => item.id === id);
      if (!target) return fail('La cuenta ya no está disponible.');
      if (name === 'revealPassword') {
        if (!target.encryptedPassword) return fail('Asigna una contraseña nueva a esta cuenta para poder consultarla.');
        return { ok: true, password: vault.reveal(target.id, target.encryptedPassword) };
      }
      if (target.id === account.id) return fail('No puedes eliminar la cuenta con la que iniciaste sesión.');
      commit({ accounts: database.accounts.filter((item) => item.id !== target.id) });
      revokeSessions(target.id);
      return success;
    }
    if (name === 'importSchoolData') {
      if (!database.canImport) return fail('El servidor ya tiene cambios. La importación solo está disponible al iniciar el sistema.');
      const [data] = args;
      if (!isLegacySchoolData(data)) return fail('Los datos del navegador tienen un formato inválido.');
      commit({ data, canImport: false });
      return success;
    }
    const { actions, getData } = schoolActions(account, database.data);
    if (!Object.hasOwn(actions, name)) return fail('Acción desconocida.');
    const action = actions[name as keyof typeof actions] as (...values: unknown[]) => Result;
    const result = action(...args);
    if (result.ok) commit({
      data: getData(), canImport: false,
      ratificationExamplesAdded: database.ratificationExamplesAdded || name === 'restoreMock',
    });
    return result;
  }

  function revokeSessions(accountId: string, keepToken?: string) {
    for (const [token, session] of sessions) {
      if (session.accountId === accountId && token !== keepToken) sessions.delete(token);
    }
  }

  function setCookie(req: IncomingMessage, res: ServerResponse, token: string) {
    const secure = process.env.MATRICULA_SECURE_COOKIE === '1' || ('encrypted' in req.socket && req.socket.encrypted);
    res.setHeader('Set-Cookie', `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${token ? sessionAge : 0}${secure ? '; Secure' : ''}`);
  }

  return async function api(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const path = req.url?.split('?')[0];
    if (!path?.startsWith('/api/')) return next();
    try {
      const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1) ?? '';
      const body = req.method === 'POST' ? await jsonBody(req) : undefined;
      if (req.method === 'POST' && !body) return respond(res, 400, fail('La solicitud no es válida.'));
      if (path === '/api/login' && body) {
        const { username, password } = body;
        if (typeof username !== 'string' || typeof password !== 'string' || username.length > 100 || !validPassword(password)) {
          return respond(res, 401, fail('El usuario o la contraseña son incorrectos.'));
        }
        const time = Date.now();
        for (const [id, attempt] of loginAttempts) if (attempt.expires <= time) loginAttempts.delete(id);
        const address = req.socket.remoteAddress ?? '';
        const attempt = loginAttempts.get(address) ?? { count: 0, expires: time + loginWindow };
        if (attempt.count >= 15) return respond(res, 429, fail('Demasiados intentos. Espera un minuto y vuelve a intentarlo.'));
        const account = database.accounts.find((item) => item.username === usernameKey(username));
        const correct = matchesPassword(password, (account ?? database.accounts[0]).passwordHash);
        if (!account || !correct) {
          loginAttempts.set(address, { ...attempt, count: attempt.count + 1 });
          return respond(res, 401, fail('El usuario o la contraseña son incorrectos.'));
        }
        loginAttempts.delete(address);
        for (const [id, session] of sessions) if (session.expires <= time) sessions.delete(id);
        sessions.delete(token);
        const newToken = randomBytes(32).toString('hex');
        sessions.set(newToken, { accountId: account.id, expires: time + sessionAge * 1000 });
        setCookie(req, res, newToken);
        return respond(res, 200, success, snapshot(account));
      }
      if (path === '/api/logout' && body) {
        sessions.delete(token);
        setCookie(req, res, '');
        return respond(res, 200, success);
      }
      const session = sessions.get(token);
      const account = session && session.expires > Date.now() && database.accounts.find(({ id }) => id === session.accountId);
      if (!account) return respond(res, 401, fail('Inicia sesión para continuar.'));
      if (path === '/api/session' && req.method === 'GET') return respond(res, 200, success, snapshot(account));
      if (path === '/api/commands' && body && typeof body.name === 'string' && Array.isArray(body.args)) {
        if (account.role !== 'admin' && !moderatorCommands.has(body.name)) return respond(res, 403, forbidden);
        const result = execute(account, token, body.name, body.args);
        const current = database.accounts.find(({ id }) => id === account.id) ?? account;
        return respond(res, result.ok ? 200 : 400, result, body.name === 'revealPassword' ? undefined : snapshot(current));
      }
      return respond(res, 404, fail('Acción desconocida.'));
    } catch (error) {
      if (error instanceof TypeError) return respond(res, 400, fail('La solicitud contiene datos inválidos.'));
      console.error('Error de matrícula:', error);
      return respond(res, 500, fail('No se pudieron guardar o consultar los datos. Inténtalo nuevamente.'));
    }
  };
}

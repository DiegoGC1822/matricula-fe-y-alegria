import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApi } from '../dist/server/api.js';

const initialAdmin = 'Admin-de-pruebas1';
const initialModerator = 'Moderador-de-pruebas1';
process.env.MATRICULA_ADMIN_PASSWORD = initialAdmin;
process.env.MATRICULA_MODERATOR_PASSWORD = initialModerator;

async function instance(file) {
  const api = createApi(file);
  const server = createServer((req, res) => api(req, res, () => res.writeHead(404).end()));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/`;
  return {
    browser() {
      let cookie;
      async function request(path, fields) {
        const headers = new Headers(cookie ? { Cookie: cookie } : {});
        if (fields) headers.set('Content-Type', 'application/json');
        const response = await fetch(base + path, {
          headers, method: fields ? 'POST' : 'GET', body: fields && JSON.stringify(fields),
        });
        const newCookie = response.headers.get('Set-Cookie');
        if (newCookie) {
          assert.match(newCookie, /HttpOnly; SameSite=Strict/);
          cookie = newCookie.split(';')[0];
        }
        return { status: response.status, ...await response.json() };
      }
      return {
        login: (username, password) => request('login', { username, password }),
        logout: () => request('logout', {}),
        session: () => request('session'),
        command: (name, ...args) => request('commands', { name, args }),
      };
    },
    async close() {
      server.close();
      await once(server, 'close');
    },
  };
}

async function temporaryDatabase(t) {
  const directory = await mkdtemp(join(tmpdir(), 'matricula-'));
  const file = join(directory, 'data.json');
  t.after(async () => { await unlink(file); await unlink(`${file}.key`); await rmdir(directory); });
  return file;
}

test('permite pagos del moderador y reserva las anulaciones, el borrado y la configuración al administrador', async (t) => {
  const app = await instance(await temporaryDatabase(t));
  t.after(app.close);
  const admin = app.browser();
  const moderator = app.browser();
  assert.equal((await moderator.command('saveFamily')).status, 401);
  assert.equal((await moderator.login('directivo', 'matricula123')).status, 401);
  const login = await moderator.login('moderador', initialModerator);
  assert.equal(login.snapshot.account.role, 'moderator');
  assert.deepEqual(login.snapshot.accounts, []);
  const adminLogin = await admin.login('administrador', initialAdmin);
  assert.equal(adminLogin.snapshot.account.role, 'admin');
  assert.equal(adminLogin.snapshot.accounts.length, 2);
  assert.equal('passwordHash' in adminLogin.snapshot.accounts[0], false);

  const year = 2027;
  const family = login.snapshot.data[year].families[0];
  const [student, unenrolled] = family.students;
  const [payment] = student.enrollment.payments;
  const voidArguments = [year, family.id, student.id, payment.conceptId, [payment.id]];
  for (const [action, args] of [
    ['addYear', [2028]], ['saveSection', [year, login.snapshot.data[year].sections[0]]],
    ['saveConcept', [year, login.snapshot.data[year].concepts[0]]], ['setRaffleAmount', [year, 1200]],
    ['restoreMock', []], ['importSchoolData', [login.snapshot.data]],
    ['createAccount', ['otra', 'Clave-de-prueba', 'admin']], ['voidPayment', voidArguments],
    ['voidRaffle', [year, family.id, family.raffle.date]], ['deleteFamily', [year, family.id]],
    ['deleteStudent', [year, family.id, student.id]],
  ]) assert.equal((await moderator.command(action, ...args)).status, 403, action);

  const draft = { padron: family.padron, guardian: { ...family.guardian, phone: '999999999' }, students: family.students };
  assert.equal((await moderator.command('saveFamily', year, { ...draft, students: [student] }, family.id)).status, 400);
  assert.equal((await moderator.command('saveFamily', year, draft, family.id)).status, 200);
  const section = login.snapshot.data[year].sections[0];
  assert.equal((await moderator.command('enroll', year, family.id, unenrolled.id, section.id)).result.ok, true);
  assert.equal((await admin.command('setRaffleAmount', year, 1200)).result.ok, true);

  const annulled = await admin.command('voidPayment', ...voidArguments);
  const cancelledPayment = annulled.snapshot.data[year].families[0].students[0].enrollment.payments[0];
  assert.equal(cancelledPayment.id, payment.id);
  assert.equal(cancelledPayment.cancellation.by, 'administrador');
  assert.equal((await admin.command('voidPayment', ...voidArguments)).status, 400);
  const repaid = await moderator.command('pay', year, family.id, student.id, payment.conceptId);
  assert.equal(repaid.result.ok, true);
  const payments = repaid.snapshot.data[year].families[0].students[0].enrollment.payments;
  assert.equal(payments.filter((item) => !item.cancellation)[0].amount, payment.amount);
  assert.equal((await admin.command('voidPayment', ...voidArguments)).status, 400);

  const raffle = await admin.command('voidRaffle', year, family.id, family.raffle.date);
  assert.equal(raffle.snapshot.data[year].families[0].raffle, null);
  assert.equal(raffle.snapshot.data[year].families[0].cancelledRaffles[0].amount, family.raffle.amount);
  assert.equal((await moderator.command('payRaffle', year, family.id, 1200)).result.ok, true);
  assert.equal((await admin.command('deleteStudent', year, family.id, student.id)).snapshot.data[year].families[0].students.length, 1);
  const deleted = await admin.command('deleteFamily', year, family.id);
  assert.equal(deleted.snapshot.data[year].families.some(({ id }) => id === family.id), false);
  assert.deepEqual(deleted.snapshot.data[2026], login.snapshot.data[2026]);
});

test('importa los datos anteriores una vez y conserva las cuentas nuevas al reiniciar', async (t) => {
  const file = await temporaryDatabase(t);
  const app = await instance(file);
  try {
    const admin = app.browser();
    const login = await admin.login('administrador', initialAdmin);
    const data = login.snapshot.data;
    data[2027].families[0].padron = '0109';
    assert.equal((await admin.command('importSchoolData', {})).status, 400);
    const imported = await admin.command('importSchoolData', data);
    assert.equal(imported.snapshot.canImport, false);
    assert.equal((await admin.command('importSchoolData', data)).status, 400);
    assert.equal((await admin.command('createAccount', 'nueva.administradora', 'Clave-asignada1', 'admin')).result.ok, true);
    assert.equal((await admin.command('createAccount', 'NUEVO.MODERADOR', 'Clave-asignada2', 'moderator')).result.ok, true);
    assert.equal((await admin.command('createAccount', 'nuevo.moderador', 'Otra-clave1', 'admin')).status, 400);
    assert.equal((await admin.logout()).result.ok, true);
    assert.equal((await admin.session()).status, 401);
  } finally {
    await app.close();
  }
  const restarted = await instance(file);
  t.after(restarted.close);
  const admin = restarted.browser();
  const moderator = restarted.browser();
  assert.equal((await moderator.login('nuevo.moderador', 'Clave-asignada2')).snapshot.data[2027].families[0].padron, '0109');
  assert.equal((await admin.login('nueva.administradora', 'Clave-asignada1')).snapshot.account.role, 'admin');
  assert.equal((await admin.command('restoreMock')).snapshot.accounts.length, 4);
});

test('las fichas de demostración son distintas y una recuperación conserva el historial sin duplicar la ficha', async (t) => {
  const app = await instance(await temporaryDatabase(t));
  t.after(app.close);
  const moderator = app.browser();
  const { snapshot } = await moderator.login('moderador', initialModerator);
  const families = Object.values(snapshot.data).flatMap(({ families }) => families);
  const students = families.flatMap((family) => family.students);
  assert.equal(new Set(families.map((family) => family.guardian.dni)).size, families.length);
  assert.equal(new Set(students.map((student) => student.dni)).size, students.length);
  for (const year of [2025, 2026]) {
    assert.ok(snapshot.data[year].families.filter((family) => family.students.some(({ enrollment }) => enrollment)).length >= 3);
  }

  const original = snapshot.data[2026].families[0];
  const [historical] = original.students;
  const origin = { year: 2026, familyId: original.id };
  const draft = { padron: '0088', guardian: original.guardian, students: original.students, recoveredFrom: origin };
  const saved = await moderator.command('saveFamily', 2027, draft);
  const recovered = saved.snapshot.data[2027].families.find(({ id }) => id === saved.result.id);
  assert.deepEqual(saved.snapshot.data[2026].families[0], original);
  assert.deepEqual(recovered.recoveredFrom, origin);
  assert.equal(recovered.students[0].id, historical.id);
  assert.equal(recovered.students[0].enrollment, null);
  assert.equal(recovered.raffle, null);

  const duplicate = await moderator.command('saveFamily', 2027, draft);
  assert.equal(duplicate.status, 400);
  assert.equal(duplicate.result.familyId, recovered.id);
  assert.equal(duplicate.result.message, `El alumno ${historical.name} ya está registrado en 2027 con el apoderado ${original.guardian.name}.`);
  const sectionId = historical.enrollment.sectionId;
  const enrolled = await moderator.command('enroll', 2027, recovered.id, historical.id, sectionId);
  assert.equal(enrolled.snapshot.data[2027].families.at(-1).students[0].enrollment.kind, 'Ratificación');
  const ordinaryDraft = { ...draft, padron: '0089', recoveredFrom: undefined };
  const clash = await moderator.command('saveFamily', 2027, ordinaryDraft);
  assert.equal(clash.result.message, `El alumno ${historical.name} ya está matriculado en 2027 con el apoderado ${original.guardian.name}.`);
  const editedDraft = { ...draft, padron: '0090', guardian: { ...original.guardian, dni: '59999999' }, students: [
    { ...historical, dni: '79999999' },
  ] };
  assert.equal((await moderator.command('saveFamily', 2027, editedDraft)).result.message, clash.result.message);
});

test('añade ejemplos a una demostración guardada y permite ratificar tres fichas de cada año', async (t) => {
  const file = await temporaryDatabase(t);
  const initial = await instance(file);
  await initial.close();
  const stored = JSON.parse(await readFile(file, 'utf8'));
  const years = [2025, 2026];
  for (const year of years) stored.data[year].families = stored.data[year].families.slice(0, 3);
  stored.data[2026].families[0].guardian.phone = '911222333';
  stored.canImport = false;
  delete stored.ratificationExamplesAdded;
  await writeFile(file, JSON.stringify(stored));
  const app = await instance(file);
  t.after(app.close);
  const moderator = app.browser();
  const { snapshot } = await moderator.login('moderador', initialModerator);
  assert.deepEqual(snapshot.data[2027], stored.data[2027]);
  let padron = 900;
  for (const year of years) {
    const families = snapshot.data[year].families;
    assert.deepEqual(families.slice(0, 3), stored.data[year].families);
    const examples = families.slice(3);
    assert.equal(examples.length, 3);
    for (const source of examples) {
      const draft = {
        padron: String(padron++), guardian: source.guardian, students: source.students,
        recoveredFrom: { year, familyId: source.id },
      };
      const saved = await moderator.command('saveFamily', 2027, draft);
      assert.equal(saved.result.ok, true);
      for (const student of source.students) {
        const enrolled = await moderator.command('enroll', 2027, saved.result.id, student.id, student.enrollment.sectionId);
        const family = enrolled.snapshot.data[2027].families.find(({ id }) => id === saved.result.id);
        assert.equal(family.students.find(({ id }) => id === student.id).enrollment.kind, 'Ratificación');
      }
    }
  }
});

test('gestiona cuentas por id, cifra las contraseñas y protege la sesión del administrador en uso', async (t) => {
  const file = await temporaryDatabase(t);
  const app = await instance(file);
  try {
    const admin = app.browser();
    const adminOtherSession = app.browser();
    const moderator = app.browser();
    const { snapshot } = await admin.login('administrador', initialAdmin);
    await adminOtherSession.login('administrador', initialAdmin);
    await moderator.login('moderador', initialModerator);
    assert.equal((await admin.command('deleteAccount', snapshot.account.id)).status, 400);
    for (const name of ['updateAccount', 'deleteAccount', 'revealPassword']) {
      assert.equal((await moderator.command(name, snapshot.account.id)).status, 403);
    }
    const firstPassword = 'Contraseña asignada 1';
    const secondPassword = 'Contraseña asignada 2';
    const added = await admin.command('createAccount', 'coordinacion', firstPassword, 'moderator');
    const target = added.snapshot.accounts.find(({ username }) => username === 'coordinacion');
    assert.equal(target.passwordAvailable, true);
    assert.equal('encryptedPassword' in target, false);
    assert.equal((await admin.command('revealPassword', target.id)).result.password, firstPassword);
    assert.ok(!(await readFile(file, 'utf8')).includes(firstPassword));
    const created = app.browser();
    assert.equal((await created.login('coordinacion', firstPassword)).status, 200);

    assert.equal((await admin.command('updateAccount', target.id, 'moderador', '')).status, 400);
    const renamed = await admin.command('updateAccount', target.id, 'secretaria', '');
    assert.equal(renamed.result.ok, true);
    assert.equal((await created.session()).snapshot.account.username, 'secretaria');
    assert.equal((await admin.command('revealPassword', target.id)).result.password, firstPassword);
    assert.equal((await admin.command('updateAccount', target.id, 'secretaria', secondPassword)).result.ok, true);
    assert.equal((await created.session()).status, 401);
    assert.equal((await created.login('secretaria', firstPassword)).status, 401);
    assert.equal((await created.login('secretaria', secondPassword)).status, 200);
    assert.equal((await admin.command('revealPassword', target.id)).result.password, secondPassword);

    const self = await admin.command('updateAccount', snapshot.account.id, 'direccion', 'Nueva-clave-de-acceso');
    assert.equal(self.snapshot.account.username, 'direccion');
    assert.equal((await admin.session()).status, 200);
    assert.equal((await adminOtherSession.session()).status, 401);
    assert.equal((await admin.command('deleteAccount', self.snapshot.account.id)).status, 400);
    assert.equal((await admin.command('deleteAccount', target.id)).result.ok, true);
    assert.equal((await created.session()).status, 401);
    assert.equal((await created.login('secretaria', secondPassword)).status, 401);
  } finally {
    await app.close();
  }

  const legacy = JSON.parse(await readFile(file, 'utf8'));
  const oldAccount = legacy.accounts.find(({ username }) => username === 'direccion');
  delete oldAccount.encryptedPassword;
  await writeFile(file, JSON.stringify(legacy));
  const restarted = await instance(file);
  t.after(restarted.close);
  const admin = restarted.browser();
  const { snapshot } = await admin.login('direccion', 'Nueva-clave-de-acceso');
  assert.equal(snapshot.accounts.find(({ id }) => id === oldAccount.id).passwordAvailable, false);
  assert.equal((await admin.command('revealPassword', oldAccount.id)).status, 400);
  assert.equal((await admin.command('updateAccount', oldAccount.id, 'direccion', initialAdmin)).result.ok, true);
  assert.equal((await admin.command('revealPassword', oldAccount.id)).result.password, initialAdmin);
});

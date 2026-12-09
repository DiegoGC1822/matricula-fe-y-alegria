import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

const storage = () => {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
};

test('funciona con almacenamiento del navegador y conserva roles, ratificaciones y cuentas', async (t) => {
  const vite = await createServer({
    configFile: false, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, ws: false },
  });
  t.after(() => vite.close());
  Object.defineProperty(globalThis, 'localStorage', { value: storage(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage(), configurable: true });
  const { createMockData } = await vite.ssrLoadModule('/src/mock.ts');
  const { readSchoolBackup } = await vite.ssrLoadModule('/src/import.ts');
  const data = createMockData();
  const admin = { id: 'admin-test', username: 'admin-test', role: 'admin', password: 'clave-prueba1', version: 1 };
  const moderator = { id: 'mod-test', username: 'mod-test', role: 'moderator', password: 'clave-prueba2', version: 1 };
  localStorage.setItem('fya-matricula-data', JSON.stringify({ state: { data, accounts: [admin, moderator] } }));
  const { useSchoolStore } = await vite.ssrLoadModule('/src/store.ts');
  const state = () => useSchoolStore.getState();
  assert.equal((await state().signIn(admin.username, admin.password)).ok, true);
  assert.equal((await state().deleteAccount(admin.id)).ok, false);
  assert.equal((await state().createAccount('asistente', 'clave-prueba3', 'moderator')).ok, true);
  const created = state().accounts.find(({ username }) => username === 'asistente');
  assert.equal((await state().revealPassword(created.id)).password, 'clave-prueba3');
  assert.equal((await state().updateAccount(admin.id, 'direccion', 'clave-prueba4')).ok, true);
  assert.equal(state().account.username, 'direccion');
  assert.equal((await state().deleteAccount(created.id)).ok, true);
  await state().signOut();
  assert.equal((await state().signIn('direccion', 'clave-prueba4')).ok, true);
  assert.equal((await state().importSchoolData(readSchoolBackup(JSON.stringify({ data })))).ok, true);
  await state().signOut();

  assert.equal((await state().signIn(moderator.username, moderator.password)).ok, true);
  assert.equal((await state().restoreMock()).ok, false);
  assert.equal((await state().revealPassword(admin.id)).ok, false);
  assert.equal((await state().deleteFamily(2027, data[2027].families[0].id)).ok, false);
  const original = state().data[2025].families[0];
  const recovered = await state().saveFamily(2027, {
    padron: '0099', guardian: original.guardian, students: original.students,
    recoveredFrom: { year: 2025, familyId: original.id },
  });
  assert.equal(recovered.ok, true);
  const student = original.students[0];
  assert.equal((await state().enroll(2027, recovered.id, student.id, student.enrollment.sectionId)).ok, true);
  const saved = JSON.parse(localStorage.getItem('fya-matricula-data')).state;
  const family = saved.data[2027].families.find(({ id }) => id === recovered.id);
  assert.equal(family.students[0].enrollment.kind, 'Ratificación');
});

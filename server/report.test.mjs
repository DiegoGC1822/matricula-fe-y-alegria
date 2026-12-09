import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { createServer } from 'vite';

test('el reporte familiar exporta solo al alumno que coincide con la sección', async (t) => {
  const vite = await createServer({
    configFile: false, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
  });
  t.after(() => vite.close());
  const { createMockData } = await vite.ssrLoadModule('/src/mock.ts');
  const { downloadReport, enrollmentReport } = await vite.ssrLoadModule('/src/export.ts');
  const year = createMockData()[2027];
  const family = year.families.find(({ padron }) => padron === '0028');
  const [selected, sibling] = family.students;
  assert.notEqual(selected.enrollment.sectionId, sibling.enrollment.sectionId);
  const sections = year.sections.filter(({ id }) => id === selected.enrollment.sectionId);

  const unfiltered = enrollmentReport(year, year.sections, 'families');
  assert.equal(unfiltered.rows.filter(({ familyId }) => familyId === family.id).length, 2);
  const report = enrollmentReport(year, sections, 'families');
  const familyRows = report.rows.filter(({ familyId }) => familyId === family.id);
  assert.deepEqual(familyRows.map(({ values }) => values.slice(0, 5)), [[
    family.padron, family.guardian.name, family.guardian.dni, selected.name, selected.dni,
  ]]);

  let clicked = false;
  const link = { click() { clicked = true; } };
  globalThis.document = { createElement: () => link };
  try {
    downloadReport(report);
    assert.equal(clicked, true);
    assert.equal(link.download, 'matriculas-familias-2027.xlsx');
    const blob = resolveObjectURL(link.href);
    const workbook = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    assert.match(strFromU8(workbook['xl/workbook.xml']), /name="Familias"/);
    const worksheet = strFromU8(workbook['xl/worksheets/sheet1.xml']);
    assert.ok(worksheet.includes(family.guardian.name) && worksheet.includes(selected.name));
    assert.ok(!worksheet.includes(sibling.name));
  } finally {
    delete globalThis.document;
  }

  const studentReport = enrollmentReport(year, sections, 'students');
  assert.equal(studentReport.filename, 'matriculas-2027.xlsx');
  assert.deepEqual(studentReport.headers, ['Alumno', 'DNI', 'Nivel', 'Grado', 'Sección', 'Modalidad']);
  assert.deepEqual(studentReport.rows.map(({ values }) => values), report.rows.map(({ values }) => values.slice(3)));
});

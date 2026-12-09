import { strToU8, zipSync } from 'fflate';
import { familyMembers } from './domain';
import type { SchoolYear, Section } from './types';

const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const mainNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNs = 'http://schemas.openxmlformats.org/package/2006/relationships';
const escapeXml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export type ReportMode = 'students' | 'families';

const enrollmentColumns = ['Nivel', 'Grado', 'Sección', 'Modalidad'];

export function enrollmentReport(year: SchoolYear, sections: Section[], mode: ReportMode) {
  const byFamily = mode === 'families';
  const includedSections = new Set(sections.map(({ id }) => id));
  const rows = familyMembers(year).flatMap(({ family, student, section }) => {
    if (!student.enrollment || !section || !includedSections.has(section.id)) return [];
    const enrollment = [student.name, student.dni, section.level, section.grade, section.name, student.enrollment.kind];
    return [{
      id: `${family.id}/${student.id}`,
      familyId: family.id,
      values: byFamily ? [family.padron, family.guardian.name, family.guardian.dni, ...enrollment] : enrollment,
    }];
  });
  const headers = byFamily
    ? ['Padrón APAFA', 'Apoderado', 'DNI del apoderado', 'Alumno', 'DNI del alumno', ...enrollmentColumns]
    : ['Alumno', 'DNI', ...enrollmentColumns];
  return {
    headers, rows, familyCount: new Set(rows.map(({ familyId }) => familyId)).size,
    sheetName: byFamily ? 'Familias' : 'Matrículas',
    filename: `matriculas-${byFamily ? 'familias-' : ''}${year.year}.xlsx`,
  };
}

export function downloadReport(report: ReturnType<typeof enrollmentReport>) {
  const cells = [report.headers, ...report.rows.map(({ values }) => values)].map((row, index) =>
    '<row r="' + (index + 1) + '">' + row.map((value, column) =>
      '<c r="' + String.fromCharCode(65 + column) + (index + 1) + '" t="inlineStr"><is><t xml:space="preserve">' +
      escapeXml(value) + '</t></is></c>').join('') + '</row>').join('');
  const files = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="' + packageNs + '"><Relationship Id="rId1" Type="' + officeNs + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="' + mainNs + '" xmlns:r="' + officeNs + '"><sheets><sheet name="' + report.sheetName + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + packageNs + '"><Relationship Id="rId1" Type="' + officeNs + '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="' + mainNs + '"><sheetData>' + cells + '</sheetData></worksheet>',
  };
  const archive = zipSync(Object.fromEntries(Object.entries(files).map(([name, body]) => [name, strToU8(xml + body)])));
  const buffer = Uint8Array.from(archive).buffer;
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: report.filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import { strToU8, zipSync } from 'fflate';

const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const mainNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNs = 'http://schemas.openxmlformats.org/package/2006/relationships';
const escapeXml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function downloadEnrollments(year: number, rows: string[][]) {
  const cells = [['Alumno', 'DNI', 'Nivel', 'Grado', 'Sección', 'Modalidad'], ...rows].map((row, index) =>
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
    'xl/workbook.xml': '<workbook xmlns="' + mainNs + '" xmlns:r="' + officeNs + '"><sheets><sheet name="Matrículas" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + packageNs + '"><Relationship Id="rId1" Type="' + officeNs + '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="' + mainNs + '"><sheetData>' + cells + '</sheetData></worksheet>',
  };
  const archive = zipSync(Object.fromEntries(Object.entries(files).map(([name, body]) => [name, strToU8(xml + body)])));
  const buffer = Uint8Array.from(archive).buffer;
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'matriculas-' + year + '.xlsx' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

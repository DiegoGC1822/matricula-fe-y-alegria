import type { Family, FeeConcept, Guardian, Level, SchoolData, Section, StudentProfile, Year } from './types';

export const DEMO = { user: 'directivo', password: 'matricula123', name: 'María Campos' } as const;
export const levels: Level[] = ['Inicial', 'Primaria', 'Secundaria'];

function sections(): Section[] {
  return levels.flatMap((level) => {
    const grades = level === 'Inicial' ? ['3 años', '4 años', '5 años']
      : Array.from({ length: level === 'Primaria' ? 6 : 5 }, (_, i) => (i + 1) + '.º');
    return grades.flatMap((grade, i) =>
      (level === 'Primaria' && i === 0 ? ['A', 'B'] : ['A']).map((name) => ({
        id: sectionId(level, grade, name), level, grade, name, capacity: level === 'Inicial' ? 18 : 25,
      })),
    );
  });
}

const sectionId = (level: Level, grade: string, section = 'A') => [level, grade, section].join('/');

function concepts(): FeeConcept[] {
  return [
    { id: 'copias-i', name: 'Fotocopia · Inicial', amount: 1500, levels: ['Inicial'] },
    { id: 'copias-p', name: 'Fotocopia · Primaria', amount: 2000, levels: ['Primaria'] },
    { id: 'copias-s', name: 'Fotocopia · Secundaria', amount: 2500, levels: ['Secundaria'] },
    { id: 'agenda', name: 'Agenda', amount: 1500, levels: [...levels] },
    { id: 'crt', name: 'CRT', amount: 2000, levels: [...levels] },
    { id: 'auxiliar', name: 'Auxiliar', amount: 3000, levels: ['Inicial', 'Primaria'] },
  ];
}

const guardian = (n: number, name: string): Guardian => ({
  name, dni: String(40000000 + n), phone: '9001200' + String(n).padStart(2, '0'), address: 'Jr. Las Flores ' + (100 + n),
});

const student = (n: number, name: string): StudentProfile => ({
  id: 'alumno-' + n, name, dni: String(70000000 + n),
});

const people = {
  qu: guardian(1, 'María Elena Quispe Rojas'), ra: guardian(2, 'Ana Lucía Ramos Salazar'),
  go: guardian(3, 'Patricia Gómez Huamán'), fl: guardian(4, 'Carmen Julia Flores'),
  pa: guardian(5, 'Carlos Alberto Paredes León'), su: guardian(6, 'Rosa Isabel Medina Torres'),
};
const students = {
  val: student(1, 'Valentina Paredes Quispe'), mat: student(2, 'Mateo Paredes Quispe'),
  luc: student(3, 'Luciana Ramos Salazar'), die: student(4, 'Diego Ramos Salazar'),
  thi: student(5, 'Thiago Gómez Huamán'), cam: student(6, 'Camila Gómez Huamán'),
  rod: student(7, 'Rodrigo Flores'), seb: student(8, 'Sebastián Paredes León'),
  sof: student(9, 'Sofía Medina Torres'),
};

type SeedStudent = [StudentProfile, Level, string, ('Matrícula' | 'Ratificación' | null)?, ('parcial' | 'completo')?];

function family(year: Year, padron: string, parent: Guardian, members: SeedStudent[], day: number, raffle = false): Family {
  const id = [year, padron].join('-');
  const date = year + '-01-' + String(day).padStart(2, '0') + 'T10:00:00-05:00';
  return {
    id, padron, guardian: { ...parent }, updatedAt: date,
    raffle: raffle ? { amount: 1000, date: year + '-04-12T10:00:00-05:00' } : null,
    students: members.map(([profile, level, grade, kind = 'Matrícula', paid]) => {
      const charges = concepts().filter((concept) => concept.levels.includes(level)).map((concept) => ({
        conceptId: concept.id, name: concept.name, amount: concept.amount,
      }));
      return {
        ...profile,
        enrollment: kind ? {
          sectionId: sectionId(level, grade), kind, date, charges,
          payments: (paid === 'completo' ? charges : paid === 'parcial' ? charges.slice(0, 1) : []).map((charge) => ({
            id: [id, profile.id, charge.conceptId].join('-'), conceptId: charge.conceptId,
            date, amount: paid === 'parcial' ? 1000 : charge.amount,
          })),
        } : null,
      };
    }),
  };
}

export function createMockData(): SchoolData {
  const records = [
    { year: 2025, families: [
      family(2025, '0018', people.qu, [[students.val, 'Primaria', '2.º', 'Matrícula', 'completo'], [students.mat, 'Primaria', '4.º']], 12, true),
      family(2025, '0036', people.fl, [[students.rod, 'Primaria', '3.º', 'Matrícula', 'parcial']], 14, true),
      family(2025, '0051', people.ra, [[students.luc, 'Inicial', '3 años'], [students.die, 'Primaria', '1.º']], 17),
    ] },
    { year: 2026, families: [
      family(2026, '0009', people.qu, [[students.val, 'Primaria', '3.º', 'Ratificación', 'completo'], [students.mat, 'Primaria', '5.º', 'Ratificación']], 13),
      family(2026, '0021', people.ra, [[students.luc, 'Inicial', '4 años', 'Ratificación'], [students.die, 'Primaria', '2.º', 'Ratificación']], 16, true),
      family(2026, '0035', people.go, [[students.thi, 'Inicial', '5 años'], [students.cam, 'Primaria', '4.º']], 21),
    ] },
    { year: 2027, families: [
      family(2027, '0007', people.qu, [[students.val, 'Primaria', '4.º', 'Ratificación', 'parcial'], [students.mat, 'Primaria', '6.º', null]], 18, true),
      family(2027, '0012', people.ra, [[students.luc, 'Inicial', '5 años', 'Ratificación', 'parcial'], [students.die, 'Primaria', '3.º', null]], 20),
      family(2027, '0028', people.go, [[students.thi, 'Primaria', '1.º', 'Ratificación', 'completo'], [students.cam, 'Primaria', '5.º', 'Ratificación', 'completo']], 22, true),
      family(2027, '0034', people.pa, [[students.seb, 'Secundaria', '1.º']], 23),
      family(2027, '0040', people.su, [[students.sof, 'Inicial', '4 años', null]], 25),
    ] },
  ];
  return Object.fromEntries(records.map((record) => [record.year, {
    ...record, sections: sections(), concepts: concepts(), raffleAmount: 1000,
  }]));
}

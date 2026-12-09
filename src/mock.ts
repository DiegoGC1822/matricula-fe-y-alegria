import type { Family, FeeConcept, Guardian, Level, SchoolData, Section, StudentProfile, Year } from './types';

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
  re: guardian(7, 'Daniela Rentería Salas'), ma: guardian(8, 'Víctor Mario Salas Mendoza'),
  er: guardian(9, 'Elena Cárdenas Silva'), mo: guardian(10, 'José Manuel Molina Ruiz'),
  or: guardian(11, 'Beatriz Ortega Castillo'),
  lo: guardian(12, 'Nora Isabel Loyola Vega'), hu: guardian(13, 'Andrés Huerta Ponce'),
  ro: guardian(14, 'Verónica Rocca Díaz'), es: guardian(15, 'Mónica Espinoza Lara'),
  za: guardian(16, 'Ricardo Zavaleta Ruiz'), ar: guardian(17, 'Julia Arce Soto'),
};
const students = {
  val: student(1, 'Valentina Paredes Quispe'), mat: student(2, 'Mateo Paredes Quispe'),
  luc: student(3, 'Luciana Ramos Salazar'), die: student(4, 'Diego Ramos Salazar'),
  thi: student(5, 'Thiago Gómez Huamán'), cam: student(6, 'Camila Gómez Huamán'),
  rod: student(7, 'Rodrigo Flores'), seb: student(8, 'Sebastián Paredes León'),
  sof: student(9, 'Sofía Medina Torres'),
  ad: student(10, 'Adriana Vargas Rentería'), sa: student(11, 'Samuel Vargas Rentería'),
  ni: student(12, 'Nicolás Salas Mora'), em: student(13, 'Emilia Salas Mora'),
  al: student(14, 'Alonso León Cárdenas'), va: student(15, 'Vania León Cárdenas'),
  ga: student(16, 'Gabriel Molina Reyes'), jo: student(17, 'Josefina Molina Reyes'),
  li: student(18, 'Lidia Rivas Ortega'), da: student(19, 'Daniel Rivas Ortega'),
  re: student(20, 'Renata Cueva Loyola'), lu: student(21, 'Luis Cueva Loyola'),
  fa: student(22, 'Fabiana Huerta Ríos'), to: student(23, 'Tomás Mejía Rocca'),
  in: student(24, 'Inés Paz Espinoza'), ma: student(25, 'Marco Paz Espinoza'),
  br: student(26, 'Bruno Zavaleta León'), ca: student(27, 'Carla Rojas Arce'),
  mi: student(28, 'Micaela Rojas Arce'),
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
            date, amount: charge.amount,
          })),
        } : null,
      };
    }),
  };
}

export function createRatificationFamilies() {
  return {
    2025: [
      family(2025, '0101', people.lo, [[students.re, 'Primaria', '1.º'], [students.lu, 'Primaria', '3.º']], 20),
      family(2025, '0102', people.hu, [[students.fa, 'Inicial', '5 años']], 22),
      family(2025, '0103', people.ro, [[students.to, 'Secundaria', '1.º']], 24),
    ],
    2026: [
      family(2026, '0111', people.es, [[students.in, 'Inicial', '4 años'], [students.ma, 'Primaria', '2.º']], 20),
      family(2026, '0112', people.za, [[students.br, 'Secundaria', '2.º']], 22),
      family(2026, '0113', people.ar, [[students.ca, 'Primaria', '1.º'], [students.mi, 'Primaria', '4.º']], 24),
    ],
  };
}

export function createMockData(): SchoolData {
  const ratificationFamilies = createRatificationFamilies();
  const records = [
    { year: 2025, families: [
      family(2025, '0018', people.re, [[students.ad, 'Primaria', '2.º', 'Matrícula', 'completo'], [students.sa, 'Primaria', '4.º']], 12, true),
      family(2025, '0036', people.fl, [[students.rod, 'Primaria', '3.º', 'Matrícula', 'parcial']], 14, true),
      family(2025, '0051', people.ma, [[students.ni, 'Inicial', '3 años'], [students.em, 'Primaria', '1.º']], 17),
      ...ratificationFamilies[2025],
    ] },
    { year: 2026, families: [
      family(2026, '0009', people.qu, [[students.val, 'Primaria', '3.º', 'Matrícula', 'completo'], [students.mat, 'Primaria', '5.º']], 13),
      family(2026, '0021', people.er, [[students.al, 'Inicial', '4 años'], [students.va, 'Primaria', '2.º']], 16, true),
      family(2026, '0035', people.mo, [[students.ga, 'Inicial', '5 años'], [students.jo, 'Primaria', '4.º']], 21),
      ...ratificationFamilies[2026],
    ] },
    { year: 2027, families: [
      family(2027, '0007', people.or, [[students.li, 'Primaria', '4.º', 'Matrícula', 'parcial'], [students.da, 'Primaria', '6.º', null]], 18, true),
      family(2027, '0012', people.ra, [[students.luc, 'Inicial', '5 años', 'Matrícula', 'parcial'], [students.die, 'Primaria', '3.º', null]], 20),
      family(2027, '0028', people.go, [[students.thi, 'Primaria', '1.º', 'Matrícula', 'completo'], [students.cam, 'Primaria', '5.º', 'Matrícula', 'completo']], 22, true),
      family(2027, '0034', people.pa, [[students.seb, 'Secundaria', '1.º']], 23),
      family(2027, '0040', people.su, [[students.sof, 'Inicial', '4 años', null]], 25),
    ] },
  ];
  return Object.fromEntries(records.map((record) => [record.year, {
    ...record, sections: sections(), concepts: concepts(), raffleAmount: 1000,
  }]));
}

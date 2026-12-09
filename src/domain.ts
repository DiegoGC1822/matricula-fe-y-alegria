import type { Family, FamilyFormData, FamilyOrigin, SchoolData, SchoolYear, Enrollment, StudentProfile, Year } from './types';

export const normalize = (value: string) => value.trim().toLocaleLowerCase('es').normalize('NFD').replace(/\p{Diacritic}/gu, '');
export const padronKey = (padron: string) => normalize(padron).replace(/^0+(?=\d+$)/, '');
export const latestYear = (data: SchoolData): Year => Math.max(...Object.keys(data).map(Number));
export const money = (cents: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(cents / 100);
export const dateLabel = (date: string) => new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeZone: 'America/Lima' }).format(new Date(date));
export const occupancy = (year: SchoolYear, sectionId: string) =>
  year.families.flatMap((family) => family.students).filter((student) => student.enrollment?.sectionId === sectionId).length;

export const familyMembers = (year: SchoolYear) => year.families.flatMap((family) => family.students.map((student) => ({
  family, student, section: year.sections.find(({ id }) => id === student.enrollment?.sectionId),
})));

export function matchesFamily(family: Family, query: string, historical = false) {
  const term = normalize(query);
  return [family.guardian.name, family.guardian.dni, ...(historical ? [] : [family.padron])]
    .some((value) => normalize(value).includes(term));
}

export function personalData(family: Family): FamilyFormData {
  return {
    padron: '',
    guardian: { ...family.guardian },
    students: family.students.map(({ id, dni, name }) => ({ id, dni, name })),
  };
}

export function recoveredFamily(families: Family[], source: FamilyOrigin, guardianDni: string) {
  return families.find((family) => family.guardian.dni === guardianDni || (
    family.recoveredFrom?.year === source.year && family.recoveredFrom.familyId === source.familyId
  ));
}

export function studentConflict(year: SchoolYear, profiles: StudentProfile[], exceptFamilyId?: string) {
  const dnis = new Set(profiles.map(({ dni }) => dni));
  for (const family of year.families) {
    if (family.id === exceptFamilyId) continue;
    const student = family.students.find(({ dni }) => dnis.has(dni));
    if (student) {
      const status = student.enrollment ? 'matriculado' : 'registrado';
      return {
        ok: false as const, familyId: family.id,
        message: `El alumno ${student.name} ya está ${status} en ${year.year} con el apoderado ${family.guardian.name}.`,
      };
    }
  }
}

export function recoveryConflict(year: SchoolYear, source: FamilyOrigin, original: Family) {
  const conflict = studentConflict(year, original.students);
  if (conflict) return conflict;
  const recovered = recoveredFamily(year.families, source, original.guardian.dni);
  if (recovered) {
    return { ok: false as const, familyId: recovered.id, message: `La ficha del apoderado ${recovered.guardian.name} ya está registrada en ${year.year}.` };
  }
}

export function remaining(enrollment: Enrollment, conceptId?: string) {
  const charges = enrollment.charges.filter((charge) => !conceptId || charge.conceptId === conceptId);
  return charges.reduce((sum, charge) => {
    const paid = enrollment.payments.filter((payment) => payment.conceptId === charge.conceptId && !payment.cancellation)
      .reduce((total, payment) => total + payment.amount, 0);
    return sum + Math.max(0, charge.amount - paid);
  }, 0);
}

import type { Family, FamilyFormData, SchoolData, SchoolYear, Enrollment, Year } from './types';

export const normalize = (value: string) => value.trim().toLocaleLowerCase('es').normalize('NFD').replace(/\p{Diacritic}/gu, '');
export const latestYear = (data: SchoolData): Year => Math.max(...Object.keys(data).map(Number));
export const money = (cents: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(cents / 100);
export const dateLabel = (date: string) => new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeZone: 'America/Lima' }).format(new Date(date));
export const occupancy = (year: SchoolYear, sectionId: string) =>
  year.families.flatMap((family) => family.students).filter((student) => student.enrollment?.sectionId === sectionId).length;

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

export function remaining(enrollment: Enrollment, conceptId?: string) {
  const charges = enrollment.charges.filter((charge) => !conceptId || charge.conceptId === conceptId);
  return charges.reduce((sum, charge) => {
    const paid = enrollment.payments.filter((payment) => payment.conceptId === charge.conceptId)
      .reduce((total, payment) => total + payment.amount, 0);
    return sum + Math.max(0, charge.amount - paid);
  }, 0);
}

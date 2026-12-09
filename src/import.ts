import { levels } from './mock';
import type { Level, SchoolData } from './types';

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue => typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: RecordValue, ...keys: string[]) => keys.every((key) => typeof value[key] === 'string');
const nonNegative = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const date = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const level = (value: unknown) => levels.includes(value as Level);
const list = (value: unknown, valid: (item: RecordValue) => boolean) =>
  Array.isArray(value) && value.every((item: unknown) => record(item) && valid(item));
const charge = (item: RecordValue) => strings(item, 'conceptId', 'name') && nonNegative(item.amount);
const datedAmount = (item: RecordValue) => nonNegative(item.amount) && date(item.date);
const cancellation = (value: unknown) => record(value) && date(value.date) && strings(value, 'by');

function validYear(item: RecordValue) {
  if (!list(item.sections, (section) => strings(section, 'id', 'grade', 'name') && level(section.level) && nonNegative(section.capacity))) return false;
  const sections = new Set((item.sections as RecordValue[]).map(({ id }) => id));
  const enrollment = (value: unknown) => value === null || (
    record(value) && sections.has(value.sectionId) && date(value.date)
    && (value.kind === 'Matrícula' || value.kind === 'Ratificación')
    && list(value.charges, charge) && list(value.payments, (payment) => strings(payment, 'id', 'conceptId') && datedAmount(payment)
      && (payment.cancellation === undefined || cancellation(payment.cancellation)))
  );
  return nonNegative(item.raffleAmount)
    && list(item.concepts, (concept) => strings(concept, 'id', 'name') && nonNegative(concept.amount) && Array.isArray(concept.levels) && concept.levels.every(level))
    && list(item.families, (family) => strings(family, 'id', 'padron') && date(family.updatedAt)
      && record(family.guardian) && strings(family.guardian, 'name', 'dni', 'phone', 'address')
      && list(family.students, (student) => strings(student, 'id', 'dni', 'name') && enrollment(student.enrollment))
      && (family.recoveredFrom === undefined || (record(family.recoveredFrom) && strings(family.recoveredFrom, 'familyId')
        && nonNegative(family.recoveredFrom.year) && Number(family.recoveredFrom.year) < Number(item.year)))
      && (family.cancelledRaffles === undefined || list(family.cancelledRaffles, (raffle) => datedAmount(raffle) && cancellation(raffle.cancellation)))
      && (family.raffle === null || (record(family.raffle) && datedAmount(family.raffle))));
}

export function isSchoolData(data: unknown): data is SchoolData {
  if (!record(data)) return false;
  const years = Object.entries(data);
  return years.length > 0 && years.every(([year, item]) => /^\d{4}$/.test(year) && record(item) && item.year === Number(year) && validYear(item));
}

export function readSchoolBackup(contents: string): SchoolData | null {
  try {
    const parsed = JSON.parse(contents);
    const data = parsed?.state?.data ?? parsed?.data ?? parsed;
    return isSchoolData(data) ? data : null;
  } catch {
    return null;
  }
}

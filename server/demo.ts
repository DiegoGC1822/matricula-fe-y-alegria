import { normalize, padronKey } from '../src/domain';
import { createMockData, createRatificationFamilies } from '../src/mock';
import type { SchoolData } from '../src/types';

const identity = ({ dni, name }: { dni: string; name: string }) => `${dni}/${normalize(name)}`;

export function addRatificationExamples(data: SchoolData): SchoolData {
  const demo = createMockData();
  const originals = Object.values(demo).flatMap(({ families }) => families);
  const stored = Object.values(data).flatMap(({ families }) => families);
  const guardians = new Set(originals.map(({ guardian }) => identity(guardian)));
  const students = new Set(originals.flatMap(({ students }) => students.map(identity)));
  const hasOriginals = [2025, 2026, 2027].every((year) => data[year]?.families.some((family) =>
    demo[year].families.some(({ id }) => id === family.id)));
  if (!hasOriginals || stored.some((family) =>
    !guardians.has(identity(family.guardian)) || family.students.some((student) => !students.has(identity(student))))) {
    return data;
  }

  const examples = createRatificationFamilies();
  const guardianDnis = new Set(stored.map(({ guardian }) => guardian.dni));
  const studentDnis = new Set(stored.flatMap(({ students }) => students.map(({ dni }) => dni)));
  let updated = data;
  for (const year of [2025, 2026] as const) {
    const record = data[year];
    const pads = new Set(record.families.map(({ padron }) => padronKey(padron)));
    const ids = new Set(record.families.map(({ id }) => id));
    const sections = new Set(record.sections.map(({ id }) => id));
    const additions = examples[year].filter(({ id, guardian, padron, students }) =>
      !ids.has(id) && !pads.has(padronKey(padron)) && !guardianDnis.has(guardian.dni)
      && students.every(({ dni, enrollment }) => !studentDnis.has(dni) && enrollment && sections.has(enrollment.sectionId)));
    if (additions.length) updated = { ...updated, [year]: { ...record, families: [...record.families, ...additions] } };
  }
  return updated;
}

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { latestYear, normalize, occupancy, remaining } from './domain';
import { createMockData, DEMO } from './mock';
import type { Family, FamilyFormData, FeeConcept, Result, SchoolData, SchoolYear, Section, Year } from './types';

const SESSION_KEY = 'fya-matricula-session';
const initials = createMockData();
const success: Result = { ok: true };
const fail = (message: string): Result => ({ ok: false, message });
const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();
const validCents = (amount: number) => Number.isSafeInteger(amount) && amount > 0;
const validDni = (dni: string) => /^\d{8}$/.test(dni);
const padronKey = (padron: string) => normalize(padron).replace(/^0+(?=\d+$)/, '');

interface SchoolStore {
  data: SchoolData;
  activeYear: Year;
  signedIn: boolean;
  signIn: (user: string, password: string) => Result;
  signOut: () => void;
  selectYear: (year: Year) => void;
  restoreMock: () => void;
  saveFamily: (year: Year, draft: FamilyFormData, familyId?: string) => Result;
  enroll: (year: Year, familyId: string, studentId: string, sectionId: string) => Result;
  pay: (year: Year, familyId: string, studentId: string, conceptId: string) => Result;
  payRaffle: (year: Year, familyId: string, amount: number) => Result;
  addYear: (year: Year) => Result;
  saveSection: (year: Year, section: Section) => Result;
  saveConcept: (year: Year, concept: FeeConcept) => Result;
  setRaffleAmount: (year: Year, amount: number) => Result;
}

export const useSchoolStore = create<SchoolStore>()(persist((set, get) => {
  function changeYear(year: SchoolYear) {
    set(({ data }) => ({ data: { ...data, [year.year]: year } }));
  }

  function changeFamily(year: SchoolYear, next: Family) {
    const families = year.families.some(({ id }) => id === next.id)
      ? year.families.map((family) => family.id === next.id ? next : family)
      : [...year.families, next];
    changeYear({ ...year, families });
  }

  return {
    data: initials,
    activeYear: latestYear(initials),
    signedIn: sessionStorage.getItem(SESSION_KEY) === '1',
    signIn(user, password) {
      if (normalize(user) !== DEMO.user || password !== DEMO.password) {
        return fail('El usuario o la contraseña son incorrectos.');
      }
      sessionStorage.setItem(SESSION_KEY, '1');
      set({ signedIn: true, activeYear: latestYear(get().data) });
      return success;
    },
    signOut() {
      sessionStorage.removeItem(SESSION_KEY);
      set({ signedIn: false });
    },
    selectYear(year) {
      if (get().data[year]) set({ activeYear: year });
    },
    restoreMock() {
      const data = createMockData();
      set({ data, activeYear: latestYear(data) });
    },
    saveFamily(year, draft, familyId) {
      const record = get().data[year];
      if (!record) return fail('Selecciona un año escolar válido.');
      const current = record.families.find((family) => family.id === familyId);
      if (familyId && !current) return fail('La ficha ya no está disponible.');
      const padron = draft.padron.trim();
      const guardian = {
        name: draft.guardian.name.trim(), dni: draft.guardian.dni.trim(),
        phone: draft.guardian.phone.trim(), address: draft.guardian.address.trim(),
      };
      if (!padron) return fail('Ingresa el padrón APAFA de este año.');
      const conflicting = record.families.find((family) =>
        family.id !== familyId && padronKey(family.padron) === padronKey(padron));
      if (conflicting) return { ok: false, message: 'El padrón ' + padron + ' ya está registrado en ' + year + '.', familyId: conflicting.id };
      if (!guardian.name || !validDni(guardian.dni)) return fail('Ingresa el nombre y el DNI de ocho dígitos del apoderado.');
      if (guardian.phone && !/^\d{1,9}$/.test(guardian.phone)) return fail('El teléfono solo debe contener números y hasta 9 dígitos.');
      const profiles = draft.students.map(({ id, name, dni }) => ({ id, name: name.trim(), dni: dni.trim() }));
      if (!profiles.length || profiles.some(({ name, dni }) => !name || !validDni(dni))) {
        return fail('Agrega al menos un alumno y completa su nombre y DNI de ocho dígitos.');
      }
      if (new Set(profiles.map(({ dni }) => dni)).size !== profiles.length) return fail('Hay un DNI de alumno repetido en esta ficha.');
      const existing = record.families.find((family) => family.id !== familyId &&
        family.students.some((student) => profiles.some(({ dni }) => dni === student.dni)));
      if (existing) return { ok: false, message: 'Un alumno ya está registrado en otra ficha de ' + year + '.', familyId: existing.id };
      if (current?.students.some((student) => student.enrollment && !profiles.some(({ id }) => id === student.id))) {
        return fail('Conserva en la ficha a los alumnos que ya están matriculados.');
      }
      const id = current?.id ?? newId();
      changeFamily(record, {
        id, padron, guardian, updatedAt: now(), raffle: current?.raffle ?? null,
        students: profiles.map((profile) => {
          const previous = current?.students.find((student) => student.id === profile.id);
          const known = Object.values(get().data).flatMap(({ families }) => families)
            .flatMap(({ students }) => students).find(({ dni }) => dni === profile.dni);
          return { ...profile, id: previous?.id ?? known?.id ?? newId(), enrollment: previous?.enrollment ?? null };
        }),
      });
      return { ok: true, id };
    },
    enroll(year, familyId, studentId, sectionId) {
      const record = get().data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      const student = family?.students.find(({ id }) => id === studentId);
      const section = record?.sections.find(({ id }) => id === sectionId);
      if (!record || !family || !student || !section) return fail('Selecciona una sección válida para el alumno.');
      if (student.enrollment) return fail('El alumno ya está matriculado este año.');
      if (occupancy(record, sectionId) >= section.capacity) return fail('La sección ' + section.name + ' ya no tiene vacantes.');
      const returning = Object.values(get().data).some((past) => past.year < year && past.families.some((item) =>
        item.students.some((member) => member.dni === student.dni && member.enrollment)));
      const date = now();
      changeFamily(record, {
        ...family, updatedAt: date,
        students: family.students.map((member) => member.id === studentId ? {
          ...member,
          enrollment: {
            sectionId, kind: returning ? 'Ratificación' : 'Matrícula', date, payments: [],
            charges: record.concepts.filter(({ levels }) => levels.includes(section.level))
              .map(({ id, name, amount }) => ({ conceptId: id, name, amount })),
          },
        } : member),
      });
      return success;
    },
    pay(year, familyId, studentId, conceptId) {
      const record = get().data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      const enrollment = family?.students.find(({ id }) => id === studentId)?.enrollment;
      if (!record || !family || !enrollment) return fail('Confirma la matrícula del alumno antes de registrar pagos.');
      const pending = conceptId === 'all'
        ? enrollment.charges.filter((charge) => remaining(enrollment, charge.conceptId) > 0)
        : enrollment.charges.filter((charge) => charge.conceptId === conceptId);
      if (!pending.length) {
        return fail(conceptId === 'all' ? 'Todos los conceptos ya están pagados.' : 'Selecciona un concepto de pago válido.');
      }
      const toPay = pending
        .map((charge) => ({ conceptId: charge.conceptId, amount: remaining(enrollment, charge.conceptId) }))
        .filter(({ amount }) => validCents(amount));
      if (!toPay.length) return fail('El concepto seleccionado ya fue pagado.');
      const date = now();
      const created = toPay.map(({ conceptId: targetId, amount }) => ({ id: newId(), date, conceptId: targetId, amount }));
      changeFamily(record, {
        ...family, updatedAt: date,
        students: family.students.map((student) => student.id === studentId ? {
          ...student, enrollment: { ...enrollment, payments: [...enrollment.payments, ...created] },
        } : student),
      });
      return { ok: true, id: created[0].id, ids: created.map((item) => item.id) };
    },
    payRaffle(year, familyId, amount) {
      const record = get().data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      if (!record || !family) return fail('Selecciona una familia del año escolar.');
      if (family.raffle) return fail('La rifa de esta familia ya está pagada.');
      if (!validCents(amount) || amount !== record.raffleAmount) return fail('Confirma el importe de rifa configurado para este año.');
      const date = now();
      changeFamily(record, { ...family, updatedAt: date, raffle: { amount, date } });
      return success;
    },
    addYear(year) {
      if (!Number.isInteger(year) || year < 2000 || year > 9999) return fail('Ingresa un año escolar de cuatro cifras desde 2000.');
      const { data } = get();
      if (data[year]) return fail('Ese año escolar ya existe.');
      const template = data[latestYear(data)];
      changeYear({
        year, families: [], raffleAmount: template.raffleAmount,
        sections: template.sections.map((section) => ({ ...section })),
        concepts: template.concepts.map((concept) => ({ ...concept, levels: [...concept.levels] })),
      });
      return success;
    },
    saveSection(year, section) {
      const record = get().data[year];
      if (!record) return fail('Selecciona un año escolar válido.');
      const { id, capacity, level } = section;
      const grade = section.grade.trim(), name = section.name.trim().toUpperCase();
      if (!grade || !name || !Number.isSafeInteger(capacity) || capacity < 0) return fail('Completa grado, sección y capacidad con un número entero no negativo.');
      const current = record.sections.find((item) => item.id === id);
      if (record.sections.some((item) => item.id !== id && item.level === level && normalize(item.grade) === normalize(grade) && normalize(item.name) === normalize(name))) {
        return fail('Ya existe una sección con el mismo nivel, grado y nombre.');
      }
      const enrolled = current ? occupancy(record, id) : 0;
      if (capacity < enrolled) return fail('La capacidad no puede ser menor que la cantidad de alumnos matriculados.');
      if (current && enrolled && (level !== current.level || grade !== current.grade)) {
        return fail('Conserva el nivel y el grado de una sección con alumnos matriculados.');
      }
      const next = { id: current ? id : newId(), capacity, level, grade, name };
      changeYear({ ...record, sections: current ? record.sections.map((item) => item.id === id ? next : item) : [...record.sections, next] });
      return success;
    },
    saveConcept(year, concept) {
      const record = get().data[year];
      if (!record) return fail('Selecciona un año escolar válido.');
      const name = concept.name.trim();
      if (!name || !validCents(concept.amount) || !concept.levels.length) return fail('Completa el nombre, el importe y al menos un nivel.');
      const current = record.concepts.some(({ id }) => id === concept.id);
      const next = { ...concept, name, levels: [...concept.levels], id: current ? concept.id : newId() };
      changeYear({ ...record, concepts: current
        ? record.concepts.map((item) => item.id === concept.id ? next : item) : [...record.concepts, next] });
      return success;
    },
    setRaffleAmount(year, amount) {
      const record = get().data[year];
      if (!record || !validCents(amount)) return fail('Ingresa un importe de rifa mayor que cero.');
      changeYear({ ...record, raffleAmount: amount });
      return success;
    },
  };
}, {
  name: 'fya-matricula-data',
  version: 1,
  storage: createJSONStorage(() => localStorage),
  partialize: ({ data }) => ({ data }),
  merge: (persisted, current) => {
    const data = (persisted as { data?: SchoolData } | undefined)?.data ?? current.data;
    return { ...current, data, activeYear: latestYear(data) };
  },
}));

import { latestYear, normalize, occupancy, padronKey, recoveryConflict, remaining, studentConflict } from './domain';
import { createMockData, levels } from './mock';
import type { Account, AccountCommands, Family, Result, SchoolCommands, SchoolData, SchoolYear } from './types';

export const success: Result = { ok: true };
export const fail = (message: string): Result => ({ ok: false, message });
const now = () => new Date().toISOString();
const randomUUID = () => crypto.randomUUID();
const validCents = (amount: number) => Number.isSafeInteger(amount) && amount > 0;
const validDni = (dni: string) => /^\d{8}$/.test(dni);

export type SchoolActionName = Exclude<keyof SchoolCommands, keyof AccountCommands | 'importSchoolData'>;
type Actions = { [K in SchoolActionName]: (...args: SchoolCommands[K]) => Result };

export function schoolActions(account: Account, initial: SchoolData) {
  let data = initial;

  function changeYear(year: SchoolYear) {
    data = { ...data, [year.year]: year };
  }

  function changeFamily(year: SchoolYear, next: Family) {
    const families = year.families.some(({ id }) => id === next.id)
      ? year.families.map((family) => family.id === next.id ? next : family)
      : [...year.families, next];
    changeYear({ ...year, families });
  }

  const actions: Actions = {
    restoreMock() {
      data = createMockData();
      return success;
    },
    saveFamily(year, draft, familyId) {
      const record = data[year];
      if (!record) return fail('Selecciona un año escolar válido.');
      const current = record.families.find((family) => family.id === familyId);
      if (familyId && !current) return fail('La ficha ya no está disponible.');
      const padron = draft.padron.trim();
      const guardian = {
        name: draft.guardian.name.trim(), dni: draft.guardian.dni.trim(),
        phone: draft.guardian.phone.trim(), address: draft.guardian.address.trim(),
      };
      if (!padron) return fail('Ingresa el padrón APAFA de este año.');
      if (!guardian.name || !validDni(guardian.dni)) return fail('Ingresa el nombre y el DNI de ocho dígitos del apoderado.');
      if (guardian.phone && !/^\d{1,9}$/.test(guardian.phone)) return fail('El teléfono solo debe contener números y hasta 9 dígitos.');
      const profiles = draft.students.map(({ id, name, dni }) => ({ id, name: name.trim(), dni: dni.trim() }));
      if ((!profiles.length && !current) || profiles.some(({ name, dni }) => !name || !validDni(dni))) {
        return fail('Agrega al menos un alumno y completa su nombre y DNI de ocho dígitos.');
      }
      if (new Set(profiles.map(({ id }) => id)).size !== profiles.length) return fail('Hay alumnos duplicados en esta ficha.');
      if (new Set(profiles.map(({ dni }) => dni)).size !== profiles.length) return fail('Hay un DNI de alumno repetido en esta ficha.');
      const conflict = studentConflict(record, profiles, familyId);
      if (conflict) return conflict;
      let recoveredFrom = current?.recoveredFrom;
      if (!current && draft.recoveredFrom) {
        const origin = draft.recoveredFrom;
        const source = Number.isInteger(origin.year) && origin.year < year && data[origin.year]?.families.find(({ id }) => id === origin.familyId);
        if (!source) return fail('La ficha del año anterior ya no está disponible.');
        const sourceConflict = recoveryConflict(record, origin, source);
        if (sourceConflict) return sourceConflict;
        recoveredFrom = { year: origin.year, familyId: source.id };
      }
      const conflicting = record.families.find((family) =>
        family.id !== familyId && padronKey(family.padron) === padronKey(padron));
      if (conflicting) return { ok: false, message: 'El padrón ' + padron + ' ya está registrado en ' + year + '.', familyId: conflicting.id };
      if (current?.students.some((student) => !profiles.some(({ id }) => id === student.id))) {
        return fail('La ficha debe conservar a los alumnos registrados. Vuelve a abrirla para actualizar los datos.');
      }
      const id = current?.id ?? randomUUID();
      changeFamily(record, {
        ...current, id, padron, guardian, recoveredFrom, updatedAt: now(), raffle: current?.raffle ?? null,
        students: profiles.map((profile) => {
          const previous = current?.students.find((student) => student.id === profile.id);
          const known = Object.values(data).flatMap(({ families }) => families)
            .flatMap(({ students }) => students).find(({ dni }) => dni === profile.dni);
          return { ...profile, id: previous?.id ?? known?.id ?? randomUUID(), enrollment: previous?.enrollment ?? null };
        }),
      });
      return { ok: true, id };
    },
    deleteFamily(year, familyId) {
      const record = data[year];
      if (!record?.families.some(({ id }) => id === familyId)) return fail('La ficha ya no está disponible.');
      changeYear({ ...record, families: record.families.filter(({ id }) => id !== familyId) });
      return success;
    },
    deleteStudent(year, familyId, studentId) {
      const record = data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      if (!family?.students.some(({ id }) => id === studentId)) return fail('El alumno ya no está en la ficha.');
      changeFamily(record, {
        ...family, updatedAt: now(), students: family.students.filter(({ id }) => id !== studentId),
      });
      return success;
    },
    enroll(year, familyId, studentId, sectionId) {
      const record = data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      const student = family?.students.find(({ id }) => id === studentId);
      const section = record?.sections.find(({ id }) => id === sectionId);
      if (!record || !family || !student || !section) return fail('Selecciona una sección válida para el alumno.');
      if (student.enrollment) return fail('El alumno ya está matriculado este año.');
      if (occupancy(record, sectionId) >= section.capacity) return fail('La sección ' + section.name + ' ya no tiene vacantes.');
      const returning = Object.values(data).some((past) => past.year < year && past.families.some((item) =>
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
      const record = data[year];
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
      const created = toPay.map(({ conceptId: targetId, amount }) => ({ id: randomUUID(), date, conceptId: targetId, amount }));
      changeFamily(record, {
        ...family, updatedAt: date,
        students: family.students.map((student) => student.id === studentId ? {
          ...student, enrollment: { ...enrollment, payments: [...enrollment.payments, ...created] },
        } : student),
      });
      return { ok: true, id: created[0].id, ids: created.map((item) => item.id) };
    },
    voidPayment(year, familyId, studentId, conceptId, paymentIds) {
      const record = data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      const enrollment = family?.students.find(({ id }) => id === studentId)?.enrollment;
      if (!record || !family || !enrollment) return fail('La matrícula ya no está disponible.');
      const active = enrollment.payments.filter((payment) => payment.conceptId === conceptId && !payment.cancellation);
      if (!active.length || active.length !== paymentIds.length || active.some(({ id }) => !paymentIds.includes(id))) {
        return fail('El estado del pago cambió. Revisa el saldo e inténtalo nuevamente.');
      }
      const date = now();
      const cancellation = { date, by: account.username };
      changeFamily(record, {
        ...family, updatedAt: date,
        students: family.students.map((student) => student.id === studentId ? {
          ...student, enrollment: {
            ...enrollment,
            payments: enrollment.payments.map((payment) => active.includes(payment) ? { ...payment, cancellation } : payment),
          },
        } : student),
      });
      return success;
    },
    payRaffle(year, familyId, amount) {
      const record = data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      if (!record || !family) return fail('Selecciona una familia del año escolar.');
      if (family.raffle) return fail('La rifa de esta familia ya está pagada.');
      if (!validCents(amount) || amount !== record.raffleAmount) return fail('Confirma el importe de rifa configurado para este año.');
      const date = now();
      changeFamily(record, { ...family, updatedAt: date, raffle: { amount, date } });
      return { ok: true, id: date };
    },
    voidRaffle(year, familyId, paymentDate) {
      const record = data[year];
      const family = record?.families.find(({ id }) => id === familyId);
      if (!record || !family?.raffle || family.raffle.date !== paymentDate) {
        return fail('El estado del pago de rifa cambió. Revisa la ficha e inténtalo nuevamente.');
      }
      const date = now();
      changeFamily(record, {
        ...family, updatedAt: date, raffle: null,
        cancelledRaffles: [...(family.cancelledRaffles ?? []), { ...family.raffle, cancellation: { date, by: account.username } }],
      });
      return success;
    },
    addYear(year) {
      if (!Number.isInteger(year) || year < 2000 || year > 9999) return fail('Ingresa un año escolar de cuatro cifras desde 2000.');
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
      const record = data[year];
      if (!record) return fail('Selecciona un año escolar válido.');
      const { id, capacity, level } = section;
      const grade = section.grade.trim(), name = section.name.trim().toUpperCase();
      if (!grade || !name || !levels.includes(level) || !Number.isSafeInteger(capacity) || capacity < 0) return fail('Completa nivel, grado, sección y capacidad con un número entero no negativo.');
      const current = record.sections.find((item) => item.id === id);
      if (record.sections.some((item) => item.id !== id && item.level === level && normalize(item.grade) === normalize(grade) && normalize(item.name) === normalize(name))) {
        return fail('Ya existe una sección con el mismo nivel, grado y nombre.');
      }
      const enrolled = current ? occupancy(record, id) : 0;
      if (capacity < enrolled) return fail('La capacidad no puede ser menor que la cantidad de alumnos matriculados.');
      if (current && enrolled && (level !== current.level || grade !== current.grade)) {
        return fail('Conserva el nivel y el grado de una sección con alumnos matriculados.');
      }
      const next = { id: current ? id : randomUUID(), capacity, level, grade, name };
      changeYear({ ...record, sections: current ? record.sections.map((item) => item.id === id ? next : item) : [...record.sections, next] });
      return success;
    },
    saveConcept(year, concept) {
      const record = data[year];
      if (!record) return fail('Selecciona un año escolar válido.');
      const name = concept.name.trim();
      if (!name || !validCents(concept.amount) || !Array.isArray(concept.levels) || !concept.levels.length || !concept.levels.every((level) => levels.includes(level))) {
        return fail('Completa el nombre, el importe y al menos un nivel válido.');
      }
      const current = record.concepts.some(({ id }) => id === concept.id);
      const next = { name, amount: concept.amount, levels: [...new Set(concept.levels)], id: current ? concept.id : randomUUID() };
      changeYear({ ...record, concepts: current
        ? record.concepts.map((item) => item.id === concept.id ? next : item) : [...record.concepts, next] });
      return success;
    },
    setRaffleAmount(year, amount) {
      const record = data[year];
      if (!record || !validCents(amount)) return fail('Ingresa un importe de rifa mayor que cero.');
      changeYear({ ...record, raffleAmount: amount });
      return success;
    },
  };

  return { actions, getData: () => data };
}

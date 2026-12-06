export type Level = 'Inicial' | 'Primaria' | 'Secundaria';
export type Year = number;
export type Cents = number;

export interface Guardian {
  name: string;
  dni: string;
  phone: string;
  address: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  dni: string;
}

export interface Section {
  id: string;
  level: Level;
  grade: string;
  name: string;
  capacity: number;
}

export interface FeeConcept {
  id: string;
  name: string;
  amount: Cents;
  levels: Level[];
}

export interface Charge {
  conceptId: string;
  name: string;
  amount: Cents;
}

export interface Payment {
  id: string;
  conceptId: string;
  amount: Cents;
  date: string;
}

export interface Enrollment {
  sectionId: string;
  kind: 'Matrícula' | 'Ratificación';
  date: string;
  charges: Charge[];
  payments: Payment[];
}

export interface FamilyStudent extends StudentProfile {
  enrollment: Enrollment | null;
}

export interface Family {
  id: string;
  padron: string;
  guardian: Guardian;
  students: FamilyStudent[];
  raffle: { amount: Cents; date: string } | null;
  updatedAt: string;
}

export interface SchoolYear {
  year: Year;
  sections: Section[];
  concepts: FeeConcept[];
  raffleAmount: Cents;
  families: Family[];
}

export type SchoolData = Record<Year, SchoolYear>;

export interface FamilyFormData {
  padron: string;
  guardian: Guardian;
  students: StudentProfile[];
}

export type Result = { ok: true; id?: string; ids?: string[] } | { ok: false; message: string; familyId?: string };

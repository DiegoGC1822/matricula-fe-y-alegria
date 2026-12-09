export type Level = 'Inicial' | 'Primaria' | 'Secundaria';
export type Year = number;
export type Cents = number;

export const roleLabels = { admin: 'Administrador', moderator: 'Moderador' } as const;
export type Role = keyof typeof roleLabels;

export interface Account {
  id: string;
  username: string;
  role: Role;
}

export interface AccountListing extends Account {
  passwordAvailable: boolean;
}

export interface PaymentCancellation {
  date: string;
  by: string;
}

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
  cancellation?: PaymentCancellation;
}

export interface RafflePayment {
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
  raffle: RafflePayment | null;
  cancelledRaffles?: (RafflePayment & { cancellation: PaymentCancellation })[];
  updatedAt: string;
  recoveredFrom?: FamilyOrigin;
}

export interface FamilyOrigin {
  year: Year;
  familyId: string;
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
  recoveredFrom?: FamilyOrigin;
}

export type Result = { ok: true; id?: string; ids?: string[]; password?: string } | { ok: false; message: string; familyId?: string };

export type AccountCommands = {
  createAccount: [username: string, password: string, role: Role];
  updateAccount: [id: string, username: string, password: string];
  deleteAccount: [id: string];
  revealPassword: [id: string];
};

export type SchoolCommands = AccountCommands & {
  restoreMock: [];
  importSchoolData: [data: SchoolData];
  saveFamily: [year: Year, draft: FamilyFormData, familyId?: string];
  deleteFamily: [year: Year, familyId: string];
  deleteStudent: [year: Year, familyId: string, studentId: string];
  enroll: [year: Year, familyId: string, studentId: string, sectionId: string];
  pay: [year: Year, familyId: string, studentId: string, conceptId: string];
  voidPayment: [year: Year, familyId: string, studentId: string, conceptId: string, paymentIds: string[]];
  payRaffle: [year: Year, familyId: string, amount: number];
  voidRaffle: [year: Year, familyId: string, paymentDate: string];
  addYear: [year: Year];
  saveSection: [year: Year, section: Section];
  saveConcept: [year: Year, concept: FeeConcept];
  setRaffleAmount: [year: Year, amount: number];
};

export interface SchoolSnapshot {
  account: Account;
  accounts: AccountListing[];
  data: SchoolData;
  canImport: boolean;
  revision: number;
}

export type OccurrenceType = 'atraso' | 'ausencia' | 'curso_externo' | 'outros';

export const OCCURRENCE_TYPE_LABELS: Record<OccurrenceType, string> = {
  atraso: 'Atraso',
  ausencia: 'Ausência',
  curso_externo: 'Curso externo',
  outros: 'Outros',
};

export interface Collaborator {
  id: number;
  username: string;
  fullName: string;
  cpf: string;
  registrationNumber: string; // 6 numeric digits
  unit: string;
  role: string;
  email: string;
  createdAt: string;
}

export interface Occurrence {
  id: number;
  collaboratorId: number;
  occurrenceDate: string; // YYYY-MM-DD
  type: OccurrenceType;
  otherTypeDetail: string | null;
  description: string;
  registeredAt: string; // ISO string
}

export interface RegisterPayload {
  fullName: string;
  cpf: string;
  registrationNumber: string;
  unit: string;
  role: string;
  email: string;
  username: string;
  password: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface CreateOccurrencePayload {
  occurrenceDate: string;
  type: OccurrenceType;
  otherTypeDetail?: string;
  description: string;
}

export interface UpdateProfilePayload {
  fullName: string;
  unit: string;
  role: string;
  email: string;
}

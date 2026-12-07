import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Collaborator, Occurrence, OccurrenceType } from '../shared/types.ts';

const dataDir = path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'ocorrencias.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS collaborators (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    cpf TEXT NOT NULL UNIQUE,
    registration_number TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL,
    role TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    collaborator_id INTEGER NOT NULL REFERENCES collaborators(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS occurrences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collaborator_id INTEGER NOT NULL REFERENCES collaborators(id) ON DELETE CASCADE,
    occurrence_date TEXT NOT NULL,
    type TEXT NOT NULL,
    other_type_detail TEXT,
    description TEXT NOT NULL,
    registered_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_occurrences_collaborator_date
    ON occurrences (collaborator_id, occurrence_date DESC, registered_at DESC);

  CREATE INDEX IF NOT EXISTS idx_sessions_expires
    ON sessions (expires_at);
`);

export interface CollaboratorRow {
  id: number;
  username: string;
  password_hash: string;
  full_name: string;
  cpf: string;
  registration_number: string;
  unit: string;
  role: string;
  email: string;
  created_at: string;
}

export interface OccurrenceRow {
  id: number;
  collaborator_id: number;
  occurrence_date: string;
  type: string;
  other_type_detail: string | null;
  description: string;
  registered_at: string;
}

export function mapCollaborator(row: CollaboratorRow): Collaborator {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    cpf: row.cpf,
    registrationNumber: row.registration_number,
    unit: row.unit,
    role: row.role,
    email: row.email,
    createdAt: row.created_at,
  };
}

export function mapOccurrence(row: OccurrenceRow): Occurrence {
  return {
    id: row.id,
    collaboratorId: row.collaborator_id,
    occurrenceDate: row.occurrence_date,
    type: row.type as OccurrenceType,
    otherTypeDetail: row.other_type_detail,
    description: row.description,
    registeredAt: row.registered_at,
  };
}

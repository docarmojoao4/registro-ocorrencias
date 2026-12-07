import fs from 'node:fs';
import path from 'node:path';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import type { Collaborator, Occurrence, OccurrenceType } from '../shared/types.js';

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
    id: Number(row.id),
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
    id: Number(row.id),
    collaboratorId: Number(row.collaborator_id),
    occurrenceDate: row.occurrence_date,
    type: row.type as OccurrenceType,
    otherTypeDetail: row.other_type_detail,
    description: row.description,
    registeredAt: row.registered_at,
  };
}

const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const isPostgres = Boolean(databaseUrl);

let pgClient: NeonQueryFunction<false, false> | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sqliteDb: any = null;
let initPromise: Promise<void> | null = null;

async function ensureDb(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (isPostgres) {
      pgClient = neon(databaseUrl!);
      await pgClient.query(`
        CREATE TABLE IF NOT EXISTS collaborators (
          id SERIAL PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          cpf TEXT NOT NULL UNIQUE,
          registration_number TEXT NOT NULL UNIQUE,
          unit TEXT NOT NULL,
          role TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL
        )
      `);
      await pgClient.query(`
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          collaborator_id INTEGER NOT NULL REFERENCES collaborators(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL
        )
      `);
      await pgClient.query(`
        CREATE TABLE IF NOT EXISTS occurrences (
          id SERIAL PRIMARY KEY,
          collaborator_id INTEGER NOT NULL REFERENCES collaborators(id) ON DELETE CASCADE,
          occurrence_date TEXT NOT NULL,
          type TEXT NOT NULL,
          other_type_detail TEXT,
          description TEXT NOT NULL,
          registered_at TEXT NOT NULL
        )
      `);
      await pgClient.query(`
        CREATE INDEX IF NOT EXISTS idx_occurrences_collaborator_date
        ON occurrences (collaborator_id, occurrence_date DESC, registered_at DESC)
      `);
      await pgClient.query(`
        CREATE INDEX IF NOT EXISTS idx_sessions_expires
        ON sessions (expires_at)
      `);
      return;
    }

    if (process.env.VERCEL) {
      throw new Error(
        'Banco de dados não configurado na Vercel. Conecte um banco Neon Postgres (DATABASE_URL) na aba Storage do projeto.'
      );
    }

    const { DatabaseSync } = await import('node:sqlite');
    const dataDir = path.resolve(process.cwd(), 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'ocorrencias.db');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec(`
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
  })();

  try {
    await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

export async function findCollaboratorByUsername(
  username: string
): Promise<CollaboratorRow | undefined> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      'SELECT * FROM collaborators WHERE LOWER(username) = LOWER($1) LIMIT 1',
      [username]
    )) as CollaboratorRow[];
    return rows[0];
  }
  return sqliteDb
    .prepare('SELECT * FROM collaborators WHERE username = ?')
    .get(username) as CollaboratorRow | undefined;
}

export async function collaboratorExistsByField(
  field: 'username' | 'cpf' | 'registration_number' | 'email',
  value: string,
  excludeId?: number
): Promise<boolean> {
  await ensureDb();
  const caseInsensitive = field === 'username' || field === 'email';
  if (isPostgres) {
    const condition = caseInsensitive ? `LOWER(${field}) = LOWER($1)` : `${field} = $1`;
    if (excludeId !== undefined) {
      const rows = (await pgClient!.query(
        `SELECT id FROM collaborators WHERE ${condition} AND id != $2 LIMIT 1`,
        [value, excludeId]
      )) as Array<{ id: number }>;
      return rows.length > 0;
    }
    const rows = (await pgClient!.query(
      `SELECT id FROM collaborators WHERE ${condition} LIMIT 1`,
      [value]
    )) as Array<{ id: number }>;
    return rows.length > 0;
  }

  if (excludeId !== undefined) {
    return Boolean(
      sqliteDb
        .prepare(`SELECT id FROM collaborators WHERE ${field} = ? AND id != ?`)
        .get(value, excludeId)
    );
  }
  return Boolean(
    sqliteDb.prepare(`SELECT id FROM collaborators WHERE ${field} = ?`).get(value)
  );
}

export async function createCollaborator(data: {
  username: string;
  passwordHash: string;
  fullName: string;
  cpf: string;
  registrationNumber: string;
  unit: string;
  role: string;
  email: string;
  createdAt: string;
}): Promise<CollaboratorRow> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      `INSERT INTO collaborators (
        username, password_hash, full_name, cpf, registration_number, unit, role, email, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        data.username,
        data.passwordHash,
        data.fullName,
        data.cpf,
        data.registrationNumber,
        data.unit,
        data.role,
        data.email,
        data.createdAt,
      ]
    )) as CollaboratorRow[];
    return rows[0];
  }

  const result = sqliteDb
    .prepare(
      `INSERT INTO collaborators (
        username, password_hash, full_name, cpf, registration_number, unit, role, email, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.username,
      data.passwordHash,
      data.fullName,
      data.cpf,
      data.registrationNumber,
      data.unit,
      data.role,
      data.email,
      data.createdAt
    );

  return sqliteDb
    .prepare('SELECT * FROM collaborators WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as CollaboratorRow;
}

export async function updateCollaboratorProfile(
  id: number,
  data: { fullName: string; unit: string; role: string; email: string }
): Promise<CollaboratorRow> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      `UPDATE collaborators
       SET full_name = $1, unit = $2, role = $3, email = $4
       WHERE id = $5
       RETURNING *`,
      [data.fullName, data.unit, data.role, data.email, id]
    )) as CollaboratorRow[];
    return rows[0];
  }

  sqliteDb
    .prepare('UPDATE collaborators SET full_name = ?, unit = ?, role = ?, email = ? WHERE id = ?')
    .run(data.fullName, data.unit, data.role, data.email, id);

  return sqliteDb
    .prepare('SELECT * FROM collaborators WHERE id = ?')
    .get(id) as CollaboratorRow;
}

export async function createSessionRecord(
  token: string,
  collaboratorId: number,
  createdAt: string,
  expiresAt: string
): Promise<void> {
  await ensureDb();
  if (isPostgres) {
    await pgClient!.query(
      'INSERT INTO sessions (token, collaborator_id, created_at, expires_at) VALUES ($1, $2, $3, $4)',
      [token, collaboratorId, createdAt, expiresAt]
    );
    return;
  }
  sqliteDb
    .prepare(
      'INSERT INTO sessions (token, collaborator_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
    )
    .run(token, collaboratorId, createdAt, expiresAt);
}

export async function deleteSessionRecord(token: string): Promise<void> {
  await ensureDb();
  if (isPostgres) {
    await pgClient!.query('DELETE FROM sessions WHERE token = $1', [token]);
    return;
  }
  sqliteDb.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export async function findCollaboratorBySessionToken(
  token: string,
  nowIso: string
): Promise<CollaboratorRow | undefined> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      `SELECT c.*
       FROM sessions s
       JOIN collaborators c ON c.id = s.collaborator_id
       WHERE s.token = $1 AND s.expires_at > $2
       LIMIT 1`,
      [token, nowIso]
    )) as CollaboratorRow[];
    return rows[0];
  }
  return sqliteDb
    .prepare(
      `SELECT c.*
       FROM sessions s
       JOIN collaborators c ON c.id = s.collaborator_id
       WHERE s.token = ? AND s.expires_at > ?`
    )
    .get(token, nowIso) as CollaboratorRow | undefined;
}

export async function listOccurrencesByCollaborator(
  collaboratorId: number
): Promise<OccurrenceRow[]> {
  await ensureDb();
  if (isPostgres) {
    return (await pgClient!.query(
      `SELECT * FROM occurrences
       WHERE collaborator_id = $1
       ORDER BY occurrence_date DESC, registered_at DESC`,
      [collaboratorId]
    )) as OccurrenceRow[];
  }
  return sqliteDb
    .prepare(
      `SELECT * FROM occurrences
       WHERE collaborator_id = ?
       ORDER BY occurrence_date DESC, registered_at DESC`
    )
    .all(collaboratorId) as OccurrenceRow[];
}

export async function findOccurrenceById(
  id: number,
  collaboratorId: number
): Promise<OccurrenceRow | undefined> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      'SELECT * FROM occurrences WHERE id = $1 AND collaborator_id = $2 LIMIT 1',
      [id, collaboratorId]
    )) as OccurrenceRow[];
    return rows[0];
  }
  return sqliteDb
    .prepare('SELECT * FROM occurrences WHERE id = ? AND collaborator_id = ?')
    .get(id, collaboratorId) as OccurrenceRow | undefined;
}

export async function createOccurrenceRecord(data: {
  collaboratorId: number;
  occurrenceDate: string;
  type: string;
  otherTypeDetail: string | null;
  description: string;
  registeredAt: string;
}): Promise<OccurrenceRow> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      `INSERT INTO occurrences (
        collaborator_id, occurrence_date, type, other_type_detail, description, registered_at
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        data.collaboratorId,
        data.occurrenceDate,
        data.type,
        data.otherTypeDetail,
        data.description,
        data.registeredAt,
      ]
    )) as OccurrenceRow[];
    return rows[0];
  }

  const result = sqliteDb
    .prepare(
      `INSERT INTO occurrences (
        collaborator_id, occurrence_date, type, other_type_detail, description, registered_at
      ) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.collaboratorId,
      data.occurrenceDate,
      data.type,
      data.otherTypeDetail,
      data.description,
      data.registeredAt
    );

  return sqliteDb
    .prepare('SELECT * FROM occurrences WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as OccurrenceRow;
}

export async function updateOccurrenceRecord(
  id: number,
  collaboratorId: number,
  data: {
    occurrenceDate: string;
    type: string;
    otherTypeDetail: string | null;
    description: string;
  }
): Promise<OccurrenceRow> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      `UPDATE occurrences
       SET occurrence_date = $1, type = $2, other_type_detail = $3, description = $4
       WHERE id = $5 AND collaborator_id = $6
       RETURNING *`,
      [
        data.occurrenceDate,
        data.type,
        data.otherTypeDetail,
        data.description,
        id,
        collaboratorId,
      ]
    )) as OccurrenceRow[];
    return rows[0];
  }

  sqliteDb
    .prepare(
      `UPDATE occurrences
       SET occurrence_date = ?, type = ?, other_type_detail = ?, description = ?
       WHERE id = ? AND collaborator_id = ?`
    )
    .run(
      data.occurrenceDate,
      data.type,
      data.otherTypeDetail,
      data.description,
      id,
      collaboratorId
    );

  return sqliteDb.prepare('SELECT * FROM occurrences WHERE id = ?').get(id) as OccurrenceRow;
}

export async function deleteOccurrenceRecord(
  id: number,
  collaboratorId: number
): Promise<boolean> {
  await ensureDb();
  if (isPostgres) {
    const rows = (await pgClient!.query(
      'DELETE FROM occurrences WHERE id = $1 AND collaborator_id = $2 RETURNING id',
      [id, collaboratorId]
    )) as Array<{ id: number }>;
    return rows.length > 0;
  }
  const result = sqliteDb
    .prepare('DELETE FROM occurrences WHERE id = ? AND collaborator_id = ?')
    .run(id, collaboratorId);
  return Number(result.changes) > 0;
}

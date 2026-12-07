import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import {
  db,
  mapCollaborator,
  mapOccurrence,
  type CollaboratorRow,
  type OccurrenceRow,
} from './db.ts';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  hashPassword,
  requireAuth,
  setSessionCookie,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  checkPasswordStrength,
  getAllowedOccurrenceDateBounds,
  isOccurrenceDateWithinAllowedWindow,
  isValidCpf,
  isValidEmail,
  isValidOccurrenceType,
  isValidRegistrationNumber,
  isValidUsername,
  onlyDigits,
} from '../shared/validation.ts';

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Register collaborator
app.post('/api/auth/register', (req, res) => {
  const {
    fullName = '',
    cpf = '',
    registrationNumber = '',
    unit = '',
    role = '',
    email = '',
    username = '',
    password = '',
  } = req.body ?? {};

  const trimmedName = String(fullName).trim();
  const cleanCpf = onlyDigits(String(cpf));
  const cleanRegistration = onlyDigits(String(registrationNumber));
  const trimmedUnit = String(unit).trim();
  const trimmedRole = String(role).trim();
  const trimmedEmail = String(email).trim().toLowerCase();
  const trimmedUsername = String(username).trim();
  const rawPassword = String(password);

  if (trimmedName.length < 3) {
    res.status(400).json({ error: 'Informe o nome completo (mínimo 3 caracteres).' });
    return;
  }
  if (!isValidCpf(cleanCpf)) {
    res.status(400).json({ error: 'CPF inválido. Verifique os 11 dígitos informados.' });
    return;
  }
  if (!isValidRegistrationNumber(cleanRegistration)) {
    res.status(400).json({
      error: 'Número de matrícula deve conter exatamente 6 dígitos numéricos.',
    });
    return;
  }
  if (trimmedUnit.length < 2) {
    res.status(400).json({ error: 'Informe a unidade em que atua.' });
    return;
  }
  if (trimmedRole.length < 2) {
    res.status(400).json({ error: 'Informe a função/cargo.' });
    return;
  }
  if (!isValidEmail(trimmedEmail)) {
    res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
    return;
  }
  if (!isValidUsername(trimmedUsername)) {
    res.status(400).json({
      error: 'Usuário deve ter entre 3 e 32 caracteres (letras, números, ponto, hífen ou sublinhado).',
    });
    return;
  }

  const pwdCheck = checkPasswordStrength(rawPassword);
  if (!pwdCheck.isValid) {
    res.status(400).json({
      error:
        'A senha deve ter no mínimo 8 caracteres, incluindo letra maiúscula, letra minúscula, número e caractere especial.',
    });
    return;
  }

  // Check duplicates
  if (db.prepare('SELECT id FROM collaborators WHERE username = ?').get(trimmedUsername)) {
    res.status(409).json({ error: 'Este nome de usuário já está em uso.' });
    return;
  }
  if (db.prepare('SELECT id FROM collaborators WHERE cpf = ?').get(cleanCpf)) {
    res.status(409).json({ error: 'Já existe um cadastro com este CPF.' });
    return;
  }
  if (
    db
      .prepare('SELECT id FROM collaborators WHERE registration_number = ?')
      .get(cleanRegistration)
  ) {
    res.status(409).json({ error: 'Já existe um cadastro com este número de matrícula.' });
    return;
  }
  if (db.prepare('SELECT id FROM collaborators WHERE email = ?').get(trimmedEmail)) {
    res.status(409).json({ error: 'Já existe um cadastro com este endereço de e-mail.' });
    return;
  }

  const passwordHash = hashPassword(rawPassword);
  const createdAt = new Date().toISOString();

  const result = db
    .prepare(
      `INSERT INTO collaborators (
        username, password_hash, full_name, cpf, registration_number, unit, role, email, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      trimmedUsername,
      passwordHash,
      trimmedName,
      cleanCpf,
      cleanRegistration,
      trimmedUnit,
      trimmedRole,
      trimmedEmail,
      createdAt
    );

  const collaboratorId = Number(result.lastInsertRowid);
  const row = db
    .prepare('SELECT * FROM collaborators WHERE id = ?')
    .get(collaboratorId) as unknown as CollaboratorRow;

  const token = createSession(collaboratorId);
  setSessionCookie(res, token);

  res.status(201).json({ collaborator: mapCollaborator(row) });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { username = '', password = '' } = req.body ?? {};
  const trimmedUsername = String(username).trim();
  const rawPassword = String(password);

  if (!trimmedUsername || !rawPassword) {
    res.status(400).json({ error: 'Informe usuário e senha.' });
    return;
  }

  const row = db
    .prepare('SELECT * FROM collaborators WHERE username = ?')
    .get(trimmedUsername) as CollaboratorRow | undefined;

  if (!row || !verifyPassword(rawPassword, row.password_hash)) {
    res.status(401).json({ error: 'Usuário ou senha inválidos.' });
    return;
  }

  const token = createSession(row.id);
  setSessionCookie(res, token);

  res.json({ collaborator: mapCollaborator(row) });
});

// Logout
app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
  const token = req.cookies?.ocorrencias_session;
  if (token && typeof token === 'string') {
    deleteSession(token);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// Current collaborator
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ collaborator: req.collaborator });
});

// Update profile
app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const collaborator = req.collaborator!;
  const { fullName = '', unit = '', role = '', email = '' } = req.body ?? {};

  const trimmedName = String(fullName).trim();
  const trimmedUnit = String(unit).trim();
  const trimmedRole = String(role).trim();
  const trimmedEmail = String(email).trim().toLowerCase();

  if (trimmedName.length < 3) {
    res.status(400).json({ error: 'Informe o nome completo (mínimo 3 caracteres).' });
    return;
  }
  if (trimmedUnit.length < 2) {
    res.status(400).json({ error: 'Informe a unidade em que atua.' });
    return;
  }
  if (trimmedRole.length < 2) {
    res.status(400).json({ error: 'Informe a função/cargo.' });
    return;
  }
  if (!isValidEmail(trimmedEmail)) {
    res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
    return;
  }

  const emailOwner = db
    .prepare('SELECT id FROM collaborators WHERE email = ? AND id != ?')
    .get(trimmedEmail, collaborator.id);
  if (emailOwner) {
    res.status(409).json({ error: 'Este e-mail já está vinculado a outro colaborador.' });
    return;
  }

  db.prepare(
    'UPDATE collaborators SET full_name = ?, unit = ?, role = ?, email = ? WHERE id = ?'
  ).run(trimmedName, trimmedUnit, trimmedRole, trimmedEmail, collaborator.id);

  const updated = db
    .prepare('SELECT * FROM collaborators WHERE id = ?')
    .get(collaborator.id) as unknown as CollaboratorRow;

  res.json({ collaborator: mapCollaborator(updated) });
});

// List occurrences for logged-in collaborator
app.get('/api/occurrences', requireAuth, (req: AuthenticatedRequest, res) => {
  const collaborator = req.collaborator!;
  const rows = db
    .prepare(
      `SELECT * FROM occurrences
       WHERE collaborator_id = ?
       ORDER BY occurrence_date DESC, registered_at DESC`
    )
    .all(collaborator.id) as unknown as OccurrenceRow[];

  res.json({ occurrences: rows.map(mapOccurrence) });
});

// Create occurrence
app.post('/api/occurrences', requireAuth, (req: AuthenticatedRequest, res) => {
  const collaborator = req.collaborator!;
  const {
    occurrenceDate = '',
    type = '',
    otherTypeDetail = '',
    description = '',
  } = req.body ?? {};

  const cleanDate = String(occurrenceDate).trim();
  const cleanType = String(type).trim();
  const cleanOther = String(otherTypeDetail).trim();
  const cleanDescription = String(description).trim();

  if (!isOccurrenceDateWithinAllowedWindow(cleanDate)) {
    const { minDate, maxDate } = getAllowedOccurrenceDateBounds();
    res.status(400).json({
      error: `A data da ocorrência deve estar dentro do período de 7 dias antes ou depois de hoje (${minDate} a ${maxDate}).`,
    });
    return;
  }

  if (!isValidOccurrenceType(cleanType)) {
    res.status(400).json({ error: 'Tipo de ocorrência inválido.' });
    return;
  }

  if (cleanType === 'outros' && cleanOther.length < 2) {
    res.status(400).json({
      error: 'Detalhe o tipo de ocorrência ao selecionar a opção "Outros".',
    });
    return;
  }

  if (cleanDescription.length < 3) {
    res.status(400).json({
      error: 'Informe uma descrição para a ocorrência (mínimo 3 caracteres).',
    });
    return;
  }

  const registeredAt = new Date().toISOString();
  const storedOther = cleanType === 'outros' ? cleanOther : null;

  const result = db
    .prepare(
      `INSERT INTO occurrences (
        collaborator_id, occurrence_date, type, other_type_detail, description, registered_at
      ) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      collaborator.id,
      cleanDate,
      cleanType,
      storedOther,
      cleanDescription,
      registeredAt
    );

  const row = db
    .prepare('SELECT * FROM occurrences WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as OccurrenceRow;

  res.status(201).json({ occurrence: mapOccurrence(row) });
});

// Update occurrence
app.put('/api/occurrences/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const collaborator = req.collaborator!;
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID de ocorrência inválido.' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM occurrences WHERE id = ? AND collaborator_id = ?')
    .get(id, collaborator.id) as OccurrenceRow | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Ocorrência não encontrada.' });
    return;
  }

  const {
    occurrenceDate = '',
    type = '',
    otherTypeDetail = '',
    description = '',
  } = req.body ?? {};

  const cleanDate = String(occurrenceDate).trim();
  const cleanType = String(type).trim();
  const cleanOther = String(otherTypeDetail).trim();
  const cleanDescription = String(description).trim();

  if (!isOccurrenceDateWithinAllowedWindow(cleanDate)) {
    const { minDate, maxDate } = getAllowedOccurrenceDateBounds();
    res.status(400).json({
      error: `A data da ocorrência deve estar dentro do período de 7 dias antes ou depois de hoje (${minDate} a ${maxDate}).`,
    });
    return;
  }

  if (!isValidOccurrenceType(cleanType)) {
    res.status(400).json({ error: 'Tipo de ocorrência inválido.' });
    return;
  }

  if (cleanType === 'outros' && cleanOther.length < 2) {
    res.status(400).json({
      error: 'Detalhe o tipo de ocorrência ao selecionar a opção "Outros".',
    });
    return;
  }

  if (cleanDescription.length < 3) {
    res.status(400).json({
      error: 'Informe uma descrição para a ocorrência (mínimo 3 caracteres).',
    });
    return;
  }

  const storedOther = cleanType === 'outros' ? cleanOther : null;

  db.prepare(
    `UPDATE occurrences
     SET occurrence_date = ?, type = ?, other_type_detail = ?, description = ?
     WHERE id = ? AND collaborator_id = ?`
  ).run(cleanDate, cleanType, storedOther, cleanDescription, id, collaborator.id);

  const updated = db
    .prepare('SELECT * FROM occurrences WHERE id = ?')
    .get(id) as unknown as OccurrenceRow;

  res.json({ occurrence: mapOccurrence(updated) });
});

// Delete occurrence
app.delete('/api/occurrences/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const collaborator = req.collaborator!;
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID de ocorrência inválido.' });
    return;
  }

  const result = db
    .prepare('DELETE FROM occurrences WHERE id = ? AND collaborator_id = ?')
    .run(id, collaborator.id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Ocorrência não encontrada.' });
    return;
  }

  res.json({ ok: true });
});

// Serve frontend in production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Servidor de Registro de Ocorrências rodando em http://localhost:${PORT}`);
});

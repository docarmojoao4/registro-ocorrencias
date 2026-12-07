import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import {
  collaboratorExistsByField,
  createCollaborator,
  createOccurrenceRecord,
  deleteOccurrenceRecord,
  findCollaboratorByUsername,
  findOccurrenceById,
  listOccurrencesByCollaborator,
  mapCollaborator,
  mapOccurrence,
  updateCollaboratorProfile,
  updateOccurrenceRecord,
} from './db.ts';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  hashPassword,
  requireAuth,
  SESSION_COOKIE_NAME,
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

export const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Register collaborator
app.post('/api/auth/register', async (req, res, next) => {
  try {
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
        error:
          'Usuário deve ter entre 3 e 32 caracteres (letras, números, ponto, hífen ou sublinhado).',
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

    if (await collaboratorExistsByField('username', trimmedUsername)) {
      res.status(409).json({ error: 'Este nome de usuário já está em uso.' });
      return;
    }
    if (await collaboratorExistsByField('cpf', cleanCpf)) {
      res.status(409).json({ error: 'Já existe um cadastro com este CPF.' });
      return;
    }
    if (await collaboratorExistsByField('registration_number', cleanRegistration)) {
      res.status(409).json({ error: 'Já existe um cadastro com este número de matrícula.' });
      return;
    }
    if (await collaboratorExistsByField('email', trimmedEmail)) {
      res.status(409).json({ error: 'Já existe um cadastro com este endereço de e-mail.' });
      return;
    }

    const passwordHash = hashPassword(rawPassword);
    const createdAt = new Date().toISOString();

    const row = await createCollaborator({
      username: trimmedUsername,
      passwordHash,
      fullName: trimmedName,
      cpf: cleanCpf,
      registrationNumber: cleanRegistration,
      unit: trimmedUnit,
      role: trimmedRole,
      email: trimmedEmail,
      createdAt,
    });

    const token = await createSession(Number(row.id));
    setSessionCookie(res, token);

    res.status(201).json({ collaborator: mapCollaborator(row) });
  } catch (err) {
    next(err);
  }
});

// Login
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { username = '', password = '' } = req.body ?? {};
    const trimmedUsername = String(username).trim();
    const rawPassword = String(password);

    if (!trimmedUsername || !rawPassword) {
      res.status(400).json({ error: 'Informe usuário e senha.' });
      return;
    }

    const row = await findCollaboratorByUsername(trimmedUsername);

    if (!row || !verifyPassword(rawPassword, row.password_hash)) {
      res.status(401).json({ error: 'Usuário ou senha inválidos.' });
      return;
    }

    const token = await createSession(Number(row.id));
    setSessionCookie(res, token);

    res.json({ collaborator: mapCollaborator(row) });
  } catch (err) {
    next(err);
  }
});

// Logout
app.post('/api/auth/logout', async (req: AuthenticatedRequest, res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (token && typeof token === 'string') {
      await deleteSession(token);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Current collaborator
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ collaborator: req.collaborator });
});

// Update profile
app.put('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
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

    if (await collaboratorExistsByField('email', trimmedEmail, collaborator.id)) {
      res.status(409).json({ error: 'Este e-mail já está vinculado a outro colaborador.' });
      return;
    }

    const updated = await updateCollaboratorProfile(collaborator.id, {
      fullName: trimmedName,
      unit: trimmedUnit,
      role: trimmedRole,
      email: trimmedEmail,
    });

    res.json({ collaborator: mapCollaborator(updated) });
  } catch (err) {
    next(err);
  }
});

// List occurrences for logged-in collaborator
app.get('/api/occurrences', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const collaborator = req.collaborator!;
    const rows = await listOccurrencesByCollaborator(collaborator.id);
    res.json({ occurrences: rows.map(mapOccurrence) });
  } catch (err) {
    next(err);
  }
});

// Create occurrence
app.post('/api/occurrences', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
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

    const row = await createOccurrenceRecord({
      collaboratorId: collaborator.id,
      occurrenceDate: cleanDate,
      type: cleanType,
      otherTypeDetail: storedOther,
      description: cleanDescription,
      registeredAt,
    });

    res.status(201).json({ occurrence: mapOccurrence(row) });
  } catch (err) {
    next(err);
  }
});

// Update occurrence
app.put('/api/occurrences/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const collaborator = req.collaborator!;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID de ocorrência inválido.' });
      return;
    }

    const existing = await findOccurrenceById(id, collaborator.id);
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

    const updated = await updateOccurrenceRecord(id, collaborator.id, {
      occurrenceDate: cleanDate,
      type: cleanType,
      otherTypeDetail: storedOther,
      description: cleanDescription,
    });

    res.json({ occurrence: mapOccurrence(updated) });
  } catch (err) {
    next(err);
  }
});

// Delete occurrence
app.delete('/api/occurrences/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const collaborator = req.collaborator!;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID de ocorrência inválido.' });
      return;
    }

    const deleted = await deleteOccurrenceRecord(id, collaborator.id);
    if (!deleted) {
      res.status(404).json({ error: 'Ocorrência não encontrada.' });
      return;
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Error]', err);
  const message =
    err instanceof Error ? err.message : 'Erro interno ao processar a solicitação.';
  res.status(500).json({ error: message });
});

export default app;

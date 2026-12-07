import { useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from 'lucide-react';
import type { Collaborator } from '../../shared/types.ts';
import {
  checkPasswordStrength,
  formatCpf,
  isValidCpf,
  isValidEmail,
  isValidRegistrationNumber,
  isValidUsername,
  onlyDigits,
} from '../../shared/validation.ts';
import { api, ApiError } from '../lib/api.ts';

interface AuthViewProps {
  onAuthenticated: (collaborator: Collaborator) => void;
}

type FieldErrors = Record<string, string>;

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const alertRef = useRef<HTMLDivElement | null>(null);

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register state
  const [fullName, setFullName] = useState('');
  const [cpf, setCpf] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [unit, setUnit] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const pwdChecks = checkPasswordStrength(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  function clearValidation() {
    setError(null);
    setMissingFields([]);
    setFieldErrors({});
  }

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function scrollAlertIntoView() {
    requestAnimationFrame(() => {
      alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  function inputClass(field: string, extra = '') {
    const hasError = Boolean(fieldErrors[field]);
    return `${extra} rounded-xl border outline-none transition ${
      hasError
        ? 'border-red-500 bg-red-50/40 text-red-700 placeholder:text-red-400 focus:border-red-600 focus:ring-2 focus:ring-red-500/20'
        : 'border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20'
    }`;
  }

  function labelClass(field: string) {
    return `block text-sm font-medium mb-1 ${
      fieldErrors[field] ? 'text-red-600' : 'text-slate-700'
    }`;
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    clearValidation();

    const nextFieldErrors: FieldErrors = {};
    const missing: string[] = [];

    if (!loginUsername.trim()) {
      nextFieldErrors.loginUsername = 'Campo obrigatório';
      missing.push('Usuário');
    }
    if (!loginPassword) {
      nextFieldErrors.loginPassword = 'Campo obrigatório';
      missing.push('Senha');
    }

    if (missing.length > 0) {
      setFieldErrors(nextFieldErrors);
      setMissingFields(missing);
      setError('É necessário preencher os campos obrigatórios abaixo:');
      scrollAlertIntoView();
      return;
    }

    setLoading(true);
    try {
      const { collaborator } = await api.auth.login({
        username: loginUsername.trim(),
        password: loginPassword,
      });
      onAuthenticated(collaborator);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar.');
      scrollAlertIntoView();
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    clearValidation();

    const nextFieldErrors: FieldErrors = {};
    const missing: string[] = [];

    if (!fullName.trim()) {
      nextFieldErrors.fullName = 'Campo obrigatório';
      missing.push('Nome completo');
    } else if (fullName.trim().length < 3) {
      nextFieldErrors.fullName = 'Mínimo 3 caracteres';
    }

    if (!onlyDigits(cpf)) {
      nextFieldErrors.cpf = 'Campo obrigatório';
      missing.push('CPF');
    } else if (!isValidCpf(cpf)) {
      nextFieldErrors.cpf = 'CPF inválido';
    }

    if (!onlyDigits(registrationNumber)) {
      nextFieldErrors.registrationNumber = 'Campo obrigatório';
      missing.push('Matrícula (6 dígitos)');
    } else if (!isValidRegistrationNumber(registrationNumber)) {
      nextFieldErrors.registrationNumber = 'Deve conter 6 dígitos numéricos';
    }

    if (!unit.trim()) {
      nextFieldErrors.unit = 'Campo obrigatório';
      missing.push('Unidade em que atua');
    } else if (unit.trim().length < 2) {
      nextFieldErrors.unit = 'Mínimo 2 caracteres';
    }

    if (!role.trim()) {
      nextFieldErrors.role = 'Campo obrigatório';
      missing.push('Função / Cargo');
    } else if (role.trim().length < 2) {
      nextFieldErrors.role = 'Mínimo 2 caracteres';
    }

    if (!email.trim()) {
      nextFieldErrors.email = 'Campo obrigatório';
      missing.push('Endereço de e-mail');
    } else if (!isValidEmail(email)) {
      nextFieldErrors.email = 'E-mail inválido';
    }

    if (!username.trim()) {
      nextFieldErrors.username = 'Campo obrigatório';
      missing.push('Usuário');
    } else if (!isValidUsername(username)) {
      nextFieldErrors.username = '3 a 32 caracteres válidos';
    }

    if (!password) {
      nextFieldErrors.password = 'Campo obrigatório';
      missing.push('Senha');
    } else if (!pwdChecks.isValid) {
      nextFieldErrors.password = 'Senha fora dos requisitos de segurança';
    }

    if (!confirmPassword) {
      nextFieldErrors.confirmPassword = 'Campo obrigatório';
      missing.push('Confirmar senha');
    } else if (!passwordsMatch) {
      nextFieldErrors.confirmPassword = 'As senhas não coincidem';
    }

    if (missing.length > 0 || Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setMissingFields(missing);
      if (missing.length > 0) {
        setError('É necessário preencher os seguintes campos obrigatórios:');
      } else {
        setError('Verifique os campos destacados em vermelho antes de continuar.');
      }
      scrollAlertIntoView();
      return;
    }

    setLoading(true);
    try {
      const { collaborator } = await api.auth.register({
        fullName: fullName.trim(),
        cpf: onlyDigits(cpf),
        registrationNumber: onlyDigits(registrationNumber),
        unit: unit.trim(),
        role: role.trim(),
        email: email.trim().toLowerCase(),
        username: username.trim(),
        password,
      });
      onAuthenticated(collaborator);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao criar cadastro.');
      scrollAlertIntoView();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#0f4c81] via-[#0f4c81]/95 to-slate-100 flex flex-col">
      {/* Top branding header */}
      <header className="px-4 pt-8 pb-6 sm:pt-12 sm:pb-8 text-center text-white">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 shadow-lg mb-3">
          <ClipboardList className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Registro de Ocorrências
        </h1>
        <p className="text-sm text-sky-100 mt-1 max-w-md mx-auto">
          Portal do colaborador para registro e emissão de relatório para assinatura
        </p>
      </header>

      {/* Auth card */}
      <main className="flex-1 flex items-start justify-center px-3 pb-10 sm:px-4">
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden">
          {/* Tabs */}
          <div className="grid grid-cols-2 bg-slate-100 p-1.5 gap-1.5 border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                clearValidation();
              }}
              className={`py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#0f4c81] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                clearValidation();
              }}
              className={`py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#0f4c81] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Criar Cadastro
            </button>
          </div>

          <div className="p-5 sm:p-7">
            {error && (
              <div
                ref={alertRef}
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-300 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p className="font-semibold text-red-700">{error}</p>
                  {missingFields.length > 0 && (
                    <ul className="list-disc list-inside space-y-0.5 text-red-600 text-xs sm:text-sm">
                      {missingFields.map((label) => (
                        <li key={label}>{label}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className={labelClass('loginUsername')}
                  >
                    Usuário *
                  </label>
                  <div className="relative">
                    <User
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                        fieldErrors.loginUsername ? 'text-red-500' : 'text-slate-400'
                      }`}
                    />
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      aria-invalid={Boolean(fieldErrors.loginUsername)}
                      value={loginUsername}
                      onChange={(e) => {
                        setLoginUsername(e.target.value);
                        clearFieldError('loginUsername');
                      }}
                      placeholder="Digite seu usuário"
                      className={inputClass('loginUsername', 'w-full pl-10 pr-3.5 py-2.5')}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className={labelClass('loginPassword')}
                  >
                    Senha *
                  </label>
                  <div className="relative">
                    <Lock
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                        fieldErrors.loginPassword ? 'text-red-500' : 'text-slate-400'
                      }`}
                    />
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      aria-invalid={Boolean(fieldErrors.loginPassword)}
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        clearFieldError('loginPassword');
                      }}
                      placeholder="Digite sua senha"
                      className={inputClass('loginPassword', 'w-full pl-10 pr-11 py-2.5')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                      aria-label={showLoginPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-[#0f4c81] hover:bg-[#0c3d68] active:scale-[0.99] text-white font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? 'Entrando...' : 'Entrar no sistema'}
                </button>

                <p className="text-center text-sm text-slate-500 pt-2">
                  Primeiro acesso?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      clearValidation();
                    }}
                    className="text-[#0f4c81] font-semibold hover:underline cursor-pointer"
                  >
                    Cadastre-se aqui
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} noValidate className="space-y-4">
                <div className="space-y-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Dados Cadastrais
                  </p>

                  <div>
                    <label htmlFor="reg-fullname" className={labelClass('fullName')}>
                      Nome completo *
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      autoComplete="name"
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError('fullName');
                      }}
                      placeholder="Ex.: Maria Aparecida da Silva"
                      className={inputClass('fullName', 'w-full px-3.5 py-2.5')}
                    />
                    {fieldErrors.fullName && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.fullName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="reg-cpf" className={labelClass('cpf')}>
                        CPF *
                      </label>
                      <input
                        id="reg-cpf"
                        type="text"
                        inputMode="numeric"
                        maxLength={14}
                        aria-invalid={Boolean(fieldErrors.cpf)}
                        value={cpf}
                        onChange={(e) => {
                          setCpf(formatCpf(e.target.value));
                          clearFieldError('cpf');
                        }}
                        placeholder="000.000.000-00"
                        className={inputClass('cpf', 'w-full px-3.5 py-2.5')}
                      />
                      {fieldErrors.cpf && (
                        <p className="text-xs text-red-600 mt-1">{fieldErrors.cpf}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-matricula"
                        className={labelClass('registrationNumber')}
                      >
                        Matrícula (6 dígitos) *
                      </label>
                      <input
                        id="reg-matricula"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        aria-invalid={Boolean(fieldErrors.registrationNumber)}
                        value={registrationNumber}
                        onChange={(e) => {
                          setRegistrationNumber(onlyDigits(e.target.value).slice(0, 6));
                          clearFieldError('registrationNumber');
                        }}
                        placeholder="000000"
                        className={inputClass(
                          'registrationNumber',
                          'w-full px-3.5 py-2.5 font-mono tracking-wider'
                        )}
                      />
                      {fieldErrors.registrationNumber && (
                        <p className="text-xs text-red-600 mt-1">
                          {fieldErrors.registrationNumber}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="reg-unit" className={labelClass('unit')}>
                        Unidade em que atua *
                      </label>
                      <input
                        id="reg-unit"
                        type="text"
                        aria-invalid={Boolean(fieldErrors.unit)}
                        value={unit}
                        onChange={(e) => {
                          setUnit(e.target.value);
                          clearFieldError('unit');
                        }}
                        placeholder="Ex.: Matriz - Centro"
                        className={inputClass('unit', 'w-full px-3.5 py-2.5')}
                      />
                      {fieldErrors.unit && (
                        <p className="text-xs text-red-600 mt-1">{fieldErrors.unit}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-role" className={labelClass('role')}>
                        Função / Cargo *
                      </label>
                      <input
                        id="reg-role"
                        type="text"
                        aria-invalid={Boolean(fieldErrors.role)}
                        value={role}
                        onChange={(e) => {
                          setRole(e.target.value);
                          clearFieldError('role');
                        }}
                        placeholder="Ex.: Analista Administrativo"
                        className={inputClass('role', 'w-full px-3.5 py-2.5')}
                      />
                      {fieldErrors.role && (
                        <p className="text-xs text-red-600 mt-1">{fieldErrors.role}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-email" className={labelClass('email')}>
                      Endereço de e-mail *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      aria-invalid={Boolean(fieldErrors.email)}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      placeholder="colaborador@empresa.com.br"
                      className={inputClass('email', 'w-full px-3.5 py-2.5')}
                    />
                    {fieldErrors.email && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Credenciais de Acesso
                  </p>

                  <div>
                    <label htmlFor="reg-username" className={labelClass('username')}>
                      Usuário *
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      autoComplete="username"
                      aria-invalid={Boolean(fieldErrors.username)}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value.replace(/\s/g, ''));
                        clearFieldError('username');
                      }}
                      placeholder="Ex.: maria.silva"
                      className={inputClass('username', 'w-full px-3.5 py-2.5')}
                    />
                    {fieldErrors.username && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.username}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-password" className={labelClass('password')}>
                      Senha *
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        aria-invalid={Boolean(fieldErrors.password)}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError('password');
                        }}
                        placeholder="Crie uma senha forte"
                        className={inputClass('password', 'w-full pl-3.5 pr-11 py-2.5')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-xs text-red-600 mt-1">{fieldErrors.password}</p>
                    )}

                    {/* Password checklist */}
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs">
                      <PasswordRule ok={pwdChecks.minLength} label="Mínimo 8 caracteres" />
                      <PasswordRule ok={pwdChecks.hasUppercase} label="1 letra maiúscula" />
                      <PasswordRule ok={pwdChecks.hasLowercase} label="1 letra minúscula" />
                      <PasswordRule ok={pwdChecks.hasNumber} label="1 número (alfanumérico)" />
                      <PasswordRule
                        ok={pwdChecks.hasSpecial}
                        label="1 caractere especial (!@#$...)"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-confirm-password"
                      className={labelClass('confirmPassword')}
                    >
                      Confirmar senha *
                    </label>
                    <input
                      id="reg-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      placeholder="Repita a senha"
                      className={inputClass('confirmPassword', 'w-full px-3.5 py-2.5')}
                    />
                    {(fieldErrors.confirmPassword ||
                      (confirmPassword.length > 0 && !passwordsMatch)) && (
                      <p className="text-xs text-red-600 mt-1">
                        {fieldErrors.confirmPassword ?? 'As senhas não coincidem.'}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-[#0f4c81] hover:bg-[#0c3d68] active:scale-[0.99] text-white font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? 'Cadastrando...' : 'Finalizar Cadastro'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function PasswordRule({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div
      className={`flex items-center gap-1.5 ${
        ok ? 'text-emerald-700 font-medium' : 'text-slate-500'
      }`}
    >
      <CheckCircle2
        className={`w-3.5 h-3.5 shrink-0 ${ok ? 'text-emerald-600' : 'text-slate-300'}`}
      />
      <span>{label}</span>
    </div>
  );
}

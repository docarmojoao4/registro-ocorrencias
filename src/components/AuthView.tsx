import { useState, type FormEvent } from 'react';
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

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { collaborator } = await api.auth.login({
        username: loginUsername.trim(),
        password: loginPassword,
      });
      onAuthenticated(collaborator);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 3) {
      setError('Informe seu nome completo.');
      return;
    }
    if (!isValidCpf(cpf)) {
      setError('CPF inválido. Confira os 11 dígitos.');
      return;
    }
    if (!isValidRegistrationNumber(registrationNumber)) {
      setError('O número de matrícula deve conter exatamente 6 dígitos numéricos.');
      return;
    }
    if (unit.trim().length < 2) {
      setError('Informe a unidade em que atua.');
      return;
    }
    if (role.trim().length < 2) {
      setError('Informe sua função/cargo.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Informe um endereço de e-mail válido.');
      return;
    }
    if (!isValidUsername(username)) {
      setError(
        'O usuário deve ter entre 3 e 32 caracteres (letras, números, ponto, hífen ou sublinhado).'
      );
      return;
    }
    if (!pwdChecks.isValid) {
      setError('A senha ainda não atende a todos os requisitos de segurança.');
      return;
    }
    if (!passwordsMatch) {
      setError('As senhas informadas não coincidem.');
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
                setError(null);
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
                setError(null);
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
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-800"
              >
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Usuário
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="Digite seu usuário"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Digite sua senha"
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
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
                      setError(null);
                    }}
                    className="text-[#0f4c81] font-semibold hover:underline cursor-pointer"
                  >
                    Cadastre-se aqui
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Dados Cadastrais
                  </p>

                  <div>
                    <label
                      htmlFor="reg-fullname"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Nome completo *
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex.: Maria Aparecida da Silva"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="reg-cpf"
                        className="block text-sm font-medium text-slate-700 mb-1"
                      >
                        CPF *
                      </label>
                      <input
                        id="reg-cpf"
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={14}
                        value={cpf}
                        onChange={(e) => setCpf(formatCpf(e.target.value))}
                        placeholder="000.000.000-00"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-matricula"
                        className="block text-sm font-medium text-slate-700 mb-1"
                      >
                        Matrícula (6 dígitos) *
                      </label>
                      <input
                        id="reg-matricula"
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        value={registrationNumber}
                        onChange={(e) =>
                          setRegistrationNumber(onlyDigits(e.target.value).slice(0, 6))
                        }
                        placeholder="000000"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition font-mono tracking-wider"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="reg-unit"
                        className="block text-sm font-medium text-slate-700 mb-1"
                      >
                        Unidade em que atua *
                      </label>
                      <input
                        id="reg-unit"
                        type="text"
                        required
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        placeholder="Ex.: Matriz - Centro"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-role"
                        className="block text-sm font-medium text-slate-700 mb-1"
                      >
                        Função / Cargo *
                      </label>
                      <input
                        id="reg-role"
                        type="text"
                        required
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        placeholder="Ex.: Analista Administrativo"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Endereço de e-mail *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="colaborador@empresa.com.br"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Credenciais de Acesso
                  </p>

                  <div>
                    <label
                      htmlFor="reg-username"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Usuário *
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/\s/g, ''))}
                      placeholder="Ex.: maria.silva"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Senha *
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Crie uma senha forte"
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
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
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Confirmar senha *
                    </label>
                    <input
                      id="reg-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita a senha"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
                    />
                    {confirmPassword.length > 0 && !passwordsMatch && (
                      <p className="text-xs text-red-600 mt-1">As senhas não coincidem.</p>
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

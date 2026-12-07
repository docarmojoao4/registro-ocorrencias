import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { Collaborator, UpdateProfilePayload } from '../../shared/types.ts';
import { formatCpf, isValidEmail } from '../../shared/validation.ts';

interface ProfileModalProps {
  open: boolean;
  collaborator: Collaborator;
  onClose: () => void;
  onSave: (payload: UpdateProfilePayload) => Promise<void>;
}

export function ProfileModal({
  open,
  collaborator,
  onClose,
  onSave,
}: ProfileModalProps) {
  const [fullName, setFullName] = useState(collaborator.fullName);
  const [unit, setUnit] = useState(collaborator.unit);
  const [role, setRole] = useState(collaborator.role);
  const [email, setEmail] = useState(collaborator.email);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFullName(collaborator.fullName);
    setUnit(collaborator.unit);
    setRole(collaborator.role);
    setEmail(collaborator.email);
    setError(null);
    setSaved(false);
  }, [open, collaborator]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (fullName.trim().length < 3) {
      setError('Informe o nome completo.');
      return;
    }
    if (unit.trim().length < 2) {
      setError('Informe a unidade.');
      return;
    }
    if (role.trim().length < 2) {
      setError('Informe a função/cargo.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Informe um e-mail válido.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        fullName: fullName.trim(),
        unit: unit.trim(),
        role: role.trim(),
        email: email.trim().toLowerCase(),
      });
      setSaved(true);
      setTimeout(() => onClose(), 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="profile-modal-title" className="text-lg font-bold text-slate-900">
              Meus Dados Cadastrais
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Estes dados são utilizados automaticamente no documento PDF
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-800">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {saved && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Dados atualizados com sucesso!</span>
            </div>
          )}

          {/* Read-only identifiers */}
          <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
            <div>
              <span className="text-slate-400 block">Usuário</span>
              <span className="font-semibold text-slate-800 break-all">
                {collaborator.username}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Matrícula</span>
              <span className="font-semibold font-mono text-slate-800">
                {collaborator.registrationNumber}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">CPF</span>
              <span className="font-semibold text-slate-800">
                {formatCpf(collaborator.cpf)}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="prof-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Nome completo
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="prof-unit"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Unidade
              </label>
              <input
                id="prof-unit"
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
              />
            </div>

            <div>
              <label
                htmlFor="prof-role"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Função / Cargo
              </label>
              <input
                id="prof-role"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prof-email"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Endereço de e-mail
            </label>
            <input
              id="prof-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/20 outline-none transition"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3d68] text-white font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? 'Salvando...' : 'Salvar Dados'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

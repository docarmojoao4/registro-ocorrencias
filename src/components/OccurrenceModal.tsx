import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Calendar, Clock, Loader2, X } from 'lucide-react';
import {
  OCCURRENCE_TYPE_LABELS,
  type CreateOccurrencePayload,
  type Occurrence,
  type OccurrenceType,
} from '../../shared/types.ts';
import {
  formatDateBR,
  getAllowedOccurrenceDateBounds,
} from '../../shared/validation.ts';

interface OccurrenceModalProps {
  open: boolean;
  editing: Occurrence | null;
  onClose: () => void;
  onSave: (payload: CreateOccurrencePayload, editingId?: number) => Promise<void>;
}

const TYPE_OPTIONS: OccurrenceType[] = ['atraso', 'ausencia', 'curso_externo', 'outros'];

export function OccurrenceModal({
  open,
  editing,
  onClose,
  onSave,
}: OccurrenceModalProps) {
  const { minDate, maxDate, today } = getAllowedOccurrenceDateBounds();

  const [occurrenceDate, setOccurrenceDate] = useState(today);
  const [type, setType] = useState<OccurrenceType>('atraso');
  const [otherTypeDetail, setOtherTypeDetail] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const alertRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setMissingFields([]);
    setFieldErrors({});
    if (editing) {
      setOccurrenceDate(editing.occurrenceDate);
      setType(editing.type);
      setOtherTypeDetail(editing.otherTypeDetail ?? '');
      setDescription(editing.description);
    } else {
      setOccurrenceDate(today);
      setType('atraso');
      setOtherTypeDetail('');
      setDescription('');
    }
  }, [open, editing, today]);

  if (!open) return null;

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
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
    return `block text-sm font-medium mb-1.5 ${
      fieldErrors[field] ? 'text-red-600' : 'text-slate-700'
    }`;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMissingFields([]);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    const missing: string[] = [];

    if (!occurrenceDate) {
      nextFieldErrors.occurrenceDate = 'Campo obrigatório';
      missing.push('Data da ocorrência');
    } else if (occurrenceDate < minDate || occurrenceDate > maxDate) {
      nextFieldErrors.occurrenceDate = `A data deve estar entre ${formatDateBR(minDate)} e ${formatDateBR(maxDate)}.`;
    }

    if (type === 'outros') {
      if (!otherTypeDetail.trim()) {
        nextFieldErrors.otherTypeDetail = 'Campo obrigatório';
        missing.push('Detalhe o tipo de ocorrência');
      } else if (otherTypeDetail.trim().length < 2) {
        nextFieldErrors.otherTypeDetail = 'Mínimo 2 caracteres';
      }
    }

    if (!description.trim()) {
      nextFieldErrors.description = 'Campo obrigatório';
      missing.push('Descrição');
    } else if (description.trim().length < 3) {
      nextFieldErrors.description = 'Mínimo 3 caracteres';
    }

    if (missing.length > 0 || Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setMissingFields(missing);
      setError(
        missing.length > 0
          ? 'É necessário preencher os seguintes campos obrigatórios:'
          : 'Verifique os campos destacados em vermelho.'
      );
      requestAnimationFrame(() => {
        alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          occurrenceDate,
          type,
          otherTypeDetail: type === 'outros' ? otherTypeDetail.trim() : undefined,
          description: description.trim(),
        },
        editing?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar ocorrência.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="occurrence-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2
              id="occurrence-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              {editing ? 'Editar Ocorrência' : 'Nova Ocorrência'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              A data e hora do registro são gravadas automaticamente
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

        {/* Form body */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto p-5 space-y-4">
          {error && (
            <div
              ref={alertRef}
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-300 px-3.5 py-3 text-sm text-red-700"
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

          {/* Date */}
          <div>
            <label htmlFor="occ-date" className={labelClass('occurrenceDate')}>
              Data da ocorrência *
            </label>
            <div className="relative">
              <Calendar
                className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                  fieldErrors.occurrenceDate ? 'text-red-500' : 'text-slate-400'
                }`}
              />
              <input
                id="occ-date"
                type="date"
                min={minDate}
                max={maxDate}
                aria-invalid={Boolean(fieldErrors.occurrenceDate)}
                value={occurrenceDate}
                onChange={(e) => {
                  setOccurrenceDate(e.target.value);
                  clearFieldError('occurrenceDate');
                }}
                className={inputClass('occurrenceDate', 'w-full pl-10 pr-3.5 py-2.5')}
              />
            </div>
            {fieldErrors.occurrenceDate && (
              <p className="text-xs text-red-600 mt-1">{fieldErrors.occurrenceDate}</p>
            )}
            <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Período permitido: {formatDateBR(minDate)} a {formatDateBR(maxDate)} (±7 dias)
            </p>
          </div>

          {/* Type */}
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              Tipo de ocorrência *
            </span>
            <div className="grid grid-cols-2 gap-2">
              {TYPE_OPTIONS.map((option) => {
                const selected = type === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setType(option);
                      if (option !== 'outros') clearFieldError('otherTypeDetail');
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-sm font-medium border text-left transition cursor-pointer ${
                      selected
                        ? 'bg-[#0f4c81]/10 border-[#0f4c81] text-[#0f4c81] ring-1 ring-[#0f4c81]'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {OCCURRENCE_TYPE_LABELS[option]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Other detail */}
          {type === 'outros' && (
            <div>
              <label htmlFor="occ-other" className={labelClass('otherTypeDetail')}>
                Detalhe o tipo de ocorrência *
              </label>
              <input
                id="occ-other"
                type="text"
                maxLength={80}
                aria-invalid={Boolean(fieldErrors.otherTypeDetail)}
                value={otherTypeDetail}
                onChange={(e) => {
                  setOtherTypeDetail(e.target.value);
                  clearFieldError('otherTypeDetail');
                }}
                placeholder="Ex.: Consulta médica, Visita técnica, Compensação..."
                className={inputClass('otherTypeDetail', 'w-full px-3.5 py-2.5')}
              />
              {fieldErrors.otherTypeDetail && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.otherTypeDetail}</p>
              )}
            </div>
          )}

          {/* Description */}
          <div>
            <label htmlFor="occ-description" className={labelClass('description')}>
              Descrição *
            </label>
            <textarea
              id="occ-description"
              rows={4}
              maxLength={600}
              aria-invalid={Boolean(fieldErrors.description)}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                clearFieldError('description');
              }}
              placeholder="Descreva os detalhes da ocorrência (horários, motivo, local, etc.)"
              className={inputClass('description', 'w-full px-3.5 py-2.5 resize-none')}
            />
            <div className="flex items-center justify-between mt-1">
              <span className="text-xs text-red-600">{fieldErrors.description ?? ''}</span>
              <span className="text-xs text-slate-400">{description.length}/600</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3d68] text-white font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving
                ? 'Salvando...'
                : editing
                  ? 'Salvar Alterações'
                  : 'Registrar Ocorrência'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

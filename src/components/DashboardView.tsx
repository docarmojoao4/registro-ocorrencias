import { useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpDown,
  ArrowUpNarrowWide,
  Briefcase,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  FileDown,
  Hash,
  LogOut,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import {
  OCCURRENCE_TYPE_LABELS,
  type Collaborator,
  type CreateOccurrencePayload,
  type Occurrence,
  type OccurrenceType,
  type UpdateProfilePayload,
} from '../../shared/types.ts';
import {
  formatDateBR,
  formatDateTimeBR,
  formatMonthYearPT,
  shiftMonth,
  toLocalMonthString,
} from '../../shared/validation.ts';
import { generateOccurrencesPdf } from '../lib/pdf.ts';
import { OccurrenceModal } from './OccurrenceModal.tsx';
import { ProfileModal } from './ProfileModal.tsx';

interface DashboardViewProps {
  collaborator: Collaborator;
  occurrences: Occurrence[];
  loadingOccurrences: boolean;
  onCreateOccurrence: (payload: CreateOccurrencePayload) => Promise<void>;
  onUpdateOccurrence: (id: number, payload: CreateOccurrencePayload) => Promise<void>;
  onDeleteOccurrence: (id: number) => Promise<void>;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  onLogout: () => Promise<void>;
}

type DateSortOrder = 'none' | 'newest' | 'oldest';

const TYPE_BADGE_STYLES: Record<OccurrenceType, string> = {
  atraso: 'bg-amber-50 text-amber-800 border-amber-200',
  ausencia: 'bg-rose-50 text-rose-800 border-rose-200',
  curso_externo: 'bg-sky-50 text-sky-800 border-sky-200',
  outros: 'bg-violet-50 text-violet-800 border-violet-200',
};

export function DashboardView({
  collaborator,
  occurrences,
  loadingOccurrences,
  onCreateOccurrence,
  onUpdateOccurrence,
  onDeleteOccurrence,
  onUpdateProfile,
  onLogout,
}: DashboardViewProps) {
  const currentMonth = toLocalMonthString(new Date());
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [dateSort, setDateSort] = useState<DateSortOrder>('none');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOccurrence, setEditingOccurrence] = useState<Occurrence | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [filterType, setFilterType] = useState<OccurrenceType | 'todos'>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const selectedMonthLabel = formatMonthYearPT(selectedMonth);

  // Occurrences belonging strictly to the selected monthly sheet
  const monthlyOccurrences = useMemo(() => {
    return occurrences.filter((occ) => occ.occurrenceDate.startsWith(selectedMonth));
  }, [occurrences, selectedMonth]);

  const filteredOccurrences = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = monthlyOccurrences.filter((occ) => {
      if (filterType !== 'todos' && occ.type !== filterType) return false;
      if (!q) return true;
      const typeLabel = OCCURRENCE_TYPE_LABELS[occ.type].toLowerCase();
      return (
        occ.description.toLowerCase().includes(q) ||
        (occ.otherTypeDetail?.toLowerCase().includes(q) ?? false) ||
        typeLabel.includes(q) ||
        formatDateBR(occ.occurrenceDate).includes(q)
      );
    });

    if (dateSort === 'newest') {
      return [...filtered].sort((a, b) => {
        if (a.occurrenceDate !== b.occurrenceDate) {
          return b.occurrenceDate.localeCompare(a.occurrenceDate);
        }
        return b.registeredAt.localeCompare(a.registeredAt);
      });
    }

    if (dateSort === 'oldest') {
      return [...filtered].sort((a, b) => {
        if (a.occurrenceDate !== b.occurrenceDate) {
          return a.occurrenceDate.localeCompare(b.occurrenceDate);
        }
        return a.registeredAt.localeCompare(b.registeredAt);
      });
    }

    // Default (date sort disabled): order by registration timestamp (most recently registered first)
    return [...filtered].sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
  }, [monthlyOccurrences, filterType, searchTerm, dateSort]);

  function cycleDateSort() {
    setDateSort((prev) => {
      if (prev === 'none') return 'newest';
      if (prev === 'newest') return 'oldest';
      return 'none';
    });
  }

  async function handleSaveOccurrence(
    payload: CreateOccurrencePayload,
    editingId?: number
  ) {
    if (editingId) {
      await onUpdateOccurrence(editingId, payload);
    } else {
      await onCreateOccurrence(payload);
    }
    // Switch to the occurrence's month if it falls in a different month (e.g., cross-month ±7 day window)
    const occMonth = payload.occurrenceDate.slice(0, 7);
    if (occMonth && occMonth !== selectedMonth) {
      setSelectedMonth(occMonth);
    }
  }

  async function handleDelete(occ: Occurrence) {
    const confirmed = window.confirm(
      `Deseja realmente excluir a ocorrência do dia ${formatDateBR(occ.occurrenceDate)}?`
    );
    if (!confirmed) return;
    setDeletingId(occ.id);
    try {
      await onDeleteOccurrence(occ.id);
    } finally {
      setDeletingId(null);
    }
  }

  function openNewModal() {
    setEditingOccurrence(null);
    setModalOpen(true);
  }

  function openEditModal(occ: Occurrence) {
    setEditingOccurrence(occ);
    setModalOpen(true);
  }

  const dateSortLabel =
    dateSort === 'newest'
      ? 'Data: Mais recente'
      : dateSort === 'oldest'
        ? 'Data: Mais antigo'
        : 'Ordenar por data';

  return (
    <div className="min-h-dvh bg-slate-50 flex flex-col pb-24 sm:pb-10">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#0f4c81] text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold leading-tight truncate">
                Registro de Ocorrências
              </h1>
              <p className="text-xs text-sky-100 truncate">
                {collaborator.fullName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-medium transition cursor-pointer"
              title="Meus dados"
            >
              <UserCircle2 className="w-4 h-4" />
              <span className="hidden sm:inline">Perfil</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-red-500/80 text-sm font-medium transition cursor-pointer"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-5">
        {/* Collaborator info strip */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900">
                {collaborator.fullName}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Hash className="w-4 h-4 text-[#0f4c81]" />
                  Matrícula:{' '}
                  <strong className="font-mono text-slate-900">
                    {collaborator.registrationNumber}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#0f4c81]" />
                  {collaborator.unit}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-[#0f4c81]" />
                  {collaborator.role}
                </span>
              </div>
            </div>

            {/* PDF & Primary actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  generateOccurrencesPdf(
                    collaborator,
                    monthlyOccurrences,
                    'download',
                    selectedMonth
                  )
                }
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold shadow-2xs transition cursor-pointer"
                title={`Baixar folha de ${selectedMonthLabel}`}
              >
                <FileDown className="w-4 h-4 text-[#0f4c81]" />
                Baixar PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  generateOccurrencesPdf(
                    collaborator,
                    monthlyOccurrences,
                    'print',
                    selectedMonth
                  )
                }
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold shadow-2xs transition cursor-pointer"
                title={`Imprimir folha de ${selectedMonthLabel}`}
              >
                <Printer className="w-4 h-4 text-[#0f4c81]" />
                Imprimir
              </button>
              <button
                type="button"
                onClick={openNewModal}
                className="hidden sm:inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3d68] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Nova Ocorrência
              </button>
            </div>
          </div>
        </section>

        {/* Filters & Date Sort */}
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por descrição, tipo ou data..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-[#0f4c81] focus:ring-2 focus:ring-[#0f4c81]/15 outline-none text-sm transition"
              />
            </div>

            {/* 3-state Date Sort button: none -> newest -> oldest -> none */}
            <button
              type="button"
              onClick={cycleDateSort}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium border transition whitespace-nowrap cursor-pointer ${
                dateSort !== 'none'
                  ? 'bg-[#0f4c81] text-white border-[#0f4c81] shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title="Clique para alternar: Mais recente → Mais antigo → Desativado"
            >
              {dateSort === 'newest' ? (
                <ArrowDownWideNarrow className="w-4 h-4 shrink-0" />
              ) : dateSort === 'oldest' ? (
                <ArrowUpNarrowWide className="w-4 h-4 shrink-0" />
              ) : (
                <ArrowUpDown className="w-4 h-4 shrink-0 text-slate-400" />
              )}
              <span>{dateSortLabel}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(['todos', 'atraso', 'ausencia', 'curso_externo', 'outros'] as const).map(
              (item) => {
                const active = filterType === item;
                const label =
                  item === 'todos' ? 'Todas' : OCCURRENCE_TYPE_LABELS[item];
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setFilterType(item)}
                    className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-[#0f4c81] text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              }
            )}
          </div>
        </section>

        {/* Occurrences list / table */}
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-slate-800 text-sm sm:text-base">
                Minhas Ocorrências
              </h3>
              <span className="text-slate-300 hidden sm:inline">•</span>
              {/* Month selector / indicator right next to "Minhas Ocorrências" */}
              <div className="inline-flex items-center gap-1 bg-sky-50 border border-sky-200/80 rounded-xl px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                  className="p-1 rounded-lg text-[#0f4c81] hover:bg-sky-100 transition cursor-pointer"
                  aria-label="Mês anterior"
                  title="Mês anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs sm:text-sm font-semibold text-[#0f4c81] px-1.5 whitespace-nowrap">
                  {selectedMonthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                  className="p-1 rounded-lg text-[#0f4c81] hover:bg-sky-100 transition cursor-pointer"
                  aria-label="Próximo mês"
                  title="Próximo mês"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {selectedMonth !== currentMonth && (
                <button
                  type="button"
                  onClick={() => setSelectedMonth(currentMonth)}
                  className="text-xs font-medium text-[#0f4c81] hover:underline cursor-pointer"
                >
                  Voltar ao mês atual
                </button>
              )}
            </div>

            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              {filteredOccurrences.length}{' '}
              {filteredOccurrences.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>

          {loadingOccurrences ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              Carregando ocorrências...
            </div>
          ) : filteredOccurrences.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-slate-100 text-slate-400">
                <CalendarDays className="w-6 h-6" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">
                  {monthlyOccurrences.length === 0
                    ? `Nenhuma ocorrência registrada em ${selectedMonthLabel}`
                    : 'Nenhuma ocorrência encontrada com os filtros atuais'}
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  {monthlyOccurrences.length === 0
                    ? 'Cada folha é mensal. Toque em "Nova Ocorrência" para registrar uma ocorrência.'
                    : 'Tente limpar a busca ou selecionar outro tipo.'}
                </p>
              </div>
              {monthlyOccurrences.length === 0 && (
                <button
                  type="button"
                  onClick={openNewModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3d68] text-white text-sm font-semibold transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Registrar Ocorrência
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={cycleDateSort}
                          className={`inline-flex items-center gap-1.5 uppercase tracking-wider font-semibold cursor-pointer transition ${
                            dateSort !== 'none'
                              ? 'text-[#0f4c81]'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                          title="Clique para alternar: Mais recente → Mais antigo → Desativado"
                        >
                          <span>Data da Ocorrência</span>
                          {dateSort === 'newest' ? (
                            <ArrowDownWideNarrow className="w-3.5 h-3.5" />
                          ) : dateSort === 'oldest' ? (
                            <ArrowUpNarrowWide className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                          )}
                        </button>
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">Tipo</th>
                      <th className="py-3 px-4">Descrição</th>
                      <th className="py-3 px-4 whitespace-nowrap">Data e Hora de Registro</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredOccurrences.map((occ) => (
                      <tr
                        key={occ.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                          {formatDateBR(occ.occurrenceDate)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-semibold ${TYPE_BADGE_STYLES[occ.type]}`}
                          >
                            {OCCURRENCE_TYPE_LABELS[occ.type]}
                          </span>
                          {occ.type === 'outros' && occ.otherTypeDetail && (
                            <span className="block text-xs text-slate-500 mt-1 max-w-[180px] truncate">
                              {occ.otherTypeDetail}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 max-w-md">
                          <p className="whitespace-pre-wrap break-words">
                            {occ.description}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap text-xs">
                          {formatDateTimeBR(occ.registeredAt)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(occ)}
                              className="p-2 rounded-lg text-slate-500 hover:text-[#0f4c81] hover:bg-sky-50 transition cursor-pointer"
                              title="Editar"
                              aria-label="Editar ocorrência"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === occ.id}
                              onClick={() => handleDelete(occ)}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition disabled:opacity-40 cursor-pointer"
                              title="Excluir"
                              aria-label="Excluir ocorrência"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-200">
                {filteredOccurrences.map((occ) => (
                  <article key={occ.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <CalendarDays className="w-4 h-4 text-[#0f4c81]" />
                          {formatDateBR(occ.occurrenceDate)}
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${TYPE_BADGE_STYLES[occ.type]}`}
                        >
                          {OCCURRENCE_TYPE_LABELS[occ.type]}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(occ)}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#0f4c81] hover:bg-sky-50 transition cursor-pointer"
                          aria-label="Editar ocorrência"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === occ.id}
                          onClick={() => handleDelete(occ)}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition disabled:opacity-40 cursor-pointer"
                          aria-label="Excluir ocorrência"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {occ.type === 'outros' && occ.otherTypeDetail && (
                      <p className="text-xs font-medium text-violet-800 bg-violet-50/70 px-2.5 py-1 rounded-lg inline-block">
                        Tipo especificado: {occ.otherTypeDetail}
                      </p>
                    )}

                    <p className="text-sm text-slate-700 whitespace-pre-wrap break-words leading-relaxed">
                      {occ.description}
                    </p>

                    <div className="flex items-center gap-1.5 text-xs text-slate-400 pt-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Registrado em {formatDateTimeBR(occ.registeredAt)}</span>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Mobile Floating Action Button */}
      <div className="sm:hidden fixed bottom-5 inset-x-4 z-30">
        <button
          type="button"
          onClick={openNewModal}
          className="w-full py-3.5 px-5 rounded-2xl bg-[#0f4c81] hover:bg-[#0c3d68] active:scale-[0.98] text-white font-semibold shadow-lg shadow-[#0f4c81]/30 flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Nova Ocorrência
        </button>
      </div>

      {/* Modals */}
      <OccurrenceModal
        open={modalOpen}
        editing={editingOccurrence}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveOccurrence}
      />

      <ProfileModal
        open={profileOpen}
        collaborator={collaborator}
        onClose={() => setProfileOpen(false)}
        onSave={onUpdateProfile}
      />
    </div>
  );
}

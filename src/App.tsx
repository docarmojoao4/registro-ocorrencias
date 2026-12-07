import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  Collaborator,
  CreateOccurrencePayload,
  Occurrence,
  UpdateProfilePayload,
} from '../shared/types.ts';
import { api } from './lib/api.ts';
import { AuthView } from './components/AuthView.tsx';
import { DashboardView } from './components/DashboardView.tsx';

export function App() {
  const [collaborator, setCollaborator] = useState<Collaborator | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [loadingOccurrences, setLoadingOccurrences] = useState(false);

  const loadOccurrences = useCallback(async () => {
    setLoadingOccurrences(true);
    try {
      const { occurrences: list } = await api.occurrences.list();
      setOccurrences(list);
    } finally {
      setLoadingOccurrences(false);
    }
  }, []);

  useEffect(() => {
    api.auth
      .me()
      .then(({ collaborator: user }) => {
        setCollaborator(user);
      })
      .catch(() => {
        setCollaborator(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  useEffect(() => {
    if (collaborator) {
      loadOccurrences();
    } else {
      setOccurrences([]);
    }
  }, [collaborator, loadOccurrences]);

  async function handleCreateOccurrence(payload: CreateOccurrencePayload) {
    const { occurrence } = await api.occurrences.create(payload);
    setOccurrences((prev) =>
      [occurrence, ...prev].sort((a, b) => {
        if (a.occurrenceDate !== b.occurrenceDate) {
          return b.occurrenceDate.localeCompare(a.occurrenceDate);
        }
        return b.registeredAt.localeCompare(a.registeredAt);
      })
    );
  }

  async function handleUpdateOccurrence(
    id: number,
    payload: CreateOccurrencePayload
  ) {
    const { occurrence } = await api.occurrences.update(id, payload);
    setOccurrences((prev) =>
      prev
        .map((item) => (item.id === id ? occurrence : item))
        .sort((a, b) => {
          if (a.occurrenceDate !== b.occurrenceDate) {
            return b.occurrenceDate.localeCompare(a.occurrenceDate);
          }
          return b.registeredAt.localeCompare(a.registeredAt);
        })
    );
  }

  async function handleDeleteOccurrence(id: number) {
    await api.occurrences.delete(id);
    setOccurrences((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleUpdateProfile(payload: UpdateProfilePayload) {
    const { collaborator: updated } = await api.auth.updateProfile(payload);
    setCollaborator(updated);
  }

  async function handleLogout() {
    await api.auth.logout();
    setCollaborator(null);
  }

  if (checkingAuth) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 text-slate-500">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#0f4c81]" />
          <span className="text-sm font-medium">Carregando...</span>
        </div>
      </div>
    );
  }

  if (!collaborator) {
    return <AuthView onAuthenticated={setCollaborator} />;
  }

  return (
    <DashboardView
      collaborator={collaborator}
      occurrences={occurrences}
      loadingOccurrences={loadingOccurrences}
      onCreateOccurrence={handleCreateOccurrence}
      onUpdateOccurrence={handleUpdateOccurrence}
      onDeleteOccurrence={handleDeleteOccurrence}
      onUpdateProfile={handleUpdateProfile}
      onLogout={handleLogout}
    />
  );
}

export default App;

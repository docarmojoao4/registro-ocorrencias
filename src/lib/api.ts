import type {
  Collaborator,
  CreateOccurrencePayload,
  LoginPayload,
  Occurrence,
  RegisterPayload,
  UpdateProfilePayload,
} from '../../shared/types.ts';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || 'Erro ao comunicar com o servidor.', response.status);
  }
  return data as T;
}

export const api = {
  auth: {
    me: () => request<{ collaborator: Collaborator }>('/api/auth/me'),
    login: (payload: LoginPayload) =>
      request<{ collaborator: Collaborator }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    register: (payload: RegisterPayload) =>
      request<{ collaborator: Collaborator }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    logout: () =>
      request<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
      }),
    updateProfile: (payload: UpdateProfilePayload) =>
      request<{ collaborator: Collaborator }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },
  occurrences: {
    list: () => request<{ occurrences: Occurrence[] }>('/api/occurrences'),
    create: (payload: CreateOccurrencePayload) =>
      request<{ occurrence: Occurrence }>('/api/occurrences', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: CreateOccurrencePayload) =>
      request<{ occurrence: Occurrence }>(`/api/occurrences/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      request<{ ok: boolean }>(`/api/occurrences/${id}`, {
        method: 'DELETE',
      }),
  },
};

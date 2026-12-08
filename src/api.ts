import { ApiError, type CheckResponse, type HistoryResponse, type MetaResponse, type TodayResponse } from './types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi Anda.', 'NETWORK_ERROR', 0);
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      body?.error?.message ?? 'Permintaan gagal diproses.',
      body?.error?.code ?? 'UNKNOWN_ERROR',
      response.status
    );
  }

  return body as T;
}

export const api = {
  meta: () => request<MetaResponse>('/api/meta'),

  today: (employeeId: string) =>
    request<TodayResponse>(`/api/attendance/today?employeeId=${encodeURIComponent(employeeId)}`),

  history: (params: { from: string; to: string; site: string }) =>
    request<HistoryResponse>(
      `/api/attendance?${new URLSearchParams({
        from: params.from,
        to: params.to,
        site: params.site,
      }).toString()}`
    ),

  checkIn: (employeeId: string) =>
    request<CheckResponse>('/api/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify({ employeeId }),
    }),

  checkOut: (employeeId: string) =>
    request<CheckResponse>('/api/attendance/check-out', {
      method: 'POST',
      body: JSON.stringify({ employeeId }),
    }),
};
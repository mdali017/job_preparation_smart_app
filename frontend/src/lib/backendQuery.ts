import { createClient } from '@/lib/supabase/client';

export interface QueryError {
  status: number;
  data: string;
}

export type QueryResult<T> = { data: T } | { error: QueryError };

/** Text an editor can act on, from whatever an RTK Query call rejected with. */
export function errorText(error: unknown, fallback = 'কাজটি করা যায়নি। আবার চেষ্টা করুন।'): string {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const { data } = error as { data: unknown };
    if (typeof data === 'string' && data) return data;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Reads the backend's `{ error: { message, details } }` answer; the first field error wins. */
export function readBackendError(body: unknown): string {
  const error = (body as { error?: { message?: unknown; details?: unknown } } | null)?.error;
  const fieldErrors = Object.values(
    typeof error?.details === 'object' && error.details !== null ? error.details : {}
  ).flat();
  const detail = fieldErrors.find((d): d is string => typeof d === 'string');
  if (detail) return detail;
  return typeof error?.message === 'string' ? error.message : 'সার্ভারে সমস্যা হয়েছে।';
}

const BACKEND_OFF: { error: QueryError } = {
  error: {
    status: 503,
    data:
      process.env.NODE_ENV === 'development'
        ? 'ব্যাকএন্ড সার্ভার চালু নেই। backend ফোল্ডারে "npm run dev" চালিয়ে আবার চেষ্টা করুন।'
        : 'সার্ভার থেকে সাড়া আসছে না। এক মিনিট পর আবার চেষ্টা করুন।',
  },
};

/** Calls the backend API as the signed-in user, in the shape RTK Query's `queryFn` expects. */
export async function backendQuery<T>(
  path: string,
  init: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown } = {}
): Promise<QueryResult<T>> {
  const {
    data: { session },
  } = await createClient().auth.getSession();
  if (!session) return { error: { status: 401, data: 'অনুগ্রহ করে লগইন করুন।' } };

  let response: Response;
  try {
    // Same origin: next.config.ts forwards it, so phones need not reach the backend port.
    response = await fetch(`/api/v1${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
  } catch {
    return BACKEND_OFF;
  }

  const body: unknown = await response.json().catch(() => null);
  // The backend always answers in JSON; plain text means the forwarding itself failed.
  if (body === null && response.status >= 500) return BACKEND_OFF;
  return response.ok
    ? { data: body as T }
    : { error: { status: response.status, data: readBackendError(body) } };
}

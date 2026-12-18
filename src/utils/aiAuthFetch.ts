import { auth } from '../firebase/config';

export interface AiRequestResult<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  requiresAuth?: boolean;
}

/**
 * Performs an authenticated POST request to PRAXIS /api/ai/* routes,
 * attaching a fresh Firebase ID token when the user is signed in.
 */
export async function postAuthenticatedAi<T = any>(
  url: string,
  payload: unknown
): Promise<AiRequestResult<T>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      ok: false,
      status: 401,
      data: null,
      requiresAuth: true,
      error: 'Sign in with Google to use AI features. All local tracking works without sign-in.',
    };
  }

  try {
    const token = await currentUser.getIdToken();
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => null)) as T | null;

    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        data,
        requiresAuth: true,
        error:
          (data as any)?.error ||
          'Session expired. Please sign in with Google again to use AI features.',
      };
    }

    if (res.status === 429) {
      return {
        ok: false,
        status: 429,
        data,
        error:
          (data as any)?.error ||
          'Too many AI requests in a short period. Please wait a moment and try again.',
      };
    }

    if (!res.ok || !data) {
      return {
        ok: false,
        status: res.status,
        data,
        error:
          (data as any)?.error ||
          'AI service is temporarily unavailable. Please try again later.',
      };
    }

    return {
      ok: true,
      status: res.status,
      data,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: 'Network error reaching AI service. Please check your connection and try again.',
    };
  }
}

import { authHeaders } from '@/lib/client-auth'

/** Call an admin endpoint. Rejects with a readable message on any failure. */
export async function adminApi<T = object>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  body?: unknown,
): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: await authHeaders(),
      cache: 'no-store',
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  } catch {
    throw new Error('Network error. Please check your connection and try again.')
  }
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string }
  if (!res.ok || !data.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data
}

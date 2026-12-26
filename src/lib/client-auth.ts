// Helper for calling the app's API routes. The credential is the httpOnly
// `shri_session` cookie, which fetch() sends by itself on same-origin requests.

import { getSession } from './auth'

export async function authHeaders(): Promise<Record<string, string>> {
  return { 'Content-Type': 'application/json' }
}

/** Whether this browser shows a signed-in account (the server decides access). */
export function isSignedIn(): boolean {
  return getSession() !== null
}

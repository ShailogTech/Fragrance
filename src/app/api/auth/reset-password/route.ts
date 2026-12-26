import { NextResponse } from 'next/server'
import { passwordPolicyError, type UserDoc } from '@/lib/auth-core'
import { getDb } from '@/lib/mongodb'
import { resetPassword } from '@/lib/password-reset'
import { AuthError, assertSameOrigin, authErrorResponse, clearSessionCookie, clientAddress, createLimiter, readJsonObject, resetSignInLimit } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const perAddress = createLimiter('reset-password:address', 20, 60 * 60 * 1000)

// POST /api/auth/reset-password  body = { token, password }
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
    const { token, password } = await readJsonObject(req)
    if (typeof password !== 'string') throw new AuthError(400, 'Enter a new password.')
    const policyError = passwordPolicyError(password)
    if (policyError) throw new AuthError(400, policyError)
    if (!perAddress.take(clientAddress(req))) {
      throw new AuthError(429, 'Too many attempts. Please try again in an hour.')
    }
    const users = (await getDb()).collection<UserDoc>('users')
    const email = typeof token === 'string' && /^[0-9a-f]{64}$/.test(token) ? await resetPassword(users, token, password) : null
    if (!email) {
      throw new AuthError(400, 'This link has expired or was already used. Please ask for a new one.')
    }
    resetSignInLimit(email)
    return clearSessionCookie(NextResponse.json({ ok: true }))
  } catch (e) {
    return authErrorResponse(e)
  }
}

import { after, NextResponse } from 'next/server'
import type { UserDoc } from '@/lib/auth-core'
import { isEmailConfigured, sendPasswordReset } from '@/lib/mailer'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { createResetToken } from '@/lib/password-reset'
import { AuthError, assertSameOrigin, authErrorResponse, clientAddress, createLimiter, isValidEmail, readJsonObject } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

const HOUR = 60 * 60 * 1000
const perAddress = createLimiter('forgot-password:address', 10, HOUR)
const perEmail = createLimiter('forgot-password:email', 3, HOUR)

// POST /api/auth/forgot-password  body = { email }
// The answer is the same whether or not the address has an account, and the
// lookup runs after the response, so its timing reveals nothing either.
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
    const body = await readJsonObject(req)
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!isValidEmail(email)) throw new AuthError(400, 'Enter a valid email address.')
    if (!isMongoConfigured || !(await isEmailConfigured())) {
      throw new AuthError(503, 'We cannot send reset emails at the moment. Please contact us on WhatsApp or by phone.')
    }
    if (!perAddress.take(clientAddress(req))) {
      throw new AuthError(429, 'Too many requests. Please try again in an hour.')
    }
    if (perEmail.take(email)) {
      after(async () => {
        try {
          const reset = await createResetToken((await getDb()).collection<UserDoc>('users'), email)
          if (reset) await sendPasswordReset(email, reset.name, reset.token)
        } catch (e) {
          console.error('[auth] password reset email failed:', (e as Error).message)
        }
      })
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    return authErrorResponse(e)
  }
}

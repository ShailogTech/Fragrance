import { ObjectId } from 'mongodb'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/mongodb'
import { hashPassword, newTokenVersion, passwordPolicyError, type UserDoc } from '@/lib/auth-core'
import {
  authErrorResponse,
  clearSessionCookie,
  confirmPassword,
  readJsonObject,
  requireUserStrict,
} from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// POST /api/auth/change-password  body = { currentPassword, newPassword }
export async function POST(req: Request) {
  try {
    const user = await requireUserStrict(req)
    const { currentPassword, newPassword } = await readJsonObject(req)
    if (typeof newPassword !== 'string' || !newPassword) {
      return NextResponse.json({ ok: false, error: 'Please fill in all password fields.' }, { status: 400 })
    }
    const policyError = passwordPolicyError(newPassword)
    if (policyError) {
      return NextResponse.json({ ok: false, error: policyError }, { status: 400 })
    }

    const users = (await getDb()).collection<UserDoc>('users')
    const doc = await users.findOne({ _id: new ObjectId(user.uid) })
    if (!doc) {
      return NextResponse.json({ ok: false, error: 'Account not found.' }, { status: 404 })
    }
    await confirmPassword(doc, currentPassword)
    // A new token version ends every session of this account, on every
    // device, including the one making this request.
    await users.updateOne(
      { _id: doc._id },
      { $set: { passwordHash: await hashPassword(newPassword), tokenVersion: newTokenVersion() }, $unset: { passwordReset: '' } },
    )
    return clearSessionCookie(NextResponse.json({ ok: true }))
  } catch (e) {
    return authErrorResponse(e)
  }
}

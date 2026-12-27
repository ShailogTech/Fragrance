// Self-service password reset (server-only).
//
// The token is random, works once and only for a short time. The database
// holds its hash, so reading the database does not give anyone a usable link.

import { createHash, randomBytes } from 'node:crypto'
import type { Collection } from 'mongodb'
import { ADMIN_EMAILS, hashPassword, isAdminEmail, newTokenVersion, type UserDoc } from './auth-core'

export const RESET_TTL_MINUTES = 30

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/**
 * Create a token for this address, replacing an earlier one. Null when there is
 * no such customer. The administrator is excluded: that password is reset on
 * the server with scripts/seed-admin.mjs, so a mailbox alone cannot open the
 * admin panel.
 */
export async function createResetToken(users: Collection<UserDoc>, email: string): Promise<{ token: string; name: string } | null> {
  const user = await users.findOne({ email }, { projection: { email: 1, name: 1, role: 1 } })
  if (!user || user.role === 'admin' || isAdminEmail(user.email)) return null
  const token = randomBytes(32).toString('hex')
  // The address may have changed since it was read: the link must not go to the old one.
  const { matchedCount } = await users.updateOne(
    { _id: user._id, email, role: { $ne: 'admin' } },
    { $set: { passwordReset: { hash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60_000) } } },
  )
  return matchedCount === 1 ? { token, name: user.name } : null
}

/**
 * Set a new password. One conditional update both checks and spends the token,
 * so two requests with the same link cannot both succeed. The new token version
 * signs out every device. Returns the account's address, or null when refused.
 */
export async function resetPassword(users: Collection<UserDoc>, token: string, password: string): Promise<string | null> {
  const valid = {
    'passwordReset.hash': hashToken(token),
    'passwordReset.expiresAt': { $gt: new Date() },
    role: { $ne: 'admin' as const },
    email: { $nin: [...ADMIN_EMAILS] },
  }
  if (!(await users.findOne(valid, { projection: { _id: 1 } }))) return null
  const user = await users.findOneAndUpdate(valid, {
    $set: { passwordHash: await hashPassword(password), tokenVersion: newTokenVersion() },
    $unset: { passwordReset: '' },
  })
  return user?.email ?? null
}

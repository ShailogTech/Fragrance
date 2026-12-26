import { NextResponse } from 'next/server'
import { ADMIN_EMAILS, type UserDoc } from '@/lib/auth-core'
import { getDb, isMongoConfigured } from '@/lib/mongodb'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

function notConfigured() {
  return NextResponse.json(
    { ok: false, error: 'MONGODB_URI not set on the server.' },
    { status: 503 },
  )
}

// GET /api/admin/customers → list all registered customers (admin only)
export async function GET(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }
  if (!isMongoConfigured) return notConfigured()

  try {
    const db = await getDb()
    const docs = await db
      .collection<UserDoc>('users')
      .find(
        { role: { $ne: 'admin' } },
        // Allow-list: account secrets added later can't leak by default.
        { projection: { name: 1, email: 1, phone: 1, role: 1, addresses: 1, createdAt: 1 } },
      )
      .sort({ createdAt: -1 })
      .limit(1000)
      .toArray()

    const customers = docs
      .filter((doc) => !ADMIN_EMAILS.has(String(doc.email || '').toLowerCase()))
      .map((doc) => ({
        id: String(doc._id),
        name: doc.name || '',
        email: doc.email || '',
        phone: doc.phone || '',
        role: doc.role || 'customer',
        addressCount: Array.isArray(doc.addresses) ? doc.addresses.length : 0,
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date(0).toISOString(),
      }))

    return NextResponse.json({ ok: true, customers })
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/customers GET')
  }
}

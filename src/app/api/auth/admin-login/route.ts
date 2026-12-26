import { passwordSignIn } from '@/lib/server-auth'

export const dynamic = 'force-dynamic'

// POST /api/auth/admin-login  body = { email, password }
export async function POST(req: Request) {
  return passwordSignIn(req, { adminOnly: true })
}

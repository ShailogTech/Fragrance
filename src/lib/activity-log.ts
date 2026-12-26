// Server-only helper for the admin "Recent Activity" feed.
//
// Admin and storefront actions append a tiny audit entry to the
// `activity_log` collection. Logging is best-effort: a failure here must
// never block or fail the action that triggered it.

import { getDb, isMongoConfigured } from './mongodb'

export type ActivityType = 'order' | 'product' | 'inventory' | 'review' | 'status' | 'customer'

export type ActivityTarget = 'orders' | 'products' | 'inventory' | 'reviews' | 'customers'

export interface ActivityLogDoc {
  type: ActivityType
  label: string
  detail?: string
  target: ActivityTarget
  /** Stable key used to avoid duplicating derived events (e.g. `order:ORD-123`). */
  ref?: string
  createdAt: Date
}

export async function recordActivity(entry: Omit<ActivityLogDoc, 'createdAt'>): Promise<void> {
  if (!isMongoConfigured) return
  try {
    const db = await getDb()
    await db.collection<ActivityLogDoc>('activity_log').insertOne({ ...entry, createdAt: new Date() })
  } catch (e) {
    console.warn('[activity] failed to record event:', (e as Error).message)
  }
}

let indexReady = false

/** Newest events first, ready for the admin dashboard. */
export async function listRecentActivity(limit: number) {
  const col = (await getDb()).collection<ActivityLogDoc>('activity_log')
  if (!indexReady) {
    await col.createIndex({ createdAt: -1 })
    indexReady = true
  }
  const docs = await col.find().sort({ createdAt: -1 }).limit(limit).toArray()
  return docs.map(({ _id, type, label, detail, target, createdAt }) => ({
    id: String(_id),
    type,
    label,
    detail,
    target,
    createdAt: new Date(createdAt).toISOString(),
  }))
}

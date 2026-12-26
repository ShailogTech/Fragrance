// Server-only hero manager persistence (MongoDB `settings` collection, `_id: 'hero'`).
//
// The single document stores both the editable draft and the published live
// configuration. Public reads only ever return `published`; admin routes are
// protected by requireAdmin. Uploaded media lives under public/uploads/hero and
// is reference-cleaned whenever the draft or published config is saved.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { getDb, isMongoConfigured } from './mongodb'
import {
  HERO_SCHEMA_VERSION,
  HERO_UPLOAD_DIR_URL,
  cloneHeroConfig,
  createDefaultHeroConfig,
  heroConfigsEqual,
  isSafeHeroUploadFileName,
  toPublicHeroConfig,
  validateHeroConfig,
  type HeroAdminRecord,
  type HeroConfig,
} from './hero-shared'

interface HeroDoc {
  _id: 'hero'
  schemaVersion?: number
  draft?: HeroConfig
  published?: HeroConfig
  createdAt?: Date
  updatedAt?: Date
  publishedAt?: Date | null
  updatedBy?: string | null
  publishedBy?: string | null
}

export class HeroValidationError extends Error {
  errors: string[]

  constructor(errors: string[]) {
    super(errors[0] || 'Invalid hero configuration.')
    this.name = 'HeroValidationError'
    this.errors = errors.length > 0 ? errors : ['Invalid hero configuration.']
  }
}

const COLLECTION = 'settings'
const DOC_ID = 'hero' as const

function settingsCollection() {
  return getDb().then((db) => db.collection<HeroDoc>(COLLECTION))
}

function toIso(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString()
  if (typeof value === 'string') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  return null
}

function normalizeStoredConfig(raw: unknown, fallback: HeroConfig): HeroConfig {
  const result = validateHeroConfig(raw, 'draft')
  return result.ok ? result.config : cloneHeroConfig(fallback)
}

function toAdminRecord(doc: HeroDoc): HeroAdminRecord {
  const defaults = createDefaultHeroConfig()
  const published = normalizeStoredConfig(doc.published, defaults)
  const draft = normalizeStoredConfig(doc.draft, published)
  return {
    draft,
    published,
    hasUnpublishedChanges: !heroConfigsEqual(draft, published),
    updatedAt: toIso(doc.updatedAt),
    publishedAt: toIso(doc.publishedAt),
    updatedBy: typeof doc.updatedBy === 'string' ? doc.updatedBy : null,
    publishedBy: typeof doc.publishedBy === 'string' ? doc.publishedBy : null,
  }
}

async function ensureHeroDoc(): Promise<HeroDoc> {
  const col = await settingsCollection()
  const defaults = createDefaultHeroConfig()
  const now = new Date()
  try {
    await col.updateOne(
      { _id: DOC_ID },
      {
        $setOnInsert: {
          schemaVersion: HERO_SCHEMA_VERSION,
          draft: defaults,
          published: defaults,
          createdAt: now,
          updatedAt: now,
          publishedAt: now,
          updatedBy: null,
          publishedBy: null,
        },
      },
      { upsert: true },
    )
  } catch (error) {
    // Concurrent first-time upserts can race on the unique _id. If the document
    // now exists, continue with it; otherwise surface the original error.
    const existing = await col.findOne({ _id: DOC_ID })
    if (!existing) throw error
  }
  const doc = await col.findOne({ _id: DOC_ID })
  if (!doc) throw new Error('Hero settings document could not be created.')
  return doc
}

/** Load the admin view (draft + published). Seeds the single hero doc on first use. */
export async function getHeroAdminRecord(): Promise<HeroAdminRecord> {
  return toAdminRecord(await ensureHeroDoc())
}

/**
 * Published hero for the storefront. Missing documents return the built-in
 * defaults; a corrupt document safely falls back to defaults instead of
 * serving unsafe/unusable content.
 */
export async function getPublishedHero(): Promise<HeroConfig> {
  if (!isMongoConfigured) return createDefaultHeroConfig()
  const col = await settingsCollection()
  const doc = await col.findOne({ _id: DOC_ID })
  if (!doc) return createDefaultHeroConfig()
  const result = validateHeroConfig(doc.published, 'draft')
  if (!result.ok || result.config.slides.length === 0) {
    console.error('[hero] Stored published hero is invalid; serving defaults.')
    return createDefaultHeroConfig()
  }
  // The homepage needs at least one enabled slide; a published config saved by
  // this app always has one. Keep the fallback defensive for manual DB edits.
  if (!result.config.slides.some((slide) => slide.enabled)) {
    console.error('[hero] Stored published hero has no enabled slides; serving defaults.')
    return createDefaultHeroConfig()
  }
  // Disabled slides stay in the admin record only; the public API and homepage
  // payload never contain disabled slide copy.
  return toPublicHeroConfig(result.config)
}

/** Like getPublishedHero, but never throws (server render safe fallback). */
export async function getPublishedHeroSafe(): Promise<HeroConfig | null> {
  try {
    return await getPublishedHero()
  } catch (error) {
    console.error('[hero] Could not load published hero:', error)
    return null
  }
}

/** Save the draft only. Published/live content is untouched. */
export async function saveHeroDraft(input: unknown, actor: string): Promise<HeroAdminRecord> {
  const validation = validateHeroConfig(input, 'draft')
  if (!validation.ok) throw new HeroValidationError(validation.errors)

  await ensureHeroDoc()
  const col = await settingsCollection()
  await col.updateOne(
    { _id: DOC_ID },
    {
      $set: {
        schemaVersion: HERO_SCHEMA_VERSION,
        draft: validation.config,
        updatedAt: new Date(),
        updatedBy: actor,
      },
    },
  )
  const record = await getHeroAdminRecord()
  await cleanupUnusedHeroUploads([record.draft, record.published])
  return record
}

/** Publish the supplied configuration to the live storefront. */
export async function publishHero(input: unknown, actor: string): Promise<HeroAdminRecord> {
  const validation = validateHeroConfig(input, 'publish')
  if (!validation.ok) throw new HeroValidationError(validation.errors)

  await ensureHeroDoc()
  const col = await settingsCollection()
  const now = new Date()
  await col.updateOne(
    { _id: DOC_ID },
    {
      $set: {
        schemaVersion: HERO_SCHEMA_VERSION,
        draft: validation.config,
        published: validation.config,
        updatedAt: now,
        publishedAt: now,
        updatedBy: actor,
        publishedBy: actor,
      },
    },
  )
  const record = await getHeroAdminRecord()
  await cleanupUnusedHeroUploads([record.draft, record.published])
  return record
}

export function getHeroUploadDir(): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'uploads', 'hero')
}

/**
 * Best-effort cleanup of uploaded media no longer referenced by either the
 * draft or the published hero. Only files in the dedicated upload directory
 * are considered, and only safe server-style file names are deleted.
 */
export async function cleanupUnusedHeroUploads(configs: HeroConfig[]): Promise<void> {
  const dir = getHeroUploadDir()
  try {
    const entries = await fs.readdir(/* turbopackIgnore: true */ dir, { withFileTypes: true })
    if (entries.length === 0) return
    const referenced = new Set<string>()
    const serialized = JSON.stringify(configs)
    const prefix = `${HERO_UPLOAD_DIR_URL}/`
    let index = serialized.indexOf(prefix)
    while (index !== -1) {
      const rest = serialized.slice(index + prefix.length)
      const match = rest.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)/)
      if (match) referenced.add(match[1])
      index = serialized.indexOf(prefix, index + prefix.length)
    }
    await Promise.all(
      entries.map(async (entry) => {
        if (!entry.isFile()) return
        const name = entry.name
        if (name === '.gitkeep' || referenced.has(name) || !isSafeHeroUploadFileName(name)) return
        try {
          await fs.unlink(path.join(/* turbopackIgnore: true */ dir, name))
        } catch {
          /* best-effort cleanup */
        }
      }),
    )
  } catch {
    /* upload directory may not exist yet */
  }
}

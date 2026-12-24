// Client-side helpers for the admin Hero Section Manager.
// Kept free of React so uploads and formatting stay easy to reuse/test.

import { getToken } from '@/lib/client-auth'
import {
  HERO_MAX_IMAGE_BYTES,
  HERO_MAX_VIDEO_BYTES,
  type HeroAdminRecord,
} from '@/lib/hero-shared'

export type DeviceMode = 'desktop' | 'tablet' | 'mobile'
export type UploadKind = 'image' | 'video'
export type BackgroundTarget = 'desktop' | 'mobile'

export interface HeroMediaResult {
  url: string
  kind: UploadKind
  format: string
  size: number
  width?: number
  height?: number
}

export interface HeroApiResponse {
  ok?: boolean
  hero?: HeroAdminRecord
  error?: string
  errors?: string[]
}

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif'
export const VIDEO_ACCEPT = 'video/mp4,video/webm'

const IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif'])
const VIDEO_MIMES = new Set(['video/mp4', 'video/webm'])
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|avif)$/i
const VIDEO_EXT_RE = /\.(mp4|webm)$/i

/** Pre-flight validation so users get an instant, clear message before uploading. */
export function validateClientFile(file: File, kind: UploadKind): string | null {
  if (!file || file.size <= 0) return 'The selected file is empty.'
  const limit = kind === 'image' ? HERO_MAX_IMAGE_BYTES : HERO_MAX_VIDEO_BYTES
  if (file.size > limit) {
    return kind === 'image'
      ? 'Image is too large. Please choose an image up to 10 MB.'
      : 'Video is too large. Please choose a video up to 30 MB.'
  }
  const mime = (file.type || '').toLowerCase()
  const name = file.name || ''
  if (kind === 'image') {
    if (mime && !IMAGE_MIMES.has(mime)) {
      return 'Unsupported image type. Please upload a JPG, PNG, WebP, or AVIF image.'
    }
    if (!mime && !IMAGE_EXT_RE.test(name)) {
      return 'Unsupported image type. Please upload a JPG, PNG, WebP, or AVIF image.'
    }
    return null
  }
  if (mime && !VIDEO_MIMES.has(mime)) {
    return 'Unsupported video type. Please upload an MP4 or WebM video.'
  }
  if (!mime && !VIDEO_EXT_RE.test(name)) {
    return 'Unsupported video type. Please upload an MP4 or WebM video.'
  }
  return null
}

/**
 * Multipart upload with real progress events. Uses XMLHttpRequest because
 * fetch() does not expose upload progress. The httpOnly session cookie is sent
 * automatically; the legacy localStorage token is attached when present.
 */
export function uploadHeroMedia(
  file: File,
  kind: UploadKind,
  onProgress: (percent: number) => void,
): Promise<HeroMediaResult> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', file)
    form.append('kind', kind)

    const token = getToken()
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/admin/hero/media')
    xhr.withCredentials = true
    xhr.responseType = 'json'
    xhr.timeout = 180000
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100))))
      }
    }
    xhr.onload = () => {
      const body = (xhr.response || null) as
        | { ok?: boolean; error?: string; media?: HeroMediaResult }
        | null
      if (xhr.status >= 200 && xhr.status < 300 && body?.ok && body.media) {
        onProgress(100)
        resolve(body.media)
        return
      }
      reject(new Error(body?.error || `Upload failed (HTTP ${xhr.status}). Please try again.`))
    }
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'))
    xhr.ontimeout = () =>
      reject(new Error('Upload timed out. Please try a smaller file or a faster connection.'))
    xhr.onabort = () => reject(new Error('Upload was cancelled.'))
    xhr.send(form)
  })
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function fileNameFromUrl(url: string): string {
  if (!url) return ''
  const name = url.split('/').pop() || url
  return name.length > 48 ? `${name.slice(0, 24)}…${name.slice(-18)}` : name
}

export function baseNameFromFile(name: string): string {
  const base = (name || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim()
  return (base || 'Hero image').slice(0, 120)
}

export function formatSeconds(ms: number): string {
  return String(Number((ms / 1000).toFixed(2)))
}

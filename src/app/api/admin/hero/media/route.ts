import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { NextResponse } from 'next/server'
import sharp from 'sharp'
import { getHeroUploadDir } from '@/lib/hero'
import {
  HERO_MAX_IMAGE_BYTES,
  HERO_MAX_VIDEO_BYTES,
  HERO_UPLOAD_DIR_URL,
  isSafeHeroUploadFileName,
} from '@/lib/hero-shared'
import { authErrorResponse, requireAdmin, serverErrorResponse } from '@/lib/server-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Leave room for multipart boundaries and the small `kind` field.
const MAX_REQUEST_BYTES = HERO_MAX_VIDEO_BYTES + 2 * 1024 * 1024

type UploadKind = 'image' | 'video'

interface DetectedImage {
  ext: 'jpg' | 'png' | 'webp' | 'avif'
  format: string
  width: number
  height: number
}

interface DetectedVideo {
  ext: 'mp4' | 'webm'
  format: string
}

async function detectImage(buffer: Buffer): Promise<DetectedImage | null> {
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>
  try {
    meta = await sharp(buffer, {
      limitInputPixels: 60_000_000,
      animated: false,
      failOn: 'error',
    }).metadata()
  } catch {
    return null
  }

  let ext: DetectedImage['ext'] | null = null
  if (meta.format === 'jpeg') ext = 'jpg'
  else if (meta.format === 'png') ext = 'png'
  else if (meta.format === 'webp') ext = 'webp'
  else if (meta.format === 'heif') {
    const compression = (meta as { compression?: string }).compression
    const brand = buffer.length >= 16 ? buffer.subarray(4, 16).toString('latin1') : ''
    if (brand.startsWith('ftyp') && /avi[fs]|avif|avis/.test(brand) && (!compression || compression === 'av1')) {
      ext = 'avif'
    }
  }
  if (!ext) return null
  if (!meta.width || !meta.height) return null
  if (meta.width > 12000 || meta.height > 12000) return null
  return { ext, format: ext, width: meta.width, height: meta.height }
}

function detectVideo(buffer: Buffer): DetectedVideo | null {
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('latin1') === 'ftyp') {
    // AVIF/HEIC photos and audio files share this container; browsers can't
    // play them as a background video.
    if (/^(avif|avis|hei[cfsvx]|mif1|msf1|M4A |M4B )$/.test(buffer.subarray(8, 12).toString('latin1'))) return null
    return { ext: 'mp4', format: 'mp4' }
  }
  // EBML header used by WebM/Matroska.
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return { ext: 'webm', format: 'webm' }
  }
  return null
}

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status })
}

// POST /api/admin/hero/media  (multipart/form-data: file, kind=image|video)
// Admin-only upload of original-quality media into public/uploads/hero.
export async function POST(req: Request) {
  try {
    await requireAdmin(req)
  } catch (e) {
    return authErrorResponse(e)
  }

  const contentLength = Number(req.headers.get('content-length') || 0)
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return fail('Upload is too large. Images may be up to 10 MB and videos up to 30 MB.', 413)
  }

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return fail('Upload could not be read. Please try again.', 400)
  }

  const rawKind = form.get('kind')
  const kind: UploadKind | null =
    rawKind === null || rawKind === 'image' ? 'image' : rawKind === 'video' ? 'video' : null
  if (!kind) return fail('kind must be "image" or "video".', 400)

  const fileEntry = form.get('file')
  if (!fileEntry || typeof fileEntry === 'string') {
    return fail('Choose a file to upload.', 400)
  }
  const file = fileEntry as File
  if (typeof file.arrayBuffer !== 'function') {
    return fail('Choose a file to upload.', 400)
  }

  const sizeLimit = kind === 'image' ? HERO_MAX_IMAGE_BYTES : HERO_MAX_VIDEO_BYTES
  if (file.size <= 0) return fail('The selected file is empty.', 400)
  if (file.size > sizeLimit) {
    return fail(
      kind === 'image'
        ? 'Image is too large. Please upload an image up to 10 MB.'
        : 'Video is too large. Please upload a video up to 30 MB.',
      413,
    )
  }

  let buffer: Buffer
  try {
    buffer = Buffer.from(await file.arrayBuffer())
  } catch {
    return fail('The selected file could not be read. Please try again.', 400)
  }
  if (buffer.length > sizeLimit) {
    return fail(
      kind === 'image'
        ? 'Image is too large. Please upload an image up to 10 MB.'
        : 'Video is too large. Please upload a video up to 30 MB.',
      413,
    )
  }

  let ext: string
  let width: number | undefined
  let height: number | undefined
  let format: string

  if (kind === 'image') {
    const detected = await detectImage(buffer)
    if (!detected) {
      return fail('Unsupported or corrupt image. Upload a JPG, PNG, WebP, or AVIF image.', 400)
    }
    ext = detected.ext
    width = detected.width
    height = detected.height
    format = detected.format
  } else {
    const detected = detectVideo(buffer)
    if (!detected) {
      return fail('Unsupported or corrupt video. Upload an MP4 or WebM video.', 400)
    }
    ext = detected.ext
    format = detected.format
  }

  try {
    const dir = getHeroUploadDir()
    await fs.mkdir(/* turbopackIgnore: true */ dir, { recursive: true })
    const filename = `${Date.now().toString(36)}-${randomUUID()}.${ext}`
    if (!isSafeHeroUploadFileName(filename)) {
      return fail('Could not create a safe file name.', 500)
    }
    const target = path.join(/* turbopackIgnore: true */ dir, filename)
    if (path.dirname(target) !== dir) {
      return fail('Could not create a safe file name.', 500)
    }
    await fs.writeFile(/* turbopackIgnore: true */ target, buffer, { flag: 'wx' })

    return NextResponse.json(
      {
        ok: true,
        media: {
          url: `${HERO_UPLOAD_DIR_URL}/${filename}`,
          kind,
          format,
          size: buffer.length,
          ...(width ? { width } : {}),
          ...(height ? { height } : {}),
        },
      },
      { status: 201 },
    )
  } catch (e) {
    return serverErrorResponse(e, 'api/admin/hero/media')
  }
}

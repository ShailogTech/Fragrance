import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { NextResponse } from 'next/server'
import { getHeroUploadDir } from '@/lib/hero'
import { isSafeHeroUploadFileName } from '@/lib/hero-shared'

// Runtime media endpoint for Hero Section Manager uploads.
//
// Files are written to public/uploads/hero after `next build`, and `next start`
// only serves public files that existed when the server started. Reading them
// through this route guarantees new uploads and replacements are available
// immediately in production without a rebuild or restart. Safe random file
// names plus strict extension allow-listing prevent path traversal.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
}

function notFound() {
  return new NextResponse('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/**
 * Parse a single `bytes=` range. Returns null for malformed or unsatisfiable
 * ranges; callers then ignore Range and serve the full file (allowed by RFC 9110).
 */
function parseByteRange(header: string, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return null
  const [, startRaw, endRaw] = match
  if (startRaw === '' && endRaw === '') return null

  let start: number
  let end: number
  if (startRaw === '') {
    const suffixLength = Number(endRaw)
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null
    start = Math.max(size - suffixLength, 0)
    end = size - 1
  } else {
    start = Number(startRaw)
    end = endRaw === '' ? size - 1 : Math.min(Number(endRaw), size - 1)
  }
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    start >= size ||
    start > end
  ) {
    return null
  }
  return { start, end }
}

async function serve(
  req: Request,
  params: Promise<{ filename: string }>,
  headOnly: boolean,
): Promise<NextResponse> {
  const { filename } = await params
  if (!isSafeHeroUploadFileName(filename)) return notFound()

  const ext = filename.slice(filename.lastIndexOf('.') + 1).toLowerCase()
  const contentType = CONTENT_TYPES[ext]
  if (!contentType) return notFound()

  const dir = getHeroUploadDir()
  const filePath = path.join(/* turbopackIgnore: true */ dir, filename)
  if (path.dirname(filePath) !== dir) return notFound()

  let size: number
  try {
    const stat = await fs.stat(/* turbopackIgnore: true */ filePath)
    if (!stat.isFile() || stat.size <= 0) return notFound()
    size = stat.size
  } catch {
    return notFound()
  }

  // Stream from disk: videos are up to 30 MB and players ask for many ranges.
  const body = (range?: { start: number; end: number }) =>
    headOnly ? null : (Readable.toWeb(createReadStream(/* turbopackIgnore: true */ filePath, range)) as ReadableStream)

  const baseHeaders = {
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
  }

  // Byte-range support keeps background video playback/looping reliable.
  const rangeHeader = req.headers.get('range')
  const range = rangeHeader ? parseByteRange(rangeHeader, size) : null
  if (range) {
    return new NextResponse(body(range), {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
        'Content-Length': String(range.end - range.start + 1),
      },
    })
  }

  return new NextResponse(body(), {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(size),
    },
  })
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  return serve(req, params, false)
}

export async function HEAD(
  req: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  return serve(req, params, true)
}

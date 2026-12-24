'use client'

import { Film, Image as ImageIcon, LayoutTemplate, Smartphone, Upload } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import {
  HERO_VIDEO_SRC,
  type HeroBackgroundMode,
  type HeroConfig,
  type HeroTextAlign,
  type HeroTextPosition,
} from '@/lib/hero-shared'
import { IMAGE_ACCEPT, VIDEO_ACCEPT, fileNameFromUrl } from './hero-client'
import { Field, SegmentedControl, UploadProgress, labelButtonClass } from './hero-ui'

const TEXT_ALIGN_OPTIONS: Array<{ value: HeroTextAlign; label: string }> = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

const TEXT_POSITION_OPTIONS: Array<{ value: HeroTextPosition; label: string }> = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

const BACKGROUND_MODE_OPTIONS: Array<{ value: HeroBackgroundMode; label: string }> = [
  { value: 'video', label: 'Video + poster' },
  { value: 'image', label: 'Image only' },
]

export function HeroLayoutCard({
  draft,
  onUpdate,
}: {
  draft: HeroConfig
  onUpdate: (patch: Partial<HeroConfig>) => void
}) {
  return (
    <Card className="border-[#E6DAC4] bg-white shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#5E121B]">
          <LayoutTemplate className="h-4 w-4 text-[#B88A3B]" />
          <span>Layout &amp; Visibility</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3 rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#3D0D14]">Show hero section</p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#7A5C38]">
                Turn off to hide the entire hero on the live homepage.
              </p>
            </div>
            <Switch
              checked={draft.visible}
              onCheckedChange={(checked) => onUpdate({ visible: checked })}
              aria-label="Show hero section on homepage"
            />
          </div>
          <div className="h-px bg-[#E6DAC4]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#3D0D14]">Show hero content</p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#7A5C38]">
                Heading, text and buttons. Background media stays visible when this is off.
              </p>
            </div>
            <Switch
              checked={draft.contentVisible}
              onCheckedChange={(checked) => onUpdate({ contentVisible: checked })}
              aria-label="Show hero heading, text and buttons"
            />
          </div>
        </div>

        <Field
          label="Text alignment"
          hint="How the heading, copy and buttons align inside their column."
        >
          <SegmentedControl<HeroTextAlign>
            value={draft.textAlign}
            options={TEXT_ALIGN_OPTIONS}
            onChange={(value) => onUpdate({ textAlign: value })}
            ariaLabel="Text alignment"
          />
        </Field>

        <Field
          label="Text position (desktop)"
          hint="Where the copy sits on desktop. On tablet and mobile the copy is always on top with media below."
        >
          <SegmentedControl<HeroTextPosition>
            value={draft.textPosition}
            options={TEXT_POSITION_OPTIONS}
            onChange={(value) => onUpdate({ textPosition: value })}
            ariaLabel="Text position on desktop"
          />
        </Field>
      </CardContent>
    </Card>
  )
}

export function HeroBackgroundCard({
  draft,
  uploads,
  onUpdate,
  onBackgroundImageUpload,
  onBackgroundVideoUpload,
}: {
  draft: HeroConfig
  uploads: Record<string, number>
  onUpdate: (patch: Partial<HeroConfig>) => void
  onBackgroundImageUpload: (file: File, target: 'desktop' | 'mobile') => void
  onBackgroundVideoUpload: (file: File) => void
}) {
  const desktopProgress = uploads['bg-desktop']
  const mobileProgress = uploads['bg-mobile']
  const videoProgress = uploads['bg-video']

  return (
    <Card className="border-[#E6DAC4] bg-white shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#5E121B]">
          <Film className="h-4 w-4 text-[#B88A3B]" />
          <span>Background Media</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field
          label="Background mode"
          hint="Video + poster plays the background film over the poster image. Image only shows the desktop or mobile hero image."
        >
          <SegmentedControl<HeroBackgroundMode>
            value={draft.backgroundMode}
            options={BACKGROUND_MODE_OPTIONS}
            onChange={(value) => onUpdate({ backgroundMode: value })}
            ariaLabel="Background mode"
          />
        </Field>

        {/* Desktop hero image */}
        <div className="space-y-2 rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#3D0D14]">
                <ImageIcon className="h-3.5 w-3.5 text-[#B88A3B]" /> Desktop hero image
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#7A5C38]" title={draft.backgroundPosterSrc}>
                {fileNameFromUrl(draft.backgroundPosterSrc) || 'No image selected'}
              </p>
            </div>
            <label className={labelButtonClass}>
              <Upload className="h-3.5 w-3.5" />
              {draft.backgroundPosterSrc ? 'Replace image' : 'Upload image'}
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) onBackgroundImageUpload(file, 'desktop')
                }}
              />
            </label>
          </div>
          <p className="text-[11px] leading-snug text-[#7A5C38]">
            Poster while the video loads, and the full background in Image mode. Original quality is
            preserved; the image is never stretched or cropped. Recommended 1920×1080 or larger.
          </p>
          {desktopProgress !== undefined && (
            <UploadProgress label="Uploading desktop hero image…" percent={desktopProgress} />
          )}
        </div>

        {/* Mobile hero image */}
        <div className="space-y-2 rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#3D0D14]">
                <Smartphone className="h-3.5 w-3.5 text-[#B88A3B]" /> Mobile hero image{' '}
                <span className="font-normal text-[#7A5C38]">(optional)</span>
              </p>
              <p
                className="mt-0.5 truncate text-[11px] text-[#7A5C38]"
                title={draft.backgroundPosterMobileSrc}
              >
                {draft.backgroundPosterMobileSrc
                  ? fileNameFromUrl(draft.backgroundPosterMobileSrc)
                  : 'Falls back to the desktop image on phones'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <label className={labelButtonClass}>
                <Upload className="h-3.5 w-3.5" />
                {draft.backgroundPosterMobileSrc ? 'Replace' : 'Upload'}
                <input
                  type="file"
                  accept={IMAGE_ACCEPT}
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (file) onBackgroundImageUpload(file, 'mobile')
                  }}
                />
              </label>
              {draft.backgroundPosterMobileSrc && (
                <button
                  type="button"
                  onClick={() => onUpdate({ backgroundPosterMobileSrc: '' })}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md border border-[#E6DAC4] bg-white px-2.5 text-[11px] font-semibold text-red-600 transition-colors hover:bg-red-50"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] leading-snug text-[#7A5C38]">
            Shown on phones instead of the desktop image. Use a portrait or square crop for best
            results.
          </p>
          {mobileProgress !== undefined && (
            <UploadProgress label="Uploading mobile hero image…" percent={mobileProgress} />
          )}
        </div>

        {/* Background video */}
        <div className="space-y-2 rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#3D0D14]">
                <Film className="h-3.5 w-3.5 text-[#B88A3B]" /> Background video
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#7A5C38]" title={draft.backgroundVideoSrc}>
                {draft.backgroundVideoSrc
                  ? fileNameFromUrl(draft.backgroundVideoSrc)
                  : 'No video selected'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className={labelButtonClass}>
                <Upload className="h-3.5 w-3.5" />
                {draft.backgroundVideoSrc ? 'Replace video' : 'Upload video'}
                <input
                  type="file"
                  accept={VIDEO_ACCEPT}
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (file) onBackgroundVideoUpload(file)
                  }}
                />
              </label>
              {draft.backgroundVideoSrc !== HERO_VIDEO_SRC && (
                <button
                  type="button"
                  onClick={() => onUpdate({ backgroundVideoSrc: HERO_VIDEO_SRC })}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md border border-[#E6DAC4] bg-white px-2.5 text-[11px] font-semibold text-[#5E121B] transition-colors hover:bg-[#FAF6EE]"
                >
                  Use default film
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] leading-snug text-[#7A5C38]">
            MP4 or WebM, up to 30 MB. The film is muted, loops automatically and is skipped for
            visitors who prefer reduced motion. Uploading a video switches the background mode to
            Video + poster.
          </p>
          {draft.backgroundMode !== 'video' && draft.backgroundVideoSrc && (
            <p className="rounded-lg border border-[#D4A853]/50 bg-[#FEF9E7] px-2.5 py-1.5 text-[11px] font-medium text-[#8A5A00]">
              Background mode is set to Image only — this video is saved but will not play until you
              choose Video + poster.
            </p>
          )}
          {videoProgress !== undefined && (
            <UploadProgress label="Uploading background video…" percent={videoProgress} />
          )}
        </div>
      </CardContent>
    </Card>
  )
}

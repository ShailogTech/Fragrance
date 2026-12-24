'use client'

import Image from 'next/image'
import { Copy, Image as ImageIcon, ImagePlus, Plus, X } from 'lucide-react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  HERO_MAX_DURATION_MS,
  HERO_MAX_HIGHLIGHTS,
  HERO_MAX_HIGHLIGHT_LENGTH,
  HERO_MAX_IMAGES_PER_SLIDE,
  HERO_MIN_DURATION_MS,
  type HeroSlide,
} from '@/lib/hero-shared'
import { IMAGE_ACCEPT, formatSeconds } from './hero-client'
import { SortableImageRow } from './HeroSortable'
import { Field, UploadProgress, labelButtonClass } from './hero-ui'

export function HeroSlideEditor({
  slide,
  slideIndex,
  uploads,
  highlightInput,
  onUpdate,
  onDuplicate,
  onHighlightInputChange,
  onAddHighlight,
  onRemoveHighlight,
  onAddImages,
  onImageAltChange,
  onImageMakePrimary,
  onImageRemove,
  onImageMobileFile,
  onImageRemoveMobile,
  onImageReorder,
}: {
  slide: HeroSlide
  slideIndex: number
  uploads: Record<string, number>
  highlightInput: string
  onUpdate: (patch: Partial<HeroSlide>) => void
  onDuplicate: () => void
  onHighlightInputChange: (value: string) => void
  onAddHighlight: () => void
  onRemoveHighlight: (value: string) => void
  onAddImages: (files: File[]) => void
  onImageAltChange: (imageId: string, alt: string) => void
  onImageMakePrimary: (imageId: string) => void
  onImageRemove: (imageId: string) => void
  onImageMobileFile: (imageId: string, file: File) => void
  onImageRemoveMobile: (imageId: string) => void
  onImageReorder: (activeId: string, overId: string) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const uploadKey = Object.keys(uploads).find((key) => key.startsWith(`slide-${slide.id}-new-`))
  const uploadPercent = uploadKey !== undefined ? uploads[uploadKey] : undefined
  const imagesFull = slide.images.length >= HERO_MAX_IMAGES_PER_SLIDE
  const canAddHighlight = slide.highlights.length < HERO_MAX_HIGHLIGHTS

  const handleImageDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    onImageReorder(String(active.id), String(over.id))
  }

  return (
    <Card className="border-[#E6DAC4] bg-white shadow-xs">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#5E121B]">
          <span>Edit Slide {slideIndex + 1}</span>
          {!slide.enabled && (
            <span className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-[#FAF8F6] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#7A5C38]">
              Disabled
            </span>
          )}
        </CardTitle>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDuplicate}
          className="h-8 gap-1.5 border-[#E6DAC4] bg-white text-xs text-[#5E121B] hover:bg-[#FAF6EE]"
        >
          <Copy className="h-3.5 w-3.5" />
          Duplicate slide
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {!slide.enabled && (
          <p className="rounded-xl border border-[#D4A853]/50 bg-[#FEF9E7] px-3 py-2 text-[11px] leading-snug font-medium text-[#8A5A00]">
            This slide is disabled. It stays saved in your draft but is excluded from the live
            homepage. You can still edit and preview it here — enable it from the slide list when
            you are ready to publish it.
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Badge / eyebrow" hint="Optional small pill shown above the heading.">
            <Input
              value={slide.badge}
              onChange={(event) => onUpdate({ badge: event.target.value })}
              maxLength={60}
              placeholder="e.g. Sacred Agarbathis · Since 2025"
              className="h-9 border-[#E6DAC4] text-sm"
            />
          </Field>
          <Field
            label="Slide duration (seconds)"
            hint={`${HERO_MIN_DURATION_MS / 1000}–${HERO_MAX_DURATION_MS / 1000} seconds. How long this slide stays on screen.`}
          >
            <Input
              type="number"
              min={HERO_MIN_DURATION_MS / 1000}
              max={HERO_MAX_DURATION_MS / 1000}
              step={1}
              value={formatSeconds(slide.durationMs)}
              onChange={(event) => {
                const seconds = Number(event.target.value)
                if (!Number.isFinite(seconds) || seconds <= 0) return
                onUpdate({ durationMs: Math.round(seconds * 1000) })
              }}
              aria-label="Slide duration in seconds"
              className="h-9 border-[#E6DAC4] text-sm"
            />
          </Field>
        </div>

        <Field label="Heading" required hint="Large serif title. Required before publishing.">
          <Input
            value={slide.headline}
            onChange={(event) => onUpdate({ headline: event.target.value })}
            maxLength={120}
            placeholder="Divine fragrance for every moment"
            className="h-10 border-[#E6DAC4] text-sm font-medium"
          />
        </Field>

        <Field
          label="Highlighted text"
          hint="Optional gold italic line displayed beneath the heading."
        >
          <Input
            value={slide.highlightedText}
            onChange={(event) => onUpdate({ highlightedText: event.target.value })}
            maxLength={80}
            placeholder="e.g. Temple-blessed · Charcoal-free"
            className="h-9 border-[#E6DAC4] text-sm"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Subtitle" hint="Short supporting line with the gold accent border.">
            <Textarea
              value={slide.subtitle}
              onChange={(event) => onUpdate({ subtitle: event.target.value })}
              maxLength={240}
              rows={3}
              placeholder="Handcrafted from temple-blessed flowers"
              className="min-h-[82px] border-[#E6DAC4] text-sm"
            />
          </Field>
          <Field label="Description" hint="Optional longer paragraph beneath the subtitle.">
            <Textarea
              value={slide.description}
              onChange={(event) => onUpdate({ description: event.target.value })}
              maxLength={500}
              rows={3}
              placeholder="Optional extra details about this promotion…"
              className="min-h-[82px] border-[#E6DAC4] text-sm"
            />
          </Field>
        </div>

        <Field
          label="Highlights"
          hint={`Small pills shown beside the buttons (hidden on phones). Up to ${HERO_MAX_HIGHLIGHTS}, each ${HERO_MAX_HIGHLIGHT_LENGTH} characters or fewer.`}
        >
          <div className="rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-2.5">
            {slide.highlights.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {slide.highlights.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D4A853]/50 bg-[#FEF9E7] py-1 pr-1 pl-2.5 text-[11px] font-semibold text-[#8A5A00]"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() => onRemoveHighlight(item)}
                      aria-label={`Remove highlight ${item}`}
                      className="rounded-full p-0.5 text-[#8A5A00] transition-colors hover:bg-[#F5C518]/40 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mb-2 text-[11px] text-[#7A5C38]">No highlights added yet.</p>
            )}
            <div className="flex gap-1.5">
              <Input
                value={highlightInput}
                onChange={(event) => onHighlightInputChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    onAddHighlight()
                  }
                }}
                maxLength={HERO_MAX_HIGHLIGHT_LENGTH}
                disabled={!canAddHighlight}
                placeholder={canAddHighlight ? 'Add a highlight, e.g. CHAMPA' : 'Highlight limit reached'}
                aria-label="New highlight text"
                className="h-8 border-[#E6DAC4] bg-white text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAddHighlight}
                disabled={!canAddHighlight || !highlightInput.trim()}
                className="h-8 shrink-0 gap-1 border-[#E6DAC4] bg-white px-2.5 text-xs text-[#5E121B] hover:bg-[#FAF6EE]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Primary button text" required>
            <Input
              value={slide.ctaLabel}
              onChange={(event) => onUpdate({ ctaLabel: event.target.value })}
              maxLength={60}
              placeholder="Shop Sacred Agarbathis"
              className="h-9 border-[#E6DAC4] text-sm"
            />
          </Field>
          <Field
            label="Primary button link"
            required
            hint="Local path (e.g. /collection?category=Combos), #anchor, or https:// URL."
          >
            <Input
              value={slide.ctaHref}
              onChange={(event) => onUpdate({ ctaHref: event.target.value })}
              maxLength={500}
              placeholder="/collection?category=Agarbathis"
              className="h-9 border-[#E6DAC4] text-sm"
            />
          </Field>
          <Field
            label="Secondary button text"
            hint="Optional. Fill both secondary fields to show a second outlined button."
          >
            <Input
              value={slide.secondaryCtaLabel}
              onChange={(event) => onUpdate({ secondaryCtaLabel: event.target.value })}
              maxLength={60}
              placeholder="Explore Sambrani Cups"
              className="h-9 border-[#E6DAC4] text-sm"
            />
          </Field>
          <Field label="Secondary button link">
            <Input
              value={slide.secondaryCtaHref}
              onChange={(event) => onUpdate({ secondaryCtaHref: event.target.value })}
              maxLength={500}
              placeholder="/collection?category=Sambrani+Cups"
              className="h-9 border-[#E6DAC4] text-sm"
            />
          </Field>
        </div>

        {/* Slide images */}
        <div className="space-y-3 border-t border-[#E6DAC4] pt-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#3D0D14]">
                <ImageIcon className="h-3.5 w-3.5 text-[#B88A3B]" />
                Slide images
                <span className="font-normal text-[#7A5C38]">
                  ({slide.images.length}/{HERO_MAX_IMAGES_PER_SLIDE})
                </span>
              </p>
              <p className="mt-0.5 max-w-[520px] text-[11px] leading-snug text-[#7A5C38]">
                The first image is this slide&apos;s primary hero visual. Drag the handle to reorder
                — images are shown in full without stretching or cropping.
              </p>
            </div>
            <label
              className={`${labelButtonClass} ${imagesFull ? 'pointer-events-none opacity-50' : ''}`}
              title={imagesFull ? 'Remove an image first' : 'Upload slide images'}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Add images
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                disabled={imagesFull}
                className="hidden"
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? [])
                  event.target.value = ''
                  if (files.length > 0) onAddImages(files)
                }}
              />
            </label>
          </div>

          {uploadPercent !== undefined && (
            <UploadProgress label="Uploading slide image…" percent={uploadPercent} />
          )}

          {slide.images.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D9C7A8] bg-[#FDFBF7] px-4 py-6 text-center">
              <ImageIcon className="mx-auto mb-2 h-6 w-6 text-[#B88A3B]/70" />
              <p className="text-xs font-semibold text-[#3D0D14]">No images on this slide yet</p>
              <p className="mt-1 text-[11px] leading-snug text-[#7A5C38]">
                Upload one or more images (JPG, PNG, WebP or AVIF, up to 10 MB each). Without an
                image, the hero uses only the background media.
              </p>
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleImageDragEnd}>
              <SortableContext
                items={slide.images.map((image) => image.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {slide.images.map((image, index) => {
                    const mobileKey = `slide-${slide.id}-mobile-${image.id}`
                    const mobileProgress =
                      uploads[mobileKey] === undefined ? null : uploads[mobileKey]
                    return (
                      <SortableImageRow
                        key={image.id}
                        image={image}
                        index={index}
                        mobileProgress={mobileProgress}
                        onAltChange={(value) => onImageAltChange(image.id, value)}
                        onMakePrimary={() => onImageMakePrimary(image.id)}
                        onRemove={() => onImageRemove(image.id)}
                        onMobileFile={(file) => onImageMobileFile(image.id, file)}
                        onRemoveMobile={() => onImageRemoveMobile(image.id)}
                      />
                    )
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {slide.images.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-[#E6DAC4] bg-[#FAF8F6] p-2">
              <Image
                src={slide.images[0].src}
                alt=""
                width={40}
                height={40}
                className="h-9 w-9 shrink-0 rounded-md border border-[#E6DAC4] bg-[#24110E] object-contain"
              />
              <p className="min-w-0 flex-1 text-[11px] leading-snug text-[#7A5C38]">
                <span className="font-semibold text-[#3D0D14]">Current primary visual:</span>{' '}
                {slide.images[0].alt || 'Untitled image'} — shown beside the copy on desktop and
                below the copy on tablet/mobile.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

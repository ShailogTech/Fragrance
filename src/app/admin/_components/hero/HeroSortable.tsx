'use client'

import Image from 'next/image'
import { Copy, GripVertical, Smartphone, Star, Trash2, X } from 'lucide-react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { HeroImage, HeroSlide } from '@/lib/hero-shared'
import { IMAGE_ACCEPT } from './hero-client'
import { labelButtonClass } from './hero-ui'

export function SortableSlideRow({
  slide,
  index,
  selected,
  onSelect,
  onToggle,
  onDuplicate,
  onDelete,
}: {
  slide: HeroSlide
  index: number
  selected: boolean
  onSelect: () => void
  onToggle: (enabled: boolean) => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: slide.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
    opacity: isDragging ? 0.85 : 1,
  }
  const seconds = slide.durationMs / 1000
  const durationLabel = `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`
  const highlightCount = slide.highlights.length

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 rounded-xl border p-2 transition-colors ${
        selected
          ? 'border-[#B88A3B] bg-[#FAF6EE]'
          : 'border-[#E6DAC4] bg-white hover:border-[#B88A3B]/60'
      }`}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder slide ${index + 1}`}
        title="Drag to reorder"
        className="flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[#7A5C38] hover:bg-[#F4EBDC] active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="min-w-0 flex-1 cursor-pointer text-left"
      >
        <span className="flex items-center gap-1.5">
          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-[#5C0A1B] px-1.5 text-[10px] font-bold text-[#FEF08A]">
            {index + 1}
          </span>
          <span className="truncate text-xs font-semibold text-[#3D0D14]">
            {slide.headline.trim() || 'Untitled slide'}
          </span>
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-[#7A5C38]">
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 ${
              slide.enabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-[#E6DAC4] bg-[#FAF8F6] text-[#7A5C38]'
            }`}
          >
            {slide.enabled ? 'Enabled' : 'Disabled'}
          </span>
          <span className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-[#FAF8F6] px-2 py-0.5">
            {durationLabel}
          </span>
          <span className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-[#FAF8F6] px-2 py-0.5">
            {slide.images.length} image{slide.images.length === 1 ? '' : 's'}
          </span>
          {highlightCount > 0 && (
            <span className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-[#FAF8F6] px-2 py-0.5">
              {highlightCount} highlight{highlightCount === 1 ? '' : 's'}
            </span>
          )}
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        <Switch
          checked={slide.enabled}
          onCheckedChange={(checked) => onToggle(checked)}
          aria-label={`${slide.enabled ? 'Disable' : 'Enable'} slide ${index + 1}`}
          title={slide.enabled ? 'Slide enabled' : 'Slide disabled'}
        />
        <button
          type="button"
          onClick={onDuplicate}
          aria-label={`Duplicate slide ${index + 1}`}
          title="Duplicate slide"
          className="rounded-md p-1.5 text-[#7A5C38] transition-colors hover:bg-[#F4EBDC] hover:text-[#5E121B] cursor-pointer"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete slide ${index + 1}`}
          title="Delete slide"
          className="rounded-md p-1.5 text-red-600 transition-colors hover:bg-red-50 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

export function SortableImageRow({
  image,
  index,
  onAltChange,
  onMakePrimary,
  onRemove,
  onMobileFile,
  onRemoveMobile,
  mobileProgress,
}: {
  image: HeroImage
  index: number
  onAltChange: (value: string) => void
  onMakePrimary: () => void
  onRemove: () => void
  onMobileFile: (file: File) => void
  onRemoveMobile: () => void
  mobileProgress: number | null
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: image.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
    opacity: isDragging ? 0.85 : 1,
  }
  const uploadingMobile = mobileProgress !== null

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-col gap-2.5 rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-2.5 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder image ${index + 1}`}
          title="Drag to reorder"
          className="mt-2 flex h-7 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[#7A5C38] hover:bg-[#F4EBDC] active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <Image
          src={image.src}
          alt={image.alt || 'Slide image preview'}
          width={64}
          height={64}
          className="h-14 w-14 shrink-0 rounded-lg border border-[#E6DAC4] bg-[#24110E] object-contain"
        />

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {index === 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D4A853]/60 bg-[#FEF9E7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#8A5A00]">
                <Star className="h-3 w-3 fill-current" /> Primary
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#7A5C38]">
                Image {index + 1}
              </span>
            )}
            {image.mobileSrc && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                <Smartphone className="h-3 w-3" /> Mobile variant set
              </span>
            )}
          </div>
          <Input
            value={image.alt}
            onChange={(event) => onAltChange(event.target.value)}
            maxLength={160}
            placeholder="Alt text (describe the image for accessibility)"
            aria-label={`Alt text for image ${index + 1}`}
            className="h-8 border-[#E6DAC4] bg-white text-xs"
          />
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
        {index > 0 && (
          <button
            type="button"
            onClick={onMakePrimary}
            title="Set as primary hero image for this slide"
            className={labelButtonClass}
          >
            <Star className="h-3.5 w-3.5" />
            Make primary
          </button>
        )}

        <label
          className={`${labelButtonClass} ${uploadingMobile ? 'pointer-events-none opacity-70' : ''}`}
          title="Optional mobile-specific crop for phones"
        >
          <Smartphone className="h-3.5 w-3.5" />
          {uploadingMobile
            ? `Uploading ${Math.round(mobileProgress ?? 0)}%`
            : image.mobileSrc
              ? 'Replace mobile'
              : 'Mobile image'}
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) onMobileFile(file)
            }}
          />
        </label>

        {image.mobileSrc && !uploadingMobile && (
          <button
            type="button"
            onClick={onRemoveMobile}
            aria-label={`Remove mobile variant of image ${index + 1}`}
            title="Remove mobile variant"
            className="rounded-md border border-[#E6DAC4] bg-white p-1.5 text-[#7A5C38] transition-colors hover:bg-[#FAF6EE] hover:text-[#5E121B] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove image ${index + 1} from slide`}
          title="Remove image from this slide"
          className="rounded-md border border-[#E6DAC4] bg-white p-1.5 text-red-600 transition-colors hover:bg-red-50 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

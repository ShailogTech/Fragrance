'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Images,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Rocket,
  Save,
  Trash2,
  X,
} from 'lucide-react'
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
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { authHeaders } from '@/lib/client-auth'
import {
  HERO_MAX_HIGHLIGHTS,
  HERO_MAX_HIGHLIGHT_LENGTH,
  HERO_MAX_IMAGES_PER_SLIDE,
  HERO_MAX_SLIDES,
  cloneHeroConfig,
  createEmptyHeroSlide,
  createHeroUploadId,
  heroConfigsEqual,
  heroSlidesToPromo,
  validateHeroConfig,
  type HeroAdminRecord,
  type HeroConfig,
  type HeroImage,
  type HeroSlide,
} from '@/lib/hero-shared'
import {
  baseNameFromFile,
  formatTimestamp,
  uploadHeroMedia,
  validateClientFile,
  type BackgroundTarget,
  type DeviceMode,
  type HeroApiResponse,
  type HeroMediaResult,
  type UploadKind,
} from './hero/hero-client'
import { DeviceToggle, HeroPreviewFrame } from './hero/hero-ui'
import { SortableSlideRow } from './hero/HeroSortable'
import { HeroSlideEditor } from './hero/HeroSlideEditor'
import { HeroBackgroundCard, HeroLayoutCard } from './hero/HeroSettingsPanel'

type SavingState = 'draft' | 'publish' | null

type ConfirmState =
  | { type: 'publish' }
  | { type: 'reset' }
  | { type: 'restore-published' }
  | { type: 'delete-slide'; slideId: string }
  | null

interface HeroMeta {
  updatedAt: string | null
  publishedAt: string | null
  updatedBy: string | null
  publishedBy: string | null
}

const EMPTY_META: HeroMeta = {
  updatedAt: null,
  publishedAt: null,
  updatedBy: null,
  publishedBy: null,
}

export default function HeroManager({ isDark }: { isDark: boolean }) {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [draft, setDraft] = useState<HeroConfig | null>(null)
  const [savedDraft, setSavedDraft] = useState<HeroConfig | null>(null)
  const [published, setPublished] = useState<HeroConfig | null>(null)
  const [meta, setMeta] = useState<HeroMeta>(EMPTY_META)
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(null)
  const [highlightInputs, setHighlightInputs] = useState<Record<string, string>>({})
  const [uploads, setUploads] = useState<Record<string, number>>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<string[]>([])
  const [saving, setSaving] = useState<SavingState>(null)
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [device, setDevice] = useState<DeviceMode>('desktop')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewDevice, setPreviewDevice] = useState<DeviceMode>('desktop')

  const slideSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const applyRecord = useCallback((record: HeroAdminRecord) => {
    const nextDraft = cloneHeroConfig(record.draft)
    setDraft(nextDraft)
    setSavedDraft(cloneHeroConfig(record.draft))
    setPublished(cloneHeroConfig(record.published))
    setMeta({
      updatedAt: record.updatedAt ?? null,
      publishedAt: record.publishedAt ?? null,
      updatedBy: record.updatedBy ?? null,
      publishedBy: record.publishedBy ?? null,
    })
    setSelectedSlideId((previous) =>
      previous && nextDraft.slides.some((slide) => slide.id === previous)
        ? previous
        : (nextDraft.slides[0]?.id ?? null),
    )
    setHighlightInputs({})
  }, [])

  // Pure fetch helper: it never touches React state, so effects can call it
  // and update state only from the asynchronous .then callback.
  const fetchHeroRecord = useCallback(
    async (): Promise<{ ok: true; hero: HeroAdminRecord } | { ok: false; error: string }> => {
      try {
        const res = await fetch('/api/admin/hero', {
          method: 'GET',
          headers: await authHeaders(),
          cache: 'no-store',
        })
        const data = (await res.json().catch(() => null)) as HeroApiResponse | null
        if (!res.ok || !data?.ok || !data.hero) {
          return {
            ok: false,
            error: data?.error || `Could not load the hero manager (HTTP ${res.status}).`,
          }
        }
        return { ok: true, hero: data.hero }
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : 'Could not load the hero manager. Please try again.',
        }
      }
    },
    [],
  )

  useEffect(() => {
    let cancelled = false
    void fetchHeroRecord().then((result) => {
      if (cancelled) return
      if (result.ok) {
        setLoadError(null)
        applyRecord(result.hero)
      } else {
        setLoadError(result.error)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [applyRecord, fetchHeroRecord])

  const retryLoad = useCallback(() => {
    setLoading(true)
    setLoadError(null)
    void fetchHeroRecord().then((result) => {
      if (result.ok) {
        setLoadError(null)
        applyRecord(result.hero)
      } else {
        setLoadError(result.error)
      }
      setLoading(false)
    })
  }, [applyRecord, fetchHeroRecord])

  const dirty = useMemo(
    () => Boolean(draft && savedDraft && !heroConfigsEqual(draft, savedDraft)),
    [draft, savedDraft],
  )
  const draftDiffersFromPublished = useMemo(
    () => Boolean(draft && published && !heroConfigsEqual(draft, published)),
    [draft, published],
  )

  const selectedSlide = useMemo(() => {
    if (!draft) return null
    return draft.slides.find((slide) => slide.id === selectedSlideId) ?? draft.slides[0] ?? null
  }, [draft, selectedSlideId])
  const activeSlideId = selectedSlide?.id ?? null
  const selectedSlideIndex = useMemo(
    () => (draft && selectedSlide ? draft.slides.findIndex((slide) => slide.id === selectedSlide.id) : -1),
    [draft, selectedSlide],
  )
  const slideIds = useMemo(
    () => (draft ? draft.slides.map((slide) => slide.id) : []),
    [draft],
  )
  const previewSlides = useMemo(() => {
    if (!draft) return []
    const source = draft.slides.filter((slide) => slide.enabled || slide.id === activeSlideId)
    return heroSlidesToPromo(source.length > 0 ? source : draft.slides)
  }, [draft, activeSlideId])
  const enabledCount = draft ? draft.slides.filter((slide) => slide.enabled).length : 0

  // Warn before leaving the admin page with unsaved editor changes.
  useEffect(() => {
    if (!dirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [dirty])

  const updateDraft = useCallback((updater: (current: HeroConfig) => HeroConfig) => {
    setDraft((previous) => (previous ? updater(previous) : previous))
  }, [])

  const patchDraft = useCallback(
    (patch: Partial<HeroConfig>) => {
      updateDraft((current) => ({ ...current, ...patch }))
    },
    [updateDraft],
  )

  const reportValidation = useCallback(
    (errors: string[]) => {
      const first = errors[0] || 'Please review the hero settings and try again.'
      setFieldErrors(errors)
      setApiError(first)
      toast({
        title: 'Hero needs attention',
        description: errors.length > 1 ? `${first} (+${errors.length - 1} more)` : first,
        variant: 'destructive',
      })
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [toast],
  )

  const handleSaveDraft = useCallback(async () => {
    if (!draft || saving) return
    const validation = validateHeroConfig(draft, 'draft')
    if (!validation.ok) {
      reportValidation(validation.errors)
      return
    }
    setSaving('draft')
    setApiError(null)
    setFieldErrors([])
    try {
      const res = await fetch('/api/admin/hero', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify({ action: 'save-draft', config: validation.config }),
      })
      const data = (await res.json().catch(() => null)) as HeroApiResponse | null
      if (!res.ok || !data?.ok || !data.hero) {
        const errors = Array.isArray(data?.errors)
          ? data.errors.filter((item): item is string => typeof item === 'string')
          : []
        const message = data?.error || `Could not save draft (HTTP ${res.status}).`
        setApiError(message)
        if (errors.length > 0) setFieldErrors(errors)
        toast({ title: 'Draft not saved', description: message, variant: 'destructive' })
        return
      }
      applyRecord(data.hero)
      toast({
        title: 'Draft saved',
        description: 'The live homepage is unchanged until you publish.',
      })
    } catch {
      const message = 'Network error while saving the draft. Please check your connection and try again.'
      setApiError(message)
      toast({ title: 'Draft not saved', description: message, variant: 'destructive' })
    } finally {
      setSaving(null)
    }
  }, [applyRecord, draft, reportValidation, saving, toast])

  const performPublish = useCallback(async () => {
    if (!draft || saving) return
    const validation = validateHeroConfig(draft, 'publish')
    if (!validation.ok) {
      setConfirm(null)
      reportValidation(validation.errors)
      return
    }
    setSaving('publish')
    setApiError(null)
    setFieldErrors([])
    try {
      const res = await fetch('/api/admin/hero', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify({ action: 'publish', config: validation.config }),
      })
      const data = (await res.json().catch(() => null)) as HeroApiResponse | null
      if (!res.ok || !data?.ok || !data.hero) {
        const errors = Array.isArray(data?.errors)
          ? data.errors.filter((item): item is string => typeof item === 'string')
          : []
        const message = data?.error || `Could not publish changes (HTTP ${res.status}).`
        setApiError(message)
        if (errors.length > 0) setFieldErrors(errors)
        setConfirm(null)
        toast({ title: 'Publish failed', description: message, variant: 'destructive' })
        return
      }
      applyRecord(data.hero)
      setConfirm(null)
      toast({
        title: 'Published to live homepage',
        description: 'Your hero is live now — refresh the homepage to see it. No redeploy needed.',
      })
    } catch {
      const message = 'Network error while publishing. Nothing was changed on the live site — please try again.'
      setApiError(message)
      setConfirm(null)
      toast({ title: 'Publish failed', description: message, variant: 'destructive' })
    } finally {
      setSaving(null)
    }
  }, [applyRecord, draft, reportValidation, saving, toast])

  const restorePublished = useCallback(async () => {
    if (!published || saving) return
    setSaving('draft')
    setApiError(null)
    setFieldErrors([])
    try {
      const res = await fetch('/api/admin/hero', {
        method: 'PUT',
        headers: await authHeaders(),
        body: JSON.stringify({ action: 'save-draft', config: published }),
      })
      const data = (await res.json().catch(() => null)) as HeroApiResponse | null
      if (!res.ok || !data?.ok || !data.hero) {
        const message = data?.error || `Could not restore the published hero (HTTP ${res.status}).`
        setApiError(message)
        setConfirm(null)
        toast({ title: 'Restore failed', description: message, variant: 'destructive' })
        return
      }
      applyRecord(data.hero)
      setConfirm(null)
      toast({
        title: 'Published version restored',
        description: 'The editor now matches the live homepage. The live site was not changed.',
      })
    } catch {
      const message = 'Network error while restoring the published hero. Please try again.'
      setApiError(message)
      setConfirm(null)
      toast({ title: 'Restore failed', description: message, variant: 'destructive' })
    } finally {
      setSaving(null)
    }
  }, [applyRecord, published, saving, toast])

  const handlePublishClick = useCallback(() => {
    if (!draft || saving) return
    const validation = validateHeroConfig(draft, 'publish')
    if (!validation.ok) {
      reportValidation(validation.errors)
      return
    }
    setApiError(null)
    setFieldErrors([])
    setConfirm({ type: 'publish' })
  }, [draft, reportValidation, saving])

  const handleResetClick = useCallback(() => {
    if (!draft || !savedDraft || !published || saving) return
    if (!dirty && !draftDiffersFromPublished) {
      toast({ title: 'Nothing to reset', description: 'The editor already matches the live hero.' })
      return
    }
    setConfirm({ type: 'reset' })
  }, [dirty, draft, draftDiffersFromPublished, published, savedDraft, saving, toast])

  const handleResetConfirm = useCallback(async () => {
    if (!draft || !savedDraft || !published || saving) return
    if (dirty) {
      const restored = cloneHeroConfig(savedDraft)
      setDraft(restored)
      setHighlightInputs({})
      setApiError(null)
      setFieldErrors([])
      setConfirm(null)
      setSelectedSlideId((previous) =>
        previous && restored.slides.some((slide) => slide.id === previous)
          ? previous
          : (restored.slides[0]?.id ?? null),
      )
      toast({
        title: 'Changes reset',
        description: heroConfigsEqual(savedDraft, published)
          ? 'Editor restored to the published hero. The live homepage was not changed.'
          : 'Editor restored to the last saved draft. The live homepage was not changed.',
      })
      return
    }
    await restorePublished()
  }, [dirty, draft, published, restorePublished, savedDraft, saving, toast])

  // ====== SLIDE MANAGEMENT ======

  const addSlide = useCallback(() => {
    if (!draft) return
    if (draft.slides.length >= HERO_MAX_SLIDES) {
      toast({
        title: 'Slide limit reached',
        description: `A hero can have up to ${HERO_MAX_SLIDES} slides.`,
        variant: 'destructive',
      })
      return
    }
    const slide = createEmptyHeroSlide()
    updateDraft((current) => ({ ...current, slides: [...current.slides, slide] }))
    setSelectedSlideId(slide.id)
    toast({
      title: 'Slide added',
      description: 'Edit its content and add images, then save or publish.',
    })
  }, [draft, toast, updateDraft])

  const duplicateSlide = useCallback(
    (sourceId: string) => {
      if (!draft) return
      if (draft.slides.length >= HERO_MAX_SLIDES) {
        toast({
          title: 'Slide limit reached',
          description: `A hero can have up to ${HERO_MAX_SLIDES} slides.`,
          variant: 'destructive',
        })
        return
      }
      const source = draft.slides.find((slide) => slide.id === sourceId)
      if (!source) return
      const copy: HeroSlide = {
        ...source,
        id: createHeroUploadId('slide'),
        headline: `${source.headline} (copy)`.slice(0, 120),
        highlights: [...source.highlights],
        images: source.images.map((image) => ({ ...image, id: createHeroUploadId('img') })),
      }
      updateDraft((current) => {
        const index = current.slides.findIndex((slide) => slide.id === sourceId)
        const insertAt = index >= 0 ? index + 1 : current.slides.length
        const next = [...current.slides]
        next.splice(insertAt, 0, copy)
        return { ...current, slides: next }
      })
      setSelectedSlideId(copy.id)
      toast({
        title: 'Slide duplicated',
        description: 'Added as a new draft slide. Save draft or publish when ready.',
      })
    },
    [draft, toast, updateDraft],
  )

  const toggleSlide = useCallback(
    (slideId: string, enabled: boolean) => {
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) =>
          slide.id === slideId ? { ...slide, enabled } : slide,
        ),
      }))
    },
    [updateDraft],
  )

  const handleDeleteSlideConfirm = useCallback(() => {
    if (!confirm || confirm.type !== 'delete-slide') return
    const targetId = confirm.slideId
    const current = draft
    const index = current ? current.slides.findIndex((slide) => slide.id === targetId) : -1
    const removed = current?.slides.find((slide) => slide.id === targetId)
    const remaining = current ? current.slides.filter((slide) => slide.id !== targetId) : []
    updateDraft((cfg) => ({ ...cfg, slides: cfg.slides.filter((slide) => slide.id !== targetId) }))
    if (selectedSlideId === targetId) {
      const fallbackIndex = Math.min(Math.max(index, 0), Math.max(remaining.length - 1, 0))
      setSelectedSlideId(remaining[fallbackIndex]?.id ?? remaining[0]?.id ?? null)
    }
    setConfirm(null)
    toast({
      title: 'Slide removed',
      description: removed?.headline
        ? `“${removed.headline}” was removed from your draft. Save draft or publish to apply.`
        : 'The slide was removed from your draft. Save draft or publish to apply.',
    })
  }, [confirm, draft, selectedSlideId, toast, updateDraft])

  const handleSlideDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return
      updateDraft((current) => {
        const oldIndex = current.slides.findIndex((slide) => slide.id === active.id)
        const newIndex = current.slides.findIndex((slide) => slide.id === over.id)
        if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return current
        return { ...current, slides: arrayMove(current.slides, oldIndex, newIndex) }
      })
    },
    [updateDraft],
  )

  // ====== SELECTED SLIDE EDITING ======

  const updateSelectedSlide = useCallback(
    (patch: Partial<HeroSlide>) => {
      if (!activeSlideId) return
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) =>
          slide.id === activeSlideId ? { ...slide, ...patch } : slide,
        ),
      }))
    },
    [activeSlideId, updateDraft],
  )

  const addHighlight = useCallback(() => {
    if (!selectedSlide) return
    const value = (highlightInputs[selectedSlide.id] ?? '').trim()
    if (!value) return
    if (value.length > HERO_MAX_HIGHLIGHT_LENGTH) {
      toast({
        title: 'Highlight is too long',
        description: `Keep each highlight to ${HERO_MAX_HIGHLIGHT_LENGTH} characters or fewer.`,
        variant: 'destructive',
      })
      return
    }
    if (selectedSlide.highlights.length >= HERO_MAX_HIGHLIGHTS) {
      toast({
        title: 'Highlight limit reached',
        description: `A slide can show up to ${HERO_MAX_HIGHLIGHTS} highlights.`,
        variant: 'destructive',
      })
      return
    }
    if (selectedSlide.highlights.includes(value)) {
      toast({ title: 'Already added', description: `“${value}” is already a highlight on this slide.` })
      return
    }
    updateDraft((current) => ({
      ...current,
      slides: current.slides.map((slide) =>
        slide.id === selectedSlide.id
          ? { ...slide, highlights: [...slide.highlights, value] }
          : slide,
      ),
    }))
    setHighlightInputs((previous) => ({ ...previous, [selectedSlide.id]: '' }))
  }, [highlightInputs, selectedSlide, toast, updateDraft])

  const removeHighlight = useCallback(
    (value: string) => {
      if (!selectedSlide) return
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) =>
          slide.id === selectedSlide.id
            ? { ...slide, highlights: slide.highlights.filter((item) => item !== value) }
            : slide,
        ),
      }))
    },
    [selectedSlide, updateDraft],
  )

  // ====== MEDIA UPLOADS ======

  const runUpload = useCallback(
    async (key: string, file: File, kind: UploadKind): Promise<HeroMediaResult | null> => {
      setUploads((previous) => ({ ...previous, [key]: 0 }))
      try {
        return await uploadHeroMedia(file, kind, (percent) => {
          setUploads((previous) => ({ ...previous, [key]: percent }))
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Upload failed. Please try again.'
        setApiError(message)
        toast({ title: 'Upload failed', description: message, variant: 'destructive' })
        return null
      } finally {
        setUploads((previous) => {
          const next = { ...previous }
          delete next[key]
          return next
        })
      }
    },
    [toast],
  )

  const rejectFile = useCallback(
    (message: string) => {
      setApiError(message)
      toast({ title: 'Cannot upload that file', description: message, variant: 'destructive' })
    },
    [toast],
  )

  const handleBackgroundImageUpload = useCallback(
    async (file: File, target: BackgroundTarget) => {
      const invalid = validateClientFile(file, 'image')
      if (invalid) {
        rejectFile(invalid)
        return
      }
      const media = await runUpload(`bg-${target}`, file, 'image')
      if (!media) return
      patchDraft(
        target === 'desktop'
          ? { backgroundPosterSrc: media.url }
          : { backgroundPosterMobileSrc: media.url },
      )
      toast({
        title: target === 'desktop' ? 'Desktop hero image uploaded' : 'Mobile hero image uploaded',
        description: 'Your draft is updated — save draft or publish to keep this image.',
      })
    },
    [patchDraft, rejectFile, runUpload, toast],
  )

  const handleBackgroundVideoUpload = useCallback(
    async (file: File) => {
      const invalid = validateClientFile(file, 'video')
      if (invalid) {
        rejectFile(invalid)
        return
      }
      const media = await runUpload('bg-video', file, 'video')
      if (!media) return
      patchDraft({ backgroundVideoSrc: media.url, backgroundMode: 'video' })
      toast({
        title: 'Background video uploaded',
        description: 'Background mode switched to Video + poster. Save draft or publish to apply.',
      })
    },
    [patchDraft, rejectFile, runUpload, toast],
  )

  const handleAddSlideImages = useCallback(
    async (slideId: string, files: File[]) => {
      const currentSlide = draft?.slides.find((slide) => slide.id === slideId)
      if (!currentSlide) return
      const room = HERO_MAX_IMAGES_PER_SLIDE - currentSlide.images.length
      if (room <= 0) {
        toast({
          title: 'Image limit reached',
          description: `Each slide can have up to ${HERO_MAX_IMAGES_PER_SLIDE} images.`,
          variant: 'destructive',
        })
        return
      }
      const accepted = files.slice(0, room)
      if (files.length > accepted.length) {
        toast({
          title: 'Some images were skipped',
          description: `Each slide can have up to ${HERO_MAX_IMAGES_PER_SLIDE} images, so only the first ${accepted.length} file(s) were uploaded.`,
        })
      }
      let added = 0
      for (let index = 0; index < accepted.length; index += 1) {
        const file = accepted[index]
        const invalid = validateClientFile(file, 'image')
        if (invalid) {
          setApiError(invalid)
          toast({
            title: `Skipped ${file.name || 'file'}`,
            description: invalid,
            variant: 'destructive',
          })
          continue
        }
        const key = `slide-${slideId}-new-${Date.now()}-${index}`
        const media = await runUpload(key, file, 'image')
        if (!media) continue
        const newImage: HeroImage = {
          id: createHeroUploadId('img'),
          src: media.url,
          mobileSrc: '',
          alt: baseNameFromFile(file.name),
          ...(media.width ? { width: media.width } : {}),
          ...(media.height ? { height: media.height } : {}),
        }
        updateDraft((current) => ({
          ...current,
          slides: current.slides.map((slide) => {
            if (slide.id !== slideId || slide.images.length >= HERO_MAX_IMAGES_PER_SLIDE) {
              return slide
            }
            return { ...slide, images: [...slide.images, newImage] }
          }),
        }))
        added += 1
      }
      if (added > 0) {
        toast({
          title: `${added} image${added === 1 ? '' : 's'} added to slide`,
          description: 'Drag to reorder or set one as primary. Save draft or publish to apply.',
        })
      }
    },
    [draft, runUpload, toast, updateDraft],
  )

  const handleSlideImageMobileUpload = useCallback(
    async (slideId: string, imageId: string, file: File) => {
      const invalid = validateClientFile(file, 'image')
      if (invalid) {
        rejectFile(invalid)
        return
      }
      const media = await runUpload(`slide-${slideId}-mobile-${imageId}`, file, 'image')
      if (!media) return
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) => {
          if (slide.id !== slideId) return slide
          return {
            ...slide,
            images: slide.images.map((image) => {
              if (image.id !== imageId) return image
              const next: HeroImage = { ...image, mobileSrc: media.url }
              if (media.width) next.mobileWidth = media.width
              if (media.height) next.mobileHeight = media.height
              return next
            }),
          }
        }),
      }))
      toast({
        title: 'Mobile image variant uploaded',
        description: 'Phones will use this image for the slide visual. Save draft or publish to apply.',
      })
    },
    [rejectFile, runUpload, toast, updateDraft],
  )

  const updateSlideImage = useCallback(
    (imageId: string, updater: (image: HeroImage) => HeroImage) => {
      if (!activeSlideId) return
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) => {
          if (slide.id !== activeSlideId) return slide
          return {
            ...slide,
            images: slide.images.map((image) => (image.id === imageId ? updater(image) : image)),
          }
        }),
      }))
    },
    [activeSlideId, updateDraft],
  )

  const handleImageAltChange = useCallback(
    (imageId: string, alt: string) => {
      updateSlideImage(imageId, (image) => ({ ...image, alt }))
    },
    [updateSlideImage],
  )

  const handleImageMakePrimary = useCallback(
    (imageId: string) => {
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) => {
          if (slide.id !== activeSlideId) return slide
          const index = slide.images.findIndex((image) => image.id === imageId)
          if (index <= 0) return slide
          const images = [...slide.images]
          const [picked] = images.splice(index, 1)
          images.unshift(picked)
          return { ...slide, images }
        }),
      }))
    },
    [activeSlideId, updateDraft],
  )

  const handleImageRemove = useCallback(
    (imageId: string) => {
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) =>
          slide.id === activeSlideId
            ? { ...slide, images: slide.images.filter((image) => image.id !== imageId) }
            : slide,
        ),
      }))
    },
    [activeSlideId, updateDraft],
  )

  const handleImageRemoveMobile = useCallback(
    (imageId: string) => {
      updateSlideImage(imageId, (image) => ({
        ...image,
        mobileSrc: '',
        mobileWidth: undefined,
        mobileHeight: undefined,
      }))
    },
    [updateSlideImage],
  )

  const handleImageReorder = useCallback(
    (activeId: string, overId: string) => {
      updateDraft((current) => ({
        ...current,
        slides: current.slides.map((slide) => {
          if (slide.id !== activeSlideId) return slide
          const oldIndex = slide.images.findIndex((image) => image.id === activeId)
          const newIndex = slide.images.findIndex((image) => image.id === overId)
          if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return slide
          return { ...slide, images: arrayMove(slide.images, oldIndex, newIndex) }
        }),
      }))
    },
    [activeSlideId, updateDraft],
  )

  if (loading && !draft) {
    return (
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#5C0A1B]" />
          <p className="text-sm font-semibold text-[#3D0D14]">Loading Hero Section Manager…</p>
          <p className="text-xs text-[#7A5C38]">
            Fetching your saved draft and published hero from MongoDB.
          </p>
        </CardContent>
      </Card>
    )
  }

  if (!draft) {
    return (
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-red-600" />
          <p className="text-sm font-semibold text-[#3D0D14]">Could not load the Hero Section Manager</p>
          <p className="max-w-md text-xs leading-relaxed text-[#7A5C38]">
            {loadError || 'The hero settings could not be loaded. Please try again.'}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={retryLoad}
            disabled={loading}
            className="mt-1 h-9 gap-1.5 border-[#E6DAC4] bg-white px-4 text-xs font-semibold text-[#5E121B] hover:bg-[#FAF6EE]"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Try again
          </Button>
        </CardContent>
      </Card>
    )
  }

  const inSync = !dirty && !draftDiffersFromPublished
  const statusChip = dirty
    ? { label: 'Unsaved changes', className: 'border-amber-200 bg-amber-50 text-amber-800' }
    : draftDiffersFromPublished
      ? { label: 'Draft saved · Not published', className: 'border-[#D4A853]/50 bg-[#FEF9E7] text-[#8A5A00]' }
      : { label: 'Live & in sync', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' }

  const actionButtons = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void handleSaveDraft()}
        disabled={!dirty || saving !== null}
        className="h-9 gap-1.5 border-[#E6DAC4] bg-white px-3 text-xs font-semibold text-[#5E121B] hover:bg-[#FAF6EE]"
      >
        {saving === 'draft' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Save className="h-3.5 w-3.5" />
        )}
        Save Draft
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setPreviewOpen(true)}
        className="h-9 gap-1.5 border-[#E6DAC4] bg-white px-3 text-xs font-semibold text-[#5E121B] hover:bg-[#FAF6EE]"
      >
        <Eye className="h-3.5 w-3.5" />
        Preview Changes
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleResetClick}
        disabled={saving !== null || inSync}
        className="h-9 gap-1.5 border-[#E6DAC4] bg-white px-3 text-xs font-semibold text-[#5E121B] hover:bg-[#FAF6EE]"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset Changes
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={handlePublishClick}
        disabled={saving !== null || inSync}
        className="h-9 gap-1.5 rounded-md bg-[#5C0A1B] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#450714]"
      >
        {saving === 'publish' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Rocket className="h-3.5 w-3.5" />
        )}
        Publish Changes
      </Button>
    </div>
  )

  const deleteTarget =
    confirm?.type === 'delete-slide'
      ? (draft.slides.find((slide) => slide.id === confirm.slideId) ?? null)
      : null

  let confirmTitle = 'Confirm'
  let confirmDescription = ''
  if (confirm?.type === 'publish') {
    confirmTitle = 'Publish hero changes?'
    confirmDescription = `This immediately replaces the live homepage hero with your current draft (${enabledCount} enabled slide${
      enabledCount === 1 ? '' : 's'
    }, background: ${
      draft.backgroundMode === 'video' ? 'video + poster' : 'image only'
    }). Visitors see it on their next page load — no redeploy is needed.`
  } else if (confirm?.type === 'reset') {
    confirmTitle = 'Reset changes?'
    confirmDescription = dirty
      ? savedDraft && published && heroConfigsEqual(savedDraft, published)
        ? 'This discards all unsaved edits and restores the currently published hero. The live homepage is not affected.'
        : 'This discards all unsaved edits and restores the last saved draft. The live homepage is not affected.'
      : 'This discards your saved but unpublished draft and restores the currently published hero. The live homepage is not affected.'
  } else if (confirm?.type === 'restore-published') {
    confirmTitle = 'Restore published version?'
    confirmDescription =
      'This discards all edits in the editor and saved draft, restoring the currently published hero. The live homepage is not affected.'
  } else if (confirm?.type === 'delete-slide') {
    confirmTitle = 'Delete this slide?'
    confirmDescription = deleteTarget?.headline
      ? `“${deleteTarget.headline}” and its images will be removed from your draft. The live homepage is unchanged until you publish.`
      : 'This slide and its images will be removed from your draft. The live homepage is unchanged until you publish.'
  }

  return (
    <div className="space-y-5">
      {/* Header + primary actions */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#5E121B] sm:text-xl">
                  Hero Section Manager
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusChip.className}`}
                >
                  {dirty ? (
                    <AlertCircle className="h-3 w-3" />
                  ) : draftDiffersFromPublished ? (
                    <Clock className="h-3 w-3" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  {statusChip.label}
                </span>
                {!draft.visible && (
                  <span className="inline-flex items-center rounded-full border border-[#E6DAC4] bg-[#FAF8F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A5C38]">
                    Hidden on homepage
                  </span>
                )}
              </div>
              <p className="max-w-2xl text-xs leading-relaxed text-[#7A5C38]">
                Edit the homepage hero, upload media, and manage slides. Changes stay in your draft
                until you publish — then they go live instantly with no redeploy.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#7A5C38]">
                <span className="inline-flex items-center gap-1">
                  <Save className="h-3 w-3" />
                  Draft saved: {formatTimestamp(meta.updatedAt)}
                  {meta.updatedBy ? ` · ${meta.updatedBy}` : ''}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Rocket className="h-3 w-3" />
                  Live published: {formatTimestamp(meta.publishedAt)}
                  {meta.publishedBy ? ` · ${meta.publishedBy}` : ''}
                </span>
              </div>
            </div>
            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              {actionButtons}
              <div className="flex flex-wrap items-center justify-end gap-3">
                {draftDiffersFromPublished && (
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: 'restore-published' })}
                    disabled={saving !== null}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#9E6822] underline underline-offset-2 hover:text-[#5E121B] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore published version
                  </button>
                )}
                <Link
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E6822] hover:text-[#5E121B]"
                >
                  Open live homepage
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error / validation summary */}
      {(apiError || fieldErrors.length > 0) && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold">
                {apiError || 'Please review the following before continuing:'}
              </p>
              {fieldErrors.length > 1 && (
                <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
                  {fieldErrors.map((error, index) => (
                    <li key={`${index}-${error}`}>{error}</li>
                  ))}
                </ul>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setApiError(null)
                setFieldErrors([])
              }}
              aria-label="Dismiss error message"
              className="cursor-pointer rounded p-0.5 text-red-600 hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Live preview */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#5E121B]">
              <Eye className="h-4 w-4 text-[#B88A3B]" />
              Live Preview
            </CardTitle>
            <p
              className={`mt-1 text-[11px] leading-snug ${
                isDark ? 'text-[#C8B6BC]' : 'text-[#7A5C38]'
              }`}
            >
              Reflects your draft instantly and uses the real homepage hero styling. Nothing is
              visible to visitors until you publish.
            </p>
          </div>
          <DeviceToggle value={device} onChange={setDevice} />
        </CardHeader>
        <CardContent className="space-y-3">
          <HeroPreviewFrame
            hero={draft}
            slides={previewSlides}
            device={device}
            focusSlideId={activeSlideId ?? undefined}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A5C38]">
            <span>
              Showing:{' '}
              <strong className="font-semibold text-[#3D0D14]">
                {selectedSlide
                  ? `Slide ${Math.max(selectedSlideIndex, 0) + 1}${
                      selectedSlide.enabled ? '' : ' (disabled)'
                    }`
                  : 'No slide selected'}
              </strong>{' '}
              · {enabledCount} of {draft.slides.length} slide(s) enabled ·{' '}
              {draft.backgroundMode === 'video' ? 'Video + poster background' : 'Image background'}
            </span>
            {!draft.visible && (
              <span className="font-semibold text-amber-700">
                Hero section is hidden — visitors will not see it when published.
              </span>
            )}
            {draft.visible && !draft.contentVisible && (
              <span className="font-semibold text-amber-700">
                Hero content is hidden — only background media will show.
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Editor columns */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          <Card className="border-[#E6DAC4] bg-white shadow-xs">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#5E121B]">
                <Images className="h-4 w-4 text-[#B88A3B]" />
                Slides
                <span className="text-xs font-normal text-[#7A5C38]">
                  ({draft.slides.length}/{HERO_MAX_SLIDES})
                </span>
              </CardTitle>
              <Button
                type="button"
                size="sm"
                onClick={addSlide}
                disabled={draft.slides.length >= HERO_MAX_SLIDES}
                className="h-8 gap-1.5 rounded-lg bg-[#5C0A1B] px-3 text-xs font-semibold text-white hover:bg-[#450714]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Slide
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {draft.slides.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D9C7A8] bg-[#FDFBF7] px-4 py-8 text-center">
                  <Images className="mx-auto mb-2 h-7 w-7 text-[#B88A3B]/70" />
                  <p className="text-sm font-semibold text-[#3D0D14]">No slides yet</p>
                  <p className="mx-auto mt-1 max-w-sm text-[11px] leading-snug text-[#7A5C38]">
                    Add your first slide to start building the homepage hero. You can save an empty
                    draft, but publishing requires at least one enabled slide.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={addSlide}
                    className="mt-3 h-8 gap-1.5 rounded-lg bg-[#5C0A1B] px-3 text-xs font-semibold text-white hover:bg-[#450714]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add your first slide
                  </Button>
                </div>
              ) : (
                <DndContext
                  sensors={slideSensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleSlideDragEnd}
                >
                  <SortableContext items={slideIds} strategy={verticalListSortingStrategy}>
                    <div className="space-y-2">
                      {draft.slides.map((slide, index) => (
                        <SortableSlideRow
                          key={slide.id}
                          slide={slide}
                          index={index}
                          selected={slide.id === activeSlideId}
                          onSelect={() => setSelectedSlideId(slide.id)}
                          onToggle={(enabled) => toggleSlide(slide.id, enabled)}
                          onDuplicate={() => duplicateSlide(slide.id)}
                          onDelete={() => setConfirm({ type: 'delete-slide', slideId: slide.id })}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
              <p className="text-[11px] leading-snug text-[#7A5C38]">
                Drag the handle to reorder slides. Click a slide to edit it and preview it above.
                Disabled slides stay saved but never appear on the live homepage.
              </p>
            </CardContent>
          </Card>

          {selectedSlide && (
            <HeroSlideEditor
              slide={selectedSlide}
              slideIndex={Math.max(selectedSlideIndex, 0)}
              uploads={uploads}
              highlightInput={highlightInputs[selectedSlide.id] ?? ''}
              onUpdate={updateSelectedSlide}
              onDuplicate={() => duplicateSlide(selectedSlide.id)}
              onHighlightInputChange={(value) =>
                setHighlightInputs((previous) => ({ ...previous, [selectedSlide.id]: value }))
              }
              onAddHighlight={addHighlight}
              onRemoveHighlight={removeHighlight}
              onAddImages={(files) => {
                void handleAddSlideImages(selectedSlide.id, files)
              }}
              onImageAltChange={handleImageAltChange}
              onImageMakePrimary={handleImageMakePrimary}
              onImageRemove={handleImageRemove}
              onImageMobileFile={(imageId, file) => {
                void handleSlideImageMobileUpload(selectedSlide.id, imageId, file)
              }}
              onImageRemoveMobile={handleImageRemoveMobile}
              onImageReorder={handleImageReorder}
            />
          )}
        </div>

        <div className="space-y-5 xl:col-span-5">
          <HeroLayoutCard draft={draft} onUpdate={patchDraft} />
          <HeroBackgroundCard
            draft={draft}
            uploads={uploads}
            onUpdate={patchDraft}
            onBackgroundImageUpload={(file, target) => {
              void handleBackgroundImageUpload(file, target)
            }}
            onBackgroundVideoUpload={(file) => {
              void handleBackgroundVideoUpload(file)
            }}
          />
        </div>
      </div>

      {/* Bottom action bar */}
      <Card className="border-[#E6DAC4] bg-white shadow-xs">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-snug text-[#7A5C38]">
            Save Draft keeps changes private. Publish Changes replaces the live homepage hero
            immediately.
          </p>
          {actionButtons}
        </CardContent>
      </Card>

      {/* Confirm dialog: publish / reset / restore published / delete slide */}
      <Dialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open && saving === null) setConfirm(null)
        }}
      >
        <DialogContent className="border-[#E6DAC4] bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#5E121B]">{confirmTitle}</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-[#7A5C38]">
              {confirmDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirm(null)}
              disabled={saving !== null}
              className="h-9 border-[#E6DAC4] bg-white px-4 text-xs font-semibold text-[#5E121B] hover:bg-[#FAF6EE]"
            >
              Cancel
            </Button>
            {confirm?.type === 'publish' && (
              <Button
                type="button"
                size="sm"
                onClick={() => void performPublish()}
                disabled={saving !== null}
                className="h-9 gap-1.5 bg-[#5C0A1B] px-4 text-xs font-semibold text-white hover:bg-[#450714]"
              >
                {saving === 'publish' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Rocket className="h-3.5 w-3.5" />
                )}
                {saving === 'publish' ? 'Publishing…' : 'Publish to Live'}
              </Button>
            )}
            {confirm?.type === 'reset' && (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleResetConfirm()}
                disabled={saving !== null}
                className="h-9 gap-1.5 bg-[#5C0A1B] px-4 text-xs font-semibold text-white hover:bg-[#450714]"
              >
                {saving === 'draft' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                {saving === 'draft' ? 'Resetting…' : 'Reset Changes'}
              </Button>
            )}
            {confirm?.type === 'restore-published' && (
              <Button
                type="button"
                size="sm"
                onClick={() => void restorePublished()}
                disabled={saving !== null}
                className="h-9 gap-1.5 bg-[#5C0A1B] px-4 text-xs font-semibold text-white hover:bg-[#450714]"
              >
                {saving === 'draft' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                {saving === 'draft' ? 'Restoring…' : 'Restore Published'}
              </Button>
            )}
            {confirm?.type === 'delete-slide' && (
              <Button
                type="button"
                size="sm"
                onClick={handleDeleteSlideConfirm}
                className="h-9 gap-1.5 bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Slide
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full-size preview dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[94vh] w-[96vw] overflow-y-auto border-[#E6DAC4] bg-white p-4 sm:max-w-[1240px] sm:p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-[#5E121B]">
              <Eye className="h-4 w-4 text-[#B88A3B]" />
              Preview Draft Changes
            </DialogTitle>
            <DialogDescription className="text-xs text-[#7A5C38]">
              This is your working draft, not the live site. Nothing is visible to visitors until
              you press Publish Changes.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DeviceToggle value={previewDevice} onChange={setPreviewDevice} />
              <span className="text-[11px] text-[#7A5C38]">
                {enabledCount} enabled slide{enabledCount === 1 ? '' : 's'} · Background:{' '}
                {draft.backgroundMode === 'video' ? 'Video + poster' : 'Image only'}
              </span>
            </div>
            <HeroPreviewFrame
              hero={draft}
              slides={previewSlides}
              device={previewDevice}
              focusSlideId={activeSlideId ?? undefined}
            />
            {!draft.visible && (
              <p className="rounded-lg border border-[#D4A853]/50 bg-[#FEF9E7] px-3 py-2 text-[11px] font-medium text-[#8A5A00]">
                The hero section is currently hidden — it will not appear on the live homepage when
                published.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

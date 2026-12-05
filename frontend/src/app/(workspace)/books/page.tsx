'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Download,
  FileUp,
  Loader2,
  RotateCw,
} from 'lucide-react'
import { DocsHeader } from '@/components/docs/docs-header'
import { EmptyState, ErrorBanner } from '@/components/docs/empty-state'
import { qBtn } from '@/components/docs/ui'
import { pickFile } from '@/components/docs/use-document-creation'
import { ChunkReview } from '@/features/books/chunk-review'
import {
  acceptBookSuggestion,
  dismissBookSuggestion,
  downloadBookExport,
  getBookChunks,
  getBookStatus,
  uploadBook,
} from '@/lib/api/books'
import { faNumber, timeAgo } from '@/lib/documents/format'
import { cn } from '@/lib/utils'
import type { BookChunk, BookDocumentStatus, BookStatus } from '@/types/book'

const RECENT_KEY = 'qalam-books-recent'
const POLL_INTERVAL_MS = 2000
const MAX_RECENT = 20

/** کتاب‌های اخیرِ همین مرورگر؛ تا زمانی که کتاب‌ها دوباره باز شوند. */
interface RecentBook {
  id: string
  title: string
  createdAtUtc?: string
}

const STATUS_LABEL: Record<BookDocumentStatus, string> = {
  Uploaded: 'در صف پردازش',
  Chunking: 'چانک‌بندی',
  Processing: 'پردازش چانک‌ها',
  Ready: 'آماده',
  Failed: 'ناموفق',
}

const STATUS_TONE: Record<BookDocumentStatus, string> = {
  Uploaded: 'bg-q-clarity-soft text-q-clarity',
  Chunking: 'bg-q-clarity-soft text-q-clarity',
  Processing: 'bg-q-clarity-soft text-q-clarity',
  Ready: 'bg-q-brand-soft text-q-brand-ink',
  Failed: 'bg-q-correctness-soft text-q-correctness',
}

function isProcessing(status: BookDocumentStatus): boolean {
  return status === 'Uploaded' || status === 'Chunking' || status === 'Processing'
}

function readRecentBooks(): RecentBook[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.filter((item): item is RecentBook => {
      if (typeof item !== 'object' || item === null) return false
      const candidate = item as Partial<RecentBook>
      return typeof candidate.id === 'string' && typeof candidate.title === 'string'
    })
  } catch {
    return []
  }
}

function writeRecentBooks(items: RecentBook[]): void {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, MAX_RECENT)))
  } catch {
    // دسترسی به حافظهٔ محلی ممکن نیست؛ فهرست فقط در همین نشست می‌ماند.
  }
}

export default function BooksPage() {
  const [recent, setRecent] = useState<RecentBook[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [status, setStatus] = useState<BookStatus | null>(null)
  const [chunks, setChunks] = useState<BookChunk[]>([])
  const [selectedChunkId, setSelectedChunkId] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setRecent(readRecentBooks())
  }, [])

  // وضعیت کتاب انتخاب‌شده؛ تا پایان پردازش هر دو ثانیه یک‌بار تازه می‌شود.
  useEffect(() => {
    if (!activeId) {
      setStatus(null)
      return
    }

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function poll(): Promise<void> {
      try {
        const next = await getBookStatus(activeId as string)
        if (cancelled) return
        setStatus(next)

        if (isProcessing(next.status)) {
          timer = setTimeout(() => void poll(), POLL_INTERVAL_MS)
        }
      } catch (cause) {
        if (cancelled) return
        setError(cause instanceof Error ? cause.message : 'دریافت وضعیت کتاب ناموفق بود.')
      }
    }

    void poll()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [activeId, refreshKey])

  const ready = status?.status === 'Ready'

  // بارگذاری چانک‌ها فقط پس از آماده‌شدن کتاب.
  useEffect(() => {
    if (!activeId || !ready) {
      setChunks([])
      return
    }

    let cancelled = false

    async function load(): Promise<void> {
      try {
        const list = await getBookChunks(activeId as string)
        if (cancelled) return
        setChunks(list)
        setSelectedChunkId(list[0]?.id ?? null)
      } catch (cause) {
        if (cancelled) return
        setError(cause instanceof Error ? cause.message : 'دریافت چانک‌ها ناموفق بود.')
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [activeId, ready])

  const handleUpload = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.docx')) {
      setError('برای خط پردازش کتاب فقط فایل docx پشتیبانی می‌شود.')
      return
    }

    setUploading(true)
    setError(null)
    try {
      const created = await uploadBook(file)
      const entry: RecentBook = {
        id: created.id,
        title: created.title,
        createdAtUtc: created.createdAtUtc,
      }

      setRecent((items) => {
        const next = [entry, ...items.filter((item) => item.id !== entry.id)].slice(0, MAX_RECENT)
        writeRecentBooks(next)
        return next
      })

      setChunks([])
      setSelectedChunkId(null)
      setActiveId(created.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بارگذاری کتاب ناموفق بود.')
    } finally {
      setUploading(false)
    }
  }, [])

  async function handleDecide(suggestionId: string, accept: boolean): Promise<void> {
    const chunk = chunks.find((item) => item.id === selectedChunkId)
    if (!activeId || !chunk) return

    setDecidingId(suggestionId)
    try {
      const result = accept
        ? await acceptBookSuggestion(activeId, chunk.id, suggestionId)
        : await dismissBookSuggestion(activeId, chunk.id, suggestionId)

      setChunks((items) =>
        items.map((item) =>
          item.id === chunk.id
            ? {
                ...item,
                editedText: result.editedText,
                suggestions: item.suggestions.map((suggestion) =>
                  suggestion.id === suggestionId
                    ? { ...suggestion, status: result.status }
                    : suggestion,
                ),
              }
            : item,
        ),
      )
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ثبت تصمیم پیشنهاد ناموفق بود.')
    } finally {
      setDecidingId(null)
    }
  }

  async function handleDownload(): Promise<void> {
    if (!activeId || !status) return

    setDownloading(true)
    try {
      await downloadBookExport(activeId, status.title)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت فایل نهایی ناموفق بود.')
    } finally {
      setDownloading(false)
    }
  }

  const selectedChunk = useMemo(
    () => chunks.find((item) => item.id === selectedChunkId) ?? null,
    [chunks, selectedChunkId],
  )

  const progress = status?.progressPercent ?? 0

  return (
    <>
      <DocsHeader
        title="کتاب‌ها"
        subtitle="بارگذاری فایل Word، پیگیری پردازش و ویرایش فصل‌به‌فصل"
        actions={
          <button
            type="button"
            className={qBtn.primary}
            disabled={uploading}
            onClick={() =>
              pickFile('.docx', (file) => {
                void handleUpload(file)
              })
            }
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
            بارگذاری کتاب
          </button>
        }
      />

      <main className="px-4 pb-20 pt-6 sm:px-6 lg:px-9 lg:pb-16">
        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} onClose={() => setError(null)} />
          </div>
        )}

        {recent.length === 0 && !activeId ? (
          <EmptyState
            icon={BookOpen}
            title="هنوز کتابی بارگذاری نکرده‌اید"
            description="یک فایل docx انتخاب کنید تا به فصل‌های ویرایشی شکسته شود و پیشنهادهای ویرایش آماده گردند."
            action={
              <button
                type="button"
                className={qBtn.primary}
                disabled={uploading}
                onClick={() =>
                  pickFile('.docx', (file) => {
                    void handleUpload(file)
                  })
                }
              >
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
                انتخاب فایل docx
              </button>
            }
          />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="lg:sticky lg:top-16 lg:self-start">
              <p className="mb-2 text-[11.5px] font-bold text-q-soft">کتاب‌های اخیر</p>
              <ul className="space-y-1">
                {recent.map((book) => (
                  <li key={book.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(book.id)}
                      aria-current={activeId === book.id ? 'true' : undefined}
                      className={cn(
                        'w-full rounded-lg px-3 py-2 text-start transition',
                        activeId === book.id
                          ? 'bg-q-hover text-q-ink'
                          : 'text-[#3f4a57] hover:bg-q-hover hover:text-q-ink',
                      )}
                    >
                      <span className="block truncate text-[12.5px] font-semibold">{book.title}</span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-q-faint">
                        {book.createdAtUtc ? timeAgo(book.createdAtUtc) : '—'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            <div className="min-w-0">
              {!activeId || !status ? (
                <div className="rounded-xl border border-dashed border-q-line px-4 py-16 text-center text-[12.5px] text-q-soft">
                  یک کتاب را از فهرست انتخاب کنید یا کتاب تازه‌ای بارگذاری کنید.
                </div>
              ) : (
                <div className="space-y-5">
                  <section className="rounded-xl border border-q-line bg-q-surface p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="min-w-0 truncate text-[17px] font-extrabold text-q-ink">
                        {status.title}
                      </h2>
                      <span
                        className={cn(
                          'rounded-md px-1.5 py-[1px] text-[10.5px] font-semibold',
                          STATUS_TONE[status.status],
                        )}
                      >
                        {STATUS_LABEL[status.status]}
                      </span>

                      <div className="ms-auto flex items-center gap-2">
                        <button
                          type="button"
                          className={qBtn.ghost}
                          onClick={() => setRefreshKey((value) => value + 1)}
                          aria-label="تازه‌سازی وضعیت"
                        >
                          <RotateCw className="size-3.5" />
                          تازه‌سازی
                        </button>
                        <button
                          type="button"
                          className={qBtn.primary}
                          disabled={!ready || downloading}
                          onClick={() => void handleDownload()}
                        >
                          {downloading ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Download className="size-4" />
                          )}
                          دانلود فایل نهایی
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-q-hover">
                        <div
                          className={cn(
                            'h-full rounded-full transition-[width] duration-500',
                            status.status === 'Failed' ? 'bg-q-correctness' : 'bg-q-brand',
                          )}
                          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                        />
                      </div>
                      <span className="w-12 shrink-0 text-end text-[11.5px] font-semibold text-q-soft tabular-nums">
                        {faNumber(progress)}٪
                      </span>
                    </div>

                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-q-faint">
                      <span>
                        چانک‌های پردازش‌شده: {faNumber(status.processedChunks)} از{' '}
                        {faNumber(status.totalChunks)}
                      </span>
                      {isProcessing(status.status) && (
                        <span className="inline-flex items-center gap-1 text-q-clarity">
                          <Loader2 className="size-3.5 animate-spin" />
                          در حال پردازش؛ این صفحه خودکار تازه می‌شود.
                        </span>
                      )}
                      {status.lastEditedChunkIndex >= 0 && (
                        <span>آخرین چانک ویرایش‌شده: {faNumber(status.lastEditedChunkIndex + 1)}</span>
                      )}
                    </p>

                    {status.status === 'Failed' && status.errorMessage && (
                      <p className="mt-2 rounded-lg bg-q-correctness-soft px-3 py-2 text-[12px] text-q-correctness">
                        {status.errorMessage}
                      </p>
                    )}
                  </section>

                  {ready ? (
                    chunks.length === 0 ? (
                      <div className="flex items-center gap-2 rounded-xl border border-dashed border-q-line px-4 py-10 text-[12.5px] text-q-soft">
                        <Loader2 className="size-4 animate-spin" />
                        در حال دریافت فصل‌ها…
                      </div>
                    ) : (
                      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
                        <aside className="lg:sticky lg:top-16 lg:self-start">
                          <p className="mb-2 text-[11.5px] font-bold text-q-soft">
                            فصل‌ها ({faNumber(chunks.length)})
                          </p>
                          <ul className="q-scroll max-h-[70vh] space-y-1 overflow-y-auto pe-1">
                            {chunks.map((chunk) => {
                              const pending = chunk.suggestions.filter(
                                (item) => item.status === 'Pending',
                              ).length
                              const active = chunk.id === selectedChunkId

                              return (
                                <li key={chunk.id}>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedChunkId(chunk.id)}
                                    aria-current={active ? 'true' : undefined}
                                    className={cn(
                                      'w-full rounded-lg border px-2.5 py-2 text-start transition',
                                      active
                                        ? 'border-q-brand/40 bg-q-brand-soft/50'
                                        : 'border-transparent hover:bg-q-hover',
                                    )}
                                  >
                                    <span className="flex items-center gap-1.5">
                                      <span className="text-[10px] font-bold text-q-faint tabular-nums">
                                        {faNumber(chunk.chunkIndex + 1)}
                                      </span>
                                      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-q-ink">
                                        {chunk.chapterTitle || 'بدون عنوان'}
                                      </span>
                                      {pending > 0 && (
                                        <span className="shrink-0 rounded-full bg-q-clarity-soft px-1.5 text-[10px] font-bold text-q-clarity">
                                          {faNumber(pending)}
                                        </span>
                                      )}
                                    </span>
                                    <span className="mt-0.5 block text-[10.5px] text-q-faint">
                                      {faNumber(chunk.wordCount)} واژه
                                    </span>
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        </aside>

                        <div className="min-w-0">
                          {selectedChunk ? (
                            <ChunkReview
                              chunk={selectedChunk}
                              decidingId={decidingId}
                              onDecide={(suggestionId, accept) =>
                                void handleDecide(suggestionId, accept)
                              }
                            />
                          ) : (
                            <div className="rounded-xl border border-dashed border-q-line px-4 py-16 text-center text-[12.5px] text-q-soft">
                              یک فصل را برای ویرایش انتخاب کنید.
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="rounded-xl border border-dashed border-q-line px-4 py-12 text-center text-[12.5px] text-q-soft">
                      فصل‌ها پس از پایان پردازش در همین صفحه نمایش داده می‌شوند.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  )
}

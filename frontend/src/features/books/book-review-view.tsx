'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, Loader2, RotateCw, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { ErrorBanner } from '@/components/docs/empty-state'
import { ConfirmDialog, qBtn } from '@/components/docs/ui'
import { ChunkReview } from '@/features/books/chunk-review'
import { BOOK_STATUS_LABEL, BOOK_STATUS_TONE, isBookProcessing } from '@/features/books/status'
import {
  acceptBookSuggestion,
  deleteBook,
  dismissBookSuggestion,
  downloadBookExport,
  getBookChunks,
  getBookStatus,
} from '@/lib/api/books'
import { faNumber } from '@/lib/documents/format'
import { cn } from '@/lib/utils'
import type { BookChunk, BookStatus } from '@/types/book'

const POLL_INTERVAL_MS = 2000

/**
 * نمای کامل یک کتاب: وضعیت پردازش، ناوبری فصل‌به‌فصل و بررسی پیشنهادهای ویرایشی.
 * پس از آماده‌شدن کتاب، چانک‌ها بارگذاری و اولین فصل انتخاب می‌شود.
 */
export function BookReviewView({ bookId }: { bookId: string }) {
  const router = useRouter()
  const [confirmTrash, setConfirmTrash] = useState(false)
  const [trashing, setTrashing] = useState(false)
  const [status, setStatus] = useState<BookStatus | null>(null)
  const [chunks, setChunks] = useState<BookChunk[]>([])
  const [selectedChunkId, setSelectedChunkId] = useState<string | null>(null)
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [error, setError] = useState<string | null>(null)

  // وضعیت کتاب؛ تا پایان پردازش هر دو ثانیه یک‌بار تازه می‌شود.
  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function poll(): Promise<void> {
      try {
        const next = await getBookStatus(bookId)
        if (cancelled) return
        setStatus(next)

        if (isBookProcessing(next.status)) {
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
  }, [bookId, refreshKey])

  const ready = status?.status === 'Ready'

  // بارگذاری چانک‌ها فقط پس از آماده‌شدن کتاب.
  useEffect(() => {
    if (!ready) {
      setChunks([])
      return
    }

    let cancelled = false

    async function load(): Promise<void> {
      try {
        const list = await getBookChunks(bookId)
        if (cancelled) return
        setChunks(list)
        setSelectedChunkId((current) => current ?? list[0]?.id ?? null)
      } catch (cause) {
        if (cancelled) return
        setError(cause instanceof Error ? cause.message : 'دریافت چانک‌ها ناموفق بود.')
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [bookId, ready, refreshKey])

  const handleDecide = useCallback(
    async (suggestionId: string, accept: boolean): Promise<void> => {
      const chunk = chunks.find((item) => item.id === selectedChunkId)
      if (!chunk) return

      setDecidingId(suggestionId)
      try {
        const result = accept
          ? await acceptBookSuggestion(bookId, chunk.id, suggestionId)
          : await dismissBookSuggestion(bookId, chunk.id, suggestionId)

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
    },
    [bookId, chunks, selectedChunkId],
  )

  async function handleDownload(): Promise<void> {
    if (!status) return
    setDownloading(true)
    try {
      await downloadBookExport(bookId, status.title)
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
  const selectedIndex = chunks.findIndex((chunk) => chunk.id === selectedChunkId)

  async function moveToTrash(): Promise<void> {
    setTrashing(true)
    try {
      await deleteBook(bookId)
      router.replace('/docs')
    } catch (cause) {
      setConfirmTrash(false)
      setError(cause instanceof Error ? cause.message : 'انتقال کتاب به سطل زباله ناموفق بود.')
    } finally {
      setTrashing(false)
    }
  }

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}

      {!status ? (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-q-line px-4 py-12 text-[12.5px] text-q-soft">
          <Loader2 className="size-4 animate-spin" />
          در حال دریافت وضعیت کتاب…
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-q-line bg-q-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 truncate text-[17px] font-extrabold text-q-ink">
                {status.title}
              </h2>
              <span
                className={cn(
                  'rounded-md px-1.5 py-[1px] text-[10.5px] font-semibold',
                  BOOK_STATUS_TONE[status.status],
                )}
              >
                {BOOK_STATUS_LABEL[status.status]}
              </span>

              <div className="ms-auto flex items-center gap-2">
                <button type="button" className={qBtn.danger} onClick={() => setConfirmTrash(true)}>
                  <Trash2 className="size-4" />
                  انتقال به سطل زباله
                </button>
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
              {isBookProcessing(status.status) && (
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
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <button type="button" className={qBtn.outline} disabled={selectedIndex <= 0}
                      onClick={() => setSelectedChunkId(chunks[selectedIndex - 1]?.id ?? null)}>
                      چانک قبلی
                    </button>
                    <span className="text-sm text-q-soft">
                      {faNumber(selectedIndex + 1)} از {faNumber(chunks.length)}
                    </span>
                    <button type="button" className={qBtn.outline} disabled={selectedIndex >= chunks.length - 1}
                      onClick={() => setSelectedChunkId(chunks[selectedIndex + 1]?.id ?? null)}>
                      چانک بعدی
                    </button>
                  </div>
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
        </>
      )}
      <ConfirmDialog
        open={confirmTrash}
        title="انتقال کتاب به سطل زباله"
        description="می‌توانید بعداً کتاب را از سطل زباله بازگردانید."
        confirmLabel="انتقال به سطل زباله"
        busy={trashing}
        onConfirm={() => void moveToTrash()}
        onClose={() => { if (!trashing) setConfirmTrash(false) }}
      />
    </div>
  )
}

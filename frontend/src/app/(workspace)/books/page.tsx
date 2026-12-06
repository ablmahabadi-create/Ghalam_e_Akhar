'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BookOpen, FileUp, Loader2 } from 'lucide-react'
import { DocsHeader, SearchBox } from '@/components/docs/docs-header'
import { EmptyState, ErrorBanner } from '@/components/docs/empty-state'
import { qBtn } from '@/components/docs/ui'
import { FilePickButton } from '@/components/docs/file-pick-button'
import { BookCard } from '@/features/books/book-card'
import { isBookProcessing } from '@/features/books/status'
import { listBooks, uploadBook } from '@/lib/api/books'
import { faNumber } from '@/lib/documents/format'
import type { BookDocumentSummary } from '@/types/book'

const POLL_INTERVAL_MS = 2500

/** فهرست کتاب‌های بارگذاری‌شده؛ بارگذاری فایل جدید و پیگیری پردازش. */
export default function BooksPage() {
  const router = useRouter()
  const [books, setBooks] = useState<BookDocumentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    try {
      setBooks(await listBooks())
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت کتاب‌ها ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // اگر کتابی در حال پردازش باشد، فهرست هر چند ثانیه تازه می‌شود.
  const hasProcessing = useMemo(() => books.some((book) => isBookProcessing(book.status)), [books])

  useEffect(() => {
    if (!hasProcessing) return
    const timer = setTimeout(() => void load(), POLL_INTERVAL_MS)
    return () => clearTimeout(timer)
  }, [hasProcessing, books, load])

  const handleUpload = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.docx')) {
        setError('برای خط پردازش کتاب فقط فایل docx پشتیبانی می‌شود.')
        return
      }

      setUploading(true)
      setError(null)
      try {
        const created = await uploadBook(file)
        router.push(`/books/${created.id}`)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'بارگذاری کتاب ناموفق بود.')
      } finally {
        setUploading(false)
      }
    },
    [router],
  )

  const query = search.trim().toLowerCase()
  const filtered = useMemo(
    () =>
      query.length === 0
        ? books
        : books.filter((book) => book.title.toLowerCase().includes(query)),
    [books, query],
  )

  return (
    <>
      <DocsHeader
        title="کتاب‌ها"
        subtitle={
          loading ? 'در حال بارگذاری…' : `${faNumber(books.length)} کتاب بارگذاری‌شده`
        }
        actions={
          <FilePickButton
            accept=".docx"
            className={qBtn.primary}
            disabled={uploading}
            onPick={(file) => void handleUpload(file)}
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
            بارگذاری کتاب
          </FilePickButton>
        }
        end={<SearchBox value={search} onChange={setSearch} placeholder="جستجوی کتاب" />}
      />

      <main className="px-4 pb-20 pt-6 sm:px-6 lg:px-9 lg:pb-16">
        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} onClose={() => setError(null)} />
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-[182px] animate-pulse rounded-xl border border-q-line bg-q-hover/40"
              />
            ))}
          </div>
        ) : books.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="هنوز کتابی بارگذاری نکرده‌اید"
            description="یک فایل docx انتخاب کنید تا به فصل‌های ویرایشی شکسته شود و پیشنهادهای ویرایش آماده گردند."
            action={
              <FilePickButton
                accept=".docx"
                className={qBtn.primary}
                disabled={uploading}
                onPick={(file) => void handleUpload(file)}
              >
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
                انتخاب فایل docx
              </FilePickButton>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="کتابی پیدا نشد"
            description={`هیچ کتابی با عبارت «${search}» مطابقت نداشت.`}
            action={
              <button type="button" className={qBtn.outline} onClick={() => setSearch('')}>
                پاک‌کردن جستجو
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {filtered.map((book) => (
              <BookCard key={book.id} book={book} onOpen={() => router.push(`/books/${book.id}`)} />
            ))}
          </div>
        )}
      </main>
    </>
  )
}

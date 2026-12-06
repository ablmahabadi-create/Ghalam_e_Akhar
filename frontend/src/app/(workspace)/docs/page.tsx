'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, FileText, FileUp, Loader2, Plus, SearchX } from 'lucide-react'
import { DocsHeader, SearchBox } from '@/components/docs/docs-header'
import { DocCard } from '@/components/docs/doc-card'
import { CardSkeleton, EmptyState, ErrorBanner } from '@/components/docs/empty-state'
import { ConfirmDialog, qBtn } from '@/components/docs/ui'
import { FilePickOverlay } from '@/components/docs/file-pick-button'
import { pickFile, useDocumentCreation } from '@/components/docs/use-document-creation'
import { deleteDocument, downloadDocument, listDocuments } from '@/lib/api/documents'
import { listBooks } from '@/lib/api/books'
import { BookCard } from '@/features/books/book-card'
import { isBookProcessing } from '@/features/books/status'
import { faNumber } from '@/lib/documents/format'
import type { DocumentSummary } from '@/types/document'
import type { BookDocumentSummary } from '@/types/book'

interface DocumentGroup {
  label: string
  items: DocumentSummary[]
}

function dayKey(value: string): number {
  const date = new Date(value)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** گروه‌بندی اسناد به سبک گرامرلی: امروز، دیروز، هفت روز گذشته، پیش‌تر. */
function groupDocuments(documents: DocumentSummary[]): DocumentGroup[] {
  const today = dayKey(new Date().toISOString())
  const day = 86_400_000

  const buckets: DocumentGroup[] = [
    { label: 'امروز', items: [] },
    { label: 'دیروز', items: [] },
    { label: 'هفت روز گذشته', items: [] },
    { label: 'پیش‌تر', items: [] },
  ]

  for (const doc of documents) {
    const stamp = dayKey(doc.updatedAt)
    const diff = Math.round((today - stamp) / day)

    if (diff <= 0) buckets[0]?.items.push(doc)
    else if (diff === 1) buckets[1]?.items.push(doc)
    else if (diff <= 7) buckets[2]?.items.push(doc)
    else buckets[3]?.items.push(doc)
  }

  return buckets.filter((bucket) => bucket.items.length > 0)
}

export default function DocumentsPage() {
  const router = useRouter()
  const { creating, uploading, createDocumentAndOpen, uploadAndOpen } = useDocumentCreation()

  const [documents, setDocuments] = useState<DocumentSummary[]>([])
  const [books, setBooks] = useState<BookDocumentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState<DocumentSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState<string | null>(null)
  const [uploadMenu, setUploadMenu] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [docList, bookList] = await Promise.all([
        listDocuments({ search: query }),
        listBooks().catch(() => [] as BookDocumentSummary[]),
      ])
      setDocuments(docList)
      setBooks(bookList)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت اسناد ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    void load()
  }, [load])

  // اگر کتابی در حال پردازش باشد، فهرست کتاب‌ها هر چند ثانیه تازه می‌شود.
  const hasProcessingBook = useMemo(
    () => books.some((book) => isBookProcessing(book.status)),
    [books],
  )

  useEffect(() => {
    if (!hasProcessingBook) return
    const timer = setTimeout(async () => {
      try {
        setBooks(await listBooks())
      } catch {
        // خطای موقت در تازه‌سازی خودکار نادیده گرفته می‌شود.
      }
    }, 3000)
    return () => clearTimeout(timer)
  }, [hasProcessingBook, books])

  async function handleDownload(doc: DocumentSummary): Promise<void> {
    setDownloading(doc.id)
    try {
      await downloadDocument(doc.id, doc.title)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دانلود سند ناموفق بود.')
    } finally {
      setDownloading(null)
    }
  }

  async function handleDelete(): Promise<void> {
    if (!pendingDelete) return
    setBusy(true)
    try {
      await deleteDocument(pendingDelete.id)
      setDocuments((items) => items.filter((item) => item.id !== pendingDelete.id))
      setPendingDelete(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حذف سند ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const pickUploadFile = (file: File) => {
    setUploadMenu(false)
    void uploadAndOpen(file)
  }

  const isSearching = query.length > 0
  const groups = useMemo(() => groupDocuments(documents), [documents])
  const filteredBooks = useMemo(() => {
    const value = query.trim().toLowerCase()
    return value.length === 0
      ? books
      : books.filter((book) => book.title.toLowerCase().includes(value))
  }, [books, query])

  return (
    <>
      <DocsHeader
        title="اسناد"
        subtitle={
          loading
            ? 'در حال بارگذاری…'
            : `${faNumber(documents.length)} سند · ${faNumber(books.length)} کتاب`
        }
        actions={
          <>
            <button
              type="button"
              className={qBtn.primary}
              disabled={creating}
              onClick={() => void createDocumentAndOpen()}
            >
              {creating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              سند جدید
            </button>

            <div className="relative">
              <button
                type="button"
                className={qBtn.outline}
                disabled={uploading}
                aria-expanded={uploadMenu}
                onClick={() => setUploadMenu((value) => !value)}
              >
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
                آپلود
                <ChevronDown className="size-3.5 text-q-faint" />
              </button>

              {/* منو به سمت راست باز می‌شود تا در موبایل از لبهٔ صفحه بیرون نزند. */}
              {uploadMenu && (
                <div className="absolute end-0 top-10 z-30 w-56 overflow-hidden rounded-[6px] border border-q-line bg-q-surface p-1 shadow-q-md">
                  <span className="relative block">
                    <button
                      type="button"
                      onClick={() => pickFile('.docx,.txt', pickUploadFile)}
                      className="flex w-full items-start gap-2 rounded-[4px] px-2.5 py-2 text-start transition hover:bg-q-hover"
                    >
                      <FileText className="mt-0.5 size-4 text-q-soft" />
                      <span>
                        <span className="block text-[12.5px] font-medium text-q-ink">
                          بارگذاری فایل
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-q-faint" dir="ltr">
                          .docx, .txt
                        </span>
                      </span>
                    </button>
                    <FilePickOverlay accept=".docx,.txt" onPick={pickUploadFile} />
                  </span>
                </div>
              )}
            </div>
          </>
        }
        end={<SearchBox value={search} onChange={setSearch} />}
      />

      <main className="px-4 pb-20 pt-6 sm:px-6 lg:px-9 lg:pb-16">
        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} onClose={() => setError(null)} />
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : documents.length === 0 && filteredBooks.length === 0 ? (
          isSearching ? (
            <EmptyState
              icon={SearchX}
              title="سندی پیدا نشد"
              description={`هیچ سندی با عبارت «${query}» مطابقت نداشت.`}
              action={
                <button type="button" className={qBtn.outline} onClick={() => setSearch('')}>
                  پاک‌کردن جستجو
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={FileText}
              title="هنوز سندی نساخته‌اید"
              description="یک سند تازه بسازید یا فایل Word و متنی خود را بارگذاری کنید."
              action={
                <button
                  type="button"
                  className={qBtn.primary}
                  disabled={creating}
                  onClick={() => void createDocumentAndOpen()}
                >
                  <Plus className="size-4" />
                  سند جدید
                </button>
              }
            />
          )
        ) : (
          <div className="space-y-9">
            {filteredBooks.length > 0 && (
              <section>
                <div className="mb-3 flex items-baseline gap-1.5">
                  <h2 className="text-[12.5px] font-bold text-q-ink">کتاب‌ها</h2>
                  <span className="text-[11.5px] font-medium text-q-faint tabular-nums">
                    {faNumber(filteredBooks.length)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                  {filteredBooks.map((book) => (
                    <BookCard
                      key={book.id}
                      book={book}
                      onOpen={() => router.push(`/books/${book.id}`)}
                    />
                  ))}
                </div>
              </section>
            )}

            {groups.map((group) => (
              <section key={group.label}>
                <div className="mb-3 flex items-baseline gap-1.5">
                  <h2 className="text-[12.5px] font-bold text-q-ink">{group.label}</h2>
                  <span className="text-[11.5px] font-medium text-q-faint tabular-nums">
                    {faNumber(group.items.length)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                  {group.items.map((doc) => (
                    <div key={doc.id} className="relative">
                      <DocCard
                        doc={doc}
                        onOpen={() => router.push(`/editor/${doc.id}`)}
                        onDownload={() => void handleDownload(doc)}
                        onDelete={() => setPendingDelete(doc)}
                      />
                      {downloading === doc.id && (
                        <span className="absolute inset-x-3 bottom-8 rounded bg-q-surface/95 px-1 text-[10px] text-q-soft">
                          در حال آماده‌سازی…
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="انتقال سند به سطل زباله"
        description={`سند «${pendingDelete?.title ?? ''}» به سطل زباله منتقل می‌شود و بعداً قابل بازیابی است.`}
        confirmLabel="انتقال به سطل زباله"
        busy={busy}
        onConfirm={() => void handleDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </>
  )
}

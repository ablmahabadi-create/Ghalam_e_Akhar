'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { BookOpen, Loader2 } from 'lucide-react'
import { DocumentEditor } from '@/components/editor/document-editor'
import { EmptyState } from '@/components/docs/empty-state'
import { qBtn } from '@/components/docs/ui'
import { isBookProcessing, BOOK_STATUS_LABEL } from '@/features/books/status'
import { getBookChunks, getBookStatus, openBookChunkEditor, updateBookProgress } from '@/lib/api/books'
import { ApiError } from '@/lib/api/client'
import { getDocument } from '@/lib/api/documents'
import { faNumber } from '@/lib/documents/format'
import type { BookChunk, BookStatus } from '@/types/book'
import type { DocumentDetail } from '@/types/document'

export default function EditorPage() {
  const { id } = useParams<{ id: string }>()
  return <EditorWorkspace key={id} id={id} />
}

function EditorWorkspace({ id }: { id: string }) {
  const [book, setBook] = useState<BookStatus | null>(null)
  const [chunks, setChunks] = useState<BookChunk[]>([])
  const [chunkIndex, setChunkIndex] = useState(0)
  const [draft, setDraft] = useState<DocumentDetail | null>(null)
  const [revision, setRevision] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [switching, setSwitching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function open() {
      try {
        let status: BookStatus
        try {
          status = await getBookStatus(id)
        } catch (cause) {
          if (!(cause instanceof ApiError) || cause.status !== 404) throw cause
          const legacy = await getDocument(id)
          if (!cancelled) setDraft(legacy)
          return
        }

        if (cancelled) return
        setBook(status)
        if (isBookProcessing(status.status)) {
          timer = setTimeout(() => void open(), 2000)
          return
        }
        if (status.status !== 'Ready') return

        const list = await getBookChunks(id)
        const first = list.findIndex((chunk) => chunk.chunkIndex === status.lastEditedChunkIndex)
        const index = Math.max(0, first)
        const selected = list[index]
        if (!selected) throw new Error('این کتاب چانکی برای ویرایش ندارد.')
        if (cancelled) return

        const initial = await openBookChunkEditor(status.id, selected.id)
        if (cancelled) return
        setChunks(list)
        setChunkIndex(index)
        setDraft(initial)
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'بازکردن ویرایشگر ناموفق بود.')
      }
    }

    void open()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [attempt, id])

  async function selectChunk(index: number, save: () => Promise<boolean>) {
    const selected = chunks[index]
    if (!book || !selected || index === chunkIndex || switching) return
    setSwitching(true)
    setError(null)
    try {
      const next = await openBookChunkEditor(book.id, selected.id)
      if (!(await save())) return
      setChunkIndex(index)
      setDraft(next)
      await updateBookProgress(book.id, selected.chunkIndex)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازکردن چانک ناموفق بود.')
    } finally {
      setSwitching(false)
    }
  }

  if (draft) {
    return (
      <DocumentEditor
        key={`${draft.id}:${revision}`}
        initial={draft}
        book={book ?? undefined}
        bookChunk={chunks[chunkIndex]}
        onBookChunkChange={(updated) => setChunks((items) => items.map((item) => item.id === updated.id ? updated : item))}
        onRestore={(restored) => {
          setDraft(restored)
          setRevision((value) => value + 1)
        }}
        renderNavigation={book ? (save) => (
          <nav aria-label="چانک‌های کتاب" className="q-no-print shrink-0 border-b border-q-line bg-q-surface px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span title={book.title} className="w-full truncate text-xs font-semibold text-q-ink sm:w-auto sm:max-w-48">
                {book.title}
              </span>
              <button type="button" className={qBtn.outline} disabled={switching || chunkIndex === 0}
                onClick={() => void selectChunk(chunkIndex - 1, save)}>چانک قبلی</button>
              <select
                aria-label="انتخاب چانک"
                className="h-8 min-w-0 flex-1 rounded border border-q-line bg-q-surface px-2 text-xs text-q-ink"
                value={chunkIndex}
                disabled={switching}
                onChange={(event) => void selectChunk(Number(event.target.value), save)}
              >
                {chunks.map((chunk, index) => (
                  <option key={chunk.id} value={index}>
                    {faNumber(index + 1)} از {faNumber(chunks.length)} — {chunk.chapterTitle || 'بدون عنوان'}
                  </option>
                ))}
              </select>
              <button type="button" className={qBtn.outline} disabled={switching || chunkIndex >= chunks.length - 1}
                onClick={() => void selectChunk(chunkIndex + 1, save)}>چانک بعدی</button>
              {switching && <Loader2 className="size-4 animate-spin text-q-brand" aria-label="در حال بازکردن چانک" />}
            </div>
            {error && <p role="alert" className="mt-2 text-xs text-q-correctness">{error}</p>}
          </nav>
        ) : undefined}
      />
    )
  }

  const failed = error ?? (book?.status === 'Failed' ? book.errorMessage || 'پردازش کتاب ناموفق بود.' : null)
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-4">
      <div><Link href="/docs" className={qBtn.outline}>بازگشت به کتاب‌ها</Link></div>
      {failed ? (
        <EmptyState icon={BookOpen} title="ویرایشگر باز نشد" description={failed}
          action={<button type="button" className={qBtn.outline} onClick={() => {
            setError(null)
            setBook(null)
            setAttempt((value) => value + 1)
          }}>تلاش دوباره</button>}
        />
      ) : (
        <section role="status" className="rounded-xl border border-q-line bg-q-surface p-5 text-sm text-q-soft">
          <h1 className="mb-2 font-bold text-q-ink">{book?.title ?? 'ویرایشگر قلم آخر'}</h1>
          <p className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" />
            {book && isBookProcessing(book.status)
              ? `${BOOK_STATUS_LABEL[book.status]} — ${faNumber(book.progressPercent)}٪`
              : 'در حال بازکردن ویرایشگر…'}
          </p>
        </section>
      )}
    </main>
  )
}

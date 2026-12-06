'use client'

import { BookOpen } from 'lucide-react'
import { faNumber, timeAgo } from '@/lib/documents/format'
import { cn } from '@/lib/utils'
import { BOOK_STATUS_LABEL, BOOK_STATUS_TONE, isBookProcessing } from './status'
import type { BookDocumentSummary } from '@/types/book'

/** کارت کتاب در فهرست اسناد/کتاب‌ها؛ با وضعیت پردازش و درصد چانک‌بندی. */
export function BookCard({
  book,
  onOpen,
}: {
  book: BookDocumentSummary
  onOpen: () => void
}) {
  const progress =
    book.totalChunks > 0 ? Math.round((book.processedChunks / book.totalChunks) * 100) : 0

  return (
    <article className="group relative flex h-full min-h-[182px] w-full flex-col rounded-xl border border-q-line bg-q-surface p-3.5 transition duration-150 hover:border-[#c6ccd5] hover:shadow-q-sm focus-within:border-q-brand">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-md border border-q-line px-1.5 py-[1px] text-[10px] font-medium leading-4 text-q-soft">
          <BookOpen className="size-3" />
          کتاب
        </span>
        <span
          className={cn(
            'rounded-md px-1.5 py-[1px] text-[10px] font-semibold',
            BOOK_STATUS_TONE[book.status],
          )}
        >
          {BOOK_STATUS_LABEL[book.status]}
        </span>
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="mt-2 flex min-h-0 flex-1 flex-col text-start focus-visible:outline-none"
      >
        <h3 className="line-clamp-2 text-[13.5px] font-bold leading-6 text-q-ink">
          {book.title || 'کتاب بدون عنوان'}
        </h3>

        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-q-hover">
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-500',
              book.status === 'Failed' ? 'bg-q-correctness' : 'bg-q-brand',
            )}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-q-soft">
          {book.totalChunks > 0
            ? `${faNumber(book.processedChunks)} از ${faNumber(book.totalChunks)} چانک`
            : 'در انتظار چانک‌بندی'}
        </p>
      </button>

      <div className="mt-auto flex items-center gap-1.5 pt-3 text-[10.5px] leading-4 text-q-faint">
        <span className="size-1 shrink-0 rounded-full bg-current opacity-60" aria-hidden="true" />
        <span className="truncate">
          {isBookProcessing(book.status)
            ? 'در حال پردازش…'
            : `بارگذاری ${timeAgo(book.createdAtUtc)}`}
        </span>
      </div>
    </article>
  )
}

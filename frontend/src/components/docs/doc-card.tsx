'use client'

import { Download, FileText, RotateCcw, Trash2 } from 'lucide-react'
import { KebabMenu, type MenuAction } from '@/components/docs/kebab-menu'
import { timeAgo } from '@/lib/documents/format'
import type { DocumentSummary } from '@/types/document'

/**
 * کارت سند، هم‌اندازه و هم‌چیدمان کارت‌های گرامرلی:
 * برچسب نوع در بالا، عنوان، پیش‌نمایش و زمان ویرایش در پایین.
 */
export function DocCard({
  doc,
  trash = false,
  onOpen,
  onDownload,
  onDelete,
  onRestore,
}: {
  doc: DocumentSummary
  trash?: boolean
  onOpen: () => void
  onDownload: () => void
  onDelete: () => void
  onRestore?: () => void
}) {
  const actions: MenuAction[] = trash
    ? [
        {
          label: 'بازگردانی از سطل زباله',
          icon: <RotateCcw className="size-3.5" />,
          onSelect: () => onRestore?.(),
        },
        {
          label: 'حذف دائمی',
          icon: <Trash2 className="size-3.5" />,
          onSelect: onDelete,
          tone: 'danger',
        },
      ]
    : [
        { label: 'بازکردن سند', icon: <FileText className="size-3.5" />, onSelect: onOpen },
        { label: 'دانلود docx.', icon: <Download className="size-3.5" />, onSelect: onDownload },
        {
          label: 'انتقال به سطل زباله',
          icon: <Trash2 className="size-3.5" />,
          onSelect: onDelete,
          tone: 'danger',
        },
      ]

  return (
    <article className="group relative flex h-[182px] w-[178px] flex-col rounded-[4px] border border-q-line bg-q-surface p-3 transition hover:border-[#c6ccd5] hover:shadow-q-sm">
      <div className="flex items-center justify-between">
        <span className="rounded-[4px] border border-q-line px-1.5 py-[1px] text-[10px] leading-4 text-q-soft">
          {trash ? 'در سطل زباله' : 'کلاسیک'}
        </span>
        <KebabMenu actions={actions} label={`کنش‌های ${doc.title}`} />
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="mt-1.5 flex min-h-0 flex-1 flex-col text-start focus-visible:outline-none"
      >
        <h3 className="line-clamp-2 text-[13px] font-semibold leading-5 text-q-ink">
          {doc.title || 'سند بدون عنوان'}
        </h3>
        <p className="mt-1 line-clamp-3 text-[11.5px] leading-5 text-q-soft">
          {doc.preview || 'این سند هنوز متنی ندارد.'}
        </p>
      </button>

      <div className="mt-2 text-[10.5px] text-q-faint">
        <span className="truncate">
          {trash && doc.deletedAt ? `حذف ${timeAgo(doc.deletedAt)}` : `ویرایش ${timeAgo(doc.updatedAt)}`}
        </span>
      </div>
    </article>
  )
}

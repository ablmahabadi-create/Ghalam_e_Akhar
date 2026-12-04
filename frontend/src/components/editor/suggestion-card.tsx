'use client'

import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORY_META } from '@/lib/documents/categories'
import type { DocumentSuggestion, SuggestionSeverity } from '@/types/document'

const SEVERITY_DOT: Record<SuggestionSeverity, string> = {
  High: 'var(--q-correctness)',
  Medium: '#d9a03a',
  Low: 'var(--q-faint)',
}

/**
 * کارت پیشنهاد به سبک گرامرلی: زمینهٔ آبی روشن، برچسب کوچک بالا،
 * متن اصلاح و دکمه‌های پذیرش/رد در هاور یا حالت بازشده.
 */
export function SuggestionCard({
  suggestion,
  expanded,
  active,
  busy,
  onExpand,
  onActivate,
  onAccept,
  onDismiss,
}: {
  suggestion: DocumentSuggestion
  expanded: boolean
  active: boolean
  busy: boolean
  onExpand: () => void
  onActivate: () => void
  onAccept: () => void
  onDismiss: () => void
}) {
  const meta = CATEGORY_META[suggestion.categoryKey]
  const Icon = meta.icon
  const isDeletion = suggestion.suggestedText.length === 0

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onExpand}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onExpand()
        }
      }}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      aria-expanded={expanded}
      className={cn(
        'group cursor-pointer rounded-[4px] p-2.5 text-start transition',
        expanded
          ? 'bg-q-surface shadow-q-sm ring-1 ring-q-line'
          : 'bg-[var(--q-suggestion)] hover:bg-q-surface hover:shadow-q-sm hover:ring-1 hover:ring-q-line',
        active && !expanded && 'ring-1 ring-[#c9d7f5]',
      )}
    >
      <div className="flex items-center gap-1.5">
        <Icon className="size-3.5 shrink-0" style={{ color: meta.color }} />
        <span className="truncate text-[11px] text-q-soft">{suggestion.title}</span>
        <Info className="size-3 shrink-0 text-q-faint/70" />
        <span
          className="ms-auto size-1.5 shrink-0 rounded-full"
          style={{ background: SEVERITY_DOT[suggestion.severity] }}
          title={suggestion.severity === 'High' ? 'مهم' : suggestion.severity === 'Medium' ? 'متوسط' : 'کم'}
        />
      </div>

      <p className={cn('mt-1.5 text-[12.5px] leading-6 text-q-ink', expanded ? '' : 'line-clamp-2')}>
        <span className="text-q-soft">{suggestion.originalText}</span>
        <span className="mx-1 text-q-faint">←</span>
        <span className="font-medium text-q-brand-ink">
          {isDeletion ? 'حذف شود' : suggestion.suggestedText}
        </span>
      </p>

      <div className={cn('mt-2 items-center gap-1', expanded ? 'flex' : 'hidden group-hover:flex')}>
        <button
          type="button"
          disabled={busy}
          onClick={(event) => {
            event.stopPropagation()
            onAccept()
          }}
          className="inline-flex h-7 items-center rounded-[4px] bg-q-brand px-3 text-[11.5px] font-semibold text-white transition hover:bg-[#0fab86] disabled:opacity-60"
        >
          {busy ? '…' : 'پذیرش'}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={(event) => {
            event.stopPropagation()
            onDismiss()
          }}
          className="inline-flex h-7 items-center rounded-[4px] px-2 text-[11.5px] text-q-soft transition hover:bg-q-hover hover:text-q-ink disabled:opacity-60"
        >
          رد کردن
        </button>
      </div>

      {expanded && (
        <p className="mt-2 border-t border-q-line pt-2 text-[11px] leading-5 text-q-soft">
          {suggestion.explanation}
        </p>
      )}
    </div>
  )
}

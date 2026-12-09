'use client'

import { useId } from 'react'
import { Check, ChevronDown, Info, Minus, Plus, ShieldOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORY_META } from '@/lib/documents/categories'
import { changeLabel, suggestionPreview } from '@/lib/documents/suggestion-preview'
import type { EditorTextMap } from '@/lib/documents/text-map'
import type { DocumentSuggestion } from '@/types/document'

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-q-brand'

export function SuggestionCard({
  suggestion,
  textMap,
  expanded,
  active,
  busy,
  onExpand,
  onActivate,
  onAccept,
  onDismiss,
  onException,
}: {
  suggestion: DocumentSuggestion
  textMap: EditorTextMap | null
  expanded: boolean
  active: boolean
  busy: boolean
  onExpand: () => void
  onActivate: () => void
  onAccept: () => void
  onDismiss: () => void
  /** وقتی کتاب مشخص است: این عبارت دیگر در همین کتاب پیشنهاد نگیرد. */
  onException?: () => void
}) {
  const detailsId = useId()
  const meta = CATEGORY_META[suggestion.categoryKey]
  const Icon = meta.icon
  const isDeletion = suggestion.suggestedText.length === 0
  const { before, after } = suggestionPreview(textMap, suggestion)
  const originalLabel = changeLabel(suggestion.originalText)
  const proposedLabel = changeLabel(suggestion.suggestedText)
  const renderExcerpt = (value: string, fallback: string) => {
    if (!(before + value + after).replace(/[\s\u200c]/gu, '')) return fallback
    return <>{before}<mark className="bg-transparent font-bold text-inherit underline decoration-q-brand underline-offset-4">{value}</mark>{after}</>
  }

  return (
    <article
      onMouseEnter={onActivate}
      onFocus={onActivate}
      aria-busy={busy}
      className={cn(
        'rounded-xl border bg-q-surface transition-colors motion-reduce:transition-none',
        expanded || active ? 'border-q-brand shadow-q-sm' : 'border-q-line hover:border-q-brand/50',
      )}
    >
      <button
        type="button"
        onClick={onExpand}
        aria-expanded={expanded}
        aria-controls={detailsId}
        className={cn('block w-full rounded-xl p-3 text-start', focusRing)}
      >
        <span className="flex items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-q-hover">
            <Icon aria-hidden="true" className="size-4" style={{ color: meta.color }} />
          </span>
          <span className="min-w-0 flex-1 break-words text-sm font-semibold leading-6 text-q-ink">
            {suggestion.title}
          </span>
          {suggestion.severity === 'High' && (
            <span className="shrink-0 rounded-full bg-q-hover px-2 py-0.5 text-xs text-q-ink">مهم</span>
          )}
          <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-q-soft', expanded && 'rotate-180')} />
        </span>
        {!expanded && (
          <span className="mt-2 block rounded-lg bg-q-brand-soft px-3 py-2 text-q-ink">
            <span className="block text-xs font-medium text-q-soft">نسخهٔ پیشنهادی</span>
            <span dir="auto" className="line-clamp-2 whitespace-pre-wrap break-words text-sm leading-6">
              {renderExcerpt(suggestion.suggestedText, proposedLabel ?? 'حذف این بخش')}
            </span>
          </span>
        )}
      </button>

      <div id={detailsId} hidden={!expanded} className="px-3 pb-3">
        {expanded && (
          <>
            <dl className="space-y-2">
              <div className="rounded-lg border border-q-line bg-q-hover px-3 py-2">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-q-soft">
                  <Minus aria-hidden="true" className="size-3.5" />
                  متن فعلی
                </dt>
                <dd dir="auto" className="mt-1 whitespace-pre-wrap break-words text-start text-sm leading-7 text-q-ink">
                  {renderExcerpt(suggestion.originalText, originalLabel ?? 'محل افزودن متن')}
                </dd>
                {originalLabel && <dd className="mt-1 text-xs text-q-soft">بخش تغییر: {originalLabel}</dd>}
              </div>
              <div className="rounded-lg bg-q-brand-soft px-3 py-2">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-q-soft">
                  <Plus aria-hidden="true" className="size-3.5" />
                  نسخهٔ پیشنهادی
                </dt>
                <dd dir="auto" className="mt-1 whitespace-pre-wrap break-words text-start text-sm font-semibold leading-7 text-q-ink">
                  {renderExcerpt(suggestion.suggestedText, proposedLabel ?? 'حذف این بخش')}
                </dd>
                {(proposedLabel || isDeletion) && (
                  <dd className="mt-1 text-xs text-q-soft">{isDeletion ? 'بخش مشخص‌شده حذف می‌شود.' : 'بخش تغییر: ' + proposedLabel}</dd>
                )}
              </div>
            </dl>
            {suggestion.explanation?.trim() && (
              <div className="mt-3 flex items-start gap-2 text-q-soft">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-q-ink">چرا این تغییر؟</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-6">{suggestion.explanation}</p>
                </div>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-q-line pt-3">
              <button
                type="button"
                disabled={busy}
                onClick={onAccept}
                className={cn('inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-q-ink px-3 text-xs font-semibold text-q-surface hover:opacity-90 disabled:opacity-60', focusRing)}
              >
                <Check aria-hidden="true" className="size-4" />
                {busy ? 'در حال ثبت…' : isDeletion ? 'حذف از متن' : 'اعمال پیشنهاد'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onDismiss}
                className={cn('min-h-11 flex-1 rounded-lg border border-q-line px-3 text-xs font-semibold text-q-ink hover:bg-q-hover disabled:opacity-60', focusRing)}
              >
                حفظ متن فعلی
              </button>
            </div>
            {onException && (
              <div className="mt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onException}
                  className={cn(
                    'inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-q-line bg-q-canvas px-3 text-xs font-medium text-q-soft transition-colors hover:border-q-brand/60 hover:text-q-brand-ink disabled:opacity-60',
                    focusRing,
                  )}
                >
                  <ShieldOff aria-hidden="true" className="size-4" />
                  این عبارت در این کتاب استثنا شود
                </button>
                <p className="mt-1.5 text-[10.5px] leading-5 text-q-faint">
                  بعد از این، برای همین عبارت در این کتاب پیشنهادی نشان داده نمی‌شود. از «شیوه‌نامهٔ کتاب» می‌توانید بازگردانید.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </article>
  )
}

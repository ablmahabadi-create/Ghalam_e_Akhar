'use client'

import { CheckCheck, ClipboardCheck, PenLine, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORY_META, CATEGORY_ORDER, countByCategory } from '@/lib/documents/categories'
import { SuggestionCard } from '@/components/editor/suggestion-card'
import { AiTab } from '@/components/editor/ai-tab'
import { InsightsTab } from '@/components/editor/insights-tab'
import { goalsSummary } from '@/components/editor/goals-dialog'
import { faNumber } from '@/lib/documents/format'
import type { CategoryKey, DocumentGoals, DocumentSuggestion } from '@/types/document'

export type PanelTab = 'suggestions' | 'ai' | 'insights'

const TABS: { value: PanelTab; label: string; icon: typeof ClipboardCheck }[] = [
  { value: 'suggestions', label: 'بررسی پیشنهادها', icon: ClipboardCheck },
  { value: 'ai', label: 'نگارش با هوش مصنوعی', icon: PenLine },
  { value: 'insights', label: 'بررسی سرقت و AI', icon: ShieldCheck },
]

/**
 * ستون کناری پیشنهادها، قرینهٔ پنل گرامرلی در RTL:
 * سه تب بالا، چهار دستهٔ رنگی، برچسب گروه و کارت‌های پیشنهاد.
 */
export function SuggestionPanel({
  tab,
  onTabChange,
  suggestions,
  filteredSuggestions,
  score,
  goals,
  activeCategory,
  onCategoryChange,
  expandedId,
  activeId,
  busyId,
  onExpand,
  onActivate,
  onAccept,
  onDismiss,
  onApplyRewrite,
  documentId,
  className,
}: {
  tab: PanelTab
  onTabChange: (tab: PanelTab) => void
  suggestions: DocumentSuggestion[]
  filteredSuggestions: DocumentSuggestion[]
  score: number
  goals: DocumentGoals
  activeCategory: CategoryKey | null
  onCategoryChange: (key: CategoryKey | null) => void
  expandedId: string | null
  activeId: string | null
  busyId: string | null
  onExpand: (id: string) => void
  onActivate: (id: string) => void
  onAccept: (suggestion: DocumentSuggestion) => void
  onDismiss: (suggestion: DocumentSuggestion) => void
  onApplyRewrite: (text: string) => Promise<void>
  documentId: string
  className?: string
}) {
  const counts = countByCategory(suggestions)
  const total = suggestions.length

  return (
    <aside className={cn('flex h-full min-h-0 flex-col bg-q-surface', className)}>
      <div className="grid shrink-0 grid-cols-3 border-b border-q-line">
        {TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.value

          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onTabChange(item.value)}
              role="tab"
              aria-selected={active}
              className={cn(
                'relative flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] leading-4 transition',
                active ? 'text-q-brand-ink' : 'text-q-soft hover:text-q-ink',
              )}
            >
              <Icon className="size-[17px]" />
              <span className="line-clamp-2 text-center">{item.label}</span>
              {active && <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-q-brand" />}
            </button>
          )
        })}
      </div>

      {tab === 'suggestions' && (
        <>
          <div className="shrink-0 px-4 pb-2 pt-3">
            <h2 className="text-[15px] font-semibold text-q-ink">
              بررسی پیشنهادها{' '}
              <span className="font-normal text-q-soft tabular-nums">({faNumber(total)})</span>
            </h2>
            <p className="mt-1 truncate text-[10.5px] text-q-faint">
              امتیاز {faNumber(score)} · {goalsSummary(goals)}
            </p>
          </div>

          <div className="grid shrink-0 grid-cols-4 border-b border-q-line">
            {CATEGORY_ORDER.map((key) => {
              const meta = CATEGORY_META[key]
              const active = activeCategory === key

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onCategoryChange(active ? null : key)}
                  aria-pressed={active}
                  className={cn(
                    'relative flex h-9 items-center justify-center gap-1 text-[11px] transition',
                    active ? 'font-semibold text-q-ink' : 'text-q-soft hover:text-q-ink',
                  )}
                >
                  {meta.label}
                  <span className="text-[9px] tabular-nums text-q-faint">{counts[key]}</span>
                  <span
                    className="absolute inset-x-1.5 bottom-0 h-[2.5px] rounded-t"
                    style={{ background: meta.color, opacity: active ? 1 : 0.75 }}
                  />
                </button>
              )
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 px-3 pb-1.5 pt-3">
            <span className="text-[11px] text-[#c99a2e]">✦</span>
            <span className="text-[12px] font-semibold text-q-ink">پیشنهادهای قلم آخر</span>
            <span className="rounded-[3px] bg-[#f0f2f5] px-1.5 py-px text-[10px] font-semibold tabular-nums text-q-soft">
              {faNumber(filteredSuggestions.length)}
            </span>
          </div>

          <div className="q-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 pb-6 pt-1">
            {filteredSuggestions.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <span className="flex size-11 items-center justify-center rounded-full bg-q-brand-soft text-q-brand-ink">
                  <CheckCheck className="size-5" />
                </span>
                <p className="mt-3 text-[12.5px] font-semibold text-q-ink">متن پاکیزه است</p>
                <p className="mt-1 text-[11px] leading-5 text-q-soft">
                  {total === 0
                    ? 'موردی برای اصلاح پیدا نشد.'
                    : 'در این دسته پیشنهاد بازی نداریم.'}
                </p>
              </div>
            ) : (
              filteredSuggestions.map((suggestion) => (
                <div key={suggestion.id} data-card-anchor={suggestion.id}>
                  <SuggestionCard
                    suggestion={suggestion}
                    expanded={expandedId === suggestion.id}
                    active={activeId === suggestion.id}
                    busy={busyId === suggestion.id}
                    onExpand={() => onExpand(suggestion.id)}
                    onActivate={() => onActivate(suggestion.id)}
                    onAccept={() => onAccept(suggestion)}
                    onDismiss={() => onDismiss(suggestion)}
                  />
                </div>
              ))
            )}
          </div>
        </>
      )}

      {tab === 'ai' && (
        <div className="q-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <AiTab documentId={documentId} onApply={onApplyRewrite} />
        </div>
      )}

      {tab === 'insights' && (
        <div className="q-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <InsightsTab documentId={documentId} />
        </div>
      )}
    </aside>
  )
}

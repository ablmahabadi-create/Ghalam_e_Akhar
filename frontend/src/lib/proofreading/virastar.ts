import { diffChars } from 'diff'
import createVirastar from '@nekofar/virastar'
import { changeLabel } from '@/lib/documents/suggestion-preview'
import type { DocumentSuggestion } from '@/types/document'

const virastar = createVirastar()
export const VIRASTAR_RULE = 'nekofar-virastar'

function describeChange(original: string, suggested: string) {
  const before = changeLabel(original)
  const after = changeLabel(suggested)
  if (after === 'نیم‌فاصله') return { title: 'اصلاح نیم‌فاصله', explanation: 'نیم‌فاصله اجزای واژه را جدا می‌کند و آن‌ها را در یک واژه نگه می‌دارد.' }
  if (before || after) return {
    title: 'اصلاح فاصله‌گذاری',
    explanation: !suggested ? 'فاصله یا شکست خط اضافه از متن برداشته می‌شود.'
      : !original ? 'برای جدا شدن بخش‌های متن، فاصله یا شکست خط اضافه می‌شود.'
        : 'فاصله‌گذاری این بخش یکدست می‌شود.',
  }
  if (/^[\p{P}]+$/u.test(original + suggested)) return {
    title: 'اصلاح نشانه‌گذاری',
    explanation: 'نشانهٔ نگارشی این بخش تغییر می‌کند. هر دو نسخه را در متن مقایسه کنید.',
  }
  if (/[يكى]/u.test(original) && /[یک]/u.test(suggested)) return {
    title: 'یکدست‌سازی حروف فارسی',
    explanation: 'شکل عربی حرف با شکل فارسی آن جایگزین می‌شود.',
  }
  return { title: 'اصلاح نگارشی', explanation: '' }
}

type ProtectedRange = { start: number; end: number }

function mergeProtectedRanges(text: string, ranges: ProtectedRange[]): ProtectedRange[] {
  const sorted = ranges
    .filter(({ start, end }) => Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= text.length)
    .map(({ start, end }) => ({ start, end }))
    .sort((left, right) => left.start - right.start || left.end - right.end)
  const merged: ProtectedRange[] = []
  for (const range of sorted) {
    const last = merged.at(-1)
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end)
    else merged.push(range)
  }
  return merged
}

function processWithProtectedRanges(text: string, ranges: ProtectedRange[], contextualPrefixes: boolean): string {
  const process = (value: string) => virastar.process(value, contextualPrefixes ? { replacePrefixSpacing: false } : undefined)
  if (ranges.length === 0) return process(text)

  let result = ''
  let cursor = 0
  let prefix = 'QALAMPROTECTED'
  while (text.includes(prefix)) prefix += 'X'
  const replacements: { token: string; original: string }[] = []

  for (const [index, range] of ranges.entries()) {
    if (range.start < cursor) continue
    const suffix = String(index).replace(/\d/g, (digit) => 'ABCDEFGHIJ'.charAt(Number(digit)))
    const token = `${prefix}${suffix}LOCK`
    result += text.slice(cursor, range.start) + token
    replacements.push({ token, original: text.slice(range.start, range.end) })
    cursor = range.end
  }

  result = process(result + text.slice(cursor))
  for (const replacement of replacements) result = result.replace(replacement.token, () => replacement.original)
  return result
}

export function proofreadWithVirastar(
  text: string,
  protectedRanges: ProtectedRange[] = [],
  contextualPrefixes = false,
): DocumentSuggestion[] {
  if (!text) return []

  const ranges = mergeProtectedRanges(text, protectedRanges)
  const corrected = processWithProtectedRanges(text, ranges, contextualPrefixes)
  if (corrected === text) return []

  const suggestions: DocumentSuggestion[] = []
  let offset = 0
  let group: { start: number; original: string; suggested: string } | null = null

  const flush = () => {
    if (!group || (group.original === '' && group.suggested === '')) return
    const index = suggestions.length
    suggestions.push({
      id: `virastar-${group.start}-${index}`,
      category: 'Correctness',
      categoryKey: 'correctness',
      status: 'Pending',
      severity: 'Medium',
      ...describeChange(group.original, group.suggested),
      ruleId: VIRASTAR_RULE,
      startOffset: group.start,
      endOffset: group.start + group.original.length,
      originalText: group.original,
      suggestedText: group.suggested,
    })
    group = null
  }

  for (const part of diffChars(text, corrected)) {
    if (!part.added && !part.removed) {
      flush()
      offset += part.value.length
      continue
    }

    if (!group) group = { start: offset, original: '', suggested: '' }
    if (part.removed) {
      group.original += part.value
      offset += part.value.length
    } else if (part.added) {
      group.suggested += part.value
    }
  }
  flush()

  // Diff alignment can otherwise place an edit inside repeated protected text,
  // even though the placeholder was restored unchanged. Fail closed at boundaries.
  return suggestions.filter((item) => !ranges.some(({ start, end }) =>
    item.startOffset === item.endOffset
      ? item.startOffset >= start && item.startOffset <= end
      : item.startOffset < end && item.endOffset > start))
}

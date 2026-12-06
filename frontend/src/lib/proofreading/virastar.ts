import { diffChars } from 'diff'
import createVirastar from '@nekofar/virastar'
import type { DocumentSuggestion } from '@/types/document'

const virastar = createVirastar()

type ProtectedRange = { start: number; end: number }

function processWithProtectedRanges(text: string, protectedRanges: ProtectedRange[]): string {
  const ranges = protectedRanges
    .filter((range) => range.start >= 0 && range.end > range.start && range.end <= text.length)
    .sort((left, right) => left.start - right.start)
  if (ranges.length === 0) return virastar.process(text)

  let result = ''
  let cursor = 0
  const replacements: { token: string; original: string }[] = []

  for (const [index, range] of ranges.entries()) {
    if (range.start < cursor) continue
    const token = `\uE000QALAM${index}LOCK\uE001`
    result += virastar.process(text.slice(cursor, range.start)) + token
    replacements.push({ token, original: text.slice(range.start, range.end) })
    cursor = range.end
  }

  result += virastar.process(text.slice(cursor))
  for (const replacement of replacements) result = result.replace(replacement.token, replacement.original)
  return result
}

export function proofreadWithVirastar(
  text: string,
  protectedRanges: ProtectedRange[] = [],
): DocumentSuggestion[] {
  if (!text) return []

  const corrected = processWithProtectedRanges(text, protectedRanges)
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
      title: 'اصلاح نگارشی Virastar',
      ruleId: 'nekofar-virastar',
      startOffset: group.start,
      endOffset: group.start + group.original.length,
      originalText: group.original,
      suggestedText: group.suggested,
      explanation: 'پیشنهاد بر اساس قواعد کتابخانهٔ @nekofar/virastar تولید شده است.',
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

  return suggestions
}

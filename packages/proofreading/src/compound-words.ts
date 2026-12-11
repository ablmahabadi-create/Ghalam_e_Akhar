import type { EditorTextMap } from './text-map'
import type { ChapterSuggestion } from './types'
import { compactPersianWord as compact, type PersianLexicon } from './persian-lexicon'

export const COMPOUND_WORD_RULE = 'persian-compound-word'

const tokenPattern = /(?=\p{Script=Arabic})\p{L}/u
const wordPattern = /[\\p{L}\\p{M}\\p{N}\\u200c]+/gu
const gapPattern = /^[\\p{Zs}\\t]+$/u
const pluralPattern = /^(هایشان|هایمان|هایتان|هایش|هایم|هایت|هایی|های|ها)$/u
const nonJoiningEnd = /[اآأإدرزژوؤ]\\p{M}*$/u

/** Only propose plural spacing for bases supported by the lexicon. */
export function isKnownPluralBase(word: string, lexicon?: PersianLexicon): boolean {
  if (!lexicon) return false
  const normalized = compact(word)
  if (lexicon.nominal.has(word) || lexicon.nominal.has(normalized)) return true
  const compound = lexicon.compounds.get(normalized)
  return compound !== undefined && compact(compound.form) === normalized
}

function touchesAmbiguousGap(item: ChapterSuggestion, gaps: { start: number; end: number }[]): boolean {
  if (!/^[\\s\\u200c]*$/u.test(item.originalText + item.suggestedText)) return false
  return gaps.some(({ start, end }) => item.startOffset < end && item.endOffset > start ||
    item.startOffset === item.endOffset && item.startOffset >= start && item.startOffset <= end)
}

/** Local book/editor pipeline. Offsets refer to the input text in UTF-16 code units. */
export function proofreadBookText(
  { text, protectedRanges }: Pick<EditorTextMap, 'text' | 'protectedRanges'>,
  lexicon?: PersianLexicon,
  style?: Pick<BookStyleGuide, 'virastarEnabled' | 'compoundsEnabled' | 'protectedTerms'>,
): ChapterSuggestion[] {
  // A trailing editor block separator is not part of the proofread text.
  // Other positions are unchanged, so returned offsets still refer to the input.
  const source = text.replace(/\\n$/, '')
  const protectedText = [...protectedRanges, ...findAddressRanges(source), ...protectedTermRanges(source, style?.protectedTerms ?? [])]
  const compounds = style?.compoundsEnabled === false ? [] : findCompoundSuggestions({ text: source, protectedRanges: protectedText }, lexicon)
  const gaps = ambiguousPluralGaps(source, lexicon)
  const virastar = style?.virastarEnabled === false ? [] : proofreadWithVirastar(source, protectedText, true)
  return [
    ...compounds,
    ...virastar.filter((item) =>
      !preservesLexicalHalfSpace(source, item, lexicon) &&
      !touchesAmbiguousGap(item, gaps) &&
      !compounds.some((compound) => suggestionsOverlap(compound, item)),
    ).filter((item) => !protectedText.some((range) =>
      item.startOffset < range.end && item.endOffset > range.start ||
      item.startOffset === item.endOffset && item.startOffset > range.start && item.startOffset < range.end,
    )),
  ]
}

/** Half-open ranges; an insertion at the start of another edit also conflicts. */
export function suggestionsOverlap(first: ChapterSuggestion, second: ChapterSuggestion): boolean {
  if (first.startOffset === second.startOffset) return true
  return first.startOffset < second.endOffset && second.startOffset < first.endOffset
}

// Suppress library spacing edits at ambiguous «base ها» boundaries. The
// dictionary must support the base; unknown names may therefore be missed.
function ambiguousPluralGaps(text: string, lexicon?: PersianLexicon): { start: number; end: number }[] {
  const gaps: { start: number; end: number }[] = []
  const pattern = /(?<![\\p{L}\\p{M}\\u200c])([\\p{Script=Arabic}\\p{M}\\u200c]+)([ \\t]+)(هایشان|هایمان|هایتان|هایش|هایم|هایت|هایی|های|ها)(?![\\p{L}\\p{M}\\u200c])/gu
  for (const match of text.matchAll(pattern)) {
    const base = match[1]!
    const gap = match[2]!
    if (!isKnownPluralBase(base, lexicon)) {
      const start = match.index + base.length
      gaps.push({ start, end: start + gap.length })
    }
  }
  return gaps
}

function findAddressRanges(source: string): { start: number; end: number }[] {
  // Placeholder - actual implementation depends on protected text logic
  return []
}

function protectedTermRanges(source: string, protectedTerms: string[]): { start: number; end: number }[] {
  // Placeholder - actual implementation
  return []
}
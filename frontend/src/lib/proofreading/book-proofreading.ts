import type { EditorTextMap } from '@/lib/documents/text-map'
import type { DocumentSuggestion } from '@/types/document'
import { findCompoundSuggestions, preservesLexicalHalfSpace } from './compound-words'
import type { PersianLexicon } from './persian-lexicon'
import { proofreadWithVirastar } from './virastar'

/** Half-open ranges; an insertion at the start of another edit also conflicts. */
export function suggestionsOverlap(first: DocumentSuggestion, second: DocumentSuggestion): boolean {
  if (first.startOffset === second.startOffset) return true
  return first.startOffset < second.endOffset && second.startOffset < first.endOffset
}

/** Local book/editor pipeline. Offsets refer to the input text in UTF-16 code units. */
export function proofreadBookText(
  { text, protectedRanges }: Pick<EditorTextMap, 'text' | 'protectedRanges'>,
  lexicon?: PersianLexicon,
): DocumentSuggestion[] {
  // A trailing editor block separator is not part of the proofread text. Other
  // positions are unchanged, so returned offsets still refer to the input.
  const source = text.replace(/\n$/, '')
  const compounds = findCompoundSuggestions({ text: source, protectedRanges }, lexicon)
  return [
    ...compounds,
    ...proofreadWithVirastar(source, protectedRanges, true).filter((item) =>
      !preservesLexicalHalfSpace(source, item, lexicon) &&
      !compounds.some((compound) => suggestionsOverlap(compound, item))),
  ]
}

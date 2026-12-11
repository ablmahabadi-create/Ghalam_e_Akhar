export { proofreadBookText, suggestionsOverlap } from './book-proofreading'
export { proofreadWithVirastar } from './virastar'
export { findCompoundSuggestions, isKnownPluralBase, preservesLexicalHalfSpace } from './compound-words'
export { proofreadBookText, type ChapterSuggestion, type CategoryKey, type BookGoals } from './types'
export type { Rule, Proposal } from './rules'

/** ALL rules exported from this package */
export const ALL_RULES = [
  VIRASTAR_RULE,
  COMPOUND_WORD_RULE,
]
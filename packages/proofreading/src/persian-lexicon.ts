export function compactPersianWord(word: string): string {
  // Simple Persian word compacting: remove zero-width non-connecting characters
  return word.replace(/\\u200C/g, '')
}

export interface PersianLexicon {
  nominal: Map<string, string>
  compounds: Map<string, { form: string; count: number }>
  words: Map<string, number>
  verbForms: Map<string, string>
  hamzaSpellings: Map<string, string>
}
/** Rule interface: each proofreading rule implements this. */
export interface Rule {
  id: string
  category: 'Correctness' | 'Clarity' | 'Engagement' | 'Delivery'
  severity: 'Low' | 'Medium' | 'High'
  run(text: string, ctx?: { styleGuide?: BookGoals }): Proposal[]
}

/** Proposal from a rule run. */
export interface Proposal {
  originalText: string
  suggestedText: string
  explanation: string
  severity: 'Low' | 'Medium' | 'High'
}

/** Legacy compatibility - map from old DocumentSuggestion shape. */
export function mapToProposal(s: {
  originalText: string
  suggestedText: string
  explanation: string
  severity?: 'Low' | 'Medium' | 'High'
}): Proposal {
  return {
    originalText: s.originalText,
    suggestedText: s.suggestedText,
    explanation: s.explanation ?? '',
    severity: s.severity ?? 'Medium',
  }
}
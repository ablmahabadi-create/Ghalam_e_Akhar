export interface ChapterSuggestion {
  id: string
  revisionId: string | null
  category: 'Correctness' | 'Clarity' | 'Engagement' | 'Delivery'
  categoryKey: 'correctness' | 'clarity' | 'engagement' | 'delivery'
  severity: 'Low' | 'Medium' | 'High'
  status: 'Pending' | 'Accepted' | 'Dismissed'
  source: 'Rule' | 'Llm'
  ruleId: string
  start: number
  end: number
  startOffset: number
  endOffset: number
  title: string | null
  originalText: string
  suggestedText: string
  explanation: string
}

export interface CategoryScore {
  category: 'Correctness' | 'Clarity' | 'Engagement' | 'Delivery'
  categoryKey: 'correctness' | 'clarity' | 'engagement' | 'delivery'
  score: number
  issueCount: number
}

export interface BookGoals {
  audience: string | null
  tone: string | null
  format: string | null
}
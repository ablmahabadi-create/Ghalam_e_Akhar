/** وضعیت چرخهٔ عمر کتاب؛ با BookDocumentStatus بک‌اند هم‌راستا است. */
export type BookDocumentStatus = 'Uploaded' | 'Chunking' | 'Processing' | 'Ready' | 'Failed'

/** وضعیت پردازش یک چانک. */
export type BookChunkStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed'

/** دستهٔ پیشنهاد ویرایشی. */
export type BookSuggestionCategory = 'Correctness' | 'Clarity' | 'Engagement' | 'Delivery'

/** وضعیت بررسی پیشنهاد. */
export type BookSuggestionStatus = 'Pending' | 'Accepted' | 'Dismissed'

/** خلاصهٔ کتاب پس از بارگذاری. */
export interface BookDocumentSummary {
  id: string
  title: string
  status: BookDocumentStatus
  totalChunks: number
  processedChunks: number
  errorMessage: string | null
  createdAtUtc: string
}

/** وضعیت پردازش کتاب با درصد پیشرفت. */
export interface BookStatus {
  id: string
  title: string
  status: BookDocumentStatus
  totalChunks: number
  processedChunks: number
  progressPercent: number
  lastEditedChunkIndex: number
  errorMessage: string | null
  editorCursorOffset: number
  editorScrollRatio: number
  lastOpenedAtUtc: string | null
}

/** جای دقیق ادامهٔ کار در آخرین کتاب بازشده. */
export interface EditorResumePoint {
  bookId: string
  title: string
  status: BookDocumentStatus
  chunkIndex: number
  chunkTitle: string | null
  totalChunks: number
  cursorOffset: number
  scrollRatio: number
  lastOpenedAtUtc: string
}

/** موقعیت ثبت‌شده در ویرایشگر برای ادامه در نشست بعد. */
export interface EditorPosition {
  chunkIndex: number
  cursorOffset: number
  scrollRatio: number
}

/** یک پیشنهاد ویرایشی روی بازه‌ای از متن چانک. */
export interface ChunkSuggestion {
  id: string
  category: BookSuggestionCategory
  status: BookSuggestionStatus
  startOffset: number
  endOffset: number
  originalText: string
  suggestedText: string
  explanation: string
}

/** چانک کتاب همراه متن اصلی، متن ویراسته و پیشنهادها. */
export interface BookChunk {
  id: string
  chunkIndex: number
  chapterTitle: string
  wordCount: number
  status: BookChunkStatus
  originalText: string
  editedText: string | null
  suggestions: ChunkSuggestion[]
  isReviewed: boolean
}

/** نتیجهٔ تصمیم دربارهٔ یک پیشنهاد. */
export interface SuggestionDecision {
  suggestionId: string
  status: BookSuggestionStatus
  editedText: string
}

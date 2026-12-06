import { apiDownload, apiGet, apiPost, apiUpload, saveBlob } from './client'
import type {
  BookChunk,
  BookDocumentSummary,
  BookStatus,
  SuggestionDecision,
} from '@/types/book'

/** بارگذاری فایل docx کتاب و ورود آن به صف پردازش. */
export function uploadBook(file: File): Promise<BookDocumentSummary> {
  const formData = new FormData()
  formData.append('file', file, file.name)
  return apiUpload<BookDocumentSummary>('/api/books/upload', formData)
}

/** فهرست کتاب‌های بارگذاری‌شدهٔ کاربر جاری، تازه‌ترین اول. */
export function listBooks(): Promise<BookDocumentSummary[]> {
  return apiGet<BookDocumentSummary[]>('/api/books')
}

/** وضعیت پردازش کتاب همراه درصد پیشرفت. */
export function getBookStatus(id: string): Promise<BookStatus> {
  return apiGet<BookStatus>(`/api/books/${id}/status`)
}

/** فهرست چانک‌های کتاب همراه پیشنهادها. */
export function getBookChunks(id: string): Promise<BookChunk[]> {
  return apiGet<BookChunk[]>(`/api/books/${id}/chunks`)
}

/** پذیرش پیشنهاد و دریافت متن ویراستهٔ تازهٔ چانک. */
export function acceptBookSuggestion(
  bookId: string,
  chunkId: string,
  suggestionId: string,
): Promise<SuggestionDecision> {
  return apiPost<SuggestionDecision>(
    `/api/books/${bookId}/chunks/${chunkId}/suggestions/${suggestionId}/accept`,
  )
}

/** رد پیشنهاد. */
export function dismissBookSuggestion(
  bookId: string,
  chunkId: string,
  suggestionId: string,
): Promise<SuggestionDecision> {
  return apiPost<SuggestionDecision>(
    `/api/books/${bookId}/chunks/${chunkId}/suggestions/${suggestionId}/dismiss`,
  )
}

/** دریافت فایل نهایی docx ویراسته و ذخیرهٔ آن. */
export async function downloadBookExport(id: string, title: string): Promise<void> {
  const { blob, fileName } = await apiDownload(`/api/books/${id}/export`, `${title}.docx`)
  saveBlob(blob, fileName)
}

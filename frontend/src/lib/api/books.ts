import { apiDelete, apiDownload, apiGet, apiPost, apiUpload, saveBlob } from './client'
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

/** فهرست کتاب‌های کاربر جاری؛ با فیلتر سطل زباله. */
export function listBooks(params: { trash?: boolean } = {}): Promise<BookDocumentSummary[]> {
  return apiGet<BookDocumentSummary[]>(`/api/books${params.trash ? '?trash=true' : ''}`)
}

/** انتقال کتاب به سطل زباله یا حذف دائمی. */
export function deleteBook(id: string, permanent = false): Promise<null> {
  return apiDelete<null>(`/api/books/${id}?permanent=${permanent ? 'true' : 'false'}`)
}

/** بازگردانی کتاب از سطل زباله. */
export function restoreBook(id: string): Promise<null> {
  return apiPost<null>(`/api/books/${id}/restore`)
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

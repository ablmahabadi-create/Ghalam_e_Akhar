'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { qBtn } from '@/components/docs/ui'
import { BookReviewView } from '@/features/books/book-review-view'

export default function EditorPage() {
  const { id } = useParams<{ id: string }>()

  return (
    <main className="min-h-dvh bg-q-canvas px-4 py-6 sm:px-6 lg:px-9">
      <Link href="/docs" className={qBtn.outline}>بازگشت به کتاب‌ها</Link>
      <div className="mt-5">
        <BookReviewView key={id} bookId={id} />
      </div>
    </main>
  )
}

'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { DocsHeader } from '@/components/docs/docs-header'
import { qBtn } from '@/components/docs/ui'
import { BookReviewView } from '@/features/books/book-review-view'

/** صفحهٔ بررسی یک کتاب: ناوبری چانک‌ها و مرور پیشنهادهای ویرایشی. */
export default function BookReviewPage() {
  const params = useParams<{ id: string }>()
  const bookId = params?.id ?? ''

  return (
    <>
      <DocsHeader
        title="بررسی کتاب"
        subtitle="حرکت میان فصل‌ها، مشاهدهٔ متن اصلی و ویرایش‌شده و تصمیم دربارهٔ پیشنهادها"
        actions={
          <Link href="/books" className={qBtn.outline}>
            <ArrowRight className="size-4" />
            بازگشت به کتاب‌ها
          </Link>
        }
      />

      <main className="px-4 pb-20 pt-6 sm:px-6 lg:px-9 lg:pb-16">
        {bookId ? (
          <BookReviewView bookId={bookId} />
        ) : (
          <div className="rounded-xl border border-dashed border-q-line px-4 py-16 text-center text-[12.5px] text-q-soft">
            کتاب انتخاب نشده است.
          </div>
        )}
      </main>
    </>
  )
}

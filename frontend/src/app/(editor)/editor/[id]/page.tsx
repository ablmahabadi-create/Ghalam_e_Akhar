'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { FileQuestion, Loader2 } from 'lucide-react'
import { DocumentEditor } from '@/components/editor/document-editor'
import { EmptyState, ErrorBanner } from '@/components/docs/empty-state'
import { qBtn } from '@/components/docs/ui'
import { getDocument } from '@/lib/api/documents'
import type { DocumentDetail } from '@/types/document'

export default function EditorPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id

  const [document, setDocument] = useState<DocumentDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return

    let cancelled = false
    setLoading(true)

    getDocument(id)
      .then((data) => {
        if (!cancelled) setDocument(data)
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'سند یافت نشد.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id])

  if (loading || !id) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-q-canvas">
        <span className="flex items-center gap-2 text-[13px] text-q-soft">
          <Loader2 className="size-4 animate-spin" />
          در حال بازکردن سند…
        </span>
      </div>
    )
  }

  if (error || !document) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-q-canvas px-4">
        <div className="w-full max-w-md">
          {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
          <div className="mt-3">
            <EmptyState
              icon={FileQuestion}
              title="سند در دسترس نیست"
              description="ممکن است سند حذف شده باشد یا به آن دسترسی نداشته باشید."
              action={
                <Link href="/docs" className={qBtn.primary}>
                  بازگشت به اسناد
                </Link>
              }
            />
          </div>
        </div>
      </div>
    )
  }

  return <DocumentEditor key={document.id} initial={document} />
}

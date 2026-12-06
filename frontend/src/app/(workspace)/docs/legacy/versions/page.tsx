'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { History, Loader2, RotateCcw } from 'lucide-react'
import { DocsHeader } from '@/components/docs/docs-header'
import { EmptyState, ErrorBanner } from '@/components/docs/empty-state'
import { QDialog, qBtn } from '@/components/docs/ui'
import { getVersion, listRecentVersions, restoreVersion } from '@/lib/api/documents'
import { faNumber, formatDateTime, timeAgo } from '@/lib/documents/format'
import type { DocumentVersionDetail, DocumentVersionSummary } from '@/types/document'

export default function VersionsPage() {
  const router = useRouter()
  const [versions, setVersions] = useState<DocumentVersionSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<DocumentVersionDetail | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [restoring, setRestoring] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setVersions(await listRecentVersions(60))
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت تاریخچهٔ نسخه‌ها ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function openPreview(version: DocumentVersionSummary): Promise<void> {
    setPreviewLoading(true)
    try {
      setPreview(await getVersion(version.documentId, version.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت نسخه ناموفق بود.')
    } finally {
      setPreviewLoading(false)
    }
  }

  async function handleRestore(): Promise<void> {
    if (!preview) return
    setRestoring(true)
    try {
      await restoreVersion(preview.documentId, preview.id)
      router.push(`/editor/${preview.documentId}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازگردانی نسخه ناموفق بود.')
      setRestoring(false)
    }
  }

  return (
    <>
      <DocsHeader
        title="تاریخچهٔ نسخه‌ها"
        subtitle="آخرین نسخه‌های ثبت‌شده در اسناد شما"
        actions={
          <button type="button" className={qBtn.outline} onClick={() => void load()} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <History className="size-4" />}
            بازخوانی
          </button>
        }
      />

      <main className="px-4 pb-20 pt-5 sm:px-6 lg:px-9 lg:pb-16">
        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} onClose={() => setError(null)} />
          </div>
        )}

        <p className="mb-5 max-w-2xl rounded-xl border border-q-line bg-q-canvas px-3.5 py-3 text-[12px] leading-6 text-q-soft">
          قلم آخر هنگام ویرایش، به‌طور خودکار نسخه‌های تاریخی می‌سازد. با بازگردانی یک نسخه، محتوای
          سند به همان لحظه برمی‌گردد و نسخهٔ فعلی هم پیش از بازگردانی ثبت می‌شود.
        </p>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-[4px] border border-q-line bg-q-surface" />
            ))}
          </div>
        ) : versions.length === 0 ? (
          <EmptyState
            icon={History}
            title="هنوز نسخه‌ای ثبت نشده است"
            description="با شروع ویرایش اسناد، نسخه‌های خودکار در این بخش فهرست می‌شوند."
            action={
              <Link href="/docs/legacy" className={qBtn.outline}>
                بازگشت به اسناد
              </Link>
            }
          />
        ) : (
          <ol className="divide-y divide-q-line overflow-hidden rounded-xl border border-q-line">
            {versions.map((version) => (
              <li
                key={version.id}
                className="flex flex-col gap-3 bg-q-surface px-3.5 py-4 transition hover:bg-q-hover sm:flex-row sm:items-center sm:gap-4 sm:px-3 sm:py-3.5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-q-brand-soft text-[11px] font-bold text-q-brand-ink tabular-nums">
                    v{faNumber(version.versionNumber)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold leading-5 text-q-ink">
                      {version.documentTitle}
                    </p>
                    <p className="mt-1 truncate text-[11px] leading-4 text-q-soft">
                      {version.changeNote ?? 'ذخیرهٔ خودکار'} · {faNumber(version.wordCount)} واژه ·{' '}
                      {formatDateTime(version.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="text-[11px] leading-4 text-q-faint sm:hidden">
                    {timeAgo(version.createdAt)}
                  </span>
                  <span className="hidden w-16 shrink-0 text-end text-[11px] leading-4 text-q-faint sm:block">
                    {timeAgo(version.createdAt)}
                  </span>

                  <button
                    type="button"
                    className={`${qBtn.outline} flex-1 sm:flex-none`}
                    onClick={() => void openPreview(version)}
                    disabled={previewLoading}
                  >
                    مشاهده
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </main>

      <QDialog
        open={preview !== null}
        title={preview ? `نسخهٔ ${faNumber(preview.versionNumber)} — ${preview.title}` : 'نسخه'}
        description={preview ? `${preview.documentTitle} · ${formatDateTime(preview.createdAt)}` : undefined}
        onClose={() => setPreview(null)}
        size="lg"
        footer={
          <>
            <button type="button" className={qBtn.outline} onClick={() => setPreview(null)} disabled={restoring}>
              بستن
            </button>
            <button type="button" className={qBtn.primary} onClick={() => void handleRestore()} disabled={restoring}>
              {restoring ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
              بازگردانی این نسخه
            </button>
          </>
        }
      >
        <div className="rounded-xl border border-q-line bg-q-canvas p-4">
          <p className="whitespace-pre-wrap text-[13px] leading-8 text-q-ink">
            {preview?.plainText || 'این نسخه متنی ندارد.'}
          </p>
        </div>
      </QDialog>
    </>
  )
}

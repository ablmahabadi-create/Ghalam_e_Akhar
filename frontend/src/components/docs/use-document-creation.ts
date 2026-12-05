'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createDocument, uploadDocument } from '@/lib/api/documents'

/**
 * ساخت و بارگذاری سند با هدایت خودکار به ویرایشگر.
 * خطاها به‌صورت پیام فارسی در رابط کاربری نمایش داده می‌شوند.
 */
export function useDocumentCreation() {
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(timer)
  }, [error])

  const createDocumentAndOpen = useCallback(async () => {
    if (creating) return
    setCreating(true)
    try {
      const created = await createDocument({ title: 'سند بدون عنوان', content: '<p></p>' })
      router.push(`/editor/${created.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ساخت سند ناموفق بود.')
    } finally {
      if (mounted.current) setCreating(false)
    }
  }, [creating, router])

  const uploadAndOpen = useCallback(
    async (file: File) => {
      if (uploading) return
      setUploading(true)
      try {
        const created = await uploadDocument(file)
        router.push(`/editor/${created.id}`)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'بارگذاری فایل ناموفق بود.')
      } finally {
        if (mounted.current) setUploading(false)
      }
    },
    [router, uploading],
  )

  const clearError = useCallback(() => setError(null), [])

  return { creating, uploading, error, clearError, createDocumentAndOpen, uploadAndOpen }
}

/** بازکردن پنجرهٔ انتخاب فایل با پسوندهای مجاز. */
export function pickFile(accept: string, onPick: (file: File) => void): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.style.position = 'fixed'
  input.style.left = '-9999px'
  document.body.appendChild(input)

  const cleanup = () => input.remove()
  input.onchange = () => {
    const file = input.files?.[0]
    cleanup()
    if (file) onPick(file)
  }
  input.oncancel = cleanup
  input.click()
}

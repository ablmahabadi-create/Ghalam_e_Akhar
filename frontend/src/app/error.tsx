"use client"

import Image from 'next/image'

export default function Error({
  error,
  reset,
}: {
  error: Error
  reset: () => void
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <h1 className="font-display text-3xl font-bold text-error mb-4">
        خطا
      </h1>
      <p className="text-text mb-6">
        något gick fel. لطفا دوباره تلاش کنید.
      </p>
      <button
        onClick={reset}
        className="btn btn-primary"
      >
        دوباره تلاش کنید
      </button>
    </div>
  )
}
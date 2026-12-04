'use client'

export default function Error({
  reset,
}: {
  error: Error
  reset: () => void
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="card max-w-sm text-center">
        <h1 className="font-display text-3xl font-bold text-error mb-4">خطا</h1>
        <p className="text-text mb-6">مشکلی رخ داد. لطفا دوباره تلاش کنید.</p>
        <button onClick={reset} className="btn btn-primary">
          دوباره تلاش کنید
        </button>
      </div>
    </div>
  )
}

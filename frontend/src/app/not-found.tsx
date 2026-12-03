import Image from 'next/image'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <h1 className="font-display text-3xl font-bold text-error mb-4">
        صفحه یافت نشد
      </h1>
      <p className="text-text mb-6">
        صفحه درخواستی یافت نشد.
      </p>
    </div>
  )
}
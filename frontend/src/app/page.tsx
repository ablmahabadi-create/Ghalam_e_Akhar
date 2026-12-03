import Image from 'next/image'
import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8">
      <h1 className="font-display text-4xl font-bold text-primary mb-6">
        قلم آخر
      </h1>
      <div className="space-y-4">
        <Link href="#/desk" className="btn btn-primary">
          دسک
        </Link>
        <Link href="#/library" className="btn btn-secondary">
          کتابخانه
        </Link>
      </div>
    </main>
  )
}
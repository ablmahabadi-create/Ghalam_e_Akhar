import '../../styles/globals.css'
import type { Metadata } from 'next'

export const metadata = {
  title: 'Qalam Akhar',
  description: 'پنل مدیریت قلم آخر',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fa" dir="rtl">
      <body className="font-sans antialiased bg-background text-foreground">
        {children}
      </body>
    </html>
  )
}
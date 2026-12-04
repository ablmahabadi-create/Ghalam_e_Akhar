import '../../styles/globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'قلم و آخر | Qalam Akhar',
  description: 'سامانه مدیریت قلم و آخر — احراز هویت و کنترل دسترسی پویا',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-background text-foreground">{children}</body>
    </html>
  )
}

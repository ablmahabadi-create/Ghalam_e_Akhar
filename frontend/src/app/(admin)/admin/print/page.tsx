import { AdminPrintPresetsGallery } from '@/components/admin/print-presets-gallery'

export default function AdminPrintPage() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6" dir="rtl">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-primary">سامانهٔ نشر</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">قالب‌های چاپ</h1>
        <p className="max-w-2xl text-sm leading-7 text-muted-foreground">استایل و قطع پایه را برای کاربران تعریف کنید. تغییرهای هر کاربر روی این قالب پایه ذخیره می‌شوند.</p>
      </header>
      <AdminPrintPresetsGallery />
    </main>
  )
}

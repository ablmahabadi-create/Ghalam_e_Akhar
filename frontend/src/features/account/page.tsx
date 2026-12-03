export default function AccountPage() {
  return (
    <section className="p-6">
      <h2 className="font-display text-2xl font-bold text-primary mb-6">
        حساب کاربری
      </h2>
      <div className="space-y-4">
        <div className="card">
          <h3>پروفایل</h3>
          <p>اطلاعات ملف کاربری</p>
        </div>
        <div className="card">
          <h3>تنظیمات</h3>
          <p>تنظیمات شخصی کاربر</p>
        </div>
      </div>
    </section>
  )
}
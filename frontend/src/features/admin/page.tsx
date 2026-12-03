export default function AdminPage() {
  return (
    <section className="p-6">
      <h2 className="font-display text-2xl font-bold text-primary mb-6">
        مدیریت
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card">
          <h3>کاربران</h3>
          <p>لیست کاربران سیستم</p>
        </div>
        <div className="card">
          <h3>محتوای</h3>
          <p>مدیریت محتوای قلم</p>
        </div>
        <div className="card">
          <h3>سیستم</h3>
          <p>تنظیمات سیستم</p>
        </div>
      </div>
    </section>
  )
}
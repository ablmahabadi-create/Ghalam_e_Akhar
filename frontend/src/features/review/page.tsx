export default function ReviewPage() {
  return (
    <section className="p-6">
      <h2 className="font-display text-2xl font-bold text-primary mb-6">
        بازبینی
      </h2>
      <div className="space-y-4">
        <div className="card">
          <h3>آیات امروز</h3>
          <p>آیات برای بازبینی امروز</p>
        </div>
        <div className="card">
          <h3>歷史</h3>
          <p>تاریخچه بازبینی‌ها</p>
        </div>
      </div>
    </section>
  )
}
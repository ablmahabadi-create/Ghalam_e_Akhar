export default function DeskPage() {
  return (
    <section className="p-6">
      <h2 className="font-display text-2xl font-bold text-primary mb-6">
        دسک
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card">
          <h3>آمارگیری</h3>
          <p>آمارهای کلیدی قلم</p>
        </div>
        <div className="card">
          <h3>yekam</h3>
          <p>وظایفpending</p>
        </div>
      </div>
    </section>
  )
}
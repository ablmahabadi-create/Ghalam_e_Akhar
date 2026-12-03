export default function LibraryPage() {
  return (
    <section className="p-6">
      <h2 className="font-display text-2xl font-bold text-primary mb-6">
        کتابخانه
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card">
          <h3>آیات recalled</h3>
          <p>آیات حفظ شده</p>
        </div>
        <div className="card">
          <h3>حذف</h3>
          <p>آیات حذف شده</p>
        </div>
        <div className="card">
          <h3>بازبینی</h3>
          <p>بازبینی های انجام شده</p>
        </div>
      </div>
    </section>
  )
}
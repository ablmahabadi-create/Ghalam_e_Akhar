# وضعیت واقعی پروژهٔ قلم آخر

آخرین به‌روزرسانی: 2026-12-10

## محیط

| مورد | مقدار |
|---|---|
| .NET SDK | 10.0.403 |
| Node.js | 24 |
| فایل solution | `backend/QalamAkhar.slnx` |
| پروژه‌های بک‌اند | Api، Application، Domain، Infrastructure، Tests |
| فرانت‌اند | `frontend/` (Next.js) |
| CI | `.github/workflows/verify.yml` |
| شاخهٔ پشتیبان پیش از نقشهٔ راه | `backup/before-roadmap` |

## قاعدهٔ پیام کامیت

از فاز ۰ به بعد هر پیام کامیت باید با یک نوع انگلیسی شروع شود: `feat:`، `fix:`، `chore:`، `docs:`، `test:` یا `refactor:`. ادامهٔ پیام می‌تواند فارسی باشد. پیام‌هایی مثل «آپدیت» رد می‌شوند.

در هر محیط تازه (Codespace جدید یا کلون جدید) یک بار `npm install` در ریشهٔ مخزن لازم است تا این بررسی فعال شود.

## وضعیت پایهٔ بیلد و آزمون

هنوز ثبت نشده است؛ در کار 0.4 پر می‌شود.

## محدودیت‌های شناخته‌شده

هنوز ثبت نشده است؛ پس از کار 0.4 و با شروع هر فاز تکمیل می‌شود.

## بررسی پایهٔ فاز ۰

| بخش | نتیجه |
|---|---|
| بک‌اند restore/build | موفق |
| بک‌اند test با Postgres تست | موفق: 145 تست، 0 شکست، 7 skipped |
| Postgres تست | `postgres:16-alpine` روی `localhost:5432` |
| رمز تست ادمین | فقط در ترمینال با `AdminSeed__Password` تنظیم شد؛ داخل Git ذخیره نشده |
| فرانت‌اند install | موفق با `npm install` |
| فرانت‌اند build | فعلاً ناموفق به‌دلیل ۳ خطای TypeScript قدیمی |

### خطاهای شناخته‌شدهٔ فرانت‌اند

- در `frontend/src/components/editor/document-editor.tsx` دو مورد `class` داخل JSX باید به `className` تبدیل شود.
- در `frontend/src/components/editor/suggestion-highlight.ts` استفاده از `state.context` معتبر نیست و باید از `this.options.getState()` خوانده شود.

این خطاها در فاز ۰ فقط ثبت شده‌اند و در قدم بعدی جداگانه اصلاح می‌شوند.

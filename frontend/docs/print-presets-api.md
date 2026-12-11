# قرارداد API قالب‌های چاپ

این قرارداد برای adapter در مسیر src/lib/api/print-presets.ts است. مسیرهای مدیریتی باید با مجوز مدیر محافظت شوند؛ مسیرهای /me از شناسهٔ کاربر نشست احراز هویت‌شده استفاده کنند و userId را از بدنه نپذیرند.

## قالب سراسری

- GET /api/print/presets — فهرست قالب‌های فعال به ترتیب نمایش.
- POST /api/print/presets — ساخت قالب با slug, name, description, style, settings, isActive.
- PUT /api/print/presets/{id} — ویرایش قالب؛ version فعلی باید برای کنترل هم‌زمانی بررسی شود.
- PUT /api/print/presets/{id}/default — تعیین تنها قالب پیش‌فرض فعال.

پاسخ هر قالب: id, slug, name, description, style, settings, isDefault, isActive, version, updatedAt.

## قالب شخصی و Delta

- GET /api/print/presets/me — basePresetId, settingsDelta, و presets شخصی کاربر را برگرداند.
- POST /api/print/presets/me — بدنه: basePresetId, name, settingsDelta. شناسهٔ کاربر فقط از نشست گرفته شود.
- DELETE /api/print/presets/me/{id} — حذف فقط قالب متعلق به کاربر جاری.

پاسخ قالب شخصی: id, basePresetId, name, settingsDelta, effectiveSettings, isDefault, updatedAt. سرور effectiveSettings را با merge بازگشتی و نوع‌آگاه از تنظیمات قالب پایه و Delta محاسبه کند. اگر قالب پایه غیرفعال/حذف شود، قالب‌های کاربر باید به پیش‌فرض فعال منتقل شوند یا در پاسخ conflict قابل بازیابی معرفی شوند.

## ذخیره‌سازی موقت مرورگر

Adapter فقط در پاسخ 404/405/501/502/503 به fallback محلی می‌رود. این ذخیره‌سازی برای توسعه و تا زمان انتشار API است و میان مرورگرها/کاربران مشترک نیست. رابط مدیر این وضعیت را آشکار نمایش می‌دهد. خطاهای مجوز یا اعتبارسنجی نباید به fallback تبدیل شوند.

## مدل پیشنهادی EF Core

- PrintPreset: شناسهٔ UUID، slug یکتا، نام، توضیح، سبک، SettingsJson، فعال/پیش‌فرض، نسخه، audit fields.
- UserPreset: شناسهٔ UUID، FK به User و PrintPreset پایه، نام، SettingsDeltaJson، وضعیت پیش‌فرض شخصی، audit fields.
- ایندکس یکتا برای یک پیش‌فرض سراسری فعال (partial index در PostgreSQL) و برای (UserId, Name)؛ FKهای محدودکننده برای حفظ مرجع پایه.
- API نهایی باید DTO با effectiveSettings بدهد تا منطق merge بین کلاینت‌ها تکثیر نشود.

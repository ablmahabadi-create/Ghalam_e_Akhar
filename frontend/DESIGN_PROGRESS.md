# Zen Editorial System — وضعیت طراحی

آخرین به‌روزرسانی: ۱۴۰۵/۰۹/۲۰

## خلاصهٔ فازها

| فاز | وضعیت | فایل‌های درگیر |
|---|---|---|
| ممیزی وضعیت فعلی و طرح داده | انجام شد | `src/lib/print/settings.ts`، `src/components/admin/print-defaults-panel.tsx`، `src/components/editor/suggestion-panel.tsx`، `src/components/editor/editor-drawer.tsx`، `src/app/(editor)/editor/[id]/page.tsx` |
| تأیید جهت بصری و دامنهٔ اجرا | انجام شد | این سند، موافقت کاربر در گفتگو |
| دستیار شناور و پیشنهادهای ویرایش | مسدود؛ بازسازی فایل محلی نیازمند اجازهٔ جداگانه است | `src/components/editor/suggestion-panel.tsx`، `src/features/books/chapter-editor.tsx` و اجزای مرتبط |
| گالری پیش‌نمایش و تنظیمات چاپ | رابط استایل و قرارداد آماده؛ اتصال قالب‌های کاربر باقی است | `src/components/editor/print-preview/print-settings-panel.tsx`، `src/components/editor/print-preview/print-preview-panel.tsx`، `src/lib/print/*` |
| مدیریت قالب‌های سراسری مدیر و ارث‌بری کاربر | UI و adapter موقت typecheck شدند؛ API واقعی backend باقی است | `src/components/admin/print-presets-gallery.tsx`، `src/app/(admin)/admin/print/page.tsx`، `src/lib/api/print-presets.ts`، `docs/print-presets-api.md` |
| منوی زمینه‌ای و پاک‌سازی مسیر ویرایشگر | شروع نشده | `src/components/editor/editor-drawer.tsx`، `src/components/editor/editor-topbar.tsx`، `src/app/(editor)/editor/[id]/page.tsx` |

## چک‌لیست اجرایی

- [x] بررسی شد که `loadPrintSettings` ابتدا تنظیمات شخصی و سپس پیش‌فرض مدیر را از `localStorage` می‌خواند و ذخیره‌سازی قالب‌های صفحه نیز محلی است.
- [x] بررسی شد که `AdminPrintDefaultsPanel` در صفحهٔ حساب مدیر قرار دارد و تنظیمات را در مرورگر همان دستگاه ذخیره می‌کند؛ API یا ذخیره‌سازی سراسری در frontend فعلی پیدا نشد.
- [x] ساختار `SuggestionPanel` به‌عنوان پنل کناری سه‌تب و محل استفادهٔ آن در ویرایشگر فصل بررسی شد.
- [x] وضعیت فعلی صفحهٔ ویرایشگر و تغییرات محلی موجود در مسیر Book/Chapter بررسی شد؛ فایل از قبل در working tree تغییر کرده است و باید این تغییرات حفظ شوند.
- [x] پیشنهاد اولیهٔ مدل دادهٔ دو‌سطحی ثبت شد: `PrintPreset` سراسری با `id`, `name`, `slug`, `settingsJson`, `isDefault`, `isActive`, `version`, `updatedBy`, `updatedAt`؛ و `UserPreset` با `userId`, `basePresetId`, `name`, `settingsDeltaJson`, `createdAt`, `updatedAt`. یکتایی نام قالب برای هر کاربر، یک قالب پیش‌فرض سراسری فعال، و merge سمت سرور از پایه به delta لازم است. نام ستون‌ها و محدودیت‌ها باید با فناوری پایگاه داده و قراردادهای backend تطبیق داده شوند.
- [x] طرح بصری و معماری Delta در ۱۴۰۵/۰۹/۲۰ از سوی کاربر تأیید شد.
- [x] راهنمای App Router، Client Components و دریافت داده در Next.js نصب‌شده بررسی شد.
- [x] بک‌اند PostgreSQL/EF Core بررسی شد: AppDbContext هنوز DbSet قالب چاپ ندارد و PrintController فعلی فقط تولید PDF را ارائه می‌کند.
- [ ] مجوز نوشتن backend و قرارداد سرویس/مهاجرت EF Core مشخص و پیاده‌سازی شود؛ محیط فعلی فقط frontend را writable اعلام کرده است.
- [x] adapter فرانت‌اند، قرارداد endpointها، fallback توسعه و گالری مدیر در /admin/print افزوده و با TypeScript هدفمند بررسی شدند.
- [x] کارت‌های سه استایل در پنل پیش‌نمایش چاپ افزوده و با TypeScript هدفمند بررسی شدند؛ قطع‌های استاندارد، دوصفحه‌ای و حاشیه/کاغذ در مسیر فعلی پیش‌نمایش حفظ شده‌اند.
- [x] ریشهٔ SuggestionPanel به کارت شناور کم‌مزاحمت تبدیل شد و TypeScript هدفمند آن را بررسی کرد؛ اتصال به صفحهٔ ویرایشگر و جایگزینی تعامل سه‌تب هنوز باقی است.
- [ ] دستیار پیشنهادها کنار انتخاب/بلوک متن در صفحهٔ ویرایشگر متصل شود؛ دسترسی صفحه‌کلید، لمس و جایگزین غیر-hover نیز حفظ شود.
- [ ] منوی اقدامات پرتکرار در نوار بالایی طراحی و مسیرهای کم‌مصرف در تنظیمات عمیق نگه‌داری شوند.
- [ ] گالری سبک کاربر و preview زنده با اندازه، حاشیه، کاغذ و نمای spread ساخته و بررسی شود.
- [ ] صفحهٔ مدیریت چاپ برای ساخت، ویرایش، انتشار و تعیین قالب پیش‌فرض به API متصل و بررسی شود.
- [ ] ارث‌بری قالب پایه و ذخیرهٔ تغییرات شخصی با API و مدل پایگاه داده پیاده‌سازی شود؛ localStorage فقط برای وضعیت گذرای رابط کاربری بماند.
- [ ] مسیر ویرایشگر فقط به مدل‌ها و APIهای Book/Chapter/Revision متکی شود؛ موارد باقی‌ماندهٔ legacy با حفظ رفتارهای مورد نیاز حذف شوند.
- [ ] پس از پیاده‌سازی، هر مورد تکمیل‌شده فقط پس از بررسی کد و تأیید رفتاری/دیداری به `[x]` تغییر کند.

## ملاحظات ممیزی

- در `frontend` فایلی با نام `TASKS.md` یا `STATUS.md` پیدا نشد؛ این tracker از همان الگوی خلاصهٔ وضعیت، جدول فازها و چک‌لیست استفاده می‌کند و با مستندات فارسی موجود هماهنگ شده است.
- مسیرهای backend این گفتگو قابل خواندن بودند؛ برای اعمال تغییر در `backend/` مجوز نوشتن sandbox لازم است. قرارداد موقت frontend در `docs/print-presets-api.md` ثبت شده است.
- صفحهٔ ویرایشگر و چند جزء مرتبط در working tree از قبل تغییر کرده‌اند. این طرح آن تغییرها را به‌عنوان baseline محلی در نظر می‌گیرد و نباید آن‌ها را بازنویسی کند.
- auto-review جایگزینی فایل untracked و ناقص `src/features/books/chapter-editor.tsx` را به دلیل خطر از دست‌رفتن کار محلی رد کرد. بنابراین تا روشن‌شدن مجوز، فاز ویرایشگر متوقف است.
- گالری سراسری در نبود endpoint فقط در localStorage همان مرورگر کار می‌کند؛ پیام وضعیت fallback در UI نمایش داده می‌شود و این رفتار، ذخیرهٔ مشترک واقعی محسوب نمی‌شود.

# چک‌لیست پردازش کتاب مقاوم به قطعی (Crash-Safe Book Processing)

> قاعدهٔ این فایل: هیچ تیکی «[x]» فقط پس از یک آزمون واقعی و ثبت خروجی آن گذاشته می‌شود.
> مخزن اصلی و تنها مقصد push: `ablmahabadi-create/Ghalam_e_Akhar`

## ۰. همگام‌سازی مخزن
- [x] بررسی `git status` / شاخه / تاریخچهٔ commitها و گزارش خروجی واقعی
  - شاخهٔ کاری `main`؛ همهٔ commitها به مخزن اصلی رسیده‌اند: fix(admin)، feat(panels) ۱ و ۲، test(panels)،
    docs checklist، feat(books) ۱ تا ۳، fixهای migration/snapshot/service و test(books)
- [x] push تغییرات محلی سالم (جداسازی پنل مدیریت/سایت) با commitهای معنادار
- [x] ساخت `DOCS/BOOK_PROCESSING_CHECKLIST.md` (همین فایل)
- [x] بازبینی مجدد تطابق کامل مخزن (blob SHA همهٔ ۲۵۷ فایل با بازسازی درخت‌های git در ۱۴۰۴/۰۹/۱۴):
      همهٔ مسیرها یکسان، به‌جز `AuthServiceTests.cs` که در مخزن نسخهٔ خراب قرار گرفته بود
      (حذف اشتباهی `using Microsoft.Extensions.Options` و `Assert` → خطای کامپایل و شکست تست)
      که با نسخهٔ سالم محلی جایگزین شد؛ فایل اضافی `frontend/package-lock.json` در نسخهٔ محلی
      نیز حذف شد تا دقیقاً با مخزن یکسان شود

## ۱. زیرساخت پردازش پس‌زمینه
- [x] بستهٔ DocumentFormat.OpenXml 3.5.1 در CPM و پروژهٔ Infrastructure ثبت شده است
- [x] صف درون‌فرآیندی `Channel<Guid>` تک‌خواننده (`BookProcessingChannel`) + `BookProcessingWorker : BackgroundService`
- [x] بازیابی راه‌اندازی در `StartAsync` → `RecoverInterruptedAsync`: چانک‌های گیرکرده در `Processing` به `Pending`
      برمی‌گردند، چانک‌های ناقصِ کتاب‌های `Chunking` حذف و کتاب‌های نیمه‌کاره دوباره در صف قرار می‌گیرند
- [x] پردازش هر چانک در یک ذخیره‌سازی اتمیک: `Status=Completed` چانک + پیشنهادها + افزایش `ProcessedChunks` کتاب
      در یک `SaveChangesAsync` (یک تراکنش EF)
- آزمون: `BookProcessingWorkerTests` (۴ آزمون — چرخهٔ کامل، بازیابی Processing، بازیابی Chunking، شکست)

## ۲. مدل‌ها و پایگاه داده
- [x] موجودیت `BookDocument` (فیلدهای کامل + وضعیت Uploaded/Chunking/Processing/Ready/Failed)
- [x] موجودیت `BookChunk` (فیلدهای کامل + ElementMappingJson + وضعیت Pending/Processing/Completed/Failed)
- [x] موجودیت `ChunkSuggestion` (دستهٔ صحت/وضوح/جذابیت/لحن + بازهٔ آفست + Pending/Accepted/Dismissed)
- [x] ثبت DbSetها در `AppDbContext` و `IApplicationDbContext`
- [x] Migration «20261204212939_AddBookProcessing» روی زنجیرهٔ موجود + هم‌گام‌سازی Snapshot
      (پروب دومین Migration، Up/Down خالی داد — نشانهٔ سازگاری کامل Snapshot با مدل)

## ۳. حفظ ۱۰۰٪ ساختار docx
- [x] فایل اصلی docx عیناً ذخیره می‌شود (`LocalBookFileStorage` زیر `App_Data/books`)
- [x] استخراج فقط متن پاراگراف‌ها همراه `ElementMappingJson` (ایندکس پاراگراف در سند؛ سلول‌های جدول هم پوشش داده می‌شوند)
- [x] خروجی (`DocxBookExporter`): کپی فایل اصلی + باز کردن با OpenXml + جایگزینی فقط متن داخل
      `Run`/`Text` پاراگراف‌های ویراسته (شکست خط به Break، فاصله Preserve) — هیچ المانی بازسازی نمی‌شود
- آزمون: `Export_ShouldReplaceOnlyEditedParagraphsAndKeepStructure` — جدول و پاراگراف پایانی و
  تعداد پاراگراف‌ها دست‌نخورده، بولد نخستین Run حفظ شده؛ `Export_WithUnchangedChunk` — خروجی عین فایل اصلی

## ۴. چانک‌بندی هوشمند
- [x] تفکیک فصل بر اساس Heading 1/2 در سطح بدنهٔ سند (عنوان فصل از متن سرتیتر)
- [x] سقف ۱۸۰۰ واژه (در بازهٔ ۱۵۰۰–۲۰۰۰)؛ شکست فقط در مرز پاراگراف با عنوان «(ادامه)»
- [x] هرگز شکست در میان جمله یا پاراگراف (هر پاراگراف کامل در یک چانک می‌ماند)
- آزمون: `DocxBookChunkerTests` (۴ آزمون — مرزها، فصل بلند ۴۰ پاراگراف، نگاشت کامل، سند خالی)

## ۵. APIها
- [x] `POST /api/books/upload` — بارگذاری docx (حد ۱۰۰MB) و ورود به صف پردازش
- [x] `GET /api/books/{id}/status` — وضعیت، درصد پیشرفت و LastEditedChunkIndex
- [x] `GET /api/books/{id}/chunks` — چانک‌ها همراه پیشنهادها
- [x] `PUT /api/books/{id}/progress` — ثبت آخرین چانک در حال ویرایش (با اعتبارسنجی محدوده)
- [x] `POST .../suggestions/{id}/accept` و `/dismiss` — بازسازی امن متن ویراسته (اعمال همهٔ پذیرفته‌شده‌ها از انتها به آغاز)
- [x] `GET /api/books/{id}/export` — خروجی docx ویراسته با حفظ ساختار
- محافظت: همه زیر مجوز «Site.Access» پنل سایت؛ بررسی مالکیت کتاب در سرویس (خطای یافت‌نشَد بدون افشا)

## ۶. پروف‌ریدر متن
- [x] رابط `ITextProofreader` قابل گسترش (پیشنهاد خام + RuleId؛ موتورهای NLP/LLM آینده به زنجیره اضافه می‌شوند)
- [x] پیاده‌سازی اولیهٔ `PersianBasicProofreader`: نیم‌فاصله (می/نمی، ها/های/هایی/تر/ترین) و اصلاح ي→ی و ك→ک
- آزمون: `PersianBasicProofreaderTests` (۶ آزمون — صحت آفست با تطبیق Substring، متن درست بدون پیشنهاد، مرتب‌سازی)

## ۷. ساخت، آزمون و انتشار
- [x] `dotnet build QalamAkhar.slnx` — خروجی واقعی: «0 Error(s), 0 Warning(s) — Build succeeded.»
- [x] `dotnet test QalamAkhar.slnx` — خروجی واقعی: «Passed! - Failed: 0, Passed: 106, Skipped: 0, Total: 106»
      (شامل ۲۰ آزمون جدید Books + ۸۶ آزمون موجود)
- [x] به‌روزرسانی همین چک‌لیست با تیک
- [x] commitهای معنادار جداگانه (مدل/قرارداد، زیرساخت، API، migration، آزمون‌ها)
- [x] push همهٔ تغییرات به مخزن اصلی و گزارش خروجی واقعی دستورها
      (تطبیق blob SHA همهٔ فایل‌های migration: Designer، body و Snapshot با نسخهٔ محلی یکسان شد)
- [x] اجرای مجدد پس از تعمیر فایل تست: «Build succeeded. 0 Warning(s), 0 Error(s)» و
      «Passed! - Failed: 0, Passed: 106, Skipped: 0, Total: 106»؛ push نسخهٔ سالم
      `AuthServiceTests.cs` به مخزن و تطبیق blob SHA پس از push

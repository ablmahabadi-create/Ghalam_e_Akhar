/** فونت‌های کتابی فارسی و مدیریت فونت سفارشی کاربر. */

export interface FontChoice {
  id: string
  label: string
  stack: string
  note?: string
  custom?: boolean
}

export const BOOK_FONTS: FontChoice[] = [
  {
    id: 'vazirmatn',
    label: 'وزیرمتن — متن روان',
    stack: "'Vazirmatn', system-ui, sans-serif",
    note: 'خوانا برای متن‌های بلند',
  },
  {
    id: 'naskh',
    label: 'نسخ کتابی — Noto Naskh',
    stack: "'Noto Naskh Arabic', 'Vazirmatn', serif",
    note: 'کلاسیک، مناسب چاپ',
  },
  {
    id: 'amiri',
    label: 'امیری — نسخ سنتی',
    stack: "'Amiri', 'Noto Naskh Arabic', serif",
    note: 'هم‌خوان با نسخه‌های قدیمی',
  },
  {
    id: 'markazi',
    label: 'مرکزی — متن ادبی',
    stack: "'Markazi Text', 'Vazirmatn', serif",
    note: 'سبک نشریه و رمان',
  },
  {
    id: 'system',
    label: 'فونت سیستم',
    stack: "system-ui, 'Segoe UI', sans-serif",
    note: 'سریع‌ترین گزینه',
  },
]

export const CUSTOM_FONTS_KEY = 'qalam-print-custom-fonts'

export interface StoredFont {
  id: string
  label: string
  family: string
  dataUrl: string
}

export function fontStack(family: string): string {
  return `'${family.replace(/'/g, '')}', 'Vazirmatn', sans-serif`
}

export function loadStoredFonts(): StoredFont[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(CUSTOM_FONTS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.filter((item): item is StoredFont => {
      if (!item || typeof item !== 'object') return false
      const font = item as Partial<StoredFont>
      return Boolean(font.id && font.label && font.family && font.dataUrl)
    })
  } catch {
    return []
  }
}

/** ذخیرهٔ فونت‌ها؛ اگر فضای مرورگر کافی نباشد false برمی‌گرداند. */
export function persistFonts(fonts: StoredFont[]): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(CUSTOM_FONTS_KEY, JSON.stringify(fonts))
    return true
  } catch {
    return false
  }
}

/** ثبت فونت در سند؛ فونت ثبت‌شده بلافاصله در پیش‌نمایش و چاپ استفاده می‌شود. */
export async function registerFont(font: StoredFont): Promise<boolean> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return false

  const already = Array.from(document.fonts).some((face) => face.family === font.family)
  if (already) return true

  try {
    const face = new FontFace(font.family, `url(${font.dataUrl})`)
    await face.load()
    document.fonts.add(face)
    return true
  } catch {
    return false
  }
}

/** خواندن فایل فونت کاربر و تبدیل آن به رکورد قابل ذخیره. */
export function readFontFile(file: File): Promise<StoredFont> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('خواندن فایل فونت ناموفق بود.'))
    reader.onload = () => {
      const result = reader.result
      if (typeof result !== 'string') {
        reject(new Error('فرمت فونت پشتیبانی نمی‌شود.'))
        return
      }

      const stamp = Date.now().toString(36)
      resolve({
        id: `font-${stamp}`,
        label: file.name.replace(/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/, ''),
        family: `QalamFont-${stamp}`,
        dataUrl: result,
      })
    }
    reader.readAsDataURL(file)
  })
}

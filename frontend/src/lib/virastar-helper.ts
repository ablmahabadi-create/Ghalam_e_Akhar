import Virastar from 'virastar'
import type { VirastarOptions } from 'virastar'

/**
 * گزینه‌های پیش‌فرض ویراستاری متن پیش از ارسال به API هوش مصنوعی.
 *
 * - نیم‌فاصله، حروف عربی/فارسی، علائم نگارشی و فاصله‌ها اصلاح می‌شوند.
 * - HTML، لینک‌ها، کامنت‌ها و frontmatter دست‌نخورده می‌مانند.
 * - اعداد انگلیسی به فارسی تبدیل نمی‌شوند تا شناسه‌ها، نسخه‌ها و کدها خراب نشوند.
 */
export const VIRASTAR_HELPER_OPTIONS: VirastarOptions = {
  fix_english_numbers: false,
  fix_arabic_numbers: true,
  preserve_HTML: true,
  preserve_URIs: true,
  preserve_entities: true,
  preserve_comments: true,
  preserve_frontmatter: true,
}

/** بخش‌هایی که ویراستار نباید به آن‌ها دست بزند: بلوک کد، کد درون‌خطی، لینک و شمارهٔ نسخه. */
const PROTECTED_PATTERNS: readonly RegExp[] = [
  /```[\s\S]*?```/g,
  /`[^`\n]+`/g,
  /(?:https?:\/\/|www\.)[^\s]+/g,
  /\bv?\d+(?:\.\d+)+\b/g,
]

const MARKER = 'zqph'
const markerFor = (index: number): string => `${MARKER}${index}${MARKER}`
const markerPattern = new RegExp(`${MARKER}(\\d+)${MARKER}`, 'g')

const defaultEditor = new Virastar(VIRASTAR_HELPER_OPTIONS)

/** متن فارسی را برای ارسال به API هوش مصنوعی آماده می‌کند. */
export function virastarHelper(text: string, options?: VirastarOptions): string {
  if (!text || !text.trim()) return ''

  const saved: string[] = []
  let guarded = text

  for (const pattern of PROTECTED_PATTERNS) {
    guarded = guarded.replace(pattern, (match) => {
      saved.push(match)
      return markerFor(saved.length - 1)
    })
  }

  const editor = options ? new Virastar({ ...VIRASTAR_HELPER_OPTIONS, ...options }) : defaultEditor
  const cleaned = editor.cleanup(guarded)

  return cleaned
    .replace(markerPattern, (_match, index: string) => saved[Number(index)] ?? '')
    .replace(/[ \t]+$/gm, '') // فاصله‌های انتهای هر خط
    .replace(/\n{3,}/g, '\n\n') // حداکثر یک خط خالی پشت‌سرهم
    .trim()
}

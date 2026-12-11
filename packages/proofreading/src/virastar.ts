import { diffChars } from 'diff'
import createVirastar from '@nekofar/virastar'
import { changeLabel } from './suggestion-preview'
import type { ChapterSuggestion } from './types'

const virastar = createVirastar()
export const VIRASTAR_RULE = 'nekofar-virastar'

function describeChange(original: string, suggested: string) {
  const before = changeLabel(original)
  const after = changeLabel(suggested)
  if (after === 'نیم‌فاصله') return { title: 'اصلاح نیم‌فاصله', explanation: 'نیم‌فاصله اجزای واژه را جدا می‌کند و آن‌ها را در یک واژه نگه می‌دارد.' }
  if (before || after) return {
    title: 'اصلاح فاصله‌گذاری',
    explanation: !suggested ? 'فاصله یا شکست خط اضافه از متن برداشته می‌شود.' : !original ? 'برای جدا شدن بخش‌های متن، فاصله یا شکست خط اضافه می‌شود.' : 'فاصله‌گذاری این بخش یکدست می‌شود.'
  }
  if (/^[پپ]/+$/u.test(original + suggested)) return {
    title: 'اصلاح نشانه‌گذاری',
    explanation: 'نشانهٔ نگارشی این بخش تغییر می‌کند. هر دو نسخه را در متن مقایسه کنید.',
  }
  if (/[يكى]/u.test(original) && /[یک]/u.test(suggested)) return {
    title: 'یکدست‌سازی حروف فارسی',
    explanation: 'شکل عربی حرف با شکل فارسی آن جایگزین می‌شود.',
  }
  return { title: 'اصلاح نگارشی', explanation: '' }
}
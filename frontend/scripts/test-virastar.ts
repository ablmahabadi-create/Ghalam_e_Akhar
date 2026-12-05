/**
 * تست سادهٔ کمک‌تابع ویراستار فارسی.
 * اجرا: npx tsx scripts/test-virastar.ts
 */
import { virastarHelper } from '../src/lib/virastar-helper'

const samples: Array<{ title: string; text: string }> = [
  {
    title: 'متن با حروف عربی، نیم‌فاصله و علائم نادرست',
    text:
      'سلام دوست عزيز، اين يك متن نمونه ا‌ست كه با كتابت غلط نوشته شده ... اميدوارم خوب باشي !\n' +
      '   ما مي خواهيم در سال 1404 كتاب جديدي منتشر كنيم .   ',
  },
  {
    title: 'متن فنی که نباید خراب شود',
    text:
      'با نسخهٔ v0.22.1 و شناسهٔ ABC-123 کار کنید و به https://example.com/a b مراجعه کنید.\n' +
      '<b>متن پررنگ</b> و 2 تا کد ' + '`const a = 1`' + ' باید سالم بماند',
  },
]

for (const sample of samples) {
  console.log('\n=== ' + sample.title + ' ===')
  console.log('قبل :', JSON.stringify(sample.text))
  console.log('بعد :', JSON.stringify(virastarHelper(sample.text)))
  console.log('نمایش بعد:\n' + virastarHelper(sample.text))
}

console.log('\n=== ورودی خالی ===')
console.log('قبل:', JSON.stringify('   \n  '), '| بعد:', JSON.stringify(virastarHelper('   \n  ')))

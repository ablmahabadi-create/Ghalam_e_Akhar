import assert from 'node:assert/strict'
import test from 'node:test'
import { BUILTIN_TEMPLATES, getTemplateById, getTemplatesByLanguage } from '../builtin-templates'
import { templateToPrintSettings, printSettingsToTemplate } from '../template-converter'
import { DEFAULT_PRINT_SETTINGS } from '../settings'

test('exactly four built-in templates cover two Persian and two Arabic books', () => {
  assert.equal(BUILTIN_TEMPLATES.length, 4)
  assert.equal(getTemplatesByLanguage('persian').length, 2)
  assert.equal(getTemplatesByLanguage('arabic').length, 2)
})

test('Persian raqi research uses the documented dimensions and body typography', () => {
  const template = getTemplateById('persian-raqi-research')
  assert.ok(template)
  assert.deepEqual([template.pageWidth, template.pageHeight, template.marginTop, template.marginBottom], [150, 225, 30, 20])
  assert.equal(template.styles.body.fontSize, 13)
  assert.match(template.styles.body.fontFamily, /IRLotus/)
})

test('both Vaziri templates follow the main style table dimensions', () => {
  for (const id of ['persian-vaziri-educational', 'arabic-vaziri-educational']) {
    const template = getTemplateById(id)
    assert.ok(template)
    assert.deepEqual([template.pageWidth, template.pageHeight, template.marginTop, template.marginBottom], [175, 245, 35, 25])
  }
  assert.equal(getTemplateById('persian-vaziri-educational')?.styles.body.fontSize, 14)
  assert.match(getTemplateById('arabic-vaziri-educational')?.styles.body.fontFamily ?? '', /Taher/)
})

test('Arabic templates retain Quran and English footnote font exceptions', () => {
  for (const template of getTemplatesByLanguage('arabic')) {
    assert.match(template.styles.quran?.fontFamily ?? '', /KFGQPC/)
    assert.match(template.styles.footnoteEnglish?.fontFamily ?? '', /Times New Roman/)
    assert.match(template.styles.heading1?.fontFamily ?? '', /Taher/)
  }
})

test('template conversion maps page, body, headings, and print controls', () => {
  const template = getTemplateById('persian-raqi-research')
  assert.ok(template)
  const settings = templateToPrintSettings(template)
  assert.equal(settings.page.widthMm, 150)
  assert.equal(settings.page.heightMm, 225)
  assert.equal(settings.body.fontSizePt, 13)
  assert.equal(settings.body.firstLineIndentMm, 6)
  assert.equal(settings.headings.chapterPt, 16)
  assert.equal(settings.numbering.enabled, true)
})

test('print settings round-trip into a valid custom template', () => {
  const template = printSettingsToTemplate(DEFAULT_PRINT_SETTINGS, {
    name: 'قالب آزمایشی', language: 'persian', bookType: 'research', bookSize: 'raqi',
  })
  assert.equal(template.isBuiltIn, false)
  assert.equal(template.pageWidth, DEFAULT_PRINT_SETTINGS.page.widthMm)
  assert.equal(template.styles.body.fontSize, DEFAULT_PRINT_SETTINGS.body.fontSizePt)
  assert.equal(template.rules.afterNumberPunctuation, '.')
})

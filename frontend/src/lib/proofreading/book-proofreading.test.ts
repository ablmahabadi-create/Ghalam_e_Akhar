import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { proofreadBookText, suggestionsOverlap } from './book-proofreading'
import { parsePersianLexicon } from './persian-lexicon'

const lexicon = parsePersianLexicon(readFileSync(fileURLToPath(new URL('../../../public/persian-lexicon-hazm.txt', import.meta.url)), 'utf8'))

test('book pipeline combines independent engines without conflicting edits', () => {
  const text = 'اين کتاب ها را می خوانم.\n'
  const suggestions = proofreadBookText({ text, protectedRanges: [] }, lexicon)
  assert.deepEqual(suggestions.map((item) => [item.originalText, item.suggestedText, item.ruleId]), [
    ['کتاب ها', 'کتاب‌ها', 'persian-compound-word'],
    ['می خوانم', 'می‌خوانم', 'persian-compound-word'],
    ['ي', 'ی', 'nekofar-virastar'],
  ])
  for (const [index, item] of suggestions.entries()) {
    assert.equal(text.slice(item.startOffset, item.endOffset), item.originalText)
    assert.ok(suggestions.slice(index + 1).every((other) => !suggestionsOverlap(item, other)))
  }
})

test('book pipeline preserves correct half-spaces and protected spans', () => {
  const correct = 'او می‌رود و کتاب‌ها را می‌خواند.\n'
  assert.deepEqual(proofreadBookText({ text: correct, protectedRanges: [] }, lexicon), [])
  const text = 'کتاب ها و می رود.\n'
  const suggestions = proofreadBookText({ text, protectedRanges: [{ start: 0, end: 7 }] }, lexicon)
  assert.ok(suggestions.some((item) => item.originalText === 'می رود'))
  assert.ok(suggestions.every((item) => item.startOffset >= 7))
})

test('book pipeline still provides non-lexical suggestions when lexicon is missing', () => {
  const text = 'اين کتاب ها\n'
  const suggestions = proofreadBookText({ text, protectedRanges: [] })
  assert.ok(suggestions.some((item) => item.originalText === 'ي' && item.suggestedText === 'ی'))
  assert.ok(suggestions.every((item) => item.ruleId !== 'persian-compound-word'))
})

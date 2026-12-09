import assert from 'node:assert/strict'
import test from 'node:test'
import { isSuggestionSnapshotCurrent, resolveSuggestionRange, type EditorTextMap } from './text-map'

function map(text: string): EditorTextMap {
  return { text, positions: Array.from({ length: text.length }, (_, index) => index + 1), protectedRanges: [] }
}

test('resolves an exact suggestion at its original UTF-16 offsets', () => {
  const text = '😀 کتاب کتاب'
  const start = text.lastIndexOf('کتاب')
  assert.deepEqual(resolveSuggestionRange(map(text), {
    startOffset: start, endOffset: start + 4, originalText: 'کتاب',
  }), { from: start + 1, to: start + 5 })
})

test('does not move a stale suggestion to another repeated occurrence', () => {
  const text = 'دفتر کتاب'
  assert.equal(resolveSuggestionRange(map(text), {
    startOffset: 0, endOffset: 4, originalText: 'کتاب',
  }), null)
})

test('rejects inconsistent and out-of-bounds offsets', () => {
  const current = map('کتاب')
  assert.equal(resolveSuggestionRange(current, { startOffset: 0, endOffset: 3, originalText: 'کتاب' }), null)
  assert.equal(resolveSuggestionRange(current, { startOffset: -1, endOffset: 3, originalText: 'کتاب' }), null)
  assert.equal(resolveSuggestionRange(current, { startOffset: 5, endOffset: 5, originalText: '' }), null)
})

test('insertion is anchored only when snapshot is still current', () => {
  const before = map('می رود')
  const insertion = { startOffset: 2, endOffset: 2, originalText: '' }
  assert.equal(isSuggestionSnapshotCurrent(before.text, before), true)
  assert.deepEqual(resolveSuggestionRange(before, insertion), { from: 3, to: 3 })
  assert.equal(isSuggestionSnapshotCurrent(before.text, map('او می رود')), false)
  assert.equal(isSuggestionSnapshotCurrent(undefined, before), false)
})

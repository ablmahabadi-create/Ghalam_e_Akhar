import assert from 'node:assert/strict'
import test from 'node:test'
import { Schema } from '@tiptap/pm/model'
import { EditorState } from '@tiptap/pm/state'
import { buildTextMap, isSuggestionSnapshotCurrent, resolveSuggestionRange } from './text-map'
import { proofreadWithVirastar } from '../proofreading/virastar'
import { acknowledgeRecoveryDraft, readRecoveryDraft, writeRecoveryDraft } from './recovery-draft'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    hardBreak: { inline: true, group: 'inline', selectable: false },
  },
  marks: { code: {} },
})

function makeDoc(text: string) {
  return schema.node('doc', null, [schema.node('paragraph', null, [schema.text(text)])])
}

test('real editor transaction applies a suggestion at its mapped position', () => {
  const state = EditorState.create({ doc: makeDoc('😀 اين كتاب') })
  const snapshot = buildTextMap(state.doc)
  const suggestion = proofreadWithVirastar(snapshot.text).find((item) => item.originalText === 'ي')
  assert.ok(suggestion)
  assert.equal(isSuggestionSnapshotCurrent(snapshot.text, buildTextMap(state.doc)), true)
  const range = resolveSuggestionRange(snapshot, suggestion)
  assert.ok(range)
  const next = state.apply(state.tr.insertText(suggestion.suggestedText, range.from, range.to))
  assert.equal(next.doc.textContent, '😀 این كتاب')
  assert.equal(isSuggestionSnapshotCurrent(snapshot.text, buildTextMap(next.doc)), false)
})

test('recovery acknowledgement retains edits made during an in-flight save', () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  try {
    assert.equal(writeRecoveryDraft('chunk', { base: 'A', html: 'C' }), true)
    acknowledgeRecoveryDraft('chunk', 'A', 'B')
    assert.deepEqual(readRecoveryDraft('chunk'), { base: 'B', html: 'C' })
    acknowledgeRecoveryDraft('chunk', 'B', 'C')
    assert.equal(readRecoveryDraft('chunk'), null)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('recovery fails safely when storage is unavailable', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => { throw new Error('storage unavailable') },
  })
  try {
    assert.equal(writeRecoveryDraft('chunk', { base: 'A', html: 'B' }), false)
    assert.equal(readRecoveryDraft('chunk'), null)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

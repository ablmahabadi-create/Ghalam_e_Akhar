import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

/**
 * نقشهٔ متن سند: متن ساده و موقعیت هر نویسه در درخت ProseMirror.
 * مرز بلوک‌ها با یک نویسهٔ خط جدید نمایش داده می‌شود تا با استخراج متن سمت سرور هم‌خوان بماند.
 */
export interface EditorTextMap {
  text: string
  positions: number[]
  protectedRanges: { start: number; end: number }[]
}

/** ساخت نقشهٔ متن از سند ویرایشگر. */
export function buildTextMap(doc: ProseMirrorNode): EditorTextMap {
  const positions: number[] = []
  const protectedRanges: { start: number; end: number }[] = []
  let text = ''

  const push = (value: string, position: number): void => {
    text += value
    positions.push(position)
  }

  const walk = (node: ProseMirrorNode, position: number): void => {
    if (node.isText) {
      const value = node.text ?? ''
      const start = text.length
      for (let index = 0; index < value.length; index += 1) {
        push(value[index] ?? '', position + index)
      }
      if (node.marks.some((mark) => mark.type.name === 'code')) {
        protectedRanges.push({ start, end: text.length })
      }
      return
    }

    if (node.type.name === 'hardBreak') {
      push('\n', position)
      return
    }

    if (node.type.name === 'image') {
      return
    }

    node.forEach((child, offset) => {
      walk(child, position + 1 + offset)
    })

    if (node.isTextblock) {
      push('\n', position + node.nodeSize - 1)
    }
  }

  doc.forEach((child, offset) => {
    walk(child, offset)
  })

  return { text, positions, protectedRanges }
}

/** تبدیل بازهٔ متنی به بازهٔ موقعیت ویرایشگر. */
function toRange(map: EditorTextMap, start: number, end: number): { from: number; to: number } | null {
  if (start < 0 || end <= start || end > map.positions.length) return null

  const from = map.positions[start]
  const last = map.positions[end - 1]
  if (from === undefined || last === undefined) return null

  return { from, to: last + 1 }
}

/**
 * یافتن بازهٔ یک پیشنهاد در سند.
 * ابتدا آفست سرور آزموده می‌شود و در صورت ناهم‌خوانی، نزدیک‌ترین تکرار متن اصلی انتخاب می‌شود.
 */
export function resolveSuggestionRange(
  map: EditorTextMap,
  suggestion: { startOffset: number; endOffset?: number; originalText: string },
): { from: number; to: number } | null {
  const { originalText } = suggestion
  const hint = suggestion.startOffset
  if (!originalText) {
    if (suggestion.endOffset !== hint || hint < 0 || hint > map.positions.length) return null
    const anchor = map.positions[hint] ?? (map.positions.at(-1) ?? 0) + 1
    return { from: anchor, to: anchor }
  }

  if (map.text.slice(hint, hint + originalText.length) === originalText) {
    return toRange(map, hint, hint + originalText.length)
  }

  let best = -1
  let bestDistance = Number.POSITIVE_INFINITY
  let cursor = map.text.indexOf(originalText)

  while (cursor >= 0) {
    const distance = Math.abs(cursor - hint)
    if (distance < bestDistance) {
      bestDistance = distance
      best = cursor
    }
    cursor = map.text.indexOf(originalText, cursor + 1)
  }

  if (best < 0) return null
  return toRange(map, best, best + originalText.length)
}

/** شمارش واژه‌های متن با در نظر گرفتن نیم‌فاصله. */
export function countWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]+(?:[\u200C'’][\p{L}\p{N}]+)*/gu)
  return matches ? matches.length : 0
}

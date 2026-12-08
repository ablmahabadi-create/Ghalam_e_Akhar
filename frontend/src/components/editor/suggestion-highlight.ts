import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { buildTextMap, resolveSuggestionRange } from '@/lib/documents/text-map'
import { suggestionPreview } from '@/lib/documents/suggestion-preview'
import type { DocumentSuggestion } from '@/types/document'

export interface HighlightState {
  suggestions: DocumentSuggestion[]
  activeId: string | null
}

export interface SuggestionHighlightOptions {
  getState: () => HighlightState
}

/**
 * افزونهٔ نمایش زیرخط رنگی پیشنهادها داخل متن.
 * وضعیت از بیرون (ref) خوانده می‌شود تا با تغییر پیشنهادها یا کارت فعال، تزئین‌ها بازسازی شوند.
 */
export const SuggestionHighlight = Extension.create<SuggestionHighlightOptions>({
  name: 'suggestionHighlight',

  addOptions() {
    return {
      getState: () => ({ suggestions: [], activeId: null }),
    }
  },

  addProseMirrorPlugins() {
    const options = this.options

    return [
      new Plugin({
        key: new PluginKey('suggestionHighlight'),
        props: {
          decorations(state) {
            const { suggestions, activeId } = options.getState()
            if (suggestions.length === 0) {
              return DecorationSet.empty
            }

            const map = buildTextMap(state.doc)
            const decorations: Decoration[] = []

            for (const suggestion of suggestions) {
              const range = resolveSuggestionRange(map, suggestion)
              if (!range) continue
              const { before, after } = suggestionPreview(map, suggestion)
              const from = range.from - before.length
              const to = range.to + after.length

              if (from === to) {
                decorations.push(Decoration.widget(
                  range.from,
                  () => {
                    const marker = document.createElement('span')
                    marker.className = `q-insertion-marker q-underline q-underline--${suggestion.categoryKey}${
                      activeId === suggestion.id ? ' is-active' : ''
                    }`
                    marker.dataset.suggestionId = suggestion.id
                    marker.textContent = '\u200b'
                    marker.setAttribute('aria-label', suggestion.title)
                    return marker
                  },
                  { key: `${suggestion.id}:${activeId === suggestion.id}`, side: -1 },
                ))
                continue
              }

              decorations.push(
                Decoration.inline(from, to, {
                  class: `q-underline q-underline--${suggestion.categoryKey}${
                    activeId === suggestion.id ? ' is-active' : ''
                  }`,
                  'data-suggestion-id': suggestion.id,
                  title: suggestion.title,
                }),
              )
            }

            return DecorationSet.create(state.doc, decorations)
          },
        },
      }),
    ]
  },
})

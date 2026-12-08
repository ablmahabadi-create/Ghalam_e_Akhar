'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { EditorContent, useEditor, type Editor, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { TextSelection } from '@tiptap/pm/state'
import { closeHistory } from '@tiptap/pm/history'

import { EditorTopbar, type SaveState } from '@/components/editor/editor-topbar'
import { EditorToolbar } from '@/components/editor/editor-toolbar'
import { SuggestionPanel, type PanelTab } from '@/components/editor/suggestion-panel'
import { EditorDrawer } from '@/components/editor/editor-drawer'
import { PrintPreviewPanel } from '@/components/editor/print-preview/print-preview-panel'
import { GoalsDialog, shouldShowGoalsOnNew } from '@/components/editor/goals-dialog'
import { VersionsDialog } from '@/components/editor/versions-dialog'
import { SuggestionHighlight, type HighlightState } from '@/components/editor/suggestion-highlight'
import { ConfirmDialog } from '@/components/docs/ui'
import { ErrorBanner } from '@/components/docs/empty-state'
import { useDocumentCreation } from '@/components/docs/use-document-creation'
import { useBookUpload } from '@/features/books/use-book-upload'
import { deleteBook, downloadBookExport } from '@/lib/api/books'
import { buildTextMap, countWords, resolveSuggestionRange } from '@/lib/documents/text-map'
import { proofreadWithVirastar, VIRASTAR_RULE } from '@/lib/proofreading/virastar'
import { COMPOUND_WORD_RULE, findCompoundSuggestions } from '@/lib/proofreading/compound-words'
import { loadPersianLexicon, type PersianLexicon } from '@/lib/proofreading/persian-lexicon'
import {
  acceptSuggestion,
  analyzeDocument,
  deleteDocument,
  dismissSuggestion,
  downloadDocument,
  emptyMetrics,
  plainTextToHtml,
  updateDocument,
} from '@/lib/api/documents'
import type {
  AnalysisMetrics,
  CategoryKey,
  CategoryScore,
  DocumentDetail,
  DocumentGoals,
  DocumentSuggestion,
} from '@/types/document'
import type { BookChunk } from '@/types/book'

const DEFAULT_CATEGORIES: CategoryScore[] = [
  { category: 'Correctness', categoryKey: 'correctness', score: 100, issueCount: 0 },
  { category: 'Clarity', categoryKey: 'clarity', score: 100, issueCount: 0 },
  { category: 'Engagement', categoryKey: 'engagement', score: 100, issueCount: 0 },
  { category: 'Delivery', categoryKey: 'delivery', score: 100, issueCount: 0 },
]

/** تبدیل متن جایگزین (با احتمال خط جدید) به محتوای مجاز TipTap. */
function toInsertContent(text: string): string | JSONContent[] {
  const nodes: JSONContent[] = []
  text.split('\n').forEach((part, index) => {
    if (index > 0) nodes.push({ type: 'hardBreak' })
    if (part.length > 0) nodes.push({ type: 'text', text: part })
  })

  return nodes.length > 0 ? nodes : ''
}

function isLocalSuggestion(suggestion: DocumentSuggestion) {
  return suggestion.ruleId === VIRASTAR_RULE || suggestion.ruleId === COMPOUND_WORD_RULE
}

function localSuggestionKey(suggestion: DocumentSuggestion) {
  return JSON.stringify([suggestion.ruleId, suggestion.startOffset, suggestion.originalText, suggestion.suggestedText])
}

function suggestionsOverlap(first: DocumentSuggestion, second: DocumentSuggestion) {
  if (first.startOffset === second.startOffset) return true
  return first.startOffset < second.endOffset && second.startOffset < first.endOffset
}

/** تخمین زمان مطالعه پیش از اولین تحلیل. */
function estimateReadingMinutes(words: number): number {
  return Math.round((words / 200) * 10) / 10
}

/**
 * ویرایشگر سند به سبک گرامرلی (RTL):
 * نوار بالا، برگهٔ ویرایش با زیرخط رنگی، نوار ابزار پایین و ستون پیشنهادها.
 */
export function DocumentEditor({ initial, book, bookChunk, onBookChunkChange, renderNavigation, onRestore }: {
  initial: DocumentDetail
  book?: { id: string; title: string }
  bookChunk?: BookChunk
  onBookChunkChange?: (chunk: BookChunk) => void
  renderNavigation?: (save: () => Promise<boolean>) => ReactNode
  onRestore: (document: DocumentDetail) => void
}) {
  const router = useRouter()
  const documentId = initial.id
  const {
    creating,
    uploading,
    error: creationError,
    clearError: clearCreationError,
    createDocumentAndOpen,
    uploadAndOpen,
  } = useDocumentCreation()
  const bookUpload = useBookUpload()

  const [title, setTitle] = useState(initial.title)
  const [score, setScore] = useState(initial.overallScore)
  const [suggestions, setSuggestions] = useState<DocumentSuggestion[]>(() =>
    book ? [] : initial.suggestions,
  )
  const [goals, setGoals] = useState<DocumentGoals>(initial.goals)
  const [categories, setCategories] = useState<CategoryScore[]>(DEFAULT_CATEGORIES)
  const [metrics, setMetrics] = useState<AnalysisMetrics>(emptyMetrics)
  const [wordCount, setWordCount] = useState(initial.wordCount)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [analyzing, setAnalyzing] = useState(false)
  const [tab, setTab] = useState<PanelTab>('suggestions')
  const [activeCategory, setActiveCategory] = useState<CategoryKey | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [applyingAll, setApplyingAll] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [goalsOpen, setGoalsOpen] = useState(false)
  const [goalsBusy, setGoalsBusy] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md')
  const [printOpen, setPrintOpen] = useState(false)
  const [previewHtml, setPreviewHtml] = useState(initial.content)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const highlightRef = useRef<HighlightState>({ suggestions, activeId: null })
  const [dismissedLocal, setDismissedLocal] = useState<ReadonlySet<string>>(() => new Set())
  const [lexicon, setLexicon] = useState<PersianLexicon>()

  useEffect(() => {
    let mounted = true
    void loadPersianLexicon().then((data) => {
      if (mounted) setLexicon(data)
    }).catch((cause: unknown) => {
      console.warn('Could not load the Persian proofreading lexicon', cause)
    })
    return () => { mounted = false }
  }, [])
  const updateRef = useRef<(editor: Editor) => void>(() => undefined)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const analyzeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const contentRef = useRef(initial.content)
  const savingRef = useRef(false)
  const saveQueue = useRef<Promise<boolean>>(Promise.resolve(true))

  const persistContent = useCallback(
    (html: string): Promise<boolean> => {
      const next = saveQueue.current.then(async () => {
      if (html === contentRef.current) {
        setSaveState('saved')
        return true
      }

      savingRef.current = true
      setSaveState('saving')

      try {
        await updateDocument(documentId, { content: html })
        contentRef.current = html
        setSaveState('saved')
        return true
      } catch (cause) {
        setSaveState('error')
        setError(cause instanceof Error ? cause.message : 'ذخیرهٔ سند ناموفق بود.')
        return false
      } finally {
        savingRef.current = false
      }
      })
      saveQueue.current = next
      return next
    },
    [documentId],
  )

  const runAnalysisRef = useRef<() => Promise<void>>(async () => {})

  const scheduleAnalysis = useCallback((delay = 3500) => {
    if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
    analyzeTimer.current = setTimeout(() => {
      void runAnalysisRef.current()
    }, delay)
  }, [])

  const runAnalysis = useCallback(async () => {
    if (book) return
    if (savingRef.current) {
      scheduleAnalysis(900)
      return
    }

    setAnalyzing(true)
    try {
      const result = await analyzeDocument(documentId)
      setSuggestions(result.suggestions)
      setScore(result.overallScore)
      setCategories(result.categories)
      setMetrics(result.metrics)
      setWordCount(result.metrics.words)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تحلیل سند ناموفق بود.')
    } finally {
      setAnalyzing(false)
    }
  }, [book, documentId, scheduleAnalysis])

  runAnalysisRef.current = runAnalysis

  const handleContentChange = useCallback(
    (editor: Editor) => {
      setSaveState('saving')
      const textMap = buildTextMap(editor.state.doc)
      setWordCount(countWords(textMap.text))
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        void persistContent(editor.getHTML())
      }, 1000)

      // به‌روزرسانی زندهٔ پیش‌نمایش چاپ با تأخیر کوتاه تا تایپ روان بماند.
      if (previewTimer.current) clearTimeout(previewTimer.current)
      previewTimer.current = setTimeout(() => {
        setPreviewHtml(editor.getHTML())
      }, 250)

      if (!book) scheduleAnalysis(3500)
    },
    [book, persistContent, scheduleAnalysis],
  )

  updateRef.current = handleContentChange

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
        },
      }),
      Placeholder.configure({
        placeholder: 'شروع به نوشتن کنید… قلم آخر همزمان ویرایش می‌کند.',
      }),
      SuggestionHighlight.configure({ getState: () => highlightRef.current }),
    ],
    content: initial.content,
    editorProps: {
      attributes: {
        class: 'min-h-full outline-none',
        dir: 'rtl',
        role: 'textbox',
        'aria-label': 'متن سند',
        'aria-multiline': 'true',
        spellcheck: 'false',
      },
      handleClick: (_view, _pos, event) => {
        const target = event.target as HTMLElement | null
        const element = target?.closest?.('[data-suggestion-id]')
        const id = element?.getAttribute('data-suggestion-id')
        if (!id) return false

        setActiveId(id)
        setExpandedId(id)
        setTab('suggestions')
        setActiveCategory(null)
        if (!window.matchMedia('(min-width: 1024px)').matches) setPanelOpen(true)
        requestAnimationFrame(() => {
          const cards = document.querySelectorAll<HTMLElement>(`[data-card-anchor="${CSS.escape(id)}"]`)
          Array.from(cards).find((card) => card.getClientRects().length > 0)
            ?.scrollIntoView({ block: 'nearest' })
        })
        return true
      },
    },
    onUpdate: ({ editor: current }) => {
      updateRef.current(current)
    },
  })

  const editorDoc = editor?.state.doc
  const previewTextMap = useMemo(() => editorDoc ? buildTextMap(editorDoc) : null, [editorDoc])
  const localSuggestions = useMemo(() => {
    if (!previewTextMap) return []
    const { protectedRanges } = previewTextMap
    const text = previewTextMap.text.replace(/\n$/, '')
    const compounds = findCompoundSuggestions({ text, protectedRanges }, lexicon)
    return [
      ...compounds,
      ...proofreadWithVirastar(text, protectedRanges, true).filter((item) =>
        !compounds.some((compound) => suggestionsOverlap(compound, item))),
    ]
  }, [previewTextMap, lexicon])
  const reviewSuggestions = useMemo(() => [
    ...localSuggestions.filter((item) => !dismissedLocal.has(localSuggestionKey(item))),
    ...suggestions.filter((item) => !localSuggestions.some((local) => suggestionsOverlap(local, item))),
  ], [localSuggestions, suggestions, dismissedLocal])

  const flushSave = useCallback(async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    return editor ? persistContent(editor.getHTML()) : true
  }, [editor, persistContent])

  // همگام‌سازی زیرخط‌ها با وضعیت پنل
  useEffect(() => {
    highlightRef.current = { suggestions: reviewSuggestions, activeId }
    if (editor) {
      editor.view.dispatch(editor.state.tr.setMeta('suggestion-refresh', true))
    }
  }, [reviewSuggestions, activeId, editor])

  // تحلیل نخستین و پاک‌سازی تایمرها
  useEffect(() => {
    if (!book) void runAnalysis()

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
      if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
      if (titleTimer.current) clearTimeout(titleTimer.current)
      if (previewTimer.current) clearTimeout(previewTimer.current)
    }
  }, [book, runAnalysis])

  // نمایش پنجرهٔ اهداف برای سند تازه (مطابق ترجیح کاربر)
  useEffect(() => {
    const hasGoals = Boolean(initial.goals.audience || initial.goals.tone || initial.goals.format)
    if (hasGoals || initial.wordCount > 0) return
    if (!shouldShowGoalsOnNew()) return

    setGoalsOpen(true)
  }, [initial.goals, initial.wordCount])

  const commitTitle = useCallback(async () => {
    if (titleTimer.current) clearTimeout(titleTimer.current)

    const next = title.trim() || 'سند بدون عنوان'
    if (next === initial.title) return

    try {
      await updateDocument(documentId, { title: next })
      setTitle(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ذخیرهٔ عنوان ناموفق بود.')
    }
  }, [documentId, initial.title, title])

  const handleTitleChange = useCallback(
    (value: string) => {
      setTitle(value)
      if (titleTimer.current) clearTimeout(titleTimer.current)
      titleTimer.current = setTimeout(() => {
        void commitTitle()
      }, 1200)
    },
    [commitTitle],
  )

  const scrollToSuggestion = useCallback(
    (suggestion: DocumentSuggestion) => {
      if (!editor) return
      const range = resolveSuggestionRange(buildTextMap(editor.state.doc), suggestion)
      if (!range) return

      const { state, view } = editor
      view.dispatch(
        state.tr.setSelection(TextSelection.create(state.doc, range.from)).scrollIntoView(),
      )
    },
    [editor],
  )

  const handleAcceptAll = useCallback(async () => {
    if (!editor || !book || !bookChunk || applyingAll || busyId || reviewSuggestions.length === 0) return
    setApplyingAll(true)
    setError(null)

    try {
      const { state, view } = editor
      const map = buildTextMap(state.doc)
      const edits = reviewSuggestions.map((suggestion) => {
        const range = resolveSuggestionRange(map, suggestion)
        if (!range) throw new Error('یکی از پیشنهادها با متن فعلی هم‌خوان نیست. فهرست پیشنهادها را دوباره بررسی کنید.')
        return { ...range, text: suggestion.suggestedText }
      }).sort((first, second) => second.from - first.from || second.to - first.to)

      const transaction = closeHistory(state.tr)
      let nextStart = state.doc.content.size
      for (const { from, to, text } of edits) {
        if (to > nextStart) throw new Error('بعضی پیشنهادها روی یک بخش از متن‌اند. ابتدا یکی از آن‌ها را جداگانه اعمال کنید.')
        nextStart = from
        if (!text.includes('\n')) {
          transaction.insertText(text, from, to)
          continue
        }
        const marks = state.doc.resolve(from).marks()
        const nodes = text.split('\n').flatMap((line, index) => [
          ...(index > 0 ? [state.schema.nodes.hardBreak!.create()] : []),
          ...(line ? [state.schema.text(line, marks)] : []),
        ])
        transaction.replaceWith(from, to, nodes)
      }

      view.dispatch(transaction)
      if (saveTimer.current) clearTimeout(saveTimer.current)
      const updatedText = buildTextMap(editor.state.doc).text
      setExpandedId(null)
      setActiveId(null)
      if (await persistContent(editor.getHTML())) onBookChunkChange?.({ ...bookChunk, editedText: updatedText })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'اعمال پیشنهادهای چانک ناموفق بود.')
    } finally {
      setApplyingAll(false)
    }
  }, [editor, book, bookChunk, applyingAll, busyId, reviewSuggestions, persistContent, onBookChunkChange])

  const handleAccept = useCallback(
    async (suggestion: DocumentSuggestion) => {
      if (!editor) return
      setBusyId(suggestion.id)
      setError(null)

      try {
        if (book && bookChunk) {
          const range = resolveSuggestionRange(buildTextMap(editor.state.doc), suggestion)
          if (!range) throw new Error('این پیشنهاد با متن فعلی هم‌خوان نیست؛ متن چانک را دوباره بارگذاری کنید.')
          editor.chain().focus().insertContentAt({ from: range.from, to: range.to }, toInsertContent(suggestion.suggestedText)).run()
          if (saveTimer.current) clearTimeout(saveTimer.current)
          if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
          const updatedHtml = editor.getHTML()
          await updateDocument(documentId, { content: updatedHtml })
          contentRef.current = updatedHtml
          const updatedText = buildTextMap(editor.state.doc).text
          const updatedChunk = {
            ...bookChunk,
            editedText: updatedText,
          }
          onBookChunkChange?.(updatedChunk)
          setSaveState('saved')
          setExpandedId(null)
          setActiveId(null)
          return
        }

        const range = resolveSuggestionRange(buildTextMap(editor.state.doc), suggestion)
        if (!range) {
          setError('این پیشنهاد در متن فعلی پیدا نشد. شاید متن تغییر کرده باشد.')
          setBusyId(null)
          return
        }

        editor
          .chain()
          .focus()
          .insertContentAt({ from: range.from, to: range.to }, toInsertContent(suggestion.suggestedText))
          .run()

        if (saveTimer.current) clearTimeout(saveTimer.current)
        if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
        if (isLocalSuggestion(suggestion)) {
          if (await persistContent(editor.getHTML())) scheduleAnalysis(0)
          setExpandedId(null)
          setActiveId(null)
          return
        }
        contentRef.current = editor.getHTML()

        const decision = await acceptSuggestion(documentId, suggestion.id, editor.getHTML())
        setSuggestions(decision.suggestions)
        setScore(decision.overallScore)
        setSaveState('saved')
        setExpandedId(null)
        setActiveId(null)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'پذیرش پیشنهاد ناموفق بود.')
      } finally {
        setBusyId(null)
      }
    },
    [book, bookChunk, documentId, editor, onBookChunkChange, persistContent, scheduleAnalysis],
  )

  const handleDismiss = useCallback(
    async (suggestion: DocumentSuggestion) => {
      setBusyId(suggestion.id)
      setError(null)

      try {
        if (isLocalSuggestion(suggestion)) {
          setDismissedLocal((current) => new Set([...current, localSuggestionKey(suggestion)]))
          setExpandedId(null)
          setActiveId(null)
          return
        }
        const decision = await dismissSuggestion(documentId, suggestion.id)
        setSuggestions(decision.suggestions)
        setExpandedId(null)
        setActiveId(null)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'رد پیشنهاد ناموفق بود.')
      } finally {
        setBusyId(null)
      }
  },
    [documentId],
  )

  const saveGoals = useCallback(
    async (next: DocumentGoals) => {
      setGoalsBusy(true)
      try {
        await updateDocument(documentId, { goals: next })
        setGoals(next)
        setGoalsOpen(false)
        await runAnalysis()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'ذخیرهٔ اهداف ناموفق بود.')
      } finally {
        setGoalsBusy(false)
      }
    },
    [documentId, runAnalysis],
  )

  const applyRewrite = useCallback(
    async (text: string) => {
      const html = plainTextToHtml(text)
      editor?.commands.setContent(html)
      contentRef.current = html
      await updateDocument(documentId, { content: html })
      await runAnalysis()
    },
    [documentId, editor, runAnalysis],
  )

  const handleDownload = useCallback(async () => {
    try {
      if (!(await flushSave())) return
      if (book) await downloadBookExport(book.id, book.title)
      else await downloadDocument(documentId, title)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دانلود سند ناموفق بود.')
    }
  }, [book, documentId, flushSave, title])

  const handleDelete = useCallback(async () => {
    setDeleting(true)
    try {
      if (!(await flushSave())) {
        setDeleting(false)
        setDeleteOpen(false)
        return
      }
      if (book) await deleteBook(book.id)
      else await deleteDocument(documentId)
      router.push('/docs')
    } catch (cause) {
      setDeleteOpen(false)
      setError(cause instanceof Error ? cause.message : 'حذف سند ناموفق بود.')
      setDeleting(false)
    }
  }, [book, documentId, flushSave, router])

  const filteredSuggestions = useMemo(() => {
    const list = activeCategory
      ? reviewSuggestions.filter((item) => item.categoryKey === activeCategory)
      : reviewSuggestions
    return [...list].sort((a, b) => a.startOffset - b.startOffset)
  }, [activeCategory, reviewSuggestions])

  const readingMinutes =
    metrics.words > 0 ? metrics.readingTimeMinutes : estimateReadingMinutes(wordCount)

  const runEditorCommand = useCallback(
    (command: 'undo' | 'redo' | 'selectAll' | 'cut' | 'copy' | 'paste') => {
      if (!editor) return

      if (command === 'undo') {
        editor.chain().focus().undo().run()
        return
      }

      if (command === 'redo') {
        editor.chain().focus().redo().run()
        return
      }

      if (command === 'selectAll') {
        editor.chain().focus().selectAll().run()
        return
      }

      editor.commands.focus()
      try {
        document.execCommand(command)
      } catch {
        // برخی مرورگرها اجازهٔ چسباندن/برش برنامه‌ای نمی‌دهند.
      }
    },
    [editor],
  )

  const panelProps = {
    tab,
    onTabChange: setTab,
    suggestions: reviewSuggestions,
    filteredSuggestions,
    textMap: previewTextMap,
    categories,
    score,
    goals,
    activeCategory,
    onCategoryChange: setActiveCategory,
    expandedId,
    activeId,
    busyId,
    applyingAll,
    onAcceptAll: book && bookChunk && editor ? () => void handleAcceptAll() : undefined,
    onExpand: (id: string) => {
      setExpandedId((current) => (current === id ? null : id))
      if (expandedId === id) return
      setActiveId(id)
      const suggestion = reviewSuggestions.find((item) => item.id === id)
      if (suggestion) scrollToSuggestion(suggestion)
    },
    onActivate: setActiveId,
    onAccept: (suggestion: DocumentSuggestion) => void handleAccept(suggestion),
    onDismiss: (suggestion: DocumentSuggestion) => void handleDismiss(suggestion),
    onApplyRewrite: applyRewrite,
    documentId,
  }

  const renderPanel = (className?: string): ReactNode => (
    <SuggestionPanel {...panelProps} className={className} />
  )

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-q-surface">
      <div className="flex min-w-0 flex-1 flex-col">
        <EditorTopbar
          title={title}
          onTitleChange={handleTitleChange}
          onTitleCommit={() => void commitTitle()}
          saveState={saveState}
          score={score}
          analyzing={analyzing}
          categories={categories}
          onOpenDrawer={() => setDrawerOpen(true)}
          onOpenGoals={() => setGoalsOpen(true)}
          onOpenPanel={() => setPanelOpen((value) => !value)}
          panelOpen={panelOpen}
          onTogglePreview={() => setPrintOpen((value) => !value)}
          previewOpen={printOpen}
        />

        {renderNavigation?.(flushSave)}

        {(creationError || bookUpload.error || error) && (
          <div className="q-no-print border-b border-q-line px-3 py-2">
            <ErrorBanner
              message={creationError || bookUpload.error || error || ''}
              onClose={() => {
                clearCreationError()
                bookUpload.clearError()
                setError(null)
              }}
            />
          </div>
        )}

        <main className="q-print-area q-scroll min-h-0 flex-1 overflow-y-auto bg-q-canvas">
          <div className="mx-auto w-full max-w-4xl px-3 pb-10 pt-4 sm:px-6 sm:pt-7">
            <div className="q-paper overflow-hidden rounded-2xl border border-q-line shadow-q-sm">
              <div className="q-no-print flex flex-wrap items-center justify-between gap-2 border-b border-q-line px-4 py-3 sm:px-8">
                <h2 className="text-sm font-semibold text-q-ink">متن سند</h2>
                <span className="text-xs leading-5 text-q-soft">برای بررسی، روی بخش‌های زیرخط‌دار بزنید.</span>
              </div>
              <div className="q-editor px-4 py-5 sm:px-8 sm:py-8 xl:px-12" data-size={fontSize}>
                <EditorContent editor={editor} />
              </div>
            </div>
          </div>
        </main>

        <EditorToolbar editor={editor} words={wordCount} readingMinutes={readingMinutes} />
      </div>

      {!printOpen && renderPanel('hidden w-[362px] shrink-0 border-s border-q-line lg:flex')}

      {printOpen && (
        <div className="fixed inset-0 z-[70] xl:static xl:inset-auto xl:z-auto xl:w-[clamp(640px,52vw,1000px)] xl:shrink-0 xl:border-s xl:border-q-line">
          <div className="h-full w-full bg-q-surface shadow-2xl xl:shadow-none">
            <PrintPreviewPanel
              html={previewHtml}
              title={title}
              onClose={() => setPrintOpen(false)}
            />
          </div>
        </div>
      )}

      {panelOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setPanelOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 end-0 w-full max-w-[390px] shadow-2xl">
            {renderPanel('h-full')}
          </div>
        </div>
      )}

      <EditorDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        documentId={documentId}
        title={title}
        book={Boolean(book)}
        onCreate={() => void createDocumentAndOpen()}
        creating={creating}
        uploading={book ? bookUpload.uploading : uploading}
        onUpload={(file) => {
          void (async () => {
            if (!(await flushSave())) return
            if (book) await bookUpload.uploadAndOpen(file)
            else await uploadAndOpen(file)
          })()
        }}
        onDownload={() => void handleDownload()}
        onPrint={() => window.print()}
        onOpenVersions={() => void flushSave().then((saved) => { if (saved) setVersionsOpen(true) })}
        onDelete={() => setDeleteOpen(true)}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        onUndo={() => runEditorCommand('undo')}
        onRedo={() => runEditorCommand('redo')}
        onSelectAll={() => runEditorCommand('selectAll')}
        onCut={() => runEditorCommand('cut')}
        onCopy={() => runEditorCommand('copy')}
        onPaste={() => runEditorCommand('paste')}
      />

      <GoalsDialog
        open={goalsOpen}
        goals={goals}
        documentId={documentId}
        busy={goalsBusy}
        onClose={() => setGoalsOpen(false)}
        onSave={(next) => void saveGoals(next)}
      />

      <VersionsDialog
        open={versionsOpen}
        documentId={documentId}
        onRestore={onRestore}
        onClose={() => setVersionsOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={book ? 'انتقال کتاب به سطل زباله' : 'انتقال سند به سطل زباله'}
        description={`«${book?.title ?? title}» به سطل زباله منتقل می‌شود و می‌توانید آن را بازیابی کنید.`}
        confirmLabel="انتقال به سطل زباله"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  )
}

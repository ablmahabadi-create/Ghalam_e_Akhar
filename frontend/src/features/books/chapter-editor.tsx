export function ChapterEditor({ initial, book, bookChunk, onBookChunkChange, renderNavigation, onRestore, resumePosition }: {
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
import { SuggestionBubble } from '@/components/editor/suggestion-bubble'
import { EditorDrawer } from '@/components/editor/editor-drawer'
import { PrintPreviewPanel } from '@/components/editor/print-preview/print-preview-panel'
import { flowStyle } from '@/components/editor/print-preview/print-page'
import { BUILTIN_TEMPLATES, PERSIAN_RAQI_RESEARCH } from '@/lib/print/builtin-templates'
import { templateToPrintSettings } from '@/lib/print/template-converter'
import { loadPrintSettings, MM_TO_PX, savePrintSettings } from '@/lib/print/settings'
import { loadStoredFonts, registerFont } from '@/lib/print/fonts'
import { wordFontForStack } from '@/lib/print/word-font'
import { GoalsDialog, shouldShowGoalsOnNew } from '@/components/editor/goals-dialog'
import { VersionsDialog } from '@/components/editor/versions-dialog'
import { BookStyleGuideDialog } from '@/components/editor/book-style-guide-dialog'
import { SuggestionHighlight, type HighlightState } from '@/components/editor/suggestion-highlight'
import { ConfirmDialog } from '@/components/docs/ui'
import { ErrorBanner } from '@/components/docs/empty-state'
import { useBookUpload } from '@/features/books/use-book-upload'
import {
  acceptChapterSuggestion,
  analyzeChapter,
  deleteBook,
  dismissChapterSuggestion,
  downloadBookExport,
  emptyMetrics,
  getBookStyleGuide,
  getChapter,
  getChapterGoals,
  plainTextToHtml,
  saveChapter,
  updateBookPosition,
  updateBookPositionOnExit,
  updateBookStyleGuide,
  updateChapterGoals,
} from '@/lib/api/books'
import { protectedTermForSuggestion, withProtectedTerm, withoutProtectedTerm, type BookStyleGuide } from '@/lib/proofreading/book-style-guide'
import { ApiError } from '@/lib/api/client'
import { SaveConflictGate } from '@/lib/books/save-conflict-gate'
import {
  buildTextMap,
  countWords,
  editorPositionForPlainOffset,
  isSuggestionSnapshotCurrent,
  plainOffsetForEditorPosition,
  resolveSuggestionRange,
} from '@/lib/books/text-map'
import {
  acknowledgeRecoveryDraft,
  deleteRecoveryDraft,
  listRecoveryDrafts,
  recoveryTextPreview,
  writeRecoveryDraft,
  type StoredRecoveryDraft,
} from '@/lib/books/recovery-draft'
import { VIRASTAR_RULE } from '@/lib/proofreading/virastar'
import { COMPOUND_WORD_RULE } from '@/lib/proofreading/compound-words'
import { proofreadBookText, suggestionsOverlap } from '@/lib/proofreading/book-proofreading'
import { loadPersianLexicon, type PersianLexicon } from '@/lib/proofreading/persian-lexicon'
import type {
  AnalysisMetrics,
  BookGoals,
  BookChunk,
  CategoryKey,
  CategoryScore,
  ChapterDetail,
  ChapterSuggestion,
} from '@/types/book'
import { restoreEditorLineBreaks } from '@/lib/books/editor-line-breaks'

const DEFAULT_CATEGORIES: CategoryScore[] = [
  { category: 'Correctness', categoryKey: 'correctness', score: 100, issueCount: 0 },
  { category: 'Clarity', categoryKey: 'clarity', score: 100, issueCount: 0 },
  { category: 'Engagement', categoryKey: 'engagement', score: 100, issueCount: 0 },
  { category: 'Delivery', categoryKey: 'delivery', score: 100, issueCount: 0 },
]

function toInsertContent(text: string): string | JSONContent[] {
  const nodes: JSONContent[] = []
  text.split('\n').forEach((part, index) => {
    if (index > 0) nodes.push({ type: 'hardBreak' })
    if (part.length > 0) nodes.push({ type: 'text', text: part })
  })
  return nodes.length > 0 ? nodes : ''
}

function isLocalSuggestion(suggestion: ChapterSuggestion) {
  return suggestion.ruleId === VIRASTAR_RULE || suggestion.ruleId === COMPOUND_WORD_RULE
}

function localSuggestionKey(suggestion: ChapterSuggestion) {
  return JSON.stringify([suggestion.ruleId, suggestion.startOffset, suggestion.originalText, suggestion.suggestedText])
}

function estimateReadingMinutes(words: number): number {
  return Math.round((words / 200) * 10) / 10
  const router = useRouter()
  useEffect(() => {
    if (!bookId) return
    let cancelled = false
    setStyleGuide(null)
    setStyleGuideError(false)
    void getBookStyleGuide(bookId).then((guide) => {
      if (!cancelled) setStyleGuide(guide)
    }).catch(() => { if (!cancelled) setStyleGuideError(true) })
    return () => { cancelled = true }
  }, [bookId, styleGuideRetry])
  const [panelOpen, setPanelOpen] = useState(false)
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md')
  const [printOpen, setPrintOpen] = useState(false)
  const [layoutView, setLayoutView] = useState(false)
  const publisherDefaults = useMemo(() => templateToPrintSettings(PERSIAN_RAQI_RESEARCH), [])
  const [printSettings, setPrintSettings] = useState(() => loadPrintSettings(publisherDefaults))
  useEffect(() => savePrintSettings(printSettings), [printSettings])
  useEffect(() => {
    void Promise.all(loadStoredFonts().map((font) => registerFont(font)))
  }, [])
  const initialEditorContent = useMemo(
    () => bookId ? restoreEditorLineBreaks(initial.currentHtml) : initial.currentHtml,
    [bookId, initial.currentHtml],
  )
  const [previewHtml, setPreviewHtml] = useState(initialEditorContent)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const highlightRef = useRef<HighlightState>({ suggestions, activeId: null })
  const [bubbleOpen, setBubbleOpen] = useState(false)
  const [bubbleSuggestion, setBubbleSuggestion] = useState<ChapterSuggestion | null>(null)
  const bubbleAnchorRef = useRef<HTMLElement | null>(null)
  const [suggestionPopupOpen, setSuggestionPopupOpen] = useState(false)
  const [suggestionPopupSuggestion, setSuggestionPopupSuggestion] = useState<ChapterSuggestion | null>(null)
  const [dismissedLocal, setDismissedLocal] = useState<ReadonlySet<string>>(() => new Set())
  const [lexicon, setLexicon] = useState<PersianLexicon>()
  const [lexiconUnavailable, setLexiconUnavailable] = useState(false)

  useEffect(() => {
    let mounted = true
    void loadPersianLexicon().then((data) => {
      if (mounted) setLexicon(data)
    }).catch((cause: unknown) => {
      console.warn('Could not load the Persian proofreading lexicon', cause)
      if (mounted) setLexiconUnavailable(true)
    })
    return () => { mounted = false }
  }, [])
  const updateRef = useRef<(editor: Editor) => void>(() => undefined)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const analyzeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const contentRef = useRef(initial.currentHtml)
  const revisionRef = useRef(initial.chapter.currentRevisionId)
  const recoveryChecked = useRef(false)
  const [draftOwner] = useState(() => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`)
  const [recoveryDrafts, setRecoveryDrafts] = useState<StoredRecoveryDraft[]>([])
  const [selectedDraftKey, setSelectedDraftKey] = useState('')
  const [draftDeletionNotice, setDraftDeletionNotice] = useState('')
  const [localBackupFailed, setLocalBackupFailed] = useState(false)
  const savingRef = useRef(false)
  const saveQueue = useRef<Promise<boolean>>(Promise.resolve(true))
  const editorRef = useRef<Editor | null>(null)
  const conflictGate = useRef(new SaveConflictGate())
  const mainScrollRef = useRef<HTMLElement | null>(null)
  const positionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const selectionHeadRef = useRef<number | null>(null)
  const cursorOffsetRef = useRef(resumePosition?.cursorOffset ?? 0)
  const scrollRatioRef = useRef(resumePosition?.scrollRatio ?? 0)
  const positionRestored = useRef(false)
  const lastSavedPosition = useRef('')
  const [saveConflict, setSaveConflict] = useState<{ local: string; server: ChapterDetail | null; source: 'save' | 'restore' } | null>(null)
  const [loadingConflict, setLoadingConflict] = useState(false)
  const chapterId = initial.chapter.id
  const bookUpload = useBookUpload()

  const [title, setTitle] = useState(initial.chapter.title)
  const [score, setScore] = useState(0)
  const [suggestions, setSuggestions] = useState<ChapterSuggestion[]>(() => [])
  const [goals, setGoals] = useState<BookGoals>({ audience: null, tone: null, format: null })
  const [categories, setCategories] = useState<CategoryScore[]>(DEFAULT_CATEGORIES)
  const [metrics, setMetrics] = useState<AnalysisMetrics>(emptyMetrics)
  const [wordCount, setWordCount] = useState(initial.chapter.wordCount)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [analyzing, setAnalyzing] = useState(false)
  const [tab, setTab] = useState<PanelTab>('suggestions')
  const [activeCategory, setActiveCategory] = useState<CategoryKey | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [goalsOpen, setGoalsOpen] = useState(false)
  const [goalsBusy, setGoalsBusy] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [styleGuideOpen, setStyleGuideOpen] = useState(false)
  const [styleGuide, setStyleGuide] = useState<BookStyleGuide | null>(null)
  const [styleGuideError, setStyleGuideError] = useState(false)
  const [exceptionNotice, setExceptionNotice] = useState<{ term: string; guide: BookStyleGuide } | null>(null)
  const [undoingException, setUndoingException] = useState(false)
  const [styleGuideRetry, setStyleGuideRetry] = useState(0)
  const bookId = book?.id
}

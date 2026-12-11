'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, LoaderCircle, Save } from 'lucide-react'
import { DEFAULT_PRINT_SETTINGS, STANDARD_SIZES } from '@/lib/print/settings'
import { isPrintPresetFallbackActive, printPresetRepository, type PrintPreset, type PrintPresetStyle } from '@/lib/api/print-presets'
import type { PrintSettings } from '@/lib/print/types'

const CARDS: { style: PrintPresetStyle; slug: string; name: string; description: string; settings: PrintSettings }[] = [
  { style: 'classic', slug: 'classic-persian', name: 'کلاسیک', description: 'صفحه‌آرایی آرام و سنتی برای کتاب فارسی', settings: DEFAULT_PRINT_SETTINGS },
  {
    style: 'modern', slug: 'modern-persian', name: 'مدرن', description: 'ریتم بازتر و تیترهای واضح برای نثر امروز',
    settings: { ...DEFAULT_PRINT_SETTINGS, body: { ...DEFAULT_PRINT_SETTINGS.body, fontSizePt: 11.5, lineHeight: 2.05, paragraphGapMm: 2.2 }, headings: { ...DEFAULT_PRINT_SETTINGS.headings, chapterPt: 20, weight: 700 }, paper: { tone: 'white', texture: false } },
  },
  {
    style: 'minimal', slug: 'minimal-persian', name: 'مینیمال', description: 'سفیدی بیشتر، تزئین کمتر و تمرکز بر متن',
    settings: { ...DEFAULT_PRINT_SETTINGS, body: { ...DEFAULT_PRINT_SETTINGS.body, fontSizePt: 10.5, lineHeight: 1.9 }, headings: { ...DEFAULT_PRINT_SETTINGS.headings, chapterPt: 18, sectionPt: 13, weight: 600 }, header: { ...DEFAULT_PRINT_SETTINGS.header, enabled: false }, paper: { tone: 'white', texture: false } },
  },
]

function PageSwatch({ settings }: { settings: PrintSettings }) {
  const paper = settings.paper.tone === 'cream' ? '#f2ead8' : settings.paper.tone === 'dark' ? '#23252a' : '#fff'
  const ink = settings.paper.tone === 'dark' ? '#e4dfd3' : '#777166'
  return (
    <div className="flex h-28 items-center justify-center rounded-xl bg-[#e9e7e1] p-3">
      <div className="relative h-full aspect-[145/215] border border-black/10 shadow-sm" style={{ backgroundColor: paper }}>
        <div className="absolute inset-x-[18%] top-[18%] space-y-1.5" dir="rtl">
          <div className="mx-auto h-1 w-1/2 rounded-full" style={{ background: ink, opacity: 0.5 }} />
          <div className="mx-auto h-0.5 w-1/3 rounded-full" style={{ background: ink, opacity: 0.3 }} />
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-px rounded-full" style={{ width: i % 3 === 0 ? '72%' : '100%', background: ink, opacity: 0.32 }} />)}
        </div>
      </div>
    </div>
  )
}

export function AdminPrintPresetsGallery() {
  const [presets, setPresets] = useState<PrintPreset[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [cutId, setCutId] = useState('roqai')
  const [loading, setLoading] = useState(true)
  const fallback = useMemo(() => isPrintPresetFallbackActive(), [presets])

  async function refresh() {
    setLoading(true)
    try { setPresets(await printPresetRepository.listGlobal()); setNotice('') }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : 'دریافت قالب‌ها انجام نشد.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  function applyCut(settings: PrintSettings): PrintSettings {
    const cut = STANDARD_SIZES.find((size) => size.id === cutId)
    if (!cut) return settings
    return { ...settings, page: { ...settings.page, widthMm: cut.widthMm, heightMm: cut.heightMm, marginTopMm: cut.marginTopMm, marginBottomMm: cut.marginBottomMm, marginInnerMm: cut.marginInnerMm, marginOuterMm: cut.marginOuterMm } }
  }

  async function publish(card: typeof CARDS[number]) {
    setBusy(card.slug)
    try {
      const saved = await printPresetRepository.saveGlobal({
        slug: card.slug, name: name.trim() || card.name, description: card.description, style: card.style,
        settings: applyCut(card.settings), isDefault: false, isActive: true,
      })
      await printPresetRepository.setDefault(saved.id)
      await refresh()
      setNotice('قالب «' + saved.name + '» ذخیره و پیش‌فرض شد.')
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'ذخیرهٔ قالب انجام نشد.') }
    finally { setBusy(null) }
  }

  async function setDefault(preset: PrintPreset) {
    setBusy(preset.id)
    try {
      await printPresetRepository.setDefault(preset.id)
      await refresh()
      setNotice('قالب «' + preset.name + '» پیش‌فرض شد.')
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'تغییر قالب پیش‌فرض انجام نشد.') }
    finally { setBusy(null) }
  }

  return (
    <section className="space-y-5" dir="rtl">
      {fallback && <div role="status" className="rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-950">API قالب چاپ هنوز در دسترس نیست؛ تغییرها فعلاً فقط در همین مرورگر ذخیره می‌شوند.</div>}
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="space-y-1.5 text-xs font-medium">نام قالب برای انتشار<input value={name} onChange={(event) => setName(event.target.value)} placeholder="مثلاً: چاپ رقعی انتشارات" className="input-field w-full" /></label>
        <label className="space-y-1.5 text-xs font-medium">قطع پایه<select value={cutId} onChange={(event) => setCutId(event.target.value)} className="input-field min-w-40">{STANDARD_SIZES.map((size) => <option key={size.id} value={size.id}>{size.name}</option>)}</select></label>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {CARDS.map((card) => (
          <article key={card.slug} className="group rounded-2xl border border-border bg-card p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none">
            <PageSwatch settings={applyCut(card.settings)} />
            <div className="px-1 pt-3"><div className="flex justify-between gap-3"><h2 className="text-sm font-bold">{card.name}</h2><span className="text-[10px] text-muted-foreground">{STANDARD_SIZES.find((size) => size.id === cutId)?.name}</span></div>
              <p className="mt-1 min-h-10 text-xs leading-5 text-muted-foreground">{card.description}</p>
              <button type="button" disabled={busy !== null} onClick={() => void publish(card)} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50">
                {busy === card.slug ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />} ذخیره و انتشار
              </button>
            </div>
          </article>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-card">
        <header className="flex items-center justify-between border-b border-border px-4 py-3"><div><h2 className="text-sm font-bold">قالب‌های منتشرشده</h2><p className="mt-1 text-xs text-muted-foreground">قالب پایه برای کاربرانی که تغییر شخصی ندارند.</p></div>{loading && <LoaderCircle className="size-4 animate-spin" aria-label="در حال دریافت" />}</header>
        <div className="divide-y divide-border">
          {presets.length === 0 && !loading ? <p className="px-4 py-6 text-center text-xs text-muted-foreground">هنوز قالبی منتشر نشده است.</p> : presets.map((preset) => (
            <div key={preset.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center"><div className="w-28 shrink-0"><PageSwatch settings={preset.settings} /></div>
              <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="text-sm font-semibold">{preset.name}</span>{preset.isDefault && <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-[10px] text-primary"><Check className="size-3" /> پیش‌فرض</span>}</div><p className="mt-1 text-xs text-muted-foreground">{preset.description}</p></div>
              <button type="button" disabled={preset.isDefault || busy !== null} onClick={() => void setDefault(preset)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border px-3 text-xs font-medium transition hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">{busy === preset.id ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />} تعیین پیش‌فرض</button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BookOpen,
  ChevronDown,
  LayoutTemplate,
  Palette,
  Plus,
  RotateCcw,
  Ruler,
  Trash2,
  Type,
  Upload,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { TemplateSelector } from './template-selector'
import { BOOK_FONTS, fontStack, type StoredFont } from '@/lib/print/fonts'
import {
  STANDARD_SIZES,
  faDigits,
  fromMm,
  loadPresets,
  savePresets,
  toMm,
} from '@/lib/print/settings'
import type {
  BodyTypography,
  EdgeAlign,
  HeadingTypography,
  LengthUnit,
  PageNumberFormat,
  PagePreset,
  PageSetup,
  PageNumbering,
  PaperStyle,
  PaperTone,
  PrintSettings,
  RunningHeader,
  TextAlign,
} from '@/lib/print/types'

const inputClass =
  'h-7 w-full rounded-[5px] border border-q-line bg-q-surface px-1.5 text-[11.5px] tabular-nums text-q-ink outline-none transition focus:border-q-brand focus:ring-2 focus:ring-q-brand/15'

const miniButton =
  'inline-flex h-7 items-center justify-center gap-1 rounded-[5px] border border-q-line px-2 text-[11px] text-q-soft transition hover:bg-q-hover hover:text-q-ink'

function Section({
  title,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string
  icon: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <section className="border-b border-q-line last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-start transition hover:bg-q-hover/60"
        aria-expanded={open}
      >
        <span className="text-q-soft">{icon}</span>
        <span className="text-[12px] font-semibold text-q-ink">{title}</span>
        <ChevronDown
          className={cn('ms-auto size-3.5 text-q-faint transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && <div className="space-y-3 px-3 pb-3.5 pt-0.5">{children}</div>}
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[11px] text-q-soft">{label}</span>
        {hint && <span className="text-[10px] text-q-faint">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 999,
  step = 0.5,
  unit,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
}) {
  const [draft, setDraft] = useState(() => String(value))

  useEffect(() => {
    const parsed = Number(draft.replace(',', '.'))
    if (!Number.isFinite(parsed) || parsed !== value) setDraft(String(value))
    // فقط تغییر مقدار بیرونی باعث بازنویسی ورودی می‌شود تا نقطهٔ اعشار پاک نشود.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const commit = (raw: string) => {
    setDraft(raw)
    const parsed = Number(raw.replace(',', '.'))
    if (!Number.isFinite(parsed)) return
    const clamped = Math.min(max, Math.max(min, parsed))
    onChange(Math.round(clamped * 100) / 100)
  }

  return (
    <Field label={label} hint={unit}>
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          value={draft}
          step={step}
          min={min}
          max={max}
          onChange={(event) => commit(event.target.value)}
          onBlur={() => setDraft(String(value))}
          className={cn(inputClass, unit && 'pe-7')}
          aria-label={label}
        />
        {unit && (
          <span className="pointer-events-none absolute inset-y-0 end-1.5 flex items-center text-[10px] text-q-faint">
            {unit}
          </span>
        )}
      </div>
    </Field>
  )
}

function Select<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  ariaLabel?: string
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      className={cn(inputClass, 'cursor-pointer')}
      aria-label={ariaLabel}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="flex rounded-[5px] border border-q-line p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'h-6 flex-1 rounded-[4px] text-[10.5px] transition',
            value === option.value
              ? 'bg-q-brand-soft font-semibold text-q-brand-ink'
              : 'text-q-soft hover:bg-q-hover',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-2 text-[11px] text-q-soft"
    >
      <span>{label}</span>
      <span
        className={cn(
          'relative h-4 w-7 shrink-0 rounded-full transition',
          checked ? 'bg-q-brand' : 'bg-q-line',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-all',
            checked ? 'start-3.5' : 'start-0.5',
          )}
        />
      </span>
    </button>
  )
}

function MarginDiagram({ page }: { page: PageSetup }) {
  const horizontal = page.marginInnerMm + page.marginOuterMm
  const vertical = page.marginTopMm + page.marginBottomMm
  const leftPad = Math.min(38, (page.marginOuterMm / Math.max(horizontal, 1)) * 34)
  const rightPad = Math.min(38, (page.marginInnerMm / Math.max(horizontal, 1)) * 34)
  const topPad = Math.min(30, (page.marginTopMm / Math.max(vertical, 1)) * 26)
  const bottomPad = Math.min(30, (page.marginBottomMm / Math.max(vertical, 1)) * 26)

  return (
    <div className="flex items-center gap-3 rounded-[6px] border border-q-line bg-q-hover/40 p-2">
      <div
        className="relative h-[86px] shrink-0 rounded-[2px] border border-q-line bg-q-surface"
        style={{ width: 62 }}
      >
        <div
          className="absolute rounded-[1px] border border-dashed border-q-brand/60 bg-q-brand/5"
          style={{ top: topPad, bottom: bottomPad, left: leftPad, right: rightPad }}
        />
      </div>
      <div className="min-w-0 space-y-0.5 text-[10px] leading-4 text-q-soft">
        <p className="tabular-nums">
          متن: {(page.widthMm - horizontal).toFixed(0)} × {(page.heightMm - vertical).toFixed(0)} mm
        </p>
        <p className="text-q-faint">خط‌چین، کادر متن است؛ عطف در سمت راست صفحه‌های فرد.</p>
      </div>
    </div>
  )
}

function FontSelect({
  label,
  value,
  customFonts,
  onChange,
}: {
  label: string
  value: string
  customFonts: StoredFont[]
  onChange: (value: string) => void
}) {
  const options = [
    ...BOOK_FONTS.map((font) => ({ value: font.stack, label: font.label })),
    ...customFonts.map((font) => ({ value: fontStack(font.family), label: `${font.label} (سفارشی)` })),
  ]
  const known = options.some((option) => option.value === value)

  return (
    <Field label={label}>
      <Select
        value={value}
        onChange={onChange}
        ariaLabel={label}
        options={known ? options : [{ value, label: 'فونت انتخابی' }, ...options]}
      />
    </Field>
  )
}

export interface PrintSettingsPanelProps {
  settings: PrintSettings
  onChange: (next: PrintSettings) => void
  onReset: () => void
  customFonts: StoredFont[]
  onInstallFont: (file: File) => void
  onRemoveFont: (id: string) => void
  fontBusy: boolean
  notice: string | null
  pendingFont: StoredFont | null
  onConfirmFont: () => void
  onCancelFont: () => void
}

/** ستون تنظیمات پیش‌نمایش چاپ: قطع، حاشیه، تایپوگرافی، سرصفحه، کاغذ. */
export function PrintSettingsPanel({
  settings,
  onChange,
  onReset,
  customFonts,
  onInstallFont,
  onRemoveFont,
  fontBusy,
  notice,
  pendingFont,
  onConfirmFont,
  onCancelFont,
}: PrintSettingsPanelProps) {
  const [presets, setPresets] = useState<PagePreset[]>([])
  const [presetName, setPresetName] = useState('')
  const [naming, setNaming] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setPresets(loadPresets())
  }, [])

  const patchPage = (values: Partial<PageSetup>) =>
    onChange({ ...settings, page: { ...settings.page, ...values } })
  const patchBody = (values: Partial<BodyTypography>) =>
    onChange({ ...settings, body: { ...settings.body, ...values } })
  const patchHeadings = (values: Partial<HeadingTypography>) =>
    onChange({ ...settings, headings: { ...settings.headings, ...values } })
  const patchHeader = (values: Partial<RunningHeader>) =>
    onChange({ ...settings, header: { ...settings.header, ...values } })
  const patchNumbering = (values: Partial<PageNumbering>) =>
    onChange({ ...settings, numbering: { ...settings.numbering, ...values } })
  const patchPaper = (values: Partial<PaperStyle>) =>
    onChange({ ...settings, paper: { ...settings.paper, ...values } })

  const unit = settings.page.unit
  const displayWidth = fromMm(settings.page.widthMm, unit)
  const displayHeight = fromMm(settings.page.heightMm, unit)

  const applySize = (presetId: string) => {
    const preset =
      STANDARD_SIZES.find((item) => item.id === presetId) ?? presets.find((item) => item.id === presetId)
    if (!preset) return
    patchPage({
      widthMm: preset.widthMm,
      heightMm: preset.heightMm,
      marginTopMm: preset.marginTopMm,
      marginBottomMm: preset.marginBottomMm,
      marginInnerMm: preset.marginInnerMm,
      marginOuterMm: preset.marginOuterMm,
    })
  }

  const savePreset = () => {
    const name = presetName.trim() || `${faDigits(settings.page.widthMm)} × ${faDigits(settings.page.heightMm)}`
    const next: PagePreset[] = [
      ...presets,
      {
        id: `custom-${Date.now()}`,
        name,
        widthMm: settings.page.widthMm,
        heightMm: settings.page.heightMm,
        marginTopMm: settings.page.marginTopMm,
        marginBottomMm: settings.page.marginBottomMm,
        marginInnerMm: settings.page.marginInnerMm,
        marginOuterMm: settings.page.marginOuterMm,
      },
    ].slice(-12)
    setPresets(next)
    savePresets(next)
    setPresetName('')
    setNaming(false)
  }

  const removePreset = (id: string) => {
    const next = presets.filter((preset) => preset.id !== id)
    setPresets(next)
    savePresets(next)
  }

  const marginField = (label: string, key: keyof PageSetup) => (
    <NumberField
      label={label}
      unit="mm"
      min={0}
      max={90}
      step={1}
      value={settings.page[key] as number}
      onChange={(value) => patchPage({ [key]: value } as Partial<PageSetup>)}
    />
  )

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TemplateSelector
        currentSettings={settings}
        onApplyTemplate={onChange}
        onSaveAsTemplate={() => undefined}
      />
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-q-line px-3">
        <span className="text-[11.5px] font-semibold text-q-ink">تنظیمات چاپ</span>
        <button
          type="button"
          onClick={onReset}
          className="ms-auto inline-flex items-center gap-1 text-[10.5px] text-q-faint transition hover:text-q-ink"
          title="بازگردانی تنظیمات پیش‌فرض"
        >
          <RotateCcw className="size-3" />
          پیش‌فرض
        </button>
      </div>

      <div className="q-scroll min-h-0 flex-1 overflow-y-auto">
        {notice && (
          <p className="mx-3 mt-2 rounded-[5px] border border-q-line bg-q-hover/60 px-2 py-1.5 text-[10.5px] leading-5 text-q-soft">
            {notice}
          </p>
        )}

        <Section title="قطع کتاب" icon={<Ruler className="size-3.5" />} defaultOpen>
          <Field label="پیش‌تنظیم‌ها">
            <Select
              value=""
              ariaLabel="پیش‌تنظیم قطع کتاب"
              onChange={applySize}
              options={[
                { value: '', label: 'انتخاب قطع…' },
                ...STANDARD_SIZES.map((preset) => ({ value: preset.id, label: preset.name })),
                ...presets.map((preset) => ({ value: preset.id, label: `${preset.name} (من)` })),
              ]}
            />
          </Field>

          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="عرض"
                unit={unit}
                min={5}
                max={42}
                step={0.1}
                value={displayWidth}
                onChange={(value) => patchPage({ widthMm: toMm(value, unit) })}
              />
              <NumberField
                label="ارتفاع"
                unit={unit}
                min={5}
                max={42}
                step={0.1}
                value={displayHeight}
                onChange={(value) => patchPage({ heightMm: toMm(value, unit) })}
              />
            </div>
            <Segmented<LengthUnit>
              value={unit}
              onChange={(value) => patchPage({ unit: value })}
              options={[
                { value: 'mm', label: 'mm' },
                { value: 'cm', label: 'cm' },
              ]}
            />
          </div>

          {naming ? (
            <div className="flex items-center gap-1.5">
              <input
                autoFocus
                value={presetName}
                onChange={(event) => setPresetName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') savePreset()
                  if (event.key === 'Escape') setNaming(false)
                }}
                placeholder="نام پیش‌تنظیم"
                className={inputClass}
              />
              <button type="button" onClick={savePreset} className={cn(miniButton, 'shrink-0')}>
                ذخیره
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setNaming(true)}
              className={cn(miniButton, 'w-full')}
            >
              <Plus className="size-3" />
              ذخیرهٔ این قطع به‌عنوان پیش‌تنظیم
            </button>
          )}

          {presets.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {presets.map((preset) => (
                <span
                  key={preset.id}
                  className="inline-flex items-center gap-1 rounded-full border border-q-line py-0.5 pe-1 ps-2 text-[10px] text-q-soft"
                >
                  <button type="button" onClick={() => applySize(preset.id)} className="hover:text-q-ink">
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => removePreset(preset.id)}
                    className="text-q-faint transition hover:text-[var(--q-correctness)]"
                    aria-label={`حذف پیش‌تنظیم ${preset.name}`}
                  >
                    <Trash2 className="size-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </Section>

        <Section title="حاشیه‌ها" icon={<LayoutTemplate className="size-3.5" />}>
          <MarginDiagram page={settings.page} />
          <div className="grid grid-cols-2 gap-2">
            {marginField('بالا', 'marginTopMm')}
            {marginField('پایین', 'marginBottomMm')}
            {marginField('داخل (عطف)', 'marginInnerMm')}
            {marginField('بیرون (لبه)', 'marginOuterMm')}
          </div>
        </Section>

        <Section title="تایپوگرافی متن" icon={<Type className="size-3.5" />} defaultOpen>
          <FontSelect
            label="فونت متن"
            value={settings.body.fontFamily}
            customFonts={customFonts}
            onChange={(fontFamily) => patchBody({ fontFamily })}
          />

          <div className="flex items-center gap-1.5">
            <input
              ref={fileInput}
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) onInstallFont(file)
                event.target.value = ''
              }}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={fontBusy}
              className={cn(miniButton, 'flex-1 disabled:opacity-60')}
            >
              <Upload className="size-3" />
              {fontBusy ? 'در حال بارگذاری…' : 'آپلود فونت دلخواه'}
            </button>
          </div>

          {customFonts.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {customFonts.map((font) => (
                <span
                  key={font.id}
                  className="inline-flex items-center gap-1 rounded-full border border-q-line px-2 py-0.5 text-[10px] text-q-soft"
                >
                  {font.label}
                  <button
                    type="button"
                    onClick={() => onRemoveFont(font.id)}
                    className="text-q-faint transition hover:text-[var(--q-correctness)]"
                    aria-label={`حذف فونت ${font.label}`}
                  >
                    <Trash2 className="size-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {pendingFont && (
            <div className="space-y-2 rounded-[6px] border border-q-brand/40 bg-q-brand-soft/40 p-2.5">
              <p className="text-[10.5px] font-semibold text-q-brand-ink">پیش‌نمایش فونت: {pendingFont.label}</p>
              <p
                style={{ fontFamily: `"${pendingFont.family}"` }}
                className="text-[13px] leading-7 text-q-ink"
              >
                نمونهٔ متن فارسی — The quick brown fox jumps over the lazy dog ۰۱۲۳۴۵۶۷۸۹
              </p>
              <div className="flex gap-1.5">
                <button type="button" onClick={onConfirmFont} className={cn(miniButton, 'flex-1 bg-q-brand text-white hover:bg-q-brand-ink')}>
                  اعمال فونت
                </button>
                <button type="button" onClick={onCancelFont} className={cn(miniButton, 'flex-1')}>
                  انصراف
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="اندازهٔ فونت"
              unit="pt"
              min={5}
              max={40}
              step={0.5}
              value={settings.body.fontSizePt}
              onChange={(fontSizePt) => patchBody({ fontSizePt })}
            />
            <NumberField
              label="فاصلهٔ خطوط"
              min={1}
              max={3.5}
              step={0.05}
              value={settings.body.lineHeight}
              onChange={(lineHeight) => patchBody({ lineHeight })}
            />
            <NumberField
              label="فاصلهٔ پاراگراف"
              unit="mm"
              min={0}
              max={20}
              step={0.2}
              value={settings.body.paragraphGapMm}
              onChange={(paragraphGapMm) => patchBody({ paragraphGapMm })}
            />
            <NumberField
              label="تورفتگی خط اول"
              unit="mm"
              min={0}
              max={40}
              step={0.5}
              value={settings.body.firstLineIndentMm}
              onChange={(firstLineIndentMm) => patchBody({ firstLineIndentMm })}
            />
          </div>

          <Field label="تراز متن">
            <Segmented<TextAlign>
              value={settings.body.align}
              onChange={(align) => patchBody({ align })}
              options={[
                { value: 'justify', label: 'هم‌تراز' },
                { value: 'start', label: 'راست‌چین' },
                { value: 'center', label: 'وسط‌چین' },
              ]}
            />
          </Field>
        </Section>

        <Section title="تیترها" icon={<BookOpen className="size-3.5" />}>
          <FontSelect
            label="فونت تیترها"
            value={settings.headings.fontFamily}
            customFonts={customFonts}
            onChange={(fontFamily) => patchHeadings({ fontFamily })}
          />
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="تیتر فصل"
              unit="pt"
              min={6}
              max={60}
              step={0.5}
              value={settings.headings.chapterPt}
              onChange={(chapterPt) => patchHeadings({ chapterPt })}
            />
            <NumberField
              label="زیرتیتر"
              unit="pt"
              min={6}
              max={60}
              step={0.5}
              value={settings.headings.sectionPt}
              onChange={(sectionPt) => patchHeadings({ sectionPt })}
            />
            <NumberField
              label="فاصلهٔ خط تیتر"
              min={1}
              max={3}
              step={0.05}
              value={settings.headings.lineHeight}
              onChange={(lineHeight) => patchHeadings({ lineHeight })}
            />
            <NumberField
              label="فاصلهٔ بالای تیتر"
              unit="mm"
              min={0}
              max={40}
              step={0.5}
              value={settings.headings.spaceBeforeMm}
              onChange={(spaceBeforeMm) => patchHeadings({ spaceBeforeMm })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="وزن قلم">
              <Select
                value={String(settings.headings.weight)}
                ariaLabel="وزن قلم تیتر"
                onChange={(value) => patchHeadings({ weight: Number(value) })}
                options={[
                  { value: '400', label: 'معمولی' },
                  { value: '600', label: 'نیمه‌ضخیم' },
                  { value: '700', label: 'ضخیم' },
                  { value: '800', label: 'خیلی ضخیم' },
                  { value: '900', label: 'سیاه' },
                ]}
              />
            </Field>
            <Field label="تراز تیتر">
              <Segmented<'start' | 'center'>
                value={settings.headings.align}
                onChange={(align) => patchHeadings({ align })}
                options={[
                  { value: 'start', label: 'راست' },
                  { value: 'center', label: 'وسط' },
                ]}
              />
            </Field>
          </div>
        </Section>

        <Section title="سرصفحه و شمارهٔ صفحه" icon={<Type className="size-3.5" />}>
          <Toggle
            label="سرصفحه (Running Header)"
            checked={settings.header.enabled}
            onChange={(enabled) => patchHeader({ enabled })}
          />
          {settings.header.enabled && (
            <div className="space-y-2">
              <Toggle
                label="عنوان سند به‌جای متن دلخواه"
                checked={settings.header.useDocTitle}
                onChange={(useDocTitle) => patchHeader({ useDocTitle })}
              />
              {!settings.header.useDocTitle && (
                <Field label="متن سرصفحه">
                  <input
                    value={settings.header.text}
                    onChange={(event) => patchHeader({ text: event.target.value })}
                    placeholder="مثلاً نام کتاب یا فصل"
                    className={inputClass}
                  />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="اندازهٔ سرصفحه"
                  unit="pt"
                  min={5}
                  max={20}
                  step={0.5}
                  value={settings.header.fontSizePt}
                  onChange={(fontSizePt) => patchHeader({ fontSizePt })}
                />
                <Field label="موقعیت">
                  <Select<EdgeAlign>
                    value={settings.header.align}
                    ariaLabel="موقعیت سرصفحه"
                    onChange={(align) => patchHeader({ align })}
                    options={[
                      { value: 'outer', label: 'بیرون (لبه)' },
                      { value: 'inner', label: 'داخل (عطف)' },
                      { value: 'center', label: 'وسط' },
                    ]}
                  />
                </Field>
              </div>
              <Toggle
                label="خط جداکنندهٔ نازک"
                checked={settings.header.rule}
                onChange={(rule) => patchHeader({ rule })}
              />
            </div>
          )}

          <div className="mt-1 h-px bg-q-line" />

          <Toggle
            label="شمارهٔ صفحه"
            checked={settings.numbering.enabled}
            onChange={(enabled) => patchNumbering({ enabled })}
          />
          {settings.numbering.enabled && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Field label="قالب عدد">
                  <Select<PageNumberFormat>
                    value={settings.numbering.format}
                    ariaLabel="قالب شمارهٔ صفحه"
                    onChange={(format) => patchNumbering({ format })}
                    options={[
                      { value: 'plain', label: '۱' },
                      { value: 'page', label: 'صفحهٔ ۱' },
                      { value: 'dash', label: '— ۱ —' },
                      { value: 'of', label: '۱ از ۲۴' },
                    ]}
                  />
                </Field>
                <NumberField
                  label="اندازه"
                  unit="pt"
                  min={5}
                  max={20}
                  step={0.5}
                  value={settings.numbering.fontSizePt}
                  onChange={(fontSizePt) => patchNumbering({ fontSizePt })}
                />
              </div>
              <Field label="موقعیت">
                <Segmented<EdgeAlign>
                  value={settings.numbering.position}
                  onChange={(position) => patchNumbering({ position })}
                  options={[
                    { value: 'outer', label: 'بیرون' },
                    { value: 'center', label: 'وسط' },
                    { value: 'inner', label: 'داخل' },
                  ]}
                />
              </Field>
            </>
          )}
        </Section>

        <Section title="کاغذ و بافت" icon={<Palette className="size-3.5" />}>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { value: 'white' as PaperTone, label: 'سفید خالص', color: '#ffffff' },
                { value: 'cream' as PaperTone, label: 'کرم کتابی', color: '#f6f1e4' },
                { value: 'dark' as PaperTone, label: 'تیره', color: '#171a1f' },
              ]
            ).map((tone) => (
              <button
                key={tone.value}
                type="button"
                onClick={() => patchPaper({ tone: tone.value })}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-[6px] border p-1.5 text-[10px] transition',
                  settings.paper.tone === tone.value
                    ? 'border-q-brand text-q-brand-ink'
                    : 'border-q-line text-q-soft hover:bg-q-hover',
                )}
              >
                <span
                  className="h-7 w-full rounded-[3px] border border-black/10"
                  style={{ background: tone.color }}
                />
                {tone.label}
              </button>
            ))}
          </div>
          <Toggle
            label="بافت کاغذ (Texture)"
            checked={settings.paper.texture}
            onChange={(texture) => patchPaper({ texture })}
          />
        </Section>
      </div>
    </div>
  )
}

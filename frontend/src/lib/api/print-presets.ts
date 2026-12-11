import { ApiError, apiDelete, apiGet, apiPost, apiPut } from '@/lib/api/client'
import { DEFAULT_PRINT_SETTINGS } from '@/lib/print/settings'
import type { PrintSettings } from '@/lib/print/types'

export type PrintPresetStyle = 'classic' | 'modern' | 'minimal'

export interface PrintPreset {
  id: string
  slug: string
  name: string
  description: string
  style: PrintPresetStyle
  settings: PrintSettings
  isDefault: boolean
  isActive: boolean
  version: number
  updatedAt: string
}

/** A user preset stores only its changes; the server returns both the patch and resolved settings. */
export interface UserPreset {
  id: string
  basePresetId: string
  name: string
  settingsDelta: Partial<PrintSettings>
  effectiveSettings: PrintSettings
  isDefault: boolean
  updatedAt: string
}

export interface UserPrintPresets {
  basePresetId: string
  settingsDelta: Partial<PrintSettings>
  presets: UserPreset[]
}

export interface PrintPresetRepository {
  listGlobal(): Promise<PrintPreset[]>
  saveGlobal(preset: Omit<PrintPreset, 'id' | 'version' | 'updatedAt'> & { id?: string }): Promise<PrintPreset>
  setDefault(id: string): Promise<void>
  getMine(): Promise<UserPrintPresets>
  saveMine(input: { basePresetId: string; name: string; settingsDelta: Partial<PrintSettings> }): Promise<UserPreset>
  deleteMine(id: string): Promise<void>
}

const FALLBACK_GLOBAL_KEY = 'qalam-print-presets-global-fallback'
const FALLBACK_USER_KEY = 'qalam-print-presets-user-fallback'
const FALLBACK_NOTICE_KEY = 'qalam-print-presets-fallback-notice'

function storage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function shouldFallback(error: unknown): boolean {
  return error instanceof ApiError && [404, 405, 501, 502, 503].includes(error.status ?? 0)
}

function readFallback<T>(key: string, fallback: T): T {
  try {
    const raw = storage()?.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeFallback(key: string, value: unknown): void {
  storage()?.setItem(key, JSON.stringify(value))
  storage()?.setItem(FALLBACK_NOTICE_KEY, 'true')
}

function mergeSettings(base: PrintSettings, delta: Partial<PrintSettings>): PrintSettings {
  return {
    ...base,
    ...delta,
    page: { ...base.page, ...delta.page },
    body: { ...base.body, ...delta.body },
    headings: { ...base.headings, ...delta.headings },
    header: { ...base.header, ...delta.header },
    numbering: { ...base.numbering, ...delta.numbering },
    paper: { ...base.paper, ...delta.paper },
  }
}

export function isPrintPresetFallbackActive(): boolean {
  try {
    return storage()?.getItem(FALLBACK_NOTICE_KEY) === 'true'
  } catch {
    return false
  }
}

/**
 * API contract:
 * GET/POST/PUT /api/print/presets (admin global gallery)
 * PUT /api/print/presets/{id}/default
 * GET/POST /api/print/presets/me
 * DELETE /api/print/presets/me/{id}
 *
 * Until the backend contract is deployed, unsupported endpoints use browser storage.
 * This fallback is per-browser and must never be treated as shared admin persistence.
 */
export const printPresetRepository: PrintPresetRepository = {
  async listGlobal() {
    try {
      return await apiGet<PrintPreset[]>('/api/print/presets')
    } catch (error) {
      if (!shouldFallback(error)) throw error
      return readFallback<PrintPreset[]>(FALLBACK_GLOBAL_KEY, [])
    }
  },
  async saveGlobal(input) {
    try {
      return input.id
        ? await apiPut<PrintPreset>(`/api/print/presets/${input.id}`, input)
        : await apiPost<PrintPreset>('/api/print/presets', input)
    } catch (error) {
      if (!shouldFallback(error)) throw error
      const current = readFallback<PrintPreset[]>(FALLBACK_GLOBAL_KEY, [])
      const saved: PrintPreset = {
        ...input,
        id: input.id ?? globalThis.crypto?.randomUUID?.() ?? `preset-${Date.now()}`,
        version: (current.find((preset) => preset.id === input.id)?.version ?? 0) + 1,
        updatedAt: new Date().toISOString(),
      }
      const next = [...current.filter((preset) => preset.id !== saved.id), saved]
      writeFallback(FALLBACK_GLOBAL_KEY, next)
      return saved
    }
  },
  async setDefault(id) {
    try {
      await apiPut(`/api/print/presets/${id}/default`, {})
    } catch (error) {
      if (!shouldFallback(error)) throw error
      const presets = readFallback<PrintPreset[]>(FALLBACK_GLOBAL_KEY, [])
      writeFallback(FALLBACK_GLOBAL_KEY, presets.map((preset) => ({ ...preset, isDefault: preset.id === id })))
    }
  },
  async getMine() {
    try {
      return await apiGet<UserPrintPresets>('/api/print/presets/me')
    } catch (error) {
      if (!shouldFallback(error)) throw error
      return readFallback<UserPrintPresets>(FALLBACK_USER_KEY, { basePresetId: '', settingsDelta: {}, presets: [] })
    }
  },
  async saveMine(input) {
    try {
      return await apiPost<UserPreset>('/api/print/presets/me', input)
    } catch (error) {
      if (!shouldFallback(error)) throw error
      const current = readFallback<UserPrintPresets>(FALLBACK_USER_KEY, { basePresetId: input.basePresetId, settingsDelta: {}, presets: [] })
      const globalPresets = readFallback<PrintPreset[]>(FALLBACK_GLOBAL_KEY, [])
      const basePreset = globalPresets.find((preset) => preset.id === input.basePresetId)
      const lastPreset = current.presets[current.presets.length - 1]
      const effectiveSettings = mergeSettings(basePreset?.settings ?? lastPreset?.effectiveSettings ?? DEFAULT_PRINT_SETTINGS, input.settingsDelta)
      const preset: UserPreset = {
        id: globalThis.crypto?.randomUUID?.() ?? `user-preset-${Date.now()}`,
        basePresetId: input.basePresetId,
        name: input.name,
        settingsDelta: input.settingsDelta,
        effectiveSettings,
        isDefault: false,
        updatedAt: new Date().toISOString(),
      }
      writeFallback(FALLBACK_USER_KEY, { ...current, basePresetId: input.basePresetId, presets: [...current.presets, preset] })
      return preset
    }
  },
  async deleteMine(id) {
    try {
      await apiDelete(`/api/print/presets/me/${id}`)
    } catch (error) {
      if (!shouldFallback(error)) throw error
      const current = readFallback<UserPrintPresets>(FALLBACK_USER_KEY, { basePresetId: '', settingsDelta: {}, presets: [] })
      writeFallback(FALLBACK_USER_KEY, { ...current, presets: current.presets.filter((preset) => preset.id !== id) })
    }
  },
}

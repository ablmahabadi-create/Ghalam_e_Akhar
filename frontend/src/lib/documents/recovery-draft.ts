interface RecoveryDraft {
  base: string
  html: string
}

function draftKey(id: string) {
  return `qalam:book-draft:${id}`
}

export function readRecoveryDraft(id: string): RecoveryDraft | null {
  try {
    const value = JSON.parse(localStorage.getItem(draftKey(id)) ?? 'null')
    return typeof value?.base === 'string' && typeof value?.html === 'string' ? value : null
  } catch {
    return null
  }
}

export function writeRecoveryDraft(id: string, draft: RecoveryDraft | null): boolean {
  try {
    if (draft) localStorage.setItem(draftKey(id), JSON.stringify(draft))
    else localStorage.removeItem(draftKey(id))
    return true
  } catch {
    return false
  }
}

export function acknowledgeRecoveryDraft(id: string, previous: string, saved: string) {
  const draft = readRecoveryDraft(id)
  if (draft?.base !== previous) return
  writeRecoveryDraft(id, draft.html === saved ? null : { ...draft, base: saved })
}

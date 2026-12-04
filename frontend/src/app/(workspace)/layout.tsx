import type { ReactNode } from 'react'
import { RequireAuth } from '@/components/guards/require-auth'
import { DocsShell } from '@/components/docs/docs-shell'

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <DocsShell>{children}</DocsShell>
    </RequireAuth>
  )
}

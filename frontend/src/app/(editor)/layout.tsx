import type { ReactNode } from 'react'
import { RequireAuth } from '@/components/guards/require-auth'

export default function EditorLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>{children}</RequireAuth>
}

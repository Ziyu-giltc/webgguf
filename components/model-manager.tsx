'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import { ModelLibrary } from '@/components/model-library'
import type { ModelStatus, StoredModel } from '@/lib/model-store'

type Props = {
  open: boolean
  onClose: () => void
  models: StoredModel[]
  libraryReady: boolean
  activeId: string | null
  status: ModelStatus
  importing: string | null
  quota: number | null
  nCtx: number
  onNCtxChange: (value: number) => void
  onPick: () => void
  onLoad: (model: StoredModel) => void
  onUnload: () => void
  onDelete: (model: StoredModel) => void
}

export function ModelManager({ open, onClose, ...libraryProps }: Props) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/25 sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="模型管理"
        className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-xl border border-border bg-card shadow-xl sm:rounded-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium text-foreground">模型管理</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭模型管理"
            autoFocus
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <ModelLibrary {...libraryProps} />
        </div>
      </div>
    </div>
  )
}

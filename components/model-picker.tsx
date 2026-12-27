'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, LoaderCircle, Settings2, Upload } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatBytes } from '@/lib/format'
import type { ModelStatus, StoredModel } from '@/lib/model-store'

type Props = {
  models: StoredModel[]
  activeModel: StoredModel | null
  status: ModelStatus
  disabled: boolean
  onSelect: (model: StoredModel) => void
  onImport: () => void
  onManage: () => void
}

export function ModelPicker({
  models,
  activeModel,
  status,
  disabled,
  onSelect,
  onImport,
  onManage,
}: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const loading = status === 'loading'
  const running = status === 'ready' && !!activeModel

  let label = '选择模型'
  if (loading) label = activeModel?.name ?? '正在载入…'
  else if (running && activeModel) label = activeModel.name
  else if (models.length === 0) label = '添加模型'

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex h-8 max-w-[200px] items-center gap-1.5 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
      >
        {loading ? (
          <LoaderCircle
            className="size-3.5 shrink-0 animate-spin text-primary"
            aria-hidden="true"
          />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              running ? 'bg-primary' : 'bg-muted-foreground/50'
            )}
          />
        )}
        <span className="min-w-0 truncate font-mono text-[12px]">
          {label}
        </span>
        <ChevronDown
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-30 mb-1.5 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-border bg-popover p-1 shadow-lg shadow-foreground/10">
          <p className="px-2 pb-1 pt-1.5 font-mono text-[11px] text-muted-foreground">
            本机模型
          </p>

          {models.length > 0 ? (
            <ul
              role="listbox"
              aria-label="选择模型"
              className="max-h-56 space-y-0.5 overflow-y-auto"
            >
              {models.map((model) => {
                const active = model.id === activeModel?.id
                const loadingThis = active && loading
                return (
                  <li key={model.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      disabled={loading}
                      onClick={() => {
                        setOpen(false)
                        onSelect(model)
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-secondary disabled:opacity-60',
                        active && 'bg-secondary'
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-xs font-medium text-foreground">
                          {model.name}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">
                          {formatBytes(model.size)}
                          {model.quant ? ` · ${model.quant}` : ''}
                        </span>
                      </span>
                      {loadingThis ? (
                        <LoaderCircle
                          className="size-3.5 shrink-0 animate-spin text-primary"
                          aria-hidden="true"
                        />
                      ) : active && status === 'ready' ? (
                        <Check
                          className="size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="px-2 py-2.5 text-xs leading-relaxed text-muted-foreground">
              还没有模型，导入一个 GGUF 文件即可开始聊天。
            </p>
          )}

          <div className="mt-1 space-y-0.5 border-t border-border pt-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onImport()
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-secondary"
            >
              <Upload className="size-3.5 text-primary" aria-hidden="true" />
              导入 GGUF 模型…
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onManage()
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-secondary"
            >
              <Settings2
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              管理模型…
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

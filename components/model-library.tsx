'use client'

import { useEffect, useState } from 'react'
import {
  HardDrive,
  LoaderCircle,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatBytes } from '@/lib/format'
import { CONTEXT_OPTIONS } from '@/lib/engine'
import type { StoredModel } from '@/lib/model-store'

type EngineStatus = 'idle' | 'loading' | 'ready' | 'error'

type Props = {
  className?: string
  models: StoredModel[]
  libraryReady: boolean
  activeId: string | null
  status: EngineStatus
  importing: string | null
  quota: number | null
  nCtx: number
  onNCtxChange: (value: number) => void
  onPick: () => void
  onLoad: (model: StoredModel) => void
  onUnload: () => void
  onDelete: (model: StoredModel) => void
}

export function ModelLibrary({
  className,
  models,
  libraryReady,
  activeId,
  status,
  importing,
  quota,
  nCtx,
  onNCtxChange,
  onPick,
  onLoad,
  onUnload,
  onDelete,
}: Props) {
  const deploying = status === 'loading'
  const busy = deploying || !!importing
  const savedSize = models.reduce((total, model) => total + model.size, 0)

  return (
    <aside
      aria-label="模型库"
      className={cn('flex min-h-0 flex-col', className)}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          模型库
          <span className="font-mono text-xs font-normal text-muted-foreground">
            {models.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={onPick}
          disabled={!!importing}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          导入
        </button>
      </div>

      <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5 pb-1">
        {models.map((model) => (
          <ModelRow
            key={model.id}
            model={model}
            active={activeId === model.id}
            deploying={deploying && activeId === model.id}
            loadingAny={busy}
            onLoad={onLoad}
            onUnload={onUnload}
            onDelete={onDelete}
          />
        ))}

        {importing && (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-primary/40 bg-muted px-3 py-2.5 text-xs text-primary">
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-mono">
              {importing}
            </span>
            <span className="shrink-0">保存中</span>
          </div>
        )}

        {libraryReady && models.length === 0 && !importing && (
          <button
            type="button"
            onClick={onPick}
            className="flex w-full flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-accent"
          >
            <Upload className="size-5 text-primary" aria-hidden="true" />
            <span className="text-sm font-medium text-foreground">
              导入 GGUF 模型
            </span>
            <span className="text-xs text-muted-foreground">
              或直接拖入窗口任意位置
            </span>
          </button>
        )}

        {!libraryReady && (
          <div className="space-y-2" aria-hidden="true">
            <div className="h-[74px] animate-pulse rounded-lg border border-border bg-muted" />
            <div className="h-[74px] animate-pulse rounded-lg border border-border bg-muted" />
          </div>
        )}
      </div>

      <div className="mt-3 shrink-0 space-y-2.5 border-t border-border pt-3">
        <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            上下文长度
            <span className="ml-1 text-muted-foreground/70">n_ctx</span>
          </span>
          <select
            value={nCtx}
            onChange={(event) => onNCtxChange(Number(event.target.value))}
            disabled={deploying}
            className="h-7 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground outline-none transition-colors focus:border-primary disabled:opacity-50"
          >
            {CONTEXT_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value.toLocaleString('en-US')}
              </option>
            ))}
          </select>
        </label>
        <p className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
          <HardDrive className="size-3" aria-hidden="true" />
          已保存 {formatBytes(savedSize)}
          {quota ? ` · 配额 ${formatBytes(quota)}` : ''}
        </p>
      </div>
    </aside>
  )
}

function ModelRow({
  model,
  active,
  deploying,
  loadingAny,
  onLoad,
  onUnload,
  onDelete,
}: {
  model: StoredModel
  active: boolean
  deploying: boolean
  loadingAny: boolean
  onLoad: (model: StoredModel) => void
  onUnload: () => void
  onDelete: (model: StoredModel) => void
}) {
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (!confirming) return
    const timer = window.setTimeout(() => setConfirming(false), 4000)
    return () => window.clearTimeout(timer)
  }, [confirming])

  const meta = [formatBytes(model.size), model.params, model.quant]
    .filter(Boolean)
    .join(' · ')

  return (
    <div
      className={cn(
        'rounded-lg border px-3 py-2.5 transition-colors',
        active
          ? 'border-primary/40 bg-accent'
          : 'border-border bg-card hover:border-primary/25'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className="min-w-0 truncate font-mono text-[13px] font-medium text-foreground"
          title={model.fileName}
        >
          {model.name}
        </p>
        {active && (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 rounded-full bg-primary',
                deploying && 'animate-pulse'
              )}
            />
            {deploying ? '载入中' : '运行中'}
          </span>
        )}
      </div>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">{meta}</p>

      <div className="mt-2.5 flex items-center gap-1.5">
        {confirming ? (
          <>
            <span className="text-xs text-muted-foreground">删除这个模型？</span>
            <button
              type="button"
              onClick={() => {
                setConfirming(false)
                onDelete(model)
              }}
              className="ml-auto inline-flex h-7 items-center rounded-md bg-destructive px-2.5 text-xs font-medium text-destructive-foreground transition-colors hover:bg-destructive/90"
            >
              删除
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40"
            >
              取消
            </button>
          </>
        ) : (
          <>
            {active ? (
              <button
                type="button"
                onClick={onUnload}
                disabled={deploying}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
              >
                卸载
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onLoad(model)}
                disabled={loadingAny}
                aria-label={`载入模型 ${model.name}`}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-strong disabled:opacity-50"
              >
                <Play className="size-3 fill-current" aria-hidden="true" />
                载入
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={deploying}
              aria-label={`删除 ${model.name}`}
              title="删除模型"
              className="ml-auto inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

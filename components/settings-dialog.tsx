'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  onClose: () => void
  renderUserMarkdown: boolean
  onRenderUserMarkdownChange: (value: boolean) => void
}

export function SettingsDialog({
  open,
  onClose,
  renderUserMarkdown,
  onRenderUserMarkdownChange,
}: Props) {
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
        aria-labelledby="settings-title"
        className="w-full max-w-md rounded-t-xl border border-border bg-card shadow-xl sm:rounded-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
          <h2 id="settings-title" className="text-sm font-medium text-foreground">
            设置
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            autoFocus
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4">
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-background p-3">
            <div className="min-w-0">
              <p
                id="render-user-markdown-label"
                className="text-sm font-medium text-foreground"
              >
                用 Markdown 渲染用户消息
              </p>
              <p
                id="render-user-markdown-desc"
                className="mt-1 text-xs leading-relaxed text-muted-foreground"
              >
                开启后，你发送的消息也会显示为排版后的
                Markdown（标题、列表、代码块、表格、LaTeX
                公式）。关闭时保持纯文本原样。只影响显示，不会改动已保存的消息内容或导出结果。
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={renderUserMarkdown}
              aria-labelledby="render-user-markdown-label"
              aria-describedby="render-user-markdown-desc"
              onClick={() => onRenderUserMarkdownChange(!renderUserMarkdown)}
              className={cn(
                'relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                renderUserMarkdown
                  ? 'border-primary bg-primary'
                  : 'border-border bg-muted'
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'block size-3.5 rounded-full bg-background shadow-sm transition-transform',
                  renderUserMarkdown
                    ? 'translate-x-[18px]'
                    : 'translate-x-0.5'
                )}
              />
            </button>
          </div>

          <p className="mt-3 px-1 font-mono text-[11px] text-muted-foreground">
            设置保存在这个浏览器里，切换后立即生效。
          </p>
        </div>
      </div>
    </div>
  )
}

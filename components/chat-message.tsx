'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  Check,
  Copy,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { copyText } from '@/lib/clipboard'
import { formatSpeed } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ChatMessage as ChatMessageData } from '@/lib/chat'

type Props = {
  message: ChatMessageData
  busy: boolean
  orphan?: boolean
  renderUserMarkdown?: boolean
  onEdit: (id: string, content: string) => void
  onRegenerate: (id: string) => void
  onDelete: (id: string) => void
}

const ACTION_BUTTON =
  'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-40'

const ACTION_ROW =
  'flex flex-wrap items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100'

export function ChatMessage({
  message,
  busy,
  orphan = false,
  renderUserMarkdown = false,
  onEdit,
  onRegenerate,
  onDelete,
}: Props) {
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const editRef = useRef<HTMLTextAreaElement>(null)
  const editCardRef = useRef<HTMLDivElement>(null)

  const resize = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
  }

  useEffect(() => {
    if (!editing) return
    const textarea = editRef.current
    if (!textarea) return
    textarea.focus({ preventScroll: true })
    textarea.setSelectionRange(textarea.value.length, textarea.value.length)
    resize(textarea)
    editCardRef.current?.scrollIntoView({ block: 'nearest' })
  }, [editing])

  const copy = async () => {
    if (await copyText(message.content)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    }
  }

  const startEditing = () => {
    if (busy) return
    setDraft(message.content)
    setEditing(true)
  }

  const saveEdit = () => {
    const text = draft.trim()
    if (!text || busy) return
    onEdit(message.id, text)
    setEditing(false)
  }

  const handleEditKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setEditing(false)
      return
    }
    if (event.key !== 'Enter' || event.shiftKey) return
    // CJK IMEs use Enter to confirm the composition; Safari reports keyCode 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    saveEdit()
  }

  const copyButton = (
    <button type="button" onClick={copy} disabled={busy} className={ACTION_BUTTON}>
      {copied ? (
        <Check className="size-3 text-primary" aria-hidden="true" />
      ) : (
        <Copy className="size-3" aria-hidden="true" />
      )}
      {copied ? '已复制' : '复制'}
    </button>
  )

  const deleteButton = (
    <button
      type="button"
      onClick={() => onDelete(message.id)}
      disabled={busy}
      className={cn(ACTION_BUTTON, 'hover:text-destructive')}
    >
      <Trash2 className="size-3" aria-hidden="true" />
      删除
    </button>
  )

  if (message.role === 'user') {
    return (
      <div className="group flex flex-col items-end gap-1">
        {editing ? (
          <div
            ref={editCardRef}
            className="w-full max-w-[85%] rounded-lg rounded-br-sm border border-primary/50 bg-background p-2"
          >
            <textarea
              ref={editRef}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                resize(event.target)
              }}
              onKeyDown={handleEditKeyDown}
              rows={1}
              aria-label="编辑消息"
              className="max-h-[200px] w-full resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed text-foreground outline-none"
            />
            <p className="mt-1 px-0.5 text-[11px] text-muted-foreground">
              保存后替换原消息，并重新生成后面的回复
            </p>
            <div className="mt-1.5 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="size-3" aria-hidden="true" />
                取消
              </button>
              <button
                type="button"
                onClick={saveEdit}
                disabled={!draft.trim() || busy}
                className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-strong disabled:opacity-40"
              >
                <Check className="size-3" aria-hidden="true" />
                保存并重新生成
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              className={cn(
                'max-w-[85%] break-words rounded-lg rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-relaxed text-primary-foreground',
                renderUserMarkdown ? 'w-full' : 'whitespace-pre-wrap'
              )}
            >
              {renderUserMarkdown ? (
                <MarkdownContent
                  content={message.content}
                  variant="on-primary"
                />
              ) : (
                message.content
              )}
            </div>
            <div className={cn(ACTION_ROW, '-mr-1')}>
              {copyButton}
              {orphan && (
                <button
                  type="button"
                  onClick={() => onRegenerate(message.id)}
                  disabled={busy}
                  className={ACTION_BUTTON}
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  重新生成
                </button>
              )}
              <button
                type="button"
                onClick={startEditing}
                disabled={busy}
                className={ACTION_BUTTON}
              >
                <Pencil className="size-3" aria-hidden="true" />
                编辑
              </button>
              {deleteButton}
            </div>
          </>
        )}
      </div>
    )
  }

  const showActions = !message.pending && !(message.error && !message.content)

  return (
    <div className="group max-w-[92%] sm:max-w-[85%]">
      <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
        <span
          aria-hidden="true"
          className="flex size-4 items-center justify-center rounded bg-primary/10 text-[9px] font-semibold text-primary"
        >
          w
        </span>
        <span>webgguf</span>
        {typeof message.tps === 'number' && message.tps > 0 && (
          <span aria-hidden="true">·</span>
        )}
        {typeof message.tps === 'number' && message.tps > 0 && (
          <span>{formatSpeed(message.tps)}</span>
        )}
      </div>
      <div
        className={cn(
          'mt-1.5 rounded-lg rounded-tl-sm border px-3.5 py-2.5 text-sm leading-relaxed break-words',
          message.error
            ? 'border-destructive/40 bg-destructive/5 whitespace-pre-wrap text-destructive'
            : 'border-border bg-background text-foreground'
        )}
      >
        {message.error ? (
          message.content
        ) : (
          <>
            {message.content && (
              <MarkdownContent
                content={message.content}
                streaming={message.pending}
              />
            )}
            {message.pending && !message.content && (
              <span className="text-muted-foreground">正在生成…</span>
            )}
            {message.pending && !message.content && (
              <span
                aria-hidden="true"
                className="animate-gguf-blink ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-primary"
              />
            )}
          </>
        )}
      </div>
      {showActions && (
        <div className={cn(ACTION_ROW, '-ml-1 mt-1')}>
          {message.content && copyButton}
          <button
            type="button"
            onClick={() => onRegenerate(message.id)}
            disabled={busy}
            className={ACTION_BUTTON}
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            重新生成
          </button>
          {deleteButton}
        </div>
      )}
    </div>
  )
}

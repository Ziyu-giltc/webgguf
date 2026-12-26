'use client'

import { useEffect, useRef, useState } from 'react'
import { SendHorizontal, Square } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChatMessage } from '@/components/chat-message'
import type { ChatMessage as ChatMessageData } from '@/lib/chat'
import type { EngineInfo } from '@/lib/engine'
import type { StoredModel } from '@/lib/model-store'

const MAX_TOKENS_OPTIONS = [256, 512, 1024, 2048]

type Props = {
  model: StoredModel
  info: EngineInfo
  messages: ChatMessageData[]
  generating: boolean
  temperature: number
  maxTokens: number
  onTemperatureChange: (value: number) => void
  onMaxTokensChange: (value: number) => void
  onSend: (text: string) => void
  onStop: () => void
  onClear: () => void
  onEdit: (id: string, content: string) => void
  onRegenerate: (id: string) => void
  onDeleteMessage: (id: string) => void
}

export function ChatPanel({
  model,
  info,
  messages,
  generating,
  temperature,
  maxTokens,
  onTemperatureChange,
  onMaxTokensChange,
  onSend,
  onStop,
  onClear,
  onEdit,
  onRegenerate,
  onDeleteMessage,
}: Props) {
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const container = scrollRef.current
    if (container) container.scrollTop = container.scrollHeight
  }, [messages])

  const resize = () => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 168)}px`
  }

  const submit = () => {
    const text = draft.trim()
    if (!text || generating) return
    onSend(text)
    setDraft('')
    requestAnimationFrame(() => {
      if (textareaRef.current) textareaRef.current.style.height = ''
    })
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    // CJK IMEs use Enter to confirm the composition; Safari reports keyCode 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    submit()
  }

  const infoChips = [
    `ctx ${info.nCtx.toLocaleString('en-US')}`,
    info.multithread ? `${info.threads} 线程` : '单线程',
    info.chatTemplate ? null : '补全模式',
  ].filter(Boolean)

  return (
    <section
      aria-label="模型对话"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-primary"
          />
          <p
            className="min-w-0 truncate font-mono text-[13px] font-medium text-foreground"
            title={model.name}
          >
            {model.name}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {infoChips.map((chip) => (
            <span
              key={chip}
              className="hidden rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:inline"
            >
              {chip}
            </span>
          ))}
          <button
            type="button"
            onClick={onClear}
            disabled={generating || messages.length === 0}
            className="inline-flex h-7 items-center rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
          >
            新对话
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-5"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="max-w-xs text-center text-sm leading-relaxed text-muted-foreground">
              模型已在本机载入，发送第一条消息开始对话。
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message, index) => (
              <ChatMessage
                key={message.id}
                message={message}
                busy={generating}
                orphan={
                  message.role === 'user' &&
                  messages[index + 1]?.role !== 'assistant'
                }
                onEdit={onEdit}
                onRegenerate={onRegenerate}
                onDelete={onDeleteMessage}
              />
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-border p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <label className="flex items-center gap-2">
            <span>温度</span>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={temperature}
              disabled={generating}
              onChange={(event) =>
                onTemperatureChange(Number(event.target.value))
              }
              className="h-1 w-24 accent-primary disabled:opacity-50"
            />
            <span className="w-8 font-mono text-foreground">
              {temperature.toFixed(2)}
            </span>
          </label>
          <label className="flex items-center gap-2">
            <span>最长回复</span>
            <select
              value={maxTokens}
              disabled={generating}
              onChange={(event) =>
                onMaxTokensChange(Number(event.target.value))
              }
              className="h-7 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground outline-none transition-colors focus:border-primary disabled:opacity-50"
            >
              {MAX_TOKENS_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value} tokens
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex items-end gap-2 rounded-lg border border-border bg-background p-1.5 transition-colors focus-within:border-primary/60">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value)
              resize()
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={generating}
            placeholder="输入消息，Enter 发送"
            aria-label="输入消息"
            className="max-h-[168px] min-h-9 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
          />
          {generating ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              <Square className="size-3 fill-current" aria-hidden="true" />
              停止
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!draft.trim()}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-strong',
                'disabled:opacity-40 disabled:hover:bg-primary'
              )}
            >
              <SendHorizontal className="size-3.5" aria-hidden="true" />
              发送
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

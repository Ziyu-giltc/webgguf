'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Download,
  PanelLeft,
  SendHorizontal,
  Settings,
  Square,
  Upload,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChatMessage } from '@/components/chat-message'
import { EngineLoader } from '@/components/engine-loader'
import { ModelPicker } from '@/components/model-picker'
import type { ChatMessage as ChatMessageData, Conversation } from '@/lib/chat'
import type { EngineInfo } from '@/lib/engine'
import type { ModelStatus, StoredModel } from '@/lib/model-store'

const MAX_TOKENS_OPTIONS = [256, 512, 1024, 2048]
const STARTERS = [
  '用三句话解释什么是量化',
  '帮我写一段简短的自我介绍',
  '给我一个周末读书计划',
]

type Props = {
  conversation: Conversation | null
  models: StoredModel[]
  activeModel: StoredModel | null
  modelStatus: ModelStatus
  stage: string
  info: EngineInfo | null
  generating: boolean
  renderUserMarkdown: boolean
  onOpenSettings: () => void
  temperature: number
  maxTokens: number
  onTemperatureChange: (value: number) => void
  onMaxTokensChange: (value: number) => void
  onSend: (text: string) => void
  onStop: () => void
  onEdit: (id: string, content: string) => void
  onRegenerate: (id: string) => void
  onDeleteMessage: (id: string) => void
  onSelectModel: (model: StoredModel) => void
  onImportModel: () => void
  onOpenModels: () => void
  onExport: () => void
  onOpenSidebar: () => void
}

export function ChatPanel({
  conversation,
  models,
  activeModel,
  modelStatus,
  stage,
  info,
  generating,
  renderUserMarkdown,
  onOpenSettings,
  temperature,
  maxTokens,
  onTemperatureChange,
  onMaxTokensChange,
  onSend,
  onStop,
  onEdit,
  onRegenerate,
  onDeleteMessage,
  onSelectModel,
  onImportModel,
  onOpenModels,
  onExport,
  onOpenSidebar,
}: Props) {
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const messages = conversation?.messages ?? []
  const ready = modelStatus === 'ready'
  const loadingModel = modelStatus === 'loading'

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
    if (!text || generating || !ready) return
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

  const pickStarter = (text: string) => {
    setDraft(text)
    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) return
      textarea.focus()
      resize()
    })
  }

  const infoChips = info
    ? [
        `ctx ${info.nCtx.toLocaleString('en-US')}`,
        info.multithread ? `${info.threads} 线程` : '单线程',
        info.chatTemplate ? null : '补全模式',
      ].filter(Boolean)
    : []

  return (
    <section aria-label="对话" className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="打开侧边栏"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:hidden"
          >
            <PanelLeft className="size-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-medium text-foreground">
              {conversation?.title ?? '新对话'}
            </h1>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              {conversation
                ? `${conversation.messages.length} 条消息 · 保存在本机`
                : '聊天记录只保存在这个浏览器里'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="设置"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            <Settings className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">设置</span>
          </button>
          <button
            type="button"
            onClick={onExport}
            disabled={!conversation || conversation.messages.length === 0}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">导出 Markdown</span>
            <span className="sm:hidden">导出</span>
          </button>
        </div>
      </header>

      {loadingModel ? (
        <EngineLoader name={activeModel?.name} stage={stage} />
      ) : (
        <>
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
            aria-live="polite"
          >
            {messages.length === 0 ? (
              <EmptyChat
                hasModels={models.length > 0}
                onImport={onImportModel}
                onPickStarter={pickStarter}
              />
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                {messages.map((message, index) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    busy={generating}
                    orphan={
                      message.role === 'user' &&
                      messages[index + 1]?.role !== 'assistant'
                    }
                    renderUserMarkdown={renderUserMarkdown}
                    onEdit={onEdit}
                    onRegenerate={onRegenerate}
                    onDelete={onDeleteMessage}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-border px-3 pb-3 pt-2.5 sm:px-6 sm:pb-4">
            <div className="mx-auto max-w-3xl">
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
                    className="h-1 w-20 accent-primary disabled:opacity-50"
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
                {infoChips.map((chip) => (
                  <span
                    key={chip}
                    className="hidden rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:inline"
                  >
                    {chip}
                  </span>
                ))}
              </div>

              <div className="mt-2.5 rounded-xl border border-border bg-card p-2 transition-colors focus-within:border-primary/60">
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
                  placeholder={
                    ready
                      ? '输入消息，Enter 发送'
                      : '先在左下角选择模型，再输入消息'
                  }
                  aria-label="输入消息"
                  className="block max-h-[168px] min-h-10 w-full resize-none bg-transparent px-2 pt-1 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
                />
                <div className="mt-1 flex items-center justify-between gap-2">
                  <ModelPicker
                    models={models}
                    activeModel={activeModel}
                    status={modelStatus}
                    disabled={generating}
                    onSelect={onSelectModel}
                    onImport={onImportModel}
                    onManage={onOpenModels}
                  />
                  {generating ? (
                    <button
                      type="button"
                      onClick={onStop}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <Square className="size-3 fill-current" aria-hidden="true" />
                      停止
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={submit}
                      disabled={!draft.trim() || !ready}
                      className={cn(
                        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-strong',
                        'disabled:opacity-40 disabled:hover:bg-primary'
                      )}
                    >
                      <SendHorizontal
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      发送
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

function EmptyChat({
  hasModels,
  onImport,
  onPickStarter,
}: {
  hasModels: boolean
  onImport: () => void
  onPickStarter: (text: string) => void
}) {
  return (
    <div className="flex h-full items-center justify-center px-2">
      <div className="w-full max-w-md text-center">
        <span
          aria-hidden="true"
          className="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary/10 font-mono text-sm font-semibold text-primary"
        >
          w
        </span>
        <p className="mt-4 text-base font-medium text-foreground">
          开始一段新的对话
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {hasModels
            ? '在输入框左下角选择模型，输入问题后按 Enter 发送。所有聊天记录只保存在这个浏览器里。'
            : '先在输入框左下角导入一个 GGUF 模型，或者把模型文件直接拖进窗口。'}
        </p>
        {hasModels ? (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {STARTERS.map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => onPickStarter(text)}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
              >
                {text}
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={onImport}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 bg-background px-4 text-sm font-medium text-primary transition-colors hover:bg-accent"
          >
            <Upload className="size-3.5" aria-hidden="true" />
            导入 GGUF 模型
          </button>
        )}
      </div>
    </div>
  )
}

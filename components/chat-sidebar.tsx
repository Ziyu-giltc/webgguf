'use client'

import { useState } from 'react'
import { Download, Plus, Settings2, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatRelativeTime } from '@/lib/format'
import type { Conversation } from '@/lib/chat'
import type { ModelStatus, StoredModel } from '@/lib/model-store'

type Props = {
  className?: string
  ready: boolean
  conversations: Conversation[]
  activeId: string | null
  activeModel: StoredModel | null
  modelStatus: ModelStatus
  onClose: () => void
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => void
  onOpenModels: () => void
  onExportAll: () => void
}

const STATUS_LABEL: Record<ModelStatus, string> = {
  idle: '未载入',
  loading: '载入中',
  ready: '运行中',
  error: '载入失败',
}

export function ChatSidebar({
  className,
  ready,
  conversations,
  activeId,
  activeModel,
  modelStatus,
  onClose,
  onSelect,
  onNew,
  onDelete,
  onOpenModels,
  onExportAll,
}: Props) {
  const ordered = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <aside
      aria-label="对话列表"
      className={cn(
        'flex h-full flex-col border-r border-sidebar-border bg-sidebar',
        className
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-7 items-center justify-center rounded-md bg-primary font-mono text-[13px] font-semibold text-primary-foreground"
          >
            w
          </span>
          <span className="font-mono text-[15px] font-semibold tracking-tight text-foreground">
            web<span className="text-primary">gguf</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭侧边栏"
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground sm:hidden"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="shrink-0 px-3 pb-2">
        <button
          type="button"
          onClick={onNew}
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-background px-3 text-[13px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <Plus className="size-4 text-primary" aria-hidden="true" />
          新建对话
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <p className="flex items-center justify-between px-2 pb-1 pt-2 font-mono text-[11px] text-muted-foreground">
          <span>聊天记录</span>
          {ready && <span>{conversations.length}</span>}
        </p>

        {!ready ? (
          <div className="space-y-1.5 px-1 pt-1" aria-hidden="true">
            <div className="h-11 animate-pulse rounded-lg bg-muted" />
            <div className="h-11 animate-pulse rounded-lg bg-muted" />
            <div className="h-11 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs leading-relaxed text-muted-foreground">
            还没有聊天记录
            <br />
            发送第一条消息后会自动保存在本机
          </p>
        ) : (
          <ul className="space-y-0.5">
            {ordered.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                active={conversation.id === activeId}
                onSelect={onSelect}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="shrink-0 space-y-1 border-t border-sidebar-border p-3">
        <button
          type="button"
          onClick={onOpenModels}
          className="flex w-full items-center gap-2.5 rounded-lg border border-border bg-background px-2.5 py-2 text-left transition-colors hover:border-primary/50"
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              modelStatus === 'ready'
                ? 'bg-primary'
                : modelStatus === 'loading'
                  ? 'animate-pulse bg-primary'
                  : 'bg-muted-foreground/50'
            )}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-mono text-xs font-medium text-foreground">
              {activeModel ? activeModel.name : '未选择模型'}
            </span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              {STATUS_LABEL[modelStatus]} · 模型管理
            </span>
          </span>
          <Settings2
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onExportAll}
          disabled={!ready || conversations.length === 0}
          className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
        >
          <Download className="size-3.5" aria-hidden="true" />
          导出全部记录（JSON）
        </button>
      </div>
    </aside>
  )
}

function ConversationItem({
  conversation,
  active,
  onSelect,
  onDelete,
}: {
  conversation: Conversation
  active: boolean
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}) {
  const [confirming, setConfirming] = useState(false)

  if (confirming) {
    return (
      <li className="rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-2">
        <p className="text-xs text-foreground">删除这个对话？</p>
        <div className="mt-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setConfirming(false)
              onDelete(conversation.id)
            }}
            className="inline-flex h-6 items-center rounded-md bg-destructive px-2 text-[11px] font-medium text-destructive-foreground transition-colors hover:bg-destructive/90"
          >
            删除
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            autoFocus
            className="inline-flex h-6 items-center rounded-md border border-border bg-background px-2 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40"
          >
            取消
          </button>
        </div>
      </li>
    )
  }

  return (
    <li
      className={cn(
        'group relative flex items-center rounded-lg transition-colors',
        active ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/60'
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(conversation.id)}
        aria-current={active ? 'true' : undefined}
        className="flex min-w-0 flex-1 flex-col gap-0.5 py-2 pl-2.5 pr-1 text-left"
      >
        <span
          className={cn(
            'truncate text-[13px]',
            active
              ? 'font-medium text-foreground'
              : 'text-foreground/85'
          )}
        >
          {conversation.title}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {formatRelativeTime(conversation.updatedAt)} ·{' '}
          {conversation.messages.length} 条
        </span>
      </button>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`删除对话 ${conversation.title}`}
        title="删除对话"
        className="mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <Trash2 className="size-3.5" aria-hidden="true" />
      </button>
    </li>
  )
}

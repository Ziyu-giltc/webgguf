'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChatPanel } from '@/components/chat-panel'
import { ChatSidebar } from '@/components/chat-sidebar'
import { ModelManager } from '@/components/model-manager'
import { SettingsDialog } from '@/components/settings-dialog'
import {
  makeConversationTitle,
  toTurns,
  type ChatMessage,
  type Conversation,
} from '@/lib/chat'
import {
  deleteConversation as deleteConversationRecord,
  listConversations,
  saveConversation,
} from '@/lib/chat-store'
import { engine, type ChatTurn, type EngineInfo } from '@/lib/engine'
import { describeError } from '@/lib/errors'
import {
  exportAllConversationsAsJson,
  exportConversationAsMarkdown,
} from '@/lib/export'
import {
  checkGgufFile,
  deleteModel,
  getStorageQuota,
  listModels,
  readModelBlob,
  requestPersistentStorage,
  saveModel,
  setLastModelId,
  type ModelStatus,
  type StoredModel,
} from '@/lib/model-store'
import {
  getRenderUserMarkdown,
  setRenderUserMarkdown,
} from '@/lib/settings-store'

const SAVE_DEBOUNCE_MS = 300

export function WebggufApp() {
  const [models, setModels] = useState<StoredModel[]>([])
  const [libraryReady, setLibraryReady] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [status, setStatus] = useState<ModelStatus>('idle')
  const [stage, setStage] = useState('')
  const [engineInfo, setEngineInfo] = useState<EngineInfo | null>(null)
  const [importing, setImporting] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [quota, setQuota] = useState<number | null>(null)
  const [nCtx, setNCtx] = useState(4096)
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(512)

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [conversationsReady, setConversationsReady] = useState(false)
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null)
  const [generating, setGenerating] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [modelManagerOpen, setModelManagerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [renderUserMarkdown, setRenderUserMarkdownState] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
  const savedRef = useRef(new Map<string, Conversation>())
  const latestConversationsRef = useRef<Conversation[]>([])
  const conversationsReadyRef = useRef(false)

  const refreshQuota = useCallback(async () => {
    setQuota(await getStorageQuota())
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      listModels(),
      listConversations(),
      getRenderUserMarkdown().catch(() => false),
    ])
      .then(async ([modelRows, conversationRows, renderMarkdown]) => {
        if (cancelled) return
        setModels(modelRows)
        setRenderUserMarkdownState(renderMarkdown)
        setLibraryReady(true)
        for (const conversation of conversationRows) {
          savedRef.current.set(conversation.id, conversation)
        }
        setConversations(conversationRows)
        setActiveConversationId(conversationRows[0]?.id ?? null)
        setConversationsReady(true)
        conversationsReadyRef.current = true
        await refreshQuota()
      })
      .catch((error) => {
        if (cancelled) return
        setLibraryReady(true)
        setConversationsReady(true)
        conversationsReadyRef.current = true
        setNotice(describeError(error))
      })
    return () => {
      cancelled = true
    }
  }, [refreshQuota])

  useEffect(() => {
    latestConversationsRef.current = conversations
  }, [conversations])

  // Debounced write-behind: any conversation whose object identity changed is
  // persisted, so streaming updates collapse into one save after they settle.
  useEffect(() => {
    if (!conversationsReady) return
    const dirty = conversations.filter(
      (conversation) => savedRef.current.get(conversation.id) !== conversation
    )
    if (dirty.length === 0) return
    const timer = window.setTimeout(() => {
      for (const conversation of dirty) {
        savedRef.current.set(conversation.id, conversation)
        void saveConversation(conversation).catch((error) =>
          setNotice(describeError(error))
        )
      }
    }, SAVE_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [conversations, conversationsReady])

  // Flush pending writes when the tab is hidden or closed mid-stream.
  useEffect(() => {
    const flush = () => {
      if (!conversationsReadyRef.current) return
      for (const conversation of latestConversationsRef.current) {
        if (savedRef.current.get(conversation.id) === conversation) continue
        savedRef.current.set(conversation.id, conversation)
        void saveConversation(conversation).catch(() => {})
      }
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  const loadModel = useCallback(
    async (model: StoredModel) => {
      abortRef.current?.abort()
      setNotice(null)
      setEngineInfo(null)
      setActiveId(model.id)
      setStatus('loading')
      setStage('准备模型文件')
      try {
        await engine.unload()
        const blob = await readModelBlob(model.id)
        const info = await engine.load(blob, { nCtx, onStage: setStage })
        setEngineInfo(info)
        setStatus('ready')
        void setLastModelId(model.id).catch(() => {})
      } catch (error) {
        await engine.unload()
        setStatus('error')
        setActiveId(null)
        setStage('')
        setNotice(describeError(error))
      }
    },
    [nCtx]
  )

  const importFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((file) => file.size > 0)
      if (files.length === 0) return
      if (files.length > 1) {
        setNotice('一次只能导入一个模型，请逐个导入')
        return
      }
      const file = files[0]
      setNotice(null)
      setImporting(file.name)
      try {
        const problem = await checkGgufFile(file)
        if (problem) throw new Error(problem)
        await requestPersistentStorage()
        const saved = await saveModel(file)
        setModels(await listModels())
        await refreshQuota()
        setImporting(null)
        await loadModel(saved)
      } catch (error) {
        setImporting(null)
        setNotice(describeError(error))
      }
    },
    [loadModel, refreshQuota]
  )

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 8000)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    const hasFiles = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes('Files')

    const handleDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepthRef.current += 1
      setDragging(true)
    }
    const handleDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
    }
    const handleDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setDragging(false)
    }
    const handleDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepthRef.current = 0
      setDragging(false)
      if (event.dataTransfer?.files?.length) importFiles(event.dataTransfer.files)
    }

    window.addEventListener('dragenter', handleDragEnter)
    window.addEventListener('dragover', handleDragOver)
    window.addEventListener('dragleave', handleDragLeave)
    window.addEventListener('drop', handleDrop)
    return () => {
      window.removeEventListener('dragenter', handleDragEnter)
      window.removeEventListener('dragover', handleDragOver)
      window.removeEventListener('dragleave', handleDragLeave)
      window.removeEventListener('drop', handleDrop)
    }
  }, [importFiles])

  const handleUnload = useCallback(async () => {
    abortRef.current?.abort()
    await engine.unload()
    setStatus('idle')
    setStage('')
    setEngineInfo(null)
    setActiveId(null)
  }, [])

  const handleDeleteModel = useCallback(
    async (model: StoredModel) => {
      if (activeId === model.id) await handleUnload()
      try {
        await deleteModel(model.id)
        setModels((current) => current.filter((item) => item.id !== model.id))
        await refreshQuota()
      } catch (error) {
        setNotice(describeError(error))
      }
    },
    [activeId, handleUnload, refreshQuota]
  )

  const activeConversation =
    conversations.find(
      (conversation) => conversation.id === activeConversationId
    ) ?? null
  const activeModel = models.find((model) => model.id === activeId) ?? null

  const patchMessage = (
    id: string,
    patch: Partial<ChatMessage>,
    bump = false
  ) => {
    setConversations((prev) =>
      prev.map((conversation) => {
        if (!conversation.messages.some((message) => message.id === id)) {
          return conversation
        }
        return {
          ...conversation,
          updatedAt: bump ? Date.now() : conversation.updatedAt,
          messages: conversation.messages.map((message) =>
            message.id === id ? { ...message, ...patch } : message
          ),
        }
      })
    )
  }

  const removeMessage = (id: string) => {
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.messages.some((message) => message.id === id)
          ? {
              ...conversation,
              messages: conversation.messages.filter(
                (message) => message.id !== id
              ),
            }
          : conversation
      )
    )
  }

  const runGeneration = async (replyId: string, history: ChatTurn[]) => {
    setGenerating(true)
    setNotice(null)

    const controller = new AbortController()
    abortRef.current = controller

    let reply = ''
    let lastFlush = 0

    try {
      const stats = await engine.generate(
        history,
        { maxTokens, temperature, topP: 0.9 },
        {
          signal: controller.signal,
          onToken: (piece) => {
            reply += piece
            const now = performance.now()
            if (now - lastFlush < 60) return
            lastFlush = now
            const snapshot = reply
            patchMessage(replyId, { content: snapshot })
          },
        }
      )
      patchMessage(
        replyId,
        {
          content: reply,
          pending: false,
          tokens: stats.tokens,
          tps: stats.tps,
        },
        true
      )
    } catch (error) {
      if (controller.signal.aborted) {
        if (reply) patchMessage(replyId, { content: reply, pending: false }, true)
        else removeMessage(replyId)
      } else {
        patchMessage(
          replyId,
          {
            pending: false,
            error: true,
            content: reply || describeError(error),
          },
          true
        )
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setGenerating(false)
    }
  }

  const handleSend = (text: string) => {
    const content = text.trim()
    if (!content || generating || status !== 'ready') return

    const now = Date.now()
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
    }
    const replyId = crypto.randomUUID()
    const pendingReply: ChatMessage = {
      id: replyId,
      role: 'assistant',
      content: '',
      pending: true,
    }
    const modelName = activeModel?.name

    if (activeConversation) {
      const history: ChatTurn[] = [
        ...toTurns(activeConversation.messages),
        { role: 'user', content },
      ]
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === activeConversation.id
            ? {
                ...conversation,
                modelName: modelName ?? conversation.modelName,
                updatedAt: now,
                messages: [
                  ...conversation.messages,
                  userMessage,
                  pendingReply,
                ],
              }
            : conversation
        )
      )
      void runGeneration(replyId, history)
      return
    }

    const conversation: Conversation = {
      id: crypto.randomUUID(),
      title: makeConversationTitle(content),
      createdAt: now,
      updatedAt: now,
      modelName,
      messages: [userMessage, pendingReply],
    }
    setConversations((prev) => [conversation, ...prev])
    setActiveConversationId(conversation.id)
    void runGeneration(replyId, [{ role: 'user', content }])
  }

  const handleEdit = (id: string, text: string) => {
    const content = text.trim()
    if (!content || generating || status !== 'ready' || !activeConversation) {
      return
    }
    const messages = activeConversation.messages
    const index = messages.findIndex((message) => message.id === id)
    const target = messages[index]
    if (index < 0 || target?.role !== 'user') return

    const history: ChatTurn[] = [
      ...toTurns(messages.slice(0, index)),
      { role: 'user', content },
    ]
    const replyId = crypto.randomUUID()
    const now = Date.now()
    const isFirstUserMessage = !messages
      .slice(0, index)
      .some((message) => message.role === 'user')

    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === activeConversation.id
          ? {
              ...conversation,
              title: isFirstUserMessage
                ? makeConversationTitle(content)
                : conversation.title,
              modelName: activeModel?.name ?? conversation.modelName,
              updatedAt: now,
              messages: [
                ...messages.slice(0, index),
                { ...target, content, pending: false, error: false },
                { id: replyId, role: 'assistant', content: '', pending: true },
              ],
            }
          : conversation
      )
    )
    void runGeneration(replyId, history)
  }

  const handleRegenerate = (id: string) => {
    if (generating || status !== 'ready' || !activeConversation) return
    const messages = activeConversation.messages
    const index = messages.findIndex((message) => message.id === id)
    const target = messages[index]
    if (index < 0 || !target || target.pending) return

    const before =
      target.role === 'user'
        ? messages.slice(0, index + 1)
        : messages.slice(0, index)
    const history = toTurns(before)
    if (!history.some((turn) => turn.role === 'user')) return

    const replyId = crypto.randomUUID()
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === activeConversation.id
          ? {
              ...conversation,
              modelName: activeModel?.name ?? conversation.modelName,
              updatedAt: Date.now(),
              messages: [
                ...before,
                { id: replyId, role: 'assistant', content: '', pending: true },
              ],
            }
          : conversation
      )
    )
    void runGeneration(replyId, history)
  }

  const handleDeleteMessage = (id: string) => {
    if (generating || !activeConversation) return
    const remaining = activeConversation.messages.filter(
      (message) => message.id !== id
    )
    if (remaining.length === 0) {
      const conversationId = activeConversation.id
      setConversations((prev) =>
        prev.filter((conversation) => conversation.id !== conversationId)
      )
      setActiveConversationId((current) =>
        current === conversationId ? null : current
      )
      savedRef.current.delete(conversationId)
      void deleteConversationRecord(conversationId).catch((error) =>
        setNotice(describeError(error))
      )
      return
    }
    patchMessageConversation(activeConversation.id, remaining)
  }

  const patchMessageConversation = (
    conversationId: string,
    messages: ChatMessage[]
  ) => {
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, updatedAt: Date.now(), messages }
          : conversation
      )
    )
  }

  const handleStop = () => {
    abortRef.current?.abort()
  }

  const selectConversation = (id: string) => {
    setSidebarOpen(false)
    if (id === activeConversationId) return
    abortRef.current?.abort()
    setActiveConversationId(id)
  }

  const newConversation = () => {
    setSidebarOpen(false)
    abortRef.current?.abort()
    setActiveConversationId(null)
  }

  const handleDeleteConversation = (id: string) => {
    if (id === activeConversationId) {
      abortRef.current?.abort()
      setActiveConversationId(null)
    }
    setConversations((prev) =>
      prev.filter((conversation) => conversation.id !== id)
    )
    savedRef.current.delete(id)
    void deleteConversationRecord(id).catch((error) =>
      setNotice(describeError(error))
    )
  }

  const handleSelectModel = (model: StoredModel) => {
    if (status === 'loading') return
    if (model.id === activeId && status === 'ready') return
    void loadModel(model)
  }

  const handleExportConversation = () => {
    if (activeConversation && activeConversation.messages.length > 0) {
      exportConversationAsMarkdown(activeConversation)
    }
  }

  const handleExportAll = () => {
    if (conversations.length > 0) {
      exportAllConversationsAsJson(conversations)
    }
  }

  const handleRenderUserMarkdownChange = (value: boolean) => {
    setRenderUserMarkdownState(value)
    void setRenderUserMarkdown(value).catch((error) =>
      setNotice(describeError(error))
    )
  }

  const openFilePicker = () => fileInputRef.current?.click()

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {sidebarOpen && (
        <div
          role="presentation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-foreground/20 sm:hidden"
        />
      )}

      <ChatSidebar
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-[280px] max-w-[85vw] transition-transform duration-200 sm:static sm:z-auto sm:translate-x-0 sm:shadow-none',
          sidebarOpen
            ? 'translate-x-0 shadow-xl shadow-foreground/10'
            : '-translate-x-full'
        )}
        ready={conversationsReady}
        conversations={conversations}
        activeId={activeConversationId}
        activeModel={activeModel}
        modelStatus={status}
        onClose={() => setSidebarOpen(false)}
        onSelect={selectConversation}
        onNew={newConversation}
        onDelete={handleDeleteConversation}
        onOpenModels={() => {
          setSidebarOpen(false)
          setModelManagerOpen(true)
        }}
        onExportAll={handleExportAll}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {notice && (
          <div
            role="alert"
            className="flex shrink-0 items-start justify-between gap-3 border-b border-destructive/25 bg-destructive/10 px-4 py-2.5 text-sm text-destructive sm:px-6"
          >
            <p className="min-w-0 break-words">{notice}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="关闭提示"
              className="mt-0.5 shrink-0 rounded p-0.5 transition-colors hover:bg-destructive/10"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <ChatPanel
          conversation={activeConversation}
          models={models}
          activeModel={activeModel}
          modelStatus={status}
          stage={stage}
          info={engineInfo}
          generating={generating}
          renderUserMarkdown={renderUserMarkdown}
          onOpenSettings={() => setSettingsOpen(true)}
          temperature={temperature}
          maxTokens={maxTokens}
          onTemperatureChange={setTemperature}
          onMaxTokensChange={setMaxTokens}
          onSend={handleSend}
          onStop={handleStop}
          onEdit={handleEdit}
          onRegenerate={handleRegenerate}
          onDeleteMessage={handleDeleteMessage}
          onSelectModel={handleSelectModel}
          onImportModel={openFilePicker}
          onOpenModels={() => setModelManagerOpen(true)}
          onExport={handleExportConversation}
          onOpenSidebar={() => setSidebarOpen(true)}
        />
      </main>

      <ModelManager
        open={modelManagerOpen}
        onClose={() => setModelManagerOpen(false)}
        models={models}
        libraryReady={libraryReady}
        activeId={activeId}
        status={status}
        importing={importing}
        quota={quota}
        nCtx={nCtx}
        onNCtxChange={setNCtx}
        onPick={openFilePicker}
        onLoad={loadModel}
        onUnload={handleUnload}
        onDelete={handleDeleteModel}
      />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        renderUserMarkdown={renderUserMarkdown}
        onRenderUserMarkdownChange={handleRenderUserMarkdownChange}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".gguf,application/octet-stream"
        aria-label="选择 GGUF 模型文件"
        className="sr-only"
        onChange={(event) => {
          const files = event.target.files
          if (files?.length) void importFiles(files)
          event.target.value = ''
        }}
      />

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-primary/15 p-6">
          <div className="rounded-xl border-2 border-dashed border-primary bg-background px-8 py-6 text-center shadow-xl shadow-primary/10">
            <p className="text-base font-medium text-foreground">
              松开即可导入 GGUF
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              模型会保存到这个浏览器
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

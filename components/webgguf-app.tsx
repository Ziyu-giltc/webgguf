'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ChatPanel } from '@/components/chat-panel'
import { EmptyState } from '@/components/empty-state'
import { EngineLoader } from '@/components/engine-loader'
import { ModelLibrary } from '@/components/model-library'
import { SiteHeader } from '@/components/site-header'
import type { ChatMessage } from '@/lib/chat'
import { engine, type ChatTurn, type EngineInfo } from '@/lib/engine'
import { describeError } from '@/lib/errors'
import {
  checkGgufFile,
  deleteModel,
  getLastModelId,
  getStorageQuota,
  listModels,
  readModelBlob,
  requestPersistentStorage,
  saveModel,
  setLastModelId,
  type StoredModel,
} from '@/lib/model-store'

type EngineStatus = 'idle' | 'loading' | 'ready' | 'error'

function toTurns(messages: ChatMessage[]): ChatTurn[] {
  return messages
    .filter(
      (message) =>
        !message.error &&
        !message.pending &&
        message.content.trim() !== ''
    )
    .map((message) => ({ role: message.role, content: message.content }))
}

export function WebggufApp() {
  const [models, setModels] = useState<StoredModel[]>([])
  const [lastModelId, setLastModelIdState] = useState<string | null>(null)
  const [libraryReady, setLibraryReady] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [status, setStatus] = useState<EngineStatus>('idle')
  const [stage, setStage] = useState('')
  const [engineInfo, setEngineInfo] = useState<EngineInfo | null>(null)
  const [importing, setImporting] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [quota, setQuota] = useState<number | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [generating, setGenerating] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [nCtx, setNCtx] = useState(4096)
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(512)

  const abortRef = useRef<AbortController | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)

  const refreshQuota = useCallback(async () => {
    setQuota(await getStorageQuota())
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      listModels(),
      getLastModelId().catch(() => null),
    ])
      .then(async ([rows, rememberedId]) => {
        if (cancelled) return
        setModels(rows)
        setLastModelIdState(
          rememberedId && rows.some((row) => row.id === rememberedId)
            ? rememberedId
            : null
        )
        setLibraryReady(true)
        await refreshQuota()
      })
      .catch((error) => {
        if (cancelled) return
        setLibraryReady(true)
        setNotice(describeError(error))
      })
    return () => {
      cancelled = true
    }
  }, [refreshQuota])

  const loadModel = useCallback(
    async (model: StoredModel) => {
      abortRef.current?.abort()
      setNotice(null)
      setMessages([])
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
        setLastModelIdState(model.id)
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
    setMessages([])
  }, [])

  const handleDelete = useCallback(
    async (model: StoredModel) => {
      if (activeId === model.id) await handleUnload()
      try {
        await deleteModel(model.id)
        setModels((current) => current.filter((item) => item.id !== model.id))
        if (lastModelId === model.id) {
          setLastModelIdState(null)
          void setLastModelId(null).catch(() => {})
        }
        await refreshQuota()
      } catch (error) {
        setNotice(describeError(error))
      }
    },
    [activeId, handleUnload, lastModelId, refreshQuota]
  )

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
            setMessages((prev) =>
              prev.map((message) =>
                message.id === replyId ? { ...message, content: snapshot } : message
              )
            )
          },
        }
      )
      setMessages((prev) =>
        prev.map((message) =>
          message.id === replyId
            ? {
                ...message,
                content: reply,
                pending: false,
                tokens: stats.tokens,
                tps: stats.tps,
              }
            : message
        )
      )
    } catch (error) {
      if (controller.signal.aborted) {
        setMessages((prev) =>
          reply
            ? prev.map((message) =>
                message.id === replyId
                  ? { ...message, content: reply, pending: false }
                  : message
              )
            : prev.filter((message) => message.id !== replyId)
        )
      } else {
        setMessages((prev) =>
          prev.map((message) =>
            message.id === replyId
              ? {
                  ...message,
                  pending: false,
                  error: true,
                  content: reply || describeError(error),
                }
              : message
          )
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

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
    }
    const replyId = crypto.randomUUID()
    const history: ChatTurn[] = [
      ...toTurns(messages),
      { role: 'user', content },
    ]
    setMessages((prev) => [
      ...prev,
      userMessage,
      { id: replyId, role: 'assistant', content: '', pending: true },
    ])
    void runGeneration(replyId, history)
  }

  const handleEdit = (id: string, text: string) => {
    const content = text.trim()
    const index = messages.findIndex((message) => message.id === id)
    const target = messages[index]
    if (!content || generating || status !== 'ready') return
    if (index < 0 || target?.role !== 'user') return

    const history: ChatTurn[] = [
      ...toTurns(messages.slice(0, index)),
      { role: 'user', content },
    ]
    const replyId = crypto.randomUUID()
    setMessages([
      ...messages.slice(0, index),
      { ...target, content, pending: false, error: false },
      { id: replyId, role: 'assistant', content: '', pending: true },
    ])
    void runGeneration(replyId, history)
  }

  const handleRegenerate = (id: string) => {
    const index = messages.findIndex((message) => message.id === id)
    const target = messages[index]
    if (index < 0 || !target) return
    if (generating || status !== 'ready') return
    if (target.pending) return

    const before =
      target.role === 'user' ? messages.slice(0, index + 1) : messages.slice(0, index)
    const history = toTurns(before)
    if (!history.some((turn) => turn.role === 'user')) return

    const replyId = crypto.randomUUID()
    setMessages([
      ...before,
      { id: replyId, role: 'assistant', content: '', pending: true },
    ])
    void runGeneration(replyId, history)
  }

  const handleDeleteMessage = (id: string) => {
    if (generating) return
    setMessages((prev) => prev.filter((message) => message.id !== id))
  }

  const handleStop = () => {
    abortRef.current?.abort()
  }

  const openFilePicker = () => fileInputRef.current?.click()
  const activeModel = models.find((model) => model.id === activeId) ?? null
  const resumeModel =
    status === 'idle'
      ? (models.find((model) => model.id === lastModelId) ?? null)
      : null

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <SiteHeader />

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

      <main className="mx-auto flex min-h-0 w-full max-w-[1180px] flex-1 flex-col gap-5 px-4 py-4 sm:px-6 lg:flex-row lg:gap-8 lg:py-5">
        <ModelLibrary
          className="max-h-[45dvh] shrink-0 border-b border-border pb-4 lg:max-h-none lg:w-[296px] lg:border-b-0 lg:pb-0"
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
          onDelete={handleDelete}
        />

        {status === 'loading' ? (
          <EngineLoader name={activeModel?.name} stage={stage} />
        ) : status === 'ready' && engineInfo && activeModel ? (
          <ChatPanel
            model={activeModel}
            info={engineInfo}
            messages={messages}
            generating={generating}
            temperature={temperature}
            maxTokens={maxTokens}
            onTemperatureChange={setTemperature}
            onMaxTokensChange={setMaxTokens}
            onSend={handleSend}
            onStop={handleStop}
            onClear={() => setMessages([])}
            onEdit={handleEdit}
            onRegenerate={handleRegenerate}
            onDeleteMessage={handleDeleteMessage}
          />
        ) : (
          <EmptyState
            onPick={openFilePicker}
            importing={importing}
            resumeModel={resumeModel}
            onResume={() => resumeModel && void loadModel(resumeModel)}
          />
        )}
      </main>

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

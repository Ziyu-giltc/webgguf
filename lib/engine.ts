import type {
  ChatCompletionChunk,
  RawCompletionChunk,
  Wllama,
  WllamaLogger,
} from '@wllama/wllama'

export type ChatTurn = {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type EngineInfo = {
  name: string
  arch: string
  nCtx: number
  nCtxTrain: number
  nLayer: number
  nEmbd: number
  vocab: number
  threads: number
  multithread: boolean
  chatTemplate: boolean
}

export type GenerateOptions = {
  maxTokens: number
  temperature: number
  topP: number
}

export type GenerateStats = {
  tokens: number
  tps: number
  finish: string
}

export const CONTEXT_OPTIONS = [2048, 4096, 8192, 16384]

const RELAXED_SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13,
  0, 65, 0, 253, 15, 65, 0, 253, 15, 253, 128, 2, 11,
])

const quietLogger = {
  debug: () => {},
  log: () => {},
  warn: (...args: unknown[]) => console.warn('[webgguf]', ...args),
  error: (...args: unknown[]) => console.error('[webgguf]', ...args),
} as WllamaLogger

// The compat build covers browsers without JSPI or relaxed SIMD (Safari, older
// mobile browsers). Firefox runs the main build faster on CPU only.
function needsCompatBuild(): boolean {
  if (/Firefox\//.test(navigator.userAgent)) return false
  try {
    const hasJspi = 'Suspending' in WebAssembly
    const hasRelaxedSimd = WebAssembly.validate(RELAXED_SIMD_PROBE)
    return !hasJspi || !hasRelaxedSimd
  } catch {
    return true
  }
}

function buildPlainPrompt(messages: ChatTurn[]): string {
  const blocks: string[] = []
  for (const message of messages) {
    if (message.role === 'system') blocks.push(message.content)
    else if (message.role === 'user') blocks.push(`### 用户\n${message.content}`)
    else blocks.push(`### 助手\n${message.content}`)
  }
  blocks.push('### 助手\n')
  return blocks.join('\n\n')
}

class LlmEngine {
  private wllama: Wllama | null = null
  private hasChatTemplate = false
  info: EngineInfo | null = null

  async load(
    blob: Blob,
    options: { nCtx: number; onStage?: (stage: string) => void }
  ): Promise<EngineInfo> {
    await this.unload()

    const { Wllama } = await import('@wllama/wllama')

    options.onStage?.('初始化 WASM 运行时')
    const wllama = new Wllama(
      { default: '/wllama/wllama.wasm' },
      { suppressNativeLog: true, logger: quietLogger }
    )
    if (needsCompatBuild()) {
      wllama.setCompat({ wasm: '/wllama/wllama-compat.wasm' })
    }

    options.onStage?.('载入模型权重到内存')
    try {
      await wllama.loadModel([blob], { n_ctx: options.nCtx, n_batch: 512 })
    } catch (error) {
      await wllama.exit().catch(() => {})
      throw error
    }

    options.onStage?.('创建推理上下文')
    const context = wllama.getLoadedContextInfo()
    this.wllama = wllama
    this.hasChatTemplate = !!wllama.getChatTemplate()
    this.info = {
      name: context.metadata['general.name'] ?? '',
      arch: context.metadata['general.architecture'] ?? '',
      nCtx: context.n_ctx,
      nCtxTrain: context.n_ctx_train,
      nLayer: context.n_layer,
      nEmbd: context.n_embd,
      vocab: context.n_vocab,
      threads: wllama.getNumThreads(),
      multithread: wllama.isMultithread(),
      chatTemplate: this.hasChatTemplate,
    }
    return this.info
  }

  async generate(
    messages: ChatTurn[],
    options: GenerateOptions,
    callbacks: { signal: AbortSignal; onToken: (piece: string) => void }
  ): Promise<GenerateStats> {
    const wllama = this.wllama
    if (!wllama) throw new Error('模型尚未载入')

    let tokens = 0
    let tps = 0
    let finish = 'stop'

    const handleChunk = (chunk: ChatCompletionChunk | RawCompletionChunk) => {
      const choice = chunk.choices?.[0]
      if (!choice) return
      const piece =
        'delta' in choice ? (choice.delta?.content ?? '') : (choice.text ?? '')
      if (piece) {
        tokens += 1
        callbacks.onToken(piece)
      }
      if (choice.finish_reason) finish = choice.finish_reason
      if (chunk.timings) {
        tokens = chunk.timings.predicted_n
        tps = chunk.timings.predicted_per_second
      }
    }

    const sampling = {
      max_tokens: options.maxTokens,
      temperature: options.temperature,
      top_p: options.topP,
      abortSignal: callbacks.signal,
    }

    if (this.hasChatTemplate) {
      await wllama.createChatCompletion({
        messages,
        stream: true,
        onData: handleChunk,
        ...sampling,
      })
    } else {
      await wllama.createCompletion({
        prompt: buildPlainPrompt(messages),
        stream: true,
        onData: handleChunk,
        stop: ['\n### 用户', '\n### 助手'],
        ...sampling,
      })
    }

    return { tokens, tps, finish }
  }

  async unload(): Promise<void> {
    const wllama = this.wllama
    this.wllama = null
    this.info = null
    this.hasChatTemplate = false
    if (wllama) {
      await wllama.exit().catch(() => {})
    }
  }
}

export const engine = new LlmEngine()

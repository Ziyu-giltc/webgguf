import { MarkdownContent } from '@/components/markdown-content'
import { cn } from '@/lib/utils'
import { formatSpeed } from '@/lib/format'
import type { ChatMessage as ChatMessageData } from '@/lib/chat'

export function ChatMessage({ message }: { message: ChatMessageData }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-lg rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-primary-foreground">
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-[92%] sm:max-w-[85%]">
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
    </div>
  )
}

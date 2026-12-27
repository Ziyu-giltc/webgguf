'use client'

import {
  Children,
  isValidElement,
  memo,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { Check, Copy } from 'lucide-react'
import { copyText } from '@/lib/clipboard'
import { escapeCurrencyDollars } from '@/lib/markdown-math'
import { cn } from '@/lib/utils'

const REMARK_PLUGINS = [remarkGfm, remarkBreaks, remarkMath]
const REHYPE_PLUGINS: ComponentProps<typeof ReactMarkdown>['rehypePlugins'] = [
  // Malformed or half-streamed formulas should stay visible as errors instead
  // of throwing and blanking the whole reply.
  [
    rehypeKatex,
    {
      throwOnError: false,
      strict: 'ignore',
      errorColor: 'var(--destructive)',
    },
  ],
]

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return textOf(node.props.children)
  }
  return ''
}

function extractCode(children: ReactNode): { code: string; lang: string } {
  const element = Children.toArray(children).find((child) =>
    isValidElement(child)
  )
  if (!element || !isValidElement<{ className?: string; children?: ReactNode }>(element)) {
    return { code: textOf(children), lang: '' }
  }
  const className = element.props.className ?? ''
  return {
    code: textOf(element.props.children).replace(/\n$/, ''),
    lang: /language-([\w+#.-]+)/.exec(className)?.[1] ?? '',
  }
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    if (await copyText(code)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-border bg-muted first:mt-0 last:mb-0">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary px-3 py-1.5">
        <span className="font-mono text-[11px] text-muted-foreground">
          {lang || '代码'}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? '已复制代码' : '复制代码'}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
        >
          {copied ? (
            <Check className="size-3 text-primary" aria-hidden="true" />
          ) : (
            <Copy className="size-3" aria-hidden="true" />
          )}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2.5">
        <code className="font-mono text-[13px] leading-6 text-foreground">
          {code}
        </code>
      </pre>
    </div>
  )
}

const components: Components = {
  p: ({ node: _node, className, ...props }) => (
    <p
      className={cn('my-2 leading-relaxed first:mt-0 last:mb-0', className)}
      {...props}
    />
  ),
  h1: ({ node: _node, className, ...props }) => (
    <h1
      className={cn(
        'mt-4 mb-2 text-base font-semibold text-foreground first:mt-0',
        className
      )}
      {...props}
    />
  ),
  h2: ({ node: _node, className, ...props }) => (
    <h2
      className={cn(
        'mt-4 mb-2 text-[15px] font-semibold text-foreground first:mt-0',
        className
      )}
      {...props}
    />
  ),
  h3: ({ node: _node, className, ...props }) => (
    <h3
      className={cn(
        'mt-3 mb-1.5 text-sm font-semibold text-foreground first:mt-0',
        className
      )}
      {...props}
    />
  ),
  h4: ({ node: _node, className, ...props }) => (
    <h4
      className={cn(
        'mt-3 mb-1.5 text-sm font-medium text-foreground first:mt-0',
        className
      )}
      {...props}
    />
  ),
  ul: ({ node: _node, className, ...props }) => (
    <ul
      className={cn(
        'my-2 list-disc space-y-1 pl-5 marker:text-muted-foreground first:mt-0 last:mb-0',
        className
      )}
      {...props}
    />
  ),
  ol: ({ node: _node, className, ...props }) => (
    <ol
      className={cn(
        'my-2 list-decimal space-y-1 pl-5 marker:font-mono marker:text-muted-foreground first:mt-0 last:mb-0',
        className
      )}
      {...props}
    />
  ),
  li: ({ node: _node, className, ...props }) => (
    <li
      className={cn(
        'leading-relaxed [&>p]:my-1 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0 [&>ul]:my-1 [&>ol]:my-1',
        className
      )}
      {...props}
    />
  ),
  blockquote: ({ node: _node, className, ...props }) => (
    <blockquote
      className={cn(
        'my-2 border-l-2 border-primary/40 pl-3 text-muted-foreground',
        className
      )}
      {...props}
    />
  ),
  a: ({ node: _node, className, ...props }) => (
    <a
      {...props}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn(
        'break-words text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:decoration-primary',
        className
      )}
    />
  ),
  strong: ({ node: _node, className, ...props }) => (
    <strong
      className={cn('font-semibold text-foreground', className)}
      {...props}
    />
  ),
  em: ({ node: _node, className, ...props }) => (
    <em className={cn('italic', className)} {...props} />
  ),
  del: ({ node: _node, className, ...props }) => (
    <del
      className={cn('text-muted-foreground line-through', className)}
      {...props}
    />
  ),
  hr: ({ node: _node, className, ...props }) => (
    <hr className={cn('my-4 border-border', className)} {...props} />
  ),
  img: ({ node: _node, className, alt, ...props }) => (
    <img
      {...props}
      alt={alt ?? ''}
      loading="lazy"
      className={cn('my-2 max-w-full rounded-lg border border-border', className)}
    />
  ),
  table: ({ node: _node, ...props }) => (
    <div className="my-3 overflow-x-auto rounded-lg border border-border first:mt-0 last:mb-0">
      <table
        className="w-full border-collapse text-left text-[13px]"
        {...props}
      />
    </div>
  ),
  thead: ({ node: _node, className, ...props }) => (
    <thead className={cn('bg-muted', className)} {...props} />
  ),
  th: ({ node: _node, className, ...props }) => (
    <th
      className={cn(
        'border-b border-border px-3 py-1.5 font-medium whitespace-nowrap text-foreground',
        className
      )}
      {...props}
    />
  ),
  td: ({ node: _node, className, ...props }) => (
    <td
      className={cn('px-3 py-1.5 align-top leading-relaxed', className)}
      {...props}
    />
  ),
  tr: ({ node: _node, className, ...props }) => (
    <tr
      className={cn('border-b border-border/60 last:border-b-0', className)}
      {...props}
    />
  ),
  input: ({ node: _node, className, ...props }) => (
    <input
      {...props}
      disabled
      className={cn('mr-1.5 size-3.5 translate-y-0.5 accent-primary', className)}
    />
  ),
  pre: ({ children }) => {
    const { code, lang } = extractCode(children)
    return <CodeBlock code={code} lang={lang} />
  },
}

export const MarkdownContent = memo(function MarkdownContent({
  content,
  streaming = false,
  variant = 'default',
}: {
  content: string
  streaming?: boolean
  variant?: 'default' | 'on-primary'
}) {
  return (
    <div
      className={cn(
        'markdown-body',
        streaming && 'markdown-stream',
        variant === 'on-primary' && 'markdown-on-primary'
      )}
    >
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={components}
      >
        {escapeCurrencyDollars(content)}
      </ReactMarkdown>
    </div>
  )
})

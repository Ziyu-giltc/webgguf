import { sanitizeConversation, type Conversation } from '@/lib/chat'
import { formatDateTime } from '@/lib/format'

const ROLE_LABEL = { user: '用户', assistant: '助手' } as const

function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return cleaned || 'webgguf-chat'
}

function dateStamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
}

export function conversationToMarkdown(conversation: Conversation): string {
  const clean = sanitizeConversation(conversation)
  const meta = [
    clean.modelName ? `模型：${clean.modelName}` : null,
    `导出时间：${formatDateTime(Date.now())}`,
    `消息：${clean.messages.length} 条`,
  ].filter(Boolean)

  const blocks = clean.messages
    .filter((message) => message.content.trim() !== '')
    .map(
      (message) =>
        `## ${ROLE_LABEL[message.role]}\n\n${message.content.trim()}`
    )

  return [
    `# ${clean.title || '未命名对话'}`,
    '',
    `> ${meta.join(' · ')}`,
    '',
    blocks.join('\n\n---\n\n'),
    '',
  ].join('\n')
}

export function conversationsToJson(conversations: Conversation[]): string {
  return JSON.stringify(
    {
      app: 'webgguf',
      exportedAt: new Date().toISOString(),
      conversations: conversations.map(sanitizeConversation),
    },
    null,
    2
  )
}

export function downloadTextFile(
  fileName: string,
  content: string,
  mime: string
): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportConversationAsMarkdown(conversation: Conversation): void {
  downloadTextFile(
    `${sanitizeFileName(conversation.title)}.md`,
    conversationToMarkdown(conversation),
    'text/markdown'
  )
}

export function exportAllConversationsAsJson(
  conversations: Conversation[]
): void {
  downloadTextFile(
    `webgguf-chats-${dateStamp(new Date())}.json`,
    conversationsToJson(conversations),
    'application/json'
  )
}

import type { ChatTurn } from '@/lib/engine'

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  pending?: boolean
  error?: boolean
  tokens?: number
  tps?: number
}

export type Conversation = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  modelName?: string
  messages: ChatMessage[]
}

export function toTurns(messages: ChatMessage[]): ChatTurn[] {
  return messages
    .filter(
      (message) =>
        !message.error &&
        !message.pending &&
        message.content.trim() !== ''
    )
    .map((message) => ({ role: message.role, content: message.content }))
}

export function makeConversationTitle(text: string): string {
  const compact = text.replace(/\s+/g, ' ').trim()
  if (!compact) return '新对话'
  return compact.length > 36 ? `${compact.slice(0, 36)}…` : compact
}

// Storage and export only keep settled messages: a half-streamed reply is kept
// with whatever text had arrived, and an empty pending placeholder is dropped.
export function sanitizeConversation(conversation: Conversation): Conversation {
  const messages: ChatMessage[] = []
  for (const message of conversation.messages) {
    const { pending, ...rest } = message
    if (pending && !message.content.trim()) continue
    messages.push(rest)
  }
  return { ...conversation, messages }
}
